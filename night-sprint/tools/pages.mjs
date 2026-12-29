import {cpSync, existsSync, readFileSync, writeFileSync} from 'node:fs';
import {resolve,join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../../',import.meta.url));
const dest=resolve(process.argv[2]||'night-sprint/dist/pages');
if(dest===resolve(root)) throw new Error('Use a separate output directory');
for(const f of ['night-sprint/index.html','night-sprint/src','night-sprint/favicon.svg','night-sprint/style.css','night-sprint/fonts','night-sprint/textures','night-sprint/CREDITS.md',
  'vendor/THREE_LICENSE','vendor/three.module.js','vendor/addons/utils/BufferGeometryUtils.js']) {
  cpSync(join(root,f),join(dest,f),{recursive:true});
}

writeFileSync(join(dest,'.nojekyll'),'');
if(!process.argv[2]||!existsSync(join(dest,'index.html'))) writeFileSync(join(dest,'index.html'),'<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=./night-sprint/"><a href="./night-sprint/">Apex Sprint</a>');

// Verify the module graph actually used by the static site, including the
// Three.js import map and relative URLs when mounted under a project prefix.
const entry=join(dest,'night-sprint/index.html');
const html=readFileSync(entry,'utf8');
const map=JSON.parse(html.match(/<script type="importmap">(.+?)<\/script>/)[1]).imports;
const seen=new Set();
function check(file) {
  if(seen.has(file))return;
  seen.add(file);
  if(!existsSync(file))throw new Error('Missing sprint resource '+file);
  const links=file.endsWith('.html')?/\b(?:href|src)="([^"]+)"/g:
    file.endsWith('.css')?/url\(([^)]+)\)/g:
    file.endsWith('.js')?/\bfrom\s*['"]([.][^'"]+|three)['"]/g:null;
  if(!links)return;
  for(const [,name] of readFileSync(file,'utf8').matchAll(links)) {
    if(/^https:\/\//.test(name))continue;
    check(Object.hasOwn(map,name)?resolve(dirname(entry),map[name]):resolve(dirname(file),name));
  }
}
check(entry);
console.log('Verified sprint resources:',seen.size);
