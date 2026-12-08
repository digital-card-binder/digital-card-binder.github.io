// SGI 하이클래스 덱 「인텔리레온 VMAX」 12개 테마 검수 결과 반영.
// 한국판 카드 이미지 23장을 직접 시각 검수(SGI_023은 인쇄번호 보류 정책에 따라 제외).
// 세트는 complete 로 바꾸지 않는다(보류 카드가 남아 있음). 수집 상태·카드 마스터는 건드리지 않는다.
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const readJson = async (p) => JSON.parse(await readFile(path.join(root, p), "utf8"));
const writeJson = (p, obj) => writeFile(path.join(root, p), JSON.stringify(obj, null, 2) + "\n");
const DATE = "2026-12-08";
const THEME_CODES = ["sleeping", "connected", "evolution", "night", "season", "color", "sunset", "reflections", "food", "street", "work", "cameo"];

// [순번, color 분류, color 근거, [추가 테마 [theme, 분류, 근거]]...]
const REVIEW = [
  [1, "파랑 · 청록 · 흰색", "파란 파도 속 라프라스.", ["season", "바다 · 파도", "바다 위 파도가 치는 장면."]],
  [2, "청록 · 갈색 · 흰색", "연한 청록 물가의 총어.", ["season", "연못 · 물가", "물 위에 떠 있는 총어와 수면 풍경."]],
  [3, "빨강 · 초록 · 파랑", "붉은 대포무노와 초록 산호·수초.", ["season", "바닷속 · 산호", "산호와 수초가 있는 물속 풍경."]],
  [4, "파랑 · 초록 · 흰색", "푸른 물보라 속 배쓰나이.", ["season", "물가 · 물보라", "물보라가 이는 물가 풍경."]],
  [5, "파랑 · 청록 · 흰색", "푸른 물살을 가르는 인텔리레온 V."],
  [6, "파랑 · 남색 · 보라", "남색 바탕 위 푸른 인텔리레온 VMAX."],
  [7, "검정 · 보라 · 청록", "어두운 보라·청록 크로뱃 V.", ["night", "밤 · 달", "배경에 달이 보이는 어두운 밤 장면."]],
  [8, "노랑 · 초록 · 흰색", "노랑·갈색 이어롤과 초록 배경.", ["season", "초원 · 숲", "풀과 나무가 보이는 야외 풍경."]],
  [9, "주황 · 노랑 · 흰색", "주황·갈색 이어롭과 밝은 배경."],
  [10, "하늘색 · 흰색 · 빨강", "푸른 하늘을 나는 루차불.", ["season", "하늘 · 구름", "구름이 보이는 푸른 하늘 장면."]],
  [11, "노랑 · 초록 · 검정", "번개·풀 에너지 두 개가 놓인 장면."],
  [12, "무지개 · 흰색 · 검정", "무지갯빛 홀로 바탕 위 진화향로."],
  [13, "파랑 · 노랑 · 무지개", "파랑·노랑 퀵볼과 무지갯빛 줄무늬."],
  [14, "파랑 · 초록 · 회색", "파란 포켓기어와 초록 줄무늬 배경."],
  [15, "빨강 · 은색 · 노랑", "빨강·흰 볼과 은색 기계, 노란 줄무늬."],
  [16, "분홍 · 검정 · 초록", "검정·분홍 옷차림의 마리."],
  [17, "초록 · 베이지 · 파랑", "베이지 탐험복 인물과 초록·파랑 배경."],
  [18, "파랑 · 주황 · 흰색", "주황 머리와 흰 가운 인물, 푸른 건물 배경."],
  [19, "빨강 · 검정 · 주황", "붉은 머리 인물과 어두운 실내."],
  [20, "하늘색 · 흰색 · 노랑", "푸른 하늘과 구름, 노란 머리 인물.", ["season", "하늘 · 구름", "구름이 흩어진 푸른 하늘 장면."]],
  [21, "청록 · 분홍 · 갈색", "청록 하늘 아래 연격 탑."],
  [22, "파랑 · 노랑 · 흰색", "물보라 속 파랑 연격 에너지."],
  [24, "파랑 · 검정 · 흰색", "푸른 물빛 바탕의 물 에너지 마크."],
];

const [series, themes, state] = await Promise.all([
  readJson("data/series.json"),
  readJson("data/art-themes.json"),
  readJson("data/audits/theme-series-review-status.json"),
]);
const master = series.find((g) => g.code === "SGI");
if (!master || master.cards.length !== 24) throw new Error("SGI 마스터 24장이 아닙니다");
const groups = new Map(themes.groups.map((g) => [g.code, g]));
const setName = master.displayName || master.title;

const already = themes.groups.flatMap((g) => g.cards).filter((c) => c.set === "SGI");
if (already.length) {
  console.log("이미 SGI 테마 항목이 있어 변경 없이 종료합니다:", already.length);
  process.exit(0);
}

const cards = [];
let slots = 0;
for (const [order, colorCat, colorEv, ...extras] of REVIEW) {
  const m = master.cards[order - 1];
  const num = String(order).padStart(3, "0");
  const code = `SGI_${num}`;
  const entries = [["color", colorCat, colorEv], ...extras];
  const used = [];
  for (const [theme, category, evidence] of entries) {
    const group = groups.get(theme);
    if (!group) throw new Error(`없는 테마 ${theme}`);
    group.cards.push({
      code, name: m.name, series: "S", set: "SGI", setName,
      cardNumber: `${num}/022`, rarity: "", category,
      evidence: `한국판 카드 이미지를 직접 시각 검수. ${evidence} 12개 테마 확인.`,
      image: m.image,
    });
    used.push({ theme, category, evidence });
    slots += 1;
  }
  cards.push({ set: "SGI", code, canonicalOrder: order, name: m.name, cardNumber: `${num}/022`, image: m.image, themes: used });
}

const review = state.reviews.SGI;
state.reviews.SGI = {
  ...review,
  reviewedAt: DATE,
  reviewedCardCount: cards.length,
  reviewedThemes: THEME_CODES,
  newlyAddedThemeSlotCount: slots,
  newlyAddedCards: cards.map((c) => c.code),
  existingSkippedCards: [],
  heldCards: ["SGI_023"],
  reviewEvidence: "data/audits/theme-sgi-review-20261208.json",
  note: `${review.note} | ${DATE} 한국판 카드 이미지 23장(SGI_023 제외)을 12개 테마 기준으로 직접 시각 검수해 테마 도감에 ${slots}칸 반영. SGI_023은 인쇄번호 보류 정책에 따라 제외했으므로 complete 로 표시하지 않음.`,
};
themes.updatedAt = DATE;
state.updatedAt = DATE;
await Promise.all([
  writeJson("data/art-themes.json", themes),
  writeJson("data/audits/theme-series-review-status.json", state),
  writeJson("data/audits/theme-sgi-review-20261208.json", {
    schemaVersion: 1, recordedAt: DATE, task: "SGI 12개 테마 검수", method: "한국판 카드 이미지 직접 시각 검수. 확실한 장면만 수록(불확실하면 컬러 외 테마 제외).",
    themesChecked: THEME_CODES, heldCards: ["SGI_023"], cards,
  }),
]);
console.log("반영 완료", { cards: cards.length, slots });
