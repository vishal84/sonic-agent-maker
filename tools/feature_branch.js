#!/usr/bin/env node
// tools/feature_branch.js — Standardized, repeatable git feature-branch workflow CLI.
// Ensures every new feature is created, developed, verified, and merged through a
// dedicated `feat/<slug>` branch following the exact same steps every time.
//
// Usage:
//   node tools/feature_branch.js start <slug> [--base main] [--resume]
//   node tools/feature_branch.js status
//   node tools/feature_branch.js verify [--skip-build]
//   node tools/feature_branch.js finish [--merge] [--pr] [--delete-branch] [--base main]
'use strict';

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,48}$/;
const HYGIENE_RE = /@google\.com\b|\/usr\/local\/google\/home\//i;
const TEST_SUITES = [
  'test/game_test.js',
  'test/loop_test.js',
  'test/music_test.js',
  'test/maker_test.js',
];

function git(args, opts) {
  opts = opts || {};
  try {
    return execFileSync('git', args, {
      cwd: opts.cwd || ROOT,
      encoding: 'utf8',
      stdio: opts.inherit ? 'inherit' : ['ignore', 'pipe', 'pipe'],
    });
  } catch (err) {
    if (opts.allowFail) return null;
    const detail = (err.stderr || err.stdout || err.message || '').toString().trim();
    throw new Error(`git ${args.join(' ')} failed: ${detail}`);
  }
}

function runNode(scriptRel, cwd) {
  execFileSync(process.execPath, [scriptRel], {
    cwd: cwd || ROOT,
    stdio: 'inherit',
  });
}

function normalizeSlug(raw) {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/^feat\//, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function currentBranch(cwd) {
  const out = git(['rev-parse', '--abbrev-ref', 'HEAD'], { cwd });
  return out ? out.trim() : '';
}

function isDirty(cwd) {
  const out = git(['status', '--porcelain'], { cwd });
  return !!(out && out.trim().length > 0);
}

function branchExists(name, cwd) {
  return git(['show-ref', '--verify', '--quiet', 'refs/heads/' + name], { cwd, allowFail: true }) !== null;
}

function checkHygiene(cwd) {
  const tracked = (git(['ls-files'], { cwd }) || '').split('\n').filter(Boolean);
  const violations = [];
  for (const rel of tracked) {
    // Skip binary files and this script's own regex literal
    if (rel === 'tools/feature_branch.js' || /\.(png|jpg|jpeg|gif|zip|ico|bin|nem|unc|kosm)$/i.test(rel)) continue;
    const full = path.join(cwd || ROOT, rel);
    if (!fs.existsSync(full) || fs.statSync(full).isDirectory()) continue;
    const content = fs.readFileSync(full, 'utf8');
    if (HYGIENE_RE.test(content)) violations.push(rel);
  }
  const email = (git(['config', 'user.email'], { cwd, allowFail: true }) || '').trim();
  if (/@google\.com$/i.test(email)) {
    violations.push(`git user.email (${email})`);
  }
  return violations;
}

function parseFlags(argv) {
  const positional = [];
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const key = a.slice(2);
      const next = argv[i + 1];
      if (next && !next.startsWith('--') && (key === 'base' || key === 'title')) {
        flags[key] = next;
        i++;
      } else {
        flags[key] = true;
      }
    } else {
      positional.push(a);
    }
  }
  return { positional, flags };
}

function cmdStart(positional, flags, cwd) {
  const rawSlug = positional[0];
  if (!rawSlug) {
    throw new Error('Missing feature slug. Usage: node tools/feature_branch.js start <feature-slug> [--base main]');
  }
  const slug = normalizeSlug(rawSlug);
  if (!SLUG_RE.test(slug)) {
    throw new Error(`Invalid feature slug "${rawSlug}" -> "${slug}" (must be lowercase kebab-case, 1-49 chars)`);
  }
  const base = flags.base || 'main';
  const branch = 'feat/' + slug;

  if (isDirty(cwd)) {
    throw new Error('Working tree has uncommitted changes. Commit or stash them before starting a new feature branch.');
  }
  if (!branchExists(base, cwd)) {
    throw new Error(`Base branch "${base}" does not exist.`);
  }

  if (branchExists(branch, cwd)) {
    if (flags.resume) {
      git(['checkout', branch], { cwd, inherit: true });
      console.log(`\nResumed existing feature branch: ${branch}`);
      return { branch, resumed: true };
    }
    throw new Error(`Branch "${branch}" already exists. Pass --resume to switch to it, or pick a new slug.`);
  }

  git(['checkout', base], { cwd });
  const baseSha = git(['rev-parse', '--short', 'HEAD'], { cwd }).trim();
  git(['checkout', '-b', branch], { cwd });

  console.log('');
  console.log(`Created feature branch: ${branch} (from ${base} @ ${baseSha})`);
  console.log('Next steps:');
  console.log(`  1. Implement & commit changes on ${branch}`);
  console.log('  2. Verify tests, hygiene & build:  node tools/feature_branch.js verify');
  console.log('  3. Ready summary / merge / PR:     node tools/feature_branch.js finish [--merge | --pr]');
  return { branch, base, baseSha, resumed: false };
}

