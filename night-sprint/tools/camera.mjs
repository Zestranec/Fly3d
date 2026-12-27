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
    for(let n=-15;n<=195;n++) {
      const t=n/10, f=frame(plan,t);
      dir.race(plan,f,t,.1,n===-15);
      const me=f.find(p=>p.i===pilot);
      if(me.dnf && me.dt>2.65)continue;
      dir.camera.updateMatrixWorld();
      point.set(me.x,.66,me.z).project(dir.camera);
      total++;
      const x=Math.abs(point.x),y=Math.abs(point.y);
      maxX=Math.max(maxX,x);maxY=Math.max(maxY,y);
      if((x>.93||y>.90||point.z>1)&&missed++<1)console.log(seed,t,point);
    }
  }
  console.log(w,h,{missed,total,maxX,maxY});
  assert.equal(missed,0);
}
