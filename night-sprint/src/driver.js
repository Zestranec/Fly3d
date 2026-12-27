import * as T from 'three';
import {basic,metal,texture,mesh,grid,radial,batch} from './geometry.js';
import {fabrics,shields} from './garage.js';
import {PILOTS} from './model.js';

const TAU=Math.PI*2;
const oval=new T.SphereGeometry(1,24,16);
const shade=radial([[0,1],[.4,.74],[.78,.19],[1,0]]);
const cloth=(color,map=null)=>metal(color,.82,.025,{map,envMapIntensity:.35});

function suitTexture(kit,id,number) {
  return texture(1536,768,(c,w,h)=>{
    const ink='#101522',fill=fabrics[kit.suit];
    const border=kit.suit===4?'#747f95':'#f8faff';
    c.fillStyle=fill;c.fillRect(0,0,w,h);
    const poly=(paint,...points)=>{
      c.fillStyle=paint;c.beginPath();points.forEach(([x,y])=>c.lineTo(x,y));c.fill();
    };
    for(const x of [0,w/2,w]){
      c.save();c.translate(x,0);
      for(const sign of [-1,1]){
        c.save();c.scale(sign,1);
        poly(ink,[153,0],[354,0],[384,768],[160,768],[206,438],[168,349],[241,180]);
        poly(border,[165,0],[185,0],[253,189],[204,286],[219,180]);
        poly(ink,[0,0],[185,0],[144,72],[0,127]);
        poly(ink,[1,117],[6,117],[5,691],[1,691]);
        if(kit.pattern===0){
          poly(ink,[0,343],[308,192],[308,266],[0,442]);
          poly(border,[0,446],[327,269],[327,280],[0,460]);
        } else if(kit.pattern===1){
          poly(ink,[123,0],[159,0],[144,700],[103,700]);
          poly(border,[101,0],[112,0],[96,700],[87,700]);
        } else {
          for(let i=0;i<5;i++)poly(ink,[41+i*42,460],[65+i*42,460],[125+i*42,298],[99+i*42,298]);
        }
        c.restore();
      }
      c.fillStyle=ink;c.fillRect(-240,528,480,124);
      c.fillStyle='#fff';c.font='italic 900 39px Arial';c.textAlign='center';
      c.fillText(PILOTS[id].name.toUpperCase(),0,604);
      if(x===w/2){
        c.fillStyle=ink;c.fillRect(-175,202,350,84);
        c.fillStyle='white';c.font='italic 900 42px Arial';c.fillText('NIGHT OVAL',0,259);
        c.fillStyle=ink;c.fillRect(-138,136,90,42);c.fillRect(44,139,92,36);
        c.fillStyle='#fff';c.font='italic 900 34px Arial';c.fillText('///',-94,170);
        c.font='900 22px Arial';c.fillText('SPRINT',90,164);
        c.font='italic 900 106px Arial';c.lineWidth=7;c.strokeStyle=ink;
        c.strokeText(number,0,412);c.fillText(number,0,412);
      } else {
        c.fillStyle=ink;c.font='italic 900 224px Arial';c.lineWidth=13;c.strokeStyle='white';
        c.strokeText(number,0,354);c.fillText(number,0,354);
      }
      c.restore();
    }
    c.fillStyle=ink;c.fillRect(0,649,w,h-649);
    c.fillStyle='#414652';c.fillRect(0,657,w,5);
    // Woven highlights, restrained enough to survive mipmapping.
    c.fillStyle='#ffffff0f';for(let j=0;j<h;j+=5)c.fillRect(0,j,w,1);
  });
}

// Elliptic garment sections. Each row gives height, radii, and the centre
// offset. The intermediate folds are geometry, not painted joints.
function loft(group,material,sections,steps=32) {
  return mesh(group,grid(steps,sections.length-1,(u,v,i,j)=>{
    const [y,rx,rz,x=0,z=0]=sections[j],a=(u-.5)*TAU;
    return [x+rx*Math.sin(a),y,z+rz*Math.cos(a),u,
      (y-sections[0][0])/(sections.at(-1)[0]-sections[0][0])];
  }),material);
}
function pad(root,mat,x,y,z,w,h,d){
  const m=mesh(root,oval,mat,x,y,z);m.scale.set(w,h,d);return m;
}
function sleeve(root,mat,from,to,profile) {
  const start=new T.Vector3(...from),delta=new T.Vector3(...to).sub(start);
  const piece=loft(root,mat,profile.map(([u,r])=>[u*delta.length(),r,r*.98]));
  piece.position.copy(start);
  piece.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());
}

