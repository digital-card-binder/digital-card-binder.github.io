// 화석 도감 자동 검사: S·SV·MEGA 세트에서 화석 포켓몬·화석 아이템 이름이 붙은 카드가
// 화석 도감(data/fossil.json)에 들어 있거나 제외 사유와 함께 기록돼 있는지 확인한다.
// 일러스트 속 화석과 트레이너×포켓몬 도감은 이미지를 직접 봐야 하므로 새 시리즈를 추가할 때 사람이 판독하고
// data/audits/extra-dex-review-status.json 에 결과를 남긴다(이 파일에 없는 새 세트는 일일 리포트에 판독 대기로 표시).
const SUFFIX = /\s*(ex|EX|GX|VMAX|VSTAR|V-UNION|V|BREAK)$/;
const REGION = /^(히스이|알로라|가라르|팔데아|메가)\s*/;

export const baseName = (name) => String(name || "").replace(SUFFIX, "").replace(REGION, "").trim();
const numberOf = (code) => String(code).split("_").slice(1).join("_").toLowerCase();

export function fossilNameSets(fossil) {
  const pokemon = new Set();
  const items = new Set();
  for (const group of fossil.groups) {
    for (const card of group.cards) {
      if (card.category === "화석 포켓몬") pokemon.add(baseName(card.name));
      else if (card.category === "화석 아이템") items.add(card.name);
    }
  }
  return { pokemon, items };
}

export function findUnreviewedFossilCards(series, fossil) {
  const { pokemon, items } = fossilNameSets(fossil);
  const known = new Set();
  for (const group of fossil.groups) for (const card of group.cards) known.add(`${card.set.toLowerCase()}|${card.cardNumber.toLowerCase()}`);
  for (const card of fossil.excluded || []) known.add(`${card.set.toLowerCase()}|${card.cardNumber.toLowerCase()}`);
  const missing = [];
  for (const group of series) {
    if (!["S", "SV", "M"].includes(group.era)) continue;
    for (const card of group.cards) {
      const hit = pokemon.has(baseName(card.name)) || items.has(card.name);
      if (!hit) continue;
      if (!known.has(`${group.code.toLowerCase()}|${numberOf(card.code)}`)) missing.push({ set: group.code, code: card.code, name: card.name });
    }
  }
  return missing;
}
