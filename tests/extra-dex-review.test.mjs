import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { findUnreviewedFossilCards } from "../scripts/lib/extra-dex-guard.mjs";

const read = async (path) => JSON.parse(await readFile(new URL(path, import.meta.url), "utf8"));
const [series, fossil, status] = await Promise.all([
  read("../data/series.json"),
  read("../data/fossil.json"),
  read("../data/audits/extra-dex-review-status.json"),
]);

test("S·SV·MEGA 세트의 화석 이름 카드는 화석 도감에 있거나 제외 사유가 기록돼 있다", () => {
  const pending = new Set(status.knownPending.filter((item) => item.dex === "fossil").map((item) => `${item.set}|${item.cardNumber}`));
  const missing = findUnreviewedFossilCards(series, fossil).filter((card) => !pending.has(`${card.set}|${card.code.split("_")[1]}`));
  assert.deepEqual(missing, [], "새 시리즈의 화석 이름 카드를 화석 도감에 추가하거나 excluded 에 사유와 함께 기록하세요.");
});

test("판독 기록의 세트는 시리즈 도감에 실제로 있고 카드 수가 같다", () => {
  for (const [code, entry] of Object.entries(status.sets)) {
    const group = series.find((item) => item.code === code);
    assert.ok(group, `${code} 세트가 시리즈 도감에 없음`);
    assert.equal(group.cards.length, entry.cards);
  }
});
