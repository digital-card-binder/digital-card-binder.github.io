// MEGA 스타터 세트 ex 3종(MEE·MEM·MEZ) 12개 테마 전수검수 결과를 테마 도감과 검수 현황에 반영한다.
// 근거: data/audits/theme-mega-starter-mee-mem-mez-review.json (실물 이미지 직접 시각 검수 기록)
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const readJson = async (p) => JSON.parse(await readFile(path.join(root, p), "utf8"));
const writeJson = (p, obj) => writeFile(path.join(root, p), JSON.stringify(obj, null, 2) + "\n");

const [batch, legacy, themes, state] = await Promise.all([
  readJson("data/audits/theme-mega-starter-mee-mem-mez-review.json"),
  readJson("data/series-legacy.json"),
  readJson("data/art-themes.json"),
  readJson("data/audits/theme-series-review-status.json"),
]);

const THEME_CODES = ["sleeping", "connected", "evolution", "night", "season", "color", "sunset", "reflections", "food", "street", "work", "cameo"];
const groups = new Map(themes.groups.map((g) => [g.code, g]));
const setNames = { MEE: "MEGA 스타터 세트 ex 「이브이 ex」", MEM: "MEGA 스타터 세트 ex 「나오하&마스카나 ex」", MEZ: "MEGA 스타터 세트 ex 「조로아&조로아크 ex」" };
const cardTotals = { MEE: 19, MEM: 17, MEZ: 19 };

const already = batch.cards.filter((c) => c.themes.some((t) => groups.get(t.theme)?.cards.some((x) => x.code === c.code)));
if (already.length) {
  console.log("이미 반영된 카드가 있어 변경 없이 종료합니다: " + already.map((c) => c.code).join(", "));
  process.exit(0);
}

const added = {};
for (const setCode of Object.keys(setNames)) {
  const master = legacy.find((g) => g.code === setCode);
  const cards = batch.cards.filter((c) => c.set === setCode);
  if (!master || master.cards.length !== cards.length) throw new Error(`${setCode} 카드 수 불일치`);
  const slots = { count: 0, cards: [] };
  for (const card of cards) {
    const m = master.cards[card.canonicalOrder - 1];
    if (!m || m.name !== card.name || m.image !== card.image) throw new Error(`마스터 불일치: ${card.code}`);
    slots.cards.push(card.code);
    for (const t of card.themes) {
      const group = groups.get(t.theme);
      if (!group) throw new Error(`없는 테마: ${t.theme}`);
      group.cards.push({
        code: card.code,
        name: card.name,
        series: "M",
        set: setCode,
        setName: setNames[setCode],
        cardNumber: `${String(card.canonicalOrder).padStart(3, "0")}/${String(cardTotals[setCode]).padStart(3, "0")}`,
        rarity: "",
        category: t.category,
        evidence: `한국판 자체 보관 원본 이미지를 직접 시각 검수. ${t.evidence} 12개 테마 확인.`,
        image: card.image,
      });
      slots.count += 1;
    }
  }
  added[setCode] = slots;
  state.reviews[setCode] = {
    status: "complete",
    reviewedAt: batch.recordedAt,
    note: `${setCode} 전체 ${cards.length}장을 한국판 자체 보관 원본 이미지 기준으로 12개 테마 전수검수 완료. 근거 ${"data/audits/theme-mega-starter-mee-mem-mez-review.json"}.`,
    reviewedCardCount: cards.length,
    reviewedThemes: THEME_CODES,
    newlyAddedThemeSlotCount: slots.count,
    newlyAddedCards: slots.cards.filter((code) => batch.cards.find((c) => c.code === code).themes.length),
    existingSkippedCards: [],
    heldCards: [],
  };
  delete state.catalogOnlyPending?.[setCode];
}

themes.updatedAt = batch.recordedAt;
state.updatedAt = batch.recordedAt;
await Promise.all([writeJson("data/art-themes.json", themes), writeJson("data/audits/theme-series-review-status.json", state)]);
console.log("반영 완료:", Object.fromEntries(Object.entries(added).map(([k, v]) => [k, v.count])));
