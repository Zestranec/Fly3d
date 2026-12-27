import * as T from 'three';
import {parts,data} from './concept-data.js';
import {basic,metal,mesh,beam,box,batch} from './geometry.js';
import {numberMark} from './livery.js';

// Geometry adapted from Eric Chadwick's Car Concept, CC BY 4.0, based on
// Unity Fan's CC0 Concept Car 004. No source artwork. See CREDITS.md.
const pieces=[];
export async function loadConcept(){
  const raw=Uint8Array.from(atob(data),c=>c.charCodeAt(0));
  const stream=new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate'));
  const bytes=await new Response(stream).arrayBuffer();
  let offset=0;
  function take(Type,count){
    const from=offset;offset+=Type.BYTES_PER_ELEMENT*count;
    return new Type(bytes.slice(from,offset));
  }
  for(const [id,m,n,count] of parts){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.BufferAttribute(Float32Array.from(take(Int16Array,n*3),x=>x/10000),3));
    g.setAttribute('normal',new T.BufferAttribute(Float32Array.from(take(Int8Array,n*3),x=>x/127),3));
    g.setAttribute('uv',new T.BufferAttribute(new Float32Array(2*n),2));
    g.setIndex(new T.BufferAttribute(take(Uint16Array,count),1));
    pieces.push({id,m,g});
  }
}

export function assembleConcept(car,group,body,paint,wheels,stops,halo) {
  const rim=new T.Group();
  const graphite=metal(0x15181e,.35,.47),hide=metal(0x242631,.81,.04),dark=metal(0x080a10,.55,.12);
  const light=metal(0xbec5ce,.24,.89),red=basic(0xff2518),accent=metal(car.color,.3,.43);
  const window=metal(0x122334,.084,.33,{transparent:true,opacity:.63,depthWrite:false,envMapIntensity:1.26});
  const rubber=metal(0x15171b,.78,.05),spokes=metal([0x535960,0xd7d8db,0xdba459][car.rims],.255,.82);
  const materials=[graphite,window,dark,hide,dark,light,accent,hide,graphite,null,graphite,paint,
    basic(0xff8011),red,basic(0xf8fdff),light,red,light,rubber,rubber,graphite,spokes];
  const mark=metal(0xffffff,.34,.14,{map:numberMark(car,{id:'GTX'}),alphaTest:.49,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
  const pad=new T.Group();
  for(const {id,m,g} of pieces){
    const wheel=id>=91 && id<=94;
    const material=id===33 || id===51 || id===72 ? paint : materials[m]??dark;
    mesh(wheel?id===92?pad:rim:body,g,material);
    if(id===50 || id===65){
      const copy=g.clone(),{position,uv}=copy.attributes;
      for(let j=0;j<position.count;j++){
        uv.setXY(j,.5+(position.getX(j)+.14)*(id===50?1:-1)*1.31,(position.getY(j)-.482)*2.59);
      }
      mesh(body,copy,mark);
    }
  }
  batch(rim);batch(pad);
  for(const s of [-1,1]){
    for(const front of [true,false]){
      const holder=new T.Group(),w=rim.clone(),caliper=pad.clone();
      holder.position.set(front?1.312:-1.645,.386,.873*s);
      if(s===1){w.rotation.y=Math.PI;caliper.rotation.y=Math.PI}
      holder.add(w,caliper);group.add(holder);
      wheels.push({holder,w,s:1,front,radius:.386});
    }
    if(car.wing){
      beam(body,graphite,[-1.85,1.016,s*.48],[-2.028,1.292,s*.48],.068,.037);
      const end=box(body,graphite,-2.047,1.283,s*1.006,.39,.2,.024);
      end.rotation.z=-.112;
      beam(body,accent,[-2.237,1.391,s*1.019],[-1.85,1.347,s*1.019],.013);
    }
    const glow=new T.Sprite(new T.SpriteMaterial({map:halo,color:0xff1500,blending:T.AdditiveBlending,depthWrite:false,transparent:true}));
    glow.position.set(-2.01,1.01,s*.41);glow.scale.set(.84,.256,1);
    group.add(glow);stops.push(glow);
  }
  box(body,dark,-2.305,.366,0,.063,.17,.63);
  if(car.plate)box(body,dark,2.284,.31,0,.076,.154,.594);
  for(const s of [-1,1]){
    for(let i=0;i<3;i++) {
      const fin=box(body,graphite,-2.162,.184,s*(.168+.143*i),.318,.116,.018);
      fin.rotation.z=-.12;
    }
  }
  if(car.wing)box(body,graphite,-2.05,1.29,0,.343,.04,2.01).rotation.z=-.092;
}
