import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const series = JSON.parse(readFileSync(new URL("../data/series.json", import.meta.url), "utf8"));
const cards = series.flatMap((set) => set.cards.map((card) => ({ ...card, set: set.code })));
const byImage = (name) => cards.find((card) => (card.image || "").split("?")[0].endsWith(name));

test("series source URLs have no surrounding whitespace", () => {
  const bad = cards.filter((card) => card.source && card.source !== card.source.trim());
  assert.equal(bad.length, 0);
});

test("official-audit verified secret cards keep rarity and illustrator", () => {
  const expected = {
    "S5I_079.png": ["SR", "Mitsuhiro Arita"],
    "S5I_080.png": ["SR", "Ryuta Fuse"],
    "SM1M_065.png": ["SR", "Megumi Mizutani"],
    "SM5S_071.png": ["SR", "You Iribi"],
    "SM6_102.png": ["SR", "nagimiso"],
  };
  for (const [image, [rarity, illustrator]] of Object.entries(expected)) {
    const card = byImage(image);
    assert.ok(card, image);
    assert.equal(card.rarity, rarity, image);
    assert.equal(card.illustrator, illustrator, image);
  }
});
