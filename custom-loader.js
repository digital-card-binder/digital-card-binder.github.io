"use strict";

const DYNAMIC_ASSET_VERSIONS = {"./custom-public.js":"f67014a8a01a","./custom-granular-sharing.js":"b6808a1ddd6e","./custom.js":"ca2c08ebe1d9","./custom-mobile-actions.js":"a451acbae336","./custom-sync.js":"30449439bfb6"};

(function () {
  const params = new URLSearchParams(window.location.search);
  const publicRequested = /^[a-z0-9]{12}$/.test(params.get("collector") || "");
  window.CustomDexPublicViewRequested = publicRequested;

  function load(src, onload) {
    const script = document.createElement("script");
    script.src = `${src}?v=${DYNAMIC_ASSET_VERSIONS[src] || (src === "./custom-mobile-ux.js" ? "a454559127ee" : "1")}`;
    script.async = false;
    if (onload) script.addEventListener("load", onload, { once: true });
    document.head.append(script);
  }

  if (window.CustomDexPublicViewRequested) {
    load("./custom-public.js");
    return;
  }

  load("./custom-granular-sharing.js", () => {
    load("./custom.js", () => {
      load("./custom-mobile-actions.js", () => {
        load("./custom-mobile-ux.js", () => {
          load("./custom-sync.js");
        });
      });
    });
  });
})();
