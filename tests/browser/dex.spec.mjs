// Anonymous, read-only browser QA. No real account, ownership writes or test fixtures.
import { test, expect } from '@playwright/test';

const pages = [
  ['series.html?group=M6a&focus=cards','catalog-grid','catalog-dialog','pokemon-card-button'],
  ['pokemon-collections.html?group='+encodeURIComponent('피카츄'),'catalog-grid','catalog-dialog','pokemon-card-button'],
  ['ar.html','catalog-grid','catalog-dialog','pokemon-card-button'],
  ['national.html','card-grid','card-dialog','pokemon-card-button'],
  ['promo.html','promodex-card-grid','promodex-dialog','promodex-card-button'],
  ['fossil.html','fossil-card-grid','fossil-dialog','fossil-card-button'],
  ['trainer-pokemon.html','tp-card-grid','tp-dialog','pokemon-card-button'],
  ['pokemon-search.html?q='+encodeURIComponent('피카츄'),'pokemon-search-grid','pokemon-search-dialog','pokemon-card-button'],
  ['artists.html','artist-card-grid','artist-dialog','artist-card-button'],
  ['art-themes.html','art-theme-card-grid','art-theme-dialog','art-theme-card-open'],
  ['art-themes.html?eevee=1&theme=eevee-30th','art-theme-card-grid','art-theme-dialog','art-theme-card-open'],
  ['people.html','people-grid','people-dialog','pokemon-card-button'],
  ['world.html','world-binder-content','world-card-dialog','world-card-open'],
  ['packs.html','pack-groups','pack-dialog','pack-card-detail'],
];

test.beforeEach(async ({page}) => {
  // Block cross-origin writes and analytics; no credentials or storage state.
  await page.route('**/*', async route => {
    const req = route.request();
    if (!['GET','HEAD','OPTIONS'].includes(req.method())) return route.abort();
    return route.continue();
  });
});

if (process.env.OFFICIAL_SERIES) {
  const code = process.env.OFFICIAL_SERIES;
  const url = 'series.html?group='+encodeURIComponent(code)+'&focus=cards';
  pages.push([url,'catalog-grid','catalog-dialog','pokemon-card-button']);
  test('official series serves Korean images locally', async ({page}) => {
    await page.goto(url, {waitUntil:'domcontentloaded'});
    const image = page.locator('#catalog-grid article img').first();
    await expect.poll(() => image.evaluate((el, prefix) => el.naturalWidth > 0 &&
      new URL(el.currentSrc).origin === location.origin &&
      new URL(el.currentSrc).pathname.startsWith(prefix),
      '/assets/verified-cards/mega/'+code.toLowerCase()+'/')).toBe(true);
  });
}

