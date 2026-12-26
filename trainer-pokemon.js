"use strict";

const TP_DATA_URL = "./data/trainer-pokemon.json?v=20260911-1";
const TP_ALL_VALUE = "__all__";
const tp = (id) => document.getElementById(id);

let tpDataset = null;
let tpSelected = null;
let tpStatus = "all";
let tpQuery = "";
let tpSort = "order";
let tpViewMode = "pokemon";
let tpActiveCard = null;

const tpRate = (owned, total) => total ? Math.round((owned / total) * 1000) / 10 : 0;
const allCards = () => tpDataset.groups.flatMap((group) => group.cards || []);
const personLabel = (card) => {
  const raw = String(card.personName || card.trainer || "").trim();
  if (!raw || raw === "그 외의 사람들" || raw === "그외" || raw === "그 외") return "그 외";
  return raw;
};

function canonicalSetCode(value) {
  const raw = String(value || "").trim();
  const match = raw.match(/^(sv|sm|s|m)(\d+)([a-z]*)$/i);
  if (!match) return raw;
  return `${match[1].toUpperCase()}${match[2]}${match[3].toLowerCase()}`;
}

function cardImageCandidates(card) {
  const candidates = [];
  const add = (value) => {
    const url = String(value || "").trim();
    if (url && !candidates.includes(url)) candidates.push(url);
  };
  add(card.image);

  const setCode = canonicalSetCode(card.set);
  const number = String(card.cardNumber || "").split("/", 1)[0].trim();
  if (!setCode || !number) return candidates;

  const paddedNumber = number.padStart(3, "0");
  const upper = setCode.toUpperCase();
  const topFolders = upper.startsWith("SV")
    ? ["SV"]
    : upper.startsWith("SM")
      ? ["SM", "S"]
      : upper.startsWith("S")
        ? ["S"]
        : upper.startsWith("M")
          ? ["MEGA", "M"]
          : [];

  const setFolders = [setCode];
  const baseSet = setCode.replace(/[a-z]+$/i, "");
  if (baseSet && baseSet !== setCode) setFolders.push(baseSet);

  topFolders.forEach((topFolder) => {
    setFolders.forEach((setFolder) => {
      ["png", "jpg", "jpeg", "webp"].forEach((extension) => {
        add(`https://cards.image.pokemonkorea.co.kr/data/wmimages/${topFolder}/${setFolder}/${setCode}_${paddedNumber}.${extension}`);
        if (setFolder !== setCode) {
          add(`https://cards.image.pokemonkorea.co.kr/data/wmimages/${topFolder}/${setFolder}/${setFolder}_${paddedNumber}.${extension}`);
        }
      });
    });
  });

  return candidates;
}

function loadCardImage(image, card, onExhausted) {
  const candidates = cardImageCandidates(card);
  let index = 0;
  image.onload = () => {
    if (image.src) card.image = image.src;
  };
  image.onerror = () => {
    if (index >= candidates.length) {
      image.onerror = null;
      if (typeof onExhausted === "function") onExhausted();
      return;
    }
    image.src = candidates[index++];
  };
  if (candidates.length) image.src = candidates[index++];
  else if (typeof onExhausted === "function") onExhausted();
}

function decorateCards() {
  tpDataset.groups.forEach((group) => {
    (group.cards || []).forEach((card) => {
      card._tpPokemonName = card.pokemonName || group.name;
      card._tpNationalDexNo = Number(group.nationalDexNo || 9999);
      card._tpPersonName = personLabel(card);
    });
  });
}

function setSummary() {
  const cards = allCards();
  const owned = cards.filter((card) => card.owned).length;
  const total = cards.length;
  const completion = tpRate(owned, total);
  tp("tp-owned").textContent = owned;
  tp("tp-total").textContent = total;
  tp("tp-missing").textContent = total - owned;
  tp("tp-rate").textContent = `${completion}%`;
  tp("tp-progress-ring").style.setProperty("--progress", completion);
  tp("tp-group-count").textContent = tpDataset.groups.length;
  tp("tp-card-count").textContent = total;
  tp("tp-stat-rate").textContent = completion;
}

