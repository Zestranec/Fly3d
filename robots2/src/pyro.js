import * as T from 'three';
import {fireNoise} from './noise.js';
import {gasVolume} from './combustion.js';
import {random} from './roster.js';
import {HZ} from './combat.js';
import {WEAPON,PLATES,WHEELS,flank} from './damage.js';
import {HAZARDS} from './hazards.js';

// Birth positions are keyed to the same fixed-step chassis poses as replay.
// No particle positions, velocities or textures are streamed per frame.
const vertexShader=`
attribute vec4 born,velocity,life;
uniform float time,period;
varying vec2 st;
varying vec4 vState;
void main(){
  gl_Position=vec4(2.,2.,2.,1.);
  float age=time-born.w;
  if(period>0.)age=mod(age,period);
  if(period<0. && born.w>=-period && age>=0.)age=mod(age,4.);
  float q=age/life.x;
  if(q<0.||q>=1.)return;
  float seed=life.z,kind=life.w;
  vec3 p=born.xyz,v=velocity.xyz;
  vState=vec4(q,seed,kind,velocity.w);
  st=position.xy*2.;
  #ifdef METAL
    float drag=1.65;
    float run=(1.-exp(-drag*age))/drag;
    p.xz+=v.xz*run;
    float g=20.;
    float land=(v.y+sqrt(max(.0,v.y*v.y+2.*g*max(p.y,0.))))/g;
    p.y+=v.y*age-.5*g*age*age;
    v.xz*=exp(-drag*age);
    v.y-=age*g;
    if(age>land){
      float dt=age-land;
      float rebound=(land*g-velocity.y)*.33;
      p.y=.025+dt*(rebound-.5*g*dt);v.y=rebound-g*dt;
      if(p.y<0.)return;
    }
    vec4 eye=viewMatrix*vec4(p,1.);
    vec3 speed=mat3(viewMatrix)*v;
    vec2 screenV=speed.xy-speed.z*eye.xy/min(-.1,eye.z);
    float px=max(.0004,life.y*(1.-q*.72));
    vec2 tangent=normalize(screenV+vec2(.0002));
    eye.xy+=tangent*position.x*max(px*2.,min(.48,length(screenV)*.024));
    eye.xy+=vec2(-tangent.y,tangent.x)*position.y*px;
  #else
    float decay=(1.-exp(-age*2.7))/2.7;
    p+=v*decay;
    float curl=seed*53.+age*2.7;
    p.xz+=vec2(sin(curl),cos(curl*.84))*age*.28;
    p.x+=.26*age*age;
    p.y+=age*(kind<.5?.6+seed*.5:1.55);
    float a=seed*37.+(seed-.5)*age*2.;
    float radius=life.y*(.26+1.16*sqrt(q));
    vec4 eye=viewMatrix*vec4(p,1.);
    eye.xy+=mat2(cos(a),sin(a),-sin(a),cos(a))*position.xy*radius;
  #endif
  gl_Position=projectionMatrix*eye;
}`;
const fragmentShader=`
uniform highp sampler3D field;
varying vec2 st;
varying vec4 vState;
void main(){
  float q=vState.x,seed=vState.y,kind=vState.z,energy=vState.w;
  #ifdef METAL
    float edge=max(0.,1.-abs(st.y));
    float spark=pow(edge,1.56)*(1.-st.x*st.x);
    vec3 col=mix(vec3(2.4,.15,.004),vec3(6.,2.8,.47),1.-q);
    col=mix(col,vec3(7.5,6.1,3.8),(1.-q)*spark);
    if(kind>1.5)col=vec3(1.7,4.4,8.);
    gl_FragColor=vec4(col*spark*energy*(1.-q*q),1.);
  #else
    float r=dot(st,st);
    if(r>1.)discard;
    vec3 p=vec3(st*(.26+q*.17),seed*31.+q*.42);
    float a=texture(field,p).r-.5;
    float b=texture(field,p*2.34+a*.25).r-.5;
    float c=texture(field,p*5.13+b*.25).r-.5;
    float wisps=a+.51*b+.23*c;
    float density=smoothstep(.02,.85,.67-r+.76*wisps)*(1.-smoothstep(.48,1.,r));
    float fade=smoothstep(0.,.09,q)*(1.-smoothstep(.22,1.,q));
    vec3 smoke=mix(vec3(.012,.014,.018),vec3(.29,.34,.405),clamp(.24+wisps*.78+.32*st.y,0.,1.));
    smoke+=vec3(.76,.119,.007)*energy*pow(1.-q,6.);
    if(kind<.5)gl_FragColor=vec4(smoke,fade*density*energy*(.22+.32*smoothstep(.04,.34,q)));
    else{
      float temperature=clamp(.85+.91*wisps-q*.96-.43*r,0.,1.);
      vec3 heat=mix(vec3(.84,.018,.0007),vec3(4.,.69,.019),temperature);
      heat+=vec3(3.4,3.27,.87)*pow(temperature,4.);
      gl_FragColor=vec4(heat,density*energy*fade*(1.-q));
    }
  #endif
}`;
const plane=new T.PlaneGeometry(1,1);
function layer(parent,metal){
  const u={field:{value:fireNoise()},time:{value:0},period:{value:0}};
  const mat=new T.ShaderMaterial({uniforms:u,vertexShader,fragmentShader,transparent:true,depthWrite:false,
    defines:metal?{METAL:1}:{},blending:metal?T.AdditiveBlending:T.NormalBlending});
  const obj=new T.Mesh(new T.InstancedBufferGeometry(),mat);obj.frustumCulled=false;
  obj.renderOrder=metal?9:7;parent.add(obj);
  return (time,period,rows)=>{
    if(rows){
      obj.geometry.dispose();
      const g=new T.InstancedBufferGeometry();
      g.setIndex(plane.index);g.setAttribute('position',plane.attributes.position);
      const data=new T.InstancedInterleavedBuffer(new Float32Array(rows),12);
      for(const [i,name] of ['born','velocity','life'].entries())g.setAttribute(name,new T.InterleavedBufferAttribute(data,4,i*4));
      g.instanceCount=rows.length/12;obj.geometry=g;
    }
    u.time.value=time;u.period.value=period;
  };
}

