// Offline conversion of the Poly Haven glTF models listed in CREDITS.md.
// Only the packed output is loaded by the game. One draw per prototype/LOD.
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {deflateSync} from 'node:zlib';
import {Vector3} from '../../vendor/three.module.js';
import {random} from '../src/random.js';
const {MeshoptSimplifier:opt}=await import(process.env.MESHOPT_MODULE||'meshoptimizer');
await opt.ready;
const dir=process.argv[2],parts=[],bytes=[];
const xyz=(a,i)=>new Vector3().fromArray(a,3*i);
const randomUnit=random(415);
function source(name){
  const doc=JSON.parse(readFileSync(join(dir,name+'_1k.gltf'),'utf8'));
  const bin=readFileSync(join(dir,name+'.bin'));
  function attribute(i){
    const a=doc.accessors[i],b=doc.bufferViews[a.bufferView];
    if(b.byteStride)throw Error('Interleaved source geometry');
    const T={5123:Uint16Array,5125:Uint32Array,5126:Float32Array}[a.componentType];
    return new T(bin.buffer,bin.byteOffset+(b.byteOffset||0)+(a.byteOffset||0),
      a.count*({SCALAR:1,VEC3:3,VEC2:2}[a.type]));
  }
  return doc.meshes.map(m=>m.primitives.map(p=>({
    pos:attribute(p.attributes.POSITION),normal:attribute(p.attributes.NORMAL),
    idx:new Uint32Array(attribute(p.indices)),height:doc.accessors[p.attributes.POSITION].max[1]
  })));
}

// Separate the woody twigs from the thousands of individual needles.
// Fit the base and tip of each twig to the full 3D span of its vertices.
function twigs({pos,idx},height){
  const parent=Int32Array.from({length:pos.length/3},(_,i)=>i);
  const root=i=>parent[i]===i?i:(parent[i]=root(parent[i]));
  for(let i=0;i<idx.length;i+=3){
    parent[root(idx[i])]=root(idx[i+1]);
    parent[root(idx[i+2])]=root(idx[i+1]);
  }
  const groups=new Map();
  for(let i=0;i<parent.length;i++){
    const key=root(i);
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(i);
  }
  const stems=[];
  for(const verts of groups.values()){
    if(verts.length<26)continue;
    const points=verts.map(i=>xyz(pos,i).divideScalar(height));
    const far=p=>points.reduce((a,b)=>a.distanceToSquared(p)>b.distanceToSquared(p)?a:b);
    let a=far(points[0]),b=far(a);
    if(a.distanceTo(b)<.043)continue;
    const inward=p=>p.x*p.x+p.z*p.z+p.y*.055;
    if(inward(a)>inward(b))[a,b]=[b,a];
    stems.push({a,b});
  }
  return stems;
}

// A uniform sample of the actual leaf cloud keeps the uneven crown outline.
function samples(pos,count){
  return Array.from(opt.simplifyPoints(pos,3,count),i=>xyz(pos,i));
}
function reduce(stems,count){
  if(stems.length<=count)return stems;
  const centers=new Float32Array(stems.flatMap(({a,b})=>a.clone().lerp(b,.7).toArray()));
  return Array.from(opt.simplifyPoints(centers,3,count),i=>stems[i]);
}

