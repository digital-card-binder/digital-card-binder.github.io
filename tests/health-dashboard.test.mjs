import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const read = (path) => fs.readFileSync(path, "utf8");

test("owner health dashboard is hidden from public navigation and exposed from owner settings", () => {
  const healthHtml = read("health.html");
  const settingsHtml = read("collector-settings.html");
  const settingsJs = read("collector-settings.js");
  const shell = read("scripts/sync-site-shell.mjs");
  const nav = read("collector-nav.js");

  assert.match(healthHtml, /<body data-page="health">/);
  assert.match(healthHtml, /id="health-access-gate"/);
  assert.match(healthHtml, /id="health-content" hidden/);
  assert.match(healthHtml, /id="health-actions-list"/);
  assert.match(healthHtml, /연결 끊긴 보유 기록/);
  assert.doesNotMatch(healthHtml, />고아 보유 기록</);
  assert.match(settingsHtml, /id="collector-owner-tools"[^>]*hidden/);
  assert.match(settingsHtml, /href="\.\/health\.html">도감 건강검진<\/a>/);
  assert.match(settingsHtml, /href="\.\/operations\.html">운영센터<\/a>/);
  assert.match(settingsJs, /firebaseAccount\?\.isOwner\?\.\(CONFIG, currentUser\)/);
  assert.match(settingsJs, /elements\.ownerTools\.hidden = !owner/);
  assert.doesNotMatch(shell, /href: "\.\/health\.html"/);
  assert.match(nav, /"pokemon-search", "health"/);
});

test("health dashboard stays read-only and explains safe next actions", () => {
  const health = read("health.js");

  assert.match(health, /registry\.COLLECTION_ORDER/);
  assert.match(health, /duplicateValues/);
  assert.match(health, /renderMismatch/);
  assert.match(health, /asset-sources\.json/);
  assert.match(health, /missingReferences/);
  assert.match(health, /archiveMissing/);
  assert.match(health, /peopleSource\.peopleOwned/);
  assert.match(health, /packSource\.ownedCodes/);
  assert.match(health, /packSource\.ownedPromoPackIds/);
  assert.match(health, /overrideKeys\(source\)/);
  assert.match(health, /digitalCardBinderWorldExplorationOwnedV1/);
  assert.match(health, /sharedPokemonKeys/);
  assert.match(health, /fossilAccountKeys/);
  assert.match(health, /registry\.resolveOverrides/);
  assert.match(health, /reconnectedKeys/);
  assert.match(health, /호환 복구/);
  assert.match(health, /Firestore 원본 기록은 삭제하지 않았습니다/);
  assert.match(health, /GPT 수정 프롬프트 복사/);
  assert.match(health, /disconnectedPrompt/);
  assert.match(health, /catalogPrompt/);
  assert.match(health, /imagePrompt/);
  assert.match(health, /site-version\.json/);
  assert.match(health, /app-version\.json/);
  assert.match(health, /imageCdn\?\.version/);
  assert.match(health, /accountService\.isOwner\(CONFIG, currentUser\)/);

  assert.doesNotMatch(
    health,
    /firestoreModule\.(?:setDoc|updateDoc|deleteDoc|addDoc|writeBatch|runTransaction)\s*\(/,
  );
  assert.doesNotMatch(health, /deleteField\s*\(/);
  assert.doesNotMatch(health, /자동 정리/);
});

test("health page loads the shared catalog and owner-auth boundaries before its feature client", () => {
  const page = read("health.html");
  const required = [
    "card-image-cdn.js",
    "firebase-config.js",
    "core/catalog/catalog-service.js",
    "core/catalog/card-identity.js",
    "core/account/firebase-account.js",
    "collector-collection-registry.js",
    "collector-public-sync.js",
    "collector-nav.js",
    "health.js",
  ];
  let previous = -1;
  for (const asset of required) {
    const index = page.indexOf(asset);
    assert.ok(index > previous, `${asset} must load in dependency order`);
    previous = index;
  }
});


test("health catalog audit counts fossil and world from their raw datasets exactly once", () => {
  const health = read("health.js");

  assert.match(
    health,
    /collectionId === "fossil"[\s\S]*fetchJson\("\.\/data\/fossil\.json"\)[\s\S]*sumGroupCards\(payload\?\.groups \|\| \[\]\)/,
  );
  assert.match(
    health,
    /collectionId === "world"[\s\S]*fetchJson\("\.\/data\/world-exploration\.json"\)[\s\S]*generation\?\.slots[\s\S]*generation\?\.pokemonRefs[\s\S]*generation\?\.peopleRefs/,
  );
  assert.doesNotMatch(health, /source:\s*"보조 도감"/);
  assert.doesNotMatch(health, /return \[\.\.\.rows, \.\.\.auxiliary\]/);
});

test("health audit counts every registered collection and ignores images already on the own CDN", () => {
  const source = read("health.js");
  assert.match(source, /collectionId === "artThemes"[\s\S]{0,200}art-themes-lite\.json/);
  assert.match(source, /ownCdnDestination/);
  assert.match(source, /isSiteAsset/);
});

test("health collection table groups collections by the site's biggest categories with sub-dexes", () => {
  const js = read("health.js");
  assert.match(js, /CATEGORY_ORDER = \["전국도감", "시리즈도감", "테마도감", "팩도감"\]/);
  assert.match(js, /categoryOf\(collectionId\)/);
  assert.match(js, /health-category-row/);
  assert.match(js, /collectionId === "artThemes"/);
  assert.match(read("health.css"), /\.health-category-row/);
});
