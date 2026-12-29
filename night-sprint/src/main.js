import {loadConcept} from './concept.js';
import {loadCoupes} from './coupes.js';
import {loadGT} from './gt.js';
import {loadLighting} from './lightmaps.js';
import {loadDrivers} from './driver.js';
import {loadVegetation} from './vegetation.js';
import {loadSurfaces} from './surfaces.js';
import {icon,helmet} from './art.js';
import {PILOTS,TRACKS,GOALS,quote} from './model.js';
import {newSeed} from './random.js';
import {fixture,DRIVE,LIGHTS} from './scenario.js';
import {start,settle} from './ledger.js';
import {bodies,marques,collection,clean,plateText,colors,accents,gridCars,outfits,fabrics,shields,shades,visorNames} from './garage.js';
import {playback} from './replay.js';
import {frame} from './physics.js';
import {store} from './storage.js';
import {stage} from './stage.js';
import {instruments} from './instruments.js';
import {gearbox} from './transmission.js';
import {Engine} from './sound.js';
import {theatre} from './theatre.js';

const $=id=>document.getElementById(id);
const show=(id,on)=>$(id).hidden=!on;
const text=(id,msg)=>$(id).textContent=msg;
const money=n=>(n/100).toLocaleString('ru-RU',{minimumFractionDigits:2,maximumFractionDigits:2}).replace(/^(\d)(\d{3},)/,'$1 $2');
const signed=n=>(n>0?'+':'')+money(n);
const pct=p=>(p*100).toFixed(2).replace('.',',')+'%';
const qs=new URLSearchParams(location.search),debug=qs.has('debug');
const sound=new Engine(),dash=instruments();
let timer;
function warn(msg) {
  text('notice',msg);show('notice',true);
  clearTimeout(timer);timer=setTimeout(()=>show('notice',false),4600);
}
const db=store(debug,warn);
let wallet=db.read(), car=clean(wallet.car), draft, fleet, mode='setup',angle=-.799;
// A showroom link previews one slot without overwriting the saved selection.
const requestedBody=qs.get('car')?.toUpperCase();
const showcaseSlot=bodies.indexOf(({PORSCHE:'911',BMW:'M4',FERRARI:'488'})[requestedBody]??requestedBody);
if(showcaseSlot>=0&&!wallet.pending)car=collection(car,wallet.fleet)[showcaseSlot];
let kits=outfits(wallet.kits),fitting,tab='car',selectedPilot=0,zoom=false;
let weather=debug && Object.hasOwn(TRACKS,qs.get('weather'))?qs.get('weather'):
  Object.hasOwn(TRACKS,qs.get('cinema'))?qs.get('cinema'):'dry';
let pilot=debug && [0,1,2].includes(+qs.get('pilot'))?+qs.get('pilot'):0;
let goal=debug && qs.get('goal')==='top2'?'top2':'winner';
let view, current, busy=false, anim, requested, lastTick=0,idle;
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
const config=()=>({weather,pilot,goal,car});
const stake=()=>Number($('stake').value);

