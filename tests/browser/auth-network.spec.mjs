import { test, expect } from '@playwright/test';

for (const failure of [false, true]) {
  test(failure ? 'AR auth observer outage keeps browsing read-only' :
    'AR anonymous startup does not require the OAuth iframe', async ({page}) => {
    const errors = [];
    const oauth = [];
    page.on('pageerror', e => errors.push(e.stack || e.message));
    await page.route('**/*', route => {
      const req = route.request();
      if (!['GET','HEAD','OPTIONS'].includes(req.method())) return route.abort();
      if (req.url().includes('/__/auth/iframe') || req.url().startsWith('https://apis.google.com/')) {
        oauth.push(req.url());
        return route.abort();
      }
      return route.continue();
    });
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
    if (failure) {
      await page.route('https://www.gstatic.com/firebasejs/**/firebase-auth.js', route =>
        route.fulfill({contentType:'application/javascript', headers:{'access-control-allow-origin':'*'}, body:`
          export const initializeAuth = () => ({currentUser:null});
          export const browserLocalPersistence = {};
          export const setPersistence = async () => {};
          export function onAuthStateChanged(auth, next, error) {
            queueMicrotask(() => {
              const err = Object.assign(new Error('Firebase: Error (auth/network-request-failed).'),
                {code:'auth/network-request-failed'});
              if (error) error(err);
              else throw err;
            });
            return () => {};
          }`}));
    }
    await page.goto('ar.html',{waitUntil:'domcontentloaded'});
    await page.evaluate(() => window.PokemonDexPageAccount.ready);
    await expect(page.locator('#firebase-auth-status')).toContainText(failure ? '연결 오류' : '방문자');

    const card = page.locator('#catalog-grid article .pokemon-card-button:visible').first();
    await expect(card).toBeVisible({timeout:45000});
    await card.click();
    const dialog = page.locator('#catalog-dialog');
    await expect(dialog).toBeVisible();
    const next = dialog.locator('[data-detail-next]:visible, [data-sheet-next]:visible').first();
    const prev = dialog.locator('[data-detail-prev]:visible, [data-sheet-prev]:visible').first();
    await expect(prev).toBeDisabled();
    await expect(next).toBeInViewport({ratio:0.5});
    const cardCode = () => dialog.locator('#dialog-code, #dialog-name, #dialog-number').allTextContents();
    const original = await cardCode();
    expect(original).toBeTruthy();
    await next.click();
    await expect.poll(cardCode).not.toEqual(original);
    await expect(prev).toBeEnabled();
    await prev.click();
    await expect.poll(cardCode).toEqual(original);
    const result = await page.evaluate(async () => {
      const account = window.PokemonDexPageAccount;
      const wish = window.DigitalCardBinder.wishlist;
      await wish.ready();
      const rejected = await account.saveOwned('qa-denied', true).then(() => '', e => e.message);
      return { user: account.currentUser, edit: account.canEdit(), rejected,
        wish: await wish.toggle({name:'qa-denied'}), count: wish.list().length };
    });
    expect(result).toEqual({user:null, edit:false, rejected:expect.stringContaining('로그인'),
      wish: failure ? 'error' : 'signed-out', count:0});
    await dialog.locator('#dialog-toggle').evaluate(button => button.click());
    await expect(page.locator('#dcb-login-prompt')).toBeVisible();
    await expect(dialog.locator('#dialog-status')).toHaveText('미보유');
    expect(errors).toEqual([]);
    expect(await page.evaluate(() => window.pings)).toBe(0);
    expect(oauth).toEqual([]);
  });
}
