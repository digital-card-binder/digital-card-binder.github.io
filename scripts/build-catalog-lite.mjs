// series.json / artists.json 원본에서 화면에서 쓰지 않는 출처 메모(source, sourceImage, imageReferenceNote)만 뺀 가벼운 사본을 만든다.
// 원본 파일과 구조는 바꾸지 않는다. 사용: node scripts/build-catalog-lite.mjs [--check]
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const checkOnly = process.argv.includes("--check");
const DROP = ["source", "sourceImage", "imageReferenceNote"];
const strip = (card) => {
  const next = { ...card };
  for (const key of DROP) delete next[key];
  return next;
};
const targets = [
  { name: "series", build: (data) => data.map((group) => ({ ...group, cards: group.cards.map(strip) })) },
  {
    name: "artists",
    build: (data) => ({ ...data, artists: data.artists.map((artist) => ({ ...artist, cards: artist.cards.map(strip) })) }),
  },
];

let stale = false;
for (const target of targets) {
  const source = JSON.parse(readFileSync(resolve(root, `data/${target.name}.json`), "utf8"));
  const text = JSON.stringify(target.build(source));
  const output = resolve(root, `data/${target.name}-lite.json`);
  if (checkOnly) {
    if (!existsSync(output) || readFileSync(output, "utf8") !== text) {
      console.error(`data/${target.name}-lite.json is out of date. Run: npm run catalog-lite:sync`);
      stale = true;
    }
  } else {
    writeFileSync(output, text);
    console.log(`${target.name}-lite written (${(text.length / 1024 / 1024).toFixed(1)} MB)`);
  }
}
if (checkOnly) {
  if (stale) process.exit(1);
  console.log("catalog-lite is in sync");
}
