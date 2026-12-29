import assert from 'node:assert/strict';
import {tyres,excessSpeed,historyRows} from '../src/tyres.js';
import {gearbox} from '../src/transmission.js';
import {Director} from '../src/camera.js';
import {TRACKS} from '../src/model.js';
import {LAP,racingLine,surfaceWater,frame} from '../src/physics.js';
import {playback} from '../src/replay.js';
import {scenario,fixture,DRIVE,TOTAL} from '../src/scenario.js';

const degrees=r=>r*180/Math.PI;
const wrap=r=>Math.atan2(Math.sin(r),Math.cos(r));
const magnitude=r=>Math.abs(degrees(wrap(r)));
for(let s=0;s<LAP;s++){
  const lane=racingLine(s);
  const water=(w,offset)=>surfaceWater(s,lane+offset,TRACKS[w].wet);
  assert.equal(water('dry',0),0);
  assert.ok(water('drying',0)>0 && water('drying',0)<water('drying',4));
  assert.ok(water('drying',-4)<water('rain',0) && water('rain',0)<=1);
}

// Compare identical grids and order to separate traction from the drawn result.
const stats={};
for(const weather of ['dry','drying','rain']){
  const pilots=stats[weather]=[0,1,2].map(()=>({drift:0,spin:0,launch:0,counter:0,count:0}));
  for(let seed=0;seed<25;seed++){
    const plan=scenario({weather,pilot:0,goal:'winner',seed},[0,1,2]);
    if(plan.impact || plan.touch.length)continue;
    for(let n=0;n<DRIVE*20;n++)for(const p of frame(plan,n/20)){
      const sample=pilots[p.i];
      for(const value of [p.water,p.wheelspin,p.skid])assert.ok(value>=0 && value<=1);
      if(!n)assert.equal(p.skid,0);
      if(n===20)sample.launch+=p.s;
      sample.spin+=p.wheelspin;
      sample.drift+=Math.abs(degrees(p.drift));
      if(p.steer*p.drift<0 && Math.abs(p.drift)>.05)sample.counter++;
      sample.count++;
    }
  }
}
for(const i of [0,1,2]){
  const [dry,damp,rain]=[stats.dry[i],stats.drying[i],stats.rain[i]];
  assert.equal(dry.count,rain.count);
  assert.ok(dry.launch>damp.launch && damp.launch>rain.launch);
  assert.ok(dry.drift<damp.drift && damp.drift<rain.drift);
  assert.ok(dry.spin<damp.spin && damp.spin<rain.spin);
  assert.ok(rain.counter>0 && rain.counter>dry.counter);
  console.log('Mean absolute slip angle (degrees), pilot',i,
    [dry,damp,rain].map(s=>+(s.drift/s.count).toFixed(2)));
}
assert.ok(stats.rain[0].drift>stats.rain[2].drift && stats.rain[2].drift>stats.rain[1].drift);
// Check the same grid and the same bend with no collision or scripted error.
const comparison=['dry','drying','rain'].map(weather=>{
  const plan=scenario({weather,pilot:0,goal:'winner',seed:204});
  assert.deepEqual(plan.order,[0,1,2]);
  assert.ok(!plan.impact && !plan.touch.length && !plan.cars.some(c=>c.error));
  const history=tyres(plan),drive=gearbox(plan);
  assert.equal(history.spin(0,-1),0);
  // The GPU samples this table by driver, even when the running order
  // changes. Check several time slices against the physics and tyre tracks.
  const {path,count,hz}=history,stride=4*(count+1);
  assert.equal(path.length,stride*historyRows*3);
  assert.ok(path.every(Number.isFinite));
  for(const n of [0,1,37,240,497,820,count])for(const p of frame(plan,n/hz)){
    const k=historyRows*stride*p.i+4*n;
    for(const [j,value] of [p.x,p.y,p.z,p.speed].entries())assert.equal(path[k+j],Math.fround(value));
    assert.ok(Math.abs(path[k+stride]-Math.cos(p.yaw))<1e-6);
    assert.ok(Math.abs(path[k+stride+1]-Math.sin(p.yaw))<1e-6);
    for(const j of [0,1]){
      const water=path[k+3*stride+j];
      const theta=p.yaw-p.roadYaw,u=Math.cos(theta),v=Math.sin(theta),d=j?.84:-.84;
      const expected=surfaceWater(p.s-2.33-1.42*u+d*v,p.lane+1.42*v+d*u,TRACKS[weather].wet);
      assert.equal(water,Math.fround(expected));
      assert.equal(water>0,weather!=='dry');
    }
  }
  const me=t=>frame(plan,t).find(p=>p.i===0);
  const launch=me(1),dash=drive(1,launch);
  assert.equal(dash.kmh,launch.speed*3.6);
  assert.ok(history.spin(0,1.1)>=history.spin(0,1));
  assert.ok(Math.abs((history.spin(0,1.01)-history.spin(0,.99))/.02-launch.scale*excessSpeed(launch))<.03);
  let lo=6,hi=7;
  for(let n=0;n<20;n++){
    const t=(lo+hi)/2;
    if(me(t).s<200)lo=t;else hi=t;
  }
  const corner=me(hi);
  return {weather,drift:+Math.abs(degrees(corner.drift)).toFixed(2),kmh:+(corner.speed*3.6).toFixed(1),launch:launch.s,slip:history.spin(0,1.5)};
});
console.log('Same corner at 200 m, driver 0, seed 204',comparison);
for(let i=1;i<comparison.length;i++){
  const a=comparison[i-1],b=comparison[i];
  assert.ok(a.drift<b.drift && a.slip<b.slip && a.launch>b.launch && a.kmh>b.kmh);
}
const spin={weather:'dry',pilot:0,seed:1,goal:'winner'};
spin.seed=fixture(spin,'spin');
const incident=scenario(spin);
const struck=dt=>frame(incident,incident.impact.at+dt).find(p=>p.i===spin.pilot);
assert.ok(struck(1.325).skid>.9 && struck(2.6).skid<.1);

