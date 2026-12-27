import {TRACKS} from './model.js';
import {DRIVE} from './scenario.js';
import {track,LAP} from './circuit.js';
export {track,LAP};

const PI=Math.PI, TAU=2*PI;
export const EDGE=9;
export const clamp=(v,min=0,max=1)=>Math.min(max,Math.max(min,v));
export function ease(a,b,x) {
  const k=clamp((x-a)/(b-a));
  return k*k*(3-2*k);
}
function pulse(a,b,c,d,x) {return ease(a,b,x)-ease(c,d,x)}
export const runoff=s=>12*pulse(199,244,319,350,s);

// Integrate a standing start along the measured centreline. A forward
// acceleration pass and a backwards brake pass link successive apex speeds.
// The sprint is time-scaled to the same 19 s driving window in all weathers.
const pace={};
for(const [weather,{wet,grip}] of Object.entries(TRACKS)){
  const v=[0],time=[0];
  for(let i=1;i<=LAP;i++){
    const corner=Math.sqrt(35*grip/Math.abs(track(i).curve));
    v.push(Math.min(54-wet*3,corner,Math.sqrt(v[i-1]**2+24*grip)));
  }
  for(let i=LAP-1;i>0;i--)v[i]=Math.min(v[i],Math.sqrt(v[i+1]**2+38*grip*grip));
  for(let i=1;i<=LAP;i++)time.push(time[i-1]+2/(v[i]+v[i-1]));
  const mult=time[LAP]/DRIVE;
  pace[weather]=seconds=>{
    const t=seconds*mult;
    if(t<=0)return 0;
    if(t>=time[LAP])return LAP+v[LAP]*(t-time[LAP]);
    let a=0,b=LAP;
    while(b-a>1){
      const m=(a+b)>>1;
      if(time[m]>t)b=m;else a=m;
    }
    const dt=t-time[a];
    return a+dt*(v[a]+.5*(v[b]-v[a])*dt/(time[b]-time[a]));
  };
}

function run(c,t,wet,road) {
  if(t<=0)return 0;
  const thunder=c.i===0, comet=c.i===1;
  const wheelspin=thunder && c.clutch<.105+.14*wet;
  const reaction=(thunder?.045:comet?.095:.145)+.24*c.launch+(wheelspin?.12:0);
  if(t<=reaction)return 0;
  const gain=DRIVE-(c.finish??DRIVE);
  const launch=(thunder?.152-.10*wet:comet?.035:-.025)+.46*c.launch-(wheelspin?.143:0);
  const start=-reaction*(1-ease(2,5,t))+launch*pulse(0,2.65,3.8,5.75,t);
  // Grom stays on the throttle into the braking zone, carries too much
  // speed in the wet. Kometa comes off the brakes early and drives out.
  const dive=thunder?.149:comet?-.058:-.01;
  const exit=thunder?-.08-.23*wet:comet?.095+.16*wet:.056;
  const early=dive*pulse(2.31,3.32,3.48,4.6,t)+exit*pulse(3.88,5.35,6.65,8.43,t);
  const attack=c.attack*pulse(4.4,7.19,7.4,10.64,t);
  const defense=dive*pulse(8.76,9.82,10.1,11.44,t)+exit*pulse(10.21,11.64,12.86,14.18,t);
  const error=c.error ? -(thunder?.35:.23)*pulse(9.2,11.8,12.2,15.6,t) : 0;
  const advance=gain*(.57*ease(2.7+c.move,11.3,t)+.43*ease(8.51+c.move,15.55,t));
  const counter=-c.attack*.69*pulse(8.5,11.65,12.4,15.55,t);
  // Molniya gives up the lead for a tow, then pulls out on the last climb.
  const timing=thunder?.07:comet?.026:-.08;
  const wait=c.i===2 && c.finish ? .30*(1-ease(.5,1.9,gain))+.16 : 0;
  const kick=c.finish ? (wait+c.kick*.39)*pulse(10.32,c.finish-3.68,c.finish-3.45,c.finish,t):0;
  let time=t+start+early+attack+defense+advance+counter+error+timing*pulse(12.55,14.25,14.8,15.64,t)-kick;
  if(c.impact && c.slot>=0) {
    const d=t-c.impact;
    const delta=c.slot===0?-.048+.042*Math.min(d,0)-.12*ease(0,1.1,d):0;
    time+=(t+delta-time)*pulse(-4.25,-.53,.1,5.65,d);
    if(c.spin) time-=.93*pulse(0,2.38,2.6,8.7,d);
  }
  if(c.touch>=0) time+=(t+.08-time)*pulse(5.2,8.4,8.56,13.7,t);
  return road(time);
}

