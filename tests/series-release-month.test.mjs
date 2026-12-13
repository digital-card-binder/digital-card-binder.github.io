import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const series = JSON.parse(readFileSync(new URL("../data/series-lite.json", import.meta.url), "utf8"));

test("series sets carry a Korean release month as YYYY-MM", () => {
  const dated = series.filter((set) => set.koRelease);
  assert.ok(dated.length >= 150);
  for (const set of dated) assert.match(set.koRelease, /^\d{4}-(0[1-9]|1[0-2])$/, set.code);
});
