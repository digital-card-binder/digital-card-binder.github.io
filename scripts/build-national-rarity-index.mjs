import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

/* 전국도감 희귀도 대표카드 인덱스.
   포켓몬(도감번호) → 희귀도 → {카드 수, 대표카드 1장} 을 미리 계산해 data/national-rarity-index.json 으로 만든다.
   입력은 읽기 전용(pokemon-search-index, rarity-map, series*.json)이고 기존 데이터는 바꾸지 않는다.
   대표카드 기본 규칙: 해당 희귀도 카드 중 가장 최근 발매 세트의 카드(같은 세트면 번호가 빠른 카드). */

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const checkOnly = process.argv.includes("--check");
const OUTPUT = path.join(root, "data/national-rarity-index.json");
const CARDS_OUTPUT = path.join(root, "data/national-cards.json");

const ORDER = [
  "C", "U", "R", "RR", "RRR", "TR", "ACE", "AR", "SR", "CHR", "CSR", "HR", "UR", "SSR", "SAR", "MUR", "PROMO",
];
const KNOWN = new Set([...ORDER, "S", "K", "PR", "PRSM", "BWR", "FUR", "AMR", "SH", "MA", "TD", "V", "ex", "LV.X"]);

const clean = (value) => String(value ?? "").trim();
const compact = (value) =>
  clean(value).toLocaleLowerCase("ko-KR").replace(/[\s·._()#\-]+/g, "");
const normSet = (value) => clean(value).toLowerCase().replace(/\+/g, "plus").replace(/\s+/g, "");

async function readJson(file) {
  return JSON.parse(await readFile(path.join(root, file), "utf8"));
}

function cardNumber(code) {
  const text = clean(code);
  const match = text.match(/_(\d+)\//) || text.match(/^(\d+)\//) || text.match(/_(\d+)$/);
  return match ? match[1].padStart(3, "0") : "";
}

function occurrences(haystack, needle) {
  const indexes = [];
  let start = 0;
  while (needle && start <= haystack.length - needle.length) {
    const index = haystack.indexOf(needle, start);
    if (index < 0) break;
    indexes.push(index);
    start = index + 1;
  }
  return indexes;
}

async function generate() {
  const [search, rarityMap, series, legacy, imageOverrides] = await Promise.all([
    readJson("data/pokemon-search-index.json"),
    readJson("data/rarity-map.json"),
    readJson("data/series.json"),
    readJson("data/series-legacy.json").catch(() => []),
    readJson("data/series-image-overrides.json").catch(() => ({ sets: {} })),
  ]);

  const release = new Map();
  for (const group of [...series, ...(Array.isArray(legacy) ? legacy : [])]) {
    release.set(normSet(group?.code), clean(group?.release));
  }
  const mapIndex = new Map(
    Object.entries(rarityMap.sets || {}).map(([code, cards]) => [normSet(code), cards]),
  );

  // 포켓몬 이름(긴 이름이 짧은 이름을 포함하는 경우를 구분하기 위해 길이순 사용)
  const pokedex = search.pokedex.map(([number, nameKo]) => ({
    number,
    name: compact(nameKo),
  }));
  const byName = new Map(pokedex.map((entry) => [entry.name, entry.number]));
  const longerThan = new Map(
    pokedex.map((entry) => [
      entry.number,
      pokedex.filter((other) => other.name.length > entry.name.length && other.name.includes(entry.name)).map((other) => other.name),
    ]),
  );

  /* 트레이너스·에너지 판별: 이름에 포켓몬 이름이 들어 있어도("이상해꽃 소울링크" 등) 포켓몬 카드가 아니다.
     - 이름에 "에너지"가 들어가면 제외
     - 번호가 있는 세트에서 마지막 "순수 포켓몬 이름" 카드보다 뒤, 정규 구간(총 장수) 안의 카드는 트레이너스 구간으로 보고 제외
     - 카드 데이터에 포켓몬 이름(pokemonName)이 따로 있으면 항상 포켓몬 카드로 본다. */
  const pureNames = new Set(pokedex.map((entry) => entry.name));
  function purePokemon(cardName) {
    let base = clean(cardName);
    for (let i = 0; i < 3; i += 1) {
      base = base.replace(/\s*(ex|EX|GX|V|VMAX|VSTAR|BREAK|V-UNION|LV\.X|◇|Δ)$/, "").trim();
    }
    base = base.replace(/^(M|메가|원시|알로라의?|가라르의?|히스이의?|팔데아의?)\s*/, "");
    return pureNames.has(compact(base));
  }
  function trainerCodes(cards) {
    const parsed = cards
      .map((entry) => {
        const match = clean(entry[0]).match(/_(\d+)\/(\d+)/);
        return match ? { code: entry[0], n: Number(match[1]), total: Number(match[2]), name: clean(entry[1]), hasPokemon: Boolean(clean(entry[2])) } : null;
      })
      .filter(Boolean);
    const out = new Set();
    for (const entry of cards) if (!clean(entry[2]) && clean(entry[1]).includes("에너지")) out.add(entry[0]);
    if (!parsed.length) return out;
    const total = parsed[0].total;
    const last = Math.max(0, ...parsed.filter((card) => card.n <= total && purePokemon(card.name)).map((card) => card.n));
    if (!last) return out;
    for (const card of parsed) {
      if (card.n > last && card.n <= total && !card.hasPokemon) out.add(card.code);
    }
    return out;
  }
  let excludedTrainerCards = 0;

  function pokemonOf(cardName, pokemonName) {
    const explicit = byName.get(compact(pokemonName));
    if (explicit) return [explicit];
    const haystack = compact(cardName);
    if (!haystack) return [];
    const hits = [];
    for (const entry of pokedex) {
      if (!entry.name || !haystack.includes(entry.name)) continue;
      const longer = longerThan.get(entry.number);
      const free = occurrences(haystack, entry.name).some((start) => {
        const end = start + entry.name.length;
        return !longer.some((name) =>
          occurrences(haystack, name).some((s) => s <= start && s + name.length >= end),
        );
      });
      if (free) hits.push(entry.number);
    }
    return hits;
  }

  const best = new Map(); // number → rarity → {count, rank, card}
  const allCards = new Map(); // number → [[rarity, setIdx, cardCode, image, name, rank]]
  const setTable = [];
  const setTableIndex = new Map();
  search.groups.forEach(([setCode, cardSetTitle, , , cards], groupIndex) => {
    const date = release.get(normSet(setCode)) || "";
    const trainers = trainerCodes(cards);
    for (const entry of cards) {
      const [code, name, pokemonName, searchImage, , , , , , rawRarity] = entry;
      // 시리즈 도감과 같은 검증된 한국 공식 이미지 우선(series-image-overrides.json)
      const overrides = imageOverrides?.sets?.[clean(setCode).toLowerCase()] || {};
      const image = clean(overrides[code] || overrides[clean(code).toLowerCase()]) || searchImage;
      const own = clean(rawRarity);
      const rarity = KNOWN.has(own)
        ? own
        : clean(mapIndex.get(normSet(setCode))?.[cardNumber(code)]);
      if (!KNOWN.has(rarity) || !image) continue;
      if (trainers.has(code)) {
        excludedTrainerCards += 1;
        continue;
      }
      const numbers = pokemonOf(name, pokemonName);
      for (const number of numbers) {
        if (!setTableIndex.has(setCode)) {
          setTableIndex.set(setCode, setTable.length);
          setTable.push([clean(setCode), clean(cardSetTitle)]);
        }
        const list = allCards.get(number) || [];
        allCards.set(number, list);
        list.push([rarity, setTableIndex.get(setCode), code, image, clean(name), date, groupIndex]);
        const perPokemon = best.get(number) || new Map();
        best.set(number, perPokemon);
        const slot = perPokemon.get(rarity) || { count: 0, rank: null, card: null };
        perPokemon.set(rarity, slot);
        slot.count += 1;
        // 최근 발매일 우선, 같은 발매일이면 나중 그룹 우선, 같은 그룹이면 번호가 빠른 카드 우선
        const rank = [date, groupIndex];
        const better =
          !slot.rank ||
          rank[0] > slot.rank[0] ||
          (rank[0] === slot.rank[0] && rank[1] > slot.rank[1]);
        if (better) {
          slot.rank = rank;
          slot.card = [clean(setCode), code, image, clean(name)];
        }
      }
    }
  });

  const pokemon = {};
  for (const { number } of pokedex) {
    const perPokemon = best.get(number);
    if (!perPokemon) continue;
    const row = {};
    for (const rarity of [...perPokemon.keys()].sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b))) {
      const slot = perPokemon.get(rarity);
      row[rarity] = [slot.count, ...slot.card];
    }
    pokemon[number] = row;
  }

  const cardsPayload = {};
  for (const { number } of pokedex) {
    const list = allCards.get(number);
    if (!list) continue;
    // 최근 발매 세트 → 희귀도 높은 순 → 카드 번호 순
    list.sort(
      (a, b) =>
        b[5].localeCompare(a[5]) ||
        b[6] - a[6] ||
        ORDER.indexOf(b[0]) - ORDER.indexOf(a[0]) ||
        String(a[2]).localeCompare(String(b[2])),
    );
    cardsPayload[number] = list.map(([rarity, setIdx, code, image, name]) => [rarity, setIdx, code, image, name]);
  }
  const cardsText = `${JSON.stringify({
    version: 1,
    imageBase: search.imageBase,
    note: "포켓몬 도감번호 → 전체 카드 [희귀도, 세트번호(sets), 카드코드, 이미지, 카드명]. 대표카드 직접 선택 화면에서만 불러온다.",
    sets: setTable,
    pokemon: cardsPayload,
  })}\n`;

  const indexText = `${JSON.stringify({
    version: 1,
    imageBase: search.imageBase,
    note: "포켓몬 도감번호 → 희귀도 → [카드 수, 세트코드, 카드코드, 이미지, 카드명]. 대표카드는 최근 발매 세트 우선.",
    rarities: ORDER,
    pokemon,
  })}\n`;
  return { indexText, cardsText };
}

const { indexText: expected, cardsText: expectedCards } = await generate();
let current = "";
let currentCards = "";
try {
  current = await readFile(OUTPUT, "utf8");
} catch {}
try {
  currentCards = await readFile(CARDS_OUTPUT, "utf8");
} catch {}

if (checkOnly) {
  if (current !== expected || currentCards !== expectedCards) {
    console.error("National rarity index is out of sync.");
    console.error("Run: npm run national-rarity:sync");
    process.exit(1);
  }
  const payload = JSON.parse(expected);
  console.log(`National rarity index is synchronized (${Object.keys(payload.pokemon).length} Pokémon).`);
} else if (current === expected && currentCards === expectedCards) {
  console.log("National rarity index already synchronized.");
} else {
  await writeFile(OUTPUT, expected);
  await writeFile(CARDS_OUTPUT, expectedCards);
  console.log("National rarity index synchronized.");
}
