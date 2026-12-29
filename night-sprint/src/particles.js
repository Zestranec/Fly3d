import * as T from 'three';
import {exhaust} from './exhaust.js';
import {historyRows} from './tyres.js';

// Time and a vertex ID fully determine each particle. The rows per car
// come from the same 48 Hz path used for tyre tracks. Interpolate the basis
// vectors rather than yaw to avoid discontinuities during spins.
const shared=/* glsl */`
  uniform sampler2D history;
  uniform vec4 chassis[3];
  uniform vec2 screen;
  uniform float time,wet,hz;
  uniform vec3 sunDirection;
  struct Car {
    vec3 center,forward,right,up,velocity;
    float speed,accel,skid;
    vec2 water;
    vec4 depths;
    float running;
  };
  vec4 noise4(uint seed){
    uvec4 h=seed+uvec4(1u,3929u,8179u,11587u);
    h^=h>>16u;h*=0x7feb352du;h^=h>>15u;
    h*=0x846ca68bu;h^=h>>16u;
    return vec4(h)*(1./4294967296.);
  }
  vec4 key(int column,int row,float f){
    return mix(texelFetch(history,ivec2(column,row),0),
               texelFetch(history,ivec2(column+1,row),0),f);
  }
  Car sampleCar(int driver,float birth){
    int end=textureSize(history,0).x-1;
    float index=clamp(birth*hz,0.,float(end));
    int column=min(int(index),end-1),row=${historyRows}*driver;
    float f=index-float(column);
    vec4 p=key(column,row,f),basis=key(column,row+1,f);
    vec4 v=key(column,row+2,f),w=key(column,row+3,f);
    vec3 forward=normalize(vec3(basis.x,basis.z,-basis.y));
    vec3 right=normalize(vec3(basis.y,basis.w,basis.x));
    return Car(p.xyz,forward,right,normalize(cross(right,forward)),v.xyz,p.w,v.w,w.z,w.xy,key(column,row+4,f),w.w);
  }
  vec3 mount(Car car,vec3 local){
    return car.center+local.x*car.forward+local.y*car.up+local.z*car.right;
  }
  // Exact integral of dv/dt = acceleration - drag * v.
  vec3 flight(vec3 velocity,vec3 acceleration,float drag,float age){
    vec3 terminal=acceleration/drag;
    return terminal*age+(velocity-terminal)*((1.-exp(-drag*age))/drag);
  }
`;

