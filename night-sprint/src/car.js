import * as T from 'three';
import {basic,metal,mesh,beam,box,texture,grid,batch,radial} from './geometry.js';

const PI=Math.PI, sin=Math.sin, cos=Math.cos;
const tire=metal(0x101115,.8,.02), carbon=metal(0x10131c,.34,.54);
const steel=metal(0x8390a0,.25,.85), black=basic(0x05070c);
const glass=metal(0x121e32,.115,.61,{envMapIntensity:.74});
const white=basic(0xf5ffff), red=basic(0xff1914);
for(const m of [tire,carbon,steel,black,glass,white,red])m.userData.shared=true;
const flare=radial([[0,1],[.08,.7],[.19,.25],[.5,.052],[1,0]]);
const soft=radial([[0,1],[.56,1],[.81,.53],[1,0]]);

function halo(parent,x,y,z,color,size,opacity) {
  const sprite=new T.Sprite(new T.SpriteMaterial({map:flare,color,transparent:true,opacity,blending:T.AdditiveBlending,depthWrite:false}));
  sprite.position.set(x,y,z);
  sprite.scale.setScalar(size);
  parent.add(sprite);
  return sprite;
}

function wheel(light) {
  const face=texture(512,512,c=>{
    c.translate(256,256);
    function disk(r,fill) {
      c.fillStyle=fill;c.beginPath();c.arc(0,0,r,0,PI*2);c.fill();
    }
    disk(254,'#0b0c11');disk(248,light?'#f7f9ff':'#697382');disk(240,'#0b0d12');
    disk(193,'#444a56');disk(180,'#373a42');
    for(let i=0;i<36;i++) {
      c.rotate(PI/18);
      for(let j=0;j<3;j++) { c.save();c.translate(143+16*j,j*4);disk(4,'#101114');c.restore(); }
    }
    c.fillStyle='#ff471c';c.fillRect(122,-66,66,125);
    for(let i=0;i<(light?8:10);i++) {
      c.rotate(PI/(light?4:5));
      for(const s of [-1,1]) {
        c.save();c.scale(1,s);
        c.beginPath();c.moveTo(20,0);c.lineTo(232,49);c.lineTo(239,25);c.lineTo(79,0);c.closePath();
        c.fillStyle=light?'#dce4ef':'#181b23';c.fill();
        c.lineWidth=4;c.strokeStyle=light?'#8a98ab':'#383c46';c.stroke();c.restore();
      }
    }
    disk(61,'#161922');disk(32,'#767f8b');disk(24,'#0c0d12');
    for(let i=0;i<5;i++){c.rotate(2*PI/5);c.save();c.translate(45,0);disk(7,'#c9d2dc');c.restore()}
  });
  const wheel=new T.Group();
  mesh(wheel,new T.CylinderGeometry(.353,.353,.296,40),tire).rotation.x=PI/2;
  mesh(wheel,new T.TorusGeometry(.317,.055,8,48),tire,0,0,.112);
  mesh(wheel,new T.CircleGeometry(.301,48),basic(0xffffff,{map:face}),0,0,.16);
  mesh(wheel,new T.TorusGeometry(.297,.009,5,44),steel,0,0,.163);
  return wheel;
}

// Width, shoulder and bonnet profiles of the sprint coupe.
const stations=[
  [-2.27,.85,.66,.68],[-2.16,.975,.76,.756],[-1.85,1.008,.819,.797],
  [-1.44,1.035,.856,.81],[-.96,.989,.809,.8],[-.79,.966,.771,.782],
  [-.35,.948,.72,.74],[.45,.946,.706,.72],[.93,.986,.792,.708],
  [1.38,1.021,.834,.671],[1.76,1.016,.773,.609],[2.06,.994,.68,.544],
  [2.22,.907,.572,.512],[2.30,.764,.483,.471]
];
function profile(x) {
  let i=1;
  while(i<stations.length-1 && stations[i][0]<x)i++;
  const a=stations[i-1], b=stations[i];
  return a.map((v,k)=>T.MathUtils.lerp(v,b[k],(x-a[0])/(b[0]-a[0])));
}
const arch=x=>Math.abs(x-1.397)<.409?1.397:Math.abs(x+1.414)<.409?-1.414:null;
const lower=x=>arch(x)===null?.151:.367+Math.sqrt(Math.max(0,.409**2-(x-arch(x))**2));
function shell(x,u) {
  const [,w,h,top]=profile(x);
  const k=Math.abs(u), t=Math.min(1,k**4);
  return [x,top+(h-top)*t-.024*k*k+.019*Math.exp(-((k-.84)**2)/.012),u*(w-.036)];
}
function side(x,v,s) {
  const [,w,h]=profile(x);
  const y=lower(x);
  return [x,y+(h-.018-y)*v,s*(w-.067*(1-v)**2+.012*sin(PI*v))];
}

