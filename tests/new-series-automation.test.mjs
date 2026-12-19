import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import test from "node:test";

const root = new URL("../", import.meta.url);
const read = async (path) => readFile(new URL("../" + path, import.meta.url), "utf8");

test("new-series automation is connected to preparation and checks", async () => {
  const packageJson = JSON.parse(await read("package.json"));
  assert.match(packageJson.scripts["site:prepare"], /pokemon-collections:gaps:sync/);
  assert.match(packageJson.scripts["site:prepare"], /downstream-generic:sync/);
  assert.match(packageJson.scripts["site:check"], /pokemon-collections:gaps:check/);
  assert.match(packageJson.scripts["site:check"], /downstream-generic:check/);
});

test("gap filler supports scoped, repeatable check mode without changing source data", async () => {
  const source = await read("scripts/fill_pokemon_collection_gaps.py");
  assert.match(source, /selected_sets/);
  assert.match(source, /--set/);
  assert.match(source, /--check/);
  assert.match(source, /if check and added/);
  const result = spawnSync("python3", ["scripts/fill_pokemon_collection_gaps.py", "--check", "--set", "__missing_fixture_set__"], {
    cwd: new URL("../", import.meta.url),
    encoding: "utf8",
  });
  assert.equal(result.status, 0, result.stderr || result.stdout);
  assert.match(result.stdout, /added 0/);
});

test("generic downstream audit has no series-specific M6a gate", async () => {
  const source = await read("scripts/audit_new_series_downstream.py");
  assert.match(source, /--strict/);
  assert.match(source, /--set/);
  assert.match(source, /pokemonCollections/);
  assert.match(source, /artThemes/);
  assert.doesNotMatch(source, /canonicalCardCount.?176|30th CELEBRATION|m6a_137/);
});


test("official watch workflow is scheduled, manually runnable, and blocks unsafe publication", async () => {
  const workflow = await read(".github/workflows/official-series-automation.yml");
  assert.match(workflow, /schedule:/);
  assert.match(workflow, /workflow_dispatch:/);
  assert.match(workflow, /check-official-card-updates\.mjs/);
  assert.match(workflow, /npm run site:prepare/);
  assert.match(workflow, /npm run site:check/);
  assert.match(workflow, /cron: "0 7 \* \* \*"/);
  assert.match(workflow, /steps.scan.outputs.code != ''/);
  assert.ok(workflow.indexOf("npm run site:check") < workflow.indexOf("git push"));
  assert.doesNotMatch(workflow, /git add -A/);
});


test("official watch sends one deduplicated GitHub issue alert", async () => {
  const workflow = await read(".github/workflows/official-series-automation.yml");
  assert.match(workflow, /issues: write/);
  assert.match(workflow, /gh issue list --state open/);
  assert.match(workflow, /gh issue edit/);
  assert.match(workflow, /gh issue create/);
  assert.match(workflow, /\[official-watch\] 신규 공식 상품 감지/);
});


test("official watch alerts mention and assign the repository owner", async () => {
  const workflow = await read(".github/workflows/official-series-automation.yml");
  assert.match(workflow, /@Youngdeukseo/);
  assert.match(workflow, /--assignee Youngdeukseo/);
});
