// Preserve every pre-automation baseline. Only independently audited additions
// may raise those totals, never silently accept a new count from the catalog.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const read = path => JSON.parse(readFileSync(new URL('../data/'+path,import.meta.url),'utf8'));
const registry = read('audits/theme-series-review-status.json');
export let artSlots = 0;
export const extra = {codes:[], cards:0, ar:0, arGroups:0, fossil:0, fossilGroups:0, trainer:0, categories:{}};
for (const [key,review] of Object.entries(registry.reviews)) {
  if (review.automationVersion !== 1) continue;
  const {decisions, rarities, setCode} = read(review.evidenceFile.slice(5));
  assert.equal(setCode.toLowerCase(),key);
  assert.equal(Object.keys(decisions).length,review.reviewedCardCount);
  extra.codes.push(setCode);
  extra.cards += review.reviewedCardCount;
  let fossils = 0;
  for (const row of Object.values(decisions)) {
    artSlots += registry.policy.themes.filter(t=>row[t]).length;
    if (row.fossil) {
      fossils++;
      const category = row.fossil.category;
      extra.categories[category] = (extra.categories[category] || 0)+1;
    }
    if (row['trainer-pokemon']) extra.trainer++;
  }
  extra.fossil += fossils;
  extra.fossilGroups += Number(fossils>0);
  const ar = rarities.filter(r=>['AR','SAR','SR','UR','HR','MUR','SSR'].includes(r)).length;
  extra.ar += ar;
  extra.arGroups += Number(ar>0);
}
