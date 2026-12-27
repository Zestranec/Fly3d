// Opposite stations are images under a half-turn, including their timings.
// Distances include the robot's contact patch. Times are solver seconds.
const stations=[
  {kind:'floorSaw',name:'Пила',x:1.04,z:2.08,warn:.475,active:1.25,rest:2.95,radius:.94,reach:.68,trigger:1.87,height:.84,damage:7},
  {kind:'jet',name:'Огонь',x:2.91,z:-2.26,warn:.45,active:1.4,rest:3.05,radius:1.35,reach:0,trigger:1.91,height:2.12,damage:5},
  {kind:'press',name:'Молот',x:5.09,z:0,warn:.55,active:.15,rest:2.6,radius:1.51,reach:0,trigger:1.82,height:1.45,damage:12},
];
export const SCALE=1.5, BASE_EDGE=6.7, BASE_START=3.12;
export const EDGE=BASE_EDGE*SCALE, START=BASE_START*SCALE;
export const ORIGINAL=stations.flatMap(s=>[s,{...s,x:-s.x,z:-s.z}]);
// Wall mallets retain their arm length. Interior stations spread with the deck.
export const HAZARDS=ORIGINAL.map(h=>({...h,
  x:h.kind==='press'?Math.sign(h.x)*(EDGE-1.61):h.x*SCALE,z:h.z*SCALE
}));
export function touches(h,p){
  const dx=Math.max(0,Math.abs(p.x-h.x)-h.reach),dz=p.z-h.z;
  return dx*dx+dz*dz<=h.radius*h.radius;
}
