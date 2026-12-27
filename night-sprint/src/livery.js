import * as T from 'three';
import {texture} from './geometry.js';
import {accents} from './garage.js';

// One atlas in body coordinates. The colour boundary is evaluated at the
// same 3D location on adjacent panels, even around a wheel opening.
export function wrap(car) {
  const scheme=car.stripe===false?0:(car.scheme??2);
  const accent=accents[car.accent??0],ink='#11151c',chalk='#f2f4f3';
  const base=car.color;
  const map=texture(2048,1536,(c,w,h)=>{
    c.fillStyle=base;c.fillRect(0,0,w,h);
    c.translate(w/2,h/2);c.scale(w/4.8,h/3.6);
    function poly(color,...points) {
      c.beginPath();c.fillStyle=color;
      for(let i=0;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
      c.closePath();c.fill();
    }
    for(const s of [-1,1]){
      c.save();c.scale(1,s);
      if(scheme===1) {
        c.fillStyle=ink;c.fillRect(-2.4,.022,4.8,.135);
        c.fillStyle=accent;c.fillRect(-2.4,.174,4.8,.052);
        c.fillStyle=ink;c.fillRect(-2.4,1.367,4.8,.5);
        c.fillStyle=accent;c.fillRect(-2.4,1.33,4.8,.037);
      }
      if(scheme===2){
        poly(ink,-2.4,-.01,-1.61,-.01,-1.18,.54,.56,1.48,-2.4,1.8);
        poly(accent,-2.4,.48,-1.98,.49,.73,1.51,-.26,1.55);
        poly(base,-2.4,.84,-1.96,.79,-.08,1.53,-2.4,1.6);
        for(let i=0;i<5;i++){
          const a=-1.85+i*.123;
          poly(accent,a,.457+i*.053,a+.04,.44+i*.053,a+.66,.771+i*.044);
        }
        poly(ink,2.4,.14,2.4,.43,1.38,.55,.72,.68,1.64,.397);
        poly(accent,2.4,.07,2.4,.254,1.36,.448,.85,.58,1.18,.45);
        poly(ink,-2.4,1.49,.11,1.42,2.4,1.32,2.4,1.8,-2.4,1.8);
        poly(accent,-.36,1.46,2.4,1.27,2.4,1.32);
      }
      if(scheme===3){
        poly(ink,-2.4,-.01,-1.32,-.01,.92,1.63,-2.4,1.8);
        for(let i=0;i<9;i++){
          const x=i*.225-1.6;
          poly(accent,x,1.73,x+1.09,.711,x+.38,1.64);
          poly(chalk,x+.19,1.77,x+1.094,.817,x+.28,1.74);
        }
        poly(accent,2.4,-.01,2.4,.552,1.3,-.01);
        poly(ink,2.4,.426,2.4,.64,.78,.052);
        poly(accent,-2.4,.385,-.88,1.39,-2.4,.779);
      }
      c.restore();
    }
  });
  return map;
}

export function paintUV(mesh){
  const pos=mesh.geometry.attributes.position,uv=mesh.geometry.attributes.uv;
  for(let i=0;i<pos.count;i++) {
    const x=pos.getX(i),z=pos.getZ(i),y=pos.getY(i);
    const across=z+Math.sign(z)*Math.max(0,.84-y)*T.MathUtils.smoothstep(Math.abs(z),.35,.845);
    uv.setXY(i,.5+x/4.8,.5+across/3.6);
  }
  uv.needsUpdate=true;
}

// The race number is a separate, dimensioned door decal, independent of
// the shape of the wheel arches and of the paint atlas.
export function numberMark(car,spec){
  return texture(1024,512,(c,w,h)=>{
    // The top texels must stay transparent outside the projected number.
    c.fillStyle='#0a0e14';c.fillRect(242,7,542,471);
    c.fillStyle='#f9fbfd';c.fillRect(255,66,516,398);
    c.textAlign='center';c.font='italic 1000 48px Arial';c.fillText('S P R I N T    /    GT',512,51);
    c.fillStyle='#0e1014';c.font='italic 1000 394px Arial';c.fillText(car.number,490,405,490);
    c.fillStyle='#131720';c.fillRect(800,86,203,72);
    c.fillStyle='#fff';c.font='italic 900 61px Arial';c.fillText(spec.id,902,144);
    c.fillStyle='#fafafa';c.fillRect(800,174,203,59);
    c.fillStyle='#121519';c.font='900 38px Arial';c.fillText('RACING',901,217);
    c.fillStyle=accents[car.accent??0];c.fillRect(800,236,203,13);
    c.fillStyle='#f9f9f9';c.font='italic 900 60px Arial';c.fillText('///',128,421);
  });
}
