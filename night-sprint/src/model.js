export const PILOTS = [
  {name:'Гром', style:'Агрессивный', number:7, color:'#ff643b'},
  {name:'Комета', style:'Стабильный', number:33, color:'#36c9ff'},
  {name:'Молния', style:'Тактик', number:88, color:'#b581ff'}
];
export const TRACKS = {
  dry:    {label:'Сухо',      pace:[56,29,15], risk:[.19,.02,.08], wet:0, grip:1},
  rain:   {label:'Дождь',     pace:[34,39,27], risk:[.21,.04,.11], wet:1, grip:.72},
  drying: {label:'Подсыхает', pace:[32,26,42], risk:[.16,.035,.07],wet:.47,grip:.87}
};

export const GOALS = {winner:'Победа',top2:'В двойке'};
export const TARGET = .965;
export function wins(order, {pilot,goal,second}) {
  if (goal === 'winner') return order[0] === pilot;
  if (goal === 'top2') return order.slice(0,2).includes(pilot);
  // Reserved for a future market. No Exacta bets accepted in this build.
  return goal === 'exacta' && order.length >= 2 && order[0] === pilot && order[1] === second;
}

export function distribution({risk,pace}) {
  const cases = [];
  function place(rest, order, p) {
    if (!rest.length) return cases.push({order,p});
    const sum = rest.reduce((s,i) => s+pace[i], 0);
    for (const i of rest) place(rest.filter(j => i!==j), [...order,i], p*pace[i]/sum);
  }
  for (let mask=1; mask<8; mask++) {
    const alive = [0,1,2].filter(i => mask & (1<<i));
    const p = risk.reduce((q,r,i) => q*(alive.includes(i) ? 1-r : r), 1);
    place(alive, [], p/(1-risk[0]*risk[1]*risk[2]));
  }
  return cases;
}

const tables = Object.fromEntries(Object.entries(TRACKS).map(([k,v])=>[k,distribution(v)]));
export function quote({weather, ...event}) {
  const probability = tables[weather].reduce((a,c)=>a+(wins(c.order,event)?c.p:0),0);
  if (!probability) throw new RangeError('Недопустимый прогноз');
  const odds100 = Math.floor(TARGET/probability*100);
  return {probability, odds100, rtp:probability*odds100/100};
}
