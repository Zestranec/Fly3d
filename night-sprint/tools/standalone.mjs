// Bundle local JS, fonts and attribution into a single file for offline review.
import {execFileSync} from 'node:child_process';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const read=f=>readFileSync(f,'utf8');
const data=(file,type)=>'data:'+type+';base64,'+readFileSync(file).toString('base64');
const bundle=execFileSync(process.env.ESBUILD||'esbuild',[
  'src/main.js','--bundle','--format=iife','--target=es2021','--minify','--alias:three=../vendor/three.module.js',
],{encoding:'utf8',maxBuffer:42*1024*1024});
const css=read('style.css').replace(/url\((fonts\/[^)]+)\)/g,(_,name)=>'url('+data(name,'font/woff2')+')');
const notices=['../vendor/THREE_LICENSE','fonts/exo-2-OFL.txt','fonts/golos-text-OFL.txt'].map(read).join('\n');
const html=read('index.html').replaceAll('favicon.svg',data('favicon.svg','image/svg+xml'))
  .replace(/href="(textures\/[\w-]+\.jpg)"/g,(_,name)=>'href="'+data(name,'image/jpeg')+'"')
  .replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+css+'</style>')
  .replace(/<script type="importmap">.*?<\/script>/,'')
  .replace('<script type="module" src="src/main.js"></script>',()=>'<script>'+bundle.replaceAll('</script','<\\/script')+'</script>')
  .replace('</body>',()=>'<pre hidden>'+notices.replaceAll('&','&amp;').replaceAll('<','&lt;')+'</pre></body>');
mkdirSync('dist',{recursive:true});
writeFileSync('dist/Apex-Sprint.html',html);
