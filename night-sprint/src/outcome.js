import {TRACKS} from './model.js';
import {random} from './random.js';

// DNF is represented by absence from the ordered list, including in Top 2.
export function draw({pace,risk}, next) {
  const rest = [];
  do {
    for(let i=0;i<3;i++) if(next()>=risk[i]) rest.push(i);
  } while (!rest.length);
  const order = [];
  while(rest.length>1) {
    let pick = next()*rest.reduce((s,i)=>s+pace[i],0);
    let at = 0;
    while(at<rest.length-1 && (pick-=pace[rest[at]])>=0) at++;
    order.push(rest.splice(at,1)[0]);
  }
  return [...order,rest[0]];
}

export const outcome = ({seed,weather}) => draw(TRACKS[weather],random(seed));
