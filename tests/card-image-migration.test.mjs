import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

import {
  canonicalizeImageUrl,
  routeCardImage,
} from "../scripts/card-image-routing.mjs";

const testDirectory = path.dirname(fileURLToPath(import.meta.url));
const repositoryRoot = path.resolve(testDirectory, "..");
const browserRouterPath = path.join(repositoryRoot, "card-image-cdn.js");

function loadBrowserRouter(search = "") {
  class Element {
    constructor() {
      this.attributes = new Map();
    }

    setAttribute(name, value) {
      this.attributes.set(String(name), String(value));
    }
  }

  class HTMLImageElement extends Element {
    constructor() {
      super();
      this.source = "";
    }
  }

  Object.defineProperty(HTMLImageElement.prototype, "src", {
    configurable: true,
    get() {
      return this.source;
    },
    set(value) {
      this.source = String(value);
    },
  });

  const pendingTimers = new Map();
  let timerId = 0;
  const window = {
    location: { search },
    setTimeout(callback) {
      const id = ++timerId;
      pendingTimers.set(id, callback);
      return id;
    },
    clearTimeout(id) {
      pendingTimers.delete(id);
    },
  };
  function runTimers() {
    const callbacks = [...pendingTimers.values()];
    pendingTimers.clear();
    callbacks.forEach((callback) => callback());
  }
  vm.runInNewContext(fs.readFileSync(browserRouterPath, "utf8"), {
    window,
    URL,
    URLSearchParams,
    Set,
    Object,
    String,
    BigInt,
    WeakMap,
    WeakSet,
    Element,
    HTMLImageElement,
  });
  return { window, HTMLImageElement, runTimers };
}

test("official card images are split into deterministic Pages paths", () => {
  assert.deepEqual(
    routeCardImage(
      "https://cards.image.pokemonkorea.co.kr/data/wmimages/SV/SV1V/SV1V_001.png?w=400",
    ),
    {
      canonicalUrl:
        "https://cards.image.pokemonkorea.co.kr/data/wmimages/SV/SV1V/SV1V_001.png",
      host: "cards.image.pokemonkorea.co.kr",
      official: true,
      project: "modern",
      relativePath: "data/wmimages/SV/SV1V/SV1V_001.webp",
      root: "SV",
    },
  );

  const legacy = routeCardImage(
    "https://cards.image.pokemonkorea.co.kr/data/wmimages/SM/SM1S/SM1S_001.jpg",
  );
  assert.equal(legacy.project, "legacy");
  assert.equal(legacy.relativePath, "data/wmimages/SM/SM1S/SM1S_001.webp");
});

test("external image routes are stable and discard cache-only query strings", () => {
  const first = routeCardImage("https://cdn.collectory.cc/cards/kr/M-P/040_M-P.webp?v=t");
  const second = routeCardImage("https://cdn.collectory.cc/cards/kr/M-P/040_M-P.webp?v=other");
  assert.equal(first.project, "legacy");
  assert.equal(first.relativePath, second.relativePath);
  assert.match(first.relativePath, /^external\/cdn\.collectory\.cc\/[0-9a-f]{16}\.webp$/);
  assert.equal(canonicalizeImageUrl("https://example.com/card.png"), "");
});

