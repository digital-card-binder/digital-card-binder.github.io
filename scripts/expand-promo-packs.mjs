#!/usr/bin/env node
// 프로모팩 페이지(data/promo-packs.json)에 공식 사이트의 수록 팩 정보를 반영한다.
// 입력: data/audits/promo-pack-membership-20261205.tsv, ...-smp-20261205.tsv, data/promo.json
// - 기존 팩/단일 카드 항목의 id와 소유 데이터 키는 바꾸지 않는다.
// - 이미지는 넣지 않는다(외부 이미지 직접 호출 금지 정책). 팩 이미지는 비워 두면 "팩 이미지 준비 중"으로 표시된다.
// - 여러 번 실행해도 같은 결과가 나온다(멱등).
import { readFileSync, writeFileSync } from "node:fs";

const ROOT = new URL("../", import.meta.url);
const read = (p) => readFileSync(new URL(p, ROOT), "utf8");
const UPDATED_AT = "2026-12-05";

const SET_INFO = {
  "S-P": { era: "S", slug: "s", detail: (n) => `https://pokemoncard.co.kr/cards/detail/SP${String(n).padStart(9, "0")}` },
  "SV-P": { era: "SV", slug: "sv", detail: (n) => `https://pokemoncard.co.kr/cards/detail/SVP${String(n).padStart(9, "0")}` },
  "M-P": { era: "M", slug: "m", detail: (n) => `https://pokemoncard.co.kr/cards/detail/MP${String(n).padStart(9, "0")}` },
  "SMP": { era: "OTHER", slug: "other", detail: () => "" }
};

const norm = (s) => String(s || "").replace(/[^0-9A-Za-z가-힣]/g, "").toLowerCase();
const num3 = (n) => String(n).padStart(3, "0");

function parseTsv(path) {
  const rows = [];
  for (const line of read(path).split("\n")) {
    if (!line || line.startsWith("#")) continue;
    const [set, from, to, pack = "", extra = ""] = line.split("\t");
    rows.push({ set, from: from ? Number(from) : null, to: to ? Number(to) : null, pack: pack.trim(), extra: Number(extra) || 0 });
  }
  return rows;
}

// 팩 이름 정리: "A + B"는 A가 수록 팩, B는 부가 표기
function mainPack(name) {
  return name.split(" + ")[0].replace(/\s+/g, " ").trim();
}

function displayName(name) {
  return name.replace(/^썬&문 프로모 카드 /, "썬&문 프로모 · ").replace(/\s+/g, " ").trim();
}

