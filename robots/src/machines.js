import * as T from 'three';
import {HAZARDS,ORIGINAL} from './hazards.js';
import {group,mesh,attach,box,cyl,plate,batch,glow,paint,lit,iron,black,dark,silver,blade} from './parts.js';

const pi=Math.PI,amber=paint(0xffa00e);
function ramp(t){
  const u=Math.min(1,Math.max(0,t));
  return u*u*(3-2*u);
}
function ring(root,mat,inner,outer,height){
  const band=mesh(root,new T.RingGeometry(inner,outer,64),mat,0,height,0);
  band.rotation.x=-pi/2;
  return band;
}
function stripes(root,x,y,z,count,spacing,width,depth){
  for(let i=0;i<count;i++){
    box(root,amber,x+spacing*(i-(count-1)/2),y,z,width,.007,depth).rotation.y=-.49;
  }
}
function saw(root,light){
  const slot=group(root);
  box(slot,iron,0,.001,0,2.24,.018,.83,.008);
  box(slot,black,0,.011,0,2.14,.008,.734);
  for(const s of [-1,1]){
    stripes(slot,0,.016,.27*s,12,.165,.082,.181);
    box(slot,light,0,.019,.14*s,2.04,.01,.036);
    box(slot,silver,0,.013,.391*s,2.16,.01,.029);
  }
  batch(slot);
  const disc=group(root),edge=[];
  for(let i=0;i<22;i++){
    for(const [u,r] of [[0,.77],[.18,.92],[.57,.92],[.57,.795]]){
      const theta=(i+u)*2*pi/22;
      edge.push([r*Math.cos(theta),r*Math.sin(theta)]);
    }
  }
  plate(disc,blade,edge,.077,0,.006);
  cyl(disc,iron,0,0,0,.681,.09,'z',48);
  cyl(disc,silver,0,0,0,.617,.098,'z',48);
  cyl(disc,dark,0,0,0,.29,.117,'z',24);
  cyl(disc,amber,0,0,0,.203,.152,'z',16);
  cyl(disc,black,0,0,0,.104,.164,'z',6);
  for(let i=0;i<9;i++){
    const a=2*pi*i/9;
    box(disc,dark,.467*Math.cos(a),.467*Math.sin(a),0,.222,.074,.11,.025).rotation.z=a+.61;
  }
  batch(disc);
  return (dt,duration)=>{
    const up=ramp(1+dt/.177)*ramp(1+(duration-dt)/.23);
    disc.visible=up>0;
    disc.position.y=-.95+up*(1.105+.064*Math.sin(dt*19));
    disc.rotation.z=-dt*15.3*Math.sign(root.position.z);
  };
}

// A hot core and cooler ragged edges advect upward at different speeds.
// Depth testing lets the robot body occlude the column when it drives past.
function plume(){
  return new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,
    uniforms:{clock:{value:0}},
    vertexShader:`
      varying vec2 st;
      void main(){
        st=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform float clock;
      varying vec2 st;
      float hash(vec2 p){
        vec3 a=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
        a+=dot(a,a.yzx+33.33);
        return fract((a.x+a.y)*a.z);
      }
      float noise(vec2 p){
        vec2 i=floor(p),u=fract(p);
        u=u*u*(3.-2.*u);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),u.x),
          mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.)),u.x),u.y);
      }
      void main(){
        float y=st.y;
        vec2 p=vec2(st.x*6.,y*3.-clock*4.8);
        float x=abs(st.x*2.-1.+(noise(p*.67)-.5)*y*.61);
        float n=noise(p)*.58+noise(p*2.7)*.29+noise(p*5.7)*.13;
        float heat=.82-y*.89-x*.93+(n-.48)*(.97+y*.61);
        float alpha=smoothstep(.01,.26,heat)*(1.-smoothstep(.76,1.,y))*(1.-smoothstep(.78,.97,x));
        vec3 color=mix(vec3(1.,.047,.001),vec3(1.,.48,.018),smoothstep(.17,.52,heat));
        color=mix(color,vec3(1.,1.,.77),smoothstep(.44,.8,heat));
        gl_FragColor=vec4(color,alpha);
        #include <colorspace_fragment>
      }`
  });
}
function burner(root,light){
  const grate=group(root);
  cyl(grate,iron,0,0,0,.882,.021,'y',12);
  cyl(grate,black,0,.009,0,.77,.013,'y',32);
  cyl(grate,light,0,.016,0,.574,.007,'y',32);
  for(let i=-3;i<=3;i++){
    const length=2*Math.sqrt(.63**2-(i*.16)**2);
    box(grate,dark,0,.025,i*.16,length,.033,.076);
  }
  for(let j=0;j<12;j++){
    const a=j*pi/6;
    cyl(grate,silver,.694*Math.cos(a),.019,.694*Math.sin(a),.046,.012,'y',6);
    box(grate,amber,.802*Math.cos(a),.016,.802*Math.sin(a),.081,.01,.219).rotation.y=-a-.39;
  }
  batch(grate);
  const flame=group(root),mat=plume();
  mesh(flame,new T.PlaneGeometry(2.42,3.54),mat,0,1.77,0);
  glow(flame,0,.99,0,0xff4a06,4.35,5,.96);
  const lamp=attach(root,new T.PointLight(0xff450b,0,5),0,1.55,0);
  return (dt,duration,camera)=>{
    const height=ramp((dt+.09)/.18)*ramp((duration-dt+.18)/.21);
    flame.visible=height>0;
    lamp.intensity=height*(22+Math.sin(dt*39)*6);
    if(!flame.visible)return;
    flame.rotation.y=Math.atan2(camera.position.x-root.position.x,camera.position.z-root.position.z);
    flame.scale.y=height*(1+.092*Math.cos(dt*34));
    lamp.intensity=height*(22+Math.sin(dt*39)*6);
    mat.uniforms.clock.value=dt;
  };
}

