// Offline conversion of the three CC BY cars in CREDITS.md. Keep the
// compressed GLBs and build dependencies together outside the release.
import {writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {resolve,join} from 'node:path';
import {Matrix4,Matrix3,Vector3} from '../../vendor/three.module.js';
import {packCar} from './pack-car.mjs';
const dir=resolve(process.argv[2]);
const require=createRequire(join(dir,'package.json'));
const {NodeIO}=require('@gltf-transform/core');
const {ALL_EXTENSIONS}=require('@gltf-transform/extensions');
const {MeshoptDecoder,MeshoptSimplifier}=require('meshoptimizer');
await Promise.all([MeshoptDecoder.ready,MeshoptSimplifier.ready]);
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'draco3d.decoder':await require('draco3dgltf').createDecoderModule(),'meshopt.decoder':MeshoptDecoder
});
const models=[];
const wheel=await io.read(join(dir,'wheel.glb'));
// Connected parts are measured before simplification. This keeps small
// fittings, mirrors and the wing separate even on the single-mesh 911.
function islands(points,ids) {
  const welded=new Map(),parent=[];
  for(const [i,p] of points.entries()){
    const key=p.toArray().map(v=>Math.round(v*100000)).join();
    if(!welded.has(key))welded.set(key,i);
    parent[i]=welded.get(key);
  }
  function root(i){
    while(parent[i]!==i)i=parent[i]=parent[parent[i]];
    return i;
  }
  for(let i=0;i<ids.length;i+=3){
    const j=root(ids[i]);
    parent[root(ids[i+1])]=j;parent[root(ids[i+2])]=j;
  }
  const parts=new Map();
  for(const id of ids){
    const j=root(id);
    if(!parts.has(j))parts.set(j,{lo:new Vector3(99,99,99),hi:new Vector3(-99,-99,-99),tris:[]});
    const part=parts.get(j);
    part.lo.min(points[id]);part.hi.max(points[id]);part.tris.push(id);
  }
  return parts.values();
}
function porsche(m,{lo,hi,tris}){
  if(m==='CarRubber')return;
  const x=(lo.x+hi.x)/2,y=(lo.y+hi.y)/2,z=Math.abs((lo.z+hi.z)/2);
  if(lo.x>-1.61&&hi.x<1.62&&Math.abs(Math.abs(x)-1.21)<.31&&z>.56&&hi.y<.724&&hi.x-lo.x<.8)return;
  if(lo.x< -1.61&&lo.y>.86&&hi.y>1.045)return 'wing/'+(m==='CarBody'?'Paint':'Carbon');
  if(m==='CarBody')return lo.y>.94&&hi.x< -1.6?'LED_Red':'Paint';
  if(m==='CarLight')return x<0?'LED_Red':'LED';
  if(m==='CarGlass'){
    if(x>1.3)return hi.x-lo.x<.05?'LED':'Glass';
    if(hi.x< -1.7)return 'Lens_Red';
    if(lo.x>.12&&hi.x<1.01&&hi.z-lo.z>1.3)return 'Glass_Clear';
    return 'Glass';
  }
  if(m==='CarRim')return x< -1.7?'LED_Red':'Chrome';
  // Replace the perforated metal (over 120k faces) with a honeycomb map.
  if(tris.length>24000&&Math.abs(x)>2)return;
  if(y<.67&&z>.68&&Math.abs(x)>1&&Math.abs(x)<1.5)return 'Under';
  return 'Piano';
}
function bmw(name,{lo,hi}){
  if(name.endsWith('-far')||name==='banner')return;
  if(name==='paint'&&hi.x< -1.75&&lo.y>.9&&(hi.y>1.1||Math.abs(lo.z)>.57))return 'wing/Carbon';
  if(name==='paint'&&hi.y<.178)return 'Carbon';
  if(name==='glass')return lo.x>0&&hi.z-lo.z>.75?'Glass_Clear':'Glass';
  return {paint:'Paint',fittings:'Piano',grille:'Mesh_Hex',lens:'Glass',tail:'LED_Red',
    chassis:'Under',cabin:'Seat',drl:'LED'}[name];
}
function ferrari(m,{lo,hi}){
  if(m==='GREEN_car_paint'&&hi.x< -1.72&&hi.y>1)return;
  if(m==='7A_Glass_mqm_lunas_de_coche')return lo.x>0&&hi.x<1&&hi.z-lo.z>1?'Glass_Clear':'Glass';
  return {Carbon2:'Carbon',Coloured:'Piano',GREEN_car_paint:'Paint',GlassAmberMtl:'Glass',
    '7A_RED':'Lens_Red',Grille1A:'Mesh_Hex',LED_ROJO:'LED_Red',LUCES_LED:'LED',
    'LUCES_LED.001':'LED',Lights:'LED_Red','6E_Acrylic_mqm':'Glass','Material.001':'Chrome',
    'Material.003':'Piano','Material.004':'Glass','Material.005':'Seat','Material.007':'Steel',
    'Material.009':'Under',interior:'Piano','7B_Glass_Darkened_mqm':'Glass',Base:'Piano',
    CARBON_FIBER_4x4:'Carbon','Material.012':'LED_Red',CUERO_NEGRO:'Seat','Material.011':'Carbon',
    Material:'Chrome','Material.002':'Under'}[m];
}
const specs=[
  ['p992',-Math.PI/2,1.005,1,1,0,0,[[1.23,.338,.785],[-1.21,.354,.79]]],
  ['bmwBody',Math.PI/2,.936,.956,.978,0,0,[[1.490,.329,.787],[-1.214,.358,.788]]],
  ['F488',0,.947,1,.901,.117,.021,[[1.092,.349,.803],[-1.479,.349,.803]]]
];
for(const [file,turn,sx,sy,sz,dx,dy,axles] of specs){
  const doc=await io.read(join(dir,file+'.glb'));
  const buckets=new Map(),group=[];
  function add(tag,points,normals,ids,transform){
    const [part,mat]=tag.includes('/')?tag.split('/'):[tag==='Paint'?'door':'body',tag];
    if(!buckets.has(tag))buckets.set(tag,{part,mat,v:[],ns:[],idx:[]});
    const {v,ns,idx}=buckets.get(tag),map=new Map(),matrix=new Matrix3().getNormalMatrix(transform);
    for(const i of ids){
      if(!map.has(i)){
        map.set(i,v.length/3);
        v.push(...points[i].clone().applyMatrix4(transform).toArray());
        ns.push(...normals[i].clone().applyNormalMatrix(matrix).toArray());
      }
      idx.push(map.get(i));
    }
  }
  function collect(source,rim){
    for(const node of source.getRoot().listNodes())for(const p of node.getMesh()?.listPrimitives()||[]){
      const name=node.getName(),mat=p.getMaterial()?.getName(),ids=p.getIndices().getArray();
      if(name.endsWith('-far')||name==='blur')continue;
      const matrix=new Matrix4().makeRotationY(rim?Math.PI/2:turn).multiply(new Matrix4().fromArray(node.getWorldMatrix()));
      const normal=new Matrix3().getNormalMatrix(matrix);
      const read=(key,fn)=>{
        const attr=p.getAttribute(key),v=[];
        return Array.from({length:attr.getCount()},(_,i)=>{attr.getElement(i,v);return fn(new Vector3(...v))});
      };
      const pts=read('POSITION',v=>v.applyMatrix4(matrix)),norms=read('NORMAL',v=>v.applyNormalMatrix(normal));
      if(rim){
        const m={tyre:'Tyre',rim:'Alloy_Dark',brake:'Caliper_Red'}[name];
        if(!m)continue;
        for(const [i,[,r]] of axles.entries()){
          const part=(name==='brake'?['brakeF','brakeR']:['front','rear'])[i];
          add(part+'/'+m,pts,norms,ids,new Matrix4().makeScale(r/.344,r/.344,i?.85:.744));
        }
        continue;
      }
      const transform=new Matrix4().makeScale(sx,sy,sz).setPosition(dx,dy,0);
      // The 488 has its own six-spoke rims. Store only the left hubs.
      if(file==='F488'&&/^Object_/.test(name)){
        const num=Number(name.slice(7));
        if(num>=70&&num<290){
          if(num>=180)continue;
          const i=+(num>=122),[,,z]=axles[i],fixed=mat==='Caliper'||mat==='Brake_Pad';
          const material=fixed?'Caliper_Red':({Rim_Nut:'Steel','Rim.001':'Alloy_Dark',Tyre_Side:'Tyre',Tyre:'Tyre',
            Brakedisk_02:'Steel',Brakedisk_03:'Disc',Brakedisk:'Disc',material:'Alloy_Dark'})[mat];
          // Use equal radial scales and the original hub centres. Applying
          // the chassis' length correction here would make the tyres oval.
          const axle=new Matrix4().makeScale(.966,.966,sz)
            .setPosition((i?1.68506:-1.02994)*.966,-.3552*.966,z);
          if(material)add((fixed?['brakeF','brakeR']:['front','rear'])[i]+'/'+material,pts,norms,ids,axle);
          continue;
        }
      }
      const byTag=new Map();
      for(const island of islands(pts,ids)){
        const tag=file==='p992'?porsche(mat,island):file==='bmwBody'?bmw(name,island):ferrari(mat,island);
        if(!tag)continue;
        if(!byTag.has(tag))byTag.set(tag,[]);
        for(const index of island.tris)byTag.get(tag).push(index);
      }
      for(const [tag,list] of byTag)add(tag,pts,norms,list,transform);
    }
  }
  collect(doc,false);
  if(file!=='F488')collect(wheel,true);
  let triangles=0;
  for(const {part,mat,v,ns,idx} of buckets.values()){
    const positions=new Float32Array(v),normals=new Float32Array(ns);
    // Spend faces on silhouettes, not on the inside of a diode or rotor.
    const lighting=mat.startsWith('LED');
    const ratio=part==='door'?.66:lighting?.065:({Caliper_Red:.19,Tyre:.42,Alloy_Dark:.38,
      Piano:.26,Glass:.39,Seat:.24,Under:.27,Steel:.32})[mat]??.57;
    let indices=new Uint32Array(idx);
    if(idx.length>4400) [indices]=MeshoptSimplifier.simplifyWithAttributes(indices,positions,3,normals,3,
      lighting?[0,0,0]:[.012,.012,.012],null,3*Math.floor(idx.length/3*ratio),
      lighting?.017:part==='door'?.003:.008,['Prune']);
    const [remap,n]=MeshoptSimplifier.compactMesh(indices);
    if(n>65535)throw Error(mat+' vertex overflow '+n);
    const pos=new Int16Array(n*3),norm=new Int8Array(n*3);
    const uv=new Int16Array(['Carbon','Mesh_Hex'].includes(mat)?n*2:0);
    for(let i=0;i<remap.length;i++){
      const j=remap[i];if(j>=n)continue;
      for(let k=0;k<3;k++){
        pos[3*j+k]=Math.round(10000*v[3*i+k]);
        norm[3*j+k]=Math.round(127*ns[3*i+k]);
      }
      if(uv.length){
        uv[2*j]=Math.round(3800*(v[3*i+2]+v[3*i]*.4));
        uv[2*j+1]=Math.round(3800*(v[3*i+1]+v[3*i]*.55));
      }
    }
    triangles+=indices.length/3*(part==='body'||part==='wing'||part==='door'?1:2);
    group.push({part,mat,n,pos,norm,uv,ids:new Uint16Array(indices),count:indices.length});
  }
  if(!group.some(p=>p.mat==='Glass_Clear'))throw Error(file+' missing windscreen');
  const entry=packCar(group,axles);
  console.log(file,triangles,entry.data.length);
  models.push(entry);
}
writeFileSync(new URL('../src/club-data.js',import.meta.url),
  '// Porsche 911 GT3 by kevin, BMW M4 GT3 and wheels by toddeppe, Ferrari 488 Pista Widebody by Dev365TH. CC BY 4.0 adaptations, see CREDITS.md.\nexport const club='+JSON.stringify(models)+';\n');
