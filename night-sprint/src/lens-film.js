import {random} from './random.js';
import {clamp,ease} from './physics.js';

// Use arc length, including on hairpins. Check where the other driver's
// tyres actually crossed our section of road rather than their current lane.
export function wake(motion,driver,n){
  const k=n*3,me=motion.cars[driver].trace;
  const s=me[k],speed=me[k+2];
  let amount=0,bias=0;
  if(speed>4)for(let i=0;i<motion.cars.length;i++){
    if(i===driver)continue;
    const source=motion.cars[i].trace,gap=source[k]-s;
    if(gap<=2.4||gap>=39)continue;
    let j=k;
    while(j>0&&source[j]>s)j-=3;
    if(j===k)continue;
    const f=clamp((s-source[j])/Math.max(.001,source[j+3]-source[j]));
    const lane=source[j+1]+(source[j+4]-source[j+1])*f;
    const offset=lane-me[k+1];
    const spray=ease(2.4,5.6,gap)*(1-ease(14,39,gap))*ease(5,23,source[j+2])
      *(1-ease(.7,4.35+.19*gap,Math.abs(offset)));
    if(spray>amount){amount=spray;bias=clamp(offset*.105,-.36,.36)}
  }
  return {speed,bias,amount:amount*ease(4,22,speed)};
}

// Only the thin film on the lens needs persistent, colliding beads.
// Bake its control points once, on the same clock as the tyre history.
// A frame, replay or seek then costs a single time uniform on the GPU.
export function filmTracks(motion,driver,seed,aspect){
  const {hz,count}=motion,dt=1/hz,slots=120;
  const data=new Float32Array((count+1)*slots*4),active=new Uint8Array(count+1);
  const width=Math.max(1,aspect),height=Math.max(1,1/aspect);
  const next=random(seed^0x57ab31e1),fine=random(seed^0x7ab5c41d);
  const beads=[],free=Array.from({length:slots},(_,i)=>slots-1-i);
  let charge=0,merges=0;
  function bead(x,y,r,vx,vy){
    if(free.length)beads.push({slot:free.pop(),x,y,r,vx,vy,age:0,
      life:1.55+next()*1.7,pin:.49+next()*.51});
  }
  for(let n=0;n<=count;n++){
    const {amount,bias,speed}=wake(motion,driver,n);
    const air=Math.min(3.2,(speed/29)**2);
    charge+=amount*dt*(56+23*air);
    while(charge>=1){
      charge--;
      const x=(next()-.5+bias*.63)*width*.97,y=(next()-.5)*height*.94;
      // Preserve the driver's sightline through the centre of a dense spray.
      const center=1-.42*(1-ease(.05,.21,Math.hypot(x,y+.08)));
      const r=(.005+next()**2*.022)*center;
      bead(x,y,r,(next()-.5)*.11,(next()-.5)*.11);
      // A tiny secondary splash lands just outside the original bead.
      if(next()<.62){
        const angle=next()*Math.PI*2,u=Math.cos(angle),v=Math.sin(angle);
        const d=r*(1.38+next()*.82);
        bead(x+d*u,y+d*v,r*(.24+.38*next()),-.1*u,-.1*v);
      }
    }
    // A second stream of much finer spray: slow, short-lived specks.
    if(fine()<amount*.86&&free.length>12){
      const size=.0026+fine()*.0039;
      beads.push({slot:free.pop(),x:(fine()-.5)*width,y:(fine()-.5)*height,
        vx:0,vy:0,r:size,pin:.91,age:0,life:.84+fine()*.94});
    }
    const retired=[];
    for(let i=beads.length-1;i>=0;i--){
      const b=beads[i];
      b.age+=dt;
      // Small beads cling at low speed. Air drag increases with v², while
      // gravity pulls larger drops down and lets them collect smaller ones.
      const slide=clamp((b.r*46+air*.45-b.pin*.59)*1.5);
      const wind=air*(.21+slide*.89);
      b.vx+=(wind*(b.x+.024*Math.sin(b.slot*4.3+b.age*6))-b.vx)*.19;
      b.vy+=(wind*b.y-.113*slide-b.vy)*.19;
      b.x+=b.vx*dt;b.y+=b.vy*dt;
      if(Math.abs(b.x)>width*.5+2*b.r||Math.abs(b.y)>height*.5+2*b.r||b.age>b.life){
        retired.push(b.slot);beads.splice(i,1);
      }
    }
    for(let i=0;i<beads.length;i++){
      const a=beads[i];
      for(let j=beads.length-1;j>i;j--){
        const b=beads[j],dx=b.x-a.x,dy=b.y-a.y,reach=(a.r+b.r)*.88;
        if(dx*dx+dy*dy>=reach*reach)continue;
        // A single bead inherits the combined volume and momentum.
        const mass=a.r**3+b.r**3,f=b.r**3/mass;
        a.x+=dx*f;a.y+=dy*f;
        a.vx+=(b.vx-a.vx)*f;a.vy+=(b.vy-a.vy)*f;
        a.r=Math.cbrt(mass);
        a.age+=(b.age-a.age)*f;
        retired.push(b.slot);beads.splice(j,1);merges++;
      }
      const k=(n*slots+a.slot)*4;
      data[k]=a.x/width+.5;data[k+1]=a.y/height+.5;
      data[k+2]=a.r*ease(0,.06,a.age)*(1-ease(a.life-.45,a.life,a.age));
      data[k+3]=a.pin;
    }
    active[n]=beads.length;
    free.push(...retired);
  }
  return {data,slots,active,merges};
}
