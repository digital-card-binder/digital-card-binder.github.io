"use strict";

const $ = (id) => document.getElementById(id);
const DATA_URL = "./data/ar.json";
const SUPPLEMENT_URL = "./data/ar-supplement.json";
const NATIONAL_DEX_URL = "./data/pokedex.json";
const AR_METRIC = window.DigitalCardBinder?.catalog?.catalogMetrics?.ar || {};
const EXPECTED_GROUPS = Number(AR_METRIC.groupCount) || 0;
const EXPECTED_TOTAL = Number(AR_METRIC.itemCount) || 0;
const AR_VIEW = new URLSearchParams(window.location.search).get("view") === "series" ? "series" : "national";

let groups = [];
let allCards = [];
let nationalCards = [];
let selectedCode = AR_VIEW === "series" ? "all" : "national";
let status = "all";
let rarityFilter = new URLSearchParams(window.location.search).get("rarity") || "all";
let query = "";
let activeCard = null;
let accountApplied = false;
let quickCollectMode = false;
let quickCollectPinnedCards = new WeakSet();
let quickCollectViewKey = "";
let renderedCards = [];
let mobileSheetGestureStart = null;
const QUICK_COLLECT_STORAGE_KEY = "pokemonDexQuickCollectV1";

const pct = (amount, total) =>
  total ? Math.round((amount / total) * 1000) / 10 : 0;

function setText(id, value) {
  const element = $(id);
  if (element) element.textContent = value;
}

function pad(number) {
  return String(number).padStart(3, "0");
}

function padDex(number) {
  return String(number).padStart(4, "0");
}

function mergeGroups(baseGroups, supplementGroups) {
  const merged = Array.isArray(baseGroups) ? [...baseGroups] : [];
  const extras = Array.isArray(supplementGroups) ? supplementGroups : [];

  extras.forEach((extra) => {
    const code = String(extra?.code || "").toLowerCase();
    if (!code) return;
    const index = merged.findIndex(
      (group) => String(group?.code || "").toLowerCase() === code,
    );
    if (index >= 0) merged[index] = extra;
    else merged.push(extra);
  });

  return merged;
}

function scopedNationalGroups(sourceGroups) {
  return (Array.isArray(sourceGroups) ? sourceGroups : []).map(
    (group, groupIndex) => ({
      ...group,
      code: `national::${String(group?.code || groupIndex)}`,
      cards: (Array.isArray(group?.cards) ? group.cards : []).map((card) => ({
        ...card,
        owned: false,
        legacyOwned: false,
        accountKey: "",
      })),
    }),
  );
}

function viewUrl(nextView) {
  const url = new URL(window.location.href);
  url.searchParams.set("view", nextView);
  return url.href;
}

function installViewTabs() {
  const panel = document.querySelector(".catalog-panel");
  const heading = panel?.querySelector(".catalog-heading");
  if (!panel || !heading || panel.querySelector(".ar-view-tabs")) return;

  const tabs = document.createElement("nav");
  tabs.className = "ar-view-tabs";
  tabs.setAttribute("aria-label", "고레어 도감 보기 선택");
  tabs.innerHTML = `
    <a class="ar-view-tab" data-ar-view="national" href="${viewUrl("national")}">
      <span>전국도감별</span><small>전국도감 순</small>
    </a>
    <a class="ar-view-tab" data-ar-view="series" href="${viewUrl("series")}">
      <span>시리즈별</span><small>세트별 수집</small>
    </a>
  `;
  heading.insertAdjacentElement("afterend", tabs);

  tabs.querySelectorAll("[data-ar-view]").forEach((tab) => {
    const active = tab.dataset.arView === AR_VIEW;
    tab.classList.toggle("is-active", active);
    if (active) tab.setAttribute("aria-current", "page");
  });
}

function applyViewMode() {
  document.body?.classList.toggle("ar-view-national", AR_VIEW === "national");
  document.body?.classList.toggle("ar-view-series", AR_VIEW === "series");

  const description = document.querySelector(".hero-description");
  if (description) {
    description.textContent = AR_VIEW === "national"
      ? "전국도감 번호 순으로 모아보는 레어리티 컬렉션"
      : "레어리티·시리즈별로 모아보는 컬렉션";
  }

  const title = document.querySelector(".catalog-heading h2");
  if (title) title.textContent = AR_VIEW === "national" ? "전국도감별 카드" : "시리즈별 카드";

  const filterLabel = document.querySelector(".catalog-select .filter-label");
  if (filterLabel) filterLabel.textContent = AR_VIEW === "series" ? "시리즈 선택" : "보기 선택";
}

