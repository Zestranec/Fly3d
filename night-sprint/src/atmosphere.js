import * as T from 'three';
import {random} from './random.js';
import {LAP,track} from './circuit.js';

// The sun is fixed in world space, along the start straight. One cloud
// field supplies the visible sky, the moving camera's rays and ground light.
const heading=track(0).yaw;
export const toSun=new T.Vector3(Math.cos(heading),.153,-Math.sin(heading)).normalize();
const cloudHeight=45;

// Bake periodic, layered noise once. The sun sees the same cloud bank from
// all points on the course. Holes in this texture define the shafts.
function cloudMap(){
  const n=512,values=new Float32Array(n*n),next=random(1273);
  const smooth=x=>x*x*(3-2*x);
  for(let f=8,amp=.49;f<=256;f*=2,amp*=.705){
    const lattice=Float32Array.from({length:f*f},next);
    for(let y=0;y<n;y++){
      const v=y*f/n,k=Math.floor(v),t=smooth(v-k),a=k*f,b=((k+1)%f)*f;
      for(let x=0;x<n;x++){
        const u=x*f/n,i=Math.floor(u),j=(i+1)%f,s=smooth(u-i);
        const lower=lattice[a+i]*(1-s)+lattice[a+j]*s;
        const upper=lattice[b+i]*(1-s)+lattice[b+j]*s;
        values[x+y*n]+=amp*((lower*(1-t)+upper*t)-.5);
      }
    }
  }
  const bytes=Uint8Array.from(values,x=>255*T.MathUtils.clamp(.50+x,0,1));
  const map=new T.DataTexture(bytes,n,n,T.RedFormat);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;
  map.generateMipmaps=true;map.needsUpdate=true;
  return map;
}

// A column stores the local road elevation and distance to the wet strip.
// Sampling it in world space keeps the mist in the valley as the camera rises.
function mistMap(){
  const size=256,data=new Uint8Array(size*size*2);
  for(let s=0;s<LAP;s++){
    const p=track(s);
    const x=(p.x+160)*.8-.5,z=(p.z+16)*.8-.5;
    for(let i=Math.floor(x)-14;i<=x+14;i++)for(let j=Math.floor(z)-14;j<=z+14;j++){
      const k=(i+j*size)*2,coverage=255*(1-T.MathUtils.smoothstep(Math.hypot(i-x,j-z),5,14));
      if(coverage>data[k+1]){
        data[k]=Math.round(255*(p.y+5)/16);data[k+1]=Math.round(coverage);
      }
    }
  }
  const map=new T.DataTexture(data,size,size,T.RGFormat);
  map.magFilter=map.minFilter=T.LinearFilter;map.needsUpdate=true;
  return map;
}

export function atmosphere(){
  return {
    sunDirection:{value:toSun},cloudField:{value:cloudMap()},waterSurface:{value:mistMap()},
    wet:{value:0},mirrorPlane:{value:new T.Vector4(0,0,0,0)}
  };
}

export const clouds=/* glsl */`
  uniform vec3 sunDirection;
  uniform sampler2D cloudField;
  const float deck=${cloudHeight.toFixed(1)};
  const vec2 span=vec2(490.,122.);
  vec2 cloudUV(vec3 p,vec3 ray){
    return (p.xz+ray.xz*(deck-p.y)/max(.018,ray.y))/span+vec2(.18015,.3805);
  }
  float cover(float field){
    return smoothstep(.458,.54,field);
  }
  float cloudSun(vec3 world,float moisture){
    return 1.-cover(textureLod(cloudField,cloudUV(world,sunDirection),.6).r+.063*moisture);
  }
  vec3 airTint(float facing,float moisture){
    float gold=smoothstep(.15,.998,max(facing,0.));
    vec3 clear=mix(vec3(.40,.317,.55),vec3(1.03,.453,.137),gold*gold);
    return mix(clear,vec3(.385,.41,.53),moisture*.88);
  }
`;

export const skyFragment=clouds+/* glsl */`
  varying vec3 dir;
  uniform float wet;
  uniform vec4 mirrorPlane;
  void main(){
    vec3 n=normalize(dir),eye=cameraPosition;
    n=reflect(n,mirrorPlane.xyz);
    eye-=2.*mirrorPlane.xyz*dot(vec4(eye,1.),mirrorPlane);
    float h=max(.0,n.y),facing=dot(n,sunDirection);
    float sun=max(0.,facing);
    float golden=pow(sun,6.);
    vec3 air=airTint(facing,wet);
    vec3 horizon=mix(air,vec3(1.11,.532,.237),golden*(1.-wet)*.44);
    vec3 blue=mix(vec3(.174,.29,.525),vec3(.043,.112,.29),smoothstep(.15,.85,h));
    vec3 sky=mix(horizon,blue,1.-exp(-h*4.4));
    sky+=vec3(1.,.51,.155)*(.23*golden+.39*pow(sun,63.));
    vec2 uv=cloudUV(eye,n);
    float field=texture2D(cloudField,uv).r;
    float shade=texture2D(cloudField,uv+sunDirection.xz*.011).r;
    float mask=cover(field+.063*wet);
    float rim=clamp(.45+(field-shade)*4.8,0.,1.);
    vec3 base=mix(vec3(.18,.167,.278),vec3(.23,.16,.234),golden);
    vec3 crest=mix(vec3(.84,.683,.596),vec3(2.28,1.235,.47),golden);
    vec3 fluff=mix(base,crest,rim*(1.-.73*smoothstep(.53,.73,field)));
    fluff+=vec3(1.24,.61,.173)*pow(sun,42.)*(1.-smoothstep(.47,.6,field));
    // Ray/plane intersection distance, so clouds dissolve towards the horizon.
    float travel=max(0.,deck-eye.y)/max(.014,h);
    float transmission=exp(-travel*(.00155+.002*wet));
    sky=mix(sky,fluff,mask);
    sky=mix(horizon,sky,transmission);
    sky=mix(sky,vec3(.27,.30,.39)*(.53+field*.86),wet*.88);
    // Finite disc and restrained aureole. Clouds can dim the solar disc.
    float halo=.245*pow(sun,190.)+.68*pow(sun,1450.);
    float disc=1.-smoothstep(.014,.016,length(n-sunDirection));
    sky+=vec3(1.,.681,.302)*(halo+5.8*disc)*(1.-wet)*(1.-.92*mask);
    // Layered ridges behind the circuit. Lower the distant pass along the
    // starting straight, keeping the sun above the ridgeline.
    vec2 axis=n.xz*.34;
    for(int i=0;i<3;i++){
      float k=float(i);
      vec2 at=axis*(1.+k*.43)+vec2(.33*k,.53);
      float ridge=(texture2D(cloudField,at).r-.5)*.24+.143-k*.035;
      ridge+=(texture2D(cloudField,at*6.).r-.5)*.045;
      ridge*=1.-.43*pow(sun,17.);
      vec3 hill=mix(vec3(.064,.073,.102),air,.55-.157*k);
      sky=mix(sky,hill,1.-smoothstep(ridge-.002,ridge+.001,n.y));
    }
    gl_FragColor=vec4(sky,1.);
    #include <colorspace_fragment>
  }`;