function headgear(head,kit,black,trim) {
  const paint=metal(fabrics[kit.shell],.25,.25);
  const mirror=texture(512,128,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,0,h);
    for(const [k,v] of [[0,'#00020b'],[.12,'#293b52'],[.34,shields[kit.visor]],[.46,'#050715'],[.75,shields[kit.visor]],[1,'#0e1223']])g.addColorStop(k,v);
    c.fillStyle=g;c.fillRect(0,0,w,h);
    c.fillStyle='#d2e7ff85';
    for(let i=0;i<6;i++)c.fillRect(47+16*i,15+i,11,7);
    c.fillRect(338,27,84,3);
    c.transform(1,0,-.31,1,0,0);c.fillStyle='#ffffff1f';
    c.fillRect(344,0,34,h);c.fillRect(388,0,8,h);
  });
  const lens=metal(0xffffff,.19,.4,{map:mirror,envMapIntensity:1.5,emissive:0xffffff,emissiveMap:mirror,emissiveIntensity:.42});
  const dark=metal(0x0b0e16,.38,.42);
  // Face points to local +Z, the chin bar extends past the brow.
  loft(head,paint,[
    [-.156,.098,.11,0,.044],[-.13,.137,.161,0,.037],[-.084,.15,.173,0,.031],
    [-.02,.16,.177,0,.006],[.07,.154,.163],[.113,.13,.14],[.145,.096,.11],
    [.163,.061,.071],[.174,0,0]
  ],48);
  function strip(mat,width,mid,height,offset,slope=0){
    mesh(head,grid(40,5,(u,v)=>{
      const a=(u-.5)*width,k=Math.cos(a);
      return [(.16+offset)*Math.sin(a),mid+(v-.5)*height*(.84+.16*k)+slope*(1-k),
        (.184+offset)*k+.011];
    }),mat);
  }
  strip(dark,3.8,.008,.123,.002,.006);
  strip(lens,3.29,.006,.094,.007,.006);
  strip(trim,3.58,.067,.012,.006,.003);
  strip(dark,2.25,.084,.026,.002,-.008);
  strip(black,3.9,-.127,.022,.005,.033);
  strip(dark,.68,-.083,.042,.016);
  for(const s of [-1,1]){
    pad(head,dark,.161*s,.002,-.014,.016,.034,.034);
    pad(head,trim,.172*s,.003,-.014,.009,.019,.019);
    pad(head,dark,.18*s,.003,-.014,.004,.012,.012);
    for(let i=0;i<3;i++)pad(head,black,s*(.064+.019*i),-.081,.184-i*.013,.006,.019,.008).rotation.z=-s*.4;
    for(const [width,mat,shift] of [[.031,dark,.035],[.008,trim,.075]]) {
      mesh(head,grid(3,28,(u,v)=>{
        const a=-1.24+v*2.35;
        const x=shift+u*width;
        const r=Math.sqrt(1-(x/.169)**2);
        return [s*x,.018+.16*Math.cos(a)*r,.181*Math.sin(a)*r];
      }),mat);
    }
  }
  batch(head);
}

