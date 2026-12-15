import { test, expect } from '@playwright/test';

const cdn = 'https://dcb-card-images-modern-2026.pages.dev';
const folder = '/data/wmimages/SV/SV1V/';
const first = cdn+folder+'SV1V_001.webp';
const second = cdn+folder+'SV1V_002.webp';
const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="240" height="330"><rect width="240" height="330" fill="navy"/></svg>';
const ok = route => route.fulfill({contentType:'image/svg+xml',body:svg});

async function harness(page, handler) {
  const errors = [], external = [], requests = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/*',route=>{
    const req=route.request(), u=new URL(req.url());
    if(req.method()!=='GET')return route.abort();
    if(u.pathname==='/__image-test.html')return route.fulfill({contentType:'text/html',
      body:'<script src="/card-image-cdn.js"></script><script src="/series-image-loader.js"></script><div class="catalog-card"><img class="card-image" id="catalog-dialog-image"></div>'});
    if(u.origin===cdn){
      requests.push(u.href);
      return handler(route,u,requests.length);
    }
    if(u.origin!==new URL(page.url()==='about:blank'?req.url():page.url()).origin){
      external.push(u.hostname);return route.abort();
    }
    return route.continue();
  });
  await page.goto('/__image-test.html');
  return {requests,errors,external};
}
const assign=(page,url)=>page.locator('img').evaluate((img,src)=>{img.src=src},url);
const decoded=page=>page.locator('img').evaluate(img=>img.complete && img.naturalWidth>0);

test('temporary CDN failure retries the revised owned URL only',async({page})=>{
  const r=await harness(page,(route,u,n)=>n===1?route.fulfill({status:503,body:''}):ok(route));
  await assign(page,first+'?v=new');
  await expect.poll(()=>decoded(page)).toBe(true);
  expect(r.requests).toHaveLength(2);
  expect(r.requests[1]).toContain('?v=new&dcb_image_retry=');
  expect(r.external).toEqual([]);
  expect(r.errors).toEqual([]);
});

for(const fault of [403,404,'timeout','html','damaged']) {
  test('bounded image fallback: '+fault,async({page})=>{
    const r=await harness(page,route=>fault==='timeout'?route.abort('timedout'):
      route.fulfill({status:typeof fault==='number'?fault:200,contentType:fault==='html'?'text/html':'image/webp',
        body:fault==='html'?'<html>not an image</html>':'invalid'}));
    await assign(page,first);
    await expect(page.locator('img')).toHaveAttribute('src','/assets/card-image-unavailable.svg');
    await expect.poll(()=>decoded(page)).toBe(true);
    await page.waitForTimeout(900);
    expect(r.requests).toHaveLength(3);
    expect(r.errors).toEqual([]);
    expect(r.external).toEqual([]);
  });
}

test('a late retry cannot replace the next card or a removed image',async({page})=>{
  const r=await harness(page,(route,u)=>u.href===second?ok(route):route.fulfill({status:404,body:''}));
  await page.locator('img').evaluate((img,src)=>{
    img.addEventListener('error',()=>{}, {once:true});
    img.src=src;
  },first);
  await expect.poll(()=>r.requests.length).toBeGreaterThan(0);
  await page.waitForTimeout(100);
  await assign(page,second);
  await expect.poll(()=>decoded(page)).toBe(true);
  await page.waitForTimeout(1100);
  await expect(page.locator('img')).toHaveAttribute('src',second);
  const count=r.requests.length;
  await assign(page,first);
  await expect.poll(()=>r.requests.length).toBeGreaterThan(count);
  await page.locator('img').evaluate(img=>img.removeAttribute('src'));
  await page.waitForTimeout(1000);
  expect(await page.locator('img').getAttribute('src')).toBeNull();
  expect(r.errors).toEqual([]);
  expect(r.external).toEqual([]);
});

test('unsupported hosts never receive a card request',async({page})=>{
  const r=await harness(page,ok);
  await assign(page,'https://unowned.invalid/new-card.png');
  await expect(page.locator('img')).toHaveAttribute('src','/assets/card-image-unavailable.svg');
  await expect.poll(()=>decoded(page)).toBe(true);
  expect(r.requests).toEqual([]);
  expect(r.external).toEqual([]);
  expect(r.errors).toEqual([]);
});

test('AR stays read-only through simultaneous Auth and partial image outage',async({page})=>{
  const errors=[],bad=[],leaks=[];
  page.on('pageerror',e=>errors.push(e.message));
  const cards=[1,2].map((number,i)=>({number,name:'Test '+number,rarity:'AR',code:'test_'+number,
    image:i?second:first,owned:false,denominator:2}));
  await page.route('**/*',route=>{
    const req=route.request(),u=new URL(req.url());
    if(req.method()!=='GET')return route.abort();
    if(u.pathname.endsWith('/firebase-auth.js'))return route.abort('timedout');
    if(u.pathname.endsWith('/ar.json'))return route.fulfill({json:[{code:'test',title:'QA',cards}]});
    if(u.pathname.endsWith('/ar-supplement.json'))return route.fulfill({json:[]});
    if(u.href.startsWith(first)){bad.push(u.href);return route.fulfill({status:403,body:''})}
    if(u.href===second)return ok(route);
    if(u.hostname==='cards.image.pokemonkorea.co.kr'){leaks.push(u.href);return route.abort()}
    return route.continue();
  });
  await page.goto('ar.html?view=series',{waitUntil:'domcontentloaded'});
  await expect(page.locator('#firebase-auth-status')).toContainText('연결 오류');
  const thumbs=page.locator('#catalog-grid img.card-image');
  await expect(thumbs).toHaveCount(2);
  await expect(thumbs.first()).toHaveAttribute('src','/assets/card-image-unavailable.svg');
  expect(bad).toHaveLength(3);
  await expect(thumbs.last()).toHaveAttribute('src',second);
  await page.locator('#catalog-grid .pokemon-card-button').first().click();
  const d=page.locator('#catalog-dialog');
  await expect(d).toBeVisible();
  await d.locator('[data-detail-next]:visible,[data-sheet-next]:visible').first().click();
  const detail=d.locator('#catalog-dialog-image');
  await expect(detail).toHaveAttribute('src',second);
  await detail.evaluate(img=>img.decode());
  await page.waitForTimeout(1600);
  await expect(detail).toHaveAttribute('src',second);
  expect(await page.evaluate(()=>window.PokemonDexPageAccount.canEdit())).toBe(false);
  expect(leaks).toEqual([]);
  expect(errors).toEqual([]);
});

