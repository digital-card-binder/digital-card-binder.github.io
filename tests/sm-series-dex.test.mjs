import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const groups = JSON.parse(
  readFileSync(new URL("../data/series.json", import.meta.url), "utf8"),
);
const sm = groups.filter((group) => group.era === "SM");
const byCode = new Map(sm.map((group) => [group.code, group]));

const expected = [
  ["sm1S", "썬 컬렉션", 73],
  ["sm1M", "문 컬렉션", 73],
  ["sm1+", "썬&문", 77],
  ["sm60A", "전력 배틀 스타터 세트 「루가루암 GX」", 27],
  ["sm2K", "알로라의 햇빛", 62],
  ["sm2L", "알로라의 달빛", 62],
  ["sm2+", "새로운 시련", 75],
  ["sm3H", "어둠을 밝힌 무지개", 64],
  ["sm3N", "빛을 삼킨 어둠", 64],
  ["sm3+", "빛나는 전설", 91],
  ["sm4S", "각성의 용사", 62],
  ["sm4A", "초차원의 침략자", 62],
  ["sm4+", "GX 배틀부스트", 125],
  ["sm5S", "울트라썬", 78],
  ["sm5M", "울트라문", 78],
  ["sm5+", "울트라포스", 72],
  ["sm6", "금단의 빛", 110],
  ["sm6a", "드래곤스톰", 75],
  ["sm6b", "챔피언로드", 86],
  ["sm7", "창공의 카리스마", 112],
  ["sm7a", "플라스마 스파크", 73],
  ["sm7b", "페어리라이즈", 63],
  ["sm8", "버스트임팩트", 111],
  ["sm8a", "다크오더", 65],
  ["sm8b", "GX 울트라샤이니", 250],
  ["sm9", "태그볼트", 118],
  ["sm9a", "나이트유니슨", 70],
  ["sm9b", "풀메탈월", 69],
  ["sm10", "더블블레이즈", 116],
  ["sm10a", "GG엔드", 69],
  ["sm10b", "스카이레전드", 69],
  ["smp2", "영화 스페셜 팩 「명탐정 피카츄」", 24],
  ["sm11", "미라클트윈", 115],
  ["sm11a", "리믹스바우트", 80],
  ["sm11b", "드림리그", 75],
  ["sm12", "얼터제네시스", 117],
  ["sm12a", "TAG TEAM GX 태그올스타즈", 235],
  ["SMP", "썬&문 프로모 카드", 249],
  ["sm30A", "썬&문 랜덤30장덱", 89],
  ["sm60B", "전격 스타터 세트 「라이코 GX」", 23],
  ["SMM", "스타터 세트 TAG TEAM GX 「에브이&테오키스 GX」", 33],
  ["SML", "패밀리 포켓몬 카드 게임", 57],
  ["SMN", "파워업덱 BOX 「TAG TEAM GX」", 44],
  ["SMK", "스타터 세트 롱스톤 GX·아쿠스타 GX", 32],
  ["SMI", "스타터 세트 「불꽃의 부스터 GX」「물의 샤미드 GX」「번개의 쥬피썬더 GX」", 41],
  ["SME", "전설 스타터 세트 「솔가레오 GX ･ 루나아라 GX」", 22],
  ["SMD", "대전 세트 「지우 VS 로켓단」", 30],
  ["SMC", "개조 스타터 세트 「카푸브루루 GX」", 23],
  ["SMA", "스타터세트 3종", 60],
];

test("SM 한국판 카탈로그는 Dogam 기준 49세트 3950장이다", () => {
  assert.deepEqual(
    sm.map((group) => [group.code, group.displayName, group.cards.length]),
    expected,
  );
  assert.equal(sm.reduce((sum, group) => sum + group.cards.length, 0), 3950);
});