async function fetchJson(url, required = true) {
  try {
    // Revalidate static catalog data on each load while allowing a cached body on HTTP 304.
    const response = await fetch(url, { cache: "no-cache" });
    if (!response.ok) throw new Error(`${url} ${response.status}`);
    return await response.json();
  } catch (error) {
    if (required) throw error;
    console.warn(`${url} 데이터를 불러오지 못했습니다.`, error);
    return null;
  }
}

function normalizeGroups(sourceGroups) {
  const safeGroups = Array.isArray(sourceGroups) ? sourceGroups : [];
  groups = safeGroups.map((group) => ({
    ...group,
    cards: (Array.isArray(group.cards) ? group.cards : []).map((card) => ({
      ...card,
      setCode: String(group.code || ""),
      setTitle: String(group.title || ""),
      owned: Boolean(card.owned),
    })),
  }));

  allCards = groups.flatMap((group) => group.cards);

  const populatedGroupCount = groups.filter((group) => group.cards.length > 0).length;
  const isCurrent =
    (!EXPECTED_GROUPS || populatedGroupCount === EXPECTED_GROUPS) &&
    (!EXPECTED_TOTAL || allCards.length === EXPECTED_TOTAL);

  if (!isCurrent) {
    console.warn(
      `AR 데이터 수가 예상과 다릅니다: ${populatedGroupCount}세트 ${allCards.length}장`,
    );
  }
}

function rarityLabel(card) {
  if (card.rarity === "CHR") return "CHARACTER RARE";
  if (card.rarity === "CSR") return "CHARACTER SUPER RARE";
  if (card.rarity === "SR") return "SUPER RARE";
  if (card.rarity === "HR") return "HYPER RARE";
  if (card.rarity === "SAR") return "SPECIAL ART RARE";
  if (card.rarity === "UR") return "ULTRA RARE";
  if (card.rarity === "SSR") return "SHINY SUPER RARE";
  if (card.rarity === "MUR") return "MEGA ULTRA RARE";
  return "ART RARE";
}

function normalizePokemonName(name) {
  return String(name || "")
    .replace(/\s+(ex|V|VMAX|VSTAR)$/i, "")
    .trim();
}

function dexCandidates(name) {
  const normalized = normalizePokemonName(name);
  const candidates = [normalized];

  if (normalized.includes("의 ")) {
    candidates.push(normalized.slice(normalized.indexOf("의 ") + 2));
  }

  const parts = normalized.split(/\s+/);
  if (parts.length > 1) candidates.push(parts[parts.length - 1]);

  return [...new Set(candidates.filter(Boolean))];
}

function applyNationalDex(records) {
  if (!Array.isArray(records)) {
    nationalCards = [...allCards];
    return;
  }

  const dexByName = new Map(
    records
      .filter((record) => record && record.nameKo)
      .map((record) => [String(record.nameKo), Number(record.number)]),
  );

  let unmatched = 0;
  allCards.forEach((card, releaseIndex) => {
    card.releaseIndex = releaseIndex;
    card.dexNumber = null;

    for (const candidate of dexCandidates(card.name)) {
      const dexNumber = dexByName.get(candidate);
      if (Number.isFinite(dexNumber) && dexNumber > 0) {
        card.dexNumber = dexNumber;
        break;
      }
    }

    if (!card.dexNumber) unmatched += 1;
  });

  nationalCards = [...allCards].sort((a, b) => {
    const aDex = a.dexNumber ?? Number.POSITIVE_INFINITY;
    const bDex = b.dexNumber ?? Number.POSITIVE_INFINITY;
    return aDex - bDex || a.releaseIndex - b.releaseIndex;
  });

  if (unmatched) {
    console.warn(`전국도감 번호를 찾지 못한 AR 카드가 ${unmatched}장 있습니다.`);
  }
}

function visibleCards() {
  if (selectedCode === "national") return nationalCards.length ? nationalCards : allCards;
  if (selectedCode === "all") return allCards;
  return groups.find((group) => group.code === selectedCode)?.cards || [];
}

function selectedLabel() {
  if (selectedCode === "national") return "전국도감 순";
  if (selectedCode === "all") return "시리즈 발매 순";
  const group = groups.find((item) => item.code === selectedCode);
  return group ? `${group.code} · ${group.title}` : "전체 AR 모음";
}

function selectedOrderNote() {
  if (selectedCode === "national") {
    return "전국도감 번호 오름차순 · 같은 포켓몬은 공식 발매 순";
  }
  if (selectedCode === "all") return "공식 발매 순서 · 카드번호 오름차순";
  return "세트 카드번호 오름차순";
}

