import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const start = app.indexOf("const pickId = (record, key = pickKeyFor(record))");
const end = app.indexOf("const viewLabel");
assert.ok(start > 0 && end > start);
const block = app.slice(start, end) + "\nconst viewLabel = (view) => (view?.key ? rarityLabel(view.key) : selectedRarityLabel());";

function setup({ rarities, picks = {}, pokemon = {} }) {
  const context = {
    state: { rarities, rarityIndex: { pokemon } },
    picks,
    rarityKey: (value) => String(value ?? "").trim().toUpperCase(),
    readPicks: () => context.picks,
    rarityLabel: (key) => key,
    hasRegisteredCard: () => false,
    decodeRarityImage: (value) => value,
  };
  vm.createContext(context);
  vm.runInContext(block + "\nthis.api = { effectiveRarityKey, rarityRepresentative, pickKeyFor, selectedRarityLabel, viewLabel };", context);
  return context.api;
}

const row = (name) => [2, "s", "c", `img-${name}`, name];
const pokemon = { 1: { AR: row("ar1") }, 2: { SAR: row("sar2") }, 3: { AR: row("ar3"), SAR: row("sar3") }, 4: {} };

test("any selected rarity with a card keeps the Pokemon in the list", () => {
  const api = setup({ rarities: ["AR", "SAR"], pokemon });
  assert.equal(api.rarityRepresentative({ number: 1 }).none, false);
  assert.equal(api.rarityRepresentative({ number: 2 }).none, false);
  assert.equal(api.rarityRepresentative({ number: 4 }).none, true);
});

test("card-less only when none of the selected rarities exists", () => {
  const api = setup({ rarities: ["AR"], pokemon });
  assert.equal(api.rarityRepresentative({ number: 2 }).none, true);
});

test("shows the first selected rarity that has a card, owned card first", () => {
  const api = setup({ rarities: ["AR", "SAR"], pokemon });
  assert.equal(api.effectiveRarityKey({ number: 3 }), "AR");
  assert.equal(api.effectiveRarityKey({ number: 3, owned: true, actualRarity: "SAR" }), "SAR");
  assert.equal(api.rarityRepresentative({ number: 3, owned: true, actualRarity: "SAR" }).ownedHere, true);
  assert.equal(api.rarityRepresentative({ number: 3, owned: true, actualRarity: "RR" }).ownedHere, false);
});

test("a picked representative card keeps a card-less Pokemon visible", () => {
  const api = setup({ rarities: ["AR", "SAR"], pokemon, picks: { "4_AR": { i: "picked.webp", n: "x" } } });
  const view = api.rarityRepresentative({ number: 4 });
  assert.equal(view.none, false);
  assert.equal(view.picked, true);
  assert.equal(api.pickKeyFor({ number: 4 }), "AR");
});

test("picks are stored per rarity and card-less view labels list every selected rarity", () => {
  const api = setup({ rarities: ["AR", "SAR"], pokemon });
  assert.equal(api.selectedRarityLabel(), "AR·SAR");
  assert.equal(api.viewLabel({ none: true, key: null }), "AR·SAR");
  assert.equal(api.viewLabel({ key: "SAR" }), "SAR");
  const all = setup({ rarities: [], pokemon });
  assert.equal(all.rarityRepresentative({ number: 1 }), null);
  assert.equal(all.pickKeyFor({ number: 1 }), "all");
});

test("rarity chips toggle and the all chip clears the selection", () => {
  assert.match(app, /function toggleRarity\(key\)/);
  assert.match(app, /if \(key === "all"\) return setRarities\(\[\]\)/);
  assert.match(app, /toggleRarity\(button\.dataset\.rarity\)/);
});
