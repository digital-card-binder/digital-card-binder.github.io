import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const html = readFileSync(new URL("../national.html", import.meta.url), "utf8");

test("national dex has a hide-no-card switch that only applies in rarity view", () => {
  assert.match(html, /id="national-hide-nocard-toggle"/);
  assert.match(app, /return hideNoCard && state\.rarity !== "all"/);
  assert.match(app, /hideNoCardActive\(\) && rarityRepresentative\(record\)\?\.none/);
});

test("a picked representative card is never treated as no-card", () => {
  const block = app.slice(app.indexOf("function rarityRepresentative"), app.indexOf("const viewLabel"));
  assert.ok(block.indexOf("if (pick?.i)") < block.indexOf("if (!row && !ownedHere)"));
});

test("detail dialog uses the no-card placeholder instead of the default card", () => {
  const open = app.slice(app.indexOf("function openCardDialog"), app.indexOf("function loadNationalCards") > 0 ? app.indexOf("let nationalCardsPromise") : undefined);
  assert.match(open, /dialogImageFor\(record\)/);
  assert.doesNotMatch(open, /shownImage/);
  assert.match(open, /– 카드 없음/);
});

test("hide-no-card switch is saved to the account so every device matches", () => {
  const manager = readFileSync(new URL("../firebase-collection-manager.js", import.meta.url), "utf8");
  const rules = readFileSync(new URL("../firestore.rules", import.meta.url), "utf8");
  assert.match(manager, /writePrefs: writeNationalPrefs/);
  assert.match(manager, /for \(const key of \["hideNoCard", "quickCollect"\]\)/);
  assert.match(app, /store\.writePrefs\(\{ hideNoCard \}\)/);
  assert.match(app, /void syncPrefsFromAccount\(uid\)/);
  assert.match(rules, /hasOnly\(\["schemaVersion", "picks", "prefs", "updatedAt"\]\)/);
  assert.match(rules, /prefs\.keys\(\)\.hasOnly\(\["hideNoCard", "quickCollect"\]\)/);
});

test("quick-collect switch is saved to the account in every dex that has it", () => {
  const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
  const page = read("firebase-page-manager.js");
  assert.match(page, /syncQuickCollectPreference/);
  assert.match(page, /prefs: \{ quickCollect: Boolean\(value\) \}/);
  for (const file of ["catalog.js", "ar.js"]) {
    const source = read(file);
    assert.match(source, /PokemonDexPageAccount\?\.syncQuickCollectPreference\?\.\(\)/, file);
    assert.match(source, /PokemonDexPageAccount\?\.writeQuickCollectPreference\?\.\(next\)/, file);
  }
  assert.match(app, /store\.writePrefs\(\{ quickCollect: quickCollectMode \}\)/);
  assert.match(read("firestore.rules"), /hasOnly\(\["hideNoCard", "quickCollect"\]\)/);
});
