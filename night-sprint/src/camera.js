import * as T from '../../vendor/three.module.js';
import {track,LAP,clamp,ease} from './physics.js';

const up=new T.Vector3(0,1,0);
export class Director {
  camera=new T.PerspectiveCamera(42,1,.08,930);
  focus=new T.Vector3();
  reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  hero(rect,angle,tuning) {
    const {camera}=this,w=innerWidth,h=innerHeight;
    const distance=tuning?7.34:7.92;
    const width=Math.min(rect.width,rect.height*1.59);
    const fov=T.MathUtils.radToDeg(2*Math.atan((h/width)*3.09/distance));
    camera.fov=fov;camera.aspect=w/h;
    camera.setViewOffset(w,h, w/2-rect.x-rect.width/2,h/2-rect.y-rect.height*.518,w,h);
    camera.position.set(distance*Math.cos(angle),1.56,70+distance*Math.sin(angle));
    camera.lookAt(tuning?0:.15,tuning?.67:.74,tuning?70:69.94);
    camera.updateProjectionMatrix();
  }
  plate(rect,group){
    const {camera}=this,w=innerWidth,h=innerHeight;
    camera.clearViewOffset();
    camera.aspect=w/h;
    camera.setViewOffset(w,h,w/2-rect.x-rect.width*.5,h/2-rect.y-rect.height*.5,w,h);
    camera.fov=T.MathUtils.radToDeg(2*Math.atan(h/Math.min(rect.height,rect.width*.69)*.346));
    const at=(x,y,z)=>new T.Vector3(x,y,z).applyQuaternion(group.quaternion).add(group.position);
    camera.position.copy(at(-4.52,.68,.014));camera.lookAt(at(-2.31,.53,0));
    camera.updateProjectionMatrix();
  }
  portrait(rect,angle,position) {
    const {camera}=this,w=innerWidth,h=innerHeight;
    const distance=3.12;
    const height=Math.min(rect.width*1.72,rect.height);
    camera.setViewOffset(w,h,w/2-rect.x-rect.width*.5,h/2-rect.y-rect.height*.49,w,h);
    camera.position.set(distance*Math.cos(angle),1.27,distance*Math.sin(angle)).add(position);
    camera.fov=T.MathUtils.radToDeg(2*Math.atan((h/height)*1.34/distance));
    camera.lookAt(position.x,.94,position.z);
    camera.updateProjectionMatrix();
  }
  clearance(anchor) {
    // Project the rig itself onto the local track. The driver's lateral
    // offset is not a valid proxy for camera clearance through an S bend.
    const eye=this.camera.position;
    let s=anchor.s-2.33;
    for(let i=0;i<3;i++){
      const p=track(s);
      s+=clamp((eye.x-p.x)*Math.cos(p.yaw)-(eye.z-p.z)*Math.sin(p.yaw),-17,17);
    }
    const p=track(s),nx=Math.sin(p.yaw),nz=Math.cos(p.yaw);
    const lane=(eye.x-p.x)*nx+(eye.z-p.z)*nz;
    const pit=s>LAP-71||s<36;
    const limit=pit?9.8:10.85;
    const adjust=clamp(lane,-limit,limit)-lane;
    eye.x+=adjust*nx;eye.z+=adjust*nz;
    eye.y=Math.max(eye.y,p.y+1.23+(pit?1.98:3.64)*ease(6,10,Math.abs(lane)));
  }
  photo(plan,order) {
    const {camera}=this, aspect=innerWidth/innerHeight;
    const [a,b]=plan.order.slice(0,2).map(i=>order.find(p=>p.i===i));
    const center=track((a.s+b.s)/2-2.33,(a.lane+b.lane)/2);
    // Keep both noses and the line in frame even if the player finished third.
    const d=aspect<1?14:10;
    camera.position.set(center.x,center.y+(aspect<1?12:10),center.z-d);
    this.clearance(a);
    camera.clearViewOffset();camera.aspect=aspect;
    camera.fov=aspect<1?76:44;
    camera.lookAt(center.x,center.y+.38,center.z);camera.updateProjectionMatrix();
  }
  collision(event,order,d) {
    const {camera}=this, aspect=innerWidth/innerHeight;
    const car=order.find(p=>p.i===event.victim),other=order.find(p=>p.i===event.attacker);
    const side=ease(-.34,1.9,d);
    const mix=.47*(1-ease(.06,.9,d));
    const target=new T.Vector3(car.x,car.y+.62,car.z).lerp(new T.Vector3(other.x,other.y+.7,other.z),mix);
    const jolt=d>0 && !this.reduced?.134*Math.exp(-d*6):0;
    const radius=aspect<1?14:9.4;
    const angle=3.88+side*.84;
    const offset=new T.Vector3(radius*Math.cos(angle),3.65+side*2.35,radius*Math.sin(angle));
    offset.applyAxisAngle(up,car.roadYaw);
    camera.position.copy(target).add(offset);
    camera.position.y+=jolt*Math.sin(d*104);
    camera.position.x+=jolt*Math.cos(d*71);
    this.clearance(car);
    camera.clearViewOffset();camera.aspect=aspect;
    camera.lookAt(target);
    camera.rotateZ(.047*Math.sin(side*Math.PI)+jolt*.29*Math.cos(d*97));
    camera.fov=(aspect<1?80:47)+side*7;
    camera.updateProjectionMatrix();
    this.mode=9;
  }
  race(plan,order,t,dt,cut) {
    const {camera}=this, aspect=innerWidth/innerHeight;
    const incident=plan.impact, elapsed=t-incident?.at;
    if(incident && elapsed>-.34 && elapsed<2.2)return this.collision(incident,order,elapsed);
    const me=order.find(p=>p.i===plan.config.pilot),active=order.filter(p=>!p.dnf);
    const anchor=me.dnf && me.dt>2.65 ? active[0] : me;
    const top=plan.config.goal==='top2';
    const border=top && active.length===3 && active[0].s-active[1].s>7 && anchor!==active[0]?1:0;
    const rival=active[border]===anchor?active[border+1]:active[border];
    const blend=cut || this.mode===9 || this.anchor!==anchor.i ? 1:1-Math.exp(-dt*7);
    this.anchor=anchor.i;
    const dist=anchor.dnf?0:(rival?.s??anchor.s)-anchor.s;
    // A close chase reads faster than a wide shot of an empty straight.
    const duel=anchor.dnf ? 0 : (1-ease(10,30,Math.abs(dist)))*(1-ease(5,9,Math.abs((rival?.lane??0)-anchor.lane)));
    const half=clamp(dist,-19,19)*(.12+.32*duel);
    const wanted=track(anchor.s-2.33+half,anchor.lane+((rival?.lane??anchor.lane)-anchor.lane)*.5*duel);
    const origin=new T.Vector3(anchor.x,anchor.y,anchor.z);
    const delta=new T.Vector3(wanted.x,wanted.y+.50,wanted.z).sub(origin);
    this.focus.lerp(delta,blend);
    const target=this.focus.clone().add(origin);
    this.spacing=T.MathUtils.lerp(this.spacing??0,Math.abs(half)*2,blend);
    const portrait=aspect<1;
    const zoom=1/Math.min(1,aspect*1.32);
    const speed=clamp((anchor.speed-25)/34);
    let angle,height,radius,mode;
    if(t<3.48) {
      const launch=ease(-1.9,-.18,t), thrust=ease(0,1.9,t);
      mode=0;angle=3.55-.39*launch+.03*thrust;height=3.73-2.37*launch+1.23*thrust;radius=10.6-3.27*launch+1.1*thrust;
    } else if(t<7.57) {
      const pan=ease(3.48,7.57,t);
      mode=1;angle=3.08-.24*Math.sin(pan*6.28);height=3.68-1.41*pan;radius=8.44;
    } else if(t<11.7) {
      // Sweeping low side view from the infield as the field accelerates.
      const pan=ease(7.57,11.7,t);
      mode=2;angle=3.95-.86*ease(.24,.62,pan);height=2.61+2.55*pan;radius=8.8;
    } else if(t<15.95 && anchor.s<601) {
      mode=3;angle=3.21;height=3.7-1.15*ease(11.7,15.95,t);radius=8.68;
    } else {
      mode=4;angle=3.18;height=1.48;radius=7.98;
      if(anchor.s>604 && !anchor.dnf){
        const pass=ease(604,655,anchor.s);
        mode=5;angle=4.16+pass*1.01;height=2.63+1.08*pass;radius=10.76;
      }
    }
    if(t<1.6)this.spacing=Math.max(this.spacing,2.38*(1-ease(.03,1.6,t)));
    const widen=this.spacing*(portrait?1.09:.93);
    // Keep a low rig clear of the inside rail and lift for a lunge.
    height+=Math.max(0,Math.abs(Math.sin(angle)*radius)-6)*.42;
    const local=new T.Vector3(Math.cos(angle)*(radius+widen),height+widen*.55,
      Math.sin(angle)*(radius+widen));
    local.multiplyScalar(.64+.36*zoom);
    local.y+=zoom*2-2;
    local.y+=local.x*Math.sin(anchor.slope);
    local.applyAxisAngle(up,wanted.yaw);
    if(!this.reduced && t>0 && t<1.1)local.y+=.067*Math.sin(t*84)*Math.exp(-t*2.7);
    const change=cut||this.mode!==mode||blend===1;
    if(change) this.rig=local;
    else this.rig.lerp(local,1-Math.exp(-dt*14));
    camera.position.copy(target).add(this.rig);
    // Raise the dolly as it moves over either guard rail or the verge.
    const side=(camera.position.x-anchor.x)*Math.sin(anchor.roadYaw)+(camera.position.z-anchor.z)*Math.cos(anchor.roadYaw)+anchor.lane;
    camera.position.y=Math.max(camera.position.y,anchor.y+1+3.45*ease(6,10,Math.abs(side)));
    this.clearance(anchor);
    camera.clearViewOffset(); camera.aspect=aspect;
    camera.fov=portrait?Math.min(95,58*zoom+speed*3):50+11*speed;
    target.y+=.28+clamp(anchor.accel*.012,-.12,.12);
    camera.lookAt(target);
    if(!this.reduced)camera.rotateZ(-.62*anchor.roll);
    camera.updateProjectionMatrix();
    this.mode=mode;
  }
}
