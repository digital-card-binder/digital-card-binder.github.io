// 프로모 도감 데이터(data/promo.json)를 시리즈 도감의 프로모 카드에서 생성한다.
// 시리즈 원본은 읽기만 한다. 새 프로모가 series.json 에 들어오면 이 도감에도 자동 반영된다.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export const PROMO_SOURCES = [
  { source: "SV-P", code: "PROMO-SV", series: "SV", name: "스칼렛&바이올렛 프로모" },
  { source: "M-P", code: "PROMO-M", series: "MEGA", name: "메가 진화 프로모" },
  { source: "S-P", code: "PROMO-S", series: "S", name: "소드&실드 프로모" },
  { source: "SMP", code: "PROMO-SM", series: "SM", name: "썬&문 프로모" },
];

const OUTPUT = "data/promo.json";
const pad = (value) => String(value).padStart(3, "0");

export function buildPromoDex(series, previousDate) {
  const bySource = new Map(series.map((group) => [String(group.code).toLowerCase(), group]));
  const groups = [];
  for (const def of PROMO_SOURCES) {
    const source = bySource.get(def.source.toLowerCase());
    if (!source) continue;
    const cards = (source.cards || []).map((card, index) => {
      const match = String(card.code || "").match(/_(\d+)\//);
      // 공식 사이트가 숫자 번호 대신 GRA/FIR/WAT 같은 표기를 쓰는 카드(기본 에너지 등)는 그 표기를 그대로 쓴다.
      const token = String(card.code || "").match(/^[^_]+_([A-Za-z]{2,5})(?:\/|$)/);
      const number = match ? pad(match[1]) : token ? token[1].toUpperCase() : pad(card.order || index + 1);
      return {
        series: def.series,
        set: def.source,
        name: card.name || "",
        cardNumber: number,
        rarity: "PROMO",
        category: def.name,
        illustrator: card.illustrator || "",
        image: card.image || "",
        source: card.source || "",
        owned: false,
        accountIndex: Number.isInteger(card.order) ? card.order - 1 : index,
      };
    });
    groups.push({ code: def.code, series: def.series, set: def.source, name: def.name, cards });
  }
  const total = groups.reduce((sum, group) => sum + group.cards.length, 0);
  return {
    version: 1,
    updatedAt: previousDate || "",
    scope: "SV / MEGA / S / SM 프로모",
    total,
    seriesCounts: Object.fromEntries(groups.map((group) => [group.series, group.cards.length])),
    rule: "시리즈 도감의 프로모 카드(SV-P·M-P·S-P·SM-P)를 모아 독립적으로 수집을 관리합니다. 시리즈 도감과 수집 기록은 서로 별개입니다.",
    groups,
  };
}

function main() {
  const check = process.argv.includes("--check");
  let previous = {};
  try {
    previous = JSON.parse(readFileSync(OUTPUT, "utf8"));
  } catch { /* 첫 생성 */ }
  const series = JSON.parse(readFileSync("data/series.json", "utf8"));
  let next = buildPromoDex(series, previous.updatedAt);
  const same = JSON.stringify({ ...next, updatedAt: "" }) === JSON.stringify({ ...previous, updatedAt: "" });
  if (check) {
    if (!same) {
      console.error("data/promo.json 이 시리즈 도감과 맞지 않습니다 — npm run promo-dex:sync 필요");
      process.exit(1);
    }
    return console.log(`프로모 도감 최신 (${next.total}장)`);
  }
  if (same) return console.log(`프로모 도감 변동 없음 (${next.total}장)`);
  next = { ...next, updatedAt: new Date().toISOString().slice(0, 10) };
  writeFileSync(OUTPUT, JSON.stringify(next));
  console.log(`프로모 도감 갱신: ${next.total}장`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
