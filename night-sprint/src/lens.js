import * as T from 'three';
import {filmTracks} from './lens-film.js';

// Add smooth caps to a single height field. Adjacent drops share a meniscus
// before they coalesce. No camera or depth transform applies to this layer.
const vertexShader=/* glsl */`
  uniform sampler2D tracks;
  uniform float tick,hz;
  uniform vec2 size;
  varying vec2 coord;
  varying vec4 shape;
  void main(){
    ivec2 at=ivec2(gl_InstanceID,int(tick));
    vec4 a=texelFetch(tracks,at,0),b=texelFetch(tracks,at+ivec2(0,1),0);
    gl_Position=vec4(2.,2.,2.,1.);
    if(a.z+b.z==0.)return;
    if(a.z==0.)a.xy=b.xy;
    if(b.z==0.)b.xy=a.xy;
    vec4 bead=mix(a,b,fract(tick));
    float shortSide=min(size.x,size.y);
    float radius=bead.z*shortSide;
    if(radius<.48)return;
    vec4 prev=texelFetch(tracks,ivec2(at.x,max(0,at.y-1)),0);
    vec4 next=texelFetch(tracks,ivec2(at.x,min(textureSize(tracks,0).y-1,at.y+2)),0);
    // A slot may be reused after a blank tick. Never borrow the velocity
    // of the bead which previously occupied it.
    vec2 before=prev.z>0.&&a.z>0.?prev.xy:a.xy;
    vec2 after=next.z>0.&&b.z>0.?next.xy:b.xy;
    vec2 motion=mix(b.xy-before,after-a.xy,fract(tick))*.5*size*hz/shortSide;
    float speed=length(motion);
    vec2 dir=normalize(motion+vec2(.0001,-.018));
    float slide=smoothstep(.042,.82,speed);
    float lengthBack=min(6.,speed*.092*shortSide/radius)*slide;
    shape=vec4(slide,lengthBack,max(a.w,b.w)*65.,smoothstep(.48,2.,radius));
    vec2 corner=position.xy;
    coord=vec2(mix(-1.75-lengthBack,1.75,corner.x*.5+.5),corner.y*1.52);
    vec2 pixel=mat2(dir,vec2(-dir.y,dir.x))*coord*radius;
    gl_Position=vec4((bead.xy+pixel/size)*2.-1.,0.,1.);
  }`;

const fragmentShader=/* glsl */`
  varying vec2 coord;
  varying vec4 shape;
  void main(){
    float slide=shape.x,seed=shape.z,tail=shape.y;
    float x=coord.x,y=coord.y;
    // A sliding cap rounds off at the leading edge and leaves a tapered
    // winding film behind. At rest the contact line is slightly irregular.
    float ripple=sin(3.9*x+seed)*sin(2.8*y-seed);
    vec2 q=vec2(x/(1.+slide*.55),y*(1.+slide*(.39-.35*x)));
    float d=dot(q,q)+.149*ripple+.068*cos(5.4*y+seed+2.2*x);
    float h=max(0.,1.-.73*d);
    float run=clamp((-x-.42)/(.2+tail),0.,1.);
    float edge=y+.107*sin(1.7*x+seed)*run;
    float ribbon=max(0.,1.-abs(edge)/(.14+.27*(1.-run)));
    float trail=slide*ribbon*ribbon*(1.-run)*smoothstep(.22,.95,-x);
    gl_FragColor=vec4((.68*h*h+.44*trail)*shape.w,0.,0.,1.);
  }`;

export const lensRefraction=/* glsl */`
  uniform bool onGlass;
  uniform sampler2D film;
  vec3 refractScene(vec3 original,vec2 uv){
    float h=texture2D(film,uv).r;
    if(h<=.024)return original;
    vec2 size=vec2(textureSize(film,0));
    vec2 px=1./size;
    vec2 g=vec2(texture2D(film,uv+vec2(px.x,0.)).r-texture2D(film,uv-vec2(px.x,0.)).r,
                texture2D(film,uv+vec2(0.,px.y)).r-texture2D(film,uv-vec2(0.,px.y)).r);
    // The local surface normal bends the view and reflects the bright sky.
    // Work in the linear scene so specular highlights roll off with ACES.
    float unit=min(size.x,size.y);
    vec2 slope=-g*(unit*.013);
    vec3 n=normalize(vec3(slope,1.));
    vec2 ray=uv-.052*n.xy*unit*px;
    vec2 blur=px*(1.25+2.3*length(n.xy));
    vec3 through=(texture2D(frame,ray).rgb*2.
        +texture2D(frame,ray+blur).rgb+texture2D(frame,ray-blur).rgb
        +texture2D(frame,ray+vec2(blur.x,-blur.y)).rgb+texture2D(frame,ray-vec2(blur.x,-blur.y)).rgb)/6.;
    float rim=1.-smoothstep(.05,.24,h);
    float sky=smoothstep(.18,.84,n.y);
    float glint=pow(max(0.,dot(n,normalize(vec3(-.34,.73,.60)))),54.);
    float caustic=pow(max(0.,dot(n,normalize(vec3(.26,-.77,.58)))),15.);
    vec3 light=vec3(.75,.875,1.)*(sky*.087+glint*.82+caustic*.21);
    vec3 water=mix(through,original,.25)*(.95+.07*n.z-.42*rim)+light;
    water+=vec3(.20,.29,.43)*(.041+.11*rim);
    return mix(original,water,.92*smoothstep(.024,.126,h));
  }
`;

export function rainGlass(renderer){
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const target=new T.WebGLRenderTarget(1,1,{depthBuffer:false,format:T.RedFormat});
  const uniforms={tracks:{value:null},tick:{value:0},hz:{value:0},size:{value:new T.Vector2()}};
  const geometry=new T.InstancedBufferGeometry();
  const quad=new T.PlaneGeometry(2,2);
  geometry.setIndex(quad.index);
  geometry.setAttribute('position',quad.attributes.position);
  const drops=new T.Mesh(geometry,new T.ShaderMaterial({vertexShader,fragmentShader,uniforms,
    transparent:true,blending:T.AdditiveBlending,depthTest:false,depthWrite:false,toneMapped:false}));
  drops.frustumCulled=false;scene.add(drops);
  let active=null,count=0;
  return {
    prepare(motion,config,aspect){
      active=null;
      uniforms.tracks.value?.dispose();
      uniforms.tracks.value=null;
      if(config.weather!=='rain')return;
      const film=filmTracks(motion,config.pilot,config.seed,aspect);
      active=film.active;count=motion.count;
      const tracks=new T.DataTexture(film.data,film.slots,count+1,T.RGBAFormat,T.FloatType);
      tracks.needsUpdate=true;
      uniforms.tracks.value=tracks;uniforms.hz.value=motion.hz;
      geometry.instanceCount=film.slots;
    },
    render(time,screen){
      if(!active||time<=0)return null;
      const tick=Math.min(count-.001,time*uniforms.hz.value),n=Math.floor(tick);
      if(!active[n]&&!active[n+1])return null;
      uniforms.tick.value=tick;
      target.setSize(Math.ceil(screen.x*.84),Math.ceil(screen.y*.84));
      uniforms.size.value.set(target.width,target.height);
      renderer.setRenderTarget(target);renderer.render(scene,camera);
      return target.texture;
    }
  };
}
