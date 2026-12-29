import * as T from 'three';
import {RoomEnvironment} from '../../vendor/addons/environments/RoomEnvironment.js';
import {studio} from './studio.js';

export async function lighting(renderer,scene){
  const pmrem=new T.PMREMGenerator(renderer);
  try{
    const compressed=Uint8Array.from(atob(studio),c=>c.charCodeAt(0));
    const stream=new Blob([compressed]).stream().pipeThrough(new DecompressionStream('deflate'));
    const bytes=new Uint8Array(await new Response(stream).arrayBuffer());
    const rgba=new Uint16Array(256*128*4);
    const linear=Uint16Array.from({length:256},(_,i)=>T.DataUtils.toHalfFloat((2**(i/32)-1)/16));
    for(let i=0,j=0;i<bytes.length;i+=3,j+=4){
      rgba[j]=linear[bytes[i]];rgba[j+1]=linear[bytes[i+1]];rgba[j+2]=linear[bytes[i+2]];rgba[j+3]=15360;
    }
    const env=new T.DataTexture(rgba,256,128,T.RGBAFormat,T.HalfFloatType);
    env.mapping=T.EquirectangularReflectionMapping;
    env.minFilter=env.magFilter=T.LinearFilter;env.needsUpdate=true;
    scene.environment=pmrem.fromEquirectangular(env).texture;
    env.dispose();
  }catch{
    const room=new RoomEnvironment();
    scene.environment=pmrem.fromScene(room,.05).texture;
    room.dispose();
  }
  pmrem.dispose();
  scene.environmentRotation.y=1.84;
  scene.environmentIntensity=1.23;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  const key=new T.DirectionalLight(0xffeed9,3.8);
  key.position.set(-5.3,12,4);key.castShadow=true;
  key.shadow.mapSize.setScalar(matchMedia('(pointer:coarse)').matches?1024:2048);
  Object.assign(key.shadow.camera,{left:-10.8,right:10.8,bottom:-10.8,top:10.8,near:.1,far:30});
  key.shadow.camera.updateProjectionMatrix();key.shadow.bias=-.00016;key.shadow.normalBias=.018;
  const edge=new T.DirectionalLight(0xaccdff,3.55);
  edge.position.set(1,4,-6);
  scene.add(key,edge,new T.HemisphereLight(0xb7d2ef,0x42353c,.5));
}

const vertexShader=`
varying vec2 coord;
void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}`;
const blur=`
varying vec2 coord;
uniform sampler2D source;
uniform vec2 stepUV;
uniform float threshold;
void main(){
  vec2 p=stepUV;
  vec3 c=texture2D(source,coord).rgb*4.;
  c+=texture2D(source,coord+p).rgb+texture2D(source,coord-p).rgb;
  p.y=-p.y;
  c+=texture2D(source,coord+p).rgb+texture2D(source,coord-p).rgb;
  c=min(vec3(11.),c*.125);
  float bright=max(c.r,max(c.g,c.b));
  gl_FragColor=vec4(c*smoothstep(threshold*.56-.004,threshold+.002,bright),1.);
}`;
const finish=`
varying vec2 coord;
uniform sampler2D source,bloom,halo,zBuffer;
uniform float clock,hdr,span;
uniform vec2 stepUV;
float distanceAt(vec2 uv){
  float z=texture2D(zBuffer,uv).r;
  return .075*58./(58.-z*(58.-.075));
}
// Opposed depth taps cancel the slope of a flat plate. Reject distant
// silhouettes and keep the radius small enough for seams and wheel wells.
float cavity(vec2 uv,vec2 v,float d,float radius){
  vec2 dz=d-vec2(distanceAt(uv+v),distanceAt(uv-v));
  vec2 weight=1.-smoothstep(vec2(.26),vec2(.72),abs(dz));
  vec2 occ=weight*dz*inversesqrt(dz*dz+radius*radius);
  return clamp(occ.x+occ.y-.095,0.,1.45);
}
vec3 film(vec3 x){
  // Fitted ACES response with a short toe to keep detail in worn steel.
  return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);
}
void main(){
  vec2 uv=coord;
  vec3 bright=texture2D(bloom,uv).rgb;
  vec3 fog=texture2D(halo,uv).rgb;
  float hot=smoothstep(.15,.83,bright.r-bright.b)*smoothstep(.16,.54,bright.r-bright.g);
  // Shimmer stays local to the moving, emissive orange regions.
  uv+=hot*stepUV*.6*vec2(sin(uv.y*180.+clock*26.+sin(uv.x*80.)),cos(clock*20.+uv.x*91.));
  // Preserve native pixels at every focal distance. Limit the detail
  // boost against hot emissive pixels so they cannot print dark halos.
  vec3 raw=texture2D(source,uv).rgb;
  vec3 n=texture2D(source,uv+vec2(0.,stepUV.y)).rgb;
  vec3 s=texture2D(source,uv-vec2(0.,stepUV.y)).rgb;
  vec3 e=texture2D(source,uv+vec2(stepUV.x,0.)).rgb;
  vec3 w=texture2D(source,uv-vec2(stepUV.x,0.)).rgb;
  vec3 bell=.25*(n+s+e+w);
  vec3 limit=raw*.15+.003;
  vec3 color=raw+clamp(.36*(raw-bell),-limit,limit);
  float d=distanceAt(uv);
  float r=clamp(.108/(span*d),2.,18.);
  vec2 offset=stepUV*r;
  float ao=cavity(uv,vec2(offset.x,0.),d,.108)+cavity(uv,vec2(0.,offset.y),d,.108);
  ao+=cavity(uv,offset*.32,d,.049)+cavity(uv,offset*vec2(.32,-.32),d,.049);
  color*=max(.55,1.-.103*ao);
  color+=bright*.081+fog*.08;
  vec2 v=(coord-.5)*vec2(1.,.86);
  color*=1.-.53*dot(v,v);
  color=film(color*mix(.85,.72,hdr));
  color=mix(vec3(dot(color,vec3(.2126,.7152,.0722))),color,1.008);
  color=clamp(color*vec3(1.024,1.005,1.)+vec3(.001,.002,.003)-.004,0.,1.);
  gl_FragColor=vec4(color,1.);
  #include <colorspace_fragment>
  float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
  gl_FragColor.rgb+=(grain-.5)*.009;
}`;

