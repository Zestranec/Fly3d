import {clamp,pose,ease} from './physics.js';
import {excessSpeed} from './tyres.js';
import {LIGHTS,TOTAL} from './scenario.js';

// Speeds at 8,000 rpm. The gap between upshift and downshift thresholds
// prevents gear hunting. Precompute at a fixed rate for seeks and slow motion.
const limits=[0,68,103,141,179,219,292];
export function gearbox(plan,pilot=plan.config.pilot) {
  const car=plan.cars[pilot], shifts=[];
  let gear=0,last=-Infinity;
  for(let k=0;k<=TOTAL*60;k++) {
    const t=k/60-LIGHTS,p=pose(plan,car,t),speed=p.speed*3.6;
    if(t-last<.18)continue;
    let next=gear;
    if(t<.25)next=1;
    else if(p.dnf || speed<3)next=0;
    else if(!gear)next=1+limits.slice(1,6).filter(v=>speed>v*.96).length;
    else if(gear<6 && speed>limits[gear]*.96)next++;
    else if(gear>1 && speed<limits[gear-1]*.846)next--;
    if(next!==gear || !shifts.length) {
      shifts.push({t,from:gear,to:next});last=t;gear=next;
    }
  }
  return (t,p)=>{
    let index=shifts.length-1;
    while(index>0 && shifts[index].t>t)index--;
    const {t:when,from,to}=shifts[index],age=t-when;
    const kmh=Math.max(0,p.speed*3.6);
    const driven=kmh+3.6*excessSpeed(p);
    const rev=g=>g?clamp(driven*8000/limits[g],1100,8300):950;
    const mix=from?ease(0,.122,age):1;
    const hold=(1-ease(.04,1.04,t))*(2050+3450*ease(-1.9,-.35,t)+410*Math.sin(32*t));
    const rpm=Math.round(Math.max(hold,rev(from)*(1-mix)+rev(to)*mix));
    return {kmh,gear:to,rpm,shift:from>0 && to>0 && age<.14,age};
  };
}
