"use strict";

const DATA_URL = "./data/pokedex.json";
const RARITY_INDEX_URL = "./data/national-rarity-index.json";
const NO_CARD_IMAGE = "/assets/card-image-unavailable.svg";
const CARDS_URL = "./data/national-cards.json";
const QUICK_COLLECT_KEY = "pokemonDexQuickCollectV1";
const HIDE_NO_CARD_KEY = "pokemonDexHideNoCardV1";
const PICKS_PREFIX = "dcb:national-picks:v1:";
const INITIAL_BATCH_SIZE = 48;
const BATCH_SIZE = 48;

const state = {
  data: null,
  query: "",
  generation: "all",
  status: "all",
  sort: "number",
  rarity: "all",
  /* 다중 선택: 선택한 희귀도 목록(칩 순서). 비어 있으면 전체 보기이고, state.rarity는 첫 선택값(없으면 "all")이다. */
  rarities: [],
  rarityIndex: null,
  visibleCount: INITIAL_BATCH_SIZE,
};

let activeRecord = null;

const elements = {
  heroRate: document.querySelector("#hero-rate"),
  heroOwned: document.querySelector("#hero-owned"),
  heroTotal: document.querySelector("#hero-total"),
  heroMissing: document.querySelector("#hero-missing"),
  progressRing: document.querySelector("#progress-ring"),
  statOwned: document.querySelector("#stat-owned"),
  statMissing: document.querySelector("#stat-missing"),
  statRate: document.querySelector("#stat-rate"),
  searchInput: document.querySelector("#search-input"),
  generationFilters: document.querySelector("#generation-filters"),
  rarityGroup: document.querySelector("#rarity-filter-group"),
  rarityFilters: document.querySelector("#rarity-filters"),
  dialogRarityRow: document.querySelector("#dialog-rarity-row"),
  dialogRarityCard: document.querySelector("#dialog-rarity-card"),
  pickSection: document.querySelector("#dialog-pick"),
  pickNote: document.querySelector("#dialog-pick-note"),
  pickOpen: document.querySelector("#dialog-pick-open"),
  pickReset: document.querySelector("#dialog-pick-reset"),
  pickPanel: document.querySelector("#dialog-pick-panel"),
  pickTabs: document.querySelector("#dialog-pick-tabs"),
  pickGrid: document.querySelector("#dialog-pick-grid"),
  statusFilters: document.querySelector("#status-filters"),
  sortSelect: document.querySelector("#sort-select"),
  resultCount: document.querySelector("#result-count"),
  activeFilterLabel: document.querySelector("#active-filter-label"),
  resetFilters: document.querySelector("#reset-filters"),
  grid: document.querySelector("#card-grid"),
  emptyState: document.querySelector("#empty-state"),
  loadMore: document.querySelector("#load-more"),
  visibleCount: document.querySelector("#visible-count"),
  cardTemplate: document.querySelector("#card-template"),
  dialog: document.querySelector("#card-dialog"),
  dialogClose: document.querySelector("#dialog-close"),
  dialogImageWrap: document.querySelector(".dialog-card-image"),
  dialogImage: document.querySelector("#dialog-image"),
  dialogNumber: document.querySelector("#dialog-number"),
  dialogStatus: document.querySelector("#dialog-status"),
  dialogNameKo: document.querySelector("#dialog-name-ko"),
  dialogNameEn: document.querySelector("#dialog-name-en"),
  dialogGeneration: document.querySelector("#dialog-generation"),
  appError: document.querySelector("#app-error"),
};

function formatNumber(value) {
  return new Intl.NumberFormat("ko-KR").format(value);
}

function normalizeSearch(value) {
  return value.trim().toLocaleLowerCase("ko-KR");
}

function isDefaultFilterState() {
  return (
    !state.query &&
    state.generation === "all" &&
    state.status === "all" &&
    state.rarity === "all" &&
    state.sort === "number"
  );
}

/* 희귀도별 대표카드: data/national-rarity-index.json(포켓몬 → 희귀도 → 대표카드)을 읽기 전용으로 쓴다.
   내가 등록한 카드가 그 희귀도면 그 카드를, 아니면 최근 발매 카드를 보여주고, 카드가 없으면 '카드 없음'으로 표시한다. */
const RARITY_LABELS = { PROMO: "프로모" };

function rarityKey(value) {
  return String(value ?? "").trim().toUpperCase();
}

function decodeRarityImage(source) {
  const value = String(source || "");
  return value.startsWith("@/")
    ? `${state.rarityIndex?.imageBase || ""}${value.slice(1)}`
    : value;
}

/* 대표카드 직접 선택: 계정(Firestore users/{uid}/nationalPicks/main)에 저장해 기기가 바뀌어도 같다.
   수집 데이터와는 별도 문서이고, localStorage는 첫 화면을 빨리 그리기 위한 캐시일 뿐이다. */
let picksMap = {};
let picksUid = "";

function nationalAccount() {
  return window.DigitalCardBinder?.nationalAccount || { uid: "", canPick: false };
}

function picksCacheKey() {
  return `${PICKS_PREFIX}${picksUid}`;
}

function cachePicks() {
  if (!picksUid) return;
  try {
    localStorage.setItem(picksCacheKey(), JSON.stringify(picksMap));
  } catch {
    /* 캐시 실패는 무시한다. */
  }
}

