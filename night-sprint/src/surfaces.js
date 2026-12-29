import {clouds} from './atmosphere.js';
import * as T from 'three';
import {LAP} from './circuit.js';
import {puddles} from './puddles.js';
import {columns,refill} from './wake.js';
import {DRIVE} from './scenario.js';

// The page preloads local JPEGs. The standalone build inlines the same files
// as data URLs in those links, so there is no runtime dependency on a CDN.
export async function loadSurfaces(){
  const loader=new T.TextureLoader();
  const names=['asphaltColor','asphaltNormal','grassColor','grassNormal'];
  const textures=await Promise.all(names.map(async name=>{
    const map=await loader.loadAsync(document.getElementById(name).href);
    map.name=name;
    map.wrapS=map.wrapT=T.RepeatWrapping;
    map.colorSpace=name.endsWith('Color')?T.SRGBColorSpace:T.NoColorSpace;
    map.anisotropy=2;
    return [name,{value:map}];
  }));
  return Object.fromEntries(textures);
}

const varyings=`
  varying vec3 groundPosition;
  varying vec3 groundNormal;
  varying vec2 roadCoord;
`;

// Each triangle of a skewed lattice blends three independently rotated tiles.
// Adjacent triangles share the two nonzero weights along their common edge.
// Use gradients of the continuous coordinates, never the hashed tile offset.
const projection=`
  uniform sampler2D grassColor,grassNormal;
  uniform float wet;
  struct Surface { vec3 color; vec3 slope; };

  vec3 tileSeed(vec2 cell){
    vec3 a=fract(cell.xyx*vec3(.1031,.1030,.0973));
    a+=dot(a,a.yzx+33.33);
    return fract((a.xxy+a.yzz)*a.zyx);
  }

  void tile(inout Surface result, sampler2D albedo, sampler2D relief,
            vec2 uv, vec2 dx, vec2 dy, vec2 cell, float weight){
    vec3 seed=tileSeed(cell);
    vec2 axis=normalize(seed.xy*2.-1.+vec2(.0001,0.));
    mat2 rotation=mat2(axis,vec2(-axis.y,axis.x));
    vec2 at=rotation*uv+seed.yz;
    vec2 gx=rotation*dx*.80,gy=rotation*dy*.80;
    result.color+=weight*textureGrad(albedo,at,gx,gy).rgb;
    vec3 bump=textureGrad(relief,at,gx,gy).xyz*2.-1.;
    // Invert the UV rotation for the tangent-space surface gradient.
    result.slope.xy+=weight*(bump.xy*rotation)/max(.38,bump.z);
  }

  Surface layer(sampler2D albedo,sampler2D relief,vec2 uv,vec2 dx,vec2 dy){
    vec2 lattice=vec2(uv.x-.57735027*uv.y,1.15470054*uv.y);
    vec2 cell=floor(lattice),f=fract(lattice);
    float flip=step(1.,f.x+f.y);
    vec2 corner=cell+flip;
    float stepDir=1.-2.*flip;
    vec2 r=flip+stepDir*f;
    vec3 weights=vec3(1.-r.x-r.y,r);
    weights*=weights;
    weights/=dot(weights,vec3(1.));
    Surface value=Surface(vec3(0.),vec3(0.));
    tile(value,albedo,relief,uv,dx,dy,corner,weights.x);
    tile(value,albedo,relief,uv,dx,dy,corner+vec2(stepDir,0.),weights.y);
    tile(value,albedo,relief,uv,dx,dy,corner+vec2(0.,stepDir),weights.z);
    return value;
  }

  Surface planeSample(sampler2D albedo,sampler2D relief,vec2 uv,vec2 dx,vec2 dy){
    Surface fine=layer(albedo,relief,uv,dx,dy);
    const mat2 turn=mat2(.8,.6,-.6,.8);
    const float ratio=.413;
    Surface broad=layer(albedo,relief,turn*uv*ratio+vec2(11.9,37.5),
                        turn*dx*ratio,turn*dy*ratio);
    fine.color=mix(fine.color,broad.color,.34);
    fine.slope.xy=mix(fine.slope.xy,broad.slope.xy*turn,.30);
    return fine;
  }

  Surface triplanar(sampler2D albedo,sampler2D relief,float metres,
                    vec3 n,vec3 gx,vec3 gy){
    vec3 p=groundPosition/metres;
    gx/=metres; gy/=metres;
    vec3 w=abs(n);
    w*=w; w*=w;
    w/=dot(w,vec3(1.));
    Surface result=Surface(vec3(0.),vec3(0.));
    // The local u/v axes also define how the normal map enters world space.
    // Avoid sampling a near-perpendicular projection on the long straights.
    if(w.x>.0001){
      Surface x=planeSample(albedo,relief,p.yz,gx.yz,gy.yz);
      result.color+=x.color*w.x; result.slope.yz+=x.slope.xy*w.x;
    }
    if(w.y>.0001){
      Surface y=planeSample(albedo,relief,p.zx,gx.zx,gy.zx);
      result.color+=y.color*w.y; result.slope.zx+=y.slope.xy*w.y;
    }
    if(w.z>.0001){
      Surface z=planeSample(albedo,relief,p.xy,gx.xy,gy.xy);
      result.color+=z.color*w.z; result.slope.xy+=z.slope.xy*w.z;
    }
    // Project the summed gradient onto the geometric tangent plane. A flat
    // normal map leaves the interpolated normal unchanged at every slope.
    result.slope-=dot(n,result.slope)*n;
    return result;
  }

  Surface turf(vec3 n,vec3 gx,vec3 gy){
    Surface grass=triplanar(grassColor,grassNormal,2.,n,gx,gy);
    vec3 p=groundPosition;
    float foliageMix=.5+.24*sin(.41*p.x+.34*p.z)+.26*sin(.18*p.x-.15*p.z);
    grass.color*=clamp(.68+grass.color.g*1.50,.68,1.35);
    grass.color*=mix(vec3(.24,.57,.22),vec3(.48,1.,.39),foliageMix)*(1.-wet*.16);
    grass.slope*=1.24;
    return grass;
  }

  // Fade the moving shadow map at its four edges before the sampler clips.
  float groundShadowFade(vec4 coord){
    vec2 edge=abs(2.*coord.xy/coord.w-1.);
    return 1.-smoothstep(.72,.99,max(edge.x,edge.y));
  }
`;

