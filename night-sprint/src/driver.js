import * as T from 'three';
import {basic,metal,mesh,radial} from './geometry.js';
import {roster} from './pilots-data.js';
import {unpack} from './unpack.js';
import {equipment} from './racewear.js';

// Helmet, bodies and portraits adapted from Mint CC0 originals (CREDITS.md).
const models=[],portraits=[],faces=[];
const shade=radial([[0,1],[.4,.74],[.78,.19],[1,0]]);
export async function loadDrivers(){
  const loader=new T.TextureLoader();
  const packed=await unpack(roster);
  await Promise.all(packed.map(async({id,g})=>{
    models[id]=g;
    if(!roster.textures[id])return;
    const map=await loader.loadAsync('data:image/jpeg;base64,'+roster.textures[id]);
    map.flipY=false;map.colorSpace=T.SRGBColorSpace;
    portraits[id]=map;
    if(id>3){
      const skin=metal(0xffffff,.69,.012,{map,envMapIntensity:.35,side:T.FrontSide});
      skin.userData.shared=true;faces[id]=skin;
    }
  }));
}

export function driver(kit,id,number){
  const group=new T.Group(),root=new T.Group(),neck=new T.Group();
  const {pose}=kit,open=pose===2;
  const {suit,shell}=equipment(kit,id,number,portraits[pose]);
  const main=mesh(root,models[pose].clone(),suit);
  group.add(root);root.add(neck);
  const seal=metal(0x15161c,.81,.04);
  const collar=mesh(root,new T.CylinderGeometry(.078,.103,.063,52),seal,0,1.564,-.021);
  collar.scale.z=.92;
  const seam=mesh(root,new T.TorusGeometry(.078,.003,8,50),metal(0x626677,.65,.09),0,1.593,-.021);
  seam.scale.y=.94;seam.rotation.x=Math.PI/2;
  neck.position.set(0,1.61,-.018);
  if(open){
    mesh(root,new T.CylinderGeometry(.055,.067,.024,48),seal,0,1.595,-.014);
    const face=mesh(neck,models[4+id].clone(),faces[4+id],0,.097,.022);
    face.scale.setScalar([.177,.179,.17][id]);
    const held=mesh(root,models[3].clone(),shell,-.224,1.209,.136);
    held.scale.set(.199,.211,.192);held.rotation.set(-.04,-.11,-.16);
  }else{
    mesh(root,new T.CylinderGeometry(.075,.078,.152,36),seal,0,1.61,-.018);
    mesh(neck,models[3].clone(),shell,0,.089,.026).scale.set(.16,.16,.164);
  }
  root.scale.setScalar([1,.973,.983][id]);
  main.scale.x=1.052;
  const shadow=mesh(group,new T.PlaneGeometry(1.48,.93),basic(0x00010a,{map:shade,transparent:true,opacity:.94,depthWrite:false}),0,.015,0);
  shadow.rotation.x=-Math.PI/2;
  group.position.set(-23.88,0,66.69);
  group.rotation.y=1.69;
  group.userData.idle=seconds=>{
    const t=seconds+id*1.12,breathe=Math.sin(t*1.92);
    main.scale.y=1+breathe*.0023;
    neck.position.y=1.61+breathe*.0036;
    neck.rotation.set(.036+.015*Math.sin(t*1.7),[.095,-.084,.12][id]+Math.sin(t*.79)*.113,-.018);
  };
  return group;
}
