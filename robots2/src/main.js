import {createStage} from './stage.js';
import {ROSTER,roll} from './roster.js';
import {HZ,simulate} from './combat.js';
import {direct,advance,shotAt,ramp} from './director.js';
import {fresh,canPlay,quote,begin,settle,topUp} from './ledger.js';
import {HAZARDS} from './hazards.js';
import {WEAPON,WHEELS,PLATES,partCount} from './damage.js';
import {Sound} from './sound.js';

const $=id=>document.getElementById(id);
const show=(id,yes)=>$(id).hidden=!yes;
const set=(id,txt)=>{if($(id).textContent!==txt)$(id).textContent=txt};
const credits=cents=>(cents/100).toLocaleString('ru-RU',{minimumFractionDigits:cents%100?2:0,maximumFractionDigits:2});
const factor=value=>'×'+(value/100).toFixed(2).replace('.',',');
const sound=new Sound();
const storage='ironclash.ii.v1';
const practice=new URLSearchParams(location.search).has('test');
function store(){return practice?sessionStorage:localStorage}
function load(){
  try{
    const data=JSON.parse(store().getItem(storage));
    if(data&&Number.isSafeInteger(data.balance)&&data.balance>=0&&Array.isArray(data.history))return data;
  }catch{}
  return fresh();
}
function save(next){
  wallet=next;
  try{store().setItem(storage,JSON.stringify(next))}catch{}
  set('balance',credits(wallet.balance));
}
let wallet=load(),left=0,right=1,mode='select',stage;
let fight,round,time=0,speed=1,replay=false,last=0,eventIndex=0,aftermath=0;
const weapons={
  axe:'M4 20 17 3M5 5l4-3 11 8 1 7c-5 0-9-3-11-7z',
  arc:'M14 2 4 14h7l-1 8 10-13h-7z',
  saw:'m10 4 4-2 2 4 5 1-1 5 2 4-5 1-2 5-4-2-5 1v-5l-4-3 3-4V5ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  fire:'M12 22c-7 0-10-8-4-14 0 3 1 4 2 4 3-5 2-8 1-10 11 6 13 20 1 20Z',
  ram:'M3 5l7 7-7 7m9-14 7 7-7 7',
  drill:'M2 14 22 2 10 22Zm5-3 6 6m-2-9 5 5',
  hammer:'M4 20 15 9M6 8l6-6 10 10-6 6z',
  ice:'M12 2v20M3 7l18 10M3 17 21 7M9 4l3 3 3-3M9 20l3-3 3 3',
  claw:'M9 22v-5C4 15 1 9 6 3l2 7 4 2 4-2 2-7c5 6 2 12-3 14v5',
  gun:'M2 20 7 15m3 2-3-3L17 4l3 3Zm2-1 4 4M4 10l4 4',
};
function ability(id,b){
  $(id).innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+weapons[b.id]+'"/></svg>'+b.weapon;
}
const thumbs=ROSTER.map(b=>{
  const btn=document.createElement('button');btn.className='bot';
  btn.style.setProperty('--glint','#'+b.color.toString(16).padStart(6,'0')+'42');
  btn.innerHTML='<canvas aria-hidden="true"></canvas><span>'+b.name+'</span>';
  btn.title=b.weapon+'. '+b.desc;
  btn.onclick=()=>{
    if(mode!=='select')return;
    if(right===b.index)right=left;
    left=b.index;
    choose();
  };
  $('roster').append(btn);return btn.firstChild;
});
const presets=[...document.querySelectorAll('.quick button')];
const stake=()=>Number($('stake').value);
const limit=()=>Math.min(10000,Math.floor(wallet.balance/100));
function displayPrice(){
  const price=quote(left,right),amount=stake();
  const valid=canPlay(wallet,amount),empty=wallet.balance<100;
  set('odds',factor(price));
  set('prize',valid?credits(amount*price):'—');
  $('play').disabled=!valid&&!empty;
  $('play').querySelector('span').textContent=empty?'Пополнить':valid?'В бой':amount>limit()?'Лимит '+limit():'Ставка от 1';
  $('play').querySelector('svg').style.display=valid?'':'none';
  $('minus').disabled=amount<=1||empty;$('plus').disabled=amount>=limit();
  for(const b of presets){
    b.setAttribute('aria-pressed',+b.dataset.value===amount);
    b.disabled=+b.dataset.value>limit();
  }
}
function amount(v){
  $('stake').value=Math.max(1,Math.min(v,limit()));displayPrice();
}
function changeMode(next){
  mode=next;
  $('game').dataset.mode=next;
  for(const id of ['match','pick','betting'])show(id,next==='select');
  show('hud',next!=='select');show('watch',next==='fight');show('result',next==='result');
  show('shout',false);
}
function choose(){
  stage.select([left,right],performance.now()*.001);
  set('myName',ROSTER[left].name);set('theirName',ROSTER[right].name);
  ability('mySkill',ROSTER[left]);ability('theirSkill',ROSTER[right]);
  thumbs.forEach((canvas,i)=>{
    canvas.parentNode.setAttribute('aria-pressed',i===left);
    canvas.parentNode.classList.toggle('opponent',i===right);
  });
  displayPrice();
}
function shuffle(){
  const possible=ROSTER.filter(b=>b.index!==left&&b.index!==right);
  right=possible[roll()%possible.length].index;choose();
}
function selection(){
  changeMode('select');amount(stake()||50);choose();
}
$('shuffle').onclick=shuffle;
$('stake').oninput=()=>{
  $('stake').value=$('stake').value.replace(/[^0-9]/g,'').slice(0,5);
  displayPrice();
};
$('stake').onfocus=()=>$('stake').select();
$('stake').onkeydown=e=>{if(e.key==='Enter')$('stake').blur()};
$('minus').onclick=()=>amount(stake()-5);
$('plus').onclick=()=>amount(stake()+5);
presets.forEach(b=>b.onclick=()=>amount(+b.dataset.value));
document.addEventListener('click',event=>{
  if(event.target.closest('button:not(#audio):not(#play)')){
    sound.unlock();sound.play('click');
  }
});
$('audio').onclick=()=>{
  sound.toggle();$('audio').setAttribute('aria-pressed',sound.enabled);
  $('audio').querySelector('use').setAttribute('href',sound.enabled?'#speaker':'#quiet');
};

