import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const scripts = path.dirname(fileURLToPath(import.meta.url));

function run(script, cwd, ...args) {
  return execFileSync(process.execPath, [path.join(scripts, script), ...args], { cwd, encoding: "utf8" });
}

function workspace(...repos) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "fb-workspace-"));
  for (const name of repos) fs.mkdirSync(path.join(root, name, ".git", "info"), { recursive: true });
  return root;
}

test("init hosts a repo-local vault in the portal and links the repo back", () => {
  const root = workspace("app");
  fs.mkdirSync(path.join(root, "app", ".feature-books", "features"), { recursive: true });
  fs.writeFileSync(path.join(root, "app", ".feature-books", "features", "feat-a.md"), "---\nid: feat-a\ntype: feature\n---\n");

  run("fb-workspace.mjs", root, "init");

  const hosted = path.join(root, ".feature-books-workspace", "repos", "app");
  const vault = path.join(root, "app", ".feature-books");
  assert.ok(fs.lstatSync(hosted).isDirectory() && !fs.lstatSync(hosted).isSymbolicLink());
  assert.ok(fs.lstatSync(vault).isSymbolicLink());
  assert.equal(fs.realpathSync(vault), fs.realpathSync(hosted));
  assert.ok(fs.existsSync(path.join(hosted, "features", "feat-a.md")));
  assert.match(fs.readFileSync(path.join(root, "app", ".git", "info", "exclude"), "utf8"), /^\/\.feature-books$/m);

  // Idempotent: a second sync changes nothing and does not duplicate the exclude line.
  run("fb-workspace.mjs", root, "sync");
  assert.equal(fs.readFileSync(path.join(root, "app", ".git", "info", "exclude"), "utf8").match(/\.feature-books/g).length, 1);
});

test("sync converts the old reverse layout (portal symlink -> repo vault)", () => {
  const root = workspace("app");
  run("fb-workspace.mjs", root, "init");
  const vault = path.join(root, "app", ".feature-books");
  const hosted = path.join(root, ".feature-books-workspace", "repos", "app");
  fs.mkdirSync(path.join(vault, "features"), { recursive: true });
  fs.symlinkSync(path.relative(path.dirname(hosted), vault), hosted, "dir");

  run("fb-workspace.mjs", root, "sync");

  assert.ok(!fs.lstatSync(hosted).isSymbolicLink());
  assert.ok(fs.lstatSync(vault).isSymbolicLink());
  assert.ok(fs.existsSync(path.join(hosted, "features")));
});

test("sync leaves conflicting content in place and warns", () => {
  const root = workspace("app");
  run("fb-workspace.mjs", root, "init");
  fs.mkdirSync(path.join(root, "app", ".feature-books", "features"), { recursive: true });
  fs.mkdirSync(path.join(root, ".feature-books-workspace", "repos", "app", "features"), { recursive: true });

  const output = run("fb-workspace.mjs", root, "sync");

  assert.match(output, /app: content in both/);
  assert.ok(!fs.lstatSync(path.join(root, "app", ".feature-books")).isSymbolicLink());
});

test("fb-init inside a workspace creates the vault in the portal", () => {
  const root = workspace("app");
  run("fb-workspace.mjs", root, "init");

  run("fb-init.mjs", path.join(root, "app"));

  const hosted = path.join(root, ".feature-books-workspace", "repos", "app");
  assert.ok(fs.lstatSync(path.join(root, "app", ".feature-books")).isSymbolicLink());
  assert.ok(fs.existsSync(path.join(hosted, "_index.md")));
  assert.ok(fs.existsSync(path.join(hosted, "tasks", "issues")));
});
