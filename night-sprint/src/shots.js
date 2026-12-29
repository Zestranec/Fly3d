import {Vector3} from '../../vendor/three.module.js';
import {track,clamp,ease} from './physics.js';

// Angles are relative to the road. Positions are functions of race time,
// so the first frame after a cut, photo or backwards seek is fully defined.
export function shot(camera,plan,order,t,rig){
  const aspect=innerWidth/innerHeight,portrait=aspect<1;
  const event=plan.impact,hit=t-event?.at;
  const winner=plan.cars[plan.order[0]],finish=t-winner.finish;
  let style=rig.style,subject=order.find(p=>p.i===rig.driver);
  if(style==='auto'){
    if(hit>-.55 && hit<2.1){
      style='contact';subject=order.find(p=>p.i===event.victim);
    }else if(finish>-.72){
      style=finish<.51?'line':'victory';subject=order.find(p=>p.i===winner.i);
    }else{
      style=t<0?'grid':t<2.86?'launch':t<5.24?'drone':t<7.64?'reverse':
        t<11.56?'chase':t<13.93?'crane':'sprint';
      if(subject.dnf && subject.dt>2.65)subject=order.find(p=>!p.dnf);
    }
  }
  const p=subject,s=p.s-2.33;
  const centre=new Vector3(p.x,p.y,p.z);
  const target=centre.clone(),eye=camera.position;
  let angle=Math.PI,radius=7.1,high=1.47,aim=.72,fov=50,bank=0;
  switch(style){
    case 'grid': {
      const u=ease(-2,.28,t);
      angle=-.7+.55*u;radius=6.9-.94*u;high=.68+.53*u;aim=.68;fov=41;
      break;
    }
    case 'launch':
      angle=3.04+.26*ease(.08,2.9,t);high=1.08+1.12*ease(0,2.4,t);
      radius=6.75+1.56*ease(0,2.35,t);fov=57;aim=.98;break;
    case 'chase':
      angle=Math.PI-.17*Math.sin(.94*t);radius=6.1;high=1.66;
      fov=56;bank=-.58*p.roll;break;
    case 'reverse':
      angle=-.49+.91*ease(5.16,7.9,t);radius=6.7;high=.91+1.04*ease(5.35,7.43,t);
      fov=44;bank=.32*p.roll;break;
    case 'drone':
      high=16.5+3.1*Math.cos(.8*t);angle=Math.PI+.56*Math.sin(.71*t);
      radius=12.4;aim=.2;fov=55;bank=-.048*Math.sin(t*1.1);break;
    case 'crane':{
      const u=ease(11.38,14.22,t);
      high=11.-8.8*u;radius=9.4-2.2*u;angle=4.46-.87*u;fov=48;break;
    }
    case 'sprint':
      high=2.58-1.42*ease(14,17,t);radius=7.7;angle=2.61+.62*ease(14,16.75,t);
      fov=49;aim=.94;break;
    case 'contact':
      angle=3.6+ease(-.54,2.1,hit)*1.03;radius=10;high=3.2+ease(0,2,hit)*3;
      fov=51;bank=.045*Math.sin(hit*3);break;
    case 'line':{
      const u=ease(-.77,.6,finish);
      angle=-2.51+1.79*u;radius=8.5;high=1.25+1.56*u;fov=42;break;
    }
    case 'victory':{
      const u=ease(.47,20.1-winner.finish,finish);
      angle=.67-1.19*u;radius=7.8-1.28*u;high=1.89-1.1*u;fov=41;break;
    }
    case 'orbit':
      angle=rig.angle;radius=rig.radius*Math.cos(rig.lift);
      high=.71+rig.radius*Math.sin(rig.lift);fov=44;break;
    case 'podium':
      angle=-.85;radius=7.4;high=1.44;aim=.79;
      fov=2*Math.atan(Math.max(.456*innerHeight/rig.width,.275*innerHeight/rig.height))*180/Math.PI;break;
  }
  // Follow the centreline through the bends rather than snapping with
  // steering or countersteering. Widen portrait framing for a side profile.
  const a=track(s-4),b=track(s+4),heading=Math.atan2(b.z-a.z,b.x-a.x);
  const span=1.46+1.65*Math.abs(Math.sin(angle));
  const distance=Math.hypot(radius,high-aim);
  if(portrait)fov=Math.max(fov,Math.min(95,2*Math.atan(span/(distance*aspect))*180/Math.PI));
  const az=angle+heading;
  eye.set(p.x+radius*Math.cos(az),p.y+high,p.z+radius*Math.sin(az));
  target.y+=aim;
  if(style!=='orbit' && style!=='contact'){
    const lift=clamp(1-high/11);
    eye.y+=lift*radius*Math.cos(angle)*Math.sin(p.slope);
  }
  // Keep the lens above the road, armco and neighbouring cars. A smooth
  // lift avoids clipping without replacing a side-on shot by a frontal one.
  let at=s;
  for(let i=0;i<3;i++){
    const q=track(at);
    at+=clamp((eye.x-q.x)*Math.cos(q.yaw)-(eye.z-q.z)*Math.sin(q.yaw),-17,17);
  }
  const base=track(at),x=eye.x-base.x,z=eye.z-base.z;
  const offset=x*Math.sin(base.yaw)+z*Math.cos(base.yaw);
  const edge=ease(6.7,9.3,Math.abs(offset));
  const excess=Math.max(0,Math.abs(offset)-9.48);
  eye.x-=Math.sign(offset)*excess*Math.sin(base.yaw);
  eye.z-=Math.sign(offset)*excess*Math.cos(base.yaw);
  eye.y=Math.max(eye.y,base.y+.37+3.97*edge);
  for(const other of order)if(other!==p){
    const gap=Math.hypot(eye.x-other.x,eye.z-other.z);
    const sight=centre.clone().lerp(eye,.59);
    const block=Math.hypot(sight.x-other.x,sight.z-other.z);
    const avoid=2.6*(1-ease(1.45,3.8,gap))+1.86*(1-ease(1.25,3.25,block));
    if(avoid>0)eye.y=Math.max(eye.y,base.y+avoid);
  }
  camera.clearViewOffset();camera.aspect=aspect;
  if(style==='podium')camera.setViewOffset(innerWidth,innerHeight,(innerWidth-rig.width)/2,(innerHeight-rig.height)/2,innerWidth,innerHeight);
  camera.lookAt(target);camera.rotateZ(bank);
  camera.fov=fov;camera.updateProjectionMatrix();
  return {id:p.i,style,focus:eye.distanceTo(target),angle,lift:Math.atan2(high-.71,radius)};
}
