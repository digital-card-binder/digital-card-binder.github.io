import {fileURLToPath} from "node:url";
import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";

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
