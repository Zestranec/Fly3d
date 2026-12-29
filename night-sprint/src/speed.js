import * as T from 'three';
import {clamp} from './physics.js';
import {lensRefraction} from './lens.js';
import {clouds} from './atmosphere.js';

const vertexShader=/* glsl */`
  varying vec2 v;
  void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}
`;

const viewRay=/* glsl */`
  varying vec2 v;
  uniform mat4 unproject;
  uniform vec3 eye;
  uniform vec2 clipRange;
  uniform sampler2D zBuffer;
  uniform float wet;
  vec3 rayAt(vec2 uv){
    return (unproject*vec4(uv*2.-1.,1.,1.)).xyz;
  }
  float distanceAt(vec2 uv,vec3 ray){
    float z=texture2D(zBuffer,uv).r;
    return length(ray)*clipRange.x*clipRange.y/mix(clipRange.y,clipRange.x,z);
  }
`;

// One shadow-map query and one cloud-deck lookup per step. The light is
// orthographic, so the shadow coordinates advance along a straight line too.
const march=clouds+viewRay+/* glsl */`
  #include <packing>
  uniform sampler2D sunShadow,waterSurface;
  uniform mat4 shadowTransform;
  float visibleSun(vec3 s){
    vec3 edge=abs(s*2.-1.);
    float inside=1.-smoothstep(.76,.998,max(edge.x,max(edge.y,edge.z)));
    if(inside<=0.)return 1.;
    float blocker=unpackRGBAToDepth(texture2D(sunShadow,s.xy));
    return mix(1.,step(s.z-.00024,blocker),inside);
  }
  void main(){
    vec3 ray=rayAt(v);
    float lengthM=min(156.,distanceAt(v,ray));
    float spacing=lengthM/float(STEPS);
    float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    vec3 stride=normalize(ray)*spacing;
    vec3 p=eye+stride*jitter;
    vec3 s=(shadowTransform*vec4(p,1.)).xyz;
    vec3 ds=(shadowTransform*vec4(stride,0.)).xyz;
    float optical=0.,light=0.;
    for(int i=0;i<STEPS;i++){
      float travel=(float(i)+jitter)*spacing;
      float low=exp(-max(0.,p.y+4.4)*.101);
      float rho=.0031+.0068*low+wet*.0024;
      if(wet>.01){
        vec2 water=textureLod(waterSurface,(p.xz+vec2(160.,16.))/320.,0.).rg;
        rho+=.011*wet*water.y*exp(-abs(p.y-(water.x*16.-5.))*.86);
      }
      float thickness=rho*spacing*smoothstep(2.,33.,travel);
      float clear=visibleSun(s)*cloudSun(p,wet);
      light+=exp(-optical)*thickness*clear;
      optical+=thickness;
      p+=stride;s+=ds;
    }
    gl_FragColor=vec4(1.-exp(-optical),light,lengthM/156.,1.);
  }`;

// Pre-filter linear HDR highlights before blurring. Limiting the input
// energy keeps a small solar disc or one hot specular pixel local.
const extract=/* glsl */`
  varying vec2 v;
  uniform sampler2D frame;
  uniform vec2 pixel;
  vec3 bright(vec2 at){
    vec3 c=texture2D(frame,at).rgb;
    float peak=max(c.r,max(c.g,c.b));
    return c*(smoothstep(.65,1.8,peak)*min(1.,3.2/max(.001,peak)));
  }
  void main(){
    vec2 h=pixel*1.03;
    vec3 c=bright(v+h)+bright(v-h)+bright(v+vec2(h.x,-h.y))+bright(v-vec2(h.x,-h.y));
    gl_FragColor=vec4(c*.25,1.);
  }`;
const blur=/* glsl */`
  varying vec2 v;
  uniform sampler2D source;
  uniform vec2 stepUV;
  void main(){
    vec3 c=texture2D(source,v).rgb*.227027;
    c+=.316216*(texture2D(source,v-stepUV*1.384615).rgb+texture2D(source,v+stepUV*1.384615).rgb);
    c+=.070270*(texture2D(source,v-stepUV*3.230769).rgb+texture2D(source,v+stepUV*3.230769).rgb);
    gl_FragColor=vec4(c,1.);
  }`;

