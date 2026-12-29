import {TRACKS} from './model.js';
import {DRIVE} from './scenario.js';
import {track,LAP} from './circuit.js';
import {puddleDepth} from './puddles.js';
import {wheelWakes} from './wake.js';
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

// Follow the outside on entry, then cross to the apex. All shaders and
// cars use the same coordinates relative to the centre of the asphalt.
export function racingLine(s) {
  const approach=track(s+21).curve,apex=track(s).curve;
  return 2.45*Math.tanh(-20*apex+9*approach);
}
export function surfaceWater(s,lane,wet) {
  if(!wet)return 0;
  const phase=s*TAU/LAP;
  const damp=.5+.3*Math.sin(phase*7+.84)+.2*Math.sin(phase*13);
  if(wet===1)return .82+.18*damp;
  const offset=Math.abs(lane-racingLine(s));
  return .12+.12*damp+.42*ease(.24,3.21,offset);
}

// Integrate a standing start along the measured centreline. A forward
// acceleration pass and a backwards brake pass link successive apex speeds.
// The sprint is time-scaled to the same 19 s driving window in all weathers.
const pace={},rate={};
for(const [weather,{wet,grip}] of Object.entries(TRACKS)){
  const v=[0],time=[0];
  for(let i=1;i<=LAP;i++){
    const corner=Math.sqrt(35*grip/Math.abs(track(i).curve));
    v.push(Math.min(54-wet*3,corner,Math.sqrt(v[i-1]**2+24*grip)));
  }
  for(let i=LAP-1;i>0;i--)v[i]=Math.min(v[i],Math.sqrt(v[i+1]**2+38*grip*grip));
  for(let i=1;i<=LAP;i++)time.push(time[i-1]+2/(v[i]+v[i-1]));
  const mult=time[LAP]/DRIVE;
  rate[weather]=mult;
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
  const spinLoss=wet*(thunder?.18:comet?.066:.115)*(1.13-.5*c.clutch);
  const start=-reaction*(1-ease(2,5,t))+launch*pulse(0,2.65,3.8,5.75,t)
    -spinLoss*pulse(reaction,1.35,1.65,3.64,t);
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
  if(wet>0 && wet<1) {
    const dryLine=racingLine(s-2.33);
    wanted+=(dryLine-wanted)*(c.i===1?.79:c.i===2?.62:.35);
  }
  if(c.i===2 && weight>0) {
    const tow=(1-ease(23,43,gap))*ease(5.5,10,gap)*(1-ease(15.15,16.3,t));
    wanted+=(toward/weight-wanted)*tow;
  }
  const release=c.impact ? 1-pulse(c.impact-2.85,c.impact-1.42,c.impact+3.9,c.impact+5,t):1;
  return base+(wanted-base)*free*release*ease(.24,2.56,t);
}

// The tyre budget is shared between braking/drive and cornering. Measure
// demand in the pace model's physical time before 19 s sprint compression.
// Excess demand moves the contact patch outwards, lets the rear rotate
// and spins the driven wheels under power. Never change the drawn order.
const paths=new WeakMap();
function control(plan,c,t,wet,road) {
  const s=run(c,t,wet,road),at=s-2.33;
  const lane=line(plan,c,t,s,wet,road),water=surfaceWater(at,lane,wet);
  const scale=rate[plan.config.weather],h=.15;
  const a=run(c,t-h,wet,road),b=run(c,t+h,wet,road);
  const speed=(b-a)/(2*h*scale),acc=(b+a-2*s)/(h*scale)**2;
  const curve=track(at).curve;
  const drive=Math.max(0,acc)/12,braking=Math.max(0,-acc)/19;
  const lateral=curve*(1+lane*curve)*speed*speed/35;
  const style=c.i===0?1.12:c.i===1?.85:.98;
  const grip=1-water*(.33+.21*ease(22,47,speed));
  const load=style*Math.hypot(lateral,drive+braking)/grip;
  const overload=ease(.91,1.58,load);
  // When cars overlap longitudinally, drivers protect the next lane.
  let room=1;
  for(const other of plan.cars)if(other!==c)
    room=Math.min(room,ease(7,22,Math.abs(s-run(other,t,wet,road))));
  const contact=c.impact && c.slot>=0 ? pulse(-2,-1.27,3.8,4.35,t-c.impact)
    : c.touch>=0 ? pulse(6.51,7.2,9.45,10.05,t) : 0;
  const active=(1-contact)*(c.crash===null?1:1-ease(c.crash-.4,c.crash+.1,t));
  const slide=active*style*overload*Math.tanh(lateral*2.35)*ease(.025,.56,Math.abs(lateral));
  const drift=slide*(.012+.186*water)*(.71+.29*room);
  const push=slide*water*(.245+.78*room);
  const wheelspin=active*ease(.46,1.32,drive)*overload*style*(.045+.56*water);
  // On the brakes a sliding car overshoots, under power it loses ground.
  // Restore the planned progress on the straight before the finish line.
  const overrun=active*water*overload*(.43+.32*room)*clamp(braking-drive,-1,1)
    *(1-ease(49,68,speed*scale))
    *ease(1.05,2.25,t)*(1-ease(LAP-95,LAP-43,s));
  return {lane:lane+push,drift,wheelspin,overrun,
    clearance:active*(.48+.52*room)*ease(6,29,speed)};
}

