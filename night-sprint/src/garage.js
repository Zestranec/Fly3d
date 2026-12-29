import {PILOTS} from './model.js';
export const colors=['#c2ff06','#e32027','#14bfff','#b079ff','#f2f6ff','#515764'];
export const accents=['#ff551f','#ffe423','#a4ff0c','#09d7c8','#3077ff','#ec2982','#fff','#272a32'];
export const stock={shape:8,scheme:2,accent:0,plate:'',number:21,name:'Север',paint:4,rims:0,wing:true,stripe:true};
export const bodies=['V12','RS','LM','GTX','S8','XR','LMP','GT3','911','M4','488'];
export const marques=['Porsche 911 GT3','BMW M4 GT3','Ferrari 488 Pista Widebody'];
const defaults=[
  {paint:4,scheme:2,accent:3,rims:0},
  {paint:3,scheme:1,accent:2,rims:1},
  {paint:2,scheme:3,accent:0,rims:0},
  {paint:1,scheme:1,accent:6,rims:2},
  {paint:5,scheme:1,accent:0,rims:1},
  {paint:0,scheme:2,accent:7,rims:0},
  {paint:2,scheme:3,accent:6,rims:0},
  {paint:1,scheme:1,accent:6,rims:2},
  {},
  {paint:2,scheme:3,accent:6,rims:1},
  {paint:1,scheme:1,accent:6,rims:2}
];
const splitter=typeof Intl.Segmenter==='function'?new Intl.Segmenter('ru'):null;
export function plateText(value=''){
  const str=String(value??'').replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g,'').slice(0,200);
  const chars=splitter?Array.from(splitter.segment(str),s=>s.segment):Array.from(str);
  return chars.slice(0,12).join('');
}
export function clean(car={}) {
  const name=String(car?.name??'').replace(/[^а-яёa-z0-9 -]/gi,'').trim().slice(0,12);
  return {scheme:[1,2,3].includes(car?.scheme)?car.scheme:stock.scheme,
    accent:Number.isInteger(car?.accent)&&accents[car.accent]?car.accent:(car?.paint===4?0:stock.accent),
    shape:Number.isInteger(car?.shape)&&bodies[car.shape]?car.shape:stock.shape,plate:plateText(car?.plate).trim(),name:name||stock.name,number:Number.isInteger(car?.number)&&car.number>=1&&car.number<=99?car.number:21,
    paint:colors[car?.paint]?Number(car.paint):stock.paint,rims:[1,2].includes(car?.rims)?car.rims:(car?.rims===0?0:stock.rims),wing:car?.wing!==false,stripe:car?.stripe!==false};
}
// A 1.2 save has just the active car. Keep it intact and give the other
// slots independent setups. Only the selected car enters a race snapshot.
export function collection(active,saved) {
  const selected=clean(active);
  return defaults.map((preset,shape)=>{
    if(shape===selected.shape)return selected;
    if(saved?.[shape]?.shape===shape)return clean(saved[shape]);
    return {...stock,...preset,shape,name:selected.name,number:selected.number,plate:selected.plate};
  });
}
export function gridCars({pilot,car}) {
  car=clean(car);
  return PILOTS.map((p,i)=>i===pilot ? {...car,color:colors[car.paint]} :
    {shape:rivalBody(car.shape,(i+3-pilot)%3),number:p.number===car.number?46:p.number,name:p.name,
      color:[['#fb3c1a','#1eaaff','#a379ff'],['#eefaff','#ff7021','#34e7c7']][car.paint===i+1 ? 1:0][i],
      scheme:[3,1,2][i],accent:[1,6,3][i],rims:i,stripe:true,wing:i!==2});
}
function rivalBody(shape,offset){
  if(shape>=8)return 8+(shape-8+offset)%3;
  return shape>=4?4+(shape-4+offset)%4:(shape+offset)%3;
}

// A separate kit for each driver. Older saves only have a car.
export const fabrics=['#ff481d','#16bdfb','#b46dff','#baff15','#f4f6ff','#262939'];
export const shields=['#15395c','#b36a11','#682274','#212434'];
export const shades=['Огонь','Лазурь','Лиловый','Лайм','Снег','Графит'];
export const visorNames=['Лёд','Золото','Аметист','Дым'];
export function outfits(saved) {
  return PILOTS.map((_,i)=>{
    const kit=saved?.[i];
    const value=(k,n,def)=>Number.isInteger(kit?.[k]) && kit[k]>=0 && kit[k]<n?kit[k]:def;
    return {suit:value('suit',6,i),shell:value('shell',6,i),visor:value('visor',4,[3,0,1][i]),
      trim:value('trim',6,[4,3,4][i]),pattern:value('pattern',3,i),pose:value('pose',3,i)};
  });
}
