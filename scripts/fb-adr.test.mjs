import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const script = path.join(path.dirname(fileURLToPath(import.meta.url)), "fb-adr.mjs");

function fixture() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "fb-adr-"));
  fs.mkdirSync(path.join(root, ".feature-books", "adr"), { recursive: true });
  fs.writeFileSync(path.join(root, ".feature-books", "adr", "adr-0007-old-choice.md"),
    "---\nid: adr-0007-old-choice\ntype: adr\nstatus: accepted\ndate: 2026-01-01\n---\n\n# Old\n");
  return root;
}

function run(root, ...args) {
  try {
    return JSON.parse(execFileSync(process.execPath, [script, ...args], { cwd: root, encoding: "utf8" }));
  } catch (e) {
    return JSON.parse(e.stdout);
  }
}

function draft(root, id) {
  const file = path.join(root, "draft.md");
  fs.writeFileSync(file, `---\nid: ${id}\ntype: adr\nstatus: accepted\ndate: 2026-12-22\nimpacts: []\n---\n\n# New\n`);
  return file;
}

test("next numbers after the highest existing ADR", () => {
  const root = fixture();
  const out = run(root, "next", "Use TableCustom everywhere");
  assert.equal(out.id, "adr-0008-use-tablecustom-everywhere");
  assert.equal(out.adrs.length, 1);
});

test("next refuses a title with no ASCII slug", () => {
  assert.equal(run(fixture(), "next", "ตารางกลาง").error, "bad-slug");
});

test("write refuses to overwrite an existing ADR", () => {
  const root = fixture();
  assert.equal(run(root, "write", "adr-0007-old-choice", "--file", draft(root, "adr-0007-old-choice")).error, "exists");
});

test("write rejects a draft whose id does not match", () => {
  const root = fixture();
  assert.equal(run(root, "write", "adr-0008-new", "--file", draft(root, "adr-0009-other")).error, "bad-frontmatter");
});

test("supersede links both ways and flips the old status", () => {
  const root = fixture();
  const out = run(root, "write", "adr-0008-new-choice", "--file", draft(root, "adr-0008-new-choice"), "--supersedes", "adr-0007-old-choice");
  assert.equal(out.superseded, "adr-0007-old-choice");
  const adr = (f) => fs.readFileSync(path.join(root, ".feature-books", "adr", f), "utf8");
  const oldText = adr("adr-0007-old-choice.md");
  assert.match(oldText, /^status: superseded$/m);
  assert.match(oldText, /^superseded_by: "\[\[adr-0008-new-choice\]\]"$/m);
  assert.match(oldText, /# Old/);
  assert.match(adr("adr-0008-new-choice.md"), /^supersedes: "\[\[adr-0007-old-choice\]\]"$/m);
});
