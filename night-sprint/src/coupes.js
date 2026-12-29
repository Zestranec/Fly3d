import * as T from 'three';
import {entries} from './coupes-data.js';
import {unpack} from './unpack.js';
import {accents} from './garage.js';
import {basic,metal,mesh,beam,box,texture,grid,batch} from './geometry.js';
import {numberMark} from './livery.js';

// V12 Grand Coupe, Widebody Drift Coupe and Hypercar by vinish.dev, CC BY 4.0.
// Measurements are in the common car frame after conversion (see CREDITS.md).
const specs=[
  {id:'V12',door:[-.09,.376,.435],back:[-2.283,.578,.547],nose:[2.289,.254],brake:[-2.221,.765,.689],visor:[.002,.164,.174]},
  {id:'RS',door:[.013,.366,.442],back:[-2.252,.579,.54],nose:[2.248,.272],brake:[-2.153,.745,.719],visor:[.044,.115,.152]},
  {id:'LM',door:[.098,.298,.408],back:[-2.303,.687,.47],nose:[2.302,.253],brake:[-2.23,.717,.597],visor:[.055,.42,.198]}
];
let models;
export async function loadCoupes(){
  models=await Promise.all(entries.map(async(entry,i)=>{
    const pieces=await unpack(entry);
    for(const {m,g} of pieces){
      if(m.startsWith('Mesh_')){
        const {position:p,uv}=g.attributes;
        for(let j=0;j<p.count;j++)uv.setXY(j,p.getZ(j)*7,p.getY(j)*7);
      }
    }
    const panels=pieces.find(p=>p.m.startsWith('Paint_')&&p.m!=='Paint_Black').g;
    const [x,y,size]=specs[i].door;
    // Use the actual door triangles so the number hugs the compound curves.
    // Cut out both decals once. Keep the two reading directions independent.
    const door=panels.clone(),{position:p,uv}=door.attributes,indices=[];
    for(let k=0;k<door.index.count;k+=3){
      const ids=[0,1,2].map(j=>door.index.getX(k+j));
      if(ids.every(j=>Math.abs(p.getZ(j))>.61) && ids.some(j=>Math.abs(p.getX(j)-x)<.66 && p.getY(j)<.87))indices.push(...ids);
    }
    door.setIndex(indices);
    for(let j=0;j<p.count;j++){
      uv.setXY(j,.5+Math.sign(p.getZ(j))*(p.getX(j)-x)/(size*2),(p.getY(j)-y)/size);
    }
    const glass=pieces.find(p=>p.m==='Glass').g;
    const strip=glass.clone(),pts=strip.attributes.position,top=[];
    const [start,bend,depth]=specs[i].visor;
    for(let k=0;k<pts.count;k++){
      const z=pts.getZ(k),along=pts.getX(k)-start-bend*z*z;
      strip.attributes.uv.setXY(k,.5-z/1.26,1-along/depth);
    }
    for(let k=0;k<strip.index.count;k+=3){
      const face=[0,1,2].map(j=>strip.index.getX(k+j));
      // Side panes share the material with the windscreen.
      if(face.every(j=>pts.getY(j)>.9 && Math.abs(strip.attributes.normal.getZ(j))<.5)
        &&face.some(j=>pts.getX(j)>0 && pts.getX(j)<.51))top.push(...face);
    }
    strip.setIndex(top);
    return {pieces,door,strip,axles:entry.axles};
  }));
}

