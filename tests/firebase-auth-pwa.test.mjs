import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../firebase-config.js", import.meta.url), "utf8");

function load({ standalone = false, initializeError = null } = {}) {
  const context = {
    window: {
      matchMedia: () => ({ matches: standalone }),
      DigitalCardBinder: {},
    },
    navigator: { userAgent: "iPhone", standalone },
    console,
  };
  vm.createContext(context);
  vm.runInContext(source, context);
  const calls = [];
  const sdk = {
    indexedDBLocalPersistence: "idb",
    browserLocalPersistence: "local",
    browserSessionPersistence: "session",
    initializeAuth(_app, options) {
      calls.push(["initializeAuth", options.persistence]);
      if (initializeError) throw initializeError;
      return { currentUser: null };
    },
    getAuth() { calls.push(["getAuth"]); return { reused: true }; },
    GoogleAuthProvider: class { setCustomParameters(value) { calls.push(["params", value]); } },
    signInWithPopup() { calls.push(["popup"]); },
    signInWithRedirect() { calls.push(["redirect"]); },
  };
  return { api: context.window.DigitalCardBinder, sdk, calls };
}

test("iOS standalone prefers local persistence and redirect sign-in", async () => {
  const { api, sdk, calls } = load({ standalone: true });
  api.sessionAuth({}, sdk);
  await api.signInWithGoogle({}, sdk);
  assert.equal(JSON.stringify(calls[0]), JSON.stringify(["initializeAuth", ["local", "idb", "session"]]));
  assert.ok(calls.some(([name]) => name === "redirect"));
});

test("already initialized Auth is reused without losing the login action", () => {
  const { api, sdk, calls } = load({ initializeError: Object.assign(new Error("already"), { code: "auth/already-initialized" }) });
  const auth = api.sessionAuth({}, sdk);
  assert.deepEqual(auth, { reused: true });
  assert.equal(JSON.stringify(calls), JSON.stringify([["initializeAuth", ["idb", "local", "session"]], ["getAuth"]]));
});

test("regular browsers keep popup sign-in", async () => {
  const { api, sdk, calls } = load({ standalone: false });
  await api.signInWithGoogle({}, sdk);
  assert.ok(calls.some(([name]) => name === "popup"));
});
