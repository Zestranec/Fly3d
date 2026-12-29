import * as T from 'three';
import {basic,mesh,box,beam,grid,batch,texture} from './geometry.js';
import {track,LAP,runoff,racingLine,surfaceWater} from './physics.js';
import {daylight,forest} from './scenery.js';
import {crowd} from './grandstand.js';
import {surfaceMaterial} from './surfaces.js';
import {puddles} from './puddles.js';

function band(group,mat,from,to,n,start=0,end=LAP) {
  const g=grid(Math.ceil((end-start)/.77),1,(u,v)=>{
    const [lane,y]=v===0?from:to;
    const s=start+u*(end-start);
    const p=track(s,lane+(lane>8 ? runoff(s):0));
    return [p.x,p.y+y,p.z,u*n,v];
  });
  if(mat.map)mat.map.wrapS=T.RepeatWrapping;
  mesh(group,g,mat);
}

function banner(label,ground='#13191c',color='#f8fcff'){
  return basic(0xffffff,{map:texture(1024,128,(c,w,h)=>{
    c.fillStyle=ground;c.fillRect(0,0,w,h);
    c.fillStyle=color;c.font='italic 1000 91px Arial';c.textAlign='center';c.fillText(label,w/2,99);
    for(const x of [18,908])for(let i=0;i<3;i++){
      c.save();c.transform(1,0,-.32,1,x+26+i*26,19);c.fillRect(0,0,16,90);c.restore();
    }
  })});
}

function paddock(group){
  const concrete=basic(0x899498),steel=basic(0x313e47),wall=basic(0xdce3e4),roof=basic(0x344354);
  const glass=basic(0xffffff,{map:texture(512,256,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,0,h);
    for(const [a,b] of [[0,'#5d8195'],[.47,'#324251'],[.58,'#17202f'],[1,'#60879e']])g.addColorStop(a,b);
    c.fillStyle=g;c.fillRect(0,0,w,h);
    for(let i=0;i<4;i++){
      c.fillStyle='#20262e';c.fillRect(i*128,0,10,h);
      c.fillStyle='#ffffff38';c.fillRect(10+i*128,0,3,h);
      c.fillStyle='#f8ffff92';c.fillRect(28+i*128,35,81,5);
    }
  })});
  const bay=basic(0xffffff,{map:texture(1024,512,(c,w,h)=>{
    c.fillStyle='#131b26';c.fillRect(0,0,w,h);
    for(let j=0;j<15;j++){
      c.fillStyle='#35404b';c.fillRect(22,j*33,w-44,29);
      c.fillStyle='#4b5864';c.fillRect(22,j*33,w-44,3);
    }
    c.fillStyle='#192235';c.fillRect(0,131,w,131);
    c.fillStyle='#c4f523';c.fillRect(0,256,w,7);
    c.font='italic 1000 91px Arial';c.fillText('APEX',385,223);
    for(const x of [70,695])for(let i=0;i<3;i++){
      c.fillStyle='#050e1d';c.fillRect(x+i*73,162,63,54);
      c.fillStyle='#41506b';c.fillRect(x+i*73,162,63,23);
    }
  })});
  const a=LAP-57,b=LAP+24;
  for(let i=0;i<14;i++){
    const lane=14+i*.85,y=1.3+i*.422;
    band(group,steel,[lane,y],[lane+.85,y],1,a,b);
    band(group,concrete,[lane+.85,y],[lane+.85,y+.422],1,a,b);
  }
  band(group,concrete,[12,-.4],[14,1.3],1,a,b);
  band(group,roof,[27,8],[12,10.5],1,a,b);
  band(group,wall,[12,10.5],[12,10.92],1,a,b);
  band(group,banner('NORTH LOOP','#17212a','#dbf53e'),[12,0],[12,1.24],-6,a,b);
  for(let s=a;s<b;s+=8){
    const p=track(s,23),q=track(s,12),r=track(s,18);
    box(group,steel,p.x,p.y+5,p.z,.25,8.2,.25);
    beam(group,steel,[p.x,p.y+8.54,p.z],[q.x,q.y+10.41,q.z],.22);
    beam(group,steel,[p.x,p.y+7,p.z],[r.x,r.y+9.41,r.z],.22);
    box(group,wall,q.x,q.y+10.15,q.z,4.6,.061,.17);
  }
  band(group,wall,[-14,0],[-14,6.7],1,a,b);
  band(group,glass,[-13.90,3.8],[-13.90,5.92],14,a,b);
  band(group,steel,[-13.96,3.15],[-13.96,3.62],1,a,b);
  band(group,banner('RACE CONTROL','#db4636'),[-13.7,6.13],[-13.7,7.12],8,a,b);
  band(group,roof,[-22,7.3],[-12.6,7.3],1,a,b);
  for(let s=a;s<b-5;s+=6){
    band(group,bay,[-13.92,0],[-13.92,2.95],1,s,s+5.25);
    const p=track(s,-13.76);
    box(group,steel,p.x,p.y+3,p.z,.26,6,.31);
    box(group,wall,p.x,p.y+3.45,p.z,.29,.12,.34);
    const q=track(s+2.6,-13.25);
    box(group,steel,q.x,q.y+3.1,q.z,5.65,.21,1.45).rotation.y=q.yaw;
    box(group,wall,q.x,q.y+2.98,q.z,4.38,.054,.32).rotation.y=q.yaw;
  }
}

