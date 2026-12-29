import * as T from 'three';
import {basic,metal,mesh,radial,batch,beam} from './geometry.js';
import {roster} from './pilots-data.js';
import {unpack} from './unpack.js';
import {equipment,helmetFinish} from './racewear.js';
import {fabrics} from './garage.js';

// Helmet, bodies and portraits adapted from Mint CC0 originals (CREDITS.md).
const models=[],portraits=[],faces=[];
let cockpitShell;
const shade=radial([[0,1],[.4,.74],[.78,.19],[1,0]]);
export async function loadDrivers(){
  const loader=new T.TextureLoader();
  const packed=await unpack(roster);
  await Promise.all(packed.map(async({id,g})=>{
    models[id]=g;
    if(id===3)cockpitShell=reduceHelmet(g);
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

// Keep the Mint silhouette for the small view through the windscreen.
// Cluster neighbouring vertices once and drop the collapsed triangles.
function reduceHelmet(source){
  const cells=new Map(),vertices=[],indices=[],remap=[];
  const p=source.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const key=Math.round(x*11)+64*Math.round(y*11)+4096*Math.round(z*11);
    if(!cells.has(key)){cells.set(key,vertices.length/3);vertices.push(x,y,z)}
    remap.push(cells.get(key));
  }
  const ids=source.index.array;
  for(let i=0;i<ids.length;i+=3){
    const a=remap[ids[i]],b=remap[ids[i+1]],c=remap[ids[i+2]];
    if(a!==b&&b!==c&&c!==a)indices.push(a,b,c);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  g.setIndex(indices);g.computeVertexNormals();
  return g;
}

export function seatedDriver(kit,{shape,number}){
  const group=new T.Group(),suit=new T.Group();
  // Head, shoulder and steering positions in each model's local frame.
  const [x,y,z,reach]=[[-.3,1.008,-.36,.52],[-.32,1.013,-.356,.51],
    [-.15,.909,-.345,.49],[-.235,.977,-.378,.498],
    [-.135,.972,-.33,.54],[-.195,.91,-.334,.49],
    [-.192,.917,-.321,.5],[-.27,.894,-.328,.5],
    [-.223,1.016,-.338,.50],[-.32,1.011,-.341,.54],[-.124,.895,-.332,.51]][shape];
  const fabric=metal(fabrics[kit.suit],.76,.04),trim=metal(fabrics[kit.trim],.58,.1);
  const leather=metal(0x161b23,.8,.02);
  group.position.set(x,y,z);group.add(suit);
  const head=mesh(group,cockpitShell.clone(),helmetFinish(kit,number,.25));
  head.scale.set(.159,.158,.165);
  const ball=new T.SphereGeometry(1,12,8);
  mesh(suit,ball,fabric,-.044,-.339,0).scale.set(.15,.256,.242);
  mesh(suit,ball,leather,-.019,-.133,0).scale.set(.095,.112,.085);
  const wheel=mesh(suit,new T.TorusGeometry(.144,.019,6,24),leather,reach,-.202,0);
  wheel.rotation.y=Math.PI/2;wheel.rotation.x=.21;
  for(const s of [-1,1]){
    beam(suit,trim,[0,-.17,s*.109],[.11,-.39,s*.072],.042,.022);
    const elbow=[.14,-.33,.23*s],grip=[reach,-.173,.14*s];
    for(const [a,b] of [[[-.03,-.21,.161*s],elbow],[elbow,grip]]){
      const start=new T.Vector3(...a),end=new T.Vector3(...b),dir=end.clone().sub(start);
      const arm=mesh(suit,new T.CapsuleGeometry(.056,dir.length(),3,8),fabric);
      arm.position.copy(start.lerp(end,.5));
      arm.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize());
    }
    mesh(suit,ball,trim,...grip).scale.set(.063,.057,.048);
  }
  // The shoulders, arms, gloves, belts and wheel share a single draw.
  const cloth=new T.MeshLambertMaterial({vertexColors:true});
  for(const part of suit.children){
    const g=part.geometry=part.geometry.clone();
    const colors=new Float32Array(g.attributes.position.count*3);
    for(let i=0;i<colors.length;i+=3)part.material.color.toArray(colors,i);
    g.setAttribute('color',new T.BufferAttribute(colors,3));
    part.material=cloth;
  }
  batch(suit,true);
  group.traverse(part=>{if(part.isMesh)part.layers.set(1)});
  group.userData.turn=p=>{
    head.rotation.set(-p.roll*.65,Math.PI/2+p.steer*.85,.016+p.pitch*.51,'YXZ');
  };
  return group;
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
