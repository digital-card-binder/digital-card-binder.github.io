"use strict";

(function () {
  const ERA_ORDER = Object.freeze(["ORIGIN", "ADV", "DP", "BW", "XY", "SM", "S", "SV", "M"]);
  const ERA_RANK = Object.freeze(Object.fromEntries(ERA_ORDER.map((era, index) => [era, index])));
  const ERA_LABELS = Object.freeze({
    ORIGIN: "오리지널",
    ADV: "ADV",
    DP: "DP",
    BW: "BW",
    XY: "XY",
    SM: "썬&문",
    S: "소드&실드",
    SV: "스칼렛&바이올렛",
    M: "MEGA",
  });
  const SCOPE_LABELS = Object.freeze({
    ALL: "전체",
    NAME: "카드명·포켓몬",
    NUMBER: "카드번호",
    SET: "세트",
    ARTIST: "작가",
    TRAINER: "트레이너",
    RARITY: "레어도",
  });
  const SCOPE_PLACEHOLDERS = Object.freeze({
    ALL: "카드 검색 (예: 피카츄, SV10, SAR, OKACHEKE)",
    NAME: "카드명 또는 포켓몬 이름",
    NUMBER: "카드번호 (예: 191/173, 025)",
    SET: "세트 코드 또는 세트명 (예: SV10)",
    ARTIST: "작가명 (예: OKACHEKE, 5ban Graphics)",
    TRAINER: "트레이너명 (예: 레드, 난천)",
    RARITY: "레어도 (예: AR, SAR, SR)",
  });

  const SEARCH_PAGE_SIZE = 60;
  const state = {
    groups: [],
    cards: [],
    pokedex: [],
    ownershipIndex: new Map(),
    query: "",
    target: null,
    scope: "ALL",
    era: "ALL",
    setCode: "ALL",
    status: "all",
    suggestions: [],
    suggestionIndex: -1,
    activeCard: null,
    facets: { sets: [], artists: [], trainers: [], rarities: [] },
    searchCache: { key: "", items: [] },
    visibleCount: SEARCH_PAGE_SIZE,
    visiblePageKey: "",
    renderedCards: [],
  };

  const el = (id) => document.getElementById(id);
  const formatNumber = (value) => new Intl.NumberFormat("ko-KR").format(Number(value) || 0);
  const catalogService = window.DigitalCardBinder?.catalog;

  function compact(value) {
    return String(value || "")
      .normalize("NFKC")
      .trim()
      .toLocaleLowerCase("ko-KR")
      .replace(/[\s·._()#\-]+/g, "");
  }

  function clean(value) {
    return String(value || "").trim();
  }

  function seriesEra(group) {
    if (group?.era) return String(group.era).toUpperCase();
    const code = clean(group?.code || group?.name).toLowerCase();
    if (code.startsWith("origin") || code.startsWith("base")) return "ORIGIN";
    if (code.startsWith("adv")) return "ADV";
    if (code.startsWith("dp")) return "DP";
    if (code.startsWith("bw")) return "BW";
    if (code.startsWith("xy")) return "XY";
    if (code.startsWith("sm")) return "SM";
    if (code.startsWith("sv")) return "SV";
    if (/^m\d/.test(code) && !code.startsWith("sm")) return "M";
    if (code.startsWith("s")) return "S";
    return "";
  }

  function groupName(group) {
    return clean(group?.displayName || group?.title || group?.name || group?.code);
  }


  function decodeSearchImage(value, imageBase) {
    const source = clean(value);
    if (!source) return "";
    return source.startsWith("@/")
      ? `${imageBase}${source.slice(1)}`
      : source;
  }

  function decodeSearchIndex(payload) {
    const imageBase = clean(payload?.imageBase);
    const pokedex = (Array.isArray(payload?.pokedex) ? payload.pokedex : []).map(
      ([number, nameKo, nameEn]) => ({ number, nameKo, nameEn }),
    );
    const groups = (Array.isArray(payload?.groups) ? payload.groups : []).map(
      ([code, title, displayName, era, cards]) => ({
        code,
        title,
        displayName,
        era,
        cards: (Array.isArray(cards) ? cards : []).map((entry) => {
          const [
            cardCode,
            name,
            pokemonName,
            image,
            meta,
            cardNumberValue,
            accountIndex,
            owned,
            originalImage,
            rarity,
            illustrators,
            trainers,
          ] = entry;
          const card = {
            code: cardCode,
            name,
            pokemonName,
            image: decodeSearchImage(image, imageBase),
            owned: owned === 1,
            rarity: clean(rarity),
            illustrators: clean(illustrators).split("|").map(clean).filter(Boolean),
            trainers: clean(trainers).split("|").map(clean).filter(Boolean),
          };
          if (meta) card.meta = meta;
          if (cardNumberValue) card.cardNumber = cardNumberValue;
          if (Number.isInteger(accountIndex)) card.accountIndex = accountIndex;
          if (originalImage) {
            card.originalImage = decodeSearchImage(originalImage, imageBase);
          }
          return card;
        }),
      }),
    );
    return { groups, pokedex };
  }

  // Match the series dex's verified display-image routing without changing card IDs.
  // Search index images may lag behind an individual Korean image recovery.
  async function applySeriesImageOverridesToSearch(groups) {
    try {
      // 공용 카탈로그 서비스의 캐시를 재사용해 같은 파일을 두 번 내려받지 않는다.
      const overridesUrl = "./data/series-image-overrides.json";
      let payload;
      if (typeof catalogService?.json === "function") {
        payload = await catalogService.json(overridesUrl);
      } else {
        const response = await fetch(overridesUrl);
        if (!response.ok) return;
        payload = await response.json();
      }
      const sets = payload?.sets && typeof payload.sets === "object"
        ? payload.sets
        : {};
      for (const group of groups) {
        const images = sets[clean(group?.code).toLowerCase()];
        if (!images || typeof images !== "object") continue;
        for (const card of group.cards || []) {
          const code = clean(card?.code);
          const local = clean(images[code] || images[code.toLowerCase()]);
          if (!local) continue;
          card.image = local;
          card.originalImage = local;
        }
      }
    } catch (error) {
      console.warn("시리즈 한국판 이미지 경로를 검색에 반영하지 못했습니다.", error);
    }
  }

  function cardNumber(card) {
    const match = clean(card?.code || card?.meta).match(/_([0-9]+)/);
    return match ? Number(match[1]) : Number.POSITIVE_INFINITY;
  }

  function normalizeSetCode(value) {
    return clean(value)
      .toLowerCase()
      .replace(/\s+/g, "")
      .replace(/[^a-z0-9+]/g, "");
  }

  function normalizedCardNumerator(value) {
    const text = clean(value).replace(/\s+/g, "");
    const slash =
      text.match(/(?:^|[_:-])0*(\d{1,4})\/\d{1,4}/i) ||
      text.match(/^0*(\d{1,4})\/\d{1,4}/);
    if (slash) return String(Number(slash[1]));

    const separated = text.match(/(?:_|-)(0*\d{1,4})(?:\D|$)/i);
    if (separated) return String(Number(separated[1]));

    const leading = text.match(/^0*(\d{1,4})(?:\D|$)/);
    return leading ? String(Number(leading[1])) : "";
  }

  function ownershipFingerprint(setCode, cardNumberValue) {
    const set = normalizeSetCode(setCode);
    const number = normalizedCardNumerator(cardNumberValue);
    return set && number ? set + "::" + number : "";
  }

  function itemOwnershipFingerprint(item) {
    return ownershipFingerprint(
      item?.setCode,
      item?.card?.cardNumber || item?.card?.code || item?.card?.meta,
    );
  }

  function addOwnershipSource(index, setCode, cardNumberValue, label) {
    const fingerprint = ownershipFingerprint(setCode, cardNumberValue);
    if (!fingerprint || !label) return;
    if (!index.has(fingerprint)) index.set(fingerprint, new Set());
    index.get(fingerprint).add(label);
  }

  function overrideIsOwned(value) {
    if (typeof value === "boolean") return value;
    return Boolean(value && typeof value === "object" && !Array.isArray(value) && value.owned);
  }

  function forEachOwnedOverride(documentData, callback) {
    const overrides =
      documentData?.overrides &&
      typeof documentData.overrides === "object" &&
      !Array.isArray(documentData.overrides)
        ? documentData.overrides
        : {};
    Object.entries(overrides).forEach(([key, value]) => {
      if (overrideIsOwned(value)) callback(key, value);
    });
  }

  function setCodeFromCardCode(value) {
    const text = clean(value);
    const match = text.match(/^([a-z0-9+]+)[_-]/i);
    return match?.[1] || "";
  }

  function addArtistOwnership(index, documentData) {
    forEachOwnedOverride(documentData, (key) => {
      const parts = String(key).split("::");
      if (parts.length < 4) return;
      addOwnershipSource(index, parts[1], parts[2], "작가 도감");
    });
  }

  function addArOwnership(index, documentData) {
    forEachOwnedOverride(documentData, (key) => {
      const parts = String(key).split("::");
      if (parts.length < 3) return;
      addOwnershipSource(index, parts[0], parts[1], "고레어 도감");
    });
  }

  function addPokemonCollectionOwnership(index, documentData) {
    forEachOwnedOverride(documentData, (key) => {
      const parts = String(key).split("::");
      if (parts.length < 3) return;

      if (parts[0] === "trainerPokemon") {
        const rawCode = parts[2];
        addOwnershipSource(
          index,
          setCodeFromCardCode(rawCode),
          rawCode,
          "트레이너 × 포켓몬",
        );
        return;
      }

      if (parts[0].startsWith("FOSSIL-")) {
        const rawCode = parts[1];
        const setCode =
          setCodeFromCardCode(rawCode) ||
          parts[0].replace(/^FOSSIL-/i, "");
        addOwnershipSource(index, setCode, rawCode, "화석 도감");
        return;
      }

      const meta = parts[1];
      const chunks = meta.split("·").map(clean).filter(Boolean);
      const setCode = chunks.length >= 2 ? chunks[chunks.length - 1] : "";
      const cardNumberValue = chunks[0] || meta;
      addOwnershipSource(index, setCode, cardNumberValue, "포켓몬 컬렉션");
    });

    const customDexes =
      documentData?.customDexes &&
      typeof documentData.customDexes === "object" &&
      !Array.isArray(documentData.customDexes)
        ? Object.values(documentData.customDexes)
        : [];

    customDexes.forEach((dex) => {
      (Array.isArray(dex?.cards) ? dex.cards : []).forEach((entry) => {
        if (!entry?.owned) return;
        if (entry.manual) {
          addOwnershipSource(
            index,
            entry.manual.setCode,
            entry.manual.cardNumber,
            "나만의 도감",
          );
          return;
        }
        const parts = String(entry.key || "").split("::");
        if (parts.length < 2) return;
        addOwnershipSource(index, parts[0], parts.slice(1).join("::"), "나만의 도감");
      });
    });
  }

  function addNationalOwnership(index, documentData) {
    forEachOwnedOverride(documentData, (_key, value) => {
      if (!value?.setCode || !value?.cardNumber) return;
      addOwnershipSource(index, value.setCode, value.cardNumber, "전국도감");
    });
  }

  function addPeopleOwnership(index, documentData) {
    const ownedMap =
      documentData?.peopleOwned &&
      typeof documentData.peopleOwned === "object" &&
      !Array.isArray(documentData.peopleOwned)
        ? documentData.peopleOwned
        : {};
    const overrides =
      documentData?.peopleOverrides &&
      typeof documentData.peopleOverrides === "object" &&
      !Array.isArray(documentData.peopleOverrides)
        ? documentData.peopleOverrides
        : {};

    Object.entries(ownedMap).forEach(([personId, owned]) => {
      if (owned !== true) return;
      const item = overrides[personId];
      if (!item || typeof item !== "object" || Array.isArray(item)) return;
      const setCode = inferSetCodeFromImage(item.imageUrl);
      const cardNumberValue =
        clean(item.cardNumber) || inferCardNumberFromImage(item.imageUrl);
      addOwnershipSource(index, setCode, cardNumberValue, "인물도감");
    });
  }

  function inferSetCodeFromImage(imageUrl) {
    const match = String(imageUrl || "").match(
      /\/wmimages\/(?:SV|SM|S|MEGA|XY|BW|DP|ADV)\/([^/]+)\//i,
    );
    return match?.[1] || "";
  }

  function inferCardNumberFromImage(imageUrl) {
    const match = String(imageUrl || "").match(
      /_([0-9]{1,4})(?:\.[a-z0-9]+)(?:[?#].*)?$/i,
    );
    return match?.[1] || "";
  }

  async function addWorldOwnership(index, documentData = null) {
    try {
      const groups = await catalogService.worldGroups();
      const registry = window.CollectorCollectionRegistry;
      const catalog = await registry.loadCatalog("world");
      const effective = documentData
        ? registry.resolveOverrides("world", catalog, documentData.overrides || {}).effectiveOverrides
        : {};
      // 보유 여부는 계정 문서(worldDex)만 기준으로 한다. 게스트 브라우저 기록은 읽지 않는다.
      if (!documentData) return;
      const ownedIds = new Set();
      const localOverrides = {};
      groups.forEach((group, groupIndex) => group.cards.forEach((card, cardIndex) => {
        const key = registry.cardIdentity("world", group, card, groupIndex, cardIndex);
        const remote = effective[key];
        const owned = documentData ? remote === true || remote?.owned === true : ownedIds.has(card.slotId);
        if (!owned) return;
        const override = documentData ? remote || {} : localOverrides?.[card.slotId] || {};
        const base = card.slot?.card || {};
        const image = override.imageUrl || override.image || card.image;
        const setCode = clean(override.setCode || base.setCode) || inferSetCodeFromImage(image);
        const number = clean(override.cardNumber || override.number || base.number) || inferCardNumberFromImage(image);
        addOwnershipSource(index, setCode, number, "월드탐험도감");
      }));
    } catch (error) {
      console.warn("월드탐험도감 보유 상태를 검색에 반영하지 못했습니다.", error);
    }
  }

  async function loadOwnershipIndex() {
    const index = new Map();
    const account = window.PokemonDexPageAccount;
    const registry = window.CollectorCollectionRegistry;

    let world = null;
    if (account?.currentUser && typeof account.readCollectionDocument === "function") {
      const nationalDocumentId =
        registry?.COLLECTIONS?.national?.documentId || "nationalDex";
      const [national, artist, pokemon, ar, worldDocument] = await Promise.all([
        account.readCollectionDocument(nationalDocumentId),
        account.readCollectionDocument("artistDex"),
        account.readCollectionDocument("pokemonCollectionsDex"),
        account.readCollectionDocument("arDex"),
        account.readCollectionDocument("worldDex"),
      ]);

      world = worldDocument;
      if (national) {
        addNationalOwnership(index, national);
        addPeopleOwnership(index, national);
      }
      if (artist) addArtistOwnership(index, artist);
      if (pokemon) addPokemonCollectionOwnership(index, pokemon);
      if (ar) addArOwnership(index, ar);
    }

    await addWorldOwnership(index, world);
    return index;
  }

  function applyOwnershipToItem(item) {
    const card = item.card;
    const labels = new Set();
    if (card.seriesOwned) labels.add("시리즈 도감");

    const fingerprint = itemOwnershipFingerprint(item);
    const aggregateSources = fingerprint ? state.ownershipIndex.get(fingerprint) : null;
    aggregateSources?.forEach((label) => labels.add(label));

    card.ownershipSources = [...labels];
    card.owned = card.ownershipSources.length > 0;
  }

  function applyAggregateOwnership() {
    state.cards.forEach(applyOwnershipToItem);
  }

  async function refreshAggregateOwnership() {
    state.ownershipIndex = await loadOwnershipIndex();
    applyAggregateOwnership();
  }

  function flattenGroups(groups) {
    const output = [];
    groups.forEach((group, groupIndex) => {
      const era = seriesEra(group);
      const setCode = clean(group.code || group.name);
      const setName = groupName(group);
      (group.cards || []).forEach((card, cardIndex) => {
        output.push({
          card,
          group,
          groupIndex,
          cardIndex,
          era,
          setCode,
          setName,
        });
      });
    });
    return output;
  }

  function exactPokemon(query) {
    const needle = compact(query);
    if (!needle) return null;
    return state.pokedex.find((record) =>
      [record.nameKo, record.nameEn].some((name) => compact(name) === needle),
    ) || null;
  }

  function occurrences(haystack, needle) {
    const indexes = [];
    let start = 0;
    while (needle && start <= haystack.length - needle.length) {
      const index = haystack.indexOf(needle, start);
      if (index < 0) break;
      indexes.push(index);
      start = index + 1;
    }
    return indexes;
  }

  function longerPokemonNames(target) {
    return state.pokedex
      .map((record) => compact(record.nameKo))
      .filter(
        (candidate) =>
          candidate &&
          candidate.length > target.length &&
          candidate.includes(target),
      );
  }

  function occurrenceCoveredByLongerPokemon(haystack, start, target, longerNames) {
    const end = start + target.length;
    for (const candidate of longerNames) {
      for (const candidateStart of occurrences(haystack, candidate)) {
        const candidateEnd = candidateStart + candidate.length;
        if (candidateStart <= start && candidateEnd >= end) return true;
      }
    }
    return false;
  }

  function matchesExactPokemon(item, targetRecord, longerNames) {
    const target = compact(targetRecord?.nameKo);
    if (!target) return false;

    const explicitPokemon = compact(item.card?.pokemonName);
    if (explicitPokemon && explicitPokemon === target) return true;

    const haystack = compact(item.card?.name);
    if (!haystack.includes(target)) return false;

    for (const start of occurrences(haystack, target)) {
      if (!occurrenceCoveredByLongerPokemon(haystack, start, target, longerNames)) {
        return true;
      }
    }
    return false;
  }

  function minimumQueryLength() {
    return ["NUMBER", "SET", "ARTIST", "TRAINER", "RARITY"].includes(state.scope)
      ? 1
      : 2;
  }

  function searchFieldValues(item, scope = state.scope) {
    const card = item.card || {};
    const fields = {
      NAME: [card.name, card.pokemonName],
      NUMBER: [card.code, card.meta, card.cardNumber],
      SET: [item.setCode, item.setName, item.group?.title, item.group?.displayName],
      ARTIST: Array.isArray(card.illustrators) ? card.illustrators : [],
      TRAINER: Array.isArray(card.trainers) ? card.trainers : [],
      RARITY: [card.rarity],
    };
    if (scope !== "ALL") return fields[scope] || [];
    return Object.values(fields).flat();
  }

  function matchesFreeQuery(item, query) {
    const needle = compact(query);
    if (needle.length < minimumQueryLength()) return false;
    return searchFieldValues(item)
      .map(compact)
      .some((value) => value.includes(needle));
  }

  function buildSearchFacets() {
    const sets = new Map();
    const artists = new Set();
    const trainers = new Set();
    const rarities = new Set();

    state.cards.forEach((item) => {
      if (item.setCode && !sets.has(item.setCode)) {
        sets.set(item.setCode, item.setName);
      }
      (item.card?.illustrators || []).forEach((value) => {
        if (clean(value)) artists.add(clean(value));
      });
      (item.card?.trainers || []).forEach((value) => {
        if (clean(value)) trainers.add(clean(value));
      });
      clean(item.card?.rarity)
        .split("|")
        .map(clean)
        .filter(Boolean)
        .forEach((value) => rarities.add(value));
    });

    state.facets = {
      sets: [...sets.entries()].map(([code, name]) => ({ code, name })),
      artists: [...artists].sort((a, b) => a.localeCompare(b, "ko")),
      trainers: [...trainers].sort((a, b) => a.localeCompare(b, "ko")),
      rarities: [...rarities].sort((a, b) => a.localeCompare(b, "en")),
    };
  }

  function targetCards() {
    const query = clean(state.query);
    if (!query) return [];

    const exactPokemonMode =
      state.target && (state.scope === "ALL" || state.scope === "NAME");
    const cacheKey = exactPokemonMode
      ? `pokemon:${state.target.number}:${compact(state.target.nameKo)}:${state.scope}`
      : `free:${state.scope}:${compact(query)}`;
    if (state.searchCache.key === cacheKey) {
      return state.searchCache.items;
    }

    let items;
    if (exactPokemonMode) {
      const target = compact(state.target.nameKo);
      const longerNames = longerPokemonNames(target);
      items = state.cards.filter((item) =>
        matchesExactPokemon(item, state.target, longerNames),
      );
    } else {
      items = state.cards.filter((item) => matchesFreeQuery(item, query));
    }

    state.searchCache = { key: cacheKey, items };
    return items;
  }

  function filteredCards() {
    // 6차: search matches do not change order when the user toggles
    // owned/missing, series or era filters. Sort once per query result
    // rather than re-sorting up to 20k+ cards after every toggle.
    const matches = targetCards();
    if (state.sortedSearchCache?.source !== matches) {
      state.sortedSearchCache = {
        source: matches,
        ordered: matches.slice().sort((left, right) => {
          const eraDiff = (ERA_RANK[left.era] ?? -1) - (ERA_RANK[right.era] ?? -1);
          if (eraDiff) return eraDiff;
          if (left.groupIndex !== right.groupIndex) return left.groupIndex - right.groupIndex;
          return cardNumber(left.card) - cardNumber(right.card);
        }),
      };
    }
    const filtered = [];
    for (const item of state.sortedSearchCache.ordered) {
      if (state.era !== "ALL" && item.era !== state.era) continue;
      if (state.setCode !== "ALL" && item.setCode !== state.setCode) continue;
      if (state.status === "owned" && !item.card.owned) continue;
      if (state.status === "missing" && item.card.owned) continue;
      filtered.push(item);
    }
    return filtered;
  }

  function updateSummary() {
    const all = targetCards();
    const owned = all.filter((item) => item.card.owned).length;
    const total = all.length;
    const missing = total - owned;
    const rate = total ? Math.round((owned / total) * 1000) / 10 : 0;
    const label = state.target?.nameKo || clean(state.query) || "카드를 검색해 주세요";

    el("search-summary-label").textContent = total ? label : "카드를 검색해 주세요";
    el("search-owned").textContent = total ? formatNumber(owned) : "—";
    el("search-total").textContent = total ? formatNumber(total) : "—";
    el("search-missing").textContent = total ? formatNumber(missing) : "—";
    el("search-rate").textContent = total ? `${rate.toFixed(1)}%` : "—";
    el("search-progress-ring").style.setProperty("--progress", total ? rate : 0);
  }

  function populateSetFilter() {
    const select = el("pokemon-search-set");
    const previous = state.setCode;
    const items = targetCards().filter(
      (item) => state.era === "ALL" || item.era === state.era,
    );
    const sets = [];
    const seen = new Set();

    items.forEach((item) => {
      if (!item.setCode || seen.has(item.setCode)) return;
      seen.add(item.setCode);
      sets.push({
        code: item.setCode,
        name: item.setName,
        groupIndex: item.groupIndex,
      });
    });
    sets.sort((a, b) => a.groupIndex - b.groupIndex);

    select.replaceChildren();
    const all = document.createElement("option");
    all.value = "ALL";
    all.textContent = "전체 세트";
    select.append(all);

    for (const set of sets) {
      const option = document.createElement("option");
      option.value = set.code;
      option.textContent = `${set.code} · ${set.name}`;
      select.append(option);
    }

    const stillAvailable = previous === "ALL" || sets.some((set) => set.code === previous);
    state.setCode = stillAvailable ? previous : "ALL";
    select.value = state.setCode;
    select.disabled = sets.length === 0;
  }

  function statusBadge(owned) {
    const badge = document.createElement("span");
    badge.className = `status-badge ${owned ? "is-owned" : "is-missing"}`;
    badge.textContent = owned ? "✓ 보유" : "○ 미보유";
    return badge;
  }

  function renderOwnershipSources(target, sources, owned, options = {}) {
    const labels = Array.isArray(sources) ? sources.filter(Boolean) : [];
    target.replaceChildren();
    target.classList.toggle("is-empty", !owned || labels.length === 0);

    if (!owned || labels.length === 0) {
      target.textContent = options.emptyText || "보유 확인 도감 없음";
      return;
    }

    if (options.showLabel !== false) {
      const label = document.createElement("span");
      label.className = "pokemon-search-ownership-label";
      label.textContent = "보유 도감";
      target.append(label);
    }

    labels.forEach((source) => {
      const chip = document.createElement("span");
      chip.className = "pokemon-search-ownership-chip";
      chip.textContent = source;
      target.append(chip);
    });
  }

  function searchMetadataEntries(card) {
    const entries = [];
    clean(card?.rarity)
      .split("|")
      .map(clean)
      .filter(Boolean)
      .slice(0, 2)
      .forEach((value) => entries.push({ label: "레어도", value }));
    (card?.illustrators || [])
      .slice(0, 2)
      .forEach((value) => entries.push({ label: "작가", value }));
    (card?.trainers || [])
      .slice(0, 2)
      .forEach((value) => entries.push({ label: "트레이너", value }));
    return entries;
  }

  function renderSearchMetadata(card) {
    const wrap = document.createElement("span");
    wrap.className = "pokemon-search-metadata";
    const entries = searchMetadataEntries(card);
    entries.forEach(({ label, value }) => {
      const chip = document.createElement("span");
      chip.className = "pokemon-search-meta-chip";
      const prefix = document.createElement("b");
      prefix.textContent = label;
      chip.append(prefix, document.createTextNode(value));
      wrap.append(chip);
    });
    wrap.hidden = entries.length === 0;
    return wrap;
  }

  function makeCard(item) {
    const card = item.card;
    const article = document.createElement("article");
    article.className = `pokemon-card catalog-card pokemon-search-card${card.owned ? "" : " is-missing"}`;

    const button = document.createElement("button");
    button.type = "button";
    button.className = "pokemon-card-button";

    const imageWrap = document.createElement("span");
    imageWrap.className = "card-image-wrap";
    const image = document.createElement("img");
    image.className = "card-image";
    image.loading = "lazy";
    image.decoding = "async";
    image.src = clean(card.image || card.originalImage);
    image.alt = `${clean(card.name || card.pokemonName || "포켓몬")} 카드`;
    image.addEventListener("error", () => article.classList.add("has-image-error"), { once: true });

    const missing = document.createElement("span");
    missing.className = "missing-overlay";
    missing.textContent = "미보유";

    const fallback = document.createElement("span");
    fallback.className = "image-fallback";
    fallback.innerHTML = '<span class="fallback-ball"><span></span></span>이미지를 불러오지 못했습니다';
    imageWrap.append(image, missing, fallback);

    const body = document.createElement("span");
    body.className = "card-body";

    const top = document.createElement("span");
    top.className = "card-topline";
    const number = document.createElement("span");
    number.className = "number-badge";
    number.textContent = clean(card.code || card.meta);
    top.append(number, statusBadge(Boolean(card.owned)));

    const name = document.createElement("strong");
    name.className = "card-name-ko";
    name.textContent = clean(card.name || card.pokemonName || card.code);

    const set = document.createElement("span");
    set.className = "card-name-en";
    set.textContent = item.setName;

    const meta = document.createElement("span");
    meta.className = "card-meta";
    meta.textContent = `${ERA_LABELS[item.era] || item.era} · ${item.setCode}`;

    const metadata = renderSearchMetadata(card);

    const sources = document.createElement("span");
    sources.className = "pokemon-search-ownership-sources";
    renderOwnershipSources(
      sources,
      card.ownershipSources,
      Boolean(card.owned),
    );

    body.append(top, name, set, meta, metadata, sources);
    button.append(imageWrap, body);
    button.addEventListener("click", () => openDialog(item));
    article.append(button);
    return article;
  }

  function activeFilterLabel() {
    const labels = [];
    if (state.scope !== "ALL") labels.push(SCOPE_LABELS[state.scope] || state.scope);
    if (state.era !== "ALL") labels.push(ERA_LABELS[state.era] || state.era);
    if (state.setCode !== "ALL") labels.push(state.setCode);
    if (state.status === "owned") labels.push("보유");
    if (state.status === "missing") labels.push("미보유");
    return labels.length ? `· ${labels.join(" · ")}` : "";
  }

  function renderEmpty(shown) {
    const empty = el("pokemon-search-empty");
    const title = empty.querySelector("h3");
    const copy = empty.querySelector("p");
    const hasQuery = Boolean(clean(state.query));

    if (shown.length) {
      empty.hidden = true;
      return;
    }

    empty.hidden = false;
    if (!hasQuery) {
      title.textContent = "카드를 검색해 주세요";
      copy.textContent = "예: 피카츄, 191/173, SV10, SAR, OKACHEKE, 레드";
    } else if (compact(state.query).length < minimumQueryLength()) {
      title.textContent = minimumQueryLength() === 1
        ? "검색어를 입력해 주세요"
        : "두 글자 이상 입력해 주세요";
      copy.textContent = state.scope === "ALL"
        ? "검색 범위를 선택하면 카드번호·레어도는 한 글자부터 찾을 수 있습니다."
        : `${SCOPE_LABELS[state.scope] || "선택한 범위"}에서 검색합니다.`;
    } else {
      title.textContent = "검색 결과가 없습니다";
      copy.textContent = "검색어 또는 검색 범위·필터를 바꿔보세요.";
    }
  }

  function searchPageKey() {
    return JSON.stringify([state.query, state.scope, state.era, state.setCode, state.status]);
  }

  function updateSearchPagination(total) {
    const controls = el("pokemon-search-pagination");
    const visible = Math.min(state.visibleCount, total);
    controls.hidden = total <= SEARCH_PAGE_SIZE;
    el("pokemon-search-page-counter").textContent =
      formatNumber(visible) + " / " + formatNumber(total) + "장 표시";
    el("pokemon-search-load-more").hidden = visible >= total;
  }

  function render() {
    const key = searchPageKey();
    if (state.visiblePageKey !== key) {
      state.visiblePageKey = key;
      state.visibleCount = SEARCH_PAGE_SIZE;
    }
    const advancedCount = el("pokemon-search-advanced-count");
    if (advancedCount) {
      const active = Number(state.scope !== "ALL") + Number(state.era !== "ALL") +
        Number(state.setCode !== "ALL");
      advancedCount.textContent = active ? active + "개 적용" : "";
    }
    const shown = filteredCards();
    // Keep the sorted, filtered snapshot so every 60-card expansion is O(batch).
    state.renderedCards = shown;
    const grid = el("pokemon-search-grid");
    const fragment = document.createDocumentFragment();
    for (const item of shown.slice(0, state.visibleCount)) fragment.append(makeCard(item));
    grid.replaceChildren(fragment);
    grid.setAttribute("aria-busy", "false");
    el("pokemon-search-result-count").textContent = formatNumber(shown.length);
    el("pokemon-search-active-filter").textContent = activeFilterLabel();
    el("pokemon-search-reset").hidden =
      !clean(state.query) &&
      state.scope === "ALL" &&
      state.era === "ALL" &&
      state.setCode === "ALL" &&
      state.status === "all";
    updateSearchPagination(shown.length);
    renderEmpty(shown);
    updateSummary();
  }

  function loadMoreSearchCards() {
    // If filters changed before the button event, rebuild instead of appending stale cards.
    if (state.visiblePageKey !== searchPageKey()) {
      render();
      return;
    }
    const shown = state.renderedCards;
    const start = Math.min(state.visibleCount, shown.length);
    const end = Math.min(start + SEARCH_PAGE_SIZE, shown.length);
    if (end <= start) return;
    const fragment = document.createDocumentFragment();
    for (const item of shown.slice(start, end)) fragment.append(makeCard(item));
    el("pokemon-search-grid").append(fragment);
    state.visibleCount = end;
    updateSearchPagination(shown.length);
  }

  function suggestionCandidates(query) {
    const needle = compact(query);
    if (!needle || needle.length < minimumQueryLength()) return [];
    const candidates = [];
    const push = (candidate) => {
      if (!candidate?.value || candidates.some((item) =>
        item.scope === candidate.scope && compact(item.value) === compact(candidate.value)
      )) return;
      candidates.push(candidate);
    };

    if (state.scope === "ALL" || state.scope === "NAME") {
      state.pokedex
        .filter((record) => {
          const ko = compact(record.nameKo);
          const en = compact(record.nameEn);
          return ko.includes(needle) || en.includes(needle);
        })
        .sort((a, b) => {
          const aKo = compact(a.nameKo);
          const bKo = compact(b.nameKo);
          const aStarts = aKo.startsWith(needle) ? 0 : 1;
          const bStarts = bKo.startsWith(needle) ? 0 : 1;
          return aStarts - bStarts || a.number - b.number;
        })
        .slice(0, 5)
        .forEach((record) => {
          const number = String(record.number).padStart(4, "0");
          push({
            kind: "포켓몬",
            scope: "NAME",
            value: record.nameKo,
            primary: record.nameKo,
            secondary: `#${number} · ${record.nameEn || ""}`,
            target: record,
          });
        });
    }

    if (state.scope === "ALL" || state.scope === "SET") {
      state.facets.sets
        .filter((item) =>
          compact(item.code).includes(needle) || compact(item.name).includes(needle),
        )
        .slice(0, 4)
        .forEach((item) => {
          const codeMatches = compact(item.code).includes(needle);
          push({
            kind: "세트",
            scope: "SET",
            value: codeMatches ? item.code : item.name,
            primary: item.code,
            secondary: item.name,
          });
        });
    }

    const appendSimple = (scope, kind, values, limit = 4) => {
      if (state.scope !== "ALL" && state.scope !== scope) return;
      values
        .filter((value) => compact(value).includes(needle))
        .sort((a, b) => {
          const aStarts = compact(a).startsWith(needle) ? 0 : 1;
          const bStarts = compact(b).startsWith(needle) ? 0 : 1;
          return aStarts - bStarts || a.localeCompare(b, "ko");
        })
        .slice(0, limit)
        .forEach((value) => push({
          kind,
          scope,
          value,
          primary: value,
          secondary: SCOPE_LABELS[scope],
        }));
    };

    appendSimple("ARTIST", "작가", state.facets.artists);
    appendSimple("TRAINER", "트레이너", state.facets.trainers);
    appendSimple("RARITY", "레어도", state.facets.rarities);

    return candidates.slice(0, 10);
  }

  function closeSuggestions() {
    state.suggestions = [];
    state.suggestionIndex = -1;
    const box = el("pokemon-search-suggestions");
    box.hidden = true;
    box.replaceChildren();
    el("pokemon-search-input").setAttribute("aria-expanded", "false");
  }

  function syncSearchPlaceholder() {
    el("pokemon-search-input").placeholder =
      SCOPE_PLACEHOLDERS[state.scope] || SCOPE_PLACEHOLDERS.ALL;
  }

  function chooseSuggestion(suggestion) {
    const input = el("pokemon-search-input");
    input.value = suggestion.value;
    state.query = suggestion.value;
    state.scope = suggestion.scope || state.scope;
    state.target = suggestion.target || (
      state.scope === "NAME" ? exactPokemon(state.query) : null
    );
    state.era = "ALL";
    state.setCode = "ALL";
    el("pokemon-search-scope").value = state.scope;
    el("pokemon-search-era").value = "ALL";
    syncSearchPlaceholder();
    closeSuggestions();
    populateSetFilter();
    render();
  }

  function renderSuggestions() {
    const box = el("pokemon-search-suggestions");
    box.replaceChildren();
    state.suggestions = suggestionCandidates(state.query);
    state.suggestionIndex = -1;

    if (!state.suggestions.length) {
      closeSuggestions();
      return;
    }

    state.suggestions.forEach((suggestion, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "pokemon-search-suggestion";
      button.setAttribute("role", "option");
      button.dataset.index = String(index);

      const kind = document.createElement("span");
      kind.className = "pokemon-search-suggestion-kind";
      kind.textContent = suggestion.kind;

      const copy = document.createElement("span");
      copy.className = "pokemon-search-suggestion-copy";
      const strong = document.createElement("strong");
      strong.textContent = suggestion.primary;
      const meta = document.createElement("span");
      meta.textContent = suggestion.secondary || "";
      copy.append(strong, meta);
      button.append(kind, copy);

      button.addEventListener("mousedown", (event) => {
        event.preventDefault();
        chooseSuggestion(suggestion);
      });
      box.append(button);
    });

    box.hidden = false;
    el("pokemon-search-input").setAttribute("aria-expanded", "true");
  }

  function syncSuggestionHighlight() {
    const buttons = el("pokemon-search-suggestions").querySelectorAll(".pokemon-search-suggestion");
    buttons.forEach((button, index) => {
      const active = index === state.suggestionIndex;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-selected", String(active));
      if (active) button.scrollIntoView({ block: "nearest" });
    });
  }

  function onSearchInput(event) {
    state.query = event.currentTarget.value;
    state.target = (state.scope === "ALL" || state.scope === "NAME")
      ? exactPokemon(state.query)
      : null;
    state.era = "ALL";
    state.setCode = "ALL";
    el("pokemon-search-era").value = "ALL";
    renderSuggestions();
    populateSetFilter();
    render();
  }

  function onSearchKeydown(event) {
    if (event.key === "ArrowDown" && state.suggestions.length) {
      event.preventDefault();
      state.suggestionIndex = Math.min(state.suggestions.length - 1, state.suggestionIndex + 1);
      syncSuggestionHighlight();
      return;
    }
    if (event.key === "ArrowUp" && state.suggestions.length) {
      event.preventDefault();
      state.suggestionIndex = Math.max(0, state.suggestionIndex - 1);
      syncSuggestionHighlight();
      return;
    }
    if (event.key === "Enter" && state.suggestionIndex >= 0) {
      event.preventDefault();
      chooseSuggestion(state.suggestions[state.suggestionIndex]);
      return;
    }
    if (event.key === "Escape") {
      closeSuggestions();
    }
  }

  function resetSearch() {
    state.query = "";
    state.target = null;
    state.scope = "ALL";
    state.era = "ALL";
    state.setCode = "ALL";
    state.status = "all";
    const input = el("pokemon-search-input");
    input.value = "";
    el("pokemon-search-scope").value = "ALL";
    el("pokemon-search-era").value = "ALL";
    syncSearchPlaceholder();
    el("pokemon-search-set").value = "ALL";
    el("pokemon-search-status").querySelectorAll("button").forEach((button) => {
      button.classList.toggle("is-active", button.dataset.status === "all");
    });
    closeSuggestions();
    populateSetFilter();
    render();
    input.focus();
  }

  function updateDialog(item) {
    const card = item.card;
    const owned = Boolean(card.owned);
    el("pokemon-search-dialog-image").src = clean(card.image || card.originalImage);
    el("pokemon-search-dialog-image").alt = `${clean(card.name || card.pokemonName || "포켓몬")} 카드 크게 보기`;
    el("pokemon-search-dialog-image-wrap").classList.toggle("is-missing", !owned);
    el("pokemon-search-dialog-code").textContent = clean(card.code || card.meta);
    const badge = el("pokemon-search-dialog-status");
    badge.classList.toggle("is-owned", owned);
    badge.classList.toggle("is-missing", !owned);
    badge.textContent = owned ? "✓ 보유" : "○ 미보유";
    el("pokemon-search-dialog-name").textContent = clean(card.name || card.pokemonName || card.code);
    el("pokemon-search-dialog-meta").textContent = item.setCode;
    el("pokemon-search-dialog-era").textContent = ERA_LABELS[item.era] || item.era;
    el("pokemon-search-dialog-set").textContent = item.setName;
    el("pokemon-search-dialog-number").textContent =
      clean(card.cardNumber || card.code || card.meta) || "—";
    window.DigitalCardBinder?.rarityInto?.(el("pokemon-search-dialog-rarity"), clean(card.rarity));
    el("pokemon-search-dialog-artist").textContent =
      (card.illustrators || []).join(", ") || "—";
    el("pokemon-search-dialog-trainer").textContent =
      (card.trainers || []).join(", ") || "—";
    renderOwnershipSources(
      el("pokemon-search-dialog-sources"),
      card.ownershipSources,
      owned,
      { showLabel: false, emptyText: "확인된 보유 도감 없음" },
    );

    const account = window.PokemonDexPageAccount;
    const toggle = el("pokemon-search-toggle-owned");
    const destination = el("pokemon-search-add-custom");
    destination.disabled = !clean(item.setCode) || !clean(card.code || card.meta);
    destination.title = destination.disabled ? "도감에 등록할 카드번호가 없습니다." : "나만의도감에서 저장할 도감 선택";
    const canEdit = Boolean(account?.canEdit?.());
    const seriesOwned = Boolean(card.seriesOwned);
    toggle.disabled = !canEdit;
    toggle.textContent = canEdit
      ? seriesOwned
        ? "시리즈 도감에서 보유 해제"
        : "시리즈 도감에 보유 추가"
      : "로그인 후 변경";
    el("pokemon-search-dialog-message").textContent = canEdit
      ? "검색의 보유 여부는 여러 도감을 종합합니다. 이 버튼은 시리즈 도감만 변경합니다."
      : "Google 로그인 후 시리즈 도감 보유 상태를 변경할 수 있습니다.";
    el("pokemon-search-dialog-message").dataset.state = canEdit ? "" : "guest";
  }

  function openDialog(item) {
    state.activeCard = item;
    updateDialog(item);
    const dialog = el("pokemon-search-dialog");
    void window.DigitalCardBinder?.relatedDex?.render?.(dialog, item.card, {
      currentCollectionId: "search",
      currentGroupKey: "",
      setCode: item.setCode || "",
      cardNumber: item.card?.cardNumber || item.card?.code || item.card?.meta || "",
      image: item.card?.image || item.card?.originalImage || "",
      name: item.card?.name || item.card?.pokemonName || "",
    });
    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "");
  }

  function addSearchCardToCustomDex() {
    const item = state.activeCard;
    if (!item) return;
    const setCode = clean(item.setCode);
    const code = clean(item.card?.code || item.card?.meta);
    if (!setCode || !code) return;
    const params = new URLSearchParams({ addSet: setCode, addCode: code });
    window.location.assign("./custom.html?" + params.toString());
  }

  async function toggleOwned() {
    const item = state.activeCard;
    const account = window.PokemonDexPageAccount;
    if (!item || !account?.canEdit?.() || !item.card.accountKey) return;

    const button = el("pokemon-search-toggle-owned");
    const message = el("pokemon-search-dialog-message");
    const nextOwned = !Boolean(item.card.seriesOwned);
    button.disabled = true;
    button.textContent = "저장 중…";
    message.textContent = "보유 상태를 저장하고 있습니다.";
    message.dataset.state = "loading";
    window.DcbSaveFeedback?.show?.("saving","보유 상태 저장 중…");

    try {
      await account.saveOwned(item.card.accountKey, nextOwned);
      item.card.seriesOwned = nextOwned;
      applyOwnershipToItem(item);
      updateDialog(item);
      populateSetFilter();
      render();
      message.textContent = nextOwned
        ? "시리즈 도감에 보유 카드로 저장했습니다."
        : item.card.owned
          ? "시리즈 도감에서는 해제했지만 다른 도감의 보유 기록으로 검색에서는 보유로 표시됩니다."
          : "시리즈 도감에서 미보유로 저장했습니다.";
      message.dataset.state = "success";
      window.DcbSaveFeedback?.show?.("success","보유 상태 저장 완료");
    } catch (error) {
      console.error(error);
      message.textContent = error?.message || "보유 상태를 저장하지 못했습니다.";
      message.dataset.state = "error";
      window.DcbSaveFeedback?.show?.("error","보유 상태 저장 실패");
      updateDialog(item);
    }
  }

  const SEARCH_RESUME_KEY = "dcb-pokemon-search-resume-v1";

  function saveSearchResume() {
    try {
      window.sessionStorage.setItem(SEARCH_RESUME_KEY, JSON.stringify({
        query: state.query, scope: state.scope, era: state.era,
        setCode: state.setCode, status: state.status,
        visibleCount: state.visibleCount,
        scrollY: Math.max(0, Math.round(window.scrollY || 0)),
      }));
    } catch { /* Storage may be disabled; searching must still work. */ }
  }

  function restoreSearchResume() {
    let saved;
    try {
      saved = JSON.parse(window.sessionStorage.getItem(SEARCH_RESUME_KEY) || "null");
    } catch { return; }
    if (!saved || typeof saved !== "object") return;
    const scope = ["ALL", "NAME", "NUMBER", "SET", "ARTIST", "TRAINER", "RARITY"].includes(saved.scope) ? saved.scope : "ALL";
    const era = ["ALL", "M", "SV", "S", "SM", "XY", "BW", "DP", "ADV", "ORIGIN"].includes(saved.era) ? saved.era : "ALL";
    const status = ["all", "owned", "missing"].includes(saved.status) ? saved.status : "all";
    state.scope = scope;
    state.era = era;
    state.status = status;
    state.query = typeof saved.query === "string" ? saved.query.slice(0, 150) : "";
    state.target = (scope === "ALL" || scope === "NAME") ? exactPokemon(state.query) : null;
    el("pokemon-search-input").value = state.query;
    el("pokemon-search-scope").value = scope;
    el("pokemon-search-era").value = era;
    el("pokemon-search-status").querySelectorAll("button[data-status]").forEach((button) => {
      button.classList.toggle("is-active", button.dataset.status === status);
    });
    syncSearchPlaceholder();
    populateSetFilter();
    const setSelect = el("pokemon-search-set");
    if ([...setSelect.options].some((option) => option.value === saved.setCode)) {
      state.setCode = saved.setCode;
      setSelect.value = saved.setCode;
    } else {
      state.setCode = "ALL";
    }
    state.visiblePageKey = searchPageKey();
    const savedCount = Number(saved.visibleCount);
    state.visibleCount = Number.isSafeInteger(savedCount) && savedCount >= SEARCH_PAGE_SIZE
      ? Math.min(savedCount, Math.max(SEARCH_PAGE_SIZE, state.cards.length))
      : SEARCH_PAGE_SIZE;
    render();
    const y = Number(saved.scrollY) || 0;
    if (y > 0) window.requestAnimationFrame(() => window.scrollTo(0, y));
  }

  function bindEvents() {
    const input = el("pokemon-search-input");
    input.addEventListener("input", onSearchInput);
    input.addEventListener("keydown", onSearchKeydown);
    input.addEventListener("focus", () => {
      if (clean(state.query)) renderSuggestions();
    });
    input.addEventListener("blur", () => {
      window.setTimeout(closeSuggestions, 120);
    });

    el("pokemon-search-scope").addEventListener("change", (event) => {
      state.scope = event.currentTarget.value;
      state.target = (state.scope === "ALL" || state.scope === "NAME")
        ? exactPokemon(state.query)
        : null;
      state.setCode = "ALL";
      syncSearchPlaceholder();
      renderSuggestions();
      populateSetFilter();
      render();
    });

    el("pokemon-search-era").addEventListener("change", (event) => {
      state.era = event.currentTarget.value;
      state.setCode = "ALL";
      populateSetFilter();
      render();
    });

    el("pokemon-search-set").addEventListener("change", (event) => {
      state.setCode = event.currentTarget.value;
      render();
    });

    el("pokemon-search-status").addEventListener("click", (event) => {
      const button = event.target.closest("button[data-status]");
      if (!button) return;
      state.status = button.dataset.status;
      event.currentTarget.querySelectorAll("button").forEach((candidate) => {
        candidate.classList.toggle("is-active", candidate === button);
      });
      render();
    });

    el("pokemon-search-reset").addEventListener("click", resetSearch);
    el("pokemon-search-load-more").addEventListener("click", loadMoreSearchCards);
    el("pokemon-search-dialog-close").addEventListener("click", () => {
      const dialog = el("pokemon-search-dialog");
      if (typeof dialog.close === "function") dialog.close();
      else dialog.removeAttribute("open");
    });
    el("pokemon-search-dialog").addEventListener("click", (event) => {
      if (event.target !== event.currentTarget) return;
      if (typeof event.currentTarget.close === "function") event.currentTarget.close();
      else event.currentTarget.removeAttribute("open");
    });
    el("pokemon-search-toggle-owned").addEventListener("click", toggleOwned);
    el("pokemon-search-add-custom").addEventListener("click", addSearchCardToCustomDex);

    window.addEventListener("pagehide", saveSearchResume);
    window.addEventListener("pageshow", async (event) => {
      if (!event.persisted) return;
      const account = window.PokemonDexPageAccount;
      if (!account) return;
      await account.ready;
      await account.refreshAccountData?.();
      account.applyGroups(state.groups);
      state.cards = flattenGroups(state.groups);
      state.cards.forEach((item) => {
        item.card.seriesOwned = Boolean(item.card.owned);
      });
      await refreshAggregateOwnership();
      populateSetFilter();
      render();
    });

    document.addEventListener("keydown", (event) => {
      const shortcut = (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k";
      if (!shortcut) return;
      event.preventDefault();
      input.focus();
      input.select();
    });
  }

  function initAdvancedFilterDisclosure() {
    const details = el("pokemon-search-advanced-filters");
    if (!details || typeof window.matchMedia !== "function") return;
    const mobile = window.matchMedia("(max-width: 690px)");
    const sync = () => { details.open = !mobile.matches; };
    sync();
    mobile.addEventListener?.("change", sync);
  }

  async function init() {
    initAdvancedFilterDisclosure();
    try {
      if (!catalogService?.pokemonSearchIndex) {
        throw new Error("공용 검색 인덱스 서비스를 찾지 못했습니다.");
      }

      const payload = await catalogService.pokemonSearchIndex();
      const decoded = decodeSearchIndex(payload);
      await applySeriesImageOverridesToSearch(decoded.groups);

      state.groups = decoded.groups.map((group) => ({
        ...group,
        era: seriesEra(group),
      }));
      state.pokedex = decoded.pokedex;

      const account = window.PokemonDexPageAccount;
      if (account) {
        await account.ready;
        await account.refreshAccountData?.();
        account.applyGroups(state.groups);
      }

      state.cards = flattenGroups(state.groups);
      state.cards.forEach((item) => {
        item.card.seriesOwned = Boolean(item.card.owned);
      });
      buildSearchFacets();
      await refreshAggregateOwnership();
      bindEvents();
      syncSearchPlaceholder();
      populateSetFilter();
      render();

      const requested = new URLSearchParams(window.location.search).get("q");
      if (!requested) restoreSearchResume();
      if (requested) {
        el("pokemon-search-input").value = requested;
        state.query = requested;
        state.target = (state.scope === "ALL" || state.scope === "NAME")
          ? exactPokemon(requested)
          : null;
        populateSetFilter();
        render();
      }
    } catch (error) {
      console.error(error);
      el("pokemon-search-grid").setAttribute("aria-busy", "false");
      el("pokemon-search-error").hidden = false;
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    void init();
  }
})();
