// Run twice with identical browser/viewport settings on the two standalone builds.
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const {chromium,devices}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const file=process.argv.slice(2).find(arg=>!arg.startsWith('--'));
const source=pathToFileURL(resolve(file||'night-sprint/dist/Apex-Sprint.html'));
const mobile=process.argv.includes('--mobile');
const spray=process.argv.includes('--spray');
const browser=await chromium.launch({channel:'chrome'});
try{
  const page=await browser.newPage({...mobile?devices['Pixel 7']:{viewport:{width:1366,height:768}},deviceScaleFactor:1});
  await page.context().setOffline(true);
  const errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,320))});
  for(const weather of (spray?['rain']:['dry','rain'])){
    const config=spray?'seed=54&pilot=2':'seed=204&pilot=0';
    await page.goto(source.href+'?debug&'+config+'&weather='+weather);
    await page.locator('#loading').waitFor({state:'hidden'});
    const stats=await page.evaluate(async()=>{
      const frame=()=>new Promise(requestAnimationFrame);
      await frame();await frame();
      const start=performance.now();
      document.getElementById('free').click();
      const first=await frame(),times=[first],sizes={};
      const scene=document.getElementById('scene');
      while(document.getElementById('result').hidden && times.at(-1)-start<25000){
        times.push(await frame());
        const key=scene.width+'x'+scene.height;
        sizes[key]=(sizes[key]||0)+1;
      }
      const dt=times.slice(1).map((t,i)=>t-times[i]).sort((a,b)=>a-b);
      return {
        sizes,loadMs:Math.round(start),firstMs:Math.round(first-start),frames:dt.length,
        fps:+(1000*dt.length/(times.at(-1)-first)).toFixed(2),
        p95ms:+dt[Math.floor(dt.length*.95)].toFixed(2),over25ms:dt.filter(x=>x>25).length
      };
    });
    console.log(weather,stats);
    assert.deepEqual(errors,[]);
    assert.ok(await page.isVisible('#result'));
  }
}finally{await browser.close()}
