import {quote, wins, GOALS, TRACKS} from './model.js';
import {outcome} from './outcome.js';

export const initial = () => ({balance:100000, pending:null, last:null, serial:0});

// Stakes use whole credits. All ledger entries, including payout, use hundredths.
export function start(state, config, stake, now) {
  if (state.pending || !Number.isInteger(stake) || stake<0 || stake*100>state.balance ||
      !Object.hasOwn(GOALS,config.goal) || !Object.hasOwn(TRACKS,config.weather) ||
      ![0,1,2].includes(config.pilot)) throw new Error('Проверьте ставку и баланс');
  const {odds100} = quote(config);
  const order = outcome(config);
  const pending = {config,stake,odds100,order,at:now,id:state.serial+1};
  return {...state,pending,balance:state.balance-stake*100,serial:pending.id};
}

export function settle(state,id) {
  const r = state.pending;
  if(!r || r.id!==id) return state;
  const correct = wins(r.order,r.config);
  const payout = correct ? r.stake*r.odds100 : 0;
  const last = {...r,correct,payout,net:payout-r.stake*100};
  return {...state,pending:null,balance:state.balance+payout,last};
}
