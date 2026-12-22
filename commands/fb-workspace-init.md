---
description: Initialize a multi-repository Feature Books workspace portal
---

# Feature Books Workspace Init

Run `node "${CLAUDE_PLUGIN_ROOT}/scripts/fb-workspace.mjs" init $ARGUMENTS`.

This creates `.feature-books-workspace/` at the target workspace root, discovers only immediate
child repositories, records them in `workspace.json`, and generates an Obsidian dashboard. Each
existing repository `.feature-books/` vault is moved into `.feature-books-workspace/repos/<repo>/` and
replaced by a symlink back to it, so the workspace is the single home of all vault content.
It also seeds workspace Graph View colors, appearance, and a Dataview-powered `_index.md`.
