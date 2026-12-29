import * as T from '../../vendor/three.module.js';
import {track,LAP,clamp,ease,frame,splineWeights} from './physics.js';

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
  portrait(rect,angle,position,zoom=false) {
    const {camera}=this,w=innerWidth,h=innerHeight;
    const distance=3.12;
    const height=Math.min(rect.width*(zoom?1.04:1.72),rect.height);
    camera.setViewOffset(w,h,w/2-rect.x-rect.width*.5,h/2-rect.y-rect.height*.49,w,h);
    camera.position.set(distance*Math.cos(angle),zoom?1.54:1.27,distance*Math.sin(angle)).add(position);
    camera.fov=T.MathUtils.radToDeg(2*Math.atan((h/height)*(zoom?.535:1.245)/distance));
    camera.lookAt(position.x,zoom?1.41:.94,position.z);
    camera.updateProjectionMatrix();
  }
  clearance(anchor,eye=this.camera.position) {
    // Project the rig itself onto the local track. The driver's lateral
    // offset is not a valid proxy for camera clearance through an S bend.
    let s=anchor.s-2.33;
    for(let i=0;i<3;i++){
      const p=track(s);
      s+=clamp((eye.x-p.x)*Math.cos(p.yaw)-(eye.z-p.z)*Math.sin(p.yaw),-17,17);
    }
    const p=track(s),nx=Math.sin(p.yaw),nz=Math.cos(p.yaw);
    const lane=(eye.x-p.x)*nx+(eye.z-p.z)*nz;
    const pit=1-ease(26,57,s)+ease(LAP-92,LAP-70,s);
    const limit=10.85-1.05*pit;
    const adjust=clamp(lane,-limit,limit)-lane;
    eye.x+=adjust*nx;eye.z+=adjust*nz;
    eye.y=Math.max(eye.y,p.y+1.23+(3.64-1.66*pit)*ease(6,10,Math.abs(lane)));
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
  // Evaluate dolly keys relative to one moving car. Subject changes are
  // reserved for the incident insert and the hand-off after a retirement.
  key(plan,subject,at,insert,aspect) {
    const order=frame(plan,at);
    const anchor=order.find(p=>p.i===subject);
    const portrait=aspect<1,zoom=1/Math.min(1,aspect*1.32);
    let longitudinal=0,transverse=0,gap=0,weight=0;
    for(const rival of order)if(rival!==anchor){
      const ds=rival.s-anchor.s,dl=rival.lane-anchor.lane;
      const active=1-ease(.1,1.35,rival.dt);
      const w=active*(1-ease(7,26,Math.abs(ds)))*(1-ease(4.5,9.5,Math.abs(dl)));
      weight+=w;
      longitudinal+=w*ds;
      transverse+=w*dl;
      gap+=w*Math.abs(ds);
    }
    const race=1-ease(.15,1.3,anchor.dt);
    const share=race/(1+weight);
    const wanted=track(anchor.s-2.33+share*longitudinal,anchor.lane+share*transverse);
    const launch=ease(-1.9,-.18,at),thrust=ease(0,1.9,at);
    // Fly a single continuous arc. Finish tracking follows distance so that
    // short and long duels get the same approach to the chequered line.
    const rise=ease(2.4,4.2,at),sweep=ease(5.2,8.0,at),returning=ease(8.35,10.94,at);
    const climb=ease(9.1,11.44,at),drop=ease(11.45,15.2,at);
    const finish=ease(555,663,anchor.s);
    const angle=3.55-.39*launch+.03*thrust-.33*rise+.9*sweep-.61*returning+1.86*finish;
    const spread=2.38*(1-ease(.03,1.6,at))+gap*share*(portrait?1.47:1.27);
    const high=3.73-2.37*launch+1.23*thrust+.95*rise-.69*sweep+1.74*climb-2.46*drop+1.75*finish;
    const radius=10.6-3.27*launch+1.1*thrust+spread+2.35*finish;
    const height=high+.51*spread+1.25*ease(5.8,9.4,Math.abs(radius*Math.sin(angle)));
    const local=new T.Vector3(Math.cos(angle)*radius,height,Math.sin(angle)*radius);
    local.multiplyScalar(.64+.36*zoom);
    local.y+=zoom*2-2+local.x*Math.sin(anchor.slope);
    local.applyAxisAngle(up,wanted.yaw);
    const target=new T.Vector3(wanted.x,wanted.y+.5,wanted.z);
    const eye=local.add(target);
    target.y+=.27+clamp(anchor.accel*.004,-.074,.074);
    const speed=ease(24,62,anchor.speed);
    let fov=portrait?Math.min(95,58*zoom+speed*3):50+9*speed;
    let roll=this.reduced?0:-.51*anchor.roll;
    if(plan.impact?.victim===subject){
      const d=at-plan.impact.at,side=ease(-.34,1.9,d);
      const mix=insert?1:ease(-1.57,-.15,d)*(1-ease(1.25,2.58,d));
      const other=order.find(p=>p.i===plan.impact.attacker);
      const hit=new T.Vector3(anchor.x,anchor.y+.62,anchor.z)
        .lerp(new T.Vector3(other.x,other.y+.7,other.z),.47*(1-ease(.06,.9,d)));
      const r=portrait?14:9.4,theta=3.88+side*.84;
      const boom=new T.Vector3(r*Math.cos(theta),3.65+side*2.35,r*Math.sin(theta));
      boom.applyAxisAngle(up,anchor.roadYaw);
      target.lerp(hit,mix);eye.lerp(boom.add(hit),mix);
      fov+=mix*((portrait?80:47)+side*7-fov);
      if(!this.reduced)roll+=mix*(.047*Math.sin(side*Math.PI)-roll);
    }
    this.clearance(anchor,eye);
    const origin=new T.Vector3(anchor.x,anchor.y,anchor.z);
    return {eye:eye.sub(origin),target:target.sub(origin),roll,fov};
  }
  race(plan,order,t,dt,cut) {
    const {camera}=this, aspect=innerWidth/innerHeight;
    const incident=plan.impact,d=t-incident?.at;
    const me=order.find(p=>p.i===plan.config.pilot);
    const close=incident && d>-.34 && d<2.2;
    const insert=close && incident.victim!==me.i;
    const retired=me.dnf && me.dt>2.65;
    // Choose the live leader at hand-off once, even if the lead swaps
    // afterwards. Reconstruct the same decision when resuming mid-race.
    let id=insert ? incident.victim : me.i;
    if(!insert && retired) {
      if(this.plan!==plan || !this.handoff) {
        const at=plan.cars[me.i].crash+2.65;
        this.handoff=frame(plan,at).find(p=>!p.dnf);
      }
      const leader=order.find(p=>p.i===this.handoff.i);
      id=leader.dnf && leader.dt>2.65 ? order.find(p=>!p.dnf).i : leader.i;
    }else this.handoff=null;
    const anchor=order.find(p=>p.i===id);
    if(cut||this.plan!==plan||this.aspect!==aspect||this.anchor!==id||this.insert!==insert){
      this.keys=new Map();
      this.plan=plan;this.aspect=aspect;
      this.anchor=id;this.insert=insert;
    }
    this.mode=close?9:0;
    // At most one new key per 100 ms. Centred sampling keeps turns in
    // phase, including on the very first frame after a seek or reload.
    const u=t*10,k=Math.floor(u),weights=splineWeights(u-k);
    const eye=camera.position.set(anchor.x,anchor.y,anchor.z);
    const target=this.focus.copy(eye);
    let roll=0,fov=0;
    for(let i=0;i<weights.length;i++){
      const n=k+i-3,weight=weights[i];
      if(!this.keys.has(n))this.keys.set(n,this.key(plan,id,n/10,insert,aspect));
      const point=this.keys.get(n);
      eye.addScaledVector(point.eye,weight);target.addScaledVector(point.target,weight);
      roll+=point.roll*weight;fov+=point.fov*weight;
    }
    if(!this.reduced && close && d>0){
      const kick=.087*ease(0,.045,d)*Math.exp(-5*d);
      eye.y+=kick*Math.sin(d*48);
      roll+=.135*kick*Math.sin(d*42);
    }
    camera.clearViewOffset();camera.aspect=aspect;
    camera.lookAt(target);
    // Keep a strip of sky above the starting lights and in forward views.
    const skyRoom=(aspect<1?.022:.078)*(1-ease(3.2,6.7,t)*.45)*(1-ease(14.5,17.4,t));
    camera.rotateX(skyRoom);camera.rotateZ(roll);
    camera.fov=fov;camera.updateProjectionMatrix();
  }
}
