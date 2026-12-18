import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const source = readFileSync(new URL("../rarity-filter.js", import.meta.url), "utf8");
const window = {};
new Function("window", "document", "fetch", source)(window, {}, async () => ({ ok: true, json: async () => ({ sets: { M6a: { "001": "C", "104": "SAR" }, "sm1+": { "052": "SR" } } }) }));
const { resolve, load, isFilterable } = window.DigitalCardBinder.rarityFilter;

test("card's own rarity wins and is never altered by the map", async () => {
  await load();
  assert.equal(resolve({ rarity: "AR", code: "m6a_104/103" }), "AR");
  assert.equal(resolve({ rarity: "ex" }), "ex");
});

test("rarity is read from meta, trailing cardNumber token, or the rarity map", async () => {
  await load();
  assert.equal(resolve({ meta: "01/40 · C · BS9" }), "C");
  assert.equal(resolve({ cardNumber: "009/076 RR" }), "RR");
  assert.equal(resolve({ code: "m6a_104/103" }), "SAR");
  assert.equal(resolve({ code: "sm1plus_052/051" }, "sm1+"), "SR");
  assert.equal(resolve({ set: "M6a", cardNumber: "001/103" }), "C");
});

test("unknown cards resolve to empty string instead of a guess", async () => {
  await load();
  assert.equal(resolve({ code: "zz9_001/010" }), "");
  assert.equal(resolve({}), "");
});

test("every dex page that mounts the filter loads the shared module first", () => {
  for (const page of ["series", "pokemon-collections", "fossil", "trainer-pokemon", "artists", "art-themes"]) {
    const html = readFileSync(new URL(`../${page}.html`, import.meta.url), "utf8");
    const filterAt = html.indexOf("rarity-filter.js");
    const compactAt = html.indexOf("dex-compact.js");
    assert.ok(filterAt > 0 && filterAt < compactAt, `${page}.html loads rarity-filter.js before dex-compact.js`);
  }
});

test("hidden filter keys still resolve to the card's original rarity", () => {
  for (const rarity of ["S", "A", "K", "H", "GX", "V", "VMAX", "몬스터볼 미러", "(빛)", "미확인", "—", "표기 없음"]) {
    const card = Object.freeze({ code: "test_001/010", rarity });
    assert.equal(isFilterable(resolve(card)), false, rarity);
    assert.equal(resolve(card), rarity);
  }
  for (const rarity of ["C", "AR", "SAR", "SSR", "HR", "SH", "ex", "PROMO"]) {
    assert.equal(isFilterable(rarity), true, rarity);
  }
});
