// maker/ui.js — Collapsible Split-Screen Level Maker & NLP Chat Studio Drawer.
// Mounts cleanly onto both index.html and single-file dist/sonic-agent-maker.html.
// 100% DOM-free on load; only touches document when S3.MakerUI.mount(game) is called.
(function (G) {
  'use strict';

  const QUICK_PROMPTS = [
    { label: 'Neon Cyber City', text: 'Create a Neon Cyber City zone at night with rain, 2 giant loops, flying laser drones, and a 10 HP boss with sweeping beam' },
    { label: 'Jungle Temple + Ghosts', text: 'Create an Emerald Jungle temple Act 2 with fireflies, darkness and light switches, and a 12 HP Egg Totem boss' },
    { label: 'Sunset Canyon', text: 'Create a Sunset Desert canyon zone with snowboard intro and a 10 HP Egg Pharaoh boss' },
    { label: '+ Giant Loop', text: 'Add a giant loop with speed shoes' },
    { label: '+ Laser Wasp', text: 'Add a purple flying laser wasp enemy that shoots spread shots' },
    { label: '+ Boss Laser Phase', text: 'Give the boss 12 HP, falling anvils, and a sweeping laser beam in phase 2' },
    { label: 'Sunset Sky + Rain', text: 'Make the sky sunset orange and change weather to rain' },
  ];

  const CSS = `
    #s3-top-dock {
      position: fixed; top: 8px; right: 10px; z-index: 9000;
      display: flex; align-items: center; gap: 6px;
      font: 600 12px/1.2 system-ui, -apple-system, sans-serif;
    }
    #s3-top-dock select, #s3-top-dock button {
      background: rgba(11, 16, 38, 0.92); color: #e2e8f0;
      border: 1px solid #334155; border-radius: 6px; padding: 5px 9px;
      font: 600 12px/1.2 system-ui, -apple-system, sans-serif; cursor: pointer;
    }
    #s3-top-dock button.accent {
      background: linear-gradient(135deg, #2563eb, #7c3aed); border-color: #60a5fa; color: #fff;
    }
    #s3-top-dock button.accent:hover { filter: brightness(1.12); }

    body.s3-maker-open {
      display: flex !important; flex-direction: row !important;
      align-items: stretch !important; justify-content: flex-start !important;
      background: #06081c !important; overflow: hidden !important; height: 100vh !important;
    }
    #s3-stage-wrap {
      display: contents;
    }
    body.s3-maker-open #s3-stage-wrap {
      flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column;
      align-items: center; justify-content: center; gap: 8px;
      padding: 40px 12px 12px; box-sizing: border-box; overflow: auto;
    }
    body.s3-maker-open #hint { display: none; }
    body.s3-maker-open #s3-top-dock { right: 396px; }

    #s3-playtest-strip {
      display: none; width: 640px; max-width: 100%;
      flex-direction: column; gap: 6px;
      font: 12px/1.3 system-ui, -apple-system, sans-serif; color: #cbd5e1;
    }
    body.s3-maker-open #s3-playtest-strip { display: flex; }
    #s3-minimap {
      width: 100%; height: 58px; border-radius: 6px;
      background: #0b1026; border: 1px solid #334155; cursor: crosshair; display: block;
    }
    .s3-pt-row {
      display: flex; align-items: center; gap: 6px; flex-wrap: wrap;
    }
    .s3-btn {
      background: #1e293b; color: #e2e8f0; border: 1px solid #334155;
      border-radius: 5px; padding: 4px 8px; font: 600 11px/1.2 system-ui, sans-serif;
      cursor: pointer; transition: background 0.12s;
    }
    .s3-btn:hover { background: #334155; }
    .s3-btn.active { background: #1d4ed8; border-color: #60a5fa; color: #fff; }
    .s3-btn.primary { background: #2563eb; border-color: #60a5fa; color: #fff; }
    .s3-btn.danger { background: #7f1d1d; border-color: #dc2626; color: #fecaca; }

    #s3-maker-drawer {
      display: none; width: 386px; flex: 0 0 386px; height: 100vh;
      background: #0b1026; border-left: 1px solid #1e293b; color: #e2e8f0;
      font: 12px/1.4 system-ui, -apple-system, sans-serif;
      flex-direction: column; z-index: 9500; box-sizing: border-box;
    }
    body.s3-maker-open #s3-maker-drawer { display: flex; }
    .s3-hdr {
      display: flex; align-items: center; justify-content: space-between;
      padding: 10px 12px; border-bottom: 1px solid #1e293b; background: #0f172a;
    }
    .s3-hdr-title { font-weight: 700; font-size: 13px; color: #f8fafc; display: flex; align-items: center; gap: 6px; }
    .s3-pill {
      font-size: 10px; font-weight: 700; padding: 2px 6px; border-radius: 99px;
      background: #1e293b; color: #93c5fd; border: 1px solid #334155;
    }
    .s3-pill.ok { background: #052e16; color: #86efac; border-color: #166534; }
    .s3-pill.warn { background: #451a03; color: #fde68a; border-color: #b45309; }
    .s3-tabs {
      display: flex; border-bottom: 1px solid #1e293b; background: #0f172a;
    }
    .s3-tab {
      flex: 1; padding: 7px 4px; background: transparent; border: none; border-bottom: 2px solid transparent;
      color: #94a3b8; font: 600 11px/1.2 system-ui, sans-serif; cursor: pointer;
    }
    .s3-tab.active { color: #f8fafc; border-bottom-color: #3b82f6; background: #111c3a; }
    .s3-pane {
      flex: 1 1 auto; display: none; flex-direction: column; min-height: 0; overflow: hidden;
    }
    .s3-pane.active { display: flex; }
    .s3-subbar {
      display: flex; align-items: center; justify-content: space-between; gap: 6px;
      padding: 6px 10px; border-bottom: 1px solid #1e293b; background: #0d142c; flex-wrap: wrap;
    }
    .s3-settings {
      display: none; padding: 8px 10px; background: #111834; border-bottom: 1px solid #1e293b;
      flex-direction: column; gap: 6px;
    }
    .s3-settings.open { display: flex; }
    .s3-settings input, .s3-settings select {
      width: 100%; box-sizing: border-box; background: #06081c; color: #f8fafc;
      border: 1px solid #334155; border-radius: 4px; padding: 5px 7px; font: 12px monospace;
    }
    .s3-chips {
      display: flex; gap: 5px; padding: 6px 10px; overflow-x: auto; border-bottom: 1px solid #1e293b;
      flex: 0 0 auto; scrollbar-width: thin;
    }
    .s3-chip {
      white-space: nowrap; background: #172554; color: #bfdbfe; border: 1px solid #1d4ed8;
      border-radius: 99px; padding: 3px 8px; font: 600 10px/1.2 system-ui, sans-serif; cursor: pointer;
    }
    .s3-chip:hover { background: #1d4ed8; color: #fff; }
    .s3-chat-log {
      flex: 1 1 auto; overflow-y: auto; padding: 10px; display: flex; flex-direction: column; gap: 8px;
    }
    .s3-msg {
      padding: 8px 10px; border-radius: 8px; max-width: 92%; word-break: break-word; font-size: 12px;
    }
    .s3-msg.user { align-self: flex-end; background: #1d4ed8; color: #fff; }
    .s3-msg.bot { align-self: flex-start; background: #141e3c; border: 1px solid #26345c; color: #e2e8f0; }
    .s3-msg-meta {
      margin-top: 5px; display: flex; align-items: center; gap: 5px; flex-wrap: wrap; font-size: 10px; color: #94a3b8;
    }
    .s3-composer {
      display: flex; gap: 6px; padding: 8px 10px; border-top: 1px solid #1e293b; background: #0f172a;
    }
    .s3-composer textarea {
      flex: 1; resize: none; height: 42px; background: #06081c; color: #f8fafc;
      border: 1px solid #334155; border-radius: 6px; padding: 6px 8px;
      font: 12px/1.35 system-ui, sans-serif; outline: none;
    }
    .s3-composer textarea:focus { border-color: #60a5fa; }
    .s3-scroll { flex: 1 1 auto; overflow-y: auto; padding: 10px; display: flex; flex-direction: column; gap: 8px; }
    .s3-card {
      background: #111a36; border: 1px solid #243259; border-radius: 7px; padding: 8px 10px;
      display: flex; flex-direction: column; gap: 6px;
    }
    .s3-card-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
    .s3-sprite-box {
      width: 56px; height: 56px; border-radius: 6px; background: #06081c; border: 1px solid #243259;
      display: flex; align-items: center; justify-content: center; flex: 0 0 56px;
    }
    .s3-sprite-box canvas { image-rendering: pixelated; }
    .s3-code {
      background: #06081c; border: 1px solid #243259; border-radius: 6px; padding: 8px;
      font: 11px/1.35 monospace; color: #93c5fd; max-height: 220px; overflow: auto; white-space: pre;
    }
  `;

  function el(tag, attrs, children) {
    const node = document.createElement(tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (k === 'className') node.className = v;
        else if (k === 'text') node.textContent = v;
        else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2).toLowerCase(), v);
        else node.setAttribute(k, v);
      }
    }
    if (children) {
      for (const c of (Array.isArray(children) ? children : [children])) {
        if (c == null) continue;
        node.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
      }
    }
    return node;
  }

  function mount(game, opts) {
    if (typeof document === 'undefined' || !game) return null;
    if (document.getElementById('s3-maker-drawer')) return G._makerStudio;
    opts = opts || {};

    const MB = G.MakerBlueprint;
    const NLP = G.MakerNLP;
    if (!MB || !NLP) return null;

    // Register saved custom zones into campaign on boot
    MB.Storage.registerAllInCampaign(game.audio);

    // Inject styles
    const styleEl = el('style', { id: 's3-maker-style', text: CSS });
    document.head.appendChild(styleEl);

    // Wrap existing stage elements (#wrap or #game) without breaking standalone bundle layout
    const stageTarget = document.getElementById('wrap') || document.getElementById('game');
    const barEl = document.getElementById('bar');
    const stageWrap = el('div', { id: 's3-stage-wrap' });
    if (stageTarget && stageTarget.parentNode) {
      stageTarget.parentNode.insertBefore(stageWrap, stageTarget);
      stageWrap.appendChild(stageTarget);
      if (barEl) stageWrap.appendChild(barEl);
    }

    // Playtest strip + Interactive Minimap Scrubber (visible when Maker Drawer is open)
    const minimapCanvas = el('canvas', { id: 's3-minimap', width: '640', height: '58', title: 'Click anywhere to warp Sonic there immediately' });
    const btnRestart = el('button', { className: 's3-btn', text: '↺ Start' });
    const btnBoss = el('button', { className: 's3-btn', text: '⚔ Warp to Boss' });
    const btnGod = el('button', { className: 's3-btn', text: '★ Invinc' });
    const btnDbg = el('button', { className: 's3-btn', text: '⊞ Hitboxes' });
    const btnRemix = el('button', { className: 's3-btn', text: '♫ New Melody' });
    const ptStatus = el('span', { style: 'margin-left:auto;font-size:11px;color:#94a3b8;', text: 'Click minimap to warp' });
    const playtestStrip = el('div', { id: 's3-playtest-strip' }, [
      minimapCanvas,
      el('div', { className: 's3-pt-row' }, [btnRestart, btnBoss, btnGod, btnDbg, btnRemix, ptStatus]),
    ]);
    stageWrap.appendChild(playtestStrip);

    // Floating top-right dock (Zone Selector + Level Maker toggle)
    const zoneSelect = el('select', { id: 's3-zone-select', title: 'Switch active zone' });
    const toggleBtn = el('button', { id: 's3-maker-toggle', className: 'accent', text: '✦ Level Maker' });
    const topDock = el('div', { id: 's3-top-dock' }, [zoneSelect, toggleBtn]);
    document.body.appendChild(topDock);

    // State
    const state = {
      open: false,
      blueprint: null,
      history: [],
      histIdx: -1,
      lastValidation: null,
      serverInfo: { available: false },
      busy: false,
    };

    // Drawer skeleton
    const modePill = el('span', { className: 's3-pill', text: 'Offline NLP' });
    const valPill = el('span', { className: 's3-pill ok', text: 'Ready' });
    const closeBtn = el('button', { className: 's3-btn', text: '✕' });
    const undoBtn = el('button', { className: 's3-btn', text: '↶ Undo', title: 'Undo blueprint edit' });
    const redoBtn = el('button', { className: 's3-btn', text: '↷ Redo', title: 'Redo blueprint edit' });
    const cfgBtn = el('button', { className: 's3-btn', text: '⚙ API', title: 'Configure Gemini API key & model' });

    // Settings popover
    const keyInput = el('input', { type: 'password', placeholder: 'Optional Gemini API Key (stored locally only)', value: NLP.getSavedKey() });
    const modelSelect = el('select', {}, NLP.MODELS.map((m) => el('option', { value: m, text: m })));
    modelSelect.value = NLP.getSavedModel();
    const saveCfgBtn = el('button', { className: 's3-btn primary', text: 'Save Settings' });
    const clearCfgBtn = el('button', { className: 's3-btn', text: 'Clear Key' });
    const cfgStatus = el('div', { style: 'font-size:11px;color:#94a3b8;', text: 'Works offline without a key; add a Gemini key or run tools/maker_server.js for full LLM iteration.' });
    const settingsBox = el('div', { className: 's3-settings' }, [
      el('div', { style: 'font-weight:700;font-size:11px;', text: 'Gemini v1 Interactions API (BYO Key)' }),
      keyInput,
      modelSelect,
      el('div', { style: 'display:flex;gap:6px;' }, [saveCfgBtn, clearCfgBtn]),
      cfgStatus,
    ]);

    // Chat Pane
    const chatLog = el('div', { className: 's3-chat-log' });
    const promptInput = el('textarea', { id: 's3-chat-input', placeholder: 'Describe a new zone, theme, enemy, or boss tweak… (Enter to send)' });
    const sendBtn = el('button', { id: 's3-chat-send', className: 's3-btn primary', text: 'Send' });
    const chipsBar = el('div', { className: 's3-chips' }, QUICK_PROMPTS.map((qp) =>
      el('button', { className: 's3-chip', text: qp.label, onClick: () => runPrompt(qp.text) })
    ));
    const chatPane = el('div', { className: 's3-pane active', 'data-pane': 'chat' }, [
      el('div', { className: 's3-subbar' }, [
        el('div', { style: 'display:flex;gap:5px;align-items:center;' }, [undoBtn, redoBtn, cfgBtn]),
        valPill,
      ]),
      settingsBox,
      chipsBar,
      chatLog,
      el('div', { className: 's3-composer' }, [promptInput, sendBtn]),
    ]);

    // Zones Pane
    const zonesScroll = el('div', { className: 's3-scroll' });
    const zonesPane = el('div', { className: 's3-pane', 'data-pane': 'zones' }, [zonesScroll]);

    // Entities Pane
    const entitiesScroll = el('div', { className: 's3-scroll' });
    const entitiesPane = el('div', { className: 's3-pane', 'data-pane': 'entities' }, [entitiesScroll]);

    // Export Pane
    const exportScroll = el('div', { className: 's3-scroll' });
    const exportPane = el('div', { className: 's3-pane', 'data-pane': 'export' }, [exportScroll]);

    // Tabs
    const tabNames = [['chat', 'Chat'], ['zones', 'Zones'], ['entities', 'Entities'], ['export', 'Export']];
    const panes = { chat: chatPane, zones: zonesPane, entities: entitiesPane, export: exportPane };
    const tabBtns = {};
    function selectTab(id) {
      for (const [k] of tabNames) {
        tabBtns[k].classList.toggle('active', k === id);
        panes[k].classList.toggle('active', k === id);
      }
      if (id === 'zones') renderZonesTab();
      if (id === 'entities') renderEntitiesTab();
      if (id === 'export') renderExportTab();
    }
    const tabsBar = el('div', { className: 's3-tabs' }, tabNames.map(([id, label]) => {
      const b = el('button', { className: 's3-tab' + (id === 'chat' ? ' active' : ''), text: label, onClick: () => selectTab(id) });
      tabBtns[id] = b;
      return b;
    }));

    const drawer = el('aside', { id: 's3-maker-drawer' }, [
      el('div', { className: 's3-hdr' }, [
        el('div', { className: 's3-hdr-title' }, ['✦ Level Maker', modePill]),
        closeBtn,
      ]),
      tabsBar,
      chatPane, zonesPane, entitiesPane, exportPane,
    ]);
    document.body.appendChild(drawer);

    // ---- Helpers ----
    function refreshModePill() {
      if (state.serverInfo && state.serverInfo.available && state.serverInfo.authMode !== 'offline') {
        modePill.textContent = 'Server · ' + (state.serverInfo.model || NLP.DEFAULT_MODEL);
        modePill.className = 's3-pill ok';
      } else if (NLP.getSavedKey()) {
        modePill.textContent = NLP.getSavedModel();
        modePill.className = 's3-pill ok';
      } else if (state.serverInfo && state.serverInfo.available) {
        modePill.textContent = 'Local Bridge (Offline NLP)';
        modePill.className = 's3-pill';
      } else {
        modePill.textContent = 'Offline NLP';
        modePill.className = 's3-pill';
      }
    }

    function refreshZoneSelect() {
      zoneSelect.innerHTML = '';
      const builtIns = [
        { label: '1. Ice Cap Zone Act 1', type: 'builtin', index: 0 },
        { label: '2. Ice Cap Zone Act 2', type: 'builtin', index: 1 },
        { label: '3. Lava Reef Zone Act 1', type: 'builtin', index: 2 },
        { label: '4. Lava Reef Zone Act 2', type: 'builtin', index: 3 },
        { label: '5. North Pole Zone Act 1', type: 'builtin', index: 4 },
        { label: '6. North Pole Zone Act 2', type: 'builtin', index: 5 },
      ];
      const builtInCount = (G.LevelList ? G.LevelList.filter((fn) => !fn._customId).length : builtIns.length);
      for (const b of builtIns) {
        if (b.index < builtInCount) {
          zoneSelect.appendChild(el('option', { value: 'b:' + b.index, text: b.label }));
        }
      }
      const saved = MB.Storage.list();
      if (saved.length) {
        const grp = el('optgroup', { label: 'Custom Zones' });
        for (const z of saved) {
          grp.appendChild(el('option', { value: 'c:' + z.id, text: `✦ ${z.meta.name} Act ${z.meta.act}` }));
        }
        zoneSelect.appendChild(grp);
      }
      if (state.blueprint && !saved.some((z) => z.id === state.blueprint.id)) {
        zoneSelect.appendChild(el('option', { value: 'live:' + state.blueprint.id, text: `★ ${state.blueprint.meta.name} (Draft)` }));
      }
      if (game.level && game.level.blueprintId) {
        const val = saved.some((z) => z.id === game.level.blueprintId) ? ('c:' + game.level.blueprintId) : ('live:' + game.level.blueprintId);
        zoneSelect.value = val;
      } else {
        zoneSelect.value = 'b:' + (game.levelIndex || 0);
      }
    }

    function applyBlueprint(bp, opts) {
      opts = opts || {};
      const val = MB.validateBlueprint(bp);
      state.lastValidation = val;
      state.blueprint = val.blueprint;

      if (!opts.skipHistory) {
        state.history = state.history.slice(0, state.histIdx + 1);
        state.history.push(MB.deepClone(val.blueprint));
        if (state.history.length > 30) state.history.shift();
        state.histIdx = state.history.length - 1;
      }

      // Compile fresh level (also compiles sprites + music + invalidates audio track)
      const level = MB.compileBlueprint(val.blueprint, { audio: game.audio });
      if (game.renderer && game.renderer.invalidateTheme) game.renderer.invalidateTheme(val.blueprint.theme.id);

      const keepX = opts.keepPosition && game.level && game.level.blueprintId === val.blueprint.id && game.state === 'play'
        ? game.sonic.x : undefined;
      game.loadCustomLevel(level, {
        skipTitleCard: opts.skipTitleCard !== false,
        teleportX: keepX,
      });

      // Persist automatically so saved custom zones appear in the Zone Selector
      if (opts.save !== false) {
        MB.Storage.save(val.blueprint);
        MB.Storage.registerAllInCampaign(game.audio);
      }

      // Update validation badge
      const st = val.stats || {};
      if (val.ok && (!val.warnings || !val.warnings.length)) {
        valPill.textContent = `✓ ${st.loops || 0} loops · ${st.badniks || 0} bots · ${st.bossHp || 8}HP`;
        valPill.className = 's3-pill ok';
      } else if (val.ok) {
        valPill.textContent = `⚠ ${val.warnings.length} warn · ${st.loops || 0} loops`;
        valPill.className = 's3-pill warn';
      } else {
        valPill.textContent = `✕ ${val.errors.length} error`;
        valPill.className = 's3-pill warn';
      }
      undoBtn.disabled = state.histIdx <= 0;
      redoBtn.disabled = state.histIdx >= state.history.length - 1;
      refreshZoneSelect();
      if (entitiesPane.classList.contains('active')) renderEntitiesTab();
      if (zonesPane.classList.contains('active')) renderZonesTab();
      if (exportPane.classList.contains('active')) renderExportTab();
      return val;
    }

    function appendMessage(role, text, meta) {
      const box = el('div', { className: 's3-msg ' + role, text });
      if (meta && role === 'bot') {
        const row = el('div', { className: 's3-msg-meta' });
        if (meta.source) row.appendChild(el('span', { className: 's3-pill', text: meta.source }));
        if (meta.snapshotIdx !== undefined && meta.snapshotIdx >= 0) {
          const snapIdx = meta.snapshotIdx;
          row.appendChild(el('button', {
            className: 's3-btn',
            text: 'Restore',
            onClick: () => {
              if (state.history[snapIdx]) {
                state.histIdx = snapIdx;
                applyBlueprint(state.history[snapIdx], { skipHistory: true, keepPosition: false });
              }
            },
          }));
        }
        box.appendChild(row);
      }
      chatLog.appendChild(box);
      chatLog.scrollTop = chatLog.scrollHeight;
    }

    async function runPrompt(text) {
      const q = String(text || '').trim();
      if (!q || state.busy) return;
      state.busy = true;
      sendBtn.disabled = true;
      sendBtn.textContent = '…';
      appendMessage('user', q);
      promptInput.value = '';
      try {
        const res = await NLP.processPrompt(q, state.blueprint);
        if (res.mode === 'create' && res.blueprint) {
          const val = applyBlueprint(res.blueprint, { keepPosition: false, skipTitleCard: false });
          const fixNote = val.autoFixes.length ? ` (Auto-repaired: ${val.autoFixes[0]})` : '';
          appendMessage('bot', (res.reply || 'Created new zone.') + fixNote, { source: res.source, snapshotIdx: state.histIdx });
        } else if (res.mode === 'patch' && Array.isArray(res.ops) && res.ops.length && state.blueprint) {
          const patched = MB.applyPatch(state.blueprint, res.ops);
          const keepPos = !res.ops.some((o) => o.op === 'remove_segment');
          applyBlueprint(patched.bp, { keepPosition: keepPos, skipTitleCard: true });
          appendMessage('bot', res.reply || patched.changes.join(' · '), { source: res.source, snapshotIdx: state.histIdx });
        } else {
          appendMessage('bot', res.reply || 'No changes made.', { source: res.source });
        }
      } catch (e) {
        appendMessage('bot', 'Error: ' + e.message, { source: 'error' });
      } finally {
        state.busy = false;
        sendBtn.disabled = false;
        sendBtn.textContent = 'Send';
      }
    }

    // ---- Tab Renderers ----
    function renderZonesTab() {
      zonesScroll.innerHTML = '';
      const saved = MB.Storage.list();
      zonesScroll.appendChild(el('div', { style: 'font-weight:700;color:#93c5fd;', text: `Saved Custom Zones (${saved.length})` }));
      if (!saved.length) {
        zonesScroll.appendChild(el('div', { style: 'color:#64748b;font-size:11px;', text: 'No custom zones saved yet. Use Chat or pick a Genesis starter below!' }));
      }
      for (const z of saved) {
        zonesScroll.appendChild(el('div', { className: 's3-card' }, [
          el('div', { className: 's3-card-row' }, [
            el('div', {}, [
              el('div', { style: 'font-weight:700;', text: `${z.meta.name} ACT ${z.meta.act}` }),
              el('div', { style: 'font-size:11px;color:#94a3b8;', text: `${z.theme.tileStyle} · ${z.theme.weather} · Boss: ${z.boss.name} (${z.boss.hp} HP)` }),
            ]),
            el('div', { style: 'display:flex;gap:4px;' }, [
              el('button', { className: 's3-btn primary', text: 'Load', onClick: () => { applyBlueprint(z, { skipTitleCard: false, save: false }); selectTab('chat'); } }),
              el('button', { className: 's3-btn danger', text: '✕', onClick: () => { MB.Storage.remove(z.id); refreshZoneSelect(); renderZonesTab(); } }),
            ]),
          ]),
        ]));
      }

      zonesScroll.appendChild(el('div', { style: 'font-weight:700;color:#93c5fd;margin-top:6px;', text: '8 Genesis Starter Biomes (1-Click Launch)' }));
      for (const [key, preset] of Object.entries(G.MakerThemes.PRESETS)) {
        const swatch = (preset.palette.sky || []).concat([preset.palette.cap[0], preset.palette.loopRim]);
        zonesScroll.appendChild(el('div', { className: 's3-card' }, [
          el('div', { className: 's3-card-row' }, [
            el('div', {}, [
              el('div', { style: 'font-weight:700;', text: preset.label }),
              el('div', { style: 'display:flex;gap:3px;margin-top:3px;' }, swatch.map((c) =>
                el('span', { style: `display:inline-block;width:14px;height:10px;border-radius:2px;background:${c};border:1px solid #000;` })
              )),
            ]),
            el('button', {
              className: 's3-btn',
              text: 'Build & Play',
              onClick: () => {
                const bp = MB.createStarterBlueprint(key);
                applyBlueprint(bp, { skipTitleCard: false });
                appendMessage('bot', `Loaded ${bp.meta.name} (${preset.label} starter). Tell me how you'd like to customize terrain, enemies, or ${bp.boss.name}!`, { source: 'preset', snapshotIdx: state.histIdx });
                selectTab('chat');
              },
            }),
          ]),
        ]));
      }
    }

    function drawSpritePreview(canvas, spriteNames) {
      const ctx = canvas.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const cx = canvas.width / 2, cy = canvas.height * 0.72;
      for (const item of spriteNames) {
        const sp = G.sprites && G.sprites[item.name];
        if (!sp) continue;
        const sc = item.scale || 1.5;
        ctx.drawImage(sp.img, Math.round(cx + (item.ox || 0) - sp.ax * sc), Math.round(cy + (item.oy || 0) - sp.ay * sc), Math.round(sp.w * sc), Math.round(sp.h * sc));
      }
    }

    function renderEntitiesTab() {
      entitiesScroll.innerHTML = '';
      const bp = state.blueprint;
      if (!bp) {
        entitiesScroll.appendChild(el('div', { style: 'color:#94a3b8;', text: 'Create or load a custom zone first to inspect & tweak its Badniks and Boss.' }));
        return;
      }

      // Boss card
      const bossCv = el('canvas', { width: '56', height: '56' });
      drawSpritePreview(bossCv, [
        { name: 'cboss_' + bp.boss.id + '_att', scale: 0.75, oy: 6 },
        { name: 'eggmobile', scale: 0.75, oy: 0 },
        { name: 'robotnik_head0', scale: 0.75, oy: -13 },
      ]);
      entitiesScroll.appendChild(el('div', { style: 'font-weight:700;color:#facc15;', text: 'Zone Boss' }));
      entitiesScroll.appendChild(el('div', { className: 's3-card' }, [
        el('div', { className: 's3-card-row' }, [
          el('div', { className: 's3-sprite-box' }, [bossCv]),
          el('div', { style: 'flex:1;' }, [
            el('div', { style: 'font-weight:700;', text: `${bp.boss.name} (${bp.boss.hp} HP)` }),
            el('div', { style: 'font-size:11px;color:#94a3b8;', text: `Attachment: ${bp.boss.attachment} · ${bp.boss.phases.length} phases` }),
            el('div', { style: 'font-size:10px;color:#cbd5e1;margin-top:2px;', text: bp.boss.phases.map((p, i) => `P${i + 1}: ${p.move} (${(p.attacks || []).map((a) => a.type).join(', ')})`).join(' | ') }),
          ]),
        ]),
        el('div', { style: 'display:flex;gap:5px;flex-wrap:wrap;' }, [
          el('button', { className: 's3-btn', text: '+2 HP & Faster', onClick: () => runPrompt('Make the boss harder') }),
          el('button', { className: 's3-btn', text: '+ Sweeping Beam', onClick: () => runPrompt('Add a sweeping laser beam to boss phase 2') }),
          el('button', { className: 's3-btn', text: '+ Falling Anvils', onClick: () => runPrompt('Add falling anvils to boss phase 1') }),
        ]),
      ]));

      // Badnik cards
      entitiesScroll.appendChild(el('div', { style: 'font-weight:700;color:#93c5fd;margin-top:4px;', text: `Zone Badniks (${bp.badniks.length})` }));
      for (const b of bp.badniks) {
        const cv = el('canvas', { width: '56', height: '56' });
        drawSpritePreview(cv, [{ name: 'cb_' + b.id + '_0', scale: 1.5, oy: 16 }]);
        entitiesScroll.appendChild(el('div', { className: 's3-card' }, [
          el('div', { className: 's3-card-row' }, [
            el('div', { className: 's3-sprite-box' }, [cv]),
            el('div', { style: 'flex:1;' }, [
              el('div', { style: 'font-weight:700;', text: b.name }),
              el('div', { style: 'font-size:11px;color:#94a3b8;', text: `${b.behavior} · attack: ${(b.attack && b.attack.type) || 'none'}` }),
            ]),
            el('button', {
              className: 's3-btn',
              text: 'Edit in Chat',
              onClick: () => {
                selectTab('chat');
                promptInput.value = `Make ${b.name} faster and `;
                promptInput.focus();
              },
            }),
          ]),
        ]));
      }
      entitiesScroll.appendChild(el('button', {
        className: 's3-btn primary',
        text: '+ Generate New Flying Laser Badnik',
        onClick: () => { selectTab('chat'); runPrompt('Add a cyan flying laser drone enemy that shoots aimed shots'); },
      }));
    }

    function downloadText(filename, content, mime) {
      const blob = new Blob([content], { type: mime || 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = filename;
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    function renderExportTab() {
      exportScroll.innerHTML = '';
      const bp = state.blueprint;
      if (!bp) {
        exportScroll.appendChild(el('div', { style: 'color:#94a3b8;', text: 'Create or load a custom zone first to export JSON or Repo JS modules.' }));
        return;
      }
      const cleanJson = JSON.stringify(MB.stripSecrets(bp), null, 2);
      const repoExp = MB.exportToRepoModules(bp);
      const fileInput = el('input', { type: 'file', accept: '.json', style: 'display:none;' });
      fileInput.addEventListener('change', () => {
        const f = fileInput.files && fileInput.files[0];
        if (!f) return;
        const rd = new FileReader();
        rd.onload = () => {
          try {
            const parsed = JSON.parse(String(rd.result || '{}'));
            applyBlueprint(parsed, { skipTitleCard: false });
            appendMessage('bot', `Imported ${parsed.meta ? parsed.meta.name : parsed.id} from ${f.name}.`, { source: 'import', snapshotIdx: state.histIdx });
            selectTab('chat');
          } catch (e) { alert('Invalid zone JSON: ' + e.message); }
        };
        rd.readAsText(f);
      });

      const srvNote = el('div', { style: 'font-size:11px;color:#94a3b8;' });
      const btnSaveRepo = el('button', {
        className: 's3-btn primary',
        text: '💾 Write JS Modules to Local Repo',
        onClick: async () => {
          try {
            const r = await fetch('/api/maker/export-repo', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ blueprint: MB.stripSecrets(bp) }),
            });
            const d = await r.json();
            srvNote.textContent = d.ok ? ('Wrote: ' + d.written.join(', ')) : ('Error: ' + d.error);
          } catch (e) { srvNote.textContent = 'Local server unavailable: ' + e.message; }
        },
      });
      if (!state.serverInfo || !state.serverInfo.available) {
        btnSaveRepo.disabled = true;
        srvNote.textContent = 'Run `node tools/maker_server.js` to enable direct repo file export.';
      }

      exportScroll.appendChild(el('div', { className: 's3-card' }, [
        el('div', { style: 'font-weight:700;', text: 'JSON Zone Pack (Portable)' }),
        el('div', { style: 'display:flex;gap:6px;flex-wrap:wrap;' }, [
          el('button', { className: 's3-btn primary', text: '⬇ Download .zone.json', onClick: () => downloadText(bp.id + '.zone.json', cleanJson) }),
          el('button', { className: 's3-btn', text: '⬆ Import .zone.json', onClick: () => fileInput.click() }),
          fileInput,
        ]),
      ]));

      exportScroll.appendChild(el('div', { className: 's3-card' }, [
        el('div', { style: 'font-weight:700;', text: 'Symmetric Repo Modules (' + Object.keys(repoExp.files).length + ' files)' }),
        el('div', { style: 'font-size:11px;color:#94a3b8;', text: Object.keys(repoExp.files).join(' · ') }),
        el('div', { style: 'display:flex;gap:6px;flex-wrap:wrap;' }, [
          btnSaveRepo,
          el('button', {
            className: 's3-btn',
            text: '⬇ Download js/levels/' + repoExp.slug + '.js',
            onClick: () => downloadText(repoExp.slug + '.js', repoExp.files['js/levels/' + repoExp.slug + '.js'], 'application/javascript'),
          }),
        ]),
        srvNote,
      ]));

      exportScroll.appendChild(el('div', { style: 'font-weight:700;color:#93c5fd;', text: 'ZoneBlueprint JSON Preview' }));
      exportScroll.appendChild(el('pre', { className: 's3-code', text: cleanJson }));
    }

    // ---- Interactive Minimap Renderer ----
    function drawMinimap() {
      if (!state.open || !game.level) return;
      const L = game.level;
      const ctx = minimapCanvas.getContext('2d');
      const W = minimapCanvas.width, H = minimapCanvas.height;
      ctx.fillStyle = '#06081c';
      ctx.fillRect(0, 0, W, H);
      const maxX = Math.max(640, (L.bounds && L.bounds.x2) || L.width || 3200);
      const maxY = Math.max(600, L.height || 1536);
      const sx = (x) => (x / maxX) * W;
      const sy = (y) => 6 + (y / maxY) * (H - 12);

      // Segment background bands
      if (Array.isArray(L.segmentMap)) {
        for (let i = 0; i < L.segmentMap.length; i++) {
          const sg = L.segmentMap[i];
          ctx.fillStyle = sg.kind === 'boss_arena' ? 'rgba(217,70,239,0.22)' : (i & 1 ? 'rgba(59,130,246,0.12)' : 'rgba(15,23,42,0.5)');
          ctx.fillRect(sx(sg.x1), 0, Math.max(2, sx(sg.x2) - sx(sg.x1)), H);
        }
      }
      // Terrain silhouettes
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 1.5;
      for (const p of (L.polys || [])) {
        if (!p.collide || !p.pts || p.pts.length < 2) continue;
        ctx.beginPath();
        ctx.moveTo(sx(p.pts[0][0]), sy(p.pts[0][1]));
        for (let i = 1; i < p.pts.length; i++) ctx.lineTo(sx(p.pts[i][0]), sy(p.pts[i][1]));
        ctx.stroke();
      }
      // Loops
      ctx.strokeStyle = '#facc15'; ctx.lineWidth = 1.5;
      for (const lp of (L.loops || [])) {
        ctx.beginPath();
        ctx.arc(sx(lp.cx), sy(lp.cy), Math.max(4, (lp.r / maxX) * W * 1.4), 0, Math.PI * 2);
        ctx.stroke();
      }
      // Spawns (badniks red, checkpoints cyan, boss magenta)
      for (const sp of (L.spawns || [])) {
        if (sp.type === 'checkpoint') { ctx.fillStyle = '#22d3ee'; ctx.fillRect(sx(sp.x) - 1, sy(sp.y) - 6, 2, 6); }
        else if (sp.type === 'bosstrigger') { ctx.fillStyle = '#e879f9'; ctx.fillRect(sx(sp.x), 2, 2, H - 4); }
        else if (G.Badniks && G.Badniks[sp.type]) { ctx.fillStyle = '#f87171'; ctx.fillRect(sx(sp.x) - 1, sy(sp.y) - 2, 3, 3); }
      }
      // Camera viewport box + Sonic position
      if (game.cam) {
        ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 1;
        ctx.strokeRect(sx(game.cam.x), sy(game.cam.y), Math.max(8, sx(320)), Math.max(8, (224 / maxY) * (H - 12)));
      }
      if (game.sonic) {
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(sx(game.sonic.x), sy(game.sonic.y), 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    minimapCanvas.addEventListener('pointerdown', (e) => {
      if (!game.level) return;
      const rect = minimapCanvas.getBoundingClientRect();
      const frac = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      const maxX = (game.level.bounds && game.level.bounds.x2) || game.level.width;
      const targetX = Math.round(frac * maxX);
      game.warpTo(targetX);
      ptStatus.textContent = `Warped to X=${targetX}`;
      const cv = document.getElementById('game');
      if (cv) cv.focus();
    });

    setInterval(drawMinimap, 110);

    // ---- Events ----
    function setOpen(flag) {
      state.open = !!flag;
      document.body.classList.toggle('s3-maker-open', state.open);
      toggleBtn.textContent = state.open ? '✕ Close Maker' : '✦ Level Maker';
      if (game.renderer && game.renderer.resize) game.renderer.resize();
      if (state.open) {
        NLP.probeLocalServer().then((info) => { state.serverInfo = info; refreshModePill(); });
        if (!state.blueprint && !chatLog.children.length) {
          appendMessage('bot', 'Welcome to Sonic Agent Maker Studio! Pick a quick-start chip above or describe a new zone, theme, badnik enemy, or boss — then iterate live and click the minimap to jump straight there.', { source: 'studio' });
        }
        drawMinimap();
      }
    }

    toggleBtn.addEventListener('click', () => setOpen(!state.open));
    closeBtn.addEventListener('click', () => setOpen(false));
    cfgBtn.addEventListener('click', () => settingsBox.classList.toggle('open'));
    saveCfgBtn.addEventListener('click', () => {
      NLP.setSavedKey(keyInput.value);
      NLP.setSavedModel(modelSelect.value);
      settingsBox.classList.remove('open');
      refreshModePill();
    });
    clearCfgBtn.addEventListener('click', () => {
      keyInput.value = '';
      NLP.setSavedKey('');
      refreshModePill();
    });
    undoBtn.addEventListener('click', () => {
      if (state.histIdx > 0) {
        state.histIdx--;
        applyBlueprint(state.history[state.histIdx], { skipHistory: true, keepPosition: true });
      }
    });
    redoBtn.addEventListener('click', () => {
      if (state.histIdx + 1 < state.history.length) {
        state.histIdx++;
        applyBlueprint(state.history[state.histIdx], { skipHistory: true, keepPosition: true });
      }
    });
    sendBtn.addEventListener('click', () => runPrompt(promptInput.value));
    promptInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); runPrompt(promptInput.value); }
    });

    zoneSelect.addEventListener('change', () => {
      const v = zoneSelect.value;
      if (v.startsWith('b:')) {
        const idx = parseInt(v.slice(2), 10) || 0;
        game.loadLevel(idx, false);
        game.titleCardT = 0;
      } else if (v.startsWith('c:')) {
        const id = v.slice(2);
        const found = MB.Storage.list().find((z) => z.id === id);
        if (found) applyBlueprint(found, { skipTitleCard: false, save: false });
      }
      const cv = document.getElementById('game');
      if (cv) cv.focus();
    });

    btnRestart.addEventListener('click', () => {
      game.checkpoint = null; game.results = null; game.resetLevel(true); game.titleCardT = 0;
      const cv = document.getElementById('game'); if (cv) cv.focus();
    });
    btnBoss.addEventListener('click', () => {
      const bt = game.level && game.level.spawns && game.level.spawns.find((s) => s.type === 'bosstrigger');
      if (bt) {
        game.warpTo(bt.x1 + 64, bt.floorY - 24);
        ptStatus.textContent = 'Warped to Boss Arena';
      }
      const cv = document.getElementById('game'); if (cv) cv.focus();
    });
    btnGod.addEventListener('click', () => {
      game.godMode = !game.godMode;
      btnGod.classList.toggle('active', !!game.godMode);
      if (!game.godMode && game.sonic) game.sonic.invincible = 0;
      const cv = document.getElementById('game'); if (cv) cv.focus();
    });
    btnDbg.addEventListener('click', () => {
      game.debug = !game.debug;
      btnDbg.classList.toggle('active', !!game.debug);
      const cv = document.getElementById('game'); if (cv) cv.focus();
    });
    btnRemix.addEventListener('click', () => {
      if (state.blueprint) runPrompt('Remix music with a new melody');
    });

    refreshModePill();
    refreshZoneSelect();

    const api = {
      setOpen,
      runPrompt,
      applyBlueprint,
      getBlueprint: () => state.blueprint,
      getState: () => state,
      selectTab,
    };
    G._makerStudio = api;
    return api;
  }

  G.MakerUI = { mount, QUICK_PROMPTS };
})(typeof window !== 'undefined' ? (window.S3 = window.S3 || {}) : (globalThis.S3 = globalThis.S3 || {}));
