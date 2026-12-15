import { test, expect } from '@playwright/test';

test('AR anonymous startup does not require the OAuth iframe', async ({page,request}) => {
  const errors = [];
  page.on('pageerror', e => errors.push(e.stack));
  await page.route('**/*', route => ['GET','HEAD','OPTIONS'].includes(route.request().method()) ? route.continue() : route.abort());
  const sdk = await (await request.get('https://www.gstatic.com/firebasejs/12.16.0/firebase-auth.js')).text();
  console.log('AUTH_LOCATION', sdk.slice(141200,142400));
  await page.addInitScript(() => {
    window.pings = 0;
    window.gapi = { iframes: { getContext: () => ({ open(options, callback) {
      callback({ restyle(){}, ping() { window.pings++; return Promise.reject(new Error('offline')); } });
    } }) } };
  });
  await page.goto('ar.html',{waitUntil:'domcontentloaded'});
  await page.evaluate(() => window.PokemonDexPageAccount.ready);
  await expect(page.locator('#catalog-grid article .pokemon-card-button').first()).toBeVisible();
  console.log('AUTH_ERRORS',errors);
  expect(errors).toEqual([]);
  expect(await page.evaluate(() => window.pings)).toBe(0);
});
