"use strict";

const PROMODEX_DATA_URL = "./data/promo.json?v=1";
const PROMODEX_ALL = "__all__";
const promodexEl = (id) => document.getElementById(id);

let promodexDataset = null;
let selectedSet = PROMODEX_ALL;
let statusFilter = "all";
let searchQuery = "";
let activeCard = null;

const rate = (owned, total) => total ? Math.round((owned / total) * 1000) / 10 : 0;
const allCards = () => promodexDataset.groups.flatMap((group) => group.cards || []);

function setVariants(setCode) {
  const raw = String(setCode || "").trim();
  if (!raw) return [];
  const variants = new Set([raw, raw.toUpperCase(), raw.toLowerCase()]);
  const match = raw.match(/^(sv)(\d+)([a-z]*)$/i);
  if (match) {
    variants.add(`SV${match[2]}${match[3].toLowerCase()}`);
    variants.add(`SV${match[2]}${match[3].toUpperCase()}`);
  }
  return [...variants].filter(Boolean);
}

function imageLocation(card) {
  const setCode = String(card.set || "").trim();
  let series = String(card.series || "").trim().toUpperCase();
  if (!series) {
    if (/^SV/i.test(setCode)) series = "SV";
    else if (/^(?:M\d|MC|M-P)/i.test(setCode)) series = "MEGA";
    else series = "S";
  }

  let folder = setCode;
  if (/^S5[RI]$/i.test(setCode)) folder = "S5";
  else if (/^S6[HK]$/i.test(setCode)) folder = "S6";
  else if (/^S10[DP]$/i.test(setCode)) folder = "S10";
  return { series, folder };
}

function imageCandidates(card) {
  const candidates = [];
  const add = (value) => {
    const url = String(value || "").trim();
    if (url && !candidates.includes(url)) candidates.push(url);
  };
  add(card.image);
  const number = String(card.cardNumber || "").split("/", 1)[0].trim().padStart(3, "0");
  if (!number) return candidates;
  const { series, folder } = imageLocation(card);
  for (const setCode of setVariants(card.set)) {
    ["png", "jpg", "jpeg", "webp"].forEach((extension) => {
      add(`https://cards.image.pokemonkorea.co.kr/data/wmimages/${series}/${folder}/${setCode}_${number}.${extension}`);
    });
  }
  return candidates;
}

function loadImage(image, card, onError) {
  const candidates = imageCandidates(card);
  let index = 0;
  image.onload = () => {
    if (image.src) card.image = image.src;
  };
  image.onerror = () => {
    if (index >= candidates.length) {
      image.onerror = null;
      if (typeof onError === "function") onError();
      return;
    }
    image.src = candidates[index++];
  };
  if (candidates.length) image.src = candidates[index++];
  else if (typeof onError === "function") onError();
}

function setScopedCards() {
  if (selectedSet === PROMODEX_ALL) return allCards();
  return promodexDataset.groups.find((group) => group.code === selectedSet)?.cards || [];
}

function selectedCards() {
  const cards = setScopedCards();
  return cards;
}

let rarityCtl = null;
function ensureRarityFilter() {
  if (rarityCtl) return rarityCtl;
  const host = document.querySelector(".promodex-filter-panel");
  const factory = window.DigitalCardBinder?.rarityFilter;
  if (host && factory) rarityCtl = factory.create({ host, onChange: () => render() });
  return rarityCtl;
}

function matches(card) {
  if (rarityCtl && !rarityCtl.matches(card)) return false;
  const statusOk = statusFilter === "all" || (statusFilter === "owned") === Boolean(card.owned);
  const query = searchQuery.normalize("NFKC").trim().toLowerCase();
  if (!statusOk) return false;
  if (!query) return true;
  const haystack = [card.series, card.name, card.set, card.setName, card.cardNumber, card.rarity, card.category, card.evidence, card.illustrator]
    .filter(Boolean)
    .join(" ")
    .normalize("NFKC").toLowerCase();
  return haystack.includes(query);
}

