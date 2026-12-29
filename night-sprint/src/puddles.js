import {LAP} from './circuit.js';
import {random} from './random.js';

// Depressions in the North Loop, measured along and across the road in m.
// The widest ones sit on the flats and in the two hollows at 316 and 557 m.
// Each tuple is centre, longitudinal and transverse radii, and relative depth.
const basins=[
  [9,-3.9,6,2.1,.9],[17,2.4,8,2.1,1],[28,-.85,7,2.4,.95],
  [43,-5.7,9,1.8,.7],[54,1.6,5,1.6,.68],[71,4.7,6,2,.81],
  [88,-1.7,4,2.1,.74],[108,3.8,5,1.6,.61],[123,-3,8,1.9,.87],
  [143,.35,8,2.2,.83],[154,5.1,6,1.8,.74],[171,-3.6,7,2.4,.8],
  [186,1.8,5,1.7,.64],[207,4.9,6,2,.8],[220,-1.2,6,2.2,.83],
  [241,-4.7,7,2,.68],[253,2.3,6,2.1,.86],[277,-.8,7,1.7,.73],
  [292,-4.2,8,2.6,.94],[303,3.1,10,2.8,1],[316,-.9,9,2.4,.96],
  [327,4.8,7,2,.81],[338,-3.7,8,2.1,.82],[355,1.4,6,1.9,.68],
  [377,-2.1,4,1.8,.72],[393,4,5,1.7,.73],[413,-4.1,6,2.3,.77],
  [432,.4,7,2.1,.87],[450,-3.3,6,2.3,.82],[469,3.2,7,1.9,.74],
  [484,-.8,5,1.6,.67],[508,-4.3,5,2,.65],[525,3.8,6,2.1,.71],
  [544,1.2,8,2.4,.82],[556,-3.6,10,2.8,1],[568,3.8,9,2.6,.93],
  [586,-1.4,6,2,.79],[606,4.9,7,2,.82],[619,-3.4,8,2.4,.92],
  [633,1.6,7,2,.87]
];

const width=4096,height=192,span=16;
const field=new Uint8Array(width*height);
const rand=random(0xd13a);
const noise=Float32Array.from({length:256*256},()=>rand()*2-1);
function relief(x,y){
  const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j;
  const a=(i&255)+(j&255)*256,b=((i+1)&255)+(j&255)*256;
  return (noise[a]*(1-u)+noise[b]*u)*(1-v)
    +(noise[(a+256)&65535]*(1-u)+noise[(b+256)&65535]*u)*v;
}

// Rasterise only the bounding boxes. Different scales of relief break up
// the shore and leave narrow channels between neighbouring pools.
function hollow(s,lane,rx,rz,depth){
  const tilt=(rand()-.5)*.84;
  const x0=Math.max(0,Math.floor((s-rx*1.45)*width/LAP));
  const x1=Math.min(width,Math.ceil((s+rx*1.45)*width/LAP));
  for(let i=x0;i<x1;i++){
    const x=(i+.5)*LAP/width,u=(x-s)/rx;
    if(x<1.4||x>LAP-1.4)continue;
    for(let j=0;j<height;j++){
      const z=((j+.5)/height-.5)*span,v=(z-lane)/rz+u*tilt;
      if(Math.abs(z)>6.78 || u*u+v*v>2)continue;
      const level=1-u*u-v*v+.62*relief(x*.54,z*1.1)
        +.36*relief(x*1.8,z*3.1)+.19*relief(x*4.3,z*7.7);
      const k=i+j*width;
      field[k]=Math.max(field[k],Math.min(255,Math.round(level*depth*255)));
    }
  }
}
for(const basin of basins)hollow(...basin);
for(let s=4;s<LAP-3;s+=2+rand()*5){
  const lane=(rand()<.5?-1:1)*(3.6+rand()*3);
  hollow(s,lane,1.2+rand()*4,.36+rand()*1.08,.22+rand()*.45);
}

export const puddles={field,width,height,span};
export const waterLoss=wet=>wet===1?0:wet===0?1:.59;

// Match the GPU's linear filtering at texel centres, including the lap seam.
export function puddleDepth(s,lane,wet){
  if(!wet || Math.abs(lane)>=7)return 0;
  const x=s*width/LAP-.5,y=(lane/span+.5)*height-.5;
  const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j;
  const a=(i&(width-1))+j*width,b=((i+1)&(width-1))+j*width;
  const level=(field[a]*(1-u)+field[b]*u)*(1-v)
    +(field[a+width]*(1-u)+field[b+width]*u)*v;
  return Math.max(0,level/255-waterLoss(wet));
}
