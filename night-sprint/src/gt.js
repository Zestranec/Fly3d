import * as T from 'three';
import {entries,textures} from './gt-data.js';
import {club} from './club-data.js';
import {unpack} from './unpack.js';
import {accents,bodies} from './garage.js';
import {numberMark} from './livery.js';
import {random} from './random.js';
import {basic,metal,mesh,texture,batch,grid,beam,box} from './geometry.js';

// Converted by tools/gt.mjs and tools/club.mjs (CC BY 4.0, see CREDITS.md).
const models=[],maps={};
const specs=[
  {back:[-2.299,.739,.55],nose:[2.195,.327],brake:[-2.229,.874,.732],door:[.048,.585,.38]},
  {back:[-2.218,.758,.55],nose:[2.244,.29],brake:[-2.125,.774,.747],door:[.05,.533,.368]},
  {back:[-2.291,.701,.54],nose:[2.251,.32],brake:[-2.216,.633,.752],door:[.032,.528,.364]},
  {back:[-2.234,.401,.55],nose:[2.293,.313],brake:[-2.226,.716,.733],door:[-.051,.531,.359]},
  {back:[-2.282,.494,.528],nose:[2.309,.357],brake:[-2.096,.759,.651],door:[.013,.598,.368]},
  {back:[-2.19,.558,.529],nose:[2.317,.356],brake:[-2.058,.768,.692],door:[.002,.554,.408]},
  {back:[-2.219,.487,.517],nose:[2.211,.299],brake:[-2.06,.704,.708],door:[-.112,.493,.344]}
];
const rubberPrint=texture(512,512,c=>{
  c.translate(256,256);c.fillStyle='#d9ccb0';c.font='italic 900 19px Arial';
  for(let i=0;i<2;i++){
    c.save();
    const label='A P E X   /   S P O R T';
    for(const ch of label){c.fillText(ch,-5,-218);c.rotate(.041)}
    c.restore();c.rotate(Math.PI);
  }
});
const sidewall=basic(0xffffff,{map:rubberPrint,alphaTest:.48,side:T.FrontSide});
sidewall.userData.shared=true;

export async function loadGT(){
  const loader=new T.TextureLoader();
  await Promise.all(Object.entries(textures).map(async ([name,src])=>{
    const tex=await loader.loadAsync(src);
    if(!name.endsWith('_normal'))tex.colorSpace=T.SRGBColorSpace;
    tex.flipY=false;tex.wrapS=tex.wrapT=T.RepeatWrapping;
    tex.anisotropy=4;maps[name]=tex;
  }));
  maps.flake_normal.repeat.set(10,8);
  await Promise.all([...entries,...club].map(async(entry,i)=>{
    const pieces=await unpack(entry);
    const doors=[],spec=specs[i];
    for(const part of pieces)if(part.id==='door'&&part.m==='Paint'){
      const g=part.g.clone(),{position:p,normal,uv}=g.attributes;
      const [x,y,size]=spec.door,face=[];
      for(let j=0;j<p.count;j++){
        const side=Math.sign(p.getZ(j));
        uv.setXY(j,.5+side*(p.getX(j)-x)/(size*2),.5+(p.getY(j)-y)/size);
      }
      for(let j=0;j<g.index.count;j+=3){
        const ids=[0,1,2].map(n=>g.index.getX(j+n));
        if(ids.every(k=>Math.abs(p.getZ(k))>.62)&&ids.some(k=>normal.getZ(k)*p.getZ(k)>.37)
          &&ids.some(k=>Math.abs(p.getX(k)-x)<size*1.25&&Math.abs(p.getY(k)-y)<size*.74))face.push(...ids);
      }
      g.setIndex(face);doors.push(g);
    }
    const glass=pieces.find(p=>p.id==='body'&&p.m==='Glass_Clear');
    const strip=glass.g.clone(),{position:p,uv}=strip.attributes;
    strip.computeBoundingBox();
    const {min,max}=strip.boundingBox;
    for(let j=0;j<p.count;j++){
      const dz=p.getZ(j),along=(max.y-p.getY(j))/(max.y-min.y);
      uv.setXY(j,.5-dz/(2*max.z),1.-along*4.25);
    }
    models[i]={pieces,doors,strip,axles:entry.axles};
  }));
}

