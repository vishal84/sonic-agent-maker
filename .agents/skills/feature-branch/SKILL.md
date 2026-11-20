---
name: feature-branch
description: >-
  Standardized git feature-branch command and runbook for Sonic Agent Maker.
  Use whenever starting, verifying, merging, or opening a PR for any new feature
  (zone, act, character, badnik, boss, friend, mechanic, Studio feature, or tool)
  so every feature is created on a `feat/<slug>` branch through `tools/feature_branch.js`.
  Don't use for read-only codebase questions.
---

# Feature Branch Workflow (`/feature-branch`)

Every new feature in **Sonic Agent Maker** is created, verified, and landed through `tools/feature_branch.js` so the exact same process runs every time.

## 1. Start a New Feature Branch

Run **before** creating or modifying any feature files:

```bash
node tools/feature_branch.js start <feature-slug>
```

What this enforces automatically:
- Normalizes `<feature-slug>` to strict kebab-case (`feat/<feature-slug>`).
- Blocks if the working tree is dirty so unrelated edits never mix into the feature.
- Checks out `main` (or `--base <branch>`) and creates `feat/<feature-slug>` cleanly.
- To resume an existing feature branch, pass `--resume`.

## 2. Check Branch & Hygiene Status

```bash
node tools/feature_branch.js status
```

Reports the current branch, commits ahead of `main`, working-tree cleanliness, and personal-path/email hygiene status.

## 3. Implement, Commit & Verify

Make all feature edits and commits on `feat/<feature-slug>`, then run the full verification gate:

```bash
node tools/feature_branch.js verify
```

This refuses to run on `main` and executes in order:
1. Tracked-file & git-author hygiene check (zero internal corp emails or workstation paths).
2. All headless test suites (`game_test.js`, `loop_test.js`, `music_test.js`, `maker_test.js`).
3. Standalone bundle rebuild (`node tools/build_single.js` — pass `--skip-build` only when iterating mid-feature).

## 4. Finish (Summary, Merge, or PR)

After all changes are committed on `feat/<feature-slug>`:

```bash
# Default safe mode: verify all gates and print ready-to-land summary (no merge, no push)
node tools/feature_branch.js finish

# Merge locally into main (only when explicitly requested by the user)
node tools/feature_branch.js finish --merge --delete-branch

# Push branch and open a GitHub PR via gh CLI (only when explicitly requested by the user)
node tools/feature_branch.js finish --pr
```

## Quick Examples

```bash
node tools/feature_branch.js start hydrocity-zone
node tools/feature_branch.js status
node tools/feature_branch.js verify
node tools/feature_branch.js finish --merge --delete-branch
```
