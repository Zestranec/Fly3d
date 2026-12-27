import * as T from 'three';
import {studio} from './studio.js';
import {finishPost} from './finish.js';
import {shutter} from './speed.js';
import {tyres} from './tyres.js';
import {effects} from './effects.js';
import {driver} from './driver.js';
import {makeCar} from './car.js';
import {stadium,road} from './stadium.js';
import {Director} from './camera.js';
import {TRACKS} from './model.js';
import {colors,gridCars} from './garage.js';

export function stage(canvas) {
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',alpha:false});
  const scene=new T.Scene(),world=new T.Group();
  scene.add(world);
  const bay=studio(renderer);
  const director=new Director(), camera=director.camera;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  const light=stadium(scene,world),flag=finishPost(world);
  const reflection=new T.WebGLRenderTarget(1,1);
  const {mat,asphalt,base,shadows}=road(scene,reflection);
  const fx=effects(scene),cache=[],expose=shutter(renderer);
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
    renderer.getDrawingBufferSize(mat.uniforms.screen.value);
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
  function render(weather,t=0,order,plan,close) {
    fit();
    const wet=TRACKS[weather].wet;
    mat.uniforms.wet.value=wet;
    const p=order?.find(p=>p.i===director.anchor)??order?.[0];
    light(camera,wet,p);flag(t,plan);
    shadows.material.opacity=.58-.42*wet;
    if(wet>0) {
      shadows.visible=base.visible=asphalt.visible=false;
      world.scale.y=-1;world.position.y=(p?.y??0)*2;
      fx.update(0,camera,t);
      renderer.shadowMap.autoUpdate=false;
      renderer.setRenderTarget(reflection);
      camera.layers.disable(1);
      renderer.render(scene,camera);
      camera.layers.enable(1);
      renderer.shadowMap.autoUpdate=true;
      world.scale.y=1;world.position.y=0;
      shadows.visible=base.visible=asphalt.visible=true;
    }
    fx.update(wet,camera,t,order,plan);
    renderer.setRenderTarget(null);
    expose(scene,camera,order && !close && director.mode!==9 ? order.find(p=>p.i===director.anchor) : null);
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
      fx.prepare(plan,motion);
    },
    race(plan,order,t,dt,cut,close=false) {
      for(const p of order)cars[p.i].move(p,motion.spin(p.i,t));
      if(close)director.photo(plan,order);
      else director.race(plan,order,t,dt,cut);
      render(plan.config.weather,t,order,plan,close);
      const car=cars[plan.config.pilot];
      const marker=new T.Vector3(0,1.85,0).add(car.group.position).project(camera);
      return {x:(1+marker.x)*.5*innerWidth,y:(1-marker.y)*.5*innerHeight};
    }
  };
}
