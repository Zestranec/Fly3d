import assert from 'node:assert/strict';
import {puddleDepth,puddles} from '../src/puddles.js';
import {scenario,DRIVE} from '../src/scenario.js';
import {pose,LAP} from '../src/physics.js';
import {TRACKS} from '../src/model.js';
import {tyres,historyRows} from '../src/tyres.js';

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
  const {path,count,hz}=tyres(plan,plan.cars.map(()=>car)),stride=4*(count+1);
  const replay=scenario(config);
  let strikes=0,peak=0;
  for(const c of plan.cars){
    for(let i=DRIVE*hz;i>=0;i--){
      const p=pose(plan,c,i/hz),yaw=p.yaw-p.roadYaw;
      const k=(historyRows*c.i+4)*stride+4*i;
      const a=Math.cos(yaw),b=Math.sin(yaw);
      for(const [axle,{x,z}] of [car.front,car.rear].entries())for(const j of [0,1]){
        const side=j?Math.abs(z):-Math.abs(z);
        const expected=puddleDepth(p.s-2.33+x*a+side*b,p.lane-x*b+side*a,wet);
        assert.ok(Math.abs(path[k+2*axle+j]-expected)<1e-6);
      }
      if(Math.abs(path[k]-path[k+1])>.18)strikes++;
      if(!i || p.finish || !wet)assert.equal(p.tug,0);
      peak=Math.max(peak,Math.abs(p.tug));
      if(i%11===0)assert.deepEqual(p,pose(replay,replay.cars[c.i],i/hz));
    }
  }
  assert.ok(wet ? strikes>0 : strikes===0);
  assert.ok(wet===1 ? peak>.25 && peak<.85 : wet ? peak>0 && peak<.22 : peak===0);
  console.log(weather,{strikes,peak});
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