const roadUniforms=`
  uniform sampler2D asphaltColor,asphaltNormal,film,mirror,pools,wheelPasses;
  uniform float poolTime,evaporation;
  uniform vec4 axles[3];
  uniform vec3 stopPower;
  uniform vec2 screen;
  // Remaining depth, vertical displacement (m), and breaking crests.
  // Reconstruct from the race clock instead of accumulating frame deltas.
  vec3 wakeAt(float lapPos,float lane,float depth,float pixel){
    vec3 result=vec3(1.,0.,0.);
    float lap=lapPos+floor(poolTime/${DRIVE.toFixed(1)}-lapPos+.5);
    if(lap<0. || lap>=1.99 || poolTime<=0.)return result;
    float column=lap*${columns.toFixed(1)};
    int ix=int(column);
    float f=fract(column);
    vec2 p=groundPosition.xz;
    float eddy=textureLod(cloudField,p*.32+poolTime*vec2(.09,.07),1.25).r-.5;
    float small=textureLod(cloudField,p*.95-poolTime*vec2(.13,.01),1.5).r-.5;
    for(int wheel=0;wheel<12;wheel++){
      vec4 a=texelFetch(wheelPasses,ivec2(ix,wheel),0);
      vec4 b=texelFetch(wheelPasses,ivec2(ix+1,wheel),0);
      if(a.x==0. || b.x==0.)continue;
      vec4 tyre=mix(a,b,f);
      float age=poolTime-tyre.x;
      if(age<=0. || age>=${refill} || tyre.z<=0.)continue;
      float fill=smoothstep(.04,${refill},age);
      float radius=(.17+.075*tyre.z)*(1.-.67*fill);
      float d=abs(lane-tyre.y);
      if(d>2.65)continue;
      float shore=d+(.064+.19*fill)*eddy+.049*small;
      float cleared=tyre.z*(1.-fill)*(1.-smoothstep(.53*radius-pixel,radius+pixel,shore));
      result.x*=1.-cleared;
      if(depth<.02 || tyre.w<.012)continue;
      // The leading crest travels away from the contact patch. Shorter
      // waves follow in its wake. Opposing wave trains superimpose.
      float front=.206+age*(2.84-1.03*age);
      float q=front-d+.102*eddy+.026*small;
      if(q<-.19)continue;
      float strength=sqrt(min(1.,tyre.w*1.62))*tyre.z*(1.-fill);
      // Stop waves from jumping dry ridges into a separate pool.
      if(d>.32){
        float mid=(lane+tyre.y)*.5;
        float level=textureLod(pools,vec2(lapPos,mid/${puddles.span.toFixed(1)}+.5),0.).r;
        strength*=smoothstep(.015,.14,level-evaporation);
      }
      float bank=1.-smoothstep(.0,.11+pixel,abs(shore-radius));
      float envelope=smoothstep(-.17,.01,q)*(1.-smoothstep(.04,1.08,q));
      // Short ripples radiate from individual impacts along the long
      // travelling crest. Break its edge up with advected turbulence.
      float along=fract(lap*${LAP.toFixed(1)}*.96+tyre.y*.29)-.5;
      float pulse=front-length(vec2(along,d));
      float rings=cos(24.*pulse)*smoothstep(-.14,.04,pulse);
      float waves=(cos(q*(17.+q*5.))+.43*rings)*envelope*(1.-smoothstep(.025,.11,pixel));
      result.y+=strength*(.019*waves+.018*bank*(1.+small));
      float froth=max(.0,.54+1.6*small+.7*eddy);
      result.z+=strength*froth*(.8*bank+.45*max(0.,waves))*(1.-smoothstep(.02,.74,age));
    }
    return result;
  }
  // Expanding capillary waves from individual drops. Positions stay in
  // world space, even with a camera cut or slow-motion replay.
  vec2 rings(vec2 p){
    vec2 grid=p*2.35;
    vec3 hash=tileSeed(floor(grid));
    float age=fract(poolTime*(1.6+hash.z)+hash.x);
    vec2 d=fract(grid)-.5-(hash.xy-.5)*.24;
    float r=length(d),wave=r-age*.34;
    float crest=sin(wave*77.)*(1.-smoothstep(.0,.105,abs(wave)));
    return d/max(.025,r)*crest*(1.-age)*smoothstep(0.,.09,age);
  }
`;

