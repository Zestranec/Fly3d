import * as T from 'three';
import {RoomEnvironment} from '../../vendor/addons/environments/RoomEnvironment.js';
import {debris} from './debris.js';
import {robot} from './robot.js';
import {arena} from './arena.js';
import {machines} from './machines.js';
import {ROSTER,random} from './roster.js';
import {texture,mesh,attach} from './parts.js';
import {HZ} from './combat.js';
import {SCALE,BASE_START} from './hazards.js';
import {WEAPON,partCount,flank} from './damage.js';
import {wreckage} from './wreckage.js';

const clamp=x=>Math.max(0,Math.min(x,1));
const mix=(a,b,t)=>a+(b-a)*t;
const ease=x=>{x=clamp(x);return x*x*(3-2*x)};
const up=new T.Vector3(0,1,0);

export function createStage(canvas,overlay,thumbnails){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance'});
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(26,1,.075,58);
  const pmrem=new T.PMREMGenerator(renderer),room=new RoomEnvironment();
  scene.environment=pmrem.fromScene(room,.04).texture;
  room.dispose();pmrem.dispose();
  scene.environmentIntensity=1.14;
  scene.add(new T.HemisphereLight(0xe0efff,0x574b67,1.18));
  attach(scene,new T.DirectionalLight(0xffefd9,2.24),4,7,5);
  attach(scene,new T.DirectionalLight(0xb9d8ff,3.8),-2,4,-4);
  const models=ROSTER.map(robot);
  renderer.setSize(312,192,false);camera.aspect=312/192;camera.updateProjectionMatrix();
  for(let i=0;i<models.length;i++){
    const {root,animate}=models[i];
    scene.add(root);
    root.rotation.y=-.83;
    const h=[1.29,1.29,1,.98,.85,.82,1.29,1,1,1][i];
    camera.position.set(0,h+1.93,h>1.2?6.55:i===8||i===5?6.33:5.68);
    camera.lookAt(i===5||i===8?.35:.16,h,0);animate(0);
    renderer.render(scene,camera);
    const thumb=thumbnails[i];
    thumb.width=312;thumb.height=192;
    thumb.getContext('2d').drawImage(canvas,0,0);
    scene.remove(root);
  }
  scene.background=new T.Color(0x060713);
  scene.fog=new T.FogExp2(0x0b1021,.034);
  const walls=arena(scene),fragments=debris(scene),traps=machines(scene);
  const shadow=texture(128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64);
    g.addColorStop(0,'#000');g.addColorStop(.57,'#000f');g.addColorStop(.81,'#0008');g.addColorStop(1,'#0000');
    c.fillStyle=g;c.fillRect(0,0,128,128);
  });
  const loose=wreckage(scene,models,shadow);
  const units=[-1,1].map(s=>{
    const shade=mesh(scene,new T.PlaneGeometry(3.9,3.6),new T.MeshBasicMaterial({map:shadow,transparent:true,depthWrite:false}));
    shade.rotation.order='YXZ';shade.rotation.x=-Math.PI/2;
    const light=attach(scene,new T.PointLight(s<0?0xff2205:0x007dff,26,6.6),s*3,1.6,-2);
    const flash=attach(scene,new T.PointLight(0xffb935,0,4.2));
    const ring=mesh(scene,new T.RingGeometry(1.405,1.46,64),new T.MeshBasicMaterial({
      color:s<0?0xff4821:0x28baff,transparent:true,opacity:.88,depthWrite:false
    }));
    ring.rotation.x=-Math.PI/2;
    return {shade,light,flash,ring};
  });
  const ctx=overlay.getContext('2d');
  let w,h,pixel;
  let pair=[],changed=[-100,-100];
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  function fit(){
    w=canvas.clientWidth;h=canvas.clientHeight;
    pixel=Math.min(window.devicePixelRatio,1.7,Math.sqrt(2300000/(w*h)));
    renderer.setPixelRatio(pixel);renderer.setSize(w,h,false);
    overlay.width=w*pixel;overlay.height=h*pixel;ctx.setTransform(pixel,0,0,pixel,0,0);
  }
  function select(ids,now){
    ids.forEach((v,i)=>{if(pair[i]!==v)changed[i]=now});
    pair.forEach(v=>scene.remove(models[v].root));pair=ids;
    pair.forEach(v=>scene.add(models[v].root));
  }
  const pos=new T.Vector3(),pivot=new T.Vector3();
  function project(v){
    pos.copy(v).project(camera);
    return [(pos.x+1)*w/2,(1-pos.y)*h/2];
  }
  function point(index,...xyz){return project(models[pair[index]].root.localToWorld(new T.Vector3(...xyz)))}
  function draw(now,fight=null,time=0){
    if(w!==canvas.clientWidth||h!==canvas.clientHeight)fit();
    const idx=time*HZ,k=Math.floor(idx),fract=idx-k;
    const active=!!fight;
    const events=fight?fight.events.filter(e=>e.t<=time&&e.t>=time-1.6):[];
    const impacts=events.filter(e=>e.type==='hit');
    const end=fight?time-fight.end:-1;
    const wide=fight?.destruction;
    const intro=active?ease((time+.69)/(wide?.82:1.31)):0;
    const reveal=wide?1-ease((time-.04)/1.58):0;
    const opening=wide?ease((time+.66)/.66):0;
    loose(pair,fight,time);
    const f=fight?fight.frames[Math.max(0,k)]:null;
    const u=fight?fight.frames[Math.max(0,k+1)]||f:null;
    const aspect=w/h,scale=Math.min(w/12.55,h/4.86);
    const motion=now*(reduced?0:1);
    const xyz=pair.map((v,i)=>{
      const bot=models[v],{root}=bot,dir=i?-1:1;
      const {shade,light,flash,ring}=units[i];
      const hit=impacts.filter(e=>e.side===i).at(-1),d=hit?time-hit.t:10;
      const move=events.filter(e=>e.side===i&&(e.type==='attack'||e.type==='wind'||e.type==='miss')).at(-1);
      const age=move?time-move.t:2;
      const next=fight?.events.find(e=>e.side===i&&e.type==='attack'&&e.t>time&&e.t<time+.135);
      const swing=next?ease(1-(next.t-time)/.135):0;
      const attack=swing||(move?.type==='attack'?clamp(1-age/.53)**2:0);
      const wind=move?.type==='wind'?clamp(age/.14)*clamp((.59-age)/.19):0;
      const dead=f?.[i].hp===0;
      const read=prop=>mix(f[i][prop],u[i][prop],fract);
      const angle=prop=>{
        const start=f[i][prop],delta=u[i][prop]-start;
        return start+fract*Math.atan2(Math.sin(delta),Math.cos(delta));
      };
      const appear=active||reduced?0:1-ease((now-changed[i])/.38);
      const x=active?mix(-dir*BASE_START,read('x'),wide?opening:1):-dir*(BASE_START+.45*appear);
      const z=active?read('z'):0;
      const y=active?read('rise'):0;
      const a=active?read('a'):(i?-Math.PI+.54:-.54)-dir*(.043*Math.sin(motion*.69)+appear*.37);
      const mask=f?.[i].lost||0;
      const drag=partCount(mask&42)-partCount(mask&21);
      const dip=drag*clamp(1-y*2)*(.056+.017*Math.sin(time*29));
      bot.animate(active?time:motion,wind*(1-swing),attack,dead,active?read('travel'):0,active?a-fight.frames[0][i].a:0,mask);
      root.position.set(x,y+.014,z);
      ring.visible=active&&!dead;
      ring.position.set(x,.023,z);
      root.rotation.order='YXZ';root.rotation.y=a+Math.sin(d*24)*clamp(1-d/.27)*.11;
      root.rotation.z=active?angle('pitch')-.065*attack+(f[i].boost?.09:0):0;
      root.rotation.x=active?angle('roll')+dip:.008*Math.cos(motion*2+i);
      // The mesh origin lies on the ground. Rotate around the actual chassis.
      pivot.set(0,-.68,0).applyQuaternion(root.quaternion);
      root.position.add(pivot);root.position.y+=.68;
      shade.position.set(x,.012,z);shade.rotation.y=a;
      shade.material.opacity=Math.max(.31,.95-y*.35);
      light.position.set(x-dir*.71,1.76,z-1.76);light.intensity=active?13:24;
      flash.position.set(x+dir,1.4,z+.88);
      flash.color.set(f?.[i].ice||f?.[i].shock?0x00eeff:0xff6911);
      flash.intensity=dead?6+Math.sin(time*23)*4:clamp(1-d/.29)*31+(f?.[i].ice?5:0);
      return root.position;
    });
    const center=xyz[0].clone().lerp(xyz[1],.5);
    // A centred half-second window steadies the camera when hits reverse motion.
    let sep=0,depth=0,lift=0;
    if(active){
      center.set(0,0,0);
      for(let j=-10;j<=10;j++){
        const [a,b]=fight.frames[Math.min(fight.frames.length-1,Math.max(0,k+j))];
        center.x+=(a.x+b.x)/42;center.z+=(a.z+b.z)/42;
        sep+=Math.hypot(a.x-b.x,a.z-b.z)/21;
        depth+=Math.abs(a.z-b.z)/21;
        lift+=Math.max(a.rise,b.rise)/21;
      }
    }
    const landscape=aspect>1;
    const span=Math.max(12.55,5.08*aspect);
    const previewHeight=span/aspect;
    const follow=Math.max(wide?10.3:9.25,sep+6.05,aspect*((wide?7.68:7.21)+.76*Math.max(0,depth-1.37)+.26*Math.max(0,depth-3.1)+lift*.71));
    const duelWidth=mix(follow,Math.max(22.8,aspect*13.85),reveal);
    const startTilt=.197+.012*Math.sin(motion*.32);
    const overhead=ease((depth/Math.max(1,sep)-.54)*2.3);
    const tilt=mix(startTilt,.652+reveal*.243+.082*Math.sin(time*.7)+.18*ease((1.18-aspect)/.6)
      +.205*overhead*(1-ease((end+.22)/.95))-.113*ease((end+.49)/.72),intro);
    const zoom=mix(previewHeight,duelWidth/aspect*(1-.073*ease((end+.76)/.72)),intro);
    const distance=mix(13.18,13.43+reveal*6.4+.46*Math.max(0,depth-4),intro);
    let yaw=active&&!reduced?.21*Math.sin(time*.67)+.15*Math.sin(time*.36):0;
    // Rotate towards the nearest broadside view so the wreck cannot hide the winner.
    if(end>-.15){
      const [a,b]=fight.frames.at(-1);
      const axis=Math.atan2(a.z-b.z,b.x-a.x);
      const base=reduced?0:.21*Math.sin(fight.end*.67)+.15*Math.sin(fight.end*.36);
      const offset=axis-base;
      const broadside=axis-Math.round(offset/Math.PI)*Math.PI;
      yaw=mix(yaw,broadside,ease((end+.15)/1.52));
    }
    const impact=events.findLast(e=>e.type==='hit'||e.type==='land'&&e.heavy||e.type==='wall');
    const shock=impact&&!reduced?clamp(1-(time-impact.t)/.254)*(impact.ko?.24:impact.type==='wall'?.071:.123):0;
    const shift=Math.min(.151*previewHeight,1.57);
    const pullUp=ease((end-.49)/.91)*(landscape?.68:0);
    const target=new T.Vector3(center.x*intro+shock*Math.sin(time*92),
      mix(1.11+shift,landscape?1.19-pullUp+lift*.51:1.08+lift*.36,intro)+shock*Math.cos(time*88),center.z*intro);
    // With a longer run-up, perspective magnifies the nearer chassis.
    // Nudge the focus towards it to keep its wheels in frame.
    const lead=Math.min(1.39,depth*depth*Math.cos(tilt)/(4*distance))*intro*(1-ease((end+.15)/1.52));
    target.x+=lead*Math.sin(yaw);
    target.z+=lead*Math.cos(yaw);
    camera.position.set(0,distance*Math.sin(tilt),distance*Math.cos(tilt)).applyAxisAngle(up,yaw*intro).add(target);
    camera.aspect=aspect;camera.fov=2*Math.atan(zoom/(distance*2))*180/Math.PI;
    camera.lookAt(target);camera.updateProjectionMatrix();
    fragments(pair,fight,time);
    traps(fight,time,camera,opening);
    walls(camera,mix(1,SCALE,opening));renderer.render(scene,camera);
    ctx.clearRect(0,0,w,h);
    effects({ctx,w,h,scale:active?w/duelWidth:scale,point,events,f,pair,time,now:motion,active});
  }
  return {draw,select};
}

