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
