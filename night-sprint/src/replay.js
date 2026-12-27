import {frame} from './physics.js';
import {scenario,DRIVE,LIGHTS,TOTAL} from './scenario.js';

// Playback has no wallet reference. A photo replay stretches just the last metres.
export function playback(round, replay=false) {
  const plan=scenario(round.config,round.order);
  const close=replay && plan.lead>0 && plan.lead<=.1;
  const first=plan.cars[plan.order[0]].finish;
  const origin=close ? first-1.6 : -LIGHTS;
  const slow=close?4:1;
  const length=close?(first+.65-origin)*slow:TOTAL;
  return {plan,close,length,sample(elapsed) {
    const t=Math.min(DRIVE+.75,origin+elapsed/slow);
    const order=frame(plan,t);
    const me=order.find(p=>p.i===round.config.pilot);
    const lost=me.dnf || (!me.finish && order.filter(p=>p.finish).length >= (round.config.goal==='winner'?1:2)) ||
      (me.finish && me.rank>=(round.config.goal==='winner'?1:2));
    return {t,order,me,lost};
  }};
}
