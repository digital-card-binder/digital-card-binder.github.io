import fs from "node:fs";
const root = "D:\\dcb-artist\\";
const series = JSON.parse(fs.readFileSync(root + "data\\series.json", "utf8"));
const artists = JSON.parse(fs.readFileSync(root + "data\\artists.json", "utf8"));
const num = (v) => { const text = String(v || "").split("_").pop(); const m = text.match(/(?:^|[^0-9])0*(\d{1,4})/); return m ? Number(m[1]) : null; };
const norm = (s) => String(s || "").toLowerCase().replace(/[ ._-]+/g, "");
const keyOf = (set, value) => String(set).toLowerCase() + "::" + num(value);
const owners = new Map();
for (const artist of artists.artists) for (const card of artist.cards || []) {
  const key = keyOf(card.set, card.cardNumber);
  if (!owners.has(key)) owners.set(key, []);
  owners.get(key).push(artist.name);
}
const conflicts = [], duplicates = [];
let total = 0, officialMissing = 0;
for (const group of series) for (const card of group.cards || []) {
  total++;
  const official = String(card.illustrator || "").trim();
  if (!official) continue;
  const owner = owners.get(keyOf(group.code, card.code)) || [];
  if (!owner.length) officialMissing++;
  else if (!owner.some((x) => norm(x) === norm(official))) conflicts.push({set: group.code, code: card.code, name: card.name, official, owners: owner});
  if (owner.length > 1) duplicates.push({set: group.code, code: card.code, owners: owner});
}
const out = {seriesCards: total, artistsCards: artists.cardCount, artistCount: artists.artistCount, conflicts: conflicts.length, officialMissing, duplicateIdentities: duplicates.length, conflictRows: conflicts, duplicateRows: duplicates};
fs.writeFileSync(root + "data\\audits\\artist-identity-consistency.json", JSON.stringify(out, null, 2) + "\n");
console.log(JSON.stringify({...out, conflictRows: conflicts.slice(0, 50)}, null, 2));
