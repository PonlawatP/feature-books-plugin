#!/usr/bin/env node
// Deterministic helpers for /fb-adr (Architecture Decision Records under <vault>/adr/). The AI owns
// the judgment (what was decided, which options, which books it impacts, the prose); this script
// only numbers, writes, and flips the superseded ADR.
//
// Usage:
//   node fb-adr.mjs next <english title or slug>
//   node fb-adr.mjs write <adr-id> --file <path-to-drafted-markdown> [--supersedes <adr-id>]
import fs from "node:fs";
import path from "node:path";
import { ADR_STATUSES, findVaultDir, parseFrontmatter, readContentLanguage } from "./_lib.mjs";

const ID_RE = /^adr-(\d{4})-[a-z0-9]+(?:-[a-z0-9]+)*$/;

function fail(error, message) {
  console.log(JSON.stringify({ error, message }));
  process.exit(1);
}

function slugify(s) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

function listAdrs(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir)
    .filter((f) => f.endsWith(".md") && ID_RE.test(path.basename(f, ".md")))
    .sort()
    .map((f) => {
      const text = fs.readFileSync(path.join(dir, f), "utf8");
      const fm = parseFrontmatter(text) || {};
      const heading = text.match(/^# (.+)$/m)?.[1] ?? "";
      return { id: path.basename(f, ".md"), title: fm.title || heading, status: fm.status || "" };
    });
}

// Set (or add after `status:`) one key inside the frontmatter block only.
function setFrontmatterKey(text, key, value) {
  const end = text.indexOf("\n---", 3);
  if (!text.startsWith("---") || end < 0) throw new Error("no frontmatter");
  let head = text.slice(0, end);
  const line = new RegExp(`^${key}:.*$`, "m");
  if (line.test(head)) head = head.replace(line, `${key}: ${value}`);
  else if (/^status:.*$/m.test(head)) head = head.replace(/^status:.*$/m, (m) => `${m}\n${key}: ${value}`);
  else head += `\n${key}: ${value}`;
  return head + text.slice(end);
}

function parseFlags(argv) {
  const positional = [];
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith("--")) flags[argv[i].slice(2)] = argv[++i];
    else positional.push(argv[i]);
  }
  return { positional, flags };
}

const [sub, ...rest] = process.argv.slice(2);
const vault = findVaultDir();
if (!vault) fail("no-vault", "No .feature-books/ vault found. Run fb-init first.");
const adrDir = path.join(vault, "adr");

if (sub === "next") {
  const slug = slugify(rest.join(" "));
  if (!slug) fail("bad-slug", "Give an English title or slug (the id must be ASCII kebab-case).");
  const adrs = listAdrs(adrDir);
  const top = adrs.reduce((n, a) => Math.max(n, Number(a.id.slice(4, 8))), 0);
  const id = `adr-${String(top + 1).padStart(4, "0")}-${slug}`;
  console.log(JSON.stringify({
    id,
    path: path.join(adrDir, `${id}.md`),
    language: readContentLanguage(vault),
    statuses: ADR_STATUSES,
    adrs,
  }, null, 2));
} else if (sub === "write") {
  const { positional: [id], flags } = parseFlags(rest);
  if (!id || !ID_RE.test(id)) fail("bad-id", `Id must look like adr-0001-some-slug, got "${id ?? ""}".`);
  if (!flags.file || !fs.existsSync(flags.file)) fail("no-file", "Pass --file <path-to-drafted-markdown>.");
  const target = path.join(adrDir, `${id}.md`);
  if (fs.existsSync(target)) fail("exists", `${target} already exists; edit it instead.`);
  let text = fs.readFileSync(flags.file, "utf8");
  const fm = parseFrontmatter(text);
  if (!fm || fm.id !== id || fm.type !== "adr") fail("bad-frontmatter", `Draft needs frontmatter with id: ${id} and type: adr.`);
  if (!ADR_STATUSES.includes(fm.status)) fail("bad-status", `status must be one of ${ADR_STATUSES.join("|")}.`);

  let superseded = null;
  if (flags.supersedes) {
    const old = path.join(adrDir, `${flags.supersedes}.md`);
    if (!fs.existsSync(old)) fail("no-superseded", `${old} does not exist.`);
    text = setFrontmatterKey(text, "supersedes", `"[[${flags.supersedes}]]"`);
    let oldText = fs.readFileSync(old, "utf8");
    oldText = setFrontmatterKey(oldText, "status", "superseded");
    oldText = setFrontmatterKey(oldText, "superseded_by", `"[[${id}]]"`);
    superseded = { id: flags.supersedes, file: old, text: oldText };
  }
  fs.mkdirSync(adrDir, { recursive: true });
  fs.writeFileSync(target, text);
  if (superseded) fs.writeFileSync(superseded.file, superseded.text);
  console.log(JSON.stringify({ written: target, superseded: superseded?.id ?? null }));
} else {
  console.error("Usage:\n  fb-adr.mjs next <english title or slug>\n  fb-adr.mjs write <adr-id> --file <draft.md> [--supersedes <adr-id>]");
  process.exit(1);
}
