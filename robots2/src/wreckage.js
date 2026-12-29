import * as T from 'three';
import {World,Body,Plane,Vec3,Box,Sphere,Cylinder,Quaternion} from '../../vendor/cannon-es.js';
import {HZ} from './combat.js';
import {random} from './roster.js';
import {flank,WEAPON} from './damage.js';
import {group,mesh} from './parts.js';

// Detached assemblies collide with the floor, fence, wreckage and moving
// chassis. The chassis follow the recorded fight so playback can't alter it.
const STEP=1/(2*HZ);
const up=new Vec3(0,0,1);
function createWorld(edge){
  const world=new World({gravity:new Vec3(0,-25,0),allowSleep:true});
  world.defaultContactMaterial.restitution=.37;
  world.defaultContactMaterial.friction=.54;
  const plane=(x,y,z,n)=>{
    const b=new Body({shape:new Plane(),position:new Vec3(x,y,z),collisionFilterMask:2});
    b.quaternion.setFromVectors(up,n);
    world.addBody(b);
  };
  plane(0,0,0,new Vec3(0,1,0));
  for(let i=0;i<8;i++){
    const x=Math.sin(i*Math.PI/4),z=Math.cos(i*Math.PI/4);
    plane(x*edge,0,z*edge,new Vec3(-x,0,-z));
  }
  const drivers=[0,1].map(()=>{
    const b=new Body({type:Body.KINEMATIC,shape:new Sphere(1.02),collisionFilterGroup:4,collisionFilterMask:2});
    world.addBody(b);return b;
  });
  return {world,drivers};
}

function separate(model,event,frame,first,pool,shadow){
  const {t,bit,kind}=event;
  const r=random(Math.round(t*HZ)*463+bit+event.side*13);
  model.animate(t,0,0,false,frame.travel,frame.a-first.a,frame.lost^bit);
  // Preserve the paint, bolts, number, tread and the weapon's articulated
  // pose. Only geometry and textures are shared with the intact model.
  const source=model.parts.get(bit);
  const arms=source.children.filter(c=>c.isGroup&&c.children.length);
  const piece=(bit===WEAPON&&arms.length===1?arms[0]:source).clone();
  const pivot=piece.position.clone(),spin=piece.quaternion.clone();
  piece.position.set(0,0,0);piece.quaternion.identity();piece.visible=true;
  const lights=[];
  piece.traverse(o=>{if(o.isSprite)lights.push(o)});
  for(const light of lights)light.removeFromParent();
  const bounds=new T.Box3().setFromObject(piece),mid=bounds.getCenter(new T.Vector3());
  const half=bounds.getSize(new T.Vector3()).multiplyScalar(.5);
  const node=group(pool);node.add(piece);piece.position.copy(mid).negate();
  const wheel=kind==='wheel',weapon=kind==='weapon';
  const worldRot=new T.Quaternion().setFromEuler(new T.Euler(frame.roll,frame.a,frame.pitch,'YXZ'));
  const anchor=mid.applyQuaternion(spin).add(pivot);
  anchor.y-=.68;anchor.applyQuaternion(worldRot);
  anchor.add(new T.Vector3(frame.x,frame.rise+.7,frame.z));
  const rotation=worldRot.multiply(spin);
  const direction=frame.a-(weapon?(r()-.5)*2.1:flank(bit)*1.44)+(r()-.5)*.8;
  const speed=(wheel?5.4:3.85)+r()*2.2;
  const body=new Body({mass:wheel?1:weapon?2:1.35,collisionFilterGroup:2,collisionFilterMask:3,
    linearDamping:.29,angularDamping:.42,sleepSpeedLimit:.43,sleepTimeLimit:.31});
  if(wheel){
    const q=new Quaternion();q.setFromAxisAngle(new Vec3(1,0,0),Math.PI/2);
    body.addShape(new Cylinder(half.x,half.x,half.z*2,12),new Vec3(),q);
  }else body.addShape(new Box(new Vec3(half.x,half.y,half.z)));
  body.position.copy(anchor);body.quaternion.copy(rotation);
  body.velocity.set(speed*Math.cos(direction),5.4+3.1*r(),-speed*Math.sin(direction));
  body.angularVelocity.set(5+r()*8,-7+14*r(),(r()<.5?-1:1)*(8+11*r()));
  const shade=mesh(pool,shadow.geometry,shadow.material);
  shade.rotation.x=-Math.PI/2;
  return {node,body,shade,t,event,radius:Math.min(1.4,half.length())};
}

export function wreckage(scene,models,texture){
  const pool=group(scene),shadow={
    geometry:new T.PlaneGeometry(2.6,2.6),
    material:new T.MeshBasicMaterial({map:texture,transparent:true,opacity:.58,depthWrite:false})
  };
  const spin=new T.Quaternion();
  let round,physics,tick,pieces,events,next;
  return (pair,fight,time)=>{
    const sample=Math.max(0,time/STEP),to=Math.ceil(sample-1e-8);
    if(fight!==round||to<tick){
      pool.clear();round=fight;tick=0;next=0;pieces=[];
      physics=fight?.destruction?createWorld(fight.edge):null;
      events=fight?.events.filter(e=>e.type==='break');
    }
    if(!physics)return [];
    const {world,drivers}=physics;
    // Fixed substeps work identically at normal speed, x2 and on skip.
    while(tick<to){
      const now=++tick*STEP;
      const frame=fight.frames[tick>>1],after=fight.frames[(tick>>1)+1]||frame;
      for(let i=0;i<2;i++){
        const a=frame[i],b=after[i],driver=drivers[i];
        const diff=driver.velocity.set(b.x-a.x,b.rise-a.rise,b.z-a.z);
        driver.position.set(a.x+.5*(tick%2)*diff.x,a.rise+.61+.5*(tick%2)*diff.y,a.z+.5*(tick%2)*diff.z);
        diff.scale(HZ,diff);driver.aabbNeedsUpdate=true;
      }
      for(const p of pieces)if(now-p.t>.23)p.body.collisionFilterMask=7;
      if(pieces.length)world.step(STEP);
      while(next<events.length&&events[next].t<=now+1e-7){
        const e=events[next++],i=e.side;
        const p=separate(models[pair[i]],e,frame[i],fight.frames[0][i],pool,shadow);
        pieces.push(p);world.addBody(p.body);
      }
    }
    for(const {node,body,shade,radius,t} of pieces){
      node.visible=shade.visible=time+1e-8>=t;
      if(!node.visible)continue;
      // Draw a fractional physics step so the tracked wheel and its shadow
      // keep moving smoothly at quarter speed, including on a backward seek.
      const q=1-Math.max(0,to-sample);
      node.position.copy(body.previousPosition).lerp(body.position,q);
      node.quaternion.copy(body.previousQuaternion).slerp(spin.copy(body.quaternion),q);
      shade.position.set(node.position.x,.019,node.position.z);
      shade.scale.setScalar(radius/(1+.24*node.position.y));
    }
    return pieces;
  };
}