function build(id,lod,primitives,stems){
  const pos=[],norm=[],uv=[],idx=[];
  const shrub=id>=4,leafy=id===3;
  const height=Math.max(...primitives.map(p=>p.height));
  const add=(p,n,u,v)=>{
    pos.push(...p.toArray());norm.push(...n.toArray());uv.push(u,v);
  };
  // UV also selects the packed material. Bottom right is solid white for
  // bark and the original solid shrub leaves.
  const solid=(p,budget,wood)=>{
    const [indices]=opt.simplify(p.idx,p.pos,3,Math.min(p.idx.length,budget*3),.5,['Prune']);
    const seen=new Map();
    for(const i of indices){
      if(!seen.has(i)){
        const v=xyz(p.pos,i).divideScalar(height);
        const n=xyz(p.normal,i);
        seen.set(i,pos.length/3);
        add(v,n,wood?.8:.95,.12);
      }
      idx.push(seen.get(i));
    }
  };
  if(shrub)solid(primitives[0],lod?150:700,false);
  else if(leafy){
    solid(primitives[2],[850,240,54][lod],true);
    if(!lod)solid(primitives[0],480,true);
  }else solid(primitives[0],[540,200,65][lod],true);
  if(stems){
    const count=(shrub?[44,16]:leafy?[330,126,37]:[231,108,44])[lod];
    const sprays=reduce(stems,count).slice();
    if(id<3){
      // The scanned trunk stops short of the highest buds. Keep the
      // central leader and upper whorls continuous even in the last LOD.
      for(let j=0;j<10;j++){
        const az=j*2.4,radius=.13-j*.012,y=.73+j*.026;
        sprays.push({a:new Vector3(0,y-.103,0),
          b:new Vector3(radius*Math.sin(az),y,radius*Math.cos(az)),leader:true});
      }
    }
    for(const {a,b,leader} of sprays){
      const axis=b.clone().sub(a).normalize();
      const p=axis.clone().cross(new Vector3(1,.1,.4)).normalize();
      const q=axis.clone().cross(p);
      const length=a.distanceTo(b),factor=(leafy?[1,1.42,2.24]:[1,1.28,1.89])[lod];
      const width=leader?.13-(b.y-.73)*.29:(shrub?.34:leafy?.16:Math.min(.16,.049+length*.49))*factor;
      const base=a.clone().addScaledVector(axis,-.18*width);
      const tip=b.clone().addScaledVector(axis,.23*width);
      const phase=randomUnit()*Math.PI;
      // Two bent sprays follow each twig in 3D. A far crown uses just
      // the larger primary sprays, never a camera-facing tree silhouette.
      for(let j=0;j<(lod===2&&!leader?1:2);j++){
        const angle=phase+j*Math.PI*.5;
        const right=p.clone().multiplyScalar(Math.cos(angle)).addScaledVector(q,Math.sin(angle));
        const cross=axis.clone().cross(right);
        const start=pos.length/3;
        const tile=leafy||shrub?2:randomUnit()<.5?0:1;
        const steps=lod?1:2;
        for(let row=0;row<=steps;row++){
          const t=row/steps,mid=base.clone().lerp(tip,t);
          if(row===1&&!lod)mid.addScaledVector(cross,width*.115);
          for(const sign of [-1,1]){
            const v=mid.clone().addScaledVector(right,sign*width*(id<3?.46-.19*t:.51-.07*t));
            const n=new Vector3(v.x-(leafy?.06:0),.09+.13*t,v.z-(leafy?.15:0))
              .normalize().addScaledVector(right,.3*sign).normalize();
            add(v,n,.5*((tile%2)+(sign>0?.992:.008)),.5*((tile>1?0:1)+.008+t*.984));
          }
          if(row){
            const k=start+2*row;
            idx.push(k-2,k-1,k,k,k-1,k+1);
          }
        }
      }
    }
  }
  if(pos.length/3>65535)throw Error('Prototype too large');
  parts.push([id,lod,pos.length/3,idx.length,1]);
  for(const data of [Int16Array.from(pos,x=>Math.round(x*10000)),Int8Array.from(norm,x=>Math.round(x*127)),
    Uint16Array.from(idx),Uint16Array.from(uv,x=>Math.round(x*65535))])bytes.push(Buffer.from(data.buffer));
  console.log(id,lod,idx.length/3,'triangles',stems?.length??0,'source twigs');
}

const fir=source('fir_sapling'),pine=source('pine_sapling_small');
const models=[fir[0],fir[1],pine[1],source('tree_small_02')[0],source('shrub_02')[0],source('shrub_03')[0]];
for(const [id,parts] of models.entries()){
  let stems;
  if(id<3){
    stems=twigs(parts[1],parts[1].height);
    // Scale saplings into mature conifers. Widen the lower whorls and
    // propagate their sprays around the stem, tapering towards the leader.
    const turn=new Vector3(0,1,0);
    const spread=p=>{
      const w=id===2?1.03:1.43-.78*p.y;
      p.x*=w;p.z*=w;
      p.y-=(id===2?.04:.24)*Math.hypot(p.x,p.z);
    };
    const extra=[];
    for(const {a,b} of stems){
      spread(a);spread(b);
      if(b.y>.87)continue;
      const angle=2.4+.3*randomUnit();
      const root=a.clone().applyAxisAngle(turn,angle);
      const end=b.clone().applyAxisAngle(turn,angle);
      root.y+=.037;end.y-=.036;
      extra.push({a:root,b:end});
    }
    stems.push(...extra);
    // Keep a continuous path from tip to trunk, even when intermediate
    // sprays drop out on the lower levels of detail.
    for(const {a,b} of stems){
      a.x*=.14;a.z*=.14;
      a.y=a.y*.55+b.y*.45+Math.hypot(b.x,b.z)*(id===2?-.08:.27);
      if(b.y>.78)a.y=Math.min(a.y,b.y-.106);
    }
    const wood=parts[0],v=wood.pos.slice();
    for(let i=0;i<v.length/3;i++){
      const p=xyz(v,i).divideScalar(parts[1].height);
      spread(p);p.multiplyScalar(parts[1].height).toArray(v,i*3);
    }
    parts[0]={...wood,pos:v};
  }
  if(id===3){
    stems=samples(parts[1].pos,330).map(p=>{
      const b=p.divideScalar(parts[1].height);
      const axis=new Vector3(b.x-.06,randomUnit()*.33,b.z-.15).normalize();
      return {a:b.clone().addScaledVector(axis,-.144),b};
    });
  }
  if(id>=4){
    const {pos,height}=parts[0];
    stems=samples(pos,65).map(p=>p.divideScalar(height)).filter(p=>p.y>.12).map(p=>{
      const axis=new Vector3(p.x,.15+randomUnit()*.25,p.z).normalize();
      return {a:p.clone().addScaledVector(axis,-.12),b:p.clone().addScaledVector(axis,.23)};
    });
  }
  for(let lod=0;lod<(id>=4?2:3);lod++)build(id,lod,parts,stems);
}
const data=deflateSync(Buffer.concat(bytes),{level:9}).toString('base64');
writeFileSync(new URL('../src/vegetation-data.js',import.meta.url),
  '// CC0 · Poly Haven · see CREDITS.md and tools/vegetation.mjs\nexport const flora='+JSON.stringify({parts,data})+';\n');
