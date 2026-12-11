// 하루 한 번(아침 7시 전후 KST) 사이트 상태·변동·오류를 정리한 리포트 본문을 만든다.
// 사용: node scripts/daily-report.mjs [--out report.md] [--title-out title.txt]
// 환경: GH_TOKEN, GITHUB_REPOSITORY (없으면 Actions 실행 내역 항목은 건너뛴다)
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { findUnknownRarity } from "./lib/rarity-coverage.mjs";
import { fileURLToPath } from "node:url";

const SITE = "https://digital-card-binder.github.io";
const OWNER_MENTION = "@Youngdeukseo";
const IGNORED_WORKFLOWS = new Set(["Daily report", "Alert on scheduled workflow failures", "pages build and deployment"]);
const COUNTED = [
  ["시리즈 도감", "data/series.json", (d) => d.reduce((n, g) => n + g.cards.length, 0)],
  ["작가 도감", "data/artists.json", (d) => d.artists.reduce((n, a) => n + a.cards.length, 0)],
  ["아트 테마 도감", "data/art-themes.json", (d) => d.groups.reduce((n, g) => n + g.cards.length, 0)],
  ["AR 도감", "data/ar.json", (d) => d.reduce((n, g) => n + g.cards.length, 0)],
  ["화석 도감", "data/fossil.json", (d) => d.groups.reduce((n, g) => n + g.cards.length, 0)],
  ["트레이너 포켓몬 도감", "data/trainer-pokemon.json", (d) => d.groups.reduce((n, g) => n + g.cards.length, 0)],
];
const PAGES = ["/", "/series.html", "/wish.html", "/data/series-lite.json", "/data/art-themes-lite.json"];

const run = (cmd, args, options = {}) =>
  execFileSync(cmd, args, { encoding: "utf8", maxBuffer: 256 * 1024 * 1024, stdio: ["ignore", "pipe", "pipe"], ...options });

export function kstDate(date = new Date()) {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Seoul" }).format(date);
}

export function latestRunPerWorkflow(runs) {
  const byName = new Map();
  for (const item of runs) {
    if (IGNORED_WORKFLOWS.has(item.name) || item.status !== "completed") continue;
    const previous = byName.get(item.name);
    if (!previous || item.created_at > previous.created_at) byName.set(item.name, item);
  }
  return [...byName.values()];
}

export function summarizeFailures(runs) {
  const latest = latestRunPerWorkflow(runs);
  const failedNames = new Set(runs.filter((r) => r.conclusion === "failure" && !IGNORED_WORKFLOWS.has(r.name)).map((r) => r.name));
  const unresolved = [];
  const recovered = [];
  for (const name of failedNames) {
    const last = latest.find((r) => r.name === name);
    const failures = runs.filter((r) => r.name === name && r.conclusion === "failure");
    const entry = { name, count: failures.length, url: (last?.conclusion === "failure" ? last : failures[0]).html_url };
    if (last && last.conclusion === "failure") unresolved.push(entry);
    else recovered.push(entry);
  }
  return { unresolved, recovered };
}

export function summarizeThemes(coverage) {
  const summary = coverage.summary || {};
  return {
    gateStatus: coverage.incrementalGate?.status || "unknown",
    masterSetCount: summary.masterSetCount ?? 0,
    strictComplete: summary.strictCompleteSetCount ?? 0,
    baselineRemaining: summary.baselineRemainingSetCount ?? 0,
    incompleteCodes: coverage.incrementalGate?.incrementalIncompleteSetCodes || [],
    queue: coverage.nextQueue || [],
    reviewedCodes: new Set((coverage.sets || []).map((set) => String(set.code).toLowerCase())),
  };
}

export function diffSeries(oldGroups, newGroups) {
  const before = new Map((oldGroups || []).map((g) => [g.code, g.cards.length]));
  const beforeCodes = new Map((oldGroups || []).map((g) => [g.code, new Set((g.cards || []).map((c) => c.code))]));
  const added = [];
  const grown = [];
  const newCards = [];
  for (const group of newGroups) {
    if (!before.has(group.code)) {
      added.push({ code: group.code, cards: group.cards.length });
      for (const card of group.cards) newCards.push({ set: group.code, code: card.code, name: card.name || "" });
    } else if (group.cards.length > before.get(group.code)) {
      grown.push({ code: group.code, plus: group.cards.length - before.get(group.code) });
      for (const card of group.cards) if (!beforeCodes.get(group.code).has(card.code)) newCards.push({ set: group.code, code: card.code, name: card.name || "" });
    }
  }
  return { added, grown, newCards };
}