function mallet(root,light){
  const mount=group(root);
  mount.rotation.y=root.position.x>0?pi:0;
  const base=group(mount);
  cyl(base,iron,0,0,0,.904,.022,'y',12);
  cyl(base,dark,0,.011,0,.789,.009,'y',12);
  for(let i=-1;i<=1;i++){
    box(base,amber,i*.28,.018,0,.134,.009,.932).rotation.y=-.64;
  }
  box(base,black,-1.51,.49,0,.49,.98,1.48,.075);
  cyl(base,iron,-1.51,.9,0,.39,1.44,'z',12);
  for(const s of [-1,1]){
    cyl(base,amber,-1.51,.9,.742*s,.32,.052,'z',12);
    cyl(base,dark,-1.51,.9,.782*s,.2,.069,'z',8);
    cyl(base,light,-1.51,.9,.827*s,.117,.037,'z',8);
  }
  batch(base);
  const arm=group(mount,-1.51,.9,0);
  box(arm,dark,.73,0,0,1.48,.325,.59,.056);
  for(const s of [-1,1]){
    cyl(arm,silver,.79,0,s*.318,.102,1.18,'x');
    cyl(arm,iron,.45,0,s*.318,.15,.63,'x');
    cyl(arm,amber,.68,0,s*.318,.155,.095,'x');
  }
  box(arm,amber,1.51,-.08,0,1.09,.92,1.31,.1);
  box(arm,dark,1.51,-.56,0,1.23,.25,1.41,.039);
  box(arm,silver,1.51,-.716,0,1.2,.154,1.38,.022);
  for(let j=-2;j<=2;j++)box(arm,iron,1.51+j*.219,-.823,0,.148,.082,1.31);
  for(const s of [-1,1]){
    box(arm,iron,1.51,.19,s*.65,.83,.164,.037);
    for(let i=-2;i<=2;i++){
      box(arm,black,1.51+i*.189,-.206,s*.655,.097,.385,.026).rotation.z=-.49;
    }
  }
  box(arm,black,1.51,.38,0,.79,.068,1.09,.026);
  for(const j of [-1,0,1])box(arm,light,1.51,.423,j*.25,.54,.035,.092);
  batch(arm);
  return (dt,duration,camera,warning)=>{
    const rest=1.48,wind=ramp((dt+warning)/.24),drop=ramp((dt+.295)/.295);
    const recoil=ramp((dt-duration)/.4);
    arm.rotation.z=(rest+.205*wind)*(1-drop)+rest*recoil;
    // Keep the near-side machinery out of the knockout close-up.
    mount.visible=dt<.5&&dt>=-warning||camera.position.x*Math.sign(root.position.x)<Math.abs(root.position.x)+1.22;
  };
}

const make={floorSaw:saw,jet:burner,press:mallet};
export function machines(scene){
  const pool=group(scene);
  const bits=HAZARDS.map(h=>{
    const station=group(pool,h.x,0,h.z),lamp=lit(0x843707);
    const update=make[h.kind](station,lamp);
    const pad=ring(station,lamp,1.015,1.056,.017);
    const halo=ring(station,new T.MeshBasicMaterial({transparent:true,depthWrite:false}),.92,1,.022);
    const inner=ring(station,new T.MeshBasicMaterial({transparent:true,depthWrite:false}),0,1,.05);
    const light=glow(station,0,.17,0,0xff6a00,3.61,1.55,.65);
    return (dt,camera,original,opening)=>{
      station.position.set(
        original.x+(h.x-original.x)*opening,0,original.z+(h.z-original.z)*opening
      );
      const hot=dt>=0&&dt<h.active;
      const armed=dt>=-h.warn-1e-6&&dt<0;
      const pulse=armed?.6+.39*Math.cos(dt*25):hot?1:0;
      lamp.color.set(hot?0xff3207:armed?0xffc326:0x9b550e);
      pad.visible=hot||armed;
      halo.visible=inner.visible=light.visible=pad.visible;
      if(pad.visible){
        light.material.color.copy(lamp.color);
        const r=hot?1.25:1.85-.56*((dt+h.warn)/h.warn);
        halo.scale.setScalar(r);
        halo.material.color.copy(lamp.color);halo.material.opacity=.29+pulse*.66;
        inner.material.color.copy(lamp.color);inner.material.opacity=.07+pulse*.22;
        light.material.opacity=.85*pulse;
      }
      update(dt,h.active,camera,h.warn);
    };
  });
  return (fight,time,camera,opening)=>{
    pool.visible=fight?.hazards??false;
    if(!pool.visible)return;
    bits.forEach((animate,i)=>{
      const e=fight.events.findLast(e=>e.type==='arm'&&e.trap===i&&e.t<=time);
      const at=e?e.t+HAZARDS[i].warn:Infinity;
      const cancelled=time>fight.end&&at>fight.end+1e-6;
      animate(e&&!cancelled?time-at:10,camera,ORIGINAL[i],opening);
    });
  };
}
