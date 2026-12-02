import assert from "node:assert/strict";
import test from "node:test";
import { buildSupplement } from "../scripts/build-ar-supplement.mjs";
import { findMissingArCards, findUnknownRarity } from "../scripts/lib/rarity-coverage.mjs";

const card = (n, d, name) => ({ code: `x1_${String(n).padStart(3, "0")}/${d}`, name, image: `https://img/${n}.png`, rarity: "" });
const series = [{ code: "x1", title: "새 세트", cards: [card(1, "100", "일반"), card(101, "100", "AR카드"), card(110, "100", "SAR카드"), card(111, "100", "모름")] }];
const map = { sets: { x1: { "001": "C", "101": "AR", "110": "SAR" } } };
const existing = [{ code: "old", title: "옛", cards: [{ code: "old_101/100 AR", number: 101, denominator: "100", name: "a", image: "i", owned: false }] }];

test("new series with AR-tier cards is appended without touching existing groups", () => {
  const supplement = [{ code: "m5", title: "m", cards: [{ code: "m5_082/081 AR", number: 82, denominator: "081", name: "z", image: "i", owned: false }] }];
  const { next, added } = buildSupplement(series, map, existing, supplement);
  assert.deepEqual(next[0], supplement[0]);
  assert.equal(added.length, 2);
  const group = next.find((g) => g.code === "x1");
  assert.deepEqual(group.cards.map((c) => c.code), ["x1_101/100 AR", "x1_110/100 SAR"]);
  assert.equal(group.cards[0].owned, false);
});

test("already reflected cards are not added again; '+' codes match 'plus'", () => {
  const have = [{ code: "x1", cards: [{ code: "x1_101/100 AR" }, { code: "x1_110/100 SAR" }] }];
  assert.equal(findMissingArCards(series, map, have, []).length, 0);
  const plus = [{ code: "sm1plus", cards: [{ code: "sm1plus_052/051 SR" }] }];
  assert.equal(findMissingArCards(plus, { sets: { "sm1+": { "052": "SR" } } }, plus, []).length, 0);
});

test("secret-zone cards without rarity are reported as unknown", () => {
  const [row] = findUnknownRarity(series, map);
  assert.deepEqual(row.unknown, ["x1_111/100"]);
  assert.equal(findUnknownRarity(series, { sets: {} }, ["x1"])[0].noSetData, true);
});