const finish=clouds+viewRay+/* glsl */`
  #include <tonemapping_pars_fragment>
  uniform sampler2D frame,shafts,bloom;
  uniform vec2 flow;
  uniform float focus;
  uniform vec3 disc;
  ${lensRefraction}
  // Respect depth discontinuities at cars, trees and railings when
  // reconstructing the lower resolution light buffer.
  vec2 atmosphereAt(float dist){
    vec2 size=vec2(textureSize(shafts,0));
    vec2 cell=v*size-.5,base=floor(cell),f=fract(cell);
    vec3 total=vec3(0.);
    for(int i=0;i<4;i++){
      vec2 corner=vec2(i%2,i/2);
      vec3 a=texture2D(shafts,(base+corner+.5)/size).rgb;
      vec2 w=mix(1.-f,f,corner);
      float diff=abs(dist-a.z*156.)/(1.+.08*dist);
      float k=w.x*w.y/(1.+diff*diff);
      total+=vec3(a.xy,1.)*k;
    }
    return total.xy/max(.001,total.z);
  }
  void main(){
    vec3 ray=rayAt(v);
    float d=distanceAt(v,ray);
    float facing=dot(normalize(ray),sunDirection);
    vec2 pos=v-.5;
    float edge=smoothstep(.22,.62,length(pos));
    vec3 c=texture2D(frame,v).rgb;
    if(focus>0.&&d>focus+3.){
      // Distant highlights expand into small discs. Keep nearby cars
      // out of the blur kernel to avoid dark rims on their silhouettes.
      vec2 texel=1./vec2(textureSize(frame,0));
      float blur=smoothstep(focus+3.,focus+29.,d)*.0042/texel.y;
      float weights=1.;
      for(int i=0;i<8;i++){
        float a=float(i)*2.39996;
        vec2 uv=v+vec2(cos(a),sin(a))*texel*blur*sqrt((float(i)+1.)*.125);
        float k=step(focus+2.,distanceAt(uv,ray));
        c+=texture2D(frame,uv).rgb*k;weights+=k;
      }
      c/=weights;
    }else if(edge>0.&&dot(flow,flow)>.0001){
      vec2 stepUV=(pos*flow.y+vec2(flow.x,0.))*edge*.011;
      for(int i=1;i<=5;i++)c+=texture2D(frame,v+stepUV*float(i)).rgb;
      c/=6.;
    }
    vec2 fog=atmosphereAt(min(156.,d));
    // Keep fine silhouettes clear even if all four neighbours saw the sky.
    fog*=min(1.,max(0.,d-3.)*.008/max(.001,fog.x));
    float sky=step(570.,d);
    float sun=pow(max(0.,facing),9.);
    vec3 tint=airTint(facing,wet);
    vec3 inscatter=tint*(.50+.3*wet);
    float haze=fog.x*(1.-.77*sky);
    if(d>156.&&sky<.5)haze=mix(haze,1.,smoothstep(156.,238.,d));
    c=mix(c,inscatter,haze);
    float fraction=fog.y/max(.001,fog.x);
    vec3 rays=vec3(1.,.59,.248)*fog.y*(.36+.64*fraction)*(.095+2.25*sun)*(1.-.94*wet);
    c+=rays*(1.-.21*sky);
    c+=texture2D(bloom,v).rgb*.186;
    if(disc.z>0.&&wet<.95){
      vec2 size=vec2(textureSize(frame,0));
      vec2 ratio=vec2(size.x/size.y,1.);
      vec2 delta=(v-disc.xy)*ratio;
      float visible=0.;
      for(int i=-2;i<=2;i++){
        vec2 uv=disc.xy+float(i)*vec2(.004,.0015)/ratio;
        visible+=.2*step(500.,distanceAt(uv,rayAt(uv)));
      }
      float strength=visible*disc.z*(1.-wet)*(.28+.72*cloudSun(eye,wet));
      float streak=exp(-abs(delta.y)*280.-abs(delta.x)*6.);
      vec2 axis=(disc.xy-.5)*ratio;
      float ghost=length(delta+1.62*axis);
      float fringe=length(delta+2.14*axis);
      c+=strength*(vec3(1.,.51,.19)*(.32*streak+.042*exp(-16.*length(delta+1.28*axis)))
        +vec3(.11,.72,.74)*.031*(1.-smoothstep(.043,.058,ghost))
        +vec3(.93,.31,.17)*.019*exp(-180.*abs(fringe-.105)));
    }
    if(onGlass)c=refractScene(c,v);
    float luma=dot(c,vec3(.2126,.7152,.0722));
    float warmth=smoothstep(.09,.83,luma);
    c*=mix(vec3(.94,.987,1.092),vec3(1.055,1.005,.92),warmth);
    c*=1.-.155*smoothstep(.085,.51,dot(pos,pos));
    c=ACESFilmicToneMapping(max(c,vec3(0.)));
    c+=vec3(.005,.007,.012)*(1.-smoothstep(.0,.13,luma));
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
  }`;