for (const [url,grid,dialog,trigger] of pages) {
  test(url+' card navigation', async ({page},info) => {
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    const response = await page.goto(url,{waitUntil:'domcontentloaded'});
    expect(response?.ok()).toBeTruthy();
    const buttons = page.locator('#'+grid+' article .'+trigger+':visible');
    await expect(buttons.first()).toBeVisible({timeout:45000});
    // If default group has one item, choose a populated group where available.
    if (await buttons.count() < 2) {
      const select = page.locator('#'+grid).locator('xpath=ancestor::main').locator('select:visible').first();
      if (await select.count()) {
        const values = await select.locator('option:not([disabled])').evaluateAll(opts=>opts.map(o=>o.value).filter(Boolean));
        for (const value of values.slice(0,8)) {
          await select.selectOption(value);
          await expect(buttons.first()).toBeVisible();
          if (await buttons.count() >= 2) break;
        }
      }
    }
    expect(await buttons.count(),'at least two rendered cards required').toBeGreaterThanOrEqual(2);
    const restoresList = ['artists.html', 'art-themes.html', 'fossil.html'].includes(url);
    let openingScroll;
    if (restoresList) {
      await buttons.first().scrollIntoViewIfNeeded();
      await buttons.first().focus();
      openingScroll = await page.evaluate(() => window.scrollY);
    }
    await buttons.first().click();
    const d = page.locator('#'+dialog);
    await expect(d).toBeVisible();
    const prev = d.locator('[data-detail-prev]:visible, [data-sheet-prev]:visible').first();
    const next = d.locator('[data-detail-next]:visible, [data-sheet-next]:visible').first();
    await expect(prev).toBeVisible();
    await expect(next).toBeVisible();
    // Visibility includes actual placement in the viewport, not merely display:block.
    await expect(prev).toBeInViewport({ratio:0.5});
    await expect(prev).toBeDisabled();
    await expect(next).toBeInViewport({ratio:0.5});
    await expect(next).toBeEnabled();
    const signature = () => d.evaluate(el => {
      const image = el.querySelector('.dialog-card-image img, .art-theme-dialog-image img, img');
      // Pack covers are CSS sprites, not img elements; their explicit code identifies the pack.
      const packCode = el.querySelector('#pack-dialog-code')?.textContent;
      return [el.querySelector('h2')?.textContent, packCode || el.querySelector('.number-badge')?.textContent, image?.getAttribute('src')].join('|');
    });
    const original = await signature();
    await next.click();
    await expect(d).toBeVisible();
    await expect.poll(signature).not.toBe(original);
    await expect(prev).toBeEnabled();
    await expect(prev).toBeInViewport({ratio:0.5});
    await prev.click();
    await expect.poll(signature).toBe(original);
    if (info.project.name === 'desktop') {
      await page.keyboard.press('ArrowRight');
      await expect.poll(signature).not.toBe(original);
      await page.keyboard.press('ArrowLeft');
      await expect.poll(signature).toBe(original);
    } else {
      // Chromium touch input (not synthetic click or dispatchEvent).
      const image = d.locator('.dialog-card-image, .art-theme-dialog-image').first();
      await image.scrollIntoViewIfNeeded();
      const b = await image.boundingBox();
      expect(b).not.toBeNull();
      const viewport = page.viewportSize();
      const left = Math.max(8,b.x+8), right = Math.min(viewport.width-8,b.x+b.width-8);
      const y = Math.max(8,Math.min(viewport.height-8,b.y+b.height/2));
      expect(right-left).toBeGreaterThan(75);
      const cdp = await page.context().newCDPSession(page);
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:right,y}]});
      for(let i=1;i<=5;i++) await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:right-(right-left)*i/5,y}]});
      await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      await expect.poll(signature).not.toBe(original);
      await cdp.detach();
    }
    const image = d.locator('.dialog-card-image img, .art-theme-dialog-image img').first();
    if (await image.count()) {
      await expect.poll(()=>image.evaluate(el=>el.complete && el.naturalWidth>0),{timeout:20000}).toBe(true);
    }
    await d.locator('.dialog-close').first().click();
    await expect(d).not.toBeVisible();
    if (restoresList) {
      await expect(buttons.first()).toBeFocused();
      await expect.poll(async () =>
        Math.abs(await page.evaluate(() => window.scrollY) - openingScroll),
      ).toBeLessThanOrEqual(2);
    }
    expect(errors,'uncaught page errors').toEqual([]);
  });
}
test('home and public entry pages respond',async ({page})=>{
  for(const path of ['index.html','collectors.html','custom.html','studio.html','card-radar.html']){
    const res=await page.goto(path,{waitUntil:'domcontentloaded'});
    expect(res?.ok(),path).toBeTruthy();
    await expect(page.locator('main').first()).toBeVisible();
  }
});


test('wishlist auth observer failure settles without enabling guest writes', async ({page}) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/__wishlist-auth-test.html', route => route.fulfill({
    contentType: 'text/html',
    body: '<script src="/firebase-config.js"></script><script>window.POKEMON_DEX_FIREBASE={enabled:true,config:{apiKey:"test",authDomain:"test.invalid",projectId:"test"}}</script><script src="/core/wish/wishlist.js"></script>'
  }));
  await page.route('https://www.gstatic.com/firebasejs/**', route => {
    const url = route.request().url();
    const body = url.endsWith('/firebase-app.js')
      ? 'export const getApps=()=>[]; export const initializeApp=()=>({});'
      : url.endsWith('/firebase-auth.js')
        ? 'export const initializeAuth=()=>({}); export function onAuthStateChanged(auth,next,error){queueMicrotask(()=>{const failure=new Error("Firebase: Error (auth/network-request-failed)."); if(error) error(failure); else throw failure;}); return ()=>{};}'
        : 'export const getFirestore=()=>({});';
    return route.fulfill({contentType:'application/javascript',headers:{'access-control-allow-origin':'*'},body});
  });
  await page.goto('/__wishlist-auth-test.html');
  await page.evaluate(() => { window.DigitalCardBinder.wishlist.ready(); });
  await expect.poll(() => page.evaluate(() => window.DigitalCardBinder.wishlist.state.status)).toBe('error');
  const result = await page.evaluate(async () => {
    const wish = window.DigitalCardBinder.wishlist;
    await wish.ready();
    return {toggle:await wish.toggle({name:'test'}), count:wish.list().length};
  });
  expect(result).toEqual({toggle:'error',count:0});
  expect(errors).toEqual([]);
});