function grilleMap() {
  const tile=texture(128,128,c=>{
    c.fillStyle='#030509';c.fillRect(0,0,128,128);
    c.strokeStyle='#42444a';c.lineWidth=2;
    for(let row=0;row<10;row++)for(let col=-1;col<6;col++){
      const x=col*32+(row%2)*16,y=row*16;
      c.beginPath();
      for(let i=0;i<6;i++)c.lineTo(x+Math.sin(i*Math.PI/3)*18.5,y+Math.cos(i*Math.PI/3)*10.68);
      c.closePath();c.stroke();
    }
  });
  tile.wrapS=tile.wrapT=T.RepeatWrapping;
  return tile;
}
const net=grilleMap();
function finish(car,paint){
  const gloss=metal(0x10131a,.24,.46),fabric=metal(0x21242a,.86,.04);
  const dark=metal(0x101218,.6,.09),gap=basic(0x06080b);
  const alloy=metal(0xced1d6,.22,.85),steel=metal(0x838991,.42,.76);
  const window=metal(0x102134,.063,.34,{transparent:true,opacity:.58,depthWrite:false,envMapIntensity:1.55});
  const amber=metal(0xf69413,.26,.45),led=basic(0xfcffff),stop=basic(0xff1716);
  led.color.setRGB(3.9,5.1,6.8);stop.color.setRGB(4.5,.025,.007);
  const lamps=metal(0xc8dfff,.104,.55,{transparent:true,opacity:.19,depthWrite:false});
  const red=metal(0x92020e,.18,.39);
  const tint=metal(0xb90a0e,.13,.51,{transparent:true,opacity:.38,depthWrite:false});
  const base=metal(car.color,.29,.45),accent=metal(car.stripe?accents[car.accent]:car.color,.3,.53);
  const rims=metal([0x50545c,0xe2e5e9,0xe0a362][car.rims],.245,.79);
  const tire=metal(0x141519,.79,.05),grille=basic(0xffffff,{map:net});
  const materials={
    Paint_Black:paint,Glass:window,Gap:gap,Frit:gap,Seal:dark,Piano:gloss,Carbon:gloss,
    Lens:lamps,Lens_Red:tint,LED:led,LED_Red:stop,Projector:alloy,Reflector:red,
    Lamp_RedDark:red,Lamp_Amber:amber,Mesh_Hex:grille,Mesh_Chrome:grille,
    Lamp_Black:gap,Lamp_Wall:gloss,Grille_Frame:gloss,Exhaust:steel,
    Mirror:alloy,Chrome:alloy,Alu:alloy,Steel:steel,Bolt:steel,Cast:steel,
    Disc:steel,Disc_Hat:dark,Cap:accent,Caliper_Red:red,Caliper_Yellow:amber,
    Tyre:tire,Tread_Sport:tire,Sidewall:tire,Seat:fabric,Seat_Tan:fabric,Seat_Cream:fabric,
    Seat_Insert:base,Seat_Insert_Tan:base,Seat_Insert_Cream:base,Belt_Red:red,Trim:fabric,Skin:fabric
  };
  function material(m,wheel) {
    if(m.startsWith('Paint_'))return paint;
    if(m.startsWith('Alloy')){
      if(!wheel)return steel;
      if(car.shape!==0 && m==='Alloy_Dark')return gloss;
      return rims;
    }
    return materials[m]??dark;
  }
  return {gloss,accent,material};
}

function aero(body,spec,wing,gloss,accent) {
  const rs=spec.id==='RS',lm=spec.id==='LM';
  // RS has its own bolt-on wing. V12 and LM take different GT wings.
  if(wing && !rs){
    const high=lm?1.151:1.33,post=lm?.482:.546,mid=lm?-2.01:-2.074;
    for(const sign of [-1,1]){
      const z=post*sign;
      beam(body,gloss,[-1.85,lm?.799:.865,z],[mid+.04,high-.014,z],.085,.034);
      beam(body,gloss,[mid+.04,high-.024,z],[mid-.12,high+.022,z],.048,.033);
      const end=box(body,gloss,mid,high,sign*.984,.383,.166,.024);
      end.rotation.z=lm?.108:-.128;
      beam(body,accent,[mid-.185,high+(lm?.058:.099),sign*.997],[mid+.185,high+(lm?.096:.052),sign*.997],.016,.008);
    }
    mesh(body,grid(12,32,(u,v)=>[mid+.351*(u-.5)+.055*Math.sin(v*Math.PI),
      high+.028*Math.cos(u*Math.PI)-.048*Math.sin(v*Math.PI),1.974*(v-.5)]),gloss);
  }
  // Follow the mouth of each air dam and the narrowing waist of the sills.
  const lip=lm?2.33:rs?2.267:2.302;
  const carbon=metal(0x171a20,.51,.38);
  const nose=(u,h,d=0)=>{
    const z=u*2-1;
    return [lip-.195*z*z-.285*z**6-d,h+.015*z**4,z*(.95-d*.33)];
  };
  mesh(body,grid(64,2,(u,v)=>nose(u,.132+.024*v,.325*v)),carbon);
  mesh(body,grid(64,1,(u,v)=>nose(u,.092+.041*v)),carbon);
  mesh(body,grid(64,1,(u,v)=>nose(u,.098+.009*v,-.001)),accent);
  for(const s of [-1,1]){
    const a=lm?-.944:-.808,b=lm?.91:rs?.876:.97;
    const line=(u,h,d=0)=>[a+(b-a)*u,h+.014*u,s*(.916+.065*(1-u)**3+.027*u**3-d)];
    mesh(body,grid(16,2,(u,v)=>line(u,.144+.066*v,.192*v)),gloss);
    mesh(body,grid(16,1,(u,v)=>line(u,.096+.049*v)),gloss);
    mesh(body,grid(16,1,(u,v)=>line(u,.101+.009*v,-.001)),accent);
  }
}

