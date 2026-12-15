// Cold Chromium runs. No credentials. Simulated ownership remains in this tab.
import {chromium, devices} from 'playwright';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const browser=await chromium.launch();
const results=[];
try {
 for(const profile of ['desktop','mobile','slow']) for(let run=1;run<=3;run++){
  const ctx=await browser.newContext({...devices[profile==='desktop'?'Desktop Chrome':'Pixel 7'],serviceWorkers:'block'});
  const page=await ctx.newPage();
  const errors=[];
  page.on('console',m=>{if(m.text().startsWith('shift'))console.log(profile,m.text())});
  page.on('pageerror',e=>errors.push(e.message));
  const cdp=await ctx.newCDPSession(page);
  await cdp.send('Network.enable');
  if(profile==='slow')await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:150,downloadThroughput:200000,uploadThroughput:90000});
  const transfers=new Map();
  const catalogRequests=[];
  page.on('request',req=>{if(/\/data\/(ar|ar-supplement|pokedex)\.json/.test(req.url()))catalogRequests.push(req.url())});
  cdp.on('Network.responseReceived',e=>{if(e.type==='Image')transfers.set(e.requestId,{url:e.response.url,bytes:0})});
  cdp.on('Network.loadingFinished',e=>{if(transfers.has(e.requestId))transfers.get(e.requestId).bytes=e.encodedDataLength});
  await page.route('**/*',route=>{
    const req=route.request();
    if(req.method()!=='GET')return route.abort();
    if(req.url().includes('/firebase-page-manager.js'))return route.fulfill({contentType:'text/javascript',body:
      'window.PokemonDexPageAccount={ready:Promise.resolve(),canEdit:()=>true,applyGroups(gs){for(const g of gs)g.cards.forEach((c,i)=>c.accountKey=g.code+i)},saveOwned:async(k,owned)=>({owned})};'});
    return route.continue();
  });
  await page.addInitScript(()=>{
    window.measurements={lcp:0,cls:0,first:0};
    new PerformanceObserver(list=>{for(const e of list.getEntries())measurements.lcp=e.startTime}).observe({type:'largest-contentful-paint',buffered:true});
    new PerformanceObserver(list=>{for(const e of list.getEntries())if(!e.hadRecentInput){measurements.cls+=e.value;if(e.value>0.02)console.log('shift',e.startTime,e.value,e.sources.map(s=>s.node?.className).join(','))}}).observe({type:'layout-shift',buffered:true});
    document.addEventListener('load',e=>{
      if(!e.target.matches?.('#catalog-grid .card-image')||!e.target.naturalWidth||measurements.first)return;
      requestAnimationFrame(()=>requestAnimationFrame(()=>{measurements.first ||= performance.now()}));
    },true);
  });
  await page.goto('http://127.0.0.1:8765/ar.html',{waitUntil:'domcontentloaded',timeout:120000});
  await page.waitForFunction(()=>measurements.first && document.querySelector('#catalog-quick-collect-toggle') && performance.getEntriesByType('navigation')[0].loadEventEnd,null,{timeout:120000});
  await page.waitForTimeout(800);
  const metrics=await page.evaluate(async()=>{
    const q=s=>document.querySelector(s);
    const paint=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
    const click=async el=>{const t=performance.now();el.click();await paint();return performance.now()-t};
    const data={...measurements,load:performance.getEntriesByType('navigation')[0].loadEventEnd};
    const button=()=>q('#catalog-grid .pokemon-card-button');
    data.open=await click(button());
    const dialog=q('#catalog-dialog');
    if(!dialog.open)throw Error('detail not open');
    const next=[...dialog.querySelectorAll('[data-detail-next],[data-sheet-next]')].find(el=>el.getBoundingClientRect().width);
    const img=q('#catalog-dialog-image'),before=img.src;
    data.next=await click(next);
    if(before===img.src)throw Error('same detail');
    await click(q('#dialog-close'));
    data.mode=await click(q('#catalog-quick-collect-toggle'));
    data.quick=await click(button());
    if(q('#catalog-grid .collection-complete-button').getAttribute('aria-pressed')!=='true')throw Error('quick collect failed');
    const frames=[];
    for(let i=0;i<24;i++){
      const start=performance.now();scrollBy(0,120);
      await new Promise(r=>requestAnimationFrame(r));frames.push(performance.now()-start);
    }
    data.scrollFrame=frames.reduce((a,b)=>a+b,0)/frames.length;
    return data;
  });
  console.log('CATALOG',profile,catalogRequests,await page.evaluate(()=>performance.getEntriesByType('resource').filter(e=>/\/data\/(ar|ar-supplement|pokedex)\.json/.test(e.name)).map(e=>[e.name,e.startTime,e.responseEnd,e.transferSize])));
  const images=[...transfers.values()].filter(e=>e.url.includes('dcb-card-images-'));
  assert.deepEqual(errors,[]);
  const item={profile,run,...metrics,requests:images.length,duplicates:images.length-new Set(images.map(e=>e.url)).size,bytes:images.reduce((n,e)=>n+e.bytes,0)};
  console.log('BENCH',JSON.stringify(item));
  results.push(item);
  writeFileSync('phase4-performance.json',JSON.stringify(results,null,2));
  await ctx.close();
 }
} finally {await browser.close()}
