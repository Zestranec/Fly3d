import {pose,clamp,surfaceWater} from './physics.js';
import {TOTAL,LIGHTS} from './scenario.js';
import {TRACKS} from './model.js';

// Difference between tread speed and ground speed (m/s) under power.
export const excessSpeed=p=>p.wheelspin*(8+Math.min(10,p.speed*.38));

// Sample the contact patches in simulation time so wheel angle, water trails
// and spray all survive slow motion, a skipped frame or seeking in a replay.
export function tyres(plan,vehicles){
  const wet=TRACKS[plan.config.weather].wet;
  const hz=48,count=Math.ceil((TOTAL-LIGHTS)*hz);
  const cars=plan.cars.map(car=>{
    const rear=vehicles?.[car.i].rear??{x:-1.42,z:.84};
    const distance=[0],sides=[[],[]];
    let last=0;
    for(let i=0;i<=count;i++){
      const p=pose(plan,car,i/hz),delta=excessSpeed(p)*p.scale;
      if(i)distance.push(distance[i-1]+(last+delta)*.5/hz);
      last=delta;
      const cos=Math.cos(p.yaw),sin=Math.sin(p.yaw);
      const sideAngle=p.yaw-p.roadYaw;
      const u=Math.cos(sideAngle),v=Math.sin(sideAngle);
      for(let j=0;j<2;j++){
        const d=(j?1:-1)*Math.abs(rear.z);
        const along=rear.x*u+d*v,offset=-rear.x*v+d*u;
        const water=surfaceWater(p.s-2.33+along,p.lane+offset,wet);
        const speed=clamp((p.speed+delta/p.scale-1)/36);
        sides[j].push({x:p.x+rear.x*cos+d*sin,y:p.y+along*p.slope,z:p.z-rear.x*sin+d*cos,
          cos,sin,water,speed,skid:p.skid});
      }
    }
    return {distance,sides};
  });
  return {cars,hz,count,spin(id,t){
    const s=cars[id].distance,k=clamp(t*hz,0,count),i=Math.min(count-1,Math.floor(k));
    return s[i]+(s[i+1]-s[i])*(k-i);
  }};
}