function livery(car,flip) {
  const side=texture(1536,256,(c,w,h)=>{
    c.fillStyle=car.color;c.fillRect(0,0,w,h);
    c.fillStyle='#14171c';
    c.save();if(flip) {c.translate(w,0);c.scale(-1,1)}
    if(car.stripe) {
      c.beginPath();c.moveTo(0,0);c.lineTo(229,0);c.lineTo(715,h);c.lineTo(0,h);c.fill();
      c.beginPath();c.moveTo(273,0);c.lineTo(318,0);c.lineTo(778,h);c.lineTo(731,h);c.fill();
      c.beginPath();c.moveTo(500,234);c.lineTo(1254,194);c.lineTo(1240,h);c.lineTo(500,h);c.fill();
    }
    c.restore();c.save();c.translate(790,0);c.transform(1,0,-.17,1,0,0);
    c.textAlign='center';c.font='1000 200px Arial';c.lineWidth=12;
    c.strokeStyle=car.color;
    c.strokeText(car.number,0,191);c.fillStyle='#10131b';c.fillText(car.number,0,191);
    c.restore();
    c.font='900 italic 25px Arial';c.fillStyle='#10131b';
    c.fillText('OVAL',921,100);c.fillText('RACING',916,126);
    c.fillStyle='#ffffff';c.font='italic 900 20px Arial';c.fillText('N I G H T    / /    S P R I N T',678,247);
  });
  return metal(0xffffff,.235,.32,{map:side});
}