function setSummary() {
  const cards = allCards();
  const owned = cards.filter((card) => card.owned).length;
  const completion = rate(owned, cards.length);
  const parts = promodexDataset.groups.map((group) => `${group.name} ${(group.cards || []).length}장`);
  promodexEl("promodex-owned").textContent = owned;
  promodexEl("promodex-total").textContent = cards.length;
  promodexEl("promodex-missing").textContent = cards.length - owned;
  promodexEl("promodex-rate").textContent = `${completion}%`;
  promodexEl("promodex-progress-ring").style.setProperty("--progress", completion);
  promodexEl("promodex-set-count").textContent = promodexDataset.groups.length;
  promodexEl("promodex-card-count").textContent = cards.length;
  promodexEl("promodex-stat-rate").textContent = completion;
  promodexEl("promodex-rule-title").textContent = `${cards.length}장 수록 기준`;
  promodexEl("promodex-catalog-title").textContent = `프로모 카드 · ${cards.length}장`;
  promodexEl("promodex-hero-description").textContent = `${parts.join(" · ")}, 총 ${cards.length}장을 따로 수집합니다.`;
  promodexEl("promodex-footer-note").textContent = `카드 정보·이미지 기준: 시리즈 도감의 프로모 카드 데이터 · 총 ${cards.length}장`;
}

function populateSetFilter() {
  const select = promodexEl("promodex-set-select");
  select.replaceChildren();
  const all = document.createElement("option");
  all.value = PROMODEX_ALL;
  all.textContent = `전체 · ${allCards().length}장`;
  select.append(all);
  promodexDataset.groups.forEach((group) => {
    const option = document.createElement("option");
    option.value = group.code;
    option.textContent = `${group.name} · ${(group.cards || []).length}장`;
    select.append(option);
  });
  select.value = selectedSet;
}

function statusBadge(card) {
  const badge = document.createElement("span");
  badge.className = `status-badge ${card.owned ? "is-owned" : "is-missing"}`;
  badge.textContent = card.owned ? "보유" : "미보유";
  return badge;
}

function updateComplete(button, card) {
  button.disabled = false;
  button.classList.toggle("is-complete", Boolean(card.owned));
  button.setAttribute("aria-pressed", String(Boolean(card.owned)));
  button.textContent = card.owned ? "✓ 수집완료" : "수집완료";
}

async function toggleOwned(card, button) {
  const account = window.PokemonDexPageAccount;
  if (!account?.canEdit?.()) {
    (window.DcbLoginPrompt || window.alert)("Google 로그인 후 내 수집 상태를 저장할 수 있습니다.");
    return;
  }
  button.disabled = true;
  button.textContent = "저장 중…";
  try {
    const saved = await account.saveOwned(card.accountKey, !card.owned);
    card.owned = Boolean(saved?.owned);
    setSummary();
    if (activeCard === card) updateDialog(card);
    render(card);
  } catch (error) {
    console.error(error);
    alert(error.message || "수집 상태를 저장하지 못했습니다.");
    updateComplete(button, card);
  }
}

function completeButton(card) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "promodex-complete-button collection-complete-button";
  updateComplete(button, card);
  button.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    void toggleOwned(card, button);
  });
  return button;
}

