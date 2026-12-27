import * as T from 'three';
import {clamp} from './physics.js';

// Short exposure at the edges. Match the shutter direction to the projected
// road motion and keep the car, instruments and incident close-ups sharp.
export function shutter(renderer) {
  const size=new T.Vector2(),target=new T.WebGLRenderTarget(1,1,{samples:2});
  const direction=new T.Vector2(),forward=new T.Vector3(),right=new T.Vector3();
  const post=new T.Scene(),eye=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const lens=new T.ShaderMaterial({
    uniforms:{frame:{value:target.texture},flow:{value:direction}},
    vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`varying vec2 v;uniform sampler2D frame;uniform vec2 flow;
      void main(){
        vec2 pos=v-.5;
        float edge=smoothstep(.22,.62,length(pos));
        vec2 stepUV=(pos*flow.y+vec2(flow.x,0.))*edge*.011;
        vec3 col=texture2D(frame,v).rgb;
        if(edge>.0){
          for(int i=1;i<=5;i++) col+=texture2D(frame,v+stepUV*float(i)).rgb;
          col/=6.;
        }
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`
  });
  post.add(new T.Mesh(new T.PlaneGeometry(2,2),lens));
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  return (scene,camera,car)=>{
    if(!car || reduced.matches || car.speed<18) {
      renderer.render(scene,camera);return;
    }
    renderer.getDrawingBufferSize(size);target.setSize(size.x,size.y);
    forward.set(Math.cos(car.yaw),0,-Math.sin(car.yaw));
    right.setFromMatrixColumn(camera.matrixWorld,0);
    direction.set(-.6*right.dot(forward),camera.getWorldDirection(right).dot(forward));
    direction.multiplyScalar(clamp((car.speed-18)/42));
    renderer.setRenderTarget(target);renderer.render(scene,camera);
    renderer.setRenderTarget(null);renderer.render(post,eye);
  };
}
