"use strict";

(function () {
  const storageKey = "dcb:theme-custom-selection:v1";
  const max = 1500;
  const clean = (v) => String(v ?? "").trim();
  const lower = (v) => clean(v).toLowerCase();
  const number = (v) => lower(v).replace(/^.*_/, "").replace(/^#/, "").replace(/^0+(?=\d)/, "");
  const token = (v) => number(v).split("/")[0];
  const ref = (card) => ({
    set: clean(card.setCode || card.set),
    // People/world records can carry an internal product ID instead of the printed set.
    // Official image metadata supplies only a set hint, never the card identity by URL.
    setHint: clean(card.officialImageSource || card.image || card.imageLarge).match(/\/wmimages\/[^/]+\/([^/]+)\//i)?.[1] || "",
    code: clean(card.code),
    number: clean(card.cardNumber || card.number),
    name: clean(card.name || card.cardName),
  });
  const id = (r) => JSON.stringify([lower(r.set), token(r.number || r.code), lower(r.name)]);

  // Exact set + printed number, never an image URL or a theme ownership key.
  // When a full printed code is available, use it to disambiguate.
  function resolver(catalog, aliases = new Map()) {
    const index = new Map();
    const canonical = new Map();
    const setCodes = new Set(catalog.map(c => lower(c.setCode)));
    for (const card of catalog) {
      const k = lower(card.setCode) + "::" + token(card.cardNumber);
      if (!index.has(k)) index.set(k, []);
      index.get(k).push(card);
      canonical.set(card.key, card.key);
    }
    for (const [key, value] of aliases) canonical.set(key, value);
    function resolve(r) {
      const n = token(r.number || r.code);
      if (!r.set || !n || typeof r.set !== "string") return null;
      const set = setCodes.has(lower(r.set)) ? lower(r.set) : lower(r.setHint);
      let matches = index.get(set + "::" + n) || [];
      const exact = matches.filter(c => lower(c.key.split("::").slice(1).join("::")) === lower(r.code));
      if (exact.length === 1) matches = exact;
      if (matches.length > 1 && r.number && clean(r.number).includes("/")) {
        const full = matches.filter(c => number(c.cardNumber) === number(r.number));
        if (full.length) matches = full;
      }
      // A mismatch is safer to report than silently adding another card.
      if (r.name && exact.length !== 1) {
        const named = matches.filter(c => lower(c.name).replace(/\s+/g, "") === lower(r.name).replace(/\s+/g, ""));
        if (named.length) matches = named;
        else return null;
      }
      return matches.length === 1 ? matches[0].key : null;
    }
    return { resolve, canonical: k => canonical.get(k) || k };
  }

  function plan(keys, cards, canonical) {
    const seen = new Set(cards.map(c => canonical(c.key)));
    const added = [];
    for (const key of keys) {
      const k = canonical(key);
      if (seen.has(k)) continue;
      seen.add(k);
      added.push({ key: k, owned: false, manual: null });
    }
    if (cards.length + added.length > max) throw new Error("도감은 최대 1,500장까지 추가할 수 있습니다.");
    return added;
  }

  const cards = new WeakMap();
  const selected = new Map();
  let active = false;
  let host, bar, toggle, all, clear, send, count;
  function nodes() { return host ? [...host.querySelectorAll("[data-theme-select-card]")] : []; }
  function sync() {
    if (!host) return;
    host.classList.toggle("theme-select-active", active);
    toggle.setAttribute("aria-pressed", String(active));
    toggle.textContent = active ? "선택 종료" : "카드 선택";
    all.hidden = clear.hidden = send.hidden = count.hidden = !active;
    const visible = nodes();
    all.disabled = !visible.length;
    clear.disabled = send.disabled = !selected.size;
    count.textContent = selected.size + "장 선택";
    for (const node of visible) {
      const check = node.querySelector(".theme-select-check");
      if (!check) continue;
      check.hidden = !active;
      check.checked = selected.has(id(cards.get(node)));
      node.classList.toggle("theme-select-picked", active && check.checked);
    }
  }
  function pick(r, value) {
    if (value && !selected.has(id(r)) && selected.size >= max) {
      window.alert("한 번에 최대 1,500장까지 선택할 수 있습니다.");
      return;
    }
    if (value) selected.set(id(r), r);
    else selected.delete(id(r));
  }
  function register(node, card) {
    const r = ref(card);
    if (!r.set || !token(r.number || r.code)) return;
    cards.set(node, r);
    node.dataset.themeSelectCard = "";
    const check = document.createElement("input");
    check.type = "checkbox";
    check.className = "theme-select-check";
    check.hidden = !active;
    check.setAttribute("aria-label", (r.name || "카드") + " 선택");
    check.checked = selected.has(id(r));
    check.addEventListener("change", () => { pick(r, check.checked); sync(); });
    node.prepend(check);
    node.classList.toggle("theme-select-picked", active && check.checked);
  }
  function init() {
    host = document.querySelector("#art-theme-card-grid, #catalog-grid, #artist-card-grid, #tp-card-grid, #fossil-card-grid, #world-binder-content, #people-dialog-card-list");
    if (!host) return;
    bar = document.createElement("div");
    bar.className = "theme-select-toolbar";
    function button(label, action) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "theme-select-button";
      btn.textContent = label;
      btn.addEventListener("click", action);
      bar.append(btn);
      return btn;
    }
    toggle = button("카드 선택", () => {
      active = !active;
      if (!active) selected.clear();
      sync();
    });
    all = button("현재 카드 전체 선택", () => {
      const visible = nodes().map(n => cards.get(n));
      const combined = new Set([...selected.keys(), ...visible.map(id)]);
      if (combined.size > max) return window.alert("최대 1,500장까지 선택할 수 있습니다. 검색 또는 필터로 범위를 줄여 주세요.");
      visible.forEach(r => pick(r, true));
      sync();
    });
    clear = button("전체 해제", () => { selected.clear(); sync(); });
    count = document.createElement("span");
    count.setAttribute("role", "status");
    bar.append(count);
    send = button("나만의 도감에 추가", () => {
      if (!selected.size) return;
      try {
        sessionStorage.setItem(storageKey, JSON.stringify({ createdAt: Date.now(), cards: [...selected.values()] }));
      } catch {
        return window.alert("선택한 카드를 전달하지 못했습니다. 다시 시도해 주세요.");
      }
      window.location.assign("./custom.html?fromTheme=1");
    });
    host.before(bar);
    host.addEventListener("click", event => {
      if (!active || event.target.closest(".theme-select-check")) return;
      const node = event.target.closest("[data-theme-select-card]");
      if (!node || !host.contains(node)) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      pick(cards.get(node), !selected.has(id(cards.get(node))));
      sync();
    }, true);
    new MutationObserver(sync).observe(host, { childList: true, subtree: true });
    sync();
  }
  window.DcbThemeSelection = Object.freeze({ register, resolver, plan, storageKey, max });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
})();
