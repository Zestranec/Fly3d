import {LAP} from './circuit.js';
import {puddleDepth} from './puddles.js';

// Each wheel crosses a section once in the sprint. Reserve a second lap for
// the run past the flag, so it cannot overwrite the launch. This is a small
// immutable map of events, not a framebuffer that depends on previous frames.
export const columns=2048,refill=1.18;
const step=LAP/columns;
function smooth(a,b,x){
  const u=Math.min(1,Math.max(0,(x-a)/(b-a)));
  return u*u*(3-2*u);
}

// Fraction of standing water left after one pass. Water advances from
// both banks and the floor of the groove gradually submerges again.
export function remaining(offset,age,pressure){
  if(age<0 || age>=refill || !pressure)return 1;
  const fill=smooth(.04,refill,age);
  const radius=(.17+.075*pressure)*(1-.67*fill);
  return 1-pressure*(1-fill)*(1-smooth(.53*radius,radius,Math.abs(offset)));
}

export function wheelWakes(rows,laps=2){
  const width=columns*laps;
  const data=new Float32Array(4*width*rows);
  const last=new Float64Array(4*rows);
  function record(wheel,s,z,t,speed){
    const k=4*wheel,a=last[k],b=last[k+1],start=last[k+2],v=last[k+3];
    if(t>0 && s>a){
      // Sweep the entire segment, even if a fast tyre has covered more
      // than a metre between two consecutive 48 Hz poses.
      const end=Math.min(width-1,Math.floor(s/step));
      for(let i=Math.max(0,Math.floor(a/step)+1);i<=end;i++){
        const x=i*step,f=(x-a)/(s-a),lane=b+f*(z-b);
        const p=4*(wheel*width+i),velocity=v+f*(speed-v);
        data[p]=start+f*(t-start);
        data[p+1]=lane;
        data[p+2]=.97*smooth(.6,12,velocity);
      }
    }
    last[k]=s;last[k+1]=z;last[k+2]=t;last[k+3]=speed;
  }
  // Evaluate earlier crossings by the other wheels relative to this
  // contact. Multiplicative deficits are independent of driver array order.
  function available(wheel,s,z,t){
    const u=s/step,i=Math.floor(u),f=u-i;
    if(i<0 || i>=width-1)return 1;
    let water=1;
    for(let j=0;j<rows;j++){
      if(j===wheel)continue;
      const k=4*(j*width+i);
      if(!data[k] || !data[k+4])continue;
      const age=t-(data[k]+(data[k+4]-data[k])*f);
      if(age<=0 || age>=refill)continue;
      const offset=z-(data[k+1]+(data[k+5]-data[k+1])*f);
      if(Math.abs(offset)>.25)continue;
      water*=remaining(offset,age,data[k+2]+(data[k+6]-data[k+2])*f);
    }
    return water;
  }
  function finish(wet){
    // The energy sent into the wave depends on water available just
    // before contact. In particular a rear tyre often follows a front one.
    for(let j=0;j<rows;j++)for(let i=0;i<width;i++){
      const k=4*(j*width+i);
      if(!data[k+2])continue;
      const depth=puddleDepth(i*step,data[k+1],wet);
      if(depth)data[k+3]=depth*available(j,i*step,data[k+1],data[k]);
    }
  }
  return {data,width,rows,record,available,finish};
}