function pause(value){
  stage.view.paused=value;
  $('pause').setAttribute('aria-label',value?'Продолжить':'Пауза');
  $('pause').querySelector('path').setAttribute('d',value?'M6 4v16l13-8z':'M8 5v14M16 5v14');
  last=performance.now();
}
const pointers=new Map();
function camera(cinema){
  pointers.clear();
  Object.assign(stage.view,{orbit:0,tilt:0,zoom:1,cinema,focus:-1,auto:true,lastShot:null});
  $('game').dataset.cinema=cinema;
  show('film',cinema);show('ticket',!cinema);show('hint',cinema);
  set('target','Авто');set('skipText',cinema?'Итог':'Пропустить');
  $('live').classList.remove('slow');
  pause(false);
}
function start(ticket,isReplay=false){
  round=ticket;replay=isReplay;
  left=round.left;right=round.right;
  fight=simulate(left,right,ticket.seed,true,!!ticket.hazards,!!ticket.destruction);
  stage.view.plan=direct(fight);
  stage.select([left,right],-10);
  time=-.66;speed=1;eventIndex=0;last=performance.now();
  changeMode('fight');
  camera(replay);
  $('seek').max=fight.end+1.395;
  $('marks').replaceChildren(...stage.view.plan.highlights.map(s=>{
    const mark=document.createElement('i');
    mark.style.left=(100*s.hit.t/Number($('seek').max))+'%';
    return mark;
  }));
  if(matchMedia('(pointer:coarse)').matches)set('hint','Проведите для поворота · Сведите пальцы для отдаления');
  set('name0',ROSTER[left].name);set('name1',ROSTER[right].name);
  set('speed','×1');
  set('ticket',replay?'Повтор без ставки':'Ставка '+credits(round.stake*100)+'  ·  '+factor(round.odds));
  sound.play('start');updateHUD();
}
const shoveCalls={floorSaw:'На пилу!',jet:'В огонь!',press:'Под молот!'};
const failure={wheel:'Минус колесо',armor:'Борт пробит',weapon:'Оружие выбито'};
const systems=[
  [WHEELS,'Потеря колеса снижает скорость и ухудшает поворот','M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M18 12a6 6 0 1 1-12 0 6 6 0 1 1 12 0M12 6v6l5 3m-5-3-5 3'],
  [PLATES,'Без бронепластины борт получает больше урона','M12 2 3 6v5c0 5 4 9 9 11 5-2 9-6 9-11V6L12 2Zm2 1-5 9h6l-4 9'],
  [WEAPON,'Оружие сломано, робот бьёт корпусом','M6 4h12l3 4v3h-8l-1 3-2-3H3V8Zm4 12 3 1-1 5H9Z']
];
function damageHUD(i,mask){
  const el=$('damage'+i);
  if(el.dataset.mask===String(mask))return;
  el.dataset.mask=mask;
  el.innerHTML=systems.map(([bits,title,path])=>{
    const n=partCount(bits&mask);
    if(!n)return '';
    return '<span title="'+title+'" aria-label="'+title+'"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+path+'"/></svg>'+(n>1?'×'+n:'')+'</span>';
  }).join('');
}
function updateHUD(){
  const shot=stage.view.auto&&shotAt(stage.view.plan,time);
  const slow=speed===1&&ramp(shot,time)>.55;
  $('live').classList.toggle('slow',slow);
  set('live',slow?'Слоумо':round.showcase?'Кинобой':replay?'Повтор':'В бою');
  if(replay){
    $('seek').value=Math.max(0,time);
    if(time>2.65||shot?.hit)show('hint',false);
  }
  const frames=fight.frames;
  const current=frames[Math.max(0,Math.floor(time*HZ))]||frames.at(-1);
  for(const i of [0,1]){
    damageHUD(i,current[i].lost);
    const broken=fight.events.findLast(e=>e.side===i&&e.type==='break'&&e.t<=time&&e.t>time-1.17);
    const air=fight.events.findLast(e=>e.side===i&&e.type==='flip'&&e.t<=time&&e.t+e.duration>=time);
    const hit=fight.events.findLast(e=>e.side===i&&e.type==='hit'&&e.trap!=null&&e.t<=time&&e.t>time-1);
    const shove=fight.events.findLast(e=>e.side===i&&e.type==='shove'&&e.t<=time&&e.t>time-.6);
    const bash=(current[i].lost&WEAPON)&&fight.events.findLast(e=>e.side===i&&e.kind==='bash'&&e.type==='attack'&&e.t<=time&&e.t>time-.6);
    const status=broken&&current[i].hp?failure[broken.kind]:hit?HAZARDS[hit.trap].name+' −'+hit.amount:current[i].hp===0?''
      :shove?shoveCalls[HAZARDS[shove.trap].kind]:bash?'Таран':air?'Переворот'
      :current[i].shock?'Оглушение':current[i].ice?'Заморозка':current[i].boost?'Рывок':'';
    set('status'+i,status);
    $('status'+i).classList.toggle('danger',!!hit||!!broken);
    set('hp'+i,String(current[i].hp));
    $('bar'+i).style.transform='scaleX('+current[i].hp/100+')';
  }
  set('timer','00:'+String(Math.floor(Math.max(0,Math.min(time,fight.end)))).padStart(2,'0'));
  show('shout',!replay&&(time<.12||time>=fight.end+.88));
  set('shout',time<.12?'Бой!':'Нокаут');
}
function finish(){
  if(mode!=='fight')return;
  time=fight.end+1.4;aftermath=0;
  if(!replay)save(settle(wallet,round.serial,fight.winner));
  updateHUD();changeMode('result');camera(false);
  const won=fight.winner===0;
  const ko=fight.events.findLast(e=>e.type==='hit'&&e.ko);
  set('live',round.showcase?'Кинобой':replay?'Повтор':'Нокаут');
  set('status0','');set('status1','');
  if(ko?.trap!=null){
    set('status'+ko.side,'Нокаут · '+HAZARDS[ko.trap].name);
    $('status'+ko.side).classList.add('danger');
  }
  $('result').classList.toggle('won',won);
  set('outcome',(replay?'Повтор  ·  ':'')+(won?'Ваша победа':'Победа соперника'));
  set('winner',ROSTER[won?left:right].name);
  if(round.showcase){
    set('outcome','Победитель');set('payment','Показательный бой без ставки');return;
  }
  $('payment').innerHTML=won?'Выплата <b>'+credits(round.odds*round.stake)+'</b>  ·  Прибыль <b>+'+credits((round.odds-100)*round.stake)+'</b>':
    'Результат <b>−'+credits(round.stake*100)+'</b>';
}
$('play').onclick=()=>{
  if(!stage||mode!=='select')return;
  sound.unlock();
  if(wallet.balance<100){save(topUp(wallet));amount(50);return}
  if(!canPlay(wallet,stake()))return;
  save(begin(wallet,left,right,stake(),roll()));
  start(wallet.pending);
};
$('cinema').onclick=()=>{
  if(!stage||mode!=='select')return;
  sound.unlock();
  start({left,right,seed:roll(),hazards:true,destruction:true,showcase:true},true);
};
$('skip').onclick=finish;
$('again').onclick=()=>{if(mode==='result')start(round,true)};
$('next').onclick=()=>{if(mode==='result')selection()};
$('speed').onclick=()=>{
  const rates=replay?[1,.5,.25,2]:[1,2];
  speed=rates[(rates.indexOf(speed)+1)%rates.length];
  set('speed','×'+String(speed).replace('.',','));
  updateHUD();
};
$('pause').onclick=()=>pause(!stage.view.paused);
$('seek').oninput=()=>{
  pause(true);time=+$('seek').value;
  eventIndex=fight.events.findIndex(e=>e.t>time);
  if(eventIndex<0)eventIndex=fight.events.length;
  updateHUD();
};
$('focus').onclick=()=>{
  const view=stage.view;
  const auto=!view.auto&&view.focus===-1;
  view.focus=view.auto?0:view.focus===0?1:-1;
  Object.assign(view,{auto,zoom:1,tilt:0,orbit:0,lastShot:null});
  set('target',auto?'Авто':view.focus<0?'Оба':ROSTER[view.focus?right:left].name);
  updateHUD();
};
function manual(){
  if(!stage.view.auto)return;
  stage.view.auto=false;set('target','Оба');updateHUD();
}
const screen=$('scene'),distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const zoom=ratio=>{stage.view.zoom=Math.max(.56,Math.min(1.65,stage.view.zoom*ratio))};
screen.onpointerdown=e=>{
  if(!stage?.view.cinema)return;
  screen.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  show('hint',false);
};
screen.onpointermove=e=>{
  const p=pointers.get(e.pointerId);
  if(!p)return;
  manual();
  const next={x:e.clientX,y:e.clientY},view=stage.view;
  if(pointers.size===2){
    const other=[...pointers.values()].find(q=>p!==q);
    zoom(Math.max(8,distance(p,other))/Math.max(8,distance(next,other)));
  }else{
    view.orbit+=(p.x-next.x)*5/screen.clientWidth;
    view.tilt=Math.max(-.55,Math.min(1.08,view.tilt+(next.y-p.y)*2/screen.clientHeight));
  }
  pointers.set(e.pointerId,next);
};
screen.onlostpointercapture=e=>pointers.delete(e.pointerId);
screen.addEventListener('wheel',e=>{
  if(!stage?.view.cinema)return;
  e.preventDefault();manual();zoom(Math.exp(e.deltaY*.0011));
},{passive:false});

