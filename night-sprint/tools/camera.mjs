import {Director} from '../src/camera.js';
import {Vector3} from '../../vendor/three.module.js';
import {scenario} from '../src/scenario.js';
import {frame} from '../src/physics.js';
import assert from 'node:assert/strict';

for(const [w,h] of [[1440,900],[390,844],[844,390],[820,740]]) {
  globalThis.innerWidth=w;globalThis.innerHeight=h;
  const dir=new Director(),point=new Vector3();
  let missed=0,total=0,maxX=0,maxY=0;
  for(let seed=0;seed<90;seed++) {
    const pilot=seed%3;
    const plan=scenario({weather:['dry','rain','drying'][Math.floor(seed/3)%3],pilot,goal:seed%2?'winner':'top2',seed});
    for(let n=-19;n<=199;n++) {
      const t=n/10, f=frame(plan,t);
      dir.race(plan,f,t,.1,n===-19);
      const me=f.find(p=>p.i===pilot);
      // The impact cut follows the struck driver even if the player is
      // ahead. Check both participants at contact and the victim afterwards.
      const collision=dir.mode===9;
      const handoff=me.dnf && me.dt>2.65;
      const subject=collision ? f.find(p=>p.i===plan.impact.victim)
        : handoff ? f.find(p=>p.i===dir.anchor) : me;
      if(handoff)assert.ok(subject.i!==pilot && (!subject.dnf || subject.dt<=2.65));
      dir.camera.updateMatrixWorld();
      if(collision && Math.abs(t-plan.impact.at)<.12){
        const other=f.find(p=>p.i===plan.impact.attacker);
        point.set(other.x,other.y+.66,other.z).project(dir.camera);
        assert.ok(Math.abs(point.x)<.95 && Math.abs(point.y)<.9 && point.z<1);
      }
      point.set(subject.x,subject.y+.66,subject.z).project(dir.camera);
      total++;
      const x=Math.abs(point.x),y=Math.abs(point.y);
      maxX=Math.max(maxX,x);maxY=Math.max(maxY,y);
      if((x>.93||y>.90||point.z>1)&&missed++<1)console.log(seed,t,point);
    }
  }
  console.log(w,h,{missed,total,maxX,maxY});
  assert.equal(missed,0);
}
