import * as T from 'three';

// Each group of four emissions samples both banks. RS has two tips per bank.
const count=192;
const exhaustVertex=/* glsl */`
  varying vec4 vapor;
  varying vec4 swirl;

  // Centres of the outlets in local metres, measured on each body.
  vec3 tailpipe(int shape,int slot){
    float side=slot%2==0?-1.:1.;
    if(shape==0)return vec3(-2.259,.315,side*.455);
    if(shape==1)return vec3(-2.232,.325,side*(slot<2?.065:.166));
    if(shape==2)return vec3(-2.307,.503,side*.096);
    if(shape==4)return vec3(slot<2?-2.253:-2.22,.572,side*(slot<2?.552:.69));
    if(shape==5)return vec3(-2.132,.585,side*.10);
    if(shape==6)return vec3(-2.274,.52,side*.325);
    if(shape==7)return vec3(-2.319,.675,side*.116);
    if(shape==8)return vec3(-2.255,.23,side*.096);
    if(shape==9)return vec3(-2.201,.245,side*.41);
    if(shape==10)return vec3(-2.243,.29,side*.331);
    return vec3(-2.238,.246,side*.657);
  }
  void main(){
    int driver=gl_VertexID/PER_CAR;
    int id=gl_VertexID%PER_CAR;
    uint seed=uint(gl_VertexID)+23177u;
    float phase=(float(id/4)+noise4(seed).w)/float(PER_CAR/4);
    float cycle=floor(time/.94-phase);
    float birth=(cycle+phase)*.94;
    float age=time-birth;
    vec4 r=noise4(seed+uint(cycle+32.)*7193u);
    Car car=sampleCar(driver,birth);
    vec3 tip=tailpipe(int(chassis[driver].z),id%4);
    vec3 root=mount(car,tip);
    float idle=1.-smoothstep(1.,16.,car.speed);
    float load=smoothstep(-1.,8.,car.accel);
    float beat=birth*13.+float(driver)*4.1;
    float pulse=.68+.24*sin(beat)+.08*sin(beat*2.7);
    float jet=(3.1+3.*load+1.3*r.y)*(.7+.5*pulse);
    // Hot gas initially inherits the velocity of the bumper. Drag strips
    // it away in the slipstream and buoyancy curls the idle plume upwards.
    vec3 launch=car.velocity-car.forward*jet+car.up*(.08+.54*r.x)
       +car.right*((r.z-.5)*1.5+sign(tip.z)*.17);
    vec3 drift=flight(launch,vec3(1.1,3.8,.47),3.7+.9*r.w,age);
    float distanceBack=length(drift-car.velocity*age);
    float width=.108+(.89*age+.159*distanceBack)*(.77+.49*r.y);
    vec3 center=root+drift+car.right*(width*.18*sin(beat*.68+age*6.));
    vec4 eye=modelViewMatrix*vec4(center,1.);
    float fade=smoothstep(.004,.052,age)*(1.-smoothstep(.19,.93,age))
              *(1.-smoothstep(4.,11.,distanceBack))*smoothstep(1.2,3.8,-eye.z);
    float density=mix(.106,.025,idle)+load*.066;
    float alpha=car.running*fade*pulse*density*(1.+wet*.32);
    float backlight=pow(max(0.,dot(normalize(center-cameraPosition),sunDirection)),7.);
    vec3 color=mix(vec3(.249,.277,.323),vec3(.49,.408,.306),backlight*(1.-wet));
    vapor=vec4(color,alpha);
    float angle=6.28*r.x+age*(r.w-.5)*5.;
    swirl=vec4(cos(angle),sin(angle),r.z*17.+age,r.w*15.-age);
    gl_Position=projectionMatrix*eye;
    gl_PointSize=clamp(.5*screen.y*width*projectionMatrix[1][1]/max(.1,-eye.z),1.,138.);
    if(alpha<.0005)gl_Position=vec4(2.,2.,2.,1.);
  }
`;

const exhaustFragment=/* glsl */`
  varying vec4 vapor;
  varying vec4 swirl;
  float hash(vec2 p){
    vec3 a=fract(p.xyx*vec3(.1031,.103,.0973));
    a+=dot(a,a.yzx+33.33);
    return fract((a.x+a.y)*a.z);
  }
  float eddy(vec2 p){
    vec2 k=floor(p),u=fract(p);
    u=u*u*(3.-2.*u);
    return mix(mix(hash(k),hash(k+vec2(1.,0.)),u.x),
               mix(hash(k+vec2(0.,1.)),hash(k+1.),u.x),u.y);
  }
  void main(){
    vec2 p=gl_PointCoord*2.-1.;
    float rr=dot(p,p);
    if(rr>1.)discard;
    vec2 q=mat2(swirl.x,swirl.y,-swirl.y,swirl.x)*p+swirl.zw;
    float billow=.68*eddy(q*2.35)+.32*eddy(q*5.7);
    float density=smoothstep(.02,.85,billow)*(1.-smoothstep(.0,.56+.42*billow,rr));
    gl_FragColor=vec4(vapor.rgb,vapor.a*density);
    #include <colorspace_fragment>
  }
`;

export function exhaust(scene,uniforms,shared){
  const geometry=new T.BufferGeometry();
  geometry.setDrawRange(0,3*count);
  const material=new T.ShaderMaterial({
    uniforms,defines:{PER_CAR:count},transparent:true,depthWrite:false,
    vertexShader:shared+exhaustVertex,fragmentShader:exhaustFragment
  });
  const plume=new T.Points(geometry,material);
  plume.frustumCulled=false;
  scene.add(plume);
  return plume;
}