test("SM 전 카드 슬롯은 한글명과 검증 가능한 한국판 이미지 소스를 가진다", () => {
  for (const group of sm) {
    assert.match(group.referenceSource, /^https:\/\/www[.]dogam[.]app\/sets(?:\/|$)/, group.code);
    assert.equal(group.referenceImageRegion, "KR", group.code);
    assert.match(group.referenceNote, /한글판/, group.code);
    assert.equal(new Set(group.cards.map((card) => card.code)).size, group.cards.length, group.code);

    group.cards.forEach((card, index) => {
      assert.equal(card.order, index + 1, card.code);
      assert.ok(String(card.name || "").trim(), card.code);
      assert.match(
        card.image,
        /^https:\/\/(?:cards[.]image[.]pokemonkorea[.]co[.]kr|static[.]tcgexchange[.]kr|tcgbox[.]co[.]kr|k-tcgpanda[.]com|digital-card-binder[.]github[.]io\/assets\/cards\/(?:sm1plus-korean|sm2k-korean|korean-sm-restored))\//,
        card.code,
      );
      if (card.image.startsWith("https://digital-card-binder.github.io/assets/cards/sm2k-korean/")) {
        assert.equal(group.code.toLowerCase(), "sm2k");
        assert.equal(card.code.toLowerCase(), "sm2k_056/050");
        assert.equal(card.image, "https://digital-card-binder.github.io/assets/cards/sm2k-korean/056.webp");
        assert.match(card.source, /^https:\/\/www[.]dogam[.]app\/sets\/.+\/cards\//, card.code);
      } else if (card.image.startsWith("https://digital-card-binder.github.io/assets/cards/sm1plus-korean/")) {
        assert.equal(group.code.toLowerCase(), "sm1+");
        const expected = String(index + 1).padStart(3, "0");
        assert.equal(card.image, `https://digital-card-binder.github.io/assets/cards/sm1plus-korean/${expected}.webp`);
        assert.match(card.source, /^https:\/\/www[.]dogam[.]app\/sets\/.+\/cards\//, card.code);
      } else if (card.image.startsWith("https://digital-card-binder.github.io/assets/cards/korean-sm-restored/")) {
        const decisions = JSON.parse(readFileSync(
          new URL("../data/audits/theme-sm14-twelve-genuine-korean-prints-verified-20261022.json", import.meta.url),
          "utf8",
        ));
        const original = decisions.approved.find((row) => row.code.toLowerCase() === card.code.toLowerCase());
        assert.ok(original?.physicalKoreanPhotoConfirmed, card.code);
        assert.equal(
          card.image,
          "https://digital-card-binder.github.io/assets/cards/korean-sm-restored/"
            + card.code.toLowerCase().replace("/", "-") + ".webp",
          card.code,
        );
        assert.equal(card.source, original.sourcePage, card.code);
        assert.ok(card.source.startsWith("https://www.dogam.app/sets/"), card.code);
      } else if (card.image.startsWith("https://cards.image.pokemonkorea.co.kr/")) {
        assert.match(card.source, /^https:\/\/pokemoncard[.]co[.]kr\/cards(?:\/detail\/|$)/, card.code);
      } else if (card.image.startsWith("https://static.tcgexchange.kr/")) {
        assert.match(card.source, /^https:\/\/www[.]dogam[.]app\/sets\//, card.code);
      } else if (card.image.startsWith("https://tcgbox.co.kr/")) {
        if (card.code.toLowerCase() === "sm12_109/095") {
          // The printed Korean HR image was recovered from TCGBOX, while
          // the historical card-information citation remains K-TCGPanda.
          const verified = JSON.parse(readFileSync(
            new URL("../data/audits/theme-sm19-sm12-109-print-verified-20261022.json", import.meta.url),
            "utf8",
          ));
          assert.equal(verified.accepted[0].code, card.code.toLowerCase());
          assert.equal(verified.accepted[0].printedNumber, "109/095");
          assert.equal(card.image, verified.accepted[0].newUrl);
          assert.match(card.source, /^https:\/\/k-tcgpanda[.]com\/cardpage[.]php\?/, card.code);
        } else {
          assert.match(card.source, /^https:\/\/tcgbox[.]co[.]kr\/product\//, card.code);
        }
        assert.match(String(card.imageReferenceNote || ""), /한글판 실물 참고/, card.code);
      } else if (card.image.startsWith("https://k-tcgpanda.com/")) {
        assert.match(card.source, /^https:\/\/k-tcgpanda[.]com\/cardpage[.]php\?/, card.code);
        assert.match(String(card.imageReferenceNote || ""), /한글판 실물 참고/, card.code);
      }
      assert.doesNotMatch(card.image, /pokemontcg[.]io|collectory[.]cc/i, card.code);
    });
  }
});

test("기존 누락이었던 SM 프로모와 구축덱도 정식 그룹으로 포함한다", () => {
  assert.equal(byCode.get("SMP")?.cards.length, 249);
  assert.equal(byCode.get("sm30A")?.cards.length, 89);
  assert.equal(byCode.get("sm60A")?.cards.length, 27);
  assert.equal(byCode.get("sm60B")?.cards.length, 23);
});

test("SM 주요 하이클래스·강화팩은 비밀 카드까지 Dogam 장수를 유지한다", () => {
  assert.equal(byCode.get("sm1+")?.cards.length, 77);
  assert.equal(byCode.get("sm4+")?.cards.length, 125);
  assert.equal(byCode.get("sm8b")?.cards.length, 250);
  assert.equal(byCode.get("sm12a")?.cards.length, 235);
});


test("SM14 한국판 이미지 복구 및 일본판 오연결 차단", () => {
  const overrides = JSON.parse(
    readFileSync(new URL("../data/series-image-overrides.json", import.meta.url), "utf8"),
  ).sets;
  const verified = {
    sm11b: ["069/049", "071/049", "073/049", "075/049"],
    sm12: ["111/095", "114/095"],
    sm12a: ["215/173", "216/173", "217/173", "218/173", "224/173", "225/173"],
  };
  let verifiedCount = 0;
  for (const [set, numbers] of Object.entries(verified)) {
    const group = byCode.get(set);
    assert.ok(group, `Missing group ${set}`);
    for (const number of numbers) {
      const code = `${set}_${number}`;
      assert.ok(group.cards.some((card) => card.code.toLowerCase() === code), code);
      assert.match(overrides[set]?.[code] || "", /^https:\/\/static[.]tcgexchange[.]kr\/[0-9a-f]+[.]w960[.]webp$/);
      verifiedCount += 1;
    }
  }
  assert.equal(verifiedCount, 12);
  for (const number of ["060/050", "061/050"]) {
    const code = `sm2k_${number}`;
    assert.ok(byCode.get("sm2K").cards.some((card) => card.code.toLowerCase() === code), code);
    assert.equal(overrides.sm2k[code], "./assets/cards/classic-korean-original-pending.svg");
  }
});