export function renderReport(input) {
  const attention = [];
  const lines = [`${OWNER_MENTION} 디지털 카드 바인더 일일 리포트입니다. (${input.date}, 한국 시간 22:00 기준)`, ""];

  lines.push("## 1. 새 시리즈·카드 변동");
  if (input.watch?.status === "attention") {
    attention.push("공식 사이트에서 아직 반영되지 않은 새 제품이 감지됨");
    lines.push("**공식 사이트에서 새 제품이 감지되었지만 아직 도감에 반영되지 않았습니다.**");
    for (const name of input.watch.detectedProducts || []) lines.push(`- ${typeof name === "string" ? name : name.name || JSON.stringify(name)}`);
  } else {
    lines.push("- 공식 사이트 감시: 새 제품 없음");
  }
  if (input.series) {
    const { added, grown } = input.series;
    if (added.length) lines.push(`- 새로 추가된 시리즈: ${added.map((g) => `${g.code}(${g.cards}장)`).join(", ")}`);
    if (grown.length) lines.push(`- 카드가 늘어난 시리즈: ${grown.map((g) => `${g.code} +${g.plus}`).join(", ")}`);
    if (!added.length && !grown.length) lines.push("- 최근 24시간 시리즈 도감 변동 없음");
  } else {
    lines.push("- 시리즈 도감 변동: 비교할 이전 기록이 없어 건너뜀");
  }
  if (input.totals?.length) {
    lines.push("", "| 도감 | 카드 수 | 24시간 변화 |", "| --- | ---: | ---: |");
    for (const row of input.totals) lines.push(`| ${row.label} | ${row.now.toLocaleString("ko-KR")} | ${row.delta === null ? "-" : row.delta === 0 ? "변동 없음" : (row.delta > 0 ? "+" : "") + row.delta} |`);
  }
  lines.push("");

  lines.push("## 2. 테마 도감 검수 현황");
  if (input.themes) {
    const t = input.themes;
    if (t.gateStatus !== "pass") attention.push(`테마 도감 신규 시리즈 검수 게이트 ${t.gateStatus}`);
    lines.push(`- 신규 시리즈 검수 게이트: ${t.gateStatus === "pass" ? "통과" : `**${t.gateStatus}**`}`);
    lines.push(`- 전체 ${t.masterSetCount}개 세트 중 검수 완료 ${t.strictComplete}개, 기존 세트 검수 대기 ${t.baselineRemaining}개`);
    if (t.incompleteCodes.length) lines.push(`- 신규 세트 중 테마 검수가 끝나지 않은 세트: ${t.incompleteCodes.join(", ")} (도감에는 등록, 테마 반영은 대기)`);
    for (const item of t.queue.slice(0, 5)) lines.push(`- 검수 대기 ${item.code} ${item.name} (${item.cardCount}장, ${item.status})`);
    if (input.series?.added?.length) {
      const waiting = input.series.added.filter((g) => !t.reviewedCodes.has(g.code.toLowerCase())).map((g) => g.code);
      if (waiting.length) lines.push(`- 오늘 새로 들어온 시리즈 중 테마 검수 전: ${waiting.join(", ")}`);
    }
  } else {
    lines.push("- 테마 검수 현황을 읽지 못해 건너뜀");
  }
  lines.push("");

  lines.push("## 3. 판독 대기 (화석 · 트레이너×포켓몬 도감)");
  if (input.series?.newCards) {
    const cards = input.series.newCards;
    if (!cards.length) lines.push("- 오늘 새로 들어온 카드 없음");
    else {
      attention.push(`새 카드 ${cards.length}장 — 화석·트레이너 도감 판독 대기`);
      lines.push(`- 새로 들어온 카드 ${cards.length}장 중 화석·트레이너×포켓몬 해당 여부를 판독해야 합니다. (새 시리즈 추가 때 함께 처리하며, 판독을 마친 세트는 data/audits/extra-dex-review-status.json 에 기록)`);
      const bySet = new Map();
      for (const c of cards) bySet.set(c.set, [...(bySet.get(c.set) || []), c.name || c.code]);
      for (const [set, names] of bySet) lines.push(`  - ${set}: ${names.slice(0, 12).join(", ")}${names.length > 12 ? ` 외 ${names.length - 12}장` : ""}`);
    }
  } else {
    lines.push("- 비교할 이전 기록이 없어 건너뜀");
  }
  lines.push("");

  lines.push("## 4. 레어리티 도감");
  if (input.rarity) {
    if (!input.rarity.length) lines.push("- 새 카드의 희귀도 모두 확인됨 (레어리티 도감은 CI가 자동 반영)");
    for (const r of input.rarity) {
      attention.push(`${r.code} 희귀도 미확인 ${r.unknown.length}장`);
      lines.push(`- **희귀도 미확인** ${r.code}: ${r.unknown.length}장${r.noSetData ? " (희귀도 자료 자체가 없음)" : " (시크릿 구간)"} — ${r.unknown.slice(0, 6).join(", ")}`);
    }
  } else {
    lines.push("- 희귀도 확인 대상 없음");
  }
  lines.push("");

  lines.push("## 5. 자동화 오류");
  if (input.failures) {
    if (!input.failures.unresolved.length && !input.failures.recovered.length) lines.push("- 최근 24시간 실패한 자동화 없음");
    for (const f of input.failures.unresolved) {
      attention.push(`${f.name} 실패 중`);
      lines.push(`- **실패 중** ${f.name} (${f.count}회) — ${f.url}`);
    }
    for (const f of input.failures.recovered) lines.push(`- 복구됨 ${f.name} (실패 ${f.count}회 후 정상) — ${f.url}`);
  } else {
    lines.push("- 실행 내역을 읽지 못해 건너뜀");
  }
  lines.push("");

  lines.push("## 6. 사이트 접속 확인");
  for (const page of input.pages) {
    if (!page.ok) attention.push(`${page.path} 접속 이상 (${page.status})`);
    lines.push(`- ${page.ok ? "정상" : "**이상**"} ${page.path} — ${page.status}${page.ms ? `, ${page.ms}ms` : ""}`);
  }
  lines.push("");

  lines.push("## 7. 최근 24시간 반영 내역");
  if (input.commits?.length) for (const commit of input.commits.slice(0, 15)) lines.push(`- ${commit}`);
  else lines.push("- 반영된 변경 없음");
  if (input.commits?.length > 15) lines.push(`- 외 ${input.commits.length - 15}건`);
  lines.push("");
  lines.push("_이 메일은 GitHub 자동화(Daily report)가 매일 아침 7시 전후에 보냅니다. 공개 저장소라 비밀 정보는 담지 않습니다._");

  const title = `[일일 리포트] ${input.date} · ${attention.length ? `주의 ${attention.length}건` : "이상 없음"}`;
  return { title, body: lines.join("\n"), attention };
}

