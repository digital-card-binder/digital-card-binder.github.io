import { test, expect } from '@playwright/test';

const originals = [
  "sm6a_062",
  "sp_115",
  "clf_004",
  "clf_005",
  "clf_007",
  "clf_008",
  "clf_009",
  "clf_011",
  "clf_012",
  "clf_013",
  "clf_014",
  "clf_016",
  "clf_018",
  "clf_023",
  "clk_004",
  "clk_005",
  "clk_008",
  "clk_009",
  "clk_011",
  "clk_012",
  "clk_016",
  "clk_017",
  "clk_018",
  "clk_023",
  "clk_030",
  "cll_004",
  "cll_005",
  "cll_006",
  "cll_012",
  "cll_015",
  "cll_016",
  "cll_017",
  "cll_024"
];

test('archived Korean artwork decodes at full resolution', async ({ page }) => {
  await page.goto('/assets/verified-cards/sm6a_062.avif');
  for (const code of originals) {
    const size = await page.evaluate(async key => {
      const img = new Image();
      img.src = '/assets/verified-cards/' + key + '.avif';
      await img.decode();
      return [img.naturalWidth, img.naturalHeight];
    }, code);
    expect(size, code).toEqual([480, 670]);
  }
});
