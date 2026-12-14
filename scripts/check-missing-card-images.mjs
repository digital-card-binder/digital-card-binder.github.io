// Cloudflare Pages 이미지 저장소(내 CDN)에 아직 없는 카드 이미지가 있는지 확인한다.
// 카드 데이터가 바뀐 push 에서만 무거운 이미지 동기화를 돌리기 위한 가벼운 사전 점검이다.
// 사용: node scripts/check-missing-card-images.mjs [--manifest=tmp/card-images/manifest.json] [--github-output]
import { appendFileSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";

const args = new Map(process.argv.slice(2).map((arg) => {
  const [key, ...rest] = arg.replace(/^--/, "").split("=");
  return [key, rest.length ? rest.join("=") : "true"];
}));
const manifestPath = args.get("manifest") || "tmp/card-images/manifest.json";
const bases = {
  modern: `https://${process.env.MODERN_PROJECT_OVERRIDE || "dcb-card-images-modern-2026"}.pages.dev`,
  legacy: `https://${process.env.LEGACY_PROJECT_OVERRIDE || "dcb-card-images-legacy-2026"}.pages.dev`,
};
const WORKERS = 32;
const TIMEOUT_MS = 15000;

async function exists(url) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const response = await fetch(url, { method: "HEAD", signal: AbortSignal.timeout(TIMEOUT_MS) });
      if (response.ok && /^image\/webp(?:\s*;|$)/i.test(response.headers.get("content-type") || "")) return true;
      if (response.ok) return false;
      if (response.status === 404) return false;
    } catch { /* 일시 오류는 재시도 */ }
    await new Promise((resolve) => setTimeout(resolve, 600 * (attempt + 1)));
  }
  // 확인 불가(네트워크 문제)는 "없음"으로 취급해서 동기화가 안전하게 한 번 더 돌게 한다.
  return false;
}

const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
const assets = manifest.assets || [];
const missing = [];
const unknownProjects = new Set();
let cursor = 0;
async function worker() {
  while (cursor < assets.length) {
    const asset = assets[cursor++];
    const base = bases[asset.project];
    if (!base) { unknownProjects.add(asset.project); continue; }
    if (!(await exists(`${base}/${asset.relativePath}`))) missing.push(`${asset.project}/${asset.relativePath}`);
  }
}
await Promise.all(Array.from({ length: WORKERS }, worker));
if (unknownProjects.size) throw new Error(`Unconfigured image storage projects: ${[...unknownProjects].join(", ")}`);
missing.sort();

mkdirSync(path.join("tmp", "card-images"), { recursive: true });
writeFileSync(path.join("tmp", "card-images", "missing-before-sync.json"), JSON.stringify({ checked: assets.length, missing }, null, 2));
console.log(`checked ${assets.length} assets, missing ${missing.length}`);
console.log(missing.slice(0, 40).join("\n"));
if (args.get("github-output") && process.env.GITHUB_OUTPUT) {
  appendFileSync(process.env.GITHUB_OUTPUT, `missing=${missing.length}\n`);
}