function readQuickCollectPreference() {
  try {
    return window.localStorage.getItem(QUICK_COLLECT_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

function writeQuickCollectPreference(value) {
  try {
    window.localStorage.setItem(QUICK_COLLECT_STORAGE_KEY, value ? "1" : "0");
  } catch {
    // 저장소가 제한되어도 현재 화면에서는 빠른 수집을 사용할 수 있습니다.
  }
}

function quickCollectCanEdit() {
  return Boolean(window.PokemonDexPageAccount?.canEdit?.());
}

function renderQuickCollectControl() {
  let wrap = document.querySelector("#catalog-quick-collect");
  if (!wrap) {
    wrap = document.createElement("div");
    wrap.id = "catalog-quick-collect";
    wrap.className = "catalog-quick-collect";
    wrap.innerHTML = `
      <div class="catalog-quick-collect-copy">
        <strong>빠른 수집</strong>
        <span>카드를 한 번 눌러 보유 · 미보유를 바로 바꿉니다.</span>
      </div>
      <label class="catalog-quick-collect-switch">
        <input id="catalog-quick-collect-toggle" type="checkbox" aria-label="빠른 수집 모드" />
        <span aria-hidden="true"></span>
        <b>OFF</b>
      </label>
    `;
    const resultActions = document.querySelector(
      ".catalog-panel .results-bar .results-bar-actions",
    );
    if (resultActions) {
      wrap.classList.add("catalog-quick-collect--inline");
      resultActions.prepend(wrap);
    } else {
      const anchor =
        document.querySelector(".catalog-filter-row") ||
        document.querySelector(".catalog-toolbar");
      anchor?.insertAdjacentElement("afterend", wrap);
    }

    const input = wrap.querySelector("#catalog-quick-collect-toggle");
    input?.addEventListener("change", () => {
      const next = Boolean(input.checked);
      if (next && !quickCollectCanEdit()) {
        input.checked = false;
        (window.DcbLoginPrompt || window.alert)("Google 로그인 후 빠른 수집 모드를 사용할 수 있습니다.");
        return;
      }
      quickCollectMode = next;
      quickCollectPinnedCards = new WeakSet();
      render();
      writeQuickCollectPreference(next);
      void window.PokemonDexPageAccount?.writeQuickCollectPreference?.(next);
      document.body.classList.toggle("is-quick-collect", next);
      renderQuickCollectControl();
    });
  }

  // AR has its own script. Keep its switch in the same compact results
  // toolbar as the other card dexes, even if load order changes.
  const finalActions = document.querySelector(
    ".catalog-panel .results-bar .results-bar-actions",
  );
  if (finalActions && wrap.parentElement !== finalActions) {
    wrap.classList.add("catalog-quick-collect--inline");
    finalActions.prepend(wrap);
  }

  const input = wrap.querySelector("#catalog-quick-collect-toggle");
  const label = wrap.querySelector(".catalog-quick-collect-switch b");
  if (input) input.checked = quickCollectMode;
  if (label) label.textContent = quickCollectMode ? "ON" : "OFF";
  wrap.classList.toggle("is-active", quickCollectMode);
}

function badge(owned) {
  const element = document.createElement("span");
  element.className = `status-badge ${owned ? "is-owned" : "is-missing"}`;
  element.textContent = owned ? "보유" : "미보유";
  return element;
}

function refreshCounts() {
  groups.forEach((group) => {
    group.total = group.cards.length;
    group.owned = group.cards.filter((card) => card.owned).length;
  });

  const total = allCards.length;
  const owned = allCards.filter((card) => card.owned).length;
  const rate = pct(owned, total);
  const selectedCards = visibleCards();
  const selectedOwned = selectedCards.filter((card) => card.owned).length;

  setText("catalog-owned", owned);
  setText("catalog-total", total);
  setText("catalog-missing", total - owned);
  setText("catalog-rate", `${rate}%`);
  setText("stat-catalog-groups", groups.filter((group) => group.cards.length > 0).length);
  setText("stat-catalog-total", total);
  setText("stat-catalog-rate", rate);
  setText("ar-footer-note", `포켓몬코리아 카드번호 기준 · 세트별 카드번호 오름차순 · ${total}장`);
  setText("selected-name", selectedLabel());
  setText(
    "selected-progress",
    `${selectedOwned} / ${selectedCards.length}장 · ${pct(selectedOwned, selectedCards.length)}%`,
  );

  const orderNote = document.querySelector(".ar-order-note");
  if (orderNote) orderNote.textContent = selectedOrderNote();

  const ring = $("catalog-progress-ring");
  if (ring) ring.style.setProperty("--progress", rate);
}

function updateCompletionButton(button, card) {
  if (!button) return;
  const owned = Boolean(card.owned);
  button.classList.toggle("is-complete", owned);
  button.classList.remove("is-saving");
  button.disabled = false;
  button.setAttribute("aria-pressed", String(owned));
  button.setAttribute(
    "aria-label",
    owned ? `${card.name} 수집완료 취소` : `${card.name} 수집완료로 표시`,
  );
  button.title = owned
    ? "다시 누르면 미보유로 변경됩니다."
    : "로그인한 내 도감에 수집완료로 저장합니다.";
  button.textContent = owned ? "✓ 수집완료" : "수집완료";
}

function updateDialog(card) {
  const image = $("catalog-dialog-image");
  const imageWrap = $("catalog-dialog-image-wrap");
  const imageFallback = $("catalog-dialog-image-fallback");

  if (image && imageWrap) {
    imageWrap.classList.remove("has-image-error");
    image.onload = () => imageWrap.classList.remove("has-image-error");
    image.onerror = () => imageWrap.classList.add("has-image-error");
    image.src = card.image || "";
    image.alt = `${card.name} 카드`;
    imageWrap.classList.toggle("is-missing", !card.owned);
  }

  if (imageFallback) {
    imageFallback.textContent =
      ["m5", "m6"].includes(String(card.setCode).toLowerCase())
        ? "포켓몬코리아 공식 AR 이미지 준비 중"
        : "이미지를 불러오지 못했습니다";
  }

  setText("dialog-code", card.code);
  setText("dialog-name", card.name);
  setText("dialog-meta", `${String(card.setCode).toUpperCase()} ${rarityLabel(card)}`);
  setText("dialog-group", `${card.setCode} · ${card.setTitle}`);
  setText("dialog-number", `${pad(card.number)} / ${card.denominator}`);

  const statusBadge = $("dialog-status");
  if (statusBadge) {
    statusBadge.className = `status-badge ${card.owned ? "is-owned" : "is-missing"}`;
    statusBadge.textContent = card.owned ? "보유" : "미보유";
  }

  const toggle = $("dialog-toggle");
  if (toggle) {
    toggle.classList.toggle("is-complete", card.owned);
    toggle.disabled = false;
    toggle.textContent = card.owned ? "✓ 수집완료" : "수집완료로 표시";
  }
}

function isMobileCardSheet() {
  return Boolean(window.matchMedia?.("(max-width: 690px)")?.matches);
}

function closeArDialog() {
  const dialog = $("catalog-dialog");
  if (!dialog) return;
  if (typeof dialog.close === "function") dialog.close();
  else dialog.removeAttribute("open");
}

function updateMobileCardSheetControls() {
  const dialog = $("catalog-dialog");
  if (!dialog || !activeCard) return;
  const index = renderedCards.indexOf(activeCard);
  const previous = dialog.querySelector("[data-sheet-prev]");
  const next = dialog.querySelector("[data-sheet-next]");
  const collect = dialog.querySelector("[data-sheet-collect]");

  if (previous) previous.disabled = index <= 0;
  if (next) next.disabled = index < 0 || index >= renderedCards.length - 1;
  if (collect) {
    const owned = Boolean(activeCard.owned);
    collect.classList.toggle("is-owned", owned);
    collect.textContent = owned ? "✓ 보유 중 · 미보유로 변경" : "보유로 표시";
    collect.setAttribute("aria-pressed", String(owned));
  }
}

function animateMobileSheetDirection(direction) {
  const dialog = $("catalog-dialog");
  if (!dialog || !isMobileCardSheet()) return;
  const className = direction > 0
    ? "is-sheet-swipe-left"
    : "is-sheet-swipe-right";
  dialog.classList.remove("is-sheet-swipe-left", "is-sheet-swipe-right");
  void dialog.offsetWidth;
  dialog.classList.add(className);
  window.setTimeout(() => dialog.classList.remove(className), 220);
}

function openAdjacentCard(direction) {
  if (!activeCard || !renderedCards.length) return;
  const index = renderedCards.indexOf(activeCard);
  const nextIndex = index + direction;
  if (index < 0 || nextIndex < 0 || nextIndex >= renderedCards.length) return;

  activeCard = renderedCards[nextIndex];
  updateDialog(activeCard);
  updateMobileCardSheetControls();
  animateMobileSheetDirection(direction);
  window.DetailCardNavigation?.sync("#catalog-dialog");
}

// 하단 이동 막대·키보드·스와이프가 이 화면의 활성 카드 하나만 기준으로 이동하도록 등록한다.
(window.DetailCardNavigationAdapters ||= {})["#catalog-dialog"] = {
  state: () => (activeCard ? { index: renderedCards.indexOf(activeCard), total: renderedCards.length } : null),
  step: (direction) => openAdjacentCard(direction),
};

function ensureMobileCardSheetControls() {
  const dialog = $("catalog-dialog");
  const copy = dialog?.querySelector(".dialog-card-copy");
  const imageWrap = dialog?.querySelector(".dialog-card-image");
  if (!dialog || !copy || !imageWrap) return;

  if (!dialog.querySelector(".mobile-card-sheet-nav")) {
    const nav = document.createElement("div");
    nav.className = "mobile-card-sheet-nav";
    nav.innerHTML = `
      <button type="button" data-sheet-prev aria-label="이전 카드">‹</button>
      <button type="button" data-sheet-next aria-label="다음 카드">›</button>
    `;
    nav.querySelector("[data-sheet-prev]")
      ?.addEventListener("click", () => openAdjacentCard(-1));
    nav.querySelector("[data-sheet-next]")
      ?.addEventListener("click", () => openAdjacentCard(1));
    dialog.append(nav);
  }

  if (!dialog.querySelector(".mobile-card-sheet-actions")) {
    const actions = document.createElement("div");
    actions.className = "mobile-card-sheet-actions";
    actions.innerHTML = `
      <button type="button" class="is-primary" data-sheet-collect>보유로 표시</button>
    `;
    actions.querySelector("[data-sheet-collect]")?.addEventListener("click", async () => {
      if (!activeCard) return;
      const control = actions.querySelector("[data-sheet-collect]");
      await toggleCard(activeCard, control);
      updateMobileCardSheetControls();
    });
    copy.append(actions);
  }

  if (!imageWrap.dataset.mobileSheetGesture) {
    imageWrap.dataset.mobileSheetGesture = "true";
    imageWrap.addEventListener("touchstart", (event) => {
      if (!isMobileCardSheet() || event.touches.length !== 1) return;
      const touch = event.touches[0];
      mobileSheetGestureStart = { x: touch.clientX, y: touch.clientY };
    }, { passive: true });
    imageWrap.addEventListener("touchend", (event) => {
      if (!mobileSheetGestureStart || !isMobileCardSheet()) return;
      const touch = event.changedTouches?.[0];
      if (!touch) return;
      const dx = touch.clientX - mobileSheetGestureStart.x;
      const dy = touch.clientY - mobileSheetGestureStart.y;
      mobileSheetGestureStart = null;

      // 좌우 스와이프는 공통 상세 이동 모듈이 처리한다. 여기서는 아래로 내려 닫기만 담당한다.
      if (dy >= 90 && Math.abs(dy) > Math.abs(dx) * 1.25) {
        closeArDialog();
      }
    }, { passive: true });
  }

  updateMobileCardSheetControls();
}

function openDialog(card) {
  activeCard = card;
  updateDialog(card);
  ensureMobileCardSheetControls();
  const dialog = $("catalog-dialog");
  if (!dialog) return;
  if (typeof dialog.showModal === "function") dialog.showModal();
  else dialog.setAttribute("open", "");
  updateMobileCardSheetControls();
}

async function toggleCard(card, button) {
  const account = window.PokemonDexPageAccount;
  if (!account?.canEdit?.()) {
    (window.DcbLoginPrompt || window.alert)("Google 로그인 후 내 수집 상태를 저장할 수 있습니다.");
    return;
  }

  if (!card.accountKey) {
    alert("보유정보를 불러오는 중입니다. 잠시 후 다시 눌러주세요.");
    return;
  }

  const nextOwned = !card.owned;
  if (button) {
    button.disabled = true;
    button.classList.add("is-saving");
    button.textContent = "저장 중…";
  }

  const dialogToggle = $("dialog-toggle");
  if (activeCard === card && dialogToggle) {
    dialogToggle.disabled = true;
    dialogToggle.textContent = "저장 중…";
  }

  try {
    const saved = await account.saveOwned(card.accountKey, nextOwned);
    card.owned = Boolean(saved?.owned);
    refreshCounts();
    // Only status-filtered lists change membership. Preserve the other images,
    // scroll position and handlers, even if the filter changed during the save.
    const index = renderedCards.indexOf(card);
    const article = $("catalog-grid")?.children[index];
    if (quickCollectMode && card.quickCollectSaving && article) quickCollectPinnedCards.add(card);
    if ((status !== "all" && !quickCollectPinnedCards.has(card)) || !article) {
      render();
    } else {
      article.classList.toggle("is-missing", !card.owned);
      article.querySelector(".status-badge")?.replaceWith(badge(card.owned));
      updateCompletionButton(article.querySelector(".collection-complete-button"), card);
    }
    if (activeCard === card) updateDialog(card);
  } catch (error) {
    console.error(error);
    alert(error?.message || "수집 상태를 저장하지 못했습니다.");
    if (button) updateCompletionButton(button, card);
    if (activeCard === card) updateDialog(card);
  }
}

async function quickToggleCard(card, button) {
  if (card.quickCollectSaving) return;
  card.quickCollectSaving = true;
  try {
    await toggleCard(card, button);
  } finally {
    card.quickCollectSaving = false;
  }
}

function makeCard(card) {
  const article = document.createElement("article");
  article.className = `pokemon-card ar-card catalog-card has-completion-action${
    card.owned ? "" : " is-missing"
  }`;

  const button = document.createElement("button");
  button.type = "button";
  button.className = "pokemon-card-button";

  const imageWrap = document.createElement("span");
  imageWrap.className = "card-image-wrap";

  const image = document.createElement("img");
  image.className = "card-image";
  image.loading = "lazy";
  image.src = card.image || "";
  image.alt = `${card.name} 카드`;
  image.onerror = () => article.classList.add("has-image-error");

  const missing = document.createElement("span");
  missing.className = "missing-overlay";
  missing.textContent = "미보유";

  const rarity = document.createElement("span");
  rarity.className = "ar-rarity-badge";
  rarity.textContent = card.rarity || "AR";
  rarity.dataset.rarity = card.rarity || "AR";

  const fallback = document.createElement("span");
  fallback.className = "image-fallback";
  const fallbackBall = document.createElement("span");
  fallbackBall.className = "fallback-ball";
  fallbackBall.append(document.createElement("span"));
  const fallbackCopy = document.createElement("span");
  fallbackCopy.textContent =
    ["m5", "m6"].includes(String(card.setCode).toLowerCase())
      ? "포켓몬코리아 공식 AR 이미지 준비 중"
      : "이미지를 불러오지 못했습니다";
  fallback.append(fallbackBall, fallbackCopy);
  imageWrap.append(image, missing, rarity, fallback);

  const body = document.createElement("span");
  body.className = "card-body";

  const top = document.createElement("span");
  top.className = "card-topline";
  const number = document.createElement("span");
  number.className = "number-badge";
  number.textContent = card.code;
  top.append(number, badge(card.owned));

  const tag = document.createElement("span");
  tag.className = "card-tag";
  tag.textContent = window.DigitalCardBinder?.cardIdentity?.seriesTag(card.setCode, card.number) || "";
  body.classList.add("has-card-tag");

  const name = document.createElement("strong");
  name.className = "card-name-ko";
  name.textContent = card.name;

  const setName = document.createElement("span");
  setName.className = "ar-card-set";
  setName.textContent =
    selectedCode === "national" && card.dexNumber
      ? `#${padDex(card.dexNumber)} · ${card.setCode} · ${card.setTitle}`
      : `${card.setCode} · ${card.setTitle}`;

  const meta = document.createElement("span");
  meta.className = "card-meta";
  meta.textContent = `${pad(card.number)} / ${card.denominator} · ${rarityLabel(card)}`;

  body.append(top, tag, name, setName, meta);
  button.append(imageWrap, body);

  const complete = document.createElement("button");
  complete.type = "button";
  complete.className = "collection-complete-button";
  updateCompletionButton(complete, card);
  complete.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    void toggleCard(card, complete);
  });

  button.addEventListener("click", () => {
    if (quickCollectMode) {
      void quickToggleCard(card, complete);
      return;
    }
    openDialog(card);
  });

  const detail = document.createElement("button");
  detail.type = "button";
  detail.className = "catalog-card-detail-button";
  detail.textContent = "•••";
  detail.setAttribute("aria-label", `${card.name} 상세 보기`);
  detail.title = "상세 보기";
  detail.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    openDialog(card);
  });

  article.append(button, complete, detail);
  window.DcbThemeSelection?.register(article, card);
  return article;
}