// Only paint, rubber, kerbs and the simulation's water profile follow the
// track UVs. The grain and normal of the asphalt remain fixed in world space.
const pavement=`
  float x=roadCoord.x,z=roadCoord.y,edge=abs(z);
  const float lap=${LAP.toFixed(5)};
  vec3 waterProfile=texture2D(film,vec2(x/lap,z*.05+.5)).rgb;
  float water=wet<.1?0.:(wet>.9?waterProfile.g:waterProfile.r);
  float line=waterProfile.b*6.375;
  float distanceToEye=distance(cameraPosition,groundPosition);
  float gloss=0.,pool=0.,heightChange=0.,foam=0.;
  float aa=clamp(.5*fwidth(z),.003,.16);
  float stripeAA=clamp(.17*fwidth(x),.002,.25);
  float joint=aa+.034;
  bool verge=edge>7.87-joint && z<9.;
  if(verge){
    surface=turf(up,gx,gy);
    surface.color*=.70+.30*smoothstep(7.87,7.98,edge);
  }
  if(!verge || edge<7.87+joint){
    Surface road=triplanar(asphaltColor,asphaltNormal,4.04,up,gx,gy);
    float grain=clamp((road.color.g-.22)*4.3,-.55,.65);
    vec3 color=max(vec3(.025),road.color*vec3(.49,.57,.63)+grain*.060);
    water=clamp(water*(.97-.4*grain),0.,1.);
    color*=1.-.43*water;
    if(wet>.2 && wet<.9) color*=1.22-.49*smoothstep(.15,.55,water);
    if(edge>6.87-aa && z<9.){
      float stripe=.25-abs(fract(x*.34-.25)-.5);
      float block=smoothstep(-stripeAA,stripeAA,stripe);
      vec3 paint=mix(vec3(.66,.032,.016),vec3(.87,.86,.80),block)*(.81+.43*grain);
      paint*=(.85+.14*cos(x*4.29))*(1.-.33*smoothstep(7.77,7.88,edge));
      float kerb=smoothstep(6.87-aa,6.87+aa,edge);
      color=mix(color,paint,kerb);
      water*=1.-.48*kerb;
    }
    float grid=abs(mod(x-lap+7.94,10.)-5.);
    float lane=abs(mod(z+1.68,3.36)-1.68);
    float mark=1.-smoothstep(.04,.08,abs(edge-6.66));
    if(x>=lap-35. && edge<5.){
      mark=max((1.-smoothstep(.04,.067,abs(grid-2.85)))*step(lane,1.28),
               (1.-smoothstep(.04,.067,abs(lane-1.24)))*step(2.07,grid)*step(grid,2.85));
    }
    if(z>=9.){
      float rumble=step(.49,fract(.23*x-.16*z));
      color=mix(vec3(.08,.095,.135),vec3(.29,.33,.41),rumble*.83);
      if(z>11.4)color=vec3(.235,.157,.096)*(1.+grain*1.35);
      water*=.1;
    }else if(x<lap-35. && edge<6.33){
      float race=1.-smoothstep(.5,2.6,line);
      float rubber=1.-smoothstep(.07,.26,abs(line-.84)+grain*.09);
      float wear=smoothstep(.8,14.,x)*(1.-smoothstep(lap-56.,lap-35.,x));
      color*=1.-wear*(race*.19*(1.-water)+.24*rubber);
    }
    color=mix(color,vec3(.74,.76,.76)*(.85+.42*grain),mark*.88);
    if(min(x,lap-x)<.66)color=vec3(mod(floor(x/.33)+floor(z/.33),2.)*.75+.026);
    if(wet>0. && edge<7.){
      float depth=max(0.,texture2D(pools,vec2(x/lap,z/${puddles.span.toFixed(1)}+.5)).r-evaporation);
      float drained=0.;
      if(distanceToEye<48.){
        vec3 wake=wakeAt(x/lap,z,depth,aa);
        float fade=1.-smoothstep(27.,48.,distanceToEye);
        float standing=smoothstep(.02,.2,depth)*fade;
        heightChange=wake.y*standing;
        foam=wake.z*standing;
        drained=(1.-wake.x)*fade;
        depth*=1.-drained;
        color*=1.-.24*water*drained;
      }
      // Aggregate sticks through the shallow rim. The centre has its own
      // water normal and the exposed wet tarmac still shows its roughness.
      float shoreline=depth*(1.-.7*grain)-.06*grain;
      pool=smoothstep(.04,.24,shoreline)*(1.-.76*drained);
      float grazing=1.-clamp(dot(up,normalize(cameraPosition-groundPosition)),0.,1.);
      gloss=pool*(.38+.39*grazing*grazing)*(1.-smoothstep(30.,67.,distanceToEye));
      color*=1.-.38*smoothstep(-.01,.22,depth);
    }
    road.color=color;
    road.slope*=mix(2.85,2.1,water)*(1.-.92*pool);
    if(verge){
      // Only the narrow grass/kerb transition needs both materials.
      float fringe=clamp((surface.color.g-.15)*.16,-.03,.03);
      float grass=smoothstep(-aa,aa,edge-7.87+fringe);
      surface.color=mix(road.color,surface.color,grass);
      surface.slope=mix(road.slope,surface.slope,grass);
      gloss*=1.-grass;
    }else surface=road;
  }
`;

