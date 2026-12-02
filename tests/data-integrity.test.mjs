import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const load = (name) => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url), "utf8"));
const dupes = (values) => {
  const seen = new Set();
  const out = new Set();
  for (const value of values) {
    if (seen.has(value)) out.add(value);
    seen.add(value);
  }
  return [...out];
};
const PENDING = "/assets/cards/classic-korean-original-pending.svg"; // 한국 정식 원본 확보 전 의도된 자리표시 이미지
const imageOk = (url) =>
  typeof url === "string" &&
  (/^https:\/\/[^/\s]+\/\S+/.test(url) ||
    (url.startsWith("/assets/") && existsSync(new URL(`..${url}`, import.meta.url))));

// Known gaps are ratcheted: they may shrink, never grow.
const BASELINE = {
  seriesNamelessCards: 0,
  seriesImagelessCards: 0,
  artThemePendingPlaceholders: 109
};

test("series: group codes are unique and every group has cards", () => {
  const groups = load("series");
  assert.ok(groups.length >= 180);
  assert.deepEqual(dupes(groups.map((g) => g.code)), []);
  for (const group of groups) {
    assert.ok(Array.isArray(group.cards) && group.cards.length > 0, `${group.code} has no cards`);
  }
});

test("series: card codes are unique within each group and cards have valid images", () => {
  const groups = load("series");
  let nameless = 0;
  let imageless = 0;
  for (const group of groups) {
    assert.deepEqual(dupes(group.cards.map((c) => c.code)), [], `duplicate card code in ${group.code}`);
    for (const card of group.cards) {
      assert.ok(card.code, `card without code in ${group.code}`);
      if (!card.name) nameless += 1;
      if (!imageOk(card.image)) imageless += 1;
    }
  }
  assert.ok(nameless <= BASELINE.seriesNamelessCards, `nameless cards grew: ${nameless}`);
  assert.ok(imageless <= BASELINE.seriesImagelessCards, `imageless cards grew: ${imageless}`);
});

test("ar: group codes unique, cards have code and valid image", () => {
  const groups = load("ar");
  assert.deepEqual(dupes(groups.map((g) => g.code)), []);
  for (const group of groups) {
    assert.deepEqual(dupes(group.cards.map((c) => c.code)), [], `duplicate card code in ${group.code}`);
    for (const card of group.cards) {
      assert.ok(card.code && card.name, `incomplete AR card in ${group.code}`);
      assert.ok(imageOk(card.image), `bad AR image ${group.code}/${card.code}`);
    }
  }
});

test("fossil: declared total matches cards and codes are unique", () => {
  const data = load("fossil");
  assert.equal(data.total, data.groups.reduce((n, g) => n + g.cards.length, 0));
  assert.deepEqual(dupes(data.groups.map((g) => g.code)), []);
  for (const group of data.groups) {
    for (const card of group.cards) {
      assert.ok(card.name && imageOk(card.image), `bad fossil card in ${group.code}`);
    }
  }
});

test("artists: declared counts match and names are unique", () => {
  const data = load("artists");
  assert.equal(data.artistCount, data.artists.length);
  assert.equal(data.cardCount, data.artists.reduce((n, a) => n + a.cards.length, 0));
  assert.deepEqual(dupes(data.artists.map((a) => a.name)), []);
});

test("trainer-pokemon: declared catalog count matches cards", () => {
  const data = load("trainer-pokemon");
  assert.equal(data.catalogCount, data.groups.reduce((n, g) => n + g.cards.length, 0));
});

test("art-themes: group codes unique and every card has name; pending placeholders ratcheted", () => {
  const data = load("art-themes");
  assert.deepEqual(dupes(data.groups.map((g) => g.code)), []);
  let pending = 0;
  for (const group of data.groups) {
    for (const card of group.cards) {
      assert.ok(card.code && card.name, `incomplete art-theme card in ${group.code}`);
      if (card.image === PENDING) pending += 1;
      else assert.ok(imageOk(card.image), `bad art-theme image ${group.code}/${card.code}`);
    }
  }
  assert.ok(pending <= BASELINE.artThemePendingPlaceholders, `pending placeholders grew: ${pending}`);
});

test("pokemon-collections: every collection has a name and cards", () => {
  const list = load("pokemon-collections");
  assert.ok(list.length > 0);
  for (const item of list) {
    assert.ok(item.name && Array.isArray(item.cards) && item.cards.length > 0, `bad collection ${item.name}`);
  }
});

test("art-themes-lite is the source minus evidence only (group/card counts and fields otherwise identical)", () => {
  const full = load("art-themes");
  const lite = load("art-themes-lite");
  assert.equal(lite.groups.length, full.groups.length);
  for (let i = 0; i < full.groups.length; i += 1) {
    assert.equal(lite.groups[i].code, full.groups[i].code);
    assert.equal(lite.groups[i].cards.length, full.groups[i].cards.length);
  }
  const sample = full.groups[0].cards[0];
  const { evidence, ...rest } = sample;
  assert.deepEqual(lite.groups[0].cards[0], rest);
  assert.ok(lite.groups.every((g) => g.cards.every((c) => !("evidence" in c))));
});

test("series-lite / artists-lite equal their sources minus source-memo fields", () => {
  const drop = ["source", "sourceImage", "imageReferenceNote"];
  const strip = (card) => Object.fromEntries(Object.entries(card).filter(([key]) => !drop.includes(key)));
  const series = load("series");
  const seriesLite = load("series-lite");
  assert.deepEqual(seriesLite, series.map((g) => ({ ...g, cards: g.cards.map(strip) })));
  const artists = load("artists");
  const artistsLite = load("artists-lite");
  assert.deepEqual(artistsLite, { ...artists, artists: artists.artists.map((a) => ({ ...a, cards: a.cards.map(strip) })) });
});