function hydratePicks() {
  const { uid, canPick } = nationalAccount();
  if (!uid || !canPick) {
    picksMap = {};
    picksUid = "";
    return;
  }
  if (picksUid === uid) return;
  picksUid = uid;
  try {
    const cached = JSON.parse(localStorage.getItem(picksCacheKey()) || "{}");
    picksMap = cached && typeof cached === "object" && !Array.isArray(cached) ? cached : {};
  } catch {
    picksMap = {};
  }
  void syncPicksFromAccount(uid);
  void syncPrefsFromAccount(uid);
}

async function syncPicksFromAccount(uid) {
  const store = window.DigitalCardBinder?.nationalPicksStore;
  if (!store) return;
  try {
    const remote = await store.load();
    if (picksUid !== uid) return;
    picksMap = remote;
    cachePicks();
    if (state.rarity !== "all" && state.data) render();
    if (activeRecord && elements.dialog.open) refreshAfterPick(activeRecord, { silent: true });
  } catch (error) {
    console.warn("대표카드 선택을 불러오지 못했습니다.", error);
  }
}

function readPicks() {
  return picksMap;
}

const pickId = (record, key = pickKeyFor(record)) =>
  `${record.number}_${rarityKey(key).replace(/[^A-Z0-9]+/g, "_")}`;

/* 대표카드 직접 선택을 저장하는 희귀도: 지금 보이는 카드의 희귀도, 없으면 첫 선택 희귀도. 전체 보기는 "all". */
function pickKeyFor(record) {
  if (!state.rarities.length) return "all";
  return effectiveRarityKey(record) || state.rarities[0];
}

function selectedRarityLabel() {
  return state.rarities.map(rarityLabel).join("·");
}

/* 여러 희귀도를 고른 경우 그 포켓몬에 보여 줄 희귀도 하나를 정한다.
   내가 그 희귀도 카드를 보유 > 직접 고른 대표카드 > 카드가 있는 첫 희귀도 순서이고, 모두 없으면 null(카드 없음)이다. */
function effectiveRarityKey(record) {
  const keys = state.rarities;
  if (!keys.length || !state.rarityIndex) return null;
  if (record.owned) {
    const actual = rarityKey(record.actualRarity);
    const ownedKey = keys.find((key) => rarityKey(key) === actual);
    if (ownedKey) return ownedKey;
  }
  const picks = readPicks();
  const pickedKey = keys.find((key) => picks[pickId(record, key)]?.i);
  if (pickedKey) return pickedKey;
  const rows = state.rarityIndex.pokemon?.[String(record.number)] || {};
  return keys.find((key) => rows[key]) || null;
}

function rarityRepresentative(record) {
  if (!state.rarities.length || !state.rarityIndex) return null;
  const key = effectiveRarityKey(record);
  if (!key) return { ownedHere: false, count: 0, none: true, key: null };
  const row = state.rarityIndex.pokemon?.[String(record.number)]?.[key];
  const ownedHere = Boolean(record.owned) && rarityKey(record.actualRarity) === rarityKey(key);
  const pick = !ownedHere ? readPicks()[pickId(record, key)] : null;
  if (pick?.i) {
    return {
      key,
      ownedHere: Boolean(record.owned) && !hasRegisteredCard(record),
      picked: true,
      count: row?.[0] || 0,
      none: false,
      setCode: pick.s || "",
      cardName: pick.n || "",
      cardCode: pick.c || "",
      imageUrl: window.DigitalCardBinderImageCdn?.reviewedSource?.(pick.c, pick.i) || pick.i,
    };
  }
  if (!row && !ownedHere) return { ownedHere: false, count: 0, none: true, key: null };
  const [count, setCode, , image, cardName] = row || [0, "", "", "", ""];
  return {
    key,
    ownedHere,
    count,
    none: false,
    setCode,
    cardName: ownedHere && record.actualCardName ? record.actualCardName : cardName,
    imageUrl: ownedHere ? record.imageUrl : decodeRarityImage(image),
  };
}

/* 화면에 쓸 희귀도 이름: 보이는 카드가 있으면 그 희귀도, 카드 없음이면 선택한 희귀도 전체. */
const viewLabel = (view) => (view?.key ? rarityLabel(view.key) : selectedRarityLabel());

/* 예전에 입력해 둔 보유 카드(세트·번호·카드명)가 있으면 그 카드가 대표다. 없으면 직접 선택한 카드가 대표다. */
function hasRegisteredCard(record) {
  return Boolean(record.actualSet || record.actualCardNumber || record.actualCardName);
}

/* 전체 보기의 직접 선택: 보유 등록이 없는 포켓몬의 대표 이미지만 바꾼다. */
function allViewPick(record) {
  if (state.rarity !== "all") return null;
  const pick = readPicks()[pickId(record)];
  return pick?.i ? pick : null;
}

/* 빠른 수집: 시리즈도감과 같은 스위치. 전체 보기에서만 카드를 눌러 바로 보유를 바꾼다. */
let quickCollectMode = false;

function quickCollectActive() {
  return quickCollectMode && state.rarity === "all";
}

