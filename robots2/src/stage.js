import * as T from 'three';
import {lighting,optics} from './optics.js';
import {pyro} from './pyro.js';
import {debris} from './debris.js';
import {robot} from './robot.js';
import {arena} from './arena.js';
import {machines} from './machines.js';
import {ROSTER,random} from './roster.js';
import {texture,mesh,attach} from './parts.js';
import {HZ} from './combat.js';
import {SCALE,BASE_START} from './hazards.js';
import {WEAPON,partCount} from './damage.js';
import {wreckage} from './wreckage.js';
import {shotAt,shotPose} from './director.js';

const clamp=x=>Math.max(0,Math.min(x,1));
const mix=(a,b,t)=>a+(b-a)*t;
const ease=x=>{x=clamp(x);return x*x*(3-2*x)};
const up=new T.Vector3(0,1,0);

export async function createStage(canvas,overlay,thumbnails){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance'});
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(26,1,.075,58);
  await lighting(renderer,scene);
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.04;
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
  renderer.toneMapping=T.NoToneMapping;
  scene.background=new T.Color(0x040608);
  scene.fog=new T.FogExp2(0x121923,.014);
  const {update:walls,deck}=arena(scene),fragments=debris(scene),traps=machines(scene);
  const post=optics(renderer,scene,camera,deck),fx=pyro(scene);
  const mobile=matchMedia('(pointer:coarse)').matches;
  const view={orbit:0,tilt:0,zoom:1,cinema:false,paused:false,focus:-1,auto:true};
  let quality=1,avg=.02,samples=0,previous=0;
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
  let w,h,pixel,frozen;
  let pair=[],changed=[-100,-100];
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  function fit(){
    w=canvas.clientWidth;h=canvas.clientHeight;
    const native=Math.min(window.devicePixelRatio,2.25,Math.sqrt((mobile?1720000:3380000)/(w*h)));
    pixel=Math.min(native,Math.max(1,native*quality));
    renderer.setPixelRatio(pixel);renderer.setSize(w,h,false);
    post.resize(canvas.width,canvas.height,quality);
    const ui=Math.min(window.devicePixelRatio,2);
    overlay.width=w*ui;overlay.height=h*ui;ctx.setTransform(ui,0,0,ui,0,0);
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
  function draw(now,fight=null,time=0,aftermath=0){
    const elapsed=now-previous;previous=now;
    let desired=quality;
    if(fight&&time<fight.end+1.4&&!view.paused&&elapsed>0&&elapsed<.5){
      avg=.92*avg+.08*elapsed;
      if(++samples>=30){
        if(avg>.035)desired=Math.max(.72,quality-.14);
        else if(avg<.019)desired=Math.min(1,quality+.08);
        samples=0;
      }
    }else if(!fight||view.paused){desired=1;avg=.021;samples=0}
    if(w!==canvas.clientWidth||h!==canvas.clientHeight||desired!==quality){quality=desired;fit()}
    if(view.paused){
      const signature=[time,w,h,view.auto,view.focus,view.orbit,view.tilt,view.zoom].join('/');
      if(signature===frozen)return;
      frozen=signature;
    }else frozen=null;
    const idx=time*HZ,k=Math.floor(idx),fract=idx-k;
    const active=!!fight;
    const events=fight?fight.events.filter(e=>e.t<=time&&e.t>=time-1.6):[];
    const impacts=events.filter(e=>e.type==='hit');
    const end=fight?time-fight.end:-1;
    const wide=fight?.destruction;
    const intro=active?ease((time+.69)/(wide?.82:1.31)):0;
    const reveal=wide?1-ease((time-.04)/1.58):0;
    const opening=wide?ease((time+.66)/.66):0;
    const pieces=loose(pair,fight,time);
    const shot=active&&view.auto&&view.plan?shotAt(view.plan,time):null;
    const f=fight?fight.frames[Math.max(0,k)]:null;
    const u=fight?fight.frames[Math.max(0,k+1)]||f:null;
    const aspect=w/h,scale=Math.min(w/12.55,h/4.86);
    const motion=active?time+(reduced?0:aftermath):now*(reduced?0:1);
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
      bot.animate(active?time:motion,wind*(1-swing),attack,dead,active?read('travel'):0,active?a-fight.frames[0][i].a:0,mask,f?.[i].hp);
      root.position.set(x,y+.014,z);
      ring.visible=active&&!dead&&!view.cinema&&!shot?.hit&&end<1.4;
      ring.position.set(x,.023,z);ring.material.opacity=.52;
      root.rotation.order='YXZ';root.rotation.y=a+Math.sin(d*24)*clamp(1-d/.27)*.11;
      root.rotation.z=active?angle('pitch')-.065*attack+(f[i].boost?.09:0):0;
      root.rotation.x=active?angle('roll')+dip:.008*Math.cos(motion*2+i);
      // The mesh origin lies on the ground. Rotate around the actual chassis.
      pivot.set(0,-.68,0).applyQuaternion(root.quaternion);
      root.position.add(pivot);root.position.y+=.68;
      shade.position.set(x,.012,z);shade.rotation.y=a;
      shade.material.opacity=Math.max(.31,.95-y*.35);
      light.position.set(x-dir*.71,1.76,z-1.76);light.intensity=active?11:24;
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
    const span=Math.max(11.93,4.92*aspect);
    const previewHeight=span/aspect;
    const follow=Math.max(wide?10.3:9.25,sep+6.05,aspect*((wide?7.68:7.21)+.76*Math.max(0,depth-1.37)+.26*Math.max(0,depth-3.1)+lift*.71));
    const duelWidth=mix(follow,Math.max(22.8,aspect*13.85),reveal);
    const startTilt=.173+.015*Math.sin(motion*.32);
    const overhead=ease((depth/Math.max(1,sep)-.54)*2.3);
    let tilt=mix(startTilt,.652+reveal*.243+.082*Math.sin(time*.7)+.18*ease((1.18-aspect)/.6)
      +.205*overhead*(1-ease((end+.22)/.95))-.113*ease((end+.49)/.72),intro);
    let zoom=mix(previewHeight,duelWidth/aspect*(1-.073*ease((end+.76)/.72)),intro);
    let distance=mix(13.18,13.43+reveal*6.4+.46*Math.max(0,depth-4),intro);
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
    if(view.cinema&&active){
      const auto=reduced?0:Math.sin(time*.66)*.34;
      yaw+=auto;
      // Raise the lens gradually when one chassis comes between the other and the lens.
      let overlap=0;
      if(view.focus<0){
        const sx=Math.sin(yaw),sz=Math.cos(yaw);
        for(let j=-10;j<=10;j++){
          const [a,b]=fight.frames[Math.min(fight.frames.length-1,Math.max(0,k+j))];
          const lateral=Math.abs((a.x-b.x)*sz-(a.z-b.z)*sx);
          overlap+=ease((2.55-lateral)/2.35)/21;
        }
      }
      tilt+=(.49*overlap-.24)*(1-reveal);
      if(view.focus>=0){
        target.copy(models[pair[view.focus]].root.localToWorld(new T.Vector3(0,.88,0)));
        zoom=Math.max(5.58/aspect,4.18);
      }
    }
    if(shot){
      const subject=shot.hit&&models[pair[shot.hit.side]].root.localToWorld(new T.Vector3(0,.86,0));
      const piece=pieces.find(p=>p.event===shot.part&&p.node.visible);
      const pose=shotPose(shot,time,aspect,center,sep,lift,subject,piece?.node.position);
      target.set(pose.x,pose.y,pose.z);
      tilt=pose.tilt;yaw=pose.yaw;zoom=pose.height;distance=pose.distance;
    }
    if(view.cinema&&active){
      // When a drag takes over a broadcast shot, preserve its framing, even
      // on pause. Ease back to the free camera only once time advances.
      if(view.auto)view.lastShot=shot?{time,tilt,yaw,zoom,distance,target:target.clone()}:null;
      else if(view.lastShot&&view.focus<0){
        const from=view.lastShot,weight=1-ease(Math.abs(time-from.time)/.87);
        yaw+=Math.atan2(Math.sin(from.yaw-yaw),Math.cos(from.yaw-yaw))*weight;
        tilt=mix(tilt,from.tilt,weight);zoom=mix(zoom,from.zoom,weight);
        distance=mix(distance,from.distance,weight);target.lerp(from.target,weight);
      }
      yaw+=view.orbit;tilt=Math.max(.115,Math.min(1.38,tilt+view.tilt));zoom*=view.zoom;
    }
    camera.position.set(0,distance*Math.sin(tilt),distance*Math.cos(tilt)).applyAxisAngle(up,yaw*intro).add(target);
    camera.aspect=aspect;camera.fov=2*Math.atan(zoom/(distance*2))*180/Math.PI;
    camera.lookAt(target);camera.updateProjectionMatrix();
    fragments(pair,fight,time);
    traps(fight,motion,camera,opening);
    walls(camera,mix(1,SCALE,opening));
    fx(fight,motion,pair.map(i=>models[i].root),units);
    post.render(motion);
    ctx.clearRect(0,0,w,h);
    effects({ctx,w,h,scale:w/(zoom*aspect),point,events,f,pair,time,now:motion,active,cinema:view.cinema||!!shot?.hit});
  }
  return {draw,select,view};
}

function effects({ctx:c,w,h,scale:s,point,events,f,pair,time,now,active,cinema}){
  const r=random((now*22)|0);
  const gradient=(x,y,radius,color,opacity)=>{
    const g=c.createRadialGradient(x,y,0,x,y,radius);
    g.addColorStop(0,color);g.addColorStop(1,color+'00');
    c.globalAlpha=clamp(opacity);c.fillStyle=g;
    c.fillRect(x-radius,y-radius,2*radius,2*radius);c.globalAlpha=1;
  };
  const arc=(a,b,color,amount)=>{
    // A hot core, diffuse corona and small forks. Displace normal to the
    // discharge path so a foreshortened arc never turns into a large scribble.
    const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);
    if(len<2)return;
    const nx=-dy/len,ny=dx/len,n=Math.min(56,Math.ceil(len/6)+5);
    const spread=Math.min(.126*len,amount);
    const points=[a];
    let bend=0;
    for(let i=1;i<n;i++){
      const t=i/n;
      bend=bend*.69+(r()-.5)*spread*.64;
      const lateral=bend*Math.sin(Math.PI*t)+spread*.19*(r()-.5);
      points.push([a[0]+dx*t+nx*lateral,a[1]+dy*t+ny*lateral]);
    }
    points.push(b);c.save();c.lineJoin='round';c.lineCap='round';
    const width=Math.min(2.15,Math.max(.7,s*.012));
    c.beginPath();
    for(let i=2;i<n-2;i++){
      if(r()>.12)continue;
      let [x,y]=points[i];const dir=r()<.5?1:-1;c.moveTo(x,y);
      for(let j=0;j<5;j++){
        const d=dir*spread*.22*r();
        x+=dx*.016+d*nx;y+=dy*.016+d*ny;c.lineTo(x,y);
      }
    }
    c.globalAlpha=.73;c.strokeStyle='#7dbcff';c.lineWidth=.68*width;c.stroke();
    c.beginPath();c.moveTo(...a);for(const q of points)c.lineTo(...q);
    c.shadowColor=color;c.shadowBlur=12;c.strokeStyle=color;c.lineWidth=3.1*width;c.globalAlpha=.53;c.stroke();
    c.strokeStyle='#a1ccff';c.shadowBlur=5;c.globalAlpha=.87;c.lineWidth=1.6*width;c.stroke();
    c.strokeStyle='#fff';c.lineWidth=width*.66;c.stroke();c.restore();
  };
  c.save();c.globalCompositeOperation='lighter';
  for(const [i,id] of pair.entries()){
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
  }
  for(const e of events){
    const i=e.side,dt=time-e.t,kind=e.kind;
    if(e.type==='attack'&&dt<.32&&!(f[i].lost&WEAPON)){
      const target=point(1-i,0,1,0);
      if(kind==='arc'){
        for(const z of [-.78,.78])arc(point(i,-.14,2.73,z),target,'#197aff',.54*s);
      }
      if(['ice','gun'].includes(kind)){
        const start=point(i,1.78,1.62,0);
        const color=kind==='ice'?'#00ceff':kind==='gun'?'#843cff':'#ff5206';
        for(let j=0;j<24;j++){
          const q=r(),rad=(.13+q*.5)*s;
          gradient(mix(start[0],target[0],q)+rad*(r()-.5),mix(start[1],target[1],q)+rad*(r()-.5),rad,color,.79-dt);
        }
        arc(start,target,kind==='fire'?'#ff8b27':color,.16*s);
      }
    }
  }
  c.restore();
  if(cinema)return;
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