function preview() {
  clearTimeout(idle);
  if(requested)return;
  requested=requestAnimationFrame(()=>{
    requested=null;
    if(!view || !['setup','garage'].includes(mode))return;
    const rect=$('showcase').getBoundingClientRect();
    const id=fitting?selectedPilot:pilot;
    view.preview(draft??car,weather,rect,angle,id,(fitting??kits)[id],mode==='garage' && tab==='driver',mode==='garage' && tab==='car' && document.activeElement===$('plate'),mode==='garage' && tab==='car',zoom);
    if(!reducedMotion.matches && !document.hidden)idle=setTimeout(preview,48);
  });
}
function podium(){
  if(mode!=='result')return;
  const {plan}=current.play,driver=plan.order[0],t=plan.cars[driver].finish+.036;
  const {left,top}=document.querySelector('.summary').getBoundingClientRect();
  const width=left>innerWidth*.45?left:innerWidth;
  const height=matchMedia('(max-width:600px) and (min-height:630px)').matches?top:innerHeight;
  view.race(plan,frame(plan,t),t,0,true,false,{style:'podium',driver,paused:true,width,height});
}
function screen(name) {
  mode=name;
  const setup=mode==='setup'||mode==='garage',live=mode==='race'||mode==='replay';
  show('setup',setup);show('selection',mode==='setup');show('custom',mode==='garage');
  show('garage',mode!=='garage');show('live',live);show('result',mode==='result');
  show('showFilm',mode==='setup');
  if(!setup)clearTimeout(idle);
  show('stopReplay',mode==='replay');show('help',!live);
  document.body.classList.toggle('racing',live);
  document.body.classList.toggle('podium',mode==='result');
  $('panel').scrollTop=0;
  window.scrollTo(0,0);
  text('balance',money(wallet.balance));
  if(setup){update();preview()}
}
function pressed(id,key) {
  for(const b of $(id).children)b.setAttribute('aria-pressed',String(b.value===String(key)));
}
function buttons(id,data,handler) {
  for(const [key,html] of Object.entries(data)) {
    const b=document.createElement('button');
    b.value=key;b.innerHTML=html;b.onclick=()=>handler(key);
    $(id).append(b);
  }
}
function ticket() {
  const n=stake(), {odds100}=quote(config());
  const valid=Number.isInteger(n) && n>0;
  const enough=valid&&n*100<=wallet.balance;
  text('return',valid?money(n*odds100):'—');
  text('profit',valid?signed(n*(odds100-100)):'');
  $('return').parentElement.classList.toggle('stack',n*odds100>=100000);
  $('confirm').disabled=!enough||busy;
  $('confirm').querySelector('span').textContent=!valid?'Укажите ставку':enough?'Старт за '+n+' кр.':'Не хватает кредитов';
  $('minus').disabled=n<=1;
  $('plus').disabled=(n+1)*100>wallet.balance;
}
function update() {
  const v=draft??car;
  const dressing=mode==='garage' && tab==='driver';
  const model=marques[v.shape-8];
  text('identityTitle',dressing?'Пилот':model??'Моя машина');
  $('identityTitle').classList.toggle('marque',!!model&&!dressing);
  text('name',dressing?PILOTS[selectedPilot].name:v.name);text('number','№'+v.number);
  $('name').style.fontSize=v.name.length>6?'0.65em':'';
  pressed('weather',weather);pressed('goal',goal);pressed('pilots',pilot);
  PILOTS.forEach((p,i)=>{
    const b=$('pilots').children[i];
    const key=[kits[i].shell,kits[i].visor,kits[i].trim].join('-');
    if(b.dataset.kit!==key) {
      b.dataset.kit=key;
      b.querySelector('svg').outerHTML=helmet(i,fabrics[kits[i].shell],shields[kits[i].visor],fabrics[kits[i].trim]);
      b.style.setProperty('--color',fabrics[kits[i].shell]);
    }
    const q=quote({weather,goal,pilot:i});
    b.querySelector('.odds').textContent='×'+money(q.odds100);
    b.querySelector('.chance').textContent=pct(q.probability);
  });
  ticket();
}
function edit() {
  draft=clean({shape:draft.shape,scheme:draft.scheme,accent:draft.accent,plate:$('plate').value,name:$('carName').value,number:Number($('carNo').value),
    paint:draft.paint,rims:draft.rims,wing:$('wing').checked,stripe:$('stripe').checked});
  fleet[draft.shape]=draft;
  pressed('scheme',draft.scheme);pressed('accent',draft.accent);pressed('shape',draft.shape);pressed('paints',draft.paint);pressed('rims',draft.rims);
  pressed('team',selectedPilot);pressed('garageTabs',tab);
  for(const key of Object.keys(fitting[selectedPilot]))pressed(key,fitting[selectedPilot][key]);
  show('zoom',tab==='driver');show('driverOptions',tab==='driver');show('vehicleOptions',tab==='car');
  $('drag').setAttribute('aria-label',tab==='driver'?'Повернуть гонщика':'Повернуть машину');
  preview();update();
}
function chooseBody(shape){
  draft=fleet[shape];
  $('plate').value=draft.plate;$('carName').value=draft.name;$('carNo').value=draft.number;
  $('wing').checked=draft.wing;$('stripe').checked=draft.stripe;
  edit();
}
function openGarage() {
  fleet=collection(car,wallet.fleet);
  tab='car';selectedPilot=pilot;fitting=outfits(kits);angle=-.799;
  screen('garage');chooseBody(car.shape);
}
async function closeGarage(save) {
  if(save) {
    if(!/^[1-9]\d?$/.test($('carNo').value)||!$('carName').value.trim()) return warn('Укажите название и номер от 1 до 99');
    try {wallet=await db.change(w=>({...w,car:draft,fleet,kits:fitting}));car=wallet.car;kits=wallet.kits;pilot=selectedPilot;}
    catch {return warn('Не удалось сохранить машину')}
  }
  show('zoom',false);draft=fitting=fleet=null;angle=-.799;$('drag').setAttribute('aria-label','Повернуть машину');screen('setup');
}

