import { test, expect } from '@playwright/test';

test('AR anonymous startup does not require the OAuth iframe', async ({page}) => {
  const errors = [];
  page.on('pageerror', e => errors.push(e.stack));
  await page.route('**/*', route => ['GET','HEAD','OPTIONS'].includes(route.request().method()) ? route.continue() : route.abort());
    // Firebase 12.16 passes an async ping callback to gapi.open. Simulate
    // gapi invoking it without awaiting the returned promise, as in the trace.
    await page.addInitScript(() => {
      window.pings = 0;
      window.gapi = { load(_name, opts) { opts.callback(); }, iframes: {
        Iframe: class {},
        getContext: () => ({ open(_options, callback) {
          const frame = { restyle() {}, ping() {
            window.pings++;
            return Promise.reject(new Error('offline'));
          }};
          callback(frame);
          return new Promise(() => {});
        } })
      }};
    });
  await page.goto('ar.html',{waitUntil:'domcontentloaded'});
  await page.evaluate(() => window.PokemonDexPageAccount.ready);
  await expect(page.locator('#catalog-grid article .pokemon-card-button').first()).toBeVisible();
  console.log('AUTH_ERRORS',errors);
  expect(errors).toEqual([]);
  expect(await page.evaluate(() => window.pings)).toBe(0);
});