function renderQuickCollectControl() {
  const input = document.querySelector("#national-quick-collect-toggle");
  const wrap = document.querySelector("#national-quick-collect");
  if (!input || !wrap) return;
  input.checked = quickCollectMode;
  wrap.classList.toggle("is-active", quickCollectMode);
  const label = wrap.querySelector(".catalog-quick-collect-switch b");
  if (label) label.textContent = quickCollectMode ? "ON" : "OFF";
  const hint = document.querySelector("#national-quick-collect-hint");
  if (hint) {
    hint.textContent =
      quickCollectMode && state.rarity !== "all"
        ? "희귀도 보기에서는 카드 상세가 열립니다. 전체 보기에서 한 번 눌러 바꾸세요."
        : "카드를 한 번 눌러 보유 · 미보유를 바로 바꿉니다.";
  }
  elements.grid?.classList.toggle("is-quick-collect", quickCollectActive());
  renderHideNoCardControl();
}

/* 카드 없는 포켓몬 숨기기: 희귀도 보기에서만 쓴다. 직접 고른 대표카드가 있으면 '없음'이 아니므로 계속 보인다. */
let hideNoCard = false;

function hideNoCardActive() {
  return hideNoCard && state.rarity !== "all";
}

function renderHideNoCardControl() {
  const wrap = document.querySelector("#national-hide-nocard");
  const input = document.querySelector("#national-hide-nocard-toggle");
  if (!wrap || !input) return;
  wrap.hidden = state.rarity === "all";
  input.checked = hideNoCard;
  wrap.classList.toggle("is-active", hideNoCard);
  const label = wrap.querySelector(".catalog-quick-collect-switch b");
  if (label) label.textContent = hideNoCard ? "ON" : "OFF";
}

function bindHideNoCard() {
  const input = document.querySelector("#national-hide-nocard-toggle");
  if (!input) return;
  try {
    hideNoCard = localStorage.getItem(HIDE_NO_CARD_KEY) === "1";
  } catch {
    hideNoCard = false;
  }
  input.addEventListener("change", () => {
    hideNoCard = input.checked;
    cacheHideNoCard();
    state.visibleCount = INITIAL_BATCH_SIZE;
    render();
    renderHideNoCardControl();
    /* 로그인 상태면 계정에도 저장해 다른 기기에서도 같게 한다. 실패해도 이 기기에서는 계속 쓴다. */
    const store = window.DigitalCardBinder?.nationalPicksStore;
    if (nationalAccount().uid && nationalAccount().canPick && store?.writePrefs) {
      store.writePrefs({ hideNoCard }).catch((error) => {
        console.warn("숨기기 설정을 계정에 저장하지 못했습니다.", error);
      });
    }
  });
  renderHideNoCardControl();
}

function cacheHideNoCard() {
  try {
    localStorage.setItem(HIDE_NO_CARD_KEY, hideNoCard ? "1" : "0");
  } catch {
    /* 저장 실패는 현재 화면 사용에 영향이 없다. */
  }
}

/* 계정 값이 기준이다. 불러오면 이 기기의 캐시와 화면을 맞춘다. */
async function syncPrefsFromAccount(uid) {
  const store = window.DigitalCardBinder?.nationalPicksStore;
  if (!store?.loadPrefs) return;
  try {
    const prefs = await store.loadPrefs();
    if (picksUid !== uid) return;
    hideNoCard = prefs.hideNoCard === true;
    cacheHideNoCard();
    renderHideNoCardControl();
    quickCollectMode = prefs.quickCollect === true;
    try {
      localStorage.setItem(QUICK_COLLECT_KEY, quickCollectMode ? "1" : "0");
    } catch {
      /* 저장 실패는 현재 화면 사용에 영향이 없다. */
    }
    renderQuickCollectControl();
    if (state.rarity !== "all" && state.data) render();
  } catch (error) {
    console.warn("숨기기 설정을 불러오지 못했습니다.", error);
  }
}

function bindQuickCollect() {
  const input = document.querySelector("#national-quick-collect-toggle");
  if (!input) return;
  try {
    quickCollectMode = localStorage.getItem(QUICK_COLLECT_KEY) === "1" && Boolean(nationalAccount().uid);
  } catch {
    quickCollectMode = false;
  }
  input.addEventListener("change", () => {
    if (input.checked && !nationalAccount().uid) {
      input.checked = false;
      (window.DcbLoginPrompt || window.alert)("Google 로그인 후 빠른 수집 모드를 사용할 수 있습니다.");
      return;
    }
    quickCollectMode = input.checked;
    try {
      localStorage.setItem(QUICK_COLLECT_KEY, quickCollectMode ? "1" : "0");
    } catch {
      /* 저장 실패는 현재 화면 사용에 영향이 없다. */
    }
    renderQuickCollectControl();
    const store = window.DigitalCardBinder?.nationalPicksStore;
    if (nationalAccount().uid && nationalAccount().canPick && store?.writePrefs) {
      store.writePrefs({ quickCollect: quickCollectMode }).catch((error) => {
        console.warn("빠른 수집 설정을 계정에 저장하지 못했습니다.", error);
      });
    }
  });
  renderQuickCollectControl();
}

async function quickCollect(record, node) {
  const toggle = window.DigitalCardBinder?.nationalQuickToggle;
  if (!toggle) return;
  node.classList.add("is-saving");
  try {
    await toggle(record.number, !record.owned);
  } catch (error) {
    console.warn("빠른 수집을 저장하지 못했습니다.", error);
    (window.alert)("저장하지 못했습니다. 잠시 후 다시 시도해 주세요.");
  } finally {
    node.classList.remove("is-saving");
  }
}