// Compact lettering follows the outside tyre wall and rotates with the hub.
const script=texture(512,512,c=>{
  c.translate(256,256);
  c.textAlign='center';c.font='italic 900 18px Arial';c.fillStyle='#e7e2ca';
  for(let i=0;i<2;i++){
    const label='A P E X  •  G T';
    for(const ch of label){c.fillText(ch,0,-227);c.rotate(.043)}
    c.rotate(Math.PI-.043*label.length);
  }
});
const lettering=basic(0xffffff,{map:script,alphaTest:.39});
lettering.userData.shared=true;

function sunstrip(car,spec){
  const map=texture(1024,144,(c,w,h)=>{
    c.fillStyle='#0c1018';c.fillRect(0,7,w,h-14);
    c.fillStyle=accents[car.accent];
    c.fillRect(0,7,109,h-14);c.fillRect(w-109,7,109,h-14);
    c.fillStyle='#f8fcff';c.font='italic 900 78px Arial';c.textAlign='center';
    c.fillText('A P E X    /    '+spec.id,512,100);
  });
  return basic(0xffffff,{map,alphaTest:.48,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
}

export function assembleCoupe(car,group,body,paint,wheels,stops,halo){
  const spec=specs[car.shape],{pieces,door,strip,axles}=models[car.shape];
  const {gloss,accent,material}=finish(car,paint);
  const rims={front:new T.Group(),rear:new T.Group()};
  for(const {id,m,g} of pieces){
    if(id==='wing'&&!car.wing)continue;
    mesh(rims[id]??body,g,material(m,Boolean(rims[id])));
    if(m==='Sidewall'){
      const {position:p}=g.attributes;
      let outer=0;
      for(let j=0;j<p.count;j++)outer=Math.min(outer,p.getZ(j));
      const d=2*axles[id==='front'?0:1][1];
      mesh(rims[id],new T.PlaneGeometry(d,d),lettering,0,0,outer-.001).rotation.y=Math.PI;
    }
  }
  for(const [i,rim] of Object.values(rims).entries()){
    const [x,radius,z]=axles[i];
    batch(rim,true);
    for(const sign of [-1,1]){
      const holder=new T.Group(),w=rim.clone();
      if(sign===1)w.rotation.y=Math.PI;
      holder.position.set(x,radius,z*sign);holder.add(w);group.add(holder);
      wheels.push({holder,w,front:i===0,radius});
    }
  }
  mesh(body,door,metal(0xffffff,.34,.14,{map:numberMark(car,spec),alphaTest:.49,
    polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));
  if(car.stripe)mesh(body,strip,sunstrip(car,spec));
  aero(body,spec,car.wing,gloss,accent);
  for(const sign of [-1,1]){
    const lamp=new T.Sprite(new T.SpriteMaterial({map:halo,color:0xff1500,blending:T.AdditiveBlending,depthWrite:false,transparent:true}));
    const [x,y,z]=spec.brake;
    lamp.position.set(x,y,z*sign);lamp.scale.set(.79,.346,1);
    group.add(lamp);stops.push(lamp);
  }
  return spec;
}
