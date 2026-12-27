import {frame,ease} from './physics.js';
import {scenario,LIGHTS,TOTAL,DRIVE} from './scenario.js';

// Playback has no wallet reference. A photo replay stretches just the last metres.
export function playback(round, replay=false) {
  const plan=scenario(round.config,round.order);
  const close=replay && plan.lead>0 && plan.lead<=.1;
  const first=plan.cars[plan.order[0]].finish;
  const origin=close ? first-1.6 : -LIGHTS;
  const slow=close?4:1;
  const length=close?(first+.65-origin)*slow:TOTAL;
  return {plan,close,length,sample(elapsed) {
    const clock=origin+elapsed/slow, d=clock-plan.impact?.at;
    // Smooth time dilation around the impact. Recover gradually before
    // the last straight so the line crossings and round length stay exact.
    const warp=plan.impact && !close ? .95*(ease(-.45,1.53,d)-ease(1.6,6.8,d)) : 0;
    // Slow the camera through the first nose crossing. The signed offset
    // is zero on the line and decays to zero before the end of the round.
    const delta=clock-first;
    const radius=delta<0?Math.min(.63,first-15.73):Math.min(.63,DRIVE-first || .63);
    const line=!close && Math.abs(delta)<radius ? delta*.72*(1-Math.abs(delta)/radius)**2 : 0;
    const t=clock-warp-line;
    const order=frame(plan,t);
    const me=order.find(p=>p.i===round.config.pilot);
    const lost=me.dnf || (!me.finish && order.filter(p=>p.finish).length >= (round.config.goal==='winner'?1:2)) ||
      (me.finish && me.rank>=(round.config.goal==='winner'?1:2));
    return {t,order,me,lost};
  }};
}
