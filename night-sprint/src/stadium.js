import * as T from 'three';
import {basic,mesh,box,beam,grid,batch,texture} from './geometry.js';
import {track,LAP,runoff,racingLine,surfaceWater} from './physics.js';
import {daylight,forest} from './scenery.js';
import {random} from './random.js';

function band(group,mat,from,to,n,start=0,end=LAP) {
  const g=grid(Math.ceil((end-start)/.77),1,(u,v)=>{
    const [lane,y]=v===0?from:to;
    const s=start+u*(end-start);
    const p=track(s,lane+(lane>8 ? runoff(s):0));
    return [p.x,p.y+y,p.z,u*n,v];
  });
  if(mat.map)mat.map.wrapS=T.RepeatWrapping;
  mesh(group,g,mat);
}

function banner(label,ground='#13191c',color='#f8fcff'){
  return basic(0xffffff,{map:texture(1024,128,(c,w,h)=>{
    c.fillStyle=ground;c.fillRect(0,0,w,h);
    c.fillStyle=color;c.font='italic 1000 91px Arial';c.textAlign='center';c.fillText(label,w/2,99);
    for(const x of [18,908])for(let i=0;i<3;i++){
      c.save();c.transform(1,0,-.32,1,x+26+i*26,19);c.fillRect(0,0,16,90);c.restore();
    }
  })});
}

function paddock(group,next){
  const concrete=basic(0x899498),steel=basic(0x313e47),wall=basic(0xdce3e4),roof=basic(0x344354);
  const bay=basic(0x142229),glass=basic(0x3e5b70);
  const crowd=texture(2048,256,(c,w,h)=>{
    c.fillStyle='#283244';c.fillRect(0,0,w,h);
    for(let j=0;j<20;j++){
      c.fillStyle='#899397';c.fillRect(0,12*j,w,1);
      for(let k=0;k<256;k++) {
        const x=k*8;
        if(k%48<3 || next()<.12)continue;
        c.fillStyle=['#354469','#203655','#465781','#d8e1de','#ad443a','#162039','#f5bd48'][Math.floor(7*next())];
        c.fillRect(x,j*12,6,9);c.fillStyle='#c79879';c.fillRect(x+1,j*12+8,4,4);
      }
    }
  });
  const a=LAP-57,b=LAP+24;
  band(group,basic(0xffffff,{map:crowd}),[14,1.3],[26,7.3],1,a,b);
  band(group,concrete,[12,-.4],[14,1.3],1,a,b);
  band(group,roof,[27,8],[12,10.5],1,a,b);
  band(group,wall,[12,10.5],[12,10.92],1,a,b);
  band(group,banner('NORTH LOOP','#17212a','#dbf53e'),[12,0],[12,1.24],-6,a,b);
  for(let s=a;s<b;s+=8){
    const p=track(s,23),q=track(s,12);
    box(group,steel,p.x,5,p.z,.25,11,.25);
    beam(group,steel,[p.x,8,p.z],[q.x,10.41,q.z],.22);
  }
  band(group,wall,[-14,0],[-14,6.7],1,a,b);
  band(group,glass,[-13.96,3.8],[-13.96,5.92],1,a,b);
  band(group,steel,[-13.96,3.15],[-13.96,3.62],1,a,b);
  band(group,banner('RACE CONTROL','#db4636'),[-13.87,6.13],[-13.87,7.12],8,a,b);
  band(group,roof,[-22,7.3],[-12.6,7.3],1,a,b);
  for(let s=a;s<b;s+=6){
    band(group,bay,[-13.92,0],[-13.92,2.95],1,s,s+5.25);
    const p=track(s,-13.91);box(group,steel,p.x,5,p.z,.18,4,.21);
  }
}