function effects({ctx:c,w,h,scale:s,point,events,f,pair,time,now,active}){
  const r=random((now*22)|0);
  const gradient=(x,y,radius,color,opacity)=>{
    const g=c.createRadialGradient(x,y,0,x,y,radius);
    g.addColorStop(0,color);g.addColorStop(1,color+'00');
    c.globalAlpha=clamp(opacity);c.fillStyle=g;
    c.fillRect(x-radius,y-radius,2*radius,2*radius);c.globalAlpha=1;
  };
  const arc=(a,b,color,amount)=>{
    c.beginPath();c.moveTo(...a);
    for(let i=1;i<13;i++)c.lineTo(mix(a[0],b[0],i/13)+(r()-.5)*amount,mix(a[1],b[1],i/13)+(r()-.5)*amount);
    c.lineTo(...b);
    c.shadowColor=color;c.shadowBlur=10;c.strokeStyle=color;c.lineWidth=Math.max(2,s*.045);c.stroke();
    c.shadowBlur=2;c.strokeStyle='#edffff';c.lineWidth=Math.max(1,s*.017);c.stroke();c.shadowBlur=0;
  };
  c.save();c.globalCompositeOperation='lighter';
  if(!active){
    const rand=random(456);
    for(let i=0;i<96;i++){
      const side=i%2;
      const x=(side?w:0)+(side?-1:1)*(rand()**1.53*w*.442+Math.sin(i+now*.52)*16);
      const y=(1-((rand()+now*(.08+rand()*.21))%1))*.87*h+.1*h;
      c.globalAlpha=rand()*.79;c.fillStyle=side?'#63cdff':'#ff6523';
      c.fillRect(x,y,rand()*1.7,rand()*4);
    }
    c.globalAlpha=1;
  }
  for(const [i,id] of pair.entries()){
    if(f?.[i].boost){
      for(const z of [-.73,.73]){
        const a=point(i,-1,.49,z),b=point(i,-2.61,.39,z);
        const color=i?'#0c89ff':'#ff421c';
        for(let j=0;j<11;j++){
          const d=j/11;
          gradient(mix(a[0],b[0],d),mix(a[1],b[1],d),s*(.24+.12*r()),color,1-d);
        }
        gradient(...a,s*.36,'#ffecaf',.94);
      }
    }
    const mask=f?.[i].lost||0;
    if(id===1&&!(mask&WEAPON)&&f?.[i].hp!==0){
      const a=point(i,-.14,2.795,.781),b=point(i,-.14,2.795,-.781);
      const top=[(a[0]+b[0])*.5,Math.min(a[1],b[1])-s*.24*r()];
      arc(a,top,'#0873ff',s*.156);arc(top,b,'#0873ff',s*.156);
      gradient(...a,s*.36,'#2095ff',.69);gradient(...b,s*.36,'#2095ff',.69);
    }
    if(f?.[i].ice||f?.[i].shock){
      const a=point(i,0,.91,0);gradient(...a,1.69*s,'#159cff',.48);
      arc(point(i,-.68,1,.4),point(i,.9,.61,.8),'#159bff',s*.54);
    }
    // Dragging a damaged axle leaves a short shower of sparks. Breached
    // side armour exposes a hot grille, even after the initial flash.
    if(mask&&f[i].hp){
      const moving=f[i].move>2&&f[i].rise<.18;
      for(const sign of [-1,1]){
        if(mask&(sign>0?128:64))gradient(...point(i,-.23,.99,sign*1.02),s*.61,'#ff560d',.5+.18*Math.sin(time*18));
        if(!moving||!(mask&(sign>0?42:21)))continue;
        for(let j=0;j<7;j++){
          const a=-.75-r()*.92,b=sign*(.94+r()*.13);
          const p=point(i,a,.102,b),q=point(i,a-r()*.36,.02+.11*r(),b);
          c.lineWidth=.9+r();c.strokeStyle=j%3?'#ff8b21':'#ffdf64';
          c.beginPath();c.moveTo(...p);c.lineTo(...q);c.stroke();
        }
      }
    }
    if(f?.[i].hp<27){
      const dead=f[i].hp===0,p=point(i,-.54,1.32,.19);
      for(let j=0;j<20;j++){
        const d=(j*.147+now*.96)%1;
        const x=p[0]+s*(.47*Math.sin(j*23)+d*.38),y=p[1]-s*d*(dead?2:1.15);
        c.globalCompositeOperation='source-over';gradient(x,y,s*(.42+.5*d),'#202332',.53*(1-d));
        c.globalCompositeOperation='lighter';gradient(x,y,s*.41,'#ff4014',dead?.9*(1-d)**2:.23*(1-d)**4);
      }
    }
  }
  for(const e of events){
    const i=e.side,dt=time-e.t,kind=e.kind;
    if(e.type==='break'&&dt<.4){
      const origin=point(i,kind==='weapon'?.65:0,kind==='weapon'?1.5:kind==='armor'?1:.45,kind==='weapon'?0:flank(e.bit));
      gradient(...origin,s*2.35,'#ff7909',1-dt*2.65);
      gradient(...origin,s*1.08,'#fff6d8',1-dt*4);
    }
    if(e.type==='attack'&&dt<.32&&!(f[i].lost&WEAPON)){
      const target=point(1-i,0,1,0);
      if(kind==='arc'){
        for(const z of [-.78,.78])arc(point(i,-.14,2.73,z),target,'#197aff',.54*s);
      }
      if(['ice','fire','gun'].includes(kind)){
        const start=point(i,1.78,1.62,0);
        const color=kind==='ice'?'#00ceff':kind==='gun'?'#843cff':'#ff5206';
        for(let j=0;j<24;j++){
          const q=r(),rad=(.13+q*.5)*s;
          gradient(mix(start[0],target[0],q)+rad*(r()-.5),mix(start[1],target[1],q)+rad*(r()-.5),rad,color,.79-dt);
        }
        arc(start,target,kind==='fire'?'#ff8b27':color,.16*s);
      }
    }
    const contact=e.type==='land'||e.type==='wall';
    if(e.type!=='hit'&&!contact)continue;
    const p=contact?point(i,-.23,.25,0):e.trap!=null?point(i,0,kind==='press'?1.21:.26,0):point(i,.655,1.13,.14);
    if(dt<.72){
      const sparks=random(1234+Math.floor(e.t*100));
      const size=s*(e.ko?2.45:contact?e.heavy?1:.58:e.crit?1.53:1);
      gradient(...p,size*1.63,'#ff5114',1-dt*3.1);
      gradient(...p,size*.67,'#fff0b5',1-dt*4.4);
      for(let j=0;j<(e.ko?115:44);j++){
        const dx=(sparks()-.5)*11,dy=(sparks()-.8)*9;
        const x=p[0]+dx*dt*size,y=p[1]+(dy+7*dt)*dt*size;
        c.globalAlpha=clamp(1-dt*(1.4+sparks()*2.9));c.lineWidth=1+sparks()*2;c.strokeStyle=j%3?'#ffa325':'#fff4c2';
        c.beginPath();c.moveTo(x,y);c.lineTo(x+dx*.034*size,y+(dy+14*dt)*.034*size);c.stroke();
      }
      c.globalAlpha=1;
    }
  }
  c.restore();
  if(active&&time>0&&f[0].hp&&f[1].hp){
    const [x,y]=point(0,0,.69,0);
    const v=Math.max(6,Math.min(13,s*.13));
    c.save();c.translate(x,Math.max(h*.192,y-s*(pair[0]===1?2.21:1.8)));c.fillStyle='#ff4221';c.strokeStyle='#ffdcc6';
    c.lineWidth=1.5;c.shadowBlur=7;c.shadowColor='#490b00';
    c.beginPath();c.moveTo(-v,-v*.44);c.lineTo(v,-v*.44);c.lineTo(0,v*.59);
    c.closePath();c.fill();c.stroke();c.restore();
  }
  for(const e of events){
    const d=time-e.t;
    if(e.type!=='hit'||d>.83||!e.amount)continue;
    const [x,y]=point(e.side,.21,.71,.24);
    c.save();c.globalAlpha=clamp((.83-d)/.28);
    c.font='italic 900 '+Math.min(50,Math.max(23,s*(e.crit?.51:.365)))+'px Russo, Arial';
    c.textAlign='center';c.shadowColor='#080819';c.shadowBlur=7;c.fillStyle=e.trap!=null?'#ffc039':e.crit?'#ffb33f':'#fff';
    const trap=e.trap!=null;
    const dx=trap?-.73:.56;
    c.fillText('−'+e.amount,x+s*dx,Math.max(h*.2,y-((trap?.71:1.14)+d*1.27)*s));c.restore();
  }
}