export function stadium(scene,world,ground,plants) {
  const direction=ground.sunDirection.value;
  const sky=daylight(scene,ground);
  scene.fog=new T.FogExp2(0x9c94b8,0);
  const vegetation=forest(world,plants,surfaceMaterial(ground),ground.wet);
  const buildings=new T.Group();world.add(buildings);
  paddock(buildings);
  const animate=crowd(world,buildings);
  const pole=basic(0x41494b),rim=basic(0xd1d6d5),dark=basic(0x515960),red=basic(0xe63c26);
  const chain=texture(256,128,c=>{
    c.strokeStyle='rgba(20,35,38,.68)';c.lineWidth=1.5;
    c.beginPath();
    for(let i=-16;i<34;i++){
      c.moveTo(i*15,0);c.lineTo(i*15+92,128);
      c.moveTo(i*15,0);c.lineTo(i*15-92,128);
    }
    c.stroke();
  });
  const fence=basic(0xffffff,{map:chain,transparent:true,opacity:.58,depthWrite:false});
  const chevrons=basic(0xffffff,{map:texture(512,128,(c,w,h)=>{
    c.fillStyle='#faf9ee';c.fillRect(0,0,w,h);c.fillStyle='#ea372a';
    for(let i=0;i<5;i++){
      const x=i*102;c.beginPath();c.moveTo(x,0);c.lineTo(x+61,0);c.lineTo(x+104,64);c.lineTo(x+61,128);
      c.lineTo(x,128);c.lineTo(x+43,64);c.fill();
    }
  })});
  for(const sign of [-1,1]){
    const a=9*sign;
    for(const y of [.12,.42,.72]){
      band(buildings,dark,[a,y],[a-.063*sign,y+.105],1);
      band(buildings,rim,[a-.063*sign,y+.105],[a,y+.25],1);
      band(buildings,pole,[a,y+.25],[a,y+.3],1);
    }
    for(let s=0;s<LAP;s+=4.5){
      const p=track(s,sign*(9.12+(sign>0?runoff(s):0)));
      box(buildings,pole,p.x,p.y+.54,p.z,.13,1.18,.13);
      if(Math.abs(p.curve)>.033 && p.curve*sign>0){
        band(buildings,chevrons,[a,1.16],[a,1.85],Math.sign(p.curve),s,s+3.8);
      }
      if(s%9===0)box(buildings,red,p.x,p.y+1.16,p.z,.16,.17,.16);
    }
    for(const [a,b] of [[63,111],[158,208],[296,349],[462,528]]){
      const side=sign*9.66;
      band(buildings,fence,[side,.94],[side,3.6],(b-a)/4,a,b);
      band(buildings,dark,[side,3.6],[side,3.67],1,a,b);
      for(let s=a;s<b;s+=4.5){
        const p=track(s,side+(sign>0?runoff(s):0));box(buildings,pole,p.x,p.y+1.8,p.z,.066,3.65,.066);
      }
    }
  }
  for(const [s,label] of [[257,'APEX SPRINT'],[533,'FINAL SECTOR']]){
    const p=track(s);
    const mat=banner(label,s===257?'#14202c':'#d92e26',s===257?'#c1fc18':'#f8fcff');
    const portal=new T.Group();
    portal.position.set(p.x,p.y,p.z);portal.rotation.y=p.yaw;
    for(const side of [-1,1]){
      const z=side===1?10+runoff(s):-10;
      box(portal,pole,0,3.4,z,.46,7.5,.46);
      for(let j=0;j<6;j++)beam(portal,dark,[-.48,1+j,z],[.48,2+j,z],.086);
      box(portal,pole,0,6.69,side*5,.83,1.79,10.4);
      mesh(portal,new T.PlaneGeometry(19.96,1.66),mat,side*.44,6.7,0).rotation.y=side*Math.PI/2;
    }
    if(runoff(s))box(portal,pole,0,6.69,10+runoff(s)/2,.83,1.79,runoff(s));
    portal.updateMatrix();
    for(const m of [...portal.children]){m.applyMatrix4(portal.matrix);buildings.add(m)}
  }
  batch(buildings);
  for(const object of buildings.children)object.castShadow=!object.material.transparent;
  const fill=new T.HemisphereLight(0xc2d1ff,0x928996,1.9);
  const sun=new T.DirectionalLight(0xffce88,3.8);
  sun.castShadow=true;
  const size=matchMedia('(pointer:coarse)').matches?1024:2048;
  const extent=34;
  sun.shadow.mapSize.set(size,size);
  Object.assign(sun.shadow.camera,{left:-extent,right:extent,top:extent,bottom:-extent,near:1,far:186});
  sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.023;sun.shadow.bias=-.0002;
  scene.add(fill,sun,sun.target);
  // Anchor the shadow camera to light-space texels. A continuously moving
  // frustum makes thin fence posts and the tree canopy shimmer at speed.
  const right=new T.Vector3().crossVectors(sun.up,direction).normalize();
  const up=new T.Vector3().crossVectors(direction,right);
  const texel=2*extent/size;
  function update(camera,wet,p,dt,t){
    animate(t,wet);
    const target=sun.target.position;
    target.set(p.x,p.y,p.z);
    const yaw=p.roadYaw;
    target.x+=Math.cos(yaw)*8;
    target.z-=Math.sin(yaw)*8;
    for(const axis of [right,up]){
      const c=target.dot(axis);
      target.addScaledVector(axis,Math.round(c/texel)*texel-c);
    }
    sun.position.copy(target).addScaledVector(direction,94);
    camera.layers.enable(1);
    vegetation(camera,target,dt);
    sky.position.copy(camera.position);
    scene.environmentIntensity=.96-wet*.23;
    sun.intensity=4.5-4.24*wet;fill.intensity=2.19+wet*.58;
  }
  return {update,sun};
}

