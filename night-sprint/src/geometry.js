import * as T from 'three';
import {mergeGeometries} from '../../vendor/addons/utils/BufferGeometryUtils.js';

export function texture(w,h,draw) {
  const canvas=document.createElement('canvas');
  canvas.width=w; canvas.height=h;
  const ctx=canvas.getContext('2d');
  draw(ctx,w,h);
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=4;
  return map;
}

export function radial(stops) {
  return texture(128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64);
    for(const [k,v] of stops) g.addColorStop(k,'rgba(255,255,255,'+v+')');
    c.fillStyle=g;c.fillRect(0,0,128,128);
  });
}
const shape=new T.BoxGeometry();
export function mesh(group,geometry,mat,x=0,y=0,z=0) {
  const m=new T.Mesh(geometry,mat);
  m.position.set(x,y,z);
  group.add(m);
  return m;
}
export function box(group,mat,x,y,z,w,h,d) {
  const m=mesh(group,shape,mat,x,y,z);
  m.scale.set(w,h,d);
  return m;
}
export function beam(group,mat,a,b,width,depth=width) {
  const v=new T.Vector3(...a), u=new T.Vector3(...b);
  const m=box(group,mat,...v.clone().lerp(u,.5).toArray(),v.distanceTo(u),width,depth);
  m.quaternion.setFromUnitVectors(new T.Vector3(1,0,0),u.sub(v).normalize());
  return m;
}
export const basic=(color,options)=>new T.MeshBasicMaterial({color,side:T.DoubleSide,...options});
export const metal=(color,roughness=.29,metalness=.5,options)=>new T.MeshStandardMaterial({color,roughness,metalness,side:T.DoubleSide,...options});

// Grid with continuous normals. Rows follow v, columns follow u.
export function grid(nx,ny,fn) {
  const g=new T.BufferGeometry(), pos=[],uv=[],idx=[];
  for(let j=0;j<=ny;j++) for(let i=0;i<=nx;i++) {
    const u=i/nx,v=j/ny;
    const [x,y,z,s=u,t=v]=fn(u,v,i,j);
    pos.push(x,y,z);uv.push(s,t);
    if(j&&i) {
      const k=j*(nx+1)+i;
      idx.push(k-nx-2,k-nx-1,k,k-nx-2,k,k-1);
    }
  }
  g.setIndex(idx);
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.computeVertexNormals();
  return g;
}

export function batch(group,keepIndex=false) {
  const mats=new Map();
  for(const m of [...group.children]) {
    if(!m.isMesh || m.userData.dynamic) continue;
    m.updateMatrix();
    if(!mats.has(m.material)) mats.set(m.material,[]);
    const g=m.geometry.index && !keepIndex?m.geometry.toNonIndexed():m.geometry.clone();
    mats.get(m.material).push(g.applyMatrix4(m.matrix));
    group.remove(m);
  }
  for(const [mat,parts] of mats) mesh(group,mergeGeometries(parts),mat);
}
