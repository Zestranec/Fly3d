import * as T from 'three';
import {basic,metal,texture,mesh,grid,radial,batch} from './geometry.js';
import {fabrics,shields} from './garage.js';
import {PILOTS} from './model.js';

const TAU=Math.PI*2;
const oval=new T.SphereGeometry(1,24,16);
const shade=radial([[0,1],[.4,.74],[.78,.19],[1,0]]);
const weave=texture(256,256,(c,w,h)=>{
  c.fillStyle='#eee';c.fillRect(0,0,w,h);
  for(let i=0;i<256;i+=4){
    c.fillStyle='#868686';c.fillRect(i,0,1,h);c.fillRect(0,i,w,1);
  }
  for(let i=0;i<5;i++){
    const g=c.createLinearGradient(0,i*55,0,i*55+45);
    g.addColorStop(0,'#57575730');g.addColorStop(.24,'#ffffff28');g.addColorStop(1,'#aaaaaa00');
    c.fillStyle=g;c.fillRect(0,i*55,w,45);
  }
});
weave.wrapS=weave.wrapT=T.RepeatWrapping;weave.repeat.set(3,3);
const cloth=(color,map=null)=>metal(color,.79,.05,{map:map??weave,bumpMap:weave,bumpScale:.0015,envMapIntensity:.36});

