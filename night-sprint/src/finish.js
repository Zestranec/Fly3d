import * as T from 'three';
import {basic,metal,box,beam,mesh,grid,texture,batch} from './geometry.js';
import {random} from './random.js';

// Two banks of air cannons along the finish straight. Each metallic strip
// follows an independent drag curve driven by the same clock as the flag.
function celebration(world){
  const count=1400,next=random(3045),age={value:0};
  const g=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1));
  g.instanceCount=count;
  for(const name of ['seed','launch']){
    const data=Float32Array.from({length:count*4},()=>next());
    g.setAttribute(name,new T.InstancedBufferAttribute(data,4));
  }
  const stream=mesh(world,g,new T.ShaderMaterial({
    side:T.DoubleSide,uniforms:{age},vertexShader:`
      uniform float age;
      attribute vec4 seed,launch;
      varying vec3 foil;
      void main(){
        float side=seed.w>.5?1.:-1.;
        float bank=floor(seed.x*3.);
        float t=age-launch.x*.33-bank*.12;
        if(t<0.){gl_Position=vec4(0.,0.,2.,1.);return;}
        float drift=1.-exp(-1.85*t);
        float spin=seed.y*18.+t*(7.+launch.y*13.);
        vec3 p=vec3(-2.+bank*7.+drift*(seed.z*10.-3.)+t*.9,
          1.06+(5.+launch.z*7.)*drift-t*3.86,70.+side*(9.-(4.+launch.w*11.)*drift));
        p+=.22*vec3(sin(spin*.36),cos(spin*.44),cos(spin*.41))*drift;
        vec2 q=position.xy*vec2(.068,.18)*(.6+seed.x);
        q.x*=sin(spin);
        p.xy+=mat2(cos(spin),sin(spin),-sin(spin),cos(spin))*q;
        p.z+=position.x*.072*cos(spin);
        foil=seed.z>.79?vec3(.85,.96,1.):seed.z>.47?vec3(.67,1.,.04):vec3(1.,.51,.045);
        foil*=.48+2.35*pow(abs(sin(spin)),7.);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:'varying vec3 foil;void main(){gl_FragColor=vec4(foil,1.);}'
  }));
  stream.frustumCulled=false;
  return t=>{age.value=t+.51;stream.visible=age.value>0&&age.value<4.2};
}

// The marshal waves the flag from the right-hand post. Each strip of cloth
// trails the pole by a different amount. Sampling race time keeps replays in sync.
export function finishPost(world) {
  const salute=celebration(world);
  const post=new T.Group(),arm=new T.Group(),booth=new T.Group();
  post.position.set(.66,0,79.48);world.add(post);post.add(booth,arm);
  const orange=metal(0xff5609,.74,.03),white=basic(0xfafaf8),dark=metal(0x171f27),steel=metal(0xb9c0c6);
  box(booth,dark,0,.78,0,1.53,1.6,1.43);
  box(booth,orange,0,1.61,0,1.62,.08,1.52);
  for(const s of [-1,1]){
    box(booth,steel,.74*s,2.13,-.65,.048,1.08,.048);
    box(booth,steel,.74*s,2.61,0,.042,.042,1.46);
    beam(booth,dark,[s*.18,1.64,.18],[s*.121,2.47,0],.17);
  }
  for(const y of [2.28,2.61])box(booth,steel,0,y,-.65,1.53,.036,.04);
  const suit=mesh(booth,new T.SphereGeometry(1,12,10),orange,0,2.77,-.098);
  suit.scale.set(.292,.492,.202);suit.rotation.x=-.25;
  box(booth,white,0,2.77,-.29,.49,.09,.067);
  mesh(booth,new T.SphereGeometry(.184,18,14),white,0,3.349,-.228);
  mesh(booth,new T.SphereGeometry(.158,16,12),dark,0,3.34,-.279);
  beam(booth,orange,[-.212,3,-.17],[.05,2.76,-.548],.134);
  batch(booth);
  arm.position.set(.18,3.05,-.216);
  beam(arm,orange,[0,0,0],[.073,.028,-.57],.145);
  box(arm,dark,.061,.03,-.606,.153,.151,.137);
  beam(arm,steel,[.065,-.123,-.342],[.065,1.93,-3.433],.047);
  const check=texture(512,320,(c,w,h)=>{
    c.fillStyle='#fcfcfc';c.fillRect(0,0,w,h);
    c.fillStyle='#080a10';
    for(let i=0;i<8;i++)for(let j=0;j<5;j++)if((i+j)%2===0)c.fillRect(i*64,j*64,64,64);
  });
  const g=grid(40,20,()=>[0,0,0]);
  const flag=mesh(arm,g,metal(0xffffff,.82,.02,{map:check,emissive:0xffffff,emissiveMap:check,emissiveIntensity:.24}));
  flag.frustumCulled=false;
  return (t,plan)=>{
    const remaining=plan?plan.cars[plan.order[0]].finish-t:Infinity;
    salute(-remaining);
    post.visible=remaining<1.42;
    if(!post.visible)return;
    const phase=t*7.9;
    arm.rotation.x=.45+.21*Math.sin(phase);
    arm.rotation.y=.17*Math.cos(phase);
    const pos=g.attributes.position;
    for(let j=0;j<=20;j++)for(let i=0;i<=40;i++) {
      const u=i/40,v=j/20;
      const wave=Math.sin(phase*1.6-10*u+v*.85)*.286+Math.sin(phase*2-18*u)*.059;
      pos.setXYZ(j*41+i,.069+2.52*u, .912+1.018*v+u*(wave-.304), -1.932-1.48*v+u*wave*.71);
    }
    pos.needsUpdate=true;g.computeVertexNormals();
  };
}
