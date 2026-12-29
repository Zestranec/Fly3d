import * as T from 'three';
import {basic,mesh,box,texture,batch,metal} from './geometry.js';

function pitWall(){
  const map=texture(2048,1024,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,0,h);
    for(const [v,col] of [[0,'#1c2938'],[.28,'#364656'],[.71,'#111a29'],[1,'#0e1221']])g.addColorStop(v,col);
    c.fillStyle=g;c.fillRect(0,0,w,h);
    // Printed satin panels, light catching the edges of the vinyl.
    c.save();c.transform(1,0,-.78,1,550,0);
    for(const [x,width,col] of [[-60,172,'#131d2b'],[140,20,'#627481'],[177,90,'#96c527'],
      [291,33,'#749e24'],[352,870,'#192535'],[1250,112,'#263343']]){
      c.fillStyle=col;c.fillRect(x,0,width,h);
    }
    c.restore();
    c.save();c.translate(417,316);c.scale(9.7,9.7);
    c.fillStyle='#c2ed45';c.fill(new Path2D('M1 34 29 2h12l10 32H22l6-8h10l-4-14-20 22H1Z'));
    c.fillStyle='#ecf4ff';c.fill(new Path2D('M0 21h8L24 2h-8Z'));c.restore();
    for(const x of [256,1040,1824]){
      const shade=c.createRadialGradient(x,276,24,x,300,445);
      shade.addColorStop(0,'#b7eeff5a');shade.addColorStop(1,'#96cfff00');
      c.fillStyle=shade;c.fillRect(0,0,w,h);
    }
    for(let j=0;j<w;j+=512) {
      c.fillStyle='#080e1888';c.fillRect(j,0,4,h);c.fillStyle='#71849799';c.fillRect(j+4,0,2,h);
      for(let k=1;k<7;k++)for(let d=0;d<2;d++){
        c.fillStyle='#161d28';c.fillRect(j+14+478*d,156*k,6,6);
      }
    }
    for(let j=0;j<20;j++){
      c.fillStyle='#0c1522';c.fillRect(1620,421+j*12,340,7);
      c.fillStyle='#405263';c.fillRect(1620,428+j*12,340,2);
    }
  });
  return basic(0xffffff,{map});
}

function service(wall,x,materials){
  const {steel,black,light,lime,rubber}=materials;
  // Pair of slicks on each shelf and a wheeled tool chest.
  box(wall,black,x,1.14,-8.7,2.1,2.28,.97);
  for(const s of [-1,1])box(wall,steel,x+s,1.14,-8.18,.06,2.28,.08);
  for(let j=0;j<3;j++)box(wall,steel,x,.22+j,-8.14,2.04,.074,.1);
  const tyre=new T.TorusGeometry(.298,.095,9,36);
  for(let j=0;j<2;j++)for(let i=0;i<5;i++){
    const t=mesh(wall,tyre,rubber,x-.74+.37*i,.646+j,-8.17);
    t.scale.z=1.86;t.rotation.y=Math.PI/2-.14;
    box(wall,i%2?lime:light,t.position.x,t.position.y+.03,-7.77,.16,.029,.012);
  }
  x+=2.06;
  box(wall,black,x,.72,-8.32,1.88,1.32,.93);
  for(let j=0;j<6;j++){
    box(wall,steel,x,.24+.19*j,-7.84,1.77,.17,.052);
    box(wall,black,x,.278+.19*j,-7.805,1.64,.045,.026);
  }
  box(wall,lime,x,1.36,-7.84,1.88,.052,.04);
  box(wall,steel,x,1.436,-8.32,1.94,.085,1.04);
  box(wall,black,x,2.03,-8.54,1.22,.72,.08);
  for(let j=0;j<4;j++)box(wall,j===1?lime:steel,x-.24+j*.05,2.2-j*.11,-8.49,.53+j*.11,.044,.02);
}