function bind() {
  document.querySelectorAll('i[data-icon]').forEach(i=>i.innerHTML=icon(i.dataset.icon));
  buttons('weather',Object.fromEntries(Object.entries(TRACKS).map(([k,v])=>[k,icon(k)+v.label])),v=>{weather=v;update();preview()});
  buttons('goal',Object.fromEntries(Object.entries(GOALS).map(([k,v])=>[k,icon(k)+v])),v=>{goal=v;update()});
  buttons('pilots',PILOTS.map((p,i)=>helmet(i)+'<div><b class="pname">'+p.name+'</b><small>'+p.style+
    '</small></div><div><b class="odds"></b><small class="chance"></small></div>'),v=>{pilot=+v;angle=-.799;update();preview()});
  PILOTS.forEach((p,i)=>{const b=$('pilots').children[i];b.className='pilot';b.style.setProperty('--color',p.color)});
  $('stake').oninput=()=>{$('stake').value=$('stake').value.replace(/\D/g,'');ticket()};
  $('stake').onfocus=()=>$('stake').select();
  for(const [id,d] of [['minus',-1],['plus',1]])$(id).onclick=()=>{
    $('stake').value=Math.max(1,Math.min(Math.floor(wallet.balance/100),stake()+d*(stake()<=5?1:5)));ticket();
  };
  $('help').onclick=()=>$('rules').showModal();$('close').onclick=()=>$('rules').close();
  const audio=()=>{
    for(const id of ['sound','filmSound']){
      $(id).innerHTML=icon(sound.enabled?'sound':'mute');
      $(id).setAttribute('aria-label',sound.enabled?'Выключить звук':'Включить звук');
    }
  };
  audio();
  $('filmSound').onclick=$('sound').onclick=()=>{try{sound.toggle();audio()}catch{warn('Звук недоступен')}};
  const project=theatre(sound,warn);
  function film(replay){
    if(busy || mode!==(replay?'result':'setup'))return;
    const back=mode;
    // A standalone exhibition never enters the wallet or pending-round path.
    const round=replay?current.round:{config:{...config(),seed:debug?Number(qs.get('seed')||204)>>>0:newSeed()}};
    screen('film');
    project(view,round,kits,replay,()=>{screen(back);if(replay)podium()});
  }
  $('showFilm').onclick=()=>film(false);
  $('filmReplay').onclick=()=>film(true);
  $('garage').onclick=openGarage;
  $('zoom').onclick=()=>{
    zoom=!zoom;
    $('zoom').setAttribute('aria-expanded',zoom);
    text('zoom',zoom?'В полный рост':'Крупнее');
    preview();
  };
  buttons('garageTabs',{car:'Машина',driver:'Гонщик'},v=>{tab=v;angle=-.799;edit()});
  buttons('team',PILOTS.map(p=>p.name),v=>{selectedPilot=+v;edit()});
  for(const key of ['suit','trim','shell','visor','pattern','pose']){
    const palette=key==='visor'?shields:fabrics;
    const words=key==='pose'?['Руки скрещены','Свободная','Шлем в руке']:key==='pattern'?['Шеврон','Полосы','Диагональ']:null;
    buttons(key,words??palette.map(()=>''),v=>{fitting[selectedPilot][key]=+v;edit()});
    if(!words)palette.forEach((c,i)=>{
      const b=$(key).children[i];b.style.setProperty('--color',c);
      const shade=(key==='visor'?visorNames:shades)[i];
      b.title=shade;b.setAttribute('aria-label',shade);
    });
  }
  buttons('shape',bodies.map((key,i)=>['Porsche','BMW','Ferrari'][i-8]??key),v=>chooseBody(+v));
  const slots=[...$('shape').children];
  for(const i of [8,9,10,4,5,6,7,0,1,2,3]){
    const b=slots[i];
    if(i>=8){b.classList.add('brandSlot');b.title=marques[i-8];b.setAttribute('aria-label',b.title)}
    $('shape').append(b);
  }
  $('plate').onfocus=$('plate').onblur=preview;
  $('plate').oninput=e=>{
    if(e.isComposing)return;
    const value=plateText(e.target.value);
    if(value!==e.target.value)e.target.value=value;
    edit();
  };
  buttons('scheme',{1:'Полосы',2:'Стрела',3:'Разрез'},v=>{draft.scheme=+v;$('stripe').checked=true;edit()});
  buttons('accent',accents.map(()=>''),v=>{draft.accent=+v;$('stripe').checked=true;edit()});
  accents.forEach((value,i)=>{
    const b=$('accent').children[i];b.style.setProperty('--color',value);
    const shade=['Оранжевый','Жёлтый','Лайм','Бирюзовый','Синий','Розовый','Белый','Чёрный'][i];
    b.title=shade;b.setAttribute('aria-label',shade);
  });
  buttons('rims',['Графит','Серебро','Бронза'],v=>{draft.rims=+v;edit()});
  buttons('paints',colors.map(()=>''),v=>{draft.paint=+v;edit()});
  colors.forEach((c,i)=>{
    const b=$('paints').children[i];b.style.setProperty('--color',c);
    b.setAttribute('aria-label',['Лайм','Алый','Голубой','Фиолетовый','Белый','Графит'][i]);
  });
  for(const id of ['carNo','carName','wing','stripe'])$(id).oninput=edit;
  $('save').onclick=()=>closeGarage(true);$('cancel').onclick=()=>closeGarage(false);
  let pointer;
  const rotate=d=>{
    angle+=d;
    $('drag').setAttribute('aria-valuenow',Math.round(((angle+.799)*180/Math.PI%360+360)%360));
    preview();
  };
  $('drag').onpointerdown=e=>{pointer=e.clientX;$('drag').setPointerCapture(e.pointerId)};
  $('drag').onpointermove=e=>{if(pointer!=null){rotate((e.clientX-pointer)*.009);pointer=e.clientX}};
  $('drag').onlostpointercapture=()=>pointer=null;
  $('drag').onkeydown=e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft')rotate(e.key==='ArrowRight'?.2:-.2)};
  $('free').onclick=()=>launch(0);$('confirm').onclick=()=>launch(stake());
  $('skip').onclick=()=>end();$('watch').onclick=()=>{current.watching=true;show('lost',false)};
  $('again').onclick=()=>{angle=-.799;wallet=db.read();screen('setup')};
  $('replay').onclick=()=>begin(current.round,true);
  $('stopReplay').onclick=()=>end();
  addEventListener('resize',()=>{preview();podium()});
  addEventListener('scroll',preview,{passive:true});
  addEventListener('storage',e=>{
    if(e.key!==db.key)return;
    wallet=db.read();text('balance',money(wallet.balance));
    if(mode==='setup'){car=clean(wallet.car);kits=outfits(wallet.kits);update();preview()}
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden)sound.stop();else preview()});
}

