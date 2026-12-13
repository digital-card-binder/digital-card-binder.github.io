import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (name) => JSON.parse(readFileSync(new URL("../" + name, import.meta.url), "utf8"));
const norm = (n) => String(n).replace(/메가|\s*(ex|EX|GX|V|VMAX|VSTAR)/g, "").replace(/\s/g, "");
const base = (url) => String(url).split("?")[0].split("/").pop();

function seriesByImage() {
  const map = new Map();
  const walk = (o) => {
    if (Array.isArray(o)) o.forEach(walk);
    else if (o && typeof o === "object") {
      if (o.code && o.image && o.name) {
        const key = base(o.image);
        if (!map.has(key)) map.set(key, []);
        map.get(key).push(o.name);
      }
      Object.values(o).forEach(walk);
    }
  };
  walk(read("data/series.json"));
  return map;
}

// 작가도감 카드가 이름과 다른 카드의 이미지를 가리키면 작가 화면에 엉뚱한 카드가 나온다.
// (예: 나무지기 자리에 알로라나인테일 GX 이미지). 아래는 이름 표기 차이인지 오류인지 아직 판독하지 못한 기존 항목이다.
// 새 불일치가 생기면 이 목록에 넣지 말고 먼저 원인을 확인한다.
const UNREVIEWED = new Set([]);

for (const file of ["data/artists.json", "data/artists-lite.json"]) {
  test(file + " artist cards never use another card's image", () => {
    const series = seriesByImage();
    const wrong = [];
    for (const artist of read(file).artists) {
      for (const card of artist.cards) {
        const names = series.get(base(card.image));
        if (!names) continue;
        if (names.some((n) => norm(n).includes(norm(card.name)) || norm(card.name).includes(norm(n)))) continue;
        const label = card.set + " " + card.cardNumber + " " + card.name;
        if (!UNREVIEWED.has(label)) wrong.push(artist.name + " / " + label + " -> " + base(card.image) + " (" + names.join(",") + ")");
      }
    }
    assert.deepEqual(wrong, []);
  });
}

// 공식 사이트의 SM7B 059 상세 페이지는 003/050 나무지기(Tomokazu Komiya, C)의 글을 잘못 싣고 있다.
// 실제 카드는 알로라나인테일 GX(HR)이므로 코미야·C가 시리즈 도감에 다시 들어오면 안 된다.
test("SM7B 059 알로라나인테일 GX is not credited to Komiya as a C card", () => {
  const series = read("data/series.json");
  const card = series.flatMap((s) => s.cards).find((c) => String(c.image).endsWith("/SM7B_059.png"));
  assert.equal(card.name, "알로라나인테일 GX");
  assert.notEqual(card.illustrator, "Tomokazu Komiya");
  assert.equal(card.illustrator, "5ban Graphics");
  assert.equal(card.rarity, "HR");
  // 057~063번 공식 상세 글도 001~008번 카드의 글이 섞여 있어, 심보러 GX(058)도 U·니시다로 적히면 안 된다.
  const nidoking = series.flatMap((s) => s.cards).find((c) => String(c.image).endsWith("/SM7B_058.png"));
  assert.equal(nidoking.rarity, "HR");
  assert.notEqual(nidoking.illustrator, "Atsuko Nishida");
});