function renderRarityChips(cards) {
  let bar = $("ar-rarity-chips");
  if (!bar) {
    const row = document.querySelector(".catalog-toolbar");
    if (!row) return;
    bar = document.createElement("div");
    bar.id = "ar-rarity-chips";
    // 다른 도감의 분류 버튼과 같은 공통 모양을 쓴다.
    bar.className = "ar-rarity-chips pill-group";
    bar.setAttribute("role", "group");
    bar.setAttribute("aria-label", "레어도 선택");
    bar.addEventListener("click", (event) => {
      const button = event.target.closest("button[data-rarity]");
      if (!button) return;
      rarityFilter = button.dataset.rarity;
      render();
      // 버튼을 다시 그려도 키보드 선택 위치를 유지한다.
      bar.querySelector(`button[data-rarity="${rarityFilter}"]`)?.focus({ preventScroll: true });
    });
    row.before(bar);
  }
  const counts = {};
  cards.forEach((card) => {
    const key = card.rarity || "AR";
    counts[key] = (counts[key] || 0) + 1;
  });
  const { compare, isFilterable } = window.DigitalCardBinder.rarityFilter;
  const availableKeys = Object.keys(counts);
  const keys = availableKeys.filter(isFilterable).sort(compare);
  if (rarityFilter !== "all" && !keys.includes(rarityFilter)) rarityFilter = "all";
  const make = (key, label) => {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.rarity = key;
    button.textContent = label;
    button.classList.toggle("is-active", rarityFilter === key);
    button.setAttribute("aria-pressed", String(rarityFilter === key));
    return button;
  };
  bar.replaceChildren(
    make("all", `전체 ${cards.length}`),
    ...keys.map((key) => make(key, `${key} ${counts[key]}`)),
  );
  bar.hidden = keys.length === 0 || availableKeys.length < 2;
}

