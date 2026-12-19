import { readFile, writeFile } from "node:fs/promises";

const root = new URL("../", import.meta.url);
const reportUrl = new URL("data/update-watch.json", root);
const seriesUrl = new URL("data/series.json", root);
const legacyUrl = new URL("data/series-legacy.json", root);

function clean(value) {
  return String(value || "").replace(/\s+/g, " ").trim();
}

function normalize(value) {
  return clean(value)
    .toLocaleLowerCase("ko-KR")
    .replace(/[\s·._()"'「」『』\-–—:]/g, "");
}

function decodeHtml(value) {
  return String(value || "")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">");
}

function extractProductNames(html) {
  const text = decodeHtml(html)
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\\u300c/g, "「")
    .replace(/\\u300d/g, "」")
    .replace(/\\n/g, " ")
    .replace(/\\\"/g, '"')
    .replace(/\s+/g, " ");

  const names = new Set();
  const patterns = [
    /(?:프리미엄\s*덱\s*세트|스페셜\s*덱\s*세트(?:\s*MEGA)?|스타터\s*세트(?:\s*ex)?|카드\s*세트)\s*[「"]([^」"]{2,60})[」"]/g,
    /(?:강화\s*)?확장팩\s*[「"]([^」"]{2,60})[」"]/g,
    /하이클래스팩\s*[「"]([^」"]{2,60})[」"]/g,
  ];
  for (const pattern of patterns) {
    for (const match of text.matchAll(pattern)) {
      const name = clean(match[1]);
      if (name) names.add(name);
    }
  }
  return [...names].slice(0, 20);
}

function localNames(groups) {
  const values = new Set();
  for (const group of groups) {
    [group?.title, group?.displayName, group?.name, ...(group?.sourceProducts || [])]
      .map(clean)
      .filter(Boolean)
      .forEach((value) => {
        values.add(normalize(value));
        // Canonical catalog names end in a card-range suffix, while the
        // official product name omits it. Compare both forms safely.
        const productName = value.replace(/\s*\(\s*\d+\s*\/\s*\d+\s*\)\s*$/, "");
        values.add(normalize(productName));
        const quoted = value.match(/[「"]([^」"]+)[」"]/);
        if (quoted) values.add(normalize(quoted[1]));
      });
  }
  return values;
}

const [reportRaw, seriesRaw, legacyRaw] = await Promise.all([
  readFile(reportUrl, "utf8"),
  readFile(seriesUrl, "utf8"),
  readFile(legacyUrl, "utf8"),
]);
const report = JSON.parse(reportRaw);
const local = localNames([...JSON.parse(seriesRaw), ...JSON.parse(legacyRaw)]);
// Acknowledging an announcement is not evidence of catalog membership.

// 공식 사이트가 쿠키를 심고 리다이렉트하는 경우 Node fetch 기본 동작은 쿠키 없이
// 같은 주소로 되돌아가 "redirect count exceeded"로 실패한다. 리다이렉트를 직접 따라가며
// 쿠키를 유지하고, 일시 오류는 재시도한다.
const MAX_REDIRECTS = 10;
const ATTEMPTS = 3;
const REQUEST_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36 digital-card-binder-update-watch/1.1",
  "Accept": "text/html,application/xhtml+xml",
  "Accept-Language": "ko-KR,ko;q=0.9,en;q=0.5",
};

function storeCookies(jar, response) {
  const lines = typeof response.headers.getSetCookie === "function" ? response.headers.getSetCookie() : [];
  for (const line of lines) {
    const pair = line.split(";")[0];
    const index = pair.indexOf("=");
    if (index > 0) jar.set(pair.slice(0, index).trim(), pair.slice(index + 1).trim());
  }
}

async function fetchWithCookies(startUrl) {
  const jars = new Map();
  const chain = [];
  let url = startUrl;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    const headers = { ...REQUEST_HEADERS };
    const {origin} = new URL(url);
    if (!["https://pokemoncard.co.kr","https://www.pokemonkorea.co.kr"].includes(origin))
      throw new Error("Unexpected origin " + origin);
    if (!jars.has(origin)) jars.set(origin, new Map());
    const jar = jars.get(origin);
    if (jar.size) headers.Cookie = [...jar].map(([k, v]) => `${k}=${v}`).join("; ");
    const response = await fetch(url, { headers, redirect: "manual", signal: AbortSignal.timeout(20000) });
    storeCookies(jar, response);
    chain.push(`${response.status} ${url}`);
    const location = response.headers.get("location");
    if (response.status >= 300 && response.status < 400 && location) {
      url = new URL(location, url).href;
      continue;
    }
    return response;
  }
  throw new Error(`리다이렉트가 ${MAX_REDIRECTS}회를 넘었습니다: ${chain.join(" -> ")}`);
}

let response;
for (let attempt = 1; attempt <= ATTEMPTS; attempt += 1) {
  try {
    response = await fetchWithCookies(report.officialUrl);
    if (response.ok) break;
    console.warn(`시도 ${attempt}/${ATTEMPTS}: Pokemon Korea HTTP ${response.status}`);
  } catch (error) {
    console.warn(`시도 ${attempt}/${ATTEMPTS}: ${error?.cause?.message || error.message}`);
    response = undefined;
  }
  if (attempt < ATTEMPTS) await new Promise((resolve) => setTimeout(resolve, attempt * 5000));
}
if (!response) throw new Error("공식 제품 페이지에 연결하지 못했습니다.");
if (!response.ok) throw new Error(`Pokemon Korea HTTP ${response.status}`);

const products = extractProductNames(await response.text());
if (!products.length) throw new Error("공식 제품 페이지에서 확장팩 이름을 확인하지 못했습니다.");

const backlog = [...products, ...(report.detectedProducts || []), ...(report.knownOfficialProducts || [])];
const detectedProducts = [...new Map(backlog.filter(name => !local.has(normalize(name)))
  .map(name => [normalize(name), name])).values()].sort((a, b) => a.localeCompare(b, "ko"));
const previous = Array.isArray(report.detectedProducts) ? [...report.detectedProducts].sort((a, b) => a.localeCompare(b, "ko")) : [];
const status = detectedProducts.length ? "attention" : "clear";
const changed = status !== report.status || JSON.stringify(detectedProducts) !== JSON.stringify(previous);

if (!changed) {
  console.log(`Update watch: no catalog change (${products.length} official products checked).`);
  process.exit(0);
}

report.status = status;
report.detectedProducts = detectedProducts;
report.lastChangedAt = new Date().toISOString();
report.lastOfficialProducts = products;
await writeFile(reportUrl, `${JSON.stringify(report, null, 2)}\n`);
console.log(detectedProducts.length
  ? `Update watch: ${detectedProducts.length} product(s) need review: ${detectedProducts.join(", ")}`
  : "Update watch: previously detected products are now covered by the local catalog.");
