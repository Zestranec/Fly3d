import * as T from 'three';
import {basic,mesh,box,beam,grid,batch,texture,radial} from './geometry.js';
import {track,LAP,runoff} from './physics.js';
import {random} from './random.js';

const PI=Math.PI;
function environment() {
  const map=texture(1024,512,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,0,h);
    for(const [k,col] of [[0,'#2d3f72'],[.28,'#9cc5ff'],[.42,'#52668d'],[.48,'#131827'],[.52,'#232839'],[.58,'#070813'],[1,'#111522']])g.addColorStop(k,col);
    c.fillStyle=g;c.fillRect(0,0,w,h);
    for(let i=0;i<8;i++){
      c.fillStyle='#feffff';c.fillRect(128*i,149,93,24);c.fillRect(128*i+50,68,31,9);
      c.fillStyle='#d5efff';c.fillRect(128*i+32,188,82,5);
      c.fillStyle=i%3?'#4374a6':'#b1daff';c.fillRect(128*i+8,218,87,6);
      c.fillStyle='#d9e8ff';c.fillRect(128*i,258,90,3);
    }
  });
  map.mapping=T.EquirectangularReflectionMapping;
  return map;
}

function skyline(group,next) {
  const windows=texture(512,1024,(c,w,h)=>{
    c.fillStyle='#0a1120';c.fillRect(0,0,w,h);
    for(let j=0;j<125;j++)for(let i=0;i<40;i++){
      c.fillStyle=next()>.932?['#dfb590','#9ecff9','#567ea9'][i%3]:['#172543','#0b1528','#233150'][Math.floor(next()*3)];
      c.fillRect(i*13,j*8,10,5);
    }
  });
  const city=basic(0xffffff,{map:windows}),edge=basic(0x102038);
  const lights=[0x6399de,0xe68ec7,0xaceaff,0x446ae4].map(v=>basic(v));
  const blink=basic(0xff3f43);
  for(let i=0;i<155;i++){
    const a=2*PI*i/155,d=206+next()*124, x=d*Math.cos(a),z=d*Math.sin(a);
    const h=17+next()**2*58, w=10+next()*19;
    box(group,city,x,h*.5-1,z,w,h,w*.85);
    const color=lights[i%4];
    if(next()<.64) {
      box(group,color,x,h-1,z,w+.2,.55,w*.85+.1);
      box(group,edge,x,h+1,z,w*.71,3.8,w*.64);
    }
    if(i%5===1) {
      box(group,color,x-Math.sign(x)*w*.5,h*.6,z-Math.sign(z)*w*.426,.65,h*.76,.65);
      box(group,edge,x,h+6,z,1.1,14,1.1);
      box(group,blink,x,h+13.8,z,.8,1,.8);
    }
  }
}

function band(group,mat,from,to,n,start=0,end=LAP) {
  const g=grid(Math.ceil((end-start)/3),1,(u,v)=>{
    const [lane,y]=v===0?from:to;
    const s=start+u*(end-start);
    const {x,z}=track(s,lane+(lane>8 && lane<10 ? runoff(s):0));
    return [x,y,z,u*n,v];
  });
  if(mat.map) mat.map.wrapS=T.RepeatWrapping;
  mesh(group,g,mat);
}

function panels() {
  return texture(2048,96,(c,w,h)=>{
    c.fillStyle='#101629';c.fillRect(0,0,w,h);
    for(let i=0;i<4;i++){
      c.fillStyle=i%2?'#b9fa11':'#ffffff';
      if(i%2) {
        for(let j=0;j<11;j++) {
          const x=i*512+j*47;
          c.beginPath();c.moveTo(x,7);c.lineTo(x+31,7);c.lineTo(x+56,48);c.lineTo(x+31,89);
          c.lineTo(x,89);c.lineTo(x+25,48);c.closePath();c.fill();
        }
      } else {
        c.textAlign='center';c.font='italic 1000 65px Arial';
        c.fillText(i===0?'NIGHT OVAL':'// SPRINT',i*512+272,73);
      }
    }
  });
}