export function driver(kit,id,number) {
  const group=new T.Group(),body=new T.Group(),head=new T.Group();
  const black=cloth(0x101421),suit=cloth(fabrics[kit.suit]),trim=cloth(0xf6f7fb);
  const leather=metal(0x12141d,.56,.11);
  const jersey=cloth(0xffffff,suitTexture(kit,id,number));
  group.add(head,body);
  loft(body,jersey,[
    [.858,.153,.102],[.914,.185,.134],[.982,.184,.128],[1.029,.164,.126],
    [1.052,.172,.127],[1.078,.17,.118],[1.108,.178,.12],[1.128,.168,.113],
    [1.21,.183,.124],[1.32,.206,.137,0,.007],[1.414,.218,.14,0,.01],
    [1.482,.24,.122],[1.515,.19,.108],[1.552,.099,.085]
  ],60);
  loft(body,black,[[1.49,.112,.102],[1.55,.098,.087],[1.63,.081,.082]]);
  loft(body,leather,[[.982,.188,.133],[1.013,.177,.138],[1.044,.18,.133]]);
  pad(body,trim,0,1.016,.136,.041,.018,.006);
  for(const s of [-1,1]){
    const foot=s*(s>0?.184:.209),fwd=s>0?-.06:.087;
    const knee=s*.151;
    loft(body,black,[
      [.077,.056,.073,foot,fwd],[.179,.065,.076,foot,fwd],
      [.235,.071,.085,foot*.955,fwd],[.255,.067,.08,foot*.94,fwd],
      [.371,.082,.093,s*.165,fwd-.02],[.457,.076,.084,knee,fwd-.007],
      [.5,.084,.095,knee,fwd+.019],[.569,.078,.099,knee,fwd+.026],
      [.59,.091,.092,knee,fwd+.016],[.654,.092,.109,s*.139,fwd*.69],
      [.78,.108,.13,s*.113,fwd*.38],[.871,.113,.132,s*.098],
      [.96,.099,.119,s*.088],[.987,.088,.10,s*.085]
    ]);
    pad(body,leather,knee,.529,fwd+.091,.074,.102,.051).rotation.z=-s*.09;
    for(let j=0;j<3;j++)pad(body,j?black:suit,knee,.524+j*.015,fwd+.141,.048,.005,.004);
    // Side piping and ankle ribbing.
    sleeve(body,suit,[s*.173,.95,.055],[s*.188,.612,fwd+.063],[[0,.013],[.81,.015],[1,.003]]);
    for(let j=0;j<3;j++)sleeve(body,leather,[foot,.18,fwd],[s*.168,.37,fwd],[[.28+j*.129,.084],[.34+j*.129,.083]]);
    sleeve(body,suit,[s*.173,.991,0],[s*.222,.587,fwd+.011],[[0,.03],[.55,.033],[.91,.018],[1,.002]]);
    sleeve(body,suit,[foot,.108,fwd],[s*.172,.349,fwd],[[0,.073],[.59,.072],[.65,.079],[1,.083]]);
    sleeve(body,trim,[foot,.183,fwd],[s*.174,.322,fwd],[[.83,.083],[.96,.084]]);
    const boot=pad(body,leather,foot,.078,fwd+.054,.075,.069,.156);
    boot.rotation.y=s*.15;
    pad(body,black,foot,.035,fwd+.054,.079,.032,.162).rotation.y=s*.15;
    pad(body,suit,foot,.105,fwd+.106,.072,.034,.079);
    const resting=kit.pose===0 || s===1;
    const shoulder=[s*.211,1.437,0];
    const elbow=resting?[s*.35,1.152,-.036]:[s*.268,1.123,.013];
    const wrist=resting?[s*.207,1.029,.101]:[s*.247,.889,.078];
    pad(body,suit,...shoulder,.088,.089,.092);
    sleeve(body,suit,shoulder,elbow,[[0,.089],[.34,.084],[.6,.078],[.85,.067],[1,.069]]);
    sleeve(body,black,shoulder,elbow,[[.18,.091],[.37,.087]]);
    sleeve(body,trim,shoulder,elbow,[[.39,.087],[.44,.084]]);
    pad(body,black,...elbow,.072,.071,.07);
    sleeve(body,black,elbow,wrist,[[0,.068],[.32,.068],[.77,.05],[1,.046]]);
    sleeve(body,suit,elbow,wrist,[[.18,.071],[.34,.07],[.42,.067],[.67,.061]]);
    sleeve(body,trim,elbow,wrist,[[.71,.057],[.76,.054]]);
    const hand=new T.Group();hand.position.set(...wrist);
    hand.rotation.z=resting?-s*.75:-s*.13;
    hand.rotation.y=resting?-s*.38:s*.66;
    pad(hand,leather,0,-.024,0,.051,.067,.045);
    pad(hand,suit,0,-.032,.04,.036,.026,.008);
    for(let k=0;k<3;k++)pad(hand,black,k*.013-.014,-.032,.048,.004,.014,.003).rotation.z=-.42;
    for(let j=0;j<4;j++)pad(hand,black,j*.019-.029,-.087,.002,.013,.043-Math.abs(1-j)*.004,.022);
    pad(hand,black,-s*.039,-.055,-.015,.019,.04,.021);
    hand.updateMatrix();
    for(const m of [...hand.children]){m.applyMatrix4(hand.matrix);body.add(m)}
  }
  headgear(head,kit,black,trim);head.position.set(0,1.713,.017);
  head.rotation.set(.055,id===0?.12:id===1?-.14:.255,-.023);
  batch(body);
  const shadow=mesh(group,new T.PlaneGeometry(1.48,.93),basic(0x00010a,{map:shade,transparent:true,opacity:.93,depthWrite:false}),0,.015,0);
  shadow.rotation.x=-Math.PI/2;
  group.position.set(56.12,0,64.49);
  group.rotation.y=1.94;
  group.userData.idle=seconds=>{
    const breath=Math.sin(seconds*2.35);
    body.scale.y=1+breath*.003;
    head.position.y=1.713+.0045*breath;
    head.rotation.x=.06+.022*Math.sin(seconds*2.2);
    head.rotation.y=-.14+(id-1)*.067+Math.sin(seconds*.87)*.155;
  };
  return group;
}
