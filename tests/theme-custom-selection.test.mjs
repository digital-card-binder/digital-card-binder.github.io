import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const read = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const context = { window: {}, document: { readyState: "loading", addEventListener() {} } };
vm.runInNewContext(read("theme-custom-selection.js"), context);
const { resolver, plan } = context.window.DcbThemeSelection;
const card = (setCode, cardNumber, name) => ({ key: setCode + "::" + setCode + "_" + cardNumber, setCode, cardNumber, name });
const a = card("M6a", "001/193", "피카츄");
const b = card("M6a", "002/193", "이브이");
const c = card("SM6a", "001/053", "피카츄");
const legacy = "M6a::OLD_001/193";
const lookup = resolver([a,b,c], new Map([[legacy,a.key]]));

test("same printed card resolves independent of theme, case and number padding; different sets remain distinct", () => {
  assert.equal(lookup.resolve({set:"m6A",number:"1/193",name:"피카츄"}),a.key);
  assert.equal(lookup.resolve({set:"SM6a",number:"001",name:"피카츄"}),c.key);
  assert.equal(lookup.resolve({set:"M6a",number:"1",name:"다른 카드"}),null);
  assert.equal(lookup.resolve({set:"missing",number:"001",name:"피카츄"}),null);
});
test("ambiguous prints without full identity are not silently imported", () => {
  const other = card("M6a","001/100","피카츄");
  const shared = resolver([a,other]);
  assert.equal(shared.resolve({set:"M6a",number:"001",name:"피카츄"}),null);
  assert.equal(shared.resolve({set:"M6a",number:"001/100",name:"피카츄"}),other.key);
});
test("legacy duplicate and repeated selections skipped; existing ownership unchanged", () => {
  const existing = [{key:legacy,owned:true,manual:null}];
  const output = plan([a.key,b.key,b.key,c.key],existing,lookup.canonical);
  assert.deepEqual(JSON.parse(JSON.stringify(output)),[{key:b.key,owned:false,manual:null},{key:c.key,owned:false,manual:null}]);
  assert.deepEqual(existing,[{key:legacy,owned:true,manual:null}]);
});
test("destination capacity is checked before mutation", () => {
  const existing = Array.from({length:1500},(_,i)=>({key:"other"+i,owned:true}));
  assert.throws(()=>plan([a.key],existing,lookup.canonical),/1,500/);
  assert.equal(existing.length,1500);
});
test("all theme page renderers register actual card objects and load the shared feature", () => {
  for (const page of ["ar","artists","trainer-pokemon","fossil","world","art-themes","people"]) {
    assert.match(read(page+".js"),/DcbThemeSelection\?\.register\(/,page);
    assert.match(read(page+".html"),/theme-custom-selection\.js/,page);
  }
  assert.match(read("custom.js"),/runTransaction\(db/);
  assert.match(read("custom.js"),/new fs\.FieldPath\("customDexes", dexId\)/);
});