function cmdStatus(flags, cwd) {
  const base = flags.base || 'main';
  const cur = currentBranch(cwd);
  const onFeature = cur.startsWith('feat/');
  const dirty = isDirty(cwd);
  const ahead = branchExists(base, cwd)
    ? git(['rev-list', '--count', `${base}..HEAD`], { cwd }).trim()
    : '?';
  const hygiene = checkHygiene(cwd);

  console.log(`Branch:        ${cur} (${onFeature ? 'OK: feature branch' : 'NOT a feat/* branch'})`);
  console.log(`Ahead of ${base}: ${ahead} commit(s)`);
  console.log(`Working tree:  ${dirty ? 'DIRTY (uncommitted changes)' : 'clean'}`);
  console.log(`Hygiene:       ${hygiene.length ? 'FAIL (' + hygiene.join(', ') + ')' : 'OK'}`);
  return { branch: cur, onFeature, dirty, ahead: Number(ahead) || 0, hygiene };
}

function cmdVerify(flags, cwd) {
  const workDir = cwd || ROOT;
  const cur = currentBranch(workDir);
  if (!cur.startsWith('feat/')) {
    throw new Error(`Refusing to verify feature on "${cur}". Switch to a feat/<slug> branch first (node tools/feature_branch.js start <slug>).`);
  }

  console.log(`=== Verifying feature branch: ${cur} ===`);
  const hygiene = checkHygiene(workDir);
  if (hygiene.length) {
    throw new Error('Hygiene check failed (internal email or workstation path detected): ' + hygiene.join(', '));
  }
  console.log('  ok   - repo & git author hygiene clean');

  for (const suite of TEST_SUITES) {
    if (fs.existsSync(path.join(workDir, suite))) {
      console.log(`\n--- Running ${suite} ---`);
      runNode(suite, workDir);
    }
  }

  if (!flags['skip-build'] && fs.existsSync(path.join(workDir, 'tools', 'build_single.js'))) {
    console.log('\n--- Rebuilding standalone bundles ---');
    runNode('tools/build_single.js', workDir);
  }

  console.log(`\n=== All verification gates PASSED on ${cur} ===`);
  return { branch: cur, ok: true };
}

function cmdFinish(flags, cwd) {
  const workDir = cwd || ROOT;
  const base = flags.base || 'main';
  const cur = currentBranch(workDir);
  if (!cur.startsWith('feat/')) {
    throw new Error(`Cannot finish from "${cur}". Must be on a feat/<slug> branch.`);
  }
  if (isDirty(workDir)) {
    throw new Error('Working tree has uncommitted changes. Commit all feature edits before finishing.');
  }

  const ahead = Number(git(['rev-list', '--count', `${base}..HEAD`], { cwd: workDir }).trim()) || 0;
  if (ahead === 0) {
    throw new Error(`Branch "${cur}" has 0 commits ahead of "${base}". Commit your feature changes first.`);
  }

  cmdVerify(flags, workDir);

  if (flags.merge) {
    git(['checkout', base], { cwd: workDir, inherit: true });
    git(['merge', '--no-ff', cur, '-m', `Merge branch '${cur}' into ${base}`], { cwd: workDir, inherit: true });
    console.log(`\nMerged ${cur} into ${base} (${ahead} commit(s)).`);
    if (flags['delete-branch']) {
      git(['branch', '-d', cur], { cwd: workDir, inherit: true });
      console.log(`Deleted merged branch ${cur}.`);
    }
    return { action: 'merged', branch: cur, base, ahead };
  }

  if (flags.pr) {
    git(['push', '-u', 'origin', cur], { cwd: workDir, inherit: true });
    const title = flags.title || cur.replace(/^feat\//, '').replace(/-/g, ' ');
    execFileSync('gh', ['pr', 'create', '--base', base, '--head', cur, '--title', title, '--fill'], {
      cwd: workDir,
      stdio: 'inherit',
    });
    return { action: 'pr', branch: cur, base, ahead };
  }

  console.log('');
  console.log(`Feature branch ${cur} is verified and ready (${ahead} commit(s) ahead of ${base}).`);
  console.log('Explicitly choose how to land it:');
  console.log(`  Merge locally into ${base}:  node tools/feature_branch.js finish --merge --delete-branch`);
  console.log(`  Push & open GitHub PR:       node tools/feature_branch.js finish --pr`);
  return { action: 'ready', branch: cur, base, ahead };
}

function usage() {
  console.log([
    'Sonic Agent Maker — Feature Branch Workflow CLI',
    '',
    'Commands:',
    '  start <slug> [--base main] [--resume]       Create (or resume) feat/<slug> from clean base branch',
    '  status [--base main]                        Check branch, commits ahead, cleanliness & hygiene',
    '  verify [--skip-build]                       Run hygiene check, all test suites & bundle build on feat/*',
    '  finish [--merge] [--pr] [--delete-branch]   Verify & summarize, merge into base, or push + open PR',
  ].join('\n'));
}

function runCli(argv, cwd) {
  const cmd = argv[0];
  const { positional, flags } = parseFlags(argv.slice(1));
  switch (cmd) {
    case 'start': return cmdStart(positional, flags, cwd);
    case 'status': return cmdStatus(flags, cwd);
    case 'verify': return cmdVerify(flags, cwd);
    case 'finish': return cmdFinish(flags, cwd);
    case '-h':
    case '--help':
    case undefined:
      usage();
      return null;
    default:
      throw new Error(`Unknown command "${cmd}". Run with --help for usage.`);
  }
}

if (require.main === module) {
  try {
    runCli(process.argv.slice(2), ROOT);
  } catch (err) {
    console.error('ERROR:', err.message);
    process.exit(1);
  }
}

module.exports = { runCli, normalizeSlug, checkHygiene };