test('shared ownership filter keeps its position and selected state', async ({page}) => {
  let bar;
  for (const url of ['artists.html', 'promo.html']) {
    await page.goto(url,{waitUntil:'domcontentloaded'});
    bar = page.getByRole('group', {name:'보유 상태 선택', exact:true}).filter({has:page.locator('[data-quick-status]')});
    await expect(bar).toBeVisible();
    const grid = page.locator(url === 'artists.html' ? '#artist-card-grid' : '#promodex-card-grid');
    await expect(grid.locator('article').first()).toBeVisible();
    const chips = bar.locator('[data-quick-status]');
    await expect(chips).toHaveText(['전체','보유','미보유']);
    await expect(chips.nth(0)).toHaveAttribute('aria-pressed','true');
    await chips.nth(2).click();
    await expect(bar.locator('[aria-pressed="true"]')).toHaveText('미보유');
    await expect.poll(async () => {
      const barBottom = await bar.evaluate(node => node.getBoundingClientRect().bottom + scrollY);
      const gridTop = await grid.evaluate(node => node.getBoundingClientRect().top + scrollY);
      return barBottom <= gridTop;
    }).toBe(true);
    await chips.nth(0).click();
    await expect(bar.locator('[aria-pressed="true"]')).toHaveText('전체');
  }
});

test('personal dex keeps mobile density preference in the shared toolbar', async ({page},info) => {
  await page.addInitScript(() => localStorage.setItem('dcb-custom-dex-mobile-columns','4'));
  await page.goto('custom.html',{waitUntil:'domcontentloaded'});
  const bar=page.locator('#custom-workspace .collector-quick-controls');
  await expect(bar.locator('[data-quick-status]')).toHaveText(['전체','보유','미보유']);
  await expect(bar.locator('[aria-pressed="true"]')).toHaveText('전체');
  const button=bar.locator('.dex-columns-button');
  if (info.project.name === 'mobile') {
    await expect(button).toHaveText('2열로 보기');
    await expect(page.locator('body')).toHaveAttribute('data-custom-grid-columns','4');
    // Exercise only the layout setting. The account-only workspace remains hidden.
    await button.evaluate(el => el.click());
    await expect(page.locator('body')).toHaveAttribute('data-custom-grid-columns','2');
    await expect(button).toHaveText('4열로 보기');
  } else {
    await expect(button).toHaveCount(0);
  }
});

test('collection progress opens exact existing totals without changing filters', async ({page}) => {
  for (const [url,prefix,grid] of [
    ['artists.html','artist','artist-card-grid'],
    ['pokemon-collections.html?group='+encodeURIComponent('피카츄'),'catalog','catalog-grid']
  ]) {
    await page.goto(url,{waitUntil:'domcontentloaded'});
    await expect(page.locator('#'+grid+' article').first()).toBeVisible({timeout:45000});
    const button=page.getByRole('button',{name:'전체 수집 현황 상세 보기'});
    const panel=page.locator('#dex-progress-details');
    await expect(button).toBeVisible();
    await expect(panel).toBeHidden();
    await button.click();
    await expect(button).toHaveAttribute('aria-expanded','true');
    await expect(panel).toBeVisible();
    for(const [label,id] of [['전체','total'],['보유','owned'],['미보유','missing']]){
      const value=(await page.locator('#'+prefix+'-'+id).textContent()).trim();
      await expect(panel).toContainText(label+' '+value+'장');
    }
    await button.focus();
    await page.keyboard.press('Enter');
    await expect(panel).toBeHidden();
    await expect(button).toHaveAttribute('aria-expanded','false');
  }
});

