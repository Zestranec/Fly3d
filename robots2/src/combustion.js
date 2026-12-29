import * as T from 'three';
import {fireNoise} from './noise.js';

// Integrate temperature and absorption through a rotating 3D density
// field. The unit box can be mounted on a jet, a robot or a burner.
const vertexShader=`
varying vec3 localPos;
uniform vec3 eye;
void main(){
  localPos=position;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;
const fragmentShader=`
uniform highp sampler3D field;
uniform vec3 eye;
uniform float time,power,seed,torch;
varying vec3 localPos;
float gas(vec3 p){return texture(field,p).r-.5;}
void main(){
  vec3 ray=normalize(localPos-eye);
  vec3 farPlane=(sign(ray)*.5-localPos)/(ray+vec3(.00001));
  float path=min(farPlane.x,min(farPlane.y,farPlane.z));
  float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
  vec3 emission=vec3(0.);
  float trans=1.;
  float t=time+seed;
  for(int i=0;i<STEPS;i++){
    vec3 p=localPos+ray*((float(i)+jitter)*(path/float(STEPS)));
    float a=p.y+.5;
    vec3 q=p*vec3(.75,1.05,.75)+vec3(seed,-t*1.16,.11*t);
    float eddy=gas(q);
    float roll=gas(q*1.87+vec3(.75,-.53,.39));
    q.xz+=vec2(roll,eddy)*.127;
    float fine=gas(q*3.65-t*.17);
    float n=eddy+.56*roll+.29*fine+.145*gas(q*7.9);
    vec2 radial=p.xz+vec2(eddy,roll)*(.07+a*.22);
    float radius=mix(.245-.184*a,.091+.21*a,torch);
    float fuel=radius-length(radial)+n*(.215+.133*a)-.21*a*a*a;
    float band=smoothstep(.0,.07,a)*(1.-smoothstep(.59,1.,a));
    float density=smoothstep(-.057,.069,fuel)*band;
    float heat=clamp(.38+fuel*1.75+.7*n+.34*(1.-a)-.29*a,.0,1.);
    vec3 color=mix(vec3(.58,.019,.001),vec3(3.2,.35,.006),smoothstep(.13,.5,heat));
    color=mix(color,vec3(5.7,1.39,.043),smoothstep(.46,.79,heat));
    color=mix(color,vec3(8.,4.48,1.19),smoothstep(.82,1.,heat));
    float amount=1.-exp(-density*path*power*7.1/float(STEPS));
    emission+=trans*amount*color;
    trans*=1.-amount;
  }
  if(trans>.996)discard;
  gl_FragColor=vec4(emission,1.-trans);
}`;
const cube=new T.BoxGeometry();
export function gasVolume(parent,seed=0,torch=false){
  const u={eye:{value:new T.Vector3()},field:{value:fireNoise()},time:{value:0},power:{value:1},seed:{value:seed},torch:{value:+torch}};
  const material=new T.ShaderMaterial({vertexShader,fragmentShader,uniforms:u,transparent:true,
    defines:{STEPS:matchMedia('(pointer:coarse)').matches?7:11},depthWrite:false,
    premultipliedAlpha:true,blending:T.NormalBlending});
  const volume=new T.Mesh(cube,material);volume.renderOrder=5;
  parent.add(volume);volume.visible=false;
  volume.onBeforeRender=(renderer,scene,cam)=>{
    volume.worldToLocal(u.eye.value.copy(cam.position));
  };
  const axis=new T.Vector3(0,1,0),v=new T.Vector3();
  return (time,power,a,b,width)=>{
    volume.visible=power>.005;
    if(!volume.visible)return;
    u.time.value=time;u.power.value=power;
    volume.position.lerpVectors(a,b,.5);
    v.subVectors(b,a);
    volume.scale.set(width,Math.max(.02,v.length()),width);
    volume.quaternion.setFromUnitVectors(axis,v.normalize());
  };
}
