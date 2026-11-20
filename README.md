<div align="center">

<a href="#play--build">
  <img src="docs/images/hero-title.png" alt="Sonic Agent Maker Title Screen" width="560" />
</a>

<h1>Sonic Agent Maker</h1>

<p>
  <strong>An authentic Sega Genesis–style <em>Sonic the Hedgehog 3</em> HTML5 Canvas engine &amp; 4-act multi-zone campaign</strong><br/>
  Zero dependencies · 320×224 native pixel art · Nocturnal Ice Cap Act 2 blizzard &amp; Lava Reef Act 2 ghost switches · 4 multi-phase bosses · 13-track FM/PSG/DAC synth soundtrack
</p>

<p>
  <img src="https://img.shields.io/badge/JavaScript-Vanilla_ES6-F7DF1E?style=for-the-badge&logo=javascript&logoColor=000" alt="Vanilla JS" />
  <img src="https://img.shields.io/badge/Campaign-4_Acts_%C2%B7_4_Bosses-9333EA?style=for-the-badge" alt="4 Acts and 4 Bosses" />
  <img src="https://img.shields.io/badge/Sprites-492_4bpp_%2F_Procedural-7C3AED?style=for-the-badge" alt="492 Sprites" />
  <img src="https://img.shields.io/badge/Audio-13_FM%2FPSG%2FDAC_Tracks-DC2626?style=for-the-badge" alt="13 FM PSG DAC Tracks" />
  <img src="https://img.shields.io/badge/Tests-409_Passing-16A34A?style=for-the-badge" alt="409 Tests Passing" />
</p>

<p>
  <a href="#play--build"><strong>Play &amp; Build</strong></a> ·
  <a href="#campaign-zones"><strong>4-Act Campaign</strong></a> ·
  <a href="#darkness-switches--ghosts"><strong>Darkness &amp; Ghosts</strong></a> ·
  <a href="#characters"><strong>Characters</strong></a> ·
  <a href="#badnik-bestiary"><strong>Badniks</strong></a> ·
  <a href="#freed-friends"><strong>Freed Friends</strong></a> ·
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
# -> dist/sonic-agent-maker.html (all 37 scripts inlined)
# -> dist/sonic-agent-maker.zip  (full source + bundle)
# -> dist/soundtest.html         (13-track FM jukebox)</code></pre>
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

## 4-Act Campaign Zones

Play continuously across **Ice Cap Zone Acts 1 &amp; 2** and **Lava Reef Zone Acts 1 &amp; 2** — score, lives, and Chaos Emeralds carry seamlessly across every Egg Capsule clear.

<table>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="docs/images/zone-ice-cap.png" alt="Ice Cap Zone Act 1 Classic Sky-Blue Snowboard Gameplay" width="100%" />
      <h3>Act 1 · Ice Cap Zone</h3>
      <p><sub><code>js/levels/ice-cap.js</code> · 7680 × 1536 · 138 BPM C minor</sub></p>
      <p align="left">
        Carve down a <strong>classic sky-blue</strong> snowy mountain ridge under cyan-green aurora ribbons and the <strong>Death Egg</strong> (no night tint, no darkness/switches/ghosts), smash straight through the ice wall into blue glacial caverns, blast through two 360° loops, and face Dr. Robotnik's 8-HP ICZ Freezer Machine.
      </p>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="docs/images/zone-ice-cap-act2.png" alt="Ice Cap Zone Act 2 Nocturnal Purple Blizzard Alpine Gameplay" width="100%" />
      <h3>Act 2 · Ice Cap Zone (Nocturnal Blizzard)</h3>
      <p><sub><code>js/levels/ice-cap.js</code> · 8640 × 1536 · 142 BPM F minor</sub></p>
      <p align="left">
        Race across <strong>nocturnal purple &amp; black</strong> outdoor alpine peaks and suspended ice bridges through a howling 3-layer snow blizzard under purple aurora (no darkness, switches, or ghosts). Blast through an <strong>outdoor Blizzard Loop 1</strong> (<code>caveMouthX: 4300</code>) and 3-tier canyon into the <strong>Amethyst Crystal Cathedral</strong>, clear Loop 2 and 4 stepped glacial terraces, and defeat the 12-HP <strong>EggGlacier</strong>.
      </p>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="docs/images/zone-lava-reef.png" alt="Lava Reef Zone Act 1 Volcanic Gameplay" width="100%" />
      <h3>Act 1 · Lava Reef Zone</h3>
      <p><sub><code>js/levels/lava-reef.js</code> · 8320 × 1536 · 138 BPM D minor</sub></p>
      <p align="left">
        Descend into glowing basalt &amp; obsidian caverns lit by amber crystal spires, animated lava falls, and warm magma uplight. Sprint across crumbling basalt bridges over bubbling <code>LavaPool</code>s, dodge <code>LavaGeyser</code> vents, clear two obsidian loops, and defeat the 8-HP <strong>Egg Crucible</strong>.
      </p>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="docs/images/zone-lava-reef-act2.png" alt="Lava Reef Zone Act 2 Haunted Ruins LightSwitch and Ghosts" width="100%" />
      <h3>Act 2 · Lava Reef Zone (Haunted Ruins)</h3>
      <p><sub><code>js/levels/lava-reef.js</code> · 8640 × 1536 · 132 BPM E minor</sub></p>
      <p align="left">
        <strong>Exclusive home of Sandopolis-style darkness &amp; ghosts.</strong> Navigate ash-choked subterranean volcanic temples where the lights steadily fail. Race between <strong>8 pullable Light Switches</strong> while evading unhittable <strong>Hyudoro Ghosts</strong>, lava basins, and badnik gauntlets on the way to the 12-HP final boss — <strong>EggCaldera</strong> (with Phase 2 ash blackout).
      </p>
    </td>
  </tr>