test('series and promo share the visible card density control', async ({page}, info) => {
  const mobile = info.project.name === 'mobile';
  const initial = mobile ? '2' : '4';
  const alternate = mobile ? '4' : '3';
  if (mobile) {
    // A legacy three-column selection should fall back to the mobile default.
    await page.addInitScript(() => {
      if (!sessionStorage.getItem('density-fixture')) {
        localStorage.setItem('pokemonDexSeriesMobileColumnsV1', '3');
        localStorage.setItem('pokemonDexSharedMobileColumnsV2', '3');
        sessionStorage.setItem('density-fixture', 'true');
      }
    });
  }
  for (const [url, gridId] of [
    ['series.html?group=M6a&focus=cards', 'catalog-grid'],
    ['promo.html', 'promodex-card-grid'],
  ]) {
    await page.goto(url, {waitUntil: 'domcontentloaded'});
    const grid = page.locator('#' + gridId);
    await expect(grid.locator('article').first()).toBeVisible({timeout: 45000});
    const columns = () => grid.evaluate(node => getComputedStyle(node).gridTemplateColumns.split(' ').length);
    const toggle = page.locator('.collector-quick-controls .dex-columns-button');
    await expect(toggle).toBeVisible();
    if (gridId === 'promodex-card-grid') {
      await expect(page.locator('#promodex-set-count')).toBeVisible();
    }
    await expect(toggle).toHaveText((mobile && gridId === 'promodex-card-grid' ? initial : alternate) + '열로 보기');
    if (mobile && gridId === 'promodex-card-grid') {
      await expect.poll(columns).toBe(Number(alternate));
    } else {
      await expect.poll(columns).toBe(Number(initial));
    }
    const next = Number((await toggle.textContent())[0]);
    await toggle.click();
    await expect.poll(columns).toBe(next);
  }
});

test('the existing rarity grouping is reachable from the card list', async ({page}) => {
  await page.goto('series.html?group=M6a', {waitUntil: 'domcontentloaded'});
  const grid = page.locator('#catalog-grid');
  await expect(grid.locator('article').first()).toBeVisible({timeout: 45000});
  const toggle = page.getByText('등급별 묶기', {exact: true});
  const headings = grid.locator('.rarity-group-head');
  await expect(toggle).toBeVisible();
  await expect(headings).toHaveCount(0);
  await toggle.click();
  await expect(headings.first()).toBeVisible();
  expect(await headings.count()).toBeGreaterThan(1);
  await toggle.click();
  await expect(headings).toHaveCount(0);
});

test('series card links stop adjusting scroll after the reader opens a card', async ({page}) => {
  await page.addInitScript(() => {
    const original = window.setTimeout.bind(window);
    const pending = [];
    const scrollTo = window.scrollTo.bind(window);
    window.seriesScrollCalls = 0;
    window.scrollTo = (...args) => {
      window.seriesScrollCalls++;
      return scrollTo(...args);
    };
    window.setTimeout = (callback, delay, ...args) => {
      if ([500, 1500].includes(delay) && new Error().stack?.includes('/catalog.js')) {
        pending.push(() => callback(...args));
        return 0;
      }
      return original(callback, delay, ...args);
    };
    window.finishSeriesScroll = () => {
      const scheduled = pending.splice(0);
      scheduled.forEach(run => run());
      return scheduled.length;
    };
  });
  await page.goto('series.html?group=M6a&focus=cards', {waitUntil: 'domcontentloaded'});
  const card = page.locator('#catalog-grid article .pokemon-card-button').nth(18);
  await expect(card).toBeVisible({timeout: 45000});
  await card.click();
  await expect(page.locator('#catalog-dialog')).toBeVisible();
  const result = await page.evaluate(async () => {
    const before = window.seriesScrollCalls;
    const scheduled = window.finishSeriesScroll();
    for (let frame = 0; frame < 3; frame++) {
      await new Promise(resolve => requestAnimationFrame(resolve));
    }
    return {scheduled, scrollCalls: window.seriesScrollCalls - before};
  });
  expect(result).toEqual({scheduled: 2, scrollCalls: 0});
});