function createCard(card) {
  const article = document.createElement("article");
  article.className = `pokemon-card promodex-card${card.owned ? "" : " is-missing"}`;

  const button = document.createElement("button");
  button.className = "promodex-card-button";
  button.type = "button";
  button.setAttribute("aria-label", `${card.name} 상세 보기`);

  const imageWrap = document.createElement("span");
  imageWrap.className = "card-image-wrap";
  const image = document.createElement("img");
  image.className = "card-image";
  image.alt = `${card.name} 포켓몬 카드`;
  image.loading = "lazy";
  loadImage(image, card, () => article.classList.add("has-image-error"));
  const missing = document.createElement("span");
  missing.className = "missing-overlay";
  missing.textContent = "미보유";
  const fallback = document.createElement("span");
  fallback.className = "image-fallback";
  fallback.textContent = "카드 이미지를 불러오지 못했습니다";
  imageWrap.append(image, missing, fallback);

  const body = document.createElement("span");
  body.className = "card-body";
  const top = document.createElement("span");
  top.className = "card-topline";
  const number = document.createElement("span");
  number.className = "number-badge";
  number.textContent = card.set;
  top.append(number, statusBadge(card));
  const tag = document.createElement("span");
  tag.className = "card-tag";
  tag.textContent = window.DigitalCardBinder?.cardIdentity?.cardTag(card.set, card.cardNumber) || "";
  body.classList.add("has-card-tag");
  const name = document.createElement("strong");
  name.className = "card-name-ko";
  name.textContent = card.name;
  const category = document.createElement("span");
  category.className = "card-name-en";
  category.textContent = card.category || "프로모 카드";
  const meta = document.createElement("span");
  meta.className = "card-meta";
  const set = document.createElement("span");
  set.textContent = card.setName || card.category || "";
  const cardNumber = document.createElement("span");
  if (card.rarity && window.DigitalCardBinder?.rarityInto) window.DigitalCardBinder.rarityInto(cardNumber, card.rarity, card.cardNumber);
  else cardNumber.textContent = `${card.cardNumber} · ${card.rarity || "—"}`;
  meta.append(set, cardNumber);
  body.append(top, tag, name, category, meta);
  button.append(imageWrap, body);
  button.addEventListener("click", () => openDialog(card));
  article.append(button, completeButton(card));
  return article;
}

function updateDialog(card) {
  const wrap = promodexEl("promodex-dialog-image-wrap");
  const image = promodexEl("promodex-dialog-image");
  wrap.classList.remove("has-image-error");
  loadImage(image, card, () => wrap.classList.add("has-image-error"));
  image.alt = `${card.name} 포켓몬 카드`;
  wrap.classList.toggle("is-missing", !card.owned);
  promodexEl("promodex-dialog-number").textContent = card.cardNumber;
  const badge = promodexEl("promodex-dialog-status");
  badge.textContent = card.owned ? "보유" : "미보유";
  badge.className = `status-badge ${card.owned ? "is-owned" : "is-missing"}`;
  promodexEl("promodex-dialog-name").textContent = card.name;
  promodexEl("promodex-dialog-category").textContent = card.category || "프로모 카드";
  promodexEl("promodex-dialog-set").textContent = `${card.setName || card.category || ""} · ${card.set}`;
  promodexEl("promodex-dialog-card-number").textContent = card.cardNumber || "—";
  window.DigitalCardBinder?.rarityInto?.(promodexEl("promodex-dialog-rarity"), card.rarity);
  promodexEl("promodex-dialog-illustrator").textContent = card.illustrator || "확인 중";
}

function openDialog(card) {
  activeCard = card;
  updateDialog(card);
  const dialog = promodexEl("promodex-dialog");
  const sourceGroup = promodexDataset?.groups?.find((group) =>
    (group.cards || []).includes(card),
  );
  void window.DigitalCardBinder?.relatedDex?.render?.(dialog, card, {
    currentCollectionId: "promo",
    currentGroupKey: sourceGroup?.code || selectedSet,
    setCode: card.set || "",
    cardNumber: card.cardNumber || card.meta || "",
    name: card.name,
  });
  if (typeof dialog.showModal === "function") dialog.showModal();
  else dialog.setAttribute("open", "");
}

function closeDialog() {
  const dialog = promodexEl("promodex-dialog");
  if (typeof dialog.close === "function") dialog.close();
  else dialog.removeAttribute("open");
}