</table>

<details>
  <summary><strong>Location-Based Dynamic Lighting &amp; Stage Route Maps</strong></summary>
  <br/>

**Dynamic Location Lighting (`js/render.js` `drawLocationLights`)**
- **Ice Cap Act 1 (`!level.night`):** Classic sky-blue gradient, 60 crisp stars, 3-band cyan-green aurora ribbons, un-tinted Death Egg, gentle snowfall, and bright blue ice caverns (no nocturnal wash, darkness, switches, or ghosts).
- **Ice Cap Act 2 (`level.night === true`, `level.blizzard === true`):** Midnight-black to royal-purple starry night sky, 4-band purple/magenta/cyan aurora, violet-moonlit Death Egg halo, 3-layer howling blizzard, outdoor moonlight shafts tiled across `0..caveMouthX`, volumetric cavern-mouth shafts at `x=4300`, and bioluminescent amethyst &amp; ice-cyan crystal spotlights across the cathedral and both loops.
- **Lava Reef Zones (`theme: 'lava'`):** Warm flickering molten amber uplight rising from volcanic pools, crystals, and lava falls, plus **exclusive** cached `320×224` offscreen darkness cutouts (`drawDarknessOverlay`) and the top-right `LIGHT` HUD gauge in Lava Reef Act 2 (`darkMechanic: true`).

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

**Act 2 Routes**
- **Ice Cap Act 2 (`8640 × 1536`, NO darkness/switches/ghosts):** Outdoor nocturnal alpine peaks &amp; suspended ice bridges → **outdoor Blizzard Loop 1** (`cx=2860, r=96`) → 3-tier Frozen Canyon (snowy gorge / smashable `IceWall` speedway / moving-platform skywalk) → crystal cave mouth (`caveMouthX: 4300`) → **Amethyst Crystal Cathedral** rollercoaster &amp; icicle gauntlet → subterranean Cathedral Loop 2 (`cx=5620, r=112`) → 4 stepped glacial terraces → 12-HP `EggGlacier` boss arena (twin elevated ice dodging ledges).
- **Lava Reef Act 2 (`8640 × 1536`, exclusive darkness/switches/ghosts):** Volcanic entry → dark ruins (`darkStartX: 1100`, darkness begins) → Loop 1 (`r=96`) → upper obsidian temple vs. lower magma catacombs (8 pullable `LightSwitch`es across the stage) → Loop 2 (`r=112`) → volcanic shaft → `EggCaldera` boss arena (twin obsidian ledges + centered `LightSwitch` for Phase 2 ash blackout).

</details>

---

<a id="darkness-switches--ghosts"></a>

## Darkness, Pull Switches & Unhittable Ghosts (Lava Reef Act 2 Exclusive)