const sprayVertex=shared+/* glsl */`
  varying vec4 tint;
  varying vec3 streak;
  void main(){
    gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;
    int id=gl_VertexID,driver=id%3;
    int group=(id/6)%20;
    bool nose=group<4,side=group>=4&&group<8;
    // Keep a sparse scattering volume. The additional samples are tiny
    // droplets, not thousands of overlapping translucent smoke cards.
    bool mist=id<9360&&(group==3||group==7||group>=16);
    float signZ=(id/3)%2==0?-1.:1.;
    vec4 r=noise4(uint(id));
    // The lightest droplets remain airborne in the wake long after the
    // heavy stream has fallen back on the road.
    float fine=mist?.64+.36*r.y:1.-pow(1.-r.y,1.63);
    float life=mix(.29,.83,fine)*(nose||side?.68:1.)*(.82+.36*r.w);
    float phase=time/life+r.x;
    float age=fract(phase)*life,birth=time-age;
    if(birth<=0.)return;
    vec4 a=noise4(uint(id)+uint(floor(phase)+1.)*12983u);
    Car car=sampleCar(driver,birth);
    float water=signZ<0.?car.water.x:car.water.y;
    float power=smoothstep(.8,32.,car.speed+car.skid*11.);
    // Sample depth at birth, so a sheet thrown clear of a puddle continues
    // to fly when the wheel reaches bare asphalt.
    vec2 depths=nose||side?car.depths.xy:car.depths.zw;
    float depthAtWheel=signZ<0.?depths.x:depths.y;
    float splash=smoothstep(.035,.68,depthAtWheel)*smoothstep(2.,21.,car.speed);
    float amount=(water*.32+.98*splash)*(.12+.88*sqrt(power))*smoothstep(.3,5.,car.speed);
    if(amount<.01 || a.w>.19+.81*sqrt(amount))return;
    vec4 dims=chassis[driver];
    float x=nose?mix(dims.w,2.26,a.x):side?mix(dims.w-.72,dims.w,a.x):dims.x-.12;
    float z=nose?mix(.78,.96,r.z):side?1.:dims.y+(a.x-.5)*.24;
    vec3 origin=mount(car,vec3(x,.065+.08*a.z,signZ*z));
    float outward=nose?5.4+6.6*a.y:side?2.+5.5*a.y:(a.y-.32)*4.9;
    float lift=nose||side?.9+2.14*a.z:1.45+a.z*3.65+fine*3.1;
    outward+=splash*(nose||side?3.+6.*a.y:1.2+5.4*a.y);
    lift+=splash*(nose||side?3.1+5.*a.z:2.2+3.4*a.z);
    // The thin fans break up into ridges as each tyre crosses standing
    // water. Neighbouring droplets share the same pulse at emission.
    float ridge=sin(46.*birth+signZ*2.+float(driver)*4.7);
    float sheet=splash*float(!mist)*(.5+.5*ridge);
    lift=mix(lift,1.4+outward*.37+1.6*ridge+.85*a.z,sheet*.53);
    outward*=1.+.13*ridge;
    vec3 velocity=car.velocity*(nose?.92+.16*r.z:side?.59:(mist?.47:.14)+.37*a.z);
    velocity+=car.right*signZ*outward*(.42+.58*power);
    velocity+=car.up*lift*(.41+.59*power);
    // Finer drops entrain in the air faster, retaining less of the wheel's
    // forward velocity. A weak crosswind fans out the suspended spray.
    float drag=mix(1.05,5.7,fine)*(1.-.22*splash);
    vec3 force=vec3(.54*drag,-9.81,-.19*drag);
    vec3 shift=flight(velocity,force,drag,age);
    // Vortices detach at the shoulders of the rear tyres. Finer droplets
    // drift sideways in the wake while heavy beads follow a short arc.
    float swirl=age*13.+birth*7.4+signZ+1.4*a.x;
    float eddy=fine*smoothstep(.03,.46,age)*(.16+.27*power);
    shift+=eddy*(car.up*cos(swirl)+car.right*signZ*sin(swirl));
    float above=dot(shift,car.up)+.08;
    if(above<0.)return;
    vec3 world=origin+shift;
    vec4 view=viewMatrix*vec4(world,1.);
    float depth=-view.z;
    if(depth<.85)return;
    gl_Position=projectionMatrix*view;
    float fade=smoothstep(0.,.04,above)*(1.-smoothstep(.49,1.,age/life));
    fade*=smoothstep(.85,3.8,depth)*(1.-smoothstep(42.,73.,depth));
    float sun=pow(max(0.,dot(normalize(world-cameraPosition),sunDirection)),7.)*(1.-.84*wet);
    vec3 base=mix(vec3(.48,.62,.75),vec3(.84,.91,1.),r.z);
    vec3 lit=base*(.71+.28*splash)+vec3(3.42,1.54,.41)*sun*(.45+a.y);
    float px=.5*screen.y*projectionMatrix[1][1]/depth;
    if(mist){
      gl_PointSize=clamp(px*(.133+age*(1.93+r.z)+splash*.12),2.,146.);
      float cloud=(nose||side?.087:.125)*(.16+.84*power)*(1.+.22*splash);
      tint=vec4(lit*vec3(.69,.78,.9),fade*amount*cloud*(1.-smoothstep(.24,.74,age)));
      streak=vec3(a.xy+age*vec2(.07,-.12),0.);
    }else{
      // Align short highlights with the projected instantaneous velocity.
      vec3 speed=force/drag+(velocity-force/drag)*exp(-age*drag);
      vec3 dir=mat3(viewMatrix)*speed;
      vec2 axis=dir.xy+view.xy*(dir.z/depth);
      // Subpixel beads use fractional coverage instead of growing into
      // white discs. A short shutter catches the glint, not the entire arc.
      float diameter=px*mix(.0058,.00069,fine)*(1.+.49*splash);
      float width=clamp(diameter,1.05,2.4);
      float len=clamp(width+px*length(axis)*(.00083+.00044*splash),1.42,6.6);
      gl_PointSize=len;
      streak=vec3(normalize(axis+vec2(.0001)),len/width);
      float glint=pow(r.z,12.)*(.46+.82*sun);
      float opacity=fade*sqrt(amount)*(.26+.41*r.z+.22*glint)*min(1.,.32+.81*diameter);
      tint=vec4(lit*(.89+.65*a.z+glint),opacity);
    }
  }`;
const sprayFragment=/* glsl */`
  uniform sampler2D cloudField;
  varying vec4 tint;
  varying vec3 streak;
  void main(){
    vec2 q=(gl_PointCoord-.5)*vec2(2.,-2.);
    float mask;
    if(streak.z==0.){
      // Low contrast turbulence in the suspended water, with a soft edge.
      float field=texture2D(cloudField,streak.xy+q*.14).r;
      field+=.38*(texture2D(cloudField,streak.yx+q*.39).r-.5);
      mask=max(0.,1.-dot(q,q));
      mask*=mask*mask*smoothstep(.15,.83,field)*1.8;
    }else{
      float u=dot(streak.xy,q),v=dot(vec2(-streak.y,streak.x),q);
      mask=smoothstep(0.,.72,1.-u*u-v*v*streak.z*streak.z);
    }
    gl_FragColor=vec4(tint.rgb,tint.a*mask);
    #include <colorspace_fragment>
  }`;

