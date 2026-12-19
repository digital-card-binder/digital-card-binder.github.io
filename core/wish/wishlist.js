"use strict";

// 위시카드 저장소.
// 경로: users/{uid}/wishlist/main  (기존 도감 수집 문서와 완전히 분리된 새 저장 공간)
// 문서: { schemaVersion: 1, items: { [key]: { n, t, i, p, a } }, visibility?, updatedAt }
// 공개로 켜면 publicProfiles/{publicId}/wishlist/main 에 같은 목록의 사본을 둔다.
(function () {
  const SDK_VERSION = "12.16.0";
  const root = (window.DigitalCardBinder = window.DigitalCardBinder || {});
  const MAX_ITEMS = 300;
  const listeners = new Set();
  const state = {
    status: "loading", // loading | signed-out | ready | error | unconfigured
    items: new Map(),
    exists: false,
    uid: "",
    visibility: "private",
    publicId: "",
  };
  let firebase = null;
  let readyPromise = null;
  let identityPromise = null;
  let catalogAliases = new Map();
  let pendingWrite = Promise.resolve();

  function cleanText(value, limit) {
    return String(value ?? "").replace(/\s+/g, " ").trim().slice(0, limit);
  }

  function hashText(text) {
    let hash = 5381;
    for (let index = 0; index < text.length; index += 1) {
      hash = ((hash << 5) + hash + text.charCodeAt(index)) >>> 0;
    }
    return hash.toString(36);
  }

  // 같은 카드는 어떤 도감에서 눌러도 같은 키가 되도록 이미지 경로를 우선 사용한다.
  function keyFor(info) {
    const image = String(info?.image || "");
    const match = image.match(/\/wmimages\/(.+?)\.(?:avif|gif|jpe?g|png|webp)(?:$|[?#])/i);
    if (match) return `w_${match[1].replace(/[^A-Za-z0-9]+/g, "_")}`.slice(0, 120);
    // 같은 이름 카드(예: 피카츄 여러 장)가 한 키로 합쳐지지 않도록 카드 고유값(id)이나 이미지 경로를 함께 쓴다.
    let identity = cleanText(info?.id, 120);
    if (!identity && image && !/^(?:blob|data):/i.test(image)) {
      try { identity = new URL(image, "https://x.invalid/").pathname; } catch { identity = image.split(/[?#]/)[0]; }
    }
    return `f_${hashText([info?.page, info?.name, info?.tag, identity].map((part) => cleanText(part, 200)).join("|"))}`;
  }


  function normalizedName(info) {
    return cleanText(info?.name || info?.n, 60).normalize("NFC").toLowerCase();
  }

  function imageIdentity(image) {
    if (!image || /^(?:blob|data):/i.test(image)) return "";
    try {
      const url = new URL(image, window.location?.href || "https://digital-card-binder.github.io/");
      if (!["https:", "http:"].includes(url.protocol)) return "";
      const path = decodeURI(url.pathname);
      const mirrored = url.hostname === "cards.image.pokemonkorea.co.kr" ||
        /^dcb-card-images-(?:modern|legacy|local)-2026\.pages\.dev$/.test(url.hostname);
      if (mirrored && /^\/data\/wmimages\//i.test(path)) {
        return path.replace(/\.(?:avif|gif|jpe?g|png|webp)$/i, "").toLowerCase();
      }
      const siteHost = new URL(window.location?.href || "https://digital-card-binder.github.io/").hostname;
      if ((url.hostname === siteHost || url.hostname === "digital-card-binder.github.io" ||
          url.hostname === "dcb-card-images-local-2026.pages.dev") && path.startsWith("/assets/")) {
        return "site:" + path;
      }
      return url.hostname + path + url.search;
    } catch {
      return "";
    }
  }

  function numberedImage(image) {
    const path = imageIdentity(image);
    const match = path.match(/^\/data\/wmimages\/[^/]+\/([^/]+)\/([^/]+)$/i);
    if (!match || !match[2].startsWith(match[1] + "_")) return null;
    const print = match[2].slice(match[1].length + 1).match(/^(\d{1,4})([-_][a-z0-9_-]+)?$/);
    return print ? { path, set: match[1], number: Number(print[1]), variant: print[2] || "" } : null;
  }

  function prepareIdentity() {
    const catalog = root.catalog;
    if (!catalog?.json) return Promise.resolve();
    if (!identityPromise) {
      identityPromise = Promise.all([
        catalog.json("./data/series-lite.json"),
        catalog.json("./data/series-legacy.json"),
        catalog.json("./data/series-image-overrides.json"),
      ]).then(([series, legacy, overrides]) => {
        const aliases = new Map();
        for (const group of [...series, ...legacy]) {
          const set = cleanText(group.code, 60).toLowerCase();
          for (const card of group.cards || []) {
            const code = cleanText(card.code, 100).toLowerCase();
            const name = normalizedName(card);
            const slot = code.startsWith(set + "_") && code.slice(set.length + 1).match(/^(\d{1,4})(?:\/\d{1,4})?$/);
            if (!slot || !name) continue;
            const number = Number(slot[1]);
            const sources = [card.image, card.originalImage, card.catalogImageOriginal, overrides?.sets?.[set]?.[code]];
            const cdn = window.DigitalCardBinderImageCdn;
            // Use archive routes only. Display aliases may intentionally reuse artwork.
            const images = sources.flatMap((image) => [image, image && cdn?.destinationFor?.(image)]);
            for (const image of images) {
              const path = imageIdentity(image);
              if (!path) continue;
              const print = numberedImage(image);
              if (print && (print.set !== set || print.number !== number || print.variant)) {
                aliases.set(path, null);
                continue;
              }
              const identity = JSON.stringify(["series", set, number, name]);
              const previous = aliases.get(path);
              aliases.set(path, previous === undefined || previous?.identity === identity ? { identity, name } : null);
            }
          }
        }
        catalogAliases = aliases;
      }).catch(() => {
        // A partial catalog cannot establish that an image is unambiguous.
        identityPromise = null;
      });
    }
    return identityPromise;
  }

  function officialIdentity(info) {
    const image = info?.image || info?.i;
    const path = imageIdentity(image);
    const name = normalizedName(info);
    if (!path || !name) return "";
    if (catalogAliases.has(path)) {
      const alias = catalogAliases.get(path);
      if (alias?.name === name) return alias.identity;
      if (!numberedImage(image)?.variant) return "";
    }
    const print = numberedImage(image);
    return print ? JSON.stringify(["numbered", print.path, name]) : "";
  }

  function matchingKeys(info, items = state.items) {
    const key = keyFor(info);
    const identity = officialIdentity(info);
    const source = imageIdentity(info?.image);
    return [...items].filter(([storedKey, item]) => {
      if (identity && officialIdentity(item) === identity) return true;
      if (storedKey !== key || normalizedName(info) !== normalizedName(item)) return false;
      return imageIdentity(item?.i) === source;
    }).map(([storedKey]) => storedKey);
  }

  function groupedEntries(items = state.items) {
    const seen = new Set();
    return [...items.entries()].sort((a, b) => (Number(b[1]?.a) || 0) - (Number(a[1]?.a) || 0) || a[0].localeCompare(b[0]))
      .filter(([, item]) => {
        const identity = officialIdentity(item);
        if (!identity) return true;
        if (seen.has(identity)) return false;
        seen.add(identity);
        return true;
      });
  }

  function normalizeItem(info) {
    return {
      n: cleanText(info.name, 60),
      t: cleanText(info.tag, 40),
      i: cleanText(info.image, 300),
      p: cleanText(info.page, 160),
      a: Date.now(),
    };
  }

  function notify() {
    for (const listener of listeners) {
      try {
        listener(state);
      } catch (error) {
        console.warn("위시 구독자 오류", error);
      }
    }
  }

  function configured() {
    const config = window.POKEMON_DEX_FIREBASE || {};
    const firebaseConfig = config.config || {};
    return Boolean(config.enabled && firebaseConfig.apiKey && firebaseConfig.authDomain && firebaseConfig.projectId);
  }

  function walletRef() {
    return firebase.firestoreModule.doc(firebase.db, "users", state.uid, "wishlist", "main");
  }

  function mirrorRef() {
    return firebase.firestoreModule.doc(firebase.db, "publicProfiles", state.publicId, "wishlist", "main");
  }

  async function loadPublicId() {
    state.publicId = "";
    try {
      const profile = await firebase.firestoreModule.getDoc(
        firebase.firestoreModule.doc(firebase.db, "users", state.uid, "profile", "main"),
      );
      const data = profile.exists() ? profile.data() || {} : {};
      if (data.profileCompleted && /^[a-z0-9]{12}$/.test(String(data.publicId || ""))) {
        state.publicId = data.publicId;
      }
    } catch (error) {
      console.warn("컬렉터 프로필을 확인하지 못했습니다.", error);
    }
  }

  async function loadForUser(user) {
    state.uid = user.uid;
    const snapshot = await firebase.firestoreModule.getDoc(walletRef());
    state.exists = snapshot.exists();
    state.items = new Map();
    state.visibility = snapshot.exists() && snapshot.data()?.visibility === "public" ? "public" : "private";
    await Promise.all([loadPublicId(), Object.keys(snapshot.data()?.items || {}).length ? prepareIdentity() : null]);
    if (state.exists) {
      const items = snapshot.data()?.items || {};
      for (const [key, value] of Object.entries(items)) {
        if (value && typeof value === "object") state.items.set(key, value);
      }
    }
    state.status = "ready";
  }

  async function initialize() {
    if (!configured()) {
      state.status = "unconfigured";
      notify();
      return state;
    }
    try {
      const [appModule, authModule, firestoreModule] = await Promise.all([
        import(`https://www.gstatic.com/firebasejs/${SDK_VERSION}/firebase-app.js`),
        import(`https://www.gstatic.com/firebasejs/${SDK_VERSION}/firebase-auth.js`),
        import(`https://www.gstatic.com/firebasejs/${SDK_VERSION}/firebase-firestore.js`),
      ]);
      const config = window.POKEMON_DEX_FIREBASE.config;
      const app = appModule.getApps().length ? appModule.getApp() : appModule.initializeApp(config);
      const auth = window.DigitalCardBinder.sessionAuth(app, authModule);
      await window.DigitalCardBinder.resolveGoogleRedirect?.(auth, authModule);
      firebase = { auth, db: firestoreModule.getFirestore(app), firestoreModule };
      await new Promise((resolve) => {
        let first = true;
        authModule.onAuthStateChanged(auth, async (user) => {
          try {
            if (!user) {
              state.uid = "";
              state.items = new Map();
              state.exists = false;
              state.visibility = "private";
              state.publicId = "";
              state.status = "signed-out";
            } else {
              await loadForUser(user);
            }
          } catch (error) {
            console.warn("위시카드를 불러오지 못했습니다.", error);
            state.status = "error";
          }
          notify();
          if (first) {
            first = false;
            resolve();
          }
        }, (error) => {
          console.warn("위시카드 로그인 상태 확인 실패", error);
          state.status = "error";
          notify();
          if (first) {
            first = false;
            resolve();
          }
        });
      });
    } catch (error) {
      console.warn("위시카드 초기화 실패", error);
      state.status = "error";
      notify();
    }
    return state;
  }

  function ready() {
    if (!readyPromise) readyPromise = initialize();
    return readyPromise;
  }

  function changeWishlist(change) {
    const update = pendingWrite.then(async () => {
      await ready();
      if (state.status === "signed-out") return "signed-out";
      if (state.status !== "ready") return "error";
      await prepareIdentity();
      const { runTransaction, serverTimestamp } = firebase.firestoreModule;
      const uid = state.uid;
      const wallet = walletRef();
      const mirror = state.publicId ? mirrorRef() : null;
      try {
        const next = await runTransaction(firebase.db, async (transaction) => {
          const snapshot = await transaction.get(wallet);
          const data = snapshot.data() || {};
          const items = new Map(Object.entries(data.items || {}));
          const result = change(items, data.visibility === "public" ? "public" : "private");
          if (!result.write) return { ...result, items, exists: snapshot.exists() };

          // Consolidate only verified duplicate groups using the latest server snapshot.
          const compacted = new Map(groupedEntries(items));
          const payload = { schemaVersion: 1, items: Object.fromEntries(compacted), updatedAt: serverTimestamp() };
          transaction.set(wallet, { ...payload, visibility: result.visibility });
          if (mirror && result.visibility === "public") transaction.set(mirror, payload);
          if (mirror && result.hide) transaction.delete(mirror);
          return { ...result, items: compacted, exists: true };
        });
        if (state.uid === uid) {
          state.items = next.items;
          state.exists = next.exists;
          state.visibility = next.visibility;
          notify();
        }
        return next.status;
      } catch (error) {
        console.warn("위시카드 저장 실패", error);
        return "error";
      }
    });
    pendingWrite = update.catch(() => {});
    return update;
  }

  function setVisibility(visible) {
    return changeWishlist((items, visibility) => {
      if (visible && !state.publicId) return { status: "no-profile", visibility };
      return { status: "ok", visibility: visible ? "public" : "private", write: true, hide: !visible };
    });
  }

  async function toggle(info) {
    await ready();
    await prepareIdentity();
    const key = keyFor(info);
    // Keep the user's intent across a transaction retry or another tab's write.
    const remove = has(info);
    return changeWishlist((items, visibility) => {
      const matches = matchingKeys(info, items);
      if (remove) {
        for (const match of matches) items.delete(match);
        return { status: "removed", visibility, write: matches.length > 0 };
      }
      if (matches.length) return { status: "added", visibility };
      if (groupedEntries(items).length >= MAX_ITEMS) return { status: "full", visibility };
      let newKey = key;
      for (let suffix = 1; items.has(newKey); suffix += 1) newKey = `${key}_${suffix}`;
      items.set(newKey, normalizeItem(info));
      return { status: "added", visibility, write: true };
    });
  }

  async function removeKey(key) {
    return changeWishlist((items, visibility) => {
      if (!items.has(key)) return { status: "missing", visibility };
      const identity = officialIdentity(items.get(key));
      for (const [storedKey, item] of items) {
        if (storedKey === key || (identity && officialIdentity(item) === identity)) items.delete(storedKey);
      }
      return { status: "removed", visibility, write: true };
    });
  }

  function has(info) {
    return matchingKeys(info).length > 0;
  }

  // 도감 보유 기록을 읽기만 한다(쓰기 없음). 문서가 없으면 {} , 읽을 수 없으면 null.
  async function readCollectionDocument(documentId) {
    await ready();
    if (state.status !== "ready" || !firebase || !documentId) return null;
    try {
      const config = window.POKEMON_DEX_FIREBASE || {};
      const reference = firebase.firestoreModule.doc(firebase.db, "users", state.uid, config.userCollection || "collections", documentId);
      // 시리즈·레어리티 도감은 보유 기록이 하위 분할 문서(overrideShards)에 나뉘어 저장되므로 함께 읽어 합친다.
      const account = window.DigitalCardBinder?.firebaseAccount;
      const snapshot = account?.readCollectionSnapshot
        ? await account.readCollectionSnapshot(firebase.firestoreModule, reference)
        : await firebase.firestoreModule.getDoc(reference);
      return snapshot.exists() ? snapshot.data() || {} : {};
    } catch (error) {
      console.warn("도감 보유 기록을 읽지 못했습니다.", error);
      return null;
    }
  }

  function list() {
    return groupedEntries()
      .map(([key, value]) => ({ key, ...value }))
      .sort((left, right) => (right.a || 0) - (left.a || 0));
  }

  function subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }

  root.wishlist = Object.freeze({
    MAX_ITEMS,
    prepareIdentity,
    officialIdentity,
    groupPublicItems: items => groupedEntries(new Map(Object.entries(items || {}))).map(([, value]) => value),
    state,
    keyFor,
    ready,
    toggle,
    removeKey,
    setVisibility,
    has,
    readCollectionDocument,
    list,
    subscribe,
    signIn: async function signIn() {
      await ready();
      if (!firebase) return;
      const authModule = await import(`https://www.gstatic.com/firebasejs/${SDK_VERSION}/firebase-auth.js`);
      await window.DigitalCardBinder.signInWithGoogle(firebase.auth, authModule);
    },
  });
})();