export function stadium(scene,world) {
  const next=random(89241);
  const sky=daylight(scene);
  scene.fog=new T.FogExp2(0xc3d3de,.0046);
  // Exclude the solid ground under the track from the mirrored pass.
  forest(world,next).layers.set(1);
  const buildings=new T.Group();world.add(buildings);
  paddock(buildings,next);
  const pole=basic(0x41494b),rim=basic(0xd1d6d5),dark=basic(0x515960),red=basic(0xe63c26);
  const chain=texture(256,128,c=>{
    c.strokeStyle='rgba(20,35,38,.68)';c.lineWidth=1.5;
    c.beginPath();
    for(let i=-16;i<34;i++){
      c.moveTo(i*15,0);c.lineTo(i*15+92,128);
      c.moveTo(i*15,0);c.lineTo(i*15-92,128);
    }
    c.stroke();
  });
  const fence=basic(0xffffff,{map:chain,transparent:true,opacity:.58,depthWrite:false});
  const chevrons=basic(0xffffff,{map:texture(512,128,(c,w,h)=>{
    c.fillStyle='#faf9ee';c.fillRect(0,0,w,h);c.fillStyle='#ea372a';
    for(let i=0;i<5;i++){
      const x=i*102;c.beginPath();c.moveTo(x,0);c.lineTo(x+61,0);c.lineTo(x+104,64);c.lineTo(x+61,128);
      c.lineTo(x,128);c.lineTo(x+43,64);c.fill();
    }
  })});
  for(const sign of [-1,1]){
    const a=9*sign;
    for(const y of [.12,.42,.72]){
      band(buildings,dark,[a,y],[a-.063*sign,y+.105],1);
      band(buildings,rim,[a-.063*sign,y+.105],[a,y+.25],1);
      band(buildings,pole,[a,y+.25],[a,y+.3],1);
    }
    for(let s=0;s<LAP;s+=4.5){
      const p=track(s,sign*(9.12+(sign>0?runoff(s):0)));
      box(buildings,pole,p.x,p.y+.54,p.z,.13,1.18,.13);
      if(Math.abs(p.curve)>.033 && p.curve*sign>0){
        band(buildings,chevrons,[a,1.16],[a,1.85],Math.sign(p.curve),s,s+3.8);
      }
      if(s%9===0)box(buildings,red,p.x,p.y+1.16,p.z,.16,.17,.16);
    }
    for(const [a,b] of [[63,111],[158,208],[296,349],[462,528]]){
      const side=sign*9.66;
      band(buildings,fence,[side,.94],[side,3.6],(b-a)/4,a,b);
      band(buildings,dark,[side,3.6],[side,3.67],1,a,b);
      for(let s=a;s<b;s+=4.5){
        const p=track(s,side+(sign>0?runoff(s):0));box(buildings,pole,p.x,p.y+1.8,p.z,.066,3.65,.066);
      }
    }
  }
  for(const [s,label] of [[257,'APEX SPRINT'],[533,'FINAL SECTOR']]){
    const p=track(s);
    const mat=banner(label,s===257?'#14202c':'#d92e26',s===257?'#c1fc18':'#f8fcff');
    const portal=new T.Group();
    portal.position.set(p.x,p.y,p.z);portal.rotation.y=p.yaw;
    for(const side of [-1,1]){
      const z=side===1?10+runoff(s):-10;
      box(portal,pole,0,3.4,z,.46,7.5,.46);
      for(let j=0;j<6;j++)beam(portal,dark,[-.48,1+j,z],[.48,2+j,z],.086);
      box(portal,pole,0,6.69,side*5,.83,1.79,10.4);
      mesh(portal,new T.PlaneGeometry(19.96,1.66),mat,side*.44,6.7,0).rotation.y=side*Math.PI/2;
    }
    if(runoff(s))box(portal,pole,0,6.69,10+runoff(s)/2,.83,1.79,runoff(s));
    portal.updateMatrix();
    for(const m of [...portal.children]){m.applyMatrix4(portal.matrix);buildings.add(m)}
  }
  batch(buildings);
  const fill=new T.HemisphereLight(0xd3eaff,0x94897a,1.38);
  const sun=new T.DirectionalLight(0xffefd9,2.7);
  sun.castShadow=true;
  const size=matchMedia('(pointer:coarse)').matches?1024:2048;
  sun.shadow.mapSize.set(size,size);
  Object.assign(sun.shadow.camera,{left:-22,right:22,top:22,bottom:-22,near:1,far:111});
  sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.023;sun.shadow.bias=-.0002;
  scene.add(fill,sun,sun.target);
  return (camera,wet,p)=>{
    const x=p?.x??-24,y=p?.y??0,z=p?.z??67;
    camera.layers.enable(1);
    sky.position.copy(camera.position);sky.material.uniforms.wet.value=wet;
    scene.environmentIntensity=1.08-wet*.31;
    scene.fog.density=.0052+.004*wet;
    sun.position.set(x+30,y+40,z-25);sun.target.position.set(x,y,z);
    sun.intensity=2.78-wet*2.39;fill.intensity=1.26+wet*.38;
  };
}