// Only friction smoke and gravel use this batch. The water batch can be
// skipped completely during a dry race.
const scrubVertex=shared+/* glsl */`
  uniform vec3 incidents[3];
  varying vec4 tint;
  varying vec3 streak;
  void main(){
    gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;
    int id=gl_VertexID,driver=id%3;
    vec4 r=noise4(uint(id)+5317u);
    float phase=fract(time*2.16+r.x),age=phase/2.16,birth=time-age;
    if(birth<=0.)return;
    Car car=sampleCar(driver,birth);
    vec3 event=incidents[driver];
    bool slide=birth>=event.x&&birth<event.y;
    bool gravel=birth>event.z;
    float speed=clamp(car.speed/36.,0.,1.);
    float side=(id/3)%2==0?-1.:1.;
    float water=side<0.?car.water.x:car.water.y;
    float haze=gravel?speed:(1.-water)*speed*(slide?.85:max(0.,car.skid-.13));
    if(haze<.012)return;
    vec3 point=mount(car,vec3(chassis[driver].x,.12,side*chassis[driver].y));
    vec3 velocity=car.forward*(speed*6.)+car.right*(side*r.y*4.)+car.up*(1.9+r.z*3.);
    vec3 world=point+flight(velocity,vec3(0.,.6,0.),1.8,age);
    vec4 view=viewMatrix*vec4(world,1.);
    if(view.z>-.8)return;
    gl_Position=projectionMatrix*view;
    gl_PointSize=clamp(.65*screen.y*(.43+phase*1.95)*projectionMatrix[1][1]/-view.z,1.,185.);
    tint=vec4(gravel?vec3(.42,.28,.14):vec3(.5,.5,.53),haze*(1.-phase)*.34);
    streak=vec3(r.xy,0.);
  }`;

// Falling rain is independent of the tyre sheets and only visible during
// rainfall. Its endpoints are generated in the vertex shader as well.
const rainVertex=shared+/* glsl */`
  void main(){
    vec4 r=noise4(uint(gl_VertexID/2)+72141u);
    vec3 p=vec3((r.x-.5)*32.,(fract(r.y-time*1.3)-.5)*14.,(r.z-.5)*32.);
    if(gl_VertexID%2==1)p+=vec3(-.06,-.22-r.w*.26,0.);
    gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+p,1.);
  }`;

export function particles(scene,air,screen){
  const uniforms={time:{value:0},screen:{value:screen},wet:air.wet,sunDirection:air.sunDirection,cloudField:air.cloudField,
    history:{value:null},hz:{value:0},chassis:{value:[]},incidents:{value:[]}};
  function batch(count,vertexShader,fragmentShader,Kind){
    const geometry=new T.BufferGeometry();
    // Only the vertex count is needed. No per-particle buffer uploads.
    geometry.setDrawRange(0,count);
    const material=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,transparent:true,depthWrite:false});
    const mesh=new Kind(geometry,material);
    mesh.frustumCulled=false;scene.add(mesh);
    return mesh;
  }
  const spray=batch(matchMedia('(pointer:coarse)').matches?20160:36000,sprayVertex,sprayFragment,T.Points);
  const scrub=batch(324,scrubVertex,sprayFragment,T.Points);
  const rain=batch(1420,rainVertex,`
    void main(){
      gl_FragColor=vec4(.49,.65,1.,.26);
      #include <colorspace_fragment>
    }`,T.LineSegments);
  const smoke=exhaust(scene,uniforms,shared);
  // Exclude the particles from the mirrored road pass.
  for(const item of [spray,rain,smoke,scrub])item.layers.set(1);
  smoke.renderOrder=2;spray.renderOrder=3;rain.renderOrder=4;
  return {
    prepare(motion,cars,plan){
      const texture=new T.DataTexture(motion.path,motion.count+1,cars.length*historyRows,T.RGBAFormat,T.FloatType);
      texture.needsUpdate=true;
      uniforms.history.value?.dispose();
      uniforms.history.value=texture;
      uniforms.hz.value=motion.hz;
      uniforms.chassis.value=cars.map(car=>car.chassis);
      uniforms.incidents.value=plan.cars.map(c=>{
        const hit=plan.impact?.victim===c.i;
        const start=hit?c.impact+.1:c.crash!==null?c.crash+.3:c.error?10:1e4;
        const end=hit?c.impact+2.8:c.crash!==null?c.crash+2.5:11.4;
        const gravel=hit&&plan.impact.type==='off'?motion.cars[c.i].gravel:1e4;
        return new T.Vector3(start,end,gravel);
      });
    },
    update(time){
      uniforms.time.value=time;
      scrub.visible=time>0;
      spray.visible=time>0&&air.wet.value>0;
      rain.visible=air.wet.value===1;
    }
  };
}
