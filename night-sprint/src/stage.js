import * as T from 'three';
import {effects} from './effects.js';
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
  const fx=effects(scene),cache=[];
  const low=matchMedia('(pointer:coarse)').matches;
  let cars=[], lastSize='',quality=low?1.12:1.5;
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
  function model(id,car) {
    const key=JSON.stringify(car);
    if(cache[id]?.key===key)return cache[id].car;
    const item=makeCar(car);
    if(cache[id]){
      const old=cache[id].car.group;
      world.remove(old);
      const resources=new Set();
      old.traverse(m=>{
        if(m.isMesh)resources.add(m.geometry);
        if(m.material?.map?.image?.width>=256)resources.add(m.material.map);
        if(m.material && !m.material.userData.shared)resources.add(m.material);
      });
      resources.forEach(item=>item.dispose());
    }
    cache[id]={key,car:item};
    world.add(item.group);
    return item;
  }
  function render(weather,t=0,order,plan) {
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
    renderer.render(scene,camera);
  }
  return {
    preview(car,weather,rect,angle=-.799) {
      const current=model(0,{...car,color:colors[car.paint]});
      cache.forEach(m=>m.car.group.visible=m.car===current);
      current.move({x:56,z:66.7,yaw:-.52,steer:-.089,s:0,pitch:0,roll:0,brake:false});
      director.hero(rect,angle+.52);
      camera.position.x+=56; camera.position.z-=3.3;
      render(weather);
    },
    prepare(plan) {
      fx.prepare(plan);
      const spec=gridCars(plan.config);
      cars=spec.map((c,i)=>model((i+3-plan.config.pilot)%3,c));
      cars.forEach(car=>car.group.visible=true);
    },
    race(plan,order,t,dt,cut,close=false) {
      for(const p of order)cars[p.i].move(p);
      if(close)director.photo(plan,order);
      else director.race(plan,order,t,dt,cut);
      render(plan.config.weather,t,order,plan);
      const car=cars[plan.config.pilot];
      const marker=new T.Vector3(0,1.85,0).add(car.group.position).project(camera);
      return {x:(1+marker.x)*.5*innerWidth,y:(1-marker.y)*.5*innerHeight};
    }
  };
}
