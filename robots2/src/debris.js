import {box,cyl,group,iron,black,silver,dark,paint} from './parts.js';
import {random,ROSTER} from './roster.js';
import {HZ} from './combat.js';

// Cosmetic fragments follow the same recorded hit on every replay.
export function debris(scene){
  const pool=group(scene),colors=ROSTER.map(b=>paint(b.color));
  const parts=Array.from({length:31},(_,i)=>{
    const part=group(pool);
    if(i<2){
      cyl(part,black,0,0,0,.285,.221,'z');
      cyl(part,iron,0,0,0,.21,.248,'z',10);
      cyl(part,silver,0,0,0,.1,.288,'z',6);
    }else if(i<10)box(part,dark,0,0,0,.3,.055,.21,.015);
    else cyl(part,i%2?iron:silver,0,0,0,.052,.171,'z',6);
    return part;
  });
  return (pair,fight,time)=>{
    pool.visible=!!fight;
    if(!fight)return;
    const event=fight.events.findLast(e=>e.type==='hit'&&e.t<=time);
    if(!event){pool.visible=false;return}
    const dt=time-event.t,ko=event.ko;
    const rand=random((event.t*714412)|0);
    const origin=fight.frames[Math.round(event.t*HZ)][event.side];
    parts.forEach((part,i)=>{
      part.visible=(ko&&(!fight.destruction||i>=2))||(i>=9&&i<16&&dt<.79);
      if(!part.visible)return;
      if(i<10&&i>=2)part.children[0].material=colors[pair[event.side]];
      const angle=rand()*Math.PI*2;
      const speed=(ko?2.9:1.75)+rand()*4.6;
      const vy=1+rand()*(ko?8:4.5);
      const start=ko?1.12:.9;
      const hit=(vy+Math.sqrt(vy*vy+54*start))/27;
      const bounce=Math.max(0,dt-hit);
      const travel=.38+speed*(Math.min(hit,dt)+Math.min(.3,bounce)*.63);
      let x=origin.x+Math.sin(angle)*travel,z=origin.z+Math.cos(angle)*travel;
      for(let j=0;j<8;j++){
        const dx=Math.sin(j*Math.PI/4),dz=Math.cos(j*Math.PI/4);
        const over=x*dx+z*dz-fight.edge+.32;
        if(over>0){x-=1.46*dx*over;z-=1.46*dz*over}
      }
      const y=bounce?Math.max(0,bounce*(vy*.53-12*bounce)):start+dt*(vy-13.5*dt);
      part.position.set(x,y+(i<2?.21:.061),z);
      const spin=Math.min(dt,hit+.26);
      part.rotation.set(spin*(5+rand()*11),angle+spin*9,spin*13);
      part.scale.setScalar(ko?1:Math.min(1,(.8-dt)*5));
    });
  };
}