function trainerOptions() {
  const counts = new Map();
  allCards().forEach((card) => {
    const label = personLabel(card);
    counts.set(label, (counts.get(label) || 0) + 1);
  });
  return [...counts.entries()].sort((a, b) => {
    if (a[0] === "그 외") return 1;
    if (b[0] === "그 외") return -1;
    return a[0].localeCompare(b[0], "ko");
  });
}

function appendAllOption(select) {
  const option = document.createElement("option");
  option.value = TP_ALL_VALUE;
  option.textContent = `전체 · ${allCards().length}장`;
  select.append(option);
}

function chooserEntries() {
  if (tpViewMode === "pokemon") {
    return [...tpDataset.groups]
      .sort((a, b) => Number(a.nationalDexNo || 9999) - Number(b.nationalDexNo || 9999))
      .map((group) => ({
        value: group.name,
        label: `#${String(group.nationalDexNo).padStart(3, "0")} ${group.name}`,
      }));
  }
  return trainerOptions().map(([name]) => ({ value: name, label: name }));
}

function syncChooserButtons() {
  const prev = tp("tp-prev");
  const next = tp("tp-next");
  if (!prev || !next || !tpDataset) return;

  const entries = chooserEntries();
  const count = entries.length;
  const selectedValue =
    tpSelected === TP_ALL_VALUE
      ? TP_ALL_VALUE
      : tpViewMode === "pokemon"
        ? tpSelected?.name
        : tpSelected;
  const index = entries.findIndex((entry) => entry.value === selectedValue);
  prev.disabled = count < 1;
  next.disabled = count < 1;
  const prevEntry = index >= 0
    ? entries[(index - 1 + count) % count]
    : entries[count - 1];
  const nextEntry = index >= 0
    ? entries[(index + 1) % count]
    : entries[0];
  const noun = tpViewMode === "pokemon" ? "포켓몬" : "트레이너";

  prev.title = prevEntry ? `이전 · ${prevEntry.label}` : `이전 ${noun}`;
  next.title = nextEntry ? `다음 · ${nextEntry.label}` : `다음 ${noun}`;
  prev.setAttribute("aria-label", prev.title);
  next.setAttribute("aria-label", next.title);
}

function updateSelectionUrl() {
  if (typeof window.history?.replaceState !== "function") return;
  const url = new URL(window.location.href);
  url.searchParams.set("mode", tpViewMode);
  const value =
    tpSelected === TP_ALL_VALUE
      ? ""
      : tpViewMode === "pokemon"
        ? tpSelected?.name || ""
        : tpSelected || "";
  if (value) url.searchParams.set("group", value);
  else url.searchParams.delete("group");
  window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
}

function chooseSelection(value, { updateUrl = true } = {}) {
  if (value === TP_ALL_VALUE) {
    tpSelected = TP_ALL_VALUE;
  } else if (tpViewMode === "pokemon") {
    tpSelected = tpDataset.groups.find((group) => group.name === value) || TP_ALL_VALUE;
  } else {
    tpSelected = trainerOptions().some(([name]) => name === value) ? value : TP_ALL_VALUE;
  }
  const select = tp("tp-group-select");
  if (select) {
    select.value =
      tpSelected === TP_ALL_VALUE
        ? TP_ALL_VALUE
        : tpViewMode === "pokemon"
          ? tpSelected.name
          : tpSelected;
  }
  if (updateUrl) updateSelectionUrl();
  syncChooserButtons();
  render();
}

function stepSelection(offset) {
  const entries = chooserEntries();
  if (!entries.length) return;

  const value =
    tpSelected === TP_ALL_VALUE
      ? ""
      : tpViewMode === "pokemon"
        ? tpSelected?.name || ""
        : tpSelected || "";
  const index = entries.findIndex((entry) => entry.value === value);
  const current = index >= 0 ? index : offset > 0 ? -1 : 0;
  const nextIndex = (current + offset + entries.length) % entries.length;
  chooseSelection(entries[nextIndex].value);
}

