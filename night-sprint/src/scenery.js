import * as T from 'three';
import {basic,mesh,grid,texture} from './geometry.js';
import {LAP,track,runoff} from './physics.js';
import {random} from './random.js';

// Daylight sky, billowing clouds at two scales and successive, hazy ridges.
// Sampled on a direction vector so it also lines up in the road reflections.
export function daylight(scene) {
  const sky=new T.Mesh(new T.SphereGeometry(620,48,36),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:{wet:{value:0}},
    vertexShader:`varying vec3 dir;
      void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 dir;uniform float wet;
      float hash(vec2 p) {
        vec3 p3=fract(vec3(p.xyx)*.1031);
        p3+=dot(p3,p3.yzx+33.33);
        return fract((p3.x+p3.y)*p3.z);
      }
      float noise(vec2 p){
        vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);
        return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);
      }
      float cloud(vec2 p) {
        return .54*noise(p)+.26*noise(p*2.15)+.12*noise(p*4.3)+.055*noise(p*8.95)+.025*noise(p*18.);
      }
      void main(){
        vec3 n=normalize(dir);float h=max(.0,n.y);
        float sun=max(0.,dot(n,normalize(vec3(6.,8.,-5.))));
        vec3 blue=mix(vec3(.74,.87,1.),vec3(.039,.25,.58),smoothstep(.0,.68,h));
        vec2 at=n.xz/(h+.09)*1.98;
        float c=cloud(at);
        vec3 sky=mix(blue,mix(vec3(.51,.62,.74),vec3(1.,.992,.95),smoothstep(.48,.68,c)),smoothstep(.46,.606,c));
        sky+=vec3(1.,.87,.6)*(pow(sun,15.)*.35+pow(sun,280.)*1.6);
        sky=mix(sky,vec3(.36,.44,.55)*(.65+c*.73),wet);
        vec2 axis=n.xz*4.;
        for(int i=0;i<3;i++){
          float fi=float(i);
          float ridge=cloud(axis*(1.+fi*.35)+vec2(fi*11.,.1))*.185+.077-.046*fi;
          ridge+=.008*noise(axis*118.);
          sky=mix(sky,mix(vec3(.27,.42,.49),vec3(.061,.144,.139),fi*.47),1.-smoothstep(ridge-.003,ridge+.002,n.y));
        }
        // The base terrain disappears into the same haze as the foothills.
        sky=mix(sky,vec3(.546,.651,.730),1.-smoothstep(-.018,.055,n.y));
        gl_FragColor=vec4(sky,1.);
        #include <colorspace_fragment>
      }`
  }));
  scene.add(sky);
  // A low-cost studio of sky, forest, verge and asphalt for the clear coat.
  const env=texture(2048,1024,(ctx,w,h)=>{
    const g=ctx.createLinearGradient(0,0,0,h);
    for(const [k,v] of [[0,'#4687be'],[.26,'#83baef'],[.45,'#f1f8ff'],[.5,'#c7deef'],[.52,'#80856c'],[.59,'#777675'],[1,'#363734']])g.addColorStop(k,v);
    ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
    const rand=random(801);
    for(let i=0;i<360;i++){
      const x=rand()*w,y=365+Math.sin(x*.021)*61+72*rand();
      ctx.fillStyle=['#354b3a','#182f29','#15262a','#40583b'][i%4];
      ctx.beginPath();ctx.moveTo(x-25,527);ctx.lineTo(x,y);ctx.lineTo(x+28,527);ctx.fill();
    }
    for(let i=0;i<10;i++){
      ctx.fillStyle='#f6fbff';ctx.fillRect(205*i,503,168,7);ctx.fillRect(205*i+45,520,146,3);
      ctx.fillStyle='#c9ddec';ctx.fillRect(i*205+15,325,145,5);
    }
    ctx.fillStyle='white';ctx.fillRect(108,158,253,75);
  });
  env.mapping=T.EquirectangularReflectionMapping;
  scene.environment=env;
  return sky;
}

