import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import vm from "node:vm";

function loadKeyFor() {
  const window = { DigitalCardBinder: {}, location: { pathname: "/custom.html" } };
  vm.runInNewContext(fs.readFileSync("core/wish/wishlist.js", "utf8"), { window, document: {}, console, URL, Date, Map, Set, Promise });
  return window.DigitalCardBinder.wishlist.keyFor;
}

test("wish key: official wmimages path is shared across dexes", () => {
  const keyFor = loadKeyFor();
  const image = "https://cards.image.pokemonkorea.co.kr/data/wmimages/SV/SV1S/SV1S_001.png";
  assert.equal(keyFor({ image, page: "./a.html", name: "A" }), keyFor({ image, page: "./b.html", name: "A" }));
});

test("wish key: same-name custom cards stay distinct", () => {
  const keyFor = loadKeyFor();
  const base = { name: "피카츄", tag: "", page: "./custom.html?dex=1", image: "" };
  assert.notEqual(keyFor({ ...base, id: "c1" }), keyFor({ ...base, id: "c2" }));
  assert.notEqual(keyFor({ ...base, image: "./assets/cards/a.webp" }), keyFor({ ...base, image: "./assets/cards/b.webp" }));
  assert.equal(keyFor({ ...base, id: "c1" }), keyFor({ ...base, id: "c1" }));
});

test("wish aliases: existing numbered records group across case and image format, without deleting data", () => {
  const window = { DigitalCardBinder: {} };
  vm.runInNewContext(fs.readFileSync("core/wish/wishlist.js", "utf8"), { window, console, URL, Date, Map, Set, Promise });
  const api = window.DigitalCardBinder.wishlist;
  const image = "https://cards.image.pokemonkorea.co.kr/data/wmimages/SV/SV1S/SV1S_001.png";
  api.state.items.set("old1", { n: "피카츄", i: image, a: 1 });
  api.state.items.set("old2", { n: "피카츄", i: image.toLowerCase().replace(".png", ".webp"), a: 2 });
  api.state.items.set("variant", { n: "피카츄", i: image.replace("_001", "_001_reverse"), a: 3 });
  api.state.items.set("other", { n: "피카츄", i: image.replace("_001", "_002"), a: 4 });
  assert.equal(api.list().length, 3);
  assert.equal(api.state.items.size, 4);
  assert.equal(api.has({ name: "피카츄", image, page: "./ar.html" }), true);
  assert.equal(api.has({ name: "피카츄", image: image.replace("_001", "_003") }), false);
});


test("wishlist catalog only joins unambiguous images and preserves numbered variants", async () => {
  const official = "https://cards.image.pokemonkorea.co.kr/data/wmimages/SV/SV1S/SV1S_001.png";
  const alternate = "/assets/cards/sv1s/alternate.webp";
  const shared = "/assets/cards/sv1s/shared.webp";
  const groups = [{ code: "sv1s", cards: [
    { code: "sv1s_001/010", name: "피카츄", image: official, originalImage: alternate },
    { code: "sv1s_002/010", name: "피카츄", image: shared },
    { code: "sv1s_003/010", name: "피카츄", image: shared },
  ] }];
  const window = { DigitalCardBinder: { catalog: {
    json: async (path) => path.includes("series-lite") ? groups : path.includes("legacy") ? [] : {},
  } } };
  vm.runInNewContext(fs.readFileSync("core/wish/wishlist.js", "utf8"), { window, console, URL });
  const api = window.DigitalCardBinder.wishlist;
  await api.prepareIdentity();
  const identity = (image) => api.officialIdentity({ name: "피카츄", image });
  assert.ok(identity(official));
  assert.equal(identity(official), identity(alternate));
  assert.equal(identity(official), identity("https://dcb-card-images-local-2026.pages.dev" + alternate));
  assert.equal(identity(shared), "");
  assert.notEqual(identity(official.replace("_001", "_001_reverse")), identity(official));
  assert.equal(api.officialIdentity({ name: "다른 이름", image: alternate }), "");
  assert.equal(identity("https://example.com/data/wmimages/SV/SV1S/SV1S_001.png"), "");
});