const hiddenRarityKeys = ['', 'N', '—', '표기 없음', '미확인', '미구분',
  'S', 'A', 'K', 'H', 'GX', 'V', 'VMAX', '몬스터볼 미러', '(빛)'];

test('artist rarity choices use the shared order and omit hidden rarities', async ({page}) => {
  await page.goto('artists.html', {waitUntil: 'domcontentloaded'});
  const group = page.getByRole('group', {name: '희귀도 선택'});
  await expect(group).toBeVisible({timeout: 45000});
  const choices = group.locator('button[data-rarity]:not([data-rarity="all"])');
  expect(await choices.count()).toBeGreaterThan(1);
  const {keys, sorted} = await choices.evaluateAll(buttons => {
    const keys = buttons.map(button => button.dataset.rarity);
    return {keys, sorted: [...keys].sort(window.DigitalCardBinder.rarityFilter.compare)};
  });
  expect(keys).toEqual(sorted);
  for (const invalid of hiddenRarityKeys) {
    expect(keys).not.toContain(invalid);
  }
});

test('national rarity multiselect uses the shared visibility policy', async ({page}) => {
  await page.goto('national.html', {waitUntil: 'domcontentloaded'});
  const choices = page.locator('#rarity-filters button[data-rarity]');
  await expect(choices.first()).toBeVisible({timeout: 45000});
  const keys = await choices.evaluateAll(buttons => buttons.map(button => button.dataset.rarity));
  expect(keys).toContain('C');
  expect(keys).toContain('RR');
  for (const invalid of hiddenRarityKeys) expect(keys).not.toContain(invalid);
  await choices.filter({hasText: /^C /}).click();
  await choices.filter({hasText: /^RR /}).click();
  await expect(page.locator('#rarity-filters button[aria-pressed="true"]')).toHaveCount(2);
});

test('hidden rarities remain in status filters, search and collection statistics', async ({page}) => {
  const makeCard = (index, rarity, owned) => ({
    code: `svp_${index}`, accountKey: `promo:svp_${index}`, cardNumber: index,
    name: `검증카드 ${index}`, set: 'SV-P', rarity, owned,
  });
  await page.route('**/data/promo.json*', route => route.fulfill({
    json: {groups: [{code: 'PROMO-SV', name: '프로모', cards: [
      makeCard('001', 'S', true), makeCard('002', 'V', false),
      makeCard('003', 'C', true), makeCard('004', 'RR', false),
    ]}]},
  }));
  await page.route('**/firebase-page-manager.js*', route => route.fulfill({
    contentType: 'application/javascript',
    body: 'window.PokemonDexPageAccount = {ready: Promise.resolve(), applyGroups() {}};',
  }));
  await page.goto('promo.html', {waitUntil: 'domcontentloaded'});
  const choices = page.getByRole('group', {name: '희귀도 선택'}).locator('button');
  await expect(choices).toHaveText(['전체', 'C 1', 'RR 1']);
  const cards = page.locator('#promodex-card-grid article');
  await expect(cards).toHaveCount(4);
  const status = page.locator('.collector-quick-controls');
  await status.getByRole('button', {name: '보유', exact: true}).click();
  await expect(cards).toHaveCount(2);
  await expect(cards.filter({hasText: '검증카드 001'})).toBeVisible();
  await status.getByRole('button', {name: '미보유', exact: true}).click();
  await expect(cards).toHaveCount(2);
  await expect(cards.filter({hasText: '검증카드 002'})).toBeVisible();
  await status.getByRole('button', {name: '전체', exact: true}).click();
  await page.locator('#promodex-search').fill('검증카드 002');
  await expect(cards).toHaveCount(1);
  await expect(cards.first()).toContainText('검증카드 002');
  await expect(page.locator('#promodex-total')).toHaveText('4');
  await expect(page.locator('#promodex-owned')).toHaveText('2');
  await expect(page.locator('#promodex-missing')).toHaveText('2');
  await expect(page.locator('#promodex-rate')).toHaveText('50%');
});
