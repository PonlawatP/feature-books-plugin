---
description: Record a design decision as an Architecture Decision Record in .feature-books/adr/ (numbered, linked to the feature books it impacts, can supersede an older ADR)
argument-hint: <english title> [--supersedes adr-NNNN-slug]
---

Record a decision from the input: `$ARGUMENTS`

An ADR keeps the *result of thinking*: the problem, the options weighed, what was chosen and why, and
what follows from it. Feature books describe what the code does; ADRs say why it is that way.

Steps:

1. Run `node "${CLAUDE_PLUGIN_ROOT}/scripts/fb-adr.mjs" next "<english title or slug>"`. It returns
   JSON with the next `id` (`adr-NNNN-<slug>`), the `path`, the vault `language`, and the existing
   `adrs` (id, title, status).
   - Write all prose in `language`, translating the section headings below. Keep ids, paths, code and
     frontmatter keys unchanged. Do not infer the language from the user's message.
   - If the title is not in English, pick a short English slug yourself; the id must be ASCII.
   - Scan `adrs` for one this decision replaces or reverses. If there is one and the user did not say
     `--supersedes`, ask whether it supersedes it.
2. Collect the content from the conversation and the code, not from imagination:
   - context and problem (what forced a choice, with real evidence: measurements, errors, a meeting
     decision, a user instruction with its date),
   - the options that were actually considered (at least two),
   - the decision and the reason it won,
   - consequences: what gets easier, what gets harder, follow-up work.
   If the options or the reason are missing, ask the user. Never invent an alternative or a rationale.
3. Choose the impacted books: the feature/shared/api/state books whose behaviour this decision governs
   (read their frontmatter to confirm the ids exist). List them in `impacts`.
4. Run `date +%F` for today's date. Draft the ADR to a temp file:
   ```
   ---
   id: <id from step 1>
   type: adr
   status: accepted            # proposed while it still needs sign-off
   date: <today>
   last_reviewed: <today>
   related_files:
     - <files the decision is about>
   impacts:
     - "[[feat-...]]"
   ---

   # ADR-NNNN. <title in the vault language>

   - Status: Accepted
   - Date: <today>

   ## Context and problem statement
   ## Considered options
   ## Decision
   ## Consequences
   ```
5. Run `node "${CLAUDE_PLUGIN_ROOT}/scripts/fb-adr.mjs" write <id> --file <temp file>` and add
   `--supersedes <old-id>` when it replaces an older ADR (the script sets the old one to
   `status: superseded` with `superseded_by`, and adds `supersedes` to the new one). Fix and retry on
   an `error` reply; never write the file by hand.
6. In every impacted book, add `"[[<id>]]"` to `depends_on` (keeps relations bidirectional) and a
   Change Log row naming the ADR. When superseding, leave the old ADR's links in place: its
   `superseded_by` already points readers to the new one, and graph-lint keeps relations two-sided.
7. Run `node "${CLAUDE_PLUGIN_ROOT}/scripts/graph-lint.mjs"` and fix any error it reports for the
   new ADR. Report the created path, the books linked, and the superseded ADR if any.