function materials(car,paint){
  const solid=(color,r=.48,m=.24,extra={})=>metal(color,r,m,{vertexColors:true,...extra});
  const wheel=solid([0x484c55,0xd1d7de,0xc99343][car.rims],.224,.84);
  const dark=solid(0x171b22,.46,.25),black=solid(0x080a0f,.7,.04);
  const satin=solid(0x9aa3ae,.28,.78),light=solid(0xe4e9f4,.15,.93);
  const leather=solid(0x23252d,.88,.015);
  const accent=solid(car.stripe?accents[car.accent]:car.color,.255,.52);
  const carbon=solid(0xc9ccd2,.33,.31,{map:maps.carbon,normalMap:maps.carbon_normal,
    normalScale:new T.Vector2(.29,.29)});
  const glass=solid(0x142239,.058,.19,{transparent:true,opacity:.49,depthWrite:false,envMapIntensity:1.04});
  const indicator=basic(new T.Color(3.2,.018,.002));
  const white=basic(new T.Color(5.1,6.2,7.8));
  const tail=solid(0x530705,.138,.26,{emissive:0x870302,emissiveIntensity:.165});
  if(car.shape===8){tail.transparent=true;tail.opacity=.55;tail.depthWrite=false}
  const caliper=solid(0xe52e14,.42,.3);
  const rubber=solid(car.shape>=8?0x202129:0x393d43,.86,.025);
  const table={
    Paint:paint,Accent:accent,Carbon:carbon,Carbon_Gloss:carbon,
    Glass_Clear:glass,Glass:glass,Frit:black,Seal:black,Gap:black,Under:black,Chassis:black,
    Grille_Frame:dark,Piano:dark,Lamp_Black:black,Lamp_Wall:satin,Lens_Dark:glass,
    Mesh_Hex:solid(0xbfc4cd,.41,.42,{map:maps.hex,alphaTest:.46}),
    LED:white,LED_Red:indicator,Lens_Red:tail,Lamp_RedDark:tail,
    Alloy_Dark:wheel,Alloy_Black:wheel,Alloy_Polished:light,Chrome:light,Mirror:light,
    Chrome_Dark:satin,Alu:satin,Steel:satin,Bolt:light,Disc:satin,Disc_Hat:dark,Cap:dark,
    Caliper_Red:caliper,Caliper_Yellow:caliper,Caliper_Black:caliper,Engine_Red:caliper,
    Engine_Alu:satin,Spring:accent,Seat:leather,Trim:leather,Seat_Insert:dark,Cage:satin,
    Belt_Red:caliper,Seat_Insert_Red:caliper,Screens:basic(0xffffff,{map:maps.screens}),
    Tyre:rubber,Sidewall:solid(0xd0d5da,.8,.015,{map:maps.side,normalMap:maps.side_normal}),
    Tread_Sport:solid(0xb2b8c2,.81,.02,{map:maps.treadSport,normalMap:maps.treadSport_normal})
  };
  for(const key of ['Sidewall','Carbon','Mesh_Hex','Tread_Sport','Screens'])table[key].userData.sharedMap=true;
  // Keep the rubber silhouette in puddles. Interior trim, brake hardware
  // and spokes are below pixel size there and need no separate shadows.
  if(car.shape>=8)for(const m of [wheel,caliper,satin,leather,light])m.userData.detail=true;
  return {get:id=>table[id]??dark,indicator};
}