const clamp=x=>Math.max(0,Math.min(1,x));
const up=new T.Vector3(0,1,0);
function mount(f,x,y,z){
  const rotation=new T.Euler(f.roll,f.a,f.pitch,'YXZ');
  return new T.Vector3(x,y-.68,z).applyEuler(rotation).add(new T.Vector3(f.x,.68+f.rise,f.z));
}
export function heatMap(fight){
  const heat=fight.frames.map(()=>[0,0]);
  for(const e of fight.events){
    if(e.type!=='hit'&&e.type!=='break')continue;
    const fire=e.kind==='jet'||e.kind==='fire';
    const amount=e.ko?1:fire?.91:e.type==='break'?.65:e.crit?.46:.19;
    const duration=e.ko?3.2:fire?1.8:e.type==='break'?.92:e.crit?.61:.24;
    for(let i=Math.round(e.t*HZ);i<heat.length&&i/HZ<e.t+duration;i++){
      const burn=amount*clamp((e.t+duration-i/HZ)*2.1);
      heat[i][e.side]=Math.max(heat[i][e.side],burn);
    }
  }
  fight.frames.forEach((frame,k)=>frame.forEach((b,i)=>{
    const fuel=clamp((37-b.hp)/25)*.85+(b.lost&PLATES?.11:0);
    heat[k][i]=Math.max(heat[k][i],b.hp?fuel:1);
  }));
  return heat;
}
export function timeline(fight,heat,mobile){
  const sparks=[],gas=[],r=random(984719),budget=mobile?.58:1;
  function burst(t,p,n,power,blue=false,lift=0){
    for(let j=0;j<n*budget;j++){
      const a=r()*6.283,s=(1.34+14*r()**1.8)*power,k=r();
      sparks.push(p.x,p.y,p.z,t+r()*.115,Math.sin(a)*s,lift+(r()-.16)*11*power,Math.cos(a)*s,
        .57+r(),.18+.83*k,(.014+.039*r()**2)*Math.sqrt(power),r(),blue&&r()<.68?2:0);
    }
  }
  function puff(t,p,power,flame=false,size=1,drift=0){
    const ang=r()*Math.PI*2,speed=(.44+r()*2.38)*size;
    gas.push(p.x,p.y,p.z,t,Math.cos(ang)*speed+drift,r()*2.25+1.55,Math.sin(ang)*speed,
      power,(flame?.32+.41*r():1.02+1.31*r()),(flame?.65+.93*r():1.42+1.86*r())*size,r(),+flame);
  }
  if(!fight){
    for(const sign of [-1,1]){
      const p=new T.Vector3(sign*5.48,.24,-2.61);
      for(let j=0;j<130*budget;j++)puff(r()*6,p,.38,j%3===0,1.3,-.48*sign);
      for(let j=0;j<11;j++)burst(j*.59,p,82,.48,false,3);
      for(let j=0;j<6;j++)burst(j+.3*r(),new T.Vector3(sign*(1.9+r()*.9),.31,-4.35),51,.42,false,2);
    }
    return {sparks,gas};
  }
  const key=t=>Math.max(0,Math.min(fight.frames.length-1,Math.round(t*HZ)));
  for(const e of fight.events){
    if(e.type==='activate'&&e.kind==='jet'){
      const h=HAZARDS[e.trap],p=new T.Vector3(h.x,.26,h.z);
      for(let j=0;j<30*budget;j++)puff(e.t+r()*h.active,p,.57,j%3===0,1.34);
      for(let j=0;j<7;j++)burst(e.t+j*.19,p,26,.36,false,3);
    }
    if(!['hit','wall','land','break','dash'].includes(e.type))continue;
    const f=fight.frames[key(e.t)][e.side],hit=e.type==='hit';
    const p=e.type==='break'?mount(f,e.bit===WEAPON?.44:0,e.bit===WEAPON?1.4:.68,e.bit===WEAPON?0:flank(e.bit)):
      e.type==='dash'?mount(f,-.96,.14,0):mount(f,hit?.48:0,hit&&e.trap==null?.99:.19,0);
    p.y=Math.max(.08,p.y);
    const strength=e.ko?1.57:e.crit?1.06:hit?.91:e.type==='break'?.87:.5;
    burst(e.t,p,e.ko?910:hit?202:e.type==='dash'?19:e.type==='break'?179:61,strength,['arc','gun','ice'].includes(e.kind));
    if(e.ko||e.type==='break'||e.crit){
      for(let j=0;j<(e.ko?52:14)*budget;j++)puff(e.t+.24*r(),p,.76,j%2===0,e.ko?1.6:.82);
    }
  }
  for(let k=0;k<fight.frames.length;k++){
    const t=k/HZ;
    if(t>=fight.end+1.4)break;
    for(const i of [0,1]){
      const f=fight.frames[k][i],power=heat[k][i];
      if(power>.08&&r()<budget*(.16+.63*power)){
        const p=mount(f,-.47+r()*.35,1.14,(r()-.5)*1.13);
        puff(t,p,.27+.57*power,false,.58+.56*power);
        if(power>.25)puff(t,p,power,true,.91);
        if(r()<.5)burst(t,p,8*power,.35,false,2.1);
      }
      if(f.lost&WHEELS&&f.rise<.13&&f.move>2&&k%2===0){
        burst(t,mount(f,-.49,.11,f.lost&42?.95:-.95),14,.33);
      }
    }
  }
  // A separate periodic tail keeps the wreck smouldering on the result screen.
  const wreck=fight.frames.at(-1)[1-fight.winner];
  for(let j=0;j<125*budget;j++){
    const t=fight.end+1.4+4*j/Math.ceil(125*budget);
    const p=new T.Vector3(wreck.x+r()-.5,1.05, wreck.z+r()-.5);
    puff(t,p,.75,j%3===0,1.12);
    if(j%3===0)burst(t,p,8,.35,false,2);
  }
  return {sparks,gas};
}

