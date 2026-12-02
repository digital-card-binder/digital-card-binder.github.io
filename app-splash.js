"use strict";

/* 앱 시작화면: 안드로이드 앱 또는 홈 화면에 추가한 앱(PWA)에서 열 때만, 세션당 한 번 보여 준다.
   일반 웹 브라우저 방문에는 나타나지 않는다. 화면이 막히지 않도록 짧게(최대 약 3초) 보이고 스스로 사라진다. */
(function () {
  const SESSION_KEY = "dcb:app-splash:v1";
  const MIN_VISIBLE_MS = 3000;
  const MAX_VISIBLE_MS = 3500;
  const FADE_MS = 280;

  function isAppMode() {
    try {
      if (typeof window.DigitalCardBinderApp !== "undefined") return true;
      if (window.POKEMON_DEX_ANDROID_APP === true) return true;
      if (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) return true;
      return window.navigator.standalone === true;
    } catch (error) {
      return false;
    }
  }

  function alreadyShown() {
    try {
      if (window.sessionStorage.getItem(SESSION_KEY)) return true;
      window.sessionStorage.setItem(SESSION_KEY, "1");
      return false;
    } catch (error) {
      return false;
    }
  }

  if (!isAppMode() || alreadyShown()) return;

  const started = Date.now();
  const reduceMotion = Boolean(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  const style = document.createElement("style");
  style.textContent = `
    #dcb-app-splash{position:fixed;inset:0;z-index:2147483000;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:28px;background:linear-gradient(180deg,#eef3fb,#f8fafd);opacity:1;transition:opacity ${FADE_MS}ms ease;font-family:"Noto Sans KR",system-ui,-apple-system,"Segoe UI",sans-serif}
    #dcb-app-splash.is-leaving{opacity:0;pointer-events:none}
    #dcb-app-splash .splash-page{position:relative;box-sizing:border-box;width:min(272px,72vw);aspect-ratio:272/340;border-radius:22px;background:#fff;box-shadow:0 22px 40px rgba(30,41,120,.16);padding:8% 8% 8% 14.7%}
    #dcb-app-splash .splash-ring{position:absolute;left:5%;width:3.7%;height:7.6%;border-radius:999px;background:#17233f}
    #dcb-app-splash .splash-grid{display:grid;width:100%;height:100%;grid-template-columns:repeat(3,minmax(0,1fr));grid-template-rows:repeat(3,minmax(0,1fr));gap:3.7%}
    #dcb-app-splash .splash-slot{position:relative;border-radius:10px;border:1.5px dashed #b9c5db;background:rgba(255,255,255,.5)}
    #dcb-app-splash .splash-slot::before{content:"";position:absolute;inset:-1.5px;border-radius:10px;border:1.5px solid #fff;background:linear-gradient(150deg,var(--slot,#bfe3ff),#fff);box-shadow:0 6px 12px rgba(30,41,120,.12);opacity:0;transform:scale(.86)}
    #dcb-app-splash .splash-slot::after{content:"";position:absolute;left:12%;right:12%;top:14%;height:6%;border-radius:3px;background:rgba(23,35,63,.18);opacity:0}
    #dcb-app-splash .splash-slot.is-filled::before{opacity:1;transform:scale(1);transition:opacity .25s ease var(--delay,0ms),transform .25s ease var(--delay,0ms)}
    #dcb-app-splash .splash-slot.is-filled::after{opacity:1;transition:opacity .25s ease var(--delay,0ms)}
    #dcb-app-splash .splash-brand{display:flex;flex-direction:column;align-items:center;gap:8px;padding:0 16px;text-align:center}
    #dcb-app-splash .splash-title{display:flex;align-items:center;gap:10px}
    #dcb-app-splash .splash-title img{width:38px;height:38px;object-fit:contain}
    #dcb-app-splash .splash-title strong{font-size:24px;font-weight:900;color:#17233f;letter-spacing:-.02em;word-break:keep-all}
    #dcb-app-splash .splash-sub{margin:0;font-size:14px;font-weight:500;color:#5b6b86;word-break:keep-all}
  `;

  const colors = ["#bfe3ff", "#d9ccff", "#ffd9e2", "#c9f2dd", "#fff0b8", "#ffd8b8", "#bfe3ff", "#d9ccff", "#ffd9e2"];
  /* 칸이 한 장씩 채워지는 순서(화면이 정적이면 한 번에 채운다). */
  const fillOrder = [0, 1, 3, 4, 7, 2, 5, 8, 6];

  const root = document.createElement("div");
  root.id = "dcb-app-splash";
  root.setAttribute("role", "presentation");
  root.setAttribute("aria-hidden", "true");

  const page = document.createElement("div");
  page.className = "splash-page";
  for (const top of ["17.6%", "44.1%", "70.6%"]) {
    const ring = document.createElement("span");
    ring.className = "splash-ring";
    ring.style.top = top;
    page.append(ring);
  }
  const grid = document.createElement("div");
  grid.className = "splash-grid";
  const slots = colors.map((color, index) => {
    const slot = document.createElement("span");
    slot.className = "splash-slot";
    slot.style.setProperty("--slot", color);
    slot.style.setProperty("--delay", `${(fillOrder.indexOf(index) * (reduceMotion ? 0 : 110))}ms`);
    grid.append(slot);
    return slot;
  });
  page.append(grid);

  const brand = document.createElement("div");
  brand.className = "splash-brand";
  const title = document.createElement("div");
  title.className = "splash-title";
  const logo = document.createElement("img");
  logo.src = "./assets/brand/logo-symbol.png";
  logo.alt = "";
  const name = document.createElement("strong");
  name.textContent = "디지털 카드 바인더";
  title.append(logo, name);
  const sub = document.createElement("p");
  sub.className = "splash-sub";
  sub.textContent = "한 장씩 채워 가는 나만의 도감";
  brand.append(title, sub);

  root.append(page, brand);

  function mount() {
    if (document.getElementById("dcb-app-splash")) return;
    (document.head || document.documentElement).append(style);
    document.documentElement.append(root);
    window.requestAnimationFrame(() => window.requestAnimationFrame(() => {
      for (const index of fillOrder) slots[index].classList.add("is-filled");
    }));
  }

  let closed = false;
  function close() {
    if (closed) return;
    closed = true;
    root.classList.add("is-leaving");
    window.setTimeout(() => {
      root.remove();
      style.remove();
    }, FADE_MS + 40);
  }

  function closeWhenReady() {
    const wait = Math.max(0, MIN_VISIBLE_MS - (Date.now() - started));
    window.setTimeout(close, wait);
  }

  try {
    mount();
    if (document.readyState === "complete") closeWhenReady();
    else window.addEventListener("load", closeWhenReady, { once: true });
    window.setTimeout(close, MAX_VISIBLE_MS);
  } catch (error) {
    try {
      root.remove();
      style.remove();
    } catch (ignored) {
      /* 시작화면 때문에 사이트가 막히지 않게 조용히 포기한다. */
    }
  }
})();