async function checkPages() {
  const out = [];
  for (const path of PAGES) {
    const started = Date.now();
    try {
      const response = await fetch(SITE + path, { signal: AbortSignal.timeout(20000) });
      await response.arrayBuffer();
      out.push({ path, ok: response.ok, status: response.status, ms: Date.now() - started });
    } catch (error) {
      out.push({ path, ok: false, status: String(error?.name || "error"), ms: 0 });
    }
  }
  return out;
}

function gitShowJson(sha, file) {
  try {
    return JSON.parse(run("git", ["show", `${sha}:${file}`]));
  } catch {
    return null;
  }
}

async function main() {
  const args = process.argv.slice(2);
  const arg = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : "");
  const now = new Date();
  const sinceIso = new Date(now.getTime() - 24 * 3600 * 1000).toISOString();
  const input = { date: kstDate(now), pages: await checkPages() };

  try {
    input.watch = JSON.parse(readFileSync("data/update-watch.json", "utf8"));
  } catch {
    input.watch = null;
  }

  try {
    input.themes = summarizeThemes(JSON.parse(readFileSync("data/audits/theme-series-coverage.json", "utf8")));
  } catch {
    input.themes = null;
  }

  let baseSha = "";
  try {
    baseSha = run("git", ["rev-list", "-1", `--before=${sinceIso}`, "HEAD"]).trim();
  } catch { /* 이력이 얕으면 비교를 건너뛴다 */ }
  if (baseSha) {
    const nowSeries = JSON.parse(readFileSync("data/series.json", "utf8"));
    const oldSeries = gitShowJson(baseSha, "data/series.json");
    input.series = oldSeries ? diffSeries(oldSeries, nowSeries) : null;
    if (input.series) {
      // 새 시리즈를 추가할 때 판독을 마친 세트는 판독 대기에서 뺀다.
      try {
        const reviewed = new Set(Object.keys(JSON.parse(readFileSync("data/audits/extra-dex-review-status.json", "utf8")).sets || {}).map((c) => c.toLowerCase()));
        input.series.newCards = input.series.newCards.filter((card) => !reviewed.has(String(card.set).toLowerCase()));
      } catch { /* 판독 기록이 없으면 전부 대기로 표시 */ }
      const codes = [...input.series.added, ...input.series.grown].map((g) => g.code);
      try {
        input.rarity = findUnknownRarity(nowSeries, JSON.parse(readFileSync("data/rarity-map.json", "utf8")), codes);
      } catch { input.rarity = null; }
    }
    input.totals = COUNTED.map(([label, file, count]) => {
      const current = count(JSON.parse(readFileSync(file, "utf8")));
      const old = gitShowJson(baseSha, file);
      return { label, now: current, delta: old ? current - count(old) : null };
    });
    input.commits = run("git", ["log", `--since=${sinceIso}`, "--pretty=%s"]).split("\n").filter(Boolean);
  }

  const repo = process.env.GITHUB_REPOSITORY;
  if (repo) {
    try {
      const raw = run("gh", ["api", `repos/${repo}/actions/runs?created=>=${sinceIso}&per_page=100`, "--jq", ".workflow_runs"]);
      input.failures = summarizeFailures(JSON.parse(raw));
    } catch { /* 권한·네트워크 문제면 항목만 건너뛴다 */ }
  }

  const report = renderReport(input);
  if (arg("--out")) writeFileSync(arg("--out"), report.body);
  if (arg("--title-out")) writeFileSync(arg("--title-out"), report.title);
  if (!arg("--out")) console.log(`${report.title}\n\n${report.body}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
