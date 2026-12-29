import assert from 'node:assert/strict';
import {puddleDepth,puddles} from '../src/puddles.js';
import {scenario,DRIVE} from '../src/scenario.js';
import {pose,LAP} from '../src/physics.js';
import {TRACKS} from '../src/model.js';
import {tyres,historyRows} from '../src/tyres.js';
import {wheelWakes,remaining,refill} from '../src/wake.js';

const {field,width,height,span}=puddles;
for(let i=0;i<width;i+=31)for(let j=0;j<height;j+=7){
  const s=(i+.5)*LAP/width,z=((j+.5)/height-.5)*span;
  const expected=field[i+j*width]/255;
  assert.ok(Math.abs(puddleDepth(s,z,1)-expected)<1e-10);
  assert.ok(Math.abs(puddleDepth(s-LAP,z,1)-expected)<1e-10);
  assert.equal(puddleDepth(s,z,0),0);
  assert.ok(puddleDepth(s,z,.47)<=expected+1e-10);
}
for(const z of [-8,-3,0,3,8])assert.equal(puddleDepth(0,z,1),0);
const coverage=wet=>{
  let damp=0;
  for(let n=0;n<field.length;n++){
    const z=((Math.floor(n/width)+.5)/height-.5)*span;
    if(puddleDepth((n%width+.5)*LAP/width,z,wet)>.14)damp++;
  }
  return damp*span/(13.6*field.length);
};
const rain=coverage(1),drying=coverage(.47);
assert.ok(rain>.14 && rain<.31 && drying>.01 && drying<rain*.35);
console.log('Road area at depth > 0.14',{rain,drying});

// Test the four values consumed by each spray emitter independently.
const car={front:{x:1.55,z:-.79},rear:{x:-1.38,z:.87}};
for(const weather of ['dry','drying','rain']){
  const config={weather,seed:54,pilot:2,goal:'winner'};
  const plan=scenario(config),wet=TRACKS[weather].wet;
  const {path,count,hz,wakes}=tyres(plan,plan.cars.map(()=>car)),stride=4*(count+1);
  assert.equal(Boolean(wakes),wet>0);
  const replay=scenario(config);
  let strikes=0,peak=0,reduced=0;
  for(const c of plan.cars){
    for(let i=DRIVE*hz;i>=0;i--){
      const p=pose(plan,c,i/hz),yaw=p.yaw-p.roadYaw;
      const k=(historyRows*c.i+4)*stride+4*i;
      const a=Math.cos(yaw),b=Math.sin(yaw);
      for(const [axle,{x,z}] of [car.front,car.rear].entries())for(const j of [0,1]){
        const side=j?Math.abs(z):-Math.abs(z);
        const s=p.s-2.33+x*a+side*b,lane=p.lane-x*b+side*a;
        const depth=puddleDepth(s,lane,wet),wheel=2*axle+j;
        const expected=depth*(wakes?.available(c.i*4+wheel,s,lane,i/hz)??1);
        assert.ok(Math.abs(path[k+wheel]-expected)<1e-6);
        if(depth>.2 && path[k+wheel]<depth*.5)reduced++;
      }
      if(Math.abs(path[k]-path[k+1])>.18)strikes++;
      if(!i || p.finish || !wet)assert.equal(p.tug,0);
      peak=Math.max(peak,Math.abs(p.tug));
      if(i%11===0)assert.deepEqual(p,pose(replay,replay.cars[c.i],i/hz));
    }
  }
  assert.ok(wet ? strikes>0 : strikes===0);
  assert.ok(wet ? reduced>0 : reduced===0);
  if(wakes){
    const again=tyres(replay,replay.cars.map(()=>car));
    assert.deepEqual(wakes.data,again.wakes.data);
    assert.deepEqual(path,again.path);
  }
  assert.ok(wet===1 ? peak>.25 && peak<.85 : wet ? peak>0 && peak<.22 : peak===0);
  console.log(weather,{strikes,peak,reduced});
}

// Two independent channels cut through the first pool. The second car
// arrives in the left groove, after the first front and rear axles.
function pass(order){
  const wakes=wheelWakes(12);
  for(const wheel of order){
    const z=wheel%2?-2.65:-4.25;
    const t=1+(wheel>=4?.53:wheel>=2?.08:0);
    wakes.record(wheel,6,z,t-.1,30);
    wakes.record(wheel,12,z,t+.1,30);
  }
  wakes.finish(1);
  return wakes;
}
const wakes=pass([0,1,2,3,4]);
assert.deepEqual(wakes.data,pass([4,3,2,1,0]).data);
const sampleIndex=Math.round(9*wakes.width/(2*LAP));
const energy=wheel=>wakes.data[(wheel*wakes.width+sampleIndex)*4+3];
assert.ok(energy(0)>.4 && energy(2)<energy(0)*.05);
assert.ok(energy(4)>energy(2) && energy(4)<energy(0)*.25);
const volume=(t,z=-4.25)=>wakes.available(11,9,z,t);
assert.equal(volume(.99),1);
for(const z of [-2.65,-4.25])assert.ok(volume(1.1,z)<.005);
assert.equal(volume(1.1,-3.45),1);
assert.ok(volume(1.5)>.02 && volume(1.5)<.2);
assert.ok(volume(1.54)<volume(1.5));
assert.ok(volume(1.54,-2.65)>volume(1.54));
assert.equal(volume(1.54+refill),1);
assert.equal(wakes.available(11,LAP+9,-4.25,1.1),1);
for(let age=0;age<refill;age+=.01){
  assert.ok(remaining(0,age,.97)<=remaining(0,age+.01,.97));
  assert.ok(remaining(0,age,.97)<=remaining(.15,age,.97));
}

// A synthetic strip under just the right or left wheels should produce
// opposite deflections on the straight, without changing progress.
const original=field.slice();
try{
  const config={weather:'rain',seed:54,pilot:2,goal:'winner'};
  const sample=side=>{
    field.fill(0);
    for(let j=0;j<height;j++){
      const z=side*((j+.5)/height-.5)*span;
      if(z>.25 && z<1.6)field.fill(255,j*width,(j+1)*width);
    }
    const plan=scenario(config);
    return pose(plan,plan.cars[2],2);
  };
  const left=sample(-1),center=sample(0),right=sample(1);
  assert.ok(left.lane<center.lane && center.lane<right.lane);
  assert.ok(left.yaw>center.yaw && center.yaw>right.yaw);
  assert.equal(left.s,center.s);
  assert.equal(right.s,center.s);
}finally{field.set(original)}
