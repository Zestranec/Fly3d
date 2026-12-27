import {World, Body, Plane, Sphere, Vec3} from '../../vendor/cannon-es.js';
import {WEAPON,handling,toolFor,armorFactor,struckSide,breakPart,partType} from './damage.js';
import {HAZARDS,ORIGINAL,touches,EDGE,START,BASE_EDGE,BASE_START} from './hazards.js';
import {ROSTER, random} from './roster.js';

// Horizontal rigid bodies. The octagonal wall planes match the fence in arena.js.
// All clocks use simulation time. Rendering and replay never advance this world.
export const HZ=40;
export {EDGE,START};
const DT=1/HZ;
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
function arena(edge){
  const world=new World();
  world.defaultContactMaterial.friction=.12;
  world.defaultContactMaterial.restitution=.84;
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4,x=Math.sin(a),z=Math.cos(a);
    const wall=new Body({shape:new Plane(),position:new Vec3(x*edge,0,z*edge)});
    wall.quaternion.setFromVectors(new Vec3(0,0,1),new Vec3(-x,0,-z));
    world.addBody(wall);
  }
  return world;
}
function fighter(world,index,side,rng,start){
  const bot=ROSTER[index],dir=side?-1:1;
  const body=new Body({mass:bot.mass,shape:new Sphere(1.17),fixedRotation:true,
    position:new Vec3(-dir*start,0,0),linearFactor:new Vec3(1,0,1),linearDamping:.42});
  world.addBody(body);
  return {bot,body,side,hp:100,angle:side?-Math.PI+.58:-.58,
    stun:0,frost:0,run:0,wind:0,holes:0,charge:.36+rng()*.55,
    air:null,dash:0,dashReady:0,wall:0,land:0,flipReady:0,
    shoved:null,trapReady:0,lost:0,handling:handling(0),stress:0,fracture:0,breakReady:0,
    turn:rng()<.5?-1:1,strafe:0,style:.82+rng()*.37};
}