Inspired by *Sonic &amp; Knuckles*' **Sandopolis Zone Act 2**, **Lava Reef Zone Act 2** (`darkMechanic: true`) is the exclusive home of the engine's dynamic light-decay and ghost-haunting system — featuring **8 pullable `LightSwitch`es** across the haunted ruins plus `EggCaldera`'s Phase 2 ash blackout (`js/game.js`, `js/objects/base.js`, `js/render.js`). Ice Cap Acts 1 &amp; 2 and Lava Reef Act 1 keep `darkMechanic: false` with zero switches, ghosts, or `LIGHT` HUD gauge:

<div align="center">
  <img src="docs/images/mech-switch-ghosts.png" alt="Pullable LightSwitch and 3-Stage Sandopolis Hyudoro Ghosts" width="460" />
  <br/>
  <sub>Overhead <code>LightSwitch</code> beacon · Stage 1 Warning Wisp → Stage 2 Stalker → Stage 3 Full Haunting Phantom (Unhittable)</sub>
</div>

<br/>

<table>
  <tr>
    <th align="center" width="22%">Light Stage</th>
    <th align="left" width="28%">Atmosphere &amp; HUD</th>
    <th align="left" width="50%">Ghost Behavior (<code>Ghost</code> / <code>Hyudoro</code>)</th>
  </tr>
  <tr>
    <td align="center"><strong>Stage 0 · Bright</strong><br/><sub><code>lightLevel &gt; 0.65</code></sub></td>
    <td>Full cavern visibility; gold <code>LIGHT</code> bar top-right.</td>
    <td>All active ghosts shrink and flee upward off-screen (banished immediately whenever a <code>LightSwitch</code> is pulled).</td>
  </tr>
  <tr>
    <td align="center"><strong>Stage 1 · Twilight</strong><br/><sub><code>0.35 – 0.65</code></sub></td>
    <td>Violet-black shadow vignette closes in; glowing radial cutouts highlight Sonic, Tails &amp; switch beacons.</td>
    <td>A translucent warning wisp (<code>ghost_small</code>) materializes and drifts lazily toward Sonic — harmless foreshadowing.</td>
  </tr>
  <tr>
    <td align="center"><strong>Stage 2 · Gloom</strong><br/><sub><code>0.15 – 0.35</code></sub></td>
    <td>Deep darkness; <code>LIGHT</code> bar shifts purple/red.</td>
    <td>Up to 2 medium stalkers (<code>ghost_med</code>) weave toward Sonic and deal damage on contact.</td>
  </tr>
  <tr>
    <td align="center"><strong>Stage 3 · Pitch Dark</strong><br/><sub><code>&lt;= 0.15</code></sub></td>
    <td>Pitch-dark cavern pierced only by Sonic's halo, glowing <code>LightSwitch</code> beacons, rings, lava, and ghost eyes.</td>
    <td>Up to 3 full-sized menacing phantoms (<code>ghost_large</code>) aggressively swoop at Sonic. <strong>Strictly unhittable</strong> — jumping, rolling, spindash, and Insta-Shield cannot harm them! Only pulling a <code>LightSwitch</code> (or <strong>Super Sonic's golden aura</strong>, keeping <code>lightLevel &gt;= 0.85</code>) drives them back.</td>
  </tr>
</table>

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
        Authentic S3 Genesis frame set (walk, run, spin, spindash, skid, push, balance, snowboard, S3K spring look-up, hurt <code>$8D</code>, death <code>$A7</code>), plus authentic mid-air <strong>Insta-Shield</strong> flash (<code>+10px</code> attack reach &amp; 18f brief invulnerability, no vertical boost).
      </p>
    </td>
    <td width="25%" align="center" valign="top">
      <img src="docs/images/char-supersonic.png" alt="Super Sonic" height="128" /><br/>
      <strong>Super Sonic</strong><br/>
      <sub><code>abilities.superForm</code></sub>
      <p align="left">
        Collect <strong>50+ rings</strong> (with all 7 Chaos Emeralds) and press <kbd>Jump</kbd> in mid-air. Triggers the S3K transformation freeze, cycling 3-palette gold aura, <code>4×</code> accel, top speed <code>10</code>, full hazard &amp; ghost immunity, and radiant light aura (<code>lightLevel &gt;= 0.85</code>).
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
        Shared cockpit, thruster flame, and animated head poses (<code>head</code>, <code>hurt</code>, <code>defeated</code>). All 4 zone bosses snap their modular war machines onto his Egg Mobile, detaching into bare escape flight when defeated.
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
S3.Characters.robotnik.boss.fireEvery = 90;           // ICZ Act 1 boss shoots faster
```

Preview any subset of the 492 sprites in `spritesheet.html` with regex filtering:
- `spritesheet.html?filter=^sonic_&cols=8` — all Sonic poses
- `spritesheet.html?filter=^super0_&cols=8` — Super Sonic frames
- `spritesheet.html?filter=flicky|seal|pocky|ricky|picky|cucky|pecky|tocky|emberfox` — All 9 Freed Friends
- `spritesheet.html?filter=ghost|lightswitch` — Pull switches &amp; Sandopolis Ghosts
- `spritesheet.html?filter=robotnik|egg|icz|glacier|crucible|caldera|death` — All 4 bosses &amp; Death Egg

</details>

---

<a id="badnik-bestiary"></a>

## Badnik Bestiary

All enemies extend `G.Badnik` (`js/badniks/base.js`), feature dual vulnerable-body vs. hazard hitboxes, burst into explosions + zone-aware Freed Friends (`js/friends/`) on defeat, and live in per-zone modules.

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

<a id="freed-friends"></a>

## Freed Friends (`js/friends/`)

Every defeated Badnik frees a zone-appropriate woodland critter, and landing on an **Egg Capsule's raised yellow release switch** depresses the button (`7px`) and bursts out **10 varied Freed Friends**. All 9 species register through the extensible `G.registerFriend(id, def)` system in `js/friends/base.js` (supporting 5 movement behaviors: `hop`, `flutter`, `fly`, `bounce`, and `slide`, plus zone-native filtering and custom particle hooks):

<div align="center">
  <img src="docs/images/friends-roster.png" alt="All 9 Sega Genesis Freed Friends: Flicky, Rocky, Pocky, Ricky, Picky, Cucky, Pecky, Tocky, and Emberfox" width="660" />
  <br/>
  <sub>Flicky · Rocky (Seal) · Pocky · Ricky · Picky · Cucky · Pecky · Tocky · Emberfox</sub>
</div>

<br/>

| Friend | Species | Module | Zones | Behavior | Notes |
| :--- | :--- | :--- | :---: | :---: | :--- |
| **Flicky** | Bluebird | `js/friends/flicky.js` | Universal | `flutter` | Classic S3 4bpp RLE (`animal` / `animal0`–`1` alias) |
| **Rocky** | Seal | `js/friends/seal.js` | Ice Cap | `slide` | Classic S3 4bpp RLE (`rocky` alias) + snow puffs |
| **Pocky** | Rabbit | `js/friends/pocky.js` | Universal | `bounce` | Tall 16×18 energetic leaps |
| **Ricky** | Squirrel | `js/friends/ricky.js` | Universal | `hop` | Classic woodland hops |
| **Picky** | Pig | `js/friends/picky.js` | Universal | `hop` | Sprightly rosy strides |
| **Cucky** | Chicken | `js/friends/cucky.js` | Universal | `flutter` | Wing-flapping flutter hops |
| **Pecky** | Penguin | `js/friends/pecky.js` | Ice Cap | `slide` | 3-frame art incl. `pecky2` belly-slide + snow puffs |
| **Tocky** | Turtle | `js/friends/tocky.js` | Universal | `bounce` | Emerald shell bounces |
| **Emberfox** | Volcanic Kit Fox | `js/friends/emberfox.js` | Lava Reef | `bounce` | 3-frame art + glowing ember sparkle trails |

---

<a id="boss-encounters"></a>

## Boss Encounters (Act 1 & Act 2)

Every boss locks the camera into its arena (`BossTrigger`), flashes on hit with authentic hit-flash palettes, shatters into spinning `Debris`, sends Dr. Robotnik fleeing in the bare Egg Mobile, and drops an **Egg Capsule**. Act 2 bosses escalate to **12 HP**, tighter `24f` invulnerability windows, signature Phase 2 hazards (`EggGlacier`'s Blizzard Cryo-Storm &amp; `CryoBeam`; `EggCaldera`'s ash blackout with a live `LightSwitch`), and 3 aggressive phases.

### Act 1 Bosses (8 HP)

<table>
  <tr>
    <th width="50%" align="center">Ice Cap Act 1 — Freezer Machine (<code>eggmobile</code>)</th>
    <th width="50%" align="center">Lava Reef Act 1 — Egg Crucible (<code>egg_crucible</code>)</th>
  </tr>
  <tr>
    <td align="center" valign="middle">
      <img src="docs/images/boss-icecap.png" alt="Ice Cap Act 1 End-Boss Composite" height="175" />
    </td>
    <td align="center" valign="middle">
      <img src="docs/images/boss-lavareef.png" alt="Lava Reef Act 1 Egg Crucible Composite" height="175" />
    </td>
  </tr>
  <tr>
    <td align="center">
      <img src="docs/images/boss-battle-icz.png" alt="Ice Cap Act 1 Boss Arena" width="100%" />
    </td>
    <td align="center">
      <img src="docs/images/boss-battle-lrz.png" alt="Lava Reef Act 1 Egg Crucible Arena" width="100%" />
    </td>
  </tr>
  <tr>
    <td valign="top">
      <p><sub><code>js/bosses/ice-cap.js</code> · 8 HP · 150 BPM B minor</sub></p>
      <ul>
        <li><strong>Telescoping Spiked Platform:</strong> Lowers 40px below the hull — lethal spikes underneath, rideable one-way platform on top.</li>
        <li><strong>Freeze Shots &amp; Dip:</strong> Lobs arcing frost balls that burst into expanding <code>FrostCloud</code>s, then tucks and dives low for counter-hits.</li>
      </ul>
    </td>
    <td valign="top">
      <p><sub><code>js/bosses/lava-reef.js</code> · 8 HP · 152 BPM E minor</sub></p>
      <ul>
        <li><strong>Phase 1 (8–6):</strong> Twin orbiting heat-shields + molten <code>SlagAnvil</code> drops that cool into obsidian stepping stones.</li>
        <li><strong>Phase 2 (5–3) &amp; Phase 3 (2–1):</strong> Rising center <code>MagmaTide</code> + ceiling lava-chain pendulum, then shield-shatter <code>LavaFissure</code> floor jets.</li>
      </ul>
    </td>
  </tr>
</table>

### Act 2 Bosses (12 HP · Hard Mode)

<table>
  <tr>
    <th width="50%" align="center">Ice Cap Act 2 — EggGlacier (<code>egg_glacier</code>)</th>
    <th width="50%" align="center">Lava Reef Act 2 — EggCaldera (<code>egg_caldera</code>)</th>
  </tr>
  <tr>
    <td align="center" valign="middle">
      <img src="docs/images/boss-glacier.png" alt="Ice Cap Act 2 EggGlacier Composite" height="175" />
    </td>
    <td align="center" valign="middle">
      <img src="docs/images/boss-caldera.png" alt="Lava Reef Act 2 EggCaldera Composite" height="175" />
    </td>
  </tr>
  <tr>
    <td align="center">
      <img src="docs/images/boss-battle-glacier.png" alt="Ice Cap Act 2 EggGlacier Phase 2 Blizzard Cryo-Storm Boss Battle" width="100%" />
    </td>
    <td align="center">
      <img src="docs/images/boss-battle-caldera.png" alt="Lava Reef Act 2 EggCaldera Supernova Meltdown Boss Battle" width="100%" />
    </td>
  </tr>
  <tr>
    <td valign="top">
      <p><sub><code>js/bosses/ice-cap.js</code> · 12 HP · 24f flash · 156 BPM C# minor</sub></p>
      <ul>
        <li><strong>Phase 1 (HP 12–9) — Cryo Prism Barrage:</strong> Guarded by 2 orbiting <code>glacier_prism</code> shields; fires aimed 2-bolt <code>GlacierBolt</code> spreads and drops ceiling <code>GlacierSpike</code> icicles.</li>
        <li><strong>Phase 2 (HP 8–5) — Blizzard Cryo-Storm &amp; CryoBeam:</strong> Blasts howling cryo gusts and razor <code>BlizzardShard</code> flurries across the arena while sweeping a floor-skimming <code>CryoBeam</code> laser (no darkness, switches, or ghosts) — use the twin elevated ice ledges to dodge and counter!</li>
        <li><strong>Phase 3 (HP 4–1) — Absolute Zero Overdrive:</strong> Shatters its prisms into debris, ignites <code>glacier_hull_hot</code>, fires 6-way radial frost novas, and executes fast low ramming dives.</li>
      </ul>
    </td>
    <td valign="top">
      <p><sub><code>js/bosses/lava-reef.js</code> · 12 HP · 24f flash · 160 BPM D minor</sub></p>
      <ul>
        <li><strong>Phase 1 (HP 12–9) — Obsidian Mortar &amp; Slam:</strong> Fires arcing cluster <code>MagmaBomb</code> shells (splitting into bouncing <code>CinderBall</code> shrapnel) and ground-slams emitting twin <code>CalderaWave</code> shockwaves.</li>
        <li><strong>Phase 2 (HP 8–5) — Ash Blackout &amp; Inferno Dash:</strong> Triggers volcanic ash blackout (<code>dimLights</code>), alternates lethal left/right lava floor surges around the central <code>LightSwitch</code> island, and charges across leaving <code>CalderaFlame</code> trails.</li>
        <li><strong>Phase 3 (HP 4–1) — Supernova Meltdown:</strong> Cracks armor into incandescent <code>caldera_hull_hot</code>, chaining 3–4 erupting <code>LavaFissure</code> columns with rapid figure-8 dive-slams before final campaign victory.</li>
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

- **Shared Objects (`js/objects/base.js`)**: `Ring`, `LostRing` (32-ring scatter), `Monitor` (Ring, Shield, Speed Shoes, Invincibility, Super, 1-UP), `Spring` (Red &amp; Yellow), `Spikes`, `Checkpoint` (Star Post), `MovingPlatform`, `LightSwitch` (overhead pull-chain beacon), `Ghost` / `Hyudoro` (unhittable darkness phantom), `Debris`, `Explosion`, `Friend` / `Animal` (9 Freed Friends via `js/friends/`), `Capsule` (raised yellow release switch + 10-friend burst), `ChaosEmerald`.
- **Ice Cap Objects (`js/objects/ice-cap.js`)**: `Icicle` (ceiling drop hazard), `IceWall` (high-speed smashable barrier), `IceBlock`.
- **Lava Reef Objects (`js/objects/lava-reef.js`)**: `LavaPool` (animated undulating magma with popping bubbles), `LavaGeyser` (idle → telegraph → erupt → subside column), `CrumbleBlock` (shuddering, shattering, and reforming basalt bridge slabs).

---

<a id="soundtrack"></a>

## Soundtrack (13 Original Genesis FM Tracks + Synthesized SFX)

Zero audio files — every track and sound effect is synthesized in the browser by `js/synth.js`: **YM2612-style 4-operator FM** (8 algorithms, op-1 feedback, dB ADSR, key scaling, vibrato, glide/scoop bends), **SN76489-style PSG squares + 15-bit LFSR noise**, and **8-bit ~11 kHz DAC drums**, all strictly within the Sega Genesis hardware channel budget (≤ 6 FM incl. DAC, 3 PSG, 1 noise).

`js/audio.js` renders tracks offline in the background at **~53× real time** into seamless looping PCM buffers and synthesizes SFX including Act 2 cues (`switch`, `ghost`, `darkness`, `beam`, `icecrash`). Open `soundtest.html` (or `dist/soundtest.html`) to audition all 13 tracks:

| Cue | Track Title | S3&amp;K Style Reference | Tempo | Key | Type |
| :--- | :--- | :--- | :---: | :---: | :---: |
| `title` | **Title** | S3 Title Screen | 150 BPM | D major | Loops |
| `level` | **Ice Cap Zone Act 1** | Ice Cap Act 1 / 2 | 138 BPM *(swung)* | C minor | Loops |
| `boss` | **Ice Cap Act 1 Boss** | Act 2 Boss | 150 BPM | B minor | Loops |
| `icecap2` | **Ice Cap Zone Act 2** | Ice Cap Act 2 *(nocturnal)* | 142 BPM | F minor | Loops |
| `boss2` | **EggGlacier Boss (Act 2)** | Act 2 Cryo Boss *(original)* | 156 BPM | C# minor | Loops |
| `lava` | **Lava Reef Zone Act 1** | Lava Reef Act 1 / 2 | 138 BPM | D minor | Loops |
| `lava_boss` | **Egg Crucible Boss (Act 1)** | Lava Reef Boss *(original)* | 152 BPM | E minor | Loops |
| `lavareef2` | **Lava Reef Zone Act 2** | Lava Reef Act 2 *(haunted cavern)* | 132 BPM | E minor | Loops |
| `lava_boss2` | **EggCaldera Boss (Final)** | Final Boss *(original)* | 160 BPM | D minor | Loops |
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
├── levels/                   # registry.js, ice-cap.js (Acts 1 & 2), lava-reef.js (Acts 1 & 2)
├── sprites/                  # base.js (RLE decoder, shared/switch/ghost sprites), ice-cap.js, lava-reef.js
├── objects/                  # base.js (shared objects, Capsule switch, LightSwitch, Ghost), ice-cap.js, lava-reef.js
├── friends/                  # base.js (G.Friends, G.registerFriend, 5 behaviors) + 9 species modules
├── badniks/                  # base.js (Badnik & S3.Badniks), ice-cap.js, lava-reef.js
├── bosses/                   # base.js (Boss, BossTrigger & S3.Bosses), ice-cap.js, lava-reef.js
├── render.js                 # 320×224 renderer, sky-blue ICZ1, nocturnal ICZ2 blizzard & lighting, LRZ2 darkness/HUD
├── synth.js                  # YM2612 FM + SN76489 PSG + DAC sound-chip engine
├── soundtrack.js             # FM/PSG patches, chord charts, MML melodies (13 tracks)
├── audio.js                  # Web Audio PCM bank & SFX synthesizer
└── game.js                   # 60Hz fixed-timestep loop, 4-act progression, darkness/switch/ghost state machine
```

### Adding a New Zone, Character, or Friend (Built-In `.agents/skills/`)

To add a new zone `<zone-slug>`, create `js/{levels,sprites,objects,badniks,bosses}/<zone-slug>.js`, register via `G.registerLevel`, `G.registerSpriteBuilder`, `G.registerObject`, `G.registerBadnik`, `G.registerBoss`, and `G.extendCharacter`, and append the `<script>` tags to `index.html`, `spritesheet.html`, and the Node tests. To add a new freed friend, drop `js/friends/<slug>.js` calling `G.registerFriend(...)` and wire it after `js/friends/base.js`.

This repository ships five authoring playbooks under `.agents/skills/`:
- **`.agents/skills/sonic-character-creator`** — 16-color Genesis palettes, 4bpp RLE frame encoding, physics overrides, custom abilities, and HUD icons.
- **`.agents/skills/sonic-friend-creator`** — Freed animal friends (`js/friends/`), `G.registerFriend`, zone-aware spawning, 5 movement behaviors (`hop`, `flutter`, `fly`, `bounce`, `slide`), and 9-bit Genesis pixel grids.
- **`.agents/skills/sonic-badnik-creator`** — Badnik state machines, terrain raycasting, dual hitboxes, destruction FX, and spawn syntax.
- **`.agents/skills/sonic-boss-creator`** — Arena camera locking, multipart Egg Mobile assemblies, hit-flash palettes, debris, escape flight, and capsules.
- **`.agents/skills/sonic-zone-creator`** — End-to-end zone/act scaffolding, symmetric module wiring, atmosphere flags, and single-file bundle verification.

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
| `spritesheet.html` | Interactive sprite bank viewer (`?filter=`, `?cols=`, `?scale=`) — 492 sprites |
| `soundtest.html` | Interactive 13-track FM/PSG/DAC soundtrack player |
| `js/core.js` | Shared namespace &amp; math helpers |
| `js/characters/*.js` | `registry.js` (`S3.Characters`, `S3.extendCharacter`), `sonic.js`, `tails.js`, `robotnik.js` |
| `js/terrain.js` | Segment geometry, spatial hash, raycasting, 360° loops &amp; swappers |
| `js/player.js` | Profile-driven player physics, slopes, rolling, spindash, Insta-Shield, Super form |
| `js/levels/*.js` | `registry.js`, `ice-cap.js` (Acts 1 &amp; 2), `lava-reef.js` (Acts 1 &amp; 2) |
| `js/sprites/*.js` | `base.js` (DOM-free on load; RLE decoder, shared/switch/ghost sprites), `ice-cap.js`, `lava-reef.js` |
| `js/objects/*.js` | `base.js` (incl. `Capsule` switch, `LightSwitch` &amp; `Ghost`), `ice-cap.js`, `lava-reef.js` |
| `js/friends/*.js` | `base.js` (`G.Friends`, `G.registerFriend`, `G.pickFriend`, `G.spawnFriend`) + 9 species (`flicky`, `seal`, `pocky`, `ricky`, `picky`, `cucky`, `pecky`, `tocky`, `emberfox`) |
| `js/badniks/*.js` | `base.js`, `ice-cap.js`, `lava-reef.js` |
| `js/bosses/*.js` | `base.js`, `ice-cap.js` (`Eggmobile`, `EggGlacier`), `lava-reef.js` (`EggCrucible`, `EggCaldera`) |
| `js/render.js` | 320×224 renderer, sky-blue ICZ1, nocturnal purple/black ICZ2 blizzard &amp; location lighting, LRZ2 darkness cutouts, HUD |
| `js/synth.js` | YM2612 FM, SN76489 PSG, DAC drums, song compiler &amp; offline renderer |
| `js/soundtrack.js` | Patches, 13 original tracks, and reference BPM/key measurements |
| `js/audio.js` | Web Audio playback, background PCM rendering, SFX synthesis |
| `js/game.js` | Fixed-step simulation loop, 4-act campaign, Lava Reef Act 2 darkness/switch/ghost state machine |
| `tools/build_single.js` | Bundles everything into `dist/sonic-agent-maker.html`, `.zip`, and `dist/soundtest.html` |
| `tools/s3_frames.py` | Re-extracts Sega Genesis S3 frames from `skdisasm` into RLE profile entries |
| `tools/analyze_reference.py` | Measures tempo, key centre, and bass motion of reference tracks |
| `test/*.js` | Headless Node.js test suites (409 total assertions) |

</details>

---

<a id="tests"></a>

## Headless Test Suite (Node ≥ 16, Zero Deps)

Everything except `js/render.js`, `js/audio.js`, and Canvas baking inside `S3.buildSprites()` is 100% DOM-free, allowing the full 4-act campaign simulation, loop physics, darkness/ghost logic, and FM audio synthesizer to run headlessly in Node:

```bash
node test/game_test.js && node test/loop_test.js && node test/music_test.js
```

| Suite | Assertions | Coverage |
| :--- | :---: | :--- |
| `test/game_test.js` | **260** | Full 4-level campaign (`Ice Cap Act 1 → Act 2 → Lava Reef Act 1 → Act 2 → end`), classic sky-blue ICZ1 (`!night`, `!darkMechanic`), redesigned nocturnal alpine-to-cathedral ICZ2 (`night`, `blizzard`, `!darkMechanic`, `caveMouthX >= 3500`, outdoor `loop1`, 0 switches/ghosts), exclusive LRZ2 Sandopolis darkness decay, `LightSwitch` pull &amp; ghost banishment, strict proof that jumping/rolling Sonic cannot hit `Ghost`s, Super Sonic glow, all 4 bosses (8-HP Act 1 + 12-HP 3-phase `EggGlacier` &amp; `EggCaldera`), spin-dash/rolling ring collection across all 4 acts &amp; loops, Egg Capsule yellow switch landing/depression &amp; 10-friend burst, `js/friends/` 9-species registry/behaviors/zone-filtering/extensibility, and 492 sprites &amp; per-zone registries |
| `test/loop_test.js` | **52** | Bidirectional 360° loop traversal across all 4 campaign levels (`loop1`, `loop2`), `2–14 px/f` entry-speed sweeps, layer A/B swappers, non-sticking guarantees, 6000-frame smoke run |
| `test/music_test.js` | **97** | Cue resolution across all 13 tracks, Genesis channel budget compliance, BPM &amp; Krumhansl key verification, loop-seam continuity, determinism, render speed, and all Act 1 &amp; Act 2 SFX cues |

---

> [!NOTE]
> **Artwork & Audio Attribution.** Sonic, Super Sonic, Tails, Dr. Robotnik (head, Egg Mobile, ICZ Act 1 end-boss machine), Death Egg, Egg Capsule, Monitors, Penguinator, Star Pointer, Chaos Emeralds, Flicky, and Rocky (Seal) use authentic Sega Genesis *Sonic 3* frames and palettes decoded from the community *Sonic 3 &amp; Knuckles* disassembly (`js/characters/*.js`, `js/sprites/base.js`, `js/sprites/ice-cap.js`, `js/friends/flicky.js`, `js/friends/seal.js`). Lava Reef Zone tiles/badniks/bosses, Ice Cap Act 2 `EggGlacier`, pull switches, Sandopolis-style Hyudoro Ghosts, and Freed Friends Pocky, Ricky, Picky, Cucky, Pecky, Tocky, and Emberfox are original 9-bit procedural pixel art. All 13 music tracks (`js/synth.js`, `js/soundtrack.js`) are original Genesis-style FM compositions inspired by the S3&amp;K soundtrack (no SEGA melodies reproduced).
>
> Personal fan project; Sonic, Tails, Dr. Robotnik, and all related Sega Genesis artwork are © SEGA.
