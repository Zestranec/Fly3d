import {reflections} from './lightmaps.js';
import {skyFragment} from './atmosphere.js';
import * as T from 'three';
import {woodland} from './vegetation.js';
import {mesh,grid} from './geometry.js';
import {LAP,track,runoff} from './physics.js';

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
  scene.environment=reflections.circuit;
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
