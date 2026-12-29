import {toSun} from './atmosphere.js';
import * as T from 'three';
import {random} from './random.js';
import {texture} from './geometry.js';
import {LAP,track,runoff,ease} from './physics.js';
import {unpack} from './unpack.js';
import {flora} from './vegetation-data.js';

// Texture just a twig or a spray of leaves, never a whole tree. Each spray
// has its own orientation in the source crown, including under the canopy.
function foliageMap(){
  const r=random(298);
  return texture(1024,1024,c=>{
    c.fillStyle='white';c.fillRect(512,512,512,512);
    function branch(x,y,X,Y,w,color){
      c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke();
    }
    function spray(x,y,X,Y,leafy,size){
      branch(x,y,X,Y,leafy?4:7,'#64583b');
      const a=Math.atan2(Y-y,X-x);
      const n=leafy?12:65;
      for(let j=0;j<n;j++){
        const f=(j+r())/n,u=x+(X-x)*f,v=y+(Y-y)*f;
        const b=a+(j%2?1:-1)*(.36+.92*r());
        const l=size*(.52+.64*r())*(1.-f*.22);
        const tone=.61+r()*.63+f*.23;
        if(leafy){
          c.save();c.translate(u,v);c.rotate(b);
          c.fillStyle='rgb('+[75,101,39].map(x=>x*tone).join(',')+')';
          c.beginPath();c.moveTo(0,0);c.bezierCurveTo(l*.32,l*.48,l*.81,l*.25,l,0);
          c.bezierCurveTo(l*.76,-l*.31,l*.31,-l*.44,0,0);c.fill();
          branch(0,0,l*.86,0,1.8,'#e1eb9766');c.restore();
        }else{
          branch(u,v,u+l*Math.cos(b),v+l*Math.sin(b),1.6+r()*3.8,
            'rgb('+[60,90,54].map(x=>x*tone).join(',')+')');
        }
      }
    }
    for(let tile=0;tile<3;tile++){
      c.save();c.translate(tile===1?512:0,tile===2?512:0);
      c.beginPath();c.rect(8,8,496,496);c.clip();
      const leafy=tile===2;
      branch(256,499,256,50,10,'#53482f');
      for(let i=0;i<17;i++){
        const t=i/17,x=256+(i%2?1:-1)*(104+91*r())*(1-.5*t);
        const y=438-299*t;
        spray(256,y,x,y-50-r()*100,leafy,leafy?51:44);
      }
      spray(256,405,256,38,leafy,leafy?64:72);
      c.restore();
    }
  });
}

export async function loadVegetation(){
  const models=await unpack(flora);
  for(const {g,id} of models){
    const {position:p,uv,normal}=g.attributes;
    const colors=new Float32Array(p.count*3);
    const color=new T.Color();
    for(let i=0;i<p.count;i++){
      const y=p.getY(i),u=uv.getX(i),v=uv.getY(i);
      if(u>.5&&v<.5){
        if(id>=4){
          color.setHex(id===4?0x7d9835:0x92ac45);
          color.multiplyScalar((.19+.83*y)*(.88+.43*normal.getY(i)));
        }else{
          color.setHex(id===3?0x6a5945:0x5d4939);
          color.multiplyScalar(.5+y*.35);
        }
      }else{
        const radius=Math.hypot(p.getX(i)-(id===3?.06:0),p.getZ(i)-(id===3?.15:0));
        const ao=id>=4?.37+.73*y:Math.min(1.18,.16+radius*1.95+.56*y);
        color.setRGB(ao,ao,ao);
      }
      color.toArray(colors,3*i);
    }
    g.setAttribute('color',new T.BufferAttribute(colors,3));
  }
  return models;
}

