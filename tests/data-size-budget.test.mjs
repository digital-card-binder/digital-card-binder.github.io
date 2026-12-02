import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";

// gzip budgets (KB) = current size + ~25% headroom. Raise deliberately, never by accident.
const BUDGET_KB = {
  "art-themes.json": 1730,
  "art-themes-lite.json": 800,
  "series-lite.json": 520,
  "artists-lite.json": 620,
  "artists.json": 700,
  "series.json": 720,
  "dashboard-catalog-summary.json": 810,
  "card-related-dex-index.json": 220
};

for (const [file, limit] of Object.entries(BUDGET_KB)) {
  test(`data size budget: ${file} <= ${limit}KB gzip`, () => {
    const raw = readFileSync(new URL(`../data/${file}`, import.meta.url));
    const kb = gzipSync(raw).length / 1024;
    assert.ok(kb <= limit, `${file} is ${kb.toFixed(0)}KB gzip (budget ${limit}KB)`);
  });
}