export function makeCar(car) {
  const group=new T.Group(), body=new T.Group(), parts=new T.Group(), wheels=[],stops=[];
  const paint=metal(car.color,.235,.32), stripe=livery(car),reverse=livery(car,true);
  group.add(body);body.add(parts);
  const panel=(m,n,k,fn)=>mesh(parts,grid(n,k,fn),m);
  panel(paint,90,36,(u,v)=>shell(-2.27+4.57*u,v*2-1));
  if(car.stripe) {
    for(const [z1,z2] of [[-.216,.143],[.18,.226]]) {
      panel(carbon,64,8,(u,v)=>{
        const x=-2.27+4.57*u, [a,y,z]=shell(x,(z1+(z2-z1)*v)/(profile(x)[1]-.036));
        return [a,y+.006,z];
      });
    }
  }
  box(parts,carbon,0,.157,0,4.35,.18,1.56);
  box(parts,black,0,.455,0,4.17,.23,1.53);
  const rim=wheel(car.rims);
  batch(rim);
  for(const s of [-1,1]) {
    panel(s===1?stripe:reverse,240,7,(u,v)=>{
      const x=-2.27+4.57*u;
      return [...side(x,v,s),s===1?u:1-u,v];
    });
    panel(paint,120,5,(u,v)=>{
      const x=-2.27+4.57*u, a=shell(x,s), b=side(x,1,s);
      return [x,a[1]+(b[1]-a[1])*v+.012*sin(v*PI),a[2]+(b[2]-a[2])*v];
    });
    for(const cx of [1.397,-1.414]) {
      const holder=new T.Group(), w=rim.clone();
      holder.position.set(cx,.372,s*.867);
      if(s===-1) w.rotation.y=PI;
      holder.add(w);group.add(holder);
      wheels.push({holder,w,s,front:cx>0});
      panel(carbon,44,2,(u,v)=>{
        const x=cx+(.406+.025*v)*cos(u*PI);
        return [x,.365+(.406+.025*v)*sin(u*PI),s*(profile(x)[1]+.014)];
      });
      panel(black,36,2,(u,v)=>{
        const x=cx+.407*cos(u*PI);
        return [x,.364+.407*sin(u*PI),s*(profile(x)[1]+.012-.28*v)];
      });
    }
    // Rocker sill, rear quarter intake and mirror.
    box(parts,carbon,0,.136,s*.947,2.025,.095,.135);
    beam(parts,paint,[-.97,.111,s*1.013],[.98,.126,s*1.013],.023,.022);
    panel(carbon,1,1,(u,v)=>[-.99+.23*u+.086*v,.19+.31*v-.17*u*v,s*(.959-.026*u+.038*v)]);
    beam(parts,carbon,[.67,.762,s*.875],[.515,.858,s*1.051],.04);
    box(parts,carbon,.496,.879,s*1.065,.149,.098,.203).rotation.y=s*.28;
    box(parts,paint,.504,.908,s*1.067,.151,.044,.21).rotation.y=s*.28;
  }
  // Faceted curved glass and the roofline.
  const roof=(u,v)=>{
    const x=-.86+1.06*u;
    return [x,1.314-.051*(2*u-1)**2-.059*v*v,v*(.687-.026*u)];
  };
  panel(paint,16,16,(u,v)=>roof(u,2*v-1));
  for(const s of [-1,1]) {
    if(car.stripe) panel(carbon,16,3,(u,v)=>{
      const [x,y]=roof(u,v*.25);return [x,y+.006,s*v*.167];
    });
    panel(glass,20,12,(u,v)=>{
      const x=-1.42+2.435*u;
      const r=roof(u,s), b=[x,.769-.057*u,s*(.866+.012*sin(PI*u))];
      return b.map((val,i)=>val+(r[i]-val)*v+(i===2?s*.032*sin(v*PI):0));
    });
    beam(parts,carbon,[-.58,.74,s*.89],[-.48,1.235,s*.682],.065,.045);
    beam(parts,carbon,[-1.42,.768,s*.872],[1.02,.715,s*.872],.054,.031);
    for(const [j,x] of [[0,-1.42],[1,1.015]]) {
      const p=roof(j,s);
      beam(parts,paint,[x,j?.706:.763,s*.867],p,j?.052:.094,.063);
    }
    panel(paint,2,2,(u,v)=>[-1.645+u*.44+.66*v,.747+.475*v,s*(.854-.168*v+.019*u)]);
  }
  for(const end of [0,1]) {
    panel(glass,28,12,(u,v)=>{
      const k=2*u-1,r=roof(end,k);
      const b=end?[1.13-.118*k*k,.69+.026*k*k,.862*k]:[-1.71+.28*k*k,.79,.862*k];
      return b.map((val,i)=>val+(r[i]-val)*v+(i===1?.034*sin(v*PI):0));
    });
  }
  const cap=(x,m,w,y,h)=>box(parts,m,x,y,0,.072,h,w);
  panel(paint,26,6,(u,v)=>[2.302-.084*(u*2-1)**6,.141+.342*v,(u*2-1)*.867]);
  panel(carbon,26,2,(u,v)=>[2.321-.114*(u*2-1)**6,.087+.062*v,(u*2-1)*.938]);
  cap(-2.241,carbon,1.74,.425,.423);
  cap(-2.267,paint,1.698,.623,.104);
  cap(-2.287,carbon,1.793,.168,.132);
  cap(-2.285,red,1.635,.572,.024);
  box(parts,carbon,2.078,.119,0,.491,.085,1.796);
  panel(black,2,1,(u,v)=>[2.325-.004*v,.155+.237*v,(2*u-1)*(.562-.104*v)]);
  for(let i=-5;i<=5;i++) box(parts,carbon,2.333,.259,i*.079,.016,.177,.014);
  const label=texture(256,80,c=>{
    c.fillStyle='#171822';c.fillRect(0,0,256,80);
    c.fillStyle='#f8feff';c.font='italic 900 62px Arial';c.textAlign='center';c.fillText('NO  '+car.number,128,63);
  });
  mesh(parts,new T.PlaneGeometry(.5,.16),basic(0xffffff,{map:label}),-2.283,.38,0).rotation.y=-PI/2;
  for(const s of [-1,1]) {
    const head=(u,v,offset)=>{
      const x=2.274-u*.114-v*.178;
      const z=.436+u*.378+v*.079;
      const [,y]=shell(x,z/(profile(x)[1]-.036));
      return [x,y+.014+offset,s*z];
    };
    panel(black,18,8,(u,v)=>head(u,v,0));
    for(const v0 of [.16,.66]) panel(white,12,1,(u,v)=>head(.06+.88*u,v0+v*.18,.008));
    panel(black,1,1,(u,v)=>[2.316-.043*u,.158+.215*v,s*(.617+.224*u-.024*v)]);
    for(let j=0;j<3;j++) box(parts,carbon,2.303,.195+.055*j,s*.714,.024,.016,.176).rotation.y=s*.18;
    beam(parts,paint,[2.32,.154,s*.53],[2.227,.154,s*.905],.028,.036);
    beam(parts,carbon,[2.307,.109,s*.43],[2.173,.109,s*.96],.052,.07);
    for(let j=0;j<4;j++) {
      const x=1.242+j*.084;
      const [,y,z]=shell(x,.573*s);
      box(parts,carbon,x,y+.005,z,.041,.018,.17).rotation.x=-s*.12;
    }
    halo(body,2.246,.58,s*.68,0x93dfff,1.16,.64);
    halo(body,2.259,.58,s*.68,0xeaffff,.36,1);
    box(parts,red,-2.296,.563,s*.611,.019,.067,.407);
    stops.push(halo(body,-2.333,.556,s*.675,0xff1a0c,1.17,.38));
    const exhaust=mesh(parts,new T.CylinderGeometry(.073,.073,.19,16),steel,-2.234,.23,.663*s);
    exhaust.rotation.z=PI/2;
    mesh(parts,new T.CircleGeometry(.061,16),black,-2.33,.23,.663*s).rotation.y=PI/2;
    if(car.wing) {
      beam(parts,carbon,[-1.89,.76,s*.594],[-2.083,1.054,s*.594],.055,.046);
      box(parts,carbon,-2.064,1.07,s*.992,.36,.19,.035).rotation.z=.082;
    }
  }
  if(car.wing) box(parts,carbon,-2.062,1.068,0,.301,.056,1.98).rotation.z=-.106;
  batch(parts);
  // One cosmetic deformation on impact. Always restore the clean geometry
  // on rewind or return to garage. Wheel transforms stay independent.
  let dent=false;
  function damage(hit) {
    if(hit===dent) return;
    dent=hit;
    for(const m of parts.children) {
      const p=m.geometry.getAttribute('position');
      m.userData.original??=p.array.slice();
      p.array.set(m.userData.original);
      if(hit)for(let k=0;k<p.count;k++) {
        const x=p.getX(k),z=p.getZ(k), amount=Math.max(0,x-1.82);
        if(amount) p.setXYZ(k,x-amount*.59,p.getY(k)+amount*(.17+.12*cos(z*29)),z*.96);
      }
      p.needsUpdate=true;
    }
  }
  const shadow=mesh(group,new T.PlaneGeometry(6.42,3.31),
    basic(0x02030a,{map:soft,transparent:true,opacity:.99,depthWrite:false}),0,.016,0);
  shadow.rotation.x=-PI/2;
  const lamp=basic(0xbde6ff,{map:soft,transparent:true,opacity:.158,blending:T.AdditiveBlending,depthWrite:false});
  for(const s of [-1,1]) mesh(group,new T.PlaneGeometry(6,1.35),lamp,4.45,.019,s*.8).rotation.x=-PI/2;
  return {group,body,move(p) {
    damage(Boolean(p.dnf));
    group.position.set(p.x,0,p.z);
    group.rotation.y=p.yaw;
    body.rotation.set(p.roll,0,p.pitch);
    for(const {holder,w,s,front} of wheels) {
      holder.rotation.y=front?p.steer:0; w.rotation.z=-s*p.s/.372;
    }
    for(const m of stops) m.material.opacity=p.brake?1:.36;
  }};
}