// Thin, individually bent blades with darker roots and pale tips.
// One patch is instanced along each bank, with a different scale and yaw.
function tufts(r){
  const pos=[],rgb=[],idx=[];
  for(let i=0;i<68;i++){
    const x=(r()-.5)*.8,z=(r()-.5)*.79;
    const angle=r()*6.283,dx=Math.sin(angle),dz=Math.cos(angle);
    const h=(.3+.7*r())*(1-.49*Math.abs(z)),width=.007+.009*r(),lean=.05+.13*r();
    const k=pos.length/3,m=x+lean*.34*dx,n=z+lean*.34*dz;
    pos.push(x-width*dz,-.09,z+width*dx,x+width*dz,-.09,z-width*dx,
      m-width*.62*dz,h*.52,n+width*.62*dx,m+width*.62*dz,h*.52,n-width*.62*dx,
      x+lean*dx,h,z+lean*dz);
    idx.push(k,k+1,k+3,k,k+3,k+2,k+2,k+3,k+4);
    const tint=new T.Color(r()<.07?0xc2b366:r()<.5?0x94aa40:0x729535).multiplyScalar(.7+.5*r());
    for(const light of [.12,.12,.65,.65,1.29])rgb.push(tint.r*light,tint.g*light,tint.b*light);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  geo.setAttribute('normal',new T.Float32BufferAttribute(pos.map((_,i)=>i%3===1?1:0),3));
  geo.setIndex(idx);
  return geo;
}

// Bake soft contact shade into the terrain once. This keeps roots grounded
// outside the moving shadow map without adding another texture or draw.
function shadeRoots(terrain,plants){
  const cells=new Map();
  for(const p of plants){
    const radius=p.id<4?5.8:2.4,x=p.center.x,z=p.center.z;
    for(let i=Math.floor((x-radius)/6);i<=Math.floor((x+radius)/6);i++)
      for(let j=Math.floor((z-radius)/6);j<=Math.floor((z+radius)/6);j++){
        const key=i+256*j;
        if(!cells.has(key))cells.set(key,[]);
        cells.get(key).push({x,z,r2:radius*radius});
      }
  }
  for(const mesh of terrain){
    mesh.material.vertexColors=true;
    const pos=mesh.geometry.attributes.position;
    const colors=new Uint8Array(pos.count*3);
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i),z=pos.getZ(i);
      const near=cells.get(Math.floor(x/6)+256*Math.floor(z/6));
      let light=1;
      if(near)for(const p of near){
        const d=((p.x-x)**2+(p.z-z)**2)/p.r2;
        if(d<1)light=Math.min(light,.29+.71*d);
      }
      colors.fill(255*light,i*3,i*3+3);
    }
    mesh.geometry.setAttribute('color',new T.BufferAttribute(colors,3,true));
  }
}

