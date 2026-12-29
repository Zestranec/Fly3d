// Convert the full-detail GLBs listed in CREDITS.md. Only rigid rest poses
// are used, so skip the clips, collision scene and baked glow billboards.
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {deflateSync} from 'node:zlib';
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
  const parts=[],chunks=[],axles=[],group=[];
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
  // Small occupancy volume for cavity shading, baked once instead of a
  // screen-space pass every frame. Leave glass, wheels and removable wings out.
  const grid=new Uint8Array(180*94*62);
  const cell=(x,y,z)=>Math.floor(x*34+90)+180*(Math.floor(z*34+47)+94*Math.floor(y*34+6));
  const fixed=p=>['door','body'].includes(p.part)&&!/Glass|Lens|LED/.test(p.mat);
  for(const p of group.filter(fixed)){
    const vertex=i=>new Vector3().fromArray(p.pos,3*p.ids[i]).multiplyScalar(.0001);
    for(let i=0;i<p.count;i+=3){
      const a=vertex(i),b=vertex(i+1).sub(a),c=vertex(i+2).sub(a);
      const steps=Math.ceil(55*Math.max(b.length(),c.length(),.02));
      for(let u=0;u<=steps;u++)for(let v=0;v<=steps-u;v++){
        grid[cell(a.x+(b.x*u+c.x*v)/steps,a.y+(b.y*u+c.y*v)/steps,a.z+(b.z*u+c.z*v)/steps)]=1;
      }
    }
  }
  const hemisphere=Array.from({length:36},(_,k)=>{
    const y=2*(k+.5)/36-1,r=Math.sqrt(1-y*y);
    return new Vector3(Math.sin(2.4*k)*r,y,Math.cos(2.4*k)*r);
  });
  for(const p of group){
    const {part,mat,n,count,pos,norm,uv,ids}=p;
    const ao=new Uint8Array(n).fill(255);
    if(fixed(p))for(let j=0;j<n;j++){
      const nrm=new Vector3().fromArray(norm,j*3).normalize();
      const a=new Vector3().fromArray(pos,j*3).multiplyScalar(.0001).addScaledVector(nrm,.036);
      let occluded=0,total=0;
      for(const d of hemisphere){
        const weight=nrm.dot(d);
        if(weight<=.08)continue;
        total+=weight;
        for(let l=.027;l<.355;l+=.026){
          if(grid[cell(a.x+l*d.x,a.y+l*d.y,a.z+l*d.z)]){occluded+=weight*(1-l*1.95);break}
        }
      }
      ao[j]=Math.round(255-164*occluded/Math.max(1,total));
    }
    parts.push([part,mat,n,count,uv.length?6:4]);
    for(const a of [pos,norm,ids,uv,ao])chunks.push(Buffer.from(a.buffer));
  }
  const packed=deflateSync(Buffer.concat(chunks),{level:9});
  console.log(file,faces,axles,packed.length);
  models.push({axles,parts,data:packed.toString('base64')});
}
writeFileSync(new URL('../src/gt-data.js',import.meta.url),
  '// '+files.map(f=>f[1]).join(', ')+' by vinish.dev. Adapted under CC BY 4.0. See CREDITS.md and tools/gt.mjs.\n'+
  'export const entries='+JSON.stringify(models)+';\nexport const textures='+JSON.stringify(maps)+';\n');
