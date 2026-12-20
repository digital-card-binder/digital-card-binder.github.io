"use strict";

// ownerEmail 계정은 기존 전국도감 상태를 그대로 이어서 사용합니다.
// 그 외 새 Google 계정은 보유 0종 상태로 개인 도감이 생성됩니다.
const defaultFirebaseAuthDomain = "pokemon-dex-40e92.firebaseapp.com";
window.POKEMON_DEX_FIREBASE = {
  enabled: true,
  defaultAuthDomain: defaultFirebaseAuthDomain,
  config: {
    apiKey: "AIzaSyD1tyzDNvsMdispw1ZBc20MCvsztAq06Kc",
    authDomain: defaultFirebaseAuthDomain,
    projectId: "pokemon-dex-40e92",
    messagingSenderId: "817332021463",
    appId: "1:817332021463:web:90f97ca404d5b82d7c2892",
  },
  ownerEmail: "onesmemory@gmail.com",
  userCollection: "collections",
  userDocument: "nationalDex",
  ownerSheets: {
    enabled: true,
    spreadsheetId: "13dO3csCGOMmE8hds9GET2_Lsqk0KOsc-AAv14ZhChIM",
    sheetName: "동기화데이터",
    maxRows: 200000,
    scope: "https://www.googleapis.com/auth/spreadsheets",
  },
};


// Multiple page modules can be first to restore the same Firebase session.
// Preserve getAuth's browser persistence order, but supply the OAuth resolver
// only to interactive operations. Its mobile preflight pings a remote iframe.
window.DigitalCardBinder = window.DigitalCardBinder || {};
window.DigitalCardBinder.isIosStandalone = function isIosStandalone() {
  if (typeof window === "undefined" || typeof navigator === "undefined") return false;
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent || "") ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  return ios && (navigator.standalone === true ||
    window.matchMedia?.("(display-mode: standalone)").matches === true);
};
// Serve the redirect handler and its iframe on the PWA's own origin.
if (window.location?.origin === "https://digital-card-binder.github.io" &&
    window.DigitalCardBinder.isIosStandalone()) {
  window.POKEMON_DEX_FIREBASE.config.authDomain = window.location.host;
}
window.DigitalCardBinder.sessionAuth = function sessionAuth(app, sdk) {
  try {
    return sdk.initializeAuth(app, {
      // iOS standalone has intermittent IndexedDB availability after app resume.
      // Prefer localStorage there, while retaining IndexedDB for regular browsers.
      persistence: window.DigitalCardBinder.isIosStandalone()
        ? [sdk.browserLocalPersistence, sdk.indexedDBLocalPersistence, sdk.browserSessionPersistence]
        : [sdk.indexedDBLocalPersistence, sdk.browserLocalPersistence, sdk.browserSessionPersistence],
    });
  } catch (error) {
    // Several page modules can request Auth during the same startup. Reuse the
    // existing instance instead of leaving the login UI permanently disabled.
    if (error?.code === "auth/already-initialized" && sdk.getAuth) return sdk.getAuth(app);
    throw error;
  }
};
// Share one interactive request across all page modules using the same Auth instance.
window.DigitalCardBinder.googleSignInRequests ||= new WeakMap();
window.DigitalCardBinder.signInWithGoogle = function signInWithGoogle(auth, sdk, prompt = "select_account") {
  const pending = window.DigitalCardBinder.googleSignInRequests.get(auth);
  if (pending) return pending;
  const request = Promise.resolve().then(() => {
    const provider = new sdk.GoogleAuthProvider();
    if (prompt) provider.setCustomParameters?.({ prompt });
    if (window.DigitalCardBinder.isIosStandalone() && sdk.signInWithRedirect) {
      return sdk.signInWithRedirect(auth, provider, sdk.browserPopupRedirectResolver);
    }
    return sdk.signInWithPopup(auth, provider, sdk.browserPopupRedirectResolver);
  }).finally(() => {
    if (window.DigitalCardBinder.googleSignInRequests.get(auth) === request) window.DigitalCardBinder.googleSignInRequests.delete(auth);
  });
  window.DigitalCardBinder.googleSignInRequests.set(auth, request);
  return request;
};
const googleRedirectResults = new WeakMap();
window.DigitalCardBinder.resolveGoogleRedirect = function resolveGoogleRedirect(auth, sdk) {
  if (!sdk.getRedirectResult) return Promise.resolve(null);
  if (!googleRedirectResults.has(auth)) {
    googleRedirectResults.set(auth, sdk.getRedirectResult(auth, sdk.browserPopupRedirectResolver).catch((error) => {
      console.warn("Google 리디렉션 로그인 결과 확인 실패", error);
      return null;
    }));
  }
  return googleRedirectResults.get(auth);
};
