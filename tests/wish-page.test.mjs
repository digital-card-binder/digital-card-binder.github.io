import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import vm from "node:vm";

const read = (file) => fs.readFileSync(file, "utf8");
const SHARED = "pokemonDexSharedMobileColumnsV2";

// ---- 아주 작은 가짜 DOM: wish.js가 쓰는 만큼만 흉내 낸다 ----
class El {
  constructor(tag) {
    this.tag = tag; this.children = []; this.dataset = {}; this.attrs = {}; this.listeners = {};
    this.className = ""; this.textContent = ""; this.hidden = false; this.disabled = false;
    this.value = ""; this.open = false; this.style = {};
    const owner = this;
    this.classList = { add: (n) => owner.#cls(n, true), remove: (n) => owner.#cls(n, false), toggle: (n, on) => owner.#cls(n, on) };
  }
  #cls(name, on) {
    const set = new Set(this.className.split(/\s+/).filter(Boolean));
    if (on === undefined ? !set.has(name) : on) set.add(name); else set.delete(name);
    this.className = [...set].join(" ");
  }
  append(...nodes) { this.children.push(...nodes); }
  replaceChildren(...nodes) { this.children = nodes; }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  addEventListener(name, fn) { (this.listeners[name] ||= []).push(fn); }
  fire(name, event = {}) { (this.listeners[name] || []).forEach((fn) => fn({ preventDefault() {}, button: 0, ...event })); }
  showModal() { this.open = true; }
  close() { this.open = false; }
  all(pred, out = []) { for (const c of this.children) { if (pred(c)) out.push(c); c.all?.(pred, out); } return out; }
  byClass(name) { return this.all((n) => n.className?.split(/\s+/).includes(name)); }
}
class Option extends El { constructor(text, value) { super("option"); this.textContent = text; this.value = value; } }

const ITEMS = [
  { key: "k1", n: "카드1", t: "", i: "https://x.dev/data/wmimages/SV/A/A_001.png", p: "./series.html", a: 5 },
  { key: "k2", n: "카드2", t: "", i: "https://x.dev/data/wmimages/SV/A/A_002.png", p: "./series.html", a: 4 },
  { key: "k3", n: "카드3", t: "", i: "https://x.dev/data/wmimages/SV/A/A_003.png", p: "./series.html", a: 3 },
  { key: "k4", n: "카드4", t: "", i: "https://x.dev/data/wmimages/Z/Z_001.png", p: "./national.html", a: 2 }, // 보유 정보를 알 수 없는 도감
];

