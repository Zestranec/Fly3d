import * as T from '../../vendor/three.module.js';
import {track,clamp,ease} from './physics.js';

const up=new T.Vector3(0,1,0);
export class Director {
  camera=new T.PerspectiveCamera(42,1,.08,930);
  focus=new T.Vector3();
  reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  hero(rect,angle) {
    const {camera}=this,w=innerWidth,h=innerHeight;
    const distance=7.92;
    const width=Math.min(rect.width,rect.height*1.59);
    const fov=T.MathUtils.radToDeg(2*Math.atan((h/width)*3.09/distance));
    camera.fov=fov;camera.aspect=w/h;
    camera.setViewOffset(w,h, w/2-rect.x-rect.width/2,h/2-rect.y-rect.height*.518,w,h);
    camera.position.set(distance*Math.cos(angle),1.75,70+distance*Math.sin(angle));
    camera.lookAt(.15,.74,69.94);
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
  photo(plan,order) {
    const {camera}=this, aspect=innerWidth/innerHeight;
    const [a,b]=plan.order.slice(0,2).map(i=>order.find(p=>p.i===i));
    const center=track((a.s+b.s)/2-2.33,(a.lane+b.lane)/2);
    // Keep both noses and the line in frame even if the player finished third.
    const d=aspect<1?14:10;
    camera.position.set(center.x,aspect<1?12:10,center.z-d);
    camera.clearViewOffset();camera.aspect=aspect;
    camera.fov=aspect<1?76:44;
    camera.lookAt(center.x,.38,center.z);camera.updateProjectionMatrix();
  }
  collision(event,order,d) {
    const {camera}=this, aspect=innerWidth/innerHeight;
    const car=order.find(p=>p.i===event.victim),other=order.find(p=>p.i===event.attacker);
    const side=ease(-.34,1.9,d);
    const mix=.47*(1-ease(.06,.9,d));
    const target=new T.Vector3(car.x,.62,car.z).lerp(new T.Vector3(other.x,.7,other.z),mix);
    const jolt=d>0 && !this.reduced?.134*Math.exp(-d*6):0;
    const radius=aspect<1?14:9.4;
    const angle=3.88+side*.84;
    const offset=new T.Vector3(radius*Math.cos(angle),3.65+side*2.35,radius*Math.sin(angle));
    offset.applyAxisAngle(up,Math.PI);
    camera.position.copy(target).add(offset);
    camera.position.y+=jolt*Math.sin(d*104);
    camera.position.x+=jolt*Math.cos(d*71);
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
    const duel=1-ease(10,30,Math.abs(dist));
    const half=clamp(dist,-19,19)*(.12+.32*duel);
    const wanted=track(anchor.s-2.33+half,anchor.lane+((rival?.lane??anchor.lane)-anchor.lane)*.5*duel);
    const origin=new T.Vector3(anchor.x,0,anchor.z);
    const delta=new T.Vector3(wanted.x,.50,wanted.z).sub(origin);
    this.focus.lerp(delta,blend);
    const target=this.focus.clone().add(origin);
    this.spacing=T.MathUtils.lerp(this.spacing??0,Math.abs(half)*2,blend);
    const portrait=aspect<1;
    const zoom=1/Math.min(1,aspect*1.32);
    const speed=clamp((anchor.speed-25)/34);
    let angle,height,radius,mode;
    if(t<3.48) {
      const launch=ease(-1.32,1.5,t);
      mode=0;angle=3.78-.54*launch;height=5.1-3.85*launch;radius=13.6-6.46*launch;
    } else if(t<7.57) {
      const pan=ease(3.48,7.57,t);
      mode=1;angle=3.93-.83*pan;height=2.65-1.42*pan;radius=8.24-.94*pan;
    } else if(t<11.7) {
      // Sweeping low side view from the infield as the field accelerates.
      const pan=ease(7.57,11.7,t);
      mode=2;angle=portrait?3.93:4.03+pan*1.14;height=1.81+1.55*pan;radius=9.6-1.65*Math.sin(Math.PI*pan);
    } else if(t<15.95) {
      mode=3;angle=3.13+.44*ease(11.7,15.95,t);height=1.31;radius=7.55;
    } else {
      mode=4;angle=portrait?3.78:3.64+1.01*ease(15.95,19,t);height=2.35+2.55*ease(16,19,t);radius=8.98;
    }
    if(t<.64)this.spacing=Math.max(this.spacing,1.55);
    const widen=this.spacing*(portrait?1.09:.93);
    // Keep a low rig clear of the inside rail and lift for a lunge.
    height+=Math.max(0,Math.abs(Math.sin(angle)*radius)-6)*.42;
    const local=new T.Vector3(Math.cos(angle)*(radius+widen),height+widen*.55,
      Math.sin(angle)*(radius+widen));
    local.multiplyScalar(.64+.36*zoom);
    local.y+=zoom*2-2;
    local.applyAxisAngle(up,wanted.yaw);
    const change=cut||this.mode!==mode||blend===1;
    if(change) this.rig=local;
    else this.rig.lerp(local,1-Math.exp(-dt*14));
    camera.position.copy(target).add(this.rig);
    camera.clearViewOffset(); camera.aspect=aspect;
    camera.fov=portrait?Math.min(95,58*zoom+speed*3):48+12*speed;
    target.y+=.21+clamp(anchor.accel*.012,-.12,.12);
    camera.lookAt(target);
    if(!this.reduced)camera.rotateZ(-.62*anchor.roll);
    camera.updateProjectionMatrix();
    this.mode=mode;
  }
}
