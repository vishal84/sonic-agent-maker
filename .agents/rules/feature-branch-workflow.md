---
trigger: always_on
description: "Mandatory git feature-branch workflow for all new features in Sonic Agent Maker."
---

# Feature Branch Workflow Rule

- **Never build a new feature directly on `main`**. Any new feature (new zone, act, playable character, badnik, boss, freed friend, gameplay mechanic, Level Maker capability, UI, or tooling) MUST be created and developed on a dedicated `feat/<slug>` git branch.
- **Always drive the workflow through the standardized command** (`tools/feature_branch.js` / `/feature-branch` skill) so every feature follows the exact same steps:
  1. **Start** (before editing or creating any feature files):
     ```bash
     node tools/feature_branch.js start <feature-slug>
     ```
  2. **Implement & commit** on `feat/<feature-slug>` using the repo-local git author.
  3. **Verify** before finishing (runs repo hygiene checks, all headless test suites, and standalone bundle rebuild):
     ```bash
     node tools/feature_branch.js verify
     ```
  4. **Finish** (only merge into `main` or push/open a PR when explicitly asked by the user):
     ```bash
     node tools/feature_branch.js finish           # verify & print ready summary
     node tools/feature_branch.js finish --merge --delete-branch   # merge into main locally
     node tools/feature_branch.js finish --pr      # push branch & open GitHub PR
     ```
- **Swarm & subagent scope**: Any subagent or swarm worker implementing a new feature must work on the active `feat/<slug>` branch (or a child branch merged into `feat/<slug>`), never directly on `main`.
- **Exception**: Only trivial read-only queries or user-requested direct hotfixes on `main` may skip `feat/<slug>` — when in doubt, create a feature branch.
