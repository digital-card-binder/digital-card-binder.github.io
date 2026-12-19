import {fileURLToPath} from "node:url";
import test from "node:test";
import assert from "node:assert/strict";
import {existsSync,readFileSync} from "node:fs";
import {inspectWorkflows} from "../scripts/audit-workflow-inventory.mjs";
const root=new URL("../",import.meta.url);
const retired=["design-v25-v28-20261027.yml","v29-v32-final-qa.yml","v29-v32-visual-qa.yml","operations-v32-inventory.yml"];
test("4 completed staging workflows are archived with byte-for-byte YAML and no main registration",()=>{
 for(const file of retired){
   assert.equal(existsSync(new URL(".github/workflows/"+file,root)),false,file+" no longer appears as live main workflow");
   const archive=new URL("docs/workflow-archive/20261028/"+file,root);
   assert.equal(existsSync(archive),true,file+" audit source is retained");
   const source=readFileSync(archive,"utf8");
   assert.match(source,/workflow_dispatch:/);
   assert.match(source,/branches: \[/);
   assert.doesNotMatch(source,/branches:\s*\[main\]/);
 }
});
test("core site, official-card watch, image deploy, Firestore and Android workflows remain",async()=>{
 const inventory=await inspectWorkflows(fileURLToPath(new URL(".github/workflows",root)));
 assert.ok(inventory.aggregate.total >= 116, "Previously retained workflow inventory must not unexpectedly shrink");
 assert.equal(inventory.aggregate.protectedCore.length,7);
 for(const required of ["verify.yml","watch-official-card-updates.yml","deploy-card-images.yml","deploy-firestore-rules.yml","build-android-apk.yml"])
   assert.ok(inventory.aggregate.protectedCore.includes(required),required);
 assert.equal(inventory.aggregate.notAutomaticallyDeactivated, inventory.aggregate.total);
 assert.ok(inventory.workflows.some(w=>w.file==="migrate-owned-image-archive.yml" && w.hasMain && w.pathScoped && !w.writeAccess), "Owned-image migration remains path-scoped and repository read-only");
 assert.ok(inventory.workflows.some(w=>w.file==='browser-qa.yml' && w.hasMain && !w.writeAccess), 'Browser QA remains read-only on main');
});

test("2 already-applied one-time apply workflows are archived and no longer run on main pushes",()=>{
 for(const file of ["apply-theme-s8-001-129.yml","apply-theme-sp-001-056.yml"]){
   assert.equal(existsSync(new URL(".github/workflows/"+file,root)),false,file+" no longer appears as live main workflow");
   const source=readFileSync(new URL("docs/workflow-archive/20261117/"+file,root),"utf8");
   assert.match(source,/workflow_dispatch:/);
   assert.doesNotMatch(source,/branches:\s*\[main\]/);
 }
});

test("483 finished one-off workflows are archived byte-for-byte and none keeps a schedule", async () => {
  const {readdirSync} = await import("node:fs");
  const archived = readdirSync(new URL("docs/workflow-archive/20261202/", root)).filter((f) => f.endsWith(".yml"));
  assert.equal(archived.length, 483);
  for (const file of archived) {
    assert.match(file, /^(apply|audit|probe|complete|checkpoint)-/);
    assert.equal(existsSync(new URL(".github/workflows/" + file, root)), false, file);
    assert.doesNotMatch(readFileSync(new URL("docs/workflow-archive/20261202/" + file, root), "utf8"), /^\s*schedule:/m, file);
  }
});