export function optics(renderer,scene,camera,deck){
  const hdr=renderer.extensions.has('EXT_color_buffer_float');
  const mobile=matchMedia('(pointer:coarse)').matches;
  const target=(depthBuffer=false)=>new T.WebGLRenderTarget(1,1,{
    type:hdr?T.HalfFloatType:T.UnsignedByteType,depthBuffer,stencilBuffer:false
  });
  const image=target(true),reflection=target(true),near=target(),mid=target(),far=target();
  image.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType);
  if(!mobile)image.samples=Math.min(2,renderer.capabilities.maxSamples);
  const postCam=new T.OrthographicCamera(-1,1,1,-1,0,1),quad=new T.Mesh(new T.PlaneGeometry(2,2));
  quad.frustumCulled=false;
  const uniforms={
    source:{value:null},bloom:{value:mid.texture},halo:{value:far.texture},
    clock:{value:0},stepUV:{value:new T.Vector2()},threshold:{value:1},hdr:{value:+hdr},
    zBuffer:{value:image.depthTexture},span:{value:1}
  };
  const shader=fragmentShader=>new T.ShaderMaterial({vertexShader,fragmentShader,uniforms,depthTest:false,depthWrite:false,toneMapped:false});
  const soften=shader(blur),grade=shader(finish),mirror=camera.clone(),direction=new T.Vector3();
  const floor=deck.material;
  const projection={value:new T.Matrix4()};
  floor.onBeforeCompile=program=>{
    program.uniforms.bounceMap={value:reflection.texture};program.uniforms.mirrorVP=projection;
    program.vertexShader='uniform mat4 mirrorVP;varying vec4 reflectedCoord;\n'+program.vertexShader.replace(
      '#include <project_vertex>','#include <project_vertex>\n reflectedCoord=mirrorVP*modelMatrix*vec4(transformed,1.);');
    program.fragmentShader='uniform sampler2D bounceMap;varying vec4 reflectedCoord;\n'+program.fragmentShader.replace(
      '#include <opaque_fragment>',`
        vec2 st=.5+.5*reflectedCoord.xy/reflectedCoord.w;
        float grime=texture2D(roughnessMap,vRoughnessMapUv).g;
        float grain=texture2D(bumpMap,vBumpMapUv).r;
        vec2 ripple=vec2(dFdx(grain),dFdy(grain))*.067;
        st+=ripple+vec2(.007,.032)*(grime-.5);
        vec3 refl=texture2D(bounceMap,st).rgb*.5;
        refl+=texture2D(bounceMap,st+vec2(.002,.011)).rgb*.25;
        refl+=texture2D(bounceMap,st-vec2(.002,.011)).rgb*.25;
        float fres=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.);
        outgoingLight=reflectedLight.directDiffuse*.83+reflectedLight.indirectDiffuse+.16*reflectedLight.directSpecular+.37*reflectedLight.indirectSpecular;
        outgoingLight+=min(refl,vec3(3.2))*(.09+fres*.48)*clamp(1.29-grime,.05,1.);
        #include <opaque_fragment>`);
  };
  function pass(src,out,width,threshold){
    uniforms.stepUV.value.set(width/src.width,width/src.height);
    uniforms.source.value=src.texture;uniforms.threshold.value=threshold;
    quad.material=out?soften:grade;
    renderer.setRenderTarget(out);renderer.render(quad,postCam);
  }
  function resize(w,h,quality){
    const resize=(rt,k)=>rt.setSize(Math.max(1,Math.round(w*k)),Math.max(1,Math.round(h*k)));
    resize(image,1);resize(reflection,(mobile?.26:.4)*quality);resize(near,.5*quality);resize(mid,.22*quality);resize(far,.075);
  }
  function render(t){
    camera.getWorldDirection(direction);
    mirror.position.copy(camera.position);mirror.position.y*=-1;
    direction.y*=-1;
    mirror.up.set(0,-1,0);
    mirror.lookAt(direction.add(mirror.position));mirror.updateMatrixWorld();
    mirror.projectionMatrix.copy(camera.projectionMatrix);
    projection.value.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse);
    deck.visible=false;renderer.shadowMap.autoUpdate=false;
    renderer.setRenderTarget(reflection);renderer.render(scene,mirror);
    deck.visible=true;renderer.shadowMap.autoUpdate=true;
    renderer.setRenderTarget(image);renderer.render(scene,camera);
    pass(image,near,1,hdr?1.39:.86);pass(near,mid,1.52,0);pass(mid,far,1.83,0);
    uniforms.clock.value=t;
    uniforms.span.value=2/(image.height*camera.projectionMatrix.elements[5]);
    pass(image,null,1,0);
  }
  return {resize,render};
}
