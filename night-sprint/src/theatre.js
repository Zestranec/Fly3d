import {icon} from './art.js';
import {PILOTS,TRACKS} from './model.js';
import {playback} from './replay.js';
import {clamp} from './physics.js';
import {gearbox} from './transmission.js';

const $=id=>document.getElementById(id);
export function theatre(sound,warn){
  const panel=$('theatre'),seek=$('seekFilm'),area=$('orbitArea'),play=$('playFilm');
  const fingers=new Map();
  for(const [i,p] of PILOTS.entries())$('filmDriver').add(new Option(p.name,i));
  let view,movie,rig,drives,subject,leave,now,prev,raf,idle,expanded=false;
  const reveal=()=>{
    clearTimeout(idle);
    panel.classList.remove('clean');
    if(!rig.paused)idle=setTimeout(()=>{
      if(!panel.querySelector(':focus-visible')&&!fingers.size)panel.classList.add('clean');
    },2600);
  };
  function render(dt=0){
    const {plan}=movie,{order,t}=movie.sample(now);
    subject=view.race(plan,order,t,dt,!dt,false,rig);
    const followed=order.find(p=>p.i===subject.id);
    if(!rig.paused&&sound.enabled){
      const drive=drives[subject.id]??=gearbox(plan,subject.id);
      sound.play(drive(t,followed),t,TRACKS[plan.config.weather].wet,followed,t-plan.impact?.at);
    }
    seek.value=now;
    seek.style.setProperty('--pos',100*now/movie.length+'%');
    $('filmTime').textContent=now.toFixed(1).padStart(4,'0').replace('.',',');
  }
  function frame(ms){
    const dt=prev===null?0:Math.min(.1,(ms-prev)/1000);
    prev=ms;
    now=Math.min(movie.length,now+dt*rig.speed);
    if(now>=movie.length)setPause(true);
    else {render(dt);raf=requestAnimationFrame(frame)}
  }
  function setPause(pause){
    cancelAnimationFrame(raf);
    rig.paused=pause;
    play.innerHTML=icon(pause?(now===movie.length?'replay':'play'):'pause');
    play.setAttribute('aria-label',pause?(now===movie.length?'Сначала':'Продолжить'):'Пауза');
    if(pause){sound.stop();render()}
    else {
      if(now>=movie.length)now=0;
      prev=null;raf=requestAnimationFrame(frame);
    }
    reveal();
  }
  const scrub=value=>{now=clamp(value,0,movie.length);setPause(true)};
  play.onclick=()=>setPause(!rig.paused);
  seek.oninput=()=>scrub(seek.valueAsNumber);
  $('rateFilm').onclick=()=>{
    rig.speed=rig.speed===1?.5:rig.speed===.5?.25:1;
    $('rateFilm').textContent=String(rig.speed).replace('.',',')+'×';
    reveal();
  };
  $('shot').onchange=()=>{rig.style=$('shot').value;render();reveal()};
  $('filmDriver').onchange=()=>{
    rig.driver=+$('filmDriver').value;
    if(rig.style==='auto')rig.style=$('shot').value='chase';
    render();reveal();
  };
  $('exitFilm').onclick=()=>{
    cancelAnimationFrame(raf);clearTimeout(idle);fingers.clear();sound.stop();
    if(expanded&&document.fullscreenElement)document.exitFullscreen().catch(()=>{});
    expanded=false;
    panel.hidden=true;document.body.classList.remove('projecting');
    leave();
  };
  $('expandFilm').hidden=!document.fullscreenEnabled||!!document.fullscreenElement;
  $('expandFilm').onclick=async()=>{
    try{
      if(document.fullscreenElement)await document.exitFullscreen();
      else {await document.documentElement.requestFullscreen();expanded=true}
    }catch{warn('Полноэкранный режим недоступен')}
  };
  $('saveFrame').onclick=()=>{
    // Copy immediately after drawing, before WebGL releases the back buffer.
    rig.saving=true;
    try{render()}finally{rig.saving=false}
    const name='Apex-Sprint-'+movie.plan.config.weather+'-'+Math.round(now*1000)+'.jpg';
    $('scene').toBlob(file=>{
      if(!file){warn('Не удалось сохранить кадр');return}
      const link=document.createElement('a');
      link.href=URL.createObjectURL(file);link.download=name;
      link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
    },'image/jpeg',.97);
  };
  function orbit(scale,dx=0,dy=0){
    if(rig.style!=='orbit'&&subject){
      // Take over the current shot, including its subject after an incident.
      rig.driver=subject.id;$('filmDriver').value=subject.id;
      rig.angle=subject.angle;rig.lift=subject.lift;rig.radius=subject.focus;
    }
    rig.style=$('shot').value='orbit';
    rig.angle-=dx*5/innerWidth;
    rig.lift=clamp(rig.lift+dy*3/innerHeight,-.04,1.48);
    rig.radius=clamp(rig.radius*scale,4.35,16);
    if(rig.paused)render();
  }
  area.onpointerdown=e=>{
    area.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId,e);
  };
  area.onlostpointercapture=e=>{fingers.delete(e.pointerId);reveal()};
  area.onpointermove=e=>{
    const a=fingers.get(e.pointerId);
    if(!a)return;
    const b=[...fingers.values()].find(p=>p!==a);
    const dist=p=>Math.max(1,Math.hypot(p.clientX-b.clientX,p.clientY-b.clientY));
    if(b)orbit(dist(a)/dist(e));
    else orbit(1,e.clientX-a.clientX,e.clientY-a.clientY);
    fingers.set(e.pointerId,e);
  };
  area.onwheel=e=>{e.preventDefault();orbit(Math.exp(e.deltaY*.001));reveal()};
  panel.onpointermove=panel.onpointerdown=panel.onfocusin=reveal;
  addEventListener('keydown',e=>{
    if(panel.hidden)return;
    reveal();
    if(e.key==='Escape')$('exitFilm').click();
    if(e.target.tagName==='SELECT')return;
    if(e.code==='Space'){e.preventDefault();if(!e.repeat)play.click()}
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
      e.preventDefault();scrub(now+(e.key==='ArrowRight'?1:-1)*(e.shiftKey?1/60:.5));
    }
  });
  document.addEventListener('visibilitychange',()=>{
    if(!panel.hidden&&document.hidden)setPause(true);
  });
  addEventListener('resize',()=>{if(!panel.hidden&&rig.paused)render()});
  return (stage,round,kits,replay,exit)=>{
    view=stage;leave=exit;now=0;
    movie=playback(round);drives=[];subject=null;
    rig={driver:round.config.pilot,style:'auto',angle:Math.PI+.69,lift:.25,radius:7,speed:1};
    $('filmName').textContent=(replay?'Киноповтор':'Кинозаезд')+' · '+TRACKS[round.config.weather].label;
    $('shot').value='auto';$('filmDriver').value=rig.driver;$('rateFilm').textContent='1×';
    seek.max=movie.length;
    view.prepare(movie.plan,kits);
    panel.hidden=false;document.body.classList.add('projecting');
    setPause(false);
  };
}
