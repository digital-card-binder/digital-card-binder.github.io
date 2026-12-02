import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, existsSync } from "node:fs";

const root = new URL("../", import.meta.url);
const pages = readdirSync(root).filter((name) => name.endsWith(".html") && name !== "base-series.html");

test("every page has complete share-preview tags with matching title", () => {
  assert.ok(pages.length >= 25);
  for (const page of pages) {
    const html = readFileSync(new URL(page, root), "utf8");
    const title = html.match(/<title>([\s\S]*?)<\/title>/i)[1].replace(/\s+/g, " ").trim();
    for (const tag of ["og:type", "og:site_name", "og:title", "og:url", "og:image", "twitter:card"]) {
      assert.ok(html.includes(`"${tag}"`), `${page} missing ${tag}`);
    }
    assert.equal((html.match(/property="og:image"/g) || []).length, 1, `${page} og:image exactly once`);
    assert.ok(html.includes(`property="og:title" content="${title.replace(/&/g, "&amp;")}"`) || html.includes(`property="og:title" content="${title}"`), `${page} og:title matches <title>`);
    assert.match(html, new RegExp(`og:url" content="https://digital-card-binder\\.github\\.io/(${page === "index.html" ? "" : page})"`), `${page} og:url`);
  }
});

test("share image exists", () => {
  assert.ok(existsSync(new URL("assets/brand/og-image.png", root)));
});
