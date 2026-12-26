
"use strict";

(function () {
  const registry = window.CollectorCollectionRegistry;
  const catalogService = window.DigitalCardBinder?.catalog;
  const accountCore = window.DigitalCardBinder?.firebaseAccount;
  const CONFIG = window.POKEMON_DEX_FIREBASE || {};
  if (!registry || !catalogService || !accountCore) return;

  const SDK_VERSION = "12.16.0";
  const OCR_SCRIPT = "https://cdn.jsdelivr.net/npm/tesseract.js@6.0.0/dist/tesseract.min.js";
  const VISUAL_INDEX_URL = "./data/card-visual-fingerprints.json";
  const FIXED_COLLECTIONS = [
    "ar",
    "pokemon",
    "artist",
    "trainerPokemon",
    "fossil",
    "promo",
    "world",
    "artThemes",
  ];
  const MEMBERSHIP_ORDER = [
    "series",
    "ar",
    "pokemon",
    "artist",
    "people",
    "trainerPokemon",
    "fossil",
    "promo",
    "world",
    "artThemes",
    "national",
    "custom",
  ];

  const state = {
    cards: null,
    pokedex: null,
    selected: null,
    memberships: [],
    ocrWorker: null,
    ocrLoading: null,
    firebase: null,
    user: null,
    documentCache: new Map(),
    membershipCatalogs: new Map(),
    previewUrl: "",
    visualIndex: null,
    visualIndexLoading: null,
    cardByVisualKey: new Map(),
    busy: false,
    liveStream: null,
    liveScanToken: 0,
    liveConsensus: null,
    analysisToken: 0,
  };

  const els = {};
  const clean = (value) => String(value || "").trim();

  function normalizeSetCode(value) {
    return clean(value)
      .toLowerCase()
      .replace(/\s+/g, "")
      .replace(/[^a-z0-9+\-]/g, "");
  }

  function parseCardNumber(value) {
    const text = clean(value).replace(/\s+/g, "");
    const slash =
      text.match(/(?:^|[_:\-])0*(\d{1,4})\/0*(\d{1,4})(?:\D|$)/i) ||
      text.match(/^0*(\d{1,4})\/0*(\d{1,4})(?:\D|$)/i);
    if (slash) {
      return {
        numerator: String(Number(slash[1])),
        denominator: String(Number(slash[2])),
      };
    }

    const separated = text.match(/(?:_|\-)(0*\d{1,4})(?:\D|$)/i);
    if (separated) {
      return { numerator: String(Number(separated[1])), denominator: "" };
    }

    const leading = text.match(/^0*(\d{1,4})(?:\D|$)/);
    return leading
      ? { numerator: String(Number(leading[1])), denominator: "" }
      : { numerator: "", denominator: "" };
  }

  function cardFingerprint(setCode, cardNumber) {
    const set = normalizeSetCode(setCode);
    const parsed = parseCardNumber(cardNumber);
    return set && parsed.numerator ? set + "::" + parsed.numerator : "";
  }

  function scannerSetCodeFromImage(imageUrl) {
    const value = clean(imageUrl).split(/[?#]/, 1)[0];
    if (!value) return "";
    const match = value.match(
      /\/wmimages\/(?:SV|SM|S|MEGA|M|XY|BW|DP|ADV)\/([^/]+)\/([^/]+)$/i,
    );
    if (!match) return "";
    const folder = clean(match[1]);
    const filename = clean(match[2]);
    const fileSet = filename.match(/^([^_]+)_\d+/i)?.[1] || "";
    if (
      fileSet &&
      folder &&
      fileSet.toLowerCase().startsWith(folder.toLowerCase())
    ) {
      return fileSet;
    }
    return folder || fileSet;
  }

  function currentScannerCollectionId() {
    return clean(
      registry?.collectionIdForPage?.() ||
        document.body?.dataset?.catalog ||
        "",
    );
  }

  function decodeImage(value, imageBase) {
    const source = clean(value);
    if (!source) return "";
    return source.startsWith("@/") ? imageBase + source.slice(1) : source;
  }

  async function loadSearchCards() {
    if (state.cards && state.pokedex) return;
    const payload = await catalogService.pokemonSearchIndex();
    const imageBase = clean(payload?.imageBase);
    state.pokedex = (Array.isArray(payload?.pokedex) ? payload.pokedex : []).map(
      ([number, nameKo, nameEn]) => ({ number, nameKo, nameEn }),
    );

    const cards = [];
    for (const group of Array.isArray(payload?.groups) ? payload.groups : []) {
      const [setCode, title, displayName, era, rawCards] = group;
      for (const entry of Array.isArray(rawCards) ? rawCards : []) {
        const [
          rawCode,
          name,
          pokemonName,
          image,
          meta,
          cardNumberValue,
          accountIndex,
          owned,
          originalImage,
          rarity,
          illustrators,
          trainers,
        ] = entry;
        const parsed = parseCardNumber(cardNumberValue || rawCode || meta);
        cards.push({
          setCode: clean(setCode),
          setTitle: clean(displayName || title || setCode),
          era: clean(era),
          rawCode: clean(rawCode),
          name: clean(name || pokemonName || rawCode),
          pokemonName: clean(pokemonName),
          image: decodeImage(image || originalImage, imageBase),
          originalImage: decodeImage(originalImage || image, imageBase),
          meta: clean(meta),
          cardNumber: clean(cardNumberValue || rawCode || meta),
          numerator: parsed.numerator,
          denominator: parsed.denominator,
          accountIndex: Number.isInteger(accountIndex) ? accountIndex : null,
          rarity: clean(rarity),
          illustrators: clean(illustrators).split("|").map(clean).filter(Boolean),
          trainers: clean(trainers).split("|").map(clean).filter(Boolean),
          baselineOwned: owned === 1,
        });
      }
    }
    state.cards = cards;
    state.cardByVisualKey = new Map(
      cards.map((card) => [visualCardKey(card.setCode, card.rawCode), card]),
    );
  }

  function visualCardKey(setCode, rawCode) {
    return clean(setCode).toLowerCase() + "|" + clean(rawCode).toLowerCase();
  }

  async function loadVisualIndex() {
    if (state.visualIndex) return state.visualIndex;
    if (state.visualIndexLoading) return state.visualIndexLoading;

    state.visualIndexLoading = (async () => {
      const response = await fetch(VISUAL_INDEX_URL + "?v=1", { cache: "no-store" });
      if (!response.ok) throw new Error("시각 지문 인덱스를 아직 사용할 수 없습니다.");
      const payload = await response.json();
      const entries = Array.isArray(payload?.entries) ? payload.entries : [];
      const parsed = [];
      for (const entry of entries) {
        if (!Array.isArray(entry) || entry.length < 6) continue;
        const [setCode, rawCode, fullD, artD, artA, colors] = entry;
        const card = state.cardByVisualKey.get(visualCardKey(setCode, rawCode));
        if (!card) continue;
        try {
          parsed.push({
            card,
            fullD: BigInt("0x" + fullD),
            artD: BigInt("0x" + artD),
            artA: BigInt("0x" + artA),
            colors: clean(colors),
          });
        } catch {
          // Ignore malformed generated entries without breaking the scanner.
        }
      }
      if (!parsed.length) throw new Error("시각 지문 인덱스가 비어 있습니다.");
      state.visualIndex = parsed;
      return parsed;
    })();

    try {
      return await state.visualIndexLoading;
    } finally {
      state.visualIndexLoading = null;
    }
  }

  function cropCanvas(source, crop, width = 252, height = 352) {
    const sourceWidth = source.width || source.naturalWidth;
    const sourceHeight = source.height || source.naturalHeight;
    const sx = Math.max(0, Math.round(sourceWidth * crop.x));
    const sy = Math.max(0, Math.round(sourceHeight * crop.y));
    const sw = Math.max(1, Math.round(sourceWidth * crop.width));
    const sh = Math.max(1, Math.round(sourceHeight * crop.height));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";
    context.drawImage(source, sx, sy, sw, sh, 0, 0, width, height);
    return canvas;
  }

  function sourceCanvas(source, maxWidth = 1200) {
    const sourceWidth = source.width || source.naturalWidth;
    const sourceHeight = source.height || source.naturalHeight;
    const scale = Math.min(1, maxWidth / Math.max(1, sourceWidth));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(sourceWidth * scale));
    canvas.height = Math.max(1, Math.round(sourceHeight * scale));
    const context = canvas.getContext("2d", { willReadFrequently: true });
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";
    context.drawImage(source, 0, 0, canvas.width, canvas.height);
    return canvas;
  }

  function fitLinear(points, independent, dependent) {
    if (!Array.isArray(points) || points.length < 8) return null;
    let active = points.slice();
    let result = null;
    for (let pass = 0; pass < 3; pass += 1) {
      let sx = 0;
      let sy = 0;
      let sxx = 0;
      let sxy = 0;
      for (const point of active) {
        const x = point[independent];
        const y = point[dependent];
        sx += x;
        sy += y;
        sxx += x * x;
        sxy += x * y;
      }
      const count = active.length;
      const denominator = count * sxx - sx * sx;
      if (Math.abs(denominator) < 1e-6) return null;
      const slope = (count * sxy - sx * sy) / denominator;
      const intercept = (sy - slope * sx) / count;
      result = { slope, intercept };
      const residuals = active
        .map((point) => Math.abs(point[dependent] - (slope * point[independent] + intercept)))
        .sort((a, b) => a - b);
      const median = residuals[Math.floor(residuals.length / 2)] || 0;
      const limit = Math.max(2.2, median * 2.8);
      const filtered = active.filter(
        (point) =>
          Math.abs(point[dependent] - (slope * point[independent] + intercept)) <= limit,
      );
      if (filtered.length < Math.max(8, active.length * 0.55) || filtered.length === active.length) {
        break;
      }
      active = filtered;
    }
    return result;
  }

  function lineIntersection(vertical, horizontal) {
    if (!vertical || !horizontal) return null;
    const denominator = 1 - vertical.slope * horizontal.slope;
    if (Math.abs(denominator) < 1e-5) return null;
    const x =
      (vertical.slope * horizontal.intercept + vertical.intercept) /
      denominator;
    const y = horizontal.slope * x + horizontal.intercept;
    return { x, y };
  }

  function pointDistance(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y);
  }

  function polygonArea(points) {
    let area = 0;
    for (let index = 0; index < points.length; index += 1) {
      const current = points[index];
      const next = points[(index + 1) % points.length];
      area += current.x * next.y - next.x * current.y;
    }
    return Math.abs(area) / 2;
  }

  function detectCardQuad(source) {
    const working = sourceCanvas(source, 420);
    const width = working.width;
    const height = working.height;
    if (width < 80 || height < 110) return null;

    const context = working.getContext("2d", { willReadFrequently: true });
    const pixels = context.getImageData(0, 0, width, height).data;
    const gray = new Float32Array(width * height);
    for (let index = 0, pixel = 0; index < pixels.length; index += 4, pixel += 1) {
      gray[pixel] =
        pixels[index] * 0.299 +
        pixels[index + 1] * 0.587 +
        pixels[index + 2] * 0.114;
    }

    const valueAt = (x, y) =>
      gray[Math.max(0, Math.min(height - 1, y)) * width + Math.max(0, Math.min(width - 1, x))];

    const leftPoints = [];
    const rightPoints = [];
    const topPoints = [];
    const bottomPoints = [];
    const yStart = Math.round(height * 0.12);
    const yEnd = Math.round(height * 0.88);
    const xStart = Math.round(width * 0.12);
    const xEnd = Math.round(width * 0.88);

    for (let y = yStart; y <= yEnd; y += 3) {
      let leftBest = { score: 0, x: 0 };
      let rightBest = { score: 0, x: 0 };
      for (let x = Math.round(width * 0.025); x <= Math.round(width * 0.48); x += 1) {
        const score = Math.abs(valueAt(x + 2, y) - valueAt(x - 2, y));
        if (score > leftBest.score) leftBest = { score, x };
      }
      for (let x = Math.round(width * 0.52); x <= Math.round(width * 0.975); x += 1) {
        const score = Math.abs(valueAt(x + 2, y) - valueAt(x - 2, y));
        if (score > rightBest.score) rightBest = { score, x };
      }
      if (leftBest.score >= 13) leftPoints.push({ x: leftBest.x, y });
      if (rightBest.score >= 13) rightPoints.push({ x: rightBest.x, y });
    }

    for (let x = xStart; x <= xEnd; x += 3) {
      let topBest = { score: 0, y: 0 };
      let bottomBest = { score: 0, y: 0 };
      for (let y = Math.round(height * 0.025); y <= Math.round(height * 0.43); y += 1) {
        const score = Math.abs(valueAt(x, y + 2) - valueAt(x, y - 2));
        if (score > topBest.score) topBest = { score, y };
      }
      for (let y = Math.round(height * 0.57); y <= Math.round(height * 0.975); y += 1) {
        const score = Math.abs(valueAt(x, y + 2) - valueAt(x, y - 2));
        if (score > bottomBest.score) bottomBest = { score, y };
      }
      if (topBest.score >= 13) topPoints.push({ x, y: topBest.y });
      if (bottomBest.score >= 13) bottomPoints.push({ x, y: bottomBest.y });
    }

    const left = fitLinear(leftPoints, "y", "x");
    const right = fitLinear(rightPoints, "y", "x");
    const top = fitLinear(topPoints, "x", "y");
    const bottom = fitLinear(bottomPoints, "x", "y");
    const tl = lineIntersection(left, top);
    const tr = lineIntersection(right, top);
    const br = lineIntersection(right, bottom);
    const bl = lineIntersection(left, bottom);
    if (![tl, tr, br, bl].every(Boolean)) return null;

    const points = [tl, tr, br, bl];
    const margin = Math.max(width, height) * 0.06;
    if (
      points.some(
        (point) =>
          point.x < -margin ||
          point.y < -margin ||
          point.x > width + margin ||
          point.y > height + margin,
      )
    ) {
      return null;
    }

    const averageWidth = (pointDistance(tl, tr) + pointDistance(bl, br)) / 2;
    const averageHeight = (pointDistance(tl, bl) + pointDistance(tr, br)) / 2;
    const ratio = averageWidth / Math.max(1, averageHeight);
    const area = polygonArea(points);
    if (
      area < width * height * 0.20 ||
      averageWidth < width * 0.32 ||
      averageHeight < height * 0.38 ||
      ratio < 0.46 ||
      ratio > 0.98
    ) {
      return null;
    }

    const scaleX = (source.width || source.naturalWidth) / width;
    const scaleY = (source.height || source.naturalHeight) / height;
    return points.map((point) => ({
      x: point.x * scaleX,
      y: point.y * scaleY,
    }));
  }

  function solveLinearSystem(matrix, vector) {
    const size = vector.length;
    const augmented = matrix.map((row, index) => row.concat(vector[index]));
    for (let col = 0; col < size; col += 1) {
      let pivot = col;
      for (let row = col + 1; row < size; row += 1) {
        if (Math.abs(augmented[row][col]) > Math.abs(augmented[pivot][col])) pivot = row;
      }
      if (Math.abs(augmented[pivot][col]) < 1e-9) return null;
      [augmented[col], augmented[pivot]] = [augmented[pivot], augmented[col]];
      const divisor = augmented[col][col];
      for (let index = col; index <= size; index += 1) augmented[col][index] /= divisor;
      for (let row = 0; row < size; row += 1) {
        if (row === col) continue;
        const factor = augmented[row][col];
        if (!factor) continue;
        for (let index = col; index <= size; index += 1) {
          augmented[row][index] -= factor * augmented[col][index];
        }
      }
    }
    return augmented.map((row) => row[size]);
  }

  function homographyForQuad(quad) {
    const destinations = [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ];
    const matrix = [];
    const vector = [];
    destinations.forEach(([u, v], index) => {
      const { x, y } = quad[index];
      matrix.push([u, v, 1, 0, 0, 0, -u * x, -v * x]);
      vector.push(x);
      matrix.push([0, 0, 0, u, v, 1, -u * y, -v * y]);
      vector.push(y);
    });
    return solveLinearSystem(matrix, vector);
  }

  function warpCardPerspective(source, quad, width = 504, height = 704) {
    const working = sourceCanvas(source, 1200);
    const scaleX = working.width / (source.width || source.naturalWidth);
    const scaleY = working.height / (source.height || source.naturalHeight);
    const scaledQuad = quad.map((point) => ({
      x: point.x * scaleX,
      y: point.y * scaleY,
    }));
    const coefficients = homographyForQuad(scaledQuad);
    if (!coefficients) return cropCanvas(working, { x: 0, y: 0, width: 1, height: 1 }, width, height);

    const sourceContext = working.getContext("2d", { willReadFrequently: true });
    const sourcePixels = sourceContext.getImageData(0, 0, working.width, working.height).data;
    const output = document.createElement("canvas");
    output.width = width;
    output.height = height;
    const outputContext = output.getContext("2d", { willReadFrequently: true });
    const outputImage = outputContext.createImageData(width, height);
    const [a, b, c, d, e, f, g, h] = coefficients;

    for (let y = 0; y < height; y += 1) {
      const v = y / Math.max(1, height - 1);
      for (let x = 0; x < width; x += 1) {
        const u = x / Math.max(1, width - 1);
        const denominator = g * u + h * v + 1;
        const sourceX = Math.max(
          0,
          Math.min(working.width - 1, Math.round((a * u + b * v + c) / denominator)),
        );
        const sourceY = Math.max(
          0,
          Math.min(working.height - 1, Math.round((d * u + e * v + f) / denominator)),
        );
        const sourceIndex = (sourceY * working.width + sourceX) * 4;
        const outputIndex = (y * width + x) * 4;
        outputImage.data[outputIndex] = sourcePixels[sourceIndex];
        outputImage.data[outputIndex + 1] = sourcePixels[sourceIndex + 1];
        outputImage.data[outputIndex + 2] = sourcePixels[sourceIndex + 2];
        outputImage.data[outputIndex + 3] = 255;
      }
    }
    outputContext.putImageData(outputImage, 0, 0);
    return output;
  }

  function isNearCardAspectRatio(source, tolerance = 0.12) {
    const width = source.width || source.naturalWidth;
    const height = source.height || source.naturalHeight;
    if (!width || !height) return false;
    const ratio = width / height;
    const cardRatio = 63 / 88;
    return Math.abs(ratio - cardRatio) / cardRatio <= tolerance;
  }

  function cardAspectCropCanvas(source, width = 504, height = 704) {
    const sourceWidth = source.width || source.naturalWidth;
    const sourceHeight = source.height || source.naturalHeight;
    const targetRatio = 63 / 88;
    const sourceRatio = sourceWidth / Math.max(1, sourceHeight);
    let x = 0;
    let y = 0;
    let cropWidth = 1;
    let cropHeight = 1;

    if (sourceRatio > targetRatio) {
      cropWidth = targetRatio / sourceRatio;
      x = (1 - cropWidth) / 2;
    } else if (sourceRatio < targetRatio) {
      cropHeight = sourceRatio / targetRatio;
      y = (1 - cropHeight) / 2;
    }

    return cropCanvas(
      source,
      { x, y, width: cropWidth, height: cropHeight },
      width,
      height,
    );
  }

  function prepareCardVariants(source, options = {}) {
    const variants = [];
    const whole = cropCanvas(
      source,
      { x: 0, y: 0, width: 1, height: 1 },
      504,
      704,
    );
    variants.push({
      label: "whole",
      canvas: whole,
      corrected: false,
      description: "원본 전체",
    });

    if (!isNearCardAspectRatio(source, 0.025)) {
      variants.push({
        label: "center",
        canvas: cardAspectCropCanvas(source),
        corrected: false,
        description: "카드 비율 중앙 영역",
      });
    }

    const quad = detectCardQuad(source);
    if (quad) {
      variants.push({
        label: "perspective",
        canvas: warpCardPerspective(source, quad),
        corrected: true,
        description: "테두리 원근보정",
      });
    }

    return {
      variants,
      preferredLabel:
        options.preferWholeIfCardRatio && isNearCardAspectRatio(source)
          ? "whole"
          : quad
            ? "perspective"
            : "whole",
    };
  }

  function normalizeCardCanvas(source, options = {}) {
    const prepared = prepareCardVariants(source, options);
    const preferred =
      prepared.variants.find((variant) => variant.label === prepared.preferredLabel) ||
      prepared.variants[0];
    return {
      canvas: preferred.canvas,
      corrected: Boolean(preferred.corrected),
      preservedWholeCard: preferred.label === "whole",
    };
  }

  async function preparedCardVariantsFromFile(file, options = {}) {
    const image = await imageBitmapFromFile(file);
    try {
      return prepareCardVariants(image, options);
    } finally {
      if (typeof image.close === "function") image.close();
    }
  }

  async function normalizedCanvasFromFile(file, options = {}) {
    const prepared = await preparedCardVariantsFromFile(file, options);
    const preferred =
      prepared.variants.find((variant) => variant.label === prepared.preferredLabel) ||
      prepared.variants[0];
    return {
      canvas: preferred.canvas,
      corrected: Boolean(preferred.corrected),
      preservedWholeCard: preferred.label === "whole",
    };
  }

  function regionPixels(canvas, region, width, height) {
    const sample = document.createElement("canvas");
    sample.width = width;
    sample.height = height;
    const context = sample.getContext("2d", { willReadFrequently: true });
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";
    context.drawImage(
      canvas,
      Math.round(canvas.width * region.x),
      Math.round(canvas.height * region.y),
      Math.max(1, Math.round(canvas.width * region.width)),
      Math.max(1, Math.round(canvas.height * region.height)),
      0,
      0,
      width,
      height,
    );
    return context.getImageData(0, 0, width, height).data;
  }

  function luminance(red, green, blue) {
    return red * 0.299 + green * 0.587 + blue * 0.114;
  }

  function differenceHash(canvas, region) {
    const pixels = regionPixels(canvas, region, 9, 8);
    let value = 0n;
    let bit = 0n;
    for (let row = 0; row < 8; row += 1) {
      for (let col = 0; col < 8; col += 1) {
        const leftIndex = (row * 9 + col) * 4;
        const rightIndex = (row * 9 + col + 1) * 4;
        const left = luminance(
          pixels[leftIndex],
          pixels[leftIndex + 1],
          pixels[leftIndex + 2],
        );
        const right = luminance(
          pixels[rightIndex],
          pixels[rightIndex + 1],
          pixels[rightIndex + 2],
        );
        if (left > right) value |= 1n << bit;
        bit += 1n;
      }
    }
    return value;
  }

  function averageHash(canvas, region) {
    const pixels = regionPixels(canvas, region, 8, 8);
    const values = [];
    let total = 0;
    for (let index = 0; index < pixels.length; index += 4) {
      const value = luminance(pixels[index], pixels[index + 1], pixels[index + 2]);
      values.push(value);
      total += value;
    }
    const average = total / Math.max(1, values.length);
    let hash = 0n;
    values.forEach((value, index) => {
      if (value >= average) hash |= 1n << BigInt(index);
    });
    return hash;
  }

  function colorGrid(canvas, region) {
    const pixels = regionPixels(canvas, region, 4, 4);
    let output = "";
    for (let index = 0; index < pixels.length; index += 4) {
      output += Math.round(pixels[index] / 17).toString(16);
      output += Math.round(pixels[index + 1] / 17).toString(16);
      output += Math.round(pixels[index + 2] / 17).toString(16);
    }
    return output;
  }

  function visualSignature(canvas) {
    const fullRegion = { x: 0.03, y: 0.03, width: 0.94, height: 0.94 };
    const artRegion = { x: 0.07, y: 0.08, width: 0.86, height: 0.43 };
    return {
      fullD: differenceHash(canvas, fullRegion),
      artD: differenceHash(canvas, artRegion),
      artA: averageHash(canvas, artRegion),
      colors: colorGrid(canvas, artRegion),
    };
  }

  function visualSignaturesFromCanvas(image) {
    const crops = [
      { x: 0.00, y: 0.00, width: 1.00, height: 1.00 },
      { x: 0.02, y: 0.02, width: 0.96, height: 0.96 },
      { x: 0.04, y: 0.02, width: 0.92, height: 0.96 },
      { x: 0.02, y: 0.04, width: 0.96, height: 0.92 },
      { x: 0.06, y: 0.04, width: 0.88, height: 0.92 },
    ];
    return crops.map((crop) => visualSignature(cropCanvas(image, crop)));
  }

  function visualSignatureGroups(source) {
    const variants = Array.isArray(source) ? source : [{ label: "single", canvas: source }];
    return variants
      .filter((variant) => variant?.canvas)
      .map((variant) => ({
        label: clean(variant.label) || "single",
        signatures: visualSignaturesFromCanvas(variant.canvas),
      }));
  }

  function hammingDistance(left, right) {
    let value = left ^ right;
    let count = 0;
    while (value) {
      value &= value - 1n;
      count += 1;
    }
    return count;
  }

  function colorGridDistance(left, right) {
    if (!left || !right || left.length !== right.length) return 1;
    let distance = 0;
    for (let index = 0; index < left.length; index += 1) {
      const a = parseInt(left[index], 16);
      const b = parseInt(right[index], 16);
      if (!Number.isFinite(a) || !Number.isFinite(b)) continue;
      distance += Math.abs(a - b);
    }
    return distance / (left.length * 15);
  }

  function visualDistance(query, reference) {
    return (
      hammingDistance(query.fullD, reference.fullD) * 0.22 +
      hammingDistance(query.artD, reference.artD) * 0.36 +
      hammingDistance(query.artA, reference.artA) * 0.27 +
      colorGridDistance(query.colors, reference.colors) * 64 * 0.15
    );
  }

  async function findVisualCandidates(source) {
    await loadSearchCards();
    const [index, groups] = await Promise.all([
      loadVisualIndex(),
      Promise.resolve(visualSignatureGroups(source)),
    ]);
    const ranked = [];

    for (let position = 0; position < index.length; position += 1) {
      const reference = index[position];
      let best = Number.POSITIVE_INFINITY;
      let bestVariant = groups[0]?.label || "single";

      for (const group of groups) {
        for (const signature of group.signatures) {
          const distance = visualDistance(signature, reference);
          if (distance < best) {
            best = distance;
            bestVariant = group.label;
          }
        }
      }

      ranked.push({
        card: reference.card,
        distance: best,
        variantLabel: bestVariant,
      });
      if (position > 0 && position % 3500 === 0) {
        await new Promise((resolve) => requestAnimationFrame(resolve));
      }
    }

    ranked.sort((left, right) => left.distance - right.distance);
    return ranked.slice(0, 12);
  }

  function mergeScanCandidates(visualMatches, ocrCards, liveConsensus = null) {
    const combined = new Map();

    (visualMatches || []).forEach((match, index) => {
      const key = visualCardKey(match.card.setCode, match.card.rawCode);
      combined.set(key, {
        card: match.card,
        distance: match.distance,
        visualRank: index + 1,
        variantLabel: match.variantLabel || "",
      });
    });

    (ocrCards || []).forEach((card, index) => {
      const key = visualCardKey(card.setCode, card.rawCode);
      const current = combined.get(key) || {
        card,
        distance: null,
        visualRank: null,
      };
      current.ocrRank = index + 1;
      combined.set(key, current);
    });

    const ranked = [...combined.entries()]
      .map(([key, entry]) => {
        const card = entry.card;
        let score = Number.isFinite(entry.distance) ? entry.distance : 52;
        if (Number.isFinite(card.scanOcrScore)) {
          score -= Math.min(24, card.scanOcrScore / 20);
        }
        if (card.scanExactIdentifier) score -= 30;
        if (card.scanNameExact) score -= 7;
        if (liveConsensus?.key === key) {
          score -= Math.min(20, (liveConsensus.count || 0) * 5 + (liveConsensus.avgGap || 0));
        }
        return { key, ...entry, score };
      })
      .sort((left, right) => left.score - right.score)
      .slice(0, 8);

    return ranked.map((match) => {
      match.card.scanVisualRank = match.visualRank;
      match.card.scanVisualDistance = match.distance;
      match.card.scanVisualVariant = match.variantLabel || "";
      match.card.scanCombinedScore = match.score;
      match.card.scanLiveConsensus =
        liveConsensus?.key === match.key ? Number(liveConsensus.count) || 0 : 0;
      return match.card;
    });
  }

  function autoMatchDecision(candidates) {
    if (!candidates?.length) return null;
    const exact = candidates.filter((card) => card.scanExactIdentifier);
    if (exact.length === 1) {
      return { card: exact[0], reason: "세트코드와 카드번호가 일치했습니다." };
    }

    const top = candidates[0];
    const second = candidates[1];
    const gap = second
      ? (Number(second.scanCombinedScore) || 0) - (Number(top.scanCombinedScore) || 0)
      : Number.POSITIVE_INFINITY;
    const distance = Number(top.scanVisualDistance);

    if (
      Number(top.scanOcrScore) >= 300 &&
      Number(top.scanVisualRank) <= 3 &&
      gap >= 3.5
    ) {
      return { card: top, reason: "문자와 이미지가 같은 카드를 가리킵니다." };
    }

    if (
      top.scanNameExact &&
      Number(top.scanVisualRank) === 1 &&
      Number.isFinite(distance) &&
      distance <= 12 &&
      gap >= 4
    ) {
      return { card: top, reason: "카드명과 이미지가 함께 일치했습니다." };
    }

    if (
      Number(top.scanLiveConsensus) >= 3 &&
      Number(top.scanVisualRank) === 1 &&
      Number.isFinite(distance) &&
      distance <= 14 &&
      gap >= 3
    ) {
      return { card: top, reason: "카메라 연속 프레임에서 같은 카드로 확인됐습니다." };
    }

    if (
      Number(top.scanLiveConsensus) >= 2 &&
      Number(top.scanOcrScore) >= 180 &&
      Number(top.scanVisualRank) <= 2 &&
      gap >= 3
    ) {
      return { card: top, reason: "연속 프레임과 문자 인식 결과가 일치했습니다." };
    }

    if (
      Number(top.scanVisualRank) === 1 &&
      Number.isFinite(distance) &&
      distance <= 7.5 &&
      gap >= 6
    ) {
      return { card: top, reason: "이미지 특징이 다른 후보와 충분히 구분됩니다." };
    }

    return null;
  }

  function visibleScanCandidates(candidates) {
    if (!candidates?.length) return [];
    if (candidates.length <= 3) return candidates;
    const top = Number(candidates[0]?.scanCombinedScore) || 0;
    const second = Number(candidates[1]?.scanCombinedScore) || top;
    return candidates.slice(0, second - top >= 5 ? 3 : 5);
  }

  function cameraSvg() {
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7.5h3l1.3-2h7.4l1.3 2h3a2 2 0 0 1 2 2v8.5a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9.5a2 2 0 0 1 2-2Z"></path><circle cx="12" cy="13" r="4"></circle></svg>';
  }

  function buildUi() {
    if (document.querySelector("#card-scan-fab")) return;

    const fab = document.createElement("button");
    fab.id = "card-scan-fab";
    fab.className = "card-scan-fab";
    fab.type = "button";
    fab.setAttribute("aria-label", "카드 스캔");
    fab.innerHTML = cameraSvg() + "<span>스캔</span>";
    document.body.append(fab);

    const dialog = document.createElement("dialog");
    dialog.id = "card-scan-sheet";
    dialog.className = "card-scan-sheet";
    dialog.innerHTML =
      '<div class="card-scan-shell">' +
        '<div class="card-scan-head">' +
          '<div><strong>카드 스캔</strong><span>사진으로 카드를 찾고 도감별로 선택 등록</span></div>' +
          '<button class="card-scan-close" type="button" aria-label="닫기">×</button>' +
        '</div>' +
        '<div class="card-scan-body">' +
          '<div class="card-scan-start">' +
            '<input id="card-scan-camera-input" type="file" accept="image/*" capture="environment" hidden>' +
            '<input id="card-scan-file-input" type="file" accept="image/*" hidden>' +
            '<div id="card-scan-live" class="card-scan-live" hidden>' +
              '<video id="card-scan-live-video" autoplay playsinline muted></video>' +
              '<div class="card-scan-live-frame" aria-hidden="true"></div>' +
              '<div class="card-scan-live-copy"><strong>카드를 틀 안에 맞춰주세요</strong><span id="card-scan-live-status">카드 형태를 확인하고 있습니다.</span></div>' +
              '<button id="card-scan-live-close" class="card-scan-live-close" type="button">카메라 닫기</button>' +
            '</div>' +
            '<button id="card-scan-camera" class="card-scan-camera" type="button">' + cameraSvg() + '<span>카드 촬영</span></button>' +
            '<button id="card-scan-file" class="card-scan-secondary" type="button">앨범에서 선택</button>' +
            '<p class="card-scan-help">지원되는 기기에서는 연속 프레임을 비교하고, 카드 테두리를 자동 보정한 뒤 카드명·번호와 이미지를 함께 확인합니다.</p>' +
            '<div class="card-scan-manual">' +
              '<input id="card-scan-set" type="text" autocomplete="off" placeholder="세트코드 예: sv2a">' +
              '<input id="card-scan-number" type="text" autocomplete="off" placeholder="카드번호 예: 142/165">' +
              '<input id="card-scan-name" type="search" autocomplete="off" placeholder="카드명 예: 피카츄 (인식 실패 시)">' +
              '<button id="card-scan-manual-search" class="card-scan-secondary" type="button">직접 검색</button>' +
            '</div>' +
          '</div>' +
          '<div id="card-scan-preview" class="card-scan-preview" hidden>' +
            '<img id="card-scan-preview-image" alt="촬영한 카드">' +
            '<div class="card-scan-preview-copy"><strong id="card-scan-preview-title">카드 분석 중</strong><span id="card-scan-preview-meta"></span><small id="card-scan-ocr-text"></small></div>' +
          '</div>' +
          '<div id="card-scan-status" class="card-scan-status" role="status"></div>' +
          '<div class="card-scan-progress" role="progressbar" aria-label="카드 인식 진행률" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><span id="card-scan-progress-bar"></span></div>' +
          '<section id="card-scan-candidate-section" class="card-scan-section" hidden>' +
            '<div class="card-scan-section-head"><strong>인식 후보</strong><span id="card-scan-candidate-count"></span></div>' +
            '<div id="card-scan-candidates" class="card-scan-candidates"></div>' +
          '</section>' +
          '<section id="card-scan-membership-section" class="card-scan-section" hidden>' +
            '<div class="card-scan-section-head"><strong>어느 도감에 기록할까요?</strong><span>선택한 도감만 변경</span></div>' +
            '<div id="card-scan-memberships" class="card-scan-memberships"></div>' +
            '<div class="card-scan-membership-actions"><span id="card-scan-selection-count">0개 선택</span><button id="card-scan-select-all" type="button">전체 선택</button></div>' +
            '<div class="card-scan-save-row">' +
              '<button id="card-scan-next" class="card-scan-next" type="button">다음 카드</button>' +
              '<button id="card-scan-save" class="card-scan-save" type="button" disabled>도감을 선택해 주세요</button>' +
            '</div>' +
            '<p class="card-scan-privacy">촬영 이미지는 현재 기기에서 시각 지문과 문자만 계산합니다. 사진 원본 자체는 도감에 업로드하지 않습니다.</p>' +
          '</section>' +
        '</div>' +
      '</div>';
    document.body.append(dialog);

    Object.assign(els, {
      fab,
      dialog,
      close: dialog.querySelector(".card-scan-close"),
      cameraInput: dialog.querySelector("#card-scan-camera-input"),
      fileInput: dialog.querySelector("#card-scan-file-input"),
      camera: dialog.querySelector("#card-scan-camera"),
      file: dialog.querySelector("#card-scan-file"),
      live: dialog.querySelector("#card-scan-live"),
      liveVideo: dialog.querySelector("#card-scan-live-video"),
      liveStatus: dialog.querySelector("#card-scan-live-status"),
      liveClose: dialog.querySelector("#card-scan-live-close"),
      manualSet: dialog.querySelector("#card-scan-set"),
      manualNumber: dialog.querySelector("#card-scan-number"),
      manualName: dialog.querySelector("#card-scan-name"),
      manualSearch: dialog.querySelector("#card-scan-manual-search"),
      preview: dialog.querySelector("#card-scan-preview"),
      previewImage: dialog.querySelector("#card-scan-preview-image"),
      previewTitle: dialog.querySelector("#card-scan-preview-title"),
      previewMeta: dialog.querySelector("#card-scan-preview-meta"),
      ocrText: dialog.querySelector("#card-scan-ocr-text"),
      status: dialog.querySelector("#card-scan-status"),
      progress: dialog.querySelector("#card-scan-progress-bar"),
      candidateSection: dialog.querySelector("#card-scan-candidate-section"),
      candidateCount: dialog.querySelector("#card-scan-candidate-count"),
      candidates: dialog.querySelector("#card-scan-candidates"),
      membershipSection: dialog.querySelector("#card-scan-membership-section"),
      memberships: dialog.querySelector("#card-scan-memberships"),
      selectionCount: dialog.querySelector("#card-scan-selection-count"),
      selectAll: dialog.querySelector("#card-scan-select-all"),
      save: dialog.querySelector("#card-scan-save"),
      next: dialog.querySelector("#card-scan-next"),
    });

    fab.addEventListener("click", openScanner);
    els.close.addEventListener("click", closeScanner);
    els.dialog.addEventListener("click", (event) => {
      if (event.target === els.dialog) closeScanner();
    });
    // Also handle Escape/browser dialog dismissal, not just the close button.
    els.dialog.addEventListener("close", () => {
      state.analysisToken += 1;
      stopLiveCamera();
      setBusy(false);
    });
    els.camera.addEventListener("click", () => {
      void openLiveCamera().catch((error) => {
        console.warn("실시간 카메라를 사용할 수 없어 기본 촬영으로 전환합니다.", error);
        els.cameraInput.click();
      });
    });
    els.liveClose.addEventListener("click", () => stopLiveCamera());
    els.file.addEventListener("click", () => els.fileInput.click());
    els.cameraInput.addEventListener("change", onPhotoSelected);
    els.fileInput.addEventListener("change", onPhotoSelected);
    els.manualSearch.addEventListener("click", manualSearch);
    els.selectAll.addEventListener("click", selectAllMissing);
    els.save.addEventListener("click", saveSelectedMemberships);
    els.next.addEventListener("click", () => {
      const nextInput = state.lastInputMode === "album" ? els.fileInput : els.cameraInput;
      resetScanner();
      window.setTimeout(() => nextInput.click(), 60);
    });
  }

  function openScanner() {
    window.DcbAnalytics?.track("scanner_open");
    resetScanner();
    if (typeof els.dialog.showModal === "function") els.dialog.showModal();
    else els.dialog.setAttribute("open", "");
    void loadSearchCards().catch((error) => {
      console.error(error);
      setStatus("카드 DB를 불러오지 못했습니다.", "error");
    });
  }

  function closeScanner() {
    state.analysisToken += 1;
    stopLiveCamera();
    if (typeof els.dialog.close === "function") els.dialog.close();
    else els.dialog.removeAttribute("open");
  }

  function waitFor(ms) {
    return new Promise((resolve) => window.setTimeout(resolve, ms));
  }

  function stopLiveCamera(clearConsensus = true) {
    state.liveScanToken += 1;
    if (state.liveStream) {
      state.liveStream.getTracks().forEach((track) => track.stop());
      state.liveStream = null;
    }
    if (els.liveVideo) els.liveVideo.srcObject = null;
    if (els.live) els.live.hidden = true;
    if (clearConsensus) state.liveConsensus = null;
  }

  async function videoFrameFile(video, index) {
    const sourceWidth = video.videoWidth || 1280;
    const sourceHeight = video.videoHeight || 1920;
    const scale = Math.min(1, 1100 / Math.max(1, sourceWidth));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(sourceWidth * scale));
    canvas.height = Math.max(1, Math.round(sourceHeight * scale));
    const context = canvas.getContext("2d", { willReadFrequently: true });
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.92));
    if (!blob) throw new Error("카메라 프레임을 읽지 못했습니다.");
    return new File([blob], "card-live-" + index + ".jpg", { type: "image/jpeg" });
  }

  async function runLiveConsensus(token) {
    const votes = new Map();
    let lastFile = null;
    await loadSearchCards();
    await loadVisualIndex();

    for (let index = 0; index < 3; index += 1) {
      await waitFor(index === 0 ? 700 : 420);
      if (token !== state.liveScanToken || !state.liveStream) return;
      lastFile = await videoFrameFile(els.liveVideo, index + 1);
      const prepared = await preparedCardVariantsFromFile(lastFile);
      const matches = await findVisualCandidates(prepared.variants);
      const top = matches[0];
      const second = matches[1];
      if (top) {
        const key = visualCardKey(top.card.setCode, top.card.rawCode);
        const vote = votes.get(key) || {
          key,
          card: top.card,
          count: 0,
          totalDistance: 0,
          totalGap: 0,
        };
        vote.count += 1;
        vote.totalDistance += top.distance;
        vote.totalGap += second ? Math.max(0, second.distance - top.distance) : 8;
        votes.set(key, vote);
      }
      if (els.liveStatus) {
        els.liveStatus.textContent = "연속 인식 " + (index + 1) + "/3 · 흔들리지 않게 유지해 주세요.";
      }
    }

    if (token !== state.liveScanToken || !lastFile) return;
    const winner = [...votes.values()]
      .map((vote) => ({
        ...vote,
        avgDistance: vote.totalDistance / Math.max(1, vote.count),
        avgGap: vote.totalGap / Math.max(1, vote.count),
      }))
      .sort((left, right) => right.count - left.count || left.avgDistance - right.avgDistance)[0] || null;

    state.liveConsensus = winner;
    stopLiveCamera(false);
    await analyzeFile(lastFile, { liveConsensus: winner });
  }

  async function openLiveCamera() {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error("이 브라우저는 실시간 카메라를 지원하지 않습니다.");
    }
    stopLiveCamera();
    const token = state.liveScanToken;
    const stream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: { ideal: "environment" },
        width: { ideal: 1280 },
        height: { ideal: 1920 },
      },
      audio: false,
    });
    if (token !== state.liveScanToken) {
      stream.getTracks().forEach((track) => track.stop());
      return;
    }
    state.liveStream = stream;
    els.liveVideo.srcObject = stream;
    els.live.hidden = false;
    els.liveStatus.textContent = "카메라를 준비하고 있습니다.";
    await els.liveVideo.play();
    els.liveStatus.textContent = "카드 테두리를 맞춘 채 잠시 유지해 주세요.";
    void runLiveConsensus(token).catch((error) => {
      console.warn("연속 카메라 인식 실패", error);
      stopLiveCamera();
      setStatus("실시간 인식이 어려워 기본 촬영으로 전환합니다.", "error");
      window.setTimeout(() => els.cameraInput.click(), 50);
    });
  }

  // The next-card action continues the last source (camera or album).
  state.lastInputMode = "camera";

  function resetScanner() {
    state.analysisToken += 1;
    stopLiveCamera();
    state.selected = null;
    state.memberships = [];
    state.liveConsensus = null;
    state.documentCache.clear();
    if (state.previewUrl) URL.revokeObjectURL(state.previewUrl);
    state.previewUrl = "";
    if (els.preview) els.preview.hidden = true;
    if (els.candidateSection) els.candidateSection.hidden = true;
    if (els.membershipSection) els.membershipSection.hidden = true;
    if (els.candidates) els.candidates.replaceChildren();
    if (els.memberships) els.memberships.replaceChildren();
    if (els.previewTitle) els.previewTitle.textContent = "카드 분석 중";
    if (els.previewMeta) els.previewMeta.textContent = "";
    if (els.ocrText) els.ocrText.textContent = "";
    if (els.manualSet) els.manualSet.value = "";
    if (els.manualNumber) els.manualNumber.value = "";
    if (els.manualName) els.manualName.value = "";
    if (els.cameraInput) els.cameraInput.value = "";
    if (els.fileInput) els.fileInput.value = "";
    setProgress(0);
    setStatus("카드를 촬영하거나 세트코드와 카드번호를 직접 입력하세요.");
    setBusy(false);
  }

  function setStatus(message, stateName = "") {
    if (!els.status) return;
    els.status.textContent = message;
    els.status.dataset.state = stateName;
  }

  function setProgress(value) {
    if (!els.progress) return;
    const amount = Math.max(0, Math.min(100, Number(value) || 0));
    els.progress.style.width = amount + "%";
    els.progress.parentElement?.setAttribute("aria-valuenow", String(amount));
  }

  function setBusy(busy) {
    state.busy = Boolean(busy);
    [els.camera, els.file, els.manualSearch, els.next, els.selectAll]
      .filter(Boolean)
      .forEach((button) => {
        button.disabled = state.busy;
      });
    if (state.busy && els.save) {
      els.save.disabled = true;
    } else {
      updateMembershipSelectionUi();
    }
  }

  function loadExternalScript(src) {
    return new Promise((resolve, reject) => {
      const existing = [...document.scripts].find((script) => script.src === src);
      if (existing && window.Tesseract) {
        resolve();
        return;
      }
      const script = existing || document.createElement("script");
      if (!existing) {
        script.src = src;
        script.async = true;
        script.crossOrigin = "anonymous";
        document.head.append(script);
      }
      script.addEventListener("load", resolve, { once: true });
      script.addEventListener("error", () => reject(new Error("OCR 모듈을 불러오지 못했습니다.")), { once: true });
    });
  }

  async function ensureOcrWorker() {
    if (state.ocrWorker) return state.ocrWorker;
    if (state.ocrLoading) return state.ocrLoading;

    state.ocrLoading = (async () => {
      await loadExternalScript(OCR_SCRIPT);
      if (!window.Tesseract?.createWorker) throw new Error("OCR 모듈을 초기화하지 못했습니다.");
      const worker = await window.Tesseract.createWorker(["kor", "eng"], 1, {
        logger(message) {
          if (message?.status === "recognizing text") {
            setProgress(15 + Math.round((Number(message.progress) || 0) * 70));
          }
        },
      });
      state.ocrWorker = worker;
      return worker;
    })();

    try {
      return await state.ocrLoading;
    } finally {
      state.ocrLoading = null;
    }
  }

  async function imageBitmapFromFile(file) {
    if (typeof createImageBitmap === "function") return createImageBitmap(file);
    const url = URL.createObjectURL(file);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      return image;
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  function enhanceOcrCanvas(canvas, mode = "contrast") {
    const context = canvas.getContext("2d", { willReadFrequently: true });
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
    for (let i = 0; i < pixels.data.length; i += 4) {
      const gray =
        pixels.data[i] * 0.299 +
        pixels.data[i + 1] * 0.587 +
        pixels.data[i + 2] * 0.114;
      const adjusted =
        mode === "binary"
          ? gray > 150 ? 255 : 0
          : gray > 145
            ? Math.min(255, gray * 1.22)
            : Math.max(0, gray * 0.66);
      pixels.data[i] = adjusted;
      pixels.data[i + 1] = adjusted;
      pixels.data[i + 2] = adjusted;
    }
    context.putImageData(pixels, 0, 0);
    return canvas;
  }

  function makeOcrRegionCanvas(image, region) {
    const width = image.width || image.naturalWidth;
    const height = image.height || image.naturalHeight;
    const sourceX = Math.max(0, Math.floor(width * region.x));
    const sourceY = Math.max(0, Math.floor(height * region.y));
    const sourceW = Math.max(1, Math.floor(width * region.width));
    const sourceH = Math.max(1, Math.floor(height * region.height));
    const targetWidth = Math.min(
      region.maxWidth || 2200,
      Math.max(1200, Math.round(sourceW * (region.scale || 3))),
    );
    const scale = targetWidth / sourceW;
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(sourceW * scale));
    canvas.height = Math.max(1, Math.round(sourceH * scale));
    const context = canvas.getContext("2d", { willReadFrequently: true });
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";
    context.drawImage(
      image,
      sourceX,
      sourceY,
      sourceW,
      sourceH,
      0,
      0,
      canvas.width,
      canvas.height,
    );
    return enhanceOcrCanvas(canvas, region.mode || "contrast");
  }

  async function makeOcrCanvases(image) {
    // Standard Korean card layout:
      // - set code / collector number: extreme lower-left
      // - card name: large text near the upper-left
      // The tight crops are first because they work better than reading the
      // whole lower strip on photographed cards.
      return [
        {
          kind: "title",
          canvas: makeOcrRegionCanvas(image, {
            x: 0.12,
            y: 0.01,
            width: 0.55,
            height: 0.10,
            scale: 5.4,
            maxWidth: 2400,
            mode: "contrast",
          }),
          psm: "7",
        },
        {
          kind: "number",
          canvas: makeOcrRegionCanvas(image, {
            x: 0.04,
            y: 0.89,
            width: 0.22,
            height: 0.07,
            scale: 7.0,
            maxWidth: 2200,
            mode: "contrast",
          }),
          psm: "7",
        },
        {
          kind: "number",
          canvas: makeOcrRegionCanvas(image, {
            x: 0.03,
            y: 0.84,
            width: 0.55,
            height: 0.14,
            scale: 5.2,
            maxWidth: 2600,
            mode: "contrast",
          }),
          psm: "6",
        },
        {
          kind: "title",
          canvas: makeOcrRegionCanvas(image, {
            x: 0.05,
            y: 0.00,
            width: 0.78,
            height: 0.16,
            scale: 3.2,
            maxWidth: 2200,
            mode: "contrast",
          }),
          psm: "6",
        },
        {
          kind: "number",
          canvas: makeOcrRegionCanvas(image, {
            x: 0.00,
            y: 0.76,
            width: 0.70,
            height: 0.24,
            scale: 4.2,
            maxWidth: 2400,
            mode: "contrast",
          }),
          psm: "6",
        },
        {
          kind: "number",
          canvas: makeOcrRegionCanvas(image, {
            x: 0.00,
            y: 0.58,
            width: 1.00,
            height: 0.42,
            scale: 2.2,
            maxWidth: 2000,
            mode: "binary",
          }),
          psm: "6",
        },
      ];
  }

  function hasStrongOcrSignal(text) {
    return Boolean(
      ocrFractions(text).length ||
      (detectedSetCodes(text).length && ocrNumberTokens(text).length),
    );
  }

  function compactCardName(value) {
    return clean(value)
      .toLocaleLowerCase("ko-KR")
      .replace(/[^가-힣a-z0-9♀♂]+/gi, "");
  }

  function detectedCardNames(text) {
    const raw = clean(text);
    // Korean cards have a Hangul card name. If OCR returned only Latin noise,
    // do not turn short strings such as "AZ" into false candidates.
    if (!/[가-힣]{2,}/.test(raw) || !state.cards) return [];

    const source = compactCardName(raw);
    if (!source) return [];

    const names = [...new Set(
      state.cards
        .flatMap((card) => [clean(card.name), clean(card.pokemonName)])
        .filter((name) => /[가-힣]{2,}/.test(name))
        .filter((name) => compactCardName(name).length >= 2),
    )]
      .sort((a, b) => compactCardName(b).length - compactCardName(a).length);

    const exact = names.filter((name) => source.includes(compactCardName(name)));
    if (exact.length) return exact.slice(0, 12);

    const fuzzy = [];
    for (const name of names) {
      const target = compactCardName(name);
      if (target.length < 2 || target.length > 12) continue;
      for (let start = 0; start < source.length; start += 1) {
        for (const length of [target.length - 1, target.length, target.length + 1]) {
          if (length < 2 || start + length > source.length) continue;
          if (editDistanceAtMostOne(source.slice(start, start + length), target)) {
            fuzzy.push(name);
            start = source.length;
            break;
          }
        }
      }
      if (fuzzy.length >= 12) break;
    }
    return fuzzy;
  }

  function hasStrongNameSignal(text) {
    return detectedCardNames(text).length > 0;
  }

  async function onPhotoSelected(event) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    // Android's file picker suppresses the next change when the same photo is chosen.
    // Clear only the input value, not the captured File or existing scan result.
    input.value = "";
    if (!file || state.busy) return;
    state.lastInputMode = input === els.fileInput ? "album" : "camera";
    await analyzeFile(file, {
      liveConsensus: null,
      preferWholeIfCardRatio: input === els.fileInput,
    });
  }

  async function analyzeFile(file, options = {}) {
    if (!file) return;
    window.DcbAnalytics?.track("scanner_attempt");
    const token = ++state.analysisToken;

    if (state.previewUrl) URL.revokeObjectURL(state.previewUrl);
    state.previewUrl = URL.createObjectURL(file);
    els.previewImage.src = state.previewUrl;
    els.preview.hidden = false;
    els.previewTitle.textContent = "카드 분석 중";
    els.previewMeta.textContent = "카드 영역을 찾고 이미지와 문자 정보를 함께 비교합니다.";
    els.ocrText.textContent = "";
    els.candidateSection.hidden = true;
    els.membershipSection.hidden = true;
    setBusy(true);
    setProgress(6);
    setStatus("카드 테두리와 이미지 특징을 분석하고 있습니다.", "loading");

    try {
      await loadSearchCards();
      if (token !== state.analysisToken) return;
      const prepared = await preparedCardVariantsFromFile(file, {
        preferWholeIfCardRatio: Boolean(options.preferWholeIfCardRatio),
      });
      if (token !== state.analysisToken) return;
      els.previewMeta.textContent =
        prepared.variants.length > 1
          ? "원본과 보정본을 함께 비교해 더 잘 맞는 쪽을 자동 선택합니다."
          : "원본 카드 이미지를 기준으로 분석합니다.";

      const visualMatches = await findVisualCandidates(prepared.variants).catch((error) => {
        console.warn("시각 지문 매칭을 사용할 수 없어 OCR로 계속합니다.", error);
        return [];
      });
      if (token !== state.analysisToken) return;
      const bestVariantLabel =
        visualMatches[0]?.variantLabel || prepared.preferredLabel || "whole";
      const ocrVariant =
        prepared.variants.find((variant) => variant.label === bestVariantLabel) ||
        prepared.variants.find((variant) => variant.label === prepared.preferredLabel) ||
        prepared.variants[0];

      if (ocrVariant?.description) {
        els.previewMeta.textContent =
          "비교 결과: " + ocrVariant.description + "을 기준으로 문자까지 확인합니다.";
      }

      const numberTexts = [];
      const titleTexts = [];
      let candidates = [];
      // Image matching is already available even if OCR CDN/worker fails.
      // Preserve it as a selectable candidate instead of discarding the scan.
      try {
        const worker = await ensureOcrWorker();
        if (token !== state.analysisToken) return;
        const regions = await makeOcrCanvases(ocrVariant.canvas);
        if (token !== state.analysisToken) return;
        for (let index = 0; index < regions.length; index += 1) {
        if (token !== state.analysisToken) return;
        const region = regions[index];
        setProgress(18 + Math.round((index / regions.length) * 58));

        if (typeof worker.setParameters === "function") {
          await worker.setParameters({
            tessedit_pageseg_mode: region.psm || (region.kind === "title" ? "7" : "6"),
            preserve_interword_spaces: "1",
          });
        }

        const result = await worker.recognize(region.canvas);
        if (token !== state.analysisToken) return;
        const text = clean(result?.data?.text);
        if (text) {
          if (region.kind === "title") titleTexts.push(text);
          else numberTexts.push(text);
        }

        const numberText = numberTexts.join("\n");
        const titleText = titleTexts.join("\n");
        candidates = findCandidatesFromOcr(numberText, titleText);

        if (
          candidates.length &&
          (hasStrongOcrSignal(numberText) || hasStrongNameSignal(titleText))
        ) {
          break;
        }
      }

      } catch (ocrError) {
        if (token !== state.analysisToken) return;
        console.warn("문자 인식을 사용할 수 없어 이미지 후보로 계속합니다.", ocrError);
        els.previewMeta.textContent = visualMatches.length
          ? "문자 인식 없이 이미지 비교 결과를 표시합니다. 카드명과 번호를 확인해 주세요."
          : "문자 인식이 어려워 직접 검색을 사용할 수 있습니다.";
      }

      const numberText = numberTexts.join(" ").replace(/\s+/g, " ").trim();
      const titleText = titleTexts.join(" ").replace(/\s+/g, " ").trim();
      const recognized = [
        titleText ? "카드명: " + titleText.slice(0, 55) : "",
        numberText ? "번호: " + numberText.slice(0, 75) : "",
      ].filter(Boolean).join(" / ");
      els.ocrText.textContent = recognized || "카드명과 카드번호를 읽지 못했습니다.";

      if (token !== state.analysisToken) return;
      const mergedCandidates = mergeScanCandidates(
        visualMatches,
        candidates,
        options.liveConsensus || state.liveConsensus,
      );
      const auto = autoMatchDecision(mergedCandidates);

      if (auto) {
        els.candidateSection.hidden = true;
        els.candidates.replaceChildren();
        els.candidateCount.textContent = "";
        setProgress(94);
        await selectCard(auto.card);
        if (token !== state.analysisToken) return;
        setStatus("자동 인식 완료 · " + auto.reason + " 등록할 도감을 선택해 주세요.", "success");
        window.DcbAnalytics?.track("scanner_auto_match");
      } else {
        const visible = visibleScanCandidates(mergedCandidates);
        renderCandidates(visible);
        if (!visible.length) {
          window.DcbAnalytics?.track("scanner_no_match");
          setStatus(
            "자동 인식 후보를 찾지 못했습니다. 세트코드·카드번호·카드명으로 직접 검색해 주세요.",
            "error",
          );
        } else {
          window.DcbAnalytics?.track("scanner_candidates");
          setStatus(
            "확신이 부족한 경우만 후보를 표시합니다. 실제 카드와 같은 항목을 선택해 주세요.",
            "success",
          );
        }
      }
      setProgress(100);
    } catch (error) {
      if (token !== state.analysisToken) return;
      console.error(error);
      window.DcbAnalytics?.track("scanner_error");
      setStatus("자동 인식에 실패했습니다. 직접 검색은 계속 사용할 수 있습니다.", "error");
      setProgress(0);
    } finally {
      if (token === state.analysisToken) {
        setBusy(false);
        state.liveConsensus = null;
      }
    }
  }

  function compactOcr(value) {
    return clean(value).toLowerCase().replace(/[^a-z0-9+]/g, "");
  }

  function ocrFractions(text) {
    const values = [];
    const source = clean(text)
      .replace(/[|\\]/g, "/")
      .replace(/[Oo]/g, "0")
      .replace(/[Il]/g, "1");
    const regex = /(\d{1,4})\s*\/\s*(\d{1,4})/g;
    let match;
    while ((match = regex.exec(source))) {
      values.push({
        numerator: String(Number(match[1])),
        denominator: String(Number(match[2])),
      });
    }
    return values;
  }

  function ocrNumberTokens(text) {
    const source = clean(text)
      .replace(/[Oo]/g, "0")
      .replace(/[Il]/g, "1");
    return [...new Set(
      (source.match(/\b\d{1,4}\b/g) || [])
        .map((value) => String(Number(value)))
        .filter((value) => value !== "0"),
    )];
  }

  function editDistanceAtMostOne(left, right) {
    if (left === right) return true;
    if (Math.abs(left.length - right.length) > 1) return false;
    let i = 0;
    let j = 0;
    let edits = 0;
    while (i < left.length && j < right.length) {
      if (left[i] === right[j]) {
        i += 1;
        j += 1;
        continue;
      }
      edits += 1;
      if (edits > 1) return false;
      if (left.length > right.length) i += 1;
      else if (right.length > left.length) j += 1;
      else {
        i += 1;
        j += 1;
      }
    }
    if (i < left.length || j < right.length) edits += 1;
    return edits <= 1;
  }

  function detectedSetCodes(text) {
    const compact = compactOcr(text);
    if (!compact || !state.cards) return [];
    const codes = [...new Set(state.cards.map((card) => normalizeSetCode(card.setCode)).filter(Boolean))]
      .sort((a, b) => b.length - a.length);

    const exact = codes.filter((code) =>
      compact.includes(code.replace(/[^a-z0-9+]/g, "")),
    );
    if (exact.length) return exact.slice(0, 4);

    const fuzzy = [];
    for (const code of codes) {
      const target = code.replace(/[^a-z0-9+]/g, "");
      if (target.length < 4 || compact.length < Math.max(3, target.length - 1)) continue;
      for (let start = 0; start < compact.length; start += 1) {
        for (const length of [target.length - 1, target.length, target.length + 1]) {
          if (length < 3 || start + length > compact.length) continue;
          if (editDistanceAtMostOne(compact.slice(start, start + length), target)) {
            fuzzy.push(code);
            start = compact.length;
            break;
          }
        }
      }
      if (fuzzy.length >= 4) break;
    }
    return fuzzy;
  }

  function findCandidatesFromOcr(numberText, titleText = "") {
    if (!state.cards) return [];
    const fractions = ocrFractions(numberText);
    const numbers = ocrNumberTokens(numberText);
    const sets = detectedSetCodes(numberText);
    const compact = compactOcr(numberText);
    const detectedNames = detectedCardNames(titleText);
    const normalizedDetectedNames = detectedNames.map(compactCardName);
    const scored = [];

    for (const card of state.cards) {
      card.scanOcrRank = null;
      card.scanOcrScore = null;
      card.scanExactIdentifier = false;
      card.scanNameExact = false;

      let score = 0;
      const set = normalizeSetCode(card.setCode);
      const setExact = sets.includes(set);
      if (setExact) score += 140;

      let exactFraction = false;
      let numeratorMatch = false;
      for (const fraction of fractions) {
        if (card.numerator === fraction.numerator) {
          numeratorMatch = true;
          score += 70;
          if (card.denominator && card.denominator === fraction.denominator) {
            exactFraction = true;
            score += 120;
          }
        }
      }
      if (!fractions.length && sets.length && numbers.includes(card.numerator)) {
        numeratorMatch = true;
        score += 42;
      }

      const rawCompact = compactOcr(card.rawCode);
      const rawExact = Boolean(rawCompact && compact.includes(rawCompact));
      if (rawExact) score += 240;

      const cardNames = [card.name, card.pokemonName]
        .map(compactCardName)
        .filter(Boolean);
      const nameExact = normalizedDetectedNames.some((name) => cardNames.includes(name));
      if (nameExact) {
        score += 220;
      } else if (
        normalizedDetectedNames.some((name) =>
          cardNames.some((cardName) =>
            cardName.length >= 2 && editDistanceAtMostOne(cardName, name),
          ),
        )
      ) {
        score += 150;
      }

      const exactIdentifier = rawExact || (setExact && exactFraction);
      if (score > 0) {
        scored.push({
          card,
          score,
          exactIdentifier,
          nameExact,
          numeratorMatch,
        });
      }
    }

    scored.sort((a, b) => b.score - a.score);
    if (!scored.length) return [];
    const top = scored[0].score;
    const hasName = normalizedDetectedNames.length > 0;
    const filtered = scored
      .filter((item) => item.score >= Math.max(hasName ? 120 : 38, top - 110))
      .slice(0, hasName ? 24 : 12);

    filtered.forEach((item, index) => {
      item.card.scanOcrRank = index + 1;
      item.card.scanOcrScore = item.score;
      item.card.scanExactIdentifier = item.exactIdentifier;
      item.card.scanNameExact = item.nameExact;
    });
    return filtered.map((item) => item.card);
  }

  function manualNameMatches(card, query) {
    const name = compactCardName(query);
    if (!name) return true;
    return [card.name, card.pokemonName].some((value) => compactCardName(value).includes(name));
  }

  function manualSearch() {
    void (async () => {
      await loadSearchCards();
      const set = normalizeSetCode(els.manualSet.value);
      const parsed = parseCardNumber(els.manualNumber.value);
      const nameQuery = clean(els.manualName?.value);
      if (!set && !parsed.numerator && compactCardName(nameQuery).length < 2) {
        setStatus("세트코드·카드번호 또는 두 글자 이상의 카드명을 입력해 주세요.", "error");
        return;
      }

      const candidates = state.cards
        .filter((card) => !set || normalizeSetCode(card.setCode) === set)
        .filter((card) => !parsed.numerator || card.numerator === parsed.numerator)
        .filter((card) => !parsed.denominator || !card.denominator || card.denominator === parsed.denominator)
        .filter((card) => manualNameMatches(card, nameQuery))
        .slice(0, 16);

      renderCandidates(candidates);
      if (candidates.length) setStatus("검색 결과에서 카드를 선택해 주세요.", "success");
      else setStatus("일치하는 카드를 찾지 못했습니다.", "error");
    })().catch((error) => {
      console.error(error);
      setStatus("카드 검색에 실패했습니다.", "error");
    });
  }

  function renderCandidates(candidates) {
    els.candidates.replaceChildren();
    els.candidateSection.hidden = false;
    els.candidateCount.textContent = String(candidates.length) + "개";

    for (const card of candidates) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "card-scan-candidate";

      const image = document.createElement("img");
      image.src = card.image || card.originalImage || "";
      image.alt = "";
      image.loading = "lazy";
      image.decoding = "async";

      const copy = document.createElement("span");
      const name = document.createElement("strong");
      name.textContent = card.name || card.pokemonName || card.rawCode;
      const meta = document.createElement("small");
      const matchLabel = card.scanExactIdentifier
        ? "번호 일치"
        : Number(card.scanLiveConsensus) >= 2
          ? "연속 인식"
          : Number.isFinite(card.scanVisualRank)
            ? "이미지 " + card.scanVisualRank + "위"
            : "";
      meta.textContent = [
        card.setCode,
        card.cardNumber || card.rawCode,
        card.rarity,
        matchLabel,
      ].filter(Boolean).join(" · ");
      copy.append(name, meta);
      button.append(image, copy);

      button.addEventListener("click", () => {
        els.candidates.querySelectorAll(".card-scan-candidate").forEach((item) => item.classList.remove("is-selected"));
        button.classList.add("is-selected");
        void selectCard(card);
      });
      els.candidates.append(button);
    }

    if (candidates.length === 1) {
      els.candidates.firstElementChild?.classList.add("is-selected");
      void selectCard(candidates[0]);
    }
  }

  function groupName(collectionId, group) {
    if (collectionId === "artist") return clean(group?.name);
    if (collectionId === "series" || collectionId === "ar") {
      return [clean(group?.code), clean(group?.displayName || group?.title)].filter(Boolean).join(" · ");
    }
    return clean(group?.name || group?.title || group?.code);
  }

  function fingerprintForCollectionCard(collectionId, group, card) {
    if (collectionId === "series" || collectionId === "ar") {
      return cardFingerprint(group?.code, card?.cardNumber || card?.code || card?.meta);
    }
    if (collectionId === "pokemon") {
      const chunks = clean(card?.meta).split("·").map(clean).filter(Boolean);
      const number = chunks[0] || card?.cardNumber || card?.code || "";
      const set = chunks.length >= 2 ? chunks[chunks.length - 1] : "";
      return cardFingerprint(set, number);
    }
    if (collectionId === "artist") {
      return cardFingerprint(
        card?.set || scannerSetCodeFromImage(card?.image || card?.originalImage),
        card?.cardNumber || card?.code || card?.meta,
      );
    }
    if (
      collectionId === "trainerPokemon" ||
      collectionId === "fossil" ||
      collectionId === "promo" ||
      collectionId === "artThemes"
    ) {
      return cardFingerprint(
        card?.set ||
          group?.set ||
          group?.code ||
          scannerSetCodeFromImage(card?.image || card?.originalImage),
        card?.cardNumber || card?.code || card?.meta,
      );
    }
    if (collectionId === "world") {
      const source = card?.slot?.card || card;
      return cardFingerprint(
        source?.setCode ||
          source?.set ||
          scannerSetCodeFromImage(source?.image || card?.image),
        source?.cardNumber ||
          source?.number ||
          source?.code ||
          source?.meta ||
          card?.code,
      );
    }
    return "";
  }

  async function groupsForCollection(collectionId) {
    if (state.membershipCatalogs.has(collectionId)) {
      return state.membershipCatalogs.get(collectionId);
    }

    let groups = [];
    if (collectionId === "series") {
      groups = await catalogService.series();
    } else if (collectionId === "ar") {
      groups = await catalogService.ar();
    } else if (collectionId === "pokemon") {
      groups = await catalogService.pokemonCollections();
    } else if (collectionId === "artist") {
      groups = (await catalogService.json("./data/artists-lite.json"))?.artists || [];
    } else if (collectionId === "trainerPokemon") {
      groups = (await catalogService.json("./data/trainer-pokemon.json"))?.groups || [];
    } else if (collectionId === "fossil") {
      groups = (await catalogService.json("./data/fossil.json"))?.groups || [];
    } else if (collectionId === "promo") {
      groups = (await catalogService.json("./data/promo.json"))?.groups || [];
    } else if (collectionId === "world") {
      groups = await catalogService.worldGroups();
    } else if (collectionId === "artThemes") {
      groups = (await catalogService.json("./data/art-themes-lite.json"))?.groups || [];
    }
    state.membershipCatalogs.set(collectionId, groups);
    return groups;
  }

  async function exactMemberships(card) {
    const fingerprint = cardFingerprint(card.setCode, card.rawCode || card.cardNumber);
    if (!fingerprint) return [];
    const output = [];

    if (Number.isInteger(card.accountIndex)) {
      const group = { code: card.setCode };
      const sourceCard = {
        code: card.rawCode,
        meta: card.meta,
        accountIndex: card.accountIndex,
      };
      const key = registry.cardIdentity("series", group, sourceCard, 0, card.accountIndex);
      output.push({
        id: "series:" + key,
        collectionId: "series",
        key,
        title: registry.COLLECTIONS?.series?.title || "시리즈 도감",
        groupName: [card.setCode, card.setTitle].filter(Boolean).join(" · "),
        mode: "fixed",
        owned: false,
        baselineOwned: Boolean(card.baselineOwned),
        defaultSelected: false,
      });
    } else {
      const groups = await groupsForCollection("series");
      groups.forEach((group, groupIndex) => {
        (group.cards || []).forEach((candidate, cardIndex) => {
          if (fingerprintForCollectionCard("series", group, candidate) !== fingerprint) return;
          const key = registry.cardIdentity("series", group, candidate, groupIndex, cardIndex);
          output.push({
            id: "series:" + key,
            collectionId: "series",
            key,
            title: registry.COLLECTIONS?.series?.title || "시리즈 도감",
            groupName: groupName("series", group),
            mode: "fixed",
            owned: false,
            baselineOwned: Boolean(candidate.owned),
            defaultSelected: false,
          });
        });
      });
    }

    const collections = FIXED_COLLECTIONS.filter((collectionId) => {
      if (collectionId === "pokemon" && !clean(card.pokemonName)) return false;
      if (collectionId === "artist" && !(card.illustrators || []).length) return false;
      if (collectionId === "trainerPokemon" && !(card.trainers || []).length) return false;
      return true;
    });

    for (const collectionId of collections) {
      const groups = await groupsForCollection(collectionId);
      groups.forEach((group, groupIndex) => {
        (group.cards || []).forEach((candidate, cardIndex) => {
          if (fingerprintForCollectionCard(collectionId, group, candidate) !== fingerprint) return;
          const key = registry.cardIdentity(collectionId, group, candidate, groupIndex, cardIndex);
          output.push({
            id: collectionId + ":" + key,
            collectionId,
            key,
            title: registry.COLLECTIONS?.[collectionId]?.title || collectionId,
            groupName: groupName(collectionId, group),
            mode: "fixed",
            owned: false,
            baselineOwned: Boolean(candidate.owned),
            defaultSelected: false,
          });
        });
      });
    }

    const peoplePayload = await catalogService
      .json("./data/people.json")
      .catch(() => ({ people: [] }));
    for (const person of peoplePayload?.people || []) {
      for (const personCard of person.cards || []) {
        const personFingerprint = cardFingerprint(
          scannerSetCodeFromImage(
            personCard.image ||
              personCard.imageLarge ||
              personCard.officialImageSource,
          ),
          personCard.number || personCard.cardNumber,
        );
        if (!personFingerprint || personFingerprint !== fingerprint) continue;
        output.push({
          id: "people:" + person.id,
          collectionId: "people",
          key: String(person.id),
          title: registry.COLLECTIONS?.people?.title || "인물도감",
          groupName:
            clean(person.nameKo || person.nameEn || person.id) +
            " · 이 카드를 대표카드로 등록",
          mode: "people",
          owned: false,
          baselineOwned: false,
          defaultSelected: false,
        });
        break;
      }
    }

    const pokemonName = clean(card.pokemonName || card.name);
    const pokemon = state.pokedex?.find((item) => item.nameKo === pokemonName);
    if (pokemon) {
      output.push({
        id: "national:" + pokemon.number,
        collectionId: "national",
        key: String(pokemon.number),
        title: "전국도감",
        groupName: "#" + String(pokemon.number).padStart(4, "0") + " " + pokemon.nameKo + " · 이 카드를 대표카드로 등록",
        mode: "representative",
        owned: false,
        baselineOwned: false,
        defaultSelected: false,
      });
    }

    await ensureFirebase().catch(() => null);
    if (state.user) {
      const customDocument = await readDocument("pokemonCollectionsDex").catch(() => ({}));
      const customDexes =
        customDocument?.customDexes &&
        typeof customDocument.customDexes === "object" &&
        !Array.isArray(customDocument.customDexes)
          ? customDocument.customDexes
          : {};

      Object.entries(customDexes).forEach(([dexId, dex]) => {
        const entries = Array.isArray(dex?.cards) ? dex.cards : [];
        entries.forEach((entry) => {
          const entryFingerprint = entry?.manual
            ? cardFingerprint(entry.manual.setCode, entry.manual.cardNumber)
            : (() => {
                const parts = clean(entry?.key).split("::");
                return parts.length >= 2
                  ? cardFingerprint(parts[0], parts.slice(1).join("::"))
                  : "";
              })();
          if (!entryFingerprint || entryFingerprint !== fingerprint) return;

          output.push({
            id: "custom:" + dexId + ":" + clean(entry.key),
            collectionId: "custom",
            key: clean(entry.key),
            title: "나만의 도감",
            groupName: clean(dex?.title) || "커스텀 도감",
            mode: "custom",
            customDexId: dexId,
            owned: Boolean(entry.owned),
            baselineOwned: false,
            defaultSelected: false,
          });
        });
      });
    }

    const currentCollection = currentScannerCollectionId();
    output.sort((left, right) => {
      const leftCurrent = left.collectionId === currentCollection ? 0 : 1;
      const rightCurrent = right.collectionId === currentCollection ? 0 : 1;
      if (leftCurrent !== rightCurrent) return leftCurrent - rightCurrent;
      const leftOrder = MEMBERSHIP_ORDER.indexOf(left.collectionId);
      const rightOrder = MEMBERSHIP_ORDER.indexOf(right.collectionId);
      const orderDiff =
        (leftOrder < 0 ? 99 : leftOrder) -
        (rightOrder < 0 ? 99 : rightOrder);
      if (orderDiff) return orderDiff;
      return clean(left.groupName).localeCompare(clean(right.groupName), "ko");
    });

    return output;
  }

  async function ensureFirebase() {
    if (state.firebase) return state.firebase;
    const config = CONFIG.config || {};
    if (!CONFIG.enabled || !config.apiKey || !config.authDomain || !config.projectId) {
      throw new Error("Firebase 설정을 확인할 수 없습니다.");
    }

    const [appModule, authModule, firestoreModule] = await Promise.all([
      import("https://www.gstatic.com/firebasejs/" + SDK_VERSION + "/firebase-app.js"),
      import("https://www.gstatic.com/firebasejs/" + SDK_VERSION + "/firebase-auth.js"),
      import("https://www.gstatic.com/firebasejs/" + SDK_VERSION + "/firebase-firestore.js"),
    ]);
    const app = appModule.getApps().length ? appModule.getApp() : appModule.initializeApp(config);
    const auth = window.DigitalCardBinder.sessionAuth(app, authModule);
    await window.DigitalCardBinder.resolveGoogleRedirect(auth, authModule);
    const db = firestoreModule.getFirestore(app);
    state.firebase = { app, auth, db, authModule, firestoreModule };
    state.user = await accountCore.firstAuthUser(auth, authModule);
    return state.firebase;
  }

  async function ensureSignedIn() {
    const firebase = await ensureFirebase();
    if (state.user) return state.user;

    const result = await window.DigitalCardBinder.signInWithGoogle(firebase.auth, firebase.authModule);
    state.user = result.user || firebase.auth.currentUser;
    if (!state.user) throw new Error("Google 로그인 후 다시 시도해 주세요.");
    state.documentCache.clear();
    return state.user;
  }

  async function readDocument(documentId) {
    if (state.documentCache.has(documentId)) return state.documentCache.get(documentId);
    await ensureFirebase();
    if (!state.user) return {};
    const ref = accountCore.documentRef(
      state.firebase.firestoreModule,
      state.firebase.db,
      state.user,
      CONFIG,
      documentId,
    );
    const snapshot = await state.firebase.firestoreModule.getDoc(ref);
    const data = snapshot.exists() ? snapshot.data() || {} : {};
    state.documentCache.set(documentId, data);
    return data;
  }

  function overrideOwned(value) {
    if (typeof value === "boolean") return value;
    return Boolean(value && typeof value === "object" && !Array.isArray(value) && value.owned);
  }

  async function existingOverride(documentId, key) {
    await ensureFirebase();
    if (!state.user) return null;
    const ref = accountCore.documentRef(
      state.firebase.firestoreModule,
      state.firebase.db,
      state.user,
      CONFIG,
      documentId,
    );

    if (accountCore.usesOverrideShards(documentId)) {
      const shard = state.firebase.firestoreModule.doc(
        ref,
        "overrideShards",
        accountCore.overrideShardId(key),
      );
      const snapshot = await state.firebase.firestoreModule.getDoc(shard);
      const overrides = snapshot.exists() ? snapshot.data()?.overrides || {} : {};
      return Object.prototype.hasOwnProperty.call(overrides, key)
        ? overrides[key]
        : null;
    }

    const data = await readDocument(documentId);
    const overrides =
      data?.overrides && typeof data.overrides === "object" && !Array.isArray(data.overrides)
        ? data.overrides
        : {};
    return Object.prototype.hasOwnProperty.call(overrides, key)
      ? overrides[key]
      : null;
  }

  async function applyOwnedState(memberships) {
    await ensureFirebase().catch(() => null);
    if (!state.user) return memberships;

    for (const membership of memberships) {
      const meta = registry.COLLECTIONS?.[membership.collectionId];
      if (!meta?.documentId) continue;

      if (membership.collectionId === "national") {
        const data = await readDocument(meta.documentId).catch(() => ({}));
        const value = data?.overrides?.[membership.key];
        membership.owned = Object.prototype.hasOwnProperty.call(data?.overrides || {}, membership.key)
          ? overrideOwned(value)
          : data?.baseMode === "legacy" && Boolean(membership.baselineOwned);
        continue;
      }

      if (membership.mode === "people") {
        const data = await readDocument(meta.documentId).catch(() => ({}));
        membership.owned = data?.peopleOwned?.[membership.key] === true;
        continue;
      }

      const value = await existingOverride(meta.documentId, membership.key).catch(() => null);
      if (value !== null) {
        membership.owned = overrideOwned(value);
        continue;
      }
      const root = await readDocument(meta.documentId).catch(() => ({}));
      membership.owned = root?.baseMode === "legacy" && Boolean(membership.baselineOwned);
    }
    return memberships;
  }

  async function selectCard(card) {
    state.selected = card;
    els.preview.hidden = false;
    els.previewImage.src = card.image || card.originalImage || state.previewUrl || "";
    els.previewTitle.textContent = card.name || card.pokemonName || card.rawCode;
    els.previewMeta.textContent = [
      card.setTitle,
      card.setCode,
      card.cardNumber || card.rawCode,
      card.rarity,
    ].filter(Boolean).join(" · ");

    setStatus("이 카드가 들어가는 도감을 확인하고 있습니다.", "loading");
    setBusy(true);
    try {
      const memberships = await exactMemberships(card);
      await applyOwnedState(memberships);
      state.memberships = memberships;
      renderMemberships();
      setStatus(
        memberships.length
          ? "등록할 도감을 선택해 주세요."
          : "현재 도감 목록에서 같은 카드를 찾지 못했습니다.",
        memberships.length ? "success" : "error",
      );
    } catch (error) {
      console.error(error);
      setStatus("도감 목록을 확인하지 못했습니다.", "error");
    } finally {
      setBusy(false);
    }
  }

  function selectedMembershipInputs() {
    return [
      ...els.memberships.querySelectorAll(
        'input[type="checkbox"][data-membership-id]:not(:disabled)',
      ),
    ];
  }

  function updateMembershipSelectionUi() {
    if (!els.memberships) return;
    const inputs = selectedMembershipInputs();
    const selected = inputs.filter((input) => input.checked);

    inputs.forEach((input) => {
      input.closest(".card-scan-membership")?.classList.toggle(
        "is-selected",
        input.checked,
      );
    });

    if (els.selectionCount) {
      els.selectionCount.textContent = `${selected.length}개 선택`;
    }
    if (els.selectAll) {
      const allSelected = Boolean(inputs.length) && selected.length === inputs.length;
      els.selectAll.textContent = allSelected ? "선택 해제" : "전체 선택";
      els.selectAll.disabled = state.busy || !inputs.length;
    }
    if (els.save) {
      els.save.disabled = state.busy || selected.length === 0;
      els.save.textContent = selected.length
        ? `선택한 ${selected.length}곳에 기록`
        : "도감을 선택해 주세요";
    }
  }

  function renderMemberships() {
    els.memberships.replaceChildren();
    els.membershipSection.hidden = false;
    const currentCollection = currentScannerCollectionId();

    for (const membership of state.memberships) {
      const label = document.createElement("label");
      const isCurrent = membership.collectionId === currentCollection;
      label.className = "card-scan-membership";
      label.classList.toggle("is-owned", membership.owned);
      label.classList.toggle("is-current", isCurrent);
      label.classList.toggle(
        "is-representative",
        membership.mode === "representative" || membership.mode === "people",
      );

      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.dataset.membershipId = membership.id;
      checkbox.checked = false;
      checkbox.disabled = membership.owned;
      checkbox.addEventListener("change", updateMembershipSelectionUi);

      const copy = document.createElement("span");
      copy.className = "card-scan-membership-copy";
      const titleRow = document.createElement("span");
      titleRow.className = "card-scan-membership-title-row";
      const title = document.createElement("strong");
      title.textContent = membership.title;
      titleRow.append(title);
      if (isCurrent) {
        const currentBadge = document.createElement("em");
        currentBadge.className = "card-scan-current-badge";
        currentBadge.textContent = "현재 도감";
        titleRow.append(currentBadge);
      }
      const detail = document.createElement("small");
      detail.textContent = membership.groupName || "동일 카드";
      copy.append(titleRow, detail);

      const status = document.createElement("span");
      status.className = "card-scan-membership-state";
      status.textContent = membership.owned
        ? "이미 보유"
        : membership.mode === "representative" || membership.mode === "people"
          ? "대표카드"
          : "미보유";

      label.append(checkbox, copy, status);
      els.memberships.append(label);
    }

    updateMembershipSelectionUi();
  }

  function selectAllMissing() {
    const inputs = selectedMembershipInputs();
    const shouldSelect = inputs.some((input) => !input.checked);
    inputs.forEach((input) => {
      input.checked = shouldSelect;
    });
    updateMembershipSelectionUi();
  }

  async function ensureRootDocument(documentId) {
    const firebase = await ensureFirebase();
    const user = await ensureSignedIn();
    const ref = accountCore.documentRef(
      firebase.firestoreModule,
      firebase.db,
      user,
      CONFIG,
      documentId,
    );
    const snapshot = await firebase.firestoreModule.getDoc(ref);
    if (!snapshot.exists()) {
      await firebase.firestoreModule.setDoc(
        ref,
        {
          baseMode: accountCore.baseMode(CONFIG, user),
          email: user.email || "",
          displayName: user.displayName || "",
          overrides: {},
          createdAt: firebase.firestoreModule.serverTimestamp(),
          updatedAt: firebase.firestoreModule.serverTimestamp(),
        },
        { merge: true },
      );
    }
    return ref;
  }

  async function writeFixedMembership(membership) {
    const firebase = await ensureFirebase();
    const user = await ensureSignedIn();
    const meta = registry.COLLECTIONS?.[membership.collectionId];
    if (!meta?.documentId) throw new Error("저장 위치를 확인할 수 없습니다.");
    const ref = await ensureRootDocument(meta.documentId);
    const previous = await existingOverride(meta.documentId, membership.key).catch(() => null);

    const value = {
      ...(previous && typeof previous === "object" && !Array.isArray(previous) ? previous : {}),
      owned: true,
      updatedAt: new Date().toISOString(),
      updatedBy: user.email || user.uid,
    };

    if (membership.collectionId === "series") {
      const variants = Array.isArray(value.printVariants)
        ? value.printVariants.filter(Boolean)
        : [];
      value.printVariants = variants.length ? variants : ["normal"];
    }

    if (accountCore.usesOverrideShards(meta.documentId)) {
      await accountCore.writeOverrideEntry(
        firebase.firestoreModule,
        ref,
        membership.key,
        value,
      );
    } else {
      await firebase.firestoreModule.setDoc(
        ref,
        {
          overrides: { [membership.key]: value },
          updatedAt: firebase.firestoreModule.serverTimestamp(),
        },
        {
          mergeFields: [
            new firebase.firestoreModule.FieldPath("overrides", membership.key),
            "updatedAt",
          ],
        },
      );
    }

    membership.owned = true;
    state.documentCache.delete(meta.documentId);
  }

  async function writeCustomMembership(membership) {
    const firebase = await ensureFirebase();
    const user = await ensureSignedIn();
    const documentId = "pokemonCollectionsDex";
    const ref = await ensureRootDocument(documentId);
    const source = await readDocument(documentId).catch(() => ({}));
    const customDexes =
      source?.customDexes &&
      typeof source.customDexes === "object" &&
      !Array.isArray(source.customDexes)
        ? source.customDexes
        : {};
    const dex = customDexes[membership.customDexId];
    if (!dex || !Array.isArray(dex.cards)) {
      throw new Error("나만의 도감에서 해당 카드를 찾지 못했습니다.");
    }

    let found = false;
    const cards = dex.cards.map((entry) => {
      if (clean(entry?.key) !== membership.key) return entry;
      found = true;
      return { ...entry, owned: true };
    });
    if (!found) throw new Error("나만의 도감에서 해당 카드를 찾지 못했습니다.");

    const nextDex = {
      ...dex,
      cards,
      updatedAt: new Date().toISOString(),
    };

    await firebase.firestoreModule.setDoc(
      ref,
      {
        customDexes: { [membership.customDexId]: nextDex },
        updatedAt: firebase.firestoreModule.serverTimestamp(),
      },
      {
        mergeFields: [
          new firebase.firestoreModule.FieldPath("customDexes", membership.customDexId),
          "updatedAt",
        ],
      },
    );

    membership.owned = true;
    state.documentCache.delete(documentId);
    window.dispatchEvent(
      new CustomEvent("pokemon-dex:custom-changed", {
        detail: {
          dexId: membership.customDexId,
          key: membership.key,
          source: "card-scanner",
        },
      }),
    );
  }

  async function writePeopleMembership(membership) {
    const firebase = await ensureFirebase();
    const user = await ensureSignedIn();
    const meta = registry.COLLECTIONS?.people;
    if (!meta?.documentId) throw new Error("인물도감 저장 위치를 확인할 수 없습니다.");
    const ref = await ensureRootDocument(meta.documentId);
    const source = await readDocument(meta.documentId).catch(() => ({}));
    const previous =
      source?.peopleOverrides &&
      typeof source.peopleOverrides === "object" &&
      !Array.isArray(source.peopleOverrides)
        ? source.peopleOverrides[membership.key]
        : null;
    const previousObject =
      previous && typeof previous === "object" && !Array.isArray(previous)
        ? previous
        : {};

    const imageUrl =
      state.selected.image ||
      state.selected.originalImage ||
      "";
    const value = {
      ...previousObject,
      imageUrl,
      cardUrl: clean(previousObject.cardUrl),
      cardName:
        state.selected.name ||
        state.selected.pokemonName ||
        state.selected.rawCode ||
        "",
      setName: state.selected.setTitle || state.selected.setCode || "",
      cardNumber: state.selected.cardNumber || state.selected.rawCode || "",
      updatedAt: new Date().toISOString(),
      updatedBy: user.email || user.uid,
    };

    await firebase.firestoreModule.setDoc(
      ref,
      {
        peopleOwned: { [membership.key]: true },
        peopleOverrides: { [membership.key]: value },
        updatedAt: firebase.firestoreModule.serverTimestamp(),
      },
      {
        mergeFields: [
          new firebase.firestoreModule.FieldPath("peopleOwned", membership.key),
          new firebase.firestoreModule.FieldPath("peopleOverrides", membership.key),
          "updatedAt",
        ],
      },
    );

    membership.owned = true;
    state.documentCache.delete(meta.documentId);
  }

  async function writeNationalRepresentative(membership) {
    const firebase = await ensureFirebase();
    const user = await ensureSignedIn();
    const meta = registry.COLLECTIONS?.national;
    const ref = await ensureRootDocument(meta.documentId);
    const source = await readDocument(meta.documentId).catch(() => ({}));
    const previous =
      source?.overrides &&
      typeof source.overrides === "object" &&
      !Array.isArray(source.overrides)
        ? source.overrides[membership.key]
        : null;
    const previousObject =
      previous && typeof previous === "object" && !Array.isArray(previous)
        ? previous
        : {};

    const value = {
      ...previousObject,
      owned: true,
      setCode: state.selected.setCode,
      cardNumber: state.selected.cardNumber || state.selected.rawCode,
      cardName: state.selected.name || state.selected.pokemonName || state.selected.rawCode,
      rarity: state.selected.rarity || "",
      quantity: Math.max(1, Number(previousObject.quantity) || 1),
      tradeStatus: clean(previousObject.tradeStatus) || "none",
      imageUrl: state.selected.image || state.selected.originalImage || "",
      imageSource: "auto",
      note: clean(previousObject.note),
      updatedAt: new Date().toISOString(),
      updatedBy: user.email || user.uid,
    };

    await firebase.firestoreModule.setDoc(
      ref,
      {
        overrides: { [membership.key]: value },
        updatedAt: firebase.firestoreModule.serverTimestamp(),
      },
      {
        mergeFields: [
          new firebase.firestoreModule.FieldPath("overrides", membership.key),
          "updatedAt",
        ],
      },
    );

    membership.owned = true;
    state.documentCache.delete(meta.documentId);
  }

  async function syncPublicCollections(collectionIds) {
    const sync = window.CollectorPublicSync?.syncCollectionWithRetry;
    if (typeof sync !== "function" || !state.firebase || !state.user) return;
    for (const collectionId of [...new Set(collectionIds)]) {
      try {
        await sync({
          db: state.firebase.db,
          firestoreModule: state.firebase.firestoreModule,
          user: state.user,
          collectionId,
        });
      } catch (error) {
        console.warn(collectionId + " 공개 projection 갱신 실패", error);
      }
    }
  }

  async function saveSelectedMemberships() {
    if (!state.selected || state.busy) return;
    const selectedIds = new Set(
      [...els.memberships.querySelectorAll('input[type="checkbox"]:checked:not(:disabled)')]
        .map((input) => input.dataset.membershipId),
    );
    const targets = state.memberships.filter(
      (membership) => selectedIds.has(membership.id) && !membership.owned,
    );
    if (!targets.length) {
      setStatus("새로 등록할 도감을 선택해 주세요.", "error");
      return;
    }

    if (
      window.CollectorPublicView?.requested ||
      window.PokemonDexSharedReadonly?.isActive?.(state.user)
    ) {
      setStatus("읽기 전용 화면에서는 보유 상태를 수정할 수 없습니다.", "error");
      return;
    }

    setBusy(true);
    setProgress(12);
    setStatus("선택한 도감에 저장하고 있습니다.", "loading");

    try {
      await ensureSignedIn();
      const changed = [];
      let completed = 0;

      for (const membership of targets) {
        if (membership.mode === "representative") {
          await writeNationalRepresentative(membership);
        } else if (membership.mode === "people") {
          await writePeopleMembership(membership);
        } else if (membership.mode === "custom") {
          await writeCustomMembership(membership);
        } else {
          await writeFixedMembership(membership);
        }
        completed += 1;
        if (membership.collectionId !== "custom") {
          changed.push(membership.collectionId);
        }
        setProgress(12 + Math.round((completed / targets.length) * 72));
        window.dispatchEvent(
          new CustomEvent("pokemon-dex:collection-changed", {
            detail: {
              category: membership.collectionId,
              key: membership.key,
              source: "card-scanner",
            },
          }),
        );
      }

      await syncPublicCollections(changed);
      window.DcbAnalytics?.track("scanner_saved");
      setProgress(100);
      renderMemberships();
      setStatus(targets.length + "개 도감에 등록했습니다. 다음 카드를 계속 스캔할 수 있습니다.", "success");
    } catch (error) {
      console.error(error);
      setStatus(error?.message || "도감에 저장하지 못했습니다.", "error");
      setProgress(0);
    } finally {
      setBusy(false);
    }
  }

  buildUi();

  window.addEventListener("beforeunload", () => {
    stopLiveCamera();
    if (state.previewUrl) URL.revokeObjectURL(state.previewUrl);
    if (state.ocrWorker?.terminate) {
      try {
        void state.ocrWorker.terminate();
      } catch {
        // 페이지 종료 중 정리 실패는 무시합니다.
      }
    }
  });
})();
