import {atmosphere} from './atmosphere.js';
import * as T from 'three';
import {studio} from './studio.js';
import {finishPost} from './finish.js';
import {rainGlass} from './lens.js';
import {shutter} from './speed.js';
import {tyres} from './tyres.js';
import {particles} from './particles.js';
import {waterLoss} from './puddles.js';
import {effects} from './effects.js';
import {driver} from './driver.js';
import {makeCar} from './car.js';
import {stadium,road} from './stadium.js';
import {Director} from './camera.js';
import {TRACKS} from './model.js';
import {colors,gridCars} from './garage.js';

export function stage(canvas,surfaces,plants) {
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',alpha:false});
  const scene=new T.Scene(),world=new T.Group();
  scene.add(world);
  // Three also uses a half-float render target to prefilter environment maps.
  // Keep the 8-bit path independent of those targets, even in the garage.
  const hdr=renderer.extensions.has('EXT_color_buffer_float')||renderer.extensions.has('EXT_color_buffer_half_float');
  const bay=studio(renderer,hdr);
  const director=new Director(), camera=director.camera;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  const air=atmosphere(),ground={...surfaces,...air,wheelPasses:{value:null}};
  const light=stadium(scene,world,ground,plants),flag=finishPost(world);
  if(!hdr){
    scene.environment=null;
    scene.add(new T.HemisphereLight(0xe0e7ff,0xa0a4bc,.75));
  }
  const reflection=new T.WebGLRenderTarget(1,1);
  const {screen,asphalt,base,poolTime,evaporation}=road(scene,reflection,ground);
  const plumes=particles(scene,air,screen),glass=rainGlass(renderer);
  const fx=effects(scene),cache=[],expose=shutter(renderer,air,light.sun,hdr);
  const low=matchMedia('(pointer:coarse)').matches;
  let motion,person,personKey,cars=[], lastSize='',quality=low?1.12:1.5;
  function fit() {
    const tag=innerWidth+' '+innerHeight+' '+quality;
    if(lastSize===tag)return;
    lastSize=tag;
    const scale=Math.min(quality,devicePixelRatio,Math.sqrt(2350000/(innerWidth*innerHeight)));
    renderer.setPixelRatio(scale);
    renderer.setSize(innerWidth,innerHeight,false);
    reflection.setSize(Math.ceil(innerWidth*.51),Math.ceil(innerHeight*.51));
    renderer.getDrawingBufferSize(screen);
  }
  function remove(group){
    group.removeFromParent();
    const resources=new Set();
    group.traverse(m=>{
      if(m.isMesh)resources.add(m.geometry);
      if(m.material?.map?.image?.width>=256 && !m.material.userData.shared)resources.add(m.material.map);
      if(m.material && !m.material.userData.shared)resources.add(m.material);
    });
    resources.forEach(item=>item.dispose());
  }
  function model(id,car) {
    const key=JSON.stringify(car);
    if(cache[id]?.key===key)return cache[id].car;
    const item=makeCar(car);
    if(cache[id])remove(cache[id].car.group);
    cache[id]={key,car:item};
    item.group.traverse(m=>{if(m.isMesh && !m.material.transparent){m.castShadow=true;m.receiveShadow=true}});
    world.add(item.group);
    return item;
  }
  function render(weather,t=0,order,plan,close,dt) {
    fit();
    const wet=TRACKS[weather].wet;
    ground.wet.value=wet;
    evaporation.value=waterLoss(wet);
    poolTime.value=t;
    const p=order?.find(p=>p.i===director.anchor)??order?.[0];
    light.update(camera,wet,p,dt);flag(t,plan);
    if(wet>0) {
      base.visible=asphalt.visible=false;
      // One reflection pass for all pools. Match the plane to the local
      // gradient so the reflected tyres meet the road on climbs too.
      const x=-Math.sin(p.slope)*Math.cos(p.roadYaw),y=Math.cos(p.slope);
      const z=Math.sin(p.slope)*Math.sin(p.roadYaw),d=-(x*p.x+y*p.y+z*p.z);
      air.mirrorPlane.value.set(x,y,z,d);
      world.matrixAutoUpdate=false;
      world.matrix.set(1-2*x*x,-2*x*y,-2*x*z,-2*d*x,
        -2*y*x,1-2*y*y,-2*y*z,-2*d*y,
        -2*z*x,-2*z*y,1-2*z*z,-2*d*z, 0,0,0,1);
      world.matrixWorldNeedsUpdate=true;
      scene.fog.density=.006+.004*wet;
      fx.update(t);
      renderer.shadowMap.autoUpdate=false;
      renderer.setRenderTarget(reflection);
      camera.layers.disable(1);
      renderer.render(scene,camera);
      camera.layers.enable(1);
      renderer.shadowMap.autoUpdate=true;
      world.matrixAutoUpdate=true;
      air.mirrorPlane.value.set(0,0,0,0);scene.fog.density=0;
      base.visible=asphalt.visible=true;
    }
    plumes.update(t);
    fx.update(t,order,plan);
    const film=!close&&director.anchor===plan.config.pilot?glass.render(t,screen):null;
    renderer.setRenderTarget(null);
    expose(scene,camera,!close&&director.mode!==9?p:null,film);
  }
  return {
    preview(car,weather,rect,angle,pilot,kit,focus,plate,tuning,zoom) {
      const key=JSON.stringify([pilot,kit,car.number]);
      if(personKey!==key){
        if(person)remove(person);
        person=driver(kit,pilot,car.number);
        personKey=key;bay.rig.add(person);
        person.traverse(m=>{if(m.isMesh&&!m.material.transparent){m.castShadow=true;m.receiveShadow=true}});
      }
      person.visible=!plate&&!tuning;person.userData.idle(performance.now()/1000);
      const current=model(0,{...car,color:colors[car.paint]});
      cache.forEach(m=>m.car.group.visible=m.car===current && !focus);
      if(current.group.parent!==bay.rig)bay.rig.add(current.group);
      current.move({x:-24,z:68.9,yaw:-.52,steer:-.089,s:0,pitch:0,roll:0,brake:false});
      if(plate){
        director.plate(rect,current.group);
      }else if(focus){
        director.portrait(rect,angle+.799,person.position,zoom);
      }else{
        director.hero(rect,angle+.52,tuning);
        camera.position.x-=24; camera.position.z-=1.1;
      }
      fit();bay.render(camera);
    },
    prepare(plan) {
      if(person)person.visible=false;
      const spec=gridCars(plan.config);
      cars=spec.map((c,i)=>model((i+3-plan.config.pilot)%3,c));
      cars.forEach(car=>{world.add(car.group);car.group.visible=true});
      motion=tyres(plan,cars);
      const wakes=motion.wakes;
      ground.wheelPasses.value?.dispose();
      ground.wheelPasses.value=null;
      if(wakes){
        const map=new T.DataTexture(wakes.data,wakes.width,wakes.rows,T.RGBAFormat,T.FloatType);
        map.needsUpdate=true;
        ground.wheelPasses.value=map;
      }
      glass.prepare(motion,plan.config,innerWidth/innerHeight);
      fx.prepare(plan);
      plumes.prepare(motion,cars,plan);
    },
    race(plan,order,t,dt,cut,close=false) {
      for(const p of order)cars[p.i].move(p,motion.spin(p.i,t));
      if(close)director.photo(plan,order);
      else director.race(plan,order,t,dt,cut);
      render(plan.config.weather,t,order,plan,close,cut?0:dt);
      const car=cars[plan.config.pilot];
      const marker=new T.Vector3(0,1.85,0).add(car.group.position).project(camera);
      return {x:(1+marker.x)*.5*innerWidth,y:(1-marker.y)*.5*innerHeight};
    }
  };
}