async function launch(amount) {
  if(busy||mode!=='setup')return;
  busy=true;
  const cfg={...config(),seed:debug?Number(qs.get('seed')||1)>>>0:newSeed()};
  if(debug && qs.has('case'))cfg.seed=fixture(cfg,qs.get('case'));
  try {
    wallet=await db.change(w=>start(w,cfg,amount,Date.now()));
    begin(wallet.pending);
  } catch(e) {warn(e.message||'Не удалось начать заезд')}
  finally {busy=false}
}

function rows(ids,detail) {
  const cfg=current.round.config, cars=current.cars;
  return ids.map((i,k)=>'<div class="row '+(i===cfg.pilot?'me':'')+'"><b class="rank">'+
    (k+1)+'</b><span class="tag" style="--color:'+cars[i].color+'">№'+cars[i].number+
    '</span><b>'+PILOTS[i].name+'</b><small>'+detail(i)+'</small></div>').join('');
}
function begin(round,replay=false) {
  const cfg=round.config,play=playback(round,replay);
  current={round,play,cars:gridCars(cfg),watching:false,replay,settling:false,prev:''};
  screen(replay?'replay':'race');
  show('lost',false);show('cinema',false);
  current.transmission=gearbox(play.plan);
  dash.reset(play.plan,current.cars);
  text('lap',replay?(play.close?'ФОТО ×0,25':'ПОВТОР'):'КРУГ 1 / 1');
  text('myLabel','№'+cfg.car.number+' · '+PILOTS[cfg.pilot].name);
  text('myGoal',GOALS[cfg.goal]+' · '+(round.stake?round.stake+' кр. ×'+money(round.odds100):'Без ставки'));
  view.prepare(play.plan,kits);
  current.zero=performance.now()-(replay?0:Math.max(0,Date.now()-round.at));
  lastTick=0;tick(performance.now());
}
function tick(now) {
  const {play,zero,watching,replay,round}=current;
  const elapsed=(now-zero)/1000*(debug?Math.min(50,Math.max(1,Number(qs.get('speed'))||1)):1);
  if(elapsed>=play.length)return end();
  const {t,me,order,lost}=play.sample(elapsed);
  const marker=view.race(play.plan,order,t,(now-lastTick)/1000,!lastTick,play.close);
  show('marker',!play.close && !me.dnf && marker.y>80 && marker.y<innerHeight-65);
  $('marker').style.transform='translate3d('+Math.round(marker.x-16)+'px,'+Math.round(marker.y-19)+'px,0)';
  lastTick=now;
  show('lights',!play.close && t<.24);
  show('finishBanner',t>=play.plan.cars[play.plan.order[0]].finish);
  if(t<.24) {
    $('lights').classList.toggle('go',t>=0);
    [...$('lights').children].forEach((b,k)=>b.classList.toggle('on',t<0 && t>=-LIGHTS+.33*k));
  }
  const key=order.map(p=>p.i+(p.dnf?'d':p.finish?'f':'')).join();
  if(key!==current.prev) {
    $('positions').innerHTML=rows(order.map(p=>p.i),i=>{
      const p=order.find(v=>v.i===i);
      return p.dnf?'Сход':p.finish?'Финиш':i===round.config.pilot?'Вы':'';
    });
    current.prev=key;
  }
  if(!replay)text('lap',t>=DRIVE?'ФИНИШ':'КРУГ 1 / 1');
  text('clock',Math.max(0,Math.min(t,DRIVE)).toFixed(2).replace('.',','));
  const drive=current.transmission(t,me);
  dash.update(play.plan,order,me,drive);
  const event=play.plan.impact, d=t-event?.at;
  const shot=event && !play.close && d>-.34 && d<2.2;
  show('cinema',shot);
  if(shot) {
    const driver=current.cars[event.victim].number;
    text('incident',d<.26?'Контакт':(event.type==='spin'?'Разворот':'Вылет с трассы')+'  ·  №'+driver);
    $('cinema').style.setProperty('--flash',Math.max(0,1-Math.abs(d-.035)*10)*.24);
    if(![event.victim,event.attacker].includes(me.i) || d>.14) show('marker',false);
  }
  show('lost',!replay&&!watching&&lost);
  sound.play(drive,t,TRACKS[round.config.weather].wet,me,d);
  anim=requestAnimationFrame(tick);
}
async function end() {
  if(current.settling || !['replay','race'].includes(mode))return;
  current.settling=true;
  cancelAnimationFrame(anim);sound.stop();
  if(!current.replay) {
    const id=current.round.id;
    try {
      wallet=await db.change(w=>settle(w,id));
    }catch{
      current.settling=false;
      warn('Не удалось записать итог. Повторяем расчёт…');
      setTimeout(end,1500);return;
    }
    if(wallet.last?.id!==id){screen('setup');return}
    current.round=wallet.last;
  }
  const {round:r,play:{plan}}=current, {pilot,goal,weather,car}=r.config;
  const rank=r.order.indexOf(pilot);
  text('winnerName','№'+current.cars[r.order[0]].number+' '+PILOTS[r.order[0]].name);
  screen('result');
  text('resultLabel','№'+car.number+' · '+PILOTS[pilot].name+' · '+TRACKS[weather].label);
  text('verdict',r.stake?signed(r.net)+' кр.':r.correct?'Прогноз сбылся':'Прогноз не сбылся');
  $('verdict').style.color=r.correct?'var(--lime)':'#ffffff';
  text('place',GOALS[goal]+' · '+(rank<0?'Сход':(rank+1)+'-е место')+(r.stake?'':' · Без ставки'));
  const all=[...r.order,...[0,1,2].filter(i=>!r.order.includes(i))];
  $('ranking').innerHTML=rows(all,i=>plan.cars[i].finish===null?'Сход':plan.cars[i].finish.toFixed(3).replace('.',',')+' с');
  $('receipt').innerHTML=(r.stake?'<div>Ставка <b>'+money(r.stake*100)+' кр.</b></div><div>Выплата ×'+money(r.odds100)+' <b>'+money(r.payout)+' кр.</b></div>':'')+'<div>Баланс <b>'+money(wallet.balance)+' кр.</b></div>';
  $('replay').querySelector('span').textContent=plan.lead && plan.lead<=.1?'Фотофиниш · замедленный повтор':'Повтор гонки';
  podium();
}

async function boot(){
  try {
    const [surfaces,plants]=await Promise.all([loadSurfaces(),loadVegetation(),loadConcept(),loadCoupes(),loadDrivers(),loadGT(),loadLighting()]);
    bind();show('debug',debug);
    view=stage($('scene'),surfaces,plants);
    if(wallet.pending) {
      ({weather,pilot,goal,car}=wallet.pending.config);begin(wallet.pending);
    } else screen('setup');
    show('loading',false);
    if(debug)window.sprint={get current(){return current},get wallet(){return wallet},view};
  } catch(error) {
    text('loading','Не удалось открыть 3D-сцену. Проверьте WebGL 2.');
    console.error(error);
  }
}
boot();