function treeMap(seed,broad) {
  const r=random(seed);
  return texture(384,640,(c,w,h)=>{
    c.fillStyle='#514835';c.fillRect(188,82,9,558);
    const palettes=broad?['#172c1e','#254521','#426628','#648038','#8eaa4f']:
      ['#12291f','#1a382b','#294d37','#396248','#577954'];
    if(broad) {
      for(let j=0;j<146;j++) {
        const a=r()*6.28,dist=Math.sqrt(r()),x=192+Math.sin(a)*127*dist,y=284+Math.cos(a)*207*dist;
        c.strokeStyle='#403b2c';c.lineWidth=3;c.beginPath();c.moveTo(192,522);c.lineTo(x,y);c.stroke();
        for(let i=0;i<134;i++){
          const px=x+(r()-.5)*68,py=y+(r()-.5)*63;
          c.fillStyle=palettes[Math.min(4,Math.max(0,Math.floor((y-py)*.053+1.63+r()*1.34-x*.003)))];
          c.beginPath();c.arc(px,py,2+r()*6,0,Math.PI*2);c.fill();
        }
      }
    } else {
      for(let k=148;k>=0;k--){
        const top=14+k*3.46;
        for(const sign of [-1,1]){
          const len=2+Math.pow(k/148,.76)*(57+r()*121);
          const drop=(.15+r()*.4)*len;
          for(let j=0;j<60;j++) {
            const u=r(),x=192+sign*len*u,y=top+drop*(.44*u+.56*Math.sin(1.82*u));
            const a=(1-u)*len*.27+3;
            c.strokeStyle=palettes[Math.min(4,Math.floor(r()*2+u+(sign===-1?1:0)))];c.lineWidth=1+r()*4;
            c.beginPath();c.moveTo(x,y);c.lineTo(x+sign*(r()-.26)*a,y+(r()-.63)*a);c.stroke();
          }
        }
      }
    }
  });
}

// Interleaved crossed planes for deep forest. Each clump has a different
// silhouette, tint and orientation. Keep the gravel trap and pit lane clear.
export function forest(world,next) {
  const lanes=Array.from({length:Math.ceil(LAP/2)},(_,i)=>track(i*2));
  function terrain(x,z){
    let dist=Infinity,y=0,clearance=0;
    for(let i=0;i<lanes.length;i+=2){
      const p=lanes[i],d=(p.x-x)**2+(p.z-z)**2;
      if(d<dist){dist=d;y=p.y;clearance=i}
    }
    const bank=Math.min(1,Math.max(0,(Math.sqrt(dist)-15-runoff(clearance*2))/18));
    const hills=4+3.1*Math.sin(.049*x)*Math.cos(.051*z)+1.2*Math.sin(.12*z+.09*x);
    return y*(1-bank)+hills*bank-2;
  }
  for(let kind=0;kind<4;kind++) {
    const broad=kind===2;
    const mat=basic(0xffffff,{map:treeMap(831+kind,broad),alphaTest:.47});
    const geo=new T.PlaneGeometry(1,1);geo.translate(0,.5,0);
    const trees=new T.InstancedMesh(geo,mat,1100);
    const obj=new T.Object3D();
    let n=0;
    for(let i=0;i<370;i++){
      const s=next()*LAP,side=next()>.55?1:-1,distance=14+next()**1.25*69;
      if(distance<29 && (s<28||s>LAP-74))continue;
      const p=track(s,side*(distance+(side>0?runoff(s):0)));
      if(lanes.some((q,index)=>(q.x-p.x)**2+(q.z-p.z)**2<(14+runoff(index*2))**2))continue;
      const k=next()*.39+.65,H=(broad?9:10)+next()*9;
      obj.position.set(p.x,terrain(p.x,p.z)-.67,p.z);
      obj.scale.set(H*(broad?.72:.45),H,1);obj.rotation.y=next()*Math.PI;
      for(let j=0;j<2;j++){
        obj.rotation.y+=Math.PI/2;obj.updateMatrix();
        trees.setMatrixAt(n,obj.matrix);trees.setColorAt(n++,new T.Color(k,k,k*(.8+next()*.35)));
      }
    }
    trees.count=n;world.add(trees);
  }
  const grass=texture(256,256,(c,w,h)=>{
    c.fillStyle='#576e32';c.fillRect(0,0,w,h);
    for(let i=0;i<26000;i++){
      c.fillStyle=['#d0ba6455','#0f2c1f88','#768531','#262f1c66'][i%4];
      c.fillRect(next()*w,next()*h,1+next()*2,1+next()*5);
    }
  });
  grass.wrapS=grass.wrapT=T.RepeatWrapping;
  const hills=grid(150,150,(u,v)=>{
    const x=(u-.5)*500,z=(v-.5)*500;
    return [x,terrain(x,z),z,x/7,z/7];
  });
  const floor=mesh(world,hills,basic(0x9ca493,{map:grass}));
  for(const sign of [-1,1]) {
    const g=grid(900,9,(u,v)=>{
      const s=u*LAP;
      const width=sign*(8.4+v*22+(sign>0?runoff(s):0));
      const p=track(s,width);
      const bank=(s<29||s>LAP-62)?.21:.8+2.34*Math.sin(s*.042)**2;
      return [p.x,p.y-.29+Math.min(1,v*1.57)*bank-.25*Math.cos(s*.84)*v-7*v**5,p.z,s/6,v*4];
    });
    mesh(world,g,basic(0xf0f0d7,{map:grass}));
  }
  return floor;
}
