// Start a server at the repo root, then run with Playwright, Chrome and WebKit installed.
import assert from 'node:assert/strict';
const {chromium,webkit,devices}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=process.env.SPRINT_URL||'http://127.0.0.1:8080/night-sprint/';
const screens=process.env.SHOTS;
const tests=[
  ['desktop',chromium,{viewport:{width:1366,height:768}}],
  ['iphone',webkit,devices['iPhone 13']],
  ['android',chromium,devices['Pixel 7']]
];
for(const [name,engine,settings] of tests) {
  if(process.argv[2] && process.argv[2]!==name)continue;
  const browser=await engine.launch(engine===chromium?{channel:'chrome'}:{});
  try {
    const page=await browser.newPage({...settings,deviceScaleFactor:1});
    const errors=[];
    const offline=root.startsWith('file:');
    if(offline){
      // WebKit's offline flag also blocks file: navigation. Deny HTTP(S)
      // explicitly there so the local file itself can still open.
      if(engine===webkit)await page.context().route(/^https?:/i,route=>route.abort('internetdisconnected'));
      else await page.context().setOffline(true);
    }
    page.on('request',req=>{
      if(/^https?:/.test(req.url()) && (offline || new URL(req.url()).origin!==new URL(root).origin))
        errors.push('Unexpected remote resource '+req.url());
    });
    page.setDefaultTimeout(12500);
    page.on('pageerror',err=>errors.push(err.message));
    page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text().slice(0,320))});
    const shot=async label=>{if(screens)await page.screenshot({path:screens+'/'+name+'-'+label+'.jpg',quality:92})};
    async function open(query=''){
      await page.goto(root+query);
      assert.equal(await page.title(),'Apex Sprint');
      await page.locator('#loading').waitFor({state:'hidden'});
      await page.waitForTimeout(300);
    }
    const click=selector=>page.click(selector);
    const wallet=()=>page.evaluate(()=>window.sprint.wallet);
    const visible=selector=>page.locator(selector).waitFor({state:'visible'});
    const fit=async()=>{
      const dims=await page.evaluate(()=>['panel','free','confirm'].map(id=>{
        const el=document.getElementById(id),r=el.getBoundingClientRect();
        return [r.left>=0,r.right<=innerWidth+1,r.bottom<=innerHeight+1,el.scrollWidth<=el.clientWidth+1];
      }));
      assert.ok(dims.flat().every(Boolean),JSON.stringify(dims));
    };
    await open();
    const materials=await page.evaluate(async()=>{
      const links=document.querySelectorAll('link[rel=preload][as=image]');
      return Promise.all(Array.from(links,async link=>{
        const image=new Image();
        image.crossOrigin='anonymous';image.src=link.href;
        await image.decode();
        return [link.id,image.naturalWidth,image.naturalHeight,new URL(link.href).protocol];
      }));
    });
    assert.deepEqual(materials,['asphaltColor','asphaltNormal','grassColor','grassNormal']
      .map(id=>[id,1024,1024,offline?'data:':new URL(root).protocol]));
    if(!offline&&name==='desktop'){
      const {lods,slower,recovered}=await page.evaluate(async()=>{
        const {loadVegetation,foliageBudget,woodland}=await import('./src/vegetation.js');
        const {Group,PerspectiveCamera,Vector3}=await import('three');
        const {track,LAP}=await import('./src/circuit.js');
        const models=await loadVegetation(),lods=[];
        for(const {id,m,g} of models){
          g.computeBoundingBox();
          const v=g.boundingBox.getSize(g.boundingBox.min.clone());
          if(!(Math.min(v.x,v.y,v.z)>.1&&Math.max(v.x,v.y,v.z)<3))throw Error('Invalid plant '+id);
          if(!g.index.array.every(i=>i<g.attributes.position.count))throw Error('Invalid plant index');
          (lods[id]??=[])[m]=g.index.count/3;
        }
        // Approach the same bushes at two frame rates. Check both models
        // in the overlap region, including the previous 67 m draw limit.
        const world=new Group(),camera=new PerspectiveCamera(65,1.8,.1,500);
        const lanes=Array.from({length:LAP/2},(_,i)=>track(i*2));
        const update=woodland(world,models,lanes,()=>0,()=>0,{value:0},[]);
        const brush=world.children.filter(m=>models.some(b=>b.id>=4&&b.g===m.geometry));
        const heights=new Map();
        let overlap=false,far=false;
        for(let i=0;i<180;i++){
          const eye=track(30+i*.55),aim=track(50+i*.55);
          camera.position.set(eye.x,3,eye.z);
          camera.lookAt(aim.x,1,aim.z);
          update(camera,new Vector3(aim.x,0,aim.z),i<130?1/30:1/60);
          for(const mesh of brush)for(let k=0;k<mesh.count;k++){
            const m=mesh.instanceMatrix.array,j=k*16;
            const key=[m[j+12],m[j+14]].join('/');
            if(heights.has(key)&&heights.get(key)!==m[j+5])throw Error('Shrub height changed');
            heights.set(key,m[j+5]);
            const fade=mesh.geometry.attributes.coverage.getX(k);
            if(fade>0&&fade<1)overlap=true;
            if(Math.hypot(m[j+12]-eye.x,m[j+14]-eye.z)>90)far=true;
          }
        }
        if(!overlap||!far)throw Error('Missing shrub transition or distant silhouette');
        for(const m of world.children){m.geometry.dispose();m.material.dispose();m.dispose()}
        const step=foliageBudget(false);
        for(let i=0;i<200;i++)step(1/30);
        const slower=step(1);
        for(let i=0;i<900;i++)step(1/60);
        return {lods,slower,recovered:step(0)};
      });
      assert.deepEqual(lods.map(a=>a.length),[3,3,3,3,2,2]);
      for(const row of lods)assert.ok(row.every((n,i)=>n>0&&n<(row[i-1]??4000)));
      assert.equal(slower,.48);
      assert.equal(recovered,1);
    }
    await shot('start');await fit();
    const balance=await page.textContent('#balance');
    await click('#showFilm');await visible('#theatre');
    await page.locator('#seekFilm').evaluate(e=>{
      e.value=8.375;e.dispatchEvent(new Event('input'));
    });
    assert.equal(await page.textContent('#filmTime'),'08,4');
    await page.selectOption('#filmDriver','2');
    await page.selectOption('#shot','drone');
    await click('#rateFilm');assert.equal(await page.textContent('#rateFilm'),'0,5×');
    await page.mouse.move(158,225);await page.mouse.down();
    await page.mouse.move(232,250,{steps:4});await page.mouse.up();
    assert.equal(await page.inputValue('#shot'),'orbit');
    assert.ok(await page.locator('.deck').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    await shot('cinema');
    if(name==='desktop'){
      const saved=page.waitForEvent('download');
      await click('#saveFrame');
      const file=await saved;
      assert.match(file.suggestedFilename(),/^Apex-Sprint-dry-8375\.jpg$/);
      let bytes=0;
      for await(const chunk of await file.createReadStream())bytes+=chunk.length;
      assert.ok(bytes>50000,'empty frame');
      const pixels=await page.locator('#scene').evaluate(c=>c.width*c.height);
      assert.ok(pixels>2e6 && pixels<=2350000,'photo resolution outside budget');
    }
    await click('#exitFilm');await visible('#setup');
    assert.equal(await page.textContent('#balance'),balance);
    if(name==='desktop'){
      await page.setViewportSize({width:375,height:667});
      await page.waitForTimeout(300);await shot('compact');await fit();
      await page.setViewportSize({width:1366,height:768});
    }
    await click('#garage');
    const body=i=>click('#shape button[value="'+i+'"]');
    const value=id=>page.getAttribute('#'+id+' [aria-pressed=true]','value');
    assert.equal(await page.locator('#shape button').count(),11);
    assert.equal(await value('shape'),'8');
    for(let i=4;i<11;i++){
      await body(i);await page.waitForTimeout(140);
      await shot(['s8','xr','lmp','gt3','911','m4','488'][i-4]);
      if(i>=8)assert.equal(await page.textContent('#identityTitle'),['Porsche 911 GT3','BMW M4 GT3','Ferrari 488 Pista Widebody'][i-8]);
      await page.fill('#plate','ГТ '+i);
      await click('#rims button[value="'+(i%3)+'"]');
      await click('#scheme button[value="'+(1+i%3)+'"]');
      if(i%2)await click('#wing');
    }
    for(let i=0;i<3;i++){
      await body(i);await page.waitForTimeout(120);
      await shot(['v12','rs','lm'][i]);
      await page.fill('#plate','ТЕСТ '+i);
      await page.fill('#carNo',String(i+10));
      await click('#paints button[value="'+i+'"]');
      await click('#rims button[value="'+(2-i)+'"]');
      await click('#scheme button[value="'+(i+1)+'"]');
      await click('#accent button[value="'+(i+2)+'"]');
      if(i===1)await click('#wing');
      if(i===2)await click('#stripe');
    }
    await body(3);await page.fill('#carName','Вихрь');await page.fill('#carNo','33');
    await click('#scheme button:last-child');
    await click('#accent button:nth-child(4)');await click('#rims button:last-child');await page.fill('#plate','НЕ ДОГОНИШЬ😜');
    await page.waitForTimeout(140);await shot('plate');
    await click('#paints button:nth-child(3)');await click('#wing');await click('#save');await visible('#selection');
    await open();
    assert.equal(await page.textContent('#name'),'Вихрь');
    assert.equal(await page.textContent('#number'),'№33');
    await click('#garage');
    for(let i=4;i<11;i++){
      await body(i);
      assert.equal(await page.inputValue('#plate'),'ГТ '+i);
      assert.equal(await value('rims'),String(i%3));
      assert.equal(await value('scheme'),String(1+i%3));
      assert.equal(await page.isChecked('#wing'),i%2===0);
    }
    for(let i=0;i<3;i++){
      await body(i);
      assert.equal(await page.inputValue('#plate'),'ТЕСТ '+i);
      assert.equal(await page.inputValue('#carNo'),String(i+10));
      assert.equal(await page.isChecked('#wing'),i!==1);
      assert.equal(await page.isChecked('#stripe'),i!==2);
      for(const [id,k] of Object.entries({shape:i,paints:i,rims:2-i,scheme:i+1,accent:i+2}))
        assert.equal(await value(id),String(k));
    }
    await page.fill('#plate','ОТМЕНА');await click('#cancel');
    await click('#garage');assert.equal(await value('shape'),'3');await body(2);
    assert.equal(await page.inputValue('#plate'),'ТЕСТ 2');
    await click('#save');await visible('#selection');await open();await click('#garage');
    assert.equal(await value('shape'),'2');
    assert.equal(await page.inputValue('#plate'),'ТЕСТ 2');
    await body(3);await click('#save');await visible('#selection');
    const editKit=async()=>{
      await click('#garage');
      assert.equal(await page.inputValue('#plate'),'НЕ ДОГОНИШЬ😜');
      for(const [id,k] of [['scheme',3],['accent',3],['rims',2]])
        assert.equal(await page.getAttribute('#'+id+' [aria-pressed=true]','value'),String(k));
      assert.equal(await page.getAttribute('#shape [aria-pressed=true]','value'),'3');
      await click('#garageTabs button:last-child');
      await click('#team button:nth-child(2)');
    };
    await editKit();
    await click('#shell button:nth-child(5)');await click('#visor button:nth-child(2)');
    await click('#pattern button:last-child');await click('#suit button:last-child');
    await click('#trim button:nth-child(3)');await click('#pose button:first-child');await shot('driver');
    await click('#team button:first-child');await click('#pose button:last-child');await click('#zoom');
    await page.waitForTimeout(280);
    assert.equal(await page.getAttribute('#zoom','aria-expanded'),'true');
    await shot('portrait');await click('#zoom');
    await click('#save');await visible('#selection');
    await open();await editKit();
    for(const [id,k] of Object.entries({suit:5,trim:2,shell:4,visor:1,pattern:2,pose:0})){
      assert.equal(await page.getAttribute('#'+id+' [aria-pressed=true]','value'),String(k));
    }
    await click('#team button:first-child');assert.equal(await value('pose'),'2');
    await click('#team button:nth-child(2)');
    await click('#shell button:first-child');await click('#cancel');await editKit();
    assert.equal(await page.getAttribute('#shell [aria-pressed=true]','value'),'4');
    await click('#cancel');await visible('#selection');
    await click('#weather button:nth-child(3)');await click('#goal button:nth-child(2)');
    assert.equal(await page.textContent('.pilot .odds'),'×1,64');
    await page.fill('#stake','1001');assert.ok(await page.isDisabled('#confirm'));
    await page.fill('#stake','20');assert.equal(await page.textContent('#return'),'32,80');
    await click('#help');await click('#close');
    if(name==='desktop'){
      const state=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('night-sprint.1')));
      await click('#pilots button:nth-child(2)');
      await page.evaluate(()=>{const b=document.querySelector('#confirm');b.click();b.click()});
      await visible('#hud');
      const started=await state();
      assert.equal(started.balance,98000);
      assert.equal(started.serial,1);
      await page.reload();await visible('#hud');
      assert.deepEqual(await state(),started);
      // Resume an elapsed round in the same context to verify settlement on reload.
      await page.evaluate(()=>{
        const key='night-sprint.1',s=JSON.parse(localStorage.getItem(key));
        s.pending.at-=23000;localStorage.setItem(key,JSON.stringify(s));
      });
      await page.reload();await visible('#result');
      const closed=await state();
      assert.equal(closed.pending,null);
      assert.equal(closed.balance,98000+(started.pending.order.slice(0,2).includes(1)?3000:0));
      await open();
      assert.deepEqual(await state(),closed);
    }
    if(name!=='desktop') {
      const {width,height}=page.viewportSize();
      await page.setViewportSize({width:height,height:width});await page.waitForTimeout(250);
      await shot('wide');await fit();
      await page.setViewportSize({width,height});
    }
    for(const kind of ['spin','off']){
      await open('?debug&seed=2&case='+kind+'&speed=3');
      await page.evaluate(()=>{
        const initialReadout=new MutationObserver(()=>{
          if(!document.getElementById('live').hidden){
            window.gridSpeed=document.getElementById('mySpeed').textContent;
            initialReadout.disconnect();
          }
        });
        initialReadout.observe(document.getElementById('mySpeed'),{childList:true});
      });
      await click('#sound');await click('#free');
      await visible('#gauge');await visible('#map');
      assert.equal(await page.locator('#markers .badge').count(),3);
      assert.match(await page.textContent('#gear'),/^[1-6]$/);
      assert.equal(await page.evaluate(()=>window.gridSpeed),'0');
      assert.equal(await page.locator('#lights b').count(),5);
      await page.waitForFunction(()=>Number(document.getElementById('mySpeed').textContent)>30);
      assert.ok(!await page.isVisible('#lights'));
      const initial=await page.getAttribute('#markers g[data-car="0"]','transform');
      await visible('#cinema');await page.waitForTimeout(410);
      assert.notEqual(await page.getAttribute('#markers g[data-car="0"]','transform'),initial);
      await shot(kind);
      assert.equal(await page.evaluate(()=>sprint.current.play.plan.impact.type),kind);
      if(kind==='off'){
        await visible('#skip');await click('#skip');
      }else{
        await page.locator('#cinema').waitFor({state:'hidden'});
        assert.ok(!await page.isVisible('#lost'));
      }
      await visible('#result');
      assert.equal((await wallet()).balance,100000);
      assert.match(await page.textContent('#place'),kind==='off'?/Сход/:/3-е место/);
    }
    await open('?debug&weather=rain&case=crash&speed=3');
    await shot('rain');await click('#confirm');
    assert.equal((await wallet()).balance,98000);
    await visible('#skip');await shot('crash');await click('#skip');
    await visible('#result');assert.equal((await wallet()).balance,98000);
    await click('#again');await click('#free');await visible('#watch');await click('#watch');
    await visible('#result');assert.equal((await wallet()).balance,98000);
    await open('?debug&weather=drying&case=win&speed=5&goal=top2');
    await page.evaluate(()=>{const b=document.querySelector('#confirm');b.click();b.click()});
    await visible('#result');await shot('win');
    assert.equal((await wallet()).balance,101280);
    assert.equal((await wallet()).serial,1);
    const settled=await wallet();
    await click('#filmReplay');await visible('#theatre');await click('#playFilm');
    await page.selectOption('#shot','reverse');
    await click('#exitFilm');await visible('#result');
    assert.deepEqual(await wallet(),settled);
    await click('#replay');await visible('#stopReplay');await click('#stopReplay');
    assert.equal((await wallet()).balance,101280);
    await open('?debug&case=photo&speed=5');
    await click('#free');await visible('#result');
    assert.match(await page.textContent('#replay'),/Фотофиниш/);
    await click('#replay');await visible('#stopReplay');await page.waitForTimeout(1110);await shot('photo');await visible('#result');
    assert.equal((await wallet()).balance,100000);
    if(name==='desktop')for(const weather of ['dry','drying','rain']){
      await open('?debug&weather='+weather+'&seed=204');
      // Capture real draw calls. Each plume should be drawn exactly once,
      // even on wet asphalt where the scene also renders into a mirror.
      await page.evaluate(()=>{
        const gl=document.getElementById('scene').getContext('webgl2');
        const draw=gl.drawArrays.bind(gl);
        const instances=gl.drawElementsInstanced.bind(gl);
        window.filmDraws=0;
        gl.drawElementsInstanced=(...args)=>{
          if(args[1]===6&&args[4]===120)window.filmDraws++;
          instances(...args);
        };
        window.pointBatches=[];
        gl.drawArrays=(mode,start,count)=>{
          if(mode===gl.POINTS)window.pointBatches.push(count);
          draw(mode,start,count);
        };
        window.requestAnimationFrame=fn=>{window.advance??=fn;return 0};
        document.getElementById('free').click();
      });
      await page.waitForFunction(()=>window.advance&&sprint.current,null,{polling:100});
      const result=await page.evaluate(()=>{
        const gl=document.getElementById('scene').getContext('webgl2');
        const {drawingBufferWidth:w,drawingBufferHeight:h}=gl;
        const rgba=new Uint8Array(w*h*4);
        window.advance(sprint.current.zero+2167);
        gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,rgba);
        let white=0,dark=0;
        for(let i=0;i<rgba.length;i+=4){
          if(Math.min(rgba[i],rgba[i+1],rgba[i+2])>=250)white++;
          if(Math.max(rgba[i],rgba[i+1],rgba[i+2])<=8)dark++;
        }
        window.pointBatches.length=0;
        window.advance(sprint.current.zero+3500);
        return {white:white/(w*h),dark:dark/(w*h),points:window.pointBatches,glError:gl.getError()};
      });
      console.log(weather,result);
      assert.equal(result.glError,0);
      assert.ok(result.white<.01&&result.dark<.02);
      assert.equal(result.points.filter(n=>n===36000).length,weather==='dry'?0:1);
      assert.equal(result.points.filter(n=>n===576).length,1);
      await shot(weather+'-light');
      const glass=await page.evaluate(()=>{
        const start=window.filmDraws;
        window.advance(sprint.current.zero+7130);
        const following=window.filmDraws-start;
        window.advance(sprint.current.zero+10200);
        return [start,following,window.filmDraws-start-following];
      });
      assert.deepEqual(glass,[0,weather==='rain'?1:0,0]);
    }
    assert.deepEqual(errors,[]);
    console.log(name,'passed');
  } finally {await browser.close()}
}