/* 카드 상세에 보여 줄 큰 이미지: 희귀도 보기는 그 희귀도 대표카드, 전체 보기는 직접 선택 > 등록 이미지 순서. */
function dialogImageFor(record) {
  const view = rarityRepresentative(record);
  if (state.rarity !== "all") return view && !view.none ? view.imageUrl : NO_CARD_IMAGE;
  return allViewPick(record)?.i || record.imageUrl || NO_CARD_IMAGE;
}

function isOwnedInView(record) {
  if (state.rarity === "all") return Boolean(record.owned);
  return rarityRepresentative(record)?.ownedHere === true;
}

function rarityLabel(key) {
  return RARITY_LABELS[key] || key;
}

function createRarityFilters() {
  const index = state.rarityIndex;
  if (!index?.pokemon) return;
  const counts = new Map();
  for (const row of Object.values(index.pokemon)) {
    for (const key of Object.keys(row)) counts.set(key, (counts.get(key) || 0) + 1);
  }
  const order = index.rarities || [];
  const rank = (key) => (order.indexOf(key) === -1 ? order.length : order.indexOf(key));
  const { isFilterable } = window.DigitalCardBinder.rarityFilter;
  const keys = [...counts.keys()].filter(isFilterable).sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
  const fragment = document.createDocumentFragment();
  for (const [key, label] of [
    ["all", "전체"],
    ...keys.map((item) => [item, `${rarityLabel(item)} ${formatNumber(counts.get(item))}`]),
  ]) {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.rarity = key;
    button.textContent = label;
    button.className = key === "all" ? "is-active" : "";
    button.setAttribute("aria-pressed", String(key === "all"));
    fragment.append(button);
  }
  elements.rarityFilters.replaceChildren(fragment);
  elements.rarityGroup.hidden = false;
}

function setRarities(keys) {
  const order = [...elements.rarityFilters.querySelectorAll("button")].map((button) => button.dataset.rarity);
  const wanted = new Set(keys.filter((key) => key !== "all"));
  state.rarities = order.filter((key) => key !== "all" && wanted.has(key));
  state.rarity = state.rarities[0] || "all";
  state.visibleCount = INITIAL_BATCH_SIZE;
  for (const button of elements.rarityFilters.querySelectorAll("button")) {
    const key = button.dataset.rarity;
    const active = key === "all" ? !state.rarities.length : state.rarities.includes(key);
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-pressed", String(active));
  }
  elements.grid.classList.toggle("is-rarity-view", state.rarities.length > 0);
  renderQuickCollectControl();
  render();
}

/* 희귀도 칩은 눌러서 켜고 끄는 다중 선택이다. "전체"를 누르면 모두 해제한다. */
function toggleRarity(key) {
  if (key === "all") return setRarities([]);
  const next = state.rarities.includes(key)
    ? state.rarities.filter((item) => item !== key)
    : [...state.rarities, key];
  setRarities(next);
}

function setText(element, value) {
  element.textContent = String(value);
}

function setSummary(meta) {
  setText(elements.heroRate, `${meta.completionRate.toFixed(1)}%`);
  setText(elements.heroOwned, formatNumber(meta.owned));
  setText(elements.heroTotal, formatNumber(meta.recordCount));
  setText(elements.heroMissing, formatNumber(meta.missing));
  setText(elements.statOwned, formatNumber(meta.owned));
  setText(elements.statMissing, formatNumber(meta.missing));
  setText(elements.statRate, meta.completionRate.toFixed(1));
  elements.progressRing.style.setProperty("--progress", meta.completionRate);
}

function createGenerationFilters(generations) {
  const fragment = document.createDocumentFragment();

  const allButton = document.createElement("button");
  allButton.type = "button";
  allButton.dataset.generation = "all";
  allButton.className = "is-active";
  allButton.textContent = "전체";
  allButton.setAttribute("aria-pressed", "true");
  fragment.append(allButton);

  for (const generation of generations) {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.generation = String(generation.generation);
    button.textContent = `${generation.generation}세대`;
    button.title = `${generation.owned}/${generation.count}종 · ${generation.completionRate.toFixed(1)}%`;
    button.setAttribute("aria-pressed", "false");
    fragment.append(button);
  }

  elements.generationFilters.replaceChildren(fragment);
}

