/* Run with playwright-core on NODE_PATH; start the atlas server first. */
const {chromium}=require('playwright-core');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),out=path.join(root,'evidence'),base=process.env.ATLAS_URL||'http://127.0.0.1:4362/';
const result={errors:[]};
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 const ctx=await browser.newContext({viewport:{width:1440,height:1000},deviceScaleFactor:1});
 const p=await ctx.newPage();p.on('pageerror',e=>result.errors.push(e.message));p.setDefaultTimeout(4500);
 const snap=(name,page=p)=>page.screenshot({path:path.join(out,name+'.jpg'),quality:86});
 await p.goto(base);await p.evaluate(()=>document.fonts.ready);await snap('atlas-desktop');
 result.navigation=await p.evaluate(()=>({load_ms:performance.getEntriesByType('navigation')[0].loadEventEnd,dcl_ms:performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd,bytes:performance.getEntriesByType('resource').reduce((a,b)=>a+b.encodedBodySize,0),heap:performance.memory?.usedJSHeapSize}));
 await p.locator('.cluster').first().focus();await p.keyboard.press('Enter');assert.notEqual(await p.locator('#scale').innerText(),'河口全域');
 await p.selectOption('#school','tongji');await p.locator('#detail [data-id="tongji-siping"]').click();assert.match(p.url(),/campus=tongji-siping/);
 await p.reload();assert.equal(await p.locator('#school').inputValue(),'tongji');assert.equal(await p.locator('#footprints').getAttribute('display'),'inline');
 assert.ok(await p.locator('#nearby image').count()>0);
 await snap('campus-detail');
 await p.click('#venue-mode');await p.locator('.site-cluster').first().click();await p.locator('.site').first().click();
 const site=await p.locator('#detail h3').innerText();await p.reload();assert.equal(await p.locator('#detail h3').innerText(),site);
 result.venueSelected=site;await snap('venue-detail');await p.click('#campus-mode');
 await p.locator('#reset').click();await p.locator('#filter').fill('曹路');assert.ok(await p.locator('.roster article:visible').count()>=2);
 await p.locator('.roster article:visible h3 a').first().click();await p.locator('#reset').click();
 for(const id of ['nocturne','hydrograph','relief','transects','screen','photogravure','engraving']){
   await p.locator('[data-plate='+id+']').click();assert.ok((await p.locator('#basemap').getAttribute('href')).includes(id));
   if(id==='screen'){await p.waitForFunction(()=>window.screenPoints?.length);const pos=await p.evaluate(()=>{const [x,y]=window.screenPoints.find(([x,y])=>x>280&&x<400&&y>185&&y<400);const q=new DOMPoint(x,y).matrixTransform(document.querySelector('#map').getScreenCTM());return {x:q.x,y:q.y};});await p.mouse.move(pos.x,pos.y);await p.waitForTimeout(120);result.screenActive=await p.locator('#field-overlay circle').count();assert.ok(result.screenActive>0 && result.screenActive<30);}
 }
 await p.goto(base+'compare.html');await p.selectOption('#extent',{label:'长江口三岛'});await p.locator('select').first().selectOption('relief');let maps=await p.locator('.comparemap').evaluateAll(es=>es.map(el=>el.getAttribute('viewBox')));assert.equal(maps[0],maps[1]);
 const right=await p.locator('.comparemap').last().boundingBox();const px=right.x+right.width/2,py=right.y+right.height/2;
 await p.mouse.move(px,py);await p.mouse.down();await p.mouse.move(px+55,py-31,{steps:8});await p.mouse.up();
 const moved=await p.locator('.comparemap').evaluateAll(es=>es.map(el=>el.getAttribute('viewBox')));
 assert.equal(moved[0],moved[1]);assert.notEqual(moved[0],maps[0]);result.pairedDrag=true;await snap('comparison');
 const phone=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:3,hasTouch:true,isMobile:true});const t=await phone.newPage();await t.goto(base);await t.evaluate(()=>document.fonts.ready);await snap('atlas-mobile',t);await t.locator('.cluster').first().tap();await t.locator('a[data-plate=nocturne]').tap();assert.equal(await t.locator('.plate[aria-current]').getAttribute('data-plate'),'nocturne');assert.ok(await t.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await t.goto(base+'field.html');const rect=await t.locator('#field').boundingBox();await t.touchscreen.tap(rect.x+rect.width*.5,rect.y+rect.height*.5);await t.waitForTimeout(60);result.touchActive=await t.locator('#field circle').evaluateAll(es=>es.filter(el=>+el.getAttribute('r')>2.41).length);assert.ok(result.touchActive>0);
 const nojs=await browser.newContext({javaScriptEnabled:false});const n=await nojs.newPage();await n.goto(base);result.static={schools:await n.locator('.roster h3').count(),pins:await n.locator('.pin').count(),plate:await n.locator('#basemap').getAttribute('href')};assert.ok(result.static.schools>=30);await snap('no-js',n);
 await n.goto(base+'events.html');result.static.events=await n.locator('.eventlist article').count();
 const motion=await browser.newContext({viewport:{width:980,height:650},reducedMotion:'no-preference',recordVideo:{dir:path.join(out,'capture'),size:{width:980,height:650}}});
 const f=await motion.newPage();await f.addInitScript(()=>{window.frameCalls=0;const native=window.requestAnimationFrame;window.requestAnimationFrame=(fn)=>native.call(window,t=>{window.frameCalls++;fn(t)});});
 await f.goto(base+'field.html');await f.waitForTimeout(250);
 const at=async(x,y)=>{const pos=await f.evaluate(([x,y])=>{const p=new DOMPoint(x,y).matrixTransform(document.querySelector('#field').getScreenCTM());return {x:p.x,y:p.y}},[x,y]);await f.mouse.move(pos.x,pos.y);};
 const count=()=>f.locator('#field circle').evaluateAll(els=>els.filter(e=>+e.getAttribute('r')>2.401).length);
 await at(488,200);await f.waitForTimeout(240);result.hovered=await count();assert.ok(result.hovered>=9&&result.hovered<=25);const before=await f.evaluate(()=>frameCalls);await f.waitForTimeout(200);result.idleCallbacks=(await f.evaluate(()=>frameCalls))-before;assert.equal(result.idleCallbacks,0);
 await snap('point-field',f);
 for(let i=0;i<24;i++){await at(488+i*2,200+i*2);await f.waitForTimeout(12);}
 await at(790,90);await f.waitForTimeout(100);await at(8,8);await f.waitForTimeout(100);await f.mouse.move(1,1);await f.waitForTimeout(260);assert.equal(await count(),0);
 await f.getByRole('button',{name:'微浮雕'}).click();await at(488,200);await f.waitForTimeout(220);
 const lift=await f.locator('#field [cx="488"]').evaluateAll(es=>es.map(e=>+e.getAttribute('cy')).find(y=>Math.abs(y-200)<2));assert.ok(lift<200);await motion.close();
 const videoPath=await f.video().path();fs.renameSync(videoPath,path.join(out,'pointer-path.webm'));fs.rmdirSync(path.join(out,'capture'));
 await p.emulateMedia({reducedMotion:'reduce'});await p.goto(base+'field.html');await p.mouse.move(120,350);await p.waitForTimeout(60);await p.mouse.move(1,1);await p.waitForTimeout(60);assert.equal(await p.locator('#field circle').evaluateAll(els=>els.filter(e=>+e.getAttribute('r')>2.401).length),0);
 result.browser=browser.version();assert.deepEqual(result.errors,[]);
 fs.writeFileSync(path.join(out,'verification.json'),JSON.stringify(result,null,2));await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
