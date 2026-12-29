import * as T from 'three';
import {basic,mesh,box,grid,texture,batch,beam} from './geometry.js';
import {LAP,track,runoff} from './physics.js';
import {random} from './random.js';

// All seats share the same small set of shapes. Bake the grandstand's roof
// shadow into instance colours so each spectator costs no shadow draw.
function spectators(world){
  const next=random(81176),count=14*120;
  const piece=(shape,n=count)=>{
    const part=new T.InstancedMesh(shape,new T.MeshLambertMaterial(),n);
    part.count=0;world.add(part);part.layers.set(1);
    return part;
  };
  const torsos=piece(new T.CylinderGeometry(.76,1,1,6));
  const heads=piece(new T.IcosahedronGeometry(1,0));
  const caps=piece(new T.CylinderGeometry(.69,1,1,6));
  const arms=piece(new T.CylinderGeometry(.75,1,1,4),count*2);
  const model=new T.Object3D(),color=new T.Color();
  const skin=[0xb78464,0xd99065,0xaf7255,0xf4c198,0x71463d];
  const kit=[0xca451b,0x2257b2,0xf5c240,0x17365b,0x679bc4,0xe8ecf1,0x232e47,0x343862,0x889da7,0xc52430];
  for(let row=0;row<14;row++)for(let col=0;col<120;col++){
    if(col%24<2||next()<.09)continue;
    const s=LAP-57+(col+.4+.23*next())*.675;
    const p=track(s,14.4+row*.85+runoff(s));
    const shirt=kit[Math.floor(kit.length*next())],face=skin[Math.floor(skin.length*next())];
    const y=p.y+1.62+row*.422+next()*.14,light=(.65+next()*.34)*(1-row*.032);
    const add=(part,x,h,z,w,height,d,tint,roll=0)=>{
      model.position.set(p.x+x,y+h,p.z+z);
      model.rotation.set(0,p.yaw,roll);
      model.scale.set(w,height,d);model.updateMatrix();
      part.setMatrixAt(part.count,model.matrix);
      part.setColorAt(part.count++,color.set(tint).multiplyScalar(light));
    };
    add(torsos,0,0,0,.243,.62,.152,shirt);
    add(heads,0,.462,-.042,.149,.181,.159,face);
    add(caps,0,.584,-.065,.149,.117,.169,next()<.34?shirt:0x282126);
    for(const side of [-1,1]){
      const up=next()<.14;
      add(arms,side*.232,up?.41:.031,-.059,.078,up?.55:.39,.082,up?face:shirt,side*(up?-.34:.28));
    }
  }
  for(const part of [torsos,heads,caps,arms])part.computeBoundingSphere();
}

// Stitched panels, alternating fabric gores and a checker band. Kept far
// from the racing surface and removed from the storm preset.
function balloon(x,y,z,scale,accent){
  const group=new T.Group();
  const map=texture(1024,512,(c,w,h)=>{
    c.fillStyle='#192439';c.fillRect(0,0,w,h);
    for(let i=0;i<16;i++){
      const left=i*64;
      c.fillStyle=i%4<2?accent:'#fcf1d8';c.fillRect(left,0,64,134);
      c.fillStyle=accent;c.fillRect(left,146,64,213);
      c.fillStyle='#f9f8ed';c.fillRect(left,184+(i%2)*39,64,39);
      c.fillStyle='#192439';c.fillRect(left,223-(i%2)*39,64,39);
      c.fillStyle='#111824';c.fillRect(left,0,2,h);
      c.fillStyle='#ffffff33';c.fillRect(left+2,0,2,h);
    }
    c.fillStyle=accent;c.fillRect(0,375,w,16);c.fillRect(0,469,w,43);
  });
  const shell=grid(96,32,(u,v)=>{
    const a=2*Math.PI*u;
    const r=(.74*(1-v)+6.65*Math.pow(Math.sin(Math.PI*v),.64)*(.51+.84*v))*
      (1-.037*Math.pow(Math.cos(8*a),6));
    return [r*Math.cos(a),v*16,r*Math.sin(a)];
  });
  mesh(group,shell,new T.MeshStandardMaterial({map,roughness:.86,side:T.DoubleSide}));
  const dark=basic(0x392937);
  box(group,dark,0,-1.96,0,1.3,1.11,1.3);
  box(group,basic(0xad6031),0,-1.61,0,1.35,.17,1.35);
  for(const i of [-.54,.54])for(const j of [-.54,.54])beam(group,dark,[i,0,j],[i,-1.5,j],.058);
  batch(group,true);group.position.set(x,y,z);group.scale.setScalar(scale);
  return group;
}

function pennants(world,buildings){
  const fabric=new T.Group(),clock={value:0};
  const ink=basic(0xffffff,{map:texture(512,512,c=>{
    for(const i of [0,1]){
      c.save();c.translate(i*256,0);c.fillStyle=i?'#b9ed22':'#192035';c.fillRect(0,0,256,512);
      c.fillStyle=i?'#142133':'#f1f5ff';
      c.translate(138,469);c.rotate(-Math.PI/2);
      c.font='italic 1000 113px Arial';c.fillText('APEX',0,36);
      for(let j=0;j<3;j++)c.fillRect(321+j*24,-71,14,109);
      c.restore();
    }
  })});
  ink.onBeforeCompile=shader=>{
    shader.uniforms.wind=clock;
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      vec2 at=vMapUv;
      if(!gl_FrontFacing)at.x=floor(at.x*2.)+.5-at.x;
      diffuseColor*=texture2D(map,at);
    `);
    shader.vertexShader='uniform float wind;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      vec3 transformed=position;
      float v=fract(uv.x*2.);
      float phase=wind*4.+position.x*1.6+position.z+position.y*1.2;
      transformed.xz+=v*vec2(.13,.21)*sin(phase);
      transformed.y+=.059*v*sin(phase*1.7);
    `);
  };
  const steel=basic(0x85909b);
  for(const [offset,side] of [[28,1],[32,-1],[112,-1],[213,1],[282,-1],[355,1],[478,-1],[541,1],[568,-1]]){
    for(let j=0;j<4;j++){
      const s=offset+j*5.45,p=track(s,side*(10.3+(side>0?runoff(s):0)));
      const h=5.2+.22*Math.sin(j+offset);
      box(buildings,steel,p.x,p.y+h*.5,p.z,.075,h,.075);
      mesh(fabric,grid(5,12,(u,v)=>{
        const w=u*1.16*(1-.18*v**6);
        return [.8*w,h-3.85+v*3.85-u*(.34+.48*Math.pow(v,6)),side*.72*w,
          (.01+.98*u+(j%2))*.5,v];
      }),ink,p.x,p.y,p.z).rotation.y=p.yaw;
    }
  }
  batch(fabric,true);world.add(fabric);
  return clock;
}

export function crowd(world,buildings){
  spectators(world);
  const wind=pennants(world,buildings);
  const team=balloon(149,29,111,1.17,'#e94d23'),guest=balloon(132,21,122,.73,'#c7ea2c');
  world.add(team,guest);
  return (t,wet)=>{
    wind.value=t;
    team.visible=guest.visible=wet<.95;
    team.position.x=149-t*.47;guest.position.x=132-t*.37;
    team.position.y=29+Math.sin(.21*t);guest.position.y=21+Math.cos(.25*t);
  };
}
