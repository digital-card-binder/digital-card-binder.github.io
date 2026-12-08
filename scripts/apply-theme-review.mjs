// 세트 단위 12개 테마 검수 결과(JSON 스펙)를 테마 도감과 검수 현황에 반영한다.
// 사용: node scripts/apply-theme-review.mjs <spec.json>
// spec: { set, series, date, heldCards:[], note, rows:[[순번, 컬러분류, 컬러근거, [테마,분류,근거]...]] }
// 보류 카드가 남아 있으면 세트를 complete 로 바꾸지 않는다. 수집 상태·카드 마스터는 건드리지 않는다.
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const readJson = async (p) => JSON.parse(await readFile(path.isAbsolute(p) ? p : path.join(root, p), "utf8"));
const writeJson = (p, obj) => writeFile(path.join(root, p), JSON.stringify(obj, null, 2) + "\n");
const THEME_CODES = ["sleeping", "connected", "evolution", "night", "season", "color", "sunset", "reflections", "food", "street", "work", "cameo"];

const specPath = process.argv[2];
if (!specPath) throw new Error("spec 경로가 필요합니다");
const spec = await readJson(specPath);
const [series, themes, state] = await Promise.all([
  readJson("data/series.json"), readJson("data/art-themes.json"), readJson("data/audits/theme-series-review-status.json"),
]);
const master = series.find((g) => g.code === spec.set);
if (!master) throw new Error(`${spec.set} 마스터 없음`);
const groups = new Map(themes.groups.map((g) => [g.code, g]));
const setName = master.displayName || master.title;
const total = master.cards.length;
const width = Math.max(3, String(total).length);
const printed = (c, order) => (String(c.code).match(/_(\d+)\/(\S+)/) ? `${String(order).padStart(3, "0")}/${String(c.code).match(/\/(\S+)$/)[1]}` : String(order).padStart(3, "0"));

// 같은 (카드, 테마) 항목이 이미 있으면 건드리지 않고 건너뛴다(기존 검수 보존).
const keyOf = (g, c) => `${g}|${String(c).toUpperCase()}`;
const existing = new Set(themes.groups.flatMap((g) => g.cards.filter((c) => String(c.set).toLowerCase() === spec.set.toLowerCase()).map((c) => keyOf(g.code, c.code))));

const cards = []; let slots = 0;
for (const [order, colorCat, colorEv, ...extras] of spec.rows) {
  const m = master.cards[order - 1];
  if (!m) throw new Error(`${spec.set} ${order}번 카드 없음`);
  const code = `${spec.set.toUpperCase()}_${String(order).padStart(3, "0")}`;
  const used = [];
  for (const [theme, category, evidence] of [["color", colorCat, colorEv], ...extras]) {
    const group = groups.get(theme);
    if (!group) throw new Error(`없는 테마 ${theme}`);
    if (existing.has(keyOf(theme, code))) continue;
    group.cards.push({ code, name: m.name, series: spec.series, set: spec.set, setName, cardNumber: printed(m, order), rarity: "", category,
      evidence: `한국판 카드 이미지를 직접 시각 검수. ${evidence} 12개 테마 확인.`, image: m.image });
    used.push({ theme, category, evidence }); slots += 1;
  }
  cards.push({ set: spec.set, code, canonicalOrder: order, name: m.name, image: m.image, themes: used });
}
const held = spec.heldCards || [];
const reviewedCodes = new Set(themes.groups.find((g) => g.code === "color").cards.filter((c) => String(c.set).toLowerCase() === spec.set.toLowerCase()).map((c) => String(c.code).toUpperCase()));
const reviewedTotal = reviewedCodes.size;
const complete = held.length === 0 && reviewedTotal === total;
const prev = state.reviews[spec.set] || {};
state.reviews[spec.set] = {
  ...prev,
  status: complete ? "complete" : (prev.status || "in_progress"),
  reviewedAt: spec.date,
  reviewedCardCount: reviewedTotal,
  reviewedThemes: THEME_CODES,
  newlyAddedThemeSlotCount: slots,
  newlyAddedCards: cards.map((c) => c.code),
  existingSkippedCards: [],
  heldCards: held,
  reviewEvidence: `data/audits/theme-${spec.set.toLowerCase()}-review-${spec.date.replaceAll("-", "")}.json`,
  note: `${prev.note ? prev.note + " | " : ""}${spec.date} ${spec.note || `한국판 카드 이미지 ${cards.length}장을 12개 테마 기준으로 직접 시각 검수해 ${slots}칸 반영.`}`,
};
if (complete) delete state.catalogOnlyPending?.[spec.set];
themes.updatedAt = spec.date; state.updatedAt = spec.date;
await Promise.all([
  writeJson("data/art-themes.json", themes),
  writeJson("data/audits/theme-series-review-status.json", state),
  writeJson(state.reviews[spec.set].reviewEvidence, { schemaVersion: 1, recordedAt: spec.date, task: `${spec.set} 12개 테마 검수`,
    method: "한국판 카드 이미지 직접 시각 검수. 확실한 장면만 수록(불확실하면 컬러 외 테마 제외).", themesChecked: THEME_CODES, heldCards: held, cards }),
]);
console.log("반영 완료", { set: spec.set, cards: cards.length, slots, reviewedTotal, total, complete });
