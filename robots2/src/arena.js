import * as T from 'three';
import {BASE_EDGE as EDGE,BASE_START as START} from './hazards.js';
import {random} from './roster.js';
import {texture,steel,lit,mesh,group,glow,box,cyl,bar,dark,black,iron,batch} from './parts.js';
const pi=Math.PI;
function floor(){
  const map=texture(2048,2048,(c,w,h)=>{
    const r=random(461);
    c.fillStyle='#373c43';c.fillRect(0,0,w,h);
    for(let i=0;i<8;i++)for(let j=0;j<8;j++){
      const x=i*256,y=j*256;
      c.fillStyle='rgba(0,0,0,'+r()*.23+')';
      c.fillRect(x,y,256,256);
      c.fillStyle='#181b21';c.fillRect(x,y,256,3);c.fillRect(x,y,3,256);
      c.fillStyle='#838596';c.fillRect(x,y+3,256,1);c.fillRect(x+3,y,1,256);
      for(const a of [10,246])for(const b of [10,246]){
        c.fillStyle='#191d23';c.beginPath();c.arc(x+a,y+b,4,0,2*pi);c.fill();
        c.fillStyle='#727684';c.fillRect(x+a-2,y+b,4,1);
      }
    }
    function ring(x,y,r,width,color){
      c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.arc(x,y,r,0,pi*2);c.stroke();
    }
    c.translate(1024,1024);
    ring(0,0,780,10,'#acb0b3');ring(0,0,752,2,'#acb0b3');
    ring(0,0,175,8,'#929294');ring(0,0,188,2,'#929294');
    c.fillStyle='#818893';c.fillRect(-3,-752,6,1504);
    for(let j=0;j<8;j++){
      c.save();c.rotate(j*pi/4);
      for(let i=-16;i<16;i++){
        c.fillStyle=i%2?'#272932':'#ebad31';
        c.beginPath();c.moveTo(i*21,799);c.lineTo(i*21+21,799);c.lineTo(i*21+49,845);c.lineTo(i*21+28,845);c.fill();
      }
      c.restore();
    }
    for(const s of [-1,1]){
      const x=s*START*128,color=s===1?'#289bff':'#ff4126';
      ring(x,0,268,8,color);ring(x,0,250,2,color);
      ring(x,0,281,3,'#b3bcca');
      c.setLineDash([6,14]);ring(x,0,289,9,'#929599');c.setLineDash([]);
      c.fillStyle=s===1?'#086ecc0e':'#dc27130d';
      c.beginPath();c.arc(x,0,265,0,2*pi);c.fill();
      for(const side of [-1,1])for(let i=-3;i<=3;i++){
        c.fillStyle=color;c.fillRect(x+i*21,side*273,15,side*18);
      }
    }
    c.save();c.textAlign='center';c.transform(1,0,-.17,1,0,0);
    c.font='900 48px Arial';c.fillStyle='#d3d5d98c';c.fillText('IRONCLASH',-1,15);
    c.restore();
    for(let i=0;i<122;i++){
      const x=(r()-.5)*1470,y=(r()-.5)*1470,a=pi*r()*2;
      const radius=80+r()*590,length=r()*1.34+.1;
      for(let q=0;q<10;q++){
        c.beginPath();c.arc(x,y,radius+q*3.2,a,a+length);
        c.strokeStyle='rgba(4,5,7,'+r()*.24+')';c.lineWidth=.85+3*r();c.stroke();
      }
    }
    for(let i=0;i<21500;i++){
      const x=r()*w-1024,y=r()*h-1024;
      c.beginPath();c.strokeStyle=r()<.5?'#07090e68':'#e5e9f12c';c.lineWidth=.3+r()*1.7;
      c.moveTo(x,y);c.lineTo(x+(r()-.5)*208,y+(r()-.5)*208);c.stroke();
    }
    const data=c.getImageData(0,0,w,h),a=data.data;
    for(let i=0;i<a.length;i+=4){
      const noise=(r()-.5)*37,mul=r()<.054?.46:1;
      for(let j=0;j<3;j++)a[i+j]=a[i+j]*mul+noise;
    }
    c.putImageData(data,0,0);
  });
  const scuff=texture(1024,1024,(c,w,h)=>{
    const rand=random(1048);
    c.fillStyle='#9f9f9f';c.fillRect(0,0,w,h);
    for(let i=0;i<4200;i++){
      const x=rand()*w,y=rand()*h;
      const g=c.createRadialGradient(x,y,0,x,y,1+rand()**3*97);
      g.addColorStop(0,rand()>.51?'#ffffff64':'#0000006e');g.addColorStop(1,'#8880');
      c.fillStyle=g;c.fillRect(x-100,y-100,200,200);
    }
    for(let i=0;i<36000;i++){
      c.fillStyle=rand()>.5?'#ffffff40':'#00000045';
      c.fillRect(rand()*w,rand()*h,rand()**3*13+.4,.3+rand());
    }
  });
  scuff.colorSpace=T.NoColorSpace;
  const mat=steel(0xe2e4e6,.64,.78,map);mat.bumpMap=map;mat.bumpScale=.009;mat.roughnessMap=scuff;
  return mat;
}
function stands(){
  return texture(1536,512,(c,w,h)=>{
    const r=random(73);
    c.fillStyle='#080914';c.fillRect(0,0,w,h);
    for(let j=0;j<8;j++){
      const y=j*58+41;
      c.fillStyle='#242835';c.fillRect(0,y,w,7);
      for(let i=0;i<81;i++){
        const x=i*19;
        c.fillStyle=['#12151b','#1d1b25','#141723','#161b28'][Math.floor(r()*4)];
        c.fillRect(x,y-20,14,20);c.fillRect(x+3,y-28,8,11);
      }
    }
    c.globalCompositeOperation='lighter';
    for(let i=0;i<1350;i++){
      const x=r()*w,y=r()*h,a=r()**5;
      c.fillStyle=['#b6bcd4','#e77761','#5395c4','#d4d7ff'][Math.floor(r()*4)];
      c.globalAlpha=.07+a*.68;
      c.beginPath();c.arc(x,y,1+r()*2,0,pi*2);c.fill();
      c.globalAlpha=.03+a*.088;c.beginPath();c.arc(x,y,4+r()*6,0,pi*2);c.fill();
    }
  });
}
export function arena(parent){
  const scene=group(parent);
  const pool=group(scene),rows=lit(0xffffff);rows.map=stands();
  // Limit the painted deck to the inside of the fence. The outside
  // service walkway and kick plates remain visible through the cutaway.
  const deckGeo=new T.CircleGeometry(EDGE/Math.cos(pi/8),8,pi/8);
  const pos=deckGeo.attributes.position,uv=deckGeo.attributes.uv;
  for(let i=0;i<pos.count;i++)uv.setXY(i,.5+pos.getX(i)/16,.5+pos.getY(i)/16);
  const deck=mesh(pool,deckGeo,floor());deck.receiveShadow=true;
  const grate=texture(512,512,(c,w,h)=>{
    const r=random(3701);
    c.fillStyle='#06080c';c.fillRect(0,0,w,h);
    for(let i=0;i<32;i++){
      c.fillStyle=i%8?'#181c24':'#2d323e';c.fillRect(i*16,0,3,h);
      c.fillStyle='#202630';c.fillRect(0,i*16,w,6);
      c.fillStyle='#414754';c.fillRect(0,i*16,w,1);
    }
    for(let i=0;i<1100;i++){
      c.fillStyle=r()<.5?'#0005':'#81819020';c.fillRect(r()*w,r()*h,3+r()*49,r()*2);
    }
    for(const x of [1,498]){
      c.fillStyle='#292d35';c.fillRect(x,0,13,h);
      for(let y=16;y<h;y+=64){c.fillStyle='#0a0c11';c.fillRect(x+4,y,5,5)}
    }
  });
  grate.wrapS=grate.wrapT=T.RepeatWrapping;grate.repeat.set(28,28);
  const walkway=mesh(pool,new T.PlaneGeometry(58,58),steel(0x939daa,.51,.86,grate),0,-.045,0);
  walkway.rotation.x=-pi/2;
  const trim=group(scene);
  deck.rotation.x=-pi/2;
  const r=random(652);
  const stripes=[lit(0xff2307),lit(0x008aff)],panels=[lit(0x55150f),lit(0x063471)];
  const lamp=lit(0xe4eeff);lamp.color.multiplyScalar(6.8);
  stripes.forEach(s=>s.color.multiplyScalar(3.1));
  const banner=lit(0xf4f5ff);
  banner.map=texture(1024,128,c=>{
    c.fillStyle='#11151b';c.fillRect(0,0,1024,128);
    c.fillStyle='#dadfe4';c.font='italic 1000 91px Arial';c.textAlign='center';c.fillText('IRONCLASH',512,96);
    for(let i=0;i<1024;i+=5){c.fillStyle='#0d101744';c.fillRect(i,0,2,128)}
    for(let i=0;i<128;i+=4)c.fillRect(0,i,1024,1);
    c.transform(1,0,-.3,1,0,0);c.fillStyle='#ffae18';
    for(let i=0;i<3;i++)for(const x of [88,866])c.fillRect(x+i*46,22,28,84);
  });
  const fence=lit(0xffffff);
  fence.map=texture(512,256,(c,w,h)=>{
    c.strokeStyle='#050811ee';c.lineWidth=3;
    for(let i=-h;i<w+h;i+=36)for(const d of [-1,1]){
      c.beginPath();c.moveTo(i,0);c.lineTo(i+d*h,h);c.stroke();
    }
  });
  fence.alphaTest=.36;fence.side=T.DoubleSide;
  const walls=[];
  for(let i=0;i<8;i++){
    const wall=group(scene);walls.push(wall);wall.rotation.y=i*pi/4;
    const structure=group(wall);
    const len=2*EDGE*Math.tan(pi/8);
    const mat=(i===0||i===4)?iron:panels[i>4?1:0];
    const side=i>4?1:0;
    const sill=group(trim);sill.rotation.y=wall.rotation.y;
    box(sill,iron,0,.077,-EDGE-.147,len+.224,.206,.325);
    box(sill,stripes[side],0,.187,-EDGE-.104,len,.021,.058);
    for(const d of [1.53,1.72,3.83]){
      const span=2*(EDGE+d)*Math.tan(pi/8);
      box(sill,dark,0,.001,-EDGE-d,span,.132,.107);
      if(d!==1.72)for(let n=-4;n<=4;n++){
        box(sill,panels[side],n*span/9,.071,-EDGE-d,span/10,.01,.067);
        box(sill,stripes[side],n*span/9,.078,-EDGE-d,span/48,.009,.038);
      }
    }
    for(let j=0;j<20;j++){
      box(sill,dark,(j-9.5)*.298,.033,-EDGE-.54,.258,.16,.43);
      box(sill,iron,(j-9.5)*.311,.003,-EDGE-1.11,.152,.118,.63);
    }
    mesh(structure,new T.PlaneGeometry(11.02,6.6),rows,0,3.8,-13);
    for(const s of [-1,1]){
      const x=s*2.39;
      for(let a=0;a<3;a++){
        box(structure,black,x,2.65+a*1.35,-EDGE-2.27,3.75,.28,.3);
        box(structure,stripes[i===0&&s<0?0:side],x,2.65+a*1.35,-EDGE-2.07,3.68,.041,.08);
      }
      bar(structure,iron,[s*2.56,0,-EDGE-1.6],[s*2.56,7.15,-EDGE-1.6],.112);
      for(let k=0;k<6;k++)bar(structure,dark,[s*2.56,k,-EDGE-1.6],[s*1.66,k+1,-EDGE-1.6],.046);
    }
    mesh(structure,new T.PlaneGeometry(3.12,.39),banner,0,.54,-EDGE+.154);
    for(let j=-8;j<=8;j++)box(structure,iron,j*.323,.139,-EDGE+.072,.19,.107,.099);
    box(structure,dark,0,.49,-EDGE-.128,len,.98,.276);
    box(structure,mat,0,.575,-EDGE+.017,len,.58,.057);
    mesh(structure,new T.PlaneGeometry(len,2.87),fence,0,2.35,-EDGE-.14);
    for(const y of [.14,1.017,3.8])box(structure,iron,0,y,-EDGE-.066,len,.089,.242);
    for(let j=-4;j<=4;j++){
      const x=j*len/9;
      const col=(i===4||i===0)?(j<0?0:1):side;
      box(structure,black,x,.557,-EDGE+.055,.57,.53,.077,.034);
      for(let k=0;k<4;k++)box(structure,mat,x-.157+k*.101,.58,-EDGE+.1,.061,.274,.021).rotation.z=-.49;
      for(const y of [.224,.886,1.114,3.862])box(structure,stripes[col],x,y,-EDGE+.056,.591,.049,.043);
      if(j%2===0)glow(wall,x,.92,-EDGE+.15,col?0x006aff:0xff2805,2.9,.85,.57);
    }
    for(const j of [-1,0,1]){
      const x=len*.5*j;
      box(structure,dark,x,2.26,-EDGE-.09,.154,4.52,.23);
      box(structure,iron,x,1.555,-EDGE+.04,.193,.97,.125);
      for(const y of [1.32,1.71])box(structure,stripes[i===4&&j>0?1:side],x,y,-EDGE+.125,.118,.24,.046);
    }
    for(const y of [3.95,4.33,6.17])cyl(structure,iron,0,y,-EDGE-.5,.067,len+1.24,'x',8);
    for(let j=-9;j<9;j++){
      bar(structure,iron,[j*.355,j%2?3.96:4.33,-EDGE-.52],[(j+1)*.355,j%2?4.33:3.96,-EDGE-.52],.036,6);
    }
    for(const j of [-1,1]){
      const x=j*1.72,col=i===4?(j<0?0:1):side;
      box(structure,dark,x,3.784,-EDGE+.054,1.699,.67,.23);
      for(let u=-2;u<=2;u++)for(const y of [3.651,3.887]){
        cyl(structure,lamp,x+u*.284,y,-EDGE+.20,.091,.069,'z',10);
      }
      glow(wall,x,3.766,-EDGE+.36,0xb0cbff,4.6,2.42,.97);
      glow(wall,x,3.766,-EDGE+.36,col?0x086aff:0xff2813,7,5,.64);
      glow(wall,x,1.78,-EDGE+.36,col?0x085aff:0xff1a07,9.3,5.6,.59);
      for(let k=0;k<6;k++)glow(wall,x+(r()-.5)*2.8,1.31+r()*2.2,-EDGE-.38,0xc7ddff,.055+r()*.24,.12,.84);
    }
    batch(structure);
  }
  batch(trim);
  const update=(camera,scale)=>{
    scene.scale.set(scale,1,scale);
    for(const w of walls){
      // Hide only the intervening sections of the cage when filming from outside.
      const a=w.rotation.y;
      w.visible=-(Math.sin(a)*camera.position.x+Math.cos(a)*camera.position.z)<EDGE*scale-.35;
    }
  };
  return {update,deck};
}