test('national 250 uses the verified Korean SM-P 112 asset for old and direct paths',async({page})=>{
  const r=await harness(page,ok);
  const paths=await page.evaluate(()=>[
    'https://cards.image.pokemonkorea.co.kr/data/wmimages/SM/SM3%2B/SM3plus_112.png?w=512',
    'https://dcb-card-images-legacy-2026.pages.dev/data/wmimages/SM/SM3%2B/SM3plus_112.webp'
  ].map(s=>window.DigitalCardBinderImageCdn.resolve(s)));
  const expected='https://dcb-card-images-legacy-2026.pages.dev/external/static.tcgexchange.kr/7476608cc5df0a35.webp';
  expect(paths).toEqual([expected,expected]);
  expect(r.external).toEqual([]);
  expect(r.errors).toEqual([]);
});

test('AR fetches each catalog once and releases its loading space after an empty search',async({page})=>{
  const requests=[], errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.route('**/*',route=>{
    const req=route.request(), path=new URL(req.url()).pathname;
    if(req.method()!=='GET')return route.abort();
    if(['/data/ar.json','/data/ar-supplement.json','/data/pokedex.json'].includes(path))requests.push(path);
    if(req.resourceType()==='image')return ok(route);
    return route.continue();
  });
  await page.goto('/ar.html');
  const grid=page.locator('#catalog-grid');
  await expect(grid.locator('.pokemon-card-button').first()).toBeVisible();
  await expect(grid).not.toHaveAttribute('aria-busy','true');
  await page.locator('#catalog-search').fill('no-matching-card-947181');
  await expect(page.locator('#catalog-empty')).toBeVisible();
  await expect(grid.locator('article')).toHaveCount(0);
  expect(requests.sort()).toEqual(['/data/ar-supplement.json','/data/ar.json','/data/pokedex.json']);
  expect(errors).toEqual([]);
});

