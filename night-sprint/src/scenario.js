import {random} from './random.js';
import {outcome} from './outcome.js';

export const LIGHTS=1.9, DRIVE=19, TOTAL=22;

// Gap between P1 and P2, conditional on both finishing.
export function gap(next) {
  const x=next(), f=next();
  return x<.12 ? .023+.076*f : x<.50 ? .105+.395*f :
    x<.85 ? .505+.995*f : 1.505+.80*f;
}

export function scenario(config, order=outcome(config)) {
  const next=random(config.seed ^ 0x9194e3bf);
  const runners=[0,1,2], out=runners.filter(i=>!order.includes(i));
  const lead=order.length>1 ? gap(next) : 0;
  const last=order.length>2 ? .11+.84*next() : 0;
  const times=[DRIVE-last-lead, DRIVE-last, DRIVE].slice(0,order.length);
  const lanes=[[0,1,2],[2,1,0],[1,0,2],[2,0,1],[0,2,1],[1,2,0]][Math.floor(next()*6)];
  // Retirements need a clear run-off. With two incidents use opposite rails.
  for(const [k,id] of out.entries()) {
    const target=k===0?2:0;
    const was=lanes.indexOf(id);
    [lanes[was],lanes[target]]=[lanes[target],lanes[was]];
  }
  const touch=!out.length && next()<.08 ? lanes.slice(0,2) : [];
  const error=touch.length ? touch[1] : next()<.52 ? order.at(-1) : -1;
  const cars=runners.map(i=>{
    const rank=order.indexOf(i);
    const crash=rank<0 ? (out.indexOf(i)===0? 4.1+next()*2.5 : 11.6+next()*2) : null;
    return {i, slot:lanes.indexOf(i)-1, finish:times[rank]??null, crash,
      spin:crash!==null && next()<.5, touch:touch.indexOf(i), error:i===error,
      launch:(next()-.5)*.24, attack:(next()-.5)*.54, move:next()*1.7};
  });
  for(const c of cars) {
    // A fast exit can undo a deficit only in the final metres.
    c.kick=(c.i===2 ? .18 : c.i===1 ? .035 : 0)+(c.i===order[0] && next()<.54 ? .21 : 0);
  }
  // This layer may only stage the drawn order. A spin costs the last finisher
  // time. Only an existing retirement can be routed into the gravel.
  let impact=null;
  const impactChance=out.length ? .56 : .13;
  if(!touch.length && next()<impactChance) {
    const type=out.length?'off':'spin', victim=out[0]??order[2];
    const attacker=order.length===3?order[1]:order.at(-1);
    const at=8.74+next()*.22;
    impact={type,victim,attacker,at};
    for(const c of cars) {
      c.slot=c.i===victim?1:c.i===attacker?0:-1;
      c.impact=at;
      c.error=false;
      if(c.i===victim) {
        c.crash=type==='off'?at:null;
        c.spin=type==='spin';
      }
    }
  }
  // A poor bite point can cost the aggressive driver his launch. Draw
  // after the existing event stream to keep saved contact seeds intact.
  for(const car of cars)car.clutch=next();
  return {config,order,cars,lead,touch,impact};
}

// Find a real draw for review. Only called in isolated debug mode.
export function fixture(config, kind) {
  for(let n=0;n<10000;n++) {
    const seed=(config.seed+n)>>>0;
    const s=scenario({...config,seed});
    if((kind===s.impact?.type && s.impact.victim===config.pilot) ||
      (kind==='photo' && s.lead>0 && s.lead<=.1) ||
      (kind==='crash' && s.cars[config.pilot].crash) ||
      (kind==='double' && s.order.length===1) ||
      (kind==='contact' && s.touch.length) ||
      (kind==='win' && s.order[0]===config.pilot)) return seed;
  }
  return config.seed;
}
