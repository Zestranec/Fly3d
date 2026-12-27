import * as T from '../../vendor/three.module.js';
import {track,clamp,ease} from './physics.js';

const up=new T.Vector3(0,1,0);
export class Director {
  camera=new T.PerspectiveCamera(42,1,.08,930);
  focus=new T.Vector3();
  hero(rect,angle) {
    const {camera}=this,w=innerWidth,h=innerHeight;
    const distance=7.92;
    const width=Math.min(rect.width,rect.height*1.59);
    const fov=T.MathUtils.radToDeg(2*Math.atan((h/width)*2.95/distance));
    camera.fov=fov;camera.aspect=w/h;
    camera.setViewOffset(w,h, w/2-rect.x-rect.width/2,h/2-rect.y-rect.height*.518,w,h);
    camera.position.set(distance*Math.cos(angle),1.75,70+distance*Math.sin(angle));
    camera.lookAt(.15,.619,70);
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
  race(plan,order,t,dt,cut) {
    const {camera}=this, aspect=innerWidth/innerHeight;
    const me=order.find(p=>p.i===plan.config.pilot),active=order.filter(p=>!p.dnf);
    const anchor=me.dnf && me.dt>2.65 ? active[0] : me;
    const top=plan.config.goal==='top2';
    const border=top && active.length===3 && active[0].s-active[1].s>7 && anchor!==active[0]?1:0;
    const rival=active[border]===anchor?active[border+1]:active[border];
    const blend=cut || this.anchor!==anchor.i ? 1:1-Math.exp(-dt*5);
    this.anchor=anchor.i;
    const dist=anchor.dnf?0:(rival?.s??anchor.s)-anchor.s;
    const half=clamp(dist,-33,33)*.46;
    const wanted=track(anchor.s-2.33+half,(anchor.lane+(rival?.lane??anchor.lane))*.5);
    const origin=new T.Vector3(anchor.x,0,anchor.z);
    const delta=new T.Vector3(wanted.x,.50,wanted.z).sub(origin);
    this.focus.lerp(delta,blend);
    const target=this.focus.clone().add(origin);
    this.spacing=T.MathUtils.lerp(this.spacing??0,Math.abs(half)*2,blend);
    const portrait=aspect<1;
    const zoom=1/Math.min(1,aspect*1.32);
    let angle,height,radius,mode;
    if(t<3.86) {
      mode=0;angle=3.68-.45*ease(-1.5,3.8,t);height=4.2;radius=12;
    } else if(t<8.64) {
      mode=1;angle=3.45;height=2.4;radius=10.4;
    } else if(t<12.93) {
      mode=2;angle=portrait?3.86:4.39;height=4.8;radius=10.8;
    } else {
      mode=3;angle=3.34+(portrait?.43:1.07)*ease(13,17.4,t);height=3.45;radius=10.4;
    }
    if(t<1.6) this.spacing=Math.max(this.spacing,1.8);
    const widen=this.spacing*(portrait?.96:.81);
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
    camera.fov=portrait?Math.min(94,59*zoom):49;
    camera.lookAt(target);camera.updateProjectionMatrix();
    this.mode=mode;
  }
}