test('known mismatches keep distinct wishlist identities without requesting the wrong art',async({page})=>{
  const r=await harness(page,ok);
  await page.route('https://dcb-card-images-legacy-2026.pages.dev/**',ok);
  const sources=[
  "https://cards.image.pokemonkorea.co.kr/data/wmimages/SM/SM6A/SM6A_062.png",
  "https://cards.image.pokemonkorea.co.kr/data/wmimages/XY/XY8/XY8_BLUE_004.jpg",
  "https://cards.image.pokemonkorea.co.kr/data/wmimages/XY/XY8/XY8_BLUE_016.jpg",
  "https://cards.image.pokemonkorea.co.kr/data/wmimages/XY/XYD/XYD_019.jpg"
];
  const result=await page.evaluate(urls=>{
    const router=window.DigitalCardBinderImageCdn;
    const img=document.querySelector('img');
    return urls.map(url=>{
      const archive=router.destinationFor(url);
      img.src=url;
      const key=router.canonicalSource(img);
      const original=img.getAttribute('src');
      img.setAttribute('src',archive+'?v=old');
      return [original,img.getAttribute('src'),key===archive,router.resolve(archive),key];
    });
  },sources);
  const notice='/assets/card-image-unavailable.svg';
  const dragonite='/assets/verified-cards/sm6a_062.avif';
  expect(result[0].slice(0,4)).toEqual([dragonite,dragonite,true,dragonite]);
  for(const row of result.slice(1,3))expect(row.slice(0,4)).toEqual([notice,notice,true,notice]);
  const fire='https://dcb-card-images-legacy-2026.pages.dev/data/wmimages/XY/XYD/XYD_020.webp';
  expect(await page.evaluate(src=>window.DigitalCardBinderImageCdn.resolve(src,'/artists.html'),sources[3]))
    .toBe('https://dcb-card-images-legacy-2026.pages.dev/data/wmimages/XY/XYD/XYD_019.webp');
  expect(result[3].slice(0,4)).toEqual([fire,fire,true,fire]);
  expect(new Set(result.map(row=>row[4])).size).toBe(4);
  expect(r.external).toEqual([]);
  expect(r.errors).toEqual([]);
});

test('repaired XYD artwork retries the Fire scan without changing its wishlist identity',async({page})=>{
  const r=await harness(page,ok);
  const seen=[];
  await page.route('https://dcb-card-images-legacy-2026.pages.dev/**',route=>{
    seen.push(new URL(route.request().url()).pathname);
    return seen.length===1?route.fulfill({status:503,body:''}):ok(route);
  });
  const old='https://dcb-card-images-legacy-2026.pages.dev/data/wmimages/XY/XYD/XYD_019.webp';
  await assign(page,old);
  await expect.poll(()=>decoded(page)).toBe(true);
  expect(seen).toEqual(Array(2).fill('/data/wmimages/XY/XYD/XYD_020.webp'));
  expect(await page.locator('img').evaluate(img=>window.DigitalCardBinderImageCdn.canonicalSource(img))).toBe(old);
  expect(r.errors).toEqual([]);
});

test('Classic artwork matches the series override in theme and national slots', async ({page})=>{
  const r=await harness(page,ok);
  const check=await page.evaluate(async ()=>{
    const {sets}=await (await fetch('/data/series-image-overrides.json')).json();
    const placeholder='/assets/cards/classic-korean-original-pending.svg';
    const {reviewedSource,resolve}=window.DigitalCardBinderImageCdn;
    const keys=[];
    for(const group of ['clf','clk','cll']){
      for(const [code,path] of Object.entries(sets[group])){
        if(!path.startsWith('/assets/verified-cards/'))continue;
        const key=code.split('/')[0];
        if(reviewedSource(key.toUpperCase(),placeholder)!==path ||
           reviewedSource(code,placeholder)!==path || !path.endsWith('/'+key+'.avif'))throw Error(code);
        keys.push(key);
      }
    }
    return [keys.length,reviewedSource('CLF_020',placeholder),reviewedSource('CLF_004','own.webp'),
      resolve('https://cards.image.pokemonkorea.co.kr/data/wmimages/S/S-P/S-P_115.png')];
  });
  expect(check).toEqual([31,'/assets/cards/classic-korean-original-pending.svg','own.webp','/assets/verified-cards/sp_115.avif']);
  expect(r.errors).toEqual([]);
});
