import * as T from 'three';
import {inflate} from './unpack.js';
import {studio,circuit} from './light-data.js';

export const reflections={};
export async function loadLighting(){
  const linear=Uint16Array.from({length:256},(_,i)=>T.DataUtils.toHalfFloat((2**(i/32)-1)/16));
  await Promise.all(Object.entries({studio,circuit}).map(async ([name,packed])=>{
    const bytes=new Uint8Array(await inflate(packed));
    const rgba=new Uint16Array(1024*512*4);
    for(let i=0,j=0;i<bytes.length;i+=3,j+=4){
      rgba[j]=linear[bytes[i]];rgba[j+1]=linear[bytes[i+1]];
      rgba[j+2]=linear[bytes[i+2]];rgba[j+3]=15360;
    }
    const map=new T.DataTexture(rgba,1024,512,T.RGBAFormat,T.HalfFloatType);
    map.mapping=T.EquirectangularReflectionMapping;
    map.minFilter=map.magFilter=T.LinearFilter;
    map.needsUpdate=true;
    reflections[name]=map;
  }));
}
