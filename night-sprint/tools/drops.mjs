import assert from 'node:assert/strict';
import {filmTracks,wake} from '../src/lens-film.js';
import {tyres} from '../src/tyres.js';
import {scenario} from '../src/scenario.js';

const config={seed:54,pilot:2,goal:'winner',weather:'rain'};
const motion=tyres(scenario(config));
for(const weather of ['dry','drying']){
  const idle=tyres(scenario({...config,weather}));
  assert.ok(idle.cars.every(c=>c.trace===null));
}
for(const aspect of [1366/768,390/844]){
  const film=filmTracks(motion,config.pilot,config.seed,aspect);
  assert.deepEqual(filmTracks(motion,config.pilot,config.seed,aspect).data,film.data);
  assert.equal(film.active[0],0);
  assert.ok(film.merges>0&&film.data.every(Number.isFinite));
  assert.ok(Math.max(...film.active)>25);
  console.log('Rain, seed 54',aspect,{peak:Math.max(...film.active),merges:film.merges});
}

// Identical spray for one second, then a clear road at two different speeds.
function pursuit(speed=24,offset=0,gap=10){
  const hz=48,count=hz*6;
  const cars=[0,1].map(id=>{
    const trace=new Float32Array(3*(count+1));
    let s=id*gap;
    for(let n=0;n<=count;n++){
      const v=n<=hz?24:speed;
      trace.set([s,id*offset,v],3*n);
      s+=v/hz;
    }
    return {trace};
  });
  return {hz,count,cars};
}
for(const m of [pursuit(24,7),pursuit(24,0,50),pursuit(24,0,0)])
  assert.equal(wake(m,0,48).amount,0);
const run=pursuit();
assert.equal(wake(run,0,48).amount,1);
assert.equal(wake(run,1,48).amount,0);
// The rival moved aside after passing our position. Its wake is still here.
run.cars[1].trace[48*3+1]=8;
assert.equal(wake(run,0,48).amount,1);
function clear(speed){
  const m=pursuit(speed);
  // Step out of the trail.
  for(let n=m.hz+1;n<=m.count;n++)m.cars[0].trace[n*3+1]=8;
  const {active}=filmTracks(m,0,17,1.7);
  assert.ok(active[m.hz]>20);
  assert.equal(active.at(-1),0);
  return active[m.hz*2];
}
const slow=clear(12),fast=clear(51);
assert.ok(slow>fast);
console.log('Beads remaining 1 s after leaving the spray',{slow,fast});