// A shared lane reservation keeps cars apart whenever they are alongside.
// With clear air they can use the full width, brake on the outside and cut
// towards the apex. A trailing driver can pull into another car's wake.
function line(plan,c,t,s,wet,road) {
  const slot=c.slot;
  const entry=track(s+21).curve,here=track(s).curve;
  const corner=clamp(-here*20+entry*9,-1,1);
  const base=3.36*slot+corner*1.12*ease(0,25,s);
  if(c.impact && slot>=0 && t>c.impact-1.42 && t<c.impact+3.9) {
    const d=t-c.impact;
    const hit=slot===0 ? 1.63 : 3.75;
    let lane=base+(hit-base)*pulse(-1.42,-.22,.16,1.45,d);
    if(slot===0) lane-=.19*pulse(-1.3,-.56,-.39,0,d)+.69*pulse(.13,.96,1.31,2.52,d);
    else if(c.spin) lane+=(5.96-lane)*pulse(.16,.76,2.24,3.9,d);
    return lane;
  }
  if(c.touch>=0) {
    const touch=(c.touch===0?-2.25:-.12);
    return base+(touch-base)*pulse(6.9,8.4,8.57,9.7,t);
  }
  if(t<.2 || c.crash!==null || (c.impact && slot===-1))return base;
  let free=1,toward=0,weight=0,gap=Infinity;
  for(const other of plan.cars)if(other!==c) {
    if(other.crash!==null)free*=1-ease(other.crash-1.42,other.crash-.4,t);
    const dist=run(other,t,wet,road)-s;
    free=Math.min(free,ease(9,c.i===2?20:24,Math.abs(dist)));
    if(c.i===2 && dist>0 && other.crash===null && !other.impact){
      const w=ease(0,7,dist)*Math.exp(-dist/7);
      gap=Math.min(gap,dist);toward+=w*line(plan,other,t,s+dist,wet,road);weight+=w;
    }
  }
  let wanted=corner*(c.i===1?3.15:c.i===2?2.45:3.85);
  if(c.i===0)wanted-=corner*(.72+wet*2.7)*pulse(3.54,4.32,4.6,5.93,t);
  if(c.i===1)wanted+=corner*.96;
  if(c.i===2 && weight>0) {
    const tow=(1-ease(23,43,gap))*ease(5.5,10,gap)*(1-ease(15.15,16.3,t));
    wanted+=(toward/weight-wanted)*tow;
  }
  const release=c.impact ? 1-pulse(c.impact-2.85,c.impact-1.42,c.impact+3.9,c.impact+5,t):1;
  return base+(wanted-base)*free*release*ease(.24,2.56,t);
}
function position(plan,c,t,wet,road) {
  const dt=c.crash===null?-1:t-c.crash;
  const off=c.impact && c.slot===1;
  const duration=off?2.48:2.08;
  const u=clamp(dt/duration);
  const at=dt>0?c.crash+duration*(u-.5*u*u):t;
  const s=run(c,at,wet,road);
  let lane=line(plan,c,at,s,wet,road),slip=0;
  if(dt>0 && off) {
    lane=3.75+12.75*(1-(1-u)**1.85);
    slip=-1.24*ease(0,1.75,dt)+.13*ease(1.75,2.5,dt);
  } else if(dt>0) {
    const impact=ease(0,1.24,dt);
    lane=lane*(1-impact)+c.slot*((c.spin?6.18:6.66)+.63*ease(1.84,2.38,dt))*impact;
    slip=-c.slot*(c.spin ? 3.28*ease(.84,2.34,dt) : .48*pulse(.2,1.29,1.35,1.98,dt));
  } else {
    if(c.impact && c.slot===1 && c.spin) slip=-TAU*ease(.24,2.41,t-c.impact);
    if(c.error)slip=(c.slot===1?-1:1)*.105*pulse(9.9,10.48,10.56,11.31,t);
  }
  return {...track(s-2.33,lane),s,lane,slip};
}
export function pose(plan,c,t) {
  const {wet,grip}=TRACKS[plan.config.weather],h=.035,road=pace[plan.config.weather];
  const p=position(plan,c,t,wet,road),a=position(plan,c,t-h,wet,road),b=position(plan,c,t+h,wet,road);
  const speed=t<=0?0:Math.hypot(b.x-a.x,b.z-a.z,b.y-a.y)/(2*h);
  const accel=(b.s+a.s-2*p.s)/(h*h);
  const dt=c.crash===null?-10:t-c.crash;
  const steering=c.impact && c.slot>=0 ? 1-pulse(-.8,-.52,.105,.28,t-c.impact) : 1;
  const roadYaw=p.yaw;
  p.yaw+=p.slip-steering*Math.atan2(b.lane-a.lane,Math.max(.48,Math.hypot(b.x-a.x,b.z-a.z)));
  const slope=Math.atan2(track(p.s-.95).y-track(p.s-3.71).y,2.76*(1+p.curve*p.lane));
  const turn=clamp(p.curve*speed*speed/40,-1,1);
  const hit=c.impact && c.slot>=0 ? t-c.impact : -2;
  const bump=hit>=0 && hit<.58 ? (c.slot?1:-1)*Math.sin(hit*24)*Math.exp(-5*hit)*2.5 : c.touch>=0 ? Math.sin((t-8.4)*24)*pulse(8.39,8.44,8.49,8.95,t) : 0;
  return {...p,i:c.i,speed,accel,dt,slope,roadYaw,
    roll:turn*.051/grip+bump*.034,pitch:clamp(accel*.0028,-.055,.036),
    steer:Math.atan(2.84*p.curve)-Math.sin(p.slip)*.24,brake:accel < -3.4 && speed>0,
    dnf:dt>=1.35,finish:c.finish!==null && t>=c.finish,rank:plan.order.indexOf(c.i)};
}

export function frame(plan,t) {
  return plan.cars.map(c=>pose(plan,c,t)).sort((a,b)=>
    Number(a.dnf)-Number(b.dnf) || (a.finish && b.finish ? a.rank-b.rank : b.s-a.s));
}
