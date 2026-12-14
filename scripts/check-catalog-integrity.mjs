import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
const read = name => readFileSync(new URL("../" + name, import.meta.url), "utf8");
const json = name => JSON.parse(read(name));
const norm = value => String(value ?? "").trim().toLowerCase();
const valid = value => typeof value === "string" && !["", "N", "—", "-", "미확인", "미구분", "표기 없음"].includes(value.trim());
const identity = (set, code) => norm(set) + "::" + norm(code);
const context = {window:{}};
vm.runInNewContext(read("core/catalog/card-identity.js"), context);
const legacyKey = context.window.DigitalCardBinder.cardIdentity.cardIdentity;
const base = json("data/series.json"), legacy = json("data/series-legacy.json");
const groups = new Map();
const errors = [];
for (const source of [base, legacy]) {
  const seen = new Set();
  for (const g of source) {
    const key = norm(g.code);
    if (!key || seen.has(key)) errors.push("Duplicate or empty set: " + key);
    seen.add(key); groups.set(key, g);
  }
}
const exclusions = json("data/series-collection-exclusions.json").exclusions;
const excluded = new Map(exclusions.map(x => [identity(x.setCode,x.cardCode), x]));
if (excluded.size !== exclusions.length) errors.push("Duplicate exclusion");
const raritySets = new Map(Object.entries(json("data/rarity-map.json").sets).map(([k,v]) => [norm(k),v]));
const ids = new Set(), keys = new Set(), active = new Set();
const missing = [], nonNumeric = [], disagreements = [];
let mappedOrRaw = 0;
for (const [set,g] of groups) {
  for (const [i,c] of g.cards.entries()) {
    const id = identity(set,c.code);
    const key = legacyKey("series",g,c,0,i);
    if (!norm(c.code) || !norm(c.name) || !norm(c.image)) errors.push("Missing required metadata: " + id);
    if (ids.has(id)) errors.push("Duplicate canonical ID: " + id);
    if (keys.has(key)) errors.push("Duplicate stored key: " + key);
    ids.add(id); keys.add(key);
    if (excluded.has(id)) continue;
    active.add(id);
    const m = String(c.code).match(/_(\d+)(?:\/|$)/);
    if (!m) { nonNumeric.push(id); continue; }
    const mapped = raritySets.get(set)?.[m[1].padStart(3,"0")];
    if (valid(mapped) || valid(c.rarity)) mappedOrRaw++; else missing.push(id);
    if (valid(mapped) && valid(c.rarity) && mapped !== c.rarity) disagreements.push({id,map:mapped,raw:c.rarity});
  }
}
for (const [id,x] of excluded) {
  if (!ids.has(id)) errors.push("Exclusion not found: " + id);
  if (x.canonicalReplacement && !active.has(identity(x.setCode,x.canonicalReplacement))) errors.push("Replacement not active: " + id);
}
const inventory = json("data/series-inventory-audit.json").summary;
if (inventory.cardCount !== ids.size || inventory.setCount !== groups.size) errors.push("Inventory counts differ");
const report = {sets:groups.size, rawSlots:ids.size, excluded:excluded.size, activeSlots:active.size, uniqueStoredKeys:keys.size, mappedOrRaw, missingNumericRarity:missing, nonNumericNeedsReview:nonNumeric, rawMapDisagreements:disagreements, errors};
console.log(JSON.stringify(report, null, 2));
if (errors.length) process.exitCode = 1;