function typeOf(name) {
  if (/프로모\s*카드\s*팩\s*제\d+탄|프로모팩\s*제?\d+탄|프로모\s*팩\s*제\d+탄|무한존 프로모션팩/.test(name)) return "regular";
  if (/캠페인|챌린지|피카피카/.test(name)) return /기프트/.test(name) ? "gift" : "campaign";
  if (/극장|관람객|메가볼티지/.test(name)) return "movie";
  if (/구입\s*특전|구매\s*특전|구입특전|증정|선물/.test(name) && !/코리안리그|선발전/.test(name)) return "purchase";
  if (/코리안리그|실드전|참가상|입상|우승|준우승|4강|선발전|토너먼트|미니리그|스탬프|랠리|쟁탈전|대항전|Pokémon Town|페스타|Let's Play|완주상|TOP32|3승상|BP경품/.test(name)) return "event";
  if (/세트|박스|BOX|부록|홀더|앨범|Present Box|점보|덱|팩/.test(name)) return "bundle";
  return "other";
}

// 같은 세트의 단일 카드 중 앞뒤 번호 연도가 같을 때만 연도를 추정한다(번호는 발매 순서).
function neighborYear(set, first) {
  if (first == null) return null;
  const singles = data.cards
    .filter((c) => c.cardNumber.endsWith(`/${set}`) && Number.isInteger(c.year))
    .map((c) => ({ n: Number.parseInt(c.cardNumber, 10), year: c.year }))
    .filter((c) => c.n < 500);
  const before = singles.filter((c) => c.n < first).sort((a, b) => b.n - a.n)[0];
  const after = singles.filter((c) => c.n > first).sort((a, b) => a.n - b.n)[0];
  return before && after && before.year === after.year ? before.year : null;
}

function yearOf(name, fallback) {
  const m = name.match(/(20\d{2})/);
  if (m) return Number(m[1]);
  return fallback ?? null;
}

const promoDex = JSON.parse(read("data/promo.json"));
const cardName = new Map();
for (const g of promoDex.groups) {
  for (const c of g.cards) cardName.set(`${c.cardNumber}/${g.set}`, c.name);
}

const dataPath = "data/promo-packs.json";
const data = JSON.parse(read(dataPath));
const existingById = new Map([...data.packs, ...data.cards].map((x) => [x.id, x]));
const singleKeys = new Set(data.cards.map((c) => c.cardNumber));
const packByNorm = new Map(data.packs.map((p) => [norm(p.name), p]));

// 그룹 구성
const groups = new Map(); // key: set|pack
for (const row of [...parseTsv("data/audits/promo-pack-membership-20261205.tsv"), ...parseTsv("data/audits/promo-pack-membership-smp-20261205.tsv")]) {
  if (!row.pack) continue;
  const pack = mainPack(row.pack);
  const key = `${row.set}|${norm(pack)}`;
  if (!groups.has(key)) groups.set(key, { set: row.set, pack, cards: [], extra: 0 });
  const g = groups.get(key);
  g.extra += row.extra;
  if (row.from != null) for (let n = row.from; n <= row.to; n += 1) if (!g.cards.includes(n)) g.cards.push(n);
}

const usedIds = new Set(existingById.keys());
let added = 0;
let enriched = 0;
const skippedAllSingles = [];

function contentsText(set, cards, extra = 0) {
  const items = cards.map((n) => {
    const name = cardName.get(`${num3(n)}/${set}`);
    return name ? `${num3(n)} ${name}` : num3(n);
  });
  if (!cards.length && extra) return `수록 카드 ${extra}장 (카드에 번호가 인쇄되지 않은 카드)`;
  if (extra) items.push(`번호 없는 카드 ${extra}장`);
  return `수록 카드 ${cards.length + extra}장${items.length ? `: ${items.join(", ")}` : ""}`;
}

function keywordsFor(set, pack, cards) {
  const kw = [];
  const push = (v) => { if (v && !kw.includes(v) && kw.length < 30) kw.push(v); };
  for (const n of cards) {
    push(`${num3(n)}/${set}`);
    push(cardName.get(`${num3(n)}/${set}`));
  }
  push(pack);
  return kw;
}

function mergeKeywords(existing, extra) {
  const out = [...(existing || [])];
  for (const v of extra) if (!out.includes(v) && out.length < 30) out.push(v);
  return out;
}

for (const g of [...groups.values()].sort((a, b) => a.set.localeCompare(b.set) || (a.cards[0] ?? 9999) - (b.cards[0] ?? 9999))) {
  const info = SET_INFO[g.set];
  g.cards.sort((a, b) => a - b);
  const exist = packByNorm.get(norm(g.pack)) || packByNorm.get(norm(displayName(g.pack)));

  if (exist) {
    // 기존 팩: 수록 카드 정보를 설명/검색어에 추가
    if (g.cards.length || g.extra) {
      const text = contentsText(g.set, g.cards, g.extra);
      const base = (exist.description || "").replace(/\s*수록 카드 \d+장.*$/, "").replace(/^공식 제품 목록에 있는 프로모 항목입니다\. 수록 카드는 확인되는 대로 추가됩니다\.$/, "").trim();
      const merged = `${base} ${text}`.trim();
      exist.description = merged.length <= 300 ? merged : `${base} 수록 카드 ${g.cards.length + g.extra}장`.trim().slice(0, 300);
      exist.keywords = mergeKeywords(exist.keywords, keywordsFor(g.set, "", g.cards));
      enriched += 1;
    }
    continue;
  }

  // 단일 카드로 이미 모두 등록된 경우(구입 특전 등)는 중복 항목을 만들지 않는다.
  if (g.cards.length && !g.extra && g.cards.every((n) => singleKeys.has(`${num3(n)}/${g.set}`))) {
    skippedAllSingles.push(`${g.set} ${g.pack}`);
    continue;
  }

  const first = g.cards[0];
  let id;
  let volume = 0;
  const m = g.pack.match(/제?(\d+)탄/);
  const type = typeOf(g.pack);
  if (type === "regular" && m && /MEGA 프로모 카드 팩/.test(g.pack)) {
    volume = Number(m[1]);
    id = `promo-m-${String(volume).padStart(2, "0")}`;
  } else if (type === "regular" && m && /썬&문|프로모 팩 제3탄/.test(g.pack)) {
    volume = Number(m[1]);
    id = `promo-other-sm-${String(volume).padStart(2, "0")}`;
  } else if (first != null) {
    id = `promo-${info.slug}-g${String(first).padStart(3, "0")}`;
  } else {
    let h = 0;
    for (const ch of norm(g.pack)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    id = `promo-${info.slug}-n${h.toString(36)}`;
  }
  if (usedIds.has(id)) id = `${id}-b`;
  if (usedIds.has(id)) continue;
  usedIds.add(id);

  const name = displayName(g.pack);
  const entry = {
    id,
    name,
    era: info.era,
    year: yearOf(g.pack, neighborYear(g.set, first)),
    type,
    volume,
    image: "",
    description: g.cards.length || g.extra
      ? `${contentsText(g.set, g.cards, g.extra)}`.slice(0, 300)
      : "공식 제품 목록에 있는 프로모 항목입니다. 수록 카드는 확인되는 대로 추가됩니다.",
    keywords: keywordsFor(g.set, g.pack, g.cards),
    source: first != null ? info.detail(first) : ""
  };
  if (g.set === "SMP") entry.keywords = mergeKeywords(entry.keywords, ["썬문", "SM-P", "썬&문"]);
  data.packs.push(entry);
  added += 1;
}

// 연도 보정: 같은 등급의 기존 단일 카드 연도가 있으면 사용
data.packs.sort((a, b) => 0); // 기존 순서 유지
data.metadata = {
  ...data.metadata,
  version: 3,
  updatedAt: UPDATED_AT,
  note: "검색·개인 컬렉션 등록용 목록입니다. 정규 프로모팩, 미개봉 배포팩, 영화 특전팩, 행사·대회·구매 특전 팩과 팩 밖에서 배포된 단일 프로모 카드를 함께 수록합니다. 수록 카드는 공식 사이트의 수록 팩 표기를 따릅니다."
};

writeFileSync(new URL(dataPath, ROOT), `${JSON.stringify(data, null, 2)}\n`);
console.log(JSON.stringify({ added, enriched, totalPacks: data.packs.length, skippedAllSingles }, null, 1));
