import * as T from 'three';
import {shutter} from './speed.js';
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
  const director=new Director(), camera=director.camera;
  const sky=stadium(scene,world);
  const reflection=new T.WebGLRenderTarget(1,1);
  const {mat,asphalt,base}=road(scene,reflection);
  const fx=effects(scene),cache=[],expose=shutter(renderer);
  const low=matchMedia('(pointer:coarse)').matches;
  let person,personKey,cars=[], lastSize='',quality=low?1.12:1.5;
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
    world.remove(group);
    const resources=new Set();
    group.traverse(m=>{
      if(m.isMesh)resources.add(m.geometry);
      if(m.material?.map?.image?.width>=256)resources.add(m.material.map);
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
    world.add(item.group);
    return item;
  }
  function render(weather,t=0,order,plan,close) {
    fit();
    const wet=TRACKS[weather].wet;
    mat.uniforms.wet.value=wet;
    scene.fog.density= .005+.0024*wet;
    sky.position.copy(camera.position);
    base.visible=asphalt.visible=false;
    world.scale.y=-1;
    fx.update(0,camera,t);
    renderer.setRenderTarget(reflection);
    renderer.render(scene,camera);
    world.scale.y=1;
    base.visible=asphalt.visible=true;
    fx.update(wet,camera,t,order,plan);
    renderer.setRenderTarget(null);
    expose(scene,camera,order && !close && director.mode!==9 ? order.find(p=>p.i===director.anchor) : null);
  }
  return {
    preview(car,weather,rect,angle,pilot,kit,focus) {
      const key=JSON.stringify([pilot,kit,car.number]);
      if(personKey!==key){
        if(person)remove(person);
        person=driver(kit,pilot,car.number);
        personKey=key;world.add(person);
      }
      person.visible=true;person.userData.idle(performance.now()/1000);
      const current=model(0,{...car,color:colors[car.paint]});
      cache.forEach(m=>m.car.group.visible=m.car===current && !focus);
      current.move({x:56,z:66.7,yaw:-.52,steer:-.089,s:0,pitch:0,roll:0,brake:false});
      if(focus){
        director.portrait(rect,angle+.799,person.position);
      }else{
        director.hero(rect,angle+.52);
        camera.position.x+=56; camera.position.z-=3.3;
      }
      render(weather,performance.now()/1000);
    },
    prepare(plan) {
      if(person)person.visible=false;
      fx.prepare(plan);
      const spec=gridCars(plan.config);
      cars=spec.map((c,i)=>model((i+3-plan.config.pilot)%3,c));
      cars.forEach(car=>car.group.visible=true);
    },
    race(plan,order,t,dt,cut,close=false) {
      for(const p of order)cars[p.i].move(p);
      if(close)director.photo(plan,order);
      else director.race(plan,order,t,dt,cut);
      render(plan.config.weather,t,order,plan,close);
      const car=cars[plan.config.pilot];
      const marker=new T.Vector3(0,1.85,0).add(car.group.position).project(camera);
      return {x:(1+marker.x)*.5*innerWidth,y:(1-marker.y)*.5*innerHeight};
    }
  };
}
