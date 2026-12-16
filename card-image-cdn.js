"use strict";

(function () {
  if (window.DigitalCardBinderImageCdn?.version) return;

  const CONFIG = Object.freeze({
    // Cloudflare Pages archives were fully uploaded and verified before cutover.
    active: true,
    localBase: "https://dcb-card-images-local-2026.pages.dev",
    modernBase: "https://dcb-card-images-modern-2026.pages.dev",
    legacyBase: "https://dcb-card-images-legacy-2026.pages.dev",
    previewParameter: "card-image-cdn-preview",
  });
  const OFFICIAL_HOST = "cards.image.pokemonkorea.co.kr";
  const SUPPORTED_HOSTS = new Set([
    OFFICIAL_HOST,
    "static.tcgexchange.kr",
    "tcgbox.co.kr",
    "cdn.collectory.cc",
    "k-tcgpanda.com",
    "cdn6966.templcdn.com",
  ]);
  const MODERN_ROOTS = new Set(["MEGA", "S", "SV"]);
  const IMAGE_EXTENSION = /\.(?:avif|gif|jpe?g|png|webp)$/i;
  const FALLBACK_IMAGE = "/assets/card-image-unavailable.svg";

  // Same set/card numbers already present in the existing series catalog.
  const SOURCE_IMAGE_REPAIRS = Object.freeze({
    // National #0250: same verified 112/SM-P representative and archive
    // reuse target as scripts/card-image-source-repairs.json.
    "https://cards.image.pokemonkorea.co.kr/data/wmimages/SM/SM3%2B/SM3plus_112.png": "https://static.tcgexchange.kr/74a65106315ae07bedea6003a06fcfc0.png",
    "https://dcb-card-images-legacy-2026.pages.dev/data/wmimages/SM/SM3%2B/SM3plus_112.webp": "https://static.tcgexchange.kr/74a65106315ae07bedea6003a06fcfc0.png",
    "https://cards.image.pokemonkorea.co.kr/data/wmimages/XY/XY5/XY5_003.jpg": "https://cards.image.pokemonkorea.co.kr/data/wmimages/XY/XY5/XY5_GV_003.jpg",
    "https://cards.image.pokemonkorea.co.kr/data/wmimages/XY/XY5/XY5_017.jpg": "https://cards.image.pokemonkorea.co.kr/data/wmimages/XY/XY5/XY5_GV_017.jpg",
    "https://cards.image.pokemonkorea.co.kr/data/wmimages/XY/XY5/XY5_012.jpg": "https://cards.image.pokemonkorea.co.kr/data/wmimages/XY/XY5/XY5_TS_012.jpg",
    "https://cards.image.pokemonkorea.co.kr/data/wmimages/XY/PROMO/XYpromo_190.jpg": "https://static.tcgexchange.kr/756dee0af5bdc4ce6b2a5442fb8728c7.png",
    "https://cards.image.pokemonkorea.co.kr/data/wmimages/XY/PROMO/XYpromo_189.jpg": "https://static.tcgexchange.kr/7297e828bbb5000fbf9e1b754366d1fa.png",
    "https://cards.image.pokemonkorea.co.kr/data/wmimages/BW/PROMO/BWpromo_015.jpg": "https://cards.image.pokemonkorea.co.kr/data/wmimages/BW/BW1/bw1_tooni_promo_015.jpg",
    "https://cards.image.pokemonkorea.co.kr/data/wmimages/XY/CP3/CP3_018.jpg": "https://cards.image.pokemonkorea.co.kr/data/wmimages/XY/CP3/CP3_018.png",
    "https://static.tcgexchange.kr/5eaa1424f187cc9a46736eb754be15f7.jpg": "https://static.tcgexchange.kr/485df004469b074234f8e41677d557ca.png",
    "https://static.tcgexchange.kr/fa7d8a61781dad5ee9c72cd1d8d71a4c.jpg": "https://static.tcgexchange.kr/4416d99c2b1fe8ac33540bd8dbb1ea50.png",
    "https://static.tcgexchange.kr/af37a3a90f242cf68df376be40f0c4b0.jpg": "https://static.tcgexchange.kr/863b283e5fefadd097461c0eebcfdea2.png",
    "https://static.tcgexchange.kr/ac528a39bb48ddc09898b70aa890f065.jpg": "https://static.tcgexchange.kr/8be3bf72a02a8c2258c381d1bf92376e.png",
    "https://static.tcgexchange.kr/93e25afd7bbcf36cc42e1d018ea9f85a.jpg": "https://static.tcgexchange.kr/72a2fac0dc8fd84d622b8ab58150bb15.png",
    "https://dcb-card-images-legacy-2026.pages.dev/external/static.tcgexchange.kr/28a6c6a2874e2319.webp": "https://static.tcgexchange.kr/77e9f3ab6a3bf7f1b8db71312ee2469f.png",
    "https://dcb-card-images-legacy-2026.pages.dev/external/static.tcgexchange.kr/a74fac37d56d155c.webp": "https://static.tcgexchange.kr/025fa0280c558bb135fa6fd031053dc0.png",
    "https://dcb-card-images-legacy-2026.pages.dev/external/static.tcgexchange.kr/e6a8de7da34479cc.webp": "https://static.tcgexchange.kr/d287bba0edf2ba741f0a2cfa0dbfc33e.png"
});

  function repairSource(value) {
    const original = String(value || "").trim();
    try {
      const parsed = new URL(original);
      return SOURCE_IMAGE_REPAIRS[`${parsed.protocol}//${parsed.host}${parsed.pathname}`] || original;
    } catch { return original; }
  }

  function canonicalize(value) {
    let parsed;
    try {
      parsed = new URL(repairSource(value));
    } catch {
      return null;
    }
    if (!/^https?:$/.test(parsed.protocol) || !SUPPORTED_HOSTS.has(parsed.hostname)) return null;
    if (!IMAGE_EXTENSION.test(parsed.pathname)) return null;
    return {
      parsed,
      canonicalUrl: `${parsed.protocol}//${parsed.host}${parsed.pathname}`,
    };
  }

  function fnv1a64(value) {
    let hash = 0xcbf29ce484222325n;
    const prime = 0x100000001b3n;
    for (let index = 0; index < value.length; index += 1) {
      hash ^= BigInt(value.charCodeAt(index));
      hash = BigInt.asUintN(64, hash * prime);
    }
    return hash.toString(16).padStart(16, "0");
  }

  function route(value) {
    const normalized = canonicalize(value);
    if (!normalized) return null;
    const { parsed, canonicalUrl } = normalized;

    if (parsed.hostname === OFFICIAL_HOST) {
      const match = parsed.pathname.match(
        /^\/data\/wmimages\/([^/]+)\/(.+)\.(?:avif|gif|jpe?g|png|webp)$/i,
      );
      if (!match) return null;
      const root = match[1].toUpperCase();
      return {
        project: MODERN_ROOTS.has(root) ? "modern" : "legacy",
        relativePath: parsed.pathname.replace(/^\/+/, "").replace(IMAGE_EXTENSION, ".webp"),
      };
    }

    return {
      project: "legacy",
      relativePath: `external/${parsed.hostname}/${fnv1a64(canonicalUrl)}.webp`,
    };
  }

  // 이미지 파일을 교체한 경우에만 등록한다. 서버 캐시가 7일이라 값을 바꾸면 모든 기기가 새 파일을 받는다.
  const REFRESHED_IMAGES = {
    "data/wmimages/SV/SV11B/SV11B_167.webp": "20261122",
  };

  // 공식 사이트가 2장을 한 이미지로 올린 양면 스타디움(M6 071~076)을 한 장씩 잘라 우리 저장소에서 직접 제공한다.
  const LOCAL_IMAGES = {
    "data/wmimages/MEGA/M6/M6_071.webp": "/assets/cards/M6_071.webp?v=20261123",
    "data/wmimages/MEGA/M6/M6_072.webp": "/assets/cards/M6_072.webp?v=20261123",
    "data/wmimages/MEGA/M6/M6_073.webp": "/assets/cards/M6_073.webp?v=20261123",
    "data/wmimages/MEGA/M6/M6_074.webp": "/assets/cards/M6_074.webp?v=20261123",
    "data/wmimages/MEGA/M6/M6_075.webp": "/assets/cards/M6_075.webp?v=20261123",
    "data/wmimages/MEGA/M6/M6_076.webp": "/assets/cards/M6_076.webp?v=20261123",
  };

  function destinationFor(value) {
    const target = route(value);
    if (!target) return "";
    if (LOCAL_IMAGES[target.relativePath]) return ownedLocalImage(LOCAL_IMAGES[target.relativePath]);
    const base = String(CONFIG[`${target.project}Base`] || "").replace(/\/+$/, "");
    if (!base) return FALLBACK_IMAGE;
    const revision = REFRESHED_IMAGES[target.relativePath];
    return `${base}/${target.relativePath}${revision ? `?v=${revision}` : ""}`;
  }

  const previewEnabled = new URLSearchParams(window.location.search).get(
    CONFIG.previewParameter,
  ) === "1";
  const enabled = CONFIG.active || previewEnabled;

  function ownedLocalImage(value) {
    const source = String(value || "");
    try {
      const site = window.location.href || "https://digital-card-binder.github.io/";
      const url = new URL(source, site);
      if (![new URL(site).origin, "https://digital-card-binder.github.io"].includes(url.origin)) return source;
      if (!/^\/assets\/(?:cards|packs)\/.+\.(?:webp|png|jpe?g|gif|avif|svg)$/i.test(url.pathname)) return source;
      return CONFIG.localBase + url.pathname + url.search;
    } catch { return source; }
  }

  // Confirmed mismatches, including the old official URLs and saved CDN links.
  // Keep each archive identity for wishlist matching. Retire an entry only
  // after verifying the Korean replacement against the printed set and number.
  const pendingArtwork = new Set([
    "XY/XY8/XY8_BLUE_004", // Simisage shows Chespin
    "XY/XY8/XY8_BLUE_016", // Panpour shows Simipour
  ].map(path => CONFIG.legacyBase + "/data/wmimages/" + path + ".webp"));

  // Classic slots share one placeholder, so the slot code is essential.
  const verifiedClassic = new Set([
    "clf_004", "clf_005", "clf_007", "clf_008", "clf_009", "clf_011", "clf_012", "clf_013", "clf_014", "clf_016", "clf_018", "clf_023",
    "clk_004", "clk_005", "clk_008", "clk_009", "clk_011", "clk_012", "clk_016", "clk_017", "clk_018", "clk_023", "clk_030",
    "cll_004", "cll_005", "cll_006", "cll_012", "cll_015", "cll_016", "cll_017", "cll_024",
  ]);
  function reviewedSource(code, source) {
    if (!/\/classic-korean-original-pending\.svg$/.test(source)) return source;
    const key = String(code || "").toLowerCase().replace(/\/032$/, "");
    return verifiedClassic.has(key) ? "/assets/verified-cards/" + key + ".avif" : source;
  }

  // Keep the legacy archive URL as the wishlist identity.
  const verifiedAdv = Object.freeze({
    "cdn.collectory.cc/a98f31f222de05a6.webp": "assets/verified-cards/adv1-a_001.avif",
    "cdn.collectory.cc/4b03278e306d6d65.webp": "assets/verified-cards/adv1-a_002.avif",
    "cdn.collectory.cc/aeae25fb7378eb90.webp": "assets/verified-cards/adv1-a_003.avif",
    "cdn.collectory.cc/133ef61ecc71e417.webp": "assets/verified-cards/adv1-a_004.avif",
    "cdn.collectory.cc/b9aff0953101b4da.webp": "assets/verified-cards/adv1-a_005.avif",
    "cdn.collectory.cc/9196c7fca3b079a9.webp": "assets/verified-cards/adv1-a_006.avif",
    "cdn.collectory.cc/76dae98812ef5204.webp": "assets/verified-cards/adv1-a_007.avif",
    "cdn.collectory.cc/722a298d3f25aef3.webp": "assets/verified-cards/adv1-a_013.avif",
    "cdn.collectory.cc/30db2324149244e4.webp": "assets/verified-cards/adv1-k_001.avif",
    "cdn.collectory.cc/d0a62fbad0f9b2f7.webp": "assets/verified-cards/adv1-k_002.avif",
    "cdn.collectory.cc/607acfb4f425003a.webp": "assets/verified-cards/adv1-k_003.avif",
    "cdn.collectory.cc/58554ab203a571c5.webp": "assets/verified-cards/adv1-k_004.avif",
    "cdn.collectory.cc/457415e916723c70.webp": "assets/verified-cards/adv1-k_005.avif",
    "cdn.collectory.cc/a6e2429e77fac203.webp": "assets/verified-cards/adv1-k_006.avif",
    "cdn.collectory.cc/fad3c853dd95cf06.webp": "assets/verified-cards/adv1-k_007.avif",
    "cdn.collectory.cc/37f4e867f4784931.webp": "assets/verified-cards/adv1-k_008.avif",
    "cdn.collectory.cc/cb8ec337f1bcacec.webp": "assets/verified-cards/adv1-k_009.avif",
    "cdn.collectory.cc/258102f9ff9f30ee.webp": "assets/verified-cards/adv1-k_010.avif",
    "cdn.collectory.cc/749ec7997decb04b.webp": "assets/verified-cards/adv1-k_011.avif",
    "cdn.collectory.cc/5ff37fbd9fa29b98.webp": "assets/verified-cards/adv1-k_012.avif",
    "cdn.collectory.cc/b2f56271cfaafe6d.webp": "assets/verified-cards/adv1-k_013.avif",
    "cdn.collectory.cc/69b99a12b4540242.webp": "assets/verified-cards/adv1-k_014.avif",
    "cdn.collectory.cc/e467869d3bc76b9f.webp": "assets/verified-cards/adv1-k_015.avif",
    "cdn.collectory.cc/e09a1f6acb0f6b2c.webp": "assets/verified-cards/adv1-k_016.avif",
    "cdn.collectory.cc/b202aa859e7f5e71.webp": "assets/verified-cards/adv1-k_017.avif",
    "cdn.collectory.cc/0a8b2cdceca51e46.webp": "assets/verified-cards/adv1-k_018.avif",
    "cdn.collectory.cc/1d8904bc1f1cfb43.webp": "assets/verified-cards/adv1-k_019.avif",
    "cdn.collectory.cc/3230a7f1244c14b2.webp": "assets/verified-cards/adv1-m_001.avif",
    "cdn.collectory.cc/ce544ca28b9bd59c.webp": "assets/verified-cards/adv1-m_003.avif",
    "cdn.collectory.cc/a0ae8fa99035b5dd.webp": "assets/verified-cards/adv1-m_006.avif",
    "cdn.collectory.cc/2441be45936d9e48.webp": "assets/verified-cards/adv1-m_007.avif",
    "cdn.collectory.cc/f365929b29038327.webp": "assets/verified-cards/adv1-m_008.avif",
    "cdn.collectory.cc/fda1cf14a951222a.webp": "assets/verified-cards/adv1-m_009.avif",
    "cdn.collectory.cc/ff67c311ed77a42c.webp": "assets/verified-cards/adv1-m_010.avif"
  });

  // Identical energy scans share one display URL. Preserve the original archive
  // URL for wishlist matching and leave explicitly versioned URLs untouched.
  const energyDisplayAliases = new Map([
    ["https://dcb-card-images-legacy-2026.pages.dev/external/static.tcgexchange.kr/943330a79e5e11c9.webp","https://dcb-card-images-modern-2026.pages.dev/data/wmimages/S/S10b/S10b_094.webp"],
    ["https://dcb-card-images-legacy-2026.pages.dev/external/static.tcgexchange.kr/ec695685d044ea0d.webp","https://dcb-card-images-modern-2026.pages.dev/data/wmimages/S/S10b/S10b_095.webp"],
    ["https://dcb-card-images-legacy-2026.pages.dev/external/static.tcgexchange.kr/65ff9fbb7bdb718c.webp","https://dcb-card-images-modern-2026.pages.dev/data/wmimages/S/S10b/S10b_096.webp"],
    ["https://dcb-card-images-legacy-2026.pages.dev/external/static.tcgexchange.kr/fbb32d64424dd0a1.webp","https://dcb-card-images-modern-2026.pages.dev/data/wmimages/S/S10b/S10b_097.webp"],
    ["https://dcb-card-images-legacy-2026.pages.dev/external/static.tcgexchange.kr/500a1617dc9c71d0.webp","https://dcb-card-images-modern-2026.pages.dev/data/wmimages/S/S10b/S10b_098.webp"],
    ["https://dcb-card-images-legacy-2026.pages.dev/external/static.tcgexchange.kr/d549657dcf8d21b2.webp","https://dcb-card-images-modern-2026.pages.dev/data/wmimages/S/S10b/S10b_099.webp"],
    ["https://dcb-card-images-legacy-2026.pages.dev/external/static.tcgexchange.kr/08a6959fed9b3029.webp","https://dcb-card-images-modern-2026.pages.dev/data/wmimages/S/S10b/S10b_100.webp"],
    ["https://dcb-card-images-legacy-2026.pages.dev/external/static.tcgexchange.kr/86ae69e530e778f4.webp","https://dcb-card-images-modern-2026.pages.dev/data/wmimages/S/S10b/S10b_101.webp"],
    ["https://dcb-card-images-legacy-2026.pages.dev/data/wmimages/SM/SM2+/SM2plus_073.webp","https://dcb-card-images-legacy-2026.pages.dev/data/wmimages/SM/SM2+/SM2plus_058.webp"],
    ["https://dcb-card-images-legacy-2026.pages.dev/data/wmimages/SM/SM2+/SM2plus_072.webp","https://dcb-card-images-legacy-2026.pages.dev/data/wmimages/SM/SM2+/SM2plus_059.webp"],
    ["https://dcb-card-images-legacy-2026.pages.dev/data/wmimages/SM/SM2+/SM2plus_067.webp","https://dcb-card-images-legacy-2026.pages.dev/data/wmimages/SM/SM2+/SM2plus_060.webp"],
    ["https://dcb-card-images-legacy-2026.pages.dev/data/wmimages/SM/SM2+/SM2plus_069.webp","https://dcb-card-images-legacy-2026.pages.dev/data/wmimages/SM/SM2+/SM2plus_063.webp"],
    ["https://dcb-card-images-legacy-2026.pages.dev/data/wmimages/SM/SM2+/SM2plus_070.webp","https://dcb-card-images-legacy-2026.pages.dev/data/wmimages/SM/SM2+/SM2plus_064.webp"],
    ["https://dcb-card-images-legacy-2026.pages.dev/data/wmimages/SM/SM2+/SM2plus_071.webp","https://dcb-card-images-legacy-2026.pages.dev/data/wmimages/SM/SM2+/SM2plus_065.webp"],
    ["https://dcb-card-images-legacy-2026.pages.dev/data/wmimages/SM/SM2+/SM2plus_074.webp","https://dcb-card-images-legacy-2026.pages.dev/data/wmimages/SM/SM2+/SM2plus_066.webp"],
    ["https://dcb-card-images-legacy-2026.pages.dev/external/static.tcgexchange.kr/b12931f427985282.webp","https://dcb-card-images-legacy-2026.pages.dev/data/wmimages/SM/SM3+/SM3plus_082.webp"],
    ["https://dcb-card-images-legacy-2026.pages.dev/external/static.tcgexchange.kr/f198038c72d8ac08.webp","https://dcb-card-images-legacy-2026.pages.dev/data/wmimages/SM/SM3+/SM3plus_083.webp"],
    ["https://dcb-card-images-legacy-2026.pages.dev/external/static.tcgexchange.kr/f771d978fe24372b.webp","https://dcb-card-images-legacy-2026.pages.dev/data/wmimages/SM/SM3+/SM3plus_084.webp"],
    ["https://dcb-card-images-legacy-2026.pages.dev/external/static.tcgexchange.kr/7599129c097d07e0.webp","https://dcb-card-images-legacy-2026.pages.dev/data/wmimages/SM/SM3+/SM3plus_085.webp"],
    ["https://dcb-card-images-legacy-2026.pages.dev/external/static.tcgexchange.kr/cd4d9021a15f0586.webp","https://dcb-card-images-legacy-2026.pages.dev/data/wmimages/SM/SM3+/SM3plus_086.webp"],
    ["https://dcb-card-images-legacy-2026.pages.dev/data/wmimages/SM/SM6A/SM6A_070.webp","https://dcb-card-images-legacy-2026.pages.dev/data/wmimages/SM/SM6A/SM6A_063.webp"],
    ["https://dcb-card-images-legacy-2026.pages.dev/data/wmimages/SM/SM6A/SM6A_071.webp","https://dcb-card-images-legacy-2026.pages.dev/data/wmimages/SM/SM6A/SM6A_064.webp"],
    ["https://dcb-card-images-legacy-2026.pages.dev/data/wmimages/SM/SM6A/SM6A_072.webp","https://dcb-card-images-legacy-2026.pages.dev/data/wmimages/SM/SM6A/SM6A_065.webp"],
    ["https://dcb-card-images-legacy-2026.pages.dev/data/wmimages/SM/SM6A/SM6A_073.webp","https://dcb-card-images-legacy-2026.pages.dev/data/wmimages/SM/SM6A/SM6A_066.webp"],
    ["https://dcb-card-images-legacy-2026.pages.dev/data/wmimages/SM/SM6A/SM6A_074.webp","https://dcb-card-images-legacy-2026.pages.dev/data/wmimages/SM/SM6A/SM6A_067.webp"],
    ["https://dcb-card-images-legacy-2026.pages.dev/data/wmimages/SM/SM6A/SM6A_075.webp","https://dcb-card-images-legacy-2026.pages.dev/data/wmimages/SM/SM6A/SM6A_068.webp"]
  ]);

  function displaySource(url, page = window.location.pathname) {
    const energy = energyDisplayAliases.get(url);
    if (energy) return energy;
    if (url && url.split(/[?#]/, 1)[0] === CONFIG.modernBase + "/data/wmimages/S/S-P/S-P_115.webp") {
      return "/assets/verified-cards/sp_115.avif";
    }
    if (!url || !url.startsWith(CONFIG.legacyBase + "/")) return url;
    const path = url.split(/[?#]/, 1)[0];
    if (path === CONFIG.legacyBase + "/data/wmimages/SM/SM6A/SM6A_062.webp") {
      return "/assets/verified-cards/sm6a_062.avif";
    }
    const adv = verifiedAdv[path.slice(CONFIG.legacyBase.length + "/external/".length)];
    if (adv) return "/" + adv;
    if (pendingArtwork.has(path)) return FALLBACK_IMAGE;
    // XYD energy cards have no printed collector number. The legacy index
    // assigns Fire to 019, but the Korean Fire scan is archived as 020.
    // The artist catalog already assigns the two scans by their actual types.
    if (page !== "/artists.html" && path === CONFIG.legacyBase + "/data/wmimages/XY/XYD/XYD_019.webp") {
      return CONFIG.legacyBase + "/data/wmimages/XY/XYD/XYD_020.webp";
    }
    return url;
  }

  function archiveUrl(value) {
    const source = ownedLocalImage(repairSource(value));
    // Only locally owned image destinations are allowed at runtime.
    // Keep inline/local assets (including user-generated previews) working.
    if (!source) return "";
    const destination = destinationFor(source);
    if (destination) return destination;
    if (/^(?:data:image\/|blob:)/i.test(source)) return source;
    try {
      const site = window.location.href || "https://digital-card-binder.github.io/";
      const url = new URL(source, site);
      const ownedOrigins = new Set([
        new URL(site).origin,
        "https://digital-card-binder.github.io",
        new URL(CONFIG.localBase).origin,
        new URL(CONFIG.modernBase).origin,
        new URL(CONFIG.legacyBase).origin,
      ]);
      if (/^https?:$/.test(url.protocol) && ownedOrigins.has(url.origin) &&
          !url.username && !url.password) return source;
    } catch { /* Invalid URLs must never reach the network. */ }
    return FALLBACK_IMAGE;
  }

  function resolve(value, page) {
    return displaySource(archiveUrl(value), page);
  }

  const sourceDescriptor = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, "src");
  const nativeSetAttribute = Element.prototype.setAttribute;
  const originalSources = new WeakMap();
  const archiveSources = new WeakMap();
  const fallbackAttempts = new WeakSet();
  const retryAttempts = new WeakMap();
  const retryTimers = new WeakMap();
  const RETRY_DELAYS_MS = [350, 1100];

  function clearPendingRetry(image) {
    const timer = retryTimers.get(image);
    if (timer !== undefined) window.clearTimeout(timer);
    retryTimers.delete(image);
    retryAttempts.delete(image);
  }

  // Direct CDN URLs (including stored wishlist and repaired paths) need the
  // same bounded retry policy as URLs rewritten from catalog sources.
  const archiveOrigins = [CONFIG.modernBase, CONFIG.legacyBase, CONFIG.localBase];
  function sourceFor(image, value) {
    clearPendingRetry(image);
    const original = repairSource(value);
    const identity = archiveUrl(original);
    const destination = displaySource(identity);
    if (enabled && destination === FALLBACK_IMAGE && identity !== destination) {
      archiveSources.set(image, identity);
      originalSources.delete(image);
      fallbackAttempts.delete(image);
      return FALLBACK_IMAGE;
    }
    if (enabled && destination && destination !== FALLBACK_IMAGE &&
        (destination !== original || destination.startsWith("/assets/verified-cards/") || archiveOrigins.some(base => destination.startsWith(base + "/")))) {
      originalSources.set(image, original);
      archiveSources.set(image, identity);
      fallbackAttempts.delete(image);
      return destination;
    }
    originalSources.delete(image);
    archiveSources.delete(image);
    fallbackAttempts.delete(image);
    return enabled ? destination : original;
  }

  function restoreOriginal(image) {
    if (!(image instanceof HTMLImageElement)) return false;
    const original = originalSources.get(image);
    if (!original || fallbackAttempts.has(image)) return false;
    const identity = archiveSources.get(image);
    const destination = displaySource(identity);
    if (retryTimers.has(image)) return true;
    const previousAttempts = retryAttempts.get(image) || 0;

    // A transient Cloudflare/CDN error should not permanently turn a valid
    // thumbnail into the "image preparing" SVG while a detail view works.
    // Retry our own archive with a fresh cache key before showing a fallback.
    if (destination && previousAttempts < RETRY_DELAYS_MS.length) {
      const attempt = previousAttempts + 1;
      retryAttempts.set(image, attempt);
      const retryUrl = new URL(destination, window.location.href || "https://digital-card-binder.github.io/");
      retryUrl.searchParams.set("dcb_image_retry", `${Date.now()}-${attempt}`);
      const attribute = image.getAttribute?.("src");
      const timer = window.setTimeout(() => {
        retryTimers.delete(image);
        if (image.getAttribute?.("src") !== attribute ||
            originalSources.get(image) !== original ||
            archiveSources.get(image) !== identity) return;
        // Bypass our src rewrite: this is already the canonical archive URL.
        if (sourceDescriptor?.set) {
          sourceDescriptor.set.call(image, retryUrl.href);
        } else {
          nativeSetAttribute.call(image, "src", retryUrl.href);
        }
      }, RETRY_DELAYS_MS[previousAttempts]);
      retryTimers.set(image, timer);
      return true;
    }

    fallbackAttempts.add(image);
    clearPendingRetry(image);
    // Never fall back to a third-party source at runtime.
    // Missing archive images remain on our own neutral placeholder.
    if (sourceDescriptor?.set) {
      sourceDescriptor.set.call(image, FALLBACK_IMAGE);
    } else {
      nativeSetAttribute.call(image, "src", FALLBACK_IMAGE);
    }
    originalSources.delete(image);
    // Keep the canonical identity for the wish button after a failed load.
    return true;
  }

  window.DigitalCardBinderImageCdn = Object.freeze({
    version: "2026-12-16.2",
    canonicalSource: image => archiveSources.get(image) || "",
    repairSource,
    reviewedSource,
    enabled,
    resolve,
    destinationFor,
    restoreOriginal,
  });

  if (!enabled) return;

  if (sourceDescriptor?.get && sourceDescriptor?.set && sourceDescriptor.configurable) {
    Object.defineProperty(HTMLImageElement.prototype, "src", {
      ...sourceDescriptor,
      set(value) {
        sourceDescriptor.set.call(this, sourceFor(this, value));
      },
    });
  }

  HTMLImageElement.prototype.setAttribute = function imageCdnSetAttribute(name, value) {
    const nextValue =
      String(name).toLowerCase() === "src"
        ? sourceFor(this, value)
        : value;
    return nativeSetAttribute.call(this, name, nextValue);
  };

  if (typeof document !== "undefined" && typeof document.addEventListener === "function") {
    document.addEventListener(
      "error",
      (event) => {
        if (!(event.target instanceof HTMLImageElement)) return;
        if (!restoreOriginal(event.target)) return;
        event.stopImmediatePropagation?.();
        event.stopPropagation?.();
      },
      true,
    );
  }
})();
