import * as T from 'three';
import {basic,mesh,grid} from './geometry.js';
import {pose,track} from './physics.js';
import {random} from './random.js';

// Stateless particles use race time, including in the slow-motion replay.
export function effects(scene) {
  const rand=random(3819), count=520;
  const samples=Array.from({length:count},()=>[rand(),rand(),rand(),rand()]);
  const pos=new T.BufferAttribute(new Float32Array(count*3),3);
  const rgba=new T.BufferAttribute(new Float32Array(count*4),4);
  const size=new T.BufferAttribute(new Float32Array(count),1);
  const g=new T.BufferGeometry();
  g.setAttribute('position',pos);g.setAttribute('tint',rgba);g.setAttribute('diameter',size);
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{scale:{value:0}},
    vertexShader:`attribute vec4 tint;attribute float diameter;uniform float scale;
      varying vec4 v;
      void main(){
        v=tint;vec4 p=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*p;
        gl_PointSize=clamp(scale*diameter*projectionMatrix[1][1]/max(.1,-p.z),1.,185.);
      }`,
    fragmentShader:`varying vec4 v;void main(){
      float r=length(gl_PointCoord-.5)*2.;
      gl_FragColor=vec4(v.rgb,v.a*(1.-smoothstep(.0,1.,r)));
      #include <colorspace_fragment>
    }`
  });
  const points=new T.Points(g,material);
  points.frustumCulled=false;scene.add(points);
  const rainPos=new T.BufferAttribute(new Float32Array(6*count),3);
  const rainG=new T.BufferGeometry();rainG.setAttribute('position',rainPos);
  const rain=new T.LineSegments(rainG,new T.LineBasicMaterial({color:0xbad3ff,opacity:.27,transparent:true,depthWrite:false}));
  rain.frustumCulled=false;scene.add(rain);
  const skidGroup=new T.Group();scene.add(skidGroup);
  const rubber=basic(0x040411,{transparent:true,opacity:.57,depthWrite:false});
  const streaks=new T.BufferGeometry();
  const ends=new T.BufferAttribute(new Float32Array(82*6),3);
  streaks.setAttribute('position',ends);
  const debris=new T.LineSegments(streaks,new T.LineBasicMaterial({color:0xffbc41,transparent:true,blending:T.AdditiveBlending}));
  debris.frustumCulled=false;scene.add(debris);
  let n;
  function puff(x,y,z,d,r,g,b,a) {
    pos.setXYZ(n,x,y,z);rgba.setXYZW(n,r,g,b,a);size.setX(n,d);n++;
  }
  return {
    prepare(plan) {
      for(const m of [...skidGroup.children]){m.geometry.dispose();skidGroup.remove(m)}
      for(const c of plan.cars) {
        const start=c.impact && c.slot===1?c.impact:c.crash??(c.error?9.8:null);
        if(start===null)continue;
        const duration=c.impact && c.slot===1?2.5:c.crash?2.16:1.28;
        for(const side of [-.83,.83]) {
          const strip=grid(72,1,(u,v)=>{
            const p=pose(plan,c,start+duration*u);
            const d=side+(v-.5)*.24;
            return [p.x-1.42*Math.cos(p.yaw)+d*Math.sin(p.yaw),p.y-1.42*p.slope*Math.cos(p.slip)+.027,p.z+1.42*Math.sin(p.yaw)+d*Math.cos(p.yaw)];
          });
          mesh(skidGroup,strip,rubber).userData={start,duration};
        }
      }
    },
    update(wet,cam,t,order,plan) {
      const live=Boolean(order);
      skidGroup.visible=live;
      if(live)for(const m of skidGroup.children){
        const {start,duration}=m.userData;
        m.geometry.setDrawRange(0,6*Math.max(0,Math.floor(72*(t-start)/duration)));
      }
      rain.visible=wet===1;
      if(rain.visible) {
        samples.forEach(([a,b,c,h],i)=>{
          const x=cam.position.x+(a-.5)*32,z=cam.position.z+(b-.5)*32,y=cam.position.y-7+((c-t*1.3)%1+1)%1*14;
          rainPos.setXYZ(2*i,x,y,z);rainPos.setXYZ(2*i+1,x-.06,y-.22-h*.26,z);
        });
        rainPos.needsUpdate=true;
      }
      n=0;
      const event=plan?.impact,elapsed=t-event?.at;
      debris.visible=elapsed>=0 && elapsed<.83;
      if(debris.visible){
        const driver=order.find(p=>p.i===event.victim);
        const point=pose(plan,plan.cars[event.victim],event.at);
        let sparks=0;
        for(let k=0;k<82;k++) {
          const [a,b,c,h]=samples[k];
          const age=elapsed-.16*a;
          if(age<0 || age>h*.55+.14)continue;
          const dir=Math.cos(point.roadYaw),side=Math.sin(point.roadYaw);
          const vx=(8+b*31)*dir+(c-.4)*18*side,vz=-(8+b*31)*side+(c-.4)*18*dir,vy=2+h*8;
          const x=point.x-dir-side+vx*age,y=point.y+.79+vy*age-9.8*age*age,z=point.z+side-dir+vz*age;
          if(y<point.y+.03)continue;
          ends.setXYZ(sparks*2,x,y,z);
          ends.setXYZ(sparks*2+1,x+vx*.017,y+(vy-19.6*age)*.017,z+vz*.017);
          puff(x,y,z,.075+.115*a,1,.28,.008,.98);sparks++;
        }
        streaks.setDrawRange(0,sparks*2);ends.needsUpdate=true;
        const brightness=Math.max(0,1-elapsed*4);
        puff(driver.x-Math.sin(point.roadYaw),driver.y+.55,driver.z-Math.cos(point.roadYaw),1.9,1,.29,.031,brightness*.73);
      }
      if(live)for(const p of order) {
        const spec=plan.cars[p.i];
        const hit=event?.victim===p.i;
        const gravel=hit && event.type==="off" && p.lane>10;
        const wheelspin=p.i===0 && spec.clutch<.105+.14*wet;
        const launch=t>.09 && t<(wheelspin?1.62:p.i===0?1.19:.81);
        const smoke=launch||hit && elapsed>.1 && elapsed<2.8 || p.dt>.3 || (spec.error && t>10 && t<11.4);
        const spark=!hit && p.dt>1.08 && p.dt<1.83 || (spec.touch>=0 && t>=8.4 && t<8.86);
        if((wet && p.speed>2)||smoke)for(let k=0;k<88;k++) {
          const [a,b,c,h]=samples[k+92*p.i];
          const age=((a+t*1.96)%1+1)%1;
          const lane=p.lane+(k%2?1:-1)*.84+(b-.5)*age*2.7-(gravel?age*2.45:0);
          const {x,z,y:ground}=track(p.s-4.1-age*Math.min(10,p.speed*.18),lane);
          const y=ground+.12+age*(launch?.76:smoke?2.8:.94)*c;
          if(gravel)puff(x,y,z,.58+age*2.1,.42,.28,.14,(1-age)*.29);
          else if(launch)puff(x,y,z,.42+age*1.4,.74,.72,.68,(1-age)*(1-t/1.7)*(wheelspin?.53:p.i===0?.28:.15));
          else if(smoke)puff(x,y,z,.54+age*2,.24,.25,.29,(1-age)*.18);
          else puff(x,y,z,.25+age*(1.9+h),.5,.67,.91,(1-age)*.12*wet);
        }
        if(spark)for(let k=0;k<42;k++) {
          const [a,b,c]=samples[k+128*p.i];
          const age=(a+t*4)%1;
          const lane=p.dt>0?Math.sign(p.lane)*8.64:p.lane+(spec.touch===0?1:-1)*1.1;
          const {x,z,y:ground}=track(p.s-2.33-age*6,lane+(b-.5)*age*1.74);
          puff(x,ground+.23+c*age*2-age*age,z,.15,1,.35,.035,1-age*.66);
        }
      }
      points.visible=n>0;
      if(n){
        g.setDrawRange(0,n);size.needsUpdate=pos.needsUpdate=rgba.needsUpdate=true;
        material.uniforms.scale.value=innerHeight*.65;
      }
    }
  };
}
