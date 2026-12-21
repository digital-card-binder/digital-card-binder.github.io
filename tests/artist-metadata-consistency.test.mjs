import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const series = JSON.parse(readFileSync(new URL("../data/series.json", import.meta.url), "utf8"));
const artists = JSON.parse(readFileSync(new URL("../data/artists.json", import.meta.url), "utf8"));

test("verified Korean illustrator is the single source for the corrected card", () => {
  const card = series.flatMap((group) => group.cards || []).find((item) => item.code === "sm9a_068/055");
  assert.equal(card?.illustrator, "Yoshinobu Saito");
  assert.equal(card?.rarity, "UR");
  const owners = artists.artists
    .filter((artist) => artist.cards.some((item) => item.set.toLowerCase() === "sm9a" && item.cardNumber === "068/055 UR"))
    .map((artist) => artist.name);
  assert.deepEqual(owners, ["Yoshinobu Saito"]);
});

test("moved card preserves the previous artist alias for member ownership migration", () => {
  const artist = artists.artists.find((item) => item.name === "Yoshinobu Saito");
  const card = artist.cards.find((item) => item.set.toLowerCase() === "sm9a" && item.cardNumber === "068/055 UR");
  assert.ok(card.legacyArtists.includes("Yuka Morii"));
});
