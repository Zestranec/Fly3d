import {HZ,playbackRate} from './combat.js';
import {flank} from './damage.js';

const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=x=>{x=clamp(x);return x*x*(3-2*x)};
const mix=(a,b,q)=>a+(b-a)*q;
const frame=(fight,t)=>fight.frames[Math.max(0,Math.min(fight.frames.length-1,Math.round(t*HZ)))];

// Find the clearest side of the action. The detached assembly should travel
// across the frame on the near side of the chassis, away from the other robot.
function lens(fight,shot,lastYaw){
  const at=shot.hit?.t??(shot.start+shot.stop)*.5;
  const side=shot.hit?.side??0;
  const bot=frame(fight,at)[side],part=shot.part;
  const weapon=part?.kind==='weapon';
  const face=bot.a+(weapon?Math.PI/2:part&&flank(part.bit)<0?Math.PI:0);
  let best=-Infinity,yaw=0;
  for(let i=0;i<32;i++){
    const angle=i*Math.PI/16,s=Math.sin(angle),c=Math.cos(angle);
    let quality=0;
    for(let k=0;k<7;k++){
      const t=shot.hit?at-.12+k*.066:mix(shot.start,shot.stop,k/6);
      const f=frame(fight,t),a=f[side],b=f[1-side];
      const x=b.x-a.x,z=b.z-a.z;
      const lateral=Math.abs(c*x-s*z),behind=s*x+c*z;
      quality+=Math.min(1,lateral/2.65)-.3*clamp(behind/3);
      if(behind>0&&lateral<1.6)quality-=1.5;
    }
    if(part){
      const dot=Math.cos(angle-face);
      quality+=weapon?1.9*dot:5.6*dot;
      quality-=2.2*smooth((dot-.82)/.18);
    }
    // Prefer a new angle across a cut while preserving screen direction.
    const delta=Math.cos(angle-lastYaw);
    quality+=.32*delta-.75*smooth((delta-.75)/.25);
    if(quality>best){best=quality;yaw=angle}
  }
  return yaw;
}

// The edit is fixed before the first frame. Pausing, skipping and scrubbing
// all consult the same shot list without consuming the simulation RNG.
export function direct(fight){
  const choices=[];
  for(const hit of fight.events){
    if(hit.type!=='hit')continue;
    const matches=e=>e.side===hit.side&&e.t===hit.t;
    const part=fight.events.find(e=>e.type==='break'&&matches(e));
    const flip=fight.events.find(e=>e.type==='flip'&&matches(e));
    const score=Math.min(hit.amount,32)+(hit.crit?11:0)+(flip?13:0)+(hit.pushedBy!=null?6:0)
      +(part?.kind==='weapon'?23:part?13:0);
    const type=hit.ko?'ko':part?'part':flip?'flip':'impact';
    const start=hit.t-.225,stop=hit.t+(hit.ko?.75:part?.57:flip?.59:.43);
    choices.push({hit,part,score,type,start,stop});
  }
  const highlights=choices.filter(s=>s.hit.ko);
  const candidates=choices.filter(s=>s.hit.t>.93&&!s.hit.ko&&s.hit.t<fight.end-1.42)
    .sort((a,b)=>b.score-a.score);
  const primary=candidates.find(s=>s.part)??candidates[0];
  if(primary)highlights.push(primary);
  const limit=fight.end>=13?4:fight.end>=7.4?3:2;
  while(highlights.length<limit){
    const options=candidates.filter(s=>s.score>=16&&highlights.every(o=>Math.abs(o.hit.t-s.hit.t)>2.17));
    const rank=s=>s.score-(highlights.some(o=>o.type===s.type&&o.part?.kind===s.part?.kind)?12:0);
    options.sort((a,b)=>rank(b)-rank(a));
    if(!options.length)break;
    highlights.push(options[0]);
  }
  highlights.sort((a,b)=>a.start-b.start);
  const shots=[];
  let cursor=1.17,angle=0,wide=0;
  function add(s){
    s.yaw=lens(fight,s,angle);
    angle=s.yaw;
    s.drift=shots.length%2?-1:1;
    shots.push(s);
  }
  for(const h of highlights){
    const gap=h.start-cursor;
    const count=gap<1.35?0:Math.ceil(gap/3.65);
    for(let i=0;i<count;i++){
      const start=cursor+gap*i/count,stop=cursor+gap*(i+1)/count;
      add({start,stop,type:wide++%2?'crane':'rail'});
    }
    add(h);
    cursor=h.stop;
  }
  return {shots,highlights};
}

export const shotAt=(plan,t)=>plan.shots.find(s=>t>=s.start&&t<s.stop);
export function ramp(shot,t){
  if(!shot?.hit)return 0;
  const age=t-shot.hit.t;
  const hold=shot.type==='ko'?.38:shot.part?.29:.235;
  return smooth((age+.16)/.14)*(1-smooth((age-hold)/.18));
}

export function advance(fight,plan,t,elapsed,automatic,speed){
  // Substeps keep a dropped frame from jumping past the start of slow motion.
  const n=Math.ceil(elapsed*120);
  for(let i=0;i<n;i++){
    const shot=automatic&&speed===1?shotAt(plan,t):null;
    const rate=mix(playbackRate(fight,t)*speed,.25,ramp(shot,t));
    t+=rate*elapsed/n;
  }
  return t;
}

// Height is the vertical span in world units on the plane of focus.
export function shotPose(shot,t,aspect,center,sep,lift,subject,part){
  const phase=clamp((t-shot.start)/(shot.stop-shot.start));
  const move=(phase-.5)*shot.drift;
  let yaw=shot.yaw+move*(shot.hit?.25:.46);
  if(!shot.hit){
    const high=shot.type==='crane';
    const tilt=high?1.01+.21*phase:.265+.17*phase;
    const height=Math.max((sep+5.6)/aspect,(high?8.15:6.25)+lift*.83+.28*sep);
    return {x:center.x,y:.98+lift*.48,z:center.z,tilt,yaw,height,distance:high?16:13};
  }
  const age=t-shot.hit.t,ko=shot.type==='ko',weapon=shot.part?.kind==='weapon';
  const lock=smooth((age+.195)/.51);
  const follow=part?smooth(age/.29):0;
  const weight=mix(.41,.96,lock);
  let x=mix(center.x,subject.x,weight),y=mix(.98+lift*.35,subject.y,weight);
  let z=mix(center.z,subject.z,weight);
  let span=ko?5.48:4.96,width=ko?5.22:4.9;
  if(part){
    // Use the interpolated rigid body after launch, including wall bounces.
    x=mix(x,part.x,follow*.97);y=mix(y,part.y,follow*.97);z=mix(z,part.z,follow*.97);
    span=mix(span,weapon?4.12:3.13,follow);
    width=mix(width,weapon?4.24:2.99,follow);
  }
  const height=Math.max(mix(6.18,span,smooth(phase*1.95)),mix(6.6,width,smooth(phase*1.95))/aspect);
  const tilt=(ko?.23:shot.part?.32:.27)+phase*.075-.125*follow;
  return {x,y,z,tilt,yaw,height,distance:12.45-1.35*phase};
}