function getFilteredRecords() {
  const query = normalizeSearch(state.query);
  const numericQuery = query.replace(/^#?0+/, "");

  const filtered = state.data.records.filter((record) => {
    if (
      state.generation !== "all" &&
      record.generation !== Number(state.generation)
    ) {
      return false;
    }

    if (hideNoCardActive() && rarityRepresentative(record)?.none) {
      return false;
    }

    if (state.status === "owned" && !isOwnedInView(record)) {
      return false;
    }

    if (state.status === "missing" && isOwnedInView(record)) {
      return false;
    }

    if (!query) {
      return true;
    }

    const searchable = [
      record.nameKo,
      record.nameEn,
      record.numberLabel,
      String(record.number),
    ]
      .join(" ")
      .toLocaleLowerCase("ko-KR");

    return (
      searchable.includes(query) ||
      (numericQuery && String(record.number).includes(numericQuery))
    );
  });

  return filtered.sort((a, b) => {
    if (state.sort === "nameKo") {
      return a.nameKo.localeCompare(b.nameKo, "ko-KR");
    }

    if (state.sort === "missingFirst") {
      return Number(isOwnedInView(a)) - Number(isOwnedInView(b)) || a.number - b.number;
    }

    return a.number - b.number;
  });
}

function statusLabel(record) {
  return record.owned ? "✓ 보유" : "○ 미보유";
}

function applyStatusBadge(badge, owned) {
  badge.classList.toggle("is-owned", owned);
  badge.classList.toggle("is-missing", !owned);
  badge.textContent = owned ? "✓ 보유" : "○ 미보유";
}

function createCard(record) {
  const node = elements.cardTemplate.content.firstElementChild.cloneNode(true);
  const button = node.querySelector(".pokemon-card-button");
  const image = node.querySelector(".card-image");
  const number = node.querySelector(".number-badge");
  const badge = node.querySelector(".status-badge");
  const nameKo = node.querySelector(".card-name-ko");
  const nameEn = node.querySelector(".card-name-en");
  const generation = node.querySelector(".card-generation");

  const rarityView = rarityRepresentative(record);
  const owned = rarityView ? rarityView.ownedHere : Boolean(record.owned);
  node.classList.toggle("is-missing", !owned);
  const allPick = allViewPick(record);
  image.src = rarityView ? (rarityView.none ? NO_CARD_IMAGE : rarityView.imageUrl) : allPick?.i || record.imageUrl;
  image.alt = `${record.nameKo} 포켓몬 카드`;
  if (rarityView?.none) {
    node.classList.add("is-no-rarity-card");
    node.querySelector(".missing-overlay").textContent = "카드 없음";
    node.querySelector(".card-image-wrap").dataset.note = `${selectedRarityLabel()}\n카드 없음`;
  }
  image.addEventListener(
    "error",
    () => {
      node.classList.add("has-image-error");
    },
    { once: true },
  );

  number.textContent = record.numberLabel;
  applyStatusBadge(badge, owned);
  if (rarityView?.none) badge.textContent = "– 카드 없음";
  nameKo.textContent = record.nameKo;
  nameEn.textContent = record.nameEn;
  generation.textContent =
    rarityView?.picked || allPick
      ? `${record.generation}세대 · 직접 선택`
      : rarityView && !rarityView.none && rarityView.count
        ? `${record.generation}세대 · ${viewLabel(rarityView)} ${rarityView.count}장`
        : `${record.generation}세대`;
  button.setAttribute(
    "aria-label",
    `${record.numberLabel} ${record.nameKo}, ${
      rarityView?.none ? `${selectedRarityLabel()} 카드 없음` : owned ? "✓ 보유" : "○ 미보유"
    }, 상세 보기`,
  );
  button.addEventListener("click", () => {
    if (quickCollectActive()) {
      void quickCollect(record, node);
      return;
    }
    openCardDialog(record);
  });

  return node;
}

function getActiveFilterLabel() {
  const labels = [];

  if (state.generation !== "all") {
    labels.push(`${state.generation}세대`);
  }

  if (state.rarity !== "all") {
    const records = state.data.records;
    const withCard = records.filter((record) => !rarityRepresentative(record)?.none).length;
    const ownedHere = records.filter(isOwnedInView).length;
    labels.push(
      `${selectedRarityLabel()} (카드 있는 포켓몬 ${formatNumber(withCard)}종 중 보유 ${formatNumber(ownedHere)}종)`,
    );
  }

  if (state.status === "owned") {
    labels.push("보유");
  } else if (state.status === "missing") {
    labels.push("미보유");
  }

  if (state.query) {
    labels.push(`“${state.query}”`);
  }

  return labels.length ? `· ${labels.join(" · ")}` : "";
}

function render() {
  const records = getFilteredRecords();
  const visibleRecords = records.slice(0, state.visibleCount);
  const fragment = document.createDocumentFragment();

  for (const record of visibleRecords) {
    fragment.append(createCard(record));
  }

  elements.grid.replaceChildren(fragment);
  elements.grid.setAttribute("aria-busy", "false");
  setText(elements.resultCount, formatNumber(records.length));
  setText(elements.activeFilterLabel, getActiveFilterLabel());

  const hasResults = records.length > 0;
  elements.grid.hidden = !hasResults;
  elements.emptyState.hidden = hasResults;
  elements.loadMore.hidden =
    !hasResults || visibleRecords.length >= records.length;
  elements.visibleCount.textContent = hasResults
    ? `${formatNumber(visibleRecords.length)} / ${formatNumber(records.length)}종 표시 중`
    : "";
  elements.resetFilters.hidden = isDefaultFilterState();
}

function resetFilters() {
  state.query = "";
  state.generation = "all";
  state.status = "all";
  state.sort = "number";
  state.rarity = "all";
  state.rarities = [];
  state.visibleCount = INITIAL_BATCH_SIZE;
  elements.grid.classList.remove("is-rarity-view");
  for (const button of elements.rarityFilters.querySelectorAll("button")) {
    const active = button.dataset.rarity === "all";
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-pressed", String(active));
  }

  elements.searchInput.value = "";
  elements.sortSelect.value = "number";

  for (const button of elements.generationFilters.querySelectorAll("button")) {
    const isActive = button.dataset.generation === "all";
    button.classList.toggle("is-active", isActive);
    button.setAttribute("aria-pressed", String(isActive));
  }

  for (const button of elements.statusFilters.querySelectorAll("button")) {
    button.classList.toggle("is-active", button.dataset.status === "all");
  }

  render();
}

function openCardDialog(record) {
  activeRecord = record;
  elements.dialogImageWrap.classList.remove("has-image-error");
  elements.dialogImage.onload = () => elements.dialogImageWrap.classList.remove("has-image-error");
  elements.dialogImage.onerror = () => elements.dialogImageWrap.classList.add("has-image-error");
  const rarityView = rarityRepresentative(record);
  elements.dialogImage.src = dialogImageFor(record);
  elements.dialogImage.alt = `${record.nameKo} 포켓몬 카드 크게 보기`;
  elements.dialogImageWrap.classList.toggle("is-missing", !record.owned || Boolean(rarityView?.none));
  elements.dialogRarityRow.hidden = !rarityView;
  if (rarityView) {
    elements.dialogRarityCard.textContent = rarityView.none
      ? `${selectedRarityLabel()} 카드 없음`
      : rarityView.picked
        ? `직접 선택 · ${rarityView.cardName || ""}`
        : `${viewLabel(rarityView)} · ${rarityView.cardName || ""}${rarityView.count ? ` (${rarityView.count}장 중 대표)` : ""}`;
  }
  renderPickSection(record);
  elements.dialogNumber.textContent = record.numberLabel;
  applyStatusBadge(elements.dialogStatus, record.owned);
  if (rarityView?.none) {
    elements.dialogStatus.classList.remove("is-owned");
    elements.dialogStatus.classList.add("is-missing");
    elements.dialogStatus.textContent = "– 카드 없음";
  }
  elements.dialogNameKo.textContent = record.nameKo;
  elements.dialogNameEn.textContent = record.nameEn;
  elements.dialogGeneration.textContent = `${record.generation}세대`;
  void window.DigitalCardBinder?.relatedDex?.render?.(elements.dialog, record, {
    currentCollectionId: "national",
    currentGroupKey: record.number,
    image: record.imageUrl,
    name: record.nameKo,
  });
  elements.pickPanel.hidden = true;
  if (!elements.dialog.open) elements.dialog.showModal();
}

/* 대표카드 선택(2단계): 그 포켓몬의 모든 카드를 희귀도 탭으로 보여 주고 하나를 고른다. */
let nationalCardsPromise = null;

function loadNationalCards() {
  nationalCardsPromise ||= fetch(CARDS_URL)
    .then((response) => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.json();
    })
    .catch((error) => {
      nationalCardsPromise = null;
      throw error;
    });
  return nationalCardsPromise;
}

