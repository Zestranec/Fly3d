import {ROSTER} from './roster.js';

// Fraction of wins for the first index vs each larger one.
// Rebuild with node robots/tools/balance.mjs 2500 13501 after physics changes.
const chances=[
  [0.5376, 0.4212, 0.4752, 0.4624, 0.5436, 0.5328, 0.526, 0.5684, 0.5072], // Берсерк
  [0.3712, 0.44, 0.4924, 0.4904, 0.5008, 0.4928, 0.5264, 0.4372], // Тесла
  [0.578, 0.5676, 0.6204, 0.6208, 0.6184, 0.6768, 0.584], // Пиранья
  [0.508, 0.5448, 0.58, 0.5552, 0.5776, 0.5036], // Вулкан
  [0.5868, 0.5752, 0.5164, 0.5572, 0.4792], // Носорог
  [0.5156, 0.4988, 0.5352, 0.4504], // Крот
  [0.4648, 0.5024, 0.4732], // Титан
  [0.524, 0.462], // Буран
  [0.4264], // Скорпион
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
  return {...state,balance:state.balance-stake*100,serial,pending:{serial,left,right,seed,odds,stake,hazards:true,destruction:true}};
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
