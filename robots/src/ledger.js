import {ROSTER} from './roster.js';

// Fraction of wins for the first index vs each larger one.
// Rebuild with node robots/tools/balance.mjs 2500 13501 after physics changes.
const chances=[
  [0.452, 0.4016, 0.4332, 0.5948, 0.4448, 0.3944, 0.4804, 0.496, 0.3796], // Берсерк
  [0.3564, 0.5684, 0.62, 0.5372, 0.588, 0.5868, 0.5236, 0.4744], // Тесла
  [0.6404, 0.7308, 0.566, 0.5936, 0.6896, 0.6552, 0.5372], // Пиранья
  [0.6288, 0.4516, 0.526, 0.4964, 0.466, 0.47], // Вулкан
  [0.3452, 0.3892, 0.3576, 0.3532, 0.3276], // Носорог
  [0.5344, 0.5352, 0.5568, 0.414], // Крот
  [0.4772, 0.5144, 0.4604], // Титан
  [0.442, 0.466], // Буран
  [0.422], // Скорпион
  [], // Фантом
];
export function quote(a,b){
  if(!Number.isInteger(a)||!Number.isInteger(b)||!ROSTER[a]||!ROSTER[b]||a===b)throw Error('Invalid matchup');
  const p=a<b?chances[a][b-a-1]:1-chances[b][a-b-1];
  return Math.round(96/p);
}
// Integer stakes, integer hundredths for the balance, quote and settlement.
export const fresh=()=>({balance:100000,serial:0,history:[],pending:null});
export const canPlay=(state,stake)=>!state.pending&&Number.isInteger(stake)&&stake>=1&&stake<=10000&&stake*100<=state.balance;
export function begin(state,left,right,stake,seed){
  if(!canPlay(state,stake))throw Error('Invalid stake or pending round');
  const odds=quote(left,right),serial=state.serial+1;
  return {...state,balance:state.balance-stake*100,serial,pending:{serial,left,right,seed,odds,stake}};
}
export function settle(state,serial,winner){
  if(state.pending?.serial!==serial||![0,1].includes(winner))throw Error('Unknown or closed round');
  const round=state.pending;
  const payout=winner===0?round.stake*round.odds:0;
  const entry={...round,winner,payout};
  return {...state,balance:state.balance+payout,pending:null,history:[entry,...state.history].slice(0,20)};
}
export function topUp(state){
  if(state.pending||state.balance>=100)throw Error('Credits available');
  return {...state,balance:state.balance+100000};
}