export function road(scene,reflection) {
  const next=random(613);
  const noise=texture(512,512,(c,w,h)=>{
    const image=c.createImageData(w,h);
    for(let i=0;i<image.data.length;i+=4) {
      const n=next()*255;
      image.data.set([n,n,n,255],i);
    }
    c.putImageData(image,0,0);
  });
  noise.colorSpace=T.NoColorSpace;
  noise.wrapS=noise.wrapT=T.RepeatWrapping;
  // The R/G channels store water for the drying/rain presets. B stores
  // distance to the very same racing line that the drivers aim for.
  const w=1024,h=128,data=new Uint8Array(w*h*4);
  for(let i=0;i<w;i++){
    const s=(i+.5)*LAP/w,line=racingLine(s),rain=surfaceWater(s,0,1);
    for(let j=0;j<h;j++){
      const z=(j+.5)/h*20-10,k=4*(i+j*w);
      data[k]=Math.round(255*surfaceWater(s,z,.47));
      data[k+1]=Math.round(255*rain);
      data[k+2]=Math.min(255,Math.round(40*Math.abs(z-line)));data[k+3]=255;
    }
  }
  const film=new T.DataTexture(data,w,h);
  film.wrapS=T.RepeatWrapping;film.magFilter=film.minFilter=T.LinearFilter;film.needsUpdate=true;
  const mat=new T.ShaderMaterial({side:T.DoubleSide,
    uniforms:{film:{value:film},grain:{value:noise},mirror:{value:reflection.texture},wet:{value:0},screen:{value:new T.Vector2()}},
    vertexShader:`varying vec2 coord;varying vec3 p;
      void main(){coord=uv;p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform sampler2D grain,mirror,film;
      uniform float wet;uniform vec2 screen;
      varying vec2 coord;varying vec3 p;
      void main(){
        float d=distance(cameraPosition,p);
        float x=coord.x,z=coord.y;
        vec2 uv=gl_FragCoord.xy/screen;
        float n=texture2D(grain,coord*.224).r-.5;
        float n2=texture2D(grain,coord*vec2(.036,.16)).r-.5;
        float patches=texture2D(grain,coord*vec2(.00067,.0029)).r;
        vec3 road=texture2D(film,vec2(x/${LAP.toFixed(5)},z*.05+.5)).rgb;
        float w=wet<.1?0.:(wet>.9?road.g:road.r);
        w=clamp(w*(.89+.22*patches),0.,1.);
        float line=road.b*6.375;
        float ruts=sin(line*4.+n2*.44);
        vec3 color=vec3(.135,.138,.143)*(1.+n*.89+n2*.38+patches*.23+ruts*.075)*(1.-.61*w);
        float foliage=texture2D(grain,coord*.00034).r;
        color*=mix(.67,1.,smoothstep(.15,.43,foliage));
        color*=.99+.045*sin(x*.48)+.018*cos(x*3.48);
        float edge=abs(z);
        color*=1.-.2*smoothstep(6.7,8.,edge);
        if(edge>6.97 && edge<9.) color=vec3(.184,.241,.077)*(1.+n*1.52+n2*.57+patches*.41);
        if(edge>6.87 && edge<7.87) {
          float block=step(.49,fract(x*.34));
          color=mix(vec3(.64,.032,.016),vec3(.87,.86,.80),block)*(.78+n*.37+n2*.46);
          color*=.83+.16*cos(x*4.29);
        }
        float grid=abs(mod(x-${LAP.toFixed(5)}+7.94,10.)-5.);
        float lane=abs(mod(z+1.68,3.36)-1.68);
        float mark=max(1.-smoothstep(.04,.08,abs(abs(z)-6.66)),
          max((1.-smoothstep(.04,.067,abs(grid-2.85)))*step(lane,1.28),
            (1.-smoothstep(.04,.067,abs(lane-1.24)))*step(2.07,grid)*step(grid,2.85))*step(abs(z),5.));
        if(z>9.) {
          float rumble=step(.49,fract(.23*x-.16*z));
          color=mix(vec3(.08,.095,.135),vec3(.29,.33,.41),rumble*.83);
          if(z>11.4) color=vec3(.235,.157,.096)*(1.+n*1.52+n2*.4+patches*.5);
          w*=.1;
        }
        if(x<${LAP.toFixed(5)}-35. && abs(z)<6.33) {
          mark=0.;
          float race=1.-smoothstep(.5,2.6,line);
          color*=1.-race*.15*(1.-w);
          float seam=abs(mod(z+.89,3.24)-1.62);
          color*=.87+.13*smoothstep(.001,.036,seam);
          float rubber=1.-smoothstep(.06,.22,abs(line-.84));
          color*=1.-.24*rubber;
        }
        color=mix(color,vec3(.52,.61,.72)*(.69+.5*n),mark*.73);

        if(min(x,${LAP.toFixed(5)}-x)<.66) color=vec3(mod(floor(x/.33)+floor(z/.33),2.)*.75+.026);
        vec2 offset=vec2(n*.013,n*.044+n2*.047)*mix(1.,.51,w);
        vec3 reflected=texture2D(mirror,clamp(uv+offset,vec2(.001),vec2(.999))).rgb;
        float gloss=(.43*w)*(.74+patches*.33+n*.58)*(1.-smoothstep(27.,64.,d));
        if(wet>.2 && wet<.9) color*=1.33-.56*smoothstep(.15,.55,w);
        color+=reflected*gloss;
        color=mix(color,vec3(.49,.57,.63),smoothstep(38.,194.,d));
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`
  });
  const asphalt=mesh(scene,grid(1220,4,(u,v)=>{
    const z=-9.45+v*(18.9+runoff(u*LAP)), p=track(u*LAP,z);
    return [p.x,p.y,p.z,u*LAP,z];
  }),mat);
  const base=mesh(scene,new T.PlaneGeometry(1040,1040),basic(0x4c6037),0,-9,0);
  base.rotation.x=-Math.PI/2;
  const shadows=mesh(scene,asphalt.geometry,new T.ShadowMaterial({opacity:.55,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2}));
  shadows.receiveShadow=true;
  return {mat,asphalt,base,shadows};
}
