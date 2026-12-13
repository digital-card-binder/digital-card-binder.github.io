import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const source = readFileSync(new URL("../core/catalog/card-identity.js", import.meta.url), "utf8");
const window = {};
vm.runInNewContext(source, { window });
const identity = window.DigitalCardBinder.cardIdentity;

test("moved artist cards inherit the previous artist's saved ownership key", () => {
  const card = { set: "S5I", cardNumber: "079/070 SR", order: 3, image: "x/S5I_079.png", legacyArtists: ["Ryuta Fuse"] };
  const keys = identity.cardCompatibilityKeys("artist", { name: "Mitsuhiro Arita" }, card, 0, 0);
  assert.ok(keys.includes("artist::ryuta fuse::s5i::79") || keys.some((k) => k.startsWith("artist::ryuta fuse::s5i::")));
  assert.ok(keys.some((k) => k.startsWith("artist::mitsuhiro arita::s5i::")));
});

test("artist data tags every moved card with its previous artist", () => {
  const data = JSON.parse(readFileSync(new URL("../data/artists.json", import.meta.url), "utf8"));
  const tagged = data.artists.flatMap((a) => a.cards.filter((c) => c.legacyArtists?.length));
  assert.ok(tagged.length >= 56);
});