test("migration manifest covers runtime M6 images and stays inside Free limits", () => {
  const temporaryDirectory = fs.mkdtempSync(path.join(os.tmpdir(), "dcb-card-images-"));
  const outputPath = path.join(temporaryDirectory, "manifest.json");
  try {
    execFileSync(
      process.execPath,
      [path.join(repositoryRoot, "scripts", "build-card-image-manifest.mjs"), `--output=${outputPath}`],
      { cwd: repositoryRoot, stdio: "pipe" },
    );
    const manifest = JSON.parse(fs.readFileSync(outputPath, "utf8"));
    assert.equal(manifest.counts.modern + manifest.counts.legacy, manifest.counts.total);
    assert.equal(manifest.counts.official + manifest.counts.external, manifest.counts.total);
    assert.ok(manifest.counts.total > 16_000);
    assert.ok(manifest.counts.modern + 3 < 20_000);
    assert.ok(manifest.counts.legacy + 3 < 20_000);
    assert.ok(manifest.counts.external >= 5_400);

    // The catalog's non-existent M1L 093 entry must not create an image destination.
    // Verified source changes can shift external-image destinations over time.
    // Keep minimum coverage; enforce actual per-project capacity above, not an arbitrary global ceiling.
    assert.ok(manifest.counts.total >= 21_295);
    assert.ok(!manifest.assets.some((asset) => asset.relativePath === "data/wmimages/MEGA/M1L/M1L_093.webp"));
    const repaired = manifest.assets.find((asset) => asset.relativePath === "data/wmimages/MEGA/M2/M2_116.webp");
    assert.equal(repaired.project, "modern");
    assert.match(repaired.sourceUrls[0], /^https:\/\/static[.]tcgexchange[.]kr\//);
    assert.ok(repaired.originalSourceUrls.includes("https://cards.image.pokemonkorea.co.kr/data/wmimages/MEGA/M2/M2_116.png"));
    const aliased = manifest.assets.find((asset) => asset.relativePath === "data/wmimages/SM/SM7b/SM7b_012.webp");
    assert.deepEqual(aliased.reuse, { project: "legacy", relativePath: "data/wmimages/SM/SM7B/SM7B_012.webp" });

    const paths = manifest.assets.map((asset) => `${asset.project}:${asset.relativePath}`);
    assert.equal(new Set(paths).size, paths.length);
    for (const token of ["001", "103", "113"]) {
      assert.ok(
        manifest.assets.some(
          (asset) => asset.relativePath === `data/wmimages/MEGA/M6/M6_${token}.webp`,
        ),
        `M6_${token} is missing`,
      );
    }
    // M6a base set 001-103 must always resolve to the Korean official image archive.
    for (let number = 1; number <= 103; number += 1) {
      const token = String(number).padStart(3, "0");
      const asset = manifest.assets.find(
        (entry) => entry.relativePath === `data/wmimages/MEGA/M6a/M6a_${token}.webp`,
      );
      assert.ok(asset, `M6a_${token} is missing`);
      assert.equal(asset.project, "modern");
      assert.ok(
        asset.sourceUrls.includes(
          `https://cards.image.pokemonkorea.co.kr/data/wmimages/MEGA/M6a/M6a_${token}.png`,
        ),
        `M6a_${token} is not using the Korean official source`,
      );
    }

    const megaPromoEnergyAssets = {
      "M-P_GRA": "https://cards.image.pokemonkorea.co.kr/data/wmimages/MEGA/M-P/M-P_GRA.png",
      "M-P_FIR": "https://cards.image.pokemonkorea.co.kr/data/wmimages/MEGA/M-P/M-P_FIR.png",
      "M-P_WAT": "https://cards.image.pokemonkorea.co.kr/data/wmimages/MEGA/M-P/M-P_WAT.png",
    };
    for (const [token, sourceUrl] of Object.entries(megaPromoEnergyAssets)) {
      const asset = manifest.assets.find(
        (entry) => entry.relativePath === `data/wmimages/MEGA/M-P/${token}.webp`,
      );
      assert.ok(asset, `${token} is missing from the archive manifest`);
      assert.equal(asset.project, "modern");
      assert.ok(asset.sourceUrls.includes(sourceUrl), `${token} lost its official source URL`);
    }
  } finally {
    fs.rmSync(temporaryDirectory, { recursive: true, force: true });
  }
});

test("browser routing is enabled after cutover and routes supported images to Pages", () => {
  const official =
    "https://cards.image.pokemonkorea.co.kr/data/wmimages/SV/SV1V/SV1V_001.png?w=400";
  const expected =
    "https://dcb-card-images-modern-2026.pages.dev/data/wmimages/SV/SV1V/SV1V_001.webp";

  const active = loadBrowserRouter();
  assert.equal(active.window.DigitalCardBinderImageCdn.enabled, true);
  assert.equal(active.window.DigitalCardBinderImageCdn.destinationFor(official), expected);
  assert.equal(active.window.DigitalCardBinderImageCdn.resolve(official), expected);

  const propertyImage = new active.HTMLImageElement();
  propertyImage.src = official;
  assert.equal(propertyImage.src, expected);

  const attributeImage = new active.HTMLImageElement();
  attributeImage.setAttribute("src", official);
  assert.equal(attributeImage.attributes.get("src"), expected);

  const preview = loadBrowserRouter("?card-image-cdn-preview=1");
  assert.equal(preview.window.DigitalCardBinderImageCdn.enabled, true);
  assert.equal(preview.window.DigitalCardBinderImageCdn.resolve(official), expected);

  const ownedOverride =
    "https://cards.image.pokemonkorea.co.kr/data/wmimages/SM/SM9B/SM9b_009.png?w=512";
  const ownedOverrideCdn =
    "https://dcb-card-images-legacy-2026.pages.dev/data/wmimages/SM/SM9B/SM9b_009.webp";
  const fallbackImage = new active.HTMLImageElement();
  fallbackImage.src = ownedOverride;
  assert.equal(fallbackImage.src, ownedOverrideCdn);
  assert.equal(active.window.DigitalCardBinderImageCdn.restoreOriginal(fallbackImage), true);
  active.runTimers();
  assert.match(fallbackImage.src, /dcb_image_retry=.+-1/);
  assert.equal(active.window.DigitalCardBinderImageCdn.restoreOriginal(fallbackImage), true);
  active.runTimers();
  assert.match(fallbackImage.src, /dcb_image_retry=.+-2/);
  assert.equal(active.window.DigitalCardBinderImageCdn.restoreOriginal(fallbackImage), true);
  assert.equal(fallbackImage.src, "/assets/card-image-unavailable.svg");
  assert.equal(active.window.DigitalCardBinderImageCdn.restoreOriginal(fallbackImage), false);

  const unsupported = "https://example.com/card.png";
  propertyImage.src = unsupported;
  assert.equal(propertyImage.src, "/assets/card-image-unavailable.svg");
  const router = active.window.DigitalCardBinderImageCdn;
  for (const url of [
    "//example.com/card.png",
    "https://dcb-card-images-modern-2026.pages.dev.example.com/card.webp",
    "https://cards.image.pokemonkorea.co.kr/unsupported/card.png",
    "javascript:alert(1)",
  ]) {
    assert.equal(router.resolve(url), "/assets/card-image-unavailable.svg", url);
    const image = new active.HTMLImageElement();
    image.setAttribute("src", url);
    assert.equal(image.attributes.get("src"), "/assets/card-image-unavailable.svg", url);
  }
  const localBase = "https://dcb-card-images-local-2026.pages.dev";
  for (const [source, target] of [
    ["/assets/cards/M6_071.webp", "/assets/cards/M6_071.webp"],
    ["./assets/packs/m6.webp", "/assets/packs/m6.webp"],
    ["https://digital-card-binder.github.io/assets/cards/M6_071.webp?v=20261123", "/assets/cards/M6_071.webp?v=20261123"],
  ]) {
    assert.equal(router.resolve(source), localBase + target);
    const image = new active.HTMLImageElement();
    image.src = source;
    assert.equal(image.src, localBase + target);
  }
  for (const url of [
    expected,
    "data:image/png;base64,AA==",
    "blob:https://digital-card-binder.github.io/test",
    "",
  ]) assert.equal(router.resolve(url), url, url);
});

test("card pages load the image router before application scripts", () => {
  const cardPages = [
    "ar.html",
    "artists.html",
    "custom.html",
    "fossil.html",
    "national.html",
    "packs.html",
    "people.html",
    "pokemon-collections.html",
    "pokemon-search.html",
    "series.html",
    "trainer-pokemon.html",
    "world.html",
  ];

  for (const filename of cardPages) {
    const source = fs.readFileSync(path.join(repositoryRoot, filename), "utf8");
    const routerIndex = source.indexOf("card-image-cdn.js");
    const applicationIndex = source.indexOf("firebase-config.js");
    assert.ok(routerIndex >= 0, `${filename} does not load the card image router`);
    assert.match(
      source,
      /card-image-cdn[.]js[?]v=[0-9a-f]{12}/,
      `${filename} must load the current card image router version`,
    );
    assert.ok(routerIndex < applicationIndex, `${filename} loads the card image router too late`);
  }

  const routerSource = fs.readFileSync(browserRouterPath, "utf8");
  assert.match(routerSource, /active:\s*true/);
});

test("public pages expose no clickable Pokemon Korea links", () => {
  const htmlFiles = fs.readdirSync(repositoryRoot).filter((filename) => filename.endsWith(".html"));
  for (const filename of htmlFiles) {
    const source = fs.readFileSync(path.join(repositoryRoot, filename), "utf8");
    assert.doesNotMatch(
      source,
      /href\s*=\s*["']https?:\/\/(?:www\.)?pokemoncard[.]co[.]kr/i,
      filename,
    );
  }
});

test("broken representative paths resolve to the same catalog cards and preserve a valid fallback", () => {
  const { window, HTMLImageElement, runTimers } = loadBrowserRouter();
  const router = window.DigitalCardBinderImageCdn;
  const series = JSON.parse(fs.readFileSync(path.join(repositoryRoot, "data/series-legacy.json"), "utf8"));
  const cases = [
    ["XY/XY5/XY5_003.jpg", "xy5-bg_003/070"],
    ["XY/XY5/XY5_017.jpg", "xy5-bg_017/070"],
    ["XY/XY5/XY5_012.jpg", "xy5-bt_012/070"],
    ["XY/PROMO/XYpromo_190.jpg", "xyp_190"],
    ["XY/PROMO/XYpromo_189.jpg", "xyp_189"],
    ["BW/PROMO/BWpromo_015.jpg", "bwp_015/BW"],
    ["XY/CP3/CP3_018.jpg", "cp3_018/032"],
  ];
  for (const [imagePath, code] of cases) {
    const original = `https://cards.image.pokemonkorea.co.kr/data/wmimages/${imagePath}?w=512`;
    const card = series.flatMap(group => group.cards).find(card => card.code === code);
    assert.ok(card, code);
    assert.equal(router.repairSource(original), card.image);
    assert.equal(router.resolve(original), router.resolve(card.image));
    const image = new HTMLImageElement(); image.src = original;
    assert.equal(image.src, router.resolve(card.image));
    assert.equal(router.restoreOriginal(image), true);
    runTimers();
    assert.equal(router.restoreOriginal(image), true);
    runTimers();
    assert.equal(router.restoreOriginal(image), true);
    assert.equal(image.src, "/assets/card-image-unavailable.svg");
  }
});


test("MEGA promo energy sources route to stable modern archive paths", () => {
  const { window } = loadBrowserRouter();
  for (const token of ["GRA", "FIR", "WAT"]) {
    const source =
      `https://cards.image.pokemonkorea.co.kr/data/wmimages/MEGA/M-P/M-P_${token}.png`;
    const route = routeCardImage(source);
    assert.equal(route?.project, "modern");
    assert.equal(route?.relativePath, `data/wmimages/MEGA/M-P/M-P_${token}.webp`);
    assert.equal(
      window.DigitalCardBinderImageCdn.destinationFor(source),
      `https://dcb-card-images-modern-2026.pages.dev/data/wmimages/MEGA/M-P/M-P_${token}.webp`,
    );
  }
});

test("card image deployment is explicit or an automatic repair-only fill of missing images, and verifies MEGA promo energies", () => {
  const workflow = fs.readFileSync(
    path.join(repositoryRoot, ".github/workflows/deploy-card-images.yml"),
    "utf8",
  );
  assert.match(workflow, /- '[.]github\/card-image-deploy-request[.]json'/);
  // 카드 데이터 변경은 자동으로 누락 이미지만 채운다: 항상 repair_only, 그리고 내 저장소에 없는 이미지가 있을 때만 실행.
  assert.match(workflow, /^      - 'data\/\*\.json'$/m);
  assert.match(workflow, /# 카드 데이터 변경으로 자동 실행된 경우: 항상 누락 이미지만 채운다\.\s+REPAIR_ONLY=true/);
  assert.match(workflow, /needs\.prepare\.outputs\.needs_sync == 'true'/);
  assert.match(workflow, /node scripts\/check-missing-card-images\.mjs --github-output/);
  assert.match(workflow, /request_changed == 'true'/);
  for (const token of ["GRA", "FIR", "WAT"]) {
    assert.ok(
      workflow.includes(`data/wmimages/MEGA/M-P/M-P_${token}.webp`),
      `post-deploy verification is missing M-P_${token}`,
    );
  }
});


test("eight verified Korean S6H/S6K images replace existing catalog routes without breaking CDN ownership", () => {
  const replacements = [
  [
    "https://static.tcgexchange.kr/5eaa1424f187cc9a46736eb754be15f7.jpg",
    "https://static.tcgexchange.kr/485df004469b074234f8e41677d557ca.png"
  ],
  [
    "https://static.tcgexchange.kr/fa7d8a61781dad5ee9c72cd1d8d71a4c.jpg",
    "https://static.tcgexchange.kr/4416d99c2b1fe8ac33540bd8dbb1ea50.png"
  ],
  [
    "https://static.tcgexchange.kr/af37a3a90f242cf68df376be40f0c4b0.jpg",
    "https://static.tcgexchange.kr/863b283e5fefadd097461c0eebcfdea2.png"
  ],
  [
    "https://static.tcgexchange.kr/ac528a39bb48ddc09898b70aa890f065.jpg",
    "https://static.tcgexchange.kr/8be3bf72a02a8c2258c381d1bf92376e.png"
  ],
  [
    "https://static.tcgexchange.kr/93e25afd7bbcf36cc42e1d018ea9f85a.jpg",
    "https://static.tcgexchange.kr/72a2fac0dc8fd84d622b8ab58150bb15.png"
  ],
  [
    "https://dcb-card-images-legacy-2026.pages.dev/external/static.tcgexchange.kr/28a6c6a2874e2319.webp",
    "https://static.tcgexchange.kr/77e9f3ab6a3bf7f1b8db71312ee2469f.png"
  ],
  [
    "https://dcb-card-images-legacy-2026.pages.dev/external/static.tcgexchange.kr/a74fac37d56d155c.webp",
    "https://static.tcgexchange.kr/025fa0280c558bb135fa6fd031053dc0.png"
  ],
  [
    "https://dcb-card-images-legacy-2026.pages.dev/external/static.tcgexchange.kr/e6a8de7da34479cc.webp",
    "https://static.tcgexchange.kr/d287bba0edf2ba741f0a2cfa0dbfc33e.png"
  ]
];
  const browser = loadBrowserRouter();
  for (const [oldUrl, koreanUrl] of replacements) {
    const backend = routeCardImage(oldUrl);
    const actual = routeCardImage(koreanUrl);
    assert.equal(backend.project, "legacy");
    assert.equal(backend.canonicalUrl, koreanUrl);
    assert.deepEqual(backend, actual);
    const expected = "https://dcb-card-images-legacy-2026.pages.dev/" + backend.relativePath;
    assert.equal(browser.window.DigitalCardBinderImageCdn.resolve(oldUrl), expected);
    const element = new browser.HTMLImageElement();
    element.src = oldUrl;
    assert.equal(element.src, expected);
  }
});
