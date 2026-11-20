#!/usr/bin/env node
// tools/build_single.js — bundles the game into:
//   1. dist/sonic-agent-maker.html (self-contained single-file HTML game + 1-click HTML/ZIP export bar)
//   2. dist/sonic-agent-maker.zip  (complete source repository + standalone HTML bundle)
'use strict';
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const root = path.join(__dirname, '..');
const out = process.argv[2] || path.join(root, 'dist', 'sonic-agent-maker.html');
const zipOut = path.join(path.dirname(out), 'sonic-agent-maker.zip');
const index = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const scripts = [...index.matchAll(/<script src="([^"]+)"><\/script>/g)].map((m) => m[1]);
if (!scripts.length) throw new Error('no <script src> tags found in index.html');

// Minimal PKZIP writer using Node built-in zlib.deflateRawSync
function crc32(buf) {
  let c = -1;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xEDB88320 & -(c & 1));
  }
  return (c ^ -1) >>> 0;
}
function buildZip(entries) {
  const localParts = [], centralParts = [];
  let offset = 0;
  for (const { name, data } of entries) {
    const nameBuf = Buffer.from(name, 'utf8');
    const raw = Buffer.isBuffer(data) ? data : Buffer.from(data, 'utf8');
    const comp = zlib.deflateRawSync(raw, { level: 9 });
    const crc = crc32(raw);
    const lhdr = Buffer.alloc(30);
    lhdr.writeUInt32LE(0x04034b50, 0);
    lhdr.writeUInt16LE(20, 4);
    lhdr.writeUInt16LE(0, 6);
    lhdr.writeUInt16LE(8, 8);
    lhdr.writeUInt32LE(0x54210000, 10);
    lhdr.writeUInt32LE(crc, 14);
    lhdr.writeUInt32LE(comp.length, 18);
    lhdr.writeUInt32LE(raw.length, 22);
    lhdr.writeUInt16LE(nameBuf.length, 26);
    lhdr.writeUInt16LE(0, 28);
    localParts.push(lhdr, nameBuf, comp);

    const chdr = Buffer.alloc(46);
    chdr.writeUInt32LE(0x02014b50, 0);
    chdr.writeUInt16LE(20, 4);
    chdr.writeUInt16LE(20, 6);
    chdr.writeUInt16LE(0, 8);
    chdr.writeUInt16LE(8, 10);
    chdr.writeUInt32LE(0x54210000, 12);
    chdr.writeUInt32LE(crc, 16);
    chdr.writeUInt32LE(comp.length, 20);
    chdr.writeUInt32LE(raw.length, 24);
    chdr.writeUInt16LE(nameBuf.length, 28);
    chdr.writeUInt32LE(offset, 42);
    centralParts.push(chdr, nameBuf);
    offset += 30 + nameBuf.length + comp.length;
  }
  const cdBuf = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(cdBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  return Buffer.concat([...localParts, cdBuf, eocd]);
}

const repoFiles = [
  'README.md',
  'index.html',
  'spritesheet.html',
  'soundtest.html',
  ...scripts,
  'test/loop_test.js',
  'test/game_test.js',
  'test/music_test.js',
  'test/maker_test.js',
  'tools/s3_frames.py',
  'tools/analyze_reference.py',
  'tools/build_single.js',
  'tools/maker_server.js',
  'tools/feature_branch.js',
].filter((f) => fs.existsSync(path.join(root, f)));

const sourceZipBuf = buildZip(repoFiles.map((f) => ({
  name: 'sonic-agent-maker/' + f,
  data: fs.readFileSync(path.join(root, f)),
})));
const sourceZipB64 = sourceZipBuf.toString('base64');

const js = scripts.map((f) => `// ===== ${f} =====\n` + fs.readFileSync(path.join(root, f), 'utf8'))
  .join('\n').replace(/<\/script/gi, '<\\/script');

const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Sonic Agent Maker</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
  html, body { margin: 0; background: transparent; }
  html.standalone, html.standalone body { background: #06081c; min-height: 100vh; display: flex; flex-direction: column; align-items: center; justify-content: center; }
  body { color: var(--muted-foreground, #9fb4ff); font: 12px/1.4 system-ui, -apple-system, sans-serif; }
  #wrap { position: relative; width: 640px; max-width: 100%; margin: 0 auto; }
  canvas { display: block; width: 100%; height: auto; image-rendering: pixelated; image-rendering: crisp-edges;
           background: #000; outline: none; border-radius: 8px; }
  #focus { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center;
           gap: 6px; background: rgba(6, 8, 28, 0.6); color: #fff; font: 600 18px/1.3 system-ui, sans-serif;
           text-align: center; cursor: pointer; border-radius: 8px; user-select: none; }
  #focus small { font-weight: 400; font-size: 13px; opacity: 0.85; }
  #focus.hidden { display: none; }
  #bar { width: 640px; max-width: 100%; margin: 6px auto 0; display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; padding: 0 4px; box-sizing: border-box; }
  #hint { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; opacity: 0.85; }
  .dl-group { display: flex; align-items: center; gap: 6px; margin-left: auto; }
  .dl-btn { display: inline-flex; align-items: center; gap: 4px; padding: 3px 9px; border-radius: 5px;
            background: #1d4ed8; color: #ffffff; font: 600 12px/1.3 system-ui, sans-serif; text-decoration: none;
            border: 1px solid #3b82f6; cursor: pointer; user-select: none; transition: background 0.15s; }
  .dl-btn:hover { background: #2563eb; }
  .dl-btn.secondary { background: #1e293b; border-color: #475569; color: #e2e8f0; }
  .dl-btn.secondary:hover { background: #334155; }
</style>
</head>
<body>
<div id="wrap">
  <canvas id="game" width="640" height="448" tabindex="0" aria-label="Sonic Agent Maker"></canvas>
  <div id="focus">▶ Click to play<small>Enter = start / pause · Arrows move · Z / X / Space jump · Down + Jump = spin dash</small></div>
</div>
<div id="bar">
  <div id="hint">Enter start/pause · Arrows/WASD move · Z/X/Space jump · Down+Jump spin dash · R restart · M mute</div>
  <div class="dl-group">
    <button id="btn-copy" class="dl-btn" type="button" title="Copies the complete standalone game HTML to your clipboard so you can paste it into any file">📋 Copy HTML</button>
    <a id="btn-tab" class="dl-btn secondary" target="_blank" href="http://127.0.0.1:8765/dist/sonic-agent-maker.html" title="Open standalone outside iframe">↗ Open in Tab</a>
    <a id="dl-html" class="dl-btn secondary" download="sonic-agent-maker.html" href="#">⬇ Download HTML</a>
    <a id="dl-zip" class="dl-btn secondary" download="sonic-agent-maker-source.zip" href="#">⬇ .ZIP</a>
  </div>
</div>
<script>
${js}
</script>
<script>
(function () {
  if (window.self === window.top) document.documentElement.classList.add('standalone');
  const canvas = document.getElementById('game'), focusEl = document.getElementById('focus'), hint = document.getElementById('hint');
  window.addEventListener('error', (e) => { hint.textContent = 'ERROR: ' + e.message; });
  S3.FIXED_SCALE = 2;
  const game = window.game = S3.boot(canvas);
  const show = () => { if (!document.body.classList.contains('s3-maker-open')) focusEl.classList.remove('hidden'); };
  const hide = () => focusEl.classList.add('hidden');
  const grab = (e) => {
    if (e && e.type === 'pointerdown') e.preventDefault();
    if (game.audio && game.audio.resume) game.audio.resume();
    canvas.focus();
    hide();
  };
  focusEl.addEventListener('pointerdown', grab);
  focusEl.addEventListener('click', grab);
  canvas.addEventListener('pointerdown', grab);
  window.addEventListener('focus', hide);
  window.addEventListener('blur', () => {
    show();
    if (game.state === 'play' && !game.paused && game.titleCardT < 120) game.paused = true;
  });
  if (document.hasFocus()) { canvas.focus(); hide(); }
  try {
    if (S3.MakerUI) {
      const studio = S3.MakerUI.mount(game);
      if (studio) {
        const origOpen = studio.setOpen;
        studio.setOpen = function (flag) { if (flag) hide(); return origOpen(flag); };
      }
    }
  } catch (err) {
    console.warn('MakerUI mount warning:', err);
  }

  // 1-Click Copy Complete HTML to Clipboard (bypasses all iframe sandbox download restrictions)
  const btnCopy = document.getElementById('btn-copy');
  if (btnCopy) {
    btnCopy.addEventListener('click', (e) => {
      e.preventDefault();
      const code = '<!DOCTYPE html>\\n' + document.documentElement.outerHTML;
      const ok = () => {
        btnCopy.textContent = '✓ Copied Game HTML!';
        btnCopy.style.background = '#16a34a';
        btnCopy.style.borderColor = '#22c55e';
        setTimeout(() => {
          btnCopy.textContent = '📋 Copy HTML';
          btnCopy.style.background = '';
          btnCopy.style.borderColor = '';
        }, 3000);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(code).then(ok).catch(() => copyFallback(code, ok));
      } else {
        copyFallback(code, ok);
      }
    });
  }
  function copyFallback(text, cb) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); cb(); } catch (err) { alert('Could not auto-copy. Use Open in Tab -> Ctrl+S.'); }
    document.body.removeChild(ta);
  }

  // Prepare 1-click Blob download URLs for standalone HTML and full source ZIP
  const dlHtml = document.getElementById('dl-html');
  const dlZip = document.getElementById('dl-zip');
  try {
    const cleanDoc = '<!DOCTYPE html>\\n' + document.documentElement.outerHTML;
    const htmlBlob = new Blob([cleanDoc], { type: 'text/html;charset=utf-8' });
    const blobUrl = URL.createObjectURL(htmlBlob);
    dlHtml.href = blobUrl;
    const btnTab = document.getElementById('btn-tab');
    if (btnTab && location.protocol === 'file:') btnTab.href = blobUrl;
  } catch (e) {}
  try {
    const b64 = '${sourceZipB64}';
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const zipBlob = new Blob([bytes], { type: 'application/zip' });
    dlZip.href = URL.createObjectURL(zipBlob);
  } catch (e) {}
})();
</script>
</body>
</html>
`;

fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, html);

// Also write dist/sonic-agent-maker.zip containing both the source files and the standalone dist/sonic-agent-maker.html
const fullZipBuf = buildZip([
  ...repoFiles.map((f) => ({ name: 'sonic-agent-maker/' + f, data: fs.readFileSync(path.join(root, f)) })),
  { name: 'sonic-agent-maker/dist/sonic-agent-maker.html', data: Buffer.from(html, 'utf8') },
]);
fs.writeFileSync(zipOut, fullZipBuf);

// Also copy directly to ~/Downloads for immediate workstation access
const userDownloads = path.join(require('os').homedir(), 'Downloads');
if (fs.existsSync(userDownloads)) {
  fs.copyFileSync(out, path.join(userDownloads, 'sonic-agent-maker.html'));
  fs.copyFileSync(zipOut, path.join(userDownloads, 'sonic-agent-maker.zip'));
  console.log(`synced to ${userDownloads}/sonic-agent-maker.html and sonic-agent-maker.zip`);
}

// dist/soundtest.html: the Sound Test page with its scripts inlined (single file)
const stSrc = fs.readFileSync(path.join(root, 'soundtest.html'), 'utf8');
const stHtml = stSrc.replace(/<script src="([^"]+)"><\/script>/g, (m, f) => '<script>\n' + fs.readFileSync(path.join(root, f), 'utf8').replace(/<\/script/gi, '<\\/script') + '\n</script>');
const stOut = path.join(path.dirname(out), 'soundtest.html');
fs.writeFileSync(stOut, stHtml);
console.log(`wrote ${path.relative(process.cwd(), stOut)} (${(stHtml.length / 1024).toFixed(0)} KB)`);

console.log(`wrote ${path.relative(process.cwd(), out)} (${(html.length / 1024).toFixed(0)} KB, ${scripts.length} scripts inlined)`);
console.log(`wrote ${path.relative(process.cwd(), zipOut)} (${(fullZipBuf.length / 1024).toFixed(0)} KB zip archive)`);
