import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import test from "node:test";
import { mergeReadings, MAX_ITEM_AGE_MS } from "../scripts/collect-radar-stock.mjs";
import { GRID } from "../scripts/radar-stock-grid.mjs";

const source = readFileSync(new URL("../card-radar.js", import.meta.url), "utf8");
function harness() {
  const element = () => ({ textContent: "", style: {}, classList: { toggle() {} }, setAttribute() {} });
  const document = { readyState: "loading", addEventListener() {}, getElementById: element, querySelectorAll() { return []; } };
  const body = source.replace(/\}\)\(\);\s*$/,
    "render=()=>{};globalThis.__t={parseStockSnapshot,inventoryLabel,mergeInventory,stockMarkerSummary,stockProductCount,state};})();");
  const sandbox = { document, window: {}, navigator: {}, console, URL, URLSearchParams, Date, Math };
  runInNewContext(body, sandbox, { filename: "card-radar.js" });
  return sandbox.__t;
}
const now = Date.now();
const iso = (msAgo) => new Date(now - msAgo).toISOString();
const record = (over = {}) => ({
  id: "G1", retailerId: "gs25", chain: "GS25", name: "GS25 테스트점", address: "서울", kind: "convenience",
  lat: 37.5, lng: 127.03,
  items: [{ code: "m2", name: "MEGA 확장팩 인페르노X", quantity: 3, checkedAt: iso(3 * 3600e3), provider: "GS25", retailerSku: "8800" }],
  ...over,
});

test("snapshot keeps 12-hour readings and drops older, zero and non-card rows", () => {
  const { parseStockSnapshot } = harness();
  const rows = parseStockSnapshot({ schemaVersion: 1, stores: [
    record(),
    record({ id: "OLD", items: [{ name: "MEGA 확장팩 인페르노X", quantity: 2, checkedAt: iso(13 * 3600e3), provider: "GS25" }] }),
    record({ id: "ZERO", items: [{ name: "MEGA 확장팩 인페르노X", quantity: 0, checkedAt: iso(1000), provider: "GS25" }] }),
    record({ id: "BREAD", items: [{ name: "크림빵", quantity: 5, checkedAt: iso(1000), provider: "GS25" }] }),
    record({ id: "BAD", lat: 0, lng: 0 }),
  ] }, now);
  assert.deepEqual(rows.map((r) => r.id), ["G1"]);
  assert.equal(rows[0].items[0].snapshot, true);
  assert.equal(parseStockSnapshot({ schemaVersion: 2, stores: [record()] }, now).length, 0);
});

test("snapshot stock shows as collected-time stock, while live stock keeps the 15-minute rule", () => {
  const { parseStockSnapshot, inventoryLabel } = harness();
  const [store] = parseStockSnapshot({ schemaVersion: 1, stores: [record()] }, now);
  const label = inventoryLabel({ verifiedInventory: store.items });
  assert.equal(label.known, true);
  assert.match(label.message, /수집 당시 수량 3개/);
  assert.match(label.detail, /미리 수집한 재고/);
  const live = { ...store.items[0], snapshot: false, checkedAt: iso(3 * 3600e3) };
  assert.equal(inventoryLabel({ verifiedInventory: [live] }).known, false, "3-hour-old live reading is not current");
});

test("snapshot stores appear without a map result and a newer live zero replaces the snapshot count", () => {
  const { parseStockSnapshot, mergeInventory, state } = harness();
  state.center = { lat: 37.5, lng: 127.03 };
  state.radiusKm = 3;
  state.snapshotInventory = parseStockSnapshot({ schemaVersion: 1, stores: [record()] }, now);
  let merged = mergeInventory([]);
  const target = merged.find((s) => s.name === "GS25 테스트점");
  assert.ok(target, "store is listed even when no map candidate exists");
  assert.equal(target.verifiedInventory[0].quantity, 3);
  state.inventory = [{ ...record(), inventorySource: "public-aggregator",
    items: [{ code: "m2", name: "MEGA 확장팩 인페르노X", quantity: 0, retailerSku: "8800", checkedAt: new Date().toISOString(), provider: "GS25", inventorySource: "public-aggregator" }] }];
  merged = mergeInventory([]);
  const after = merged.find((s) => s.name === "GS25 테스트점");
  assert.equal(after.verifiedInventory.length, 1);
  assert.equal(after.verifiedInventory[0].quantity, 0);
});

test("collector merge drops expired rows, removes stores read as zero, and keeps untouched fresh rows", () => {
  const item = (q, ago) => ({ code: "m2", name: "MEGA 확장팩 인페르노X", quantity: q, retailerSku: "8800", checkedAt: iso(ago), provider: "GS25" });
  const previous = { stores: [
    { ...record({ id: "A" }), items: [item(2, 3600e3)] },
    { ...record({ id: "B" }), items: [item(2, MAX_ITEM_AGE_MS + 1000)] },
    { ...record({ id: "C" }), items: [item(4, 3600e3)] },
  ] };
  const readings = [
    { store: { ...record({ id: "C" }), items: [item(0, 0)] } },
    { store: { ...record({ id: "D" }), items: [item(5, 0)] } },
    { store: { ...record({ id: "E" }), items: [item(0, 0)] } },
  ];
  const stores = mergeReadings(previous, readings, now);
  assert.deepEqual(stores.map((s) => s.id).sort(), ["A", "D"]);
});

test("grid covers the whole country with unique ids and valid coordinates", () => {
  assert.ok(GRID.length >= 60);
  assert.equal(new Set(GRID.map((p) => p.id)).size, GRID.length);
  for (const p of GRID) {
    assert.ok(p.lat > 33 && p.lat < 38.7 && p.lng > 124.5 && p.lng < 130, p.id);
    assert.ok(p.area.length >= 2, p.id);
  }
});

test("scheduled workflow collects without cost and never overlaps itself", () => {
  const wf = readFileSync(new URL("../.github/workflows/collect-radar-stock.yml", import.meta.url), "utf8");
  assert.match(wf, /cron:/);
  assert.match(wf, /concurrency:/);
  assert.match(wf, /node scripts\/collect-radar-stock\.mjs/);
});