function stand(group,next) {
  const crowd=texture(2048,256,(c,w,h)=>{
    c.fillStyle='#111828';c.fillRect(0,0,w,h);
    for(let j=0;j<22;j++){
      c.fillStyle='#1b2741';c.fillRect(0,12*j,w,1);
      for(let k=0;k<256;k++) {
        const x=k*8;
        if(k%48<3 || next()<.15)continue;
        c.fillStyle=['#354469','#203655','#465781','#7981a6','#9f4354','#162039','#1c1e39'][Math.floor(7*next())];
        c.fillRect(x,j*12,6,9);
        if(next()<.044){c.fillStyle='#eeffff';c.fillRect(x,j*12,4,3)}
      }
    }
  });
  const seating=basic(0xffffff,{map:crowd}),trim=basic(0x435277),concrete=basic(0x131b30), lamps=basic(0xd0eeff);
  for(let i=0;i<2;i++) {
    const start=(i===1?73:28)+i*LAP/2,end=start+LAP*.36;
    band(group,seating,[17,1.4],[32,9],4,start,end);
    band(group,concrete,[16,0],[17,1.4],1,start,end);
    band(group,concrete,[32,8.8],[34,12],1,start,end);
    band(group,concrete,[34,12],[21,11],1,start,end);
    band(group,trim,[21,11],[21,11.8],1,start,end);
    band(group,lamps,[20.9,11],[20.9,11.17],1,start,end);
    for(let s=start;s<end;s+=8) {
      const a=track(s,29),b=track(s,21);
      box(group,trim,a.x,5.5,a.z,.23,11,.23);
      beam(group,trim,[a.x,9,a.z],[b.x,10.94,b.z],.2);
    }
  }
}

export function stadium(scene,world) {
  const next=random(89241);
  scene.environment=environment();
  scene.environmentIntensity=1.42;
  scene.fog=new T.FogExp2(0x293d66,.005);
  const sky=new T.Mesh(new T.SphereGeometry(640,36,32),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    vertexShader:`varying vec3 dir;
      void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 dir;
      void main(){
        vec3 n=normalize(dir);
        float h=clamp(n.y*2.7,0.,1.);
        gl_FragColor=vec4(mix(vec3(.146,.165,.33),vec3(.002,.006,.026),pow(h,.64)),1.);
        #include <colorspace_fragment>
      }`
  }));
  scene.add(sky);
  const buildings=new T.Group();world.add(buildings);
  skyline(buildings,next);stand(buildings,next);

  const pole=basic(0x38435a),led=basic(0xf6ffff), rim=basic(0x91bde7);
  const ads=basic(0xffffff,{map:panels()});
  const chain=texture(128,128,c=>{
    c.strokeStyle='rgba(125,155,190,.55)';c.lineWidth=1;
    c.beginPath();
    for(let i=0;i<10;i++){c.moveTo(12.8*i,0);c.lineTo(12.8*i,128);c.moveTo(0,12.8*i);c.lineTo(128,12.8*i)}
    c.stroke();
  });
  const fence=basic(0xffffff,{map:chain,transparent:true,opacity:.43,depthWrite:false});
  for(const s of [-1,1]) {
    const a=9*s;
    band(buildings,pole,[a,0],[a,1.17],1);
    band(buildings,ads,[a-.04*s,.16],[a-.04*s,1.1],s===1?-35:35);
    band(buildings,rim,[a,1.12],[a,1.18],1);
    if(s===1) {
      band(buildings,fence,[a,1.2],[a,3.75],210);
      band(buildings,pole,[a,3.75],[a,3.8],1);
      for(let i=0;i<170;i++){
        const s=i*LAP/170,p=track(s,9.12+runoff(s));
        box(buildings,pole,p.x,2.4,p.z,.072,2.78,.072);
      }
    }
  }
  const glow=radial([[0,1],[.14,.36],[.34,.126],[.66,.034],[1,0]]);
  const bloom=new T.SpriteMaterial({map:glow,transparent:true,opacity:.76,depthWrite:false,blending:T.AdditiveBlending,color:0x97c7ff});
  for(let i=0;i<22;i++) {
    const s=i*LAP/22-18;
    const p=track(s,14.4+runoff(s)),h=10.4;
    box(buildings,pole,p.x,h*.5,p.z,.205,h,.205);
    const lights=new T.Group();
    lights.position.set(p.x,h,p.z);lights.rotation.y=p.yaw;
    for(let j=-4;j<=4;j++)for(let k=-1;k<=1;k++){
      box(lights,led,j*.66,k*.57,0,.545,.462,.32);
    }
    for(const m of [...lights.children]){
      m.position.applyAxisAngle(new T.Vector3(0,1,0),p.yaw).add(lights.position);
      m.rotation.y=p.yaw;buildings.add(m);
    }
    const aura=new T.Sprite(bloom);aura.scale.set(30,22,1);
    aura.position.copy(lights.position);world.add(aura);
  }
  batch(buildings);
  const fill=new T.HemisphereLight(0xbfd9ff,0x85819c,1.12);
  const key=new T.DirectionalLight(0xf5f9ff,2.21);
  key.position.set(6,9,-4);
  const back=new T.DirectionalLight(0xa6c8ff,1.58);
  back.position.set(-5,3,7);
  scene.add(fill,key,back);
  return sky;
}