function render(savedCard = null) {
  const cards = selectedCards();
  ensureRarityFilter()?.update(cards);
  const owned = cards.filter((card) => card.owned).length;
  const completion = rate(owned, cards.length);
  const group = promodexDataset.groups.find((item) => item.code === selectedSet);
  const scopeParts = [group?.name || "전체"];
  promodexEl("promodex-selected-set").textContent = scopeParts.join(" · ");
  promodexEl("promodex-selected-owned").textContent = owned;
  promodexEl("promodex-selected-total").textContent = cards.length;
  promodexEl("promodex-selected-rate").textContent = completion;

  const shown = cards.filter(matches);
  const grid = promodexEl("promodex-card-grid");
  // Ownership-only refresh: retain existing DOM when list membership is unchanged.
  const existing = Array.from(grid.children);
  const index = shown.indexOf(savedCard);
  const article = existing[index];
  if (savedCard && article && existing.length === shown.length && existing.every((node, i) => node.__dcbCard === shown[i])) {
    article.classList.toggle("is-missing", !savedCard.owned);
    const badge = article.querySelector(".card-topline .status-badge");
    if (badge) {
      badge.className = `status-badge ${savedCard.owned ? "is-owned" : "is-missing"}`;
      badge.textContent = savedCard.owned ? "보유" : "미보유";
    }
    const button = article.querySelector(".collection-complete-button");
    if (button) updateComplete(button, savedCard);
  } else {
    const anchor = savedCard ? existing.find(node => node.__dcbCard !== savedCard && node.getBoundingClientRect().bottom > 0 && shown.includes(node.__dcbCard)) : null;
    const top = anchor?.getBoundingClientRect().top;
    const scrollY = window.scrollY;
    grid.replaceChildren(...shown.map(card => { const node = createCard(card); node.__dcbCard = card; return node; }));
    if (savedCard) {
      const next = anchor && Array.from(grid.children).find(node => node.__dcbCard === anchor.__dcbCard);
      const shift = next ? next.getBoundingClientRect().top - top : scrollY - window.scrollY;
      if (Math.abs(shift) > 1) window.scrollTo({top: Math.max(0, window.scrollY + shift), behavior: "instant"});
    }
  }
  grid.setAttribute("aria-busy", "false");
  promodexEl("promodex-result-count").textContent = shown.length;
  promodexEl("promodex-empty").hidden = shown.length !== 0;
}

function bindControls() {
  promodexEl("promodex-set-select").addEventListener("change", (event) => {
    selectedSet = event.target.value;
    render();
  });
  promodexEl("promodex-search").addEventListener("input", (event) => {
    searchQuery = event.target.value;
    render();
  });
  promodexEl("promodex-status-filters").addEventListener("click", (event) => {
    const button = event.target.closest("button[data-status]");
    if (!button) return;
    statusFilter = button.dataset.status;
    event.currentTarget.querySelectorAll("button[data-status]").forEach((item) => {
      item.classList.toggle("is-active", item === button);
    });
    render();
  });
  promodexEl("promodex-dialog-close").addEventListener("click", closeDialog);
  promodexEl("promodex-dialog").addEventListener("click", (event) => {
    if (event.target === event.currentTarget) closeDialog();
  });
}

async function initPromodexDex() {
  try {
    const response = await fetch(PROMODEX_DATA_URL, { cache: "no-store" });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    promodexDataset = await response.json();
    const account = window.PokemonDexPageAccount;
    if (account) {
      await account.ready;
      account.applyGroups(promodexDataset.groups);
    }
    setSummary();
    populateSetFilter();
    const requestedSet = new URLSearchParams(window.location.search).get("set") || "";
    if (requestedSet && promodexDataset.groups.some((group) => group.code === requestedSet)) {
      selectedSet = requestedSet;
      promodexEl("promodex-set-select").value = requestedSet;
    }
    bindControls();
    render();
  } catch (error) {
    console.error(error);
    promodexEl("promodex-card-grid")?.setAttribute("aria-busy", "false");
    if (promodexEl("promodex-error")) promodexEl("promodex-error").hidden = false;
  }
}

initPromodexDex();
