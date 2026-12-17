import { test, expect } from "@playwright/test";

test("wishlist reconciles verified aliases without dropping distinct cards", async ({ page }) => {
  const original = "https://cards.image.pokemonkorea.co.kr/data/wmimages/SV/SV1S/SV1S_001.png";
  const replacement = "/assets/cards/sv1s/SV1S_001.webp";
  const variant = original.replace("_001", "_001_reverse");
  const unknown = "/assets/cards/unconfirmed.webp";

  await page.route("**/__wishlist-identity-test.html", (route) => route.fulfill({
    contentType: "text/html",
    body: `<main><article class="pokemon-card"><h3>피카츄</h3><img class="card-image" src="${replacement}"></article></main>
      <script>
      const card = (i, a) => ({ n:"피카츄", t:"", p:"./series.html", i, a });
      window.wallet = { items:{ original:card(${JSON.stringify(original)},1),
        replacement:card(${JSON.stringify(replacement)},2),
        variant:card(${JSON.stringify(variant)},3), unknown:card(${JSON.stringify(unknown)},4)}, visibility:"public" };
      window.POKEMON_DEX_FIREBASE = {enabled:true, config:{apiKey:"test", authDomain:"test.invalid", projectId:"test"}};
      window.DigitalCardBinder = { sessionAuth: () => ({}), catalog:{json:async(path) =>
        path.includes("overrides") ? {sets:{sv1s:{"sv1s_001/010":${JSON.stringify(replacement)}}}} :
        path.includes("legacy") ? [] :
        [{code:"sv1s", cards:[{code:"sv1s_001/010",name:"피카츄",image:${JSON.stringify(original)}}]}]
      }};
      </script><script src="/core/wish/wishlist.js"></script><script src="/wish-ui.js"></script>`,
  }));
  await page.route("https://www.gstatic.com/firebasejs/**", (route) => {
    const scripts = {
      "firebase-app.js": "export const getApps=()=>[]; export const initializeApp=()=>({});",
      "firebase-auth.js": "export const onAuthStateChanged=(_,callback)=>callback({uid:'demo'});",
      "firebase-firestore.js": `
        export const doc=(_, ...parts)=>parts.join('/');
        export const getFirestore=()=>({});
        export const serverTimestamp=()=>0;
        export const getDoc=async(ref)=>({exists:()=>true, data:()=>ref.includes('/profile/')
          ? {profileCompleted:true, publicId:'demo00000001'}
          : ref.includes('/collections/') ? {overrides:{owned:true}} : window.wallet});
        export const runTransaction=async(_,action)=>{
          const writes=[];
          const result=await action({get:getDoc, set:(ref,data)=>writes.push([ref,data]), delete:(ref)=>writes.push([ref,null])});
          for(const [ref,data] of writes) {
            if(ref.startsWith('users/')) window.wallet=data;
            else window.mirror=data;
          }
          return result;
        };`,
    };
    const file = new URL(route.request().url()).pathname.split("/").pop();
    return route.fulfill({ body: scripts[file], contentType: "text/javascript", headers: {"access-control-allow-origin":"*"} });
  });
  await page.route("**/assets/cards/sv1s/SV1S_001.webp", (route) => route.fulfill({status: 404}));
  await page.goto("/__wishlist-identity-test.html");
  const heart = page.locator(".wish-heart");
  await expect(heart).toHaveAttribute("aria-pressed", "true");
  expect(await page.evaluate(() => {
    const wish = window.DigitalCardBinder.wishlist;
    return [wish.list().length, wish.groupPublicItems(window.wallet.items).length, Object.keys(window.wallet.items).length];
  })).toEqual([3, 3, 4]);

  // Saving visibility compacts the confirmed pair, keeping the newer entry.
  expect(await page.evaluate(() => window.DigitalCardBinder.wishlist.setVisibility(true))).toBe("ok");
  expect(await page.evaluate(() => Object.keys(window.wallet.items).sort())).toEqual(["replacement", "unknown", "variant"]);
  await heart.click();
  await expect(heart).toHaveAttribute("aria-pressed", "false");
  expect(await page.evaluate(() => Object.keys(window.mirror.items).sort())).toEqual(["unknown", "variant"]);
  await heart.click();
  await expect(heart).toHaveAttribute("aria-pressed", "true");
  expect(await page.evaluate(async () => {
    const wish = window.DigitalCardBinder.wishlist;
    return [wish.list().length, Object.keys(window.mirror.items).length, await wish.readCollectionDocument("seriesDex")];
  })).toEqual([3, 3, { overrides: { owned: true } }]);
  expect(await page.evaluate(() => window.DigitalCardBinder.wishlist.setVisibility(false))).toBe("ok");
  expect(await page.evaluate(() => window.mirror)).toBeNull();
});