function tick(ms){
  const dt=Math.max(0,Math.min(.11,(ms-last)/1000));
  last=ms;
  if(!$('modal').open&&!document.hidden){
    if(mode==='fight'&&!stage.view.paused){
      time=advance(fight,stage.view.plan,time,dt,stage.view.auto,speed);
      while(eventIndex<fight.events.length&&fight.events[eventIndex].t<=time){
        const e=fight.events[eventIndex++];sound.play(e.type==='hit'&&e.ko?'ko':e.type,e.kind);
      }
      if(time>=fight.end+1.4)finish();else updateHUD();
    }
    if(mode==='result')aftermath+=dt;
    stage.draw(ms*.001,mode==='select'?null:fight,time,mode==='result'?aftermath:0);
  }
  requestAnimationFrame(tick);
}
function dialog(title,html){
  set('heading',title);$('content').innerHTML=html;$('modal').showModal();$('modal').scrollTop=0;
}
$('dismiss').onclick=()=>$('modal').close();
$('modal').onclick=e=>{
  if(e.target!==$('modal'))return;
  const r=e.target.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)e.target.close();
};
$('rules').onclick=()=>dialog('Правила боя',
  '<p><b>Кинобой</b> запускает бой выбранной пары без ставки. Перематывайте, замедляйте и останавливайте бой. Для поворота камеры тяните по арене. Масштаб меняется колесом мыши или жестом двумя пальцами. В режиме «Авто» камера выбирает ракурсы и на скорости ×1 замедляет лучшие моменты. Они отмечены ромбами на шкале. Кнопка камеры переключает слежение за каждым роботом, общий план и «Авто». При повороте камеры автоматический монтаж отключается. Эти же функции доступны в киноповторе.</p>'+
  '<p><b>1. Выберите робота.</b> На старте ваш боец слева. Во время боя его отмечают красная стрелка и кольцо. Кнопка со стрелками меняет соперника. Чтобы поменяться с ним местами, нажмите на его карточку.</p>'+
  '<p><b>2. Укажите ставку.</b> Можно ввести от 1 до 10 000 целых кредитов в пределах баланса. Коэффициент зависит от пары и рассчитан по пробным боям. Сумма «При победе» уже включает ставку.</p>'+
  '<p><b>3. Нажмите «В бой».</b> У каждого робота 100 единиц брони. Роботы сражаются сами. Первый, кто потеряет всю броню, проигрывает. Сильный удар может подбросить робота. Пока он кувыркается, он не может атаковать. После 17 секунд на таймере основные удары наносят двойной урон.</p>'+
  '<p><b>4. Следите за поломками.</b> Каждое потерянное колесо снижает скорость привода на 17% и замедляет поворот. Робота тянет в сторону повреждения. Без бронепластины он получает на 25% больше урона от атак в открытый борт и на 8% больше с другой стороны. Сломав оружие, робот атакует корпусом с разгона. Значки под шкалой показывают, что потеряно до конца боя.</p>'+
  '<p><b>5. Следите за ловушками.</b> Роботы стараются вытолкнуть соперника к жёлтой метке. Она загорается перед ударом. Пила выскакивает из пола и снимает 7 единиц брони. Огонь наносит 5 урона каждые 0,45 секунды, пока робот в пламени. Молот у борта снимает 12 и отбрасывает робота в центр. В ловушку может попасть и сам атакующий.</p>'+
  '<p><b>6. Получите результат.</b> Если ваш боец победил, вы получаете ставку, умноженную на коэффициент. При поражении вы теряете ставку. Ускорение и пропуск не меняют исход. Повтор бесплатный.</p>'+
  '<p>Демо-режим с виртуальными кредитами. Если на балансе останется меньше одного кредита, можно бесплатно добавить ещё 1 000.</p>');
