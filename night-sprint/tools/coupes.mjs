// Convert the three vinish.dev sports cars to the same packed vertex format
// as Car Concept. Only run when updating the source geometry. See CREDITS.md.
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {deflateSync} from 'node:zlib';
import {Matrix4,Vector3,Quaternion,Matrix3} from '../../vendor/three.module.js';

const files=[
  ['v12-grand-coupe','V12 Grand Coupe',.952,.97,.99,.037],
  ['widebody-drift-coupe','Widebody Drift Coupe',1.033,1,1.005,.02],
  ['hypercar','Hypercar',1.032,1.02,.96,0]
];
const entries=[];
for(const [file,title,length,height,width,offset] of files) {
  const src=readFileSync(join(process.argv[2],file+'.glb'));
  const end=20+src.readUInt32LE(12);
  const {asset,nodes,meshes,materials,accessors,bufferViews}=JSON.parse(src.toString('utf8',20,end));
  if(asset.extras.title!==title||asset.extras.author!=='vinish.dev'||asset.extras.license!=='CC BY 4.0')
    throw Error('Wrong model or license: '+file);
  function reader(id){
    const a=accessors[id],b=bufferViews[a.bufferView];
    const start=end+8+(b.byteOffset||0)+(a.byteOffset||0);
    if(a.componentType===5123 && a.type==='SCALAR')return i=>src.readUInt16LE(start+2*i);
    if(a.componentType!==5126||a.type!=='VEC3')throw Error('Unsupported attribute');
    return i=>{
      const o=start+i*(b.byteStride||12);
      return new Vector3(src.readFloatLE(o),src.readFloatLE(o+4),src.readFloatLE(o+8));
    };
  }
  const parts=[],chunks=[],axles=[];
  const rotate=new Matrix4().makeRotationY(Math.PI/2);
  const frame=new Matrix4().makeScale(length,height,width).multiply(rotate);
  frame.setPosition(offset,0,0);
  for(const node of nodes) {
    // The right wheels are the same meshes rotated by half a turn.
    if(['Wheel_FR','Wheel_RR'].includes(node.name))continue;
    const wheel=node.name.startsWith('Wheel');
    const section=wheel?node.name==='Wheel_FL'?'front':'rear':'body';
    const local=new Matrix4().compose(new Vector3(...(node.translation||[0,0,0])),
      new Quaternion(...(node.rotation||[0,0,0,1])),new Vector3(1,1,1));
    const matrix=wheel?new Matrix4().makeScale(height,height,width).multiply(rotate):frame.clone().multiply(local);
    if(wheel){
      const hub=new Vector3(...node.translation).applyMatrix4(frame);
      // The road cars have inset rims. Widen their track for a flush stance.
      axles.push([hub.x,hub.y,Math.abs(hub.z)+(file==='v12-grand-coupe'?.032:.019)]);
    }
    const normal=new Matrix3().getNormalMatrix(matrix);
    for(const primitive of meshes[node.mesh].primitives){
      const mat=materials[primitive.material].name;
      if(['Plate','Plate_Back'].includes(mat))continue;
      const position=reader(primitive.attributes.POSITION),direction=reader(primitive.attributes.NORMAL);
      const index=reader(primitive.indices),groups=new Map();
      for(let j=0;j<accessors[primitive.indices].count;j+=3){
        const face=[index(j),index(j+1),index(j+2)];
        let part=section;
        // Separate the factory wing and its two mounts from the piano trim.
        if(file==='widebody-drift-coupe' && (mat==='Carbon'||mat==='Piano'&&face.every(i=>{
          const p=position(i);return p.z< -1.4 && p.y>.875;
        })))part='wing';
        if(!groups.has(part))groups.set(part,[]);
        groups.get(part).push(...face);
      }
      for(const [part,faces] of groups){
        const ids=[...new Set(faces)],lookup=new Map(ids.map((v,i)=>[v,i]));
        if(ids.length>65535)throw Error('Split oversized mesh');
        const pos=new Int16Array(ids.length*3),norm=new Int8Array(ids.length*3);
        const indices=Uint16Array.from(faces,i=>lookup.get(i));
        for(const [j,id] of ids.entries()){
          position(id).applyMatrix4(matrix).multiplyScalar(10000).round().toArray(pos,j*3);
          direction(id).applyNormalMatrix(normal).multiplyScalar(127).round().toArray(norm,j*3);
        }
        parts.push([part,mat,ids.length,faces.length]);
        for(const a of [pos,norm,indices])chunks.push(Buffer.from(a.buffer));
      }
    }
  }
  const packed=deflateSync(Buffer.concat(chunks),{level:9});
  console.log(file,axles,packed.length,parts.length);
  entries.push({axles,parts,data:packed.toString('base64')});
}
writeFileSync(new URL('../src/coupes-data.js',import.meta.url),
  '// V12 Grand Coupe, Widebody Drift Coupe and Hypercar by vinish.dev. Adapted under CC BY 4.0. See CREDITS.md and tools/coupes.mjs.\n'+
  'export const entries='+JSON.stringify(entries)+';\n');