function populateGroups(preferredValue = TP_ALL_VALUE) {
  const select = tp("tp-group-select");
  select.replaceChildren();
  appendAllOption(select);
  if (tpViewMode === "pokemon") {
    tp("tp-selection-label").textContent = "포켓몬 선택";
    const groups = [...tpDataset.groups].sort((a, b) => Number(a.nationalDexNo || 9999) - Number(b.nationalDexNo || 9999));
    groups.forEach((group) => {
      const option = document.createElement("option");
      option.value = group.name;
      option.textContent = `#${String(group.nationalDexNo).padStart(3, "0")} ${group.name} · ${(group.cards || []).length}장`;
      select.append(option);
    });
    const selectedName = groups.some((group) => group.name === preferredValue) ? preferredValue : TP_ALL_VALUE;
    tpSelected = selectedName === TP_ALL_VALUE
      ? TP_ALL_VALUE
      : groups.find((group) => group.name === selectedName) || TP_ALL_VALUE;
    select.value = tpSelected === TP_ALL_VALUE ? TP_ALL_VALUE : tpSelected.name;
  } else {
    tp("tp-selection-label").textContent = "트레이너 선택";
    const trainers = trainerOptions();
    trainers.forEach(([name, count]) => {
      const option = document.createElement("option");
      option.value = name;
      option.textContent = `${name} · ${count}장`;
      select.append(option);
    });
    tpSelected = trainers.some(([name]) => name === preferredValue) ? preferredValue : TP_ALL_VALUE;
    select.value = tpSelected;
  }
  syncChooserButtons();
}

function selectedCards() {
  if (tpSelected === TP_ALL_VALUE) return allCards();
  if (tpViewMode === "pokemon") return tpSelected?.cards || [];
  return allCards().filter((card) => personLabel(card) === tpSelected);
}

let rarityCtl = null;
function ensureRarityFilter() {
  if (rarityCtl) return rarityCtl;
  const host = document.querySelector(".tp-filter-row");
  const factory = window.DigitalCardBinder?.rarityFilter;
  if (host && factory) rarityCtl = factory.create({ host, onChange: () => render() });
  return rarityCtl;
}

function matches(card) {
  if (rarityCtl && !rarityCtl.matches(card)) return false;
  const statusOk = tpStatus === "all" || (tpStatus === "owned") === card.owned;
  const query = tpQuery.normalize("NFKC").trim().toLowerCase();
  const haystack = `${card.name} ${card.pokemonName} ${personLabel(card)} ${card.set} ${card.setName} ${card.rarity} ${card.cardNumber} ${card.illustrator}`.normalize("NFKC").toLowerCase();
  return statusOk && (!query || haystack.includes(query));
}

function sortCards(cards) {
  return [...cards].sort((a, b) => {
    if (tpSort === "name") return String(a.name).localeCompare(String(b.name), "ko");
    if (tpSort === "set") return String(a.set).localeCompare(String(b.set), "en", { numeric: true }) || (a.order || 0) - (b.order || 0);
    if (tpViewMode === "trainer") {
      return Number(a._tpNationalDexNo || 9999) - Number(b._tpNationalDexNo || 9999) || (a.order || 0) - (b.order || 0);
    }
    return (a.order || 0) - (b.order || 0);
  });
}

function statusBadge(card) {
  const badge = document.createElement("span");
  badge.className = `status-badge ${card.owned ? "is-owned" : "is-missing"}`;
  badge.textContent = card.owned ? "보유" : "미보유";
  return badge;
}

function updateDialog(card) {
  const wrap = tp("tp-dialog-image-wrap");
  const image = tp("tp-dialog-image");
  wrap.classList.remove("has-image-error");
  loadCardImage(image, card, () => wrap.classList.add("has-image-error"));
  image.alt = `${card.name} 포켓몬 카드`;
  wrap.classList.toggle("is-missing", !card.owned);
  tp("tp-dialog-number").textContent = card.cardNumber || card.set;
  const badge = tp("tp-dialog-status");
  badge.textContent = card.owned ? "보유" : "미보유";
  badge.className = `status-badge ${card.owned ? "is-owned" : "is-missing"}`;
  tp("tp-dialog-name").textContent = card.name;
  tp("tp-dialog-person").textContent = personLabel(card).toUpperCase();
  tp("tp-dialog-person-detail").textContent = personLabel(card);
  tp("tp-dialog-pokemon").textContent = card.pokemonName || card._tpPokemonName || "—";
  tp("tp-dialog-set").textContent = card.set || "—";
  window.DigitalCardBinder?.rarityInto?.(tp("tp-dialog-rarity"), card.rarity);
  tp("tp-dialog-card-number").textContent = card.cardNumber || "—";
  tp("tp-dialog-illustrator").textContent = card.illustrator || "—";
}