function renderPickSection(record) {
  const view = rarityRepresentative(record);
  const account = nationalAccount();
  const inRarityView = state.rarity !== "all" && Boolean(view || state.rarityIndex);
  elements.pickSection.hidden = true;
  elements.pickNote.hidden = true;
  elements.pickOpen.textContent = "대표카드 바꾸기";
  if (state.rarity === "all") {
    /* 전체 보기: 보유 등록이 없고 로그인했다면 대표 이미지를 저장하고, 아니면 둘러보기만 한다. */
    elements.pickSection.hidden = false;
    const actions = elements.pickOpen.parentElement;
    actions.hidden = false;
    const savable = Boolean(account.uid && account.canPick);
    elements.pickOpen.textContent = savable ? "대표카드 바꾸기" : "다른 희귀도 카드 보기";
    elements.pickReset.hidden = !allViewPick(record);
    const note = !account.uid
      ? "로그인하면 고른 카드를 대표카드로 저장할 수 있습니다."
      : "";
    elements.pickNote.textContent = note;
    elements.pickNote.hidden = !note;
    return;
  }
  if (!inRarityView || (account.uid && !account.canPick)) return;
  elements.pickSection.hidden = false;
  const ownedHere =
    Boolean(record.owned) && state.rarities.some((key) => rarityKey(key) === rarityKey(record.actualRarity));
  const actions = elements.pickOpen.parentElement;
  if (!account.uid) {
    elements.pickNote.textContent = "로그인하면 이 희귀도의 대표카드를 직접 바꿀 수 있습니다.";
    elements.pickNote.hidden = false;
    actions.hidden = true;
    return;
  }
  if (ownedHere) {
    elements.pickNote.textContent = `${viewLabel(view)} 카드를 보유 중이라 등록한 카드가 대표로 표시됩니다.`;
    elements.pickNote.hidden = false;
    actions.hidden = true;
    return;
  }
  actions.hidden = false;
  elements.pickReset.hidden = !view?.picked;
}

function pickedImage(source, base, code) {
  source = window.DigitalCardBinderImageCdn?.reviewedSource?.(code, source) || source;
  const value = String(source || "");
  return value.startsWith("@/") ? `${base || ""}${value.slice(1)}` : value;
}