function syncRaritySublinks() {
  document.querySelectorAll("[data-rarity-link]").forEach((link) => {
    link.classList.toggle("is-sub-active", link.dataset.rarityLink === rarityFilter);
  });
  try {
    const url = new URL(window.location.href);
    if (rarityFilter === "all") url.searchParams.delete("rarity");
    else url.searchParams.set("rarity", rarityFilter);
    window.history.replaceState(null, "", url);
  } catch (error) {
    /* 주소 갱신 실패는 무시 */
  }
}

function render() {
  const grid = $("catalog-grid");
  if (!grid) return;
  renderRarityChips(visibleCards());
  syncRaritySublinks();

  const normalizedQuery = query.normalize("NFKC").trim().toLowerCase();
  const baseCards = visibleCards();
  const viewKey = JSON.stringify([selectedCode, status, rarityFilter, normalizedQuery]);
  if (viewKey !== quickCollectViewKey) {
    quickCollectViewKey = viewKey;
    quickCollectPinnedCards = new WeakSet();
  }
  const shown = baseCards.filter((card) => {
    const matchesStatus =
      status === "all" || (status === "owned") === Boolean(card.owned) || (quickCollectMode && quickCollectPinnedCards.has(card));
    const haystack = [
      card.name,
      card.code,
      card.setCode,
      card.setTitle,
      card.number,
      card.dexNumber,
      card.dexNumber ? `#${padDex(card.dexNumber)}` : "",
    ]
      .join(" ")
      .normalize("NFKC").toLowerCase();
    const matchesRarity = rarityFilter === "all" || (card.rarity || "AR") === rarityFilter;
    return matchesStatus && matchesRarity && (!normalizedQuery || haystack.includes(normalizedQuery));
  });

  renderedCards = shown;
  // Paint the first rows before constructing the rest of the large AR grid.
  // Navigation always uses the full filtered list. A new render cancels stale work.
  const firstBatch = 96;
  grid.replaceChildren(...shown.slice(0, firstBatch).map(makeCard));
  function appendBatch(start) {
    if (shown !== renderedCards || !grid.isConnected) return;
    const end = Math.min(start + 256, shown.length);
    grid.append(...shown.slice(start, end).map(makeCard));
    if (end < shown.length) window.requestAnimationFrame(() => appendBatch(end));
  }
  if (shown.length > firstBatch) window.requestAnimationFrame(() => appendBatch(firstBatch));
  grid.removeAttribute("aria-busy");
  setText("result-count", shown.length);

  const empty = $("catalog-empty");
  if (empty) {
    empty.hidden = shown.length !== 0;
    const emptyGroup = groups.find((group) => group.code === selectedCode && group.cards.length === 0);
    if (!shown.length && emptyGroup && !normalizedQuery) {
      setText("empty-title", "이 세트에는 AR이 없습니다");
      setText(
        "empty-copy",
        selectedCode === "sv8a"
          ? "테라스탈 페스티벌 ex는 AR 0종으로 확인되었습니다."
          : `${emptyGroup.title}에는 AR 이상 레어리티 카드가 없습니다.`,
      );
    } else {
      setText("empty-title", "검색 결과가 없습니다");
      setText("empty-copy", "다른 세트나 검색어를 선택해 보세요.");
    }
  }
}