function openDialog(card) {
  tpActiveCard = card;
  updateDialog(card);
  const dialog = tp("tp-dialog");
  void window.DigitalCardBinder?.relatedDex?.render?.(dialog, card, {
    currentCollectionId: "trainerPokemon",
    currentGroupKey: card._tpPokemonName || card.pokemonName || "",
    setCode: card.set || "",
    cardNumber: card.cardNumber || card.code || "",
    name: card.name,
  });
  if (typeof dialog.showModal === "function") dialog.showModal();
  else dialog.setAttribute("open", "");
}

function closeDialog() {
  const dialog = tp("tp-dialog");
  if (typeof dialog.close === "function") dialog.close();
  else dialog.removeAttribute("open");
}

function updateComplete(button, card) {
  const owned = Boolean(card.owned);
  button.classList.toggle("is-complete", owned);
  button.classList.remove("is-saving");
  button.disabled = false;
  button.setAttribute("aria-pressed", String(owned));
  button.setAttribute("aria-label", owned ? `${card.name} 수집완료 취소` : `${card.name} 수집완료로 표시`);
  button.textContent = owned ? "✓ 수집완료" : "수집완료";
}

async function toggle(card, button) {
  const account = window.PokemonDexPageAccount;
  if (!account?.canEdit?.()) {
    (window.DcbLoginPrompt || window.alert)("Google 로그인 후 내 수집 상태를 저장할 수 있습니다.");
    return;
  }
  button.disabled = true;
  button.classList.add("is-saving");
  button.textContent = "저장 중…";
  try {
    const saved = await account.saveOwned(card.accountKey, !card.owned);
    card.owned = saved.owned;
    setSummary();
    if (tpActiveCard === card) updateDialog(card);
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
  button.className = "collection-complete-button";
  updateComplete(button, card);
  button.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    void toggle(card, button);
  });
  return button;
}

function createCard(card) {
  const article = document.createElement("article");
  article.className = `pokemon-card tp-card has-completion-action${card.owned ? "" : " is-missing"}`;
  const button = document.createElement("button");
  button.className = "pokemon-card-button tp-card-button";
  button.type = "button";
  button.setAttribute("aria-label", `${card.name} 상세 보기`);

  const imageWrap = document.createElement("span");
  imageWrap.className = "card-image-wrap";
  const image = document.createElement("img");
  image.className = "card-image";
  image.alt = `${card.name} 포켓몬 카드`;
  image.loading = "lazy";
  loadCardImage(image, card, () => article.classList.add("has-image-error"));
  const missing = document.createElement("span");
  missing.className = "missing-overlay";
  missing.textContent = "미보유";
  const fallback = document.createElement("span");
  fallback.className = "image-fallback";
  fallback.setAttribute("aria-hidden", "true");
  fallback.innerHTML = '<span class="fallback-ball"><span></span></span>이미지를 불러오지 못했습니다';
  imageWrap.append(image, missing, fallback);

  const body = document.createElement("span");
  body.className = "card-body";
  const top = document.createElement("span");
  top.className = "card-topline";
  const number = document.createElement("span");
  number.className = "number-badge";
  number.textContent = card.set || `#${card.order}`;
  top.append(number, statusBadge(card));
  const tag = document.createElement("span");
  tag.className = "card-tag";
  tag.textContent = window.DigitalCardBinder?.cardIdentity?.seriesTag(card.set, card.cardNumber) || "";
  body.classList.add("has-card-tag");
  const name = document.createElement("strong");
  name.className = "card-name-ko";
  name.textContent = card.name;
  const person = document.createElement("span");
  person.className = "card-name-en";
  person.textContent = `${personLabel(card)} × ${card.pokemonName || card._tpPokemonName || "포켓몬"}`;
  const meta = document.createElement("span");
  meta.className = "card-meta";
  const set = document.createElement("span");
  set.className = "card-set";
  if (card.rarity && window.DigitalCardBinder?.rarityInto) window.DigitalCardBinder.rarityInto(set, card.rarity, card.set);
  else set.textContent = [card.set, card.rarity].filter(Boolean).join(" · ");
  const cardNumber = document.createElement("span");
  cardNumber.className = "card-number";
  cardNumber.textContent = card.cardNumber || "";
  meta.append(set, cardNumber);
  body.append(top, tag, name, person, meta);
  button.append(imageWrap, body);
  button.addEventListener("click", () => openDialog(card));
  article.append(button, completeButton(card));
  window.DcbThemeSelection?.register(article, card);
  return article;
}

