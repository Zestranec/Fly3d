import {ROSTER} from './roster.js';

// Fraction of wins for the first index vs each larger one.
// Rebuild with node robots/tools/balance.mjs 2500 13501 after physics changes.
const chances=[
  [0.4452, 0.3284, 0.4008, 0.462, 0.4776, 0.5476, 0.438, 0.5636, 0.4], // Берсерк
  [0.3968, 0.494, 0.6084, 0.5232, 0.6096, 0.516, 0.6352, 0.468], // Тесла
  [0.5784, 0.688, 0.6168, 0.706, 0.5872, 0.7184, 0.5432], // Пиранья
  [0.562, 0.5532, 0.6432, 0.5088, 0.6104, 0.5004], // Вулкан
  [0.5032, 0.592, 0.4496, 0.4964, 0.366], // Носорог
  [0.6112, 0.448, 0.5756, 0.4056], // Крот
  [0.3636, 0.5412, 0.3804], // Титан
  [0.6068, 0.446], // Буран
  [0.3608], // Скорпион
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
  return {...state,balance:state.balance-stake*100,serial,pending:{serial,left,right,seed,odds,stake,hazards:true}};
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