// Cubic B-spline convolved with a symmetric five-point low-pass kernel.
// Both steering and camera use these weights for k-3 ... k+4 at k+x.
export function splineWeights(x) {
  const x2=x*x,x3=x*x2;
  const a=(1-x)**3,b=4-6*x2+3*x3,c=1+3*x+3*x2-3*x3,d=x3;
  return [a,4*a+b,6*a+4*b+c,4*a+6*b+4*c+d,a+4*b+6*c+4*d,b+4*c+6*d,c+4*d,d].map(w=>w/96);
}

// Steering follows a continuous path through the tactical lane requests.
// The centred spline has no reaction lag and doesn't depend on display FPS.
// Cache only visited controls, separately for each car and race.
function path(plan,c,t,wet,road) {
  let samples=paths.get(c);
  if(!samples){samples=[];paths.set(c,samples)}
  const u=t*8,k=Math.floor(u),x=u-k;
  for(let i=k-3;i<=k+4;i++)if(samples[i]===undefined){
    samples[i]=control(plan,c,i/8,wet,road);
  }
  const weights=splineWeights(x);
  let lane=0,drift=0,wheelspin=0,overrun=0,clearance=0;
  for(let i=0;i<8;i++){
    const sample=samples[k-3+i],w=weights[i];
    lane+=w*sample.lane;drift+=w*sample.drift;wheelspin+=w*sample.wheelspin;
    overrun+=w*sample.overrun;
    clearance+=w*sample.clearance;
  }
  return {lane,drift,wheelspin,overrun,clearance};
}

// Unequal drag across the two sides pulls the nose towards deeper water.
// Reference contact points belong to the simulation, independent of which
// cosmetic body is fitted. Sample the intended path before the correction.
const strikes=new WeakMap();
function waterLoads(plan,wet,road){
  const passes=wheelWakes(4*plan.cars.length,1);
  const impulses=plan.cars.map(()=>new Float64Array(24*DRIVE+1));
  const previous=plan.cars.map(()=>0);
  // Keep the 24 Hz reference paths independent of cosmetic wheelbases.
  // All cars advance together so seeking straight to a replay gives the
  // same partially filled grooves as running from the starting grid.
  for(let i=0;i<=24*DRIVE;i++){
    const time=i/24;
    for(const c of plan.cars){
      if(c.crash!==null && time>=c.crash)continue;
      const p=path(plan,c,time,wet,road),at=run(c,time,wet,road)+p.overrun;
      const speed=(at-previous[c.i])*24/rate[plan.config.weather];
      previous[c.i]=at;
      let left=0,right=0;
      for(let j=0;j<4;j++){
        const axle=j<2?1.42:-1.42,wheel=c.i*4+j;
        const s=at-2.33+axle,z=p.lane+(j%2?.84:-.84)-axle*p.drift;
        passes.record(wheel,s,z,time,speed);
        const depth=puddleDepth(s,z,wet);
        if(!depth)continue;
        const load=depth*passes.available(wheel,s,z,time)*(j<2?.83:.17);
        if(j%2)right+=load;else left+=load;
      }
      if(!left && !right)continue;
      const s=at-2.33;
      // When both sides ride on water the car can run wide in a bend.
      const wash=Math.min(left,right)*clamp(23*track(s).curve,-1,1);
      impulses[c.i][i]=p.clearance*(right-left+.52*wash)*(1-ease(5,6.1,Math.abs(p.lane)))
        *(1-ease(LAP-24,LAP-10,s));
    }
  }
  return impulses;
}

function waterPull(plan,c,t,wet,road){
  if(!wet || t<.5)return 0;
  if(!strikes.has(plan))strikes.set(plan,waterLoads(plan,wet,road));
  const hits=strikes.get(plan)[c.i];
  const u=t*24,end=Math.floor(u);
  let pull=0;
  for(let i=Math.max(0,end-11);i<=end && i<hits.length;i++){
    // Causal half-second pulse. Zero slope at entry and on recovery,
    // independent of playback FPS, even after jumping back in a replay.
    const age=(u-i)/12;
    pull+=hits[i]*age*age*(1-age)*(1-age)*2.5;
  }
  return pull;
}