function render(savedCard = null) {
  const cards = selectedCards();
  ensureRarityFilter()?.update(cards);
  const owned = cards.filter((card) => card.owned).length;
  const completion = tpRate(owned, cards.length);
  if (tpSelected === TP_ALL_VALUE) {
    tp("tp-selected-group").textContent = "전체";
  } else if (tpViewMode === "pokemon") {
    tp("tp-selected-group").textContent = tpSelected ? `#${String(tpSelected.nationalDexNo).padStart(3, "0")} ${tpSelected.name}` : "—";
  } else {
    tp("tp-selected-group").textContent = tpSelected || "—";
  }
  tp("tp-selected-owned").textContent = owned;
  tp("tp-selected-total").textContent = cards.length;
  tp("tp-selected-rate").textContent = completion;
  const shown = sortCards(cards.filter(matches));
  const grid = tp("tp-card-grid");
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
  tp("tp-result-count").textContent = shown.length;
  tp("tp-empty").hidden = shown.length !== 0;
}

function controls() {
  tp("tp-search").addEventListener("input", (event) => {
    tpQuery = event.target.value;
    render();
  });
  tp("tp-view-mode").addEventListener("click", (event) => {
    const button = event.target.closest("button[data-mode]");
    if (!button || button.dataset.mode === tpViewMode) return;
    tpViewMode = button.dataset.mode;
    event.currentTarget.querySelectorAll("button").forEach((item) => item.classList.toggle("is-active", item === button));
    populateGroups();
    updateSelectionUrl();
    render();
  });
  tp("tp-group-select").addEventListener("change", (event) => {
    chooseSelection(event.target.value);
  });
  tp("tp-prev")?.addEventListener("click", () => stepSelection(-1));
  tp("tp-next")?.addEventListener("click", () => stepSelection(1));
  tp("tp-status-filters").addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    tpStatus = button.dataset.status;
    event.currentTarget.querySelectorAll("button").forEach((item) => item.classList.toggle("is-active", item === button));
    render();
  });
  tp("tp-sort").addEventListener("change", (event) => {
    tpSort = event.target.value;
    render();
  });
  tp("tp-dialog-close").addEventListener("click", closeDialog);
  tp("tp-dialog").addEventListener("click", (event) => {
    if (event.target === event.currentTarget) closeDialog();
  });
}

async function init() {
  try {
    const response = await fetch(TP_DATA_URL, { cache: "no-store" });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    tpDataset = await response.json();
    tpDataset.groups.sort((a, b) => Number(a.nationalDexNo || 9999) - Number(b.nationalDexNo || 9999));
    decorateCards();
    const account = window.PokemonDexPageAccount;
    if (account) {
      await account.ready;
      account.applyGroups(tpDataset.groups);
    }
    setSummary();
    const params = new URLSearchParams(window.location.search);
    const requestedGroup = params.get("group") || "";
    const requestedMode = params.get("mode") || "";
    tpViewMode = requestedMode === "trainer" ? "trainer" : "pokemon";
    tp("tp-view-mode")
      ?.querySelectorAll("button[data-mode]")
      .forEach((button) => button.classList.toggle("is-active", button.dataset.mode === tpViewMode));
    populateGroups(requestedGroup || TP_ALL_VALUE);
    controls();
    render();
  } catch (error) {
    console.error(error);
    tp("tp-card-grid").setAttribute("aria-busy", "false");
    tp("tp-error").hidden = false;
  }
}

init();
