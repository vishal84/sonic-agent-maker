<div align="center">

<a href="#play--build">
  <img src="docs/images/hero-title.png" alt="Sonic Agent Maker Title Screen" width="560" />
</a>

<h1>Sonic Agent Maker</h1>

<p>
  <strong>An authentic Sega Genesis–style <em>Sonic the Hedgehog 3</em> HTML5 Canvas engine &amp; multi-zone campaign</strong><br/>
  Zero dependencies · 320×224 native pixel art · 360° two-layer loop physics · Real-time FM/PSG/DAC synth soundtrack · Modular per-zone architecture
</p>

<p>
  <img src="https://img.shields.io/badge/JavaScript-Vanilla_ES6-F7DF1E?style=for-the-badge&logo=javascript&logoColor=000" alt="Vanilla JS" />
  <img src="https://img.shields.io/badge/Canvas-320%C3%97224_60Hz-1D4ED8?style=for-the-badge" alt="320x224 60Hz Canvas" />
  <img src="https://img.shields.io/badge/Sprites-429_4bpp_%2F_Procedural-7C3AED?style=for-the-badge" alt="429 Sprites" />
  <img src="https://img.shields.io/badge/Audio-YM2612_FM_%2B_PSG_%2B_DAC-DC2626?style=for-the-badge" alt="FM PSG DAC Audio" />
  <img src="https://img.shields.io/badge/Tests-245_Passing-16A34A?style=for-the-badge" alt="245 Tests Passing" />
</p>

<p>
  <a href="#play--build"><strong>Play &amp; Build</strong></a> ·
  <a href="#campaign-zones"><strong>Campaign Zones</strong></a> ·
  <a href="#characters"><strong>Characters</strong></a> ·
  <a href="#badnik-bestiary"><strong>Badnik Bestiary</strong></a> ·
  <a href="#boss-encounters"><strong>Bosses</strong></a> ·
  <a href="#soundtrack"><strong>Soundtrack</strong></a> ·
  <a href="#architecture"><strong>Architecture</strong></a> ·
  <a href="#tests"><strong>Tests</strong></a>
</p>

</div>

---

<a id="play--build"></a>

## Play & Build