function travelTime(c,t) {
  if(c.crash===null || t<=c.crash)return t;
  const duration=c.impact && c.slot===1?2.48:2.08;
  const u=clamp((t-c.crash)/duration);
  return c.crash+duration*u*(1-.5*u);
}
function position(plan,c,t,wet,road) {
  const dt=c.crash===null?-1:t-c.crash;
  const off=c.impact && c.slot===1;
  const duration=off?2.48:2.08;
  const u=clamp(dt/duration);
  const at=travelTime(c,t);
  let s=run(c,at,wet,road);
  // Keep the grid still and preserve the exact side-by-side contact marks.
  const locking=c.impact && c.slot>=0 ? pulse(-.62,-.13,.13,.77,at-c.impact)
    : c.touch>=0 ? pulse(7.84,8.35,8.62,9.12,at) : 0;
  const smooth=ease(.45,1.05,at)*(1-locking);
  const sample=smooth ? path(plan,c,at,wet,road):null;
  const tug=smooth && wet && s<LAP ? waterPull(plan,c,at,wet,road)*smooth
    *(1-ease(LAP-14,LAP,s))*(1-ease(-.56,0,dt)):0;
  let lane=sample?sample.lane*smooth:0,slip=0;
  lane+=.38*tug;
  if(smooth<1)lane+=line(plan,c,at,s,wet,road)*(1-smooth);
  s+=smooth*(sample?.overrun??0);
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
  return {...track(s-2.33,lane),s,lane,slip,tug,
    drift:smooth*(sample?.drift??0)-.063*tug,wheelspin:smooth*(sample?.wheelspin??0)};
}
export function pose(plan,c,t) {
  const {wet,grip}=TRACKS[plan.config.weather],h=.075,road=pace[plan.config.weather];
  const p=position(plan,c,t,wet,road),a=position(plan,c,t-h,wet,road),b=position(plan,c,t+h,wet,road);
  // The HUD, suspension and tyre contact all use simulation seconds.
  // Otherwise the wetter, more time-compressed race reads artificially fast.
  const scale=rate[plan.config.weather];
  const speed=p.s===0?0:Math.hypot(b.x-a.x,b.z-a.z,b.y-a.y)/(2*h*scale);
  const suspension=.21;
  const ahead=position(plan,c,t+suspension,wet,road).s;
  const behind=position(plan,c,t-suspension,wet,road).s;
  const accel=ease(0,.35,p.s)*(ahead+behind-2*p.s)/(suspension*scale)**2;
  const dt=c.crash===null?-10:t-c.crash;
  const steering=c.impact && c.slot>=0 ? 1-pulse(-.8,-.52,.105,.28,t-c.impact) : 1;
  const roadYaw=p.yaw;
  p.yaw+=p.slip+p.drift-steering*Math.atan2(b.lane-a.lane,Math.max(.48,Math.hypot(b.x-a.x,b.z-a.z)));
  const slope=Math.atan2(track(p.s-.95).y-track(p.s-3.71).y,2.76*(1+p.curve*p.lane));
  const turn=clamp(p.curve*speed*speed/40,-1,1);
  const hit=c.impact && c.slot>=0 ? t-c.impact : -2;
  const water=surfaceWater(p.s-2.33,p.lane,wet);
  const launch=(c.i===0?1:c.i===1?.46:.73)*(1.13-.5*c.clutch);
  const clutch=(water*.82+(c.i===0&&c.clutch<.105+.14*wet?.48:.045))*launch;
  const spin=clamp(clutch*ease(.04,1.45,speed)*(1-ease(.5,2.1,t)));
  const wheelspin=clamp(spin+p.wheelspin*ease(.4,1.67,t)*(1-spin));
  // A complete spin ends at -2π. Once straight, tyres should stop scrubbing.
  const scrub=Math.abs(Math.sin(.5*p.slip))*1.56*ease(2,12,speed);
  const skid=clamp(Math.max(wheelspin,Math.abs(p.drift)*6,scrub));
  const correction=.95*p.drift*ease(.016,.099,Math.abs(p.drift));
  const bump=hit>=0 && hit<.58 ? (c.slot?1:-1)*Math.sin(hit*24)*Math.exp(-5*hit)*2.5 : c.touch>=0 ? Math.sin((t-8.4)*24)*pulse(8.39,8.44,8.49,8.95,t) : 0;
  return {...p,i:c.i,speed,accel,scale,dt,slope,roadYaw,water,wheelspin,skid,
    roll:turn*.051/grip+bump*.034,pitch:clamp(accel*.0028,-.055,.036),
    steer:Math.atan(2.84*p.curve)-correction-Math.sin(p.slip)*.24,brake:accel < -3.4 && speed>0,
    dnf:dt>=1.35,finish:c.finish!==null && t>=c.finish,rank:plan.order.indexOf(c.i)};
}

export function frame(plan,t) {
  return plan.cars.map(c=>pose(plan,c,t)).sort((a,b)=>
    Number(a.dnf)-Number(b.dnf) || (a.finish && b.finish ? a.rank-b.rank : b.s-a.s));
}
