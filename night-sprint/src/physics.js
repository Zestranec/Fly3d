import {TRACKS} from './model.js';
import {DRIVE} from './scenario.js';

const PI=Math.PI, TAU=2*PI;
export const R=70, STRAIGHT=185, LAP=2*STRAIGHT+TAU*R, EDGE=9;
export const clamp=(v,min=0,max=1)=>Math.min(max,Math.max(min,v));
export function ease(a,b,x) {
  const k=clamp((x-a)/(b-a));
  return k*k*(3-2*k);
}
function pulse(a,b,c,d,x) {return ease(a,b,x)-ease(c,d,x)}

// Local +X is forward, +Z is the outside of the track. Start halfway down a straight.
export function track(s,lane=0) {
  const u=((s+STRAIGHT/2)%LAP+LAP)%LAP, side=u>=LAP/2?-1:1;
  const h=u%(LAP/2), a=Math.max(0,(h-STRAIGHT)/R);
  const r=R+lane;
  return {x:side*(Math.min(h,STRAIGHT)-STRAIGHT/2+r*Math.sin(a)),
    z:side*r*Math.cos(a),yaw:a+(side===1?0:PI),turn:h>STRAIGHT};
}

// A shared speed curve integrated over a lap. Wet braking begins earlier.
// Shifts in time encode local pace differences, preserving positive speed at the line.
function roadTime(t,wet) {
  const w=2*TAU/DRIVE, phase=wet*.34;
  return LAP/DRIVE*(t+(.172+.063*wet)*(Math.sin(w*t+phase)-Math.sin(phase))/w);
}
function run(c,t,wet) {
  const thunder=c.i===0, comet=c.i===1;
  const attack=thunder ? .165-.075*wet : comet ? -.046 : -.113;
  const start=(attack+c.launch)*pulse(0,2.7,3.8,7.9,t);
  const curve=thunder ? .127-.225*wet : comet ? .105*wet : .085;
  const entry=curve*pulse(2.4,4.5,5,7.6,t);
  const chase=c.attack*pulse(4.5,8.5,10,14.4,t);
  const late=thunder ? -.10*wet : comet ? .043 : -.082;
  const draft=late*pulse(9,12.5,13.8,15.70,t);
  const mistake=c.error ? -.24*pulse(9.2,11.8,12.2,15.6,t) : 0;
  const gain=DRIVE-(c.finish??DRIVE);
  const advance=gain*(.63*ease(2.1+c.move,13.9,t)+.37*ease(9+c.move,15.7,t));
  const exit=c.finish===null ? 0 : c.kick*pulse(10.2,c.finish-2.85,c.finish-2.8,c.finish,t);
  let time=t+start+entry+chase+draft+mistake+advance-exit;
  // Intersect two longitudinal paths on the back straight for a glancing touch.
  if(c.touch>=0) time+=(t+.13-time)*pulse(5.2,9,9.12,13,t);
  return roadTime(time,wet);
}

function line(c,t,wet) {
  const apex=pulse(1,4.7,5.25,8.6,t)+pulse(10.3,14,14.6,17.8,t);
  let lateral=c.slot*3.27+1.35-(3.15-wet)*apex;
  if(c.i===0) lateral+=wet*.64*apex;
  if(c.i===1) lateral-=.38*apex;
  if(c.i===2) lateral-=.42*pulse(13.9,15.5,16,18.3,t);
  if(c.touch>=0) lateral+=(c.touch===0?1:-1)*.579*pulse(7.5,9,9.1,9.96,t);
  return lateral;
}

// Reduce lane spacing when the track ahead is clear. All cars reserve their
// side of a pass before closing to within a car length. The middle car holds
// the line. Outside cars can follow its wake on either straight.
function racingLine(plan,c,t,wet) {
  const preferred=line(c,t,wet);
  if(!c.slot || c.crash!==null || t<1 || c.touch>=0 && t>=7 && t<=10) return preferred;
  const middle=plan.cars.find(other=>other.slot===0);
  const delta=run(middle,t,wet)-run(c,t,wet);
  let freedom=ease(6,23,Math.abs(delta))*ease(1,4.2,t);
  if(c.touch>=0) freedom*=1-pulse(5,7,10,12,t);
  // A driver cannot cross the centre when another car is directly alongside.
  const far=plan.cars.find(other=>other.slot===-c.slot);
  freedom*=.57+.43*ease(7,22,Math.abs(run(far,t,wet)-run(c,t,wet)));
  const tow=c.i===2 && delta>0 ? .98 : .64;
  return preferred+(line(middle,t,wet)-preferred)*freedom*tow;
}

function position(plan,c,t,wet) {
  const dt=c.crash===null ? -1 : t-c.crash;
  let lane=racingLine(plan,c,t,wet), s, slip=0;
  if(dt>0) {
    // Smooth braking to rest, first running wide, then rebounding off the rail.
    const impact=ease(0,1.35,dt);
    const sign=c.slot;
    lane=lane*(1-impact)+sign*((c.spin?6.49:6.96)+.8*ease(1.84,2.38,dt))*impact;
    const q=Math.min(1,dt/2.34);
    s=run(c,c.crash+2.34*(q-.5*q*q),wet);
    slip=-sign*(c.spin ? 3.28*ease(.84,2.34,dt) : .48*pulse(.2,1.29,1.35,1.98,dt));
  } else {
    s=run(c,t,wet);
    if(c.error) slip=(c.slot===1?-1:1)*.105*pulse(9.9,10.48,10.56,11.31,t);
  }
  return {...track(s-2.33,lane),s,lane,slip};
}

export function pose(plan,c,t) {
  const {wet,grip}=TRACKS[plan.config.weather], h=.035;
  const p=position(plan,c,t,wet), a=position(plan,c,t-h,wet), b=position(plan,c,t+h,wet);
  const speed=(b.s-a.s)/(2*h);
  const accel=(b.s+a.s-2*p.s)/(h*h);
  const dt=c.crash===null ? -10 : t-c.crash;
  p.yaw+=p.slip-Math.atan2(b.lane-a.lane,Math.max(.5,b.s-a.s));
  const bend=(p.s+STRAIGHT/2+LAP)%(LAP/2);
  const turn=pulse(STRAIGHT,STRAIGHT+15,LAP/2-15,LAP/2,bend)*clamp(speed/30);
  const bump=c.touch>=0 ? Math.sin((t-9)*24)*pulse(8.99,9.04,9.09,9.55,t) : 0;
  return {...p,i:c.i,speed,accel,dt,
    roll:-turn*.042/grip+bump*.034, pitch:clamp(accel*.003,-.048,.025),
    steer:.066*turn-p.slip*.19,brake:accel < -3.4 && speed>0,
    dnf:dt>=1.35, finish:c.finish!==null && t>=c.finish, rank:plan.order.indexOf(c.i)};
}

export function frame(plan,t) {
  return plan.cars.map(c=>pose(plan,c,t)).sort((a,b)=>
    Number(a.dnf)-Number(b.dnf) || (a.finish && b.finish ? a.rank-b.rank : b.s-a.s));
}
