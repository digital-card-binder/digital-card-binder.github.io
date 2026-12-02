import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { diffSeries, kstDate, renderReport, summarizeFailures } from "../scripts/daily-report.mjs";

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
  assert.match(report.title, /주의 3건/);
  assert.match(report.body, /새로 추가된 시리즈: b\(3장\)/);
  assert.match(report.body, /카드가 늘어난 시리즈: a \+1/);
  assert.match(report.body, /\*\*실패 중\*\* Watch official card updates/);
  assert.match(report.body, /복구됨 Verify/);
});

test("KST date rolls over at 15:00 UTC", () => {
  assert.equal(kstDate(new Date("2026-12-02T14:59:00Z")), "2026-12-02");
  assert.equal(kstDate(new Date("2026-12-02T15:00:00Z")), "2026-12-03");
});

test("workflow runs at 22:00 KST with issue + read-only permissions", () => {
  const yml = readFileSync(new URL("../.github/workflows/daily-report.yml", import.meta.url), "utf8");
  assert.match(yml, /cron: "0 13 \* \* \*"/);
  assert.match(yml, /issues: write/);
  assert.doesNotMatch(yml, /contents: write/);
  assert.match(yml, /fetch-depth: 0/);
});