const reflection=`
  // Differentiate the height in world space so the reflected scene bends
  // with the crests regardless of track orientation or viewing angle.
  vec3 tx=cross(gy,up),ty=cross(up,gx);
  float area=dot(gx,tx);
  vec3 swell=-(tx*dFdx(heightChange)+ty*dFdy(heightChange))*sign(area)/max(abs(area),1e-8);
  if(gloss>0.){
    swell=clamp(swell,vec3(-.36),vec3(.36));
    vec3 wave=surface.slope+swell;
    if(wet>.9 && distanceToEye<23.){
      wave.xz+=.058*rings(groundPosition.xz)*(1.-smoothstep(9.,23.,distanceToEye));
    }
    vec2 ripple=(mat3(viewMatrix)*wave).xy;
    vec2 at=gl_FragCoord.xy/screen+ripple*vec2(.056,.16);
    vec2 blur=vec2(.0009,.0038)*(1.4-.75*pool);
    vec3 reflected=.5*texture2D(mirror,at).rgb+
                   .25*(texture2D(mirror,at-blur).rgb+texture2D(mirror,at+blur).rgb);
    float facing=dot(swell,normalize(cameraPosition-groundPosition));
    reflected*=clamp(1.-2.4*facing+heightChange*16.,.42,1.75);
    outgoingLight=mix(outgoingLight,reflected,gloss);
    outgoingLight+=vec3(.55,.73,.85)*min(1.,foam)*pool*.35;
  }
  // Two headlamp beams and reflected tail light lobes in the local frame
  // of each car. No extra light passes, including on the drying line.
  if(edge<7. && distanceToEye<42.){
    vec3 lamps=vec3(0.);
    for(int i=0;i<3;i++){
      vec4 car=axles[i];
      vec2 delta=groundPosition.xz-car.xy;
      float along=dot(delta,car.zw);
      float side=abs(dot(delta,vec2(-car.w,car.z)))-.71;
      if(along>2.&&along<13.){
        float wide=side/(.1+.125*along);
        float beam=exp(-wide*wide)*smoothstep(2.,3.8,along)*(1.-smoothstep(4.,13.,along));
        lamps+=vec3(.61,.8,1.)*beam*(.023+.142*water);
      }else if(along< -2. && along> -7.){
        float fade=smoothstep(2.,2.52,-along)*(1.-smoothstep(2.6,6.8,-along));
        lamps+=vec3(1.,.019,.005)*stopPower[i]*fade*exp(-11.*side*side)*(.055+.34*water);
      }
    }
    outgoingLight+=lamps*(.86+.14*surface.slope.x)*(1.-smoothstep(28.,42.,distanceToEye));
  }
`;

