import assert from 'node:assert/strict';
import {inflateSync} from 'node:zlib';
import {bodies,collection,gridCars,stock} from '../src/garage.js';
import {club} from '../src/club-data.js';

// Old indices are persisted in the active profile and in race snapshots.
assert.deepEqual(bodies.slice(0,8),['V12','RS','LM','GTX','S8','XR','LMP','GT3']);
const previous=collection({...stock,shape:3,name:'Север',plate:'ПОЕХАЛИ'}).slice(0,8);
for(const active of previous){
  const fleet=collection(active,previous);
  assert.deepEqual(fleet.slice(0,8),previous);
  assert.equal(fleet.length,11);
  for(const car of fleet)for(const pilot of [0,1,2]){
    const grid=gridCars({pilot,car}).map(c=>c.shape);
    assert.equal(grid[pilot],car.shape);
    assert.equal(new Set(grid).size,3);
    if(car.shape>=8)assert.deepEqual(grid.sort((a,b)=>a-b),[8,9,10]);
  }
}

for(const [i,entry] of club.entries()){
  const bytes=inflateSync(Buffer.from(entry.data,'base64'));
  let at=0,triangles=0;
  for(const [part,material,n,count,flags] of entry.parts){
    const axle=['front','rear'].indexOf(part);
    if(axle>=0&&material==='Tyre'){
      const radius=entry.axles[axle][1];
      let outer=0;
      for(let j=0;j<n;j++){
        const k=at+j*6;
        outer=Math.max(outer,Math.hypot(bytes.readInt16LE(k),bytes.readInt16LE(k+2))/10000);
      }
      assert.ok(Math.abs(outer-radius)<.006,'tyre does not meet the road');
    }
    at+=9*n;
    for(let j=0;j<count;j++)assert.ok(bytes.readUInt16LE(at+2*j)<n);
    at+=count*2+n*((flags&2?4:0)+(flags&4?1:0));
    triangles+=count/3*(axle>=0||part.startsWith('brake')?2:1);
  }
  assert.equal(at,bytes.length);
  assert.ok(entry.parts.some(([part,m])=>part==='door'&&m==='Paint'));
  assert.ok(entry.parts.some(([,m])=>m==='Glass_Clear'));
  console.log(bodies[8+i],triangles,'triangles');
}
