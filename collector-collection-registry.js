"use strict";

(function () {
  const CONFIG = window.POKEMON_DEX_FIREBASE || {};
  const catalogService = window.DigitalCardBinder?.catalog;
  const identityService = window.DigitalCardBinder?.cardIdentity;
  if (!catalogService || !identityService) {
    throw new Error("공통 도감 코어를 불러오지 못했습니다.");
  }

  function catalogMetric(collectionId) {
    const metric = catalogService.catalogMetrics?.[collectionId];
    if (!metric || typeof metric !== "object") {
      throw new Error(`도감 집계 메타데이터를 확인할 수 없습니다: ${collectionId}`);
    }
    return metric;
  }

  function catalogCount(collectionId) {
    const value = Number(catalogMetric(collectionId).itemCount);
    if (!Number.isInteger(value) || value < 0) {
      throw new Error(`도감 카드 수를 확인할 수 없습니다: ${collectionId}`);
    }
    return value;
  }

  function catalogGroupCount(collectionId) {
    const value = Number(catalogMetric(collectionId).groupCount);
    if (!Number.isInteger(value) || value < 0) {
      throw new Error(`도감 그룹 수를 확인할 수 없습니다: ${collectionId}`);
    }
    return value;
  }
  const COLLECTION_ORDER = [
    "national",
    "series",
    "ar",
    "pack",
    "pokemon",
    "artist",
    "people",
    "trainerPokemon",
    "fossil",
    "world",
    "artThemes",
    "promo",
  ];
  const COLLECTIONS = {
    national: {
      number: "01",
      title: "전국도감",
      description: "1세대부터 9세대까지",
      href: "./national.html",
      documentId: CONFIG.userDocument || "nationalDex",
      unit: "종",
      catalogCount: catalogCount("national"),
      catalogGroupCount: catalogGroupCount("national"),
      defaultDashboardVisible: true,
    },
    pack: {
      number: "04",
      title: "팩 전종수집",
      description: "S · SV · M 확장팩",
      href: "./packs.html",
      documentId: "packDex",
      unit: "팩",
      catalogCount: catalogCount("pack"),
      catalogGroupCount: catalogGroupCount("pack"),
      defaultDashboardVisible: true,
    },
    artist: {
      number: "06",
      title: "작가 도감",
      description: "일러스트레이터별 카드",
      href: "./artists.html",
      documentId: "artistDex",
      unit: "장",
      catalogCount: catalogCount("artist"),
      catalogGroupCount: catalogGroupCount("artist"),
      defaultDashboardVisible: true,
    },
    series: {
      number: "02",
      title: "시리즈 도감",
      description: "확장팩별 카드 목록",
      href: "./series.html",
      documentId: "seriesDex",
      unit: "장",
      catalogCount: catalogCount("series"),
      catalogGroupCount: catalogGroupCount("series"),
      defaultDashboardVisible: true,
    },
    pokemon: {
      number: "05",
      title: "포켓몬 컬렉션",
      description: "좋아하는 포켓몬별 카드",
      href: "./pokemon-collections.html",
      documentId: "pokemonCollectionsDex",
      unit: "장",
      catalogCount: catalogCount("pokemon"),
      catalogGroupCount: catalogGroupCount("pokemon"),
      defaultDashboardVisible: true,
    },
    ar: {
      number: "03",
      title: "레어리티도감",
      description: "SV · M 시리즈 AR",
      href: "./ar.html",
      documentId: "arDex",
      unit: "장",
      catalogCount: catalogCount("ar"),
      catalogGroupCount: catalogGroupCount("ar"),
      defaultDashboardVisible: true,
    },
    people: {
      number: "07",
      title: "인물도감",
      description: "트레이너·주요 인물 아카이브",
      href: "./people.html",
      documentId: CONFIG.userDocument || "nationalDex",
      unit: "명",
      catalogCount: catalogCount("people"),
      catalogGroupCount: catalogGroupCount("people"),
      defaultDashboardVisible: false,
    },
    trainerPokemon: {
      number: "08",
      title: "트레이너 × 포켓몬",
      description: "인물과 포켓몬이 함께 등장하는 일러스트",
      href: "./trainer-pokemon.html",
      documentId: "pokemonCollectionsDex",
      unit: "장",
      catalogCount: catalogCount("trainerPokemon"),
      catalogGroupCount: catalogGroupCount("trainerPokemon"),
      defaultDashboardVisible: true,
    },
    fossil: {
      number: "09",
      title: "화석 도감",
      description: "화석과 발굴 장면을 모은 카드",
      href: "./fossil.html",
      documentId: "pokemonCollectionsDex",
      unit: "장",
      catalogCount: catalogCount("fossil"),
      catalogGroupCount: catalogGroupCount("fossil"),
      defaultDashboardVisible: true,
    },
    world: {
      number: "10",
      title: "월드탐험도감",
      description: "지역별 장소·포켓몬·인물 탐험 허브",
      href: "./world.html",
      documentId: "worldDex",
      unit: "개",
      catalogCount: catalogCount("world"),
      catalogGroupCount: catalogGroupCount("world"),
      defaultDashboardVisible: true,
    },
    promo: {
      number: "12",
      title: "프로모 도감",
      description: "SV·MEGA·S·SM 프로모 카드를 따로 수집",
      href: "./promo.html",
      documentId: "pokemonCollectionsDex",
      unit: "장",
      catalogCount: catalogCount("promo"),
      catalogGroupCount: catalogGroupCount("promo"),
      defaultDashboardVisible: true,
    },
    artThemes: {
      number: "11",
      title: "아트 테마 도감",
      description: "잠·연결·진화·밤·풍경·컬러",
      href: "./art-themes.html",
      documentId: "artThemesDex",
      unit: "장",
      catalogCount: catalogCount("artThemes"),
      catalogGroupCount: catalogGroupCount("artThemes"),
      defaultDashboardVisible: false,
      navigationVisible: false,
    },
  };
  const catalogPromises = new Map();
  let promoIdsPromise = null;

  function cleanString(value) {
    return String(value || "").trim();
  }

  function supportedCollectionId(value) {
    return Object.prototype.hasOwnProperty.call(COLLECTIONS, value);
  }

  function groupIdentity(group, groupIndex) {
    return identityService.groupIdentity(group, groupIndex);
  }

  function cardIdentity(collectionId, group, card, groupIndex, cardIndex) {
    return identityService.cardIdentity(
      collectionId,
      group,
      card,
      groupIndex,
      cardIndex,
    );
  }

  async function loadPackCatalog() {
    const response = await fetch("./packs.js", { cache: "no-store" });
    if (!response.ok) throw new Error(`./packs.js ${response.status}`);
    const source = await response.text();
    const items = [];
    const pattern = /\["([^"]+)","([^"]+)","([^"]+)",([01])\]/g;
    let match;

    while ((match = pattern.exec(source))) {
      items.push({
        key: match[3],
        name: match[2],
        groupKey: match[1],
        groupName: `${match[1]} 시리즈`,
        baselineOwned: match[4] === "1",
      });
    }

    if (!items.length) throw new Error("팩도감 목록을 확인하지 못했습니다.");
    return makeCatalog("pack", items);
  }

  function makeCatalog(collectionId, items) {
    const groups = new Map();
    const compatibilityMap = new Map();
    for (const item of items) {
      if (!groups.has(item.groupKey)) {
        groups.set(item.groupKey, {
          key: item.groupKey,
          name: item.groupName,
          itemKeys: [],
        });
      }
      groups.get(item.groupKey).itemKeys.push(item.key);

      for (const compatibilityKey of item.compatibilityKeys || []) {
        if (!compatibilityMap.has(compatibilityKey)) {
          compatibilityMap.set(compatibilityKey, new Set());
        }
        compatibilityMap.get(compatibilityKey).add(item.key);
      }
    }
    return {
      collectionId,
      items,
      itemMap: new Map(items.map((item) => [item.key, item])),
      compatibilityMap,
      groups: [...groups.values()],
    };
  }

  async function buildCatalog(collectionId) {
    if (collectionId === "pack") return loadPackCatalog();

    if (collectionId === "national") {
      const data = await catalogService.json("./data/pokedex.json");
      return makeCatalog(
        collectionId,
        (data.records || []).map((record) => ({
          key: String(record.number),
          name: record.nameKo,
          groupKey: `generation-${record.generation}`,
          groupName: `${record.generation}세대 전국도감`,
          baselineOwned: Boolean(record.owned),
        })),
      );
    }

    if (collectionId === "people") {
      const data = await catalogService.json("./data/people.json");
      return makeCatalog(
        collectionId,
        (data.people || []).map((person) => ({
          key: String(person.id),
          name: person.nameKo,
          groupKey: `generation-${person.generation}`,
          groupName: `${person.generation}세대 인물도감`,
          baselineOwned: false,
        })),
      );
    }

    const pathByCollection = {
      artist: "./data/artists-lite.json",
      series: "./data/series-lite.json",
      pokemon: "./data/pokemon-collections.json",
      ar: "./data/ar.json",
      trainerPokemon: "./data/trainer-pokemon.json",
      fossil: "./data/fossil.json",
      promo: "./data/promo.json",
      world: "./data/world-exploration.json",
      artThemes: "./data/art-themes-lite.json",
    };
    let payload;
    if (collectionId === "pokemon") {
      payload = await catalogService.pokemonCollections();
    } else if (collectionId === "series") {
      payload = await catalogService.series();
    } else if (collectionId === "ar") {
      payload = await catalogService.ar();
    } else {
      payload = await catalogService.json(pathByCollection[collectionId]);
    }

    let sourceGroups;
    if (collectionId === "artist") {
      sourceGroups = payload.artists || [];
    } else if (collectionId === "trainerPokemon" || collectionId === "fossil" || collectionId === "promo") {
      sourceGroups = payload.groups || [];
    } else if (collectionId === "world") {
      sourceGroups = await catalogService.worldGroups();
    } else if (collectionId === "artThemes") {
      sourceGroups = payload.groups || [];
    } else {
      sourceGroups = payload || [];
    }
    const items = [];

    sourceGroups.forEach((group, groupIndex) => {
      const groupKey = groupIdentity(group, groupIndex);
      const groupName =
        collectionId === "artist"
          ? group.name
          : collectionId === "series"
            ? `${group.code || ""} ${group.title || ""}`.trim()
            : collectionId === "ar"
              ? `${group.code || ""} · ${group.title || ""}`.trim()
              : group.name || group.title || group.code;

      (group.cards || []).forEach((card, cardIndex) => {
        items.push({
          key: cardIdentity(collectionId, group, card, groupIndex, cardIndex),
          compatibilityKeys: identityService.cardCompatibilityKeys(
            collectionId,
            group,
            card,
            groupIndex,
            cardIndex,
          ),
          name: card.name || card.pokemonName || card.code || groupName,
          groupKey,
          groupName,
          groupCode: cleanString(group.code || ""),
          cardCode: cleanString(card.code || ""),
          baselineOwned: Boolean(card.owned),
          images: [card.originalImage, card.image].filter((value, index, all) => value && all.indexOf(value) === index),
        });
      });
    });
    return makeCatalog(collectionId, items);
  }

  // 홈 대시보드 전용: 진행률 계산에 필요한 키·그룹·호환 키만 담은 요약에서 같은 makeCatalog 로 카탈로그를 만든다.
  // 요약이 없거나 해당 도감이 빠져 있으면 전체 카탈로그(loadCatalog)로 대신한다. 요약과 전체 카탈로그가 같은지는 테스트가 보장한다.
  let summaryPromise = null;
  const summaryCatalogPromises = new Map();

  function loadSummaryCatalog(collectionId) {
    if (!supportedCollectionId(collectionId)) {
      return Promise.reject(new Error("지원하지 않는 도감입니다."));
    }
    if (!summaryCatalogPromises.has(collectionId)) {
      summaryCatalogPromises.set(collectionId, (async () => {
        try {
          summaryPromise ||= catalogService.json("./data/dashboard-catalog-summary.json");
          const entry = (await summaryPromise)?.collections?.[collectionId];
          if (!entry || !Array.isArray(entry.items) || !Array.isArray(entry.groups)) throw new Error("summary missing");
          return makeCatalog(collectionId, entry.items.map((row) => ({
            key: row[0],
            groupKey: entry.groups[row[1]][0],
            groupName: entry.groups[row[1]][1],
            baselineOwned: row[2] === 1,
            ...(row[3] ? { compatibilityKeys: row[3] } : {}),
          })));
        } catch (error) {
          console.warn(`${collectionId} 요약을 사용하지 못해 전체 카탈로그를 불러옵니다.`, error);
          return loadCatalog(collectionId);
        }
      })());
    }
    return summaryCatalogPromises.get(collectionId);
  }

  function loadCatalog(collectionId) {
    if (!supportedCollectionId(collectionId)) {
      return Promise.reject(new Error("지원하지 않는 도감입니다."));
    }
    if (!catalogPromises.has(collectionId)) {
      catalogPromises.set(
        collectionId,
        buildCatalog(collectionId).catch((error) => {
          catalogPromises.delete(collectionId);
          throw error;
        }),
      );
    }
    return catalogPromises.get(collectionId);
  }

  async function loadPromoIds() {
    if (!promoIdsPromise) {
      promoIdsPromise = catalogService.json("./data/promo-packs.json")
        .then((payload) => {
          const values = Array.isArray(payload)
            ? payload
            : [
                ...(Array.isArray(payload?.packs) ? payload.packs : []),
                ...(Array.isArray(payload?.cards) ? payload.cards : []),
              ];
          return new Set(
            values
              .map((item) => cleanString(item.id).toLowerCase())
              .filter(Boolean),
          );
        })
        .catch((error) => {
          promoIdsPromise = null;
          throw error;
        });
    }
    return promoIdsPromise;
  }

  function normalizedOverrides(source) {
    return source && typeof source === "object" && !Array.isArray(source)
      ? source
      : {};
  }

  function overrideOwned(value) {
    if (typeof value === "boolean") return value;
    if (!value || typeof value !== "object" || Array.isArray(value)) return null;
    return Boolean(value.owned);
  }

  function resolveOverrides(collectionId, catalog, sourceOverrides) {
    const overrides = normalizedOverrides(sourceOverrides);
    const effectiveOverrides = {};
    const reconnectedKeys = [];
    const orphanKeys = [];
    const conflicts = [];

    for (const [key, value] of Object.entries(overrides)) {
      if (catalog.itemMap.has(key)) effectiveOverrides[key] = value;
    }

    const pendingByTarget = new Map();
    for (const [legacyKey, value] of Object.entries(overrides)) {
      if (catalog.itemMap.has(legacyKey)) continue;

      const compatibilityKey = identityService.storedCompatibilityKey(
        collectionId,
        legacyKey,
      );
      if (!compatibilityKey) {
        orphanKeys.push(legacyKey);
        continue;
      }

      const targets = [...(catalog.compatibilityMap?.get(compatibilityKey) || [])];
      if (targets.length !== 1) {
        orphanKeys.push(legacyKey);
        if (targets.length > 1) {
          conflicts.push({
            legacyKeys: [legacyKey],
            candidateKeys: targets,
          });
        }
        continue;
      }

      const targetKey = targets[0];
      if (!pendingByTarget.has(targetKey)) pendingByTarget.set(targetKey, []);
      pendingByTarget.get(targetKey).push({ legacyKey, value });
    }

    for (const [targetKey, candidates] of pendingByTarget) {
      if (Object.prototype.hasOwnProperty.call(effectiveOverrides, targetKey)) {
        candidates.forEach(({ legacyKey }) => {
          reconnectedKeys.push({
            legacyKey,
            currentKey: targetKey,
            status: "current-key-present",
          });
        });
        continue;
      }

      // 시리즈는 한 카드에 예전 코드가 둘 이상 이어질 수 있다. 보유 표시가 있는 기록을 우선해
      // 보유가 사라져 보이지 않게 한다. 저장된 원본 키는 바꾸거나 지우지 않는다.
      if (candidates.length > 1 && collectionId === "series") {
        const chosen = candidates.find(({ value }) => overrideOwned(value) === true) || candidates[0];
        candidates.splice(0, candidates.length, chosen);
      }

      if (candidates.length !== 1) {
        const legacyKeys = candidates.map((item) => item.legacyKey);
        orphanKeys.push(...legacyKeys);
        conflicts.push({ legacyKeys, candidateKeys: [targetKey] });
        continue;
      }

      const [{ legacyKey, value }] = candidates;
      effectiveOverrides[targetKey] = value;
      reconnectedKeys.push({
        legacyKey,
        currentKey: targetKey,
        status: "compatibility",
      });
    }

    return {
      effectiveOverrides,
      reconnectedKeys,
      orphanKeys: [...new Set(orphanKeys)],
      conflicts,
    };
  }

  async function ownershipFor(collectionId, sourceDocument = {}) {
    const catalog = await loadCatalog(collectionId);
    const source = sourceDocument && typeof sourceDocument === "object"
      ? sourceDocument
      : {};

    if (collectionId === "people") {
      const ownedMap = normalizedOverrides(source.peopleOwned);
      return {
        catalog,
        ownedKeys: catalog.items
          .filter((item) => ownedMap[item.key] === true)
          .map((item) => item.key),
        promoOwnedKeys: [],
      };
    }

    if (collectionId === "pack") {
      const sourceCodes = Array.isArray(source.ownedCodes)
        ? source.ownedCodes.map((value) => cleanString(value))
        : source.baseMode === "legacy"
          ? catalog.items.filter((item) => item.baselineOwned).map((item) => item.key)
          : [];
      const normalizedCodes = new Set(sourceCodes.map((value) => value.toLowerCase()));
      const promoIds = await loadPromoIds();
      const promoCandidates = [
        ...(Array.isArray(source.ownedPromoPackIds) ? source.ownedPromoPackIds : []),
        ...sourceCodes,
      ].map((value) => cleanString(value).toLowerCase());
      return {
        catalog,
        ownedKeys: catalog.items
          .filter((item) => normalizedCodes.has(item.key.toLowerCase()))
          .map((item) => item.key),
        promoOwnedKeys: [...new Set(promoCandidates.filter((id) => promoIds.has(id)))],
      };
    }

    const resolution = resolveOverrides(collectionId, catalog, source.overrides);
    const overrides = resolution.effectiveOverrides;
    const useLegacy = source.baseMode === "legacy";
    return {
      catalog,
      ownedKeys: catalog.items
        .filter((item) => {
          const explicit = overrideOwned(overrides[item.key]);
          return explicit === null ? useLegacy && item.baselineOwned : explicit;
        })
        .map((item) => item.key),
      promoOwnedKeys: [],
    };
  }

  // 테마 도감은 테마별로 공개 여부를 정한다. 숨긴 테마의 카드는 공개 사본에 넣지 않는다.
  function cleanHiddenGroups(value) {
    if (!Array.isArray(value)) return [];
    const seen = new Set();
    for (const entry of value) {
      const code = cleanString(entry);
      if (code !== "eevee" && /^[A-Za-z0-9_-]{1,40}$/.test(code)) seen.add(code);
      if (seen.size >= 40) break;
    }
    return [...seen];
  }

  async function buildProjection(collectionId, sourceDocument, publicId, options = {}) {
    if (!/^[a-z0-9]{12}$/.test(cleanString(publicId))) {
      throw new Error("공개 프로필 식별값이 올바르지 않습니다.");
    }
    const ownership = await ownershipFor(collectionId, sourceDocument);
    let ownedKeys = ownership.ownedKeys;
    let totalCount = ownership.catalog.items.length;
    const projection = {
      schemaVersion: 1,
      publicId,
      collectionId,
      promoOwnedKeys: ownership.promoOwnedKeys,
      promoOwnedCount: ownership.promoOwnedKeys.length,
    };
    if (collectionId === "artThemes") {
      const hidden = cleanHiddenGroups(options?.hiddenGroups);
      const hiddenSet = new Set(hidden);
      const items = ownership.catalog.items;
      const groupOf = ownership.catalog.itemMap;
      ownedKeys = ownedKeys.filter((key) => !hiddenSet.has(groupOf.get(key)?.groupKey));
      totalCount = items.filter((item) => !hiddenSet.has(item.groupKey)).length;
      projection.hiddenGroups = hidden;
      // 공개 프로필에서 테마별 카드로 바로 보여 주기 위한 테마별 집계.
      const ownedSet = new Set(ownedKeys);
      projection.themeCounts = ownership.catalog.groups
        .filter((group) => !hiddenSet.has(group.key))
        .map((group) => ({
          c: group.key,
          n: cleanString(group.name).slice(0, 40),
          o: group.itemKeys.filter((key) => ownedSet.has(key)).length,
          t: group.itemKeys.length,
        }));
      // 이브이 도감은 별도 공개 스위치(eeveePublic)를 켠 경우에만 공개 사본에 넣는다.
      if (options?.eeveePublic === true) {
        const eevee = await eeveeKeys();
        const overrides = sourceDocument?.overrides && typeof sourceDocument.overrides === "object"
          ? sourceDocument.overrides
          : {};
        projection.eeveeOwnedKeys = eevee.filter((key) => overrideOwned(overrides[key]) === true);
        projection.eeveeTotalCount = eevee.length;
      }
    }
    return {
      ...projection,
      ownedKeys,
      ownedCount: ownedKeys.length,
      totalCount,
    };
  }

  // 이브이 도감 카드 키. 보유 체크는 테마 도감 문서에 같은 방식으로 저장되어 있다.
  let eeveeKeysPromise = null;
  function eeveeKeys() {
    if (!eeveeKeysPromise) {
      eeveeKeysPromise = catalogService.json("./data/eevee-dex.json").then((data) => {
        const keys = [];
        (data.groups || []).forEach((group, groupIndex) => {
          (group.cards || []).forEach((card, cardIndex) => {
            keys.push(identityService.cardIdentity("artThemes", group, card, groupIndex, cardIndex));
          });
        });
        return keys;
      }).catch((error) => {
        eeveeKeysPromise = null;
        throw error;
      });
    }
    return eeveeKeysPromise;
  }

  // 설정 화면의 테마별 공개 스위치에 쓸 목록: 아트 테마 12개 + 이브이 도감.
  async function themeGroups() {
    const catalog = await loadCatalog("artThemes");
    const groups = catalog.groups.map((group) => ({
      code: group.key,
      name: group.name,
      count: group.itemKeys.length,
    }));
    groups.push({ code: "eevee", name: "이브이 도감", count: (await eeveeKeys()).length });
    return groups;
  }

  function projectionOwnership(projection, catalog) {
    const allowed = catalog?.itemMap || new Map();
    const values = Array.isArray(projection?.ownedKeys) ? projection.ownedKeys : [];
    return new Set(
      values
        .map((value) => cleanString(value))
        .filter((key) => key && allowed.has(key)),
    );
  }

  function publicProjectionMetrics(projection) {
    const collectionId = cleanString(projection?.collectionId);
    const meta = COLLECTIONS[collectionId];
    if (!meta || !supportedCollectionId(collectionId)) return null;

    const storedTotalCount = Math.max(0, Number(projection?.totalCount) || 0);
    const catalogCount = Number(meta.catalogCount);
    const partialThemes = collectionId === "artThemes"
      && cleanHiddenGroups(projection?.hiddenGroups).length > 0;
    const totalCount = !partialThemes && Number.isInteger(catalogCount) && catalogCount >= 0
      ? catalogCount
      : storedTotalCount;
    const ownedKeys = Array.isArray(projection?.ownedKeys)
      ? projection.ownedKeys
      : [];
    const promoOwnedKeys = Array.isArray(projection?.promoOwnedKeys)
      ? projection.promoOwnedKeys
      : [];
    const uniqueOwnedKeys = new Set(
      ownedKeys.map(cleanString).filter(Boolean),
    );
    const uniquePromoOwnedKeys = new Set(
      promoOwnedKeys.map(cleanString).filter(Boolean),
    );

    return {
      ownedCount: Math.min(totalCount, uniqueOwnedKeys.size),
      totalCount,
      promoOwnedCount: uniquePromoOwnedKeys.size,
    };
  }

  function defaultSetting(collectionId) {
    const meta = COLLECTIONS[collectionId];
    return {
      schemaVersion: 1,
      collectionId,
      dashboardVisible: Boolean(meta?.defaultDashboardVisible),
      visibility: "private",
      displayOrder: COLLECTION_ORDER.indexOf(collectionId),
      shareId: "",
    };
  }

  function normalizeSetting(collectionId, source) {
    const fallback = defaultSetting(collectionId);
    if (!source || typeof source !== "object" || Array.isArray(source)) {
      return fallback;
    }
    const visibility = source.visibility === "public" ? "public" : "private";
    const themeExtras = collectionId === "artThemes"
      ? { hiddenGroups: cleanHiddenGroups(source.hiddenGroups), eeveePublic: source.eeveePublic === true }
      : {};
    return {
      ...fallback,
      ...themeExtras,
      dashboardVisible:
        typeof source.dashboardVisible === "boolean"
          ? source.dashboardVisible
          : fallback.dashboardVisible,
      visibility,
      displayOrder: Number.isInteger(source.displayOrder)
        ? source.displayOrder
        : fallback.displayOrder,
      shareId: "",
    };
  }

  function collectionIdForPage() {
    const catalog = document.body?.dataset.catalog;
    if (catalog && supportedCollectionId(catalog)) return catalog;
    const path = window.location.pathname.split("/").pop() || "index.html";
    return COLLECTION_ORDER.find((collectionId) => {
      const href = COLLECTIONS[collectionId].href.replace(/^\.\//, "");
      return href === path;
    }) || "";
  }

  function pageUrl(collectionId, params = {}) {
    const meta = COLLECTIONS[collectionId];
    if (!meta) return "./";
    const url = new URL(meta.href, window.location.href);
    Object.entries(params).forEach(([key, value]) => {
      if (value) url.searchParams.set(key, value);
    });
    return `${url.pathname.split("/").pop() || ""}${url.search}`;
  }

  // buildProjection을 확장하는 유일한 통로. 인자(옵션 포함)는 next()가 항상
  // 그대로 전달하므로, 확장 코드가 옵션(hiddenGroups 등)을 빠뜨릴 수 없다.
  function extendBuildProjection(handler) {
    const previous = registry.buildProjection;
    registry.buildProjection = (collectionId, sourceDocument, publicId, options) =>
      handler(
        { collectionId, sourceDocument, publicId, options },
        () => previous(collectionId, sourceDocument, publicId, options),
      );
  }

  const registry = {
    COLLECTION_ORDER,
    COLLECTIONS,
    buildProjection,
    extendBuildProjection,
    cleanHiddenGroups,
    themeGroups,
    cardIdentity,
    collectionIdForPage,
    defaultSetting,
    loadCatalog,
    loadSummaryCatalog,
    normalizeSetting,
    ownershipFor,
    pageUrl,
    publicProjectionMetrics,
    projectionOwnership,
    resolveOverrides,
    supportedCollectionId,
  };
  window.CollectorCollectionRegistry = registry;
})();