function buildSelect() {
  const select = $("catalog-select");
  if (!select) return;
  select.replaceChildren();

  const allViews = document.createElement("optgroup");
  allViews.label = "전체 보기";

  const national = document.createElement("option");
  national.value = "national";
  national.textContent = `전국도감 순 · ${allCards.length}장`;

  const all = document.createElement("option");
  all.value = "all";
  all.textContent = `시리즈 발매 순 · ${allCards.length}장`;

  if (AR_VIEW === "national") {
    allViews.append(national);
  } else {
    allViews.append(all);
  }
  select.append(allViews);

  if (AR_VIEW === "series") {
    const seriesViews = document.createElement("optgroup");
    seriesViews.label = "시리즈별";
    groups.forEach((group) => {
      const option = document.createElement("option");
      option.value = group.code;
      option.textContent = `${group.code} · ${group.title} · ${group.cards.length}장`;
      seriesViews.append(option);
    });
    select.append(seriesViews);
  }
  select.value = selectedCode;
}

function bindUi() {
  $("catalog-select")?.addEventListener("change", (event) => {
    selectedCode = event.target.value;
    refreshCounts();
    render();
  });

  $("catalog-search")?.addEventListener("input", (event) => {
    query = event.target.value;
    render();
  });

  $("catalog-status")?.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    status = button.dataset.status;
    event.currentTarget
      .querySelectorAll("button")
      .forEach((item) => item.classList.toggle("is-active", item === button));
    render();
  });

  $("dialog-close")?.addEventListener("click", closeArDialog);
  $("catalog-dialog")?.addEventListener("click", (event) => {
    if (event.target === event.currentTarget) closeArDialog();
  });

  $("dialog-toggle")?.addEventListener("click", () => {
    if (activeCard) void toggleCard(activeCard, $("dialog-toggle"));
  });
}