// The sunlit inspection bay has a separate environment. Long strips and a
// wide skylight give the clear coat highlights that follow the bodywork.
export function studio(renderer,hdr) {
  const scene=new T.Scene(),rig=new T.Group(),set=new T.Group();
  scene.add(rig,set);
  const x=-24,z=68.9;
  set.position.set(x,0,z);
  const panorama=texture(2048,1024,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,0,h);
    for(const [a,b] of [[0,'#e3efff'],[.16,'#364452'],[.27,'#131b2b'],[.34,'#1b2431'],[.43,'#09101a'],[.46,'#e3f2ff'],[.51,'#212530'],[.54,'#111722'],[.68,'#55585e'],[1,'#737477']])g.addColorStop(a,b);
    c.fillStyle=g;c.fillRect(0,0,w,h);
    for(let i=0;i<8;i++){
      const a=i*256;
      c.fillStyle='#f9fbff';c.fillRect(a,212,212,47);c.fillRect(a,274,212,6);
      c.fillRect(a,365,196,9);c.fillRect(a,532,220,4);
      c.fillStyle='#05090e';c.fillRect(a+219,305,23,196);c.fillRect(a+243,383,7,117);
    }
    for(const a of [104,975,1560]){
      c.fillStyle='#fafcff';c.fillRect(a,335,168,139);
      c.fillStyle='#181e22';c.fillRect(a+77,320,10,184);
    }
  });
  panorama.mapping=T.EquirectangularReflectionMapping;
  if(hdr)scene.environment=panorama;
  scene.environmentIntensity=1.13;
  scene.background=new T.Color(0x9ca9ba);
  const steel=basic(0x273440),black=basic(0x0b1117),light=basic(0xe5f7ff);
  const panelsMat=pitWall(),lime=basic(0xc5f935),rubber=metal(0x15191f,.6,.03);
  for(let i=0;i<4;i++){
    const wall=new T.Group();wall.rotation.y=i*Math.PI/2;
    for(const dx of [-9,0,9]){
      mesh(wall,new T.PlaneGeometry(9,5.5),dx?black:panelsMat,dx,2.75,-10);
      if(dx){
        for(let k=0;k<23;k++)box(wall,steel,dx,.14+k*.162,-9.93,8.85,.146,.069);
        for(let k=-1;k<=1;k++)box(wall,black,dx+k*2.35,2.68,-9.82,2.18,.59,.056);
      }
      box(wall,steel,dx-4.45,2.75,-9.82,.21,5.5,.32);
      box(wall,black,dx,.29,-9.9,9,.58,.24);
      box(wall,light,dx,.64,-9.768,8.95,.033,.026);
      box(wall,black,dx,3.98,-9.86,9,.18,.28);
      box(wall,light,dx,3.92,-9.7,8.66,.038,.06);
      box(wall,light,dx-4.45,2.27,-9.64,.061,3.32,.042);
      box(wall,lime,dx,1.02,-9.79,8.92,.025,.02);
      box(wall,light,dx,5.11,-9.872,8.68,.37,.06);
      for(let i=0;i<6;i++)box(wall,steel,dx-4.3+i*1.45,4.81,-9.817,.063,.75,.052);
    }
    service(wall,-7.67,{steel,black,light,lime,rubber});
    service(wall,5.92,{steel,black,light,lime,rubber});
    wall.updateMatrix();
    for(const m of [...wall.children]){m.applyMatrix4(wall.matrix);set.add(m)}
  }
  for(const a of [-5,-3,3,5])box(set,light,a,5.28,0,.32,.053,16);
  batch(set);
  const sun=new T.DirectionalLight(0xfff5e5,2.19);
  sun.position.set(x-2,7,z-2);sun.target.position.set(x,0,z);
  sun.castShadow=true;
  sun.shadow.mapSize.set(1536,1536);
  Object.assign(sun.shadow.camera,{left:-4.8,right:4.8,top:4.8,bottom:-4.8,near:1,far:25});
  sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.009;sun.shadow.bias=-.0002;
  const edge=new T.DirectionalLight(0xcce6ff,1.77);edge.position.set(-5,3,4);
  scene.add(sun,sun.target,edge,new T.HemisphereLight(0xe1eaff,0x93929a,hdr?1.12:2.16));
  const rt=new T.WebGLRenderTarget(1,1);
  const floor=mesh(scene,new T.PlaneGeometry(42,42),new T.ShaderMaterial({
    uniforms:{mirror:{value:rt.texture},size:{value:new T.Vector2()}},
    vertexShader:`varying vec2 tile;void main(){tile=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform sampler2D mirror;uniform vec2 size;varying vec2 tile;
      float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.54);}
      void main(){
        vec2 uv=gl_FragCoord.xy/size;
        float d=length(tile),n=hash(floor(tile*340.));
        vec3 reflected=vec3(0.);
        float roughness=.017+.003*d;
        for(int i=0;i<8;i++){
          float a=float(i)*2.39996+n*.64;
          vec2 off=vec2(.48*cos(a),sin(a))*float(i)*.143*roughness;
          reflected+=texture2D(mirror,uv+off).rgb*.125;
        }
        vec3 color=mix(vec3(.12,.146,.181),vec3(.021,.03,.05),smoothstep(.2,8.1,d))*(.91+.14*n);
        vec2 bay=abs(mat2(.868,.497,-.497,.868)*tile);
        float side=abs(bay.y-1.96);
        if(side<.056&&bay.x<3.36)color=mix(color,vec3(.56,.68,.77),.44);
        if(bay.x>2.65&&bay.x<3.36&&side<.062)color=vec3(.36,.52,.034);
        vec2 seam=abs(mod(tile+1.24,2.48)-1.24);
        color*=.79+.21*smoothstep(.002,.009,min(seam.x,seam.y));
        color+=reflected*(.245+.015*d);
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`
  }),x,0,z);
  floor.rotation.x=-Math.PI/2;
  const shade=mesh(scene,floor.geometry,new T.ShadowMaterial({opacity:.45,depthWrite:false}),x,.003,z);
  shade.rotation.x=-Math.PI/2;shade.receiveShadow=true;
  return {rig,render(camera){
    const uniforms=floor.material.uniforms;
    const size=renderer.getDrawingBufferSize(uniforms.size.value);
    rt.setSize(Math.ceil(size.x*.46),Math.ceil(size.y*.46));
    floor.visible=shade.visible=false;
    set.scale.y=rig.scale.y=-1;renderer.setRenderTarget(rt);
    renderer.shadowMap.autoUpdate=false;renderer.render(scene,camera);
    set.scale.y=rig.scale.y=1;floor.visible=shade.visible=true;
    renderer.shadowMap.autoUpdate=true;
    renderer.setRenderTarget(null);renderer.render(scene,camera);
  }};
}
