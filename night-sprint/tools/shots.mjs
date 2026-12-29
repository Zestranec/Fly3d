import assert from 'node:assert/strict';
import {PerspectiveCamera,Vector3} from '../../vendor/three.module.js';
import {playback} from '../src/replay.js';
import {shot} from '../src/shots.js';

const camera=new PerspectiveCamera(42,1,.08,930),point=new Vector3();
const seen=new Set(),modes=['auto','chase','reverse','drone','orbit'];
let total=0;
for(const [w,h] of [[1366,768],[390,844],[844,390],[375,667]]){
  globalThis.innerWidth=w;globalThis.innerHeight=h;
  for(let seed=0;seed<18;seed++){
    const driver=seed%3,weather=['dry','rain','drying'][Math.floor(seed/3)%3];
    const movie=playback({config:{seed,pilot:driver,weather,goal:'winner'}});
    const plan=movie.plan,original=JSON.stringify(plan);
    for(let n=0;n<=movie.length*10;n++){
      const {t,order}=movie.sample(n/10);
      let before;
      for(const style of [...modes,'auto']){
        const rig={style,driver,angle:t*1.35,radius:8+3*Math.sin(t),lift:.71+.74*Math.cos(t)};
        const cut=shot(camera,plan,order,t,rig);
        camera.updateMatrixWorld();
        assert.ok(cut.focus>1&&cut.focus<40);
        if(style!=='auto')assert.equal(cut.id,driver);
        if(style==='auto'&&t>=plan.cars[plan.order[0]].finish)assert.equal(cut.id,plan.order[0]);
        if(cut.style==='contact')assert.equal(cut.id,plan.impact.victim);
        if(style==='auto'){
          const pose=[...camera.matrixWorld.elements,...camera.projectionMatrix.elements];
          if(before)assert.deepEqual(pose,before,'camera changed after seeking');
          before=pose;
        }
        seen.add(cut.style);
        const subject=order.find(p=>p.i===cut.id);
        point.set(subject.x,subject.y+.66,subject.z).project(camera);
        assert.ok(Math.abs(point.x)<.75&&Math.abs(point.y)<.8&&Math.abs(point.z)<1);
        total++;
      }
    }
    assert.equal(JSON.stringify(plan),original);
  }
}
for(const mode of ['grid','launch','contact','line','victory','crane','sprint',...modes.slice(1)])assert.ok(seen.has(mode),mode);
console.log(total,'camera samples',...seen);
