import * as T from 'three';

// Positions use tenths of a millimetre. Normals and indices share the same
// compressed stream. Source geometry stays immutable when the car is damaged.
export async function unpack({parts,data}){
  const pieces=[];
  const raw=Uint8Array.fromBase64?Uint8Array.fromBase64(data):Uint8Array.from(atob(data),c=>c.charCodeAt(0));
  const stream=new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate'));
  const bytes=await new Response(stream).arrayBuffer();
  let offset=0;
  function take(Type,count){
    const from=offset;offset+=Type.BYTES_PER_ELEMENT*count;
    return new Type(bytes.slice(from,offset));
  }
  for(const [id,m,n,count,hasUV] of parts){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.BufferAttribute(Float32Array.from(take(Int16Array,n*3),x=>x/10000),3));
    g.setAttribute('normal',new T.BufferAttribute(Float32Array.from(take(Int8Array,n*3),x=>x/127),3));
    g.setAttribute('uv',new T.BufferAttribute(new Float32Array(2*n),2));
    g.setIndex(new T.BufferAttribute(take(Uint16Array,count),1));
    if(hasUV)g.setAttribute('uv',new T.BufferAttribute(take(Uint16Array,n*2),2,true));
    pieces.push({id,m,g});
  }
  if(offset!==bytes.byteLength)throw Error("Unexpected geometry length");
  return pieces;
}