export function road(scene,reflection,ground) {
  // The R/G channels store water for the drying/rain presets. B stores
  // distance to the very same racing line that the drivers aim for.
  const w=1024,h=128,data=new Uint8Array(w*h*4);
  for(let i=0;i<w;i++){
    const s=(i+.5)*LAP/w,line=racingLine(s),rain=surfaceWater(s,0,1);
    for(let j=0;j<h;j++){
      const z=(j+.5)/h*20-10,k=4*(i+j*w);
      data[k]=Math.round(255*surfaceWater(s,z,.47));
      data[k+1]=Math.round(255*rain);
      data[k+2]=Math.min(255,Math.round(40*Math.abs(z-line)));data[k+3]=255;
    }
  }
  const film=new T.DataTexture(data,w,h);
  const pools=new T.DataTexture(puddles.field,puddles.width,puddles.height,T.RedFormat);
  for(const texture of [film,pools]){
    texture.wrapS=T.RepeatWrapping;texture.magFilter=texture.minFilter=T.LinearFilter;texture.needsUpdate=true;
  }
  const poolTime={value:0},evaporation={value:1};
  const screen=new T.Vector2();
  const mat=surfaceMaterial({...ground,film:{value:film},pools:{value:pools},poolTime,evaporation,
    mirror:{value:reflection.texture},screen:{value:screen}},true);
  const asphalt=mesh(scene,grid(1220,4,(u,v)=>{
    const z=-9.45+v*(18.9+runoff(u*LAP)), p=track(u*LAP,z);
    return [p.x,p.y,p.z,u*LAP,z];
  }),mat);
  const base=mesh(scene,new T.PlaneGeometry(1040,1040),basic(0x4c6037),0,-9,0);
  base.rotation.x=-Math.PI/2;
  asphalt.renderOrder=1;
  asphalt.receiveShadow=true;
  return {screen,asphalt,base,poolTime,evaporation};
}