<table>
  <tr>
    <td width="52%" valign="top">
      <h3>Quick Start (No Build Step)</h3>
      <p>Open <code>index.html</code> directly from disk (<code>file://</code> works, no bundler or ES modules needed), or run a local server:</p>
<pre><code>python3 -m http.server 8765
# Game:        http://localhost:8765/index.html
# Spritesheet: http://localhost:8765/spritesheet.html
# Sound Test:  http://localhost:8765/soundtest.html</code></pre>
      <h3>Single-File Standalone Bundle</h3>
<pre><code>node tools/build_single.js
# -> dist/sonic-agent-maker.html (all 27 scripts inlined)
# -> dist/sonic-agent-maker.zip  (full source + bundle)
# -> dist/soundtest.html         (standalone FM jukebox)</code></pre>
      <p><sub>Self-contained, runs offline from <code>file://</code>, iframe-friendly with 2× integer scaling (640×448) and focus auto-pause.</sub></p>
    </td>
    <td width="48%" valign="top">
      <h3>Controls</h3>
      <table>
        <thead>
          <tr>
            <th align="left">Action</th>
            <th align="left">Keys</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Move / Look / Crouch</td>
            <td><kbd>←</kbd> <kbd>→</kbd> <kbd>↑</kbd> <kbd>↓</kbd> or <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd></td>
          </tr>
          <tr>
            <td>Jump / Insta-Shield</td>
            <td><kbd>Z</kbd> <kbd>X</kbd> <kbd>Space</kbd> <kbd>J</kbd> <kbd>K</kbd></td>
          </tr>
          <tr>
            <td>Spin Dash</td>
            <td>Hold <kbd>↓</kbd> + tap <kbd>Jump</kbd></td>
          </tr>
          <tr>
            <td>Roll</td>
            <td><kbd>↓</kbd> while running</td>
          </tr>
          <tr>
            <td><strong>Super Sonic</strong></td>
            <td>50+ rings + press <kbd>Jump</kbd> in air</td>
          </tr>
          <tr>
            <td>Start / Pause</td>
            <td><kbd>Enter</kbd></td>
          </tr>
          <tr>
            <td>Restart / Mute</td>
            <td><kbd>R</kbd> · <kbd>M</kbd></td>
          </tr>
          <tr>
            <td>Debug Sensors</td>
            <td><kbd>&#96;</kbd> (backquote)</td>
          </tr>
        </tbody>
      </table>
      <p><sub><strong>Gamepads supported:</strong> D-pad / left stick, any face button to jump, Start to pause.</sub></p>
    </td>
  </tr>
</table>

---

<a id="campaign-zones"></a>

## Campaign Zones

Clear **Ice Cap Zone Act 1** and break the Egg Capsule to seamlessly advance to **Lava Reef Zone Act 1** with score, lives, and Chaos Emeralds carried over.

<table>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="docs/images/zone-ice-cap.png" alt="Ice Cap Zone Act 1 Gameplay" width="100%" />
      <h3>Ice Cap Zone — Act 1</h3>
      <p><sub><code>js/levels/ice-cap.js</code> · 7680 × 1536 · 138 BPM C minor</sub></p>
      <p align="left">
        Auto-snowboard down the aurora-lit mountain slope with the <strong>Death Egg</strong> looming overhead, smash straight through the ice wall into the subterranean glacial caverns, blast through two 360° loops (<code>r=96</code> and <code>r=112</code>), choose between the high Star Pointer slab or lower Penguinator corridor, and confront Dr. Robotnik's ICZ Freezer Machine.
      </p>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="docs/images/zone-lava-reef.png" alt="Lava Reef Zone Act 1 Gameplay" width="100%" />
      <h3>Lava Reef Zone — Act 1</h3>
      <p><sub><code>js/levels/lava-reef.js</code> · 8320 × 1536 · 138 BPM D minor</sub></p>
      <p align="left">
        Descend into glowing basalt &amp; obsidian caverns lit by amber crystal spires, animated lava falls, and rising embers. Navigate crumbling basalt bridges over bubbling molten pools, dodge erupting <strong>Lava Geysers</strong>, clear two volcanic obsidian 360° loops, and survive Dr. Robotnik's 3-phase <strong>Egg Crucible</strong>.
      </p>
    </td>
  </tr>
</table>

<details>
  <summary><strong>Zone Route Maps &amp; Stage Highlights</strong></summary>
  <br/>

**Ice Cap Zone Act 1 (`7680 × 1536`)**

```text
 start                                                                                   boss
  |  snowboard slope   ice wall   cave entry   bump   loop 1   split   loop 2   shaft   corridor
  v  (auto-board)       (smash)   checkpoint        (r=96)   ┌ upper slab ┐ (r=112)  red   ┌─────────┐
  ───╲                                                       │ ★ ★ 1-UP   │          spring│ Eggmobile│
      ╲____  ╲_                                              └────────────┘       ↑ moving │  freezer │
            ╲__╲  ■ ═══════╤═══ ⌒ ═════╲   ◯   ═╲   spring ↑ or spikes/rings  ╲   ◯  │platform│ capsule │
                            checkpoint    ╲_◯_╱   ╲   lower corridor          ╲_◯_╱ ↑ ─┴─────────┘
```

1. **Snowboard run** — Open mountain descent with parallax aurora, mountains, snowfall, and Death Egg; smash the ice wall at full speed.
2. **Glacial cave &amp; Loop 1 (`r=96`)** — Star Post checkpoint, falling icicles, Penguinators, downhill run-up into Loop 1 + Speed Shoes monitor.
3. **Upper / Lower split** — Yellow spring to the upper Star Pointer / 1-UP slab, or stay low through Penguinators &amp; spikes.
4. **Loop 2 (`r=112`) &amp; Launch shaft** — Red spring + vertical moving platform (with a hidden Shield alcove below) up to the frozen boss corridor.

**Lava Reef Zone Act 1 (`8320 × 1536`)**

1. **Volcanic descent &amp; Lava Basin #1** — Basalt slopes, glowing crystals, Ring monitor, crumbling basalt bridges (`CrumbleBlock`) over molten `LavaPool`s.
2. **Loop 1 (`r=96`) &amp; Crystal Gallery split** — Upper Obsidian Crystal Gallery vs. lower Magma-River Speedway with `LavaGeyser` vents and `Magmaworm` arcs.
3. **Loop 2 (`r=112`) &amp; Volcanic Launch Shaft** — High-speed obsidian loop, `Pyrexon` turrets, and `Cindermister` thermal plumes guarding the ascent to the Egg Crucible arena.

</details>

---

<a id="characters"></a>

## Characters

Every character is driven by a live profile object in `js/characters/*.js` (palettes, 4bpp RLE Genesis frames, hitboxes, physics, abilities, and animations). Zone modules attach zone-specific palettes, sprites, and boss tunables cleanly via `S3.extendCharacter(id, patch)`.

<table>
  <tr>
    <td width="25%" align="center" valign="top">
      <img src="docs/images/char-sonic.png" alt="Sonic the Hedgehog" height="128" /><br/>
      <strong>Sonic the Hedgehog</strong><br/>
      <sub><code>js/characters/sonic.js</code></sub>
      <p align="left">
        Authentic S3 Genesis frame set (walk, run, spin, spindash, skid, push, balance, snowboard, S3K spring look-up, hurt <code>$8D</code>, death <code>$A7</code>), plus mid-air <strong>Double Jump &amp; Insta-Shield</strong> (<code>+10px</code> attack reach &amp; 18f brief invulnerability).
      </p>
    </td>
    <td width="25%" align="center" valign="top">
      <img src="docs/images/char-supersonic.png" alt="Super Sonic" height="128" /><br/>
      <strong>Super Sonic</strong><br/>
      <sub><code>abilities.superForm</code></sub>
      <p align="left">
        Collect <strong>50+ rings</strong> (with all 7 Chaos Emeralds) and press <kbd>Jump</kbd> in mid-air. Triggers the S3K transformation freeze, cycling 3-palette gold aura, raised quills, <code>4×</code> accel, top speed <code>10</code>, full hazard immunity, and dedicated Super theme (drains 1 ring/sec).
      </p>
    </td>
    <td width="25%" align="center" valign="top">
      <img src="docs/images/char-tails.png" alt="Miles Tails Prower" height="128" /><br/>
      <strong>Miles "Tails" Prower</strong><br/>
      <sub><code>js/characters/tails.js</code></sub>
      <p align="left">
        CPU sidekick powered by an input-delayed follower AI (<code>ai.delay: 16</code>) inside his profile. Mirrors Sonic's jumps and spindashes, switches to animated twin-tail <strong>flight rescue</strong> when left off-screen, and safely lands back beside Sonic.
      </p>
    </td>
    <td width="25%" align="center" valign="top">
      <img src="docs/images/char-robotnik.png" alt="Dr. Robotnik in Egg Mobile" height="128" /><br/>
      <strong>Dr. Robotnik</strong><br/>
      <sub><code>js/characters/robotnik.js</code></sub>
      <p align="left">
        Shared cockpit, thruster flame, and animated head poses (<code>head</code>, <code>hurt</code>, <code>defeated</code>). Each zone snaps its own modular boss machine onto his Egg Mobile via <code>S3.extendCharacter('robotnik', ...)</code>, detaching into bare escape flight when defeated.
      </p>
    </td>
  </tr>
</table>

<details>
  <summary><strong>Live Console Character Tuning &amp; Sprite Inspector</strong></summary>
  <br/>

Physics and AI parameters are read live every frame — open DevTools and tweak on the fly:

```js
S3.Characters.sonic.physics.top = 8;                  // higher top speed
S3.Characters.sonic.abilities.superForm.rings = 10;   // cheaper Super Sonic
S3.Characters.tails.ai.delay = 8;                     // Tails follows more tightly
S3.Characters.robotnik.boss.fireEvery = 90;           // ICZ boss shoots faster (next fight)
```

Preview any subset of the 429 sprites in `spritesheet.html` with regex filtering:
- `spritesheet.html?filter=^sonic_&cols=8` — all Sonic poses
- `spritesheet.html?filter=^super0_&cols=8` — Super Sonic frames
- `spritesheet.html?filter=robotnik|egg|icz|crucible|death` — Dr. Robotnik, bosses &amp; Death Egg

</details>

---

<a id="badnik-bestiary"></a>

## Badnik Bestiary

All enemies extend `G.Badnik` (`js/badniks/base.js`), feature dual vulnerable-body vs. hazard hitboxes, burst into explosions + rescued animals (Blue Flicky / Seal) on defeat, and live in per-zone modules.

### Ice Cap Zone Badniks (`js/badniks/ice-cap.js`)

<table>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="docs/images/badnik-penguinator.png" alt="Penguinator Badnik" height="108" /><br/>
      <strong>Penguinator</strong> · <code>type: "penguinator"</code>
      <p align="left">
        Patrols icy ledges using terrain raycasts (turns cleanly at walls and drop-offs). When Sonic enters line-of-sight, it dives onto its belly and charges at <code>4 px/f</code> before pausing to stand back up.
      </p>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="docs/images/badnik-starpointer.png" alt="Star Pointer Badnik" height="108" /><br/>
      <strong>Star Pointer</strong> · <code>type: "starpointer"</code>
      <p align="left">
        Hovers above the cavern floor protected by <strong>4 orbiting ice-spike orbs</strong>. On spotting Sonic, it winds up its spin and flings the orbs outward — exposing its vulnerable core to a jump or Insta-Shield strike.
      </p>
    </td>
  </tr>
</table>

### Lava Reef Zone Badniks (`js/badniks/lava-reef.js`)

<table>
  <tr>
    <td width="33%" align="center" valign="top">
      <img src="docs/images/badnik-magmaworm.png" alt="Magmaworm Badnik" height="108" /><br/>
      <strong>Magmaworm</strong> · <code>type: "magmaworm"</code>
      <p align="left">
        <em>Modified Fireworm.</em> Telegraphs with magma ripples, then leaps in a high parabolic arc with 4 fiery body orbs — shedding a falling <strong>Magma Ember</strong> at its apex. Strike the armored horned head.
      </p>
    </td>
    <td width="33%" align="center" valign="top">
      <img src="docs/images/badnik-pyrexon.png" alt="Pyrexon Badnik" height="108" /><br/>
      <strong>Pyrexon</strong> · <code>type: "pyrexon"</code>
      <p align="left">
        <em>Modified Rexon.</em> Articulated 4-segment Bezier neck anchored to a bronze collar. Tracks Sonic, recoils with glowing jaws, and spits a gravity-arcing <strong>Cinder Ball</strong> that bounces once off terrain.
      </p>
    </td>
    <td width="34%" align="center" valign="top">
      <img src="docs/images/badnik-cindermister.png" alt="Cindermister Badnik" height="108" /><br/>
      <strong>Cindermister</strong> · <code>type: "cindermister"</code>
      <p align="left">
        <em>Modified Toxomister.</em> Pressurized copper-and-obsidian vent pod that shudders before erupting a swirling 56px rising <strong>thermal ash plume</strong> that knocks unprotected players upward.
      </p>
    </td>
  </tr>
</table>

---

<a id="boss-encounters"></a>

## Boss Encounters

Both Act 1 bosses lock the camera into a dedicated arena (`BossTrigger`), flash on hit with Genesis hit-flash palettes, take **8 HP** to defeat, shatter into spinning `Debris`, send Robotnik fleeing in the bare Egg Mobile, and drop an **Egg Capsule** for the Sonic 3 results tally.

<table>
  <tr>
    <th width="50%" align="center">Ice Cap End-Boss — Freezer Machine (<code>eggmobile</code>)</th>
    <th width="50%" align="center">Lava Reef End-Boss — Egg Crucible (<code>egg_crucible</code>)</th>
  </tr>
  <tr>
    <td align="center" valign="middle">
      <img src="docs/images/boss-icecap.png" alt="Ice Cap End-Boss Machine Composite" height="185" />
    </td>
    <td align="center" valign="middle">
      <img src="docs/images/boss-lavareef.png" alt="Lava Reef Egg Crucible Boss Composite" height="185" />
    </td>
  </tr>
  <tr>
    <td align="center">
      <img src="docs/images/boss-battle-icz.png" alt="Ice Cap Boss Arena Screenshot" width="100%" />
    </td>
    <td align="center">
      <img src="docs/images/boss-battle-lrz.png" alt="Lava Reef Egg Crucible Arena Screenshot" width="100%" />
    </td>
  </tr>
  <tr>
    <td valign="top">
      <p><sub><code>js/bosses/ice-cap.js</code> · <code>js/sprites/ice-cap.js</code> · 8 HP · 150 BPM B minor</sub></p>
      <ul>
        <li><strong>Patrol &amp; Telescoping Platform:</strong> Lowers a spiked platform 40px below the hull — its underside hurts, but its flat top is a rideable one-way solid platform.</li>
        <li><strong>Freeze Shots:</strong> Fires arcing frost balls that shatter into expanding <code>FrostCloud</code> hazards on floor impact.</li>
        <li><strong>Swoop Dip:</strong> Retracts the platform and dives low toward Sonic, opening a clean counter-attack window.</li>
        <li><strong>Authentic Break-Apart:</strong> Splits into <code>iczboss_half_l</code>, <code>iczboss_half_r</code>, <code>iczboss_bottom</code>, and <code>iczboss_platform</code> debris on defeat.</li>
      </ul>
    </td>
    <td valign="top">
      <p><sub><code>js/bosses/lava-reef.js</code> · <code>js/sprites/lava-reef.js</code> · 8 HP · 152 BPM E minor</sub></p>
      <ul>
        <li><strong>Phase 1 (HP 8–6) — Slag Foundry:</strong> Guarded by 2 orbiting obsidian heat-shields; drops molten <code>SlagAnvil</code>s that cool into standable obsidian stepping stones.</li>
        <li><strong>Phase 2 (HP 5–3) — Magma Tide &amp; Pendulum:</strong> Raises a bubbling molten tide across the center floor while tethering to a ceiling lava-chain and swinging across the arena.</li>
        <li><strong>Phase 3 (HP 2–1) — Meltdown:</strong> Shatters its chain and orbiting heat-shields into debris, switching to high-speed figure-8 sweeps and telegraphed twin <code>LavaFissure</code> floor jets.</li>
      </ul>
    </td>
  </tr>
</table>

---

## Items, Gimmicks & Zone Objects

<div align="center">
  <img src="docs/images/items-strip.png" alt="Chaos Emeralds, Ring, Monitors, Red Spring, Star Post Checkpoint, and Egg Capsule" width="620" />
  <br/>
  <sub>7 Chaos Emeralds · Spinning Ring · CRT Monitors (Ring, Speed Shoes, Super, 1-UP) · Springs · Star Post Checkpoint · Egg Capsule</sub>
</div>

<br/>

- **Shared Objects (`js/objects/base.js`)**: `Ring`, `LostRing` (classic 32-ring scatter physics), `Monitor` (Ring, Shield, Speed Shoes, Invincibility, Super, 1-UP), `Spring` (Red &amp; Yellow), `Spikes`, `Checkpoint` (Star Post), `MovingPlatform`, `Debris`, `Explosion`, `Animal` (Blue Flicky &amp; Seal), `Capsule`, `ChaosEmerald`.
- **Ice Cap Objects (`js/objects/ice-cap.js`)**: `Icicle` (ceiling drop hazard), `IceWall` (high-speed smashable barrier), `IceBlock`.
- **Lava Reef Objects (`js/objects/lava-reef.js`)**: `LavaPool` (animated undulating magma with popping bubbles), `LavaGeyser` (idle → telegraph → erupt → subside column), `CrumbleBlock` (shuddering, shattering, and reforming basalt bridge slabs).

---

<a id="soundtrack"></a>

## Soundtrack (Real-Time Genesis FM Synthesis)

Zero MP3 or WAV files — every track and SFX is synthesized in the browser by `js/synth.js`: **YM2612-style 4-operator FM** (all 8 algorithms, operator-1 feedback, dB ADSR, key scaling, vibrato, glide/scoop bends), **SN76489-style PSG squares + 15-bit LFSR noise**, and **8-bit ~11 kHz DAC drums**, all kept strictly inside the Sega Genesis hardware channel budget (≤ 6 FM incl. DAC, 3 PSG, 1 noise).

`js/audio.js` renders tracks offline in the background at **~50× real time** into seamless looping PCM buffers. Open `soundtest.html` (or `dist/soundtest.html`) to audition all 9 tracks:

| Cue | Track Title | S3&amp;K Style Reference | Tempo | Key | Type |
| :--- | :--- | :--- | :---: | :---: | :---: |
| `title` | **Title** | S3 Title Screen | 150 BPM | D major | Loops |
| `level` | **Ice Cap Zone Act 1** | Ice Cap Act 1 / 2 | 138 BPM *(swung)* | C minor | Loops |
| `boss` | **Ice Cap Boss** | Act 2 Boss | 150 BPM | B minor | Loops |
| `lava` | **Lava Reef Zone Act 1** | Lava Reef Act 1 / 2 | 138 BPM | D minor | Loops |
| `lava_boss` | **Egg Crucible Boss** | Lava Reef Boss | 152 BPM | E minor | Loops |
| `super` | **Super Sonic** | S3 Super Sonic | 124 BPM | D major | Loops |
| `clear` | **Act Clear** | Act Cleared | — | G major | Jingle |
| `oneup` | **Extra Life** | S3 Extra Life | — | G major | Jingle *(resumes BGM)* |
| `gameover` | **Game Over** | Game Over | 147 BPM | C minor | Jingle |

---

<a id="architecture"></a>

## Symmetric Per-Zone Architecture & Agent Skills

Every zone follows a clean, symmetric kebab-case `<zone-slug>.js` convention across five subsystems (`levels/`, `sprites/`, `objects/`, `badniks/`, `bosses/`), backed by dynamic registries and a DOM-free simulation core:

```text
js/
├── core.js                   # S3 namespace, math & deterministic RNG
├── characters/               # registry.js (S3.Characters, S3.extendCharacter), sonic.js, tails.js, robotnik.js
├── terrain.js                # Segment geometry, spatial hash, 2-layer raycasts, 360° loops + path swappers
├── player.js                 # Authentic Sonic Physics Guide movement, slopes, rolling, spindash, Super form
├── levels/                   # registry.js, ice-cap.js, lava-reef.js
├── sprites/                  # base.js (RLE decoder & shared sprites), ice-cap.js, lava-reef.js
├── objects/                  # base.js (shared objects & makeObject), ice-cap.js, lava-reef.js
├── badniks/                  # base.js (Badnik & S3.Badniks), ice-cap.js, lava-reef.js
├── bosses/                   # base.js (Boss, BossTrigger & S3.Bosses), ice-cap.js, lava-reef.js
├── render.js                 # 320×224 pixel renderer, parallax, zone themes, HUD, title screen
├── synth.js                  # YM2612 FM + SN76489 PSG + DAC sound-chip engine
├── soundtrack.js             # FM/PSG patches, chord charts, MML melodies, reference metadata
├── audio.js                  # Web Audio PCM bank & SFX synthesizer
└── game.js                   # 60Hz fixed-timestep loop, camera, states, campaign progression
```

### Adding a New Zone or Character (Built-In `.agents/skills/`)

To add a new zone `<zone-slug>`, drop in `js/{levels,sprites,objects,badniks,bosses}/<zone-slug>.js`, register via `G.registerLevel`, `G.registerSpriteBuilder`, `G.registerObject`, `G.registerBadnik`, `G.registerBoss`, and `G.extendCharacter`, and append the `<script>` tags to `index.html`, `spritesheet.html`, and the Node tests.

This repository also ships three authoring playbooks under `.agents/skills/`:
- **`.agents/skills/sonic-character-creator`** — 16-color Genesis palettes, 4bpp RLE frame encoding, physics overrides, custom abilities, and HUD icons.
- **`.agents/skills/sonic-badnik-creator`** — Badnik state machines, terrain raycasting, dual hitboxes, destruction FX, and spawn syntax.
- **`.agents/skills/sonic-boss-creator`** — Arena camera locking, multipart Egg Mobile assemblies, hit-flash palettes, debris, escape flight, and capsules.

<details>
  <summary><strong>How the 360° Loops Never Trap Sonic</strong></summary>
  <br/>

Loops implement the authentic Sega Genesis **two-collision-layer path-swapper** mechanism plus *Sonic Physics Guide* fall-off rules (`js/terrain.js` `Level.loop` and `js/player.js`):

- **Split Collision Layers:** The inner running circle splits into **Layer A** (right half, climbing up) and **Layer B** (left half, running down); the top seam and outer dome are solid on both layers.
- **Three Path Swappers:** Invisible gates (left entry, top apex, right exit) switch the player's collision layer by travel direction (moving right → A, moving left → B), so the opposing half never blocks the exit.
- **Wall/Ceiling Fall-Off:** Between `45°` and `315°`, if `|groundSpeed| < 2.5`, Sonic detaches with a 30-frame control lock and drops safely onto the open floor — able to walk out either side or spin-dash straight back into the loop.

</details>

<details>
  <summary><strong>Complete Repository File Reference</strong></summary>
  <br/>

| File | Role |
| :--- | :--- |
| `index.html` | Main game entry point &amp; ordered `<script>` tags (`S3` globals) |
| `spritesheet.html` | Interactive sprite bank viewer (`?filter=`, `?cols=`, `?scale=`) |
| `soundtest.html` | Interactive FM/PSG/DAC soundtrack player |
| `js/core.js` | Shared namespace &amp; math helpers |
| `js/characters/*.js` | `registry.js` (`S3.Characters`, `S3.extendCharacter`), `sonic.js`, `tails.js`, `robotnik.js` |
| `js/terrain.js` | Segment geometry, spatial hash, raycasting, 360° loops &amp; swappers |
| `js/player.js` | Profile-driven player physics, slopes, rolling, spindash, Insta-Shield, Super form |
| `js/levels/*.js` | `registry.js`, `ice-cap.js`, `lava-reef.js` |
| `js/sprites/*.js` | `base.js` (DOM-free on load; RLE decoder &amp; shared sprites), `ice-cap.js`, `lava-reef.js` |
| `js/objects/*.js` | `base.js`, `ice-cap.js`, `lava-reef.js` |
| `js/badniks/*.js` | `base.js`, `ice-cap.js`, `lava-reef.js` |
| `js/bosses/*.js` | `base.js`, `ice-cap.js`, `lava-reef.js` |
| `js/render.js` | 320×224 renderer, zone backgrounds/parallax, HUD, title screen, results |
| `js/synth.js` | YM2612 FM, SN76489 PSG, DAC drums, song compiler &amp; offline renderer |
| `js/soundtrack.js` | Patches, original songs, and reference BPM/key measurements |
| `js/audio.js` | Web Audio playback, background PCM rendering, SFX synthesis |
| `js/game.js` | Fixed-step simulation loop, campaign progression, boss &amp; results flow |
| `tools/build_single.js` | Bundles everything into `dist/sonic-agent-maker.html`, `.zip`, and `dist/soundtest.html` |
| `tools/s3_frames.py` | Re-extracts Sega Genesis S3 frames from `skdisasm` into RLE profile entries |
| `tools/analyze_reference.py` | Measures tempo, key centre, and bass motion of reference tracks |
| `test/*.js` | Headless Node.js test suites (245 total assertions) |

</details>

---

<a id="tests"></a>

## Headless Test Suite (Node ≥ 16, Zero Deps)

Everything except `js/render.js`, `js/audio.js`, and Canvas baking inside `S3.buildSprites()` is 100% DOM-free, allowing the full game simulation, loop physics, and audio synthesizer to run headlessly in Node:

```bash
node test/game_test.js && node test/loop_test.js && node test/music_test.js
```

| Suite | Assertions | Coverage |
| :--- | :---: | :--- |
| `test/game_test.js` | **149** | Full Ice Cap Act 1 + Lava Reef Act 1 campaign traversal, snowboard/ice wall, both 8-HP bosses + capsules, damage/ring scatter/respawn, Tails flight rescue, Super Sonic, Insta-Shield, 429 sprites &amp; per-zone registries |
| `test/loop_test.js` | **30** | Bidirectional 360° loop traversal across Ice Cap &amp; Lava Reef loops, `2–14 px/f` entry-speed sweeps, layer A/B swappers, non-sticking guarantees, 6000-frame smoke run |
| `test/music_test.js` | **66** | Cue resolution across all 9 tracks, Genesis channel budget compliance, BPM &amp; Krumhansl key verification, loop-seam continuity, determinism, render speed |

---

> [!NOTE]
> **Artwork & Audio Attribution.** Sonic, Super Sonic, Tails, Dr. Robotnik (head, Egg Mobile, ICZ end-boss machine), Death Egg, Egg Capsule, Monitors, Penguinator, Star Pointer, Chaos Emeralds, and rescued animals use authentic Sega Genesis *Sonic 3* frames and palettes decoded from the community *Sonic 3 &amp; Knuckles* disassembly (`js/characters/*.js`, `js/sprites/base.js`, `js/sprites/ice-cap.js`). Lava Reef Zone tiles, hazards, badniks, and the Egg Crucible boss (`js/sprites/lava-reef.js`) are original 9-bit procedural pixel art. All music (`js/synth.js`, `js/soundtrack.js`) consists of original Genesis-style FM compositions inspired by the S3&amp;K soundtrack (no SEGA melodies reproduced).
>
> Personal fan project; Sonic, Tails, Dr. Robotnik, and all related Sega Genesis artwork are © SEGA.
