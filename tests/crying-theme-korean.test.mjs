import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
const root = new URL("../", import.meta.url);
const read = (path) => JSON.parse(fs.readFileSync(new URL(path, root), "utf8"));
const data = read("data/art-themes-crying.json");
const sources = read("data/audits/crying-theme-reference-pool-20261108.json");
const audit = read("data/audits/crying-theme-korean-matches-20261108.json");
const overrides = read("data/series-image-overrides.json");
const master = [...read("data/series.json"), ...read("data/series-legacy.json")];
test("archived reference sets and fully decoded 95 Illudex scores are distinguished", () => {
  assert.deepEqual(sources.sources.map((s) => s.list.length), [35,31,42]);
  assert.equal(audit.notEnumeratedFromIlludex, 0);
  assert.equal(audit.currentIlludexMelancholyEntries, 95);
  assert.equal(audit.digitalOnlyPocketReferencesExcluded, 13);
  assert.equal(sources.sources[2].claimedCount, 94);
});
test("crying theme only includes unique identified Korean master prints", () => {
  assert.equal(data.group.code, "crying");
  assert.equal(data.group.name, "우는 포켓몬 도감");
  assert.equal(data.group.cards.length, 115);
  const ids = new Set();
  for (const card of data.group.cards) {
    assert.ok(card.code && !ids.has(card.code));
    ids.add(card.code);
    const group = master.find((g) => String(g.code).toLowerCase() === card.set.toLowerCase());
    assert.ok(group, "set " + card.set);
    const num = card.cardNumber.match(/^([0-9]+)/)?.[1];
    const exact = (group.cards || []).filter((c) => {
      const codeNum = String(c.code || "").match(/_([0-9]+)(?:[/ ]|$)/)?.[1];
      return codeNum && Number(codeNum) === Number(num);
    });
    assert.equal(exact.length, 1, card.code + " unique print");
    assert.equal(card.name, exact[0].name, card.code + " Korean name");
    const koOverride = overrides.sets?.[card.set.toLowerCase()]?.[exact[0].code]?.replace(/^\.\//, "/");
    assert.equal(card.image, koOverride || exact[0].image, card.code + " own master image (Korean override preferred)");
  }
  assert.equal(audit.importedKoreanCards, data.group.cards.length);
});
test("site adds supplemental theme before applying existing account ownership", () => {
  const js = fs.readFileSync(new URL("art-themes.js", root), "utf8");
  assert.ok(js.includes('data/art-themes-crying.json?v=20261108'));
  assert.ok(js.indexOf("dataset.groups.push(extra.group)") < js.indexOf("manager.applyGroups(dataset.groups)"));
  assert.ok(js.includes('group.code === extra.group.code'));
});


test("new matches retain first nine ownership positions and trace exact image or original print", () => {
  const originalKeys = ["SV1V_086","SV1V_088","SV2D_075","S12A_196","S10A_055","S10A_056","S10A_057","SV6_104","M6A_022"];
  assert.deepEqual(data.group.cards.slice(0,9).map(c=>c.code), originalKeys);
  const visual = read("data/audits/crying-theme-image-similarity-20261108.json");
  const visualIds = new Set(visual.items.flatMap(i=>(i.top||[]).filter(c=>i.englishImageDownloaded
    && c.score>=90 && c.maxInliers>=60
    && Math.max(c.scoreArtCorrelation,c.scoreFullCorrelation)>=0.60).map(c=>c.key)));
  const printMap = read("data/audits/crying-theme-korean-original-print-mappings-20261108.json");
  const printIds = new Set(printMap.mappings.map(m=>m.set.toUpperCase()+"_"+m.no));
  const illudexMap = read("data/audits/crying-theme-illudex-original-print-mappings-20261108.json");
  const illudexIds = new Set(illudexMap.mappings.map(m=>m.set.toUpperCase()+"_"+m.no));
  const oldPikachu = data.group.cards[8];
  assert.equal(oldPikachu.code,"M6A_022");
  assert.equal(oldPikachu.meta,"M6A_028", "historical ownership key must survive artwork correction");
  assert.equal(oldPikachu.legacyIdentityCode,"M6A_028");
  const baseline = read("data/audits/crying-theme-baseline54-20261108.json");
  assert.deepEqual(data.group.cards.slice(0,54).map(c=>c.code),baseline.cardCodes,"preexisting ownership record order must not shift");
  const all95 = read("data/audits/crying-illudex-all95-image-audit-20261108.json");
  assert.equal(all95.results.length,95);
  assert.equal(all95.summary.physicalCandidates,82);
  assert.equal(all95.summary.digitalPocket,13);
  assert.equal(all95.summary.referenceImagesDownloaded,82);
  assert.equal(all95.summary.preliminaryNewKoreanImageCandidates,62);
  assert.equal(all95.summary.newKoreanPhysicalPrints,61);
  const fullIds = new Set(all95.results.flatMap(x=>(x.physical?x.strongMatches:[])
       .filter(m=>m.inliers>=60 && m.corr>=0.60)
       .map(m=>m.key)));
  const expectedNew = new Set([...fullIds].filter(k=>!baseline.cardCodes.includes(k)));
  assert.equal(expectedNew.size,61);
  assert.deepEqual(new Set(data.group.cards.slice(54).map(c=>c.code)),expectedNew);
  const seen=new Set(originalKeys);
  for (const c of data.group.cards.slice(9)) {
    assert.ok(!seen.has(c.code),"duplicate "+c.code);
    seen.add(c.code);
    assert.ok(visualIds.has(c.code)||printIds.has(c.code)||illudexIds.has(c.code)||fullIds.has(c.code),c.code+" has no artwork or original-print evidence");
    assert.match(c.evidence,/화상 특징점 대조|동일 일본판 원본 인쇄|Illudex의 감정 분류|공개 Illudex 감정점수/,c.code);
  }
  assert.equal(audit.priorVerifiedCards,9);
  assert.equal(audit.newlyVerifiedCardPrints,106);
  assert.equal(visual.network.downloadedKorean,236);
});