export function assembleGT(car,group,body,paint,wheels,stops,halo){
  const i=car.shape-4,spec=specs[i],{pieces,doors,strip,axles}=models[i];
  const {get,indicator}=materials(car,paint);
  paint.vertexColors=true;
  const rotating={front:new T.Group(),rear:new T.Group()},fixed={brakeF:new T.Group(),brakeR:new T.Group()};
  for(const {id,m,g} of pieces){
    if(id==='wing'&&!car.wing)continue;
    mesh(rotating[id]??fixed[id]??body,g,get(m));
    if(m==='Sidewall'||m==='Tyre'&&car.shape>=8){
      const radius=axles[id==='front'?0:1][1];
      g.computeBoundingBox();
      mesh(rotating[id],new T.PlaneGeometry(radius*2,radius*2),sidewall,0,0,g.boundingBox.min.z-.002).rotation.y=Math.PI;
    }
  }
  for(const [j,key] of ['front','rear'].entries()){
    const [x,radius,z]=axles[j],rim=rotating[key],caliper=fixed[j?'brakeR':'brakeF'];
    if(car.shape===8||car.shape===9){
      const rotor=mesh(rim,new T.CylinderGeometry(radius*.615,radius*.615,.027,48),metal(0x68676a,.37,.76),0,0,-.047);
      rotor.rotation.x=Math.PI/2;
      rotor.material.userData.detail=true;
    }
    batch(rim,true);batch(caliper,true);
    for(const sign of [-1,1]){
      const holder=new T.Group(),w=rim.clone(),hub=caliper.clone();
      if(sign===1)w.rotation.y=hub.rotation.y=Math.PI;
      holder.position.set(x,radius,z*sign);holder.add(w,hub);group.add(holder);
      wheels.push({holder,w,front:j===0,radius});
    }
  }
  if(car.shape===8)intakes(body);
  if(car.shape===10)trackKit(body,car,indicator);
  const decal=metal(0xffffff,.37,.11,{map:numberMark(car,{id:bodies[car.shape]}),alphaTest:.52,
    polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
  decal.userData.detail=true;
  for(const door of doors)mesh(body,door,decal);
  if(car.stripe){
    const map=texture(1024,128,c=>{
      c.fillStyle='#10141d';c.fillRect(0,0,1024,122);
      c.fillStyle=accents[car.accent];c.fillRect(0,106,1024,15);
      c.fillStyle='#f8fbff';c.font='italic 900 70px Arial';c.textAlign='center';
      c.fillText('A P E X    /    '+bodies[car.shape],512,81);
    });
    mesh(body,strip,basic(0xffffff,{map,alphaTest:.5,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));
  }
  for(const sign of [-1,1]){
    const lamp=new T.Sprite(new T.SpriteMaterial({map:halo,color:0xff280a,blending:T.AdditiveBlending,depthWrite:false,transparent:true}));
    const [x,y,z]=spec.brake;
    lamp.position.set(x,y,z*sign);lamp.scale.set(.74,.29,1);
    group.add(lamp);stops.push(lamp);
  }
  return {...spec,indicator};
}

const vent=texture(512,128,c=>{
  c.fillStyle='#080911';c.fillRect(0,0,512,128);c.lineWidth=1.5;
  for(let i=0;i<32;i++)for(let j=0;j<8;j++){
    const x=16*i,y=16*j;
    c.strokeStyle='#626774';c.beginPath();c.moveTo(x,y+8);c.lineTo(x+4,y);
    c.lineTo(x+12,y);c.lineTo(x+16,y+8);c.stroke();
    c.strokeStyle='#313742';c.beginPath();c.moveTo(x,y+8);c.lineTo(x+4,y+16);
    c.lineTo(x+12,y+16);c.lineTo(x+16,y+8);c.stroke();
  }
});
vent.wrapS=vent.wrapT=T.RepeatWrapping;
function intakes(body){
  const net=metal(0xb9bec6,.59,.22,{map:vent});
  net.userData.sharedMap=true;
  for(const [x,y,w,h,curve] of [[2.182,.245,.932,.177,-.06],[-2.117,.85,.77,.07,.045]]){
    mesh(body,grid(20,3,(u,v)=>[x+curve*(2*u-1)**2,(v-.5)*h+y+(x<0?.057*(v-.5):0),
      (u-.5)*w,u*1.35,v*h*6]),net);
  }
}

// Original removable track wing and roll cage for the widebody 488.
function trackKit(body,car,indicator){
  const dark=metal(0x14181f,.36,.48),tube=metal(0x626671,.34,.64);
  const tip=metal(car.stripe?accents[car.accent]:car.color,.29,.45);
  for(const s of [-1,1]){
    const ring=new T.TorusGeometry(.064,.009,6,36);
    ring.setAttribute('color',new T.BufferAttribute(new Uint8Array(3*ring.attributes.position.count).fill(255),3,true));
    mesh(body,ring,indicator,-2.015,.708,s*.672).rotation.y=Math.PI/2;
    beam(body,tube,[-.67,.24,s*.533],[-.521,.981,s*.486],.041,.039);
    beam(body,tube,[-.52,.981,s*.486],[.29,.975,s*.481],.04,.04);
    beam(body,tube,[-.525,.96,s*.485],[-.55,.28,-s*.467],.036,.036);
    if(car.wing){
      const fin=new T.Shape();
      fin.moveTo(-2.218,1.116);fin.lineTo(-2.158,1.245);fin.lineTo(-1.879,1.202);
      fin.lineTo(-1.854,1.159);fin.lineTo(-1.92,1.056);fin.lineTo(-2.15,1.067);fin.closePath();
      mesh(body,new T.ExtrudeGeometry(fin,{depth:.012,bevelEnabled:false}),tip,0,0,s*.899-.006);
      beam(body,dark,[-1.761,.706,s*.427],[-2.072,1.157,s*.427],.065,.024);
      beam(body,dark,[-2.102,1.154,s*.427],[-1.958,.725,s*.427],.042,.024);
    }
  }
  beam(body,tube,[-.521,.981,-.5],[-.521,.981,.5],.04,.04);
  box(body,dark,.562,.615,0,.309,.117,1.23);
  if(car.wing){
    mesh(body,grid(12,16,(u,v)=>[-2.19+.327*u+.041*(v-.5)**2,
      1.18-.053*u-.031*Math.sin(Math.PI*u)+.033*(v-.5)**2,(v-.5)*1.80,u,v]),dark);
    box(body,dark,-2.182,1.182,0,.017,.031,1.799);
  }
}

// A common tangent-space tile for rain beads. Subpixel drops disappear
// through mip filtering, and the metallic base below the clear coat stays dry.
function beadNormals(){
  const n=512,bytes=new Uint8Array(n*n*4),r=random(417931);
  for(let i=0;i<bytes.length;i+=4)bytes.set([128,128,255,255],i);
  for(let i=0;i<3700;i++){
    const cx=r()*n,cy=r()*n,rad=.58+3.9*r()**4,stretch=1+.64*r();
    for(let y=Math.floor(cy-rad);y<cy+rad;y++)for(let x=Math.floor(cx-rad*stretch);x<cx+rad*stretch;x++){
      const u=(x-cx)/(rad*stretch),v=(y-cy)/rad,q=u*u+v*v;
      if(q>1)continue;
      const j=((x&511)+(y&511)*n)*4;
      bytes[j]=128+u*115;bytes[j+1]=128+v*115;bytes[j+2]=128+127*Math.sqrt(1-q*.82);
    }
  }
  const tex=new T.DataTexture(bytes,n,n);
  tex.repeat.set(6,4.5);tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;
  tex.generateMipmaps=true;tex.anisotropy=4;tex.needsUpdate=true;
  return tex;
}
const drops=beadNormals();
export function enamel(map,shape){
  const coat=new T.MeshPhysicalMaterial({
    color:0xffffff,map,roughness:.257,metalness:.49,
    clearcoat:1,clearcoatRoughness:.073,envMapIntensity:1.17,side:T.DoubleSide,
    normalMap:maps.flake_normal,normalScale:new T.Vector2(.051,.051),
    clearcoatNormalMap:drops,clearcoatNormalScale:new T.Vector2()
  });
  const road=new T.Vector4(),place=new T.Vector4();
  coat.customProgramCacheKey=()=>shape===9?'m4':'enamel';
  coat.userData.update=p=>{
    const track=p.roadYaw!==undefined,water=track?p.water:0;
    road.set(Math.cos(p.roadYaw??0),-Math.sin(p.roadYaw??0),p.s,track?1:0);
    place.set(p.x,p.y??0,p.z,p.lane??0);
    coat.clearcoatNormalScale.setScalar(Math.min(.64,water*.76));
  };
  coat.onBeforeCompile=shader=>{
    shader.uniforms.course={value:road};
    shader.uniforms.place={value:place};
    shader.vertexShader='varying vec3 panelPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n panelPoint=(modelMatrix*vec4(position,1.)).xyz;');
    shader.fragmentShader='varying vec3 panelPoint; uniform vec4 course,place;\n'+shader.fragmentShader
      .replace('#include <opaque_fragment>',`
        if(course.w<.5){
          // A gentle shoulder keeps studio softboxes from clipping the
          // colour of the underlying paint on the hood and wheel arches.
          vec3 high=max(outgoingLight-.52,vec3(0.));
          outgoingLight=outgoingLight-high+.48*high/(high+.48);
        }else{
          // Intersect the reflected view ray with the nearby guardrail.
          // The panorama provides distant scenery. Use actual lane and
          // longitudinal travel for the parallax of the three steel strips.
          vec3 ray=inverseTransformDirection(reflect(-normalize(vViewPosition),clearcoatNormal),viewMatrix);
          vec2 right=vec2(-course.y,course.x);
          float facing=dot(ray.xz,right);
          vec3 local=panelPoint-place.xyz;
          float across=place.w+dot(local.xz,right);
          float dist=(9.-sign(facing)*across)/max(.01,abs(facing));
          float y=local.y+dist*ray.y;
          float along=course.z+dot(local.xz+dist*ray.xz,course.xy);
          float blur=clamp(fwidth(y),.052,.45);
          float band=smoothstep(.12-blur,.12+blur,y)*(1.-smoothstep(.97-blur,.97+blur,y));
          float rib=.67+.33*sin(y*20.94)*(1.-smoothstep(.06,.22,blur));
          float posts=1.-.44*exp(-abs(fract(along/4.5)-.5)*39.);
          float weight=band*(1.-smoothstep(10.,23.,dist))*(.21+.65*pow(1.-dotNVcc,3.));
          outgoingLight+=weight*vec3(.69,.76,.91)*posts*rib;
        }
        #include <opaque_fragment>
      `);
    // The intake surrounds share the M4's painted shell. Mask both
    // recesses in local coordinates so every wrap stops at the trim.
    if(shape===9){
      shader.vertexShader='varying vec3 shell;\n'+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n shell=position;');
      shader.fragmentShader='varying vec3 shell;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        if(shell.x>2.067){
          float y=shell.y;
          float w=.249+.128*smoothstep(.096,.35,y)-.055*smoothstep(.445,.60,y);
          vec2 d=abs(vec2(abs(shell.z)-.5*w-.008,y-.341))-vec2(w*.5-.057,.19);
          float mask=length(max(d,0.))+min(max(d.x,d.y),0.);
          float fade=(1.-smoothstep(.043,.048,mask))*smoothstep(.016,.023,abs(shell.z));
          float ribs=.015+.027*pow(.5+.5*cos(shell.z*140.),5.);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(ribs*.8,ribs*.88,ribs),fade);
        }
      `);
    }
  };
  return coat;
}
