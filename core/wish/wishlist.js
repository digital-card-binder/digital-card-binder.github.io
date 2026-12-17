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


  // Only explicit numbered official card paths qualify. Keep suffixes (print
  // variants), set codes and card names distinct; never infer from artwork.
  function officialIdentity(info) {
    const image = String(info?.image || info?.i || "");
    const match = image.match(/\/wmimages\/([^/?#]+)\/([^/?#]+)\/([^/?#]+)\.(?:avif|gif|jpe?g|png|webp)(?:$|[?#])/i);
    if (!match) return "";
    const [, era, set, file] = match;
    if (!/^[a-z0-9+-]+$/i.test(set) || !file.toLowerCase().startsWith(set.toLowerCase() + "_") ||
        !/^\d{1,4}(?:[-_][a-z0-9]+)*$/i.test(file.slice(set.length + 1))) return "";
    const name = cleanText(info?.name || info?.n, 60).normalize("NFC").toLowerCase();
    return name ? JSON.stringify([era.toLowerCase(), set.toLowerCase(), file.toLowerCase(), name]) : "";
  }

  function matchingKeys(info) {
    const key = keyFor(info);
    const identity = officialIdentity(info);
    return [...state.items].filter(([storedKey, item]) =>
      storedKey === key || (identity && officialIdentity(item) === identity)
    ).map(([storedKey]) => storedKey);
  }

  function groupedEntries(items = state.items) {
    const seen = new Set();
    return [...items.entries()].sort((a, b) => (b[1].a || 0) - (a[1].a || 0))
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

  function itemsObject() {
    return Object.fromEntries(groupedEntries());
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
    await loadPublicId();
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

  function isPublic() {
    return state.visibility === "public" && Boolean(state.publicId);
  }

  async function write(key, item) {
    const { setDoc, updateDoc, serverTimestamp, deleteField, FieldPath, writeBatch } = firebase.firestoreModule;
    const value = item === null ? deleteField() : item;
    if (!state.exists) {
      if (item === null) return;
      await setDoc(walletRef(), { schemaVersion: 1, items: { [key]: value }, updatedAt: serverTimestamp() });
      state.exists = true;
      return;
    }
    if (!isPublic()) {
      await updateDoc(walletRef(), new FieldPath("items", key), value, "updatedAt", serverTimestamp());
      return;
    }
    // 공개 중이면 원본과 공개 사본을 한 번에 갱신한다.
    const batch = writeBatch(firebase.db);
    batch.update(walletRef(), new FieldPath("items", key), value, "updatedAt", serverTimestamp());
    batch.set(mirrorRef(), { schemaVersion: 1, items: itemsObject(), updatedAt: serverTimestamp() });
    await batch.commit();
  }

  // 공개 여부 변경. 결과: "ok" | "signed-out" | "no-profile" | "error"
  async function setVisibility(visible) {
    await ready();
    if (state.status === "signed-out") return "signed-out";
    if (state.status !== "ready") return "error";
    if (visible && !state.publicId) return "no-profile";
    const { serverTimestamp, writeBatch } = firebase.firestoreModule;
    const next = visible ? "public" : "private";
    try {
      const batch = writeBatch(firebase.db);
      batch.set(
        walletRef(),
        { schemaVersion: 1, items: Object.fromEntries(state.items), visibility: next, updatedAt: serverTimestamp() },
      );
      if (state.publicId) {
        if (visible) batch.set(mirrorRef(), { schemaVersion: 1, items: itemsObject(), updatedAt: serverTimestamp() });
        else batch.delete(mirrorRef());
      }
      await batch.commit();
      state.exists = true;
      state.visibility = next;
      notify();
      return "ok";
    } catch (error) {
      console.warn("위시카드 공개 설정 실패", error);
      return "error";
    }
  }

  // 위시 담기/빼기. 결과: "added" | "removed" | "signed-out" | "full" | "error"
  async function toggle(info) {
    await ready();
    if (state.status === "signed-out") return "signed-out";
    if (state.status !== "ready") return "error";
    const key = keyFor(info);
    const matches = matchingKeys(info);
    const had = matches.length > 0;
    if (had) return removeKey(matches[0]);
    if (!had && state.items.size >= MAX_ITEMS) return "full";

    const previous = state.items.get(key);
    if (had) state.items.delete(key);
    else state.items.set(key, normalizeItem(info));
    notify();
    try {
      await write(key, had ? null : state.items.get(key));
      return had ? "removed" : "added";
    } catch (error) {
      console.warn("위시카드 저장 실패", error);
      if (had) state.items.set(key, previous);
      else state.items.delete(key);
      notify();
      return "error";
    }
  }

  // 저장된 키로 바로 빼기. 결과: "removed" | "missing" | "signed-out" | "error"
  // 담기 때와 키 계산이 달라도(카드 고유값 등) 목록에 있는 항목 그대로 정확히 뺀다. 없는 키는 새로 담지 않는다.
  async function removeKey(key) {
    await ready();
    if (state.status === "signed-out") return "signed-out";
    if (state.status !== "ready") return "error";
    if (!state.items.has(key)) return "missing";
    const item = state.items.get(key);
    const identity = officialIdentity(item);
    const keys = [...state.items].filter(([k, value]) => k === key || (identity && officialIdentity(value) === identity)).map(([k]) => k);
    const previous = keys.map(k => [k, state.items.get(k)]);
    keys.forEach(k => state.items.delete(k));
    notify();
    try {
      if (keys.length === 1) await write(key, null);
      else {
        const { writeBatch, FieldPath, deleteField, serverTimestamp } = firebase.firestoreModule;
        const batch = writeBatch(firebase.db);
        const fields = keys.flatMap(k => [new FieldPath("items", k), deleteField()]);
        batch.update(walletRef(), ...fields, "updatedAt", serverTimestamp());
        if (isPublic()) batch.set(mirrorRef(), { schemaVersion: 1, items: itemsObject(), updatedAt: serverTimestamp() });
        await batch.commit();
      }
      return "removed";
    } catch (error) {
      console.warn("위시카드 저장 실패", error);
      previous.forEach(([k, value]) => state.items.set(k, value));
      notify();
      return "error";
    }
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
      await authModule.signInWithPopup(firebase.auth, new authModule.GoogleAuthProvider(), authModule.browserPopupRedirectResolver);
    },
  });
})();
