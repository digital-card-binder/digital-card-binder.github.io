"use strict";

(function () {
  const SDK_VERSION = "12.16.0";
  const CONFIG = window.POKEMON_DEX_FIREBASE || {};
  const registry = window.CollectorCollectionRegistry;
  const accountCore = window.DigitalCardBinder?.firebaseAccount;
  if (!registry || !accountCore) {
    throw new Error("공통 도감 코어를 불러오지 못했습니다.");
  }
  const FALLBACK_CATEGORY_META = {
    national: {
      number: "01",
      title: "전국도감",
      description: "1세대부터 9세대까지",
      href: "./national.html",
      documentId: CONFIG.userDocument || "nationalDex",
      unit: "종",
    },
    series: {
      number: "02",
      title: "시리즈 도감",
      description: "확장팩별 카드 목록",
      href: "./series.html",
      documentId: "seriesDex",
      unit: "장",
    },
    ar: {
      number: "03",
      title: "고레어 도감",
      description: "AR·SAR·SR 등 레어리티별 카드",
      href: "./ar.html",
      documentId: "arDex",
      unit: "장",
    },
    pack: {
      number: "04",
      title: "팩 전종수집",
      description: "S · SV · M 확장팩",
      href: "./packs.html",
      documentId: "packDex",
      unit: "팩",
    },
    pokemon: {
      number: "05",
      title: "포켓몬 컬렉션",
      description: "좋아하는 포켓몬별 카드",
      href: "./pokemon-collections.html",
      documentId: "pokemonCollectionsDex",
      unit: "장",
    },
    artist: {
      number: "06",
      title: "작가 도감",
      description: "일러스트레이터별 카드",
      href: "./artists.html",
      documentId: "artistDex",
      unit: "장",
    },
    people: {
      number: "07",
      title: "인물도감",
      description: "트레이너·주요 인물 아카이브",
      href: "./people.html",
      documentId: CONFIG.userDocument || "nationalDex",
      unit: "명",
    },
    trainerPokemon: {
      number: "08",
      title: "트레이너 × 포켓몬",
      description: "인물과 포켓몬이 함께 등장하는 일러스트",
      href: "./trainer-pokemon.html",
      documentId: "pokemonCollectionsDex",
      unit: "장",
    },
    custom: {
      number: "MY",
      title: "나만의 도감",
      description: "직접 만드는 테마 도감",
      href: "./custom.html",
      documentId: "pokemonCollectionsDex",
      unit: "장",
    },
  };
  const CATEGORY_ORDER = registry?.COLLECTION_ORDER?.length
    ? [...registry.COLLECTION_ORDER]
    : Object.keys(FALLBACK_CATEGORY_META);
  const CATEGORY_META = Object.fromEntries(
    CATEGORY_ORDER.map((key) => [
      key,
      {
        ...FALLBACK_CATEGORY_META[key],
        ...(registry?.COLLECTIONS?.[key] || {}),
      },
    ]),
  );
  const DOCUMENT_IDS = Object.fromEntries(
    CATEGORY_ORDER.map((key) => [key, CATEGORY_META[key].documentId]),
  );
  const PRIMARY_CATEGORIES = new Set(["national", "series", "pack"]);
  const THEME_CATEGORIES = new Set(["ar", "pokemon", "artist", "people", "trainerPokemon", "fossil", "promo", "world"]);
  // 홈의 테마도감 타일 이모지 (theme.html 카드와 동일하게 유지한다).
  const THEME_EMOJI = Object.freeze({
    eevee: "🦊", ar: "🎨", artist: "🖌️", trainerPokemon: "🤝", people: "🧑",
    world: "🌏", fossil: "🦴", promo: "🎁", pokemon: "📚",
    "art-sleeping": "😴", "art-connected": "🧩", "art-evolution": "🦋", "art-night": "🌙",
    "art-season": "🌸", "art-color": "🌈", "art-sunset": "🌇", "art-reflections": "🪞",
    "art-food": "🍜", "art-street": "🏙️", "art-work": "💼", "art-cameo": "🎬", "art-crying": "😭",
  });

  function themeEmojiFor(item) {
    if (item.kind === "art") return THEME_EMOJI[`art-${item.theme}`] || "";
    if (item.kind === "eevee") return THEME_EMOJI.eevee;
    return THEME_EMOJI[item.category] || "";
  }

  function addThemeEmoji(card, item) {
    const emoji = themeEmojiFor(item);
    const title = card.querySelector(".dashboard-card-title");
    if (!emoji || !title || title.querySelector(".dashboard-theme-emoji")) return;
    const mark = document.createElement("span");
    mark.className = "dashboard-theme-emoji";
    mark.setAttribute("aria-hidden", "true");
    mark.textContent = emoji;
    title.prepend(mark);
  }

  const THEME_OVERVIEW_LINKS = Object.freeze([
    { title: "고레어 도감", href: "./ar.html", kind: "collection", category: "ar" },
    { title: "포켓몬 컬렉션", href: "./pokemon-collections.html", kind: "collection", category: "pokemon" },
    { title: "작가 도감", href: "./artists.html", kind: "collection", category: "artist" },
    { title: "인물 도감", href: "./people.html", kind: "collection", category: "people" },
    { title: "트레이너 × 포켓몬", href: "./trainer-pokemon.html", kind: "collection", category: "trainerPokemon" },
    { title: "화석 도감", href: "./fossil.html", kind: "collection", category: "fossil" },
    { title: "프로모 도감", href: "./promo.html", kind: "collection", category: "promo" },
    { title: "월드탐험도감", href: "./world.html", kind: "collection", category: "world" },
    { title: "잠자는 포켓몬", href: "./art-themes.html?theme=sleeping", kind: "art", theme: "sleeping" },
    { title: "연결 일러스트", href: "./art-themes.html?theme=connected", kind: "art", theme: "connected" },
    { title: "진화 스토리", href: "./art-themes.html?theme=evolution", kind: "art", theme: "evolution" },
    { title: "밤 · 달빛", href: "./art-themes.html?theme=night", kind: "art", theme: "night" },
    { title: "계절 · 풍경", href: "./art-themes.html?theme=season", kind: "art", theme: "season" },
    { title: "컬러 도감", href: "./art-themes.html?theme=color", kind: "art", theme: "color" },
    { title: "노을 · 골든아워", href: "./art-themes.html?theme=sunset", kind: "art", theme: "sunset" },
    { title: "반사 · 거울", href: "./art-themes.html?theme=reflections", kind: "art", theme: "reflections" },
    { title: "음식 · 먹는 포켓몬", href: "./art-themes.html?theme=food", kind: "art", theme: "food" },
    { title: "도시 · 스트리트", href: "./art-themes.html?theme=street", kind: "art", theme: "street" },
    { title: "일하는 포켓몬", href: "./art-themes.html?theme=work", kind: "art", theme: "work" },
    { title: "카메오 · 숨은 포켓몬", href: "./art-themes.html?theme=cameo", kind: "art", theme: "cameo" },
    { title: "우는 포켓몬 도감", href: "./art-themes.html?theme=crying", kind: "supplement" },
  ]);
  const elements = {
    headerChip: document.querySelector(".header-chip"),
    activeCollections: document.querySelector("#dashboard-active-collections"),
    completeCollections: document.querySelector("#dashboard-complete-collections"),
    accountNote: document.querySelector("#dashboard-account-note"),
    loginCta: document.querySelector("#dashboard-login-cta"),
    primaryGrid: document.querySelector("#dashboard-primary-grid"),
    themeGrid: document.querySelector("#dashboard-theme-grid"),
    themeCount: document.querySelector("#dashboard-theme-count"),
    themeChips: document.querySelector("#dashboard-theme-chips"),
    themeOverviewCount: document.querySelector("#dashboard-theme-overview-count"),
    error: document.querySelector("#dashboard-error"),
  };

  let firebase = null;
  let currentUser = null;
  let sharedViewActive = false;
  let catalogs = null;
  let documents = Object.fromEntries(CATEGORY_ORDER.map((key) => [key, null]));
  let collectionSettings = Object.fromEntries(
    CATEGORY_ORDER.map((key) => [
      key,
      window.CollectorCollectionRegistry?.defaultSetting?.(key) || {
        dashboardVisible: key !== "people",
      },
    ]),
  );
  let collectorProfile = null;
  let collectorPrompt = { exists: false, createdAt: null, dismissed: false };
  let documentReadFailed = false;
  let unsubscribeDocuments = [];
  let themeOverviewLinks = [...THEME_OVERVIEW_LINKS];
  let eeveeCatalogGroups = null;

  function normalizeThemeHref(raw) {
    try {
      const value = new URL(raw, window.location.href);
      if (value.origin !== window.location.origin) return "";
      const filename = value.pathname.split("/").pop();
      if (!filename || !/^[a-z0-9][a-z0-9._-]*[.]html$/i.test(filename)) return "";
      return `./${filename}${value.search}`;
    } catch {
      return "";
    }
  }

  function parseThemeMenu(html) {
    const parsed = new DOMParser().parseFromString(html, "text/html");
    const links = [];
    const collectionsByPage = new Map(
      Object.entries(CATEGORY_META)
        .map(([category, info]) => [normalizeThemeHref(info.href).split("?")[0], category])
        .filter(([href]) => href),
    );
    for (const entry of parsed.querySelectorAll(".theme-card-grid > a.theme-card")) {
      const href = normalizeThemeHref(entry.getAttribute("href") || "");
      const title = entry.querySelector("h3")?.textContent?.trim();
      if (!href || !title) continue;
      const location = new URL(href, window.location.href);
      const page = href.split("?")[0];
      if (page === "./art-themes.html" && location.searchParams.has("theme")) {
        const theme = location.searchParams.get("theme");
        if (theme) links.push({ title, href, kind: "art", theme });
        continue;
      }
      const category = collectionsByPage.get(page);
      if (category) {
        if (PRIMARY_CATEGORIES.has(category)) continue;
        links.push({ title, href, kind: "collection", category });
        continue;
      }
      if (page === "./eevee.html") {
        links.push({ title, href, kind: "eevee" });
        continue;
      }
      links.push({ title, href, kind: "standalone" });
    }

    // Pokémon Collection predates the main theme directory. Keep it visible.
    for (const legacy of THEME_OVERVIEW_LINKS.filter((item) => item.kind === "collection")) {
      if (!links.some((item) => item.kind === "collection" && item.category === legacy.category)) {
        links.unshift(legacy);
      }
    }
    const seen = new Set();
    return links.filter((item) => {
      if (seen.has(item.href)) return false;
      seen.add(item.href);
      return true;
    });
  }

  async function loadThemeOverviewSources() {
    const [menu, eevee] = await Promise.allSettled([
      fetch("./theme.html", { cache: "no-store" }).then((response) => {
        if (!response.ok) throw new Error(`theme.html ${response.status}`);
        return response.text();
      }),
      fetch("./data/eevee-dex.json", { cache: "no-store" }).then((response) => {
        if (!response.ok) throw new Error(`eevee-dex.json ${response.status}`);
        return response.json();
      }),
    ]);
    if (eevee.status === "fulfilled" && Array.isArray(eevee.value?.groups)) {
      eeveeCatalogGroups = eevee.value.groups;
    }
    if (menu.status === "fulfilled") {
      try {
        const links = parseThemeMenu(menu.value);
        if (links.length) themeOverviewLinks = links;
      } catch (error) {
        console.warn("테마 도감 목록 파싱 실패", error);
      }
    } else {
      console.warn("테마 도감 목록 확인 실패", menu.reason);
    }
    if (eeveeCatalogGroups && !themeOverviewLinks.some((item) => item.kind === "eevee")) {
      themeOverviewLinks.push({ title: "이브이 도감", href: "./eevee.html", kind: "eevee" });
    }
  }

  function eeveeOverviewMetric() {
    if (!eeveeCatalogGroups) return null;
    const document = documents.artThemes || {};
    const overrides = document.overrides && typeof document.overrides === "object"
      ? document.overrides
      : {};
    const identity = window.DigitalCardBinder?.cardIdentity;
    if (typeof identity?.cardIdentity !== "function") return null;

    let owned = 0;
    let total = 0;
    eeveeCatalogGroups.forEach((group, groupIndex) => {
      (group.cards || []).forEach((card, cardIndex) => {
        const key = identity.cardIdentity("artThemes", group, card, groupIndex, cardIndex);
        const value = overrides[key];
        if (value === true || (value && typeof value === "object" && value.owned === true)) owned += 1;
        total += 1;
      });
    });
    return {
      key: "eevee",
      title: "이브이 도감",
      href: "./eevee.html",
      unit: "장",
      owned,
      total,
      missing: total - owned,
      rate: percentage(owned, total),
    };
  }


  function preserveLegacyNationalLinks() {
    const params = new URLSearchParams(window.location.search);
    if (params.has("pokemon") || window.location.hash === "#national-dex") {
      const target = new URL("./national.html", window.location.href);
      target.search = window.location.search;
      window.location.replace(target.href);
      return true;
    }
    return false;
  }

  if (preserveLegacyNationalLinks()) return;

  function formatNumber(value) {
    return new Intl.NumberFormat("ko-KR").format(Number(value) || 0);
  }
  function renderRecentDex() {
    const section = document.querySelector("#home-resume-section");
    const card = document.querySelector("#home-resume-card");
    const continueAction = document.querySelector("#home-continue-action");
    const continueDetail = document.querySelector("#home-continue-detail");
    const recent = window.DigitalCardBinder?.recentDex?.read?.();

    if (!recent) {
      if (section) section.hidden = true;
      if (continueAction) {
        continueAction.href = "#home-dex-section";
        continueAction.classList.add("is-empty");
      }
      if (continueDetail) continueDetail.textContent = "도감을 선택하세요";
      return;
    }

    const owned = Number(recent.owned);
    const total = Number(recent.total);
    const hasProgress = Number.isFinite(owned) && Number.isFinite(total) && total > 0;
    const rate = hasProgress ? Math.max(0, Math.min(100, (owned / total) * 100)) : 0;
    const recentTitle = recent.detail || recent.title || "최근 도감";

    if (continueAction) {
      continueAction.href = recent.href;
      continueAction.classList.remove("is-empty");
      continueAction.title = `${recent.title || "최근 도감"} · ${recentTitle}`;
    }
    if (continueDetail) {
      continueDetail.textContent = hasProgress
        ? `${recentTitle} · ${rate.toFixed(0)}%`
        : recentTitle;
    }

    if (!section || !card) return;

    const title = document.querySelector("#home-resume-type");
    const detail = document.querySelector("#home-resume-detail");
    const progress = document.querySelector("#home-resume-progress");
    const bar = document.querySelector("#home-resume-bar");

    card.href = recent.href;
    if (title) title.textContent = recent.title || "최근 도감";
    if (detail) detail.textContent = recentTitle;
    if (progress) {
      progress.textContent = hasProgress
        ? `${formatNumber(owned)} / ${formatNumber(total)}${recent.unit || "장"} · ${rate.toFixed(1)}%`
        : "마지막으로 본 위치에서 이어서 보기";
    }
    if (bar) bar.style.width = `${rate}%`;
    section.hidden = false;
  }

  function initializeHomePrimaryActions() {
    const scanButton = document.querySelector("#home-scan-action");
    if (!scanButton || scanButton.dataset.ready === "true") return;
    scanButton.dataset.ready = "true";

    scanButton.addEventListener("click", () => {
      const openScanner = () => {
        const trigger = document.querySelector("#card-scan-fab");
        if (!trigger) return false;
        trigger.click();
        return true;
      };

      if (openScanner()) return;

      scanButton.disabled = true;
      scanButton.classList.add("is-loading");
      const startedAt = Date.now();
      const timer = window.setInterval(() => {
        if (openScanner()) {
          window.clearInterval(timer);
          scanButton.disabled = false;
          scanButton.classList.remove("is-loading");
          return;
        }
        if (Date.now() - startedAt > 2500) {
          window.clearInterval(timer);
          scanButton.disabled = false;
          scanButton.classList.remove("is-loading");
          window.location.href = "./pokemon-search.html";
        }
      }, 80);
    });
  }


  function escapeHtml(value) {
    return String(value || "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;");
  }

  function percentage(owned, total) {
    return total ? Number(((owned / total) * 100).toFixed(1)) : 0;
  }

  function isOwner(user) {
    return accountCore.isOwner(CONFIG, user);
  }

  function configured() {
    return accountCore.configured(CONFIG);
  }

  function createCategory(key, items, groups) {
    return {
      key,
      ...CATEGORY_META[key],
      items,
      groups,
      itemMap: new Map(items.map((item) => [item.key, item])),
    };
  }

  function cloneRegistryCatalog(category, catalog) {
    const items = (catalog?.items || []).map((item) => ({ ...item }));
    const groups = (catalog?.groups || []).map((group) => ({
      ...group,
      itemKeys: [...(group.itemKeys || [])],
    }));
    return { ...createCategory(category, items, groups), compatibilityMap: catalog.compatibilityMap };
  }

  async function loadCatalogs() {
    const categories = CATEGORY_ORDER.filter(
      (category) => category !== "custom" && registry?.COLLECTIONS?.[category],
    );
    const entries = await Promise.all(
      categories.map(async (category) => [
        category,
        cloneRegistryCatalog(category, await (registry.loadSummaryCatalog || registry.loadCatalog)(category)),
      ]),
    );
    const loaded = Object.fromEntries(entries);
    if (CATEGORY_ORDER.includes("custom")) {
      loaded.custom = createCategory("custom", [], []);
    }
    return loaded;
  }

  function createAuthUi() {
    if (document.querySelector("#firebase-auth-panel")) return;

    const panel = document.createElement("div");
    panel.id = "firebase-auth-panel";
    panel.className = "firebase-auth-panel";
    panel.innerHTML = `
      <span class="firebase-auth-dot" aria-hidden="true"></span>
      <span id="firebase-auth-status">로그인 상태 확인 중</span>
      <button id="firebase-login" type="button">Google 로그인</button>
      <button id="firebase-logout" type="button" hidden>로그아웃</button>
    `;
    (document.querySelector(".home-header-actions") || document.querySelector(".site-header"))?.append(panel);
    panel.querySelector("#firebase-login")?.addEventListener("click", signIn);
    panel.querySelector("#firebase-logout")?.addEventListener("click", signOutUser);
    elements.loginCta?.addEventListener("click", signIn);
    document.querySelector("#home-series-login-cta")?.addEventListener("click", signIn);
    updateAuthUi();
  }

  function updateAuthUi(error = null) {
    const panel = document.querySelector("#firebase-auth-panel");
    if (!panel) return;
    const status = panel.querySelector("#firebase-auth-status");
    const login = panel.querySelector("#firebase-login");
    const logout = panel.querySelector("#firebase-logout");
    const shared = window.PokemonDexSharedReadonly;
    sharedViewActive = Boolean(shared?.updateControl?.(currentUser));

    panel.classList.toggle("is-account", Boolean(currentUser));
    panel.classList.toggle("is-owner", isOwner(currentUser));

    const accountTrigger = document.querySelector("#home-account-trigger");
    if (accountTrigger) {
      accountTrigger.classList.toggle("is-account", Boolean(currentUser));
      accountTrigger.setAttribute(
        "aria-label",
        currentUser ? "프로필 관리" : "로그인",
      );
      accountTrigger.title = currentUser ? "프로필 관리" : "로그인";
    }

    if (elements.headerChip) {
      elements.headerChip.textContent = sharedViewActive
        ? "읽기 전용"
        : currentUser
          ? "로그인됨"
          : "공개 보기";
    }

    if (!configured()) {
      status.textContent = "Firebase 설정 필요 · 공개 도감";
      login.hidden = true;
      logout.hidden = true;
      return;
    }

    if (error) {
      status.textContent = "Firebase 연결 오류 · 공개 도감";
      login.hidden = false;
      logout.hidden = true;
      return;
    }

    if (!currentUser) {
      status.textContent = "방문자";
      login.hidden = false;
      logout.hidden = true;
      return;
    }

    status.textContent = sharedViewActive
      ? `${shared.buttonLabel()} · 읽기 전용`
      : currentUser.displayName || currentUser.email || "내 계정";
    login.hidden = true;
    logout.hidden = false;
  }

  function firstAuthUser(auth, authModule) {
    return accountCore.firstAuthUser(auth, authModule);
  }

  async function signIn() {
    if (!firebase) {
      alert("로그인 기능을 불러오는 중입니다. 잠시 후 다시 시도해주세요.");
      return;
    }

    const login = document.querySelector("#firebase-login");
    if (login) {
      login.disabled = true;
      login.textContent = "로그인 중…";
    }
    const provider = new firebase.authModule.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });

    try {
      await firebase.authModule.signInWithPopup(firebase.auth, provider, firebase.authModule.browserPopupRedirectResolver);
      window.location.reload();
    } catch (error) {
      if (login) {
        login.disabled = false;
        login.textContent = "Google 로그인";
      }
      if (error.code === "auth/popup-closed-by-user") return;

      let message = "Google 로그인에 실패했습니다.";
      if (error.code === "auth/popup-blocked") {
        message =
          "로그인 팝업이 차단되었습니다.\nChrome 또는 Safari에서 사이트를 직접 열고 다시 시도하세요.";
      } else if (error.code === "auth/unauthorized-domain") {
        message = `Firebase 승인 도메인에 ${window.location.hostname}가 등록되지 않았습니다.`;
      } else if (error.message) {
        message += `\n${error.message}`;
      }
      alert(message);
    }
  }

  async function signOutUser() {
    if (!firebase) return;
    window.PokemonDexSharedReadonly?.clear?.();
    await firebase.authModule.signOut(firebase.auth);
    window.location.reload();
  }

  async function initializeFirebase() {
    createAuthUi();
    if (!configured()) {
      updateAuthUi();
      return;
    }

    try {
      const [appModule, authModule, firestoreModule] = await Promise.all([
        import(`https://www.gstatic.com/firebasejs/${SDK_VERSION}/firebase-app.js`),
        import(`https://www.gstatic.com/firebasejs/${SDK_VERSION}/firebase-auth.js`),
        import(`https://www.gstatic.com/firebasejs/${SDK_VERSION}/firebase-firestore.js`),
      ]);
      const app = appModule.getApps().length
        ? appModule.getApp()
        : appModule.initializeApp(CONFIG.config);
      const auth = window.DigitalCardBinder.sessionAuth(app, authModule);
      const db = firestoreModule.getFirestore(app);

      try {
        await authModule.setPersistence(auth, authModule.browserLocalPersistence);
      } catch (error) {
        console.warn("로그인 유지 설정에 실패했습니다.", error);
      }

      firebase = { auth, db, authModule, firestoreModule };
      currentUser = await firstAuthUser(auth, authModule);
      await window.PokemonDexSharedReadonly?.ensureOwnerShare?.(
        db,
        firestoreModule,
        currentUser,
      );
      updateAuthUi();
    } catch (error) {
      console.error("대시보드 Firebase 초기화 실패", error);
      updateAuthUi(error);
      elements.error.hidden = false;
    }
  }

  async function loadUserDocuments() {
    documents = Object.fromEntries(CATEGORY_ORDER.map((key) => [key, null]));
    collectionSettings = Object.fromEntries(
      CATEGORY_ORDER.map((key) => [
        key,
        window.CollectorCollectionRegistry?.defaultSetting?.(key) || {
          dashboardVisible: key !== "people",
        },
      ]),
    );
    collectorProfile = null;
    collectorPrompt = { exists: false, createdAt: null, dismissed: false };
    documentReadFailed = false;
    if (!currentUser || !firebase) return;

    if (sharedViewActive) {
      try {
        const ownerDocuments =
          await window.PokemonDexSharedReadonly.loadOwnerDocuments(
            firebase.db,
            firebase.firestoreModule,
          );
        documents = Object.fromEntries(
          CATEGORY_ORDER.map((category) => [
            category,
            ownerDocuments.get(DOCUMENT_IDS[category])?.data || null,
          ]),
        );
      } catch (error) {
        documentReadFailed = true;
        console.warn("읽기 전용 공유 도감을 불러오지 못했습니다.", error);
      }
      return;
    }

    const readsByDocument = new Map();
    const reads = CATEGORY_ORDER.map(async (category) => {
      const documentId = DOCUMENT_IDS[category];
      if (!readsByDocument.has(documentId)) {
        const reference = firebase.firestoreModule.doc(
          firebase.db,
          "users",
          currentUser.uid,
          CONFIG.userCollection || "collections",
          documentId,
        );
        readsByDocument.set(
          documentId,
          accountCore.readCollectionSnapshot(firebase.firestoreModule, reference)
            .then((snapshot) => (
              snapshot.exists() ? snapshot.data() || {} : null
            ))
            .catch((error) => {
              documentReadFailed = true;
              console.warn(`${documentId} 문서를 읽지 못했습니다.`, error);
              return null;
            }),
        );
      }
      return [category, await readsByDocument.get(documentId)];
    });

    const settingReads = CATEGORY_ORDER.map(async (category) => {
      const reference = firebase.firestoreModule.doc(
        firebase.db,
        "users",
        currentUser.uid,
        "collectionSettings",
        category,
      );
      try {
        const snapshot = await firebase.firestoreModule.getDoc(reference);
        const source = snapshot.exists() ? snapshot.data() || {} : null;
        return [
          category,
          window.CollectorCollectionRegistry?.normalizeSetting?.(category, source)
            || collectionSettings[category],
        ];
      } catch (error) {
        console.warn(`${category} 대시보드 설정을 읽지 못했습니다.`, error);
        return [category, collectionSettings[category]];
      }
    });
    const profileRef = firebase.firestoreModule.doc(
      firebase.db,
      "users",
      currentUser.uid,
      "profile",
      "main",
    );
    const promptRef = firebase.firestoreModule.doc(
      firebase.db,
      "users",
      currentUser.uid,
      "settings",
      "collector",
    );
    const [documentEntries, settingEntries, profileSnapshot, promptSnapshot] =
      await Promise.all([
        Promise.all(reads),
        Promise.all(settingReads),
        firebase.firestoreModule.getDoc(profileRef).catch(() => null),
        firebase.firestoreModule.getDoc(promptRef).catch(() => null),
      ]);

    documents = Object.fromEntries(documentEntries);
    collectionSettings = Object.fromEntries(settingEntries);
    collectorProfile = profileSnapshot?.exists()
      ? profileSnapshot.data() || null
      : null;
    collectorPrompt = promptSnapshot?.exists()
      ? {
          exists: true,
          createdAt: promptSnapshot.data()?.createdAt || null,
          dismissed: Boolean(promptSnapshot.data()?.profilePromptDismissedAt),
        }
      : { exists: false, createdAt: null, dismissed: false };
    updateCollectorShortcut();
  }

  function subscribeToDocuments() {
    unsubscribeDocuments.forEach((unsubscribe) => unsubscribe());
    unsubscribeDocuments = [];
    if (!currentUser || !firebase || sharedViewActive) return;

    const categoriesByDocument = new Map();
    for (const category of CATEGORY_ORDER) {
      const documentId = DOCUMENT_IDS[category];
      if (!categoriesByDocument.has(documentId)) {
        categoriesByDocument.set(documentId, []);
      }
      categoriesByDocument.get(documentId).push(category);
    }

    for (const [documentId, categories] of categoriesByDocument) {
      const reference = firebase.firestoreModule.doc(
        firebase.db,
        "users",
        currentUser.uid,
        CONFIG.userCollection || "collections",
        documentId,
      );
      const unsubscribe = accountCore.subscribeCollection(
        firebase.firestoreModule, reference,
        (snapshot) => {
          const data = snapshot.exists() ? snapshot.data() || {} : null;
          categories.forEach((category) => {
            documents[category] = data;
          });
          if (catalogs) renderDashboard();
        },
        (error) => {
          documentReadFailed = true;
          console.warn(`${documentId} 실시간 업데이트 실패`, error);
        },
      );
      unsubscribeDocuments.push(unsubscribe);
    }

    for (const category of CATEGORY_ORDER) {
      const settingReference = firebase.firestoreModule.doc(
        firebase.db,
        "users",
        currentUser.uid,
        "collectionSettings",
        category,
      );
      const unsubscribeSetting = firebase.firestoreModule.onSnapshot(
        settingReference,
        (snapshot) => {
          collectionSettings[category] =
            window.CollectorCollectionRegistry?.normalizeSetting?.(
              category,
              snapshot.exists() ? snapshot.data() || {} : null,
            ) || collectionSettings[category];
          if (catalogs) renderDashboard();
        },
        (error) => {
          console.warn(`${category} 대시보드 설정 실시간 업데이트 실패`, error);
        },
      );
      unsubscribeDocuments.push(unsubscribeSetting);
    }
  }

  function overrideOwned(value) {
    if (typeof value === "boolean") return value;
    if (!value || typeof value !== "object" || Array.isArray(value)) return null;
    return Boolean(value.owned);
  }

  function applyOwnership(category) {
    const document = documents[category] || {};

    if (category === "custom") {
      const ownership = registry?.customOwnership?.(document);
      if (!ownership?.catalog) {
        catalogs.custom = createCategory("custom", [], []);
        return;
      }
      const ownedKeys = new Set(ownership.ownedKeys || []);
      const items = ownership.catalog.items.map((item) => ({
        ...item,
        owned: ownedKeys.has(item.key),
      }));
      const groups = ownership.catalog.groups.map((group) => ({
        ...group,
        itemKeys: [...group.itemKeys],
      }));
      catalogs.custom = createCategory("custom", items, groups);
      return;
    }

    const catalog = catalogs[category];
    const fallbackMode = isOwner(currentUser) ? "legacy" : "empty";
    const baseMode = currentUser
      ? document.baseMode === "legacy"
        ? "legacy"
        : document.baseMode === "empty"
          ? "empty"
          : fallbackMode
      : "empty";

    if (category === "pack") {
      const sourceCodes = Array.isArray(document.ownedCodes)
        ? document.ownedCodes
        : baseMode === "legacy"
          ? catalog.items.filter((item) => item.baselineOwned).map((item) => item.key)
          : [];
      const ownedCodes = new Set(
        sourceCodes.map((code) => String(code).trim().toLowerCase()),
      );
      catalog.items.forEach((item) => {
        item.owned = ownedCodes.has(item.key.toLowerCase());
      });
      return;
    }

    if (category === "people") {
      const peopleOwned =
        document.peopleOwned &&
        typeof document.peopleOwned === "object" &&
        !Array.isArray(document.peopleOwned)
          ? document.peopleOwned
          : {};
      catalog.items.forEach((item) => {
        item.owned = peopleOwned[item.key] === true;
      });
      return;
    }

    const overrides =
      document.overrides &&
      typeof document.overrides === "object" &&
      !Array.isArray(document.overrides)
        ? document.overrides
        : {};

    const effective = registry.resolveOverrides(category, catalog, overrides).effectiveOverrides;
    catalog.items.forEach((item) => {
      const explicit = overrideOwned(effective[item.key]);
      item.owned =
        explicit === null
          ? baseMode === "legacy" && item.baselineOwned
          : explicit;
    });
  }

  function getMetrics() {
    const categoryMetrics = {};
    const allGroups = [];
    let overallOwned = 0;
    let overallTotal = 0;

    const visibleCategories = CATEGORY_ORDER.filter(
      (category) => collectionSettings[category]?.dashboardVisible !== false,
    );

    for (const category of CATEGORY_ORDER) {
      applyOwnership(category);
      const catalog = catalogs[category];
      const owned = catalog.items.filter((item) => item.owned).length;
      const canonicalTotal = Number(CATEGORY_META[category]?.catalogCount);
      const total =
        Number.isInteger(canonicalTotal) && canonicalTotal >= 0
          ? canonicalTotal
          : catalog.items.length;
      if (category !== "custom" && total !== catalog.items.length) {
        console.warn(
          `${category} 대시보드 분모가 카탈로그와 다릅니다: ${total} / ${catalog.items.length}`,
        );
      }
      const groups = catalog.groups.map((group) => {
        const groupItems = group.itemKeys
          .map((key) => catalog.itemMap.get(key))
          .filter(Boolean);
        const groupOwned = groupItems.filter((item) => item.owned).length;
        const groupTotal = groupItems.length;
        return {
          key: group.key,
          category,
          href: catalog.href,
          name: group.name,
          owned: groupOwned,
          total: groupTotal,
          missing: groupTotal - groupOwned,
          rate: percentage(groupOwned, groupTotal),
        };
      });

      categoryMetrics[category] = {
        ...catalog,
        owned,
        total,
        missing: total - owned,
        rate: percentage(owned, total),
        groups,
      };
      if (visibleCategories.includes(category)) {
        overallOwned += owned;
        overallTotal += total;
        allGroups.push(...groups);
      }
    }

    return {
      categories: categoryMetrics,
      groups: allGroups,
      owned: overallOwned,
      total: overallTotal,
      missing: overallTotal - overallOwned,
      rate: percentage(overallOwned, overallTotal),
      completedGroups: allGroups.filter(
        (group) => group.total > 0 && group.owned === group.total,
      ).length,
      completedCollections: visibleCategories.filter((category) => {
        const metric = categoryMetrics[category];
        return metric && metric.total > 0 && metric.owned === metric.total;
      }).length,
      visibleCategories,
    };
  }

  function renderCatalogSummaries() {
    const source = window.DigitalCardBinder?.catalog?.catalogMetrics || {};
    const series = source.series;
    const pack = source.pack;
    document.querySelectorAll("[data-catalog-summary]").forEach((element) => {
      const key = element.dataset.catalogSummary;
      if (key === "series" && series) {
        element.textContent = `${formatNumber(series.groupCount)}세트 · ${formatNumber(series.itemCount)}장`;
      } else if (key === "pack" && pack) {
        element.textContent = `${formatNumber(pack.itemCount)}팩 · 프로모 ${formatNumber(pack.promoItemCount)}`;
      }
    });
  }

  function renderSummary(metrics) {
    const canShowPersonalProgress = Boolean(currentUser || sharedViewActive);
    if (elements.activeCollections) {
      elements.activeCollections.textContent = canShowPersonalProgress
        ? formatNumber(metrics.visibleCategories.length)
        : "로그인 필요";
    }
    if (elements.completeCollections) {
      elements.completeCollections.textContent = canShowPersonalProgress
        ? formatNumber(metrics.completedCollections)
        : "로그인 필요";
    }
  }

  function renderHomeFeatureMetrics(metrics) {
    document.querySelectorAll("[data-home-metric]").forEach((card) => {
      const metric = metrics.categories[card.dataset.homeMetric];
      if (!metric) return;
      const copy = card.querySelector("[data-home-metric-copy]");
      if (copy) {
        if (card.dataset.homeMetric === "pack") {
          const totalPacks = window.DigitalCardBinder?.catalog?.metric("pack")?.itemCount ?? metric.total;
          copy.textContent = `${formatNumber(metric.total)}팩 수집 대상 · 전체 ${formatNumber(totalPacks)}팩`;
        } else {
          copy.textContent = currentUser || sharedViewActive
            ? `${formatNumber(metric.owned)} / ${formatNumber(metric.total)}${metric.unit} 수집`
            : `${formatNumber(metric.total)}${metric.unit} 둘러보기`;
        }
      }
      card.style.setProperty("--home-rate", metric.rate);
    });

    const seriesMetric = metrics.categories.series;
    if (!seriesMetric) return;
    const canShowPersonalProgress = Boolean(currentUser || sharedViewActive);
    const personal = document.querySelector("#home-series-personal");
    const guest = document.querySelector("#home-series-guest");
    const owned = document.querySelector("#home-series-owned");
    const total = document.querySelector("#home-series-total");
    const rate = document.querySelector("#home-series-rate");
    const progress = document.querySelector("#home-series-progress");
    if (personal) personal.hidden = !canShowPersonalProgress;
    if (guest) guest.hidden = canShowPersonalProgress;
    if (owned) owned.textContent = canShowPersonalProgress ? formatNumber(seriesMetric.owned) : "";
    if (total) total.textContent = canShowPersonalProgress ? formatNumber(seriesMetric.total) : "";
    if (rate) {
      rate.hidden = !canShowPersonalProgress;
      rate.textContent = canShowPersonalProgress ? `${seriesMetric.rate.toFixed(1)}%` : "";
    }
    if (progress) progress.style.width = canShowPersonalProgress ? `${seriesMetric.rate}%` : "0%";
  }

  function createCollectionCard(metric) {
    const link = document.createElement("a");
    link.className = "dashboard-collection-card";
    link.dataset.category = metric.key;
    link.href = metric.href;
    link.style.setProperty("--rate", metric.rate);
    link.setAttribute(
      "aria-label",
      `${metric.title} ${metric.owned}/${metric.total}${metric.unit}, ${metric.rate.toFixed(1)}%`,
    );
    link.innerHTML = `
      <div class="dashboard-card-top">
        <span class="dashboard-card-rate">${metric.rate.toFixed(1)}%</span>
      </div>
      <div class="dashboard-card-title">
        <strong>${escapeHtml(metric.title)}</strong>
      </div>
      <div class="dashboard-card-count">
        <strong>${formatNumber(metric.owned)}</strong>
        <span>/ ${formatNumber(metric.total)}${metric.unit}</span>
      </div>
      <div class="dashboard-card-progress" aria-hidden="true"><span></span></div>
    `;
    return link;
  }

  function renderThemeOverview(metrics) {
    const fragment = document.createDocumentFragment();
    const allArtGroups = metrics.categories.artThemes?.groups || [];
    const artGroups = new Map(allArtGroups.map((group) => [group.key, group]));
    const links = [...themeOverviewLinks];
    const listedThemes = new Set(links.filter((item) => item.kind === "art").map((item) => item.theme));

    // New groups in the art-theme dataset also appear automatically, even before
    // their detail link is manually added to the theme directory.
    for (const group of allArtGroups) {
      if (!listedThemes.has(group.key)) {
        links.push({
          title: group.name,
          href: `./art-themes.html?theme=${encodeURIComponent(group.key)}`,
          kind: "art",
          theme: group.key,
        });
        listedThemes.add(group.key);
      }
    }

    let displayed = 0;
    for (const item of links) {
      let metric;
      if (item.kind === "collection") {
        const source = metrics.categories[item.category];
        if (!source) continue;
        metric = { ...source, key: item.category, title: item.title, href: item.href };
      } else if (item.kind === "art") {
        const source = artGroups.get(item.theme);
        if (!source) continue;
        metric = {
          key: `art-${item.theme}`, title: item.title, href: item.href,
          unit: "장", owned: source.owned, total: source.total,
          missing: source.missing, rate: source.rate,
        };
      } else if (item.kind === "eevee") {
        const source = eeveeOverviewMetric();
        if (!source) {
          // Keep the link visible if its optional detail dataset is temporarily unavailable.
          const card = document.createElement("a");
          card.className = "dashboard-collection-card dashboard-theme-card dashboard-theme-card--untracked";
          card.href = item.href;
          card.innerHTML = `<div class="dashboard-card-title"><strong>${escapeHtml(item.title)}</strong></div><div class="dashboard-card-count"><span>도감 열기 →</span></div>`;
          addThemeEmoji(card, item);
          fragment.append(card);
          displayed += 1;
          continue;
        }
        metric = { ...source, title: item.title, href: item.href };
      } else {
        // Do not fabricate ownership figures for a page without a registered catalog.
        const card = document.createElement("a");
        card.className = "dashboard-collection-card dashboard-theme-card dashboard-theme-card--untracked";
        card.href = item.href;
        card.innerHTML = `<div class="dashboard-card-title"><strong>${escapeHtml(item.title)}</strong></div><div class="dashboard-card-count"><span>도감 열기 →</span></div>`;
        addThemeEmoji(card, item);
        fragment.append(card);
        displayed += 1;
        continue;
      }

      const card = createCollectionCard(metric);
      card.classList.add("dashboard-theme-card");
      card.dataset.themeKind = item.kind;
      if (item.theme) card.dataset.theme = item.theme;
      addThemeEmoji(card, item);
      fragment.append(card);
      displayed += 1;
    }

    elements.themeGrid?.replaceChildren(fragment);
    if (elements.themeOverviewCount) elements.themeOverviewCount.textContent = `${displayed}개`;
    if (elements.themeCount) elements.themeCount.textContent = formatNumber(displayed);
  }

  function renderCollections(metrics) {
    const primaryFragment = document.createDocumentFragment();
    let primaryCount = 0;

    for (const category of metrics.visibleCategories) {
      const metric = metrics.categories[category];
      if (PRIMARY_CATEGORIES.has(category)) {
        primaryFragment.append(createCollectionCard(metric));
        primaryCount += 1;
      }
    }

    if (!primaryCount) {
      const empty = document.createElement("div");
      empty.className = "dashboard-list-empty dashboard-list-empty--compact";
      empty.innerHTML =
        '표시할 주요 도감이 없습니다. <a href="./collector-settings.html">표시 설정</a>에서 선택해 주세요.';
      primaryFragment.append(empty);
    }

    elements.primaryGrid?.replaceChildren(primaryFragment);
    elements.primaryGrid?.setAttribute("aria-busy", "false");
    elements.themeGrid?.setAttribute("aria-busy", "false");
    renderThemeOverview(metrics);
  }

  function updateCollectorShortcut() {
    const shortcut = document.querySelector("#collector-profile-shortcut");
    if (!shortcut) return;
    if (collectorProfile?.profileCompleted && collectorProfile.publicId) {
      shortcut.href = `./collector.html?id=${encodeURIComponent(collectorProfile.publicId)}`;
      shortcut.textContent = "내 공개 프로필";
    } else {
      shortcut.href = "./collector-settings.html#collector-profile-title";
      shortcut.textContent = "컬렉터 프로필";
    }
  }

  function closeOnboarding(dialog) {
    if (typeof dialog.close === "function") dialog.close();
    else dialog.removeAttribute("open");
  }

  async function dismissCollectorOnboarding(dialog) {
    closeOnboarding(dialog);
    if (!firebase || !currentUser) return;
    const reference = firebase.firestoreModule.doc(
      firebase.db,
      "users",
      currentUser.uid,
      "settings",
      "collector",
    );
    try {
      await firebase.firestoreModule.setDoc(reference, {
        schemaVersion: 1,
        profilePromptDismissedAt: firebase.firestoreModule.serverTimestamp(),
        createdAt: collectorPrompt.exists
          ? collectorPrompt.createdAt
          : firebase.firestoreModule.serverTimestamp(),
        updatedAt: firebase.firestoreModule.serverTimestamp(),
      });
      collectorPrompt.dismissed = true;
    } catch (error) {
      console.warn("컬렉터 프로필 안내 상태를 저장하지 못했습니다.", error);
    }
  }

  function maybePromptCollectorProfile() {
    if (
      !currentUser ||
      sharedViewActive ||
      collectorProfile?.profileCompleted ||
      collectorPrompt.dismissed ||
      document.querySelector("#collector-onboarding-dialog")
    ) {
      return;
    }

    const dialog = document.createElement("dialog");
    dialog.id = "collector-onboarding-dialog";
    dialog.className = "collector-onboarding-dialog";
    dialog.innerHTML = `
      <div class="collector-onboarding-shell">
        <span class="collector-onboarding-icon ui-icon ui-icon--profile" aria-hidden="true"></span>
        <h2>컬렉터 프로필 만들기</h2>
        <p>Google 실명 대신 사용할 컬렉터 닉네임을 정하고, 원하는 도감만 다른 사람에게 공유할 수 있습니다.</p>
        <ul class="collector-onboarding-points">
          <li>기존 도감과 보유 기록은 그대로 유지됩니다.</li>
          <li>모든 도감의 공개 범위는 기본 나만 보기입니다.</li>
          <li>지금 만들지 않아도 기존 기능을 계속 사용할 수 있습니다.</li>
        </ul>
        <div class="collector-onboarding-actions">
          <button class="manager-button" type="button" data-onboarding-later>나중에</button>
          <a class="primary-button" href="./collector-settings.html#collector-profile-title">프로필 만들기</a>
        </div>
      </div>
    `;
    dialog.querySelector("[data-onboarding-later]").addEventListener("click", () => {
      void dismissCollectorOnboarding(dialog);
    });
    dialog.addEventListener("cancel", (event) => {
      event.preventDefault();
      void dismissCollectorOnboarding(dialog);
    });
    document.body.append(dialog);
    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "");
  }

  function renderAccountNote() {
    if (!currentUser && !sharedViewActive) {
      elements.accountNote.hidden = true;
      return;
    }

    if (documentReadFailed) {
      elements.accountNote.hidden = false;
      elements.accountNote.dataset.state = "warning";
      elements.accountNote.querySelector("strong").textContent =
        "일부 도감 기록을 읽지 못했습니다.";
      elements.accountNote.querySelector("p").textContent =
        "읽지 못한 도감은 계정의 기본 수집 상태로 표시됩니다.";
      elements.loginCta.hidden = true;
      return;
    }

    if (sharedViewActive) {
      elements.accountNote.hidden = false;
      elements.accountNote.dataset.state = "readonly";
      elements.accountNote.querySelector("strong").textContent =
        "공개 도감을 읽기 전용으로 보고 있습니다.";
      elements.accountNote.querySelector("p").textContent =
        "수집 현황은 확인할 수 있지만 카드 상태를 수정하거나 동기화할 수 없습니다.";
      elements.loginCta.hidden = true;
      return;
    }

    elements.accountNote.hidden = true;
  }

  function initializeThemeDisclosure() {
    const section = document.querySelector("#dashboard-theme-section");
    if (!section) return;

    const storageKey = "digitalCardBinderDashboardThemeOpenV1";
    let stored = null;
    try {
      stored = window.localStorage.getItem(storageKey);
    } catch {}

    if (stored === "open") {
      section.open = true;
    } else if (stored === "closed") {
      section.open = false;
    } else {
      section.open = window.matchMedia("(min-width: 761px)").matches;
    }

    section.addEventListener("toggle", () => {
      try {
        window.localStorage.setItem(storageKey, section.open ? "open" : "closed");
      } catch {}
    });
  }

  function initializeMobileTabbar() {
    const menu = document.querySelector("#home-menu");
    const menuTrigger = document.querySelector("#home-mobile-menu-trigger");
    if (!menu || !menuTrigger) return;

    const syncExpandedState = () => {
      const sharedDialog = document.getElementById("dcb-site-menu-dialog");
      menuTrigger.setAttribute("aria-expanded",
        menu.open || sharedDialog?.open ? "true" : "false");
    };

    menuTrigger.addEventListener("click", (event) => {
      if (window.DcbMobileMenu?.open) {
        // Use the same accessible dialog as every other collecting page.
        menu.open=false;
        window.DcbMobileMenu.open(event, menuTrigger);
        return;
      }
      event.preventDefault();
      menu.open = !menu.open;
      syncExpandedState();
    });

    menu.addEventListener("toggle", syncExpandedState);
    syncExpandedState();

    document.addEventListener("keydown", (event) => {
      if (event.key !== "Escape") return;
      menu.open = false;
      syncExpandedState();
    });
  }

  function renderDashboard() {
    if (!catalogs) return;
    const metrics = getMetrics();
    renderCatalogSummaries();
    renderSummary(metrics);
    renderHomeFeatureMetrics(metrics);
    renderCollections(metrics);
    renderAccountNote();
  }

  async function initialize() {
    createAuthUi();
    initializeThemeDisclosure();
    initializeMobileTabbar();
    initializeHomePrimaryActions();
    renderRecentDex();

    try {
      const [loadedCatalogs] = await Promise.all([
        loadCatalogs(),
        initializeFirebase(),
        loadThemeOverviewSources(),
      ]);
      catalogs = loadedCatalogs;
      await loadUserDocuments();
      renderDashboard();
      subscribeToDocuments();
      maybePromptCollectorProfile();
    } catch (error) {
      console.error("통합 대시보드 초기화 실패", error);
      elements.error.hidden = false;
      if (catalogs) renderDashboard();
    }
  }

  initialize();
})();
