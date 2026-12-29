import {Vector3} from '../../vendor/three.module.js';
import {deflateSync} from 'node:zlib';

export function packCar(group,axles){
  const parts=[],chunks=[];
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
  return {axles,parts,data:packed.toString('base64')};
}
