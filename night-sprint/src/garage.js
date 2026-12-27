import {PILOTS} from './model.js';
export const colors=['#c2ff06','#ff4c24','#14bfff','#b079ff','#f2f6ff','#515764'];
export const stock={number:21,name:'Север',paint:0,rims:0,wing:true,stripe:true};
export function clean(car={}) {
  const name=String(car?.name??'').replace(/[^а-яёa-z0-9 -]/gi,'').trim().slice(0,12);
  return {name:name||stock.name,number:Number.isInteger(car?.number)&&car.number>=1&&car.number<=99?car.number:21,
    paint:colors[car?.paint]?Number(car.paint):0,rims:car?.rims===1?1:0,wing:car?.wing!==false,stripe:car?.stripe!==false};
}
export function gridCars({pilot,car}) {
  return PILOTS.map((p,i)=>i===pilot ? {...car,color:colors[car.paint]} :
    {number:p.number===car.number?46:p.number,name:p.name,
      color:[['#fb3c1a','#1eaaff','#a379ff'],['#eefaff','#ff7021','#34e7c7']][car.paint===i+1 ? 1:0][i],
      rims:i===1?1:0,stripe:i!==1,wing:i!==2});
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
      pattern:value('pattern',3,i),pose:value('pose',2,i===1?1:0)};
  });
}
