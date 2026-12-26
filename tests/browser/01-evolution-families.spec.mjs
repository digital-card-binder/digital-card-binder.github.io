import { test, expect } from "@playwright/test";
test("evolution index search, family detail, member filters and multi-select", async ({page}) => {
  test.setTimeout(90000);
  await page.route("**/*", route => ["GET","HEAD","OPTIONS"].includes(route.request().method()) ? route.continue() : route.abort());
  await page.goto("theme.html",{waitUntil:"domcontentloaded"});
  await page.getByRole("link",{name:/진화 계열 도감/}).click();
  await expect(page.locator(".family-link").first()).toBeVisible({timeout:45000});
  expect(await page.locator(".family-link").count()).toBe(340);
  await page.locator("#family-search").fill("0009");
  await expect(page.locator(".family-link")).toHaveCount(1);
  await expect(page.locator(".family-link").first()).toContainText("꼬부기 계열");
  await page.locator(".family-link").first().click();
  await expect(page.locator("#art-theme-card-grid article").first()).toBeVisible({timeout:45000});
  expect(await page.locator("#art-theme-card-grid article").count()).toBeGreaterThanOrEqual(65);
  await expect(page.locator("#art-theme-card-grid .art-story-section-header h3")).toHaveText(["#0007 꼬부기","#0008 어니부기","#0009 거북왕"]);
  await page.getByLabel("진화체 선택").selectOption("8");
  await expect(page.locator("#art-theme-card-grid .art-story-section-header h3")).toHaveText("#0008 어니부기");
  await page.getByRole("button",{name:"카드 선택",exact:true}).click();
  await page.getByRole("button",{name:"현재 카드 전체 선택",exact:true}).click();
  expect(await page.locator("#art-theme-card-grid .theme-select-check:checked").count()).toBe(await page.locator("#art-theme-card-grid article").count());
  expect(await page.locator("#art-theme-card-grid img[loading=lazy]").count()).toBeGreaterThan(0);
});

test("quick collection uses existing ownership API, preserves list, and keeps detail navigation", async ({page}) => {
  test.setTimeout(90000);
  await page.route("**/*", route => ["GET","HEAD","OPTIONS"].includes(route.request().method()) ? route.continue() : route.abort());
  await page.route(/\/firebase-page-manager\.js(?:\?|$)/, route => route.fulfill({
    contentType:"application/javascript",
    body:`
      window.__familySaves=[];
      window.PokemonDexPageAccount={
        ready:Promise.resolve(),canEdit:()=>true,
        applyGroups:groups=>groups.map(g=>({...g,cards:g.cards.map(c=>({...c,accountKey:g.code+'::'+c.meta+'::0'}))})),
        syncQuickCollectPreference:async()=>{},
        writeQuickCollectPreference:async()=>{},
        saveOwned:async(key,owned)=>{window.__familySaves.push({key,owned});}
      };
    `
  }));
  await page.goto("art-themes.html?families=1&theme=family-7",{waitUntil:"domcontentloaded"});
  await expect(page.locator("#catalog-quick-collect")).toBeVisible({timeout:45000});
  await page.locator("#catalog-quick-collect .catalog-quick-collect-switch").click();
  await expect(page.locator("body")).toHaveClass(/art-theme-quick-collect/);
  const first=page.locator("#art-theme-card-grid article").first();
  const button=first.locator(".art-theme-quick-card");
  await button.click();
  await expect(first).toHaveClass(/is-owned/);
  await expect(page.locator("#art-theme-dialog")).not.toBeVisible();
  expect(await page.evaluate(()=>window.__familySaves.length)).toBe(1);
  await button.click();
  await expect(first).toHaveClass(/is-missing/);
  expect(await page.evaluate(()=>window.__familySaves.length)).toBe(2);
  await first.locator(".art-theme-card-open").click();
  await expect(page.locator("#art-theme-dialog")).toBeVisible();
  await page.locator("#art-theme-dialog [data-detail-next]:visible,#art-theme-dialog [data-sheet-next]:visible").first().click();
  await expect(page.locator("#art-theme-dialog")).toBeVisible();
  expect(await page.evaluate(()=>window.__familySaves.length)).toBe(2);
});
