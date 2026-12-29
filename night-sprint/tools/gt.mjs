// Convert the full-detail GLBs listed in CREDITS.md. Only rigid rest poses
// are used, so skip the clips, collision scene and baked glow billboards.
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {packCar} from './pack-car.mjs';
import {Matrix4,Vector3,Quaternion,Matrix3} from '../../vendor/three.module.js';

const files=[
  ['slate-shark-supercar','Slate Shark Supercar',1.052,1.05,.986,.032],
  ['sharp-yellow-wedge','Sharp Yellow Wedge',1.044,1.044,1,-.068],
  ['black-night-racer','Black Night Racer',.938,.981,.956,-.006],
  ['orange-track-special','Orange Track Special',.997,1.024,.966,-.127]
];
const models=[],maps={};
const keepUV=/^(Sidewall|Tread_Sport|Carbon(_Gloss)?|Mesh_Hex|Seat|Trim|Screens)$/;
for(const [file,title,length,height,width,center] of files){
  const src=readFileSync(join(process.argv[2],file+'.glb'));
  const end=20+src.readUInt32LE(12);
  const {asset,nodes,meshes,materials,accessors,bufferViews,images,scenes}=JSON.parse(src.toString('utf8',20,end));
  if(asset.extras.title!==title||asset.extras.author!=='vinish.dev'||asset.extras.license!=='CC BY 4.0')
    throw Error('Wrong model or license: '+file);
  const root=scenes[0].nodes[0],primary=nodes[root].extras.paintMaterial;
  for(const image of images){
    if(!['side','side_normal','hex','treadSport','treadSport_normal','carbon','carbon_normal','flake_normal','screens'].includes(image.name))continue;
    const v=bufferViews[image.bufferView],start=end+8+(v.byteOffset||0);
    maps[image.name]??='data:'+image.mimeType+';base64,'+src.subarray(start,start+v.byteLength).toString('base64');
  }
  function reader(id){
    const a=accessors[id],b=bufferViews[a.bufferView];
    const start=end+8+(b.byteOffset||0)+(a.byteOffset||0);
    if(a.componentType===5123 && a.type==='SCALAR')return i=>src.readUInt16LE(start+2*i);
    if(a.componentType!==5126)throw Error('Unsupported attribute');
    const size=a.type==='VEC2'?8:12;
    return i=>{
      const o=start+i*(b.byteStride||size);
      return new Vector3(src.readFloatLE(o),src.readFloatLE(o+4),size===8?0:src.readFloatLE(o+8));
    };
  }
  const axles=[],group=[];
  const rotate=new Matrix4().makeRotationY(Math.PI/2);
  const frame=new Matrix4().makeScale(length,height,width).multiply(rotate);
  frame.setPosition(center,0,0);
  let faces=0;
  function walk(id,parent){
    const node=nodes[id],name=node.name;
    if(/^(Indicator_|Brake_Glow|Headlight_Glow|Nitro_|Hub_[FR]R)/.test(name))return;
    const world=parent.clone().multiply(new Matrix4().compose(new Vector3(...(node.translation||[0,0,0])),
      new Quaternion(...(node.rotation||[0,0,0,1])),new Vector3(...(node.scale||[1,1,1]))));
    const axle=name.startsWith('Hub'),wheel=name.startsWith('Wheel');
    if(axle){
      const hub=new Vector3().setFromMatrixPosition(world).applyMatrix4(frame);
      axles.push([hub.x,hub.y,Math.abs(hub.z)]);
    }
    const matrix=axle||wheel?new Matrix4().makeScale(height,height,width).multiply(rotate):frame.clone().multiply(world);
    const normal=new Matrix3().getNormalMatrix(matrix);
    for(const primitive of meshes[node.mesh]?.primitives??[]){
      const source=materials[primitive.material].name;
      const mat=source===primary?'Paint':source.startsWith('Paint_')?'Accent':source;
      const part=wheel?(name==='Wheel_FL'?'front':'rear'):axle?(name==='Hub_FL'?'brakeF':'brakeR'):
        name==='Rear_Wing'?'wing':name.startsWith('Door_')?'door':'body';
      const n=accessors[primitive.attributes.POSITION].count,count=accessors[primitive.indices].count;
      const position=reader(primitive.attributes.POSITION),direction=reader(primitive.attributes.NORMAL);
      const index=reader(primitive.indices),tex=keepUV.test(mat)&&primitive.attributes.TEXCOORD_0!=null?reader(primitive.attributes.TEXCOORD_0):null;
      const pos=new Int16Array(n*3),norm=new Int8Array(n*3),uv=new Int16Array(tex?2*n:0);
      const ids=Uint16Array.from({length:count},(_,i)=>index(i));
      for(let j=0;j<n;j++){
        position(j).applyMatrix4(matrix).multiplyScalar(10000).round().toArray(pos,j*3);
        direction(j).applyNormalMatrix(normal).multiplyScalar(127).round().toArray(norm,j*3);
        if(tex){
          const q=tex(j);
          uv[j*2]=Math.round(q.x*1024);uv[j*2+1]=Math.round(q.y*1024);
        }
      }
      group.push({part,mat,n,count,pos,norm,uv,ids});
      faces+=count/3*(axle||wheel?2:1);
    }
    for(const child of node.children??[])walk(child,world);
  }
  walk(root,new Matrix4());
  const entry=packCar(group,axles);
  console.log(file,faces,axles,entry.data.length);
  models.push(entry);
}
writeFileSync(new URL('../src/gt-data.js',import.meta.url),
  '// '+files.map(f=>f[1]).join(', ')+' by vinish.dev. Adapted under CC BY 4.0. See CREDITS.md and tools/gt.mjs.\n'+
  'export const entries='+JSON.stringify(models)+';\nexport const textures='+JSON.stringify(maps)+';\n');