function showFatalError(error) {
  $("catalog-grid")?.removeAttribute("aria-busy");
  console.error("AR 초기화 실패", error);
  const errorBox = $("catalog-error");
  if (!errorBox) return;
  errorBox.hidden = false;
  const copy = errorBox.querySelector("span");
  if (copy) copy.textContent = error?.message || "페이지를 새로고침해 주세요.";
}

async function applyAccountState() {
  const account = window.PokemonDexPageAccount;
  if (!account) return;

  try {
    await account.ready;
    const previousOwned = allCards.map((card) => card.owned);
    if (AR_VIEW === "national") {
      const scopedGroups = scopedNationalGroups(groups);
      account.applyGroups(scopedGroups);
      groups.forEach((group, groupIndex) => {
        (group.cards || []).forEach((card, cardIndex) => {
          const scopedCard = scopedGroups[groupIndex]?.cards?.[cardIndex];
          if (!scopedCard) return;
          card.owned = Boolean(scopedCard.owned);
          card.accountKey = scopedCard.accountKey || "";
        });
      });
    } else {
      account.applyGroups(groups);
    }
    accountApplied = true;
    refreshCounts();
    // Account keys are read from the same card objects by the click handlers.
    // Keep the grid (including any in-progress tap) when nothing visible changed.
    if (allCards.some((card, index) => card.owned !== previousOwned[index])) render();
  } catch (error) {
    accountApplied = false;
    console.warn(
      "AR 보유정보 적용에 실패했습니다. 카드 목록은 기본 상태로 계속 표시합니다.",
      error,
    );
  }
}

