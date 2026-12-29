// One bit per physical assembly. The renderer and simulation use the same
// mounting points: rear, front and (on heavy chassis) centre, in side pairs.
export const WEAPON=1<<8, PLATES=192, WHEELS=63;
export const heavyChassis=id=>['axe','ram','hammer','fire','drill'].includes(id);
export const wheelBit=(x,s)=>1<<((x<0?0:x>0?2:4)+(s>0?1:0));
export const plateBit=s=>s>0?128:64;
export const flank=bit=>bit&170?1:-1;
export const partType=bit=>bit===WEAPON?'weapon':bit&PLATES?'armor':'wheel';
export const partCount=mask=>{
  let count=0;
  while(mask){count++;mask&=mask-1}
  return count;
};
const fallback={id:'bash',reach:2.55,power:6.5,cool:1.32};
export const toolFor=b=>b.lost&WEAPON?fallback:b.bot;

export function handling(mask){
  const wheels=mask&WHEELS,count=partCount(wheels);
  const bias=partCount(wheels&42)-partCount(wheels&21);
  return {pace:1-.17*count,turn:.32-.069*count,veer:bias*.205};
}

export function armorFactor(mask,side){
  if(!(mask&PLATES))return 1;
  return mask&plateBit(side)?1.25:1.08;
}

// Project the source of a hit onto the local chassis. Front-on impacts
// can land on either side. A saw loads the wheels, overhead blows the tool.
export function struckSide(b,source,rng){
  const {x,z}=b.body.position,dx=source.x-x,dz=source.z-z;
  const lateral=dx*Math.sin(b.angle)+dz*Math.cos(b.angle);
  return Math.abs(lateral)<.32?(rng()<.5?-1:1):Math.sign(lateral);
}
export function breakPart(b,side,kind,crit,rng){
  const mask=b.lost,axles=heavyChassis(b.bot.id)?3:2;
  const options=[];
  function add(bit,weight){
    if(!(mask&bit))options.push({bit,weight});
  }
  const overhead=kind==='press'||kind==='axe'||kind==='hammer';
  const low=kind==='floorSaw'||kind==='ram'||kind==='bash';
  const stress=100-b.hp;
  const plate=mask&PLATES?1.6:5;
  for(const s of [-1,1]){
    const facing=s===side?1:.27;
    add(plateBit(s),plate*facing);
    if(partCount(mask&WHEELS)<2){
      const chance=(low?9:overhead?2.3:4.7)*facing/(mask&WHEELS?2:1);
      for(let j=0;j<axles;j++)add(wheelBit([-1,1,0][j],s),chance/axles);
    }
  }
  if(stress>=32)add(WEAPON,(overhead?6:low?2:3.55)*(crit?1.55:1));
  let roll=rng()*options.reduce((n,x)=>n+x.weight,0);
  return options.find(x=>(roll-=x.weight)<=0)?.bit||0;
}