$('guide').onclick=()=>dialog('Способности',ROSTER.map((b,i)=>
  '<div class="entry"><img src="'+thumbs[i].toDataURL()+'" alt=""><div class="spec"><b>'+b.name+' · '+b.weapon+'</b><br>'+b.desc+'</div></div>').join(''));
$('history').onclick=()=>dialog('История боёв',wallet.history.map(e=>
  '<div class="entry"><div><b>'+ROSTER[e.left].name+' — '+ROSTER[e.right].name+'</b><small>Бой №'+Number(e.serial)+' · Ставка '+credits(e.stake*100)+' · '+factor(e.odds)+'</small></div><em class="'+(e.payout?'win':'')+'">'+
  (e.payout?'+':'−')+credits(Math.abs(e.payout-e.stake*100))+'</em></div>').join('')||'<p>Здесь появятся результаты последних 20 боёв.</p>');

async function boot(){
try{
  stage=await createStage($('scene'),$('effects'),thumbs);
  show('loading',false);
  set('balance',credits(wallet.balance));
  if(wallet.pending){$('stake').value=wallet.pending.stake;start(wallet.pending)}
  else selection();
  requestAnimationFrame(tick);
}catch(error){
  set('loading','Не удалось открыть арену. Нужен браузер с поддержкой WebGL 2.');
  show('loading',true);$('play').disabled=true;console.error(error);
}

}
boot();
