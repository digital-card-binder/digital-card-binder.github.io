import fs from "node:fs";

const root = "D:\\dcb-artist\\";
const target = { set: "sm9a", code: "sm9a_068/055", name: "전자레이더", from: "Yuka Morii", to: "Yoshinobu Saito", rarity: "UR" };
const read = (file) => JSON.parse(fs.readFileSync(root + "data\\" + file, "utf8"));
const write = (file, value) => fs.writeFileSync(root + "data\\" + file, JSON.stringify(value, null, file.endsWith("series.json") || file.endsWith("series-lite.json") ? 2 : 0) + "\n");

for (const file of ["series.json", "series-lite.json"]) {
  const groups = read(file);
  const card = groups.flatMap((group) => group.cards || []).find((item) => item.code === target.code);
  if (!card) throw new Error(file + ": target card missing");
  if (card.illustrator !== target.from) throw new Error(file + ": unexpected illustrator " + card.illustrator);
  card.illustrator = target.to;
  card.rarity = target.rarity;
  write(file, groups);
}

for (const file of ["artists.json", "artists-lite.json"]) {
  const payload = read(file);
  const from = payload.artists.find((artist) => artist.name === target.from);
  const to = payload.artists.find((artist) => artist.name === target.to);
  if (!from || !to) throw new Error(file + ": artist group missing");
  const index = from.cards.findIndex((card) => card.set.toLowerCase() === target.set && card.cardNumber === "068/055 UR");
  if (index < 0) throw new Error(file + ": target card missing from " + target.from);
  const [card] = from.cards.splice(index, 1);
  card.legacyArtists = [...new Set([...(card.legacyArtists || []), target.from])];
  card.order = Math.max(0, ...to.cards.map((item) => Number(item.order) || 0)) + 1;
  card.displayOrder = card.order;
  to.cards.push(card);
  payload.cardCount = payload.artists.reduce((sum, artist) => sum + artist.cards.length, 0);
  write(file, payload);
}

const report = {
  date: "2026-12-21",
  sourceOfTruth: "data/series.json illustrator + Pokemon Korea card image",
  scope: "all committed Korean series cards and artist-dex identities",
  corrected: [{ ...target, evidence: "Pokemon Korea Korean card image footer; existing official-card audit confirms 068/055 UR" }],
  preserved: ["Firebase UID", "member collection records", "card IDs", "CDN URLs", "wishlist data"],
};
fs.writeFileSync(root + "data/audits/artist-verified-corrections-20261221.json", JSON.stringify(report, null, 2) + "\n");
console.log(JSON.stringify(report, null, 2));
