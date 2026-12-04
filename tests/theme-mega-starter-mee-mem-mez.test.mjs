import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), "utf8"));
const themes = read("data/art-themes.json");
const state = read("data/audits/theme-series-review-status.json");
const batch = read("data/audits/theme-mega-starter-mee-mem-mez-review.json");
const coverage = read("data/audits/theme-series-coverage.json");
const THEMES = ["sleeping", "connected", "evolution", "night", "season", "color", "sunset", "reflections", "food", "street", "work", "cameo"];

test("MEE/MEM/MEZ are strict-complete for all 12 themes with full card counts", () => {
  const expected = { MEE: 21, MEM: 19, MEZ: 21 };
  for (const [code, count] of Object.entries(expected)) {
    const review = state.reviews[code];
    assert.equal(review.status, "complete", code);
    assert.equal(review.reviewedCardCount, count, code);
    assert.deepEqual(review.reviewedThemes, THEMES, code);
    assert.equal(state.catalogOnlyPending?.[code], undefined, `${code} registration removed`);
    const row = coverage.sets?.find?.((s) => s.code === code) || coverage.rows?.find?.((s) => s.code === code);
    if (row) assert.equal(row.status, "complete", code);
  }
});

test("every recorded theme placement exists exactly once and basic energy stays out", () => {
  for (const card of batch.cards) {
    for (const placement of card.themes) {
      const group = themes.groups.find((g) => g.code === placement.theme);
      const hits = group.cards.filter((x) => x.code === card.code);
      assert.equal(hits.length, 1, `${card.code} in ${placement.theme}`);
      assert.match(hits[0].image, new RegExp(`/${card.code}\\.webp$`));
    }
    if (card.name.startsWith("기본 ") && card.name.endsWith("에너지")) assert.equal(card.themes.length, 0, card.code);
  }
  assert.equal(batch.cards.length, 61);
});
