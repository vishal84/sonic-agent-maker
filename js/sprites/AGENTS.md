# Sprite Bank Guidelines (`js/sprites/`)

- **DOM-Free on Load**: Top-level module execution must not touch `document` or `Canvas`. Only `G.buildSprites()` and `G.drawText()` may allocate offscreen canvases. `js/maker/sprites.js` (`G.MakerSprites.compileBlueprintSprites`) follows the same rule.
- **Genesis VDP Palette Standard**: 16 entries per palette line (`index 0` is `null`/transparent). Quantize RGB channels to 9-bit Genesis levels (`00 24 48 6D 91 B6 DA FF`; `G.quantizeGenesisHex` enforces this for custom themes).
- **Sprite Registration**:
  - Use `G.registerSpriteBuilder(fn)` in `js/sprites/<zone-slug>.js` for procedural `Pix` sprites and zone objects/badniks/bosses.
  - Use 4bpp RLE `[width, height, anchorX, anchorY, rleString, paletteKey?]` for decoded character/object/boss frames.
  - Shared authentic S3&K objects live in `S3_OBJ_SPRITES` (`js/sprites/base.js`) across palette table `pals` (`0` Sonic/shared, `1` `PAL_OBJ_1`, `2` `PAL_EMERALDS`, `3` `PAL_SPRING_YELLOW`, `4` `PAL_SHIELD_BUBBLE`, `5` `PAL_SHIELD_THUNDER`, `6` `PAL_SHIELD_FLAME`, `7` `PAL_STARPOST_WHITE`, `8` `PAL_STARPOST_RED`, `9` `PAL_STARPOST_BLUE`) — covering monitors, emeralds, springs (`spring_red_*`, `spring_yellow_*`), elemental shields (`shield_bubble_*`, `shield_thunder_*`, `shield_flame_*`), Star Posts & bonus stage halos (`checkpoint_off`, `checkpoint_on`, `checkpoint_headless`, `checkpoint_ball`, `starpost_star_{white,red,blue}0`–`2`), and enemy/boss explosions (`explosion0`–`4`, `boss_explosion0`–`5`).
  - Attach zone-specific Robotnik palettes, frames, and `flashVariants` via `G.extendCharacter('robotnik', patch)` instead of editing `js/characters/robotnik.js`.
- **Blit Flip & Rotation**: `G.blit` draws pre-flipped canvases (`s.flip`) instead of negative canvas scale, so angled blits rotate by `-angle` regardless of `flip`; keep slope-rotated frames flat (e.g. `sonic_board0`).
- **Visual Inspection**: Preview frames in the browser with `spritesheet.html?filter=<regex>&cols=6&scale=3`. For extracting authentic S3 mapping/DPLC frames via `tools/s3_frames.py`, use the `sonic-character-creator` skill.