export function road(scene,reflection) {
  const next=random(613);
  const noise=texture(512,512,(c,w,h)=>{
    const image=c.createImageData(w,h);
    for(let i=0;i<image.data.length;i+=4) {
      const n=next()*255;
      image.data.set([n,n,n,255],i);
    }
    c.putImageData(image,0,0);
  });
  noise.colorSpace=T.NoColorSpace;
  noise.wrapS=noise.wrapT=T.RepeatWrapping;
  const mat=new T.ShaderMaterial({side:T.DoubleSide,
    uniforms:{grain:{value:noise},mirror:{value:reflection.texture},wet:{value:0},screen:{value:new T.Vector2()}},
    vertexShader:`varying vec2 coord;varying vec3 p;
      void main(){coord=uv;p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform sampler2D grain,mirror;
      uniform float wet;uniform vec2 screen;
      varying vec2 coord;varying vec3 p;
      void main(){
        float d=distance(cameraPosition,p);
        float x=coord.x,z=coord.y;
        vec2 uv=gl_FragCoord.xy/screen;
        float n=texture2D(grain,coord*.224).r-.5;
        float n2=texture2D(grain,coord*vec2(.036,.16)).r-.5;
        float patches=texture2D(grain,coord*vec2(.00067,.0029)).r;
        float w=wet;
        if(wet>.2 && wet<.9) w*=smoothstep(.15,.64,patches+.15*abs(z));
        float ruts=sin(z*4.+sin(x*.037)*3.);
        vec3 color=vec3(.047,.058,.081)*(1.+n*.94+n2*.32+patches*.18+ruts*.135)*(1.-.56*w);
        color*=.76+.22*cos(x*.171)+.1*sin(x*.418);
        float grid=abs(mod(x+7.33,10.)-5.);
        float lane=abs(mod(z+.29,3.28)-1.64);
        float mark=max(1.-smoothstep(.04,.08,abs(abs(z)-7.62)),
          max((1.-smoothstep(.04,.067,abs(grid-2.85)))*step(lane,1.28),
            (1.-smoothstep(.04,.067,abs(lane-1.24)))*step(2.07,grid)*step(grid,2.85))*step(abs(z),5.));
        if(z>9.) {
          float rumble=step(.49,fract(.23*x-.16*z));
          color=mix(vec3(.08,.095,.135),vec3(.29,.33,.41),rumble*.83);
          if(z>11.4) color=vec3(.235,.157,.096)*(1.+n*1.52+n2*.4+patches*.5);
          w*=.1;
        }
        if(min(x,${LAP.toFixed(5)}-x)>25. && abs(z)<7.2) {
          mark=(1.-smoothstep(.028,.06,abs(abs(z)-6.25)))*step(grid,1.3)*.65;
          float rubber=1.-smoothstep(.06,.22,abs(abs(z+1.6*cos(x*.01552))-.84));
          color*=1.-.24*rubber;
        }
        color=mix(color,vec3(.52,.61,.72)*(.69+.5*n),mark*.73);
        if(abs(z)>8. && z<=9.) color=mod(floor(x/2.),2.)<.5 ? vec3(.76,.88,.93):vec3(.23,.37,.012);
        if(min(x,${LAP.toFixed(5)}-x)<.66) color=vec3(mod(floor(x/.33)+floor(z/.33),2.)*.75+.026);
        vec2 offset=vec2(n*.013,n*.044+n2*.047)*mix(1.,.51,w);
        vec3 reflected=texture2D(mirror,clamp(uv+offset,vec2(.001),vec2(.999))).rgb;
        float gloss=(.067+.36*w)*(.74+patches*.33+n*.58);
        color+=reflected*gloss;
        color=mix(color,vec3(.026,.045,.089),smoothstep(27.,195.,d));
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`
  });
  const asphalt=mesh(scene,grid(480,1,(u,v)=>{
    const z=v?11.5+runoff(u*LAP):-11.5, p=track(u*LAP,z);
    return [p.x,0,p.z,u*LAP,z];
  }),mat);
  const base=mesh(scene,new T.PlaneGeometry(1040,1040),basic(0x101927),0,-.045,0);
  base.rotation.x=-PI/2;
  return {mat,asphalt,base};
}
