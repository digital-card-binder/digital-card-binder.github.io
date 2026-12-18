"use strict";

/* 모든 도감이 같이 쓰는 레어리티 필터.
   카드 원본 데이터는 읽기만 하고 바꾸지 않는다. 카드에 희귀도가 없으면
   data/rarity-map.json(세트코드→카드번호→희귀도)으로 보충해서 판별한다. */
(function () {
  const root = (window.DigitalCardBinder = window.DigitalCardBinder || {});
  if (root.rarityFilter) return;

  const ORDER = [
    "C", "U", "R", "RR", "RRR", "TR", "ACE", "AR", "CHR", "SR", "CSR", "SAR", "HR", "UR", "MUR",
    "S", "SSR", "A", "K", "MA", "BWR", "FUR", "AMR", "SH", "H", "PRSM", "TD", "RGB",
    "GX", "V", "VMAX", "ex", "LV.X", "몬스터볼 미러", "(빛)", "PR", "PROMO", "복각",
  ];
  const KNOWN = new Set([
    ...ORDER, "S", "K", "PR", "PRSM", "BWR", "FUR", "AMR", "SH", "MA", "TD",
    "RGB", "V", "ex", "LV.X",
  ]);
  const UNRATED = new Set(["", "N", "—", "표기 없음", "미확인", "미구분"]);
  const HIDDEN_FILTER_KEYS = new Set([
    ...UNRATED, "S", "A", "K", "H", "GX", "V", "VMAX", "몬스터볼 미러", "(빛)",
  ]);
  const LABELS = { PROMO: "프로모" };
  const SEGMENT = "희귀도";

  const clean = (value) => String(value ?? "").trim();
  const isFilterable = (key) => !HIDDEN_FILTER_KEYS.has(clean(key));
  const normSet = (value) => clean(value).toLowerCase().replace(/\+/g, "plus").replace(/\s+/g, "");

  let index = null;
  let loading = null;

  function load() {
    if (index) return Promise.resolve(index);
    if (!loading) {
      loading = fetch("./data/rarity-map.json", { credentials: "same-origin" })
        .then((response) => (response.ok ? response.json() : { sets: {} }))
        .catch(() => ({ sets: {} }))
        .then((payload) => {
          index = new Map();
          for (const [code, cards] of Object.entries(payload?.sets || {})) index.set(normSet(code), cards);
          return index;
        });
    }
    return loading;
  }

  function cardSet(card, hint) {
    const direct = clean(card?.actualSetCode || card?.set || card?.setCode);
    if (direct) return direct;
    const code = clean(card?.code || card?.meta);
    const match = code.match(/^([^_\s]+)_/);
    return match ? match[1] : clean(hint);
  }

  function cardNumber(card) {
    const code = clean(card?.actualCardNumber || card?.code || card?.cardNumber || card?.meta);
    const match = code.match(/_(\d+)\//) || code.match(/^(\d+)\//) || code.match(/_(\d+)$/);
    if (match) return match[1].padStart(3, "0");
    if (Number.isFinite(Number(card?.number))) return String(Number(card.number)).padStart(3, "0");
    return "";
  }

  function resolve(card, hint) {
    const own = clean(card?.rarity);
    if (own) return own === own.toLowerCase() && own !== "ex" ? own.toUpperCase() : own;
    for (const part of clean(card?.meta).split("·").map((token) => token.trim())) {
      if (KNOWN.has(part)) return part;
    }
    const tail = clean(card?.cardNumber).split(/\s+/)[1];
    if (tail && KNOWN.has(tail)) return tail;
    if (!index) return "";
    const set = cardSet(card, hint);
    const number = cardNumber(card);
    if (!set || !number) return "";
    return index.get(normSet(set))?.[number] || "";
  }

  const rank = (key) => {
    if (UNRATED.has(key)) return ORDER.length + 1;
    const position = ORDER.indexOf(key);
    return position === -1 ? ORDER.length : position;
  };
  const compare = (a, b) => rank(a) - rank(b) || a.localeCompare(b, "ko");

  function create(options = {}) {
    const host = options.host;
    let selected = "all";
    let signature = "";
    let lastCards = [];
    let lastHint = "";
    const bar = document.createElement("div");
    bar.className = "rarity-filter-row pill-group";
    bar.setAttribute("role", "group");
    bar.setAttribute("aria-label", `${SEGMENT} 선택`);
    bar.hidden = true;
    if (host) host.append(bar);

    function matches(card, hint) {
      return selected === "all" || resolve(card, hint) === selected;
    }

    function draw(counts) {
      const keys = [...counts.keys()].sort(compare);
      const nextSignature = keys.map((key) => `${key}:${counts.get(key)}`).join("|") + `#${selected}`;
      if (nextSignature === signature) return;
      signature = nextSignature;
      const buttons = [["all", "전체"], ...keys.map((key) => [key, `${LABELS[key] ?? key} ${counts.get(key).toLocaleString("ko-KR")}`])];
      bar.replaceChildren(
        ...buttons.map(([key, label]) => {
          const button = document.createElement("button");
          button.type = "button";
          button.dataset.rarity = key;
          button.textContent = label;
          const active = key === selected;
          button.classList.toggle("is-active", active);
          button.setAttribute("aria-pressed", String(active));
          return button;
        }),
      );
    }

    function update(cards, hint) {
      lastCards = cards || [];
      lastHint = hint || "";
      const counts = new Map();
      let hasHiddenRarities = false;
      for (const card of lastCards) {
        const key = resolve(card, lastHint);
        if (!isFilterable(key)) {
          hasHiddenRarities = true;
          continue;
        }
        counts.set(key, (counts.get(key) || 0) + 1);
      }
      if (selected !== "all" && !counts.has(selected)) selected = "all";
      bar.hidden = counts.size === 0 || (counts.size === 1 && !hasHiddenRarities);
      draw(counts);
    }

    bar.addEventListener("click", (event) => {
      const button = event.target.closest("button[data-rarity]");
      if (!button || selected === button.dataset.rarity) return;
      selected = button.dataset.rarity;
      signature = "";
      update(lastCards, lastHint);
      options.onChange?.(selected);
      bar.querySelector(`button[data-rarity="${CSS.escape(selected)}"]`)?.focus({ preventScroll: true });
    });

    // 희귀도 지도가 늦게 도착하면 한 번 다시 계산한다.
    load().then(() => {
      signature = "";
      update(lastCards, lastHint);
      options.onChange?.(selected);
    });

    return {
      element: bar,
      matches,
      update,
      get selected() {
        return selected;
      },
      reset() {
        selected = "all";
        signature = "";
        update(lastCards, lastHint);
      },
    };
  }

  root.rarityFilter = { create, resolve, load, compare, isFilterable };
})();
