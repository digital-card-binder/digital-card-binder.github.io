import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const source = readFileSync(new URL("../custom-binder-reader.js", import.meta.url), "utf8");
const custom = readFileSync(new URL("../custom.js", import.meta.url), "utf8");

function harness({ count = 3, animated = false, reduced = false } = {}) {
  class Node {
    constructor(tag) { this.tag = tag; this.children = []; this.style = { setProperty(key, value) { this[key] = value; } }; this.listeners = {}; }
    append(...nodes) { this.children.push(...nodes); }
    replaceChildren(...nodes) { this.children = nodes; }
    setAttribute(key, value) { this[key] = value; }
    addEventListener(key, callback) { this.listeners[key] = callback; }
    cloneNode(deep) { const copy = new Node(this.tag); Object.assign(copy, this, { children: deep ? this.children.map(node => node.cloneNode(true)) : [] }); return copy; }

  }
  const reader = new Node("section");
  const animations = [];
  if (animated) Node.prototype.animate = function(frames, options) {
    let resolve;
    const finished = new Promise(done => { resolve = done; });
    const animation = { finished, cancel: resolve, resolve, frames, options, node: this };
    animations.push(animation);
    return animation;
  };
  const window = { matchMedia: () => ({ matches: reduced }) };
  const revoked = [];
  let sequence = 0;
  const binder = { ownerUid: "user1", schemaVersion: 2, pageOrder: ["p1", "p2", "p3"].slice(0,count), settings: { missingCardDisplay: "color" } };
  const card = { sourceKey: "a", name: "first", imageUrl: "/card.webp", x: 12, y: 3, width: 33, rotation: 7, z: 1 };
  const page1 = { ownerUid: "user1", grid: { cols: 3, rows: 3 }, cards: [card], slots: [{ type: "card", underlayImageId: "i", underlayCrop: { x: .1, width: .5, height: 1 } }], images: [{ id: "i", chunkSet: "tile", chunkCount: 1, type: "image/webp", size: 3 }] };
  const page2 = { ownerUid: "user1", grid: { cols: 4, rows: 4 }, cards: [{ ...card, name: "second" }] };
  const page3 = { ...page2, cards: [{ ...card, name: "third" }] };
  const reads = [];
  const fs = {
    doc: (...args) => args.join("/"),
    getDoc: async (path) => {
      reads.push(path);
      return { data: () => path.endsWith("/p1") ? page1 : path.endsWith("/p2") ? page2 : path.endsWith("/p3") ? page3 : path.endsWith("/tile_000") ? { ownerUid: "user1", chunkSet: "tile", index: 0, data: { toUint8Array: () => Uint8Array.of(1,2,3) } } : binder };
    },
  };
  vm.runInNewContext(source, { window, Blob, console: { warn() {} }, URL: { createObjectURL: () => "blob:test" + ++sequence, revokeObjectURL: url => revoked.push(url) }, document: { createElement: tag => new Node(tag) } });
  const args = { reader, binderId: "binder_test", dex: { cards: [{ key: "a", owned: true }] }, user: { uid: "user1" }, firebase: { db: "db", firestoreModule: fs } };
  return { api: window.CustomBinderReader, args, reader, page2, reads, revoked, animations };
}

const tick = () => new Promise(resolve => setImmediate(resolve));
const stageAt = (area, side) => area.children[0].children[side].children[0];
const cardName = stage => stage.children[1].children[0].children[0].alt;

test("three pages preserve layout, underlay, ownership, order and swipe by spread", async () => {
  const {api,args,reader,revoked,reads} = harness();
  await api.open(args);
  const [nav, area] = reader.children;
  assert.equal(nav.children[1].textContent, "1–2 / 3");
  assert.equal(nav.children[0].disabled, true);
  const stage = stageAt(area,0);
  assert.equal(stage.style.aspectRatio, "189 / 264");
  assert.match(stage.children[0].children[0].style.backgroundImage, /blob:test/);
  const card = stage.children[1].children[0];
  assert.equal(card.style.left, "12%");
  assert.equal(card.style.transform, "rotate(7deg)");
  assert.equal(card.children[1].textContent, "보유");
  assert.equal(cardName(stageAt(area,1)), "second");
  nav.children[2].onclick();
  await tick();
  assert.equal(nav.children[1].textContent, "3 / 3");
  assert.equal(cardName(stageAt(area,0)), "third");
  assert.equal(stageAt(area,1), undefined);
  assert.equal(nav.children[2].disabled, true);
  assert.deepEqual(revoked, ["blob:test1"]);
  area.listeners.touchstart({ touches: [{ clientX: 10, clientY: 100 }] });
  area.listeners.touchend({ changedTouches: [{ clientX: 150, clientY: 100 }] });
  await tick();
  assert.equal(nav.children[1].textContent, "1–2 / 3");
  assert.ok(reads.every(path => path.startsWith("db/users/user1/customBinders/binder_test")));
  api.close();
  assert.equal(reader.children.length, 0);
});

test("double-sided flip locks navigation and keeps old images until completion", async () => {
  const {api,args,reader,animations,revoked} = harness({animated:true});
  await api.open(args);
  const [nav,area] = reader.children;
  nav.children[2].onclick();
  await tick();
  assert.equal(animations.length,1);
  assert.match(area.children[0].className,/is-flipping/);
  assert.equal(animations[0].frames.at(-1).transform,"rotateY(-180deg)");
  assert.equal(animations[0].node.children.length,2);
  assert.equal(nav.children[0].disabled,true);
  assert.equal(nav.children[2].disabled,true);
  assert.deepEqual(revoked,[]);
  nav.children[2].onclick();
  await tick();
  assert.equal(animations.length,1);
  animations[0].resolve();
  await tick();
  assert.deepEqual(revoked,["blob:test1"]);
  assert.equal(nav.children[1].textContent,"3 / 3");
  nav.children[0].onclick();
  await tick();
  assert.equal(animations[1].frames.at(-1).transform,"rotateY(180deg)");
  api.close();
  await tick();
  assert.equal(reader.children.length,0);
});

test("reduced motion, one-page and two-page binders", async () => {
  for (const count of [1,2,3]) {
    const {api,args,reader,animations} = harness({count,animated:true,reduced:true});
    await api.open(args);
    const [nav,area] = reader.children;
    assert.equal(nav.children[2].disabled,count < 3);
    assert.equal(Boolean(stageAt(area,1)),count > 1);
    if (count===3) { nav.children[2].onclick(); await tick(); }
    assert.equal(animations.length,0);
    api.close();
  }
});

test("reopen reads latest page data and refuses another account's binder", async () => {
  const {api,args,reader,page2} = harness();
  await api.open(args);
  api.close();
  page2.cards[0].name = "updated";
  await api.open(args);
  assert.equal(cardName(stageAt(reader.children[1],1)), "updated");
  api.close();
  await api.open({...args,user:{uid:"user2"}});
  assert.match(reader.children[0].textContent, /불러오지 못했습니다/);
});

test("normal dex records preserve binder links and default reader branch does not remove card entries", () => {
  assert.match(custom, /binderId: clean\(value\.binderId\)/);
  assert.match(custom, /if \(binderId && !showBinderCards && reader && window\.CustomBinderReader\)/);
  assert.match(custom, /showBinderCards = false/);
});