export function pyro(scene){
  const mobile=matchMedia('(pointer:coarse)').matches;
  const sparks=layer(scene,true),gas=layer(scene,false);
  const flames=[gasVolume(scene,.42),gasVolume(scene,3.19)];
  const jet=gasVolume(scene,1.3,true);
  let current,heat;
  return (fight,clock,roots,units)=>{
    let data;
    if(fight!==current){
      current=fight;heat=fight?heatMap(fight):null;
      data=timeline(fight,heat,mobile);
    }
    const period=fight?-(fight.end+1.4):6;
    sparks(clock,period,data?.sparks);gas(clock,period,data?.gas);
    const k=fight?Math.min(fight.frames.length-1,Math.max(0,Math.floor(clock*HZ))):0;
    for(const i of [0,1]){
      const sign=i?1:-1,f=fight?.frames[k][i];
      const p=f?roots[i].localToWorld(new T.Vector3(-.38,1.02,0)):new T.Vector3(sign*5.48,-.084,-2.61);
      if(f&&!f.hp)p.y=Math.max(.87,p.y);
      const energy=f?heat[k][i]*(f.hp?clamp(fight.end+2.25-clock):1):.94;
      const burn=clamp((energy-.14)*1.23);
      const height=f?(f.hp?2.28:3.46):3.96;
      const tip=p.clone().addScaledVector(up,height*(.36+.7*burn+.074*Math.sin(clock*20)));
      tip.x+=f?-.18:-sign*.34;tip.z-=.16;
      flames[i](clock,burn,p,tip,(f?1.79:2.58)*(.61+burn*.55));
      const flash=units[i].flash;
      if(!f||burn>.16){
        flash.position.copy(p);flash.position.y+=.61;
        flash.color.set(0xff5609);
        flash.intensity+=burn*(f?18:32)*(1+.18*Math.cos(clock*31+i)+.12*Math.sin(clock*48));
      }
    }
    const shot=fight?.events.findLast(e=>e.type==='attack'&&e.kind==='fire'&&e.t<=clock&&clock<e.t+.46);
    if(shot&&!(fight.frames[k][shot.side].lost&WEAPON)){
      const a=roots[shot.side].localToWorld(new T.Vector3(1.89,0,0).setY(1.58));
      const b=roots[1-shot.side].localToWorld(new T.Vector3(0,.84,0));
      const progress=(clock-shot.t)/.46;
      b.lerpVectors(a,b.clone(),Math.min(1.07,progress*6.2));
      jet(clock,clamp((1-progress)*5),a,b,1.88);
    }else jet(0,0);
  };
}
