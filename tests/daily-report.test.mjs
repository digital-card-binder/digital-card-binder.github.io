import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { diffSeries, kstDate, renderReport, summarizeFailures, summarizeThemes } from "../scripts/daily-report.mjs";

const run = (name, conclusion, at, url = `https://x/${name}/${at}`) => ({ name, conclusion, status: "completed", created_at: at, html_url: url });
const pages = [{ path: "/", ok: true, status: 200, ms: 120 }];

test("quiet day reports 이상 없음 and mentions the owner", () => {
  const report = renderReport({ date: "2026-12-02", pages, watch: { status: "clear" }, series: { added: [], grown: [] }, totals: [], failures: { unresolved: [], recovered: [] }, commits: [] });
  assert.match(report.title, /^\[일일 리포트\] 2026-12-02 · 이상 없음$/);
  assert.match(report.body, /@Youngdeukseo/);
  assert.equal(report.attention.length, 0);
});

test("new series, unresolved failure and broken page are flagged", () => {
  const failures = summarizeFailures([run("Watch official card updates", "failure", "2026-12-02T01:00:00Z"), run("Verify", "failure", "2026-12-02T02:00:00Z"), run("Verify", "success", "2026-12-02T03:00:00Z")]);
  assert.equal(failures.unresolved.length, 1);
  assert.equal(failures.recovered.length, 1);
  const report = renderReport({ date: "2026-12-02", pages: [{ path: "/series.html", ok: false, status: 503, ms: 9 }], watch: { status: "attention", detectedProducts: ["새 확장팩 「테스트」"] }, series: diffSeries([{ code: "a", cards: [1] }], [{ code: "a", cards: [1, 2] }, { code: "b", cards: [1, 2, 3] }]), totals: [{ label: "시리즈 도감", now: 10, delta: 3 }], failures, commits: ["x"] });
  assert.match(report.title, /주의 4건/);
  assert.match(report.body, /새로 추가된 시리즈: b\(3장\)/);
  assert.match(report.body, /카드가 늘어난 시리즈: a \+1/);
  assert.match(report.body, /\*\*실패 중\*\* Watch official card updates/);
  assert.match(report.body, /복구됨 Verify/);
});

test("KST date rolls over at 15:00 UTC", () => {
  assert.equal(kstDate(new Date("2026-12-02T14:59:00Z")), "2026-12-02");
  assert.equal(kstDate(new Date("2026-12-02T15:00:00Z")), "2026-12-03");
});

test("workflow runs around 07:00 KST with issue + read-only permissions", () => {
  const yml = readFileSync(new URL("../.github/workflows/daily-report.yml", import.meta.url), "utf8");
  // 정시 지연에 대비해 07:00(KST) 전후 여러 시각을 두고, 같은 날 리포트는 한 번만 올린다.
  assert.match(yml, /cron: "47 21 \* \* \*"/);
  assert.match(yml, /cron: "17 22 \* \* \*"/);
  assert.match(yml, /cron: "47 22 \* \* \*"/);
  assert.match(yml, /cron: "47 23 \* \* \*"/);
  assert.match(yml, /Skip if today's report already exists/);
  assert.match(yml, /issues: write/);
  assert.doesNotMatch(yml, /contents: write/);
  assert.match(yml, /fetch-depth: 0/);
});

test("theme review status lists pending sets and flags a failing gate", () => {
  const coverage = { summary: { masterSetCount: 10, strictCompleteSetCount: 4, baselineRemainingSetCount: 5 }, incrementalGate: { status: "fail", incrementalIncompleteSetCodes: ["MEZ"] }, nextQueue: [{ code: "MEZ", name: "테스트", cardCount: 21, status: "unregistered" }], sets: [{ code: "s1W" }] };
  const themes = summarizeThemes(coverage);
  const report = renderReport({ date: "2026-12-02", pages, watch: { status: "clear" }, series: { added: [{ code: "NEW1", cards: 3 }], grown: [] }, themes, failures: { unresolved: [], recovered: [] }, commits: [] });
  assert.match(report.body, /## 2\. 테마 도감 검수 현황/);
  assert.match(report.body, /검수 대기 MEZ 테스트/);
  assert.match(report.body, /테마 검수 전: NEW1/);
  assert.match(report.title, /주의 1건/);
});

test("site sync workflow regenerates everything through site:prepare", () => {
  const yml = readFileSync(new URL("../.github/workflows/sync-site-versions.yml", import.meta.url), "utf8");
  assert.match(yml, /npm run site:prepare/);
  assert.match(yml, /build-art-themes-lite\.mjs/);
  assert.match(yml, /build-catalog-lite\.mjs/);
});

test("new cards are listed for fossil/trainer review and unknown rarity is flagged", () => {
  const series = diffSeries([{ code: "a", cards: [{ code: "a_001/010", name: "기존" }] }], [{ code: "a", cards: [{ code: "a_001/010", name: "기존" }, { code: "a_011/010", name: "새 카드" }] }, { code: "b", cards: [{ code: "b_001/001", name: "신규" }] }]);
  assert.deepEqual(series.newCards.map((c) => c.code), ["a_011/010", "b_001/001"]);
  const report = renderReport({ date: "2026-12-02", pages, watch: { status: "clear" }, series, totals: [], failures: { unresolved: [], recovered: [] }, commits: [], rarity: [{ code: "a", noSetData: false, unknown: ["a_011/010"] }] });
  assert.match(report.body, /## 3\. 판독 대기/);
  assert.match(report.body, /a: 새 카드/);
  assert.match(report.body, /\*\*희귀도 미확인\*\* a: 1장/);
  assert.match(report.title, /주의 2건/);
  const quiet = renderReport({ date: "2026-12-02", pages, watch: { status: "clear" }, series: { added: [], grown: [], newCards: [] }, totals: [], failures: { unresolved: [], recovered: [] }, commits: [], rarity: [] });
  assert.match(quiet.title, /이상 없음/);
});
