"use strict";

(function () {
  const panel = document.querySelector("#studio-custom");
  if (!panel) return;

  const root = (window.DigitalCardBinder = window.DigitalCardBinder || {});
  const catalogService = root.catalog;
  const identityService = root.cardIdentity;

  const tabs = [...document.querySelectorAll("[data-studio-tab]")];
  const panels = {
    print: document.querySelector("#studio-print"),
    custom: panel,
  };

  const fileInput = panel.querySelector("#studio-custom-file");
  const dropzone = panel.querySelector("#studio-custom-dropzone");
  const resetButton = panel.querySelector("#studio-custom-reset");
  const gridInputs = [...panel.querySelectorAll('input[name="studio-custom-grid"]')];
  const pagePrevButton = panel.querySelector("#studio-custom-page-prev");
  const pageNextButton = panel.querySelector("#studio-custom-page-next");
  const pageAddButton = panel.querySelector("#studio-custom-page-add");
  const pageDuplicateButton = panel.querySelector("#studio-custom-page-duplicate");
  const pageLeftButton = panel.querySelector("#studio-custom-page-left");
  const pageRightButton = panel.querySelector("#studio-custom-page-right");
  const pageDeleteButton = panel.querySelector("#studio-custom-page-delete");
  const pagePosition = panel.querySelector("#studio-custom-page-position");
  const pageList = panel.querySelector("#studio-custom-page-list");
  const pagePreviewLabel = panel.querySelector("#studio-custom-page-preview-label");
  const artFileInput = panel.querySelector("#studio-custom-art-file");
  const photoCameraInput = panel.querySelector("#studio-custom-photo-camera");
  const photoAlbumInput = panel.querySelector("#studio-custom-photo-album");
  const photoGridLabel = panel.querySelector("#studio-custom-photo-grid");
  const photoStatus = panel.querySelector("#studio-custom-photo-status");
  const photoRecognizeButton = panel.querySelector("#studio-custom-photo-recognize");
  const photoRecognitionResults = panel.querySelector("#studio-custom-photo-recognition-results");
  const artFileLabel = panel.querySelector("#studio-custom-art-file-label");
  const artMeta = panel.querySelector("#studio-custom-art-meta");
  const artStatus = panel.querySelector("#studio-custom-art-status");
  const slotSelectToggle = panel.querySelector("#studio-custom-slot-select-toggle");
  const slotSelectAllButton = panel.querySelector("#studio-custom-slot-select-all");
  const slotSelectionClearButton = panel.querySelector("#studio-custom-slot-selection-clear");
  const artApplyButton = panel.querySelector("#studio-custom-art-apply");
  const slotClearButton = panel.querySelector("#studio-custom-slot-clear");
  const previewEmpty = panel.querySelector("#studio-custom-preview-empty");
  const previewPanel = panel.querySelector(".studio-custom-preview-panel");
  const previewWrap = panel.querySelector("#studio-custom-preview-wrap");
  const previewStage = panel.querySelector("#studio-custom-preview-stage");
  const previewImage = panel.querySelector("#studio-custom-preview-image");
  const overlay = panel.querySelector("#studio-custom-grid-overlay");
  const slotLayer = panel.querySelector("#studio-custom-slot-layer");
  const cardLayer = panel.querySelector("#studio-custom-card-layer");
  const gridLabel = panel.querySelector("#studio-custom-grid-label");
  const slotLabel = panel.querySelector("#studio-custom-slot-label");
  const placedCount = panel.querySelector("#studio-custom-placed-count");
  const fileLabel = panel.querySelector("#studio-custom-file-label");
  const imageMeta = panel.querySelector("#studio-custom-image-meta");
  const ratioNote = panel.querySelector("#studio-custom-ratio-note");
  const searchInput = panel.querySelector("#studio-custom-card-search");
  const searchStatus = panel.querySelector("#studio-custom-card-search-status");
  const searchResults = panel.querySelector("#studio-custom-card-results");
  const editorTools = panel.querySelector("#studio-custom-editor-tools");
  const selectedName = panel.querySelector("#studio-custom-selected-name");
  const titleInput = panel.querySelector("#studio-custom-title-input");
  const linkedDexSelect = panel.querySelector("#studio-custom-linked-dex");
  const linkedDexStatus = panel.querySelector("#studio-custom-linked-dex-status");
  const missingDisplayInputs = [...panel.querySelectorAll('input[name="studio-custom-missing-display"]')];
  const saveStatus = panel.querySelector("#studio-custom-save-status");
  const saveButton = panel.querySelector("#studio-custom-save-button");
  const newButton = panel.querySelector("#studio-custom-new-button");
  const deleteButton = panel.querySelector("#studio-custom-delete-button");
  const library = panel.querySelector("#studio-custom-library");
  const libraryEmpty = panel.querySelector("#studio-custom-library-empty");
  const customPrintButton = panel.querySelector("#studio-custom-print-button");
  const customPrintSummary = panel.querySelector("#studio-custom-print-summary");
  const customPrintNote = panel.querySelector("#studio-custom-print-note");
  const customPrintSizeInputs = [...panel.querySelectorAll('input[name="studio-custom-print-size"]')];
  const shareStatus = panel.querySelector("#studio-custom-share-status");
  const publishButton = panel.querySelector("#studio-custom-publish-button");
  const unpublishButton = panel.querySelector("#studio-custom-unpublish-button");
  const shareLinkWrap = panel.querySelector("#studio-custom-share-link-wrap");
  const shareUrlInput = panel.querySelector("#studio-custom-share-url");
  const copyLinkButton = panel.querySelector("#studio-custom-copy-link");
  const printRoot = document.querySelector("#studio-print-root");
  const quickSlotStatus = panel.querySelector("#studio-quick-slot-status");
  const quickCardButton = panel.querySelector("#studio-quick-card");
  const quickSlotPhotoInput = panel.querySelector("#studio-quick-slot-photo");
  const quickSlotPhotoAction = quickSlotPhotoInput?.closest(".studio-quick-action");
  const quickEmptyButton = panel.querySelector("#studio-quick-empty");
  const quickPageScanInput = panel.querySelector("#studio-quick-page-scan");
  const quickPageScanAction = quickPageScanInput?.closest(".studio-quick-action");
  const quickVariantButton = panel.querySelector("#studio-quick-variant");
  const quickBackgroundButton = panel.querySelector("#studio-quick-background");
  const quickAdvancedButton = panel.querySelector("#studio-quick-advanced");
  const quickSourceButton = panel.querySelector("#studio-quick-source");
  const undoButton = panel.querySelector("#studio-undo-button");
  const redoButton = panel.querySelector("#studio-redo-button");
  const historyStatus = panel.querySelector("#studio-history-status");
  const backgroundMoveToggle = panel.querySelector("#studio-background-move-toggle");
  const backgroundMoveStatus = panel.querySelector("#studio-background-move-status");
  const cardAddDialog = document.querySelector("#studio-card-add-dialog");
  const cardAddCloseButton = document.querySelector("#studio-card-add-close");
  const cardAddCancelButton = document.querySelector("#studio-card-add-cancel");
  const cardAddConfirmButton = document.querySelector("#studio-card-add-confirm");
  const cardAddImage = document.querySelector("#studio-card-add-image");
  const cardAddName = document.querySelector("#studio-card-add-name");
  const cardAddMeta = document.querySelector("#studio-card-add-meta");
  const cardAddBinderSelect = document.querySelector("#studio-card-add-binder");
  const cardAddPageSelect = document.querySelector("#studio-card-add-page");
  const cardAddSlotSelect = document.querySelector("#studio-card-add-slot");
  const cardAddStatus = document.querySelector("#studio-card-add-status");
  const variantDialog = document.querySelector("#studio-variant-dialog");
  const variantTitle = document.querySelector("#studio-variant-title");
  const variantMeta = document.querySelector("#studio-variant-meta");
  const variantOptions = document.querySelector("#studio-variant-options");
  const variantNote = document.querySelector("#studio-variant-note");
  const variantCloseButton = document.querySelector("#studio-variant-close");

  const SDK_VERSION = "12.16.0";
  const CONFIG = window.POKEMON_DEX_FIREBASE || {};
  const CHUNK_BYTES = 600 * 1024;
  const MAX_SAVED_WORKS = 30;
  const MAX_BINDER_PAGES = 60;
  const BINDER_SCHEMA_VERSION = 2;
  const DEFAULT_PAGE_ID = "page_1";
  const CARD_WIDTH_MM = 63;
  const CARD_HEIGHT_MM = 88;
  const SLEEVE_WIDTH_MM = 65;
  const SLEEVE_HEIGHT_MM = 90;
  const PRINT_MARGIN_MM = 7;
  const A4_WIDTH_MM = 210;
  const A4_HEIGHT_MM = 297;
  const PREVIEW_PX_PER_MM = 1.5;
  const PUBLIC_PREVIEW_PX_PER_MM = 4;
  const PENDING_CARD_STORAGE_KEY = "dcb:binder-add-card:v1";
  const PENDING_CARD_MAX_AGE_MS = 2 * 60 * 60 * 1000;

  const state = {
    objectUrl: "",
    sourceFile: null,
    sourceBlob: null,
    backgroundDirty: false,
    sourceWidth: 0,
    sourceHeight: 0,
    catalog: null,
    catalogPromise: null,
    placements: [],
    selectedId: "",
    nextZ: 1,
    searchTimer: 0,
    firebase: null,
    user: null,
    currentBinderId: "",
    currentCreatedAt: null,
    currentSchemaVersion: BINDER_SCHEMA_VERSION,
    currentPageId: DEFAULT_PAGE_ID,
    currentPageCreatedAt: null,
    currentChunkCount: 0,
    currentChunkSet: "",
    slots: [],
    images: [],
    selectedSlots: new Set(),
    slotSelectMode: false,
    backgroundTileMoveMode: false,
    artFile: null,
    artBlob: null,
    artObjectUrl: "",
    artWidth: 0,
    artHeight: 0,
    pages: [],
    deletedPageIds: new Set(),
    orphanChunkSets: new Set(),
    linkedDexId: "",
    customDexes: new Map(),
    missingCardDisplay: "color",
    publicProfile: null,
    isPublished: false,
    publishing: false,
    photoImporting: false,
    photoRecognizing: false,
    photoReview: new Map(),
    // 화면용 칸(이어 붙인 그림)과 별개로, 카드 인식은 이음매·여백을 뺀 카드 비율 칸으로 한다.
    photoRecognitionCrops: null,
    saving: false,
    switchingPage: false,
    savedWorkCount: 0,
    savedBinders: [],
    pendingCard: null,
    pendingResolvedCard: null,
    variantData: null,
    variantDataPromise: null,
    undoStack: [],
    redoStack: [],
    historyApplying: false,
  };
  let activePlacementDrag = null;
  let activeBackgroundDrag = null;

  function clean(value) {
    return String(value ?? "").trim();
  }

  function normalize(value) {
    return clean(value).toLocaleLowerCase("ko-KR").replace(/\s+/g, " ");
  }

  function normalizeCustomDexes(source) {
    const result = new Map();
    if (!source || typeof source !== "object" || Array.isArray(source)) return result;
    Object.entries(source).slice(0, 30).forEach(([fallbackId, value]) => {
      if (!value || typeof value !== "object" || Array.isArray(value)) return;
      const id = clean(value.id || fallbackId);
      const title = clean(value.title);
      if (!id || !title) return;
      const cards = Array.isArray(value.cards) ? value.cards : [];
      const cardMap = new Map();
      cards.forEach((entry) => {
        const key = clean(entry?.key);
        if (!key || cardMap.has(key)) return;
        cardMap.set(key, Boolean(entry?.owned));
      });
      result.set(id, { id, title, cardMap, cardCount: cardMap.size });
    });
    return result;
  }

  function linkedDex() {
    return state.customDexes.get(state.linkedDexId) || null;
  }

  function customDexKeyCandidates(card) {
    const candidates = new Set();
    const direct = clean(card?.customDexKey);
    const sourceKey = clean(card?.key || card?.sourceKey);
    if (direct) candidates.add(direct);
    if (sourceKey) {
      candidates.add(sourceKey);
      const parts = sourceKey.split("::");
      if (parts.length >= 3 && /^\d+$/.test(parts.at(-1))) {
        candidates.add(parts.slice(0, -1).join("::"));
      }
    }
    return [...candidates];
  }

  function ownershipForCard(card) {
    const dex = linkedDex();
    if (!dex) return null;
    for (const key of customDexKeyCandidates(card)) {
      if (dex.cardMap.has(key)) return dex.cardMap.get(key);
    }
    return null;
  }

  function binderOwnershipStats() {
    const dex = linkedDex();
    if (!dex) return { linked: false, matched: 0, owned: 0, missing: 0 };
    let matched = 0;
    let owned = 0;
    let missing = 0;
    state.pages.forEach((page) => {
      const placements = page.id === state.currentPageId
        ? state.placements
        : (page.placements || []);
      placements.forEach((entry) => {
        const status = ownershipForCard(entry.card);
        if (status === null) return;
        matched += 1;
        if (status) owned += 1;
        else missing += 1;
      });
    });
    return { linked: true, matched, owned, missing };
  }

  function renderLinkedDexUi(message = "") {
    if (linkedDexSelect) {
      linkedDexSelect.disabled = !state.user || !state.customDexes.size;
      const previous = state.linkedDexId;
      linkedDexSelect.replaceChildren();
      const none = document.createElement("option");
      none.value = "";
      none.textContent = state.customDexes.size ? "연결하지 않음" : "연결할 나만의 도감 없음";
      linkedDexSelect.append(none);
      state.customDexes.forEach((dex) => {
        const option = document.createElement("option");
        option.value = dex.id;
        option.textContent = `${dex.title} · ${dex.cardCount}장`;
        linkedDexSelect.append(option);
      });
      if (previous && !state.customDexes.has(previous)) {
        const unavailable = document.createElement("option");
        unavailable.value = previous;
        unavailable.textContent = "연결된 도감을 찾을 수 없음";
        linkedDexSelect.append(unavailable);
      }
      linkedDexSelect.value = previous;
    }
    if (!linkedDexStatus) return;
    if (message) {
      linkedDexStatus.textContent = message;
      return;
    }
    if (!state.user) {
      linkedDexStatus.textContent = "로그인 후 나만의 도감과 연결할 수 있습니다.";
      return;
    }
    if (!state.linkedDexId) {
      linkedDexStatus.textContent = state.customDexes.size
        ? "도감을 연결하면 배치 카드의 보유·미보유 상태를 읽어서 표시합니다."
        : "나만의 도감을 먼저 만든 뒤 연결할 수 있습니다.";
      return;
    }
    const dex = linkedDex();
    if (!dex) {
      linkedDexStatus.textContent = "연결된 도감을 찾지 못했습니다. 연결 설정을 다시 선택해 주세요.";
      return;
    }
    const stats = binderOwnershipStats();
    linkedDexStatus.textContent =
      `${dex.title} 연결 · 일치 ${stats.matched}장 · 보유 ${stats.owned}장 · 미보유 ${stats.missing}장`;
  }

  async function loadCustomDexes() {
    state.customDexes = new Map();
    if (!state.user || !state.firebase) {
      renderLinkedDexUi();
      return;
    }
    try {
      const { firestoreModule, db } = state.firebase;
      const reference = firestoreModule.doc(
        db,
        "users",
        state.user.uid,
        CONFIG.userCollection || "collections",
        "pokemonCollectionsDex",
      );
      const snapshot = await firestoreModule.getDoc(reference);
      state.customDexes = normalizeCustomDexes(snapshot.exists() ? snapshot.data()?.customDexes : {});
      renderLinkedDexUi();
    } catch (error) {
      console.error("나만의 도감 연결 정보 불러오기 실패", error);
      state.customDexes = new Map();
      renderLinkedDexUi("나만의 도감 목록을 불러오지 못했습니다.");
    }
  }

  function selectedMissingDisplay() {
    const value = missingDisplayInputs.find((input) => input.checked)?.value;
    return ["color", "grayscale", "dim", "empty"].includes(value)
      ? value
      : "color";
  }

  function applyMissingDisplaySelection(value) {
    const normalized = value === "dim"
      ? "grayscale"
      : ["color", "grayscale", "empty"].includes(value)
        ? value
        : "color";
    state.missingCardDisplay = normalized;
    const input = missingDisplayInputs.find((item) => item.value === normalized)
      || missingDisplayInputs.find((item) => item.value === "color");
    if (input) input.checked = true;
  }

  function publicBinderUrl() {
    const publicId = clean(state.publicProfile?.publicId);
    if (!publicId || !state.currentBinderId) return "";
    const url = new URL("./binder.html", window.location.href);
    url.searchParams.set("collector", publicId);
    url.searchParams.set("binder", state.currentBinderId);
    return url.href;
  }

  function renderShareUi(message = "") {
    if (!shareStatus || !publishButton || !unpublishButton || !shareLinkWrap) return;
    const profileReady = Boolean(
      state.publicProfile?.profileCompleted &&
      /^[a-z0-9]{12}$/.test(clean(state.publicProfile?.publicId)),
    );
    const canPublish = Boolean(
      state.user &&
      profileReady &&
      state.pages.length &&
      !state.publishing &&
      !state.saving,
    );

    publishButton.disabled = !canPublish || state.isPublished;
    publishButton.textContent = state.currentBinderId ? "공개하기" : "저장 후 공개하기";
    publishButton.hidden = state.isPublished;
    unpublishButton.disabled = !canPublish;
    unpublishButton.hidden = !state.isPublished;
    shareLinkWrap.hidden = !state.isPublished;
    if (shareUrlInput) shareUrlInput.value = state.isPublished ? publicBinderUrl() : "";

    if (message) {
      shareStatus.textContent = message;
      return;
    }
    if (!state.user) {
      shareStatus.textContent = "Google 로그인 후 바인더를 공개할 수 있습니다.";
    } else if (!profileReady) {
      shareStatus.innerHTML = "";
      const text = document.createTextNode("컬렉터 프로필을 먼저 완성해 주세요. ");
      const link = document.createElement("a");
      link.href = "./collector-settings.html";
      link.textContent = "프로필 설정";
      shareStatus.append(text, link);
    } else if (!state.currentBinderId) {
      shareStatus.textContent = "공개하기를 누르면 먼저 저장한 뒤 공개 링크를 만듭니다.";
    } else if (state.publishing) {
      shareStatus.textContent = "공개본을 만들고 있습니다…";
    } else if (state.isPublished) {
      shareStatus.textContent = "공개 중 · 저장할 때마다 공개본도 최신 상태로 갱신됩니다.";
    } else {
      shareStatus.textContent = "현재 비공개 · 공개하면 컬렉터 프로필과 공유 링크에서 읽기 전용으로 볼 수 있습니다.";
    }
  }

  async function loadPublicProfile() {
    state.publicProfile = null;
    if (!state.user || !state.firebase) {
      renderShareUi();
      return;
    }
    try {
      const { firestoreModule, db } = state.firebase;
      const snapshot = await firestoreModule.getDoc(
        firestoreModule.doc(db, "users", state.user.uid, "profile", "main"),
      );
      const data = snapshot.exists() ? snapshot.data() || {} : {};
      if (
        data.profileCompleted === true &&
        /^[a-z0-9]{12}$/.test(clean(data.publicId))
      ) {
        state.publicProfile = {
          publicId: clean(data.publicId),
          nickname: clean(data.nickname) || "컬렉터",
          profileCompleted: true,
        };
      }
      renderShareUi();
    } catch (error) {
      console.error("바인더 공개 프로필 확인 실패", error);
      renderShareUi("컬렉터 프로필을 확인하지 못했습니다.");
    }
  }

  function makeId(prefix) {
    const random = globalThis.crypto?.getRandomValues
      ? [...crypto.getRandomValues(new Uint32Array(2))]
          .map((value) => value.toString(36))
          .join("")
      : Math.random().toString(36).slice(2, 14);
    return `${prefix}_${Date.now().toString(36)}_${random}`;
  }

  function gridSpec(value = "3x4") {
    const [cols, rows] = String(value).split("x").map(Number);
    return {
      cols: Number.isInteger(cols) ? cols : 3,
      rows: Number.isInteger(rows) ? rows : 4,
    };
  }

  function emptySlots(count) {
    return Array.from({ length: Math.max(0, count) }, (_, index) => ({
      index,
      type: "empty",
    }));
  }

  function normalizeCrop(value) {
    const crop = value || {};
    return {
      x: Math.max(0, Math.min(1, Number(crop.x) || 0)),
      y: Math.max(0, Math.min(1, Number(crop.y) || 0)),
      width: Math.max(0.0001, Math.min(1, Number(crop.width) || 1)),
      height: Math.max(0.0001, Math.min(1, Number(crop.height) || 1)),
    };
  }

  function normalizeSlot(value, index) {
    const type = ["card", "image"].includes(value?.type) ? value.type : "empty";
    const slot = { index, type };
    if (type === "card") {
      slot.placementId = clean(value?.placementId);
      slot.sourceKey = clean(value?.sourceKey);
      const underlayImageId = clean(value?.underlayImageId);
      if (underlayImageId) {
        slot.underlayImageId = underlayImageId;
        slot.underlayCrop = normalizeCrop(value?.underlayCrop);
      }
    }
    if (type === "image") {
      slot.imageId = clean(value?.imageId);
      slot.crop = normalizeCrop(value?.crop);
    }
    return slot;
  }

  function imageUnderlaySlot(value, index) {
    const slot = normalizeSlot(value, index);
    if (slot.type === "image" && slot.imageId) return slot;
    if (slot.type === "card" && slot.underlayImageId) {
      return {
        index,
        type: "image",
        imageId: slot.underlayImageId,
        crop: normalizeCrop(slot.underlayCrop),
      };
    }
    return { index, type: "empty" };
  }

  function cardSlotWithUnderlay(index, entry, underlay) {
    const slot = {
      index,
      type: "card",
      placementId: entry.id,
      sourceKey: clean(entry.card?.key),
    };
    const base = imageUnderlaySlot(underlay, index);
    if (base.type === "image" && base.imageId) {
      slot.underlayImageId = base.imageId;
      slot.underlayCrop = normalizeCrop(base.crop);
    }
    return slot;
  }

  function slotWithImageUnderlay(value, index, underlay) {
    const slot = normalizeSlot(value, index);
    const base = imageUnderlaySlot(underlay, index);
    if (slot.type === "card") {
      const next = {
        index,
        type: "card",
        placementId: clean(slot.placementId),
        sourceKey: clean(slot.sourceKey),
      };
      if (base.type === "image" && base.imageId) {
        next.underlayImageId = base.imageId;
        next.underlayCrop = normalizeCrop(base.crop);
      }
      return next;
    }
    return base.type === "image" ? base : { index, type: "empty" };
  }

  function normalizeSlots(values, count) {
    const source = Array.isArray(values) ? values : [];
    return Array.from({ length: count }, (_, index) =>
      normalizeSlot(source[index], index)
    );
  }

  function clonePlacement(entry) {
    return {
      id: entry.id,
      card: { ...entry.card },
      x: Number(entry.x) || 0,
      y: Number(entry.y) || 0,
      width: Number(entry.width) || 0,
      rotation: Number(entry.rotation) || 0,
      z: Number(entry.z) || 1,
      slotIndex: Number.isInteger(entry.slotIndex) ? entry.slotIndex : null,
    };
  }

  function restoreImageSource(value) {
    return {
      id: clean(value?.id) || makeId("image"),
      name: clean(value?.name) || "slot-image.webp",
      type: clean(value?.type) || "image/webp",
      size: Number(value?.size) || 0,
      width: Number(value?.width) || 0,
      height: Number(value?.height) || 0,
      chunkCount: Number(value?.chunkCount) || 0,
      chunkSet: clean(value?.chunkSet),
      blob: null,
      objectUrl: "",
      dirty: false,
    };
  }

  function cloneImageSource(value, fresh = false) {
    return {
      id: fresh ? makeId("image") : clean(value?.id) || makeId("image"),
      name: clean(value?.name) || "slot-image.webp",
      type: clean(value?.type) || "image/webp",
      size: Number(value?.size) || Number(value?.blob?.size) || 0,
      width: Number(value?.width) || 0,
      height: Number(value?.height) || 0,
      chunkCount: fresh ? 0 : Number(value?.chunkCount) || 0,
      chunkSet: fresh ? "" : clean(value?.chunkSet),
      blob: value?.blob || null,
      objectUrl: fresh && value?.blob
        ? URL.createObjectURL(value.blob)
        : clean(value?.objectUrl),
      dirty: fresh ? Boolean(value?.blob) : Boolean(value?.dirty),
    };
  }

  function persistedImageSource(value) {
    return {
      id: clean(value?.id),
      name: (clean(value?.name) || "slot-image.webp").slice(0, 180),
      type: clean(value?.type) || "image/webp",
      size: Number(value?.size) || Number(value?.blob?.size) || 0,
      chunkCount: Number(value?.chunkCount) || 0,
      chunkSet: clean(value?.chunkSet),
      width: Number(value?.width) || 0,
      height: Number(value?.height) || 0,
    };
  }

  function imageSourceById(imageId) {
    return state.images.find((image) => image.id === imageId) || null;
  }

  function activePageIndex() {
    return Math.max(0, state.pages.findIndex((page) => page.id === state.currentPageId));
  }

  function activePage() {
    return state.pages.find((page) => page.id === state.currentPageId) || null;
  }

  function pageTitle(index) {
    return `${index + 1}페이지`;
  }

  function blankPage(pageId = makeId("page"), gridValue = "3x4") {
    const grid = gridSpec(gridValue);
    return {
      id: pageId,
      title: "",
      grid,
      background: null,
      sourceBlob: null,
      sourceFile: null,
      objectUrl: "",
      sourceWidth: 0,
      sourceHeight: 0,
      backgroundDirty: false,
      chunkCount: 0,
      chunkSet: "",
      createdAt: null,
      placements: [],
      slots: emptySlots(grid.cols * grid.rows),
      images: [],
      nextZ: 1,
      loaded: true,
      isNew: true,
    };
  }

  function slotIndexFromPlacement(entry) {
    const { cols, rows } = selectedGrid();
    const cellW = 100 / cols;
    const cellH = 100 / rows;
    const height = heightPercentForWidth(entry.width || 100 / cols);
    const centerX = (Number(entry.x) || 0) + (Number(entry.width) || 100 / cols) / 2;
    const centerY = (Number(entry.y) || 0) + height / 2;
    const col = Math.max(0, Math.min(cols - 1, Math.floor(centerX / cellW)));
    const row = Math.max(0, Math.min(rows - 1, Math.floor(centerY / cellH)));
    return row * cols + col;
  }

  function syncSlotsFromPlacements() {
    const { cols, rows } = selectedGrid();
    const count = cols * rows;
    const next = normalizeSlots(state.slots, count).map((slot) =>
      imageUnderlaySlot(slot, slot.index)
    );
    const occupied = new Set();
    state.placements.forEach((entry) => {
      if (!Number.isInteger(entry.slotIndex) || entry.slotIndex < 0 || entry.slotIndex >= count) return;
      if (occupied.has(entry.slotIndex)) {
        entry.slotIndex = null;
        return;
      }
      const underlay = next[entry.slotIndex];
      next[entry.slotIndex] = cardSlotWithUnderlay(entry.slotIndex, entry, underlay);
      occupied.add(entry.slotIndex);
    });
    state.slots = next;
  }

  function inferPlacementSlots() {
    recordHistory();
    const { cols, rows } = selectedGrid();
    const count = cols * rows;
    state.slots = normalizeSlots(state.slots, count);
    const occupied = new Set(
      state.slots
        .filter((slot) => slot.type !== "empty")
        .map((slot) => slot.index)
    );
    for (const entry of state.placements) {
      if (Number.isInteger(entry.slotIndex) && entry.slotIndex >= 0 && entry.slotIndex < count) {
        occupied.add(entry.slotIndex);
        continue;
      }
      const index = slotIndexFromPlacement(entry);
      if (!occupied.has(index)) {
        entry.slotIndex = index;
        occupied.add(index);
      } else {
        entry.slotIndex = null;
      }
    }
    syncSlotsFromPlacements();
  }

  function captureCurrentPage() {
    const page = activePage();
    if (!page) return null;
    syncSlotsFromPlacements();
    const grid = selectedGrid();
    page.grid = { cols: grid.cols, rows: grid.rows };
    page.sourceBlob = state.sourceBlob;
    page.sourceFile = state.sourceFile;
    page.objectUrl = state.objectUrl;
    page.sourceWidth = state.sourceWidth;
    page.sourceHeight = state.sourceHeight;
    page.backgroundDirty = state.backgroundDirty;
    page.chunkCount = state.currentChunkCount;
    page.chunkSet = state.currentChunkSet;
    page.createdAt = state.currentPageCreatedAt;
    page.placements = state.placements.map(clonePlacement);
    page.slots = normalizeSlots(state.slots, grid.cols * grid.rows);
    page.images = state.images.map((image) => ({ ...image }));
    page.nextZ = state.nextZ;
    page.loaded = true;
    if (page.sourceBlob) {
      page.background = {
        name: (clean(page.sourceFile?.name) || clean(page.background?.name) || "background.webp").slice(0, 180),
        type: clean(page.sourceBlob.type || page.sourceFile?.type || page.background?.type) || "image/webp",
        size: page.sourceBlob.size,
        chunkCount: page.chunkCount,
        chunkSet: page.chunkSet,
        width: page.sourceWidth,
        height: page.sourceHeight,
      };
    } else if (!page.background?.chunkSet) {
      page.background = null;
    }
    return page;
  }

  function cloneHistoryPage(page) {
    return {
      ...page,
      placements: (page.placements || []).map(clonePlacement),
      slots: (page.slots || []).map((slot) => ({
        ...slot,
        crop: slot.crop ? { ...slot.crop } : slot.crop,
      })),
      images: (page.images || []).map((image) => ({ ...image })),
    };
  }

  function historySnapshot() {
    captureCurrentPage();
    return {
      currentPageId: state.currentPageId,
      pages: state.pages.map(cloneHistoryPage),
    };
  }

  function updateHistoryUi(message = "") {
    if (undoButton) undoButton.disabled = state.undoStack.length === 0 || state.historyApplying;
    if (redoButton) redoButton.disabled = state.redoStack.length === 0 || state.historyApplying;
    if (historyStatus && message) historyStatus.textContent = message;
  }

  function recordHistory() {
    if (state.historyApplying) return;
    state.undoStack.push(historySnapshot());
    if (state.undoStack.length > 30) state.undoStack.shift();
    state.redoStack = [];
    updateHistoryUi();
  }

  function restoreHistoryUrls() {
    state.pages.forEach((page) => {
      if (page.sourceBlob) page.objectUrl = URL.createObjectURL(page.sourceBlob);
      (page.images || []).forEach((image) => {
        if (image.blob) image.objectUrl = URL.createObjectURL(image.blob);
      });
    });
  }

  async function restoreHistorySnapshot(snapshot) {
    state.pages = snapshot.pages.map(cloneHistoryPage);
    state.currentPageId = snapshot.currentPageId;
    state.selectedId = "";
    state.selectedSlots = new Set();
    state.slotSelectMode = false;
    restoreHistoryUrls();
    const page = activePage() || state.pages[0];
    if (page) await applyPage(page);
    updateSaveUi("편집 내용을 복원했습니다. 저장하려면 저장 버튼을 눌러 주세요.");
    updateCustomPrintUi();
  }

  async function moveHistory(direction) {
    const source = direction === "undo" ? state.undoStack : state.redoStack;
    const target = direction === "undo" ? state.redoStack : state.undoStack;
    if (!source.length || state.historyApplying) return;
    const current = historySnapshot();
    const snapshot = source.pop();
    target.push(current);
    state.historyApplying = true;
    updateHistoryUi();
    try {
      await restoreHistorySnapshot(snapshot);
      updateHistoryUi(direction === "undo" ? "한 단계 되돌렸습니다." : "되돌린 작업을 다시 실행했습니다.");
    } catch (error) {
      console.error("바인더 편집 이력 복원 실패", error);
      updateHistoryUi("편집 이력을 복원하지 못했습니다.");
    } finally {
      state.historyApplying = false;
      updateHistoryUi();
    }
  }

  function clearHistory() {
    state.undoStack = [];
    state.redoStack = [];
    updateHistoryUi("새 작업을 시작했습니다.");
  }

  function releasePageObjectUrls() {
    const urls = new Set(state.pages.map((page) => page.objectUrl).filter(Boolean));
    state.pages.forEach((page) => {
      (page.images || []).forEach((image) => {
        if (image.objectUrl) urls.add(image.objectUrl);
      });
    });
    state.images.forEach((image) => {
      if (image.objectUrl) urls.add(image.objectUrl);
    });
    if (state.objectUrl) urls.add(state.objectUrl);
    if (state.artObjectUrl) urls.add(state.artObjectUrl);
    urls.forEach((url) => URL.revokeObjectURL(url));
    state.artObjectUrl = "";
  }

  function selectedSlotIndexes() {
    const count = selectedGrid().cols * selectedGrid().rows;
    return [...state.selectedSlots]
      .filter((index) => Number.isInteger(index) && index >= 0 && index < count)
      .sort((a, b) => a - b);
  }

  function quickSelectedSlotIndex() {
    const selected = selectedSlotIndexes();
    if (selected.length === 1) return selected[0];
    const placement = selectedPlacement();
    return Number.isInteger(placement?.slotIndex) ? placement.slotIndex : -1;
  }

  function updateQuickEditorUi(message = "") {
    const index = quickSelectedSlotIndex();
    const slot = index >= 0 ? state.slots[index] : null;
    const placement = selectedPlacement();
    if (quickCardButton) quickCardButton.disabled = !state.pages.length;
    if (quickEmptyButton) quickEmptyButton.disabled = index < 0 || slot?.type === "empty";
    if (quickVariantButton) {
      quickVariantButton.disabled = !placement || !Number.isInteger(placement.slotIndex);
      const label = quickVariantButton.querySelector("strong");
      if (label) {
        const current = clean(placement?.card?.printVariant) || "normal";
        label.textContent = placement && current !== "normal"
          ? `버전 · ${variantLabel(current)}`
          : "버전 고르기";
      }
    }
    if (quickSourceButton) {
      const sourceUrl = clean(placement?.card?.sourceUrl);
      quickSourceButton.hidden = !sourceUrl;
      quickSourceButton.disabled = !sourceUrl;
      quickSourceButton.textContent = sourceUrl
        ? `${clean(placement?.card?.sourceLabel) || "원본 도감"}에서 보기`
        : "원본 도감에서 보기";
    }
    if (!quickSlotStatus) return;
    if (message) {
      quickSlotStatus.textContent = message;
      return;
    }
    if (index < 0) {
      quickSlotStatus.textContent = "바인더에서 원하는 칸을 눌러 선택하세요.";
      return;
    }
    const typeLabel = slot?.type === "card" ? "카드" : slot?.type === "image" ? "사진" : "빈칸";
    quickSlotStatus.textContent = `${index + 1}번 칸 선택 · ${typeLabel}`;
  }

  function selectQuickSlot(index) {
    const count = selectedGrid().cols * selectedGrid().rows;
    if (!Number.isInteger(index) || index < 0 || index >= count) return;
    state.slotSelectMode = false;
    state.selectedSlots = new Set([index]);
    const slot = state.slots[index];
    state.selectedId = slot?.type === "card" ? clean(slot.placementId) : "";
    renderSlotLayer();
    updateEditorUi();
    updateQuickEditorUi();
    if (normalize(searchInput.value) && state.catalog) renderSearchResults(searchInput.value);
  }

  function readPendingCardTransfer() {
    let payload = null;
    try {
      payload = JSON.parse(window.sessionStorage.getItem(PENDING_CARD_STORAGE_KEY) || "null");
    } catch {
      payload = null;
    }
    if (!payload || typeof payload !== "object") return null;
    const createdAt = Number(payload.createdAt) || 0;
    if (createdAt && Date.now() - createdAt > PENDING_CARD_MAX_AGE_MS) {
      window.sessionStorage.removeItem(PENDING_CARD_STORAGE_KEY);
      return null;
    }
    const name = clean(payload.name);
    const image = clean(payload.image);
    if (!name || !image) return null;
    return {
      name,
      image,
      setText: clean(payload.setText),
      numberText: clean(payload.numberText),
      meta: clean(payload.meta),
      sourceLabel: clean(payload.sourceLabel) || "도감",
      sourceUrl: clean(payload.sourceUrl),
    };
  }

  function clearPendingCardTransfer() {
    try {
      window.sessionStorage.removeItem(PENDING_CARD_STORAGE_KEY);
    } catch {
      // Session storage can be unavailable in strict privacy modes.
    }
    state.pendingCard = null;
    state.pendingResolvedCard = null;
  }

  function normalizedImageIdentity(value) {
    const raw = clean(value);
    if (!raw) return "";
    try {
      const url = new URL(raw, window.location.href);
      return decodeURIComponent(url.pathname).toLowerCase();
    } catch {
      return raw.split("?")[0].split("#")[0].toLowerCase();
    }
  }

  function normalizedNumberIdentity(value) {
    const raw = clean(value).toLowerCase().replace(/\s+/g, "");
    const direct = raw.match(/0*(\d+)(?:\/\d+)?/);
    return direct ? String(Number(direct[1])) : raw;
  }

  async function resolvePendingCardTransfer(payload) {
    if (!payload) return null;
    let match = null;
    try {
      const catalog = await ensureCatalog();
      const imageKey = normalizedImageIdentity(payload.image);
      if (imageKey) {
        match = catalog.find((card) =>
          normalizedImageIdentity(card.image) === imageKey ||
          normalizedImageIdentity(card.normalImage) === imageKey
        ) || null;
      }

      if (!match) {
        const wantedName = normalize(payload.name);
        const wantedNumber = normalizedNumberIdentity(payload.numberText || payload.meta);
        const wantedSet = normalize(payload.setText);
        const candidates = catalog.filter((card) => normalize(card.name) === wantedName);
        match = candidates.find((card) => {
          const cardNumberKey = normalizedNumberIdentity(card.cardNumber);
          const setHaystack = normalize([card.setCode, card.setTitle].filter(Boolean).join(" "));
          const numberOk = !wantedNumber || wantedNumber === cardNumberKey;
          const setOk = !wantedSet || setHaystack.includes(wantedSet) || wantedSet.includes(normalize(card.setCode));
          return numberOk && setOk;
        }) || candidates.find((card) =>
          !wantedNumber || normalizedNumberIdentity(card.cardNumber) === wantedNumber
        ) || null;
      }
    } catch (error) {
      console.warn("도감 카드 원본 확인 실패", error);
    }

    const resolved = match
      ? { ...match }
      : {
          key: "",
          customDexKey: "",
          name: payload.name,
          setCode: payload.setText,
          setTitle: payload.setText,
          cardNumber: payload.numberText || payload.meta,
          rarity: "",
          image: payload.image,
          normalImage: payload.image,
          printVariant: "normal",
          variantImageFile: "",
        };
    resolved.sourceUrl = payload.sourceUrl;
    resolved.sourceLabel = payload.sourceLabel;
    return resolved;
  }

  function closeCardAddDialog({ discard = false } = {}) {
    if (discard) clearPendingCardTransfer();
    if (!cardAddDialog) return;
    if (typeof cardAddDialog.close === "function" && cardAddDialog.open) cardAddDialog.close();
    else cardAddDialog.removeAttribute("open");
  }

  function renderCardAddBinderOptions() {
    if (!cardAddBinderSelect) return;
    const previous = clean(cardAddBinderSelect.value);
    cardAddBinderSelect.replaceChildren();

    const createOption = document.createElement("option");
    createOption.value = "__new__";
    createOption.textContent = "새 바인더 만들기";
    cardAddBinderSelect.append(createOption);

    state.savedBinders.forEach((binder) => {
      const option = document.createElement("option");
      option.value = binder.id;
      option.textContent = [
        binder.title || "커스텀 바인더",
        binder.pageCount ? `${binder.pageCount}페이지` : "",
      ].filter(Boolean).join(" · ");
      cardAddBinderSelect.append(option);
    });

    const preferred =
      (state.currentBinderId && state.savedBinders.some((binder) => binder.id === state.currentBinderId)
        ? state.currentBinderId
        : "") ||
      (previous && [...cardAddBinderSelect.options].some((option) => option.value === previous)
        ? previous
        : "") ||
      state.savedBinders[0]?.id ||
      "__new__";
    cardAddBinderSelect.value = preferred;
  }

  function renderCardAddPageOptions() {
    if (!cardAddPageSelect) return;
    const previous = clean(cardAddPageSelect.value);
    cardAddPageSelect.replaceChildren();
    state.pages.forEach((page, index) => {
      const option = document.createElement("option");
      option.value = page.id;
      option.textContent = page.title || pageTitle(index);
      cardAddPageSelect.append(option);
    });
    cardAddPageSelect.value =
      state.pages.some((page) => page.id === previous)
        ? previous
        : state.currentPageId || state.pages[0]?.id || "";
  }

  function renderCardAddSlotOptions() {
    if (!cardAddSlotSelect) return;
    cardAddSlotSelect.replaceChildren();
    const page = activePage();
    const slots = normalizeSlots(state.slots, selectedGrid().cols * selectedGrid().rows);
    slots.forEach((slot, index) => {
      const option = document.createElement("option");
      option.value = String(index);
      const placement = slot.type === "card"
        ? state.placements.find((item) => item.id === slot.placementId)
        : null;
      const label = slot.type === "empty"
        ? "빈칸"
        : slot.type === "image"
          ? "사진"
          : placement?.card?.name || "카드";
      option.textContent = `${index + 1}번 · ${label}`;
      cardAddSlotSelect.append(option);
    });
    const firstEmpty = slots.findIndex((slot) => slot.type === "empty");
    cardAddSlotSelect.value = String(firstEmpty >= 0 ? firstEmpty : 0);
    if (cardAddStatus) {
      cardAddStatus.textContent = page
        ? `${page.title || pageTitle(activePageIndex())} · ${firstEmpty >= 0 ? "첫 빈칸을 선택했습니다." : "빈칸이 없어 기존 칸을 선택하면 교체됩니다."}`
        : "";
    }
  }

  async function selectCardAddBinder(value) {
    const target = clean(value);
    if (target === "__new__") {
      if (state.currentBinderId) {
        resetEditor(false);
      }
      if (!clean(titleInput.value)) titleInput.value = "새 바인더";
      renderCardAddPageOptions();
      renderCardAddSlotOptions();
      return;
    }
    if (!target || target === state.currentBinderId) {
      renderCardAddPageOptions();
      renderCardAddSlotOptions();
      return;
    }
    if (cardAddStatus) cardAddStatus.textContent = "바인더를 불러오는 중…";
    await loadSavedBinder(target);
    renderCardAddPageOptions();
    renderCardAddSlotOptions();
  }

  async function openPendingCardDialog() {
    if (!cardAddDialog) return;
    const payload = readPendingCardTransfer();
    if (!payload) return;
    state.pendingCard = payload;
    state.pendingResolvedCard = await resolvePendingCardTransfer(payload);
    activateTab("custom", false);

    if (cardAddImage) {
      cardAddImage.src = state.pendingResolvedCard?.image || payload.image;
      cardAddImage.alt = `${payload.name} 카드`;
    }
    if (cardAddName) cardAddName.textContent = payload.name;
    if (cardAddMeta) {
      cardAddMeta.textContent = [
        payload.setText,
        payload.numberText || payload.meta,
        payload.sourceLabel,
      ].filter(Boolean).join(" · ");
    }

    renderCardAddBinderOptions();
    await selectCardAddBinder(cardAddBinderSelect?.value || "__new__");

    if (typeof cardAddDialog.showModal === "function") {
      if (!cardAddDialog.open) cardAddDialog.showModal();
    } else {
      cardAddDialog.setAttribute("open", "");
    }
  }

  async function confirmPendingCardPlacement() {
    if (!state.pendingResolvedCard || !cardAddSlotSelect || state.saving) return;
    const pageId = clean(cardAddPageSelect?.value);
    if (pageId && pageId !== state.currentPageId) {
      await switchPage(pageId);
    }
    const slotIndex = Number(cardAddSlotSelect.value);
    if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex >= state.slots.length) return;

    const slot = state.slots[slotIndex];
    if (slot?.type !== "empty") {
      const ok = window.confirm(`${slotIndex + 1}번 칸의 기존 내용을 선택한 카드로 교체할까요?`);
      if (!ok) return;
    }

    const entry = replaceSlotWithCard(state.pendingResolvedCard, slotIndex);
    if (!entry) return;
    state.selectedSlots = new Set([slotIndex]);
    state.selectedId = entry.id;
    renderSlotLayer();
    renderPlacements();
    updateEditorUi();
    updateQuickEditorUi(`${entry.card.name}을(를) ${slotIndex + 1}번 칸에 넣었습니다.`);

    if (!clean(titleInput.value)) {
      titleInput.value = state.pendingCard?.sourceLabel
        ? `${state.pendingCard.sourceLabel} 바인더`
        : "새 바인더";
    }

    if (state.user && state.firebase) {
      if (cardAddStatus) cardAddStatus.textContent = "바인더에 저장하는 중…";
      await saveCurrentBinder();
      if (cardAddStatus) cardAddStatus.textContent = "바인더에 추가하고 저장했습니다.";
    } else {
      updateSaveUi("카드는 넣었습니다. 로그인하면 이 바인더를 저장할 수 있습니다.");
    }

    clearPendingCardTransfer();
    closeCardAddDialog();
  }

  function openSelectedCardSource() {
    const url = clean(selectedPlacement()?.card?.sourceUrl);
    if (!url) return;
    window.open(url, "_blank", "noopener");
  }

  function updateArtUi(message = "") {
    const selected = selectedSlotIndexes();
    const hasSelection = selected.length > 0;
    if (slotSelectToggle) {
      slotSelectToggle.textContent = state.slotSelectMode
        ? "슬롯 선택 완료"
        : "슬롯 선택 시작";
      slotSelectToggle.classList.toggle("is-active", state.slotSelectMode);
    }
    if (artApplyButton) artApplyButton.disabled = !state.artBlob || !hasSelection;
    if (slotClearButton) slotClearButton.disabled = !hasSelection;
    if (slotSelectionClearButton) slotSelectionClearButton.disabled = !hasSelection;
    if (artStatus) {
      artStatus.textContent = message || (
        hasSelection
          ? `${selected.length}칸 선택됨 · 이미지 채우기 또는 비우기를 선택하세요.`
          : state.artBlob
            ? "미리보기에서 원하는 슬롯을 눌러 선택하세요."
            : "이미지를 고른 뒤 미리보기의 원하는 슬롯을 눌러 선택하세요."
      );
    }
    previewStage.classList.toggle("is-slot-selecting", state.slotSelectMode);
  }

  function setSlotSelectMode(enabled) {
    state.slotSelectMode = Boolean(enabled);
    if (state.slotSelectMode && state.backgroundTileMoveMode) {
      state.backgroundTileMoveMode = false;
    }
    if (!state.slotSelectMode) state.selectedSlots = new Set(selectedSlotIndexes());
    updateArtUi();
    renderSlotLayer();
  }

  function toggleSlotSelection(index) {
    if (!state.slotSelectMode) return;
    if (state.selectedSlots.has(index)) state.selectedSlots.delete(index);
    else state.selectedSlots.add(index);
    renderSlotLayer();
    updateArtUi();
    if (normalize(searchInput.value) && state.catalog) renderSearchResults(searchInput.value);
  }

  function selectAllSlots() {
    const count = selectedGrid().cols * selectedGrid().rows;
    state.selectedSlots = new Set(Array.from({ length: count }, (_, index) => index));
    state.slotSelectMode = true;
    state.backgroundTileMoveMode = false;
    renderSlotLayer();
    updateArtUi();
    if (normalize(searchInput.value) && state.catalog) renderSearchResults(searchInput.value);
  }

  function clearSlotSelection() {
    state.selectedSlots.clear();
    renderSlotLayer();
    updateArtUi();
    if (normalize(searchInput.value) && state.catalog) renderSearchResults(searchInput.value);
  }

  function applyCropStyle(node, source, crop) {
    if (!source?.objectUrl) return;
    const safe = crop || { x: 0, y: 0, width: 1, height: 1 };
    const width = Math.max(0.0001, Math.min(1, Number(safe.width) || 1));
    const height = Math.max(0.0001, Math.min(1, Number(safe.height) || 1));
    const x = Math.max(0, Math.min(1 - width, Number(safe.x) || 0));
    const y = Math.max(0, Math.min(1 - height, Number(safe.y) || 0));
    const posX = width >= 0.9999 ? 0 : (x / (1 - width)) * 100;
    const posY = height >= 0.9999 ? 0 : (y / (1 - height)) * 100;
    node.style.backgroundImage = `url("${source.objectUrl.replaceAll('"', "%22")}")`;
    node.style.backgroundSize = `${100 / width}% ${100 / height}%`;
    node.style.backgroundPosition = `${posX}% ${posY}%`;
    node.style.backgroundRepeat = "no-repeat";
  }

  function pruneUnusedImages() {
    const used = new Set(
      state.slots
        .flatMap((slot) => [
          slot.type === "image" ? clean(slot.imageId) : "",
          slot.type === "card" ? clean(slot.underlayImageId) : "",
        ])
        .filter(Boolean),
    );
    const keep = [];
    state.images.forEach((image) => {
      if (used.has(image.id)) {
        keep.push(image);
        return;
      }
      if (image.chunkSet) state.orphanChunkSets.add(image.chunkSet);
      if (image.objectUrl) URL.revokeObjectURL(image.objectUrl);
    });
    state.images = keep;
  }

  function removeCardAtSlot(index) {
    const slot = state.slots[index];
    if (slot?.type !== "card") return;
    state.placements = state.placements.filter(
      (entry) => entry.id !== slot.placementId && entry.slotIndex !== index,
    );
  }

  function clearSelectedSlots() {
    recordHistory();
    const selected = selectedSlotIndexes();
    if (!selected.length) return;
    selected.forEach((index) => {
      const previousSlot = normalizeSlot(state.slots[index], index);
      const restoredUnderlay = imageUnderlaySlot(previousSlot, index);
      removeCardAtSlot(index);
      state.slots[index] = restoredUnderlay.type === "image"
        ? { ...restoredUnderlay }
        : { index, type: "empty" };
    });
    pruneUnusedImages();
    state.selectedId = "";
    state.selectedSlots.clear();
    renderSlotLayer();
    renderPlacements();
    captureCurrentPage();
    updateArtUi("선택한 슬롯을 비웠습니다.");
  }

  function backgroundTileCount() {
    return state.slots.reduce(
      (count, slot, index) => count + (imageUnderlaySlot(slot, index).type === "image" ? 1 : 0),
      0,
    );
  }

  function updateBackgroundMoveUi(message = "") {
    const count = backgroundTileCount();
    if (!count && state.backgroundTileMoveMode) state.backgroundTileMoveMode = false;
    previewStage.classList.toggle("is-background-move", state.backgroundTileMoveMode);
    if (backgroundMoveToggle) {
      backgroundMoveToggle.disabled = count === 0;
      backgroundMoveToggle.setAttribute("aria-pressed", state.backgroundTileMoveMode ? "true" : "false");
      backgroundMoveToggle.textContent = state.backgroundTileMoveMode
        ? "배경 조각 이동 끝내기"
        : "배경 조각 이동 시작";
      backgroundMoveToggle.classList.toggle("is-active", state.backgroundTileMoveMode);
    }
    if (quickBackgroundButton) {
      quickBackgroundButton.disabled = count === 0;
      quickBackgroundButton.setAttribute("aria-pressed", state.backgroundTileMoveMode ? "true" : "false");
      quickBackgroundButton.classList.toggle("is-active", state.backgroundTileMoveMode);
      const label = quickBackgroundButton.querySelector("strong");
      if (label) label.textContent = state.backgroundTileMoveMode ? "배경 이동 끝" : "배경 이동";
    }
    if (!backgroundMoveStatus) return;
    backgroundMoveStatus.textContent = message || (
      count
        ? state.backgroundTileMoveMode
          ? `배경 조각 ${count}개 · 조각을 드래그하면 빈칸으로 이동하고, 다른 배경에 놓으면 서로 교환합니다. 카드는 움직이지 않습니다.`
          : `현재 페이지에 움직일 수 있는 배경 조각이 ${count}개 있습니다.`
        : "스캔 또는 확장 이미지를 넣으면 배경 조각 이동을 사용할 수 있습니다."
    );
  }

  function setBackgroundTileMoveMode(enabled) {
    state.backgroundTileMoveMode = Boolean(enabled) && backgroundTileCount() > 0;
    if (state.backgroundTileMoveMode) {
      state.slotSelectMode = false;
      state.selectedSlots.clear();
      state.selectedId = "";
    }
    renderSlotLayer();
    renderPlacements();
    updateEditorUi();
    updateQuickEditorUi(
      state.backgroundTileMoveMode
        ? "배경 조각 이동 모드 · 배경을 드래그해 재배치하세요."
        : "배경 조각 이동 모드를 종료했습니다.",
    );
  }

  function moveBackgroundTile(originIndex, targetIndex) {
    const count = selectedGrid().cols * selectedGrid().rows;
    if (
      originIndex < 0 || targetIndex < 0 ||
      originIndex >= count || targetIndex >= count ||
      originIndex === targetIndex
    ) return false;

    const originUnderlay = imageUnderlaySlot(state.slots[originIndex], originIndex);
    if (originUnderlay.type !== "image") return false;
    const targetUnderlay = imageUnderlaySlot(state.slots[targetIndex], targetIndex);

    const originSlot = normalizeSlot(state.slots[originIndex], originIndex);
    const targetSlot = normalizeSlot(state.slots[targetIndex], targetIndex);
    state.slots[originIndex] = slotWithImageUnderlay(originSlot, originIndex, targetUnderlay);
    state.slots[targetIndex] = slotWithImageUnderlay(targetSlot, targetIndex, originUnderlay);

    pruneUnusedImages();
    renderSlotLayer();
    renderPlacements();
    captureCurrentPage();
    updateSaveUi();
    updateCustomPrintUi();
    updateBackgroundMoveUi(
      targetUnderlay.type === "image"
        ? `${originIndex + 1}번과 ${targetIndex + 1}번 배경 조각을 서로 바꿨습니다.`
        : `${originIndex + 1}번 배경 조각을 ${targetIndex + 1}번 칸으로 옮겼습니다.`,
    );
    return true;
  }

  function startBackgroundTileDrag(node, originIndex, event) {
    if (
      !state.backgroundTileMoveMode ||
      state.slotSelectMode ||
      activePlacementDrag ||
      activeBackgroundDrag
    ) return;
    const underlay = imageUnderlaySlot(state.slots[originIndex], originIndex);
    if (underlay.type !== "image") return;
    if (event.button !== undefined && event.button !== 0) return;

    event.preventDefault();
    event.stopPropagation();

    const rect = node.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const ghost = node.cloneNode(true);
    ghost.classList.add("studio-background-drag-ghost");
    ghost.classList.remove("is-selected", "is-background-drag-target");
    ghost.style.width = `${rect.width}px`;
    ghost.style.height = `${rect.height}px`;
    ghost.style.left = `${rect.left}px`;
    ghost.style.top = `${rect.top}px`;
    document.body.append(ghost);

    const pointerId = event.pointerId;
    const startX = event.clientX;
    const startY = event.clientY;
    const offsetX = event.clientX - rect.left;
    const offsetY = event.clientY - rect.top;
    let lastX = event.clientX;
    let lastY = event.clientY;
    let moved = false;

    node.classList.add("is-background-drag-source");
    previewStage.classList.add("is-background-dragging");

    const clearTarget = () => {
      slotLayer.querySelectorAll(".is-background-drag-target").forEach((item) =>
        item.classList.remove("is-background-drag-target")
      );
    };

    const cleanup = () => {
      window.removeEventListener("pointermove", move, true);
      window.removeEventListener("pointerup", finish, true);
      window.removeEventListener("pointercancel", cancel, true);
      clearTarget();
      node.classList.remove("is-background-drag-source");
      previewStage.classList.remove("is-background-dragging");
      ghost.remove();
      activeBackgroundDrag = null;
    };

    const move = (moveEvent) => {
      if (moveEvent.pointerId !== pointerId) return;
      moveEvent.preventDefault();
      lastX = moveEvent.clientX;
      lastY = moveEvent.clientY;
      if (Math.hypot(lastX - startX, lastY - startY) > 4) moved = true;
      ghost.style.left = `${lastX - offsetX}px`;
      ghost.style.top = `${lastY - offsetY}px`;
      clearTarget();
      const targetIndex = slotIndexAtPoint(lastX, lastY);
      if (targetIndex >= 0 && targetIndex !== originIndex) {
        slotLayer.querySelector(`[data-slot-index="${targetIndex}"]`)?.classList.add("is-background-drag-target");
      }
    };

    const finish = (upEvent) => {
      if (upEvent.pointerId !== pointerId) return;
      upEvent.preventDefault();
      lastX = upEvent.clientX;
      lastY = upEvent.clientY;
      const targetIndex = slotIndexAtPoint(lastX, lastY);
      if (moved && targetIndex >= 0 && targetIndex !== originIndex) {
        moveBackgroundTile(originIndex, targetIndex);
      } else {
        updateBackgroundMoveUi("배경 조각을 다른 칸 위에 놓으면 이동하거나 서로 바뀝니다.");
      }
      cleanup();
    };

    const cancel = (cancelEvent) => {
      if (cancelEvent.pointerId !== pointerId) return;
      cancelEvent.preventDefault();
      updateBackgroundMoveUi("배경 조각 이동을 취소했습니다.");
      cleanup();
    };

    activeBackgroundDrag = { originIndex, ghost };
    window.addEventListener("pointermove", move, true);
    window.addEventListener("pointerup", finish, true);
    window.addEventListener("pointercancel", cancel, true);
  }

  function renderSlotLayer() {
    if (!slotLayer) return;
    const { cols, rows } = selectedGrid();
    const count = cols * rows;
    state.slots = normalizeSlots(state.slots, count);
    slotLayer.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
    slotLayer.style.gridTemplateRows = `repeat(${rows}, 1fr)`;
    const nodes = state.slots.map((slot) => {
      const node = document.createElement("button");
      node.type = "button";
      node.className = `studio-custom-slot is-${slot.type}`;
      node.classList.toggle("is-selected", state.selectedSlots.has(slot.index));
      node.dataset.slotIndex = String(slot.index);
      node.dataset.slotType = slot.type;
      node.setAttribute("aria-label", `${slot.index + 1}번 슬롯 · ${slot.type}`);
      const underlay = imageUnderlaySlot(slot, slot.index);
      const hasBackgroundUnderlay = underlay.type === "image";
      node.classList.toggle("has-background-underlay", hasBackgroundUnderlay);
      if (hasBackgroundUnderlay) {
        applyCropStyle(node, imageSourceById(underlay.imageId), underlay.crop);
        node.addEventListener("pointerdown", (event) =>
          startBackgroundTileDrag(node, slot.index, event)
        );
      }
      node.addEventListener("dragover", (event) => {
        if (!state.candidateDrag) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = "copy";
        node.classList.add("is-candidate-drop-target");
      });
      node.addEventListener("dragleave", () => {
        node.classList.remove("is-candidate-drop-target");
      });
      node.addEventListener("drop", (event) => {
        if (!state.candidateDrag) return;
        event.preventDefault();
        event.stopPropagation();
        const dragged = state.candidateDrag;
        state.candidateDrag = null;
        node.classList.remove("is-candidate-drop-target");
        replaceSlotWithCard(dragged.card, slot.index);
        state.photoReview?.delete(slot.index);
        renderPhotoRecognitionReview();
        updatePhotoImportUi(String(slot.index + 1) + "번 슬롯에 후보 카드를 넣었습니다.");
      });
      node.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        if (state.backgroundTileMoveMode) return;
        if (state.slotSelectMode) {
          toggleSlotSelection(slot.index);
          return;
        }
        selectQuickSlot(slot.index);
      });
      if (slot.type !== "empty") {
        const removeButton = document.createElement("span");
        removeButton.className = "studio-slot-remove";
        removeButton.setAttribute("role", "button");
        removeButton.tabIndex = 0;
        removeButton.setAttribute("aria-label", `${slot.index + 1}번 칸 비우기`);
        removeButton.textContent = "×";
        const clear = (event) => {
          event.preventDefault();
          event.stopPropagation();
          state.selectedSlots = new Set([slot.index]);
          clearQuickSlot();
        };
        removeButton.addEventListener("click", clear);
        removeButton.addEventListener("keydown", (event) => {
          if (event.key === "Enter" || event.key === " ") clear(event);
        });
        node.append(removeButton);
      }
      const reviewMatches = slot.type === "card" ? null : state.photoReview?.get(slot.index);
      if (reviewMatches?.length) {
        const badge = document.createElement("span");
        badge.className = "studio-slot-review-badge";
        badge.setAttribute("role", "button");
        badge.tabIndex = 0;
        badge.textContent = `후보 ${reviewMatches.length}`;
        badge.setAttribute("aria-label", `${slot.index + 1}번 칸 후보 ${reviewMatches.length}장 보기`);
        const open = (event) => {
          event.preventDefault();
          event.stopPropagation();
          openSlotCandidateSheet(slot.index);
        };
        badge.addEventListener("click", open);
        badge.addEventListener("pointerdown", (event) => event.stopPropagation());
        badge.addEventListener("keydown", (event) => {
          if (event.key === "Enter" || event.key === " ") open(event);
        });
        node.append(badge);
      }
      return node;
    });
    slotLayer.replaceChildren(...nodes);
    updateArtUi();
    updateQuickEditorUi();
    updateBackgroundMoveUi();
  }

  function renderPageControls() {
    const index = activePageIndex();
    const total = Math.max(1, state.pages.length);
    if (pagePosition) pagePosition.textContent = `${index + 1} / ${total}`;
    if (pagePreviewLabel) pagePreviewLabel.textContent = pageTitle(index);
    if (pagePrevButton) pagePrevButton.disabled = index <= 0 || state.switchingPage;
    if (pageNextButton) pageNextButton.disabled = index >= total - 1 || state.switchingPage;
    if (pageLeftButton) pageLeftButton.disabled = index <= 0 || state.switchingPage;
    if (pageRightButton) pageRightButton.disabled = index >= total - 1 || state.switchingPage;
    if (pageDeleteButton) pageDeleteButton.disabled = total <= 1 || state.switchingPage;
    if (pageDuplicateButton) pageDuplicateButton.disabled = total >= MAX_BINDER_PAGES || state.switchingPage;
    if (pageAddButton) pageAddButton.disabled = total >= MAX_BINDER_PAGES || state.switchingPage;
    if (!pageList) return;
    pageList.replaceChildren(...state.pages.map((page, pageIndex) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "studio-custom-page-chip";
      button.classList.toggle("is-active", page.id === state.currentPageId);
      button.dataset.pageId = page.id;
      button.textContent = String(pageIndex + 1);
      button.title = pageTitle(pageIndex);
      button.addEventListener("pointerdown", (event) => {
        if (!activePlacementDrag || page.id === state.currentPageId) return;
        event.preventDefault();
        event.stopPropagation();
        void activePlacementDrag.switchPage(page.id, "tap");
      });
      button.addEventListener("click", (event) => {
        if (activePlacementDrag) {
          event.preventDefault();
          event.stopPropagation();
          return;
        }
        void switchPage(page.id);
      });
      return button;
    }));
    const activeChip = [...pageList.querySelectorAll(".studio-custom-page-chip")]
      .find((button) => button.dataset.pageId === state.currentPageId);
    if (activeChip) {
      window.requestAnimationFrame(() => {
        activeChip.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
      });
    }
  }

  async function hydratePageBackground(page) {
    if (!page || page.sourceBlob || !page.background?.chunkSet || !state.currentBinderId) return;
    const reference = binderRef(state.currentBinderId);
    const blob = await readBackgroundBlob(reference, page.background);
    page.sourceBlob = blob;
    page.sourceFile = {
      name: clean(page.background.name) || "saved-background.webp",
      type: clean(page.background.type) || blob.type,
      size: blob.size,
    };
    page.sourceWidth = Number(page.background.width) || 0;
    page.sourceHeight = Number(page.background.height) || 0;
    page.chunkCount = Number(page.background.chunkCount) || 0;
    page.chunkSet = clean(page.background.chunkSet);
    page.objectUrl = URL.createObjectURL(blob);
  }

  async function hydrateImageSource(image) {
    if (!image || image.blob || !image.chunkSet || !state.currentBinderId) return image;
    const reference = binderRef(state.currentBinderId);
    const blob = await readBackgroundBlob(reference, image);
    image.blob = blob;
    image.size = image.size || blob.size;
    image.type = clean(image.type) || blob.type || "image/webp";
    image.objectUrl = URL.createObjectURL(blob);
    image.dirty = false;
    return image;
  }

  async function hydratePageImages(page) {
    if (!page) return;
    const images = Array.isArray(page.images) ? page.images : [];
    for (const image of images) {
      await hydrateImageSource(image);
    }
  }

  async function applyPage(page) {
    if (!page) return;
    await hydratePageBackground(page);
    await hydratePageImages(page);
    const value = `${page.grid?.cols || 3}x${page.grid?.rows || 4}`;
    const input = gridInputs.find((item) => item.value === value)
      || gridInputs.find((item) => item.value === "3x4");
    if (input) input.checked = true;

    state.currentPageId = page.id;
    state.currentPageCreatedAt = page.createdAt || null;
    state.currentChunkCount = Number(page.chunkCount) || 0;
    state.currentChunkSet = clean(page.chunkSet);
    state.sourceBlob = page.sourceBlob || null;
    state.sourceFile = page.sourceFile || null;
    state.objectUrl = page.objectUrl || "";
    state.sourceWidth = Number(page.sourceWidth) || 0;
    state.sourceHeight = Number(page.sourceHeight) || 0;
    state.backgroundDirty = Boolean(page.backgroundDirty);
    state.placements = (page.placements || []).map(clonePlacement);
    state.slots = normalizeSlots(page.slots, selectedGrid().cols * selectedGrid().rows);
    state.images = (page.images || []).map((image) => ({ ...image }));
    state.selectedSlots.clear();
    state.slotSelectMode = false;
    state.nextZ = Math.max(
      Number(page.nextZ) || 1,
      Math.max(0, ...state.placements.map((entry) => Number(entry.z) || 0)) + 1,
    );
    state.selectedId = "";

    if (state.objectUrl) {
      previewImage.src = state.objectUrl;
      previewImage.alt = clean(state.sourceFile?.name) || pageTitle(activePageIndex());
      fileLabel.textContent = clean(state.sourceFile?.name) || "배경 이미지";
      imageMeta.textContent = state.sourceWidth && state.sourceHeight
        ? `${state.sourceWidth.toLocaleString("ko-KR")} × ${state.sourceHeight.toLocaleString("ko-KR")}px · 현재 페이지`
        : "저장된 배경 이미지";
    } else {
      previewImage.removeAttribute("src");
      previewImage.removeAttribute("alt");
      fileLabel.textContent = "이미지를 선택하거나 여기에 놓으세요";
      imageMeta.textContent = "선택 사항 · PNG · JPG · WEBP · 최대 10MB";
    }

    previewEmpty.hidden = true;
    previewWrap.hidden = false;
    renderGrid();
    inferPlacementSlots();
    renderPlacements();
    renderSlotLayer();
    if (state.sourceWidth && state.sourceHeight) {
      updateRatioNote(state.sourceWidth, state.sourceHeight);
    } else {
      ratioNote.textContent = "배경 없이 카드만 배치할 수도 있습니다.";
      ratioNote.className = "studio-custom-ratio-note";
    }
    renderPageControls();
    updateArtUi();
    updateSaveUi();
    updateCustomPrintUi();
  }

  async function switchPage(pageId) {
    if (state.switchingPage || pageId === state.currentPageId) return;
    const target = state.pages.find((page) => page.id === pageId);
    if (!target) return;
    captureCurrentPage();
    state.switchingPage = true;
    renderPageControls();
    try {
      await applyPage(target);
    } catch (error) {
      console.error("바인더 페이지 전환 실패", error);
      window.alert(clean(error?.message) || "페이지를 불러오지 못했습니다.");
    } finally {
      state.switchingPage = false;
      renderPageControls();
    }
  }

  async function addPage() {
    if (state.pages.length >= MAX_BINDER_PAGES) {
      window.alert(`바인더는 최대 ${MAX_BINDER_PAGES}페이지까지 만들 수 있습니다.`);
      return;
    }
    captureCurrentPage();
    const currentGrid = selectedGrid().value;
    const page = blankPage(makeId("page"), currentGrid);
    state.pages.push(page);
    await applyPage(page);
  }

  async function duplicatePage() {
    if (state.pages.length >= MAX_BINDER_PAGES) {
      window.alert(`바인더는 최대 ${MAX_BINDER_PAGES}페이지까지 만들 수 있습니다.`);
      return;
    }
    recordHistory();
    const sourcePage = captureCurrentPage();
    if (!sourcePage) return;
    await hydratePageBackground(sourcePage);
    await hydratePageImages(sourcePage);
    const copy = blankPage(makeId("page"), `${sourcePage.grid.cols}x${sourcePage.grid.rows}`);
    copy.sourceBlob = sourcePage.sourceBlob;
    copy.sourceFile = sourcePage.sourceFile
      ? { ...sourcePage.sourceFile, name: `복제_${clean(sourcePage.sourceFile.name) || "background.webp"}` }
      : null;
    copy.sourceWidth = sourcePage.sourceWidth;
    copy.sourceHeight = sourcePage.sourceHeight;
    copy.objectUrl = sourcePage.sourceBlob ? URL.createObjectURL(sourcePage.sourceBlob) : "";
    copy.backgroundDirty = Boolean(sourcePage.sourceBlob);
    copy.placements = sourcePage.placements.map((entry) => ({
      ...clonePlacement(entry),
      id: makeId("card"),
    }));
    const placementIdMap = new Map(
      sourcePage.placements.map((entry, index) => [entry.id, copy.placements[index]?.id || ""])
    );
    copy.images = (sourcePage.images || []).map((image) => cloneImageSource(image, true));
    const imageIdMap = new Map(
      (sourcePage.images || []).map((image, index) => [image.id, copy.images[index]?.id || ""])
    );
    copy.slots = sourcePage.slots.map((slot, index) => {
      const normalized = normalizeSlot(slot, index);
      if (normalized.type === "card") {
        normalized.placementId = placementIdMap.get(normalized.placementId) || "";
      }
      if (normalized.type === "image") {
        normalized.imageId = imageIdMap.get(normalized.imageId) || "";
      }
      return normalized;
    });
    copy.nextZ = Math.max(1, ...copy.placements.map((entry) => entry.z + 1));
    const index = activePageIndex();
    state.pages.splice(index + 1, 0, copy);
    await applyPage(copy);
  }

  async function deletePage() {
    if (state.pages.length <= 1) {
      window.alert("바인더에는 최소 한 페이지가 필요합니다.");
      return;
    }
    const index = activePageIndex();
    const page = captureCurrentPage();
    if (!page) return;
    if (!window.confirm(`${pageTitle(index)}를 삭제할까요?`)) return;
    if (!page.isNew) state.deletedPageIds.add(page.id);
    if (page.chunkSet) state.orphanChunkSets.add(page.chunkSet);
    (page.images || []).forEach((image) => {
      if (image.chunkSet) state.orphanChunkSets.add(image.chunkSet);
      if (image.objectUrl) URL.revokeObjectURL(image.objectUrl);
    });
    if (page.objectUrl) URL.revokeObjectURL(page.objectUrl);
    state.pages.splice(index, 1);
    const target = state.pages[Math.min(index, state.pages.length - 1)];
    await applyPage(target);
  }

  function movePage(delta) {
    captureCurrentPage();
    const index = activePageIndex();
    const next = index + delta;
    if (next < 0 || next >= state.pages.length) return;
    const [page] = state.pages.splice(index, 1);
    state.pages.splice(next, 0, page);
    renderPageControls();
  }


  function activateTab(name, updateHash = true) {
    const selected = name === "custom" ? "custom" : "print";
    Object.entries(panels).forEach(([key, section]) => {
      if (!section) return;
      section.hidden = key !== selected;
    });
  
  tabs.forEach((tab) => {
      const active = tab.dataset.studioTab === selected;
      tab.classList.toggle("is-active", active);
      if (active) tab.setAttribute("aria-current", "page");
      else tab.removeAttribute("aria-current");
    });
    if (updateHash) {
      const url = new URL(window.location.href);
      url.hash = selected === "custom" ? "studio-custom" : "studio-print";
      history.replaceState(null, "", url.pathname + url.search + url.hash);
    }
  }

  function selectedGrid() {
    const value = gridInputs.find((input) => input.checked)?.value || "3x4";
    const [cols, rows] = value.split("x").map(Number);
    return { cols, rows, value };
  }

  function selectedCustomPrintMode() {
    return customPrintSizeInputs.find((input) => input.checked)?.value || "card";
  }

  function customPrintPlanForGrid(gridValue, mode = selectedCustomPrintMode()) {
    const cols = Math.max(1, Number(gridValue?.cols) || 3);
    const rows = Math.max(1, Number(gridValue?.rows) || 4);
    const slotCount = cols * rows;

    if (mode === "fit") {
      const logicalWidth = cols * CARD_WIDTH_MM;
      const logicalHeight = rows * CARD_HEIGHT_MM;
      const availableWidth = A4_WIDTH_MM - PRINT_MARGIN_MM * 2;
      const availableHeight = A4_HEIGHT_MM - PRINT_MARGIN_MM * 2;
      const scale = Math.min(
        availableWidth / logicalWidth,
        availableHeight / logicalHeight,
      );
      return {
        cols,
        rows,
        mode,
        label: "A4 한 장 맞춤",
        slotCount,
        perPage: slotCount,
        pageCount: 1,
        orientation: "portrait",
        cellWidth: CARD_WIDTH_MM * scale,
        cellHeight: CARD_HEIGHT_MM * scale,
      };
    }

    const isSleeve = mode === "sleeve";
    const cellWidth = isSleeve ? SLEEVE_WIDTH_MM : CARD_WIDTH_MM;
    const cellHeight = isSleeve ? SLEEVE_HEIGHT_MM : CARD_HEIGHT_MM;
    const availableWidth = A4_WIDTH_MM - PRINT_MARGIN_MM * 2;
    const availableHeight = A4_HEIGHT_MM - PRINT_MARGIN_MM * 2;
    const pageCols = Math.max(1, Math.floor(availableWidth / cellWidth));
    const pageRows = Math.max(1, Math.floor(availableHeight / cellHeight));
    const perPage = pageCols * pageRows;

    return {
      cols,
      rows,
      mode,
      label: isSleeve ? "실제 슬리브" : "실제 카드",
      slotCount,
      pageCols,
      pageRows,
      perPage,
      pageCount: Math.ceil(slotCount / perPage),
      orientation: "portrait",
      cellWidth,
      cellHeight,
    };
  }

  function customPrintPlan() {
    return customPrintPlanForGrid(selectedGrid(), selectedCustomPrintMode());
  }

  function allCustomPrintPlans() {
    const mode = selectedCustomPrintMode();
    return state.pages.map((page) => ({
      page,
      plan: customPrintPlanForGrid(page.grid, mode),
    }));
  }

  function isAndroidAppShell() {
    return window.POKEMON_DEX_ANDROID_APP === true ||
      (
        typeof window.DigitalCardBinderApp !== "undefined" &&
        typeof window.DigitalCardBinderApp.getVersionCode === "function"
      );
  }

  function supportsNativePrint() {
    return typeof window.DigitalCardBinderApp !== "undefined" &&
      typeof window.DigitalCardBinderApp.startPrint === "function";
  }

  function updateCustomPrintUi() {
    if (!customPrintButton || !customPrintSummary) return;
    const plans = allCustomPrintPlans();
    const current = customPrintPlan();
    const totalSheets = plans.reduce((sum, item) => sum + item.plan.pageCount, 0);
    customPrintSummary.textContent =
      `바인더 ${state.pages.length}페이지 · ${current.label} · A4 총 ${totalSheets}페이지`;

    if (customPrintNote) {
      customPrintNote.textContent = current.mode === "fit"
        ? "각 바인더 페이지를 A4 한 장에 맞춰 순서대로 출력합니다. 페이지별 그리드는 그대로 유지됩니다."
        : `각 칸은 ${current.cellWidth} × ${current.cellHeight} mm 고정 · 페이지별로 자동 분할하며 칸이 잘리지 않습니다.`;
    }

    customPrintButton.disabled = !state.pages.length;
    customPrintButton.textContent = supportsNativePrint()
      ? "전체 바인더 인쇄 · PDF로 저장"
      : isAndroidAppShell()
        ? "인쇄 · 앱 업데이트 필요"
        : "전체 바인더 인쇄 · PDF 저장";
  }

  function applyStageGeometry() {
    const { cols, rows } = selectedGrid();
    const logicalWidth = cols * CARD_WIDTH_MM;
    const logicalHeight = rows * CARD_HEIGHT_MM;
    let scale = PREVIEW_PX_PER_MM;

    if (window.matchMedia("(max-width: 690px)").matches) {
      const containerWidth =
        Number(previewWrap?.clientWidth) ||
        Number(previewPanel?.clientWidth) ||
        logicalWidth * scale;
      const availableWidth = Math.max(220, containerWidth - 4);
      scale = Math.min(scale, availableWidth / logicalWidth);
    }

    previewStage.style.width = `${Math.round(logicalWidth * scale * 100) / 100}px`;
    previewStage.style.height = `${Math.round(logicalHeight * scale * 100) / 100}px`;
  }

  function renderGrid() {
    const { cols, rows } = selectedGrid();
    const count = cols * rows;
    applyStageGeometry();
    overlay.replaceChildren();
    overlay.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
    overlay.style.gridTemplateRows = `repeat(${rows}, 1fr)`;

    for (let index = 0; index < count; index += 1) {
      const cell = document.createElement("span");
      cell.setAttribute("aria-hidden", "true");
      overlay.append(cell);
    }

    gridLabel.textContent = `${cols} × ${rows}`;
    slotLabel.textContent = `${count}칸`;
    state.slots = normalizeSlots(state.slots, count);

    if (state.sourceWidth && state.sourceHeight) {
      updateRatioNote(state.sourceWidth, state.sourceHeight);
    }

    const fixedWidth = 100 / cols;
    state.placements.forEach((entry) => {
      entry.width = fixedWidth;
      if (Number.isInteger(entry.slotIndex) && entry.slotIndex >= count) {
        entry.slotIndex = null;
      }
      clampPlacement(entry);
    });
    syncSlotsFromPlacements();
    renderSlotLayer();
    if (state.placements.length) renderPlacements();
    else renderSearchResults(searchInput.value);
    updateCustomPrintUi();
    updatePhotoImportUi();
  }

  function handleGridChange() {
    const { cols, rows } = selectedGrid();
    const count = cols * rows;
    state.slots = normalizeSlots(state.slots, count);
    state.selectedSlots = new Set(
      [...state.selectedSlots].filter((index) => index >= 0 && index < count),
    );
    state.placements.forEach((entry) => {
      if (Number.isInteger(entry.slotIndex) && entry.slotIndex >= count) {
        entry.slotIndex = null;
      }
    });
    renderGrid();
    captureCurrentPage();
    renderPageControls();
  }

  function updateRatioNote(width, height) {
    const { cols, rows } = selectedGrid();
    const expected = (cols * 63) / (rows * 88);
    const actual = width / height;
    const gap = Math.abs(actual - expected) / expected;

    if (gap <= 0.04) {
      ratioNote.textContent = "선택한 그리드 비율과 잘 맞습니다.";
      ratioNote.className = "studio-custom-ratio-note is-good";
    } else {
      ratioNote.textContent = "이미지 비율과 선택한 그리드 비율이 다릅니다. 카드 배치 위치를 확인해 주세요.";
      ratioNote.className = "studio-custom-ratio-note is-warning";
    }
  }

  function selectedPlacement() {
    return state.placements.find((entry) => entry.id === state.selectedId) || null;
  }

  function updateEditorUi() {
    placedCount.textContent = `${state.placements.length}장`;
    const selected = selectedPlacement();
    editorTools.hidden = !selected;
    if (selected) {
      selectedName.textContent = [
        selected.card.name,
        selected.card.setCode,
        selected.card.cardNumber,
      ].filter(Boolean).join(" · ");
    } else {
      selectedName.textContent = "카드를 눌러 선택하세요.";
    }
    for (const node of cardLayer.querySelectorAll(".studio-custom-card-placement")) {
      node.classList.toggle("is-selected", node.dataset.placementId === state.selectedId);
    }
  }

  function clearPlacements() {
    state.placements = [];
    state.selectedId = "";
    state.nextZ = 1;
    cardLayer.replaceChildren();
    updateEditorUi();
  }

  function clearImage(clearCards = false) {
    if (state.objectUrl) URL.revokeObjectURL(state.objectUrl);
    state.objectUrl = "";
    state.sourceFile = null;
    state.sourceBlob = null;
    state.backgroundDirty = false;
    state.sourceWidth = 0;
    state.sourceHeight = 0;
    state.currentChunkCount = 0;
    state.currentChunkSet = "";
    fileInput.value = "";
    previewImage.removeAttribute("src");
    previewImage.removeAttribute("alt");
    previewWrap.hidden = false;
    previewEmpty.hidden = true;
    fileLabel.textContent = "이미지를 선택하거나 여기에 놓으세요";
    imageMeta.textContent = "선택 사항 · PNG · JPG · WEBP · 최대 10MB";
    ratioNote.textContent = "배경 없이 카드만 배치할 수도 있습니다.";
    ratioNote.className = "studio-custom-ratio-note";
    if (clearCards) {
      clearPlacements();
      state.slots = normalizeSlots([], selectedGrid().cols * selectedGrid().rows);
    }
    renderSlotLayer();
    updateCustomPrintUi();
  }

  function loadFile(file) {
    if (!file) return;

    const allowed = new Set(["image/png", "image/jpeg", "image/webp"]);
    if (!allowed.has(file.type)) {
      window.alert("PNG, JPG, WEBP 이미지만 사용할 수 있습니다.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      window.alert("이미지는 최대 10MB까지 사용할 수 있습니다.");
      return;
    }

    const page = activePage();
    if (state.objectUrl) URL.revokeObjectURL(state.objectUrl);
    if (state.currentChunkSet) state.orphanChunkSets.add(state.currentChunkSet);
    state.sourceFile = file;
    state.sourceBlob = file;
    state.backgroundDirty = true;
    state.objectUrl = URL.createObjectURL(file);
    previewImage.src = state.objectUrl;
    previewImage.alt = file.name;
    fileLabel.textContent = file.name;
    imageMeta.textContent = `${(file.size / 1024 / 1024).toFixed(2)}MB · 기기 안에서 편집 중`;

    previewImage.onload = () => {
      state.sourceWidth = previewImage.naturalWidth;
      state.sourceHeight = previewImage.naturalHeight;
      previewEmpty.hidden = true;
      previewWrap.hidden = false;
      imageMeta.textContent =
        `${state.sourceWidth.toLocaleString("ko-KR")} × ${state.sourceHeight.toLocaleString("ko-KR")}px · ${(file.size / 1024 / 1024).toFixed(2)}MB`;
      updateRatioNote(state.sourceWidth, state.sourceHeight);
      if (page) {
        page.sourceFile = state.sourceFile;
        page.sourceBlob = state.sourceBlob;
        page.objectUrl = state.objectUrl;
        page.sourceWidth = state.sourceWidth;
        page.sourceHeight = state.sourceHeight;
        page.backgroundDirty = true;
      }
      renderSearchResults(searchInput.value);
      updateSaveUi();
      updateCustomPrintUi();
    };
  }

  function centeredCardCrop(width, height, targetAspect = CARD_WIDTH_MM / CARD_HEIGHT_MM) {
    const sourceWidth = Math.max(1, Number(width) || 1);
    const sourceHeight = Math.max(1, Number(height) || 1);
    const sourceAspect = sourceWidth / sourceHeight;

    if (sourceAspect > targetAspect) {
      const cropWidth = Math.max(0.0001, Math.min(1, targetAspect / sourceAspect));
      return {
        x: (1 - cropWidth) / 2,
        y: 0,
        width: cropWidth,
        height: 1,
      };
    }

    if (sourceAspect < targetAspect) {
      const cropHeight = Math.max(0.0001, Math.min(1, sourceAspect / targetAspect));
      return {
        x: 0,
        y: (1 - cropHeight) / 2,
        width: 1,
        height: cropHeight,
      };
    }

    return { x: 0, y: 0, width: 1, height: 1 };
  }

  let quickMediaSourceDialog = null;

  function ensureQuickMediaSourceDialog() {
    if (quickMediaSourceDialog?.isConnected) return quickMediaSourceDialog;

    const dialog = document.createElement("dialog");
    dialog.className = "studio-card-add-dialog";
    dialog.setAttribute("aria-labelledby", "studio-quick-media-title");
    dialog.innerHTML = `
      <div class="studio-card-add-sheet">
        <div class="studio-card-add-head">
          <div>
            <span class="studio-kicker">PHOTO SOURCE</span>
            <h2 id="studio-quick-media-title">사진 가져오기</h2>
            <p data-quick-media-description>카메라로 바로 촬영하거나 앨범에서 사진을 선택하세요.</p>
          </div>
        </div>
        <div class="studio-card-add-actions">
          <button type="button" data-quick-media-source="album">앨범에서 선택</button>
          <button class="primary-button" type="button" data-quick-media-source="camera">카메라 촬영</button>
        </div>
      </div>
    `;

    dialog.addEventListener("cancel", (event) => {
      event.preventDefault();
      dialog.close();
    });
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) {
        dialog.close();
        return;
      }
      const source = event.target.closest("[data-quick-media-source]")?.dataset.quickMediaSource;
      if (!source) return;

      const mode = dialog.dataset.quickMediaMode;
      let input = null;
      if (mode === "page") {
        input = source === "camera" ? photoCameraInput : quickPageScanInput;
      } else if (mode === "slot") {
        input = quickSlotPhotoInput;
        if (input) {
          if (source === "camera") {
            input.accept = "image/*";
            input.setAttribute("capture", "environment");
          } else {
            input.accept = "image/png,image/jpeg,image/webp";
            input.removeAttribute("capture");
          }
        }
      }

      if (!input) {
        dialog.close();
        window.alert("사진 입력 기능을 불러오지 못했습니다. 새로고침 후 다시 시도해 주세요.");
        return;
      }

      dialog.close();
      input.value = "";
      input.click();
    });

    document.body.append(dialog);
    quickMediaSourceDialog = dialog;
    return dialog;
  }

  function openQuickMediaSourceDialog(mode) {
    if (mode === "slot") ensureQuickTargetSlot();

    const dialog = ensureQuickMediaSourceDialog();
    dialog.dataset.quickMediaMode = mode;
    const title = dialog.querySelector("#studio-quick-media-title");
    const description = dialog.querySelector("[data-quick-media-description]");
    if (mode === "page") {
      if (title) title.textContent = "페이지 스캔";
      if (description) {
        description.textContent = "바인더 페이지를 카메라로 촬영하거나 앨범에서 선택하세요. 촬영 후 네 모서리와 원근을 자동 보정합니다.";
      }
    } else {
      if (title) title.textContent = "사진 넣기";
      if (description) {
        description.textContent = "선택한 칸에 넣을 사진을 카메라로 촬영하거나 앨범에서 선택하세요.";
      }
    }

    if (typeof dialog.showModal === "function") {
      if (!dialog.open) dialog.showModal();
    } else {
      dialog.setAttribute("open", "");
    }
  }

  async function loadQuickSlotPhoto(file) {
    if (!file) return;
    const slotIndex = ensureQuickTargetSlot();
    const allowed = new Set(["image/png", "image/jpeg", "image/webp"]);
    if (!allowed.has(file.type)) {
      window.alert("PNG, JPG, WEBP 이미지만 사용할 수 있습니다.");
      if (quickSlotPhotoInput) quickSlotPhotoInput.value = "";
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      window.alert("사진은 최대 10MB까지 사용할 수 있습니다.");
      if (quickSlotPhotoInput) quickSlotPhotoInput.value = "";
      return;
    }

    let objectUrl = "";
    try {
      objectUrl = URL.createObjectURL(file);
      const image = new Image();
      await new Promise((resolve, reject) => {
        image.onload = resolve;
        image.onerror = () => reject(new Error("사진을 읽지 못했습니다."));
        image.src = objectUrl;
      });
      removeCardAtSlot(slotIndex);
      const source = {
        id: makeId("slotphoto"),
        name: clean(file.name).slice(0, 180) || "slot-photo.webp",
        type: clean(file.type) || "image/webp",
        size: file.size,
        width: image.naturalWidth,
        height: image.naturalHeight,
        chunkCount: 0,
        chunkSet: "",
        blob: file,
        objectUrl,
        dirty: true,
      };
      objectUrl = "";
      state.images.push(source);
      state.slots[slotIndex] = {
        index: slotIndex,
        type: "image",
        imageId: source.id,
        crop: centeredCardCrop(image.naturalWidth, image.naturalHeight),
      };
      state.selectedId = "";
      state.selectedSlots = new Set([slotIndex]);
      state.slotSelectMode = false;
      pruneUnusedImages();
      renderSlotLayer();
      renderPlacements();
      captureCurrentPage();
      updateSaveUi();
      updateCustomPrintUi();
      updateQuickEditorUi(`${slotIndex + 1}번 칸에 사진을 넣었습니다.`);
    } catch (error) {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      window.alert(clean(error?.message) || "사진을 넣지 못했습니다.");
    } finally {
      if (quickSlotPhotoInput) {
        quickSlotPhotoInput.value = "";
        quickSlotPhotoInput.accept = "image/png,image/jpeg,image/webp";
        quickSlotPhotoInput.removeAttribute("capture");
      }
    }
  }

  function clearQuickSlot() {
    recordHistory();
    const slotIndex = quickSelectedSlotIndex();
    if (slotIndex < 0) return;
    const previousSlot = normalizeSlot(state.slots[slotIndex], slotIndex);
    const restoredUnderlay = imageUnderlaySlot(previousSlot, slotIndex);
    removeCardAtSlot(slotIndex);
    state.slots[slotIndex] = restoredUnderlay.type === "image"
      ? { ...restoredUnderlay }
      : { index: slotIndex, type: "empty" };
    state.selectedId = "";
    state.selectedSlots = new Set([slotIndex]);
    state.slotSelectMode = false;
    pruneUnusedImages();
    renderSlotLayer();
    renderPlacements();
    captureCurrentPage();
    updateSaveUi();
    updateCustomPrintUi();
    updateQuickEditorUi(`${slotIndex + 1}번 칸을 비웠습니다.`);
  }

  function ensureQuickTargetSlot() {
    const current = quickSelectedSlotIndex();
    if (current >= 0) return current;
    const empty = state.slots.find((slot) => slot?.type === "empty");
    const target = Number.isInteger(empty?.index) ? empty.index : 0;
    selectQuickSlot(target);
    return target;
  }

  function focusQuickCardSearch() {
    const slotIndex = ensureQuickTargetSlot();
    panel.classList.add("is-search-open");
    searchInput.scrollIntoView({ behavior: "smooth", block: "center" });
    searchInput.focus({ preventScroll: true });
    if (!state.catalogPromise && !state.catalog) {
      void ensureCatalog().catch((error) => console.error(error));
    }
    updateQuickEditorUi(`${slotIndex + 1}번 칸에 넣을 카드를 검색하세요.`);
  }

  function variantLabel(type) {
    const labels = {
      normal: "일반",
      mirror: "미러",
      holo: "홀로",
      other: "기타",
    };
    return labels[clean(type).toLowerCase()] || "기타";
  }

  function normalizeVariantNumber(value, setCode = "") {
    let raw = clean(value).toLowerCase().replace(/\s+/g, "");
    const group = clean(setCode).toLowerCase().replace(/\s+/g, "");
    if (raw.includes("::")) raw = raw.split("::").at(-1) || raw;
    for (const prefix of [`${group}_`, `${group}-`]) {
      if (group && raw.startsWith(prefix)) {
        raw = raw.slice(prefix.length);
        break;
      }
    }
    const direct = raw.match(/^0*(\d+)(?:\/\d+)?$/);
    if (direct) return String(Number(direct[1]));
    const tail = raw.match(/(?:^|[_-])0*(\d+)(?:\/\d+)?$/);
    if (tail) return String(Number(tail[1]));
    return raw;
  }

  function variantIdentity(card) {
    const customParts = clean(card?.customDexKey).split("::").filter(Boolean);
    const setCode = clean(card?.setCode || customParts[0]).toLowerCase();
    const source = customParts[1] || card?.cardNumber || card?.key || "";
    return {
      setCode,
      printedNumber: normalizeVariantNumber(source, setCode),
    };
  }

  async function ensureVariantData() {
    if (state.variantData) return state.variantData;
    if (state.variantDataPromise) return state.variantDataPromise;
    state.variantDataPromise = (async () => {
      if (!catalogService?.json) throw new Error("카드 버전 데이터를 불러올 수 없습니다.");
      const [catalog, imageMap] = await Promise.all([
        catalogService.json("./data/series-print-variants.json"),
        catalogService.json("./data/series-print-variant-images.json").catch(() => ({ slots: {} })),
      ]);
      const index = new Map();
      Object.entries(catalog?.slots || {}).forEach(([key, types]) => {
        const parts = String(key).split("::");
        const group = clean(parts[0]).toLowerCase();
        const number = normalizeVariantNumber(parts.at(-1), group);
        if (!group || !number) return;
        index.set(`${group}::${number}`, Array.isArray(types) ? types.map(clean).filter(Boolean) : []);
      });
      const imageIndex = new Map(
        Object.entries(imageMap?.slots || {}).map(([key, value]) => [clean(key).toLowerCase(), value || {}]),
      );
      state.variantData = { index, imageIndex };
      return state.variantData;
    })().catch((error) => {
      state.variantDataPromise = null;
    clearHistory();
      throw error;
    });
    return state.variantDataPromise;
  }

  function siblingImageUrl(base, fileName) {
    const source = clean(base);
    const file = clean(fileName);
    if (!source || !file) return "";
    try {
      return new URL(file, new URL(source, window.location.href)).href;
    } catch {
      const slash = source.lastIndexOf("/");
      return slash >= 0 ? `${source.slice(0, slash + 1)}${file}` : file;
    }
  }

  function inferredMirrorUrls(base) {
    const source = clean(base);
    if (!source) return [];
    try {
      const url = new URL(source, window.location.href);
      const file = url.pathname.split("/").pop() || "";
      const dot = file.lastIndexOf(".");
      if (dot <= 0) return [];
      const stem = file.slice(0, dot);
      const ext = file.slice(dot);
      const dir = url.pathname.slice(0, url.pathname.length - file.length);
      return [`${stem}_m${ext}`, `${stem}m${ext}`].map((name) => {
        const next = new URL(url.href);
        next.pathname = `${dir}${name}`;
        return next.href;
      });
    } catch {
      return [];
    }
  }

  function variantChoicesForCard(card, variantData) {
    const identity = variantIdentity(card);
    const key = `${identity.setCode}::${identity.printedNumber}`;
    const types = variantData.index.get(key) || [];
    const evidence = variantData.imageIndex.get(key) || {};
    const baseImage = clean(card?.normalImage || card?.image);
    const choices = [{
      id: "normal",
      type: "normal",
      label: "일반",
      imageCandidates: baseImage ? [baseImage] : [],
      imageFile: "",
      metadataOnly: false,
    }];

    types.forEach((type) => {
      const normalizedType = clean(type).toLowerCase();
      const files = Array.isArray(evidence?.variants?.[normalizedType])
        ? evidence.variants[normalizedType].map(clean).filter(Boolean)
        : [];
      let candidates = files.map((file) => siblingImageUrl(baseImage, file)).filter(Boolean);
      if (!candidates.length && normalizedType === "mirror") {
        candidates = inferredMirrorUrls(baseImage);
      }
      if (files.length > 1) {
        files.forEach((file, index) => {
          choices.push({
            id: `${normalizedType}:${file}`,
            type: normalizedType,
            label: `${variantLabel(normalizedType)} ${index + 1}`,
            imageCandidates: [siblingImageUrl(baseImage, file)].filter(Boolean),
            imageFile: file,
            metadataOnly: false,
          });
        });
      } else {
        choices.push({
          id: normalizedType,
          type: normalizedType,
          label: variantLabel(normalizedType),
          imageCandidates: candidates.length ? candidates : (baseImage ? [baseImage] : []),
          imageFile: files[0] || "",
          metadataOnly: !candidates.length,
        });
      }
    });

    return { identity, choices };
  }

  function closeVariantDialog() {
    if (!variantDialog) return;
    if (typeof variantDialog.close === "function" && variantDialog.open) variantDialog.close();
    else variantDialog.removeAttribute("open");
  }

  function applyVariantChoice(entry, choice, resolvedImage = "") {
    if (!entry || !choice) return;
    const baseImage = clean(entry.card.normalImage || entry.card.image);
    entry.card.normalImage = baseImage;
    entry.card.printVariant = choice.type || "normal";
    entry.card.variantImageFile = clean(choice.imageFile);
    entry.card.image = choice.type === "normal"
      ? baseImage
      : clean(resolvedImage || choice.imageCandidates?.[0]) || baseImage;
    renderPlacements();
    captureCurrentPage();
    updateQuickEditorUi(
      `${entry.card.name} · ${variantLabel(entry.card.printVariant)} 버전으로 변경했습니다.`,
    );
    closeVariantDialog();
  }

  function renderVariantChoices(entry, payload) {
    if (!variantOptions || !variantNote) return;
    const currentType = clean(entry.card.printVariant) || "normal";
    const currentFile = clean(entry.card.variantImageFile);
    const nodes = payload.choices.map((choice) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "studio-variant-option";
      const selected = choice.type === currentType &&
        (!currentFile || !choice.imageFile || currentFile === choice.imageFile);
      button.classList.toggle("is-selected", selected);

      const image = document.createElement("img");
      image.alt = "";
      image.loading = "eager";
      let candidateIndex = 0;
      let usingFallback = false;
      const candidates = [...new Set(choice.imageCandidates || [])];
      const setCandidate = () => {
        if (!candidates[candidateIndex]) return;
        image.src = candidates[candidateIndex];
      };
      image.addEventListener("error", () => {
        if (usingFallback) {
          image.removeAttribute("src");
          button.classList.add("is-preview-fallback");
          return;
        }
        candidateIndex += 1;
        if (candidateIndex < candidates.length) {
          setCandidate();
          return;
        }
        usingFallback = true;
        const fallback = clean(entry.card.normalImage || entry.card.image);
        if (fallback) image.src = fallback;
        else image.removeAttribute("src");
        button.classList.add("is-preview-fallback");
      });
      if (candidates.length) setCandidate();

      const copy = document.createElement("span");
      const name = document.createElement("strong");
      name.textContent = choice.label;
      const detail = document.createElement("small");
      detail.textContent = choice.type === "normal"
        ? "기본 카드"
        : choice.metadataOnly
          ? "공식 버전 확인 · 이미지 미확인"
          : "공식 확인 인쇄본";
      copy.append(name, detail);
      if (selected) {
        const current = document.createElement("em");
        current.textContent = "현재";
        copy.append(current);
      }
      button.append(image, copy);
      button.addEventListener("click", () => {
        applyVariantChoice(entry, choice, image.currentSrc || image.src);
      });
      return button;
    });
    variantOptions.replaceChildren(...nodes);
    variantNote.textContent = payload.choices.length > 1
      ? "일반 카드는 기본 슬롯으로 유지하고, 확인된 미러·기타 인쇄본만 같은 카드의 버전으로 바꿉니다."
      : "이 카드에는 현재 공식 확인된 추가 인쇄 버전이 없습니다.";
  }

  async function openQuickVariants() {
    const placement = selectedPlacement();
    if (!placement || !Number.isInteger(placement.slotIndex) || !variantDialog) return;
    selectQuickSlot(placement.slotIndex);
    if (variantTitle) variantTitle.textContent = "모을 버전 고르기";
    if (variantMeta) {
      variantMeta.textContent = [placement.card.name, placement.card.setCode, placement.card.cardNumber]
        .filter(Boolean)
        .join(" · ");
    }
    if (variantOptions) {
      const loading = document.createElement("p");
      loading.className = "studio-variant-loading";
      loading.textContent = "확인된 카드 버전을 불러오는 중…";
      variantOptions.replaceChildren(loading);
    }
    if (typeof variantDialog.showModal === "function") {
      if (!variantDialog.open) variantDialog.showModal();
    } else {
      variantDialog.setAttribute("open", "");
    }
    try {
      const data = await ensureVariantData();
      renderVariantChoices(placement, variantChoicesForCard(placement.card, data));
    } catch (error) {
      console.error("카드 버전 데이터 불러오기 실패", error);
      if (variantOptions) {
        const message = document.createElement("p");
        message.className = "studio-variant-loading";
        message.textContent = "카드 버전 정보를 불러오지 못했습니다.";
        variantOptions.replaceChildren(message);
      }
    }
  }

  function toggleQuickAdvanced() {
    const open = panel.classList.toggle("is-advanced-open");
    if (!open) {
      panel.classList.remove("is-search-open");
      if (state.backgroundTileMoveMode) setBackgroundTileMoveMode(false);
    }
    if (quickAdvancedButton) {
      quickAdvancedButton.setAttribute("aria-expanded", open ? "true" : "false");
      const label = quickAdvancedButton.querySelector("strong");
      if (label) label.textContent = open ? "간단히 보기" : "더보기";
    }
  }

  function importedPhotoSource() {
    const imageSlots = state.slots.filter((slot) => slot.type === "image");
    if (!imageSlots.length) return null;
    const imageId = clean(imageSlots[0]?.imageId);
    if (!imageId || !imageId.startsWith("photo_")) return null;
    if (!imageSlots.every((slot) => clean(slot.imageId) === imageId)) return null;
    return imageSourceById(imageId);
  }

  function updatePhotoImportUi(message = "") {
    for (const input of [photoCameraInput, photoAlbumInput]) {
      if (input) input.disabled = state.photoImporting || state.photoRecognizing || state.saving || state.publishing;
    }
    if (photoGridLabel) {
      const { cols, rows } = selectedGrid();
      photoGridLabel.textContent = `${cols} × ${rows}`;
    }
    const source = importedPhotoSource();
    if (photoRecognizeButton) {
      photoRecognizeButton.disabled = !source || state.photoRecognizing || state.photoImporting;
      photoRecognizeButton.textContent = state.photoRecognizing
        ? "카드 인식 중…"
        : "카드 자동인식";
    }
    if (!photoStatus) return;
    if (message) {
      photoStatus.textContent = message;
      return;
    }
    const { cols, rows } = selectedGrid();
    photoStatus.textContent = source
      ? `현재 사진을 ${cols} × ${rows} 슬롯로 가져왔습니다. 카드 자동인식을 실행하거나 그대로 저장할 수 있습니다.`
      : `사진 선택 → 페이지 영역·포켓 배열 확인 → 스캔 적용 · 현재 페이지 ${cols} × ${rows}. 사진 속 배열은 스캔 화면에서 맞출 수 있습니다.`;
  }

  function clearPhotoRecognitionResults() {
    state.photoReview = new Map();
    state.photoReviewLabel = "";
    closeSlotCandidateSheet();
    renderSlotLayer();
    if (!photoRecognitionResults) return;
    photoRecognitionResults.replaceChildren();
    photoRecognitionResults.hidden = true;
  }

  function photoCanvasBlob(canvas, type, quality) {
    return new Promise((resolve, reject) => {
      canvas.toBlob(
        (blob) => blob ? resolve(blob) : reject(new Error("이미지 변환에 실패했습니다.")),
        type,
        quality,
      );
    });
  }

  async function normalizeBinderPhoto(file, scanResult) {
    // The editor has already decoded EXIF, selected the page and rectified it.
    // Keep the existing compression / chunk storage path for the scanned canvas.
    let canvas = scanResult.canvas;
    let width = canvas.width;
    let height = canvas.height;
    const targetBytes = 8.5 * 1024 * 1024;
    let quality = 0.9;
    let blob = null;
    let outputType = "image/webp";

    for (let attempt = 0; attempt < 7; attempt += 1) {
      try {
        blob = await photoCanvasBlob(canvas, outputType, quality);
      } catch {
        outputType = "image/jpeg";
        blob = await photoCanvasBlob(canvas, outputType, quality);
      }

      if (blob.size <= targetBytes) break;

      const scale = blob.size > targetBytes * 1.8 ? 0.76 : 0.84;
      width = Math.max(1, Math.round(canvas.width * scale));
      height = Math.max(1, Math.round(canvas.height * scale));

      const reduced = document.createElement("canvas");
      reduced.width = width;
      reduced.height = height;
      const reducedContext = reduced.getContext("2d", { alpha: false });
      if (!reducedContext) throw new Error("사진 용량을 자동으로 줄이지 못했습니다.");
      reducedContext.fillStyle = "#ffffff";
      reducedContext.fillRect(0, 0, width, height);
      reducedContext.imageSmoothingEnabled = true;
      reducedContext.imageSmoothingQuality = "high";
      reducedContext.drawImage(canvas, 0, 0, width, height);
      canvas = reduced;
      quality = Math.max(0.72, quality - 0.04);
    }

    if (!blob) throw new Error("사진을 저장용 이미지로 변환하지 못했습니다.");

    while (blob.size > targetBytes && Math.max(canvas.width, canvas.height) > 1600) {
      width = Math.max(1, Math.round(canvas.width * 0.82));
      height = Math.max(1, Math.round(canvas.height * 0.82));
      const reduced = document.createElement("canvas");
      reduced.width = width;
      reduced.height = height;
      const reducedContext = reduced.getContext("2d", { alpha: false });
      if (!reducedContext) throw new Error("사진 용량을 자동으로 줄이지 못했습니다.");
      reducedContext.fillStyle = "#ffffff";
      reducedContext.fillRect(0, 0, width, height);
      reducedContext.imageSmoothingEnabled = true;
      reducedContext.imageSmoothingQuality = "high";
      reducedContext.drawImage(canvas, 0, 0, width, height);
      canvas = reduced;
      try {
        blob = await photoCanvasBlob(canvas, outputType, 0.72);
      } catch {
        outputType = "image/jpeg";
        blob = await photoCanvasBlob(canvas, outputType, 0.72);
      }
    }

    return {
      blob,
      width: canvas.width,
      height: canvas.height,
      name: `${clean(file.name).replace(/\.[^.]+$/, "") || "binder-photo"}.${outputType === "image/webp" ? "webp" : "jpg"}`,
      originalSize: Number(file.size) || 0,
      scanMode: clean(scanResult?.mode) || "original",
      scanConfidence: Number(scanResult?.confidence) || 0,
    };
  }

  function currentPageHasSlotContent() {
    return Boolean(
      state.placements.length ||
      state.slots.some((slot) => slot.type !== "empty"),
    );
  }

  async function importBinderPhoto(file) {
    if (!file || state.photoImporting || state.photoRecognizing || state.saving || state.publishing) return;
    let { cols, rows } = selectedGrid();
    let autoRecognizeAfterImport = false;
    state.photoImporting = true;
    updatePhotoImportUi("사진을 열고 있습니다…");
    updateQuickEditorUi("페이지 스캔을 준비하고 있습니다…");
    try {
      if (!root.photoScanner?.edit) throw new Error("스캔 기능을 불러오지 못했습니다. 새로고침 후 다시 시도해 주세요.");
      const scanResult = await root.photoScanner.edit(file, {
        cols, rows, cardWidth: CARD_WIDTH_MM, cardHeight: CARD_HEIGHT_MM,
      });
      if (!scanResult) {
        updatePhotoImportUi("스캔을 취소했습니다. 현재 페이지는 유지됩니다.");
        return;
      }
      if (currentPageHasSlotContent() &&
        !window.confirm("현재 페이지의 카드·슬롯 이미지를 스캔한 사진으로 교체할까요? 저장 전이라면 기존 배치는 사라집니다.")) {
        updatePhotoImportUi("스캔 적용을 취소했습니다. 현재 페이지는 유지됩니다.");
        return;
      }
      updatePhotoImportUi("스캔한 사진을 최적화하고 슬롯으로 나누는 중입니다…");
      const prepared = await normalizeBinderPhoto(file, scanResult);
      const scanGridInput = gridInputs.find((input) => input.value === `${scanResult.grid?.cols}x${scanResult.grid?.rows}`);
      if (scanGridInput) {
        scanGridInput.checked = true;
        ({ cols, rows } = selectedGrid());
      }
      state.images.forEach((image) => {
        if (image.chunkSet) state.orphanChunkSets.add(image.chunkSet);
        if (image.objectUrl) URL.revokeObjectURL(image.objectUrl);
      });

      state.placements = [];
      state.selectedId = "";
      state.nextZ = 1;
      clearPhotoRecognitionResults();
      state.selectedSlots.clear();
      state.slotSelectMode = false;

      const source = {
        id: makeId("photo"),
        name: prepared.name.slice(0, 180),
        type: prepared.blob.type || "image/webp",
        size: prepared.blob.size,
        width: prepared.width,
        height: prepared.height,
        chunkCount: 0,
        chunkSet: "",
        blob: prepared.blob,
        objectUrl: URL.createObjectURL(prepared.blob),
        dirty: true,
      };
      state.images = [source];

      const count = cols * rows;
      const scanCrops = Array.isArray(scanResult.slotCrops) &&
        scanResult.slotCrops.length === count
        ? scanResult.slotCrops
        : null;
      const displayCrops = Array.isArray(scanResult.displayCrops) &&
        scanResult.displayCrops.length === count
        ? scanResult.displayCrops
        : null;
      state.slots = Array.from({ length: count }, (_, index) => {
        const col = index % cols;
        const row = Math.floor(index / cols);
        const fallback = {
          x: Number((col / cols).toFixed(6)),
          y: Number((row / rows).toFixed(6)),
          width: Number((1 / cols).toFixed(6)),
          height: Number((1 / rows).toFixed(6)),
        };
        const crop = displayCrops?.[index] || scanCrops?.[index] || fallback;
        return {
          index,
          type: "image",
          imageId: source.id,
          crop: {
            x: Math.max(0, Math.min(1, Number(crop.x) || 0)),
            y: Math.max(0, Math.min(1, Number(crop.y) || 0)),
            width: Math.max(0.0001, Math.min(1, Number(crop.width) || fallback.width)),
            height: Math.max(0.0001, Math.min(1, Number(crop.height) || fallback.height)),
          },
        };
      });

      state.photoRecognitionCrops = displayCrops && scanCrops
        ? {
            sourceId: source.id,
            byIndex: new Map(state.slots.map((slot) => [slot.index, {
              display: { ...slot.crop },
              recognition: { ...scanCrops[slot.index] },
            }])),
          }
        : null;

      previewEmpty.hidden = true;
      previewWrap.hidden = false;
      renderGrid();
      renderPlacements();
      captureCurrentPage();
      renderPageControls();
      updateSaveUi();
      updateCustomPrintUi();

      const originalMb = prepared.originalSize
        ? ` · 원본 ${(prepared.originalSize / 1024 / 1024).toFixed(1)}MB 자동 최적화`
        : "";
      const sizeText =
        `${prepared.width.toLocaleString("ko-KR")} × ${prepared.height.toLocaleString("ko-KR")}px${originalMb}`;
      const scanText = scanResult.cropMode === "pocket-adaptive"
        ? "네 모서리·기울기·원근 보정 완료 · 포켓 여백·카드 크기 자동 정렬 완료"
        : "네 모서리·기울기·원근 보정 완료 · 카드 비율 자동 정렬 완료";
      updatePhotoImportUi(
        `${scanText} · ${cols} × ${rows} · ${count}칸 · ${sizeText}. 각 칸은 카드 비율로 맞춰져 있으며 필요한 칸만 실제 카드로 교체할 수 있습니다.`,
      );
      autoRecognizeAfterImport = true;
      updateQuickEditorUi("스캔 완료 · 카드 자동인식을 시작합니다…");
    } catch (error) {
      console.error("바인더 사진 가져오기 실패", error);
      updatePhotoImportUi(clean(error?.message) || "사진을 가져오지 못했습니다. 다른 사진으로 다시 시도해 주세요.");
    } finally {
      state.photoImporting = false;
      updatePhotoImportUi(photoStatus?.textContent || "");
      if (photoCameraInput) photoCameraInput.value = "";
      if (photoAlbumInput) photoAlbumInput.value = "";
      if (quickPageScanInput) quickPageScanInput.value = "";
    }
    if (autoRecognizeAfterImport) {
      await recognizeImportedPhotoCards();
    }
  }

  function replaceSlotWithCard(card, slotIndex, { render = true, select = true } = {}) {
    if (!card || slotIndex < 0 || slotIndex >= state.slots.length) return null;
    if (render) recordHistory();
    const underlay = imageUnderlaySlot(state.slots[slotIndex], slotIndex);
    removeCardAtSlot(slotIndex);
    const geometry = slotGeometry(slotIndex);
    const entry = {
      id: makeId("card"),
      card: {
        key: card.key,
        name: card.name,
        setCode: card.setCode,
        setTitle: card.setTitle,
        cardNumber: card.cardNumber,
        rarity: card.rarity,
        image: card.image,
        normalImage: clean(card.normalImage || card.image),
        printVariant: clean(card.printVariant) || "normal",
        variantImageFile: clean(card.variantImageFile),
        customDexKey: clean(card.customDexKey),
        sourceUrl: clean(card.sourceUrl),
        sourceLabel: clean(card.sourceLabel),
      },
      x: geometry.x,
      y: geometry.y,
      width: geometry.width,
      rotation: 0,
      z: state.nextZ++,
      slotIndex,
    };
    state.placements.push(entry);
    state.slots[slotIndex] = cardSlotWithUnderlay(slotIndex, entry, underlay);
    if (select) state.selectedId = entry.id;
    if (render) {
      state.selectedSlots.clear();
      state.slotSelectMode = false;
      pruneUnusedImages();
      renderSlotLayer();
      renderPlacements();
      captureCurrentPage();
      updateArtUi("선택한 슬롯을 실제 카드로 교체했습니다.");
      updatePhotoImportUi();
    }
    return entry;
  }

  function openManualPhotoSearch(slotIndex) {
    selectQuickSlot(slotIndex);
    focusQuickCardSearch();
    updatePhotoImportUi(String(slotIndex + 1) + "번 슬롯을 이름 또는 카드번호로 검색하세요.");
  }

  function recognitionCandidateButton(slotIndex, match) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "studio-photo-candidate";
    button.draggable = true;
    button.dataset.candidateSlot = String(slotIndex);
    button.addEventListener("pointerdown", (event) => {
      if (event.pointerType === "mouse") return;
      const startX = event.clientX;
      const startY = event.clientY;
      let active = false;
      let timer = null;
      let ghost = null;
      const cleanup = () => {
        if (timer) window.clearTimeout(timer);
        window.removeEventListener("pointermove", move, true);
        window.removeEventListener("pointerup", finish, true);
        window.removeEventListener("pointercancel", finish, true);
        ghost?.remove();
        ghost = null;
        if (state.candidateDrag?.source === button) state.candidateDrag = null;
        button.classList.remove("is-dragging");
      };
      const begin = () => {
        active = true;
        state.candidateDrag = { slotIndex, card: match.card, source: button };
        ghost = button.cloneNode(true);
        ghost.classList.add("is-dragging", "studio-candidate-drag-ghost");
        ghost.style.position = "fixed";
        ghost.style.zIndex = "9999";
        ghost.style.pointerEvents = "none";
        ghost.style.width = `${button.getBoundingClientRect().width}px`;
        document.body.append(ghost);
        button.classList.add("is-dragging");
      };
      const move = (moveEvent) => {
        if (!active && Math.hypot(moveEvent.clientX - startX, moveEvent.clientY - startY) > 10) {
          cleanup();
          return;
        }
        if (!active || !ghost) return;
        moveEvent.preventDefault();
        ghost.style.left = `${moveEvent.clientX + 10}px`;
        ghost.style.top = `${moveEvent.clientY + 10}px`;
        const target = slotIndexAtPoint(moveEvent.clientX, moveEvent.clientY);
        showDragSlotHighlight(target);
      };
      const finish = (finishEvent) => {
        if (active) {
          finishEvent.preventDefault();
          const target = slotIndexAtPoint(finishEvent.clientX, finishEvent.clientY);
          if (target >= 0 && state.candidateDrag) {
            replaceSlotWithCard(state.candidateDrag.card, target);
            state.photoReview?.delete(target);
            renderPhotoRecognitionReview();
            updatePhotoImportUi(String(target + 1) + "번 슬롯에 후보 카드를 넣었습니다.");
            state.candidateSuppressClick = true;
          }
        }
        clearDragSlotHighlight();
        cleanup();
      };
      window.addEventListener("pointermove", move, { capture: true, passive: false });
      window.addEventListener("pointerup", finish, { capture: true, passive: false });
      window.addEventListener("pointercancel", finish, { capture: true, passive: false });
      timer = window.setTimeout(begin, 220);
    });
    button.dataset.candidateSlot = String(slotIndex);
    button.addEventListener("dragstart", (event) => {
      state.candidateDrag = { slotIndex, card: match.card };
      event.dataTransfer?.setData("text/plain", "binder-card-candidate");
      if (event.dataTransfer) event.dataTransfer.effectAllowed = "copy";
      button.classList.add("is-dragging");
    });
    button.addEventListener("dragend", () => {
      state.candidateDrag = null;
      button.classList.remove("is-dragging");
      slotLayer?.querySelectorAll(".is-candidate-drop-target").forEach((node) =>
        node.classList.remove("is-candidate-drop-target")
      );
    });
    const image = document.createElement("img");
    image.src = match.card.image;
    image.alt = "";
    image.loading = "lazy";
    const copy = document.createElement("span");
    const name = document.createElement("strong");
    name.textContent = match.card.name;
    const meta = document.createElement("small");
    meta.textContent = [
      match.card.setCode,
      match.card.cardNumber,
      `차이 ${match.distance.toFixed(1)}`,
    ].filter(Boolean).join(" · ");
    copy.append(name, meta);
    button.append(image, copy);
    button.addEventListener("click", () => {
      if (state.candidateSuppressClick) {
        state.candidateSuppressClick = false;
        return;
      }
      replaceSlotWithCard(match.card, slotIndex);
      state.photoReview.delete(slotIndex);
      renderPhotoRecognitionReview();
      updatePhotoImportUi(`${slotIndex + 1}번 슬롯을 ${match.card.name} 카드로 교체했습니다.`);
    });
    return button;
  }

  let slotCandidateSheet = null;

  function closeSlotCandidateSheet() {
    slotCandidateSheet?.remove();
    slotCandidateSheet = null;
  }

  // 미리보기의 "후보" 배지를 누르면 그 칸의 후보 카드를 바로 골라 확정하는 시트를 연다.
  function openSlotCandidateSheet(slotIndex) {
    const matches = state.photoReview?.get(slotIndex);
    if (!matches?.length) return;
    closeSlotCandidateSheet();
    const sheet = document.createElement("div");
    sheet.className = "studio-slot-candidate-sheet";
    sheet.setAttribute("role", "dialog");
    sheet.setAttribute("aria-label", `${slotIndex + 1}번 칸 후보 선택`);
    const head = document.createElement("div");
    head.className = "studio-slot-candidate-head";
    const title = document.createElement("strong");
    title.textContent = `${slotIndex + 1}번 칸 · 맞는 카드를 고르세요`;
    const manual = document.createElement("button");
    manual.type = "button";
    manual.className = "studio-slot-candidate-manual";
    manual.textContent = "이름/번호로 찾기";
    manual.addEventListener("click", () => {
      closeSlotCandidateSheet();
      openManualPhotoSearch(slotIndex);
    });
    const keep = document.createElement("button");
    keep.type = "button";
    keep.className = "studio-slot-candidate-close";
    keep.textContent = "사진 그대로 두기";
    keep.addEventListener("click", closeSlotCandidateSheet);
    head.append(title, manual, keep);
    const list = document.createElement("div");
    list.className = "studio-photo-candidates";
    matches.slice(0, 8).forEach((match) => list.append(recognitionCandidateButton(slotIndex, match)));
    // 후보를 고르면(버튼 자체 처리 후) 시트를 닫는다.
    list.addEventListener("click", () => closeSlotCandidateSheet());
    sheet.append(head, list);
    document.body.append(sheet);
    slotCandidateSheet = sheet;
    sheet.querySelector(".studio-photo-candidate")?.focus?.();
  }

  function renderPhotoRecognitionReview(summary = "") {
    renderSlotLayer();
    if (!photoRecognitionResults) return;
    const rows = [...state.photoReview.entries()].map(([slotIndex, matches]) => {
      const row = document.createElement("article");
      row.className = "studio-photo-review-row";
      const heading = document.createElement("div");
      const title = document.createElement("strong");
      title.textContent = `${slotIndex + 1}번 슬롯 · 후보 확인`;
      const keep = document.createElement("small");
      keep.textContent = state.photoReviewLabel
        ? `${state.photoReviewLabel} 안에서 찾은 후보입니다. 맞는 카드가 없으면 사진을 그대로 두세요.`
        : "맞는 카드가 없으면 사진을 그대로 두세요.";
      heading.append(title, keep);
      const candidates = document.createElement("div");
      candidates.className = "studio-photo-candidates";
      const shown = state.photoReviewLabel ? 6 : 3;
      matches.slice(0, shown).forEach((match) => {
        candidates.append(recognitionCandidateButton(slotIndex, match));
      });
      const manual = document.createElement("button");
      manual.type = "button";
      manual.className = "studio-photo-manual-search";
      manual.textContent = "후보에 없어요 · 이름/번호로 찾기";
      manual.addEventListener("click", () => openManualPhotoSearch(slotIndex));
      row.append(heading, candidates, manual);
      if (matches.length > shown) {
        const more = document.createElement("details");
        more.className = "studio-photo-more";
        const label = document.createElement("summary");
        label.textContent = `후보 더 보기 (${matches.length - shown}장)`;
        const extra = document.createElement("div");
        extra.className = "studio-photo-candidates";
        matches.slice(shown).forEach((match) => {
          extra.append(recognitionCandidateButton(slotIndex, match));
        });
        more.append(label, extra);
        row.append(more);
      }
      return row;
    });
    photoRecognitionResults.replaceChildren();
    if (summary) {
      const summaryNode = document.createElement("p");
      summaryNode.className = "studio-photo-recognition-summary";
      summaryNode.textContent = summary;
      photoRecognitionResults.append(summaryNode);
    }
    photoRecognitionResults.append(...rows);
    photoRecognitionResults.hidden = !summary && !rows.length;
  }

  async function imageFromObjectUrl(url) {
    const image = new Image();
    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = () => reject(new Error("가져온 바인더 사진을 다시 읽지 못했습니다."));
      image.src = url;
    });
    return image;
  }

  // 바인더 한 페이지는 같은 포켓몬 계열로 모아 둔 경우가 많다. 확실히 인식된 칸들이
  // 비슷한 도감 번호의 포켓몬이면, 나머지 칸은 그 계열 카드 안에서 다시 비교한다.
  // 확정 기준은 그대로이고 후보 범위만 좁힌다.
  const PAGE_THEME_MIN_ANCHORS = 2;
  const PAGE_THEME_MAX_SPAN = 4;
  const PAGE_THEME_MARGIN = 2;

  async function pokedexNameList() {
    if (state.pokedexNames) return state.pokedexNames;
    try {
      const payload = await catalogService?.pokemonSearchIndex?.();
      const list = (Array.isArray(payload?.pokedex) ? payload.pokedex : [])
        .map(([number, nameKo]) => [clean(nameKo), Number(number)])
        .filter(([nameKo, number]) => nameKo && Number.isInteger(number))
        .sort((left, right) => right[0].length - left[0].length);
      state.pokedexNames = list;
    } catch {
      state.pokedexNames = [];
    }
    return state.pokedexNames;
  }

  function pokedexNumberForCard(card, names) {
    const text = clean(card?.name);
    if (!text) return null;
    for (const [nameKo, number] of names) {
      if (text.includes(nameKo)) return number;
    }
    return null;
  }

  function inferPageTheme(anchorCards, names) {
    const numbers = anchorCards
      .map((card) => pokedexNumberForCard(card, names))
      .filter((number) => Number.isInteger(number));
    if (numbers.length < PAGE_THEME_MIN_ANCHORS) return null;
    const low = Math.min(...numbers);
    const high = Math.max(...numbers);
    if (high - low > PAGE_THEME_MAX_SPAN) return null;
    return { low: low - PAGE_THEME_MARGIN, high: high + PAGE_THEME_MARGIN, anchors: numbers.length };
  }

  function recognitionCropForSlot(slot, sourceId) {
    const saved = state.photoRecognitionCrops;
    const pair = saved?.sourceId === sourceId ? saved.byIndex.get(slot.index) : null;
    const same = pair && ["x", "y", "width", "height"].every((key) =>
      Math.abs(Number(pair.display[key]) - Number(slot.crop?.[key])) < 1e-6
    );
    // 사용자가 그 칸을 직접 옮기지 않았을 때만 인식용 칸을 쓴다.
    return same ? { ...pair.recognition } : { ...slot.crop };
  }

  async function recognizeImportedPhotoCards() {
    if (state.photoRecognizing || state.photoImporting || state.saving || state.publishing) return;
    const source = importedPhotoSource();
    if (!source?.objectUrl) {
      updatePhotoImportUi("먼저 바인더 사진을 촬영하거나 앨범에서 선택해 주세요.");
      return;
    }
    const matcher = root.visualMatcher;
    if (!matcher?.rankImageCrop || !matcher?.confident) {
      updatePhotoImportUi("카드 자동인식 모듈을 불러오지 못했습니다. 새로고침 후 다시 시도해 주세요.");
      return;
    }

    state.photoRecognizing = true;
    clearPhotoRecognitionResults();
    updatePhotoImportUi("우리 도감과 비교할 카드 목록을 준비하는 중입니다…");
    updateQuickEditorUi("스캔한 칸의 카드를 자동으로 확인하고 있습니다…");

    try {
      await ensureCatalog();
      const image = await imageFromObjectUrl(source.objectUrl);
      const targets = state.slots
        .filter((slot) => slot.type === "image" && clean(slot.imageId) === source.id)
        .map((slot) => ({ index: slot.index, crop: recognitionCropForSlot(slot, source.id) }));
      let automatic = 0;
      let noMatch = 0;
      const review = new Map();
      const replacements = [];

      for (let position = 0; position < targets.length; position += 1) {
        const target = targets[position];
        updatePhotoImportUi(
          `카드 자동인식 중 · ${position + 1} / ${targets.length}칸`,
        );
        const matches = await matcher.rankImageCrop(
          image,
          target.crop,
          state.catalog,
          3,
        );
        const accepted = matcher.confidentScan?.(matches) || matcher.confident(matches);
        if (accepted) {
          replacements.push({ card: accepted.card, index: target.index });
          automatic += 1;
        } else if (
          matches.length &&
          (matcher.reviewableScan?.(matches) ?? matches[0].distance <= 19)
        ) {
          review.set(target.index, matches);
        } else {
          noMatch += 1;
        }
        if (position % 2 === 1) {
          await new Promise((resolve) => requestAnimationFrame(resolve));
        }
      }

      let themeLabel = "";
      const names = await pokedexNameList();
      const theme = inferPageTheme(replacements.map((item) => item.card), names);
      if (theme) {
        const inTheme = (card) => {
          const number = pokedexNumberForCard(card, names);
          return Number.isInteger(number) && number >= theme.low && number <= theme.high;
        };
        const confirmed = new Set(replacements.map((item) => item.index));
        for (let position = 0; position < targets.length; position += 1) {
          const target = targets[position];
          if (confirmed.has(target.index)) continue;
          updatePhotoImportUi(`페이지 주제로 다시 비교 중 · ${position + 1} / ${targets.length}칸`);
          const pool = await matcher.rankImageCrop(image, target.crop, state.catalog, 18, { filter: inTheme });
          if (!pool.length) continue;
          const accepted = matcher.confidentScan?.(pool) || matcher.confident(pool);
          if (accepted) {
            replacements.push({ card: accepted.card, index: target.index });
            confirmed.add(target.index);
            if (review.has(target.index)) review.delete(target.index);
            else noMatch = Math.max(0, noMatch - 1);
            automatic += 1;
          } else if (matcher.reviewableScan?.(pool) ?? pool[0].distance <= 22) {
            if (!review.has(target.index)) noMatch = Math.max(0, noMatch - 1);
            review.set(target.index, pool);
          }
          if (position % 2 === 1) {
            await new Promise((resolve) => requestAnimationFrame(resolve));
          }
        }
        themeLabel = "같은 포켓몬 계열 카드";
      }

      replacements.forEach(({ card, index }) => replaceSlotWithCard(card, index, { render: false, select: false }));
      state.photoReview = review;
      state.photoReviewLabel = themeLabel;
      state.selectedId = "";
      pruneUnusedImages();
      renderSlotLayer();
      renderPlacements();
      captureCurrentPage();
      updateCustomPrintUi();

      const summary =
        `자동 인식 ${automatic}칸 · 후보 확인 ${review.size}칸 · 사진 유지 ${noMatch}칸`;
      renderPhotoRecognitionReview(summary);
      updatePhotoImportUi(
        review.size
          ? `${summary}. 아래 후보에서 맞는 카드만 선택하세요.`
          : `${summary}. 확실한 카드만 자동으로 교체했습니다.`,
      );
      updateQuickEditorUi(
        review.size
          ? `${summary} · 애매한 칸은 사진 그대로 유지했습니다.`
          : `${summary} · 확실한 카드만 반영했습니다.`,
      );
    } catch (error) {
      console.error("바인더 사진 카드 자동인식 실패", error);
      const message =
        clean(error?.message) || "카드 자동인식에 실패했습니다. 사진 상태로 그대로 저장할 수 있습니다.";
      updatePhotoImportUi(message);
      updateQuickEditorUi(`스캔은 완료되었습니다 · ${message}`);
    } finally {
      state.photoRecognizing = false;
      updatePhotoImportUi(photoStatus?.textContent || "");
    }
  }

  async function loadArtFile(file) {
    if (!file) return;
    const allowed = new Set(["image/png", "image/jpeg", "image/webp"]);
    if (!allowed.has(file.type)) {
      window.alert("PNG, JPG, WEBP 이미지만 사용할 수 있습니다.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      window.alert("이미지는 최대 10MB까지 사용할 수 있습니다.");
      return;
    }

    if (state.artObjectUrl) URL.revokeObjectURL(state.artObjectUrl);
    state.artFile = file;
    state.artBlob = file;
    state.artObjectUrl = URL.createObjectURL(file);
    state.artWidth = 0;
    state.artHeight = 0;
    if (artFileLabel) artFileLabel.textContent = file.name;
    if (artMeta) artMeta.textContent = `${(file.size / 1024 / 1024).toFixed(2)}MB · 이미지 확인 중…`;

    try {
      const image = new Image();
      await new Promise((resolve, reject) => {
        image.onload = resolve;
        image.onerror = () => reject(new Error("이미지를 읽지 못했습니다."));
        image.src = state.artObjectUrl;
      });
      state.artWidth = image.naturalWidth;
      state.artHeight = image.naturalHeight;
      if (artMeta) {
        artMeta.textContent =
          `${state.artWidth.toLocaleString("ko-KR")} × ${state.artHeight.toLocaleString("ko-KR")}px · ${(file.size / 1024 / 1024).toFixed(2)}MB`;
      }
      state.slotSelectMode = true;
      updateArtUi("확장 이미지를 준비했습니다. 미리보기에서 넣을 슬롯을 선택하세요.");
      renderSlotLayer();
    } catch (error) {
      console.error("슬롯 이미지 읽기 실패", error);
      state.artFile = null;
      state.artBlob = null;
      state.artWidth = 0;
      state.artHeight = 0;
      if (artMeta) artMeta.textContent = "이미지를 읽지 못했습니다.";
      updateArtUi("이미지를 읽지 못했습니다. 다른 이미지를 선택해 주세요.");
    }
  }

  function applyArtToSelectedSlots() {
    recordHistory();
    const selected = selectedSlotIndexes();
    if (!state.artBlob || !selected.length) return;
    const { cols } = selectedGrid();
    const coordinates = selected.map((index) => ({
      index,
      col: index % cols,
      row: Math.floor(index / cols),
    }));
    const minCol = Math.min(...coordinates.map((item) => item.col));
    const maxCol = Math.max(...coordinates.map((item) => item.col));
    const minRow = Math.min(...coordinates.map((item) => item.row));
    const maxRow = Math.max(...coordinates.map((item) => item.row));
    const spanCols = maxCol - minCol + 1;
    const spanRows = maxRow - minRow + 1;

    const source = {
      id: makeId("image"),
      name: (clean(state.artFile?.name) || "slot-image.webp").slice(0, 180),
      type: clean(state.artBlob.type || state.artFile?.type) || "image/webp",
      size: state.artBlob.size,
      width: state.artWidth,
      height: state.artHeight,
      chunkCount: 0,
      chunkSet: "",
      blob: state.artBlob,
      objectUrl: URL.createObjectURL(state.artBlob),
      dirty: true,
    };
    state.images.push(source);

    coordinates.forEach(({ index, col, row }) => {
      removeCardAtSlot(index);
      state.slots[index] = {
        index,
        type: "image",
        imageId: source.id,
        crop: {
          x: Number(((col - minCol) / spanCols).toFixed(6)),
          y: Number(((row - minRow) / spanRows).toFixed(6)),
          width: Number((1 / spanCols).toFixed(6)),
          height: Number((1 / spanRows).toFixed(6)),
        },
      };
    });

    pruneUnusedImages();
    state.selectedId = "";
    state.selectedSlots.clear();
    state.slotSelectMode = false;
    renderSlotLayer();
    renderPlacements();
    captureCurrentPage();
    updateArtUi(`${selected.length}칸에 이미지를 자동분할했습니다.`);
  }

  function availableCardTargetIndex() {
    const selected = selectedSlotIndexes();
    if (selected.length === 1) return selected[0];
    if (selected.length > 1) return -1;
    return state.slots.findIndex((slot) => slot.type === "empty");
  }

  function cardImage(card) {
    return clean(card?.originalImage || card?.image || card?.imageUrl);
  }

  function cardNumber(card) {
    return clean(card?.cardNumber || card?.number || card?.meta || card?.code);
  }

  async function ensureCatalog() {
    if (state.catalog) return state.catalog;
    if (state.catalogPromise) return state.catalogPromise;

    state.catalogPromise = (async () => {
      if (!catalogService?.series) {
        throw new Error("시리즈 도감 서비스를 찾지 못했습니다.");
      }
      searchStatus.textContent = "전체 시리즈 도감을 불러오는 중…";
      const groups = await catalogService.series();
      const cards = [];

      groups.forEach((group, groupIndex) => {
        (group.cards || []).forEach((card, cardIndex) => {
          const image = cardImage(card);
          if (!image) return;
          const key = identityService?.cardIdentity
            ? identityService.cardIdentity("series", group, card, groupIndex, cardIndex)
            : `${clean(group.code || group.title || groupIndex)}::${clean(card.code || card.meta || cardIndex)}::${cardIndex}`;
          const name = clean(card.name || card.pokemonName || card.code || card.meta || "카드");
          const setCode = clean(group.code || group.name);
          const setTitle = clean(group.title || group.name);
          const number = cardNumber(card);
          const rarity = clean(card.rarity);
          const rawCustomCode = clean(card.code || card.meta || cardIndex);
          const customDexKey = `${clean(group.code || group.title || groupIndex)}::${rawCustomCode}`;
          cards.push({
            key,
            rawCode: rawCustomCode,
            customDexKey,
            name,
            setCode,
            setTitle,
            cardNumber: number,
            rarity,
            image,
            normalImage: image,
            printVariant: "normal",
            variantImageFile: "",
            search: normalize([
              name,
              card.pokemonName,
              setCode,
              setTitle,
              number,
              card.code,
              card.meta,
              rarity,
            ].join(" ")),
          });
        });
      });

      state.catalog = cards;
      searchStatus.textContent =
        `시리즈 도감 ${cards.length.toLocaleString("ko-KR")}장 검색 준비 완료`;
      return cards;
    })().catch((error) => {
      state.catalogPromise = null;
      searchStatus.textContent = "카드 목록을 불러오지 못했습니다. 다시 검색해 주세요.";
      throw error;
    });

    return state.catalogPromise;
  }

  function catalogMatches(query) {
    if (!state.catalog) return [];
    const normalized = normalize(query);
    if (!normalized) return [];
    const tokens = normalized.split(" ").filter(Boolean);
    const matches = [];
    for (const card of state.catalog) {
      if (!tokens.every((token) => card.search.includes(token))) continue;
      matches.push(card);
      if (matches.length >= 36) break;
    }
    return matches;
  }

  function resultCard(card) {
    const row = document.createElement("article");
    row.className = "studio-custom-card-result";
    const ownership = ownershipForCard(card);
    if (ownership !== null) {
      row.classList.add(ownership ? "is-owned" : "is-missing");
    }

    const image = document.createElement("img");
    image.src = card.image;
    image.alt = "";
    image.loading = "lazy";

    const copy = document.createElement("div");
    const title = document.createElement("strong");
    title.textContent = card.name;
    const meta = document.createElement("span");
    meta.textContent = [card.setCode, card.cardNumber, card.rarity].filter(Boolean).join(" · ");
    const set = document.createElement("small");
    set.textContent = card.setTitle || card.setCode;
    copy.append(title, meta, set);
    if (ownership !== null) {
      const ownershipLabel = document.createElement("small");
      ownershipLabel.className = `studio-custom-result-ownership ${ownership ? "is-owned" : "is-missing"}`;
      ownershipLabel.textContent = ownership ? "연결 도감 · 보유" : "연결 도감 · 미보유";
      copy.append(ownershipLabel);
    }

    const add = document.createElement("button");
    add.type = "button";
    add.textContent = "추가";
    add.disabled = availableCardTargetIndex() < 0;
    add.addEventListener("click", () => addCard(card));

    row.append(image, copy, add);
    return row;
  }

  function renderSearchResults(query) {
    if (!searchResults) return;
    const normalized = normalize(query);
    if (!normalized) {
      searchResults.hidden = true;
      searchResults.replaceChildren();
      if (state.catalog) {
        searchStatus.textContent =
          `시리즈 도감 ${state.catalog.length.toLocaleString("ko-KR")}장 검색 준비 완료`;
      } else {
        searchStatus.textContent = "검색어를 입력하면 전체 시리즈 도감에서 찾습니다.";
      }
      return;
    }
    if (!state.catalog) return;

    const matches = catalogMatches(normalized);
    searchResults.replaceChildren(...matches.map(resultCard));
    searchResults.hidden = false;
    const selected = selectedSlotIndexes();
    if (selected.length === 1) {
      searchStatus.textContent = `${matches.length}장 찾음 · 선택한 ${selected[0] + 1}번 슬롯의 내용을 카드로 교체할 수 있습니다.`;
    } else if (selected.length > 1) {
      searchStatus.textContent = `${matches.length}장 찾음 · 카드 교체는 슬롯 한 칸만 선택해 주세요.`;
    } else if (!state.slots.some((slot) => slot.type === "empty")) {
      searchStatus.textContent = `${matches.length}장 찾음 · 빈 슬롯이 없습니다. 교체할 슬롯 하나를 먼저 선택하세요.`;
    } else {
      searchStatus.textContent = `${matches.length}장 찾음 · 빈 슬롯부터 자동으로 배치됩니다.`;
    }
  }

  async function runSearch() {
    const query = searchInput.value;
    if (!normalize(query)) {
      renderSearchResults("");
      return;
    }
    try {
      await ensureCatalog();
      renderSearchResults(query);
    } catch (error) {
      console.error("커스텀 바인더 카드 검색 실패", error);
    }
  }

  function stageAspectFactor() {
    const { cols, rows } = selectedGrid();
    return (cols * CARD_WIDTH_MM) / (rows * CARD_HEIGHT_MM);
  }

  function heightPercentForWidth(widthPercent) {
    return widthPercent * (88 / 63) * stageAspectFactor();
  }

  function slotGeometry(index) {
    const { cols, rows } = selectedGrid();
    const cellW = 100 / cols;
    const cellH = 100 / rows;
    const width = cellW;
    const height = cellH;
    const slot = ((index % (cols * rows)) + (cols * rows)) % (cols * rows);
    const col = slot % cols;
    const row = Math.floor(slot / cols);
    return {
      x: col * cellW,
      y: row * cellH,
      width,
    };
  }

  function clampPlacement(entry) {
    const { cols } = selectedGrid();
    entry.width = 100 / cols;
    const height = heightPercentForWidth(entry.width);
    entry.x = Math.max(0, Math.min(100 - entry.width, entry.x));
    entry.y = Math.max(0, Math.min(Math.max(0, 100 - height), entry.y));
  }

  function snapEntryToSlot(entry, slotIndex) {
    const geometry = slotGeometry(slotIndex);
    entry.slotIndex = slotIndex;
    entry.x = geometry.x;
    entry.y = geometry.y;
    entry.width = geometry.width;
    entry.rotation = 0;
  }

  function movePlacementToSlot(entry, targetIndex, originIndex = null) {
    const count = selectedGrid().cols * selectedGrid().rows;
    if (!entry || targetIndex < 0 || targetIndex >= count) return;
    const target = state.slots[targetIndex];

    if (target?.type === "card" && target.placementId !== entry.id) {
      const other = state.placements.find((item) => item.id === target.placementId);
      if (other) {
        if (Number.isInteger(originIndex) && originIndex >= 0 && originIndex < count) {
          snapEntryToSlot(other, originIndex);
        } else {
          other.slotIndex = null;
        }
      }
    }

    // Keep scanned/custom image cells as an underlay when a card is placed on top.
    snapEntryToSlot(entry, targetIndex);
    syncSlotsFromPlacements();
    pruneUnusedImages();
    renderSlotLayer();
    renderPlacements();
    captureCurrentPage();
  }

  function firstEmptySlotOnPage(page) {
    const cols = Math.max(1, Number(page?.grid?.cols) || 3);
    const rows = Math.max(1, Number(page?.grid?.rows) || 4);
    page.slots = normalizeSlots(page?.slots, cols * rows);
    return page.slots.findIndex((slot) => slot.type === "empty");
  }

  function pageDropTargetAtPoint(clientX, clientY) {
    const index = activePageIndex();
    const element = document.elementFromPoint(clientX, clientY);
    const chip = element?.closest?.(".studio-custom-page-chip");
    if (chip?.dataset.pageId && chip.dataset.pageId !== state.currentPageId) {
      return { pageId: chip.dataset.pageId, direction: "chip" };
    }
    if (element?.closest?.("#studio-custom-page-prev") && index > 0) {
      return { pageId: state.pages[index - 1].id, direction: "prev" };
    }
    if (element?.closest?.("#studio-custom-page-next") && index < state.pages.length - 1) {
      return { pageId: state.pages[index + 1].id, direction: "next" };
    }

    const rect = previewStage.getBoundingClientRect();
    const edge = Math.min(30, Math.max(24, rect.width * 0.08));
    const insideY = clientY >= rect.top - 8 && clientY <= rect.bottom + 8;
    if (insideY && clientX <= rect.left + edge && index > 0) {
      return { pageId: state.pages[index - 1].id, direction: "prev" };
    }
    if (insideY && clientX >= rect.right - edge && index < state.pages.length - 1) {
      return { pageId: state.pages[index + 1].id, direction: "next" };
    }
    return null;
  }

  function clearDragPageHighlight() {
    previewStage.classList.remove("is-drag-page-prev", "is-drag-page-next");
    pageList?.querySelectorAll(".is-drag-page-target").forEach((node) =>
      node.classList.remove("is-drag-page-target")
    );
  }

  function showDragPageHighlight(target) {
    clearDragPageHighlight();
    if (!target) return;
    if (target.direction === "prev") previewStage.classList.add("is-drag-page-prev");
    if (target.direction === "next") previewStage.classList.add("is-drag-page-next");
    const chip = [...(pageList?.querySelectorAll(".studio-custom-page-chip") || [])]
      .find((node) => node.dataset.pageId === target.pageId);
    chip?.classList.add("is-drag-page-target");
  }

  function slotIndexAtPoint(clientX, clientY) {
    const rect = previewStage.getBoundingClientRect();
    if (!rect.width || !rect.height) return -1;
    if (
      clientX < rect.left || clientX > rect.right ||
      clientY < rect.top || clientY > rect.bottom
    ) return -1;
    const { cols, rows } = selectedGrid();
    const col = Math.min(cols - 1, Math.max(0, Math.floor(((clientX - rect.left) / rect.width) * cols)));
    const row = Math.min(rows - 1, Math.max(0, Math.floor(((clientY - rect.top) / rect.height) * rows)));
    return row * cols + col;
  }

  function clearDragSlotHighlight() {
    slotLayer?.querySelectorAll(".is-drag-slot-target, .is-drag-slot-swap").forEach((node) => {
      node.classList.remove("is-drag-slot-target", "is-drag-slot-swap");
    });
  }

  function showDragSlotHighlight(index, draggedId = "") {
    clearDragSlotHighlight();
    if (!Number.isInteger(index) || index < 0) return;
    const node = slotLayer?.querySelector(`[data-slot-index="${index}"]`);
    if (!node) return;
    node.classList.add("is-drag-slot-target");
    const slot = state.slots[index];
    if (slot?.type === "card" && clean(slot.placementId) !== clean(draggedId)) {
      node.classList.add("is-drag-slot-swap");
    }
  }

  function pageSlotGeometry(page, index) {
    const cols = Math.max(1, Number(page?.grid?.cols) || 3);
    const rows = Math.max(1, Number(page?.grid?.rows) || 4);
    const count = cols * rows;
    const safe = Math.max(0, Math.min(count - 1, Number(index) || 0));
    return {
      x: (safe % cols) * (100 / cols),
      y: Math.floor(safe / cols) * (100 / rows),
      width: 100 / cols,
    };
  }

  function snapEntryToPageSlot(entry, page, index) {
    const geometry = pageSlotGeometry(page, index);
    entry.slotIndex = index;
    entry.x = geometry.x;
    entry.y = geometry.y;
    entry.width = geometry.width;
    entry.rotation = 0;
  }

  async function movePlacementToPage(
    entry,
    targetPageId,
    targetIndex = null,
    sourcePageId = state.currentPageId,
    originIndex = null,
  ) {
    if (!entry || !targetPageId || state.switchingPage) return false;
    const source = state.pages.find((page) => page.id === sourcePageId);
    const target = state.pages.find((page) => page.id === targetPageId);
    if (!source || !target || source.id === target.id) return false;

    if (state.currentPageId === target.id) captureCurrentPage();
    source.slots = normalizeSlots(
      source.slots,
      Math.max(1, Number(source.grid?.cols) || 3) * Math.max(1, Number(source.grid?.rows) || 4),
    );
    target.slots = normalizeSlots(
      target.slots,
      Math.max(1, Number(target.grid?.cols) || 3) * Math.max(1, Number(target.grid?.rows) || 4),
    );

    const resolvedOrigin = Number.isInteger(originIndex)
      ? originIndex
      : source.slots.findIndex((slot) => slot.type === "card" && slot.placementId === entry.id);
    const resolvedTarget = Number.isInteger(targetIndex) ? targetIndex : firstEmptySlotOnPage(target);
    if (resolvedTarget < 0 || resolvedTarget >= target.slots.length) {
      updateQuickEditorUi(`${pageTitle(state.pages.indexOf(target))}에 놓을 칸이 없습니다.`);
      return false;
    }

    const sourceUnderlay = resolvedOrigin >= 0
      ? imageUnderlaySlot(source.slots[resolvedOrigin], resolvedOrigin)
      : null;
    const targetSlot = target.slots[resolvedTarget];
    const targetUnderlay = imageUnderlaySlot(targetSlot, resolvedTarget);
    const displaced = targetSlot?.type === "card" && targetSlot.placementId !== entry.id
      ? target.placements.find((item) => item.id === targetSlot.placementId) || null
      : null;
    if (displaced && !(resolvedOrigin >= 0 && resolvedOrigin < source.slots.length)) {
      updateQuickEditorUi("카드가 있는 칸으로 옮기려면 원래 카드 칸이 필요합니다.");
      return false;
    }

    const sourceBackup = {
      placements: (source.placements || []).map(clonePlacement),
      slots: source.slots.map((slot, index) => normalizeSlot(slot, index)),
      nextZ: Number(source.nextZ) || 1,
    };
    const targetBackup = {
      placements: (target.placements || []).map(clonePlacement),
      slots: target.slots.map((slot, index) => normalizeSlot(slot, index)),
      nextZ: Number(target.nextZ) || 1,
    };

    try {
      source.placements = (source.placements || []).filter((item) => item.id !== entry.id);
      if (
        resolvedOrigin >= 0 &&
        source.slots[resolvedOrigin]?.type === "card" &&
        source.slots[resolvedOrigin]?.placementId === entry.id
      ) {
        source.slots[resolvedOrigin] = sourceUnderlay || { index: resolvedOrigin, type: "empty" };
      }

      if (displaced) {
        target.placements = (target.placements || []).filter((item) => item.id !== displaced.id);
        const swapped = clonePlacement(displaced);
        snapEntryToPageSlot(swapped, source, resolvedOrigin);
        swapped.z = Math.max(
          Number(source.nextZ) || 1,
          Math.max(0, ...(source.placements || []).map((item) => Number(item.z) || 0)) + 1,
        );
        source.placements.push(swapped);
        source.slots[resolvedOrigin] = cardSlotWithUnderlay(
          resolvedOrigin,
          swapped,
          sourceUnderlay,
        );
        source.nextZ = swapped.z + 1;
      }

      const movedEntry = clonePlacement(entry);
      snapEntryToPageSlot(movedEntry, target, resolvedTarget);
      movedEntry.z = Math.max(
        Number(target.nextZ) || 1,
        Math.max(0, ...(target.placements || []).map((item) => Number(item.z) || 0)) + 1,
      );
      target.placements = (target.placements || []).filter((item) => item.id !== movedEntry.id);
      target.placements.push(movedEntry);
      target.slots[resolvedTarget] = cardSlotWithUnderlay(
        resolvedTarget,
        movedEntry,
        targetUnderlay,
      );
      target.nextZ = movedEntry.z + 1;

      state.switchingPage = true;
      renderPageControls();
      await applyPage(target);
      state.selectedId = movedEntry.id;
      state.selectedSlots = new Set([resolvedTarget]);
      state.slotSelectMode = false;
      renderSlotLayer();
      renderPlacements();
      captureCurrentPage();
      updateQuickEditorUi(
        displaced
          ? `${pageTitle(activePageIndex())} · ${resolvedTarget + 1}번 칸으로 옮기고 두 카드를 교환했습니다.`
          : `${pageTitle(activePageIndex())} · ${resolvedTarget + 1}번 칸으로 옮겼습니다.`,
      );
      return true;
    } catch (error) {
      source.placements = sourceBackup.placements;
      source.slots = sourceBackup.slots;
      source.nextZ = sourceBackup.nextZ;
      target.placements = targetBackup.placements;
      target.slots = targetBackup.slots;
      target.nextZ = targetBackup.nextZ;
      console.error("카드 페이지 이동 실패", error);
      updateQuickEditorUi("다른 페이지로 카드를 옮기지 못했습니다.");
      return false;
    } finally {
      state.switchingPage = false;
      clearDragPageHighlight();
      clearDragSlotHighlight();
      renderPageControls();
    }
  }

  function placementNode(entry) {
    const node = document.createElement("div");
    node.className = "studio-custom-card-placement";
    node.dataset.placementId = entry.id;
    node.style.left = `${entry.x}%`;
    node.style.top = `${entry.y}%`;
    node.style.width = `${entry.width}%`;
    node.style.zIndex = String(entry.z);
    node.style.transform = `rotate(${entry.rotation}deg)`;
    node.title = entry.card.name;

    const ownership = ownershipForCard(entry.card);
    node.dataset.ownership = ownership === null ? "unlinked" : ownership ? "owned" : "missing";
    node.classList.toggle("is-owned", ownership === true);
    node.classList.toggle("is-missing", ownership === false);
    if (ownership === false) {
      node.classList.add(`is-missing-${state.missingCardDisplay}`);
    }

    const image = document.createElement("img");
    image.src = entry.card.image;
    image.alt = `${entry.card.name} 카드`;
    image.draggable = false;
    node.append(image);

    const removeButton = document.createElement("button");
    removeButton.type = "button";
    removeButton.className = "studio-card-remove";
    removeButton.setAttribute("aria-label", `${entry.card.name} 카드 삭제`);
    removeButton.textContent = "×";
    const clearPlacement = (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (Number.isInteger(entry.slotIndex)) {
        state.selectedSlots = new Set([entry.slotIndex]);
        clearQuickSlot();
      }
    };
    removeButton.addEventListener("click", clearPlacement);
    node.append(removeButton);

    if (ownership !== null) {
      const badge = document.createElement("span");
      badge.className = `studio-custom-ownership-badge ${ownership ? "is-owned" : "is-missing"}`;
      badge.textContent = ownership ? "보유" : "미보유";
      node.append(badge);
    }

    node.addEventListener("click", (event) => {
      event.stopPropagation();
      state.selectedId = entry.id;
      if (Number.isInteger(entry.slotIndex)) {
        state.selectedSlots = new Set([entry.slotIndex]);
        state.slotSelectMode = false;
        renderSlotLayer();
      }
      updateEditorUi();
      updateQuickEditorUi();
    });

    node.addEventListener("pointerdown", (event) => {
      if (event.button !== undefined && event.button !== 0) return;
      if (activePlacementDrag) return;
      event.preventDefault();
      event.stopPropagation();
      state.selectedId = entry.id;
      if (Number.isInteger(entry.slotIndex)) {
        state.selectedSlots = new Set([entry.slotIndex]);
        state.slotSelectMode = false;
        renderSlotLayer();
      }
      updateEditorUi();
      updateQuickEditorUi();

      const sourcePage = captureCurrentPage();
      const stageRect = previewStage.getBoundingClientRect();
      const cardRect = node.getBoundingClientRect();
      if (!sourcePage || !stageRect.width || !stageRect.height || !cardRect.width || !cardRect.height) return;

      const dragEntry = clonePlacement(entry);
      const sourcePageId = sourcePage.id;
      const originSlotIndex = Number.isInteger(entry.slotIndex) ? entry.slotIndex : null;
      const startClientX = event.clientX;
      const startClientY = event.clientY;
      const pointerId = event.pointerId;
      try {
        node.setPointerCapture(pointerId);
      } catch {
        // 일부 모바일 브라우저에서는 포인터 캡처를 지원하지 않습니다.
      }
      const offsetX = event.clientX - cardRect.left;
      const offsetY = event.clientY - cardRect.top;
      let lastClientX = event.clientX;
      let lastClientY = event.clientY;
      let moved = false;
      let finished = false;
      let pageGate = false;
      let switchPromise = Promise.resolve(true);

      const ghost = node.cloneNode(true);
      ghost.classList.remove("is-selected");
      ghost.classList.add("is-dragging", "studio-custom-drag-ghost");
      ghost.removeAttribute("data-placement-id");
      ghost.style.width = `${cardRect.width}px`;
      ghost.style.height = `${cardRect.height}px`;
      ghost.style.left = `${cardRect.left}px`;
      ghost.style.top = `${cardRect.top}px`;
      ghost.style.transform = `rotate(${entry.rotation}deg)`;
      document.body.append(ghost);
      node.classList.add("is-drag-source");
      previewStage.classList.add("is-card-drag-active");

      const moveGhost = (clientX, clientY) => {
        ghost.style.left = `${clientX - offsetX}px`;
        ghost.style.top = `${clientY - offsetY}px`;
      };

      const drag = {
        pointerId,
        sourcePageId,
        originSlotIndex,
        entry: dragEntry,
        ghost,
        switchPage(pageId, trigger = "hover") {
          if (finished || !pageId || pageId === state.currentPageId || state.switchingPage) {
            return Promise.resolve(false);
          }
          const target = state.pages.find((page) => page.id === pageId);
          if (!target) return Promise.resolve(false);
          const task = (async () => {
            state.switchingPage = true;
            renderPageControls();
            try {
              await applyPage(target);
              previewStage.classList.add("is-card-drag-active");
              updateQuickEditorUi(
                trigger === "tap"
                  ? `${pageTitle(activePageIndex())}로 전환했습니다. 원하는 칸에 카드를 놓으세요.`
                  : `${pageTitle(activePageIndex())} · 원하는 칸에 놓으세요.`,
              );
              return true;
            } catch (error) {
              console.error("드래그 중 페이지 전환 실패", error);
              return false;
            } finally {
              state.switchingPage = false;
              clearDragPageHighlight();
              renderPageControls();
            }
          })();
          switchPromise = task;
          return task;
        },
      };
      activePlacementDrag = drag;

      const detach = () => {
        try {
          if (node.hasPointerCapture?.(pointerId)) node.releasePointerCapture(pointerId);
        } catch {
          // 포인터 캡처 해제 실패는 드래그 결과에 영향을 주지 않습니다.
        }
        window.removeEventListener("pointermove", move, true);
        window.removeEventListener("pointerup", finish, true);
        window.removeEventListener("pointercancel", cancel, true);
      };

      const restoreSource = async (message = "") => {
        const source = state.pages.find((page) => page.id === sourcePageId);
        if (!source) return;
        if (state.currentPageId !== sourcePageId) {
          state.switchingPage = true;
          renderPageControls();
          try {
            await applyPage(source);
          } finally {
            state.switchingPage = false;
            renderPageControls();
          }
        }
        state.selectedId = dragEntry.id;
        if (Number.isInteger(originSlotIndex)) {
          state.selectedSlots = new Set([originSlotIndex]);
          renderSlotLayer();
        }
        updateEditorUi();
        updateQuickEditorUi(message);
      };

      const finishDragVisuals = () => {
        clearDragPageHighlight();
        clearDragSlotHighlight();
        previewStage.classList.remove("is-card-drag-active");
        node.classList.remove("is-drag-source");
        ghost.remove();
      };

      const finalize = async (cancelled = false) => {
        if (finished) return;
        finished = true;
        detach();
        try {
          await switchPromise;
          const targetIndex = slotIndexAtPoint(lastClientX, lastClientY);
          if (cancelled || !moved || targetIndex < 0) {
            await restoreSource(cancelled ? "카드 이동을 취소했습니다." : "카드를 칸 위에 놓으면 이동합니다.");
            return;
          }

          if (state.currentPageId === sourcePageId) {
            let currentEntry = state.placements.find((item) => item.id === dragEntry.id) || null;
            if (!currentEntry) {
              await restoreSource();
              currentEntry = state.placements.find((item) => item.id === dragEntry.id) || null;
            }
            if (currentEntry) {
              movePlacementToSlot(currentEntry, targetIndex, originSlotIndex);
              updateQuickEditorUi(`${targetIndex + 1}번 칸으로 옮겼습니다.`);
            }
            return;
          }

          const movedAcrossPages = await movePlacementToPage(
            dragEntry,
            state.currentPageId,
            targetIndex,
            sourcePageId,
            originSlotIndex,
          );
          if (!movedAcrossPages) await restoreSource("카드 이동을 취소했습니다.");
        } finally {
          activePlacementDrag = null;
          finishDragVisuals();
        }
      };

      const move = (moveEvent) => {
        if (moveEvent.pointerId !== pointerId || finished) return;
        moveEvent.preventDefault();
        lastClientX = moveEvent.clientX;
        lastClientY = moveEvent.clientY;
        if (Math.hypot(lastClientX - startClientX, lastClientY - startClientY) > 4) moved = true;
        moveGhost(lastClientX, lastClientY);

        const pageTarget = moved ? pageDropTargetAtPoint(lastClientX, lastClientY) : null;
        if (!pageTarget) {
          pageGate = false;
          clearDragPageHighlight();
        } else {
          showDragPageHighlight(pageTarget);
          if (!pageGate && pageTarget.pageId !== state.currentPageId) {
            pageGate = true;
            switchPromise = drag.switchPage(pageTarget.pageId, "hover");
          }
        }

        const slotIndex = slotIndexAtPoint(lastClientX, lastClientY);
        showDragSlotHighlight(slotIndex, dragEntry.id);
      };

      const finish = (upEvent) => {
        if (upEvent.pointerId !== pointerId) return;
        upEvent.preventDefault();
        lastClientX = upEvent.clientX;
        lastClientY = upEvent.clientY;
        void finalize(false);
      };

      const cancel = (cancelEvent) => {
        if (cancelEvent.pointerId !== pointerId) return;
        cancelEvent.preventDefault();
        void finalize(true);
      };

      window.addEventListener("pointermove", move, { capture: true, passive: false });
      window.addEventListener("pointerup", finish, { capture: true, passive: false });
      window.addEventListener("pointercancel", cancel, { capture: true, passive: false });
    });

    return node;
  }

  function renderPlacements() {
    cardLayer.replaceChildren(...state.placements
      .slice()
      .sort((a, b) => a.z - b.z)
      .map(placementNode));
    updateEditorUi();
    renderLinkedDexUi();
    renderSearchResults(searchInput.value);
  }

  function addCard(card) {
    const slotIndex = availableCardTargetIndex();
    if (slotIndex < 0) {
      window.alert("빈 슬롯이 없습니다. 교체할 슬롯 하나를 먼저 선택해 주세요.");
      return;
    }
    const entry = replaceSlotWithCard(card, slotIndex);
    if (!entry) return;
    if (!panel.classList.contains("is-advanced-open")) {
      panel.classList.remove("is-search-open");
      if (window.matchMedia?.("(max-width: 690px)")?.matches && previewPanel) {
        window.requestAnimationFrame(() => {
          previewPanel.scrollIntoView({ behavior: "smooth", block: "start" });
        });
      }
    }
    updateQuickEditorUi(`${entry.card.name}을(를) ${slotIndex + 1}번 칸에 넣었습니다.`);
  }

  function rotateSelected(delta) {
    const entry = selectedPlacement();
    if (!entry) return;
    entry.rotation = ((entry.rotation + delta + 180) % 360) - 180;
    renderPlacements();
  }

  function snapSelected() {
    const entry = selectedPlacement();
    if (!entry) return;
    const { cols, rows } = selectedGrid();
    const cellW = 100 / cols;
    const cellH = 100 / rows;
    const height = heightPercentForWidth(entry.width);
    const centerX = entry.x + entry.width / 2;
    const centerY = entry.y + height / 2;
    const col = Math.max(0, Math.min(cols - 1, Math.floor(centerX / cellW)));
    const row = Math.max(0, Math.min(rows - 1, Math.floor(centerY / cellH)));
    const slotIndex = row * cols + col;
    const originIndex = Number.isInteger(entry.slotIndex) ? entry.slotIndex : null;
    movePlacementToSlot(entry, slotIndex, originIndex);
  }

  function frontSelected() {
    const entry = selectedPlacement();
    if (!entry) return;
    entry.z = state.nextZ++;
    renderPlacements();
  }

  function deleteSelected() {
    if (!state.selectedId) return;
    state.placements = state.placements.filter((entry) => entry.id !== state.selectedId);
    state.selectedId = "";
    syncSlotsFromPlacements();
    renderSlotLayer();
    renderPlacements();
    captureCurrentPage();
  }

  function handleToolAction(action) {
    if (action === "rotate-left") rotateSelected(-5);
    if (action === "rotate-right") rotateSelected(5);
    if (action === "snap") snapSelected();
    if (action === "front") frontSelected();
    if (action === "delete") deleteSelected();
  }

  function draftSnapshot() {
    const grid = selectedGrid();
    return {
      schemaVersion: BINDER_SCHEMA_VERSION,
      kind: "custom-binder-layout",
      grid: {
        cols: grid.cols,
        rows: grid.rows,
        slotCount: grid.cols * grid.rows,
        cardWidthMm: CARD_WIDTH_MM,
        cardHeightMm: CARD_HEIGHT_MM,
        canvasWidthMm: grid.cols * CARD_WIDTH_MM,
        canvasHeightMm: grid.rows * CARD_HEIGHT_MM,
      },
      background: state.sourceBlob
        ? {
            name: clean(state.sourceFile?.name),
            type: clean(state.sourceFile?.type),
            width: state.sourceWidth,
            height: state.sourceHeight,
          }
        : null,
      cards: state.placements.map((entry) => ({
        placementId: entry.id,
        sourceKey: entry.card.key,
        name: entry.card.name,
        setCode: entry.card.setCode,
        setTitle: entry.card.setTitle,
        cardNumber: entry.card.cardNumber,
        rarity: entry.card.rarity,
        imageUrl: entry.card.image,
        normalImageUrl: clean(entry.card.normalImage || entry.card.image),
        printVariant: clean(entry.card.printVariant) || "normal",
        variantImageFile: clean(entry.card.variantImageFile),
        customDexKey: clean(entry.card.customDexKey),
        sourceUrl: clean(entry.card.sourceUrl),
        sourceLabel: clean(entry.card.sourceLabel),
        x: Number(entry.x.toFixed(4)),
        y: Number(entry.y.toFixed(4)),
        width: Number(entry.width.toFixed(4)),
        widthMm: CARD_WIDTH_MM,
        heightMm: CARD_HEIGHT_MM,
        rotation: Number(entry.rotation.toFixed(2)),
        z: entry.z,
        slotIndex: Number.isInteger(entry.slotIndex) ? entry.slotIndex : null,
      })),
      slots: normalizeSlots(state.slots, grid.cols * grid.rows).map((slot) => ({ ...slot })),
    };
  }

  function installCustomPrintPageStyle() {
    document.querySelector("#studio-dynamic-page-style")?.remove();
    const style = document.createElement("style");
    style.id = "studio-dynamic-page-style";
    style.textContent = "@media print { @page { size: A4 portrait; margin: 0; } }";
    document.head.append(style);
  }

  function pageImageSourceById(page, imageId) {
    return (page.images || []).find((image) => image.id === imageId) || null;
  }

  function applyMissingPrintStyle(image, ownership) {
    if (ownership !== false) return true;
    if (state.missingCardDisplay === "empty") return false;
    if (state.missingCardDisplay === "grayscale") {
      image.style.filter = "grayscale(1)";
    } else if (state.missingCardDisplay === "dim") {
      image.style.opacity = "0.35";
    }
    return true;
  }

  function createCustomPrintComposition(page, plan) {
    const grid = {
      cols: Math.max(1, Number(page.grid?.cols) || 3),
      rows: Math.max(1, Number(page.grid?.rows) || 4),
    };
    const canvasWidth = grid.cols * plan.cellWidth;
    const canvasHeight = grid.rows * plan.cellHeight;
    const composition = document.createElement("div");
    composition.className = "studio-custom-print-composition";
    composition.style.width = `${canvasWidth}mm`;
    composition.style.height = `${canvasHeight}mm`;

    if (page.objectUrl) {
      const background = document.createElement("img");
      background.className = "studio-custom-print-background";
      background.src = page.objectUrl;
      background.alt = "";
      composition.append(background);
    }

    (page.slots || [])
      .filter((slot) => slot.type === "image")
      .forEach((slot) => {
        const source = pageImageSourceById(page, slot.imageId);
        if (!source?.objectUrl) return;
        const col = slot.index % grid.cols;
        const row = Math.floor(slot.index / grid.cols);
        const tile = document.createElement("div");
        tile.className = "studio-custom-print-image-tile";
        tile.style.position = "absolute";
        tile.style.left = `${col * plan.cellWidth}mm`;
        tile.style.top = `${row * plan.cellHeight}mm`;
        tile.style.width = `${plan.cellWidth}mm`;
        tile.style.height = `${plan.cellHeight}mm`;
        tile.dataset.imageUrl = source.objectUrl;
        applyCropStyle(tile, source, slot.crop);
        composition.append(tile);
      });

    (page.placements || [])
      .slice()
      .sort((a, b) => a.z - b.z)
      .forEach((entry) => {
        const ownership = ownershipForCard(entry.card);
        const image = document.createElement("img");
        image.className = "studio-custom-print-card-image";
        image.dataset.ownership = ownership === null ? "unlinked" : ownership ? "owned" : "missing";
        if (!applyMissingPrintStyle(image, ownership)) return;
        image.src = entry.card.image;
        image.alt = "";
        image.style.left = `${(entry.x / 100) * canvasWidth}mm`;
        image.style.top = `${(entry.y / 100) * canvasHeight}mm`;
        image.style.width = `${plan.cellWidth}mm`;
        image.style.height = `${plan.cellHeight}mm`;
        image.style.zIndex = String(entry.z);
        image.style.transform = `rotate(${entry.rotation}deg)`;
        composition.append(image);
      });

    return composition;
  }

  function createCustomPrintCell(page, index, plan) {
    const cols = Math.max(1, Number(page.grid?.cols) || 3);
    const col = index % cols;
    const row = Math.floor(index / cols);
    const cell = document.createElement("article");
    cell.className = "studio-custom-print-cell";
    cell.dataset.customPrintSlot = String(index + 1);
    cell.style.width = `${plan.cellWidth}mm`;
    cell.style.height = `${plan.cellHeight}mm`;
    cell.style.pageBreakInside = "avoid";
    cell.style.breakInside = "avoid";

    const composition = createCustomPrintComposition(page, plan);
    composition.style.left = `-${col * plan.cellWidth}mm`;
    composition.style.top = `-${row * plan.cellHeight}mm`;
    cell.append(composition);
    return cell;
  }

  function addCustomPrintCalibration(sheet) {
    const calibration = document.createElement("div");
    calibration.className = "studio-calibration";
    calibration.textContent = "10 mm";
    sheet.append(calibration);
  }

  async function prepareAllPagesForPrint() {
    captureCurrentPage();
    for (const page of state.pages) {
      await hydratePageBackground(page);
      await hydratePageImages(page);
    }
  }

  function buildCustomPrintSheets() {
    if (!printRoot) return null;
    const plans = allCustomPrintPlans();
    installCustomPrintPageStyle();
    printRoot.replaceChildren();
    let sheetCount = 0;

    plans.forEach(({ page, plan }, binderPageIndex) => {
      if (plan.mode === "fit") {
        const sheet = document.createElement("section");
        sheet.className = "studio-print-sheet studio-custom-print-sheet studio-custom-print-sheet--fit";
        sheet.dataset.binderPage = String(binderPageIndex + 1);
        sheet.dataset.customPrintPage = String(++sheetCount);
        sheet.style.gridTemplateColumns = `repeat(${plan.cols}, ${plan.cellWidth}mm)`;
        sheet.style.gridTemplateRows = `repeat(${plan.rows}, ${plan.cellHeight}mm)`;
        for (let index = 0; index < plan.slotCount; index += 1) {
          sheet.append(createCustomPrintCell(page, index, plan));
        }
        printRoot.append(sheet);
        return;
      }

      for (let start = 0; start < plan.slotCount; start += plan.perPage) {
        const sheet = document.createElement("section");
        sheet.className = "studio-print-sheet studio-print-sheet--exact studio-custom-print-sheet";
        sheet.dataset.binderPage = String(binderPageIndex + 1);
        sheet.dataset.binderPagePart = String(Math.floor(start / plan.perPage) + 1);
        sheet.dataset.customPrintPage = String(++sheetCount);
        sheet.style.gridTemplateColumns = `repeat(${plan.pageCols}, ${plan.cellWidth}mm)`;
        sheet.style.gridTemplateRows = `repeat(${plan.pageRows}, ${plan.cellHeight}mm)`;
        sheet.style.pageBreakInside = "avoid";
        sheet.style.breakInside = "avoid-page";
        const end = Math.min(plan.slotCount, start + plan.perPage);
        for (let index = start; index < end; index += 1) {
          sheet.append(createCustomPrintCell(page, index, plan));
        }
        addCustomPrintCalibration(sheet);
        printRoot.append(sheet);
      }
    });

    return {
      mode: selectedCustomPrintMode(),
      label: plans[0]?.plan.label || "출력",
      pageCount: sheetCount,
      binderPageCount: state.pages.length,
    };
  }

  async function waitForCustomPrintImages() {
    const images = [...printRoot.querySelectorAll("img")];
    const tileUrls = [...new Set(
      [...printRoot.querySelectorAll(".studio-custom-print-image-tile[data-image-url]")]
        .map((tile) => tile.dataset?.imageUrl)
        .filter(Boolean),
    )];
    const tilePreloads = tileUrls.map((url) => {
      const image = new Image();
      return new Promise((resolve) => {
        image.onload = () => resolve({ ok: true, image });
        image.onerror = () => resolve({ ok: false, image });
        image.src = url;
      });
    });
    let timer;
    const tasks = images.map((image) => {
      if (image.complete) return Promise.resolve();
      return new Promise((resolve) => {
        const finish = () => {
          image.removeEventListener("load", finish);
          image.removeEventListener("error", finish);
          resolve();
        };
        image.addEventListener("load", finish);
        image.addEventListener("error", finish);
      });
    });
    let tileResults = [];
    try {
      const result = await Promise.race([
        Promise.all([
          Promise.all(tasks),
          Promise.all(tilePreloads),
        ]),
        new Promise((resolve) => {
          timer = window.setTimeout(() => resolve([null, []]), 60000);
        }),
      ]);
      tileResults = Array.isArray(result?.[1]) ? result[1] : [];
    } finally { window.clearTimeout(timer); }
    if (
      images.some((image) => !image.complete || image.naturalWidth === 0) ||
      tileResults.length !== tileUrls.length ||
      tileResults.some((result) => !result.ok || result.image.naturalWidth === 0)
    ) {
      throw new Error("일부 카드 이미지를 준비하지 못했습니다. 카드 또는 확장 이미지를 확인한 뒤 다시 인쇄해 주세요.");
    }
  }

  async function startCustomPrint() {
    if (!printRoot) return;

    if (isAndroidAppShell() && !supportsNativePrint()) {
      window.alert(
        "현재 설치된 Android 앱은 시스템 인쇄를 지원하지 않습니다.\n" +
        "디지털 카드 바인더 앱을 최신 버전으로 업데이트한 뒤 다시 시도해 주세요.",
      );
      return;
    }

    const originalTitle = document.title;
    const title = clean(titleInput.value) || "커스텀바인더";
    customPrintButton.disabled = true;
    customPrintButton.textContent = "전체 페이지 준비 중…";

    try {
      await prepareAllPagesForPrint();
      const plan = buildCustomPrintSheets();
      if (!plan) return;
      const printTitle = `바인더스튜디오_${title}_${plan.binderPageCount}pages_${plan.mode}`;
      document.title = printTitle;
      customPrintButton.textContent = "인쇄 준비 중…";
      await waitForCustomPrintImages();
      if (supportsNativePrint()) {
        window.DigitalCardBinderApp.startPrint(printTitle, false);
      } else {
        window.print();
      }
    } catch (error) {
      window.alert(error.message || "바인더 이미지를 준비하지 못했습니다. 다시 인쇄해 주세요.");
    } finally {
      updateCustomPrintUi();
      window.setTimeout(() => {
        document.title = originalTitle;
      }, 500);
    }
  }

  function configured() {
    const config = CONFIG.config || {};
    return Boolean(
      CONFIG.enabled &&
        config.apiKey &&
        config.authDomain &&
        config.projectId
    );
  }

  async function firstAuthUser(auth, authModule) {
    if (typeof auth.authStateReady === "function") {
      await auth.authStateReady();
      return auth.currentUser || null;
    }
    return new Promise((resolve, reject) => {
      let unsubscribe = () => {};
      unsubscribe = authModule.onAuthStateChanged(
        auth,
        (user) => {
          unsubscribe();
          resolve(user || null);
        },
        reject,
      );
    });
  }

  function binderRef(binderId) {
    if (!state.firebase || !state.user || !binderId) return null;
    return state.firebase.firestoreModule.doc(
      state.firebase.db,
      "users",
      state.user.uid,
      "customBinders",
      binderId,
    );
  }

  function binderPageRef(binderId, pageId = DEFAULT_PAGE_ID) {
    const reference = binderRef(binderId);
    if (!reference || !pageId) return null;
    return state.firebase.firestoreModule.doc(reference, "pages", pageId);
  }

  function publicBinderRef(publicId = state.publicProfile?.publicId, binderId = state.currentBinderId) {
    if (!state.firebase || !publicId || !binderId) return null;
    return state.firebase.firestoreModule.doc(
      state.firebase.db,
      "publicProfiles",
      clean(publicId),
      "binders",
      clean(binderId),
    );
  }

  function publicBinderPageRef(publicId, binderId, pageId) {
    const reference = publicBinderRef(publicId, binderId);
    if (!reference || !pageId) return null;
    return state.firebase.firestoreModule.doc(reference, "pages", pageId);
  }

  function publicBinderChunkRef(publicId, binderId, chunkId) {
    const reference = publicBinderRef(publicId, binderId);
    if (!reference || !chunkId) return null;
    return state.firebase.firestoreModule.doc(reference, "chunks", chunkId);
  }

  async function refreshPublishState() {
    state.isPublished = false;
    if (
      !state.user ||
      !state.firebase ||
      !state.currentBinderId ||
      !state.publicProfile?.publicId
    ) {
      renderShareUi();
      return;
    }
    try {
      const snapshot = await state.firebase.firestoreModule.getDoc(publicBinderRef());
      state.isPublished = snapshot.exists();
      renderShareUi();
    } catch (error) {
      console.error("바인더 공개 상태 확인 실패", error);
      renderShareUi("공개 상태를 확인하지 못했습니다.");
    }
  }

  function imageForCanvas(url, cache) {
    const key = clean(url);
    if (!key) return Promise.reject(new Error("이미지 주소가 비어 있습니다."));
    if (cache.has(key)) return cache.get(key);
    const promise = new Promise((resolve, reject) => {
      const image = new Image();
      try {
        const parsed = new URL(key, window.location.href);
        if (parsed.protocol.startsWith("http") && parsed.origin !== window.location.origin) {
          image.crossOrigin = "anonymous";
        }
      } catch {
        // blob/data URLs need no cross-origin mode.
      }
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("공개본에 필요한 이미지를 불러오지 못했습니다."));
      image.src = key;
    });
    cache.set(key, promise);
    return promise;
  }

  function canvasBlob(canvas) {
    return new Promise((resolve, reject) => {
      try {
        canvas.toBlob(
          (blob) => {
            if (!blob) {
              reject(new Error("공개 바인더 이미지를 만들지 못했습니다."));
              return;
            }
            resolve(blob);
          },
          "image/webp",
          0.88,
        );
      } catch (error) {
        reject(
          new Error(
            error?.name === "SecurityError"
              ? "공개본을 만들 수 없는 외부 이미지가 포함되어 있습니다."
              : "공개 바인더 이미지를 만들지 못했습니다.",
          ),
        );
      }
    });
  }

  async function renderPageCanvas(page, { gif = false } = {}) {
    await hydratePageBackground(page);
    await hydratePageImages(page);

    const cols = Math.max(1, Number(page.grid?.cols) || 3);
    const rows = Math.max(1, Number(page.grid?.rows) || 4);
    const width = Math.round(cols * CARD_WIDTH_MM * PUBLIC_PREVIEW_PX_PER_MM);
    const height = Math.round(rows * CARD_HEIGHT_MM * PUBLIC_PREVIEW_PX_PER_MM);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d", { alpha: false });
    if (!context) throw new Error("공개 바인더 렌더링을 시작하지 못했습니다.");
    context.fillStyle = gif ? "#eaf0f4" : "#ffffff";
    context.fillRect(0, 0, width, height);

    const imageCache = new Map();
    if (page.objectUrl) {
      const background = await imageForCanvas(page.objectUrl, imageCache);
      if (gif) {
        const scale = Math.max(width / background.naturalWidth, height / background.naturalHeight);
        const cropWidth = width / scale, cropHeight = height / scale;
        context.drawImage(background, (background.naturalWidth - cropWidth) / 2, (background.naturalHeight - cropHeight) / 2, cropWidth, cropHeight, 0, 0, width, height);
      } else context.drawImage(background, 0, 0, width, height);
    }

    for (const rawSlot of page.slots || []) {
      const slot = gif ? imageUnderlaySlot(rawSlot, Number(rawSlot.index)) : rawSlot;
      if (slot.type !== "image") continue;
      const source = (page.images || []).find((image) => image.id === slot.imageId);
      if (!source?.objectUrl) continue;
      const image = await imageForCanvas(source.objectUrl, imageCache);
      const crop = slot.crop || {};
      const cropX = Math.max(0, Math.min(1, Number(crop.x) || 0));
      const cropY = Math.max(0, Math.min(1, Number(crop.y) || 0));
      const cropWidth = Math.max(0.0001, Math.min(1 - cropX, Number(crop.width) || 1));
      const cropHeight = Math.max(0.0001, Math.min(1 - cropY, Number(crop.height) || 1));
      const col = Number(slot.index) % cols;
      const row = Math.floor(Number(slot.index) / cols);
      context.drawImage(
        image,
        cropX * image.naturalWidth,
        cropY * image.naturalHeight,
        cropWidth * image.naturalWidth,
        cropHeight * image.naturalHeight,
        (col / cols) * width,
        (row / rows) * height,
        width / cols,
        height / rows,
      );
    }

    if (gif) {
      context.strokeStyle = "rgba(255,255,255,.72)";
      context.lineWidth = 2;
      for (let row=0;row<rows;row++) for(let col=0;col<cols;col++)
        context.strokeRect(col*width/cols,row*height/rows,width/cols,height/rows);
    }
    const placements = (page.placements || []).slice().sort((a, b) => a.z - b.z);
    for (const entry of placements) {
      const ownership = ownershipForCard(entry.card);
      if (ownership === false && state.missingCardDisplay === "empty") continue;
      const image = await imageForCanvas(entry.card.image, imageCache);
      const drawWidth = (Number(entry.width) / 100) * width;
      const drawHeight = drawWidth * (CARD_HEIGHT_MM / CARD_WIDTH_MM);
      const left = (Number(entry.x) / 100) * width;
      const top = (Number(entry.y) / 100) * height;
      const rotation = (Number(entry.rotation) || 0) * Math.PI / 180;

      context.save();
      context.translate(left + drawWidth / 2, top + drawHeight / 2);
      context.rotate(rotation);
      context.filter =
        ownership === false && state.missingCardDisplay === "grayscale"
          ? "grayscale(1)"
          : "none";
      context.drawImage(
        image,
        -drawWidth / 2,
        -drawHeight / 2,
        drawWidth,
        drawHeight,
      );
      context.filter = "none";

      if (ownership !== null) {
        const label = ownership ? "보유" : "미보유";
        const fontSize = Math.max(11, Math.round(drawWidth * 0.075));
        context.font = `700 ${fontSize}px sans-serif`;
        const paddingX = Math.max(5, Math.round(fontSize * 0.5));
        const paddingY = Math.max(3, Math.round(fontSize * 0.32));
        const metrics = context.measureText(label);
        const badgeWidth = metrics.width + paddingX * 2;
        const badgeHeight = fontSize + paddingY * 2;
        const badgeX = drawWidth / 2 - badgeWidth - 5;
        const badgeY = -drawHeight / 2 + 5;
        context.fillStyle = ownership
          ? "rgba(21,111,103,.88)"
          : "rgba(82,91,103,.86)";
        context.fillRect(badgeX, badgeY, badgeWidth, badgeHeight);
        context.fillStyle = "#ffffff";
        context.textBaseline = "top";
        context.fillText(label, badgeX + paddingX, badgeY + paddingY);
      }
      context.restore();
    }

    return canvas;
  }

  async function renderPublicPageSnapshot(page) {
    const canvas = await renderPageCanvas(page);
    const { width, height } = canvas;
    const blob = await canvasBlob(canvas);
    if (blob.size > CHUNK_BYTES * 24) {
      throw new Error(
        `${page.title || "페이지"} 공개 이미지 용량이 너무 큽니다. 배경 이미지를 줄인 뒤 다시 시도해 주세요.`,
      );
    }
    return {
      blob,
      width,
      height,
    };
  }

  let gifExportActive = false;
  async function exportBinderGif() {
    if (gifExportActive || state.saving || state.publishing || state.switchingPage) return;
    if (!window.StudioBinderGif) { alert("GIF 저장 기능을 불러오지 못했습니다. 새로고침해 주세요."); return; }
    captureCurrentPage();
    const pages = state.pages.slice();
    if (!pages.length) return;
    gifExportActive = true;
    const controller = new AbortController();
    const dialog = document.createElement("dialog");
    dialog.className = "studio-gif-dialog";
    dialog.setAttribute("aria-label", "바인더 GIF 저장");
    const heading = document.createElement("h3");
    heading.textContent = "바인더 GIF 저장";
    const status = document.createElement("p");
    status.setAttribute("role", "status");
    status.textContent = "GIF 만드는 중…";
    const actions = document.createElement("div");
    actions.className = "studio-gif-actions";
    const cancel = document.createElement("button");
    cancel.type = "button";
    cancel.className = "studio-text-button";
    cancel.textContent = "취소";
    cancel.onclick = () => dialog.close();
    actions.append(cancel);
    dialog.append(heading, status, actions);
    document.body.append(dialog);
    let objectUrl = "";
    let completed = false;
    dialog.addEventListener("close", () => {
      controller.abort();
      if (objectUrl) window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60000);
      dialog.remove();
      if (completed) gifExportActive = false;
    }, { once:true });
    const button = panel.querySelector("#studio-custom-gif-button");
    button.disabled = true;
    try {
      dialog.showModal();
      const blob = await window.StudioBinderGif.exportBinder({
        ratios: pages.map(page => (Number(page.grid?.cols)||3)*CARD_WIDTH_MM / ((Number(page.grid?.rows)||4)*CARD_HEIGHT_MM)),
        renderPage: index => renderPageCanvas(pages[index], { gif: true }),
        onProgress: message => { status.textContent = message; },
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;
      objectUrl = URL.createObjectURL(blob);
      const download = document.createElement("a");
      download.className = "studio-primary-button";
      download.href = objectUrl;
      const name = clean(titleInput.value).replace(/[\\/:*?"<>|\x00-\x1f]/g, "_").slice(0,60) || "나의 바인더";
      download.download = `${name}.gif`;
      download.textContent = "GIF 다운로드";
      let nativeSaved = false;
      if (window.POKEMON_DEX_ANDROID_APP && window.DigitalCardBinderApp?.beginDownloadedFile) {
        const raw = new Uint8Array(await blob.arrayBuffer());
        const begin = window.DigitalCardBinderApp.beginDownloadedFile(download.download, "image/gif");
        if (begin !== "ready") throw new Error("앱 다운로드 파일을 열지 못했습니다.");
        const chunkSize = 0x8000;
        for (let offset = 0; offset < raw.length; offset += chunkSize) {
          let binary = "";
          const chunk = raw.subarray(offset, offset + chunkSize);
          for (let index = 0; index < chunk.length; index += 1) binary += String.fromCharCode(chunk[index]);
          if (window.DigitalCardBinderApp.appendDownloadedFile(btoa(binary)) !== "ok") {
            throw new Error("앱 다운로드 파일을 기록하지 못했습니다.");
          }
        }
        nativeSaved = window.DigitalCardBinderApp.finishDownloadedFile() === "saved";
      }
      status.textContent = nativeSaved
        ? `저장 완료 · 다운로드 폴더 · ${pages.length}페이지 · ${(blob.size / 1048576).toFixed(1)}MB`
        : `완성 · ${pages.length}페이지 · ${(blob.size / 1048576).toFixed(1)}MB`;
      if (nativeSaved && window.POKEMON_DEX_ANDROID_APP && window.DigitalCardBinderApp?.openLastDownloadedFile) {
        download.textContent = "저장한 GIF 열기";
        download.addEventListener("click", (event) => {
          event.preventDefault();
          if (!window.DigitalCardBinderApp.openLastDownloadedFile()) {
            status.textContent = "파일을 열 수 없습니다. 다운로드 폴더에서 GIF를 확인해 주세요.";
          }
        });
      }
      cancel.textContent = "닫기";
      actions.prepend(download);
      const file = new File([blob], download.download, { type: "image/gif" });
      if (navigator.canShare?.({ files: [file] })) {
        const share = document.createElement("button");
        share.type = "button";
        share.className = "studio-text-button";
        share.textContent = "공유";
        share.onclick = async () => {
          try { await navigator.share({ files: [file] }); }
          catch (error) { if (error?.name !== "AbortError") status.textContent = "공유하지 못했습니다. GIF 다운로드를 이용해 주세요."; }
        };
        actions.insertBefore(share, cancel);
      }
      if (window.POKEMON_DEX_ANDROID_APP) {
        const note = document.createElement("p");
        note.textContent = "앱에서 파일이 저장되지 않으면 Chrome에서 같은 바인더를 열어 주세요.";
        dialog.insertBefore(note, actions);
      }
    } catch (error) {
      if (!controller.signal.aborted) {
        console.warn("바인더 GIF 저장 실패", error);
        status.textContent = error?.name === "SecurityError"
          ? "일부 이미지의 다운로드 권한을 확인할 수 없습니다."
          : error?.message || "GIF를 만들지 못했습니다. 다시 시도해 주세요.";
        cancel.textContent = "닫기";
      }
    } finally {
      completed = true;
      button.disabled = false;
      if (!dialog.open) gifExportActive = false;
    }
  }

  async function writePublicBlobChunks(reference, blob, chunkSet, publicId, binderId) {
    const { firestoreModule, db } = state.firebase;
    const raw = new Uint8Array(await blob.arrayBuffer());
    const chunkCount = Math.ceil(raw.length / CHUNK_BYTES);
    if (!chunkCount || chunkCount > 24) {
      throw new Error("공개 페이지 이미지 용량이 저장 한도를 초과했습니다.");
    }

    for (let start = 0; start < chunkCount; start += 4) {
      const batch = firestoreModule.writeBatch(db);
      const end = Math.min(chunkCount, start + 4);
      for (let index = start; index < end; index += 1) {
        const from = index * CHUNK_BYTES;
        const to = Math.min(raw.length, from + CHUNK_BYTES);
        const bytes = raw.slice(from, to);
        const chunkId = `${chunkSet}_${String(index).padStart(3, "0")}`;
        batch.set(publicBinderChunkRef(publicId, binderId, chunkId), {
          schemaVersion: 1,
          publicId,
          binderId,
          chunkSet,
          index,
          data: firestoreModule.Bytes.fromUint8Array(bytes),
          size: bytes.length,
          updatedAt: firestoreModule.serverTimestamp(),
        });
      }
      await batch.commit();
    }
    return chunkCount;
  }

  function publicDirectoryRef(publicId = state.publicProfile?.publicId) {
    if (!state.firebase || !publicId) return null;
    return state.firebase.firestoreModule.doc(
      state.firebase.db,
      "publicCollectorDirectory",
      clean(publicId),
    );
  }

  async function reconcilePublicDirectory() {
    if (!state.firebase || !state.publicProfile?.publicId) return;
    const { firestoreModule } = state.firebase;
    const publicId = state.publicProfile.publicId;
    const profileReference = firestoreModule.doc(
      state.firebase.db,
      "publicProfiles",
      publicId,
    );
    const [collections, binders] = await Promise.all([
      firestoreModule.getDocs(firestoreModule.collection(profileReference, "collections")),
      firestoreModule.getDocs(firestoreModule.collection(profileReference, "binders")),
    ]);
    const directoryReference = publicDirectoryRef(publicId);
    if (!directoryReference) return;
    if (collections.empty && binders.empty) {
      await firestoreModule.deleteDoc(directoryReference).catch((error) => {
        if (String(error?.code || "").includes("not-found")) return;
        throw error;
      });
      return;
    }
    await firestoreModule.setDoc(directoryReference, {
      publicId,
      updatedAt: firestoreModule.serverTimestamp(),
    });
  }

  async function removePublicBinderProjection({ confirmUser = false } = {}) {
    if (
      !state.firebase ||
      !state.publicProfile?.publicId ||
      !state.currentBinderId
    ) return false;
    if (
      confirmUser &&
      !window.confirm("이 바인더의 공개를 중단할까요? 공유 링크와 컬렉터 프로필에서도 사라집니다.")
    ) return false;

    const { firestoreModule, db } = state.firebase;
    const reference = publicBinderRef();
    const [pages, chunks] = await Promise.all([
      firestoreModule.getDocs(firestoreModule.collection(reference, "pages")),
      firestoreModule.getDocs(firestoreModule.collection(reference, "chunks")),
    ]);
    const documents = [...pages.docs, ...chunks.docs];
    for (let start = 0; start < documents.length; start += 300) {
      const batch = firestoreModule.writeBatch(db);
      documents.slice(start, start + 300).forEach((item) => batch.delete(item.ref));
      await batch.commit();
    }
    await firestoreModule.deleteDoc(reference);
    await reconcilePublicDirectory();
    state.isPublished = false;
    renderShareUi("공개를 중단했습니다. 기존 공유 링크에서는 더 이상 열 수 없습니다.");
    return true;
  }

  async function publishCurrentBinder(options = {}) {
    if (state.publishing) return false;
    if (!state.user || !state.firebase) {
      renderShareUi("Google 로그인 후 공개할 수 있습니다.");
      return false;
    }
    if (!state.publicProfile?.profileCompleted || !state.publicProfile?.publicId) {
      renderShareUi("컬렉터 프로필을 먼저 완성해 주세요.");
      return false;
    }

    if (!options.skipSave) {
      await saveCurrentBinder({ skipPublicSync: true });
    }
    if (!state.currentBinderId) {
      renderShareUi("바인더를 먼저 저장해 주세요.");
      return false;
    }

    state.publishing = true;
    renderShareUi();
    const { firestoreModule, db } = state.firebase;
    const publicId = state.publicProfile.publicId;
    const binderId = state.currentBinderId;
    const reference = publicBinderRef(publicId, binderId);

    try {
      captureCurrentPage();
      await prepareAllPagesForPrint();

      const existing = await firestoreModule.getDoc(reference);
      const [oldPages, oldChunks] = await Promise.all([
        firestoreModule.getDocs(firestoreModule.collection(reference, "pages")),
        firestoreModule.getDocs(firestoreModule.collection(reference, "chunks")),
      ]);
      const oldPageIds = new Set(oldPages.docs.map((item) => item.id));
      const newChunkSets = new Set();
      const publicPages = [];

      for (let index = 0; index < state.pages.length; index += 1) {
        const page = state.pages[index];
        renderShareUi(`공개본 생성 중 · ${index + 1} / ${state.pages.length}페이지`);
        const snapshot = await renderPublicPageSnapshot(page);
        const chunkSet = makeId("publicpage");
        const chunkCount = await writePublicBlobChunks(
          reference,
          snapshot.blob,
          chunkSet,
          publicId,
          binderId,
        );
        newChunkSets.add(chunkSet);
        publicPages.push({
          page,
          preview: {
            type: snapshot.blob.type || "image/webp",
            size: snapshot.blob.size,
            width: snapshot.width,
            height: snapshot.height,
            chunkSet,
            chunkCount,
          },
        });
      }

      const batch = firestoreModule.writeBatch(db);
      const now = firestoreModule.serverTimestamp();
      publicPages.forEach(({ page, preview }, index) => {
        oldPageIds.delete(page.id);
        batch.set(publicBinderPageRef(publicId, binderId, page.id), {
          schemaVersion: 1,
          publicId,
          binderId,
          pageId: page.id,
          title: clean(page.title) || pageTitle(index),
          grid: {
            cols: Math.max(1, Number(page.grid?.cols) || 3),
            rows: Math.max(1, Number(page.grid?.rows) || 4),
          },
          preview,
          updatedAt: now,
        });
      });
      oldPageIds.forEach((pageId) => {
        batch.delete(publicBinderPageRef(publicId, binderId, pageId));
      });

      const stats = binderOwnershipStats();
      const cardCount = state.pages.reduce(
        (sum, page) => sum + (page.placements || []).length,
        0,
      );
      batch.set(reference, {
        schemaVersion: 1,
        publicId,
        binderId,
        title: clean(titleInput.value) || "커스텀 바인더",
        pageOrder: state.pages.map((page) => page.id),
        summary: {
          pageCount: state.pages.length,
          cardCount,
          matchedCount: stats.matched,
          ownedCount: stats.owned,
          missingCount: stats.missing,
        },
        settings: {
          missingCardDisplay: state.missingCardDisplay,
        },
        publishedAt: existing.exists()
          ? existing.data().publishedAt
          : now,
        updatedAt: now,
      });
      batch.set(publicDirectoryRef(publicId), {
        publicId,
        updatedAt: now,
      });
      await batch.commit();

      const staleChunks = oldChunks.docs.filter(
        (item) => !newChunkSets.has(clean(item.data()?.chunkSet)),
      );
      for (let start = 0; start < staleChunks.length; start += 300) {
        const cleanup = firestoreModule.writeBatch(db);
        staleChunks.slice(start, start + 300).forEach((item) => cleanup.delete(item.ref));
        await cleanup.commit();
      }

      state.isPublished = true;
      renderShareUi(
        options.silent
          ? "공개본도 최신 상태로 갱신했습니다."
          : "공개 완료 · 컬렉터 프로필과 아래 링크에서 읽기 전용으로 볼 수 있습니다.",
      );
      return true;
    } catch (error) {
      console.error("커스텀 바인더 공개 실패", error);
      renderShareUi(clean(error?.message) || "바인더를 공개하지 못했습니다.");
      return false;
    } finally {
      state.publishing = false;
      renderShareUi(shareStatus?.textContent || "");
    }
  }

  async function copyPublicBinderLink() {
    const url = publicBinderUrl();
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      renderShareUi("공개 링크를 복사했습니다.");
    } catch {
      shareUrlInput?.focus();
      shareUrlInput?.select();
      document.execCommand?.("copy");
      renderShareUi("공개 링크를 복사했습니다.");
    }
  }

  function primaryPageId(data) {
    const order = Array.isArray(data?.pageOrder) ? data.pageOrder : [];
    const first = clean(order[0]);
    return first || DEFAULT_PAGE_ID;
  }

  async function savedPagesData(binderId, binderData) {
    if (Number(binderData?.schemaVersion) !== BINDER_SCHEMA_VERSION) {
      return [{
        pageId: DEFAULT_PAGE_ID,
        page: binderData || {},
        pageCreatedAt: null,
        legacy: true,
      }];
    }

    const reference = binderRef(binderId);
    const snapshot = await state.firebase.firestoreModule.getDocs(
      state.firebase.firestoreModule.collection(reference, "pages"),
    );
    const pageMap = new Map(
      snapshot.docs.map((documentSnapshot) => [
        documentSnapshot.id,
        documentSnapshot.data() || {},
      ]),
    );
    const order = (Array.isArray(binderData.pageOrder) ? binderData.pageOrder : [])
      .map(clean)
      .filter(Boolean);
    if (!order.length) throw new Error("저장된 바인더의 페이지 순서를 찾지 못했습니다.");

    return order.map((pageId) => {
      const page = pageMap.get(pageId);
      if (!page) throw new Error(`저장된 페이지를 찾지 못했습니다: ${pageId}`);
      if (page.ownerUid !== state.user.uid) {
        throw new Error("이 페이지를 열 권한이 없습니다.");
      }
      return {
        pageId,
        page,
        pageCreatedAt: page.createdAt || null,
        legacy: false,
      };
    });
  }

  function updateSaveUi(message = "") {
    if (!saveButton || !saveStatus) return;

    if (!configured()) {
      saveButton.disabled = true;
      saveStatus.textContent = "저장 설정을 확인하지 못했습니다.";
      return;
    }
    if (!state.firebase) {
      saveButton.disabled = true;
      saveStatus.textContent = "로그인 상태를 확인하고 있습니다.";
      return;
    }
    if (!state.user) {
      saveButton.disabled = true;
      saveStatus.textContent = "Google 로그인 후 커스텀 바인더를 나만의도감에 저장할 수 있습니다.";
      return;
    }
    if (message) {
      saveStatus.textContent = message;
    } else if (state.currentBinderId) {
      saveStatus.textContent = `현재 ${state.pages.length}페이지 바인더를 수정 중입니다.`;
    } else {
      saveStatus.textContent = "배경 이미지 없이도 페이지와 카드 슬롯을 저장할 수 있습니다.";
    }

    saveButton.disabled = state.saving || !state.pages.length;
    saveButton.textContent = state.saving
      ? "저장 중…"
      : state.currentBinderId
        ? "변경 내용 저장"
        : "나만의도감에 저장";
    deleteButton.hidden = !state.currentBinderId;
  }

  function setBinderUrl(binderId = "") {
    const url = new URL(window.location.href);
    if (binderId) url.searchParams.set("binder", binderId);
    else url.searchParams.delete("binder");
    url.hash = "studio-custom";
    history.replaceState(null, "", url.pathname + url.search + url.hash);
  }

  function formatSavedTime(value) {
    try {
      const date = typeof value?.toDate === "function"
        ? value.toDate()
        : new Date(value || Date.now());
      return new Intl.DateTimeFormat("ko-KR", {
        month: "numeric",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }).format(date);
    } catch {
      return "";
    }
  }

  async function refreshLibrary() {
    if (!library || !libraryEmpty) return;
    library.replaceChildren();
    state.savedBinders = [];
    if (!state.user || !state.firebase) {
      state.savedWorkCount = 0;
      libraryEmpty.hidden = false;
      libraryEmpty.textContent = "Google 로그인 후 저장한 커스텀 바인더가 여기에 표시됩니다.";
      return;
    }

    const { firestoreModule, db } = state.firebase;
    try {
      const collectionRef = firestoreModule.collection(
        db,
        "users",
        state.user.uid,
        "customBinders",
      );
      const snapshot = await firestoreModule.getDocs(
        firestoreModule.query(
          collectionRef,
          firestoreModule.orderBy("updatedAt", "desc"),
          firestoreModule.limit(MAX_SAVED_WORKS),
        ),
      );
      state.savedWorkCount = snapshot.size;
      const fragment = document.createDocumentFragment();

      snapshot.forEach((documentSnapshot) => {
        const data = documentSnapshot.data() || {};
        const isV2 = Number(data.schemaVersion) === BINDER_SCHEMA_VERSION;
        const grid = isV2 ? (data.summary?.firstGrid || {}) : (data.grid || {});
        state.savedBinders.push({
          id: documentSnapshot.id,
          title: clean(data.title) || "커스텀 바인더",
          pageCount: isV2 ? Number(data.summary?.pageCount) || 1 : 1,
          cardCount: isV2
            ? Number(data.summary?.cardCount) || 0
            : Array.isArray(data.cards) ? data.cards.length : 0,
        });
        const item = document.createElement("article");
        item.className = "studio-custom-library-item";

        const copy = document.createElement("div");
        const title = document.createElement("strong");
        title.textContent = clean(data.title) || "커스텀 바인더";
        const meta = document.createElement("span");
        meta.textContent = [
          grid.cols && grid.rows ? `${grid.cols}×${grid.rows}` : "",
          isV2
            ? `${Number(data.summary?.pageCount) || 1}페이지 · ${Number(data.summary?.cardCount) || 0}장 배치`
            : Array.isArray(data.cards) ? `${data.cards.length}장 배치` : "",
          formatSavedTime(data.updatedAt),
        ].filter(Boolean).join(" · ");
        copy.append(title, meta);

        const open = document.createElement("button");
        open.type = "button";
        open.textContent = documentSnapshot.id === state.currentBinderId ? "편집 중" : "열기";
        open.disabled = documentSnapshot.id === state.currentBinderId;
        open.addEventListener("click", () => void loadSavedBinder(documentSnapshot.id));

        item.append(copy, open);
        fragment.append(item);
      });

      library.append(fragment);
      libraryEmpty.hidden = snapshot.size > 0;
      if (!snapshot.size) libraryEmpty.textContent = "저장한 작업이 없습니다.";
    } catch (error) {
      console.error("커스텀 바인더 목록 불러오기 실패", error);
      libraryEmpty.hidden = false;
      libraryEmpty.textContent = "저장한 작업 목록을 불러오지 못했습니다.";
    }
  }

  async function writeBackgroundChunks(reference, blob, chunkSet) {
    const { firestoreModule, db } = state.firebase;
    const raw = new Uint8Array(await blob.arrayBuffer());
    const chunkCount = Math.ceil(raw.length / CHUNK_BYTES);
    if (!chunkCount || chunkCount > 24) {
      throw new Error("배경 이미지 용량이 저장 한도를 초과했습니다.");
    }

    for (let start = 0; start < chunkCount; start += 4) {
      const batch = firestoreModule.writeBatch(db);
      const end = Math.min(chunkCount, start + 4);
      for (let index = start; index < end; index += 1) {
        const from = index * CHUNK_BYTES;
        const to = Math.min(raw.length, from + CHUNK_BYTES);
        const bytes = raw.slice(from, to);
        const chunkReference = firestoreModule.doc(
          reference,
          "chunks",
          `${chunkSet}_${String(index).padStart(3, "0")}`,
        );
        batch.set(chunkReference, {
          ownerUid: state.user.uid,
          chunkSet,
          index,
          data: firestoreModule.Bytes.fromUint8Array(bytes),
          size: bytes.length,
          updatedAt: firestoreModule.serverTimestamp(),
        });
      }
      await batch.commit();
    }

    return chunkCount;
  }

  async function deleteChunkSet(reference, chunkSet) {
    if (!chunkSet) return;
    const { firestoreModule, db } = state.firebase;
    const snapshot = await firestoreModule.getDocs(
      firestoreModule.collection(reference, "chunks"),
    );
    const matches = snapshot.docs.filter(
      (item) => item.data()?.chunkSet === chunkSet,
    );
    for (let start = 0; start < matches.length; start += 100) {
      const batch = firestoreModule.writeBatch(db);
      matches.slice(start, start + 100).forEach((item) => batch.delete(item.ref));
      await batch.commit();
    }
  }

  async function readBackgroundBlob(reference, background) {
    const { firestoreModule } = state.firebase;
    const chunkCollection = firestoreModule.collection(reference, "chunks");
    const snapshot = await firestoreModule.getDocs(chunkCollection);

    const chunkRows = snapshot.docs
      .map((chunkSnapshot) => chunkSnapshot.data() || {})
      .filter((data) => data.chunkSet === background?.chunkSet)
      .sort((a, b) => Number(a.index) - Number(b.index));

    const chunks = [];
    let total = 0;
    chunkRows.forEach((data) => {
      const bytes = data.data?.toUint8Array?.();
      if (!bytes) return;
      chunks.push(bytes);
      total += bytes.length;
    });

    if (!chunks.length || chunks.length !== Number(background?.chunkCount || 0)) {
      throw new Error("저장된 배경 이미지 조각을 모두 찾지 못했습니다.");
    }

    const merged = new Uint8Array(total);
    let offset = 0;
    for (const bytes of chunks) {
      merged.set(bytes, offset);
      offset += bytes.length;
    }

    if (background?.size && merged.length !== background.size) {
      throw new Error("저장된 배경 이미지 크기가 올바르지 않습니다.");
    }

    return new Blob([merged], { type: clean(background?.type) || "image/webp" });
  }

  function restorePlacement(entry, index) {
    return {
      id: clean(entry?.placementId) || makeId("card"),
      card: {
        key: clean(entry?.sourceKey),
        name: clean(entry?.name) || "카드",
        setCode: clean(entry?.setCode),
        setTitle: clean(entry?.setTitle),
        cardNumber: clean(entry?.cardNumber),
        rarity: clean(entry?.rarity),
        image: clean(entry?.imageUrl),
        normalImage: clean(entry?.normalImageUrl || entry?.imageUrl),
        printVariant: clean(entry?.printVariant) || "normal",
        variantImageFile: clean(entry?.variantImageFile),
        customDexKey: clean(entry?.customDexKey),
        sourceUrl: clean(entry?.sourceUrl),
        sourceLabel: clean(entry?.sourceLabel),
      },
      x: Number.isFinite(Number(entry?.x)) ? Number(entry.x) : 0,
      y: Number.isFinite(Number(entry?.y)) ? Number(entry.y) : 0,
      width: Number.isFinite(Number(entry?.width)) ? Number(entry.width) : 20,
      rotation: Number.isFinite(Number(entry?.rotation)) ? Number(entry.rotation) : 0,
      z: Number.isFinite(Number(entry?.z)) ? Number(entry.z) : index + 1,
      slotIndex:
        entry?.slotIndex !== null &&
        entry?.slotIndex !== undefined &&
        entry?.slotIndex !== "" &&
        Number.isInteger(Number(entry.slotIndex))
          ? Number(entry.slotIndex)
          : null,
    };
  }

  async function loadSavedBinder(binderId) {
    if (!state.user || !state.firebase || !binderId) return;
    const reference = binderRef(binderId);
    if (!reference) return;

    saveStatus.textContent = "저장한 작업을 불러오는 중…";
    saveButton.disabled = true;

    try {
      const snapshot = await state.firebase.firestoreModule.getDoc(reference);
      if (!snapshot.exists()) throw new Error("저장한 작업을 찾을 수 없습니다.");
      const data = snapshot.data() || {};
      if (data.ownerUid !== state.user.uid) throw new Error("이 작업을 열 권한이 없습니다.");

      const savedPages = await savedPagesData(binderId, data);
      releasePageObjectUrls();
      state.pages = savedPages.map((saved, index) => {
        const page = saved.page || {};
        const cols = Number(page.grid?.cols) || 3;
        const rows = Number(page.grid?.rows) || 4;
        const background = page.background || null;
        const placements = (Array.isArray(page.cards) ? page.cards : [])
          .slice(0, 20)
          .map(restorePlacement);
        const slots = normalizeSlots(page.slots, cols * rows);
        return {
          id: saved.pageId,
          title: clean(page.title) || pageTitle(index),
          grid: { cols, rows },
          background,
          sourceBlob: null,
          sourceFile: null,
          objectUrl: "",
          sourceWidth: Number(background?.width) || 0,
          sourceHeight: Number(background?.height) || 0,
          backgroundDirty: false,
          chunkCount: Number(background?.chunkCount) || 0,
          chunkSet: clean(background?.chunkSet),
          createdAt: saved.pageCreatedAt || null,
          placements,
          slots,
          images: (Array.isArray(page.images) ? page.images : [])
            .slice(0, 20)
            .map(restoreImageSource),
          nextZ: Math.max(0, ...placements.map((entry) => Number(entry.z) || 0)) + 1,
          loaded: true,
          isNew: saved.legacy,
        };
      });

      state.currentBinderId = binderId;
      state.currentCreatedAt = data.createdAt || null;
      state.currentSchemaVersion = Number(data.schemaVersion) || 1;
      state.linkedDexId = clean(data.linkedDexId);
      applyMissingDisplaySelection(data.settings?.missingCardDisplay);
      renderLinkedDexUi();
      state.deletedPageIds = new Set();
      state.orphanChunkSets = new Set();
      titleInput.value = clean(data.title);

      const firstPage = state.pages[0];
      if (!firstPage) throw new Error("저장된 페이지가 없습니다.");
      await applyPage(firstPage);

      setBinderUrl(binderId);
      deleteButton.hidden = false;
      updateSaveUi(
        state.currentSchemaVersion === 1
          ? "기존 저장 작업을 불러왔습니다. 다음 저장 시 여러 페이지 구조(v2)로 안전하게 전환됩니다."
          : `${state.pages.length}페이지 바인더를 불러왔습니다.`,
      );
      await refreshLibrary();
      await refreshPublishState();
    } catch (error) {
      console.error("커스텀 바인더 불러오기 실패", error);
      updateSaveUi(clean(error?.message) || "저장한 작업을 불러오지 못했습니다.");
    }
  }

  async function saveCurrentBinder(options = {}) {
    if (!state.user || !state.firebase) {
      updateSaveUi("Google 로그인 후 저장할 수 있습니다.");
      return;
    }

    const title = clean(titleInput.value).slice(0, 60);
    if (!title) {
      titleInput.focus();
      saveStatus.textContent = "작업 이름을 입력해 주세요.";
      return;
    }
    if (!state.pages.length) {
      window.alert("저장할 페이지가 없습니다.");
      return;
    }
    if (!state.currentBinderId && state.savedWorkCount >= MAX_SAVED_WORKS) {
      window.alert(`커스텀 바인더는 최대 ${MAX_SAVED_WORKS}개까지 저장할 수 있습니다.`);
      return;
    }

    captureCurrentPage();
    state.saving = true;
    updateSaveUi(`${state.pages.length}페이지를 저장하고 있습니다…`);

    const binderId = state.currentBinderId || makeId("binder");
    const reference = binderRef(binderId);
    const firestoreModule = state.firebase.firestoreModule;

    try {
      for (const page of state.pages) {
        const usedImageIds = new Set(
          (page.slots || [])
            .flatMap((slot) => [
              slot?.type === "image" ? clean(slot.imageId) : "",
              slot?.type === "card" ? clean(slot.underlayImageId) : "",
            ])
            .filter(Boolean),
        );
        page.images = (page.images || []).filter((image) => {
          if (usedImageIds.has(image.id)) return true;
          if (image.chunkSet) state.orphanChunkSets.add(image.chunkSet);
          if (image.objectUrl) URL.revokeObjectURL(image.objectUrl);
          return false;
        });

        if (page.sourceBlob) {
          if (
            !page.sourceWidth ||
            !page.sourceHeight ||
            page.sourceWidth > 20000 ||
            page.sourceHeight > 20000
          ) {
            throw new Error(`${page.title || "페이지"} 배경 이미지의 가로·세로는 1~20,000px이어야 합니다.`);
          }
          if (
            !state.currentBinderId ||
            page.backgroundDirty ||
            !page.chunkCount ||
            !page.chunkSet
          ) {
            if (page.chunkSet) state.orphanChunkSets.add(page.chunkSet);
            const chunkSet = makeId("blob");
            const chunkCount = await writeBackgroundChunks(
              reference,
              page.sourceBlob,
              chunkSet,
            );
            page.chunkSet = chunkSet;
            page.chunkCount = chunkCount;
            page.background = {
              name: (clean(page.sourceFile?.name) || clean(page.background?.name) || "background.webp").slice(0, 180),
              type: clean(page.sourceBlob.type || page.sourceFile?.type || page.background?.type) || "image/webp",
              size: page.sourceBlob.size,
              chunkCount,
              chunkSet,
              width: page.sourceWidth,
              height: page.sourceHeight,
            };
          }
        } else if (!page.background?.chunkSet) {
          page.background = null;
          page.chunkCount = 0;
          page.chunkSet = "";
        }

        for (const image of page.images || []) {
          if (
            image.blob &&
            (!image.width || !image.height || image.width > 20000 || image.height > 20000)
          ) {
            throw new Error(`${page.title || "페이지"} 슬롯 이미지의 가로·세로는 1~20,000px이어야 합니다.`);
          }
          if (
            image.blob &&
            (!state.currentBinderId || image.dirty || !image.chunkCount || !image.chunkSet)
          ) {
            if (image.chunkSet) state.orphanChunkSets.add(image.chunkSet);
            const chunkSet = makeId("tile");
            const chunkCount = await writeBackgroundChunks(reference, image.blob, chunkSet);
            image.chunkSet = chunkSet;
            image.chunkCount = chunkCount;
            image.size = image.blob.size;
            image.type = clean(image.blob.type || image.type) || "image/webp";
          }
          if (!image.chunkSet || !image.chunkCount) {
            throw new Error(`${page.title || "페이지"}의 슬롯 이미지 저장 정보가 올바르지 않습니다.`);
          }
        }
      }

      const now = firestoreModule.serverTimestamp();
      const batch = firestoreModule.writeBatch(state.firebase.db);

      state.pages.forEach((page, index) => {
        const cols = Number(page.grid?.cols) || 3;
        const rows = Number(page.grid?.rows) || 4;
        const slotCount = cols * rows;
        const grid = {
          cols,
          rows,
          slotCount,
          cardWidthMm: CARD_WIDTH_MM,
          cardHeightMm: CARD_HEIGHT_MM,
          canvasWidthMm: cols * CARD_WIDTH_MM,
          canvasHeightMm: rows * CARD_HEIGHT_MM,
        };
        const cards = page.placements.map((entry) => ({
          placementId: entry.id,
          sourceKey: entry.card.key,
          name: entry.card.name,
          setCode: entry.card.setCode,
          setTitle: entry.card.setTitle,
          cardNumber: entry.card.cardNumber,
          rarity: entry.card.rarity,
          imageUrl: entry.card.image,
          normalImageUrl: clean(entry.card.normalImage || entry.card.image),
          printVariant: clean(entry.card.printVariant) || "normal",
          variantImageFile: clean(entry.card.variantImageFile),
          customDexKey: clean(entry.card.customDexKey),
          sourceUrl: clean(entry.card.sourceUrl),
          sourceLabel: clean(entry.card.sourceLabel),
          x: Number(entry.x.toFixed(4)),
          y: Number(entry.y.toFixed(4)),
          width: Number(entry.width.toFixed(4)),
          widthMm: CARD_WIDTH_MM,
          heightMm: CARD_HEIGHT_MM,
          rotation: Number(entry.rotation.toFixed(2)),
          z: entry.z,
          slotIndex: Number.isInteger(entry.slotIndex) ? entry.slotIndex : null,
        }));
        const pageReference = binderPageRef(binderId, page.id);
        batch.set(pageReference, {
          schemaVersion: BINDER_SCHEMA_VERSION,
          ownerUid: state.user.uid,
          pageId: page.id,
          title: clean(page.title) || pageTitle(index),
          grid,
          background: page.background || null,
          cards,
          slots: normalizeSlots(page.slots, slotCount).map((slot) => ({ ...slot })),
          images: (page.images || []).map(persistedImageSource),
          createdAt: page.createdAt || now,
          updatedAt: now,
        });
      });

      state.deletedPageIds.forEach((pageId) => {
        batch.delete(binderPageRef(binderId, pageId));
      });

      const first = state.pages[0];
      const cardCount = state.pages.reduce(
        (sum, page) => sum + page.placements.length,
        0,
      );
      const metadata = {
        schemaVersion: BINDER_SCHEMA_VERSION,
        ownerUid: state.user.uid,
        title,
        linkedDexId: state.linkedDexId,
        pageOrder: state.pages.map((page) => page.id),
        summary: {
          pageCount: state.pages.length,
          cardCount,
          firstGrid: {
            cols: Number(first.grid?.cols) || 3,
            rows: Number(first.grid?.rows) || 4,
          },
        },
        settings: {
          defaultPrintMode: selectedCustomPrintMode(),
          missingCardDisplay: state.missingCardDisplay,
        },
        createdAt: state.currentCreatedAt || now,
        updatedAt: now,
      };
      batch.set(reference, metadata);
      await batch.commit();

      let linkedDexAddedCount = 0;
      const binderDexId = clean(state.linkedDexId);
      if (binderDexId) {
      const binderCards = state.pages.flatMap((page) =>
        (page.placements || []).map((entry) => entry.card || {}),
      );
      const dexReference = firestoreModule.doc(
        state.firebase.db,
        "users",
        state.user.uid,
        CONFIG.userCollection || "collections",
        "pokemonCollectionsDex",
      );
      linkedDexAddedCount = await firestoreModule.runTransaction(
        state.firebase.db,
        async (transaction) => {
          const snapshot = await transaction.get(dexReference);
          const rawDexes = snapshot.exists() ? snapshot.data()?.customDexes || {} : {};
          const oldDex = rawDexes[binderDexId];
          const existing = new Map(
            (oldDex?.cards || [])
              .map((card) => [clean(card?.key), card])
              .filter(([key]) => key),
          );
          const cards = [];
          binderCards.forEach((card) => {
            const key = clean(card.customDexKey || card.key || card.sourceKey);
            if (!key || existing.has(key)) {
              if (key && existing.has(key)) cards.push(existing.get(key));
              return;
            }
            cards.push({
              key,
              owned: false,
              manual: {
                name: clean(card.name).slice(0, 80),
                setCode: clean(card.setCode).slice(0, 30),
                cardNumber: clean(card.cardNumber).slice(0, 40),
                imageUrl: clean(card.normalImage || card.image).slice(0, 600),
              },
            });
          });
          const next = {
            id: binderDexId,
            binderId: binderDexId,
            title,
            description: "바인더 스튜디오에서 저장한 카드 도감",
            cards,
            createdAt: oldDex?.createdAt || new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          };
          transaction.set(
            dexReference,
            { customDexes: { ...rawDexes, [binderDexId]: next }, updatedAt: firestoreModule.serverTimestamp() },
            { merge: true },
          );
          return cards.length;
        },
      );
      }
      const [savedRoot, savedPagesSnapshot] = await Promise.all([
        firestoreModule.getDoc(reference),
        firestoreModule.getDocs(firestoreModule.collection(reference, "pages")),
      ]);
      const savedData = savedRoot.data() || {};
      const createdMap = new Map(
        savedPagesSnapshot.docs.map((item) => [item.id, item.data()?.createdAt || null]),
      );

      state.currentBinderId = binderId;
      state.currentCreatedAt = savedData.createdAt || state.currentCreatedAt;
      state.currentSchemaVersion = BINDER_SCHEMA_VERSION;
      state.deletedPageIds = new Set();
      state.pages.forEach((page) => {
        page.createdAt = createdMap.get(page.id) || page.createdAt;
        page.backgroundDirty = false;
        (page.images || []).forEach((image) => {
          image.dirty = false;
        });
        page.isNew = false;
      });

      const activeSets = new Set();
      state.pages.forEach((page) => {
        if (page.chunkSet) activeSets.add(clean(page.chunkSet));
        (page.images || []).forEach((image) => {
          if (image.chunkSet) activeSets.add(clean(image.chunkSet));
        });
      });
      for (const chunkSet of state.orphanChunkSets) {
        if (!activeSets.has(chunkSet)) {
          await deleteChunkSet(reference, chunkSet);
        }
      }
      state.orphanChunkSets = new Set();

      const current = activePage();
      if (current) {
        state.currentPageCreatedAt = current.createdAt || null;
        state.currentChunkCount = Number(current.chunkCount) || 0;
        state.currentChunkSet = clean(current.chunkSet);
        state.backgroundDirty = false;
        state.images = (current.images || []).map((image) => ({ ...image }));
      }

      setBinderUrl(binderId);
      renderPageControls();
      updateSaveUi(
        linkedDexAddedCount
          ? `${state.pages.length}페이지 저장 · 내 도감에 ${linkedDexAddedCount}장 추가했습니다.`
          : `${state.pages.length}페이지를 나만의도감에 저장했습니다.`,
      );
      await refreshLibrary();
      renderShareUi();
      if (state.isPublished && !options.skipPublicSync) {
        await publishCurrentBinder({ silent: true, skipSave: true });
      }
    } catch (error) {
      console.error("커스텀 바인더 저장 실패", error);
      updateSaveUi(clean(error?.message) || "저장하지 못했습니다. 잠시 후 다시 시도해 주세요.");
    } finally {
      state.saving = false;
      updateSaveUi(saveStatus.textContent);
      renderShareUi();
    }
  }

  async function deleteCurrentBinder() {
    if (!state.user || !state.firebase || !state.currentBinderId) return;
    const title = clean(titleInput.value) || "이 작업";
    if (!window.confirm(`‘${title}’ 저장 작업을 삭제할까요?`)) return;

    const reference = binderRef(state.currentBinderId);
    const { firestoreModule, db } = state.firebase;

    try {
      if (state.isPublished) {
        await removePublicBinderProjection({ confirmUser: false });
      }
      const [chunks, pages] = await Promise.all([
        firestoreModule.getDocs(firestoreModule.collection(reference, "chunks")),
        firestoreModule.getDocs(firestoreModule.collection(reference, "pages")),
      ]);
      const subdocuments = [...chunks.docs, ...pages.docs];
      for (let start = 0; start < subdocuments.length; start += 400) {
        const batch = firestoreModule.writeBatch(db);
        subdocuments.slice(start, start + 400).forEach((item) => batch.delete(item.ref));
        await batch.commit();
      }
      await firestoreModule.deleteDoc(reference);
      resetEditor(true);
      await refreshLibrary();
      updateSaveUi("저장 작업을 삭제했습니다.");
    } catch (error) {
      console.error("커스텀 바인더 삭제 실패", error);
      updateSaveUi(clean(error?.message) || "저장 작업을 삭제하지 못했습니다.");
    }
  }

  function resetEditor(clearUrl = true) {
    releasePageObjectUrls();
    panel.classList.remove("is-advanced-open", "is-search-open");
    if (quickAdvancedButton) {
      quickAdvancedButton.setAttribute("aria-expanded", "false");
      const label = quickAdvancedButton.querySelector("strong");
      if (label) label.textContent = "더보기";
    }
    state.currentBinderId = "";
    state.currentCreatedAt = null;
    state.currentSchemaVersion = BINDER_SCHEMA_VERSION;
    state.currentPageId = DEFAULT_PAGE_ID;
    state.currentPageCreatedAt = null;
    state.currentChunkCount = 0;
    state.currentChunkSet = "";
    state.backgroundDirty = false;
    state.slots = [];
    state.images = [];
    state.selectedSlots = new Set();
    state.slotSelectMode = false;
    state.backgroundTileMoveMode = false;
    activeBackgroundDrag = null;
    state.artFile = null;
    state.artBlob = null;
    if (state.artObjectUrl) URL.revokeObjectURL(state.artObjectUrl);
    state.artObjectUrl = "";
    state.artWidth = 0;
    state.artHeight = 0;
    if (artFileInput) artFileInput.value = "";
    if (artFileLabel) artFileLabel.textContent = "확장 이미지를 선택하세요";
    if (artMeta) artMeta.textContent = "PNG · JPG · WEBP · 최대 10MB";
    state.pages = [blankPage(DEFAULT_PAGE_ID, "3x4")];
    state.deletedPageIds = new Set();
    state.orphanChunkSets = new Set();
    state.linkedDexId = "";
    state.isPublished = false;
    state.publishing = false;
    applyMissingDisplaySelection("color");
    renderLinkedDexUi();
    state.placements = [];
    state.selectedId = "";
    state.nextZ = 1;
    titleInput.value = "";
    searchInput.value = "";
    const defaultGrid = gridInputs.find((input) => input.value === "3x4");
    if (defaultGrid) defaultGrid.checked = true;
    state.slots = emptySlots(12);
    clearImage(true);
    previewWrap.hidden = false;
    previewEmpty.hidden = true;
    renderGrid();
    renderSlotLayer();
    renderPageControls();
    renderSearchResults("");
    if (clearUrl) setBinderUrl("");
    deleteButton.hidden = true;
    updateSaveUi();
    renderShareUi();
    void refreshLibrary();
  }

  async function initializePersistence() {
    if (!configured()) {
      updateSaveUi();
      await refreshLibrary();
      await openPendingCardDialog();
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
      try {
        await authModule.setPersistence(auth, authModule.browserLocalPersistence);
      } catch (error) {
        console.warn("커스텀 바인더 로그인 유지 설정 실패", error);
      }
      state.firebase = {
        auth,
        authModule,
        firestoreModule,
        db: firestoreModule.getFirestore(app),
      };
      state.user = await firstAuthUser(auth, authModule);
      updateSaveUi();
      await Promise.all([refreshLibrary(), loadCustomDexes(), loadPublicProfile()]);

      const requestedBinder = clean(new URLSearchParams(window.location.search).get("binder"));
      if (requestedBinder && state.user) {
        activateTab("custom", false);
        await loadSavedBinder(requestedBinder);
        const params = new URLSearchParams(window.location.search);
        if (params.get("publish") === "1") {
          const published = await publishCurrentBinder({ skipSave: true });
          if (published && params.get("return") === "settings") {
            window.location.replace(`./collector-settings.html?binder=${encodeURIComponent(requestedBinder)}#binder-settings`);
            return;
          }
        }
      }
      await openPendingCardDialog();
    } catch (error) {
      console.error("커스텀 바인더 저장 초기화 실패", error);
      state.firebase = null;
      state.user = null;
      updateSaveUi("저장 기능을 초기화하지 못했습니다.");
      await refreshLibrary();
      await openPendingCardDialog();
    }
  }


  tabs.forEach((tab) => {
    tab.addEventListener("click", (event) => {
      event.preventDefault();
      activateTab(tab.dataset.studioTab);
    });
  });

  gridInputs.forEach((input) => input.addEventListener("change", handleGridChange));
  customPrintSizeInputs.forEach((input) =>
    input.addEventListener("change", updateCustomPrintUi),
  );
  missingDisplayInputs.forEach((input) =>
    input.addEventListener("change", () => {
      state.missingCardDisplay = selectedMissingDisplay();
      renderPlacements();
      updateCustomPrintUi();
    }),
  );
  linkedDexSelect?.addEventListener("change", () => {
    state.linkedDexId = clean(linkedDexSelect.value);
    renderPlacements();
    renderLinkedDexUi();
    updateSaveUi();
  });
  fileInput.addEventListener("change", () => loadFile(fileInput.files?.[0]));
  photoCameraInput?.addEventListener("change", () => void importBinderPhoto(photoCameraInput.files?.[0]));
  photoAlbumInput?.addEventListener("change", () => void importBinderPhoto(photoAlbumInput.files?.[0]));
  photoRecognizeButton?.addEventListener("click", () => void recognizeImportedPhotoCards());
  quickCardButton?.addEventListener("click", focusQuickCardSearch);
  quickSlotPhotoAction?.addEventListener("click", (event) => {
    if (event.target === quickSlotPhotoInput) return;
    event.preventDefault();
    openQuickMediaSourceDialog("slot");
  });
  quickSlotPhotoInput?.addEventListener("change", () => void loadQuickSlotPhoto(quickSlotPhotoInput.files?.[0]));
  quickEmptyButton?.addEventListener("click", clearQuickSlot);
  quickPageScanAction?.addEventListener("click", (event) => {
    if (event.target === quickPageScanInput) return;
    event.preventDefault();
    openQuickMediaSourceDialog("page");
  });
  quickPageScanInput?.addEventListener("change", () => void importBinderPhoto(quickPageScanInput.files?.[0]));
  quickVariantButton?.addEventListener("click", () => void openQuickVariants());
  quickBackgroundButton?.addEventListener("click", () =>
    setBackgroundTileMoveMode(!state.backgroundTileMoveMode)
  );
  quickAdvancedButton?.addEventListener("click", toggleQuickAdvanced);
  quickSourceButton?.addEventListener("click", openSelectedCardSource);
  backgroundMoveToggle?.addEventListener("click", () =>
    setBackgroundTileMoveMode(!state.backgroundTileMoveMode)
  );
  cardAddCloseButton?.addEventListener("click", () => closeCardAddDialog({ discard: true }));
  cardAddCancelButton?.addEventListener("click", () => closeCardAddDialog({ discard: true }));
  cardAddBinderSelect?.addEventListener("change", () => void selectCardAddBinder(cardAddBinderSelect.value));
  cardAddPageSelect?.addEventListener("change", async () => {
    const pageId = clean(cardAddPageSelect.value);
    if (pageId && pageId !== state.currentPageId) await switchPage(pageId);
    renderCardAddSlotOptions();
  });
  cardAddConfirmButton?.addEventListener("click", () => void confirmPendingCardPlacement());
  cardAddDialog?.addEventListener("click", (event) => {
    if (event.target === cardAddDialog) closeCardAddDialog({ discard: true });
  });
  variantCloseButton?.addEventListener("click", closeVariantDialog);
  variantDialog?.addEventListener("click", (event) => {
    if (event.target === variantDialog) closeVariantDialog();
  });
  artFileInput?.addEventListener("change", () => void loadArtFile(artFileInput.files?.[0]));
  slotSelectToggle?.addEventListener("click", () => {
    setSlotSelectMode(!state.slotSelectMode);
  });
  slotSelectAllButton?.addEventListener("click", () => selectAllSlots());
  slotSelectionClearButton?.addEventListener("click", () => clearSlotSelection());
  artApplyButton?.addEventListener("click", () => applyArtToSelectedSlots());
  slotClearButton?.addEventListener("click", () => clearSelectedSlots());
  undoButton?.addEventListener("click", () => void moveHistory("undo"));
  redoButton?.addEventListener("click", () => void moveHistory("redo"));

  ["dragenter", "dragover"].forEach((type) => {
    dropzone.addEventListener(type, (event) => {
      event.preventDefault();
      dropzone.classList.add("is-dragging");
    });
  });
  ["dragleave", "drop"].forEach((type) => {
    dropzone.addEventListener(type, (event) => {
      event.preventDefault();
      dropzone.classList.remove("is-dragging");
    });
  });
  dropzone.addEventListener("drop", (event) => loadFile(event.dataTransfer?.files?.[0]));

  searchInput.addEventListener("focus", () => {
    if (!state.catalogPromise && !state.catalog) {
      void ensureCatalog().catch((error) => console.error(error));
    }
  });
  searchInput.addEventListener("input", () => {
    window.clearTimeout(state.searchTimer);
    state.searchTimer = window.setTimeout(() => void runSearch(), 120);
  });

  editorTools.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-custom-action]");
    if (!button) return;
    handleToolAction(button.dataset.customAction);
  });

  previewStage.addEventListener("click", (event) => {
    if (event.target.closest(".studio-custom-card-placement")) return;
    if (event.target.closest(".studio-custom-slot")) return;
    state.selectedId = "";
    state.selectedSlots.clear();
    state.slotSelectMode = false;
    renderSlotLayer();
    updateEditorUi();
    updateQuickEditorUi();
  });

  resetButton.addEventListener("click", () => resetEditor(true));
  pagePrevButton?.addEventListener("click", () => {
    const index = activePageIndex();
    if (index > 0) void switchPage(state.pages[index - 1].id);
  });
  pageNextButton?.addEventListener("click", () => {
    const index = activePageIndex();
    if (index < state.pages.length - 1) void switchPage(state.pages[index + 1].id);
  });
  pageAddButton?.addEventListener("click", () => void addPage());
  pageDuplicateButton?.addEventListener("click", () => void duplicatePage());
  pageLeftButton?.addEventListener("click", () => movePage(-1));
  pageRightButton?.addEventListener("click", () => movePage(1));
  pageDeleteButton?.addEventListener("click", () => void deletePage());
  saveButton.addEventListener("click", () => void saveCurrentBinder());
  newButton.addEventListener("click", () => resetEditor(true));
  deleteButton.addEventListener("click", () => void deleteCurrentBinder());
  publishButton?.addEventListener("click", () => void publishCurrentBinder());
  unpublishButton?.addEventListener("click", () =>
    void removePublicBinderProjection({ confirmUser: true }),
  );
  copyLinkButton?.addEventListener("click", () => void copyPublicBinderLink());
  titleInput.addEventListener("input", () => {
    updateSaveUi();
    renderShareUi();
  });
  customPrintButton.addEventListener("click", () => void startCustomPrint());
  panel.querySelector("#studio-custom-gif-button")?.addEventListener("click", () => void exportBinderGif());
  function initializeStudioWizard() {
    const wizardButtons = [...panel.querySelectorAll("[data-wizard-step]")];
    const wizardStatus = panel.querySelector("#studio-wizard-status");
    const wizardTask = panel.querySelector("#studio-wizard-task");
    const wizardNext = panel.querySelector("#studio-wizard-next");
    const startChoice = panel.querySelector("#studio-start-choice");
    if (!wizardButtons.length || !wizardStatus) return;

    const stepCopy = {
      1: ["1단계 · 시작하기", "빈 바인더로 시작하거나 실제 바인더 사진을 선택하세요.", "사진으로 시작하거나 빈 바인더로 시작하세요."],
      2: ["2단계 · 페이지 구성", "페이지 수와 카드 포켓 그리드를 정한 뒤 다음 단계로 이동하세요.", "페이지를 추가하고 카드 칸 배열을 선택하세요."],
      3: ["3단계 · 카드 채우기", "미리보기의 칸을 누르고 카드 찾기·사진 넣기·빈칸을 사용하세요.", "미리보기의 칸을 누른 뒤 카드를 넣으세요."],
      4: ["4단계 · 저장·내보내기", "완성한 바인더를 나만의 도감, GIF 또는 PDF로 저장하세요.", "작업 이름을 입력하고 원하는 저장 방식을 선택하세요."],
    };
    let currentStep = startChoice?.hidden ? 2 : 1;

    function setWizardStep(step, { allowBeforeStart = false } = {}) {
      const nextStep = Math.max(1, Math.min(4, Number(step) || 1));
      if (nextStep > 1 && startChoice && !startChoice.hidden && !allowBeforeStart) {
        currentStep = 1;
      } else {
        currentStep = nextStep;
      }
      panel.classList.remove("wizard-step-1", "wizard-step-2", "wizard-step-3", "wizard-step-4");
      panel.classList.add(`wizard-step-${currentStep}`);
      wizardButtons.forEach((button) => {
        const active = Number(button.dataset.wizardStep) === currentStep;
        button.classList.toggle("is-current", active);
        button.setAttribute("aria-current", active ? "step" : "false");
      });
      const copy = stepCopy[currentStep];
      wizardStatus.innerHTML = `<strong>${copy[0]}</strong><span>${copy[1]}</span>`;
      if (wizardTask) wizardTask.textContent = `지금 할 일 · ${copy[2]}`;
      if (wizardNext) {
        const hideNext = currentStep === 1 || currentStep === 4;
        wizardNext.hidden = hideNext;
        wizardNext.style.display = hideNext ? "none" : "block";
        wizardNext.textContent = currentStep === 2
          ? "다음 단계 · 카드 채우기"
          : "다음 단계 · 저장·내보내기";
      }
    }

    wizardButtons.forEach((button) => {
      button.addEventListener("click", () => {
        setWizardStep(Number(button.dataset.wizardStep));
      });
    });
    wizardNext?.addEventListener("click", () => setWizardStep(currentStep + 1));
    const advanceAfterStart = () => {
      window.setTimeout(() => {
        if (startChoice?.hidden) setWizardStep(2, { allowBeforeStart: true });
      }, 0);
    };
    panel.querySelector("#studio-start-blank")?.addEventListener("click", advanceAfterStart);
    panel.querySelector("#studio-quick-page-scan")?.addEventListener("change", advanceAfterStart);
    panel.querySelector("#studio-custom-photo-camera")?.addEventListener("change", advanceAfterStart);
    panel.querySelector("#studio-custom-photo-album")?.addEventListener("change", advanceAfterStart);
    newButton?.addEventListener("click", () => window.setTimeout(() => setWizardStep(1), 0));
    resetButton?.addEventListener("click", () => window.setTimeout(() => setWizardStep(1), 0));

    if (startChoice) {
      new MutationObserver(() => {
        if (startChoice.hidden && currentStep === 1) setWizardStep(2, { allowBeforeStart: true });
      }).observe(startChoice, { attributes: true, attributeFilter: ["hidden"] });
    }
    setWizardStep(currentStep, { allowBeforeStart: true });
  }

  updateArtUi();
  updatePhotoImportUi();
  updateQuickEditorUi();

  window.addEventListener("resize", () => {
    applyStageGeometry();
    state.placements.forEach(clampPlacement);
    renderPlacements();
  });

  window.addEventListener("beforeunload", () => {
    releasePageObjectUrls();
  });

  root.customBinderEditor = Object.freeze({
    getDraft: draftSnapshot,
    hasBackground: () => Boolean(state.objectUrl),
    getPlacedCount: () => state.placements.length,
    getPageCount: () => state.pages.length,
  });

  resetEditor(false);
  initializeStudioWizard();
  activateTab(window.location.hash === "#studio-print" ? "print" : "custom", false);
  updateSaveUi();
  updateCustomPrintUi();
  renderShareUi();
  void initializePersistence();
})();
