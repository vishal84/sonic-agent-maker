---
trigger: model_decision
description: "Use when editing YM2612/PSG synthesis, soundtrack songs, jingles, or Web Audio SFX in js/synth.js, js/soundtrack.js, js/audio.js, or soundtest.html."
---

# 16-Bit Audio & Soundtrack Rules

- **Original Compositions Only**: Write original tracks in the style of *Sonic 3 & Knuckles*; never reproduce copyrighted SEGA melodies.
- **DOM-Free Synth Core**: `js/synth.js` and `js/soundtrack.js` must remain 100% DOM-free so they render and test headlessly in Node. Only `js/audio.js` interacts with the Web Audio API.
- **Genesis Hardware Channel Budget**: Every compiled song must stay within `<= 6` FM channels (including DAC), `<= 3` PSG square tone channels, and `<= 1` PSG noise channel.
- **Song Structure & Metadata**:
  - Define `ref: { bpm, key }` on every zone/boss track; tempo must stay within `±2%` of `ref.bpm` and duration-weighted pitch classes must match `ref.key` (Krumhansl-Schmuckler).
  - MML melodies must fill their section length exactly (`Synth.compile` rejects mismatched lengths).
  - Mark looping tracks with `|:` in `form` so tail folding produces a seamless loop.
- **Cue & SFX Wiring**: Every `music:<cue>` cue referenced in gameplay must exist in `Soundtrack.songs`, and every `game.sfx('<name>')` call must have a matching `case` in `js/audio.js`.
- **Verification**: Run `node test/music_test.js` after any synth, soundtrack, or SFX change.
