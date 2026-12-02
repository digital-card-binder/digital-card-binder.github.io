// 모든 페이지에 공유 미리보기(og/twitter) 태그를 일관되게 넣는다. 제목·설명은 각 페이지의 값을 그대로 사용한다.
// 사용: node scripts/sync-og-tags.mjs [--check]
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = new URL("../", import.meta.url);
const SITE = "https://digital-card-binder.github.io";
const IMAGE = `${SITE}/assets/brand/og-image.png`;
const SKIP = new Set(["base-series.html"]); // 즉시 이동용 페이지
const START = "<!-- og:start -->";
const END = "<!-- og:end -->";
const check = process.argv.includes("--check");

const escape = (text) => text.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
const unescape = (text) => text.replace(/&lt;/g, "<").replace(/&quot;/g, '"').replace(/&amp;/g, "&");

export function buildBlock(file, html) {
  const title = unescape((html.match(/<title>([\s\S]*?)<\/title>/i)?.[1] || "").replace(/\s+/g, " ").trim());
  const description = unescape(
    (html.match(/<meta\s+name="description"\s+content="([^"]*)"/i)?.[1] || "").replace(/\s+/g, " ").trim(),
  );
  const url = file === "index.html" ? `${SITE}/` : `${SITE}/${file}`;
  const lines = [
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="디지털 카드 바인더" />`,
    `<meta property="og:locale" content="ko_KR" />`,
    `<meta property="og:title" content="${escape(title)}" />`,
    ...(description ? [`<meta property="og:description" content="${escape(description)}" />`] : []),
    `<meta property="og:url" content="${url}" />`,
    `<meta property="og:image" content="${IMAGE}" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escape(title)}" />`,
    ...(description ? [`<meta name="twitter:description" content="${escape(description)}" />`] : []),
    `<meta name="twitter:image" content="${IMAGE}" />`,
  ];
  return `${START}\n    ${lines.join("\n    ")}\n    ${END}`;
}

export function apply(file, html) {
  let next = html
    .replace(new RegExp(`\\s*${START}[\\s\\S]*?${END}`), "")
    .replace(/\s*<meta\s+property="og:image"[^>]*>/gi, "");
  const block = buildBlock(file, next);
  const anchor = next.match(/<title>[\s\S]*?<\/title>/i);
  if (!anchor) throw new Error(`${file}: <title> 없음`);
  next = next.replace(anchor[0], `${anchor[0]}\n    ${block}`);
  return next;
}

let changed = 0;
for (const file of readdirSync(root).filter((name) => name.endsWith(".html") && !SKIP.has(name)).sort()) {
  const path = fileURLToPath(new URL(file, root));
  const html = readFileSync(path, "utf8");
  const next = apply(file, html);
  if (next !== html) {
    changed += 1;
    if (!check) writeFileSync(path, next);
    else console.error(`og 태그 동기화 필요: ${file}`);
  }
}
if (check && changed) process.exit(1);
console.log(check ? "og tags in sync" : `og tags updated: ${changed} files`);
