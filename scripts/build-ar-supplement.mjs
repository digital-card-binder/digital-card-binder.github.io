// 새 시리즈가 series.json 에 들어오면 레어리티 도감(ar-supplement.json)에 AR 대상 카드를 자동 추가한다.
// 추가만 한다: 기존 ar.json / 기존 supplement 항목은 절대 수정하지 않는다.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { findMissingArCards, normCode } from "./lib/rarity-coverage.mjs";

const read = (file) => JSON.parse(readFileSync(file, "utf8"));

export function buildSupplement(series, rarityMap, arGroups, supplement, imageOverrides = {}) {
  const next = supplement.map((group) => ({ ...group, cards: [...group.cards] }));
  const added = [];
  for (const { group, cards } of findMissingArCards(series, rarityMap, arGroups, supplement)) {
    let target = next.find((g) => normCode(g.code) === normCode(group.code));
    if (!target) {
      target = { code: group.code, title: group.displayName || group.title, cards: [] };
      next.push(target);
    }
    for (const { card, parsed, rarity } of cards) {
      target.cards.push({
        code: `${String(card.code).split(" ")[0]} ${rarity}`,
        number: parsed.number,
        denominator: parsed.denominator,
        name: card.name,
        // 한국 공식 이미지 보정이 있으면 그것을 쓴다(없으면 시리즈 원본). 일본판 스캔이 노출되지 않게 한다.
        image: (imageOverrides?.sets?.[String(group.code).toLowerCase()]?.[card.code] || card.image).replace(/^\.\//, "/"),
        owned: false,
      });
      added.push(`${group.code} ${parsed.pad} ${rarity}`);
    }
    target.cards.sort((a, b) => a.number - b.number);
  }
  return { next, added };
}

function main() {
  const check = process.argv.includes("--check");
  const supplement = read("data/ar-supplement.json");
  const { next, added } = buildSupplement(read("data/series.json"), read("data/rarity-map.json"), read("data/ar.json"), supplement, read("data/series-image-overrides.json"));
  if (!added.length) return console.log("레어리티 도감: 새로 추가할 카드 없음");
  if (check) {
    console.error(`레어리티 도감에 반영되지 않은 카드 ${added.length}장 — npm run ar-supplement:sync 필요\n${added.slice(0, 10).join("\n")}`);
    process.exit(1);
  }
  writeFileSync("data/ar-supplement.json", JSON.stringify(next, null, 2) + "\n");
  console.log(`레어리티 도감에 ${added.length}장 추가: ${added.slice(0, 10).join(", ")}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
