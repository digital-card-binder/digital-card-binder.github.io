// data/art-themes.json(원본)에서 카드 근거 문구(evidence)만 뺀 가벼운 사본을 만든다.
// 근거 문구는 카드 상세 대화상자에서만 쓰이고, 도감 수량·보유 계산·검색 등에서는 필요하지 않다.
// 원본 파일과 구조는 바꾸지 않는다. 사용: node scripts/build-art-themes-lite.mjs [--check]
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const source = resolve(root, "data/art-themes.json");
const output = resolve(root, "data/art-themes-lite.json");
const checkOnly = process.argv.includes("--check");

const data = JSON.parse(readFileSync(source, "utf8"));
const lite = {
  ...data,
  groups: data.groups.map((group) => ({
    ...group,
    cards: group.cards.map(({ evidence, ...card }) => card),
  })),
};
const text = JSON.stringify(lite);

if (checkOnly) {
  if (!existsSync(output) || readFileSync(output, "utf8") !== text) {
    console.error("data/art-themes-lite.json is out of date. Run: npm run art-themes-lite:sync");
    process.exit(1);
  }
  console.log("art-themes-lite is in sync");
} else {
  writeFileSync(output, text);
  console.log(`art-themes-lite written (${(text.length / 1024 / 1024).toFixed(1)} MB)`);
}
