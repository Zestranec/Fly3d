import assert from 'node:assert/strict';
import {PILOTS,TRACKS} from '../src/model.js';
import {scenario,fixture,DRIVE,TOTAL,LIGHTS} from '../src/scenario.js';
import {pose,runoff,EDGE,frame,track,LAP} from '../src/physics.js';
import {playback} from '../src/replay.js';
import {outcome} from '../src/outcome.js';
import {gearbox} from '../src/transmission.js';
import {outfits,stock,plateText,clean,collection,gridCars} from '../src/garage.js';

assert.equal(plateText('НЕ ДОГОНИШЬ😜!'), 'НЕ ДОГОНИШЬ😜');
assert.equal(plateText('01234567890🏎️!'), '01234567890🏎️');
assert.deepEqual(clean({name:'Тест',number:8,paint:0,rims:0}),{...stock,name:'Тест',number:8,paint:0,rims:0});
const legacy={...stock,shape:1,paint:0,wing:false,plate:'ПОЙМАЙ'};
const fleet=collection(legacy);
assert.deepEqual(fleet[1],legacy);
fleet[0].number=77;
fleet[2].plate='ГАЗ!';
assert.deepEqual(collection(fleet[3],structuredClone(fleet)),fleet);
assert.deepEqual(fleet[1],legacy);
for(const car of fleet)for(const pilot of PILOTS.keys()){
  const field=gridCars({car,pilot});
  assert.equal(new Set(field.map(c=>c.shape)).size,3);
  assert.equal(field[pilot].shape,car.shape);
  assert.equal(field[pilot].plate,car.plate);
}
assert.deepEqual(track(0),track(LAP));
const road=Array.from({length:LAP},(_,s)=>track(s));
assert.ok(road.some(p=>p.curve>.04) && road.some(p=>p.curve<-.04));
assert.ok(road.some(p=>p.y>8) && road.some(p=>p.y<-4));
const duel=scenario({weather:'drying',seed:145,pilot:2});
for(const t of [-LIGHTS,-.1,0])assert.ok(frame(duel,t).every(p=>p.speed===0));
assert.deepEqual([1,5,7,16,18].map(t=>frame(duel,t)[0].i),[0,1,2,0,2]);

const counts={off:0,spin:0};
const kits=outfits();
assert.deepEqual(outfits(kits),kits);
assert.deepEqual(outfits([{suit:99,pose:-1}]),kits);
for(const weather of Object.keys(TRACKS)){
  for(let seed=0;seed<3000;seed++){
    const plan=scenario({weather,seed});
    const event=plan.impact;
    if(!event)continue;
    counts[event.type]++;
    const car=plan.cars[event.victim],other=plan.cars[event.attacker];
    const hit=pose(plan,car,event.at),attacker=pose(plan,other,event.at);
    assert.ok(Math.abs(hit.s-attacker.s)<3);
    const side=hit.lane-attacker.lane;
    assert.ok(side>=2.08 && side<2.14);
    for(let i=0;i<190;i++) {
      const dt=i/60;
      const p=pose(plan,car,event.at+dt);
      const barrier=EDGE+runoff(p.s-2.33);
      const radius=2.33*Math.abs(Math.sin(p.yaw))+1.04*Math.abs(Math.cos(p.yaw));
      assert.ok(p.lane+radius<barrier,'barrier '+JSON.stringify({seed,weather,dt,p}));
      if(event.type==='spin')assert.ok(p.lane+radius<EDGE);
    }
    const finish=pose(plan,car,DRIVE);
    if(event.type==='off'){
      assert.ok(!finish.finish && finish.dnf && finish.lane>12 && finish.speed<.01);
    }else{
      assert.ok(finish.finish && !finish.dnf && Math.abs(finish.lane)<6);
      assert.ok(Math.abs(pose(plan,car,event.at+1.325).slip+Math.PI)<.001);
    }
  }
  for(const pilot of PILOTS.keys())for(const kind of Object.keys(counts)){
    const cfg={weather,pilot,seed:1,car:stock,goal:'top2'};
    cfg.seed=fixture(cfg,kind);
    const plan=scenario(cfg),order=outcome(cfg);
    const play=playback({config:cfg,order}),drive=gearbox(plan);
    assert.equal(plan.impact.type,kind);
    assert.equal(plan.impact.victim,pilot);
    assert.deepEqual(order,plan.order);
    assert.equal(play.length,TOTAL);
    let prev=-LIGHTS,slow=1;
    const gears=new Set();
    for(let j=1;j<=TOTAL*60;j++){
      const {t,me,lost}=play.sample(j/60),delta=t-prev;
      assert.ok(delta>0 && delta<.023);
      prev=t;slow=Math.min(slow,delta*60);
      const d=drive(t,me);
      assert.ok(d.kmh>=0 && d.kmh<300 && d.rpm>=900 && d.rpm<=8300);
      if(kind==='spin' && t<plan.impact.at+2.5)assert.equal(lost,false);
      gears.add(d.gear);
    }
    assert.ok(slow<.3 && gears.size>=3);
    assert.equal(play.sample(LIGHTS+DRIVE).t,DRIVE);
    const final=play.sample(TOTAL);
    assert.equal(final.me.dnf,kind==='off');
    assert.equal(drive(final.t,final.me).gear===0,kind==='off');
  }
}
console.log('Impacts in 9,000 races',counts);
