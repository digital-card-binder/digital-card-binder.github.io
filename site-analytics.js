"use strict";

(function () {
  if (window.DcbAnalytics) return;
  const ID = "G-1PGEK04S21";
  const KEY = "dcbAnalyticsConsentV1";
  const HOST = "digital-card-binder.github.io";
  const PAGES = new Set(["ar.html","art-themes.html","artists.html","base-series.html","binder.html","card-radar.html","collector.html","collectors.html","custom.html","eevee.html","fossil.html","index.html","national.html","news.html","packs.html","people.html","pokemon-collections.html","pokemon-search.html","promo.html","series.html","studio.html","theme.html","trainer-pokemon.html","wish.html","world.html"]);
  const EVENTS = new Set([
    "scanner_open", "scanner_attempt", "scanner_auto_match", "scanner_candidates",
    "scanner_no_match", "scanner_error", "scanner_saved", "radar_search",
    "radar_stock_found", "radar_stock_not_found", "radar_stock_unverified", "radar_vending_lookup", "radar_search_error"
  ]);
  const page = location.pathname === "/" ? "index.html" : location.pathname.slice(1);
  const eligible = location.protocol === "https:" && location.hostname === HOST && PAGES.has(page);
  let active = false;
  let started = false;
  let choice = "";
  try { choice = localStorage.getItem(KEY) || ""; } catch {}
  function platform() {
    if (window.POKEMON_DEX_ANDROID_APP === true || typeof window.DigitalCardBinderApp !== "undefined") return "android_app";
    return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ? "mobile_web" : "desktop_web";
  }
  function send(name) {
    if (!active || !eligible || typeof window.gtag !== "function") return;
    // Deliberately do not accept arbitrary event parameters, query strings, titles,
    // search terms, coordinates, OCR output, user IDs, or card data.
    try {
      window.gtag("event", name, {
        send_to: ID,
        page_location: "https://" + HOST + "/" + page,
        page_title: page,
        page_referrer: "",
        dcb_platform: platform()
      });
    } catch {}
  }
  function start() {
    if (!eligible || choice !== "yes" || started || navigator.globalPrivacyControl === true || navigator.doNotTrack === "1") return;
    started = true;
    active = true;
    try {
      window["ga-disable-" + ID] = false;
      window.dataLayer = window.dataLayer || [];
      window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
      window.gtag("consent", "default", { analytics_storage: "granted", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" });
      window.gtag("js", new Date());
      window.gtag("config", ID, {
        send_page_view: false,
        allow_google_signals: false,
        allow_ad_personalization_signals: false,
        page_location: "https://" + HOST + "/" + page,
        page_title: page,
        page_referrer: "",
        cookie_expires: 7776000,
        cookie_update: false
      });
      send("page_view");
      const tag = document.createElement("script");
      tag.async = true;
      tag.referrerPolicy = "no-referrer";
      tag.src = "https://www.googletagmanager.com/gtag/js?id=" + ID;
      document.head.append(tag);
    } catch { active = false; }
  }
  function expireCookies() {
    try {
      const names = document.cookie.split(";").map(s => s.split("=")[0].trim())
        .filter(s => s === "_ga" || s === "_ga_" + ID.slice(2));
      for (const name of names) {
        document.cookie = name + "=; Max-Age=0; Path=/; SameSite=Lax; Secure";
        document.cookie = name + "=; Max-Age=0; Path=/; Domain=" + HOST + "; SameSite=Lax; Secure";
      }
    } catch {}
  }
  function setChoice(value) {
    choice = value;
    try { localStorage.setItem(KEY, value); } catch {}
    if (value === "yes") {
      if (started) location.reload();
      else start();
    } else {
      active = false;
      window["ga-disable-" + ID] = true;
      if (started && typeof window.gtag === "function") {
        try { window.gtag("consent", "update", { analytics_storage: "denied", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" }); } catch {}
      }
      expireCookies();
    }
    renderConsent();
  }
  function button(label, callback) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = label;
    b.style.cssText = "border:1px solid #a7b4c7;border-radius:8px;padding:8px 12px;background:#fff;color:#17233f;font:inherit;cursor:pointer";
    b.addEventListener("click", callback);
    return b;
  }
  function renderConsent() {
    const settings = document.getElementById("dcb-analytics-settings");
    document.getElementById("dcb-analytics-notice")?.remove();
    if (settings) {
      settings.replaceChildren(
        button("이용 통계 동의 (만 14세 이상)", () => setChoice("yes")),
        button("거부 / 동의 철회", () => setChoice("no"))
      );
      const status = document.createElement("p");
      status.textContent = "현재 브라우저: " + (choice === "yes" ? "동의" : choice === "no" ? "거부" : "미선택");
      settings.append(status);
    }
    if (!eligible || choice || navigator.globalPrivacyControl === true || navigator.doNotTrack === "1") return;
    const panel = document.createElement("aside");
    panel.id = "dcb-analytics-notice";
    panel.setAttribute("aria-label", "선택 이용 통계 동의");
    panel.style.cssText = "display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:10px 16px;border-bottom:1px solid #d9e0eb;background:#f6f8fc;color:#17233f;font-size:14px";
    const text = document.createElement("span");
    text.textContent = "서비스 개선을 위한 선택 이용 통계에 동의하시겠어요? 만 14세 이상만 동의할 수 있습니다.";
    const link = document.createElement("a");
    link.href = "./privacy.html#analytics";
    link.textContent = "개인정보 안내";
    panel.append(text, link, button("동의", () => setChoice("yes")), button("거부", () => setChoice("no")));
    const header = document.querySelector(".site-header");
    // In-flow notice, never a blocking overlay on mobile or a login prerequisite.
    if (header && header.parentElement) header.after(panel);
    else document.body.prepend(panel);
  }
  window.DcbAnalytics = Object.freeze({ track(name) { if (EVENTS.has(name)) send(name); } });
  window.addEventListener("storage", (event) => {
    if (event.key !== KEY) return;
    choice = event.newValue || "";
    if (choice !== "yes") {
      active = false;
      window["ga-disable-" + ID] = true;
      expireCookies();
    } else start();
    renderConsent();
  });
  const init = () => { start(); renderConsent(); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
})();
