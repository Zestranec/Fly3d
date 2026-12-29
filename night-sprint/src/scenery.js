import {skyFragment} from './atmosphere.js';
import * as T from 'three';
import {woodland} from './vegetation.js';
import {mesh,grid,texture} from './geometry.js';
import {LAP,track,runoff} from './physics.js';
import {random} from './random.js';

// Daylight sky, billowing clouds at two scales and successive, hazy ridges.
// Sampled on a direction vector so it also lines up in the road reflections.
export function daylight(scene,air) {
  const sky=new T.Mesh(new T.SphereGeometry(620,48,36),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:air,
    vertexShader:`varying vec3 dir;
      void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:skyFragment
  }));
  sky.renderOrder=4;
  scene.add(sky);
  // A low-cost studio of sky, forest, verge and asphalt for the clear coat.
  const env=texture(2048,1024,(ctx,w,h)=>{
    const g=ctx.createLinearGradient(0,0,0,h);
    for(const [k,v] of [[0,'#616899'],[.26,'#ada1bf'],[.45,'#fce0c7'],[.5,'#c7deef'],[.52,'#80856c'],[.59,'#777675'],[1,'#363734']])g.addColorStop(k,v);
    ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
    const rand=random(801);
    for(let i=0;i<360;i++){
      const x=rand()*w,y=365+Math.sin(x*.021)*61+72*rand();
      ctx.fillStyle=['#354b3a','#182f29','#15262a','#40583b'][i%4];
      ctx.beginPath();ctx.moveTo(x-25,527);ctx.lineTo(x,y);ctx.lineTo(x+28,527);ctx.fill();
    }
    for(let i=0;i<10;i++){
      ctx.fillStyle='#f6fbff';ctx.fillRect(205*i,503,168,7);ctx.fillRect(205*i+45,520,146,3);
      ctx.fillStyle='#e3d3cc';ctx.fillRect(i*205+15,325,145,5);
    }
    ctx.fillStyle='white';ctx.fillRect(108,158,253,75);
  });
  env.mapping=T.EquirectangularReflectionMapping;
  scene.environment=env;
  return sky;
}

export function forest(world,plants,grass,wet) {
  const lanes=Array.from({length:Math.ceil(LAP/2)},(_,i)=>track(i*2));
  function terrain(x,z){
    let dist=Infinity,y=0,clearance=0;
    for(let i=0;i<lanes.length;i+=2){
      const p=lanes[i],d=(p.x-x)**2+(p.z-z)**2;
      if(d<dist){dist=d;y=p.y;clearance=i}
    }
    const bank=Math.min(1,Math.max(0,(Math.sqrt(dist)-15-runoff(clearance*2))/18));
    const hills=4+3.1*Math.sin(.049*x)*Math.cos(.051*z)+1.2*Math.sin(.12*z+.09*x);
    return y*(1-bank)+hills*bank-2;
  }
  function bank(s,d){
    const v=(d-8.4)/22;
    const rise=(s<29||s>LAP-62)?.21:.8+2.34*Math.sin(s*.042)**2;
    return track(s).y-.29+Math.min(1,v*1.57)*rise-.25*Math.cos(s*.84)*v-7*v**5;
  }
  // The circuit runs from z=56 to z=235. Centre the floor on the circuit
  // so even the trees 85 m behind the hairpin have soil under their roots.
  const cells=150;
  const hills=grid(cells,cells,(u,v)=>{
    const x=(u-.5)*500,z=(v-.5)*500+145;
    return [x,terrain(x,z),z];
  });
  function soil(x,z){
    const u=(x+250)/500*cells,v=(z+105)/500*cells;
    const i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j;
    const k=j*(cells+1)+i,heights=hills.attributes.position;
    // Interpolate on the same triangle diagonal as grid().
    return heights.getY(k)*(1-Math.max(a,b))+heights.getY(k+cells+2)*Math.min(a,b)
      +heights.getY(k+(a>b?1:cells+1))*Math.abs(a-b);
  }
  // Draw banks and hills after cars and asphalt to skip hidden projections.
  const floor=mesh(world,hills,grass);
  const terrainMeshes=[floor];
  floor.renderOrder=3;
  floor.receiveShadow=true;
  for(const sign of [-1,1]) {
    const g=grid(900,9,(u,v)=>{
      const s=u*LAP;
      const width=sign*(8.4+v*22+(sign>0?runoff(s):0));
      const p=track(s,width);
      return [p.x,bank(s,8.4+v*22),p.z];
    });
    const verge=mesh(world,g,grass);
    terrainMeshes.push(verge);
    verge.renderOrder=2;
    verge.receiveShadow=true;
  }
  floor.layers.set(1);
  return woodland(world,plants,lanes,soil,bank,wet,terrainMeshes);
}
