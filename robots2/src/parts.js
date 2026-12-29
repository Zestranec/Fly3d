import * as T from 'three';
import {RoundedBoxGeometry} from '../../vendor/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from '../../vendor/addons/utils/BufferGeometryUtils.js';
import {random} from './roster.js';

export function texture(w,h,draw){
  const c=document.createElement('canvas');c.width=w;c.height=h;
  draw(c.getContext('2d'),w,h);
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;
  return t;
}

const wear=texture(1024,1024,(c,w,h)=>{
  const r=random(817);
  c.fillStyle='#eee';c.fillRect(0,0,w,h);
  for(let i=0;i<119000;i++){
    c.fillStyle='rgba(25,34,41,'+r()*.14+')';
    c.fillRect(r()*w,r()*h,1+3*r(),1+3*r());
  }
  for(let i=0;i<1720;i++){
    const x=r()*w,y=r()*h;
    c.lineWidth=r()*2.2;
    c.strokeStyle=r()<.45?'#ffffff6e':'#1f222647';
    c.beginPath();c.moveTo(x,y);c.lineTo(x+r()**4*136,y-30*r());c.stroke();
  }
  for(let i=0;i<3000;i++){
    c.fillStyle=r()<.6?'#15171a8a':'#ffffffae';
    if(r()<.5)c.fillRect(r()*w,(r()<.5?0:h)-3+6*r(),r()*13,r()*7);
    else c.fillRect((r()<.5?0:w)-3+6*r(),r()*h,r()*7,r()*12);
  }
});
export const steel=(color,metalness=.6,roughness=.36,map=null)=>new T.MeshStandardMaterial({color,roughness,metalness,map});
wear.wrapS=wear.wrapT=T.RepeatWrapping;
export function paint(color){
  const m=new T.MeshPhysicalMaterial({color,map:wear,metalness:.63,roughness:.32,clearcoat:.39,
    clearcoatRoughness:.22,bumpMap:wear,bumpScale:.0016,roughnessMap:wear});
  m.userData.heat={value:0};
  m.onBeforeCompile=shader=>{
    shader.uniforms.charring=m.userData.heat;
    shader.fragmentShader='uniform float charring;\n'+shader.fragmentShader
      .replace('#include <map_fragment>',`
        vec3 grime=texture2D(map,vMapUv).rgb;
        float scar=1.-smoothstep(.17,.46,grime.g);
        float fleck=texture2D(map,vMapUv*3.47).r;
        diffuseColor.rgb=mix(diffuseColor.rgb*(.65+.37*grime.r),vec3(.27,.29,.315),scar);
        diffuseColor.rgb*=.79+.31*fleck;
        float stain=texture2D(map,vMapUv*.41+.064*fleck).r;
        float charred=smoothstep(.03,.52,charring-.87*stain+.39*(1.-grime.r));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.033,.019,.012)*(.28+fleck),charred*.92);
      `)
      .replace('#include <roughnessmap_fragment>',`
        float roughnessFactor=clamp(.19+.17*grime.r+.13*scar-.094*fleck+.44*charred,.16,.92);
      `);
  };
  return m;
}
export const lit=color=>new T.MeshBasicMaterial({color});
export const dark=steel(0x282c33,.81,.39,wear),rubber=steel(0x141519,.03,.77,wear),
  iron=steel(0x646773,.88,.36,wear),silver=steel(0xd0d5da,.93,.24,wear),blade=steel(0xe4eaf3,.92,.19,wear),
  gold=steel(0xe48b32,.82,.29,wear),black=steel(0x090b0d,.41,.58),white=paint(0xebebdf);
for(const m of [silver,blade,iron,dark,rubber]){
  m.bumpMap=wear;m.bumpScale=m===rubber?.0033:.00085;
  m.roughnessMap=wear;
}
const geo=new Map();
function primitive(key,build){
  if(!geo.has(key))geo.set(key,build());
  return geo.get(key);
}
export function attach(p,o,x=0,y=0,z=0){
  p.add(o);o.position.set(x,y,z);return o;
}
export function group(p,...xyz){return attach(p,new T.Group(),...xyz)}
export function mesh(p,g,m,...xyz){return attach(p,new T.Mesh(g,m),...xyz)}
export function box(p,m,x,y,z,w,h,d,r=0){
  if(r)return mesh(p,primitive([w,h,d,r].join(),()=>new RoundedBoxGeometry(w,h,d,1,r)),m,x,y,z);
  const o=mesh(p,primitive('cube',()=>new T.BoxGeometry()),m,x,y,z);
  o.scale.set(w,h,d);return o;
}
export function cyl(p,m,x,y,z,r,h,axis='y',n=16,rt=r){
  if(n>=12&&r>.17)n=Math.max(n,32);
  const o=mesh(p,primitive([n,rt/r].join(),()=>new T.CylinderGeometry(rt/r,1,1,n)),m,x,y,z);
  o.scale.set(r,h,r);
  if(axis==='z')o.rotation.x=Math.PI/2;
  if(axis==='x')o.rotation.z=-Math.PI/2;
  return o;
}
export function bar(p,m,a,b,r,n=10){
  const v=new T.Vector3(...a),d=new T.Vector3(...b).sub(v);
  const o=cyl(p,m,...v.addScaledVector(d,.5).toArray(),r,d.length(),'y',n);
  o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());
  return o;
}
export function plate(p,m,points,depth,z=0,bevel=.012){
  const shape=new T.Shape(points.map(q=>new T.Vector2(...q)));
  const g=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:bevel>0,bevelSize:bevel,bevelThickness:bevel,bevelSegments:2});
  return mesh(p,g,m,0,0,z-depth/2);
}
export function batch(p){
  p.updateWorldMatrix(true,true);
  const byMat=new Map(),inv=p.matrixWorld.clone().invert();
  p.traverse(o=>{
    if(!o.isMesh)return;
    const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();
    g.applyMatrix4(new T.Matrix4().multiplyMatrices(inv,o.matrixWorld));
    // Project the rolled metal onto the dominant face in assembly space.
    // Small fasteners and broad fenders now share the same scratch scale.
    if(o.material.map===wear){
      const {uv,position,normal}=g.attributes;
      for(let j=0;j<position.count;j++){
        const x=position.getX(j),y=position.getY(j),z=position.getZ(j);
        const nx=Math.abs(normal.getX(j)),ny=Math.abs(normal.getY(j)),nz=Math.abs(normal.getZ(j));
        uv.setXY(j,.64*(nx>ny&&nx>nz?z:x),.64*(ny>nx&&ny>nz?z:y));
      }
    }
    if(!byMat.has(o.material))byMat.set(o.material,[]);
    byMat.get(o.material).push(g);
  });
  p.clear();
  for(const [m,gs] of byMat)mesh(p,mergeGeometries(gs),m);
}
export const glowTex=texture(128,128,c=>{
  const g=c.createRadialGradient(64,64,0,64,64,64);
  for(const [t,a] of [[0,1],[.08,.72],[.25,.25],[.5,.075],[1,0]])g.addColorStop(t,'rgba(255,255,255,'+a+')');
  c.fillStyle=g;c.fillRect(0,0,128,128);
});
export function glow(parent,x,y,z,color,w,h=w,opacity=1){
  const o=attach(parent,new T.Sprite(new T.SpriteMaterial({map:glowTex,color,transparent:true,blending:T.AdditiveBlending,opacity,depthWrite:false})),x,y,z);
  o.scale.set(w,h,1);return o;
}
