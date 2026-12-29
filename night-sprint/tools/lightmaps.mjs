// Convert the two Poly Haven 1K Radiance maps listed in CREDITS.md.
// Work in linear light and preserve the high end of each softbox.
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {deflateSync} from 'node:zlib';
function pack(name){
  const src=readFileSync(join(process.argv[2],name+'.hdr'));
  const dimensions='-Y 512 +X 1024\n';
  let at=src.indexOf(dimensions);
  if(at<0)throw Error('Use 1K RGBE panoramas');
  at+=dimensions.length;
  const w=1024,h=512,rgb=new Float32Array(w*h*3),line=new Uint8Array(w*4),light=[];
  for(let y=0;y<h;y++){
    if(src.readUInt32BE(at)!==0x02020400)throw Error('Invalid RGBE scanline');
    at+=4;
    for(let i=0;i<line.length;){
      const size=src[at++];
      if(size>128){line.fill(src[at++],i,i+size-128);i+=size-128}
      else {line.set(src.subarray(at,at+size),i);i+=size;at+=size}
    }
    for(let x=0;x<w;x++){
      const factor=2**(line[3*w+x]-136);
      const k=3*((h-y-1)*w+x);
      for(let j=0;j<3;j++)rgb[k+j]=line[w*j+x]*factor;
      light.push(rgb[k+1]);
    }
  }
  light.sort((a,b)=>a-b);
  console.log(name,[.1,.5,.75,.9,.95,.98,.995,.999,.9999].map(n=>light[Math.floor(n*light.length)]));
  const strength=name==='studio_small_09'?.84:1.55;
  const codes=Uint8Array.from(rgb,v=>Math.min(255,Math.round(32*Math.log2(1+v*strength*16))));
  return deflateSync(codes,{level:9}).toString('base64');
}
const studio=pack('studio_small_09'),circuit=pack('spruit_sunrise');
writeFileSync(new URL('../src/light-data.js',import.meta.url),
  '// Poly Haven, CC0. Studio Small 09 and Spruit Sunrise. See tools/lightmaps.mjs.\nexport const studio="'+studio+'",circuit="'+circuit+'";\n');