async function openPickPanel() {
  const record = activeRecord;
  if (!record) return;
  elements.pickPanel.hidden = false;
  elements.pickPanel.scrollIntoView({ block: "nearest", behavior: "smooth" });
  elements.pickGrid.textContent = "카드를 불러오는 중…";
  let data;
  try {
    data = await loadNationalCards();
  } catch {
    elements.pickGrid.textContent = "카드 목록을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.";
    return;
  }
  const cards = data.pokemon?.[String(record.number)] || [];
  if (!cards.length) {
    elements.pickTabs.replaceChildren();
    elements.pickGrid.textContent = "연결된 한국어판 카드가 없습니다.";
    return;
  }
  const counts = new Map();
  for (const card of cards) counts.set(card[0], (counts.get(card[0]) || 0) + 1);
  const order = state.rarityIndex?.rarities || [];
  const rank = (key) => (order.indexOf(key) === -1 ? order.length : order.indexOf(key));
  const keys = [...counts.keys()].sort((a, b) => rank(a) - rank(b));
  const pickKey = pickKeyFor(record);
  const tabs = [pickKey, "all", ...keys.filter((key) => key !== pickKey)].filter(
    (key, index, list) => (key === "all" || counts.has(key)) && list.indexOf(key) === index,
  );
  const current =
    readPicks()[pickId(record)]?.c || rarityRepresentative(record)?.cardCode || "";
  const paint = (tab) => {
    elements.pickTabs.replaceChildren(
      ...tabs.map((key) => {
        const button = document.createElement("button");
        button.type = "button";
        button.dataset.pickTab = key;
        button.textContent =
          key === "all" ? `전체 ${cards.length}` : `${rarityLabel(key)} ${counts.get(key)}`;
        button.classList.toggle("is-active", key === tab);
        button.setAttribute("aria-pressed", String(key === tab));
        return button;
      }),
    );
    const fragment = document.createDocumentFragment();
    for (const card of cards.filter((item) => tab === "all" || item[0] === tab)) {
      const [rarity, setIndex, code, image, name] = card;
      const setTitle = data.sets?.[setIndex]?.[1] || data.sets?.[setIndex]?.[0] || "";
      const button = document.createElement("button");
      button.type = "button";
      button.className = "dialog-pick-item";
      button.dataset.cardCode = code;
      button.classList.toggle("is-current", code === current);
      const thumb = document.createElement("img");
      thumb.loading = "lazy";
      thumb.alt = name;
      thumb.src = pickedImage(image, data.imageBase, code);
      const caption = document.createElement("span");
      caption.textContent = `${rarityLabel(rarity)} · ${setTitle}`;
      button.append(thumb, caption);
      button.addEventListener("click", () => {
        const savable = state.rarity !== "all" || nationalAccount().canPick;
        if (!savable) {
          elements.dialogImage.src = pickedImage(image, data.imageBase, code);
          for (const item of elements.pickGrid.children) item.classList.toggle("is-current", item === button);
          return;
        }
        savePick(record, { c: code, i: pickedImage(image, data.imageBase, code), n: name, r: rarity, s: setTitle });
      });
      fragment.append(button);
    }
    elements.pickGrid.replaceChildren(fragment);
  };
  elements.pickTabs.onclick = (event) => {
    const button = event.target.closest("button[data-pick-tab]");
    if (button) paint(button.dataset.pickTab);
  };
  paint(counts.has(pickKey) ? pickKey : "all");
}

async function commitPick(record, pick) {
  const id = pickId(record);
  const previous = picksMap[id];
  picksMap = { ...picksMap };
  if (pick) picksMap[id] = pick;
  else delete picksMap[id];
  cachePicks();
  elements.pickPanel.hidden = true;
  refreshAfterPick(record);
  try {
    await window.DigitalCardBinder.nationalPicksStore.write(id, pick);
  } catch (error) {
    console.warn("대표카드 선택을 계정에 저장하지 못했습니다.", error);
    picksMap = { ...picksMap };
    if (previous) picksMap[id] = previous;
    else delete picksMap[id];
    cachePicks();
    refreshAfterPick(record);
    elements.pickNote.textContent = "저장하지 못했습니다. 잠시 후 다시 시도해 주세요.";
    elements.pickNote.hidden = false;
  }
}

const savePick = (record, pick) => commitPick(record, pick);
const resetPick = (record) => commitPick(record, null);

function refreshAfterPick(record, { silent = false } = {}) {
  if (!silent) render();
  if (activeRecord === record && elements.dialog.open) {
    const view = rarityRepresentative(record);
    elements.dialogImage.src = dialogImageFor(record);
    elements.dialogImageWrap.classList.toggle("is-missing", !record.owned || Boolean(view?.none));
    applyStatusBadge(elements.dialogStatus, record.owned);
    if (view?.none) {
      elements.dialogStatus.classList.remove("is-owned");
      elements.dialogStatus.classList.add("is-missing");
      elements.dialogStatus.textContent = "– 카드 없음";
    }
    elements.dialogRarityCard.textContent = !view
      ? ""
      : view.none
        ? `${selectedRarityLabel()} 카드 없음`
        : view.picked
          ? `직접 선택 · ${view.cardName || ""}`
          : `${viewLabel(view)} · ${view.cardName || ""}${view.count ? ` (${view.count}장 중 대표)` : ""}`;
    renderPickSection(record);
  }
}

function updateOwnedState(number, owned, imageUrl = "") {
  const record = state.data?.records.find(
    (candidate) => candidate.number === Number(number),
  );
  if (!record) return;

  if (!record.originalImageUrl) {
    record.originalImageUrl = record.imageUrl;
  }

  record.owned = Boolean(owned);
  record.imageUrl =
    record.owned && imageUrl
      ? imageUrl
      : record.originalImageUrl || record.imageUrl;

  const records = state.data.records;
  const ownedCount = records.filter((item) => item.owned).length;
  state.data.meta.recordCount = records.length;
  state.data.meta.owned = ownedCount;
  state.data.meta.missing = records.length - ownedCount;
  state.data.meta.completionRate = records.length
    ? Number(((ownedCount / records.length) * 100).toFixed(1))
    : 0;

  for (const generation of state.data.generations) {
    const generationRecords = records.filter(
      (item) => item.generation === generation.generation,
    );
    generation.count = generationRecords.length;
    generation.owned = generationRecords.filter((item) => item.owned).length;
    generation.missing = generation.count - generation.owned;
    generation.completionRate = generation.count
      ? Number(((generation.owned / generation.count) * 100).toFixed(1))
      : 0;

    const button = elements.generationFilters.querySelector(
      `button[data-generation="${generation.generation}"]`,
    );
    if (button) {
      button.title = `${generation.owned}/${generation.count}종 · ${generation.completionRate.toFixed(1)}%`;
    }
  }

  setSummary(state.data.meta);

  if (activeRecord === record && elements.dialog.open) {
    elements.dialogImage.src = dialogImageFor(record);
    elements.dialogImageWrap.classList.toggle("is-missing", !record.owned);
    applyStatusBadge(elements.dialogStatus, record.owned);
  }

  render();
}

