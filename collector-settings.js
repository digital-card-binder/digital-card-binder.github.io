"use strict";

(function () {
  const SDK_VERSION = "12.16.0";
  const CONFIG = window.POKEMON_DEX_FIREBASE || {};
  const registry = window.CollectorCollectionRegistry;
  const sync = window.CollectorPublicSync;
  const elements = {
    signInGate: document.querySelector("#collector-signin-gate"),
    signIn: document.querySelector("#collector-signin"),
    content: document.querySelector("#collector-settings-content"),
    error: document.querySelector("#collector-settings-error"),
    profileSummary: document.querySelector("#collector-profile-summary"),
    profileForm: document.querySelector("#collector-profile-form"),
    profileNickname: document.querySelector("#collector-profile-nickname"),
    profileBio: document.querySelector("#collector-profile-bio"),
    profilePublicId: document.querySelector("#collector-profile-public-id"),
    profileAvatarFallback: document.querySelector("#collector-profile-avatar-fallback"),
    profileEdit: document.querySelector("#collector-profile-edit"),
    nickname: document.querySelector("#collector-nickname"),
    bio: document.querySelector("#collector-bio"),
    bioCount: document.querySelector("#collector-bio-count"),
    profileStatus: document.querySelector("#collector-profile-status"),
    profileCancel: document.querySelector("#collector-profile-cancel"),
    profileSave: document.querySelector("#collector-profile-save"),
    settingsGrid: document.querySelector("#collector-settings-grid"),
    settingsStatus: document.querySelector("#collector-settings-status"),
    settingsSave: document.querySelector("#collector-settings-save"),
    publicSyncPanel: document.querySelector("#collector-public-sync-panel"),
    publicSyncSummary: document.querySelector("#collector-public-sync-summary"),
    publicSyncFeedback: document.querySelector("#collector-public-sync-feedback"),
    publicSyncRefresh: document.querySelector("#collector-public-sync-refresh"),
    binderSettingsGrid: document.querySelector("#collector-binder-settings-grid"),
    binderSettingsStatus: document.querySelector("#collector-binder-settings-status"),
    ownerTools: document.querySelector("#collector-owner-tools"),
  };
  let firebase = null;
  let currentUser = null;
  let profile = null;
  let settings = new Map();
  let sourceDocuments = new Map();
  let customBinders = [];
  let publicBinderIds = new Set();
  let publicSyncRefreshing = false;

  function configured() {
    const config = CONFIG.config || {};
    return Boolean(
      CONFIG.enabled &&
        config.apiKey &&
        config.authDomain &&
        config.projectId,
    );
  }

  function setStatus(element, message, state = "") {
    if (!element) return;
    element.textContent = message;
    element.dataset.state = state;
  }

  function renderPublicSyncStatus() {
    const panel=elements.publicSyncPanel;
    if (!panel) return;
    panel.hidden=!currentUser || !profile?.profileCompleted;
    if (panel.hidden) return;
    const ids=registry.COLLECTION_ORDER.filter((collectionId)=>
      settings.get(collectionId)?.value?.visibility === "public"
    );
    elements.publicSyncRefresh.disabled=!ids.length || publicSyncRefreshing;
    if (!ids.length) {
      elements.publicSyncSummary.textContent="현재 공개로 선택한 도감이 없습니다.";
      return;
    }
    const timestamps=ids.map((collectionId)=>
      sync.lastSuccessfulSync?.(currentUser, collectionId) || ""
    ).filter((value)=>Number.isFinite(Date.parse(value)));
    const latest=timestamps.length
      ? new Date(Math.max(...timestamps.map((value)=>Date.parse(value))))
        .toLocaleString("ko-KR",{month:"numeric",day:"numeric",hour:"2-digit",minute:"2-digit"})
      : "";
    elements.publicSyncSummary.textContent=
      "공개 도감 "+ids.length+"개 · "+(latest
        ? "이 기기에서 마지막 반영 "+latest
        : "이 기기에서 확인된 반영 기록 없음");
  }

  // Refresh is explicit and reads current owner documents from the server.
  // Pending UI switches must be saved first, otherwise a refresh could silently
  // republish the previous visibility settings instead of the visible draft.
  async function refreshPublicCollections() {
    if (!currentUser || !profile?.profileCompleted || !firebase) return;
    if (elements.settingsGrid.querySelector(".is-dirty")) {
      setStatus(elements.publicSyncFeedback,"변경한 공개 설정을 먼저 저장해 주세요.","error");
      return;
    }
    const ids=registry.COLLECTION_ORDER.filter((collectionId)=>
      settings.get(collectionId)?.value?.visibility === "public"
    );
    if (!ids.length) {
      setStatus(elements.publicSyncFeedback,"공개로 선택한 도감이 없습니다.");
      return;
    }
    const button=elements.publicSyncRefresh;
    publicSyncRefreshing=true;
    button.disabled=true;
    button.textContent="다시 반영 중…";
    let succeeded=0;
    const failed=[];
    try {
      for (const collectionId of ids) {
        setStatus(elements.publicSyncFeedback,
          "공개 도감 확인 및 반영 중 · "+(succeeded+failed.length+1)+"/"+ids.length,"loading");
        try {
          await sync.syncCollectionWithRetry({
            db:firebase.db,
            firestoreModule:firebase.firestoreModule,
            user:currentUser,collectionId,preferServer:true,
          });
          succeeded++;
        } catch (error) {
          const detail=sync.publicSyncErrorDetail?.(error,collectionId) || {};
          const title=registry.COLLECTIONS[collectionId]?.title || collectionId;
          const reason=detail.code || detail.message || "원인 미확인";
          failed.push(title+" · "+(detail.stage || "unknown")+" · "+reason);
        }
      }
      renderPublicSyncStatus();
      setStatus(elements.publicSyncFeedback,failed.length
        ? succeeded+"개 반영, "+failed.length+"개 실패 ("+failed.slice(0,3).join(" · ")+"). 네트워크 확인 후 다시 시도해 주세요."
        : succeeded+"개 공개 도감을 최신 보유 기록으로 다시 반영했습니다.",
        failed.length?"error":"success");
    } finally {
      publicSyncRefreshing=false;
      button.disabled=false;
      button.textContent="공개 도감 다시 반영";
      renderPublicSyncStatus();
    }
  }

  function cleanNickname(value) {
    return String(value || "")
      .normalize("NFKC")
      .trim()
      .replace(/\s+/g, " ");
  }

  function normalizeNickname(value) {
    return cleanNickname(value)
      .toLocaleLowerCase("ko-KR")
      .replace(/ /g, "");
  }

  function validateNickname(value) {
    const nickname = cleanNickname(value);
    if (nickname.length < 2 || nickname.length > 20) {
      throw new Error("닉네임은 2자 이상 20자 이하로 입력해 주세요.");
    }
    if (!/^[가-힣A-Za-z0-9 ]+$/u.test(nickname)) {
      throw new Error("닉네임에는 한글, 영문, 숫자와 공백만 사용할 수 있습니다.");
    }
    return { nickname, nicknameNormalized: normalizeNickname(nickname) };
  }

  function randomId(length, alphabet) {
    const bytes = new Uint8Array(length);
    crypto.getRandomValues(bytes);
    return [...bytes].map((value) => alphabet[value % alphabet.length]).join("");
  }

  function createPublicId() {
    return randomId(12, "abcdefghijklmnopqrstuvwxyz0123456789");
  }

  function setProfileInitial(element, sourceProfile = profile) {
    element.textContent = (sourceProfile?.nickname || "C")
      .slice(0, 1)
      .toUpperCase();
  }

  function renderProfile() {
    if (!profile?.profileCompleted) {
      elements.profileSummary.hidden = true;
      elements.profileForm.hidden = false;
      elements.profileCancel.hidden = true;
      elements.profileSave.textContent = "컬렉터 프로필 만들기";
      return;
    }

    elements.profileNickname.textContent = profile.nickname;
    elements.profileBio.textContent = profile.bio || "한 줄 소개가 없습니다.";
    elements.profilePublicId.textContent = `PUBLIC ID · ${profile.publicId}`;
    setProfileInitial(elements.profileAvatarFallback);
    elements.profileSummary.hidden = false;
    elements.profileForm.hidden = true;
    elements.nickname.value = profile.nickname;
    elements.bio.value = profile.bio || "";
    elements.bioCount.textContent = String(elements.bio.value.length);
    elements.profileCancel.hidden = false;
    elements.profileSave.textContent = "프로필 저장";
  }

  function openProfileEditor() {
    elements.profileSummary.hidden = true;
    elements.profileForm.hidden = false;
    elements.nickname.focus();
    setStatus(elements.profileStatus, "");
  }

  function closeProfileEditor() {
    if (!profile) return;
    elements.nickname.value = profile.nickname;
    elements.bio.value = profile.bio || "";
    elements.bioCount.textContent = String(elements.bio.value.length);
    renderProfile();
  }

  function privateProfilePayload(fields, createdAt) {
    return {
      nickname: fields.nickname,
      nicknameNormalized: fields.nicknameNormalized,
      publicId: fields.publicId,
      bio: fields.bio,
      profileCompleted: true,
      createdAt,
      updatedAt: firebase.firestoreModule.serverTimestamp(),
    };
  }

  function publicProfilePayload(fields) {
    return {
      nickname: fields.nickname,
      bio: fields.bio,
      profileCompleted: true,
    };
  }

  function directoryRef(publicId = profile?.publicId) {
    return firebase.firestoreModule.doc(
      firebase.db,
      "publicCollectorDirectory",
      publicId,
    );
  }

  function hasPublicCollection(changedCollectionId = "", nextSetting = null) {
    return registry.COLLECTION_ORDER.some((collectionId) => {
      const setting =
        collectionId === changedCollectionId && nextSetting
          ? nextSetting
          : settings.get(collectionId)?.value;
      return setting?.visibility === "public";
    });
  }

  function hasPublicContent(changedCollectionId = "", nextSetting = null) {
    return hasPublicCollection(changedCollectionId, nextSetting) || publicBinderIds.size > 0;
  }

  function directoryPayload() {
    return {
      publicId: profile.publicId,
      updatedAt: firebase.firestoreModule.serverTimestamp(),
    };
  }

  async function reconcileDirectoryEntry() {
    if (!profile?.profileCompleted) return;
    try {
      const reference = directoryRef();
      const snapshot = await firebase.firestoreModule.getDoc(reference);
      const shouldBeListed = hasPublicContent();
      if (shouldBeListed && !snapshot.exists()) {
        await firebase.firestoreModule.setDoc(reference, directoryPayload());
      } else if (!shouldBeListed && snapshot.exists()) {
        await firebase.firestoreModule.deleteDoc(reference);
      }
    } catch (error) {
      console.warn("공개 컬렉터 보드 등록 상태를 확인하지 못했습니다.", error);
    }
  }

  function syncDirectoryInBatch(batch, collectionId, nextSetting) {
    if (!profile?.profileCompleted) return;
    const wasListed = hasPublicContent();
    const shouldBeListed = hasPublicContent(collectionId, nextSetting);
    if (shouldBeListed) {
      batch.set(directoryRef(), directoryPayload());
    } else if (wasListed) {
      batch.delete(directoryRef());
    }
  }

  async function createProfile(fields) {
    const nicknameRef = firebase.firestoreModule.doc(
      firebase.db,
      "collectorNicknames",
      fields.nicknameNormalized,
    );
    const privateRef = sync.profileRef(
      firebase.firestoreModule,
      firebase.db,
      currentUser.uid,
    );

    for (let attempt = 0; attempt < 3; attempt += 1) {
      const publicId = createPublicId();
      const next = { ...fields, publicId };

      try {
        await firebase.firestoreModule.runTransaction(
          firebase.db,
          async (transaction) => {
            const [nicknameSnapshot, profileSnapshot] = await Promise.all([
              transaction.get(nicknameRef),
              transaction.get(privateRef),
            ]);
            if (nicknameSnapshot.exists()) {
              const error = new Error("이미 사용 중인 컬렉터 닉네임입니다.");
              error.code = "collector/nickname-taken";
              throw error;
            }
            if (profileSnapshot.exists()) {
              const error = new Error("이미 컬렉터 프로필이 만들어져 있습니다.");
              error.code = "collector/profile-exists";
              throw error;
            }

            const createdAt = firebase.firestoreModule.serverTimestamp();
            transaction.set(nicknameRef, { claimed: true });
            transaction.set(
              firebase.firestoreModule.doc(
                firebase.db,
                "collectorNicknameOwners",
                fields.nicknameNormalized,
              ),
              { ownerUid: currentUser.uid, createdAt },
            );
            transaction.set(
              firebase.firestoreModule.doc(
                firebase.db,
                "collectorPublicIdOwners",
                publicId,
              ),
              { ownerUid: currentUser.uid, createdAt },
            );
            transaction.set(
              privateRef,
              privateProfilePayload(next, createdAt),
            );
            transaction.set(
              firebase.firestoreModule.doc(
                firebase.db,
                "publicProfiles",
                publicId,
              ),
              publicProfilePayload(next),
            );
          },
        );
        const snapshot = await firebase.firestoreModule.getDoc(
          privateRef,
        );
        return snapshot.data();
      } catch (error) {
        const profileSnapshot = await firebase.firestoreModule.getDoc(privateRef);
        if (profileSnapshot.exists()) return profileSnapshot.data();
        const nicknameSnapshot = await firebase.firestoreModule.getDoc(nicknameRef);
        if (
          error.code === "collector/nickname-taken" ||
          nicknameSnapshot.exists()
        ) {
          throw new Error("이미 사용 중인 컬렉터 닉네임입니다.");
        }
        if (attempt === 2) throw error;
      }
    }
    throw new Error("공개 프로필 식별값을 만들지 못했습니다.");
  }

  async function updateProfileIdentity(fields) {
    const privateRef = sync.profileRef(
      firebase.firestoreModule,
      firebase.db,
      currentUser.uid,
    );
    try {
      await firebase.firestoreModule.runTransaction(
        firebase.db,
        async (transaction) => {
          const profileSnapshot = await transaction.get(privateRef);
          if (!profileSnapshot.exists()) {
            throw new Error("컬렉터 프로필을 찾지 못했습니다.");
          }
          const current = profileSnapshot.data() || {};
          const nicknameChanged =
            fields.nicknameNormalized !== current.nicknameNormalized;
          const next = { ...current, ...fields };

          if (nicknameChanged) {
            const nextNicknameRef = firebase.firestoreModule.doc(
              firebase.db,
              "collectorNicknames",
              fields.nicknameNormalized,
            );
            const nicknameSnapshot = await transaction.get(nextNicknameRef);
            if (nicknameSnapshot.exists()) {
              const error = new Error("이미 사용 중인 컬렉터 닉네임입니다.");
              error.code = "collector/nickname-taken";
              throw error;
            }
            const createdAt = firebase.firestoreModule.serverTimestamp();
            transaction.set(nextNicknameRef, { claimed: true });
            transaction.set(
              firebase.firestoreModule.doc(
                firebase.db,
                "collectorNicknameOwners",
                fields.nicknameNormalized,
              ),
              { ownerUid: currentUser.uid, createdAt },
            );
            transaction.delete(
              firebase.firestoreModule.doc(
                firebase.db,
                "collectorNicknames",
                current.nicknameNormalized,
              ),
            );
            transaction.delete(
              firebase.firestoreModule.doc(
                firebase.db,
                "collectorNicknameOwners",
                current.nicknameNormalized,
              ),
            );
          }

          transaction.set(
            privateRef,
            privateProfilePayload(next, current.createdAt),
          );
          transaction.set(
            firebase.firestoreModule.doc(
              firebase.db,
              "publicProfiles",
              current.publicId,
            ),
            publicProfilePayload(next),
          );
        },
      );
    } catch (error) {
      if (error.code === "collector/nickname-taken") {
        throw new Error("이미 사용 중인 컬렉터 닉네임입니다.");
      }
      throw error;
    }
    const snapshot = await firebase.firestoreModule.getDoc(privateRef);
    return snapshot.data();
  }

  async function saveProfile(event) {
    event.preventDefault();
    if (!currentUser || !firebase) return;

    let nicknameFields;
    try {
      nicknameFields = validateNickname(elements.nickname.value);
    } catch (error) {
      setStatus(elements.profileStatus, error.message, "error");
      elements.nickname.focus();
      return;
    }
    const bio = String(elements.bio.value || "").trim();
    if (bio.length > 80) {
      setStatus(elements.profileStatus, "한 줄 소개는 80자 이하로 입력해 주세요.", "error");
      return;
    }

    elements.profileSave.disabled = true;
    elements.profileSave.textContent = "저장 중…";
    setStatus(elements.profileStatus, "컬렉터 프로필을 안전하게 저장하고 있습니다.", "loading");

    try {
      const fields = { ...nicknameFields, bio };
      profile = profile?.profileCompleted
        ? await updateProfileIdentity(fields)
        : await createProfile(fields);

      renderProfile();
      await loadBinderSettings();
      renderBinderSettings();
      renderSettings();
      setStatus(
        elements.profileStatus,
        "컬렉터 프로필을 저장했습니다.",
        "success",
      );
      elements.profileSummary.hidden = false;
      elements.profileForm.hidden = true;
    } catch (error) {
      console.error("컬렉터 프로필 저장 실패", error);
      setStatus(
        elements.profileStatus,
        error.message || "컬렉터 프로필을 저장하지 못했습니다.",
        "error",
      );
    } finally {
      elements.profileSave.disabled = false;
      elements.profileSave.textContent = profile?.profileCompleted
        ? "프로필 저장"
        : "컬렉터 프로필 만들기";
    }
  }

  async function loadProfile() {
    const snapshot = await firebase.firestoreModule.getDoc(
      sync.profileRef(firebase.firestoreModule, firebase.db, currentUser.uid),
    );
    profile = snapshot.exists() ? snapshot.data() || null : null;
  }

  async function loadSettings() {
    const reads = await Promise.all(
      registry.COLLECTION_ORDER.map(async (collectionId) => {
        const reference = sync.settingRef(
          firebase.firestoreModule,
          firebase.db,
          currentUser.uid,
          collectionId,
        );
        const snapshot = await firebase.firestoreModule.getDoc(reference);
        return [
          collectionId,
          {
            value: registry.normalizeSetting(
              collectionId,
              snapshot.exists() ? snapshot.data() || {} : null,
            ),
            exists: snapshot.exists(),
            createdAt: snapshot.exists() ? snapshot.data()?.createdAt : null,
          },
        ];
      }),
    );
    settings = new Map(reads);
  }

  async function loadSourceDocuments() {
    const byDocument = new Map();
    for (const collectionId of registry.COLLECTION_ORDER) {
      const documentId = registry.COLLECTIONS[collectionId].documentId;
      if (!byDocument.has(documentId)) {
        byDocument.set(
          documentId,
          window.DigitalCardBinder.firebaseAccount.readCollectionSnapshot(
            firebase.firestoreModule,
            sync.sourceRef(
              firebase.firestoreModule,
              firebase.db,
              currentUser.uid,
              collectionId,
            ),
          ),
        );
      }
    }
    const entries = await Promise.all(
      registry.COLLECTION_ORDER.map(async (collectionId) => {
        const documentId = registry.COLLECTIONS[collectionId].documentId;
        const snapshot = await byDocument.get(documentId);
        return [
          collectionId,
          sync.sourceDocumentFromSnapshot(snapshot, currentUser),
        ];
      }),
    );
    sourceDocuments = new Map(entries);
  }

  async function metricFor(collectionId) {
    try {
      const ownership = await registry.ownershipFor(
        collectionId,
        sourceDocuments.get(collectionId) || {},
      );
      return {
        owned: ownership.ownedKeys.length,
        total: ownership.catalog.items.length,
      };
    } catch (error) {
      console.warn(`${collectionId} 설정용 수집률 계산 실패`, error);
      return { owned: 0, total: 0 };
    }
  }

  function binderCollectionRef() {
    return firebase.firestoreModule.collection(
      firebase.db,
      "users",
      currentUser.uid,
      "customBinders",
    );
  }

  function publicBinderCollectionRef() {
    if (!profile?.profileCompleted || !profile?.publicId) return null;
    return firebase.firestoreModule.collection(
      firebase.db,
      "publicProfiles",
      profile.publicId,
      "binders",
    );
  }

  async function loadBinderSettings() {
    customBinders = [];
    publicBinderIds = new Set();
    if (!currentUser || !firebase) return;

    const privateSnapshot = await firebase.firestoreModule.getDocs(
      firebase.firestoreModule.query(
        binderCollectionRef(),
        firebase.firestoreModule.orderBy("updatedAt", "desc"),
        firebase.firestoreModule.limit(30),
      ),
    );
    customBinders = privateSnapshot.docs.map((snapshot) => ({
      id: snapshot.id,
      data: snapshot.data() || {},
    }));

    const publicRef = publicBinderCollectionRef();
    if (publicRef) {
      const publicSnapshot = await firebase.firestoreModule.getDocs(publicRef);
      publicBinderIds = new Set(publicSnapshot.docs.map((snapshot) => snapshot.id));
    }
  }

  function formatBinderTime(value) {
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

  function binderStudioPublishUrl(binderId) {
    const url = new URL("./studio.html", window.location.href);
    url.searchParams.set("binder", binderId);
    url.searchParams.set("publish", "1");
    url.searchParams.set("return", "settings");
    url.hash = "studio-custom";
    return url.href;
  }

  function publicBinderUrl(binderId) {
    if (!profile?.publicId || !binderId) return "";
    const url = new URL("./binder.html", window.location.href);
    url.searchParams.set("collector", profile.publicId);
    url.searchParams.set("binder", binderId);
    return url.href;
  }

  async function copyPublicBinderLink(binderId, button) {
    const url = publicBinderUrl(binderId);
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      const previous = button.textContent;
      button.textContent = "복사됨";
      window.setTimeout(() => {
        button.textContent = previous;
      }, 1400);
    } catch {
      window.prompt("공개 바인더 링크를 복사하세요.", url);
    }
  }

  async function deletePublicBinderProjection(binderId) {
    if (!profile?.profileCompleted || !profile?.publicId) return;
    const rootRef = firebase.firestoreModule.doc(
      firebase.db,
      "publicProfiles",
      profile.publicId,
      "binders",
      binderId,
    );
    const [pages, chunks] = await Promise.all([
      firebase.firestoreModule.getDocs(
        firebase.firestoreModule.collection(rootRef, "pages"),
      ),
      firebase.firestoreModule.getDocs(
        firebase.firestoreModule.collection(rootRef, "chunks"),
      ),
    ]);
    const documents = [...pages.docs, ...chunks.docs];
    for (let start = 0; start < documents.length; start += 300) {
      const batch = firebase.firestoreModule.writeBatch(firebase.db);
      documents.slice(start, start + 300).forEach((item) => batch.delete(item.ref));
      await batch.commit();
    }
    await firebase.firestoreModule.deleteDoc(rootRef);
    publicBinderIds.delete(binderId);
    await reconcileDirectoryEntry();
  }

  async function changeBinderVisibility(binderId, checked, input) {
    if (!profile?.profileCompleted) {
      input.checked = false;
      setStatus(
        elements.binderSettingsStatus,
        "바인더를 공개하려면 컬렉터 프로필을 먼저 만들어 주세요.",
        "error",
      );
      return;
    }

    input.disabled = true;
    if (checked) {
      setStatus(
        elements.binderSettingsStatus,
        "읽기 전용 공개본을 만드는 중입니다.",
        "loading",
      );
      window.location.href = binderStudioPublishUrl(binderId);
      return;
    }

    try {
      setStatus(elements.binderSettingsStatus, "바인더 공개를 중단하는 중입니다.", "loading");
      await deletePublicBinderProjection(binderId);
      renderBinderSettings();
      setStatus(
        elements.binderSettingsStatus,
        "바인더 공개를 중단했습니다. 편집 원본은 그대로 유지됩니다.",
        "success",
      );
    } catch (error) {
      console.error("바인더 공개 중단 실패", error);
      input.checked = true;
      setStatus(
        elements.binderSettingsStatus,
        error.message || "바인더 공개를 중단하지 못했습니다.",
        "error",
      );
    } finally {
      input.disabled = false;
    }
  }

  function renderBinderSettings() {
    if (!elements.binderSettingsGrid) return;
    if (!customBinders.length) {
      const empty = document.createElement("div");
      empty.className = "collector-binder-settings-empty";
      empty.innerHTML = '<strong>저장한 커스텀 바인더가 없습니다.</strong><span>바인더 스튜디오에서 만든 바인더를 저장하면 여기서 공개 여부를 관리할 수 있습니다.</span>';
      elements.binderSettingsGrid.replaceChildren(empty);
      setStatus(elements.binderSettingsStatus, "");
      return;
    }

    const cards = customBinders.map(({ id, data }) => {
      const card = document.createElement("article");
      card.className = "collector-setting-card collector-binder-setting-card";
      card.dataset.binderId = id;

      const identity = document.createElement("div");
      identity.className = "collector-setting-identity";
      const icon = document.createElement("span");
      icon.className = "collector-binder-setting-icon";
      icon.setAttribute("aria-hidden", "true");
      const copy = document.createElement("span");
      const title = document.createElement("strong");
      title.textContent = String(data.title || "커스텀 바인더");
      const meta = document.createElement("small");
      const pageCount = Number(data.summary?.pageCount) || 1;
      const cardCount = Number(data.summary?.cardCount) || 0;
      meta.textContent = [
        `${pageCount}페이지`,
        `${cardCount}장 배치`,
        formatBinderTime(data.updatedAt),
      ].filter(Boolean).join(" · ");
      copy.append(title, meta);
      identity.append(icon, copy);

      const isPublic = publicBinderIds.has(id);

      const visibility = document.createElement("div");
      visibility.className = "collector-binder-visibility";
      const stateLabel = document.createElement("span");
      stateLabel.className = `collector-binder-state ${isPublic ? "is-public" : "is-private"}`;
      stateLabel.textContent = isPublic ? "공개 중" : "비공개";
      visibility.append(stateLabel);

      if (isPublic) {
        const actions = document.createElement("div");
        actions.className = "collector-binder-public-actions";

        const view = document.createElement("a");
        view.className = "manager-button collector-binder-action";
        view.href = publicBinderUrl(id);
        view.target = "_blank";
        view.rel = "noopener";
        view.textContent = "공개 페이지 보기";

        const copyLink = document.createElement("button");
        copyLink.type = "button";
        copyLink.className = "manager-button collector-binder-action";
        copyLink.textContent = "링크 복사";
        copyLink.addEventListener("click", () => {
          void copyPublicBinderLink(id, copyLink);
        });

        actions.append(view, copyLink);
        visibility.append(actions);
      }

      const label = document.createElement("label");
      label.className = "collector-public-switch collector-binder-public-switch";
      const labelText = document.createElement("span");
      labelText.textContent = "공개 프로필에 표시";
      const input = document.createElement("input");
      input.type = "checkbox";
      input.checked = isPublic;
      input.disabled = !profile?.profileCompleted;
      const visual = document.createElement("i");
      visual.setAttribute("aria-hidden", "true");
      label.append(labelText, input, visual);

      input.addEventListener("change", () => {
        void changeBinderVisibility(id, input.checked, input);
      });

      card.append(identity, visibility, label);
      return card;
    });
    elements.binderSettingsGrid.replaceChildren(...cards);

    const requested = new URLSearchParams(window.location.search).get("binder");
    if (requested) {
      requestAnimationFrame(() => {
        const card = elements.binderSettingsGrid
          .querySelector(`[data-binder-id="${CSS.escape(requested)}"]`);
        card?.classList.add("is-return-highlight");
        card?.scrollIntoView({ behavior: "smooth", block: "center" });
      });
    }

    setStatus(
      elements.binderSettingsStatus,
      profile?.profileCompleted
        ? "바인더 공개는 여기서만 관리합니다. 켜면 공개 프로필에 표시되고, 끄면 공유 링크에서도 즉시 숨겨집니다."
        : "컬렉터 프로필을 만든 뒤 바인더를 공개할 수 있습니다.",
    );
  }

  async function renderSettings() {
    const visibleCollectionIds = registry.COLLECTION_ORDER.filter(
      (collectionId) => registry.COLLECTIONS[collectionId]?.settingsVisible !== false,
    );
    const metrics = await Promise.all(
      visibleCollectionIds.map((collectionId) => metricFor(collectionId)),
    );
    const cards = visibleCollectionIds.map((collectionId, index) => {
      const meta = registry.COLLECTIONS[collectionId];
      const setting = settings.get(collectionId)?.value || registry.defaultSetting(collectionId);
      const metric = metrics[index];
      const card = document.createElement("article");
      card.className = "collector-setting-card";
      card.dataset.collectionId = collectionId;
      card.innerHTML = `
        <div class="collector-setting-identity">
          <span class="collector-setting-number ui-icon ui-icon--${collectionId}" aria-hidden="true"></span>
          <span><strong></strong><small></small></span>
        </div>
        <label class="collector-public-switch collector-unified-public-switch">
          <span class="collector-unified-public-label">
            <strong>공개</strong>
            <small>내 대시보드 + 커뮤니티</small>
          </span>
          <input type="checkbox" data-setting="visibility" />
          <i aria-hidden="true"></i>
        </label>
      `;
      card.querySelector(".collector-setting-identity strong").textContent = meta.title;
      card.querySelector(".collector-setting-identity small").textContent =
        `${metric.owned.toLocaleString("ko-KR")} / ${metric.total.toLocaleString("ko-KR")}${meta.unit}`;
      const visibility = card.querySelector('[data-setting="visibility"]');
      // Keep legacy personal-only visibility unchanged until the member edits
      // this switch. A deliberate save unifies both visibility settings.
      visibility.checked = setting.visibility === "public";
      visibility.setAttribute("aria-label", meta.title + " 공개 설정");
      visibility.addEventListener("change", () => markSettingDirty(card));
      // 아트 테마 12개는 카드 한 장 대신 테마 도감 목록 안의 개별 줄로 보여 준다.
      if (collectionId === "artThemes") card.classList.add("is-theme-host");
      return card;
    });
    // 사이드바 분류와 같이, 테마 도감 계열은 하나의 "테마 도감" 묶음 안에서 각각 공개를 정한다.
    // 도감별 설정 문서와 저장 방식은 그대로이고 화면만 묶는다.
    const requestedCollection = new URLSearchParams(window.location.search).get("collection");
    const familyCards = cards.filter((card) => THEME_FAMILY.includes(card.dataset.collectionId));
    const looseCards = cards.filter((card) => !THEME_FAMILY.includes(card.dataset.collectionId));
    const family = document.createElement("details");
    family.className = "collector-theme-family";
    family.open = THEME_FAMILY.includes(requestedCollection);
    family.innerHTML = '<summary><span><strong>테마 도감</strong><small>AR · 작가 · 인물 · 월드 · 아트 테마</small></span><em></em></summary><div class="collector-theme-family-list"></div>';
    // 목록의 모든 항목을 같은 이모지 타일로 통일한다.
    familyCards.forEach((card) => {
      const id = card.dataset.collectionId;
      if (id === "artThemes") return;
      card.querySelector(".collector-setting-number")?.replaceWith(emojiTile(THEME_ROW_EMOJI[id]));
    });
    family.querySelector(".collector-theme-family-list").append(...familyCards);
    const updateFamilySummary = () => {
      const switches = [
        ...family.querySelectorAll('.collector-setting-card:not(.is-theme-host) [data-setting="visibility"]'),
        ...family.querySelectorAll("input[data-theme-group]"),
      ];
      family.querySelector("summary em").textContent =
        `${switches.length}개 중 ${switches.filter((input) => input.checked).length}개 공개`;
    };
    familyCards.forEach((card) =>
      card.querySelector('[data-setting="visibility"]')?.addEventListener("change", updateFamilySummary));
    updateFamilySummary();
    const wishCard = await createWishCard();
    elements.settingsGrid.replaceChildren(
      ...looseCards,
      ...(familyCards.length ? [family] : []),
      ...(wishCard ? [wishCard] : []),
    );
    const themeCard = cards.find((card) => card.dataset.collectionId === "artThemes");
    if (themeCard) void attachThemeGroups(themeCard, updateFamilySummary);

    const requested = requestedCollection;
    if (requested && registry.supportedCollectionId(requested)) {
      requestAnimationFrame(() => {
        elements.settingsGrid
          .querySelector(`[data-collection-id="${requested}"]`)
          ?.scrollIntoView({ behavior: "smooth", block: "center" });
      });
    }
  }

  // 위시카드: 테마 도감과 별개의 독립 항목. 저장은 위시 저장소(users/{uid}/wishlist/main)가 맡는다.
  async function createWishCard() {
    const wishlist = window.DigitalCardBinder?.wishlist;
    if (!wishlist) return null;
    try {
      await wishlist.ready();
    } catch (error) {
      return null;
    }
    if (wishlist.state.status !== "ready") return null;
    const card = document.createElement("article");
    card.className = "collector-setting-card";
    card.dataset.collectionId = "wish";
    card.innerHTML = `
      <div class="collector-setting-identity">
        <span class="collector-setting-number ui-icon ui-icon--heart" aria-hidden="true"></span>
        <span><strong>위시카드</strong><small></small></span>
      </div>
      <label class="collector-public-switch collector-unified-public-switch">
        <span class="collector-unified-public-label">
          <strong>공개</strong>
          <small>내 공개 프로필</small>
        </span>
        <input type="checkbox" data-setting="visibility" />
        <i aria-hidden="true"></i>
      </label>
    `;
    card.querySelector(".collector-setting-identity small").textContent =
      `${wishlist.list().length.toLocaleString("ko-KR")}장`;
    const input = card.querySelector('[data-setting="visibility"]');
    input.checked = wishlist.state.visibility === "public";
    input.setAttribute("aria-label", "위시카드 공개 설정");
    input.addEventListener("change", () => markSettingDirty(card));
    return card;
  }

  async function saveWishCard(card) {
    const wishlist = window.DigitalCardBinder.wishlist;
    const wanted = card.querySelector('[data-setting="visibility"]').checked;
    if (wanted && !profile?.profileCompleted) {
      throw new Error("위시카드: 컬렉터 프로필을 먼저 만들어 주세요.");
    }
    const result = await wishlist.setVisibility(wanted);
    if (result === "no-profile") throw new Error("위시카드: 컬렉터 프로필을 먼저 만들어 주세요.");
    if (result !== "ok") throw new Error("위시카드 공개 설정을 저장하지 못했습니다.");
  }

  const THEME_FAMILY = ["ar", "pokemon", "artist", "people", "trainerPokemon", "fossil", "promo", "world", "artThemes"];

  // 아트 테마 12개: 테마 도감 목록 안의 개별 공개 스위치. 하나라도 켜면 아트 테마 도감이 공개되고,
  // 꺼 둔 테마(hiddenGroups)는 공개 프로필에서 숨겨진다. 모두 끄면 비공개.
  const THEME_ROW_EMOJI = Object.freeze({
    eevee: "🦊", ar: "🎨", artist: "🖌️", trainerPokemon: "🤝", people: "🧑",
    world: "🌏", fossil: "🦴", promo: "🎁", pokemon: "📚",
    sleeping: "😴", connected: "🧩", evolution: "🦋", night: "🌙", season: "🌸", color: "🌈",
    sunset: "🌇", reflections: "🪞", food: "🍜", street: "🏙️", work: "💼", cameo: "🎬", crying: "😭",
  });

  function emojiTile(emoji) {
    const tile = document.createElement("span");
    tile.className = "collector-theme-emoji";
    tile.setAttribute("aria-hidden", "true");
    tile.textContent = emoji || "🃏";
    return tile;
  }

  async function attachThemeGroups(card, onChange) {
    let groups;
    try {
      groups = await registry.themeGroups();
    } catch (error) {
      console.warn("테마 목록을 불러오지 못했습니다.", error);
      return;
    }
    const master = card.querySelector('[data-setting="visibility"]');
    const saved = settings.get("artThemes")?.value || {};
    const hidden = new Set(saved.hiddenGroups || []);
    const wasPublic = saved.visibility === "public";
    const eeveeWasPublic = wasPublic && saved.eeveePublic === true;
    for (const group of groups) {
      const row = document.createElement("label");
      row.className = "collector-theme-group-row";
      const text = document.createElement("span");
      text.className = "collector-theme-group-text";
      const name = document.createElement("strong");
      name.textContent = group.name;
      const count = document.createElement("small");
      count.textContent = `${group.count.toLocaleString("ko-KR")}장`;
      text.append(name, count);
      const input = document.createElement("input");
      input.type = "checkbox";
      input.dataset.themeGroup = group.code;
      input.checked = group.code === "eevee"
        ? eeveeWasPublic
        : wasPublic && !hidden.has(group.code);
      input.setAttribute("aria-label", `${group.name} 공개`);
      input.addEventListener("change", () => {
        master.checked = [...card.querySelectorAll("input[data-theme-group]")].some((item) => item.checked);
        markSettingDirty(card);
        onChange?.();
      });
      const track = document.createElement("i");
      track.setAttribute("aria-hidden", "true");
      row.append(emojiTile(THEME_ROW_EMOJI[group.code]), text, input, track);
      card.append(row);
    }
    onChange?.();
  }

  function settingFromCard(card, collectionId) {
    const current = settings.get(collectionId)?.value || registry.defaultSetting(collectionId);
    let isPublic = card.querySelector('[data-setting="visibility"]').checked;
    if (collectionId === "artThemes") {
      const inputs = [...card.querySelectorAll("input[data-theme-group]")];
      if (inputs.length) isPublic = inputs.some((input) => input.checked);
      // 목록을 아직 못 불러왔으면 기존 숨김 설정을 그대로 유지한다.
      const eeveeInput = inputs.find((input) => input.dataset.themeGroup === "eevee");
      const hiddenGroups = inputs.length
        ? inputs
            .filter((input) => input.dataset.themeGroup !== "eevee" && !input.checked)
            .map((input) => input.dataset.themeGroup)
        : current.hiddenGroups || [];
      return {
        ...current,
        dashboardVisible: isPublic,
        visibility: isPublic ? "public" : "private",
        hiddenGroups,
        eeveePublic: eeveeInput ? eeveeInput.checked : current.eeveePublic === true,
      };
    }
    // One user choice controls both destinations, preserving all other
    // collection fields and the existing public/private Firestore schema.
    return {
      ...current,
      dashboardVisible: isPublic,
      visibility: isPublic ? "public" : "private",
    };
  }

  function markSettingDirty(card) {
    card.classList.add("is-dirty");
    setStatus(elements.settingsStatus, "저장하지 않은 변경사항이 있습니다.");
  }

  async function saveOneSetting(collectionId, draft) {
    const current = settings.get(collectionId) || {
      value: registry.defaultSetting(collectionId),
      exists: false,
      createdAt: null,
    };
    if (draft.visibility !== "private" && !profile?.profileCompleted) {
      throw new Error(`${registry.COLLECTIONS[collectionId].title}: 컬렉터 프로필을 먼저 만들어 주세요.`);
    }

    const next = {
      ...draft,
      visibility: draft.visibility === "public" ? "public" : "private",
      shareId: "",
    };
    const batch = firebase.firestoreModule.writeBatch(firebase.db);
    const settingReference = sync.settingRef(
      firebase.firestoreModule,
      firebase.db,
      currentUser.uid,
      collectionId,
    );
    const settingPayload = {
      schemaVersion: 1,
      collectionId,
      dashboardVisible: next.dashboardVisible,
      visibility: next.visibility,
      displayOrder: next.displayOrder,
      shareId: next.shareId,
      ...(collectionId === "artThemes"
        ? {
            hiddenGroups: registry.cleanHiddenGroups(next.hiddenGroups),
            eeveePublic: next.eeveePublic === true,
          }
        : {}),
      createdAt: current.exists
        ? current.createdAt
        : firebase.firestoreModule.serverTimestamp(),
      updatedAt: firebase.firestoreModule.serverTimestamp(),
    };

    if (!profile?.profileCompleted) {
      batch.set(settingReference, settingPayload);
      await batch.commit();
    } else {
      const publicReference = sync.publicProjectionRef(
        firebase.firestoreModule,
        firebase.db,
        profile.publicId,
        collectionId,
      );
      // Publishing must use the complete server-owned dataset, including
      // override shards. The settings screen's cached summary can be stale
      // and must never overwrite another device's public owned-card list.
      let projectionPayload = null;
      if (next.visibility === "public") {
        const context = await sync.loadPrivateContext({
          db: firebase.db,
          firestoreModule: firebase.firestoreModule,
          user: currentUser,
          collectionId,
          preferServer: true,
        });
        projectionPayload = await registry.buildProjection(
          collectionId,
          context.source,
          profile.publicId,
          { hiddenGroups: next.hiddenGroups, eeveePublic: next.eeveePublic === true },
        );
      }

      batch.set(settingReference, settingPayload);
      if (next.visibility === "public") {
        batch.set(publicReference, projectionPayload);
      } else {
        batch.delete(publicReference);
      }
      await batch.commit();
    }

    const snapshot = await firebase.firestoreModule.getDoc(settingReference);
    settings.set(collectionId, {
      value: registry.normalizeSetting(collectionId, snapshot.data() || next),
      exists: true,
      createdAt: snapshot.data()?.createdAt || current.createdAt,
    });
    await reconcileDirectoryEntry();
    if (next.visibility === "public") sync.recordSuccessfulSync?.({ user:currentUser, collectionId });
  }

  async function saveSettings() {
    const dirtyCards = [...elements.settingsGrid.querySelectorAll(".is-dirty")];
    if (!dirtyCards.length) {
      setStatus(elements.settingsStatus, "변경한 설정이 없습니다.");
      return;
    }
    elements.settingsSave.disabled = true;
    elements.settingsSave.textContent = "저장 중…";
    setStatus(elements.settingsStatus, "도감별 설정을 안전하게 저장하고 있습니다.", "loading");

    try {
      for (const card of dirtyCards) {
        const collectionId = card.dataset.collectionId;
        if (collectionId === "wish") {
          await saveWishCard(card);
        } else {
          await saveOneSetting(collectionId, settingFromCard(card, collectionId));
        }
        card.classList.remove("is-dirty");
      }
      setStatus(
        elements.settingsStatus,
        "설정을 저장했습니다. 실제 도감 데이터는 변경하지 않았습니다.",
        "success",
      );
      renderPublicSyncStatus();
    } catch (error) {
      console.error("도감 설정 저장 실패", error);
      setStatus(
        elements.settingsStatus,
        error.message || "도감 설정을 저장하지 못했습니다.",
        "error",
      );
    } finally {
      elements.settingsSave.disabled = false;
      elements.settingsSave.textContent = "변경한 설정 저장";
    }
  }

  function createAuthUi() {
    if (document.querySelector("#firebase-auth-panel")) return;
    const panel = document.createElement("div");
    panel.id = "firebase-auth-panel";
    panel.className = "firebase-auth-panel";
    panel.innerHTML = `
      <span class="firebase-auth-dot" aria-hidden="true"></span>
      <span id="firebase-auth-status">로그인 상태 확인 중</span>
      <button id="firebase-login" type="button">Google 로그인</button>
      <button id="firebase-logout" type="button" hidden>로그아웃</button>
    `;
    document.querySelector(".site-header")?.append(panel);
    panel.querySelector("#firebase-login").addEventListener("click", signIn);
    panel.querySelector("#firebase-logout").addEventListener("click", signOut);
  }

  function updateAuthUi(message = "") {
    const panel = document.querySelector("#firebase-auth-panel");
    const login = panel.querySelector("#firebase-login");
    const logout = panel.querySelector("#firebase-logout");
    panel.querySelector("#firebase-auth-status").textContent = message || (
      currentUser
        ? currentUser.displayName || currentUser.email || "내 계정"
        : "방문자"
    );
    panel.classList.toggle("is-account", Boolean(currentUser));
    const owner = Boolean(
      currentUser &&
        window.DigitalCardBinder?.firebaseAccount?.isOwner?.(CONFIG, currentUser),
    );
    panel.classList.toggle("is-owner", owner);
    login.hidden = Boolean(currentUser) || !configured();
    logout.hidden = !currentUser;
    elements.signInGate.hidden = Boolean(currentUser);
    elements.content.hidden = !currentUser;
    if (elements.ownerTools) elements.ownerTools.hidden = !owner;
  }

  async function signIn() {
    if (!firebase) return;
    const provider = new firebase.authModule.GoogleAuthProvider();
    try {
      await firebase.authModule.signInWithPopup(firebase.auth, provider, firebase.authModule.browserPopupRedirectResolver);
      window.location.reload();
    } catch (error) {
      if (error.code === "auth/popup-closed-by-user") return;
      alert(`Google 로그인에 실패했습니다.\n${error.message || ""}`);
    }
  }

  async function signOut() {
    if (!firebase) return;
    await firebase.authModule.signOut(firebase.auth);
    window.location.reload();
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

  async function initializeFirebase() {
    createAuthUi();
    if (!configured()) {
      updateAuthUi("Firebase 설정 필요");
      elements.signIn.disabled = true;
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
        console.warn("로그인 유지 설정을 적용하지 못했지만 현재 세션 확인을 계속합니다.", error);
      }
      firebase = {
        app,
        auth,
        db: firestoreModule.getFirestore(app),
        authModule,
        firestoreModule,
      };
      currentUser = await firstAuthUser(auth, authModule);
      updateAuthUi();
      if (!currentUser) return;

      setStatus(elements.settingsStatus, "도감 설정을 불러오는 중입니다.", "loading");
      await loadProfile();
      await Promise.all([loadSettings(), loadSourceDocuments(), loadBinderSettings()]);
      await reconcileDirectoryEntry();
      renderProfile();
      await renderSettings();
      renderBinderSettings();
      renderPublicSyncStatus();
      setStatus(elements.settingsStatus, "");
    } catch (error) {
      console.error("내 프로필 관리 초기화 실패", error);
      updateAuthUi("Firebase 연결 오류");
      elements.error.hidden = false;
    }
  }

  elements.signIn.addEventListener("click", signIn);
  elements.profileEdit.addEventListener("click", openProfileEditor);
  elements.profileCancel.addEventListener("click", closeProfileEditor);
  elements.bio.addEventListener("input", () => {
    elements.bioCount.textContent = String(elements.bio.value.length);
  });
  elements.profileForm.addEventListener("submit", saveProfile);
  elements.settingsSave.addEventListener("click", saveSettings);
  elements.publicSyncRefresh?.addEventListener("click",()=>void refreshPublicCollections());
  window.addEventListener("pokemon-dex:public-sync-success",renderPublicSyncStatus);
  void initializeFirebase();
})();
