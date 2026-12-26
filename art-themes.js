"use strict";

(function () {
  const FAMILY_MODE = new URL(window.location.href).searchParams.get("families") === "1";
  const EEVEE_MODE = !FAMILY_MODE && new URL(window.location.href).searchParams.get("eevee") === "1";
  const DATA_URL = EEVEE_MODE ? "./data/eevee-dex.json?v=20261209" : "./data/art-themes.json?v=20261209-m6a-ko";
  const THEME_DESCRIPTIONS = Object.freeze({
    crying: "울거나 슬프고, 속상하거나 외로워 보이는 한국판 포켓몬 카드의 일러스트를 모았습니다.",
    sleeping: "잠들거나 느긋하게 쉬는 포켓몬이 등장하는 카드를 모은 테마 도감입니다.",
    connected: "여러 장을 나란히 놓았을 때 하나의 풍경이나 이야기가 이어지는 카드를 모았습니다.",
    evolution: "진화 전후의 모습이 성장과 시간의 흐름으로 이어지는 카드를 모았습니다.",
    night: "달, 별, 야경처럼 밤의 분위기가 돋보이는 카드를 모은 테마 도감입니다.",
    season: "꽃, 바다, 설원, 비와 숲 등 계절과 자연 풍경이 돋보이는 카드를 모았습니다.",
    color: "색감이 돋보이는 카드들을 모은 테마 도감입니다. 카드마다 다른 색과 분위기를 감상해보세요.",
    sunset: "노을과 골든아워의 따뜻한 빛이 인상적인 카드들을 모았습니다.",
    reflections: "물, 유리, 거울 등에 포켓몬이나 풍경이 비치는 카드를 모았습니다.",
    food: "음식과 간식, 식사 장면이 중심이 되는 포켓몬 카드를 모았습니다.",
    work: "포켓몬이 일하거나 사람의 생활을 돕는 장면의 카드를 모았습니다.",
    street: "거리, 골목, 상점과 빌딩 등 도시 일상이 담긴 카드를 모았습니다.",
    cameo: "주인공 외 다른 포켓몬이 배경이나 구석에 숨어 등장하는 카드를 모았습니다.",
  });
  const el = (id) => document.getElementById(id);
  const account = () => window.PokemonDexPageAccount;
  let dataset = null;
  let selectedTheme = "";
  let statusFilter = "all";
  let searchQuery = "";
  let familyMember = "";
  let activeCard = null;
  const QUICK_COLLECT_STORAGE_KEY = "pokemonDexQuickCollectV1";
  let quickCollectMode = false;
  const quickCollectCanEdit = () => Boolean(account()?.canEdit?.());
  const quickCollectAvailable = () => Boolean(currentGroup() && !isVariantGroup(currentGroup()));
  function readQuickCollectPreference() {
    try { return window.localStorage.getItem(QUICK_COLLECT_STORAGE_KEY) === "1"; }
    catch { return false; }
  }
  function renderQuickCollectControl() {
    if (!quickCollectAvailable()) return;
    let wrap = el("catalog-quick-collect");
    if (!wrap) {
      wrap = document.createElement("div");
      wrap.id = "catalog-quick-collect";
      wrap.className = "catalog-quick-collect catalog-quick-collect--inline";
      wrap.innerHTML = '<div class="catalog-quick-collect-copy"><strong>빠른 수집</strong><span>카드를 한 번 눌러 보유 · 미보유를 바로 바꿉니다.</span></div><label class="catalog-quick-collect-switch"><input id="catalog-quick-collect-toggle" type="checkbox" aria-label="빠른 수집 모드"/><span aria-hidden="true"></span><b>OFF</b></label>';
      const anchor = document.querySelector(".catalog-panel .results-bar .results-bar-actions");
      if (anchor) anchor.prepend(wrap);
      else document.querySelector(".art-theme-catalog .results-bar")?.append(wrap);
      el("catalog-quick-collect-toggle").addEventListener("change", event => {
        const next = event.target.checked;
        if (next && !quickCollectCanEdit()) {
          event.target.checked = false;
          (window.DcbLoginPrompt || window.alert)("Google 로그인 후 빠른 수집 모드를 사용할 수 있습니다.");
          return;
        }
        quickCollectMode = next;
        try { window.localStorage.setItem(QUICK_COLLECT_STORAGE_KEY, next ? "1" : "0"); } catch {}
        void account()?.writeQuickCollectPreference?.(next);
        renderQuickCollectControl();
        renderCards();
      });
    }
    el("catalog-quick-collect-toggle").checked = quickCollectMode;
    wrap.querySelector("b").textContent = quickCollectMode ? "ON" : "OFF";
    wrap.classList.toggle("is-active", quickCollectMode);
    wrap.dataset.editable = String(quickCollectCanEdit());
    document.body.classList.toggle("is-quick-collect", quickCollectMode);
    document.body.classList.toggle("art-theme-quick-collect", quickCollectMode);
  }
  let storyReview = null;
  const storyModes = new Set(["connected", "evolution"]);
  const isStoryGroup = (group) => !EEVEE_MODE && storyModes.has(group?.code);
  function reviewedCards(group) {
    if (!isStoryGroup(group)) return group?.cards || [];
    const reviews = storyReview?.groups?.[group.code]?.cards || {};
    return (group?.cards || []).filter((card) => reviews[card.code]?.status === "accepted");
  }
  function applyStoryReview() {
    for (const group of dataset?.groups || []) {
      if (!isStoryGroup(group)) continue;
      const reviews = storyReview?.groups?.[group.code]?.cards || {};
      for (const card of group.cards || []) {
        const check = reviews[card.code];
        card.storyTitle = check?.title || card.category || "검수 보류";
        card.storyKind = check?.kind || "";
        card.storyReviewStatus = check?.status || "pending";
      }
    }
  }

  const rate = (owned, total) => total ? Math.round((owned / total) * 1000) / 10 : 0;
  const allCards = () => (dataset?.groups || []).flatMap((group) => reviewedCards(group));
  const visibleGroups = () => (dataset?.groups || []).filter((group) => !EEVEE_MODE || !group.hiddenInNavigation);
  const currentGroup = () => visibleGroups().find((group) => group.code === selectedTheme) || (FAMILY_MODE ? null : visibleGroups()[0]) || null;
  const isVariantGroup = (group) => EEVEE_MODE && group?.code === "eevee-c";

  // Keep all three original account identities, even though the UI shows one combined dex.
  function variantsOf(card, group = currentGroup()) {
    if (!isVariantGroup(group)) return [card];
    return [
      card,
      ...["eevee-pokeball", "eevee-masterball"].map((code) => {
        const source = dataset?.groups?.find((entry) => entry.code === code);
        return source?.cards?.find((entry) => entry.name === card.name && entry.cardNumber === card.cardNumber);
      }),
    ].filter(Boolean);
  }

  const collectionCards = (group) => reviewedCards(group).flatMap((card) => variantsOf(card, group));
  const reviewedImage = (card) => FAMILY_MODE && card.unavailable ? "" : repairedImage(window.DigitalCardBinderImageCdn?.reviewedSource?.(card.code, card.image) || card.image);
  const repairedImage = (source) => window.DigitalCardBinderImageCdn?.resolve?.(source) || window.DigitalCardBinderImageCdn?.repairSource?.(source) || source || "";

  function requestedTheme() {
    const value = new URL(window.location.href).searchParams.get("theme") || "";
    if (EEVEE_MODE && ["eevee-pokeball", "eevee-masterball"].includes(value)) return "eevee-c";
    return visibleGroups().some((group) => group.code === value) ? value : FAMILY_MODE ? "" : visibleGroups()[0]?.code || "";
  }


  function renderSummary() {
    const cards = allCards();
    const owned = cards.filter((card) => card.owned).length;
    const overallRate = rate(owned, cards.length);
    el("art-theme-owned").textContent = owned;
    el("art-theme-total").textContent = cards.length;
    el("art-theme-missing").textContent = cards.length - owned;
    el("art-theme-rate").textContent = `${overallRate}%`;
    el("art-theme-progress-ring").style.setProperty("--progress", overallRate);
    el("art-theme-group-count").textContent = visibleGroups().length;

    const group = currentGroup();
    const selectedCards = collectionCards(group);
    const selectedOwned = selectedCards.filter((card) => card.owned).length;
    const selectedRate = rate(selectedOwned, selectedCards.length);
    el("art-theme-current-count").textContent = selectedCards.length;
    el("art-theme-current-rate").textContent = selectedRate;
    el("art-theme-selected-owned").textContent = selectedOwned;
    el("art-theme-selected-total").textContent = selectedCards.length;
    el("art-theme-selected-rate").textContent = `${selectedRate}%`;
    el("art-theme-selected-name").textContent = group?.name || "—";
    const description = THEME_DESCRIPTIONS[group?.code] || group?.description || "";
    const tally = storyReview?.groups?.[group?.code]?.summary;
    el("art-theme-selected-description").textContent = tally
      ? description + " · 연결 근거를 확인한 " + tally.accepted + "장만 표시합니다. " + (tally.pending + tally.excluded) + "장은 검수 보류·분류 제외 상태로 기록되어 있습니다."
      : description;
    el("art-theme-selected-icon").textContent = group?.icon || "✦";
    el("art-theme-selected-badge").textContent = group?.badge || "THEME";
    el("art-theme-catalog-title").textContent = `${group?.name || "테마"} · ${selectedCards.length}장`;
  }

  let rarityCtl = null;
  function ensureRarityFilter() {
    if (rarityCtl) return rarityCtl;
    const host = document.querySelector(".art-theme-filter-panel");
    const factory = window.DigitalCardBinder?.rarityFilter;
    if (host && factory) rarityCtl = factory.create({ host, onChange: () => renderCards() });
    return rarityCtl;
  }

  function matches(card) {
    if (FAMILY_MODE && familyMember && !card.memberIds.includes(Number(familyMember))) return false;
    if (rarityCtl && !rarityCtl.matches(card)) return false;
    const versions = variantsOf(card);
    if (statusFilter === "owned" && !versions.some((version) => version.owned)) return false;
    if (statusFilter === "missing" && !versions.some((version) => !version.owned)) return false;
    const query = searchQuery.normalize("NFKC").trim().toLowerCase();
    if (!query) return true;
    return [
      card.name, card.series, card.set, card.setName, card.cardNumber,
      card.rarity, card.category, card.storyTitle, card.evidence,
      ...(FAMILY_MODE ? (currentGroup()?.members || []).filter(m => card.memberIds.includes(m.number)).flatMap(m => [m.name, m.en, "#"+String(m.number).padStart(4,"0"), String(m.number)]) : []),
    ].filter(Boolean).join(" ").normalize("NFKC").toLowerCase().includes(query);
  }

  function paintOwnedButton(button, card) {
    button.classList.toggle("is-owned", Boolean(card.owned));
    button.classList.toggle("is-complete", Boolean(card.owned));
    button.setAttribute("aria-pressed", String(Boolean(card.owned)));
    button.textContent = card.owned ? "✓ 수집완료" : "수집완료";
    button.setAttribute("aria-label", `${card.name} ${card.owned ? "보유 해제" : "보유 등록"}`);
  }

  async function saveThemeOwned(card, button, quick = false, article = null) {
      const manager = account();
      if (!manager?.canEdit?.()) {
        (window.DcbLoginPrompt || window.alert)("Google 로그인 후 내 도감을 수정할 수 있습니다.");
        return;
      }
      if (card.quickCollectSaving) return;
      card.quickCollectSaving = true;
      button.disabled = true;
      try {
        const next = !card.owned;
        await manager.saveOwned(card.accountKey, next);
        card.owned = next;
        if (quick && article?.isConnected) {
          article.classList.toggle("is-owned", next);
          article.classList.toggle("is-missing", !next);
          button.setAttribute("aria-pressed", String(next));
          button.setAttribute("aria-label", card.name + (next ? " 보유 해제" : " 보유 등록"));
          paintOwnedButton(article.querySelector(".art-theme-owned-button"), card);
          const section = article.closest(".art-story-section");
          const detail = section?.querySelector(".art-story-section-header span");
          if (detail) {
            const entries = reviewedCards(currentGroup()).filter(c => FAMILY_MODE ? c.memberId === card.memberId : (c.storyTitle || c.category || "연결 그룹") === (card.storyTitle || card.category || "연결 그룹"));
            detail.textContent = (FAMILY_MODE ? "" : (card.storyKind || "연결 이야기") + " · ") + "보유 " + entries.filter(c=>c.owned).length + "/" + entries.length + "장";
          }
          renderSummary();
          rememberCurrentTheme();
        } else render(card);
      } catch (error) {
        console.error("아트 테마 보유 상태 저장 실패", error);
        alert(error?.message || "보유 상태를 저장하지 못했습니다.");
      } finally {
        card.quickCollectSaving = false;
        button.disabled = false;
      }
  }

  function ownedButton(card) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "art-theme-owned-button collection-complete-button";
    paintOwnedButton(button, card);
    button.addEventListener("click", event => {
      event.stopPropagation();
      void saveThemeOwned(card, button);
    });
    return button;
  }

  function openDialog(card) {
    activeCard = card;
    const group = currentGroup();
    const dialog = el("art-theme-dialog");
    if (reviewedImage(card)) el("art-theme-dialog-image").src = reviewedImage(card);
    else el("art-theme-dialog-image").removeAttribute("src");
    el("art-theme-dialog-image").alt = card.name || "카드 이미지";
    el("art-theme-dialog-image").classList.toggle("is-missing", !card.owned);
    el("art-theme-dialog-number").textContent = card.cardNumber || card.code || "";
    const versions = variantsOf(card);
    const variantOwned = versions.filter((version) => version.owned).length;
    el("art-theme-dialog-status").textContent = versions.length > 1 ? `${variantOwned}/3 보유` : card.owned ? "보유" : "미보유";
    el("art-theme-dialog-status").classList.toggle("is-owned", variantOwned > 0);
    el("art-theme-dialog-name").textContent = card.name || "";
    el("art-theme-dialog-theme").textContent = group?.name || "";
    el("art-theme-dialog-set").textContent = [card.set, card.setName].filter(Boolean).join(" · ");
    el("art-theme-dialog-card-number").textContent = card.cardNumber || "—";
    window.DigitalCardBinder?.rarityInto?.(el("art-theme-dialog-rarity"), card.rarity);
    el("art-theme-dialog-category").textContent = card.category || "—";
    el("art-theme-dialog-evidence").textContent = card.evidence || "—";
    void window.DigitalCardBinder?.relatedDex?.render?.(dialog, card, {
      currentCollectionId: "artThemes",
      currentGroupKey: group?.code || "",
      setCode: card.set || "",
      cardNumber: card.cardNumber || card.code || "",
      name: card.name,
    });
    dialog.showModal();
  }

  function variantButtons(card) {
    const variants = variantsOf(card);
    const panel = document.createElement("div");
    panel.className = "eevee-variant-options";
    panel.setAttribute("role", "group");
    panel.setAttribute("aria-label", `${card.name} 일반, 몬스터볼, 마스터볼 보유 체크`);
    ["일반", "몬스터볼", "마스터볼"].forEach((label, index) => {
      const version = variants[index];
      if (!version) return;
      const button = document.createElement("button");
      button.type = "button";
      button.className = "eevee-variant-button";
      button.classList.toggle("is-owned", Boolean(version.owned));
      button.setAttribute("aria-pressed", String(Boolean(version.owned)));
      button.setAttribute("aria-label", `${card.name} ${label} ${version.owned ? "보유 해제" : "보유 등록"}`);
      button.textContent = `${version.owned ? "✓ " : ""}${label}`;
      button.addEventListener("click", async (event) => {
        event.stopPropagation();
        const manager = account();
        if (!manager?.canEdit?.()) {
          (window.DcbLoginPrompt || window.alert)("Google 로그인 후 내 도감을 수정할 수 있습니다.");
          return;
        }
        button.disabled = true;
        try {
          const next = !version.owned;
          await manager.saveOwned(version.accountKey, next);
          version.owned = next;
          render(card);
        } catch (error) {
          console.error("이브이 인쇄 사양 저장 실패", error);
          alert(error?.message || "보유 상태를 저장하지 못했습니다.");
          button.disabled = false;
        }
      });
      panel.append(button);
    });
    return panel;
  }

  function renderCards(savedCard = null) {
    const group = currentGroup();
    const isStory = isStoryGroup(group);
    const all = reviewedCards(group);
    ensureRarityFilter()?.update(all);
    // Search and ownership filters select complete story sets, never individual
    // cards within them. This preserves adjacent images and evolution order.
    const storySets = new Map();
    if (isStory) {
      for (const entry of all) {
        const title = entry.storyTitle || entry.category || "연결 그룹";
        if (!storySets.has(title)) storySets.set(title, []);
        storySets.get(title).push(entry);
      }
    }
    const matchedSets = isStory
      ? [...storySets.values()].filter((entries) => entries.some(matches))
      : [];
    const cards = isStory ? matchedSets.flat() : all.filter(matches);
    const grid = el("art-theme-card-grid");
    const existing = Array.from(grid.querySelectorAll("article.art-theme-card"));
    const anchor = savedCard ? existing.find(node => node.getBoundingClientRect().bottom > 0 && cards.includes(node.__dcbCard)) : null;
    const top = anchor?.getBoundingClientRect().top;
    const scrollY = window.scrollY;
    grid.replaceChildren();
    grid.classList.toggle("is-story-groups", isStory || FAMILY_MODE);
    const search = el("art-theme-search");
    if (search) search.placeholder = isStory
      ? "포켓몬 이름 또는 이야기 세트 이름으로 검색"
      : "카드명, 세트, 번호, 장면으로 검색";
    const sections = new Map();
    grid.setAttribute("aria-busy", "false");
    el("art-theme-result-count").textContent = cards.length;
    el("art-theme-empty").hidden = cards.length > 0;

    cards.forEach((card) => {
      let destination = grid;
      if (FAMILY_MODE) {
        const member = group.members.find(m => m.number === card.memberId);
        if (!sections.has(member.number)) {
          const section = document.createElement("section");
          section.className = "art-story-section";
          const head = document.createElement("div");
          head.className = "art-story-section-header";
          const heading = document.createElement("h3");
          heading.textContent = "#" + String(member.number).padStart(4,"0") + " " + member.name;
          const detail = document.createElement("span");
          const entries = all.filter(c => c.memberId === member.number);
          detail.textContent = "보유 " + entries.filter(c=>c.owned).length + "/" + entries.length + "장";
          head.append(heading, detail);
          const root = document.createElement("div");
          root.className = "art-theme-card-grid";
          section.append(head,root); grid.append(section);
          sections.set(member.number,{root});
        }
        destination = sections.get(member.number).root;
      } else if (isStoryGroup(group)) {
        const title = card.storyTitle || card.category || "연결 그룹";
        if (!sections.has(title)) {
          const section = document.createElement("section");
          section.className = "art-story-section";
          const head = document.createElement("div");
          head.className = "art-story-section-header";
          const heading = document.createElement("h3");
          heading.textContent = title;
          const detail = document.createElement("span");
          detail.textContent = card.storyKind || "연결 이야기";
          head.append(heading, detail);
          const note = storyReview?.storyNotes?.[title];
          section.append(head);
          if (note) {
            const p = document.createElement("p");
            p.className = "art-story-section-note";
            p.textContent = note;
            section.append(p);
          }
          const cardsRoot = document.createElement("div");
          cardsRoot.className = "art-theme-card-grid art-story-card-grid";
          const members = storySets.get(title) || [];
          cardsRoot.classList.add("art-story-layout-" + members.length);
          section.append(cardsRoot);
          grid.append(section);
          const owned = members.filter((entry) => entry.owned).length;
          detail.textContent = (card.storyKind || "연결 이야기") + " · 보유 " + owned + "/" + members.length + "장";
          sections.set(title, { root: cardsRoot });
        }
        destination = sections.get(title).root;
      }
      const article = document.createElement("article");
      article.className = "art-theme-card";
      article.__dcbCard = card;
      if (FAMILY_MODE) article.dataset.cardKey = card.meta;
      const anyOwned = variantsOf(card, group).some((version) => version.owned);
      article.classList.toggle("is-owned", anyOwned);
      article.classList.toggle("is-missing", !anyOwned);
      article.classList.toggle("eevee-variant-card", isVariantGroup(group));
      const image = reviewedImage(card);
      article.innerHTML = `
        <div class="art-theme-card-image"><img alt="" loading="lazy" decoding="async" /></div>
        <div class="art-theme-card-body">
          <div class="art-theme-card-badges"><span>${window.DigitalCardBinder?.cardIdentity?.seriesTag(card.set, card.cardNumber) || card.cardNumber || card.set || ""}</span><span class="is-rarity" data-rarity="${card.rarity || ""}">${card.rarity || "CARD"}</span></div>
          <h3>${card.name || ""}</h3>
          <p class="art-theme-card-meta">${[card.set, card.setName].filter(Boolean).join(" · ")}</p>
          <p class="art-theme-card-scene">${card.storyTitle || card.category || ""}</p>
        </div>
      `;
      if (image) article.querySelector(".art-theme-card-image img").src = image;
      else {
        const placeholder = article.querySelector(".art-theme-card-image");
        placeholder.textContent = "한글판 이미지 준비 중";
        placeholder.classList.add("family-no-image");
      }
      const open = document.createElement("button");
      open.type = "button";
      open.className = "art-theme-card-open";
      open.textContent = `${card.name} 상세 보기`;
      open.addEventListener("click", () => openDialog(card));
      if (isVariantGroup(group)) {
        article.append(open, variantButtons(card));
      } else {
        const complete = ownedButton(card);
        article.append(open, complete);
        if (quickCollectMode) {
          const quick = document.createElement("button");
          quick.type = "button";
          quick.className = "art-theme-quick-card";
          quick.setAttribute("aria-pressed", String(Boolean(card.owned)));
          quick.setAttribute("aria-label", card.name + (card.owned ? " 보유 해제" : " 보유 등록"));
          quick.addEventListener("click", event => {
            event.stopPropagation();
            // Selecting cards for a custom binder must not change ownership.
            if (grid.classList.contains("theme-select-active")) {
              article.querySelector(".theme-select-check")?.click();
              return;
            }
            void saveThemeOwned(card, quick, true, article);
          });
          article.append(quick);
        }
      }
      window.DcbThemeSelection?.register(article, card);
      destination.append(article);
    });
    if (savedCard) {
      const next = anchor && Array.from(grid.querySelectorAll("article.art-theme-card")).find(node => node.__dcbCard === anchor.__dcbCard);
      const shift = next ? next.getBoundingClientRect().top - top : scrollY - window.scrollY;
      if (Math.abs(shift) > 1) window.scrollTo({top: Math.max(0, window.scrollY + shift), behavior: "instant"});
    }
  }

  function renderSources() {
    const root = el("art-theme-source-list");
    root.replaceChildren();
    (dataset.sources || []).forEach((source) => {
      const link = document.createElement("a");
      link.href = source.url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.innerHTML = `${source.name}<span>${source.note || ""}</span>`;
      root.append(link);
    });
  }

  function renderStatusFilters() {
    el("art-theme-status-filters").querySelectorAll("button").forEach((button) => {
      button.classList.toggle("is-active", button.dataset.status === statusFilter);
    });
  }

  function rememberCurrentTheme() {
    const group = currentGroup();
    const recentDex = window.DigitalCardBinder?.recentDex;
    if (!group || typeof recentDex?.remember !== "function") return;
    const cards = collectionCards(group);
    const owned = cards.filter((card) => card.owned).length;
    recentDex.remember({
      collectionId: "artThemes",
      title: FAMILY_MODE ? "진화 계열 도감" : EEVEE_MODE ? "이브이 도감" : "아트 테마 도감",
      detail: group.name || "테마",
      href: `./art-themes.html?${FAMILY_MODE ? "families=1&" : EEVEE_MODE ? "eevee=1&" : ""}theme=${encodeURIComponent(group.code || "")}`,
      owned,
      total: cards.length,
      unit: "장",
    });
  }

  function setupFamily() {
    document.title = "진화 계열 도감 | 디지털 카드 바인더";
    el("page-title").textContent = "진화 계열 도감";
    document.querySelector(".hero-description").textContent = "진화 계열별로 한글판 카드를 모으고 수집 현황을 확인하세요.";
    document.querySelector(".art-theme-kicker").textContent = "EVOLUTION FAMILY";
    document.querySelector(".stats-grid .stat-card--owned div span").textContent = "진화 계열";
    const panel = document.querySelector(".art-theme-catalog");
    if (currentGroup()) {
      const back = document.createElement("a");
      back.className = "family-back"; back.href = "./art-themes.html?families=1";
      back.textContent = "← 전체 진화 계열";
      panel.before(back);
      const label = document.createElement("label");
      label.className = "art-theme-search-field";
      label.textContent = "진화체 선택";
      const select = document.createElement("select");
      select.setAttribute("aria-label","진화체 선택");
      select.add(new Option("전체 진화체",""));
      for (const m of currentGroup().members) select.add(new Option("#"+String(m.number).padStart(4,"0")+" "+m.name,String(m.number)));
      select.addEventListener("change",()=>{familyMember=select.value;renderCards();});
      label.append(select);document.querySelector(".art-theme-filter-panel").prepend(label);
      const note = document.createElement("p");
      note.className = "family-note";
      note.textContent = "진화 단계 → 발매일 → 카드 번호순. 발매일 미확인 시 기존 시리즈 목록 순서를 사용합니다. 한글판 이미지 미확보 카드는 이미지 없이 표시합니다.";
      document.querySelector(".art-theme-filter-panel").after(note);
      el("art-theme-dialog-category").previousElementSibling.textContent = "진화체";
      return;
    }
    panel.hidden = true; panel.style.display = "none";
    document.querySelector(".stats-grid").hidden = true;
    document.querySelector(".stats-grid").style.display = "none";
    const listing = document.createElement("section");
    listing.className = "catalog-panel";
    listing.innerHTML = '<div class="catalog-heading"><h2>진화 계열 선택</h2></div><label class="art-theme-search-field"><span>포켓몬 이름 또는 전국도감 번호</span><input id="family-search" type="search" autocomplete="off" placeholder="꼬부기, 거북왕, 0007"/></label><p id="family-count"></p><div class="family-list" id="family-list"></div>';
    panel.before(listing);
    const refresh = () => {
      const groups = visibleGroups().filter(g => window.DcbEvolutionFamilies.matchesGroup(g,el("family-search").value));
      el("family-count").textContent = groups.length + "개 계열";
      const fragment=document.createDocumentFragment();
      for (const g of groups) {
        const a=document.createElement("a");
        a.className="family-link";
        a.href="./art-themes.html?families=1&theme="+encodeURIComponent(g.code);
        const title=document.createElement("strong");
        title.textContent="#"+String(g.number).padStart(4,"0")+" "+g.name;
        const names=document.createElement("span");names.textContent=g.description;
        const count=document.createElement("small");
        const owned=g.cards.filter(c=>c.owned).length;
        count.textContent=owned+"/"+g.cards.length+"장 · "+rate(owned,g.cards.length)+"%";
        a.append(title,names,count);fragment.append(a);
      }
      el("family-list").replaceChildren(fragment);
    };
    el("family-search").addEventListener("input",refresh);refresh();
  }
  function render(savedCard = null) {
    renderSummary();
    if (FAMILY_MODE && !currentGroup()) return;
    renderStatusFilters();
    renderCards(savedCard);
    rememberCurrentTheme();
  }

  async function initialize() {
    try {
      if (FAMILY_MODE) dataset = await window.DcbEvolutionFamilies.load();
      else {
        const response = await fetch(DATA_URL, { cache: "no-store" });
        if (!response.ok) throw new Error(`${DATA_URL} ${response.status}`);
        dataset = await response.json();
      }
      if (!EEVEE_MODE && !FAMILY_MODE) {
        // Supplemental themes share a lightweight index with the theme landing
        // page. Existing card identities, original catalog and ownership remain intact.
        let supplementalPaths = ["./data/art-themes-crying.json?v=20261108"];
        try {
          const indexResponse = await fetch("./data/art-theme-supplements.json", { cache:"no-store" });
          if (indexResponse.ok) {
            const index = await indexResponse.json();
            if (index?.schemaVersion === 1 && Array.isArray(index.feeds)) {
              supplementalPaths = index.feeds.slice(0, 24)
                .map((feed) => String(feed?.path || ""))
                .filter((path) => /^\.\/data\/art-themes-[a-z0-9-]+\.json$/.test(path));
            }
          }
        } catch (indexError) {
          console.warn("추가 테마 목록 확인 불가, 기본 우는 테마를 사용합니다.", indexError);
        }
        for (const path of supplementalPaths) {
          try {
            const extraResponse = await fetch(path, { cache: "no-store" });
            if (!extraResponse.ok) continue;
            const extra = await extraResponse.json();
            if (extra?.group?.code && Array.isArray(extra.group.cards)
                && extra.group.cards.length && !dataset.groups.some((group) => group.code === extra.group.code)) {
              const unique = new Set();
              const valid = extra.group.cards.every((card) => {
                const key = String(card.code || "").toLowerCase();
                if (!key || unique.has(key) || !card.name || !card.image) return false;
                unique.add(key);
                return true;
              });
              if (valid) {
                dataset.groups.push(extra.group);
                dataset.sources = [...(dataset.sources || []), ...(extra.sources || [])];
              }
            }
          } catch (extraError) {
            console.warn("추가 테마 데이터 확인 불가", path, extraError);
          }
        }
        const auditResponse = await fetch("./data/art-theme-story-review.json?v=20261017d", { cache: "no-store" });
        if (auditResponse.ok) storyReview = await auditResponse.json();
      }
      if (!Array.isArray(dataset.groups) || !dataset.groups.length) throw new Error("테마 데이터가 비어 있습니다.");
      const manager = account();
      await manager?.ready;
      if (manager?.applyGroups) dataset.groups = manager.applyGroups(dataset.groups);
      selectedTheme = requestedTheme();
      if (storyModes.has(selectedTheme) && !storyReview?.groups?.[selectedTheme]?.cards) {
        throw new Error("스토리 도감 검수 데이터가 아직 배포되지 않았습니다.");
      }
      applyStoryReview();
      if (EEVEE_MODE) {
        document.title = "이브이 카드 도감 | 디지털 카드 바인더";
        el("page-title").textContent = "이브이 도감";
        const hero = document.querySelector(".art-theme-hero .hero-description");
        if (hero) hero.textContent = "이브이와 8종 진화체 · 7개 하위도감, 84개 보유 항목을 체크합니다.";
        const kicker = document.querySelector(".art-theme-kicker");
        if (kicker) kicker.textContent = "EEVEE FAMILY COLLECTION";
        const panel = document.querySelector(".art-theme-catalog");
        if (panel && !document.querySelector(".eevee-back-link")) {
          const back = document.createElement("p");
          back.className = "eevee-back-link";
          back.style.cssText = "margin:0 0 16px;font-weight:700";
          const link = document.createElement("a");
          link.href = "./eevee.html";
          link.textContent = "← 7개 이브이 하위도감";
          back.append(link);
          panel.before(back);
        }
        const summary = document.querySelector(".hero-progress-copy > span");
        if (summary) summary.textContent = "이브이 카드 체크";
        const groupMetric = document.querySelector(".stats-grid .stat-card--owned span:not(.stat-icon)");
        if (groupMetric) groupMetric.textContent = "하위도감 수";
        if (selectedTheme === "eevee-c") {
          const mirrorNote = document.createElement("p");
          mirrorNote.className = "eevee-mirror-note";
          mirrorNote.style.cssText = "margin:10px 0;font-size:13px;line-height:1.5;color:var(--text-muted,#737b88)";
          mirrorNote.textContent = "각 카드 아래에서 일반·몬스터볼·마스터볼을 각각 선택하세요. 이미지는 일반 카드 1장만 표시하며, 실물 미러 무늬는 표시되지 않습니다.";
          document.querySelector(".art-theme-filter-panel")?.after(mirrorNote);
        }
      }
      if (FAMILY_MODE) setupFamily();
      if (quickCollectAvailable()) {
        await manager?.syncQuickCollectPreference?.();
        quickCollectMode = readQuickCollectPreference() && quickCollectCanEdit();
        renderQuickCollectControl();
      }
      renderSources();
      render();

      el("art-theme-search").addEventListener("input", (event) => {
        searchQuery = event.target.value || "";
        renderCards();
      });
      el("art-theme-status-filters").addEventListener("click", (event) => {
        const button = event.target.closest("button[data-status]");
        if (!button) return;
        statusFilter = button.dataset.status || "all";
        renderStatusFilters();
        renderCards();
      });
      el("art-theme-dialog-close").addEventListener("click", () => el("art-theme-dialog").close());
      el("art-theme-dialog").addEventListener("click", (event) => {
        if (event.target === el("art-theme-dialog")) el("art-theme-dialog").close();
      });
    } catch (error) {
      console.error("아트 테마 도감 초기화 실패", error);
      el("art-theme-error").hidden = false;
      el("art-theme-card-grid")?.setAttribute("aria-busy", "false");
    }
  }

  initialize();
})();

