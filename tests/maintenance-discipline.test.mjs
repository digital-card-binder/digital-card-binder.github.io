import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";

const root = new URL("../", import.meta.url);
const read = (path) => readFileSync(new URL(path, root), "utf8");

function gitBlobVersion(source) {
  const body = Buffer.from(source.replace(/\r\n/g, "\n"), "utf8");
  return createHash("sha1")
    .update(Buffer.from(`blob ${body.length}\0`, "utf8"))
    .update(body)
    .digest("hex")
    .slice(0, 12);
}

test("site preparation is explicit and verification never mutates branches", () => {
  const pkg = JSON.parse(read("package.json"));
  assert.equal(pkg.scripts["site:prepare"], "npm run series-inventory:sync && npm run master-db-audit:sync && npm run theme-audit:sync && npm run downstream-sync:sync && npm run ar-supplement:sync && npm run promo-dex:sync && npm run related-dex:sync && npm run search-index:sync && npm run national-rarity:sync && npm run art-themes-lite:sync && npm run catalog-lite:sync && npm run dashboard-summary:sync && npm run catalog-metrics:sync && npm run shell:sync && npm run og:sync && npm run versions:sync");
  assert.equal(pkg.scripts["site:check"], "npm run catalog:integrity && npm run series-inventory:check && npm run master-db-audit:check && npm run theme-audit:check && npm run downstream-sync:check && npm run ar-supplement:check && npm run promo-dex:check && npm run related-dex:check && npm run search-index:check && npm run national-rarity:check && npm run art-themes-lite:check && npm run catalog-lite:check && npm run dashboard-summary:check && npm run catalog-metrics:check && npm run shell:check && npm run og:check && npm run versions:check");
  assert.match(pkg.scripts.test, /^npm run site:check && /);
  assert.equal(pkg.scripts["series-inventory:sync"], "node scripts/audit-series-inventory.mjs");
  assert.equal(pkg.scripts["series-inventory:check"], "node scripts/audit-series-inventory.mjs --check");
  assert.equal(pkg.scripts["master-db-audit:sync"], "node scripts/audit-master-card-db.mjs");
  assert.equal(pkg.scripts["master-db-audit:check"], "node scripts/audit-master-card-db.mjs --check");
  assert.equal(pkg.scripts["downstream-sync:sync"], "node scripts/audit-m6a-downstream-sync.mjs");
  assert.equal(pkg.scripts["downstream-sync:check"], "node scripts/audit-m6a-downstream-sync.mjs --check");
  assert.equal(pkg.scripts["dashboard-summary:sync"], "node scripts/build-dashboard-catalog-summary.mjs");
  assert.equal(pkg.scripts["dashboard-summary:check"], "node scripts/build-dashboard-catalog-summary.mjs --check");
  assert.equal(pkg.scripts["related-dex:sync"], "node scripts/build-related-dex-index.mjs");
  assert.equal(pkg.scripts["related-dex:check"], "node scripts/build-related-dex-index.mjs --check");
  assert.equal(pkg.scripts["catalog-metrics:sync"], "node scripts/sync-catalog-metrics.mjs");
  assert.equal(pkg.scripts["catalog-metrics:check"], "node scripts/sync-catalog-metrics.mjs --check");

  const workflow = read(".github/workflows/verify.yml");
  assert.doesNotMatch(workflow, /contents:\s*write/);
  assert.doesNotMatch(workflow, /git\s+(?:push|commit)/);
  assert.match(workflow, /run:\s*npm test/);
});

test("PWA service-worker registration has a single owner", () => {
  const owners = readdirSync(root)
    .filter((name) => name.endsWith(".js"))
    .filter((name) => read(name).includes("navigator.serviceWorker.register"))
    .sort();
  assert.deepEqual(owners, ["pwa.js"]);
});

test("retired trade helpers stay out of production versioning", () => {
  const nav = read("collector-nav.js");
  const sync = read("scripts/sync-site-versions.mjs");
  const manifest = JSON.parse(read("site-version.json"));

  assert.doesNotMatch(nav, /trade-offer[.]js/);
  assert.doesNotMatch(sync, /trade-offer[.]js/);
  assert.equal(manifest.assets["trade-offer.js"], undefined);
  assert.equal(manifest.assets["collection-history.js"], undefined);
  assert.doesNotMatch(nav, /collection-history[.]js/);
});