// Retain Three's light, shadow and fog chunks on both materials. The normal
// enters the usual lighting pass so sun and sky respond to the same relief.
export function surfaceMaterial(uniforms,road=false){
  const mat=road?new T.MeshPhongMaterial({specular:0x242526,shininess:22}):new T.MeshLambertMaterial();
  mat.side=T.DoubleSide;
  mat.customProgramCacheKey=()=>road?'asphalt':'turf';
  mat.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms);
    shader.vertexShader=varyings+shader.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      groundPosition=(modelMatrix*vec4(transformed,1.)).xyz;
      groundNormal=inverseTransformDirection(transformedNormal,viewMatrix);
      roadCoord=uv;`);
    shader.fragmentShader=varyings+clouds+projection+(road?roadUniforms:'')+shader.fragmentShader
      .replace('#include <map_fragment>',`
        vec3 up=normalize(groundNormal);
        if(up.y<0.)up=-up;
        vec3 gx=dFdx(groundPosition),gy=dFdy(groundPosition);
        Surface surface;
        ${road?pavement:'surface=turf(up,gx,gy);'}
        diffuseColor.rgb=surface.color;`)
      .replace('#include <normal_fragment_maps>',`
        normal=normalize(mat3(viewMatrix)*(up+surface.slope));`)
      .replace('#include <lights_fragment_begin>',T.ShaderChunk.lights_fragment_begin.replace(
        'directionalLightShadow.shadowIntensity',
        'directionalLightShadow.shadowIntensity * groundShadowFade(vDirectionalShadowCoord[ i ])').replace(
        'getDirectionalLightInfo( directionalLight, directLight );',
        'getDirectionalLightInfo( directionalLight, directLight ); directLight.color*=.54+.46*cloudSun(groundPosition,wet);'))
      .replace('#include <opaque_fragment>',(road?reflection:'')+'\n#include <opaque_fragment>');
  };
  return mat;
}