async function boot({ storage = {} } = {}) {
  const ids = ["wish-grid", "wish-state", "wish-count", "wish-search", "wish-dex", "wish-sort", "wish-own", "wish-detail", "wish-columns", "wish-clean", "wish-share", "wish-public", "wish-share-note"];
  const nodes = Object.fromEntries(ids.map((id) => [id, new El(id.includes("select") || ["wish-dex", "wish-sort", "wish-own"].includes(id) ? "select" : "div")]));
  nodes["wish-sort"].value = "recent";
  const removed = [];
  const items = [...ITEMS];
  const listeners = new Set();
  const wishlist = {
    MAX_ITEMS: 300,
    state: { status: "ready", visibility: "private", publicId: "" },
    list: () => items.map((item) => ({ ...item })),
    subscribe: (fn) => { listeners.add(fn); },
    ready: async () => {},
    has: () => true,
    toggle: async () => "removed",
    removeKey: async (key) => {
      const index = items.findIndex((item) => item.key === key);
      if (index < 0) return "missing";
      items.splice(index, 1); removed.push(key);
      listeners.forEach((fn) => fn());
      return "removed";
    },
    readCollectionDocument: async () => ({}),
    setVisibility: async () => "ok",
  };
  const catalog = { items: [
    { key: "c1", groupName: "sv1 시리즈A (100장)", groupCode: "sv1", images: ["https://x.dev/data/wmimages/SV/A/A_001.png"] },
    { key: "c2", groupName: "sv1 시리즈A (100장)", groupCode: "sv1", images: ["https://x.dev/data/wmimages/SV/A/A_002.png"] },
    { key: "c3", groupName: "sv2 시리즈B", groupCode: "sv2", images: ["https://x.dev/data/wmimages/SV/A/A_003.png"] },
  ] };
  const store = { ...storage };
  const window = {
    DigitalCardBinder: { wishlist, wishToast: () => {} },
    CollectorCollectionRegistry: {
      COLLECTIONS: { series: { documentId: "seriesDex" } },
      ownershipFor: async () => ({ catalog, ownedKeys: ["c1", "c3"] }),
    },
    DigitalCardBinderImageCdn: { resolve: (value) => value },
    location: { href: "https://t.dev/wish.html" },
    localStorage: { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); } },
  };
  const document = {
    querySelector: (sel) => nodes[sel.replace(/^#/, "")] || null,
    createElement: (tag) => new El(tag),
    createTextNode: (text) => ({ textContent: text }),
  };
  vm.runInNewContext(read("wish.js"), { window, document, Option, URL, console, Set, Map, Promise, String, Math, Number });
  await new Promise((resolve) => setTimeout(resolve, 30)); // 보유 정보 읽기 + 다시 그리기
  return { nodes, window, store, removed, cards: () => nodes["wish-grid"].byClass("wish-card") };
}

const names = (page) => page.cards().map((card) => card.byClass("wish-card-name")[0].textContent);

test("wish page: owned/missing badges and series names come from the dex catalog", async () => {
  const page = await boot();
  const badges = page.cards().map((card) => card.byClass("wish-own-badge")[0]?.textContent || "-");
  assert.deepEqual(badges, ["보유", "미보유", "보유", "-"], "알 수 없는 도감의 카드는 배지를 달지 않는다");
  const series = page.cards().map((card) => card.byClass("wish-card-series")[0]?.textContent || "-");
  assert.deepEqual(series, ["sv1 시리즈A", "sv1 시리즈A", "sv2 시리즈B", "-"], "장수 표기는 빼고 보여 준다");
  assert.equal(page.cards()[0].byClass("wish-card-dex")[0].textContent, "시리즈");
});

test("wish page: card links go to the exact series, falling back to the saved page", async () => {
  const page = await boot();
  const hrefs = page.cards().map((card) => card.byClass("wish-card-link")[0].href);
  assert.deepEqual(hrefs, ["./series.html?group=sv1&focus=cards", "./series.html?group=sv1&focus=cards", "./series.html?group=sv2&focus=cards", "./national.html"]);
});

test("wish page: ownership filter keeps only confirmed cards", async () => {
  const page = await boot();
  const own = page.nodes["wish-own"];
  own.value = "missing"; own.fire("change");
  assert.deepEqual(names(page), ["카드2"]);
  own.value = "owned"; own.fire("change");
  assert.deepEqual(names(page), ["카드1", "카드3"]);
  own.value = ""; own.fire("change");
  assert.equal(names(page).length, 4);
});

test("wish page: column choice cycles 2-3-4 and is shared with the other dexes", async () => {
  const page = await boot();
  const button = page.nodes["wish-columns"];
  assert.equal(page.nodes["wish-grid"].dataset.columns, "2");
  assert.equal(button.textContent, "3열로 보기");
  button.fire("click");
  assert.equal(page.nodes["wish-grid"].dataset.columns, "3");
  button.fire("click");
  assert.equal(page.nodes["wish-grid"].dataset.columns, "4");
  assert.equal(page.store[SHARED], "4");
  assert.equal(button.textContent, "2열로 보기");
  const again = await boot({ storage: { [SHARED]: "3" } });
  assert.equal(again.nodes["wish-grid"].dataset.columns, "3", "다른 도감에서 고른 열 수를 따른다");
});

test("wish page: detail view moves with prev/next and removes by stored key", async () => {
  const page = await boot();
  const detail = page.nodes["wish-detail"];
  page.cards()[0].byClass("wish-card-link")[0].fire("click");
  assert.equal(detail.open, true);
  const text = () => detail.all((n) => n.tag === "span" || n.tag === "strong").map((n) => n.textContent).join("|");
  assert.match(text(), /카드1/);
  assert.match(text(), /sv1 시리즈A/);
  assert.match(text(), /1 \/ 4/);
  detail.byClass("is-next")[0].fire("click");
  assert.match(text(), /카드2/);
  assert.equal(detail.byClass("is-prev")[0].disabled, false);
  detail.byClass("wish-detail-remove")[0].fire("click");
  await new Promise((resolve) => setTimeout(resolve, 10));
  assert.deepEqual(page.removed, ["k2"], "화면에 보인 카드의 저장 키로 뺀다");
  assert.equal(page.cards().length, 3);
  assert.equal(detail.open, true);
});

test("wish page: bulk clean removes only owned cards after confirmation", async () => {
  const page = await boot();
  const bar = page.nodes["wish-clean"];
  assert.equal(bar.hidden, false);
  assert.match(bar.children[0].textContent, /2장/);
  bar.children[1].fire("click"); // 보유한 카드 위시에서 빼기 → 확인 단계
  assert.match(bar.children[0].textContent, /2장을 위시에서 뺄까요/);
  assert.deepEqual(page.removed, [], "확인 전에는 아무것도 빼지 않는다");
  bar.children[2].fire("click"); // 취소
  assert.deepEqual(page.removed, []);
  bar.children[1].fire("click");
  bar.children[1].fire("click"); // N장 빼기
  await new Promise((resolve) => setTimeout(resolve, 30));
  assert.deepEqual(page.removed.sort(), ["k1", "k3"]);
  assert.deepEqual(names(page), ["카드2", "카드4"]);
  assert.equal(bar.hidden, true);
});

test("wish page contract: markup, shared storage and exact-key removal", () => {
  const html = read("wish.html");
  for (const id of ["wish-own", "wish-columns", "wish-detail", "wish-clean"]) assert.ok(html.includes(`id="${id}"`), id);
  const list = read("core/wish/wishlist.js");
  assert.match(list, /readCollectionSnapshot/, "분할 저장된(overrideShards) 보유 기록까지 읽어야 한다");
  assert.match(read("collector-collection-registry.js"), /groupCode: cleanString\(group\.code/);
  assert.match(list, /async function removeKey\(key\)/);
  assert.match(list, /if \(!items\.has\(key\)\) return \{ status: "missing", visibility \};/, "없는 키는 새로 담지 않는다");
  const css = read("wish.css");
  assert.match(css, /\.wish-grid\[data-columns="3"\]/);
  assert.match(css, /\.wish-grid\[data-columns="4"\]/);
  for (const file of ["collector-nav.js", "series-layout.js", "custom-grid-density.js", "wish.js"]) {
    assert.ok(read(file).includes(SHARED), `${file} shares the mobile column choice`);
  }
});

test("card-level deep link: wish links carry card code and series page scrolls to it", () => {
  assert.match(read("collector-collection-registry.js"), /cardCode: cleanString\(card\.code/);
  assert.match(read("wish.js"), /&card=\$\{enc\(entry\.cardCode\)\}/);
  const catalog = read("catalog.js");
  assert.match(catalog, /dataset\.cardCode = String\(card\.code\)/);
  assert.match(catalog, /function scrollToRequestedCard\(/);
  assert.match(catalog, /get\("card"\)/);
  assert.match(read("catalog.css"), /\.is-linked-card/);
});

