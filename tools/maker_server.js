#!/usr/bin/env node
// tools/maker_server.js — Optional zero-dependency local Node.js dev server & NLP bridge
// for Sonic Agent Maker Level Studio.
//   - Strictly bound to 127.0.0.1 (default port 8765, override with --port N)
//   - Serves the game static files + /api/maker/* endpoints
//   - Uses GEMINI_API_KEY (Gemini v1 Interactions API, default gemini-4-hydrogen) when set,
//     or falls back seamlessly to the engine's deterministic offline NLP + physics validator
//   - Supports saving .zone.json packs and exporting symmetric JS zone modules to disk safely
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const ZONES_DIR = path.join(ROOT, 'zones');
const RESERVED_SLUGS = new Set([
  'ice-cap', 'lava-reef', 'north-pole', 'base', 'registry', 'sonic', 'tails', 'robotnik',
  'core', 'terrain', 'player', 'render', 'synth', 'soundtrack', 'audio', 'game',
]);
const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,48}$/;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.zip': 'application/zip',
  '.md': 'text/markdown; charset=utf-8',
};

// Load DOM-free Sonic Agent Maker engine + maker modules into a VM sandbox for validation & offline NLP
function loadEngine() {
  const ctx = vm.createContext({
    console, Math, Date, JSON, Object, Array, Number, String, Boolean, RegExp, Error, Map, Set,
    Float32Array, Float64Array, Int8Array, Int16Array, Uint8Array, parseInt, parseFloat, isFinite, isNaN,
    globalThis: null,
  });
  ctx.globalThis = ctx;
  const files = [
    'core', 'characters/registry', 'characters/sonic', 'characters/tails', 'characters/robotnik',
    'terrain', 'player', 'levels/registry', 'objects/base', 'objects/ice-cap', 'objects/lava-reef', 'objects/north-pole',
    'friends/base', 'badniks/base', 'bosses/base', 'synth', 'soundtrack',
    'maker/themes', 'maker/sprites', 'maker/badniks', 'maker/bosses', 'maker/music', 'maker/blueprint', 'maker/nlp',
  ];
  for (const f of files) {
    const p = path.join(ROOT, 'js', f + '.js');
    vm.runInContext(fs.readFileSync(p, 'utf8'), ctx, { filename: f + '.js' });
  }
  return ctx.S3;
}

