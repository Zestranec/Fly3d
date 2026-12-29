import {pose,clamp,surfaceWater} from './physics.js';
import {TOTAL,LIGHTS} from './scenario.js';
import {TRACKS} from './model.js';
import {puddleDepth} from './puddles.js';

export const historyRows=5;

// Difference between tread speed and ground speed (m/s) under power.
export const excessSpeed=p=>p.wheelspin*(8+Math.min(10,p.speed*.38));

// Sample the contact patches in simulation time so wheel angle, water trails
// and spray all survive slow motion, a skipped frame or seeking in a replay.
export function tyres(plan,vehicles){
  const wet=TRACKS[plan.config.weather].wet;
  const hz=48,count=Math.ceil((TOTAL-LIGHTS)*hz);
  // Five RGBA rows per driver. Reuse the wheel history pass for the GPU
  // emitters. This table is immutable for the entire race, including seeks.
  const stride=4*(count+1),path=new Float32Array(stride*historyRows*plan.cars.length);
  const cars=plan.cars.map(car=>{
    const rear=vehicles?.[car.i].rear??{x:-1.42,z:.84};
    const front=vehicles?.[car.i].front??{x:1.42,z:.84};
    const distance=[0],sides=[[],[]];
    const trace=wet===1?new Float32Array(3*(count+1)):null;
    const start=car.i*historyRows*stride;
    let last=0,gravel=1e4;
    for(let i=0;i<=count;i++){
      const p=pose(plan,car,i/hz),delta=excessSpeed(p)*p.scale;
      if(trace)trace.set([p.s,p.lane,p.speed],3*i);
      if(p.lane>10)gravel=Math.min(gravel,i/hz);
      if(i)distance.push(distance[i-1]+(last+delta)*.5/hz);
      last=delta;
      const cos=Math.cos(p.yaw),sin=Math.sin(p.yaw);
      const sideAngle=p.yaw-p.roadYaw;
      const u=Math.cos(sideAngle),v=Math.sin(sideAngle);
      const k=start+i*4;
      path.set([p.x,p.y,p.z,p.speed],k);
      path.set([cos,sin,u*p.slope,v*p.slope],k+stride);
      path[k+2*stride+3]=p.accel;
      path[k+3*stride+2]=p.skid;
      path[k+3*stride+3]=p.dnf?0:1;
      for(let j=0;j<2;j++){
        const d=(j?1:-1)*Math.abs(rear.z);
        const along=rear.x*u+d*v,offset=-rear.x*v+d*u;
        const water=surfaceWater(p.s-2.33+along,p.lane+offset,wet);
        path[k+3*stride+j]=water*(1-clamp((Math.abs(p.lane+offset)-8)/2));
        // Separate contacts keep a glancing strike on one side of the car.
        const f=(j?1:-1)*Math.abs(front.z);
        path[k+4*stride+j]=puddleDepth(p.s-2.33+front.x*u+f*v,p.lane-front.x*v+f*u,wet);
        path[k+4*stride+2+j]=puddleDepth(p.s-2.33+along,p.lane+offset,wet);
        const speed=clamp((p.speed+delta/p.scale-1)/36);
        sides[j].push({x:p.x+rear.x*cos+d*sin,y:p.y+along*p.slope,z:p.z-rear.x*sin+d*cos,
          cos,sin,water,speed,skid:p.skid});
      }
    }
    for(let i=0;i<=count;i++){
      const k=start+i*4,a=i?k-4:k,b=i<count?k+4:k;
      for(let j=0;j<3;j++)path[k+2*stride+j]=(path[b+j]-path[a+j])*hz*4/(b-a);
    }
    return {distance,sides,gravel,trace};
  });
  return {cars,hz,count,path,spin(id,t){
    const s=cars[id].distance,k=clamp(t*hz,0,count),i=Math.min(count-1,Math.floor(k));
    return s[i]+(s[i+1]-s[i])*(k-i);
  }};
}
