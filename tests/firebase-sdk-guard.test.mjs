import {fileURLToPath} from "node:url";
import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import vm from "node:vm";

const root = fileURLToPath(new URL("..", import.meta.url));
const sources = [
  ...readdirSync(root).filter((name) => name.endsWith(".js")).map((name) => name),
  ...readdirSync(join(root, "core"), { recursive: true }).filter((name) => String(name).endsWith(".js")).map((name) => `core/${name.replaceAll("\\", "/")}`),
];
const read = (file) => readFileSync(join(root, file), "utf8");

// 알려진 예외. 현재 없음(추가 금지). 예외가 필요하면 이유와 검증 방법을 여기에 적는다.
const SDK_EXCEPTIONS = new Map();

// window.fetch 를 감싸는 유일한 파일. 다른 모듈은 fetchPipeline.use() 로 핸들러만 등록한다.
const FETCH_OVERRIDE_ALLOWLIST = new Set(["core/data/fetch-pipeline.js"]);

test("every Firebase SDK import uses the same version", () => {
  const canonical = read("core/account/firebase-account.js").match(/SDK_VERSION = "(\d+\.\d+\.\d+)"/)?.[1];
  assert.ok(canonical, "core account module declares the canonical SDK version");
  const seen = new Map();
  for (const file of sources) {
    const text = read(file);
    for (const match of text.matchAll(/(?:FIREBASE_)?(?:SDK_)?VERSION\s*=\s*"(\d+\.\d+\.\d+)"/g)) {
      if (!text.includes("gstatic.com/firebasejs/")) continue;
      seen.set(file, match[1]);
    }
    assert.doesNotMatch(text, /firebasejs\/\d+\.\d+\.\d+\//, `${file}: hard-coded SDK version in the import URL`);
  }
  assert.ok(seen.size >= 25, `expected many SDK users, found ${seen.size}`);
  for (const [file, version] of seen) {
    const expected = SDK_EXCEPTIONS.get(file) || canonical;
    assert.equal(version, expected, `${file}: SDK ${version}, expected ${expected}`);
  }
  for (const file of SDK_EXCEPTIONS.keys()) assert.ok(seen.has(file), `${file}: stale exception, remove it`);
});

test("only the shared pipeline overrides window.fetch and the unused demo manager stays removed", () => {
  const overriding = sources.filter((file) => /window\.fetch\s*=/.test(read(file)));
  assert.deepEqual(new Set(overriding), FETCH_OVERRIDE_ALLOWLIST);
  assert.equal(existsSync(join(root, "firebase-demo-manager.js")), false);
});

const hostname = "digital-card-binder.github.io";
const resolver = class {};

function loadAuth(userAgent, standalone, host = hostname) {
  const window = {
    location: { origin: `https://${host}`, host },
    matchMedia: () => ({ matches: standalone }),
  };
  vm.runInNewContext(read("firebase-config.js"), { window, navigator: { userAgent }, console });
  return window;
}

for (const scenario of [
  { name: "desktop", userAgent: "Chrome", standalone: false, redirect: false },
  { name: "Android installed", userAgent: "Android Chrome", standalone: true, redirect: false },
  { name: "iPhone Safari", userAgent: "iPhone Safari", standalone: false, redirect: false },
  { name: "iPhone Home Screen", userAgent: "iPhone Safari", standalone: true, redirect: true },
]) {
  test(`Google login entry and persistence on ${scenario.name}`, async () => {
    const { DigitalCardBinder: account, POKEMON_DEX_FIREBASE: firebase } =
      loadAuth(scenario.userAgent, scenario.standalone);
    const auth = {};
    const calls = [];
    const sdk = {
      indexedDBLocalPersistence: "idb",
      browserLocalPersistence: "local",
      browserSessionPersistence: "session",
      browserPopupRedirectResolver: resolver,
      initializeAuth(_app, { persistence }) {
        calls.push(Array.from(persistence));
        return auth;
      },
      GoogleAuthProvider: class {
        setCustomParameters({ prompt }) { assert.equal(prompt, "select_account"); }
      },
      signInWithPopup(instance, _provider, suppliedResolver) {
        assert.equal(instance, auth);
        assert.equal(suppliedResolver, resolver);
        calls.push("popup");
      },
      signInWithRedirect(instance, _provider, suppliedResolver) {
        assert.equal(instance, auth);
        assert.equal(suppliedResolver, resolver);
        calls.push("redirect");
      },
      async getRedirectResult(instance, suppliedResolver) {
        assert.equal(instance, auth);
        assert.equal(suppliedResolver, resolver);
        calls.push("restore");
        return { user: { uid: "existing-user" } };
      },
    };

    assert.equal(firebase.config.authDomain, scenario.redirect ? hostname : firebase.defaultAuthDomain);
    assert.equal(account.sessionAuth({}, sdk), auth);
    const request = account.signInWithGoogle(auth, sdk);
    assert.equal(account.signInWithGoogle(auth, sdk), request);
    await request;
    const restore = account.resolveGoogleRedirect(auth, sdk);
    assert.equal(account.resolveGoogleRedirect(auth, sdk), restore);
    assert.equal((await restore).user.uid, "existing-user");
    assert.deepEqual(calls, scenario.redirect
      ? [["local", "idb", "session"], "redirect", "restore"]
      : [["idb", "local", "session"], "popup", "restore"]);
  });
}

test("same-origin auth assets use the existing production Firebase app", () => {
  const production = loadAuth("iPhone Safari", true).POKEMON_DEX_FIREBASE.config;
  const preview = loadAuth("iPhone Safari", true, "preview.example").POKEMON_DEX_FIREBASE;
  assert.equal(preview.config.authDomain, preview.defaultAuthDomain);
  assert.equal(JSON.stringify(JSON.parse(read("__/firebase/init.json")), Object.keys(production).sort()),
    JSON.stringify(production, Object.keys(production).sort()));
  for (const file of ["handler", "iframe", "links"]) {
    assert.match(read(`__/auth/${file}.html`), new RegExp(`src="${file}\\.js"`));
    assert.ok(existsSync(join(root, `__/auth/${file}.js`)));
  }
  assert.ok(existsSync(join(root, "__/auth/experiments.js")));
});

test("member sign-in entry points all use the shared resolver and request guard", () => {
  for (const file of sources.filter((name) => !["firebase-config.js", "owner-sheets-sync.js"].includes(name))) {
    assert.doesNotMatch(read(file), /\.signInWithPopup\(/, file);
  }
});
