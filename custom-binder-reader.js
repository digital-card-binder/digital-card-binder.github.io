"use strict";

(function () {
  let current = null;
  const clean = (value) => String(value ?? "").trim();
  const clamp = (value, min, max, fallback) => Math.max(min, Math.min(max, Number.isFinite(Number(value)) ? Number(value) : fallback));
  const element = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  };

  function release(session, urls = session.urls) {
    for (const url of urls) {
      URL.revokeObjectURL(url);
      session.urls.delete(url);
    }
  }

  function close() {
    if (!current) return;
    current.animation?.cancel();
    current.zoom?.close();
    release(current);
    current.reader.replaceChildren();
    current = null;
  }

  async function sourceUrl(session, source, request) {
    if (!source?.chunkSet) return "";
    const count = Number(source.chunkCount);
    if (!Number.isInteger(count) || count < 1 || count > 24) throw new Error("저장된 이미지 정보를 확인할 수 없습니다.");
    const { fs, ref } = session;
    const snapshots = await Promise.all(Array.from({ length: count }, (_, i) =>
      fs.getDoc(fs.doc(ref, "chunks", `${source.chunkSet}_${String(i).padStart(3, "0")}`))));
    const bytes = snapshots.map((snapshot, index) => {
      const data = snapshot.data();
      if (!data || data.ownerUid !== session.uid || data.chunkSet !== source.chunkSet || Number(data.index) !== index) {
        throw new Error("저장된 이미지 조각을 찾을 수 없습니다.");
      }
      const part = data.data?.toUint8Array?.();
      if (!part?.length) throw new Error("저장된 이미지 조각이 비어 있습니다.");
      return part;
    });
    const blob = new Blob(bytes, { type: source.type || "image/webp" });
    if (source.size && blob.size !== Number(source.size)) throw new Error("저장된 이미지 크기가 올바르지 않습니다.");
    if (current !== session || request !== session.request) return "";
    const url = URL.createObjectURL(blob);
    session.urls.add(url);
    return url;
  }

  function cropTile(tile, crop, url) {
    const safe = crop || {};
    const width = clamp(safe.width, .0001, 1, 1);
    const height = clamp(safe.height, .0001, 1, 1);
    const x = clamp(safe.x, 0, 1 - width, 0);
    const y = clamp(safe.y, 0, 1 - height, 0);
    tile.style.backgroundImage = `url("${url}")`;
    tile.style.backgroundSize = `${100 / width}% ${100 / height}%`;
    tile.style.backgroundPosition = `${width >= .9999 ? 0 : x / (1 - width) * 100}% ${height >= .9999 ? 0 : y / (1 - height) * 100}%`;
  }

  function ownership(dex, card) {
    const sourceKey = clean(card.sourceKey);
    const keys = [clean(card.customDexKey), sourceKey];
    const parts = sourceKey.split("::");
    if (parts.length >= 3 && /^\d+$/.test(parts.at(-1))) keys.push(parts.slice(0, -1).join("::"));
    return dex.cards.find((entry) => keys.includes(entry.key))?.owned;
  }

  function pageRatio(page) {
    return clamp(page.grid?.cols, 1, 5, 3) * 63 / (clamp(page.grid?.rows, 1, 5, 4) * 88);
  }

  async function buildStage(session, page, request) {
    const cols = clamp(page.grid?.cols, 1, 5, 3);
    const rows = clamp(page.grid?.rows, 1, 5, 4);
    const stage = element("div", "custom-binder-reader-stage");
    stage.style.aspectRatio = `${cols * 63} / ${rows * 88}`;

    const images = new Map((page.images || []).map((image) => [image.id, image]));
    const relevantIds = new Set((page.slots || []).map((slot) => slot.type === "card" ? slot.underlayImageId : slot.imageId).filter(Boolean));
    const [background, tiles] = await Promise.all([
      sourceUrl(session, page.background, request),
      Promise.all([...relevantIds].map(async (id) => [id, await sourceUrl(session, images.get(id), request)])),
    ]);
    if (current !== session || request !== session.request) return null;
    if (background) {
      const image = element("img", "custom-binder-reader-background");
      image.src = background;
      image.alt = "";
      stage.append(image);
    }
    const grid = element("div", "custom-binder-reader-grid");
    grid.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
    grid.style.gridTemplateRows = `repeat(${rows}, 1fr)`;
    const tileUrls = new Map(tiles);
    for (let i = 0; i < cols * rows; i++) {
      const tile = element("div", "custom-binder-reader-tile");
      const slot = (page.slots || [])[i];
      const id = slot?.type === "card" ? slot.underlayImageId : slot?.imageId;
      const url = tileUrls.get(id);
      if (url) cropTile(tile, slot.type === "card" ? slot.underlayCrop : slot.crop, url);
      grid.append(tile);
    }
    stage.append(grid);
    const layer = element("div", "custom-binder-reader-cards");
    for (const card of [...(page.cards || [])].sort((a, b) => Number(a.z) - Number(b.z))) {
      const node = element("div", "custom-binder-reader-card");
      node.style.left = `${Number(card.x) || 0}%`;
      node.style.top = `${Number(card.y) || 0}%`;
      node.style.width = `${Number(card.width) || 100 / cols}%`;
      node.style.transform = `rotate(${Number(card.rotation) || 0}deg)`;
      const image = element("img");
      image.alt = clean(card.name);
      image.src = clean(card.imageUrl || card.normalImageUrl);
      image.draggable = false;
      const owned = ownership(session.dex, card);
      if (owned === false) {
        const mode = session.binder.settings?.missingCardDisplay;
        if (mode === "dim" || mode === "grayscale") image.style.filter = "grayscale(1)";
        if (mode === "empty") image.style.visibility = "hidden";
      }
      node.append(image);
      if (owned !== undefined) node.append(element("span", `custom-binder-reader-badge ${owned ? "is-owned" : ""}`, owned ? "보유" : "미보유"));
      layer.append(node);
    }
    stage.append(layer);
    return stage;
  }

  function leaf(stage, side) {
    const node = element("div", `custom-binder-reader-leaf is-${side}`);
    if (stage) node.append(stage);
    return node;
  }

  function spreadFor(session, stages) {
    const spread = element("div", "custom-binder-reader-spread");
    spread.style.setProperty("--leaf-ratio", String(session.ratio));
    spread.append(leaf(stages[0], "left"), leaf(stages[1], "right"));
    return spread;
  }

  async function flip(session, oldSpread, newSpread, forward) {
    if (!oldSpread || !oldSpread.animate || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const scene = spreadFor(session, []);
    scene.className += " is-flipping";
    scene.setAttribute("aria-hidden", "true");
    const oldLeaves = oldSpread.children;
    const newLeaves = newSpread.children;
    const fixedLeft = (forward ? oldLeaves[0] : newLeaves[0]).cloneNode(true);
    const fixedRight = (forward ? newLeaves[1] : oldLeaves[1]).cloneNode(true);
    const sheet = element("div", `custom-binder-reader-sheet is-${forward ? "forward" : "backward"}`);
    const front = (forward ? oldLeaves[1] : oldLeaves[0]).cloneNode(true);
    const back = (forward ? newLeaves[0] : newLeaves[1]).cloneNode(true);
    front.className += " is-front";
    back.className += " is-back";
    sheet.append(front, back);
    scene.replaceChildren(fixedLeft, fixedRight, sheet);
    session.pageArea.replaceChildren(scene);
    const animation = sheet.animate([
      { transform: "rotateY(0deg)", offset: 0 },
      { transform: `rotateY(${forward ? -94 : 94}deg)`, offset: .5 },
      { transform: `rotateY(${forward ? -180 : 180}deg)`, offset: 1 },
    ], { duration: 650, easing: "cubic-bezier(.4,0,.25,1)", fill: "forwards" });
    session.animation = animation;
    try { await animation.finished; } catch { /* Closing the reader cancels the flip. */ }
    if (session.animation === animation) session.animation = null;
  }

  function updateNav(session) {
    const { index, pages, prev, next, position, busy } = session;
    position.textContent = index + 1 === pages.length
      ? `${index + 1} / ${pages.length}`
      : `${index + 1}–${index + 2} / ${pages.length}`;
    prev.disabled = busy || index === 0;
    next.disabled = busy || index + 2 >= pages.length;
  }

  async function renderPage(session, index) {
    if (current !== session || session.busy || index < 0 || index >= session.pages.length || index % 2) return;
    const request = ++session.request;
    const previous = new Set(session.urls);
    const { pageArea } = session;
    session.busy = true;
    updateNav(session);
    pageArea.setAttribute("aria-busy", "true");
    if (!session.spread) pageArea.replaceChildren(element("p", "custom-binder-reader-status", "페이지를 불러오는 중…"));
    try {
      const stages = await Promise.all([index, index + 1].map(i =>
        session.pages[i] ? buildStage(session, session.pages[i], request) : null));
      if (current !== session || request !== session.request) return;
      const spread = spreadFor(session, stages);
      await flip(session, session.spread, spread, index > session.index);
      if (current !== session || request !== session.request) return;
      pageArea.replaceChildren(spread);
      session.spread = spread;
      session.index = index;
      release(session, previous);
    } catch (error) {
      if (current !== session || request !== session.request) return;
      ++session.request;
      console.warn("바인더 페이지 불러오기 실패", error);
      release(session, [...session.urls].filter(url => !previous.has(url)));
      const retry = element("button", "manager-button", "다시 불러오기");
      retry.type = "button";
      retry.onclick = () => void renderPage(session, index);
      pageArea.replaceChildren(...(session.spread ? [session.spread] : []), element("p", "custom-binder-reader-status", "페이지를 불러오지 못했습니다."), retry);
    } finally {
      if (current === session) {
        session.busy = false;
        pageArea.setAttribute("aria-busy", "false");
        updateNav(session);
      }
    }
  }

  async function open({ reader, binderId, dex, user, firebase }) {
    if (!user || !firebase) { close(); return; }
    if (current?.id === binderId && current.uid === user.uid) {
      current.dex = dex;
      return;
    }
    close();
    const fs = firebase.firestoreModule;
    const ref = fs.doc(firebase.db, "users", user.uid, "customBinders", binderId);
    const session = { id: binderId, uid: user.uid, reader, ref, fs, dex, urls: new Set(), request: 0, index: 0, pages: [] };
    current = session;
    reader.replaceChildren(element("p", "custom-binder-reader-status", "바인더를 불러오는 중…"));
    try {
      const snapshot = await fs.getDoc(ref);
      const binder = snapshot.data();
      if (!binder || binder.ownerUid !== user.uid) throw new Error("저장한 바인더를 찾을 수 없습니다.");
      const order = Number(binder.schemaVersion) === 2 ? binder.pageOrder : null;
      const pages = order ? await Promise.all(order.map(async (id) => {
        const result = await fs.getDoc(fs.doc(ref, "pages", id));
        const page = result.data();
        if (!page || page.ownerUid !== user.uid) throw new Error("저장된 페이지를 찾을 수 없습니다.");
        return page;
      })) : [binder];
      if (current !== session) return;
      if (!pages.length) throw new Error("저장된 페이지가 없습니다.");
      session.binder = binder;
      session.pages = pages;
      session.ratio = Math.min(...pages.map(pageRatio));
      const nav = element("div", "custom-binder-reader-nav");
      const prev = element("button", "manager-button", "‹");
      const next = element("button", "manager-button", "›");
      prev.type = next.type = "button";
      prev.setAttribute("aria-label", "이전 페이지");
      next.setAttribute("aria-label", "다음 페이지");
      const position = element("strong");
      position.setAttribute("aria-live", "polite");
      nav.append(prev, position, next);
      const pageArea = element("div", "custom-binder-reader-page");
      const edit = element("a", "manager-button", "바인더 스튜디오에서 편집");
      edit.href = `./studio.html?binder=${encodeURIComponent(binderId)}#studio-custom`;
      Object.assign(session, { prev, next, position, pageArea });
      prev.onclick = () => void renderPage(session, session.index - 2);
      next.onclick = () => void renderPage(session, session.index + 2);
      let touch = null;
      let lastSwipe = 0;
      pageArea.addEventListener("click", (event) => {
        if (session.busy || Date.now() - lastSwipe < 400 || !event.target.closest) return;
        const stage = event.target.closest(".custom-binder-reader-stage");
        if (!stage || !session.spread?.contains(stage)) return;
        const dialog = element("dialog", "custom-binder-reader-zoom");
        if (!dialog.showModal) return;
        const closeButton = element("button", "manager-button", "닫기");
        closeButton.type = "button";
        closeButton.onclick = () => dialog.close();
        dialog.append(closeButton, stage.cloneNode(true));
        dialog.addEventListener("close", () => { dialog.remove(); session.zoom = null; });
        reader.append(dialog);
        session.zoom = dialog;
        dialog.showModal();
      });
      pageArea.addEventListener("touchstart", (event) => {
        touch = event.touches.length === 1 ? { x: event.touches[0].clientX, y: event.touches[0].clientY } : null;
      }, { passive: true });
      pageArea.addEventListener("touchend", (event) => {
        if (!touch || !event.changedTouches.length) return;
        const dx = event.changedTouches[0].clientX - touch.x;
        const dy = event.changedTouches[0].clientY - touch.y;
        touch = null;
        if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.5) {
          lastSwipe = Date.now();
          void renderPage(session, session.index + (dx < 0 ? 2 : -2));
        }
      }, { passive: true });
      pageArea.addEventListener("touchcancel", () => { touch = null; });
      reader.replaceChildren(nav, pageArea, edit);
      await renderPage(session, 0);
    } catch (error) {
      if (current !== session) return;
      console.warn("저장한 바인더 불러오기 실패", error);
      const retry = element("button", "manager-button", "다시 불러오기");
      retry.type = "button";
      retry.onclick = () => { close(); void open({ reader, binderId, dex, user, firebase }); };
      reader.replaceChildren(element("p", "custom-binder-reader-status", "저장한 바인더를 불러오지 못했습니다."), retry);
    }
  }

  window.CustomBinderReader = Object.freeze({ open, close });
})();
