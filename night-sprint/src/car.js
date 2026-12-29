import * as T from 'three';
import {assembleConcept} from './concept.js';
import {assembleCoupe} from './coupes.js';
import {assembleGT,enamel} from './gt.js';
import {wrap,paintUV} from './livery.js';
import {basic,mesh,box,texture,batch,radial} from './geometry.js';

const halo=radial([[0,1],[.12,.47],[.35,.13],[1,0]]);
const soft=radial([[0,1],[.5,1],[.82,.47],[1,0]]);
const concept={back:[-2.339,.364,.598],nose:[2.324,.31]};

export function makeCar(car) {
  const group=new T.Group(),body=new T.Group(),parts=new T.Group(),wheels=[],stops=[];
  const paint=enamel(wrap(car),car.shape);
  group.add(body);body.add(parts);
  let spec=concept;
  if(car.shape>=4)spec=assembleGT(car,group,parts,paint,wheels,stops,halo);
  else if(car.shape===3)assembleConcept(car,group,parts,paint,wheels,stops,halo);
  else spec=assembleCoupe(car,group,parts,paint,wheels,stops,halo);
  const label=texture(640,144,(c,w,h)=>{
    c.fillStyle='#0a0f18';c.fillRect(0,0,w,h);c.strokeStyle='#9199a2';c.lineWidth=7;c.strokeRect(4,4,w-8,h-8);
    c.fillStyle='white';c.font='900 95px Arial';c.textAlign='center';c.textBaseline='middle';
    c.fillText(car.plate||'AS  '+car.number,w/2,h/2+5,w-38);
  });
  const plate=basic(0xffffff,{map:label});
  const mount=basic(0x0a0c11);
  const [back,y,width]=spec.back;
  if(car.shape!==3)box(parts,mount,back+.023,y,0,.043,width*.25,width+.01);
  mesh(parts,new T.PlaneGeometry(width,width*.238),plate,back,y,0).rotation.y=-Math.PI/2;
  if(car.plate){
    const [x,h]=spec.nose;
    if(car.shape!==3)box(parts,mount,x-.038,h,0,.074,.134,.563);
    mesh(parts,new T.PlaneGeometry(.567,.132),plate,x,h,0).rotation.y=Math.PI/2;
  }
  batch(parts,true);
  for(const m of parts.children)if(m.material===paint)paintUV(m);
  // One cosmetic deformation on impact. Always restore the clean geometry
  // on rewind or return to garage. Wheel transforms stay independent.
  let dent=false;
  function damage(hit) {
    if(hit===dent) return;
    dent=hit;
    for(const m of parts.children) {
      const p=m.geometry.getAttribute('position');
      m.userData.original??=p.array.slice();
      p.array.set(m.userData.original);
      if(hit)for(let k=0;k<p.count;k++) {
        const x=p.getX(k),z=p.getZ(k), amount=Math.max(0,x-1.82);
        if(amount) p.setXYZ(k,x-amount*.59,p.getY(k)+amount*(.17+.12*Math.cos(z*29)),z*.96);
      }
      p.needsUpdate=true;
    }
  }
  const shadow=mesh(group,new T.PlaneGeometry(6.42,3.31),
    basic(0x02030a,{map:soft,transparent:true,opacity:.99,depthWrite:false}),0,.016,0);
  shadow.rotation.x=-Math.PI/2;
  const rear=wheels.find(w=>!w.front).holder.position;
  const front=wheels.find(w=>w.front).holder.position;
  const chassis=new T.Vector4(rear.x,Math.abs(rear.z),car.shape,front.x);
  return {group,body,rear,front,chassis,move(p,spin=0) {
    paint.userData.update(p);
    damage(Boolean(p.dnf));
    group.position.set(p.x,p.y??0,p.z);
    group.rotation.set(0,p.roadYaw??p.yaw,p.slope??0,'YZX');
    if(p.roadYaw!==undefined)group.rotateY(p.yaw-p.roadYaw);
    body.rotation.set(p.roll,0,p.pitch);
    for(const {holder,w,front,radius=.372} of wheels) {
      holder.rotation.y=front?p.steer:0;
      w.rotation.z=(holder.position.z>0?1:-1)*(p.s+(front?0:spin))/radius;
    }
    for(const m of stops)m.material.opacity=p.brake?1:.18;
    if(spec.indicator)spec.indicator.color.setRGB(p.brake?7.2:1.82,.018,.002);
  }};
}