/* 상세 이전/다음: 화면에 그려진 DOM이 아니라 현재 필터된 목록을 기준으로 이동한다(보유 체크로 목록이 다시 그려져도 유지). */
(window.DetailCardNavigationAdapters ||= {})["#card-dialog"] = {
  state: () => {
    if (!activeRecord || !state.data) return null;
    const list = getFilteredRecords();
    return { index: list.findIndex((item) => item.number === activeRecord.number), total: list.length };
  },
  step: (direction) => {
    const list = getFilteredRecords();
    const index = list.findIndex((item) => item.number === activeRecord?.number);
    const next = list[index + direction];
    if (index < 0 || !next) return;
    if (state.visibleCount < index + direction + 2) {
      state.visibleCount = index + direction + 2;
      render();
    }
    openCardDialog(next);
    elements.dialog.scrollTop = 0;
  },
};

window.PokemonDexNationalView = {
  setOwned: updateOwnedState,
};

function bindEvents() {
  elements.searchInput.addEventListener("input", (event) => {
    state.query = event.currentTarget.value;
    state.visibleCount = INITIAL_BATCH_SIZE;
    render();
  });

  elements.generationFilters.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-generation]");
    if (!button) {
      return;
    }

    state.generation = button.dataset.generation;
    state.visibleCount = INITIAL_BATCH_SIZE;

    for (const candidate of elements.generationFilters.querySelectorAll(
      "button",
    )) {
      const isActive = candidate === button;
      candidate.classList.toggle("is-active", isActive);
      candidate.setAttribute("aria-pressed", String(isActive));
    }

    render();
  });

  elements.pickOpen.addEventListener("click", () => {
    if (elements.pickPanel.hidden) void openPickPanel();
    else elements.pickPanel.hidden = true;
  });
  elements.pickReset.addEventListener("click", () => {
    if (activeRecord) resetPick(activeRecord);
  });
  window.addEventListener("pokemon-dex:national-account", () => {
    hydratePicks();
    if (quickCollectMode && !nationalAccount().uid) quickCollectMode = false;
    renderQuickCollectControl();
    if (state.rarity !== "all" && state.data) render();
  });

  elements.rarityFilters.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-rarity]");
    if (!button) return;
    toggleRarity(button.dataset.rarity);
  });

  elements.statusFilters.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-status]");
    if (!button) {
      return;
    }

    state.status = button.dataset.status;
    state.visibleCount = INITIAL_BATCH_SIZE;

    for (const candidate of elements.statusFilters.querySelectorAll("button")) {
      candidate.classList.toggle("is-active", candidate === button);
    }

    render();
  });

  elements.sortSelect.addEventListener("change", (event) => {
    state.sort = event.currentTarget.value;
    state.visibleCount = INITIAL_BATCH_SIZE;
    render();
  });

  elements.loadMore.addEventListener("click", () => {
    state.visibleCount += BATCH_SIZE;
    render();
  });

  elements.resetFilters.addEventListener("click", resetFilters);

  for (const button of document.querySelectorAll("[data-reset]")) {
    button.addEventListener("click", resetFilters);
  }

  elements.dialogClose.addEventListener("click", () => {
    elements.dialog.close();
  });

  elements.dialog.addEventListener("click", (event) => {
    if (event.target === elements.dialog) {
      elements.dialog.close();
    }
  });

  document.addEventListener("keydown", (event) => {
    const isShortcut =
      (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k";
    if (!isShortcut) {
      return;
    }

    event.preventDefault();
    elements.searchInput.focus();
  });
}

async function init() {
  try {
    const response = await fetch(DATA_URL);
    if (!response.ok) {
      throw new Error(`Data request failed with ${response.status}`);
    }

    state.data = await response.json();
    try {
      const rarityResponse = await fetch(RARITY_INDEX_URL);
      if (rarityResponse.ok) state.rarityIndex = await rarityResponse.json();
    } catch (rarityError) {
      console.warn("희귀도 대표카드 인덱스를 불러오지 못했습니다.", rarityError);
    }
    setSummary(state.data.meta);
    hydratePicks();
    createRarityFilters();
    createGenerationFilters(state.data.generations);
    bindEvents();
    bindQuickCollect();
    bindHideNoCard();
    render();

    const requestedNumber = Number(
      new URLSearchParams(window.location.search).get("pokemon"),
    );
    if (requestedNumber) {
      const record = state.data.records.find(
        (candidate) => candidate.number === requestedNumber,
      );
      if (record) {
        openCardDialog(record);
      }
    }
  } catch (error) {
    console.error(error);
    elements.grid.setAttribute("aria-busy", "false");
    elements.appError.hidden = false;
  }
}

init();
