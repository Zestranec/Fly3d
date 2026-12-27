import {cpSync, existsSync, writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../../',import.meta.url));
const dest=resolve(process.argv[2]||'night-sprint/dist/pages');
if(dest===resolve(root)) throw new Error('Use a separate output directory');
for(const f of ['night-sprint/index.html','night-sprint/src','night-sprint/favicon.svg','night-sprint/style.css','night-sprint/fonts',
  'vendor/THREE_LICENSE','vendor/three.module.js','vendor/addons/utils/BufferGeometryUtils.js']) {
  cpSync(join(root,f),join(dest,f),{recursive:true});
}

writeFileSync(join(dest,'.nojekyll'),'');
if(!existsSync(join(dest,'index.html'))) writeFileSync(join(dest,'index.html'),'<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=./night-sprint/"><a href="./night-sprint/">Night Oval</a>');