// The garage uses its own lighting. Race, grid, incident and photo finish
// all run this pipeline. Reduced motion only disables the shutter streaks.
export function shutter(renderer,air,sun,hdr){
  const coarse=matchMedia('(pointer:coarse)').matches;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const type=hdr?T.HalfFloatType:T.UnsignedByteType;
  const depth=new T.DepthTexture(1,1,T.UnsignedIntType);
  const target=new T.WebGLRenderTarget(1,1,{type,samples:2,depthTexture:depth});
  const volume=new T.WebGLRenderTarget(1,1,{depthBuffer:false});
  const glow=new T.WebGLRenderTarget(1,1,{type,depthBuffer:false});
  const temp=glow.clone();
  const size=new T.Vector2(),flow=new T.Vector2(),forward=new T.Vector3(),right=new T.Vector3();
  const pixel=new T.Vector2(),clip=new T.Vector2(),inverse=new T.Matrix4(),origin=new T.Vector3();
  const world={...air,zBuffer:{value:depth},clipRange:{value:clip},unproject:{value:inverse},eye:{value:origin}};
  const frame={value:target.texture},shadow={value:null};
  function pass(fragmentShader,uniforms,defines={}){
    return new T.ShaderMaterial({vertexShader,fragmentShader,uniforms,defines,
      depthTest:false,depthWrite:false,toneMapped:false});
  }
  const scatter=pass(march,{...world,sunShadow:shadow,shadowTransform:{value:sun.shadow.matrix}},{STEPS:coarse?16:24});
  const bright=pass(extract,{frame,pixel:{value:pixel}});
  const across=pass(blur,{source:{value:glow.texture},stepUV:{value:new T.Vector2()}});
  const down=pass(blur,{source:{value:temp.texture},stepUV:{value:new T.Vector2()}});
  const disc=new T.Vector3();
  const lens=pass(finish,{...world,frame,flow:{value:flow},focus:{value:0},disc:{value:disc},shafts:{value:volume.texture},
    film:{value:null},onGlass:{value:false},bloom:{value:glow.texture},toneMappingExposure:{value:.845}});
  const post=new T.Scene(),eye=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),lens);post.add(quad);
  function draw(material,out){
    quad.material=material;renderer.setRenderTarget(out);renderer.render(post,eye);
  }
  return (scene,camera,car,film,shot)=>{
    lens.uniforms.onGlass.value=Boolean(film);lens.uniforms.film.value=film;
    renderer.getDrawingBufferSize(size);
    target.setSize(size.x,size.y);
    const divisor=coarse||air.wet.value>.95?4:3;
    volume.setSize(Math.ceil(size.x/divisor),Math.ceil(size.y/divisor));
    glow.setSize(Math.ceil(size.x/4),Math.ceil(size.y/4));
    temp.setSize(glow.width,glow.height);
    pixel.set(1/size.x,1/size.y);
    across.uniforms.stepUV.value.set(1.52/glow.width,0);
    down.uniforms.stepUV.value.set(0,1.52/glow.height);
    flow.set(0,0);
    lens.uniforms.focus.value=shot&&shot.focus<12?shot.focus:0;
    camera.updateMatrixWorld();
    if(car&&!reduced.matches&&car.speed>18){
      forward.set(Math.cos(car.yaw),0,-Math.sin(car.yaw));
      right.setFromMatrixColumn(camera.matrixWorld,0);
      flow.set(-.6*right.dot(forward),camera.getWorldDirection(right).dot(forward));
      flow.multiplyScalar(clamp((car.speed-18)/42)*(shot?.speed??1));
    }
    renderer.setRenderTarget(target);renderer.render(scene,camera);
    disc.copy(air.sunDirection.value).multiplyScalar(300).add(camera.position).project(camera);
    disc.z=disc.z>1||reduced.matches?0:clamp((1-Math.max(Math.abs(disc.x),Math.abs(disc.y)))*8);
    disc.x=.5+.5*disc.x;disc.y=.5+.5*disc.y;
    shadow.value=sun.shadow.map.texture;
    inverse.copy(camera.matrixWorld).setPosition(0,0,0).multiply(camera.projectionMatrixInverse);
    origin.copy(camera.position);clip.set(camera.near,camera.far);
    draw(scatter,volume);
    draw(bright,glow);draw(across,temp);draw(down,glow);
    draw(lens,null);
  };
}
