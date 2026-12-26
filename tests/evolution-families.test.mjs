import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import "../evolution-families.js";
const read = name => JSON.parse(readFileSync(new URL("../data/"+name+".json",import.meta.url)));
const api=globalThis.DcbEvolutionFamilies;
const data=read("evolution-families");
const source=read("series-lite");
const legacy=read("series-legacy");
const exclusions=read("series-collection-exclusions");
const result=api.build(data,source,legacy,exclusions,read("rarity-map"));
test("340 distinct evolving families and all 824 member species, sorted by first stage",()=>{
  assert.equal(result.groups.length,340);
  assert.equal(new Set(result.groups.flatMap(g=>g.members.map(m=>m.number))).size,824);
  assert.deepEqual(result.groups.map(g=>g.number),result.groups.map(g=>g.number).sort((a,b)=>a-b));
  assert.ok(result.groups.every(g=>g.members.length>1 && g.members[0].number===g.number));
  assert.ok(!result.groups.some(g=>g.members.some(m=>m.number===132||m.number===489||m.number===490)));
});
test("Squirtle and branched families include all stages and regional/mega printings",()=>{
  const g=result.groups.find(g=>g.number===7);
  assert.deepEqual(g.members.map(m=>m.name),["꼬부기","어니부기","거북왕"]);
  assert.ok(g.cards.length>=65 && g.cards.some(c=>/M거북왕|메가거북왕/.test(c.name)));
  assert.ok(api.matchesGroup(g,"거북왕") && api.matchesGroup(g,"0008") && !api.matchesGroup(g,"파이리"));
  assert.equal(result.groups.find(g=>g.number===133).members.length,9);
  assert.ok(result.groups.find(g=>g.number===172).cards.some(c=>/알로라.*라이츄/.test(c.name)));
  for(const g of result.groups) {
    assert.ok(g.members.every(m=>g.cards.some(c=>c.memberIds.includes(m.number))));
    assert.equal(new Set(g.cards.map(c=>c.meta)).size,g.cards.length);
    assert.ok(g.cards.every((c,i)=>i===0||c.stage>=g.cards[i-1].stage));
    assert.ok(g.cards.every(c=>!c.unavailable||!c.image));
  }
});
test("all card IDs reference original catalog and newly inserted cards are derived automatically",()=>{
  const keys=new Set([...source,...legacy].flatMap(g=>g.cards.map(c=>g.code+"|"+c.code)));
  assert.ok(result.groups.every(g=>g.cards.every(c=>keys.has(c.meta))));
  const fixture=[{code:"TEST",era:"M",koRelease:"2026-12",cards:[
    {code:"TEST_001/002",name:"꼬부기"},{code:"TEST_002/002",name:"거북왕 소울링크"}]}];
  const g=api.build(data,fixture,[],{}).groups.find(x=>x.number===7);
  assert.deepEqual(g.cards.map(c=>c.code),["TEST_001/002"]);
  assert.equal(g.cards[0].accountIndex,0);
});
