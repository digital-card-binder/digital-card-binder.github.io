import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
const index = JSON.parse(read("data/national-rarity-index.json"));
const pokedex = JSON.parse(read("data/pokedex.json"));

test("전국도감 희귀도 인덱스는 최신 상태다", () => {
  execFileSync("node", ["scripts/build-national-rarity-index.mjs", "--check"], {
    cwd: new URL("..", import.meta.url),
  });
});

test("희귀도 인덱스는 전국도감 번호만 참조하고 카드는 실제 희귀도를 가진다", () => {
  const numbers = new Set(pokedex.records.map((record) => String(record.number)));
  assert.equal(numbers.size, 1025);
  for (const [number, row] of Object.entries(index.pokemon)) {
    assert.ok(numbers.has(number), `unknown dex number ${number}`);
    for (const [rarity, entry] of Object.entries(row)) {
      assert.ok(rarity && rarity !== "N", `${number}: bad rarity ${rarity}`);
      const [count, setCode, cardCode, image] = entry;
      assert.ok(count >= 1 && setCode && cardCode && image, `${number}/${rarity}: incomplete`);
    }
  }
  assert.ok(Object.keys(index.pokemon).length >= 1000);
});

test("전국도감 UI는 1025종을 모두 유지하고 카드 없음 표시와 데이터 보호를 갖춘다", () => {
  const app = read("app.js");
  const css = read("styles.css");
  const html = read("national.html");
  assert.match(html, /id="rarity-filters"/);
  assert.match(app, /national-rarity-index\.json/);
  // 희귀도 보기에서도 레코드를 걸러내지 않는다(희귀도로 목록을 줄이는 조건이 없어야 함)
  assert.doesNotMatch(app, /state\.rarity\s*!==\s*"all"\s*&&[^;\n]*return false/);
  assert.match(app, /카드 없음/);
  assert.match(css, /is-rarity-view[^{]*collection-complete-button/);
});

test("대표카드 직접 선택(2단계): 전체 카드 목록·계정별 분리 저장·수집 데이터 무영향", () => {
  const cards = JSON.parse(read("data/national-cards.json"));
  const total = Object.values(cards.pokemon).reduce((sum, list) => sum + list.length, 0);
  assert.ok(total > 10000);
  for (const [number, list] of Object.entries(cards.pokemon)) {
    assert.ok(index.pokemon[number] || list.length === 0, `${number}: index mismatch`);
    for (const [rarity, setIndex, code, image] of list) {
      assert.ok(rarity && cards.sets[setIndex] && code && image, `${number}: incomplete card`);
    }
  }
  const app = read("app.js");
  assert.match(app, /dcb:national-picks:v1:/);
  assert.match(app, /nationalAccount/);
  // 선택값은 별도 계정 문서(nationalPicks/main)에 저장하고 수집 문서(overrides)는 건드리지 않는다.
  assert.match(app, /nationalPicksStore/);
  // 보유 체크로 상태가 바뀌어도 카드 상세 큰 이미지가 직접 선택한 카드를 유지해야 한다.
  const ownedCode = app.slice(app.indexOf("function updateOwnedState"), app.indexOf("window.PokemonDexNationalView"));
  assert.match(ownedCode, /dialogImageFor\(record\)/);
  assert.doesNotMatch(ownedCode, /dialogImage\.src = record\.imageUrl/);
  const pickCode = app.slice(app.indexOf("async function commitPick"), app.indexOf("const savePick"));
  assert.doesNotMatch(pickCode, /setDoc|updateDoc|overrides/);
  const manager = read("firebase-collection-manager.js");
  assert.match(manager, /"nationalPicks", "main"/);
  const rules = read("firestore.rules");
  assert.match(rules, /users\/\{userId\}\/nationalPicks\/\{docId\}/);
  assert.match(read("firebase-collection-manager.js"), /publishNationalAccount/);
});