export function woodland(world,models,lanes,ground,bank,wet,terrain){
  const r=random(561784),coarse=matchMedia('(pointer:coarse)').matches;
  const obj=new T.Object3D(),tint=new T.Color();
  const trees=[],shrubs=[],grass=[];
  const radius=[];
  for(const {id,g} of models){
    const p=g.attributes.position;
    for(let i=0;i<p.count;i++){
      radius[id]=Math.max(radius[id]||0,Math.hypot(p.getX(i),p.getZ(i)));
    }
  }
  const rails=[];
  for(let s=0;s<LAP;s++)rails.push(track(s,-9),track(s,9+runoff(s)));
  function plant(list,id,p,y,width,h,color){
    obj.rotation.y=r()*Math.PI*2;
    if(id!==6){
      let clearance=Infinity;
      for(const rail of rails)clearance=Math.min(clearance,(p.x-rail.x)**2+(p.z-rail.z)**2);
      width=Math.min(width,(Math.sqrt(clearance)-.48)/radius[id]);
      if(width<h*.22)return;
    }
    obj.position.set(p.x,y,p.z);obj.scale.set(width,h,width);obj.updateMatrix();
    list.push({id,center:new T.Vector3(p.x,y+h*.5,p.z),radius:Math.max(width,h),
      matrix:obj.matrix.clone(),tint:color.clone()});
  }
  // Reject trees on the other side of a hairpin too, including the runoff
  // and paddock. Keep a corridor for the high outside camera on collisions.
  const clearance=lanes.map((p,i)=>{
    const s=i*2;
    return (s<28||s>LAP-68?28:15)+runoff(s);
  });
  for(let i=0;i<2200;i++){
    const s=r()*LAP,sign=r()>.5?1:-1,d=15+70*r()**1.25;
    const p=track(s,sign*(d+(sign>0?runoff(s):0)));
    if(lanes.some((q,i)=>(p.x-q.x)**2+(p.z-q.z)**2<clearance[i]**2))continue;
    if(trees.some(q=>(q.center.x-p.x)**2+(q.center.z-p.z)**2<13))continue;
    const id=r()<.21?3:Math.floor(3*r());
    const h=(id===3?7.5:10)+r()*(id===3?6:11);
    const width=h*(id===3?.74+.36*r():.6+.21*r());
    tint.setRGB(.73+r()*.5,.92+r()*.19,.73+r()*.34).multiplyScalar(.66+.57*r());
    plant(trees,id,p,ground(p.x,p.z)-.38,width,h,tint);
  }
  for(const sign of [-1,1]){
    for(let s=31;s<LAP-66;s+=1.25+r()*4.2){
      const offset=11.2+r()*4.4;
      for(let n=0;n<4;n++){
        const t=s+r()*2.9,d=offset+r()*2.2;
        const p=track(t,sign*(d+(sign>0?runoff(t):0)));
        const h=.68+1.58*r(),id=n<3?4:5;
        tint.setRGB(.86+r()*.32,1,.8+r()*.46).multiplyScalar(.84+.57*r());
        plant(shrubs,id,p,bank(t,d)-.24*h,h*(id===5?1.85:1.11),h,tint);
      }
    }
    for(let s=0;s<LAP;s+=.155+r()*.19){
      const wild=s>29&&s<LAP-63;
      const clump=.78+.22*Math.sin(s*.64+sign*7);
      const d=8.21+.53*r(),p=track(s,d*sign);
      tint.setScalar(.81+.29*r());
      plant(grass,6,p,p.y-.008,.64+.29*r(),clump*(.11+.18*r())*(wild?1:.56),tint);
      if(wild){
        const dist=10.1+r()*1.8;
        const outer=track(s,sign*(dist+(sign>0?runoff(s):0)));
        plant(grass,6,outer,bank(s,dist)-.05,1.32,clump*(.32+.51*r()),tint);
      }
    }
  }

  shadeRoots(terrain,[...trees,...shrubs]);
  const canopy=new T.MeshBasicMaterial({map:foliageMap(),vertexColors:true,side:T.DoubleSide,alphaTest:.32});
  const blades=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  const brush=new T.MeshLambertMaterial({map:canopy.map,vertexColors:true,side:T.DoubleSide,alphaTest:.32});
  // Complementary coverage masks crossfade the two bush meshes without
  // moving their roots or changing the height of a single leaf.
  for(const mat of [blades,brush])mat.onBeforeCompile=shader=>{
    shader.vertexShader='attribute float coverage; varying float keep;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nkeep=coverage;');
    shader.fragmentShader='varying float keep;\n'+shader.fragmentShader
      .replace('#include <normal_fragment_maps>','normal=normalize(vNormal);')
      .replace('#include <alphatest_fragment>',`
        #include <alphatest_fragment>
        float threshold=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
        if(keep<0.?threshold<1.+keep:threshold>=keep)discard;
      `);
  };
  canopy.onBeforeCompile=shader=>{
    shader.uniforms.wet=wet;shader.uniforms.sunDirection={value:toSun};
    shader.vertexShader='uniform vec3 sunDirection;uniform float wet;\n'+shader.vertexShader.replace('#include <color_vertex>',`
      #include <color_vertex>
      vec3 N=normalize(mat3(instanceMatrix)*normal);
      float sun=max(0.,dot(N,sunDirection));
      vColor.rgb*=mix(vec3(.36,.43,.65)+vec3(1.57,1.03,.54)*sun,vec3(.58,.68,.75),wet);
    `);
  };

  const batches=[];
  function group(id,lod,geo,mat,capacity){
    const m=new T.InstancedMesh(geo,mat,capacity);
    if(id>=4)geo.setAttribute('coverage',new T.InstancedBufferAttribute(new Float32Array(capacity),1)
      .setUsage(T.DynamicDrawUsage));
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    m.setColorAt(0,tint);m.instanceColor.setUsage(T.DynamicDrawUsage);
    m.count=0;m.frustumCulled=false;
    m.castShadow=id<4?lod<2:id<6&&lod===0;
    m.receiveShadow=id>=4;
    if(id>=4)m.layers.set(1);
    world.add(m);batches[id*3+lod]=m;
  }
  for(const {id,m:lod,g} of models)group(id,lod,g,id<4?canopy:brush,id<4?trees.length:shrubs.length);
  group(6,0,tufts(r),blades,grass.length);

  const vp=new T.Matrix4(),frustum=new T.Frustum(),sphere=new T.Sphere();
  function submit(item,lod,coverage=1){
    const batch=batches[item.id*3+lod],i=batch.count++;
    batch.setMatrixAt(i,item.matrix);batch.setColorAt(i,item.tint);
    if(item.id>=4)batch.geometry.attributes.coverage.setX(i,coverage);
  }
  function visible(item){
    sphere.center.copy(item.center);sphere.radius=item.radius;
    return frustum.intersectsSphere(sphere);
  }
  const all=batches.filter(Boolean);
  const budget=foliageBudget(coarse);
  return (camera,focus,dt)=>{
    const scale=budget(dt),detail=17+15*scale,grassRange=(20+16*scale)**2;
    const close=(39*scale)**2,mid=(80*scale)**2;
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    for(const m of all)m.count=0;
    for(const item of trees){
      const d=camera.position.distanceToSquared(item.center);
      if(d>215**2)continue;
      // Include offscreen casters in the near field of the sun.
      const inFrame=visible(item);
      if(!inFrame&&item.center.distanceToSquared(focus)>52**2)continue;
      submit(item,!inFrame?1:d<close?0:d<mid?1:2);
    }
    for(const item of shrubs){
      const d=camera.position.distanceToSquared(item.center);
      if(d>215**2||!visible(item))continue;
      // The low-poly silhouette survives all the way into atmospheric haze,
      // even when an overloaded device reduces its near-field detail.
      const far=ease((detail-7)**2,(detail+7)**2,d);
      if(far<1)submit(item,0,1-far);
      if(far>0)submit(item,1,-far*(1-ease(159**2,215**2,d)));
    }
    blades.color.setScalar(1-.39*wet.value);
    for(const item of grass){
      const d=camera.position.distanceToSquared(item.center);
      if(d<grassRange&&visible(item))submit(item,0,1-ease(.3*grassRange,grassRange,d));
    }
    for(const m of all){
      m.visible=!!m.count;
      if(!m.visible)continue;
      for(const attr of [m.instanceMatrix,m.instanceColor,m.geometry.attributes.coverage]){
        if(!attr)continue;
        attr.clearUpdateRanges();attr.addUpdateRange(0,m.count*attr.itemSize);
        attr.needsUpdate=true;
      }
    }
  };
}

// Use actual frame time, independent of the scripted race clock. Ignore
// startup, background-tab pauses and isolated hitches. Ease budget changes
// over multiple frames so a full row of vegetation never disappears at once.
export function foliageBudget(coarse){
  const full=coarse?.74:1;
  let scale=full,target=full,elapsed=0,frames=0;
  return dt=>{
    if(dt>0&&dt<.12){
      elapsed+=dt;frames++;
      if(elapsed>=1.2){
        if(frames/elapsed<55)target=Math.max(.48,target-.18);
        else if(frames/elapsed>59)target=Math.min(full,target+.06);
        elapsed=frames=0;
      }
      scale+=Math.max(-.14*dt,Math.min(.08*dt,target-scale));
    }
    return scale;
  };
}
