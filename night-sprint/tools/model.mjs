import assert from 'node:assert/strict';
import {TRACKS,GOALS,quote,distribution,wins,TARGET} from '../src/model.js';
import {draw,outcome} from '../src/outcome.js';
import {random} from '../src/random.js';
import {initial,start,settle} from '../src/ledger.js';

const reference = {dry:[207,267,552,132,125,199],rain:[335,221,349,167,123,158],drying:[336,335,226,164,150,128]};
const N = 1_000_000;
const close = (x,y) => assert.ok(Math.abs(x-y)<1e-12);
const pct = n=>(100*n).toFixed(4)+'%';
for (const [weather,track] of Object.entries(TRACKS)) {
  const cases=distribution(track);
  const sum = test=>cases.filter(test).reduce((a,c)=>a+c.p,0);
  assert.equal(cases.length,15);
  close(sum(()=>true),1);
  const single=sum(c=>c.order.length===1);
  const counts={}, next=random(328716);
  let dnf=0;
  for(let n=0;n<N;n++) {
    const f=draw(track,next);
    if(f.length<3) dnf++;
    const key=f.join('');
    counts[key]=(counts[key]??0)+1;
  }
  const checkFrequency=(freq,p)=>assert.ok(Math.abs(freq-p)<6*Math.sqrt(p*(1-p)/N));
  for (const {p,order} of cases) checkFrequency(counts[order.join('')]/N,p);
  console.log(weather,N,'DNF expected',pct(sum(c=>c.order.length<3)),'observed',pct(dnf/N));
  const odds=[];
  for(const goal of [...Object.keys(GOALS),'exacta']) {
    let prob=0;
    for(let pilot=0;pilot<3;pilot++) {
      for(const second of goal==='exacta'?[0,1,2].filter(i=>i!==pilot):[null]) {
        const config={weather,goal,pilot,second,seed:45678};
        const {probability:p,odds100,rtp}=quote(config);
        const freq=cases.filter(c=>wins(c.order,config)).reduce((acc,c)=>acc+counts[c.order.join('')],0)/N;
        checkFrequency(freq,p);
        prob+=p;
        assert.ok(rtp<=TARGET && rtp>TARGET-.01*p);
        if(goal==='exacta') continue;
        odds.push(odds100);
        console.log(goal,pilot,pct(p),odds100/100,'RTP',pct(rtp),'sim',pct(freq*odds100/100));
        for(const stake of [0,1,20,1000]) {
          const s=start(initial(),config,stake,123);
          assert.deepEqual(s.pending.order,outcome(config));
          assert.throws(()=>start(s,config,stake,124));
          assert.equal(s.balance,100000-stake*100);
          const t=settle(JSON.parse(JSON.stringify(s)),1);
          assert.equal(t.balance,s.balance+(wins(s.pending.order,config)?odds100*stake:0));
          assert.equal(settle(t,1),t);
          const u=start(t,config,0,124);
          assert.equal(settle(u,1),u);
        }
        for(const stake of [-1,.5,1001,NaN]) assert.throws(()=>start(initial(),config,stake,123));
      }
    }
    close(prob, goal==='winner'?1:(goal==='top2'?2:1)-single);
  }
  assert.deepEqual(odds,reference[weather]);
}
assert.deepEqual(draw(TRACKS.dry, (()=>{const numbers=[0,0,0,0,1,0]; return ()=>numbers.shift()})()),[1]);