async function init() {
  try {
    // 1) 카드 데이터는 일반 fetch만 사용한다. 보충 데이터 실패 시 기본 목록으로라도 연다.
    installViewTabs();
    applyViewMode();
    const dexRequest = fetchJson(NATIONAL_DEX_URL, false);
    const [baseData, supplementData] = await Promise.all([
      fetchJson(DATA_URL, true),
      fetchJson(SUPPLEMENT_URL, false),
    ]);

    normalizeGroups(mergeGroups(baseData, supplementData || []));
    nationalCards = [...allCards];

    // 2) 목록/필터를 먼저 만든다. 이후 부가 기능이 실패해도 빈 화면이 되지 않는다.
    buildSelect();
    refreshCounts();
    bindUi();

    // Avoid building the entire grid twice when the parallel index is ready.
    // A slow or unavailable index must not block the release-order fallback.
    const fallback = window.setTimeout(render, 500);
    const dexData = await dexRequest;
    window.clearTimeout(fallback);
    if (dexData?.records) {
      try {
        applyNationalDex(dexData.records);
        refreshCounts();
      } catch (error) {
        console.warn("AR 전국도감 정렬 적용에 실패했습니다.", error);
        nationalCards = [...allCards];
      }
    }

    if (!renderedCards.length || (dexData?.records && (selectedCode === "national" || query))) render();

    // 4) 마지막에 기존 Firestore 보유상태를 덮어씌운다. 실패해도 목록 자체는 유지한다.
    await applyAccountState();

    await window.PokemonDexPageAccount?.syncQuickCollectPreference?.();
    quickCollectMode = readQuickCollectPreference() && quickCollectCanEdit();
    document.body.classList.toggle("is-quick-collect", quickCollectMode);
    renderQuickCollectControl();
  } catch (error) {
    showFatalError(error);
  }
}

void init();
