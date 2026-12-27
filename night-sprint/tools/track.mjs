import assert from 'node:assert/strict';
import {scenario,DRIVE} from '../src/scenario.js';
import {frame,LAP} from '../src/physics.js';
import {TRACKS} from '../src/model.js';

const bins=[0,0,0,0];
let contacts=0, full=0,peak=0, min=Infinity, count=0;
function overlap(a,b) {
  const x=b.x-a.x,z=b.z-a.z;
  if (x*x+z*z>30) return false;
  const delta=a.yaw-b.yaw,co=1+Math.abs(Math.cos(delta)),si=Math.abs(Math.sin(delta));
  // Oriented footprints, in metres
  return [a,b].every(p=>{
    const c=Math.cos(p.yaw),s=Math.sin(p.yaw);
    return Math.abs(x*c-z*s)<2.33*co+1.04*si && Math.abs(z*c+x*s)<1.04*co+2.33*si;
  });
}
for (const weather of Object.keys(TRACKS)) {
  for (let seed=0;seed<100000;seed++) {
    const plan=scenario({weather,seed});
    const {lead,cars,order}=plan;
    if(lead) bins[lead<=.1?0:lead<=.5?1:lead<=1.5?2:3]++;
    if(order.length===3) { full++; if(plan.touch.length) contacts++; }
    if(seed>=Number(process.argv[2]??500)) continue;
    assert.deepEqual(plan,scenario(plan.config));
    for (const id of order) {
      const t=cars[id].finish;
      const at=time=>frame(plan,time).find(p=>p.i===id);
      assert.ok(Math.abs(at(t).s-LAP)<1e-6 && at(t-.001).s<LAP && at(t+.001).s>LAP);
    }
    const last=frame(plan,DRIVE);
    assert.deepEqual(last.filter(p=>p.finish).map(p=>p.i),order);
    assert.equal(last.filter(p=>p.dnf).length,3-order.length);
    let prev=null;
    for(let n=-30;n<=DRIVE*20;n++) {
      const t=n/20, f=frame(plan,t).sort((a,b)=>a.i-b.i);
      for(const p of f) {
        if(prev) assert.ok(Math.hypot(p.x-prev[p.i].x,p.z-prev[p.i].z)<4,'teleport '+JSON.stringify({seed,weather,t,p}));
        if(t<=0)assert.ok(p.speed===0 && p.s===0);
        if(t>.3 && p.dt<0) min=Math.min(min,p.speed);
        peak=Math.max(peak,p.speed);
        for (const other of f.slice(p.i+1)) {
          if(overlap(p,other) && count++<3) console.log('collision',weather,seed,t,p.i,other.i,p.lane,other.lane,p.s-other.s);
        }
      }
      prev=f;
    }
  }
}
const ratios=bins.map(n=>n/bins.reduce((a,b)=>a+b));
console.log({ratios,contacts:contacts/full,peak,min,count});
ratios.forEach((v,i)=>assert.ok(Math.abs(v-[.12,.38,.35,.15][i])<.005));
assert.ok(Math.abs(contacts/full-.08)<.005 && min>0 && count===0);