function suitTexture(kit,id,number) {
  return texture(1536,768,(c,w,h)=>{
    const ink='#12161b',fill=fabrics[kit.suit];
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
        c.fillStyle='white';c.font='italic 900 42px Arial';c.fillText('APEX  RACING',0,259);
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
    for(let j=0;j<20;j++){
      const y=320+j*17;
      const grad=c.createLinearGradient(0,y,0,y+23);
      grad.addColorStop(0,'#00000000');grad.addColorStop(.4,'#00000053');grad.addColorStop(1,'#ffffff0d');
      for(const x of [0,768,1536]){
        const side=j%2?1:-1;
        poly(grad,[x+side*209,y],[x+side*18,y+28],[x+side*190,y+29]);
      }
    }
    for(const x of [761,772]) {
      c.fillStyle='#1416198c';c.fillRect(x,10,3,642);
      for(let j=0;j<640;j+=6){c.fillStyle='#ffffff87';c.fillRect(x,j,3,2)}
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
  const lens=metal(0xffffff,.081,.57,{map:mirror,envMapIntensity:1.85,emissive:0xffffff,emissiveMap:mirror,emissiveIntensity:.42});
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
  strip(lens,3.29,.006,.091,.007,.015);
  const brow=texture(512,48,(c,w,h)=>{
    c.fillStyle='#fafafa';c.fillRect(0,0,w,h);c.fillStyle='#101216';c.textAlign='center';
    c.font='italic 1000 43px Arial';c.fillText('///    A P E X    ///',256,39);
  });
  const band=basic(0xffffff,{map:brow});
  strip(band,2.38,.059,.026,.014,.006);
  strip(trim,3.58,.067,.008,.006,.003);
  strip(dark,2.25,.084,.02,.002,-.008);
  strip(black,3.9,-.134,.028,.005,.043);
  strip(trim,3.94,-.112,.01,.01,.048);
  strip(dark,3.94,-.104,.015,.013,.052);
  strip(dark,.61,-.079,.042,.019);
  for(let j=0;j<3;j++)strip(black,.49,-.091+j*.013,.005,.023);
  for(let k=0;k<2;k++)strip(trim,1.8,.135+k*.009,.005,-.059+k*.002);
  head.scale.set(.829,.879,.897);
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
  const leather=metal(0x13161b,.54,.11);
  const legMap=texture(512,768,(c,w,h)=>{
    c.fillStyle='#1b1e22';c.fillRect(0,0,w,h);
    for(const x of [95,362]){
      c.fillStyle=fabrics[kit.suit];c.fillRect(x,0,58,704);
      c.fillStyle='#fff';c.fillRect(x+5,0,4,704);
      c.save();c.translate(x+17,88);c.rotate(Math.PI/2);
      c.font='italic 900 29px Arial';c.fillText('A P E X   /   S P R I N T',0,0);c.restore();
    }
    for(const [x,y,tilt] of [[85,363,.17],[338,407,-.21],[112,667,-.27],[308,631,.26]]){
      c.save();c.translate(x,y);c.rotate(tilt);
      const g=c.createLinearGradient(0,-14,0,14);
      g.addColorStop(0,'#00000000');g.addColorStop(.51,'#00000045');g.addColorStop(1,'#ffffff08');
      c.beginPath();c.moveTo(0,0);c.lineTo(112,12);c.lineTo(103,-14);c.closePath();
      c.fillStyle=g;c.fill();c.restore();
    }
  });
  const trouser=cloth(0xffffff,legMap);
  const jersey=cloth(0xffffff,suitTexture(kit,id,number));
  group.add(head,body);
  loft(body,jersey,[
    [.858,.153,.102],[.914,.185,.134],[.982,.184,.128],[1.029,.164,.126],
    [1.052,.172,.127],[1.078,.17,.118],[1.108,.178,.12],[1.128,.168,.113],
    [1.21,.183,.124],[1.32,.206,.137,0,.007],[1.414,.218,.14,0,.01],
    [1.46,.234,.129],[1.504,.212,.118],[1.555,.102,.095]
  ],60);
  loft(body,black,[[1.49,.112,.102],[1.55,.098,.087],[1.63,.081,.082]]);
  loft(body,leather,[[.982,.188,.133],[1.013,.177,.138],[1.044,.18,.133]]);
  const beltPatch=texture(288,72,(c,w,h)=>{
    c.fillStyle='#18191c';c.fillRect(0,0,w,h);c.fillStyle='#eee';
    c.font='italic 900 45px Arial';c.textAlign='center';c.fillText(PILOTS[id].name.toUpperCase(),144,54);
  });
  mesh(body,new T.PlaneGeometry(.151,.04),basic(0xffffff,{map:beltPatch}),0,1.018,.14);
  for(const s of [-1,1]){
    const foot=s*(s>0?.177:.188),fwd=s>0?.048:-.048;
    // Keep knee and shin on the same weight-bearing axis. The jumpsuit
    // hangs past the ankle, with just a little slack over the boot.
    const leg=[];
    for(let j=0;j<=46;j++){
      const u=j/46,y=.145+.846*u;
      const bulge=(at,w)=>Math.exp(-((y-at)**2)/(w*w));
      const thigh=bulge(.824,.198),calf=bulge(.36,.127);
      const rx=.087+.025*thigh+.006*calf+.005*bulge(.188,.054)-.01*bulge(.998,.055);
      const rz=.097+.036*thigh+.009*calf+.008*bulge(.519,.079);
      const x=foot*(1-u)+.087*s*u+.006*s*Math.sin(u*Math.PI);
      const z=fwd*(1-u**1.5)+.028*bulge(.523,.157)-.008*calf;
      leg.push([y,rx,rz,x,z]);
    }
    loft(body,trouser,leg);
    sleeve(body,leather,[foot,.05,fwd],[foot,.219,fwd],[[0,.079],[.73,.086],[1,.084]]);
    sleeve(body,suit,[foot,.109,fwd],[foot,.157,fwd],[[0,.081],[.66,.083]]);
    const boot=pad(body,leather,foot,.078,fwd+.054,.075,.069,.156);
    boot.rotation.y=s*.15;
    pad(body,black,foot,.035,fwd+.054,.079,.032,.162).rotation.y=s*.15;
    pad(body,suit,foot,.099,fwd+.116,.072,.025,.073);
    const resting=kit.pose===0;
    const shoulder=[s*.213,1.428,0];
    const elbow=resting?[s*.353,1.169,-.044]:[s*.263,1.128,-.036];
    const wrist=resting?[s*.216,1.05,.08]:[s*.241,.865,.057];
    pad(body,suit,...shoulder,.086,.084,.099);
    sleeve(body,black,[s*.072,1.512,.017],[s*.238,1.456,.01],[[0,.045],[.69,.062],[1,.031]]);
    sleeve(body,suit,shoulder,elbow,[[0,.091],[.37,.089],[.47,.081],[.56,.087],[.59,.078],[.71,.085],[.79,.075],[.85,.079],[.923,.07],[1,.073]]);
    sleeve(body,black,shoulder,elbow,[[.08,.093],[.37,.09]]);
    sleeve(body,trim,shoulder,elbow,[[.38,.092],[.43,.089]]);
    pad(body,suit,...elbow,.074,.08,.074);
    sleeve(body,black,elbow,wrist,[[0,.068],[.32,.068],[.77,.05],[1,.046]]);
    sleeve(body,suit,elbow,wrist,[[.093,.073],[.19,.079],[.27,.072],[.32,.078],[.39,.071],[.46,.076],[.57,.066],[.66,.064]]);
    sleeve(body,trim,elbow,wrist,[[.71,.057],[.76,.054]]);
    const hand=new T.Group();hand.position.set(...wrist);
    hand.rotation.z=resting?-s*.72:-s*.09;
    hand.rotation.y=resting?s*.67:s*1.12;
    pad(hand,leather,0,-.024,0,.051,.067,.045);
    pad(hand,suit,0,-.032,.04,.036,.026,.008);
    for(let k=0;k<3;k++)pad(hand,black,k*.013-.014,-.032,.048,.004,.014,.003).rotation.z=-.42;
    for(let j=0;j<4;j++)pad(hand,black,j*.019-.029,-.087,.002,.013,.043-Math.abs(1-j)*.004,.022);
    pad(hand,black,-s*.039,-.055,-.015,.019,.04,.021);
    hand.scale.set(1.02,1.1,1.11);hand.updateMatrix();
    for(const m of [...hand.children]){m.applyMatrix4(hand.matrix);body.add(m)}
  }
  headgear(head,kit,black,trim);head.position.set(0,1.713,.017);
  head.rotation.set(.055,id===0?.12:id===1?-.14:.255,-.023);
  batch(body);
  const shadow=mesh(group,new T.PlaneGeometry(1.48,.93),basic(0x00010a,{map:shade,transparent:true,opacity:.93,depthWrite:false}),0,.015,0);
  shadow.rotation.x=-Math.PI/2;
  group.position.set(-23.88,0,66.69);
  group.rotation.y=1.69;
  group.userData.idle=seconds=>{
    const breath=Math.sin(seconds*2.35);
    body.scale.y=1+breath*.003;
    head.position.y=1.713+.0045*breath;
    head.rotation.x=.137+.022*Math.sin(seconds*2.2);
    head.rotation.y=.108+(id-1)*.122+Math.sin(seconds*.87)*.128;
  };
  return group;
}
