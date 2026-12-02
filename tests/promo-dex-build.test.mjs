import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { PROMO_SOURCES, buildPromoDex } from "../scripts/build-promo-dex.mjs";

const series = JSON.parse(readFileSync(new URL("../data/series.json", import.meta.url), "utf8"));
const promo = JSON.parse(readFileSync(new URL("../data/promo.json", import.meta.url), "utf8"));

test("data/promo.json matches the series promo groups (new promos flow in automatically)", () => {
  const rebuilt = buildPromoDex(series, promo.updatedAt);
  assert.deepEqual(rebuilt, promo);
});

test("every promo card keeps a unique stable account index and never mutates series data", () => {
  for (const group of promo.groups) {
    const indexes = group.cards.map((card) => card.accountIndex);
    assert.equal(new Set(indexes).size, indexes.length, group.code);
    assert.ok(group.code.startsWith("PROMO-"));
  }
  const before = JSON.stringify(series);
  buildPromoDex(series, "");
  assert.equal(JSON.stringify(series), before);
  assert.equal(PROMO_SOURCES.length, promo.groups.length);
});

test("a promo card appended to series appears in the promo dex without touching existing indexes", () => {
  const next = JSON.parse(JSON.stringify(series));
  const group = next.find((item) => item.code === "SV-P");
  const last = group.cards[group.cards.length - 1];
  group.cards.push({ ...last, code: `sv-p_${group.cards.length + 1}/SV-P`, name: "새 프로모", order: group.cards.length + 1 });
  const rebuilt = buildPromoDex(next, "");
  const sv = rebuilt.groups.find((item) => item.code === "PROMO-SV");
  const old = promo.groups.find((item) => item.code === "PROMO-SV");
  assert.equal(sv.cards.length, old.cards.length + 1);
  assert.deepEqual(sv.cards.slice(0, old.cards.length), old.cards);
});
