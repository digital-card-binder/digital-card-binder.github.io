import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const source = readFileSync(new URL("../custom-binder-reader.js", import.meta.url), "utf8");
const custom = readFileSync(new URL("../custom.js", import.meta.url), "utf8");

function harness() {
  class Node {
    constructor(tag) { this.tag = tag; this.children = []; this.style = {}; this.listeners = {}; }
    append(...nodes) { this.children.push(...nodes); }
    replaceChildren(...nodes) { this.children = nodes; }
    setAttribute(key, value) { this[key] = value; }
    addEventListener(key, callback) { this.listeners[key] = callback; }
  }
  const reader = new Node("section");
  const window = {};
  const revoked = [];
  let sequence = 0;
  const binder = { ownerUid: "user1", schemaVersion: 2, pageOrder: ["p1", "p2"], settings: { missingCardDisplay: "color" } };
  const card = { sourceKey: "a", name: "first", imageUrl: "/card.webp", x: 12, y: 3, width: 33, rotation: 7, z: 1 };
  const page1 = { ownerUid: "user1", grid: { cols: 3, rows: 3 }, cards: [card], slots: [{ type: "card", underlayImageId: "i", underlayCrop: { x: .1, width: .5, height: 1 } }], images: [{ id: "i", chunkSet: "tile", chunkCount: 1, type: "image/webp", size: 3 }] };
  const page2 = { ownerUid: "user1", grid: { cols: 4, rows: 4 }, cards: [{ ...card, name: "second" }] };
  const reads = [];
  const fs = {
    doc: (...args) => args.join("/"),
    getDoc: async (path) => {
      reads.push(path);
      return { data: () => path.endsWith("/p1") ? page1 : path.endsWith("/p2") ? page2 : path.endsWith("/tile_000") ? { ownerUid: "user1", chunkSet: "tile", index: 0, data: { toUint8Array: () => Uint8Array.of(1,2,3) } } : binder };
    },
  };
  vm.runInNewContext(source, { window, Blob, console: { warn() {} }, URL: { createObjectURL: () => "blob:test" + ++sequence, revokeObjectURL: url => revoked.push(url) }, document: { createElement: tag => new Node(tag) } });
  const args = { reader, binderId: "binder_test", dex: { cards: [{ key: "a", owned: true }] }, user: { uid: "user1" }, firebase: { db: "db", firestoreModule: fs } };
  return { api: window.CustomBinderReader, args, reader, page2, reads, revoked };
}

test("saved pages preserve layout, underlay, ownership, order and swipe", async () => {
  const {api,args,reader,revoked,reads} = harness();
  await api.open(args);
  const [nav, area] = reader.children;
  assert.equal(nav.children[1].textContent, "1 / 2");
  assert.equal(nav.children[0].disabled, true);
  const stage = area.children[0];
  assert.equal(stage.style.aspectRatio, "189 / 264");
  assert.match(stage.children[0].children[0].style.backgroundImage, /blob:test/);
  const card = stage.children[1].children[0];
  assert.equal(card.style.left, "12%");
  assert.equal(card.style.transform, "rotate(7deg)");
  assert.equal(card.children[1].textContent, "보유");
  nav.children[2].onclick();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(nav.children[1].textContent, "2 / 2");
  assert.equal(area.children[0].children[1].children[0].children[0].alt, "second");
  assert.deepEqual(revoked, ["blob:test1"]);
  area.listeners.touchstart({ touches: [{ clientX: 10, clientY: 100 }] });
  area.listeners.touchend({ changedTouches: [{ clientX: 150, clientY: 100 }] });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(nav.children[1].textContent, "1 / 2");
  assert.ok(reads.every(path => path.startsWith("db/users/user1/customBinders/binder_test")));
  api.close();
  assert.equal(reader.children.length, 0);
});

test("reopen reads latest page data and refuses another account's binder", async () => {
  const {api,args,reader,page2} = harness();
  await api.open(args);
  api.close();
  page2.cards[0].name = "updated";
  await api.open(args);
  reader.children[0].children[2].onclick();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(reader.children[1].children[0].children[1].children[0].children[0].alt, "updated");
  api.close();
  await api.open({...args,user:{uid:"user2"}});
  assert.match(reader.children[0].textContent, /불러오지 못했습니다/);
});

test("normal dex records preserve binder links and default reader branch does not remove card entries", () => {
  assert.match(custom, /binderId: clean\(value\.binderId\)/);
  assert.match(custom, /if \(binderId && !showBinderCards && reader && window\.CustomBinderReader\)/);
  assert.match(custom, /showBinderCards = false/);
});