// Measure the rendered clock including the slowdown over the line. A cut
// to an incident or a different car after retirement is intentional.
const max={camera:0,vehicle:0,change:0,translation:0,lens:0};
let tested=0;
function run(config,fps,measure) {
  const round=playback({config,order:scenario(config).order}),dir=new Director();
  const camera=dir.camera,snapshots=[];
  let prev,previousYaw,previousStep;
  for(let i=0;i<TOTAL*fps;i++){
    const {t,order}=round.sample(i/fps);
    dir.race(round.plan,order,t,1/fps,!i);
    const yaw=order.slice().sort((a,b)=>a.i-b.i).map(p=>p.yaw);
    if(measure && prev){
      max.camera=Math.max(max.camera,degrees(camera.quaternion.angleTo(prev.rotation)));
      max.translation=Math.max(max.translation,camera.position.distanceTo(prev.eye));
      max.lens=Math.max(max.lens,Math.abs(camera.fov-prev.fov));
      const step=yaw.map((a,j)=>wrap(a-previousYaw[j]));
      max.vehicle=Math.max(max.vehicle,...step.map(magnitude));
      if(previousStep)max.change=Math.max(max.change,...step.map((a,j)=>magnitude(a-previousStep[j])));
      previousStep=step;
    }
    if(i%(fps/10)===0)snapshots.push([...camera.position,...camera.quaternion,camera.fov,...yaw]);
    previousYaw=yaw;
    prev={rotation:camera.quaternion.clone(),eye:camera.position.clone(),fov:camera.fov};
  }
  return snapshots;
}
for(const [w,h] of [[1440,900],[390,844]]){
  globalThis.innerWidth=w;globalThis.innerHeight=h;
  const demo={weather:'drying',seed:145,pilot:2,goal:'top2'};
  const reference=run(demo,60,true);
  for(const fps of [30,120])assert.deepEqual(run(demo,fps,false),reference);
  for(let seed=0;seed<36;seed++){
    const config={weather:['dry','drying','rain'][Math.floor(seed/3)%3],pilot:seed%3,goal:'winner',seed};
    const plan=scenario(config);
    if(plan.impact || plan.order.length<3)continue;
    run(config,60,true);
    tested++;
  }
}
console.log('Clean races at 60 Hz',tested,max);
assert.ok(tested>=20 && max.camera<5 && max.vehicle<5 && max.change<.8);
assert.ok(max.translation<2.6 && max.lens<.4);
