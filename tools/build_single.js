#!/usr/bin/env node
// tools/build_single.js — bundles the game into ONE self-contained HTML file (dist/sonic3-icecap.html)
// that runs from file://, inside chat/iframe embeds (fixed 2x scale, click-to-focus overlay,
// auto-pause on focus loss), or as a normal page. Usage: node tools/build_single.js [out.html]
'use strict';
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const out = process.argv[2] || path.join(root, 'dist', 'sonic3-icecap.html');
const index = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const scripts = [...index.matchAll(/<script src="([^"]+)"><\/script>/g)].map((m) => m[1]);
if (!scripts.length) throw new Error('no <script src> tags found in index.html');

const js = scripts.map((f) => `// ===== ${f} =====\n` + fs.readFileSync(path.join(root, f), 'utf8'))
  .join('\n').replace(/<\/script/gi, '<\\/script');

const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Sonic 3 — Ice Cap Zone Act 3</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
  html, body { margin: 0; background: transparent; }
  body { color: var(--muted-foreground, #9fb4ff); font-size: 12px; }
  #wrap { position: relative; width: 640px; max-width: 100%; margin: 0 auto; }
  canvas { display: block; width: 100%; height: auto; image-rendering: pixelated; image-rendering: crisp-edges;
           background: #000; outline: none; border-radius: 8px; }
  #focus { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center;
           gap: 6px; background: rgba(6, 8, 28, 0.6); color: #fff; font: 600 18px/1.3 system-ui, sans-serif;
           text-align: center; cursor: pointer; border-radius: 8px; user-select: none; }
  #focus small { font-weight: 400; font-size: 13px; opacity: 0.85; }
  #focus.hidden { display: none; }
  #hint { text-align: center; padding: 4px 6px 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
</style>
</head>
<body>
<div id="wrap">
  <canvas id="game" width="640" height="448" tabindex="0" aria-label="Sonic 3 Ice Cap Zone Act 3"></canvas>
  <div id="focus">▶ Click to play<small>Enter = start / pause · Arrows move · Z / X / Space jump · Down + Jump = spin dash</small></div>
</div>
<div id="hint">Enter start/pause · Arrows/WASD move · Z/X/Space jump · Down+Jump spin dash · R restart · M mute</div>
<script>
${js}
</script>
<script>
(function () {
  const canvas = document.getElementById('game'), focusEl = document.getElementById('focus'), hint = document.getElementById('hint');
  window.addEventListener('error', (e) => { hint.textContent = 'ERROR: ' + e.message; });
  S3.FIXED_SCALE = 2;
  const game = window.game = S3.boot(canvas);
  const show = () => focusEl.classList.remove('hidden');
  const hide = () => focusEl.classList.add('hidden');
  const grab = (e) => { if (e) e.preventDefault(); canvas.focus(); hide(); };
  focusEl.addEventListener('pointerdown', grab);
  canvas.addEventListener('pointerdown', grab);
  window.addEventListener('focus', hide);
  window.addEventListener('blur', () => {               // lost keyboard: show overlay, auto-pause mid-act
    show();
    if (game.state === 'play' && !game.paused && game.titleCardT < 120) game.paused = true;
  });
  if (document.hasFocus()) { canvas.focus(); hide(); }
})();
</script>
</body>
</html>
`;
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, html);
console.log(`wrote ${path.relative(process.cwd(), out)} (${(html.length / 1024).toFixed(0)} KB, ${scripts.length} scripts inlined)`);
