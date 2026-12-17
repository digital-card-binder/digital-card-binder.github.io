"use strict";

// 위시카드 페이지: 도감 구분 없이 담은 카드를 한 목록으로 보여 준다.
(function () {
  const wishlist = window.DigitalCardBinder?.wishlist;
  const grid = document.querySelector("#wish-grid");
  const stateBox = document.querySelector("#wish-state");
  const countEl = document.querySelector("#wish-count");
  const search = document.querySelector("#wish-search");
  const dexSelect = document.querySelector("#wish-dex");
  const sortSelect = document.querySelector("#wish-sort");
  const ownSelect = document.querySelector("#wish-own");
  const detail = document.querySelector("#wish-detail");
  if (!wishlist || !grid || !stateBox) return;

  function setState(title, body, action) {
    stateBox.hidden = false;
    stateBox.replaceChildren();
    const strong = document.createElement("strong");
    strong.textContent = title;
    stateBox.append(strong);
    if (body) {
      const text = document.createElement("p");
      text.textContent = body;
      stateBox.append(text);
    }
    if (action) stateBox.append(action);
    grid.hidden = true;
  }

  function linkButton(label, href, onClick) {
    const element = document.createElement(href ? "a" : "button");
    element.className = "wish-action";
    element.textContent = label;
    if (href) element.href = href;
    else {
      element.type = "button";
      element.addEventListener("click", onClick);
    }
    return element;
  }

  const DEX_LABELS = {
    "series.html": "시리즈 도감",
    "base-series.html": "시리즈 도감",
    "national.html": "전국 도감",
    "packs.html": "팩 도감",
    "pokemon-collections.html": "포켓몬 도감",
    "ar.html": "고레어 도감",
    "artists.html": "일러스트레이터 도감",
    "people.html": "인물 도감",
    "trainer-pokemon.html": "트레이너 포켓몬 도감",
    "fossil.html": "화석 도감",
    "promo.html": "프로모 도감",
    "world.html": "월드 도감",
    "art-themes.html": "아트 테마 도감",
    "eevee.html": "이브이 도감",
    "custom.html": "커스텀 도감",
    "theme.html": "테마 도감",
  };

  function dexOf(item) {
    const file = String(item.p || "").split(/[?#]/)[0].split("/").pop();
    return DEX_LABELS[file] || "기타 도감";
  }

  function syncDexOptions(items) {
    if (!dexSelect) return;
    const counts = new Map();
    items.forEach((item) => counts.set(dexOf(item), (counts.get(dexOf(item)) || 0) + 1));
    const labels = [...counts.keys()].sort((a, b) => a.localeCompare(b, "ko-KR"));
    const current = dexSelect.value;
    dexSelect.replaceChildren(
      new Option(`전체 도감 (${items.length})`, ""),
      ...labels.map((label) => new Option(`${label} (${counts.get(label)})`, label)),
    );
    dexSelect.value = labels.includes(current) ? current : "";
  }

  function sortItems(list) {
    const mode = sortSelect?.value || "recent";
    const copy = [...list];
    if (mode === "name") copy.sort((a, b) => String(a.n).localeCompare(String(b.n), "ko-KR", { numeric: true }));
    else if (mode === "old") copy.sort((a, b) => (a.a || 0) - (b.a || 0));
    else copy.sort((a, b) => (b.a || 0) - (a.a || 0));
    return copy;
  }

  // ---- 보유 표시 (읽기 전용) ----
  // 위시 카드가 담긴 도감의 보유 기록과 카드 이미지를 맞춰 본다. 확실히 맞는 카드만 표시한다.
  const COLLECTION_BY_FILE = {
    "series.html": "series",
    "base-series.html": "series",
    "pokemon-collections.html": "pokemon",
    "ar.html": "ar",
    "artists.html": "artist",
    "trainer-pokemon.html": "trainerPokemon",
    "fossil.html": "fossil",
    "promo.html": "promo",
    "world.html": "world",
    "art-themes.html": "artThemes",
  };
  const ownership = { maps: new Map(), tried: new Set() }; // collectionId -> Map(imageKey -> boolean)

  function collectionOf(item) {
    const file = String(item.p || "").split(/[?#]/)[0].split("/").pop();
    return COLLECTION_BY_FILE[file] || "";
  }

  function imageKeys(url, name) {
    const text = String(url || "");
    const identity = wishlist.officialIdentity?.({ image: url, name });
    const keys = identity ? [`card:${identity}`] : [];
    const wm = text.match(/\/wmimages\/(.+?)\.(?:avif|gif|jpe?g|png|webp)(?:$|[?#])/i);
    if (wm) keys.push(`w:${wm[1].toLowerCase()}`);
    try {
      const parsed = new URL(text, window.location.href);
      keys.push(`p:${parsed.hostname}${parsed.pathname}`);
    } catch { /* 주소가 아니면 건너뜀 */ }
    return keys;
  }

  async function loadOwnership(collectionId, wantedKeys) {
    const registry = window.CollectorCollectionRegistry;
    if (!registry?.ownershipFor || !wishlist.readCollectionDocument) return;
    const documentId = registry.COLLECTIONS?.[collectionId]?.documentId;
    const source = await wishlist.readCollectionDocument(documentId);
    if (!source) return;
    const result = await registry.ownershipFor(collectionId, source);
    const ownedKeys = new Set(result.ownedKeys);
    const cdn = window.DigitalCardBinderImageCdn;
    const map = new Map();
    for (const catalogItem of result.catalog.items) {
      const owned = ownedKeys.has(catalogItem.key);
      const groupName = String(catalogItem.groupName || "").replace(/\s*\(\s*\d+\s*장\s*\)\s*$/, "").trim();
      const groupCode = String(catalogItem.groupCode || "").trim();
      for (const image of catalogItem.images || []) {
        const urls = [image, cdn?.resolve?.(image)];
        for (const url of urls) {
          for (const key of imageKeys(url, catalogItem.name)) {
            // 위시에 담긴 카드의 이미지 키만 보관한다.
            if (wantedKeys && !wantedKeys.has(key)) continue;
            // 같은 이미지가 여러 묶음에 있으면 하나라도 보유로 표시된 경우를 보유로 본다.
            const previous = map.get(key) || { owned: false, groups: [], codes: [], cardCode: "" };
            const known = groupName && !previous.groups.includes(groupName);
            map.set(key, {
              cardCode: previous.cardCode || String(catalogItem.cardCode || ""),
              owned: previous.owned || owned,
              groups: known ? [...previous.groups, groupName] : previous.groups,
              codes: known ? [...previous.codes, groupCode] : previous.codes,
            });
          }
        }
      }
    }
    ownership.maps.set(collectionId, map);
  }

  function ownershipEntry(item) {
    const map = ownership.maps.get(collectionOf(item));
    if (!map) return null;
    for (const key of imageKeys(item.i, item.n)) {
      if (map.has(key)) return map.get(key);
    }
    return null;
  }

  function ownedState(item) {
    const entry = ownershipEntry(item);
    return entry ? (entry.owned ? "owned" : "missing") : null;
  }

  // 담은 카드가 속한 시리즈·분류 화면으로 바로 가는 주소. 확인할 수 없으면 담았던 페이지로 보낸다.
  function targetHref(item) {
    const entry = ownershipEntry(item);
    const collectionId = collectionOf(item);
    const code = entry?.codes?.[0] || "";
    const name = entry?.groups?.[0] || "";
    const enc = encodeURIComponent;
    if (collectionId === "series" && code) {
      const card = entry?.cardCode ? `&card=${enc(entry.cardCode)}` : "";
      return `./series.html?group=${enc(code)}&focus=cards${card}`;
    }
    if (collectionId === "artThemes" && code) return `./art-themes.html?theme=${enc(code)}`;
    if (collectionId === "fossil" && code) return `./fossil.html?set=${enc(code)}`;
    if (collectionId === "promo" && code) return `./promo.html?set=${enc(code)}`;
    if (collectionId === "artist" && name) return `./artists.html?artist=${enc(name)}`;
    return item.p || "./";
  }

  // 도감 카탈로그에서 확인된 시리즈·분류 이름 (확인되지 않으면 빈 목록)
  function groupNames(item) {
    return ownershipEntry(item)?.groups || [];
  }

  function ensureOwnership(items) {
    const wanted = new Set(items.map(collectionOf).filter(Boolean));
    for (const collectionId of wanted) {
      if (ownership.tried.has(collectionId)) continue;
      ownership.tried.add(collectionId);
      const wantedKeys = new Set();
      for (const item of items) {
        if (collectionOf(item) === collectionId) imageKeys(item.i, item.n).forEach((key) => wantedKeys.add(key));
      }
      loadOwnership(collectionId, wantedKeys)
        .catch((error) => console.warn("보유 표시를 준비하지 못했습니다.", error))
        .finally(render);
    }
  }

  // ---- 보유한 카드 위시에서 정리 ----
  const cleanBox = document.querySelector("#wish-clean");
  let cleanConfirm = false;
  let cleanBusy = false;

  function renderClean(items) {
    if (!cleanBox) return;
    const owned = (items || wishlist.list()).filter((item) => ownedState(item) === "owned");
    if (!owned.length) {
      cleanConfirm = false;
      cleanBox.hidden = true;
      cleanBox.replaceChildren();
      return;
    }
    cleanBox.hidden = false;
    const message = document.createElement("span");
    message.textContent = cleanConfirm
      ? `보유한 카드 ${owned.length}장을 위시에서 뺄까요? 도감의 보유 기록은 그대로예요.`
      : `이미 보유한 카드가 ${owned.length}장 있어요.`;
    const buttons = [];
    if (cleanConfirm) {
      const yes = document.createElement("button");
      yes.type = "button";
      yes.className = "wish-clean-yes";
      yes.textContent = `${owned.length}장 빼기`;
      yes.disabled = cleanBusy;
      yes.addEventListener("click", () => cleanOwned());
      const no = document.createElement("button");
      no.type = "button";
      no.textContent = "취소";
      no.disabled = cleanBusy;
      no.addEventListener("click", () => { cleanConfirm = false; renderClean(); });
      buttons.push(yes, no);
    } else {
      const ask = document.createElement("button");
      ask.type = "button";
      ask.textContent = "보유한 카드 위시에서 빼기";
      ask.addEventListener("click", () => { cleanConfirm = true; renderClean(); });
      buttons.push(ask);
    }
    cleanBox.replaceChildren(message, ...buttons);
  }

  async function cleanOwned() {
    if (cleanBusy) return;
    cleanBusy = true;
    const targets = wishlist.list().filter((item) => ownedState(item) === "owned");
    let removed = 0;
    let failed = 0;
    for (const item of targets) {
      const result = await wishlist.removeKey(item.key);
      if (result === "removed") removed += 1;
      else failed += 1;
    }
    cleanBusy = false;
    cleanConfirm = false;
    const toast = window.DigitalCardBinder?.wishToast;
    toast?.(failed ? `${removed}장을 뺐고 ${failed}장은 빼지 못했어요.` : `보유한 카드 ${removed}장을 위시에서 뺐어요.`);
    renderClean();
  }

  // ---- 카드 상세 (좌우 이동) ----
  let shownList = [];
  let detailIndex = -1;

  function renderDetail() {
    if (!detail) return;
    if (!shownList.length) return detail.close();
    detailIndex = Math.max(0, Math.min(detailIndex, shownList.length - 1));
    const item = shownList[detailIndex];
    const state = ownedState(item);

    const close = document.createElement("button");
    close.type = "button";
    close.className = "wish-detail-close";
    close.setAttribute("aria-label", "닫기");
    close.textContent = "×";
    close.addEventListener("click", () => detail.close());

    const stage = document.createElement("div");
    stage.className = "wish-detail-stage";
    const prev = document.createElement("button");
    prev.type = "button";
    prev.className = "wish-detail-arrow is-prev";
    prev.setAttribute("aria-label", "이전 카드");
    prev.textContent = "‹";
    prev.disabled = detailIndex <= 0;
    prev.addEventListener("click", () => moveDetail(-1));
    const next = document.createElement("button");
    next.type = "button";
    next.className = "wish-detail-arrow is-next";
    next.setAttribute("aria-label", "다음 카드");
    next.textContent = "›";
    next.disabled = detailIndex >= shownList.length - 1;
    next.addEventListener("click", () => moveDetail(1));
    const figure = document.createElement("div");
    figure.className = "wish-detail-image";
    if (item.i) {
      const image = document.createElement("img");
      image.src = item.i;
      image.alt = item.n;
      image.decoding = "async";
      image.addEventListener("error", () => figure.classList.add("is-broken"), { once: true });
      figure.append(image);
    }
    stage.append(prev, figure, next);

    const info = document.createElement("div");
    info.className = "wish-detail-info";
    const title = document.createElement("strong");
    title.textContent = item.n;
    const dexLine = document.createElement("span");
    dexLine.className = "wish-detail-dex";
    dexLine.textContent = dexOf(item);
    info.append(title, dexLine);
    const groups = groupNames(item);
    if (groups.length) {
      const series = document.createElement("span");
      series.className = "wish-detail-series";
      series.textContent = groups.slice(0, 3).join(" / ") + (groups.length > 3 ? ` 외 ${groups.length - 3}` : "");
      info.append(series);
    }
    if (item.t) {
      const tag = document.createElement("span");
      tag.textContent = item.t;
      info.append(tag);
    }
    if (state) {
      const badge = document.createElement("span");
      badge.className = `wish-own-badge is-${state}`;
      badge.textContent = state === "owned" ? "보유" : "미보유";
      info.append(badge);
    }

    const foot = document.createElement("div");
    foot.className = "wish-detail-foot";
    const count = document.createElement("span");
    count.textContent = `${detailIndex + 1} / ${shownList.length}`;
    const link = document.createElement("a");
    link.className = "wish-action";
    link.href = targetHref(item);
    link.textContent = "도감에서 보기";
    const drop = document.createElement("button");
    drop.type = "button";
    drop.className = "wish-action wish-detail-remove";
    drop.textContent = "위시에서 빼기";
    drop.addEventListener("click", async () => {
      drop.disabled = true;
      const result = await wishlist.removeKey(item.key);
      if (result !== "removed") {
        drop.disabled = false;
        window.DigitalCardBinder?.wishToast?.("위시에서 빼지 못했어요. 잠시 후 다시 시도해 주세요.");
        return;
      }
      window.DigitalCardBinder?.wishToast?.("위시에서 뺐어요.", () => wishlist.toggle({ name: item.n, tag: item.t, image: item.i, page: item.p }));
    });
    const actions = document.createElement("div");
    actions.className = "wish-detail-actions";
    actions.append(drop, link);
    foot.append(count, actions);

    detail.replaceChildren(close, stage, info, foot);
  }

  function openDetail(index) {
    if (!detail || index < 0) return;
    detailIndex = index;
    renderDetail();
    if (!detail.open) detail.showModal();
  }

  function moveDetail(step) {
    const target = detailIndex + step;
    if (target < 0 || target >= shownList.length) return;
    detailIndex = target;
    renderDetail();
  }

  if (detail) {
    detail.addEventListener("keydown", (event) => {
      if (event.key === "ArrowLeft") { event.preventDefault(); moveDetail(-1); }
      else if (event.key === "ArrowRight") { event.preventDefault(); moveDetail(1); }
    });
    // 바깥(어두운 배경) 눌러 닫기
    detail.addEventListener("click", (event) => { if (event.target === detail) detail.close(); });
    // 좌우로 밀어 이동
    let touchX = null;
    detail.addEventListener("touchstart", (event) => { touchX = event.touches[0]?.clientX ?? null; }, { passive: true });
    detail.addEventListener("touchend", (event) => {
      if (touchX === null) return;
      const delta = (event.changedTouches[0]?.clientX ?? touchX) - touchX;
      touchX = null;
      if (Math.abs(delta) > 50) moveDetail(delta < 0 ? 1 : -1);
    }, { passive: true });
  }

  function cardElement(item) {
    const article = document.createElement("article");
    article.className = "wish-card";

    const open = document.createElement("a");
    open.className = "wish-card-link";
    open.href = targetHref(item);
    open.setAttribute("aria-label", `${item.n} 상세 보기`);
    open.addEventListener("click", (event) => {
      // 새 탭 열기 등 보조 키 동작은 그대로 두고, 일반 클릭만 상세 화면으로 연다.
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      if (!detail || typeof detail.showModal !== "function") return;
      event.preventDefault();
      openDetail(shownList.indexOf(item));
    });

    const imageWrap = document.createElement("span");
    imageWrap.className = "wish-card-image";
    if (item.i) {
      const image = document.createElement("img");
      image.src = item.i;
      image.alt = "";
      image.loading = "lazy";
      image.decoding = "async";
      image.addEventListener("error", () => imageWrap.classList.add("is-broken"), { once: true });
      imageWrap.append(image);
    }

    const body = document.createElement("span");
    body.className = "wish-card-body";
    const tag = document.createElement("span");
    tag.className = "wish-card-tag";
    tag.textContent = item.t || "";
    const name = document.createElement("strong");
    name.className = "wish-card-name";
    name.textContent = item.n;
    const dexName = document.createElement("span");
    dexName.className = "wish-card-dex";
    dexName.textContent = dexOf(item).replace(/\s*도감$/, "");
    body.append(dexName);
    const seriesNames = groupNames(item);
    if (seriesNames.length) {
      const series = document.createElement("span");
      series.className = "wish-card-series";
      series.textContent = seriesNames[0] + (seriesNames.length > 1 ? ` 외 ${seriesNames.length - 1}` : "");
      series.title = seriesNames.join(" / ");
      body.append(series);
    }
    body.append(tag, name);
    const state = ownedState(item);
    if (state) {
      const badge = document.createElement("span");
      badge.className = `wish-own-badge is-${state}`;
      badge.textContent = state === "owned" ? "보유" : "미보유";
      imageWrap.append(badge);
    }
    open.append(imageWrap, body);

    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "wish-heart is-wished";
    remove.textContent = "♥";
    remove.setAttribute("aria-pressed", "true");
    remove.setAttribute("aria-label", `${item.n} 위시에서 빼기`);
    remove.addEventListener("click", async () => {
      remove.disabled = true;
      const info = { name: item.n, tag: item.t, image: item.i, page: item.p };
      const result = await wishlist.removeKey(item.key);
      if (result === "removed") {
        window.DigitalCardBinder?.wishToast?.("위시에서 뺐어요.", () => wishlist.toggle(info));
      } else {
        remove.disabled = false;
        if (result === "error") window.DigitalCardBinder?.wishToast?.("위시에서 빼지 못했어요. 잠시 후 다시 시도해 주세요.");
      }
    });

    article.append(open, remove);
    return article;
  }

  const shareBox = document.querySelector("#wish-share");
  const shareInput = document.querySelector("#wish-public");
  const shareNote = document.querySelector("#wish-share-note");
  const DEFAULT_NOTE = "켜면 내 공개 프로필에 위시카드가 표시됩니다.";

  function renderShare() {
    if (!shareBox || !shareInput) return;
    const ready = wishlist.state.status === "ready";
    shareBox.hidden = !ready;
    if (!ready) return;
    shareInput.checked = wishlist.state.visibility === "public";
    if (!wishlist.state.publicId && shareNote && !shareInput.checked) {
      shareNote.textContent = "공개하려면 먼저 컬렉터 프로필을 만들어 주세요.";
    } else if (shareNote && shareNote.dataset.busy !== "1") {
      shareNote.textContent = shareInput.checked ? "공개 중입니다. 내 공개 프로필에서 볼 수 있어요." : DEFAULT_NOTE;
    }
  }

  shareInput?.addEventListener("change", async () => {
    const wanted = shareInput.checked;
    shareInput.disabled = true;
    shareNote.dataset.busy = "1";
    const result = await wishlist.setVisibility(wanted);
    shareInput.disabled = false;
    delete shareNote.dataset.busy;
    if (result === "no-profile") {
      shareNote.replaceChildren("공개하려면 먼저 ");
      shareNote.append(linkButton("컬렉터 프로필 만들기", "./collector-settings.html"));
      shareInput.checked = false;
      return;
    }
    if (result === "error") {
      shareInput.checked = !wanted;
      shareNote.textContent = "공개 설정을 저장하지 못했어요. 잠시 후 다시 시도해 주세요.";
      return;
    }
    renderShare();
  });

  function render() {
    renderShare();
    const status = wishlist.state.status;
    const items = wishlist.list();
    if (countEl) countEl.textContent = status === "ready" ? String(items.length) : "—";

    if (status === "loading") return setState("위시카드를 불러오는 중입니다.");
    if (status === "unconfigured") return setState("Firebase 설정이 필요합니다.", "로그인 기능을 사용할 수 없어 위시카드를 불러올 수 없습니다.");
    if (status === "error") return setState("위시카드를 불러오지 못했습니다.", "잠시 후 새로고침해 주세요. 다른 도감 데이터에는 영향이 없습니다.");
    if (status === "signed-out") {
      return setState(
        "로그인하면 위시카드가 보여요.",
        "Google 계정으로 로그인하면 어느 기기에서든 같은 위시카드를 볼 수 있어요.",
        linkButton("Google 로그인", "", () => wishlist.signIn().catch((error) => console.warn("로그인 실패", error))),
      );
    }
    if (!items.length) {
      return setState(
        "아직 담은 카드가 없어요.",
        "카드 왼쪽 위의 ♡를 누르면 이곳에 모여요.",
        linkButton("도감 둘러보기", "./series.html"),
      );
    }

    const query = String(search?.value || "").trim().toLocaleLowerCase("ko-KR");
    syncDexOptions(items);
    const dex = dexSelect?.value || "";
    const own = ownSelect?.value || "";
    const shown = sortItems(
      items.filter((item) =>
        (!dex || dexOf(item) === dex) &&
        (!own || ownedState(item) === own) &&
        (!query || `${item.n} ${item.t}`.toLocaleLowerCase("ko-KR").includes(query)),
      ),
    );
    shownList = shown;
    if (!shown.length) {
      if (detail?.open) detail.close();
      return setState(
        "조건에 맞는 카드가 없어요.",
        own
          ? "보유 여부는 시리즈·포켓몬·레어리티·작가·트레이너·화석·월드·아트 테마 도감에서 담은 카드만 알 수 있어요."
          : "검색어나 도감 필터를 바꿔 보세요.",
      );
    }

    stateBox.hidden = true;
    grid.hidden = false;
    grid.replaceChildren(...shown.map(cardElement));
    ensureOwnership(items);
    renderClean(items);
    if (detail?.open) renderDetail();
  }

  wishlist.subscribe(render);
  search?.addEventListener("input", render);
  dexSelect?.addEventListener("change", render);
  sortSelect?.addEventListener("change", render);
  ownSelect?.addEventListener("change", render);

  // 모바일 열 수 전환: 2 → 3 → 4열. 이 기기에만 저장한다.
  const columnsButton = document.querySelector("#wish-columns");
  const COLUMNS_KEY = "wishCardColumns";
  const SHARED_COLUMNS_KEY = "pokemonDexSharedMobileColumnsV2"; // 다른 도감과 함께 쓰는 모바일 열 수
  const COLUMN_CHOICES = ["2", "3", "4"];
  let columns = "2";
  try {
    const shared = window.localStorage.getItem(SHARED_COLUMNS_KEY);
    const stored = COLUMN_CHOICES.includes(shared) ? shared : window.localStorage.getItem(COLUMNS_KEY);
    if (COLUMN_CHOICES.includes(stored)) columns = stored;
  } catch (error) {}
  function applyColumns() {
    grid.dataset.columns = columns;
    if (!columnsButton) return;
    const next = COLUMN_CHOICES[(COLUMN_CHOICES.indexOf(columns) + 1) % COLUMN_CHOICES.length];
    columnsButton.textContent = `${next}열로 보기`;
    columnsButton.setAttribute("aria-label", `${next}열로 보기`);
  }
  columnsButton?.addEventListener("click", () => {
    columns = COLUMN_CHOICES[(COLUMN_CHOICES.indexOf(columns) + 1) % COLUMN_CHOICES.length];
    try {
      window.localStorage.setItem(COLUMNS_KEY, columns);
      window.localStorage.setItem(SHARED_COLUMNS_KEY, columns);
    } catch (error) {}
    applyColumns();
  });
  applyColumns();
  render();
  wishlist.ready().then(render);
})();