export function simulate(left,right,seed,record=true,hazards=true,destruction=hazards){
  if(!ROSTER[left]||!ROSTER[right]||left===right) throw Error('Invalid matchup');
  // Saved rounds from earlier versions keep the original dimensions and rules.
  const edge=destruction?EDGE:BASE_EDGE,start=destruction?START:BASE_START;
  const stations=destruction?HAZARDS:ORIGINAL;
  const rng=random(seed),world=arena(edge),wear=random(seed^0x15fe928);
  const bots=[fighter(world,left,0,rng,start),fighter(world,right,1,rng,start)];
  for(const b of bots)b.fracture=18+wear()*14;
  const frames=[],events=[],ticks=[];
  const event=(t,type,side,data={})=>{if(record)events.push({t,type,side,...data})};
  // Angular impulse about a chassis axis, ballistic flight, first contact
  // and a smaller suspension rebound. A tumbling robot cannot steer or strike.
  const kicks=random(seed^0x7ee12a);
  let launches=0,hits=0;
  function launch(t,b,flip,ko=false){
    const gravity=29.4;
    const duration=(ko?.93:flip?.68+.14*kicks():.29+.14*kicks())/Math.sqrt(b.bot.mass);
    const side=ko||kicks()<.44;
    const angle=(side&&kicks()<.5?-1:1)*(ko?Math.PI*2.5:flip?2*Math.PI:.38+.57*kicks());
    b.air={t,duration,gravity,angle,side,flip,ko};
    b.land=t+duration;
    if(flip){
      launches++;
      b.flipReady=b.land+1.23;
      b.wind=0;
      b.dash=0;
      event(t,'flip',b.side,{duration,ko});
    }
  }
  function pose(b,t){
    const a=b.air;
    if(!a)return {rise:0,pitch:0,roll:0};
    const dt=t-a.t,q=clamp(dt/a.duration,0,1);
    const rebound=clamp((dt-a.duration)/.21,0,1);
    const bounce=4*rebound*(1-rebound);
    const rise=(a.ko?.57*q**4:0)+a.gravity*a.duration*a.duration*q*(1-q)/2+(a.flip?.26:.085)*bounce;
    // The chassis rolls around its centre, not the wheel contact patch.
    const angle=a.angle*(a.flip?q:Math.sin(q*Math.PI))+.09*bounce;
    return {rise,pitch:a.side?0:angle,roll:a.side?angle:0};
  }
  function snapshot(t){
    if(!record)return;
    const prev=frames.at(-1);
    frames.push(bots.map((b,i)=>({
      ...pose(b,t),boost:b.dash>t&&t>=b.land,
      travel:prev ? prev[i].travel+(b.body.position.x-prev[i].x)*Math.cos(b.angle)
        -(b.body.position.z-prev[i].z)*Math.sin(b.angle):0,
      x:b.body.position.x,z:b.body.position.z,a:b.angle,hp:b.hp,lost:b.lost,
      shock:b.stun>t,ice:b.frost>t,move:b.body.velocity.length()
    })));
  }

  function damage(t,b,value,kind,crit=false,source){
    const origin=source?stations[source.trap]:bots[1-b.side].body.position;
    const side=destruction?struckSide(b,origin,wear):0;
    const factor=source?1:armorFactor(b.lost,side);
    const amount=Math.min(b.hp,Math.max(1,Math.round(value*factor)));
    b.hp-=amount;
    event(t,'hit',b.side,{amount,kind,crit,ko:!b.hp,exposed:factor>1,...source});
    if(!destruction||!b.hp)return;
    b.stress+=amount*(crit?1.23:kind==='floorSaw'?1.34:1);
    // Fire ticks weaken parts, but it takes an impact to knock one loose.
    if(b.stress<b.fracture||b.breakReady>t||amount<4||kind==='jet')return;
    const bit=breakPart(b,side,kind,crit,wear);
    if(!bit)return;
    b.lost|=bit;
    b.stress=0;b.fracture=17+wear()*13;b.breakReady=t+.57;
    b.handling=handling(b.lost);
    if(bit===WEAPON){
      b.wind=0;
      b.charge=clamp(b.charge,.19,.59);
    }
    event(t,'break',b.side,{bit,kind:partType(bit)});
  }
  const traps=hazards?stations.map((h,index)=>({h,index,at:-10,ready:0,spent:[0,0]})):[];
  function arm(t,s){
    if(t<s.ready)return;
    const {h}=s;
    s.at=Math.round((t+h.warn)*HZ)/HZ;
    s.off=Math.round((s.at+h.active)*HZ)/HZ;
    s.ready=Math.round((s.off+h.rest)*HZ)/HZ;
    s.spent.fill(0);
    event(t,'arm',null,{trap:s.index,kind:h.kind});
  }
  // Prefer a station behind the opponent. A glancing hit can redirect
  // momentum a little, but cannot pull a target around a corner.
  function aim(t,p,x,z){
    let best=null,score=0;
    for(const s of traps){
      const {h}=s;
      if(t<s.ready&&t+.35>s.off)continue;
      const dx=h.x-p.x,dz=h.z-p.z,ds=dx*dx+dz*dz;
      if(ds<.49||ds>(destruction?25:18.49))continue;
      const d=Math.sqrt(ds),dot=(dx*x+dz*z)/d;
      if(dot<.58)continue;
      const rank=dot-.048*Math.abs(d-2.7)+(h.kind==='press'?.085:0);
      if(rank>score){best={s,d,x:dx/d,z:dz/d};score=rank}
    }
    return best;
  }
  function trigger(t,first){
    for(const s of traps){
      const {h,at,index}=s;
      if(t>=s.ready){
        for(const b of bots){
          const p=b.body.position;
          if((p.x-h.x)**2+(p.z-h.z)**2<=h.trigger**2){arm(t,s);break}
        }
        continue;
      }
      if(t<at||t>=s.off)continue;
      if(t===at)event(t,'activate',null,{trap:index,kind:h.kind});
      for(let j=0;j<2;j++){
        const side=first^j,b=bots[side],p=b.body.position;
        if(t<s.spent[side]||t<b.trapReady||!touches(h,p)||pose(b,t).rise>h.height)continue;
        const hammer=h.kind==='press',fire=h.kind==='jet';
        s.spent[side]=fire?t+.45:s.ready;
        b.trapReady=t+.4;
        const pushed=b.shoved?.trap===index&&t-b.shoved.t<1.12;
        damage(t,b,h.damage,h.kind,hammer,{trap:index,pushedBy:pushed?1-side:null});
        b.shoved=null;
        if(!b.hp)return;
        if(!fire){
          b.body.force.setZero();
          b.body.velocity.scale(.21,b.body.velocity);
          // The mallet throws the victim back into the ring. A blade
          // catches the underside and kicks it up off the slot.
          const dir=hammer?-Math.sign(h.x):Math.sign(h.z);
          b.body.applyImpulse(hammer?new Vec3(dir*9,0,0):new Vec3(dir*2,0,-dir*6));
          b.stun=t+(hammer?.58:.22);
          b.wind=b.dash=0;
          if(hammer||t>=b.land)launch(t,b,hammer);
        }
      }
    }
  }
  function strike(t,b,e,d,x,z){
    const {id,power,reach,cool}=toolFor(b);
    b.wind=0;
    if(d>reach+.55||e.land>t+.23&&e.air?.flip){
      b.charge=.3+rng()*.2;
      event(t,'miss',b.side);
      return;
    }
    const crit=rng()<(id==='axe'?.26:.105);
    const speed=b.body.velocity.length();
    let force=5+rng()*3,hit=power+(id==='bash'?0:b.holes);
    switch(id){
      case 'arc': e.stun=t+.33;force=3;break;
      case 'fire': for(let i=1;i<=3;i++)ticks.push({at:t+i*.33,e,id});force=2;break;
      case 'saw': ticks.push({at:t+.16,e,id});force=2;break;
      case 'bash': force=8;hit+=Math.min(4.5,speed*.73);break;
      case 'ram': force=11;hit+=Math.min(6,speed*1.15);break;
      case 'drill': b.holes+=1.55;break;
      case 'hammer': e.wind=0;e.charge=Math.max(e.charge,.26);force=10;break;
      case 'ice': e.frost=t+1.05;force=4;break;
      case 'claw': force=-5;e.stun=t+.24;break;
      case 'gun': force=9;break;
    }
    hits++;
    const heavy=['hammer','ram','axe','claw'].includes(id);
    const flip=e.flipReady<t && (crit||hits>=3&&launches===0||kicks()<(heavy?.45:.19));
    if(crit)force+=2;
    if(flip)force=Math.max(9,force);
    else force*=1.33;
    if(e.land<=t||flip)launch(t,e,flip);
    if(flip){
      e.body.force.setZero();
      e.body.velocity.scale(.23,e.body.velocity);
    }
    const line=hazards&&(id!=='claw'||flip)&&d<=3.35&&aim(t,e.body.position,x,z);
    if(line){
      const {s,d:gap}=line;
      arm(t,s);
      const dx=x*.32+line.x*.68,dz=z*.32+line.z*.68;
      const impulse=Math.max(force*.72,gap*(flip?1.84:2.82)*e.bot.mass)/Math.hypot(dx,dz);
      e.body.force.setZero();
      e.body.velocity.scale(.16,e.body.velocity);
      e.body.applyImpulse(new Vec3(dx*impulse,0,dz*impulse));
      e.stun=Math.max(e.stun,t+.31);
      e.shoved={t,trap:s.index};
      event(t,'shove',b.side,{trap:s.index});
    }else e.body.applyImpulse(new Vec3(x*force,0,z*force));
    const recoil=id==='gun'?8:id==='claw'?1:3.85;
    b.body.applyImpulse(new Vec3(-x*recoil,0,-z*recoil));
    b.dash=0;
    b.run=t+(id==='claw'?.12:.16+rng()*.19);
    b.charge=cool*(.72+.52*rng())/b.style;
    event(t,'attack',b.side,{kind:id});
    damage(t,e,hit*(.74+.5*rng())*(crit?1.55:1)*(t>17?2:1),id,crit);
  }
  function drive(t,b,e){
    const p=b.body.position,q=e.body.position,v=b.body.velocity;
    const d=Math.hypot(q.x-p.x,q.z-p.z)||.0001,x=(q.x-p.x)/d,z=(q.z-p.z)/d;
    const {id,reach}=toolFor(b),{speed}=b.bot;
    const ram=id==='ram'||id==='bash',control=b.handling;
    const frozen=b.frost>t? .56:1;
    if(b.stun>t)return;
    b.charge-=DT*frozen;
    if(b.land>t&&b.air.flip)return;
    const diff=Math.atan2(-z,x)-b.angle;
    b.angle+=clamp(Math.atan2(Math.sin(diff),Math.cos(diff)),-control.turn,control.turn);
    if(b.strafe<t){
      b.strafe=t+.62+rng()*1.25;
      b.turn=(rng()<.5?-1:1)*(.35+rng()*.62);
    }
    if(!b.wind && b.charge<=0 && d<reach+.17 && e.land<t+.37){
      b.wind=t+(id==='hammer'?.34:id==='axe'?.27:ram?.12:.17);
      event(t,'wind',b.side,{kind:id});
    }
    if(!b.wind&&t>=b.dashReady&&d>3.32&&(t<.08||b.charge<.52)){
      b.dash=t+.24;
      b.dashReady=t+1.12;
      const kick=(destruction&&d>6.4?8.8:t<.08?5.3:6.25)*control.pace;
      b.body.applyImpulse(new Vec3(x*kick,0,z*kick));
      event(t,'dash',b.side);
    }
    let push=1,slide=b.turn;
    if(b.wind){
      push=ram?2:d>reach-.3?.64:.1;slide=0;
    }else if(b.dash>t){
      push=1.87;slide*=.45;
    }else if(t<17){
      if(b.run>t)push=-1.24;
      else if(b.charge>.42 && d<reach+.4)push=-.38;
      else if(b.charge>.42 && d<reach+1.25)push=.21;
      else if(b.charge<.42){slide*=.27;push=ram?2:1.55}
    }else slide=0;
    if(hazards&&!b.wind&&b.charge<.78&&b.run<=t&&d<5.4&&d>2.42){
      const line=aim(t,q,x,z);
      if(line)slide=slide*.24+clamp((z*line.x-x*line.z)*1.45,-1,1);
    }
    if(control.veer)slide+=control.veer*Math.max(.47,Math.abs(push));
    const chase=destruction&&d>5.45?1.22:1;
    const pace=speed*frozen*1.35*control.pace*chase, traction=b.bot.mass*(b.land>t?2.45:b.run>t?6.7:8.1);
    b.body.force.set(((x*push-z*slide)*pace-v.x)*traction,0,((z*push+x*slide)*pace-v.z)*traction);
    if(b.wind && t>=b.wind)strike(t,b,e,d,x,z);
  }
  snapshot(0);
  let end=0;
  for(let i=1; ;i++){
    const t=i/HZ;
    if(!end){
      for(let j=ticks.length-1;j>=0;j--){
        const {at,e,id}=ticks[j];
        if(at>t)continue;
        ticks.splice(j,1);
        if(id==='fire'||(!(bots[1-e.side].lost&WEAPON)&&e.body.position.distanceTo(bots[1-e.side].body.position)<3.45))
          damage(t,e,id==='fire'?2:4,id);
        if(!e.hp)break;
      }
      const first=rng()<.5?0:1;
      if(bots[0].hp&&bots[1].hp)drive(t,bots[first],bots[1-first]);
      if(bots[0].hp&&bots[1].hp)drive(t,bots[1-first],bots[first]);
      if(hazards&&bots[0].hp&&bots[1].hp)trigger(t,first);
      if(!bots[0].hp||!bots[1].hp){
        end=t;
        if(!record)break;
        const dead=bots[0].hp?bots[1]:bots[0];
        const alive=bots[1-dead.side];
        launch(t,dead,true,true);
        const dir=dead.body.position.vsub(alive.body.position).unit();
        dead.body.velocity.copy(dir.scale(10.5));
        for(const b of bots){b.body.linearDamping=.9;b.body.force.setZero()}
        alive.body.velocity.scale(.18,alive.body.velocity);
      }
    }
    world.step(DT);
    if(record){
      for(const b of bots){
        if(b.air&&t>=b.land&&t-DT<b.land)event(t,'land',b.side,{heavy:b.air.flip});
        if(t<b.wall)continue;
        const wall=world.contacts.find(c=>(c.bi===b.body&&!c.bj.mass)||(c.bj===b.body&&!c.bi.mass));
        if(wall&&b.body.velocity.length()>3.5){
          b.wall=t+.37;
          event(t,'wall',b.side);
        }
      }
    }
    snapshot(t);
    if(end && t>=end+1.45)break;
    if(t>60)throw Error('Stalled fight '+[left,right,seed]);
  }
  return {frames,events,hazards,destruction,edge,end,winner:bots[0].hp?0:1,hp:bots.map(b=>b.hp)};
}

// Playback speed is independent of the solver. Keep flips legible and
// give the knockout its own timing without stretching the chase.
export function playbackRate(fight,time){
  const d=time-fight.end;
  if(d>-.08&&d<.98)return .83;
  if(fight.events.some(e=>e.type==='break'&&time>=e.t-.07&&time<e.t+.45))return .93;
  // Hold a successful setup long enough to see the shove connect.
  if(fight.events.some(e=>e.pushedBy!=null&&time>=e.t-.32&&time<e.t+.23))return 1;
  const flying=fight.events.some(e=>e.type==='flip'&&e.t<=time&&time<e.t+e.duration);
  return flying?1.21:1.62;
}
