import {extra} from "./official-additions.mjs";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";

const root = new URL("../", import.meta.url);
const catalogSource = await readFile(new URL("../core/catalog/catalog-service.js", import.meta.url), "utf8");
const identitySource = await readFile(new URL("../core/catalog/card-identity.js", import.meta.url), "utf8");
// 작가도감은 자동 동기화로 늘어나므로 기대값을 데이터 파일에서 읽는다.
const artistData = JSON.parse(await readFile(new URL("../data/artists.json", import.meta.url), "utf8"));
const artistGroups = Array.isArray(artistData.artists) ? artistData.artists : [];
const artistCardCount = artistGroups.reduce(
  (total, artist) => total + (Array.isArray(artist?.cards) ? artist.cards.length : 0),
  0,
);
const artistGroupCount = artistGroups.length;
const source = await readFile(new URL("../collector-collection-registry.js", import.meta.url), "utf8");

function localPath(input) {
  return new URL(String(input).replace(/^\.\//, ""), root);
}

const context = {
  URL,
  Map,
  Set,
  Promise,
  console,
  document: { body: { dataset: {} } },
  location: { href: "https://digital-card-binder.github.io/", pathname: "/" },
  fetch: async (input) => {
    try {
      const body = await readFile(localPath(input), "utf8");
      return {
        ok: true,
        status: 200,
        text: async () => body,
        json: async () => JSON.parse(body),
      };
    } catch {
      return { ok: false, status: 404 };
    }
  },
};
context.window = {
  POKEMON_DEX_FIREBASE: {
    userDocument: "nationalDex",
  },
  location: context.location,
};
vm.createContext(context);
vm.runInContext(catalogSource, context);
vm.runInContext(identitySource, context);
vm.runInContext(source, context);
const registry = context.window.CollectorCollectionRegistry;
const pokemonCardCount = (await context.window.DigitalCardBinder.catalog.pokemonCollections()).reduce((total, group) => total + (group.cards || []).length, 0);

const themeData = JSON.parse(await readFile(new URL("../data/art-themes.json", import.meta.url), "utf8"));
const themeSlotCount = themeData.groups.reduce((total, group) => total + group.cards.length, 0);

test("generated catalog metrics cover every core and extended dex", () => {
  const metrics = context.window.DigitalCardBinder.catalog.catalogMetrics;
  const expected = {
    national: [1025, 9],
    series: [20442 + extra.cards, 287 + extra.codes.length],
    ar: [2664 + extra.ar, 100 + extra.arGroups],
    pack: [151, 9],
    pokemon: [pokemonCardCount, 1025],
    artist: [artistCardCount, artistGroupCount],
    people: [179, 9],
    trainerPokemon: [245 + extra.trainer, 172],
    fossil: [124 + extra.fossil, 26 + extra.fossilGroups],
    world: [198, 9],
    artThemes: [themeSlotCount, 12],
  };

  for (const [collectionId, [itemCount, groupCount]] of Object.entries(expected)) {
    assert.equal(metrics[collectionId]?.itemCount, itemCount, `${collectionId} item count`);
    assert.equal(metrics[collectionId]?.groupCount, groupCount, `${collectionId} group count`);
  }
  assert.equal(metrics.pack.promoItemCount, 329);
  assert.equal(metrics.pack.promoPackCount, 143);
  assert.equal(metrics.pack.promoCardCount, 186);
});

test("repeated Korean series builds keep exclusions out of the active catalog without mutating cached sources", async () => {
  const catalog = context.window.DigitalCardBinder.catalog;
  const [base, legacy] = await Promise.all([
    catalog.json("./data/series.json"),
    catalog.json("./data/series-legacy.json"),
  ]);
  const excludedEntries = [
    ["S-P", "s-p_022/S-P"],
    ["SN", "sn_026/024"],
  ];
  const hasSourceCard = ([setCode, cardCode]) =>
    [...base, ...legacy].some((group) =>
      String(group.code).toLowerCase() === setCode.toLowerCase()
      && (group.cards || []).some((card) =>
        String(card.code).toLowerCase() === cardCode.toLowerCase()
      ),
    );
  assert.deepEqual(excludedEntries.map(hasSourceCard), [true, true]);

  // Repeated calls previously modified the shared JSON objects, causing
  // "Korean excluded item mapping does not match 2 records" on call #2.
  const first = await catalog.series();
  const second = await catalog.series();
  const [third, fourth] = await Promise.all([catalog.series(), catalog.series()]);
  for (const result of [first, second, third, fourth]) {
    assert.equal(result.reduce((total, group) => total + group.cards.length, 0), 20442 + extra.cards);
    for (const [setCode, cardCode] of excludedEntries) {
      assert.equal(result.some((group) =>
        String(group.code).toLowerCase() === setCode.toLowerCase()
        && group.cards.some((card) =>
          String(card.code).toLowerCase() === cardCode.toLowerCase(),
        ),
      ), false);
    }
  }
  // The cached raw catalog must retain excluded records on every rebuild.
  assert.deepEqual(excludedEntries.map(hasSourceCard), [true, true]);
  assert.notStrictEqual(first[0], second[0]);
  assert.notStrictEqual(first[0].cards[0], second[0].cards[0]);
});

test("Korean unreleased promo and duplicate Lightning Energy are excluded while legacy ownership remains readable", async () => {
  const series = await registry.loadCatalog("series");
  assert.equal(series.items.length, 20442 + extra.cards);
  assert.equal(series.items.some((item) => item.key.toLowerCase().includes("s-p_022/s-p")), false);
  assert.equal(series.items.some((item) => item.key.toLowerCase().includes("sn_026/024")), false);
  const lightning = series.items.find((item) => item.key.toLowerCase().includes("sn_025/024"));
  assert.ok(lightning, "Unique SN unnumbered Lightning Energy must remain");
  const oldKey = "SN::sn_026/024::25";
  const legacy = registry.resolveOverrides("series", series, { [oldKey]: { owned: true } });
  assert.equal(legacy.effectiveOverrides[lightning.key]?.owned, true);
  const latest = registry.resolveOverrides("series", series, {
    [oldKey]: { owned: true }, [lightning.key]: { owned: false }
  });
  assert.equal(latest.effectiveOverrides[lightning.key]?.owned, false);
});

test("all existing catalogs plus three Korean MEGA starter decks retain their expected item counts", async () => {
  const expected = {
    national: 1025,
    pack: 151,
    artist: artistCardCount,
    series: 20442 + extra.cards,
    pokemon: pokemonCardCount,
    ar: 2664 + extra.ar,
    people: 179,
    trainerPokemon: 245 + extra.trainer,
    fossil: 124 + extra.fossil,
    world: 198,
    artThemes: themeSlotCount,
  };
  for (const [collectionId, count] of Object.entries(expected)) {
    const catalog = await registry.loadCatalog(collectionId);
    assert.equal(catalog.items.length, count, collectionId);
    assert.equal(catalog.itemMap.size, count, `${collectionId} unique account keys`);
    assert.equal(
      registry.COLLECTIONS[collectionId].catalogCount,
      count,
      `${collectionId} public summary count`,
    );
    assert.equal(
      registry.COLLECTIONS[collectionId].catalogGroupCount,
      (await registry.loadCatalog(collectionId)).groups.length,
      `${collectionId} public group count`,
    );
  }
});

test("Pokemon collection resolves all 1,025 Korean species while preserving curated collection identities", async () => {
  const catalog = await registry.loadCatalog("pokemon");
  const expected = JSON.parse(await readFile(new URL("../data/pokedex.json", import.meta.url), "utf8"));
  const curated = JSON.parse(await readFile(new URL("../data/pokemon-collections.json", import.meta.url), "utf8"));
  assert.equal(catalog.groups.length, expected.records.length);
  assert.equal(catalog.items.length, pokemonCardCount);

  for (const record of expected.records) {
    const group = catalog.groups.find((item) => item.name === record.nameKo);
    assert.ok(group, "Missing National Dex species: " + record.nameKo);
    assert.ok(group.itemKeys.length > 0, "Missing Korean card records: " + record.nameKo);
  }
  const correctedSandyShocks = catalog.groups.find((item) => item.name === "모래털가죽");
  assert.equal(correctedSandyShocks.key, "모래털가족", "preserve legacy Firebase group identity");
  for (const species of ["주뱃", "우라오스", "모래털가족"]) {
    assert.ok(catalog.groups.find((item) => item.key === species)?.itemKeys.length > 0);
  }

  const originalGroup = curated.find((item) => item.name === "이상해씨");
  const originalCard = originalGroup.cards[0];
  const oldKey = context.window.DigitalCardBinder.cardIdentity.cardIdentity(
    "pokemon", originalGroup, originalCard, 0, 0,
  );
  assert.ok(catalog.itemMap.has(oldKey), "Previously collected curated cards must keep account keys");
});

test("popular art themes include regular C/U/R cards", async () => {
  const payload = JSON.parse(await readFile(new URL("../data/art-themes.json", import.meta.url), "utf8"));
  for (const code of ["sunset", "reflections", "food", "street", "work", "cameo"]) {
    const group = payload.groups.find((item) => item.code === code);
    assert.ok(group, `${code} theme missing`);
    assert.ok(
      group.cards.some((card) => ["C", "U", "R"].includes(String(card.rarity || "").toUpperCase())),
      `${code} must include regular-rarity cards`,
    );
  }
});

test("collection order follows the current main and theme navigation", () => {
  assert.deepEqual(
    [...registry.COLLECTION_ORDER],
    ["national", "series", "ar", "pack", "pokemon", "artist", "people", "trainerPokemon", "fossil", "world", "artThemes", "promo"],
  );
  assert.deepEqual(
    Array.from(
      registry.COLLECTION_ORDER,
      (id) => String(registry.COLLECTIONS[id].number),
    ),
    ["01", "02", "03", "04", "05", "06", "07", "08", "09", "10", "11", "12"],
  );
});

test("fossil and world catalogs are first-class registry collections", async () => {
  const fossil = await registry.loadCatalog("fossil");
  const world = await registry.loadCatalog("world");

  assert.equal(fossil.items.length, 124 + extra.fossil);
  assert.equal(fossil.groups.length, 26 + extra.fossilGroups);
  assert.equal(world.items.length, 198);
  assert.equal(world.groups.length, 9);
  assert.equal(new Set(world.items.map((item) => item.key)).size, 198);
  assert.ok(world.items.every((item) => item.groupKey.startsWith("generation-")));
});

test("fossil registry identity preserves the previous Pokemon-mode override keys", async () => {
  const fossilData = JSON.parse(
    await readFile(new URL("../data/fossil.json", import.meta.url), "utf8"),
  );
  const group = fossilData.groups[0];
  const card = group.cards[0];
  assert.equal(
    registry.cardIdentity("fossil", group, card, 0, 0),
    registry.cardIdentity("pokemon", group, card, 0, 0),
  );
});

test("public projection summaries use the current catalog total", () => {
  const metrics = registry.publicProjectionMetrics({
    collectionId: "series",
    ownedKeys: ["series-card-1", "series-card-2", "series-card-2"],
    ownedCount: 3,
    totalCount: 4103,
    promoOwnedKeys: [],
  });

  assert.deepEqual(JSON.parse(JSON.stringify(metrics)), {
    ownedCount: 2,
    totalCount: 20442 + extra.cards,
    promoOwnedCount: 0,
  });
});

test("removing the non-existent M1L 093 preserves every later collection key", async () => {
  const groups = JSON.parse(await readFile(new URL("../data/series.json", import.meta.url), "utf8"));
  const megaBrave = groups.find((group) => group.code === "m1L");
  assert.equal(megaBrave.title, "메가브레이브 (92/063)");
  assert.equal(megaBrave.cards.length, 92);
  assert.ok(!megaBrave.cards.some((card) => card.code === "m1l_093/063"));

  const catalog = await registry.loadCatalog("series");
  for (const [index, code, originalIndex] of [
    [89, "m1l_087/063", 90],
    [90, "m1l_088/063", 91],
    [91, "m1l_089/063", 92],
  ]) {
    const card = megaBrave.cards[index];
    assert.equal(card.code, code);
    assert.equal(card.accountIndex, originalIndex);
    assert.equal(card.order, index + 1);
    assert.ok(catalog.itemMap.has(`m1L::${code}::${originalIndex}`));
    assert.ok(!catalog.itemMap.has(`m1L::${code}::${index}`));
  }
});

test("existing nonempty top-level catalog group counts reflect three new released MEGA starter decks", async () => {
  const expected = {
    national: 9,
    pack: 9,
    artist: artistGroupCount,
    series: 287 + extra.codes.length,
    pokemon: 1025,
    ar: 100 + extra.arGroups,
    people: 9,
    trainerPokemon: 172,
    fossil: 26 + extra.fossilGroups,
    world: 9,
    artThemes: 12,
  };
  for (const [collectionId, count] of Object.entries(expected)) {
    const catalog = await registry.loadCatalog(collectionId);
    assert.equal(catalog.groups.length, count, collectionId);
  }
});

test("series catalog includes complete sv5a and sv8a sets in release order", async () => {
  const groups = JSON.parse(
    await readFile(new URL("../data/series.json", import.meta.url), "utf8"),
  );
  const expectations = [
    {
      code: "sv5a",
      previous: "sv5M",
      next: "sv6",
      count: 96,
      denominator: "066",
      imageCode: "SV5a",
    },
    {
      code: "sv8a",
      previous: "sv8",
      next: "sv9",
      count: 237,
      denominator: "187",
      imageCode: "SV8a",
    },
  ];

  for (const expectation of expectations) {
    const index = groups.findIndex((group) => group.code === expectation.code);
    assert.notEqual(index, -1, expectation.code);
    assert.equal(groups[index - 1]?.code, expectation.previous);
    assert.equal(groups[index + 1]?.code, expectation.next);

    const cards = groups[index].cards;
    assert.equal(cards.length, expectation.count, expectation.code);
    cards.forEach((card, cardIndex) => {
      const number = String(cardIndex + 1).padStart(3, "0");
      assert.equal(
        card.code,
        `${expectation.code}_${number}/${expectation.denominator}`,
      );
      assert.equal(card.order, cardIndex + 1);
      assert.equal(
        card.image,
        `https://cards.image.pokemonkorea.co.kr/data/wmimages/SV/${expectation.imageCode}/${expectation.imageCode}_${number}.png`,
      );
    });
  }
});

test("every series card has a real display name instead of a numeric code", async () => {
  const groups = JSON.parse(
    await readFile(new URL("../data/series.json", import.meta.url), "utf8"),
  );

  for (const group of groups) {
    for (const card of group.cards) {
      const displayName = String(card.name || card.pokemonName || "").trim();
      assert.notEqual(displayName, "", card.code);
      assert.notEqual(displayName, card.code, card.code);
    }
  }

  const seriesCatalog = await registry.loadCatalog("series");
  assert.equal(
    seriesCatalog.items.some((item) => item.name === "sv8_095/106"),
    false,
  );
});

test("Korean s8b gold UR images and printed identities are preserved instead of incorrectly mapped basic Energy files", async () => {
  const groups = JSON.parse(await readFile(new URL("../data/series.json", import.meta.url), "utf8"));
  const s8b = groups.find((group) => String(group.code).toLowerCase() === "s8b");
  assert.ok(s8b && s8b.cards.length === 293, "VMAX Climax master must contain all 293 canonical slots");
  const expectedNames = [
    "백마 버드렉스 VMAX", "피카츄 VMAX", "뮤 VMAX", "흑마 버드렉스 VMAX",
    "일격 우라오스 VMAX", "연격 우라오스 VMAX", "레쿠쟈 VMAX", "두랄루돈 VMAX"
  ];
  for (let i = 0; i < 8; i++) {
    const number = 278 + i;
    const card = s8b.cards.find((x) => String(x.code).toLowerCase() === "s8b_" + number + "/184");
    assert.equal(card?.name, expectedNames[i], "Correct Korean UR identity " + number);
    assert.equal(card?.rarity, "UR");
    assert.equal(card?.image, "https://digital-card-binder.github.io/assets/cards/s8b-ur-korean/" + number + ".webp");
    assert.match(card?.sourceImage || "", /^https:\/\/(?!cards[.]image[.]pokemonkorea[.]co[.]kr\/data\/wmimages\/S\/S8b\/S8b_)/);
    const bytes = await readFile(new URL("../assets/cards/s8b-ur-korean/" + number + ".webp", import.meta.url));
    assert.equal(bytes.subarray(0, 4).toString(), "RIFF", "Valid locally owned UR image " + number);
    assert.equal(bytes.subarray(8, 12).toString(), "WEBP");
  }
  for (let n = 286; n <= 293; n++) {
    const card = s8b.cards.find((x) => String(x.code).toLowerCase() === "s8b_" + n + "/184");
    assert.match(card?.name || "", /No[.]/, "Separate unnumbered energy slot " + n);
  }
});

test("series catalog contains the complete Korean S and SM box catalogs", async () => {
  const groups = JSON.parse(
    await readFile(new URL("../data/series.json", import.meta.url), "utf8"),
  );
  const swordShield = groups.filter((group) => group.era === "S");
  const sunMoon = groups.filter((group) => group.era === "SM");

  assert.equal(swordShield.length, 60);
  assert.equal(sunMoon.length, 49);
  assert.equal(
    [...swordShield, ...sunMoon].reduce(
      (total, group) => total + group.cards.length,
      0,
    ),
    8719,
  );

  for (const group of swordShield) {
    assert.ok(group.displayName, `${group.code}: display name`);
    assert.ok(group.sourceProducts.length >= 1, `${group.code}: source product`);
    assert.equal(
      new Set(group.cards.map((card) => card.code)).size,
      group.cards.length,
      `${group.code}: one slot per printed set code and card number`,
    );
    for (const card of group.cards) {
      // S-P 022 now uses Pokemon Korea's authentic Korean event preview (physical distribution separately unverified).
      if (group.code === "S-P" && /^s-p_022\/S-P$/i.test(card.code)) {
        assert.equal(card.image, "https://digital-card-binder.github.io/assets/cards/s-p-korean-promo/022-korean.webp", card.code);
        assert.equal(card.source, "https://pokemonkorea.co.kr/pkl2020_s2_card", card.code);
        const imageBytes = await readFile(new URL("../assets/cards/s-p-korean-promo/022-korean.webp", import.meta.url));
        assert.equal(imageBytes.subarray(0, 4).toString(), "RIFF");
      } else {
        assert.match(
          card.image,
          /^https:\/\/(?:cards[.]image[.]pokemonkorea[.]co[.]kr|static[.]tcgexchange[.]kr|dcb-card-images-(?:legacy|modern)-2026[.]pages[.]dev|digital-card-binder[.]github[.]io\/assets\/cards\/s8b-ur-korean|digital-card-binder[.]github[.]io\/assets\/cards\/s8-korean-rare|digital-card-binder[.]github[.]io\/assets\/cards\/s7d-korean-rare|digital-card-binder[.]github[.]io\/assets\/cards\/s6a-korean-rare|digital-card-binder[.]github[.]io\/assets\/cards\/s6k-korean-rare|digital-card-binder[.]github[.]io\/assets\/cards\/s6h-korean-rare|digital-card-binder[.]github[.]io\/assets\/cards\/korean-retail-sources-20261016)\//,
          card.code,
        );
      }
      assert.match(
        card.source,
        /^https:\/\/(?:pokemonkorea[.]co[.]kr\/pkl2020_s2_card|pokemoncard[.]co[.]kr\/cards\/detail\/|www[.]dogam[.]app\/(?:cards|sets)\/)/,
        card.code,
      );
    }
  }

  for (const group of sunMoon) {
    assert.ok(group.displayName, `${group.code}: display name`);
    assert.equal(
      new Set(group.cards.map((card) => card.code)).size,
      group.cards.length,
      `${group.code}: one slot per Korean catalog card`,
    );
    for (const card of group.cards) {
      assert.match(
        card.image,
        /^https:\/\/(?:cards[.]image[.]pokemonkorea[.]co[.]kr|static[.]tcgexchange[.]kr|tcgbox[.]co[.]kr|k-tcgpanda[.]com|digital-card-binder[.]github[.]io\/assets\/cards\/(?:sm1plus-korean|sm2k-korean|korean-sm-restored))\//,
        card.code,
      );
    }
  }

  const group = (code) => groups.find((item) => item.code === code);
  assert.equal(group("s4a").cards.length, 330, "different shiny card numbers stay separate");
  assert.equal(group("s9a").cards.length, 93, "same-number parallel foils collapse");
  assert.equal(group("sm4+").cards.length, 125, "Korean GX Battle Boost catalog is complete");
  assert.equal(group("sm7a").cards.length, 73, "Korean Plasma Spark catalog is complete");
  assert.equal(group("sm12a").cards.length, 235, "Korean Tag All Stars catalog is complete");
  assert.equal(group("SMP").cards.length, 249, "Korean SM promo catalog is included");
});

test("legacy eras do not mutate the corrected SV, MEGA, or starter catalog", async () => {
  const groups = JSON.parse(
    await readFile(new URL("../data/series.json", import.meta.url), "utf8"),
  );
  const preserved = groups.filter(
    (group) => group.era !== "S" && group.era !== "SM",
  );
  assert.equal(preserved.length, 79 + extra.codes.length); // +9 30th 카드 세트 (2026-11-27), +1 프리미엄 덱 세트 MF (2026-12-09), +1 스페셜 덱 세트 MG (2026-12-11)
  assert.equal(
    preserved.reduce((total, group) => total + group.cards.length, 0),
    7053 + extra.cards, // 신규 2027 코리안리그 시즌2 프로모 4장 포함
  );
  const m6 = groups.find((group) => group.code === "m6");
  assert.equal(m6?.cards.length, 113);
  assert.equal(m6?.cards[0]?.code, "m6_001/076");
  assert.equal(m6?.cards.at(-1)?.code, "m6_113/076");
});

test("series trainer corrections match the reviewed Korean card names", async () => {
  const groups = JSON.parse(
    await readFile(new URL("../data/series.json", import.meta.url), "utf8"),
  );
  const card = (groupCode, number) =>
    groups
      .find((group) => group.code === groupCode)
      .cards.find((item) => item.code.includes(`_${number}/`));

  assert.equal(card("sv1S", "070").name, "친구수첩");
  assert.equal(card("sv4K", "059").name, "대지의 그릇");
  assert.equal(card("sv8", "095").name, "미라클인터컴");
  assert.equal(card("sv8", "095").pokemonName, undefined);
  assert.equal(card("sv11W", "082").name, "브레이브뱅글");
  assert.equal(card("m2a", "166").name, "풍선");
  assert.equal(card("m4", "082").name, "버블 물 에너지");
  assert.equal(card("m5", "107").name, "호쾌봄");

  const m5 = groups.find((group) => group.code === "m5");
  assert.equal(m5.title, "어비스아이 (118/081)");
  assert.equal(m5.cards.length, 118);
  assert.equal(m5.cards.at(-1).code, "m5_118/081");
});

test("legacy national projection matches the current baseline without private fields", async () => {
  const projection = await registry.buildProjection(
    "national",
    {
      baseMode: "legacy",
      email: "private@example.com",
      overrides: {
        "1": {
          owned: true,
          note: "private note",
          quantity: 8,
          tradeStatus: "sale",
        },
      },
    },
    "abc123def456",
  );
  assert.equal(projection.totalCount, 1025);
  assert.ok(projection.ownedCount > 0);
  assert.deepEqual(
    Object.keys(projection).sort(),
    [
      "collectionId",
      "ownedCount",
      "ownedKeys",
      "promoOwnedCount",
      "promoOwnedKeys",
      "publicId",
      "schemaVersion",
      "totalCount",
    ].sort(),
  );
  assert.equal(JSON.stringify(projection).includes("private@example.com"), false);
  assert.equal(JSON.stringify(projection).includes("private note"), false);
  assert.equal(JSON.stringify(projection).includes("tradeStatus"), false);
  assert.equal(JSON.stringify(projection).includes("quantity"), false);
});

test("pack projection keeps every official promo item and excludes custom promo details", async () => {
  const promoPayload = JSON.parse(
    await readFile(new URL("../data/promo-packs.json", import.meta.url), "utf8"),
  );
  const promos = Array.isArray(promoPayload)
    ? promoPayload
    : [
        ...(promoPayload.packs || []),
        ...(promoPayload.cards || []),
      ];
  const projection = await registry.buildProjection(
    "pack",
    {
      baseMode: "empty",
      ownedPromoPackIds: promos.map((item) => item.id),
      customPromoPacks: [
        { id: "private-custom", note: "private", imageUrl: "private" },
      ],
    },
    "abc123def456",
  );
  assert.equal(promos.length, 329);
  assert.equal(projection.promoOwnedCount, 329);
  assert.equal(projection.promoOwnedKeys.includes("promo-card-s-p-008"), true);
  assert.equal(projection.promoOwnedKeys.includes("private-custom"), false);
  assert.equal(JSON.stringify(projection).includes("private"), false);
});

test("theme dex public projection leaves out hidden themes", async () => {
  const catalog = await registry.loadCatalog("artThemes");
  const sleeping = catalog.items.filter((item) => item.groupKey === "sleeping");
  const night = catalog.items.filter((item) => item.groupKey === "night");
  assert.ok(sleeping.length > 0 && night.length > 0);
  const overrides = {};
  for (const item of [sleeping[0], night[0]]) overrides[item.key] = { owned: true };
  const source = { baseMode: "empty", overrides };

  const all = await registry.buildProjection("artThemes", source, "abc123def456");
  assert.equal(all.totalCount, catalog.items.length);
  assert.equal(all.ownedCount, 2);
  assert.deepEqual([...all.hiddenGroups], []);

  const partial = await registry.buildProjection("artThemes", source, "abc123def456", {
    hiddenGroups: ["night", "bad value!", "night"],
  });
  assert.deepEqual([...partial.hiddenGroups], ["night"]);
  assert.equal(partial.themeCounts.some((entry) => entry.c === "night"), false);
  const sleepingCount = partial.themeCounts.find((entry) => entry.c === "sleeping");
  assert.deepEqual({ ...sleepingCount }, { c: "sleeping", n: "잠자는 포켓몬", o: 1, t: sleeping.length });
  assert.equal(partial.themeCounts.reduce((sum, entry) => sum + entry.t, 0), partial.totalCount);
  assert.equal(partial.totalCount, catalog.items.length - night.length);
  assert.deepEqual([...partial.ownedKeys], [sleeping[0].key]);
  assert.equal(partial.ownedCount, 1);
  // 부분 공개 사본의 총 장수는 저장된 값을 쓴다.
  assert.equal(registry.publicProjectionMetrics(partial).totalCount, partial.totalCount);
  assert.equal(registry.publicProjectionMetrics(all).totalCount, catalog.items.length);

  // 다른 도감은 숨김 옵션의 영향을 받지 않는다.
  const series = await registry.buildProjection("series", { baseMode: "empty", overrides: {} }, "abc123def456", {
    hiddenGroups: ["night"],
  });
  assert.equal("hiddenGroups" in series, false);

  const groups = await registry.themeGroups();
  const eeveeGroup = groups.find((group) => group.code === "eevee");
  assert.equal(groups.length, themeData.groups.length + 1);
  assert.equal(eeveeGroup.count, 84);
  assert.equal(
    groups.filter((group) => group.code !== "eevee").reduce((total, group) => total + group.count, 0),
    catalog.items.length,
  );
  assert.deepEqual([...registry.normalizeSetting("artThemes", { visibility: "public", hiddenGroups: ["night", "x y"] }).hiddenGroups], ["night"]);
  assert.equal("hiddenGroups" in registry.normalizeSetting("series", { visibility: "public", hiddenGroups: ["night"] }), false);
});

test("eevee dex is published only when eeveePublic is on and never mixes into theme keys", async () => {
  const eeveeData = JSON.parse(await readFile(new URL("../data/eevee-dex.json", import.meta.url), "utf8"));
  const identity = context.window.DigitalCardBinder.cardIdentity;
  const firstKey = identity.cardIdentity("artThemes", eeveeData.groups[0], eeveeData.groups[0].cards[0], 0, 0);
  const source = { baseMode: "empty", overrides: { [firstKey]: { owned: true } } };

  const off = await registry.buildProjection("artThemes", source, "abc123def456", {});
  assert.equal("eeveeOwnedKeys" in off, false);
  assert.equal(off.ownedKeys.includes(firstKey), false);

  const on = await registry.buildProjection("artThemes", source, "abc123def456", { eeveePublic: true });
  assert.deepEqual([...on.eeveeOwnedKeys], [firstKey]);
  assert.equal(on.eeveeTotalCount, 84);
  assert.equal(on.ownedKeys.includes(firstKey), false);

  assert.equal(registry.normalizeSetting("artThemes", { visibility: "public", eeveePublic: true }).eeveePublic, true);
  assert.equal(registry.normalizeSetting("artThemes", { visibility: "public" }).eeveePublic, false);
  assert.deepEqual([...registry.cleanHiddenGroups(["eevee", "night"])], ["night"]);
});

test("the same physical card remains independent across catalogs", async () => {
  const nationalCatalog = await registry.loadCatalog("national");
  const artistCatalog = await registry.loadCatalog("artist");
  const nationalKey = nationalCatalog.items[0].key;
  const artistKey = artistCatalog.items[0].key;
  const national = await registry.ownershipFor("national", {
    baseMode: "empty",
    overrides: { [nationalKey]: { owned: true } },
  });
  const artist = await registry.ownershipFor("artist", {
    baseMode: "empty",
    overrides: { [artistKey]: { owned: false } },
  });
  assert.equal(national.ownedKeys.includes(nationalKey), true);
  assert.equal(artist.ownedKeys.includes(artistKey), false);
});

test("legacy series and artist override keys reconnect to one current card without rewriting storage", async () => {
  const seriesCatalog = await registry.loadCatalog("series");
  const series = registry.resolveOverrides("series", seriesCatalog, {
    "sv5M::sv5m_067/071::69": { owned: true },
  });
  assert.deepEqual(JSON.parse(JSON.stringify(series.reconnectedKeys)), [
    {
      legacyKey: "sv5M::sv5m_067/071::69",
      currentKey: "sv5M::sv5m_067/071::66",
      status: "compatibility",
    },
  ]);
  assert.equal(series.effectiveOverrides["sv5M::sv5m_067/071::66"].owned, true);
  assert.deepEqual([...series.orphanKeys], []);

  const artistCatalog = await registry.loadCatalog("artist");
  const akira = registry.resolveOverrides("artist", artistCatalog, {
    "AKIRA EGAWA::M3::024/080 U::1": { owned: true },
  });
  assert.equal(
    akira.reconnectedKeys[0]?.currentKey,
    "AKIRA EGAWA::M3::024/080 U::2",
  );
  assert.equal(akira.orphanKeys.length, 0);

  const narumi = registry.resolveOverrides("artist", artistCatalog, {
    "Narumi Sato::s5R::041/070 U::1": { owned: true },
  });
  assert.equal(
    narumi.reconnectedKeys[0]?.currentKey,
    "Narumi Sato::S5::041/070 U::69",
  );
  assert.equal(
    narumi.effectiveOverrides["Narumi Sato::S5::041/070 U::69"].owned,
    true,
  );
  assert.equal(narumi.orphanKeys.length, 0);
});

test("compatibility resolver refuses ambiguous matches and unrelated shared-document namespaces", async () => {
  const ambiguousCatalog = {
    itemMap: new Map(),
    compatibilityMap: new Map([
      ["series::svx::svx_001/001", new Set(["current-a", "current-b"])],
    ]),
  };
  const ambiguous = registry.resolveOverrides("series", ambiguousCatalog, {
    "svx::svx_001/001::0": { owned: true },
  });
  assert.deepEqual([...ambiguous.orphanKeys], ["svx::svx_001/001::0"]);
  assert.equal(ambiguous.reconnectedKeys.length, 0);
  assert.equal(ambiguous.conflicts.length, 1);

  const pokemonCatalog = await registry.loadCatalog("pokemon");
  const sharedNamespace = registry.resolveOverrides("pokemon", pokemonCatalog, {
    "trainerPokemon::red::001/100::7": { owned: true },
  });
  assert.deepEqual(
    [...sharedNamespace.orphanKeys],
    ["trainerPokemon::red::001/100::7"],
  );
  assert.equal(sharedNamespace.reconnectedKeys.length, 0);
});

test("people ownership stays inside nationalDex peopleOwned", async () => {
  const catalog = await registry.loadCatalog("people");
  const personId = catalog.items[0].key;
  const owned = await registry.ownershipFor("people", {
    overrides: { [personId]: { owned: true } },
    peopleOwned: { [personId]: true },
  });
  assert.deepEqual([...owned.ownedKeys], [personId]);
});

test("dashboard defaults cover all eleven registered dexes", () => {
  for (const collectionId of registry.COLLECTION_ORDER) {
    const setting = registry.defaultSetting(collectionId);
    assert.equal(
      setting.dashboardVisible,
      collectionId !== "people" && collectionId !== "artThemes",
      collectionId,
    );
    assert.equal(setting.visibility, "private");
  }
  assert.equal(registry.COLLECTIONS.fossil.number, "09");
  assert.equal(registry.COLLECTIONS.world.number, "10");
  assert.equal(registry.COLLECTIONS.world.documentId, "worldDex");
  assert.equal(registry.COLLECTIONS.artThemes.number, "11");
  assert.equal(registry.COLLECTIONS.artThemes.documentId, "artThemesDex");
  // 테마 도감도 공개 설정 화면에 나타나야 한다.
  for (const collectionId of registry.COLLECTION_ORDER) {
    assert.notEqual(registry.COLLECTIONS[collectionId].settingsVisible, false, collectionId);
  }
});

test("custom dex extension exposes dashboard ownership with per-dex keys", async () => {
  const customSource = await readFile(
    new URL("../custom-sharing.js", import.meta.url),
    "utf8",
  );
  const customRegistry = {
    COLLECTION_ORDER: ["national"],
    COLLECTIONS: { national: {} },
    supportedCollectionId: () => false,
    ownershipFor: async () => ({ catalog: { items: [] }, ownedKeys: [] }),
    buildProjection: async () => ({}),
    extendBuildProjection(handler) {
      const previous = customRegistry.buildProjection;
      customRegistry.buildProjection = (collectionId, sourceDocument, publicId, options) =>
        handler(
          { collectionId, sourceDocument, publicId, options },
          () => previous(collectionId, sourceDocument, publicId, options),
        );
    },
  };
  const customContext = {
    console,
    window: { CollectorCollectionRegistry: customRegistry },
  };
  vm.createContext(customContext);
  vm.runInContext(customSource, customContext);

  const ownership = customRegistry.customOwnership({
    customDexes: {
      fire: {
        id: "fire",
        title: "불꽃 도감",
        cards: [
          { key: "sv1::001", owned: true },
          { key: "sv1::002", owned: false },
          { key: "sv1::002", owned: true },
        ],
      },
      favorites: {
        id: "favorites",
        title: "최애 도감",
        cards: [{ key: "sv1::001", owned: true }],
      },
    },
  });

  assert.deepEqual(customRegistry.COLLECTION_ORDER, ["national", "custom"]);
  assert.equal(customRegistry.COLLECTIONS.custom.defaultDashboardVisible, true);
  assert.equal(ownership.catalog.items.length, 3);
  assert.equal(ownership.catalog.groups.length, 2);
  assert.deepEqual(
    [...ownership.ownedKeys],
    ["fire::sv1::001", "favorites::sv1::001"],
  );
});

test("legacy link-only settings are treated as private without changing card data", () => {
  const setting = registry.normalizeSetting("national", {
    dashboardVisible: true,
    visibility: "unlisted",
    shareId: "AbCdEfGhIjKlMnOpQrStUvWxYz012345",
  });
  assert.equal(setting.dashboardVisible, true);
  assert.equal(setting.visibility, "private");
  assert.equal(setting.shareId, "");
});


test("trainer Pokemon reuses authorized Pokemon storage with an isolated key namespace", async () => {
  const meta = registry.COLLECTIONS.trainerPokemon;
  assert.equal(meta.documentId, "pokemonCollectionsDex");
  const catalog = await registry.loadCatalog("trainerPokemon");
  assert.ok(catalog.items.length > 0);
  assert.ok(catalog.items.every((item) => item.key.startsWith("trainerPokemon::")));
});


test("world registry preserves all legacy place account keys and appends standalone Pokemon/people keys", async () => {
  const worldData = JSON.parse(
    await readFile(new URL("../data/world-exploration.json", import.meta.url), "utf8"),
  );
  const catalog = await registry.loadCatalog("world");
  assert.equal(catalog.items.length, 198);
  const firstGeneration = worldData.generations[0];
  const group = {
    code: "generation-1",
    name: "1세대 관동",
    cards: firstGeneration.slots.map((slot) => ({
      code: slot.id,
      name: slot.title,
      owned: false,
      slotId: slot.id,
    })),
  };
  for (let index = 0; index < group.cards.length; index += 1) {
    const legacyKey = registry.cardIdentity("world", group, group.cards[index], 0, index);
    assert.ok(catalog.itemMap.has(legacyKey), `legacy world key missing: ${legacyKey}`);
  }
  assert.ok(catalog.items.some((item) => item.key.includes("world-pokemon-") && item.name === "피카츄"));
  assert.ok(catalog.items.some((item) => item.key.includes("world-person-") && item.name === "레드"));
});

test("extendBuildProjection always forwards every argument, including options, down the chain", async () => {
  const original = registry.buildProjection;
  const seen = [];
  try {
    registry.buildProjection = async (...args) => {
      seen.push(args);
      return { base: true };
    };
    registry.extendBuildProjection(async (_context, next) => ({ ...(await next()), first: true }));
    registry.extendBuildProjection(async (_context, next) => ({ ...(await next()), second: true }));

    const options = { hiddenGroups: ["sleeping"], eeveePublic: true };
    const result = await registry.buildProjection("artThemes", { a: 1 }, "abcdefghijkl", options);

    assert.deepEqual(result, { base: true, first: true, second: true });
    assert.equal(seen.length, 1);
    assert.equal(seen[0][0], "artThemes");
    assert.deepEqual(seen[0][1], { a: 1 });
    assert.equal(seen[0][2], "abcdefghijkl");
    assert.equal(seen[0][3], options);
  } finally {
    registry.buildProjection = original;
  }
});

test("promo dex is an independent catalog built from the series promo cards", async () => {
  const promo = await registry.loadCatalog("promo");
  const promoData = JSON.parse(
    await readFile(new URL("../data/promo.json", import.meta.url), "utf8"),
  );
  const series = JSON.parse(
    await readFile(new URL("../data/series.json", import.meta.url), "utf8"),
  );
  const expected = ["SV-P", "M-P", "S-P", "SMP"].reduce(
    (sum, code) => sum + series.find((group) => group.code === code).cards.length,
    0,
  );
  assert.equal(promo.items.length, expected);
  assert.equal(promoData.total, expected);
  assert.equal(new Set(promo.items.map((item) => item.key)).size, expected);
  assert.ok(promo.groups.every((group) => String(group.key).startsWith("PROMO-")));
  assert.equal(registry.COLLECTIONS.promo.href, "./promo.html");
  assert.equal(registry.COLLECTIONS.promo.documentId, "pokemonCollectionsDex");
});


test("stage 3: shared collection document namespaces stay independent after ownership changes", async () => {
  const ids = ["pokemon", "trainerPokemon", "fossil", "promo"];
  const catalogs = await Promise.all(ids.map(id => registry.loadCatalog(id)));
  const keys = catalogs.map(catalog => catalog.items[0].key);
  assert.equal(new Set(keys).size, ids.length);
  const source = { baseMode: "empty", overrides: {} };
  for (let i = 0; i < ids.length; i++) {
    source.overrides[keys[i]] = { owned: true };
    for (let j = 0; j < ids.length; j++) {
      const current = await registry.ownershipFor(ids[j], source);
      assert.equal(current.ownedKeys.includes(keys[j]), j <= i, ids[j]);
      for (let k = 0; k < ids.length; k++) {
        if (k !== j) assert.equal(current.ownedKeys.includes(keys[k]), false, ids[j] + " mixed with " + ids[k]);
      }
    }
  }
  source.overrides[keys[1]] = { owned: false };
  for (let i = 0; i < ids.length; i++) {
    const current = await registry.ownershipFor(ids[i], source);
    assert.equal(current.ownedKeys.includes(keys[i]), i !== 1, ids[i]);
  }
});
