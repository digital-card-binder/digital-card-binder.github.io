// 레어리티 도감(AR) 자동 반영용 공통 로직. 기존 ar.json / ar-supplement.json 은 읽기만 하고 수정하지 않는다.
export const AR_RARITIES = new Set(["AR", "SAR", "SR", "CHR", "CSR", "UR", "HR", "SSR", "MUR"]);

export const normCode = (code) => String(code || "").toLowerCase().replace(/\+/g, "plus");

export function parseCardCode(code) {
  const match = String(code || "").match(/_(\d+)\/(\d+)/);
  return match ? { number: Number(match[1]), denominator: match[2], pad: match[1].padStart(3, "0") } : null;
}

export function buildRarityIndex(rarityMap) {
  const index = new Map();
  for (const [setCode, cards] of Object.entries(rarityMap?.sets || {})) index.set(normCode(setCode), cards);
  return index;
}

export function arHaveIndex(...groupLists) {
  const have = new Map();
  for (const groups of groupLists) {
    for (const group of groups || []) {
      const key = normCode(group.code);
      const set = have.get(key) || new Set();
      for (const card of group.cards || []) {
        const parsed = parseCardCode(card.code);
        if (parsed) set.add(parsed.pad);
      }
      have.set(key, set);
    }
  }
  return have;
}

// 시리즈 도감 카드 중 AR 대상 희귀도인데 레어리티 도감에 아직 없는 카드를 세트별로 반환
export function findMissingArCards(series, rarityMap, arGroups, supplementGroups) {
  const index = buildRarityIndex(rarityMap);
  const have = arHaveIndex(arGroups, supplementGroups);
  const out = [];
  for (const group of series) {
    const rarities = index.get(normCode(group.code));
    if (!rarities) continue;
    const owned = have.get(normCode(group.code)) || new Set();
    const cards = [];
    for (const card of group.cards || []) {
      const parsed = parseCardCode(card.code);
      if (!parsed) continue;
      const rarity = rarities[parsed.pad];
      if (AR_RARITIES.has(rarity) && !owned.has(parsed.pad)) cards.push({ card, parsed, rarity });
    }
    if (cards.length) out.push({ group, cards });
  }
  return out;
}

// 희귀도를 알 수 없는 카드: 세트 정보가 없거나, 인쇄 번호가 세트 총 장수를 넘는 시크릿 구간인데 희귀도 값이 없는 카드
export function findUnknownRarity(series, rarityMap, codes) {
  const index = buildRarityIndex(rarityMap);
  const wanted = codes ? new Set([...codes].map(normCode)) : null;
  const out = [];
  for (const group of series) {
    if (wanted && !wanted.has(normCode(group.code))) continue;
    if (/^(.*-)?p$|^(s|m|sv|sm)-p$|promo/i.test(group.code)) continue;
    const rarities = index.get(normCode(group.code));
    const unknown = [];
    for (const card of group.cards || []) {
      const parsed = parseCardCode(card.code);
      if (!parsed) continue;
      const secretZone = parsed.number > Number(parsed.denominator);
      const known = rarities?.[parsed.pad];
      if (!known && (!rarities || secretZone) && !card.rarity) unknown.push(card.code);
    }
    if (unknown.length) out.push({ code: group.code, noSetData: !rarities, unknown });
  }
  return out;
}