const S3 = loadEngine();

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function readBody(req, maxBytes) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (c) => {
      total += c.length;
      if (total > (maxBytes || 2 * 1024 * 1024)) {
        reject(new Error('Request body too large'));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

async function callGeminiServer(prompt, blueprint, model) {
  const apiKey = process.env.GEMINI_API_KEY || '';
  if (!apiKey) return null;
  const useModel = model || process.env.GEMINI_MODEL || S3.MakerNLP.DEFAULT_MODEL;
  const fullInput = `CURRENT_ZONE_CONTEXT:\n${S3.MakerNLP.compactContext(blueprint)}\n\nUSER_REQUEST:\n${prompt}`;
  const res = await fetch('https://generativelanguage.googleapis.com/v1/interactions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
    body: JSON.stringify({
      model: useModel,
      system_instruction: S3.MakerNLP.SYSTEM_INSTRUCTION,
      input: fullInput,
      store: false,
    }),
  });
  if (!res.ok) {
    const txt = await res.text().catch(() => res.statusText);
    throw new Error(`Gemini API ${res.status}: ${txt.slice(0, 160)}`);
  }
  const data = await res.json();
  let outText = data.output_text || '';
  if (!outText && Array.isArray(data.outputs)) outText = data.outputs.map((o) => o.text || '').join('\n');
  if (!outText && Array.isArray(data.steps)) {
    for (const st of data.steps) {
      if (st.type === 'model_output' && st.text) outText += st.text;
      if (Array.isArray(st.parts)) for (const pt of st.parts) if (pt.text) outText += pt.text;
    }
  }
  const parsed = S3.MakerNLP.extractJson(outText);
  if (!parsed) throw new Error('Invalid JSON returned by model');
  parsed.source = 'server:gemini:' + useModel;
  return parsed;
}

function validateSlug(slug) {
  const clean = String(slug || '').trim().toLowerCase();
  if (!SLUG_RE.test(clean)) return { ok: false, error: 'Invalid zone slug (must match /^[a-z0-9][a-z0-9-]{0,48}$/)' };
  if (RESERVED_SLUGS.has(clean)) return { ok: false, error: 'Slug "' + clean + '" is reserved for built-in modules' };
  return { ok: true, slug: clean };
}

function createServer() {
  return http.createServer(async (req, res) => {
    try {
      const urlObj = new URL(req.url, 'http://127.0.0.1');
      const pathname = decodeURIComponent(urlObj.pathname);

      // ---- Maker API Routes ----
      if (pathname === '/api/maker/health' && req.method === 'GET') {
        const hasKey = !!process.env.GEMINI_API_KEY;
        return sendJson(res, 200, {
          ok: true,
          authMode: hasKey ? 'gemini_api_key' : 'offline',
          model: process.env.GEMINI_MODEL || S3.MakerNLP.DEFAULT_MODEL,
          repoWritable: true,
        });
      }

      if (pathname === '/api/maker/chat' && req.method === 'POST') {
        const raw = await readBody(req);
        const body = JSON.parse(raw || '{}');
        let result = null;
        if (process.env.GEMINI_API_KEY) {
          try { result = await callGeminiServer(body.prompt, body.blueprint, body.model); }
          catch (e) {
            result = S3.MakerNLP.processOffline(body.prompt, body.blueprint);
            result.reply = `[Server Gemini fallback: ${e.message}] ` + result.reply;
          }
        } else {
          result = S3.MakerNLP.processOffline(body.prompt, body.blueprint);
          result.source = 'server:offline';
        }
        return sendJson(res, 200, result);
      }

      if (pathname === '/api/maker/zones' && req.method === 'GET') {
        const list = [];
        if (fs.existsSync(ZONES_DIR)) {
          for (const f of fs.readdirSync(ZONES_DIR)) {
            if (!f.endsWith('.zone.json')) continue;
            try { list.push(JSON.parse(fs.readFileSync(path.join(ZONES_DIR, f), 'utf8'))); } catch (e) {}
          }
        }
        return sendJson(res, 200, { ok: true, zones: list });
      }

      if (pathname === '/api/maker/save-json' && req.method === 'POST') {
        const body = JSON.parse(await readBody(req) || '{}');
        const bp = body.blueprint;
        const chk = validateSlug(bp && bp.id);
        if (!chk.ok) return sendJson(res, 400, { ok: false, error: chk.error });
        const val = S3.MakerBlueprint.validateBlueprint(bp);
        fs.mkdirSync(ZONES_DIR, { recursive: true });
        const outPath = path.join(ZONES_DIR, chk.slug + '.zone.json');
        fs.writeFileSync(outPath, JSON.stringify(S3.MakerBlueprint.stripSecrets(val.blueprint), null, 2) + '\n');
        return sendJson(res, 200, { ok: true, file: 'zones/' + chk.slug + '.zone.json', validation: { ok: val.ok, errors: val.errors, warnings: val.warnings, stats: val.stats } });
      }

      if (pathname === '/api/maker/export-repo' && req.method === 'POST') {
        const body = JSON.parse(await readBody(req) || '{}');
        const bp = body.blueprint;
        const chk = validateSlug(bp && bp.id);
        if (!chk.ok) return sendJson(res, 400, { ok: false, error: chk.error });
        const exp = S3.MakerBlueprint.exportToRepoModules(bp);
        const written = [];
        for (const [relPath, content] of Object.entries(exp.files)) {
          const full = path.resolve(ROOT, relPath);
          if (!full.startsWith(ROOT + path.sep)) return sendJson(res, 400, { ok: false, error: 'Path traversal blocked' });
          fs.mkdirSync(path.dirname(full), { recursive: true });
          fs.writeFileSync(full, content);
          written.push(relPath);
        }
        return sendJson(res, 200, { ok: true, slug: exp.slug, fnName: exp.fnName, written });
      }

      // ---- Static File Serving ----
      const rel = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
      const fullPath = path.resolve(ROOT, rel);
      if (!fullPath.startsWith(ROOT + path.sep) && fullPath !== ROOT) {
        res.writeHead(403); res.end('Forbidden'); return;
      }
      if (!fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
        res.writeHead(404); res.end('Not found'); return;
      }
      const ext = path.extname(fullPath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
      fs.createReadStream(fullPath).pipe(res);
    } catch (e) {
      sendJson(res, 500, { ok: false, error: e.message });
    }
  });
}

if (require.main === module) {
  const args = process.argv.slice(2);
  let port = 8765;
  const pi = args.indexOf('--port');
  if (pi >= 0 && args[pi + 1]) port = parseInt(args[pi + 1], 10) || 8765;
  const srv = createServer();
  srv.listen(port, '127.0.0.1', () => {
    const mode = process.env.GEMINI_API_KEY ? `Gemini API (${process.env.GEMINI_MODEL || S3.MakerNLP.DEFAULT_MODEL})` : 'Offline NLP (set GEMINI_API_KEY for LLM mode)';
    console.log(`Sonic Agent Maker Studio server listening on http://127.0.0.1:${port}/`);
    console.log(`NLP backend: ${mode}`);
  });
}

module.exports = { createServer, validateSlug, S3 };
