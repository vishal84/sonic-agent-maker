// sprites/lava-reef.js — Lava Reef Zone 9-bit Sega Genesis procedural sprites.
// Registers all Lava Reef object sprites (CrumbleBlock, LavaGeyser vent, LavaPool bubbles),
// badnik sprites (Magmaworm, Pyrexon, Cindermister), and Egg Crucible end-boss sprites via
// G.registerSpriteBuilder. DOM-free on load (only G.buildSprites() touches Canvas).
(function (G) {
  'use strict';

  const regSprite = G.registerSpriteBuilder || ((fn) => {
    (G.SpriteBuilders = G.SpriteBuilders || []).push(fn);
  });

  regSprite(function buildLavaReefSprites(G) {
    if (!G.Pix || !G.addSprite) return;
    const Pix = G.Pix;
    const add = G.addSprite;

    // =========================================================================
    // 1. Lava Reef Objects (CrumbleBlock, LavaGeyser vent, LavaPool bubbles)
    // =========================================================================
    (function buildLavaObjectSprites() {
      const K = '#000000', D = '#241424', M = '#482436', L = '#6D485A';
      const R = '#B62400', O = '#FF6D18', Y = '#FFDA24', W = '#FFFFB6';

      function makeCrumbleTile(hot) {
        const p = new Pix(16, 16);
        p.rect(1, 1, 14, 14, M);
        // top bevel highlight & bottom shadow
        p.rect(1, 1, 14, 2, L);
        p.rect(1, 13, 14, 2, D);
        // chiseled basalt block facets
        p.rect(1, 7, 14, 1, D);
        p.rect(8, 2, 1, 5, D);
        p.rect(4, 8, 1, 5, D);
        p.rect(12, 8, 1, 5, D);
        // fracture lines with molten glow
        const c1 = hot ? O : R, c2 = hot ? Y : O;
        p.set(3, 3, c1); p.set(4, 4, c2); p.set(5, 5, c1); p.set(5, 6, c1);
        p.set(11, 3, c1); p.set(10, 4, c1); p.set(10, 5, c2);
        p.set(7, 9, c1); p.set(8, 10, c2); p.set(9, 11, c1); p.set(6, 11, c1);
        if (hot) {
          p.set(4, 4, W); p.set(8, 10, W); p.set(10, 5, Y);
          p.rect(1, 1, 14, 1, O);
        }
        return p.outline(K);
      }

      function makeLavaVent(hot) {
        const p = new Pix(28, 12);
        // sloped volcanic stone nozzle
        p.poly([[2, 11], [6, 3], [22, 3], [26, 11]], M);
        p.poly([[3, 11], [7, 4], [12, 4], [9, 11]], L);
        p.poly([[19, 4], [21, 4], [25, 11], [21, 11]], D);
        // glowing inner throat
        p.rect(8, 2, 12, 3, hot ? O : R);
        p.rect(10, 2, 8, 2, hot ? Y : O);
        if (hot) p.rect(12, 2, 4, 1, W);
        // base rivets / basalt lip
        p.rect(2, 10, 24, 2, D);
        return p.outline(K);
      }

      function makeLavaBubble(big) {
        const p = new Pix(big ? 10 : 8, 8);
        if (big) {
          p.ellipse(5, 5, 4, 3, O);
          p.ellipse(5, 4.5, 2.5, 1.8, Y);
          p.set(3, 3, W);
        } else {
          p.ellipse(4, 5, 2.6, 2, O);
          p.set(3, 4, Y);
          p.set(4, 4, W);
        }
        return p.outline(R);
      }

      add('crumble_tile', makeCrumbleTile(false), 0, 0);
      add('crumble_tile_hot', makeCrumbleTile(true), 0, 0);
      add('lava_vent', makeLavaVent(false), 14, 12);
      add('lava_vent_hot', makeLavaVent(true), 14, 12);
      add('lava_bubble0', makeLavaBubble(false), 4, 6);
      add('lava_bubble1', makeLavaBubble(true), 5, 6);
    })();

    // =========================================================================
    // 2. Lava Reef Badniks (Magmaworm, Pyrexon, Cindermister)
    // =========================================================================
    (function buildLavaReefBadnikSprites() {
      // Strict 9-bit Genesis RGB palette (levels: 00 24 48 6D 91 B6 DA FF)
      const C = {
        K: '#000000',
        OB0: '#242448', OB1: '#48486D', OB2: '#6D6D91', OB3: '#9191B6', OB4: '#240024',
        CR0: '#6D0000', CR1: '#B62400', CR2: '#DA2424', CR3: '#FF4824',
        OR0: '#B64800', OR1: '#DA6D00', OR2: '#FF6D24', OR3: '#FFB624',
        GD0: '#DA9100', GD1: '#FFDA24',
        WH0: '#FFFF91', WH1: '#FFFFFF',
        CP0: '#482400', CP1: '#914824', CP2: '#B66D24', CP3: '#DA9148', CP4: '#FFB66D',
        AS0: '#482424', AS1: '#6D4848', AS2: '#916D6D', AS3: '#B69191',
      };

      // --- Magmaworm sprites ---
      function magmawormHead(open) {
        const p = new Pix(24, 24);
        // Swept-back volcanic horns (metallic bronze with glowing tips)
        p.poly([[12, 7], [20, 2], [22, 4], [16, 10]], C.CP2);
        p.line(13, 7, 20, 3, 1.4, C.CP4);
        p.set(20, 3, C.GD1); p.set(21, 3, C.WH0);
        p.poly([[15, 11], [22, 9], [21, 12], [16, 14]], C.CP1);
        p.line(16, 11, 21, 10, 1.1, C.CP3);

        // Flame crest flare behind helmet
        if (open) {
          p.tri(16, 7, 22, 6, 19, 11, C.OR2);
          p.tri(17, 13, 22, 15, 17, 17, C.OR3);
        }

        // Armored crimson skull dome (facing left)
        p.ellipse(11, 11, 7.5, 6.5, C.CR2);
        p.ellipse(12, 13, 6.2, 4.5, C.CR1);
        p.ellipse(10, 8, 5.5, 3.0, C.CR3);
        // Gunmetal brow & cheek armor plate
        p.poly([[4, 9], [10, 6], [16, 8], [15, 12], [6, 12]], C.OB1);
        p.line(6, 8, 14, 7, 1.3, C.OB2);
        p.line(8, 7, 12, 7, 1.0, C.OB3);
        p.rect(13, 11, 4, 4, C.OB0);
        p.set(14, 12, C.OB2);

        // Fierce glowing volcanic eye
        p.rect(6, 9, 4, 3, C.OR2);
        p.rect(7, 9, 2, 2, C.GD1);
        p.set(7, 9, C.WH1);

        // Upper snout & fangs
        p.rect(2, 11, 6, 3, C.CR2);
        p.rect(3, 11, 4, 1, C.CR3);
        p.set(3, 14, C.WH1);
        p.set(6, 14, C.OB3);

        // Hinged lower jaw (open reveals molten white-hot maw)
        if (open) {
          p.ellipse(7, 16, 4.2, 3.0, C.OR2);
          p.ellipse(7, 16, 2.6, 1.8, C.GD1);
          p.set(7, 16, C.WH1);
          p.poly([[3, 18], [12, 17], [15, 20], [5, 21]], C.OB1);
          p.line(4, 19, 13, 19, 1.1, C.CR1);
          p.set(4, 17, C.WH1);
          p.set(8, 17, C.OB3);
        } else {
          p.poly([[3, 14], [13, 14], [14, 18], [5, 18]], C.CR1);
          p.line(4, 15, 12, 15, 1.0, C.OR3);
          p.line(5, 17, 13, 17, 1.1, C.OB0);
          p.set(4, 14, C.WH1);
        }
        return p.outline(C.K);
      }

      function magmawormBody(frame) {
        const p = new Pix(16, 16);
        // Flame wisps
        if (frame === 0) {
          p.tri(8, 2, 12, 5, 10, 8, C.OR2);
          p.tri(3, 5, 6, 3, 7, 7, C.OR3);
        } else {
          p.tri(4, 2, 8, 5, 6, 8, C.OR2);
          p.tri(10, 3, 14, 5, 11, 8, C.OR3);
        }
        p.ball(8, 9, frame === 0 ? 5.2 : 5.6, C.OR2, C.CR1, C.GD1);
        p.circle(7.5, 8.5, frame === 0 ? 2.6 : 3.0, C.GD1);
        p.circle(7, 8, 1.4, C.WH0);
        p.set(7, 8, C.WH1);
        // Dark volcanic crust fleck on bottom-right
        p.set(11, 11, C.CR0); p.set(10, 12, C.CR0);
        return p.outline(C.K);
      }

      function magmawormEmber() {
        const p = new Pix(10, 10);
        p.tri(5, 1, 8, 5, 2, 5, C.OR2);
        p.circle(5, 6, 2.8, C.OR2);
        p.circle(5, 5.8, 1.8, C.GD1);
        p.set(5, 5, C.WH1); p.set(5, 6, C.WH0);
        return p.outline(C.K);
      }

      function magmawormRipple(frame) {
        const p = new Pix(28, 12);
        if (frame === 0) {
          p.ellipse(14, 9, 11, 2.4, C.CR2);
          p.ellipse(14, 8.8, 8, 1.6, C.OR2);
          p.ellipse(14, 8.6, 4.5, 1.0, C.GD1);
          p.ball(8, 6.5, 2.2, C.OR2, C.CR1, C.WH0);
          p.ball(20, 7, 1.8, C.OR3, C.OR1, C.WH1);
        } else {
          p.ellipse(14, 9.2, 12.5, 2.2, C.CR1);
          p.ellipse(14, 8.8, 9.5, 1.8, C.OR2);
          p.ball(14, 6.5, 3.6, C.OR3, C.CR2, C.WH0);
          p.circle(13.5, 5.5, 1.6, C.WH1);
          p.set(7, 4, C.GD1); p.set(21, 3, C.OR3);
        }
        return p.outline(C.K);
      }

      add('magmaworm_head0', magmawormHead(false), 12, 12);
      add('magmaworm_head1', magmawormHead(true), 12, 12);
      add('magmaworm_body0', magmawormBody(0), 8, 8);
      add('magmaworm_body1', magmawormBody(1), 8, 8);
      add('magmaworm_ember', magmawormEmber(), 5, 5);
      add('magmaworm_ripple0', magmawormRipple(0), 14, 10);
      add('magmaworm_ripple1', magmawormRipple(1), 14, 10);

      // --- Pyrexon sprites ---
      function pyrexonBase() {
        const p = new Pix(28, 18);
        // Basalt volcanic footing trapezoid (flush with bottom outline at y=17)
        p.poly([[2, 17], [5, 9], [23, 9], [26, 17]], C.OB1);
        p.poly([[3, 17], [6, 13], [22, 13], [25, 17]], C.OB0);
        p.line(6, 10, 22, 10, 1.2, C.OB2);
        // Side molten exhaust slits
        p.rect(5, 13, 3, 2, C.OR2); p.set(6, 13, C.GD1);
        p.rect(20, 13, 3, 2, C.OR2); p.set(21, 13, C.GD1);
        // Heavy forged bronze/copper armored collar
        p.rect(5, 5, 18, 6, C.CP2);
        p.rect(6, 5, 16, 2, C.CP3);
        p.rect(8, 5, 10, 1, C.CP4);
        p.rect(5, 10, 18, 1, C.CP0);
        // Rivets
        p.set(7, 8, C.CP0); p.set(14, 8, C.CP0); p.set(20, 8, C.CP0);
        // Glowing magma neck socket on top
        p.ellipse(14, 5, 5.2, 2.0, C.OR1);
        p.ellipse(14, 5, 3.2, 1.2, C.GD1);
        return p.outline(C.K);
      }

      function pyrexonNeck() {
        const p = new Pix(14, 14);
        p.ball(7, 7, 5.4, C.CR2, C.CR0, C.CR3);
        // Diagonal bronze armor ring
        p.line(3, 5, 10, 10, 2.0, C.CP2);
        p.line(3, 4, 10, 9, 1.0, C.CP4);
        // Molten core glint
        p.circle(5.5, 6, 1.4, C.GD1);
        p.set(5, 5, C.WH0);
        return p.outline(C.K);
      }

      function pyrexonHead(charging) {
        const h = charging ? 24 : 22;
        const p = new Pix(26, h);
        const oy = charging ? 1 : 0;

        // Dorsal gunmetal crest spikes (3 jagged volcanic fins)
        p.tri(12, 5 + oy, 16, 1 + oy, 18, 7 + oy, C.OB1);
        p.tri(16, 7 + oy, 22, 3 + oy, 22, 9 + oy, C.OB1);
        p.tri(18, 10 + oy, 24, 9 + oy, 22, 14 + oy, C.OB0);
        p.line(13, 5 + oy, 16, 2 + oy, 1.0, C.OB3);
        p.line(17, 7 + oy, 21, 4 + oy, 1.0, C.OB2);
        if (charging) {
          // Superheated crest vents
          p.set(16, 5 + oy, C.OR3); p.set(19, 7 + oy, C.GD1);
        }

        // Main draconic crimson & bronze armored skull (facing left)
        p.poly([[3, 9 + oy], [8, 5 + oy], [18, 5 + oy], [21, 10 + oy], [18, 14 + oy], [3, 13 + oy]], C.CR2);
        p.poly([[8, 5 + oy], [17, 5 + oy], [16, 8 + oy], [7, 8 + oy]], C.CR3);
        // Armored snout tip & nostril
        p.rect(2, 9 + oy, 6, 4, C.CR2);
        p.rect(3, 9 + oy, 4, 1, C.OR3);
        p.set(4, 10 + oy, C.CR0);
        // Bronze cheek guard & jaw hinge
        p.poly([[12, 9 + oy], [19, 8 + oy], [20, 14 + oy], [13, 14 + oy]], C.CP2);
        p.line(13, 9 + oy, 18, 9 + oy, 1.2, C.CP4);
        p.set(17, 12 + oy, C.CP0);

        // Eye beneath heavy brow
        p.rect(8, 8 + oy, 4, 3, charging ? C.GD1 : C.OR2);
        p.rect(9, 8 + oy, 2, 2, charging ? C.WH1 : C.GD1);
        p.set(9, 8 + oy, C.WH1);

        // Upper fangs
        p.set(4, 13 + oy, C.WH1);
        p.set(7, 13 + oy, C.OB3);
        p.set(10, 13 + oy, C.WH1);

        if (charging) {
          // Blazing white-hot incandescent charge orb inside wide-open jaws!
          p.circle(7, 16 + oy, 4.2, C.OR2);
          p.circle(7, 16 + oy, 2.9, C.GD1);
          p.circle(6.5, 16 + oy, 1.7, C.WH1);
          // Wide-open lower jaw swung downward
          p.poly([[4, 19 + oy], [14, 17 + oy], [19, 15 + oy], [17, 20 + oy], [6, 22 + oy]], C.CR1);
          p.line(6, 20 + oy, 15, 18 + oy, 1.2, C.CP3);
          p.set(5, 19 + oy, C.WH1);
          p.set(9, 19 + oy, C.OB3);
        } else {
          // Closed armored lower jaw
          p.poly([[4, 14], [17, 14], [18, 18], [6, 18]], C.CR1);
          p.line(5, 17, 16, 17, 1.2, C.CR0);
          p.line(12, 15, 16, 15, 1.0, C.CP3);
          p.set(5, 14, C.WH1);
          p.set(9, 14, C.OB3);
        }
        return p.outline(C.K);
      }

      function cinderBall(frame) {
        const p = new Pix(14, 14);
        if (frame === 0) {
          p.tri(8, 3, 13, 5, 9, 8, C.CR3);
          p.tri(9, 8, 13, 10, 7, 11, C.OR2);
          p.ball(6.5, 7, 4.6, C.OR2, C.CR1, C.GD1);
          p.circle(6, 6.5, 2.3, C.GD1);
          p.circle(5.5, 6, 1.2, C.WH1);
        } else {
          p.tri(8, 2, 12, 3, 9, 7, C.OR3);
          p.tri(9, 7, 13, 9, 8, 12, C.CR3);
          p.ball(6.5, 7, 4.8, C.OR3, C.CR2, C.WH0);
          p.circle(6, 6.8, 2.6, C.WH0);
          p.set(5, 6, C.WH1); p.set(6, 6, C.WH1);
        }
        return p.outline(C.K);
      }

      add('pyrexon_base', pyrexonBase(), 14, 18);
      add('pyrexon_neck', pyrexonNeck(), 7, 7);
      add('pyrexon_head', pyrexonHead(false), 13, 11);
      add('pyrexon_head_charge', pyrexonHead(true), 13, 12);
      add('cinder_ball0', cinderBall(0), 7, 7);
      add('cinder_ball1', cinderBall(1), 7, 7);

      // --- Cindermister sprites ---
      function cindermisterPod(mode) {
        // mode: 'idle', 'charge0', 'charge1', 'vent'
        const p = new Pix(28, 24);

        // Pressurized copper dome (drawn first so obsidian base skirt wraps cleanly over bottom)
        p.ellipse(14, 15, 10.5, 7.4, C.CP2);
        p.ellipse(15, 17, 9.0, 4.8, C.CP1);
        p.ellipse(12, 11, 6.5, 3.6, C.CP3);
        p.ellipse(11, 10, 3.5, 1.6, C.CP4);

        // Obsidian reinforcement ribs
        p.rect(12, 8, 4, 11, C.OB1);
        p.rect(13, 8, 1, 11, C.OB2);
        p.rect(15, 8, 1, 11, C.OB0);

        // Obsidian riveted base skirt anchored flush on floor (bottom outline at y=23)
        p.poly([[2, 23], [4, 18], [24, 18], [26, 23]], C.OB1);
        p.rect(3, 20, 22, 3, C.OB0);
        p.line(5, 18, 23, 18, 1.0, C.OB2);
        p.set(6, 21, C.OB3); p.set(14, 21, C.OB3); p.set(21, 21, C.OB3);

        // Central sensor optic slit
        const eyeOuter = mode === 'idle' ? C.CR1 : C.OR2;
        const eyeInner = mode === 'idle' ? C.CR3 : (mode === 'charge1' || mode === 'vent' ? C.WH1 : C.GD1);
        p.rect(11, 13, 6, 3, C.OB4);
        p.rect(12, 14, 4, 1, eyeOuter);
        p.rect(13, 14, 2, 1, eyeInner);

        // Side pressure vent slits (glow molten orange-gold when pressurizing/venting)
        const slitCol = mode === 'idle' ? C.OB4
          : mode === 'charge0' ? C.OR2
          : mode === 'charge1' ? C.GD1
          : C.OR3;
        const slitCore = mode === 'idle' ? C.CR0
          : mode === 'charge0' ? C.GD1
          : mode === 'charge1' ? C.WH1
          : C.WH0;
        // Left vent slit
        p.rect(5, 11, 4, 4, C.OB0);
        p.rect(6, 12, 2, 2, slitCol);
        p.set(6, 12, slitCore);
        // Right vent slit
        p.rect(19, 11, 4, 4, C.OB0);
        p.rect(20, 12, 2, 2, slitCol);
        p.set(21, 12, slitCore);

        // Top chimney nozzle ring
        const capY = mode === 'charge1' ? 4 : 5;
        p.rect(8, capY, 12, 4, C.OB1);
        p.rect(9, capY, 10, 1, C.OB3);
        p.rect(9, capY + 3, 10, 1, C.OB0);

        if (mode === 'idle') {
          p.rect(10, capY + 1, 8, 2, C.OB4);
        } else if (mode === 'charge0') {
          p.rect(10, capY + 1, 8, 2, C.OR2);
          p.rect(12, capY + 1, 4, 1, C.GD1);
        } else if (mode === 'charge1') {
          p.rect(10, capY + 1, 8, 2, C.GD1);
          p.rect(11, capY, 6, 2, C.WH0);
          p.set(13, capY - 1, C.GD1); p.set(15, capY - 2, C.OR3);
        } else {
          // 'vent': blazing molten eruption jet from top nozzle
          p.poly([[9, capY + 2], [11, 1], [17, 1], [19, capY + 2]], C.OR2);
          p.poly([[11, capY + 2], [12, 1], [16, 1], [17, capY + 2]], C.GD1);
          p.rect(13, 1, 2, capY + 1, C.WH1);
        }
        return p.outline(C.K);
      }

      function cinderCloud(frame) {
        const p = new Pix(26, 20);
        if (frame === 0) {
          // Hot glowing lower core puff
          p.circle(9, 11, 5.5, C.AS1);
          p.circle(17, 11, 5.2, C.AS0);
          p.circle(13, 8, 6.0, C.AS1);
          p.ellipse(13, 13, 8.5, 4.2, C.OR2);
          p.ellipse(13, 12, 6.0, 2.8, C.OR3);
          p.ellipse(13, 11, 3.6, 1.8, C.GD1);
          p.set(12, 11, C.WH1); p.set(14, 10, C.WH0);
          p.set(8, 8, C.OR3); p.set(18, 9, C.GD1);
        } else if (frame === 1) {
          // Swirling mid volcanic ash + ember veins
          p.circle(8, 10, 5.8, C.AS0);
          p.circle(18, 9, 5.5, C.AS1);
          p.circle(13, 12, 5.6, C.AS1);
          p.circle(13, 7, 5.0, C.AS2);
          p.line(8, 12, 15, 9, 2.0, C.CR3);
          p.line(10, 11, 16, 9, 1.1, C.OR3);
          p.set(9, 9, C.GD1); p.set(17, 11, C.OR2); p.set(14, 7, C.WH0);
        } else {
          // Broad dispersing upper ash cloud with fading embers
          p.circle(7, 11, 5.0, C.AS1);
          p.circle(19, 10, 5.0, C.AS1);
          p.circle(13, 8, 6.2, C.AS2);
          p.circle(12, 7, 4.0, C.AS3);
          p.circle(14, 13, 4.5, C.AS0);
          p.set(9, 11, C.CR2); p.set(17, 9, C.OR3); p.set(13, 12, C.CR3);
        }
        return p.outline(C.K);
      }

      add('cindermister_idle', cindermisterPod('idle'), 14, 24);
      add('cindermister_charge0', cindermisterPod('charge0'), 14, 24);
      add('cindermister_charge1', cindermisterPod('charge1'), 14, 24);
      add('cindermister_vent', cindermisterPod('vent'), 14, 24);
      add('cinder_cloud0', cinderCloud(0), 13, 10);
      add('cinder_cloud1', cinderCloud(1), 13, 10);
      add('cinder_cloud2', cinderCloud(2), 13, 10);
    })();

    // =========================================================================
    // 3. Egg Crucible End-Boss & Arena Hazard Sprites
    // =========================================================================
    (function buildEggCrucibleSprites() {
      // Authentic 9-bit Genesis palette (channel steps: 00 24 48 6C 90 B4 D8 FC)
      const C = {
        K: '#000000',
        D0: '#242424', D1: '#48486C', D2: '#6C6C90', D3: '#9090B4', D4: '#D8D8FC',
        B0: '#482400', B1: '#904800', B2: '#D89000', B3: '#FCB400',
        M0: '#900000', M1: '#D82400', M2: '#FC6C00', M3: '#FCB400', M4: '#FCFC48', M5: '#FCFCFC',
        O0: '#240048', O1: '#48246C', O2: '#6C4890', O3: '#B46CD8', O4: '#D8B4FC',
      };

      // Crisp white/silver Genesis Pal_Flash variant for vulnerable boss parts
      function makeFlash(src) {
        const p = src.clone();
        p.tint((col) => {
          if (col === C.K) return '#242448';
          if (col === C.D0 || col === C.B0 || col === C.O0 || col === C.M0) return '#9090B4';
          if (col === C.D1 || col === C.B1 || col === C.O1 || col === C.M1) return '#D8D8FC';
          return '#FCFCFC';
        });
        return p;
      }

      function addWithFlash(name, pix, ax, ay) {
        add(name, pix, ax, ay);
        add(name + '_flash', makeFlash(pix), ax, ay);
      }

      // 1. Armored volcanic Crucible furnace hull (64x46, anchor 32, 12 so top meets eggmobile_cockpit)
      function buildHull(hot) {
        const p = new Pix(64, 46);
        // Top collar mount beneath Egg Mobile cockpit
        p.rect(8, 1, 48, 5, C.D1);
        p.rect(10, 1, 44, 2, C.D3);
        p.rect(12, 5, 40, 2, C.B1);
        // Heavy trapezoidal armored furnace belly
        p.poly([[4, 6], [60, 6], [56, 30], [44, 41], [20, 41], [8, 30]], C.D1);
        // Upper beveled steel plate & highlight
        p.poly([[6, 7], [58, 7], [55, 16], [9, 16]], C.D2);
        p.rect(8, 7, 48, 2, C.D3);
        p.rect(10, 8, 22, 1, C.D4);
        // Lower shadow armor plating
        p.poly([[9, 28], [55, 28], [44, 40], [20, 40]], C.D0);
        p.rect(18, 37, 28, 3, C.B0);
        p.rect(20, 38, 24, 1, C.B2);
        // Forged bronze vertical reinforcement bands + gold rivets
        for (const rx of [12, 48]) {
          p.rect(rx, 6, 4, 31, C.B1);
          p.rect(rx + 1, 6, 1, 30, C.B2);
          for (const ry of [9, 17, 25, 33]) {
            p.set(rx + 1, ry, C.B3);
            p.set(rx + 2, ry, C.B0);
          }
        }
        // Side magma vent louvers
        for (const vx of [6, 54]) {
          p.rect(vx, 17, 4, 10, C.D0);
          p.rect(vx + 1, 18, 2, 2, hot ? C.M4 : C.M2);
          p.rect(vx + 1, 21, 2, 2, hot ? C.M5 : C.M3);
          p.rect(vx + 1, 24, 2, 2, hot ? C.M4 : C.M1);
        }
        // Central glowing magma furnace core grate
        p.rect(20, 14, 24, 20, C.K);
        p.rect(21, 15, 22, 18, hot ? C.M2 : C.M0);
        p.rect(22, 16, 20, 16, hot ? C.M3 : C.M1);
        p.ellipse(32, 24, 9, 7, hot ? C.M4 : C.M2);
        p.ellipse(32, 23, 6, 4.5, hot ? C.M5 : C.M3);
        if (hot) p.ellipse(32, 23, 3.5, 2.5, C.M5);
        else p.ellipse(32, 22, 3, 2, C.M4);
        // Heavy iron furnace bars across the molten viewport
        for (const bx of [24, 29, 34, 39]) {
          p.rect(bx, 15, 2, 18, C.D0);
          p.rect(bx, 15, 1, 18, C.D2);
        }
        p.rect(21, 23, 22, 2, C.D0);
        p.rect(21, 23, 22, 1, C.D2);
        // Warning chevron trim under collar
        for (let x = 18; x < 46; x += 6) {
          p.rect(x, 10, 3, 2, C.B3);
          p.rect(x + 3, 10, 3, 2, C.D0);
        }
        return p.outline(C.K);
      }

      const hull = buildHull(false);
      const hullHot = buildHull(true);
      addWithFlash('crucible_hull', hull, 32, 12);
      addWithFlash('crucible_hull_hot', hullHot, 32, 12);

      // 2. Split left & right armor plates for defeated & Debris dispersion
      function buildHullHalf(left) {
        const p = new Pix(32, 36);
        const sx = left ? 0 : 32;
        for (let y = 0; y < 36; y++) {
          for (let x = 0; x < 32; x++) {
            const col = hull.get(sx + x, y + 4);
            if (col) p.set(x, y, col);
          }
        }
        // Jagged fracture seam along the split edge
        const seamX = left ? 30 : 1;
        for (let y = 2; y < 34; y += 3) {
          p.set(seamX, y, C.M3);
          p.set(seamX + (left ? -1 : 1), y + 1, C.K);
        }
        return p;
      }
      addWithFlash('crucible_hull_l', buildHullHalf(true), 16, 18);
      addWithFlash('crucible_hull_r', buildHullHalf(false), 16, 18);

      // 3. Bottom slag-ladle / forge hammer (28x18, anchor 14, 4)
      function buildLadle(glow) {
        const p = new Pix(28, 18);
        // Hydraulic piston neck
        p.rect(10, 1, 8, 5, C.D2);
        p.rect(11, 1, 2, 5, C.D4);
        p.rect(16, 1, 2, 5, C.D0);
        // Heavy cast-iron cauldron ladle
        p.poly([[3, 5], [25, 5], [22, 15], [6, 15]], C.D1);
        p.rect(4, 5, 20, 3, C.D3);
        p.rect(6, 13, 16, 3, C.D0);
        // Molten slag brimming inside the ladle mouth
        p.rect(6, 7, 16, 4, glow ? C.M4 : C.M1);
        p.rect(8, 8, 12, 2, glow ? C.M5 : C.M3);
        if (glow) {
          p.rect(11, 10, 6, 4, C.M4);
          p.rect(12, 11, 4, 2, C.M5);
        }
        // Bronze rim studs
        p.set(5, 9, C.B3); p.set(22, 9, C.B3);
        return p.outline(C.K);
      }
      addWithFlash('crucible_ladle', buildLadle(false), 14, 4);
      addWithFlash('crucible_ladle_glow', buildLadle(true), 14, 4);

      // 4. Side magma exhaust thruster / vent nozzle (14x14, anchor 7, 7)
      function buildVent() {
        const p = new Pix(14, 14);
        p.rect(3, 3, 9, 8, C.D1);
        p.rect(4, 3, 7, 2, C.D3);
        p.rect(2, 4, 3, 6, C.B1);
        p.rect(2, 5, 2, 4, C.M2);
        p.rect(1, 6, 2, 2, C.M4);
        p.rect(9, 4, 2, 6, C.D0);
        return p.outline(C.K);
      }
      addWithFlash('crucible_vent', buildVent(), 7, 7);

      // 5. Orbiting obsidian heat-shield orbs (16x16, anchor 8, 8)
      function buildShield(frame) {
        const p = new Pix(16, 16);
        // Faceted hexagonal obsidian shield casing
        p.poly([[8, 1], [14, 4], [14, 12], [8, 15], [2, 12], [2, 4]], C.O1);
        p.poly([[8, 2], [13, 5], [8, 8], [3, 5]], C.O2);
        p.poly([[8, 2], [11, 4], [8, 6], [5, 4]], C.O3);
        p.poly([[2, 11], [8, 14], [14, 11], [8, 9]], C.O0);
        // Glowing molten rune core
        p.circle(8, 8, 3.2, frame ? C.M2 : C.M1);
        p.circle(8, 8, 2.0, frame ? C.M4 : C.M3);
        if (frame) p.rect(7, 7, 2, 2, C.M5);
        // Metallic corner rivets
        p.set(4, 5, C.D4); p.set(11, 5, C.D4);
        p.set(4, 11, C.B2); p.set(11, 11, C.B2);
        return p.outline(C.K);
      }
      const sh0 = buildShield(0);
      const sh1 = buildShield(1);
      add('crucible_shield0', sh0, 8, 8);
      add('crucible_shield1', sh1, 8, 8);
      add('crucible_shield', sh0, 8, 8); // used for Debris when shields shatter

      // 6. Forged glowing magma-chain link (10x10) & ceiling gantry mount (28x14)
      function buildChainLink() {
        const p = new Pix(10, 10);
        p.circle(5, 5, 4.2, C.D1);
        p.circle(4.5, 4.5, 3.2, C.B2);
        p.circle(5, 5, 2.2, C.M2);
        p.circle(5, 5, 1.2, C.M4);
        p.set(3, 3, C.D4);
        return p.outline(C.K);
      }
      add('crucible_chain', buildChainLink(), 5, 5);

      function buildGantry() {
        const p = new Pix(28, 14);
        p.rect(1, 1, 26, 6, C.D1);
        p.rect(2, 1, 24, 2, C.D3);
        p.rect(6, 6, 16, 5, C.B1);
        p.rect(10, 7, 8, 5, C.D2);
        p.rect(12, 9, 4, 3, C.M3);
        p.set(4, 3, C.B3); p.set(23, 3, C.B3);
        return p.outline(C.K);
      }
      add('crucible_gantry', buildGantry(), 14, 4);

      // 7. SlagAnvil: hot molten boulder (36x24, anchor 18, 22)
      function buildSlagHot(frame) {
        const p = new Pix(36, 24);
        // Blazing molten slag mound with jagged volcanic crust
        p.poly([[3, 22], [1, 14], [5, 4], [14, 2], [23, 2], [31, 5], [35, 14], [33, 22]], C.M0);
        p.poly([[4, 21], [3, 13], [7, 5], [29, 5], [33, 13], [32, 21]], C.M1);
        p.poly([[6, 20], [6, 12], [10, 6], [26, 6], [30, 12], [30, 20]], C.M2);
        // Pulsing glowing magma core veins
        p.ellipse(18, 13, 10, 5.5, frame ? C.M4 : C.M3);
        p.ellipse(18, 12, 6, 3, frame ? C.M5 : C.M4);
        // Dark volcanic slag crust chunks floating on top
        p.rect(6, 5, 7, 3, C.D0);
        p.rect(22, 4, 8, 3, C.D0);
        p.rect(4, 15, 6, 4, C.D0);
        p.rect(26, 14, 6, 4, C.D0);
        p.rect(15, 17, 7, 3, C.D0);
        // Bright pulsing veins cutting across crust
        p.line(12, 5, 16, 11, 1.5, frame ? C.M5 : C.M4);
        p.line(23, 7, 20, 14, 1.5, frame ? C.M5 : C.M3);
        return p.outline(C.K);
      }
      add('slag_anvil_hot0', buildSlagHot(0), 18, 22);
      add('slag_anvil_hot1', buildSlagHot(1), 18, 22);

      // 8. SlagAnvil: cooled crystalline purple-amber obsidian stepping stone (36x24, anchor 18, 22)
      function buildSlagCool(cracked) {
        const p = new Pix(36, 24);
        // Crisp flat top surface at y=1..3 (anchor ay=22 => top at floorY-22, matching solid!)
        p.poly([[2, 22], [1, 11], [3, 2], [33, 2], [35, 11], [34, 22]], C.O0);
        p.poly([[3, 21], [2, 11], [4, 3], [32, 3], [34, 11], [33, 21]], C.O1);
        // Flat beveled crystalline standable top ledge
        p.rect(3, 1, 30, 4, C.O2);
        p.rect(4, 1, 28, 2, C.O3);
        p.rect(6, 1, 18, 1, C.O4);
        // Faceted crystalline body highlights
        p.poly([[6, 6], [15, 6], [12, 16], [5, 14]], C.O2);
        p.poly([[21, 6], [30, 6], [28, 15], [20, 13]], C.O2);
        p.line(8, 6, 12, 14, 1, C.O3);
        p.line(24, 6, 22, 13, 1, C.O3);
        // Warm amber-gold cooled slag seams
        p.line(15, 6, 18, 18, 1.5, C.B2);
        p.line(18, 11, 25, 17, 1.2, C.B3);
        p.set(16, 9, C.M3); p.set(22, 15, C.M3);
        if (cracked) {
          // Fracture telegraph before crumbling
          p.line(10, 2, 15, 13, 1.4, C.M4);
          p.line(25, 2, 20, 15, 1.4, C.M4);
          p.line(15, 13, 21, 21, 1.4, C.M5);
        }
        return p.outline(C.K);
      }
      add('slag_anvil_cool', buildSlagCool(false), 18, 22);
      add('slag_anvil_crack', buildSlagCool(true), 18, 22);

      // 9. Volcanic Floor Fissure warning crack (24x10, anchor 12, 8)
      function buildFissureWarn(frame) {
        const p = new Pix(24, 10);
        p.line(2, 8, 8, 5, 2.2, C.K);
        p.line(8, 5, 13, 7, 2.2, C.K);
        p.line(13, 7, 18, 4, 2.2, C.K);
        p.line(18, 4, 22, 8, 2.2, C.K);
        p.line(3, 8, 8, 5, 1.4, frame ? C.M3 : C.M1);
        p.line(8, 5, 13, 7, 1.4, frame ? C.M4 : C.M2);
        p.line(13, 7, 18, 4, 1.4, frame ? C.M4 : C.M2);
        p.line(18, 4, 21, 8, 1.4, frame ? C.M3 : C.M1);
        p.ellipse(12, 7, 5, 2, frame ? C.M5 : C.M3);
        return p;
      }
      add('fissure_warn0', buildFissureWarn(0), 12, 8);
      add('fissure_warn1', buildFissureWarn(1), 12, 8);

      // 10. Volcanic Floor Fissure narrow 14px erupting magma jet segment (18x32, anchor 9, 32)
      function buildFissureJet(frame) {
        const p = new Pix(18, 32);
        for (let y = 0; y < 32; y++) {
          const wave = Math.round(Math.sin(y * 0.45 + frame * Math.PI) * 1.2);
          p.rect(2 + wave, y, 14, 1, C.M1);
          p.rect(4 + wave, y, 10, 1, C.M2);
          p.rect(6 + wave, y, 6, 1, C.M3);
          p.rect(7 + (frame ? 0 : 1), y, 3, 1, frame ? C.M5 : C.M4);
        }
        // Hot fiery droplets along edges
        for (let y = 3; y < 30; y += 7) {
          p.set(frame ? 1 : 16, y, C.M4);
          p.set(frame ? 16 : 1, y + 3, C.M3);
        }
        return p;
      }
      add('fissure_jet0', buildFissureJet(0), 9, 32);
      add('fissure_jet1', buildFissureJet(1), 9, 32);
    })();

    // =========================================================================
    // 4. Egg Caldera Act 2 Final-Boss & Attack Sprites
    // =========================================================================
    (function buildEggCalderaSprites() {
      // Strict 9-bit Genesis RGB palette (channel steps: 00 24 48 6C 90 B4 D8 FC)
      const C = {
        K: '#000000',
        D0: '#242424', D1: '#48486C', D2: '#6C6C90', D3: '#9090B4', D4: '#D8D8FC',
        O0: '#240024', O1: '#482448', O2: '#6C486C', O3: '#906C90', O4: '#B490D8',
        B0: '#482400', B1: '#904800', B2: '#D89000', B3: '#FCB400',
        M0: '#6C0000', M1: '#B42400', M2: '#FC4800', M3: '#FC9000', M4: '#FCFC48', M5: '#FCFCFC',
      };

      function makeFlash(src) {
        const p = src.clone();
        p.tint((col) => {
          if (col === C.K) return '#242448';
          if (col === C.D0 || col === C.O0 || col === C.B0 || col === C.M0) return '#9090B4';
          if (col === C.D1 || col === C.O1 || col === C.B1 || col === C.M1) return '#D8D8FC';
          return '#FCFCFC';
        });
        return p;
      }

      function addWithFlash(name, pix, ax, ay) {
        add(name, pix, ax, ay);
        add(name + '_flash', makeFlash(pix), ax, ay);
      }

      // 1. Egg Caldera armored obsidian siege hull (68x48, anchor 34, 14)
      function buildCalderaHull(hot) {
        const p = new Pix(68, 48);
        // Heavy upper mounting collar beneath Egg Mobile cockpit
        p.rect(10, 1, 48, 5, C.D1);
        p.rect(12, 1, 44, 2, C.D3);
        p.rect(14, 5, 40, 2, C.B1);
        // Wide angular volcanic siege carapace (obsidian + charred titanium)
        p.poly([[3, 8], [12, 5], [56, 5], [65, 8], [62, 28], [48, 43], [20, 43], [6, 28]], C.O1);
        // Upper beveled obsidian shoulder plates
        p.poly([[5, 9], [14, 6], [54, 6], [63, 9], [60, 18], [8, 18]], C.O2);
        p.rect(12, 6, 44, 2, C.O3);
        p.rect(15, 7, 20, 1, C.O4);
        // Heavy dark lower keel plating
        p.poly([[8, 28], [60, 28], [47, 42], [21, 42]], C.O0);
        p.rect(19, 39, 30, 3, C.D0);
        p.rect(21, 40, 26, 1, C.D2);
        // Armored titanium shoulder pauldrons & hazard chevrons
        for (const sx of [5, 53]) {
          p.rect(sx, 10, 10, 16, C.D1);
          p.rect(sx + 1, 10, 8, 2, C.D3);
          p.rect(sx + 1, 24, 8, 2, C.D0);
          // Exhaust louver slots
          p.rect(sx + 2, 14, 6, 2, hot ? C.M4 : C.M2);
          p.rect(sx + 2, 18, 6, 2, hot ? C.M5 : C.M3);
          p.rect(sx + 2, 21, 6, 1, hot ? C.M3 : C.M1);
        }
        // Forged bronze vertical armor ribs with rivets
        for (const rx of [16, 48]) {
          p.rect(rx, 6, 4, 34, C.B1);
          p.rect(rx + 1, 6, 1, 33, C.B2);
          for (const ry of [10, 18, 26, 34]) {
            p.set(rx + 1, ry, C.B3);
            p.set(rx + 2, ry, C.B0);
          }
        }
        // Central Supernova Caldera Reactor chamber
        p.poly([[23, 13], [45, 13], [47, 25], [42, 35], [26, 35], [21, 25]], C.K);
        p.poly([[24, 14], [44, 14], [46, 25], [41, 34], [27, 34], [22, 25]], hot ? C.M2 : C.M0);
        p.ellipse(34, 24, 10, 8, hot ? C.M3 : C.M1);
        p.ellipse(34, 24, 7.5, 5.8, hot ? C.M4 : C.M2);
        p.ellipse(34, 23, 4.5, 3.5, hot ? C.M5 : C.M3);
        if (hot) p.ellipse(34, 23, 2.5, 2.0, C.M5);
        else p.ellipse(34, 22, 2.2, 1.5, C.M4);
        // Heavy containment cross-bars over reactor core
        p.rect(22, 23, 24, 2, C.D0);
        p.rect(22, 23, 24, 1, C.D2);
        p.rect(33, 14, 2, 20, C.D0);
        p.rect(33, 14, 1, 20, C.D3);
        // Top warning hazard stripes
        for (let x = 20; x < 48; x += 6) {
          p.rect(x, 9, 3, 2, C.B3);
          p.rect(x + 3, 9, 3, 2, C.D0);
        }
        if (hot) {
          // Cracked incandescent supernova stress fissures across obsidian armor
          p.line(10, 12, 22, 21, 1.4, C.M4);
          p.line(12, 12, 20, 19, 1.0, C.M5);
          p.line(58, 12, 46, 21, 1.4, C.M4);
          p.line(56, 12, 48, 19, 1.0, C.M5);
          p.line(14, 30, 26, 34, 1.4, C.M3);
          p.line(54, 30, 42, 34, 1.4, C.M3);
          p.line(26, 37, 34, 42, 1.2, C.M4);
          p.line(42, 37, 34, 42, 1.2, C.M4);
          p.set(34, 41, C.M5);
        }
        return p.outline(C.K);
      }

      const calderaHull = buildCalderaHull(false);
      const calderaHullHot = buildCalderaHull(true);
      addWithFlash('caldera_hull', calderaHull, 34, 14);
      addWithFlash('caldera_hull_hot', calderaHullHot, 34, 14);

      // 2. Split left & right armor halves (34x38, anchor 17, 19) for Phase 3 crack & defeat Debris
      function buildCalderaHullHalf(left) {
        const p = new Pix(34, 38);
        const sx = left ? 0 : 34;
        for (let y = 0; y < 38; y++) {
          for (let x = 0; x < 34; x++) {
            const col = calderaHull.get(sx + x, y + 5);
            if (col) p.set(x, y, col);
          }
        }
        const seamX = left ? 32 : 1;
        for (let y = 2; y < 36; y += 3) {
          p.set(seamX, y, C.M4);
          p.set(seamX + (left ? -1 : 1), y + 1, C.M2);
          p.set(seamX + (left ? -2 : 2), y + 2, C.K);
        }
        return p;
      }
      addWithFlash('caldera_hull_l', buildCalderaHullHalf(true), 17, 19);
      addWithFlash('caldera_hull_r', buildCalderaHullHalf(false), 17, 19);

      // 3. Bottom volcanic seismic magma drill (32x26, anchor 16, 4)
      function buildCalderaDrill() {
        const p = new Pix(32, 26);
        // Heavy obsidian-steel collar mount
        p.rect(5, 1, 22, 5, C.D1);
        p.rect(6, 1, 20, 2, C.D3);
        p.rect(7, 5, 18, 2, C.B1);
        p.set(8, 3, C.B3); p.set(23, 3, C.B3);
        // Tapered ribbed seismic auger cone
        p.poly([[6, 7], [26, 7], [16, 24]], C.D1);
        p.poly([[7, 7], [15, 7], [15, 22]], C.D2);
        p.poly([[8, 7], [12, 7], [14, 19]], C.D3);
        p.poly([[18, 7], [25, 7], [17, 22]], C.D0);
        // Spiral glowing magma auger flutes
        p.line(7, 9, 24, 11, 1.5, C.M2);
        p.line(8, 9, 20, 10, 1.0, C.M3);
        p.line(9, 13, 22, 15, 1.5, C.M2);
        p.line(10, 13, 19, 14, 1.0, C.M4);
        p.line(12, 17, 20, 19, 1.4, C.M3);
        // Superheated drill tip
        p.tri(13, 19, 19, 19, 16, 24, C.M3);
        p.tri(14, 20, 18, 20, 16, 23, C.M4);
        p.set(16, 22, C.M5);
        return p.outline(C.K);
      }
      addWithFlash('caldera_drill', buildCalderaDrill(), 16, 4);

      // 4. Heavy magma mortar cannon (24x18, anchor 12, 9 — barrel points left; flip for right)
      function buildCalderaCannon() {
        const p = new Pix(24, 18);
        // Rear swivel breech block
        p.rect(11, 3, 11, 12, C.O1);
        p.rect(12, 3, 9, 3, C.O3);
        p.rect(12, 12, 9, 3, C.O0);
        p.rect(14, 6, 5, 6, C.B1);
        p.rect(15, 7, 3, 4, C.B2);
        p.set(15, 7, C.B3);
        // Heavy fluted mortar barrel extending left
        p.rect(2, 4, 11, 10, C.D1);
        p.rect(3, 4, 9, 3, C.D3);
        p.rect(4, 5, 7, 1, C.D4);
        p.rect(3, 11, 9, 3, C.D0);
        // Reinforced bronze barrel bands
        p.rect(5, 3, 2, 12, C.B2);
        p.rect(9, 3, 2, 12, C.B1);
        // Glowing molten muzzle throat
        p.rect(1, 5, 3, 8, C.M1);
        p.rect(1, 6, 2, 6, C.M3);
        p.rect(1, 7, 1, 4, C.M4);
        return p.outline(C.K);
      }
      addWithFlash('caldera_cannon', buildCalderaCannon(), 12, 9);

      // 5. Cluster MagmaBomb mortar shells (18x18, anchor 9, 9)
      function buildCalderaBomb(frame) {
        const p = new Pix(18, 18);
        // 4 short obsidian casing spikes
        p.tri(9, 1, 11, 4, 7, 4, C.D2);
        p.tri(9, 17, 11, 14, 7, 14, C.D0);
        p.tri(1, 9, 4, 7, 4, 11, C.D2);
        p.tri(17, 9, 14, 7, 14, 11, C.D0);
        // Spherical volcanic shell body
        p.ball(9, 9, 6.2, C.O1, C.O0, C.O3);
        // Glowing cross-fissure magma veins (pulsing bright on frame 1)
        p.line(5, 6, 13, 12, 1.5, frame ? C.M4 : C.M2);
        p.line(13, 6, 5, 12, 1.5, frame ? C.M4 : C.M2);
        p.circle(9, 9, frame ? 3.2 : 2.5, frame ? C.M4 : C.M3);
        p.circle(9, 9, frame ? 1.8 : 1.2, frame ? C.M5 : C.M4);
        return p.outline(C.K);
      }
      add('caldera_bomb0', buildCalderaBomb(0), 9, 9);
      add('caldera_bomb1', buildCalderaBomb(1), 9, 9);

      // 6. Ground magma shockwave crests (24x20, anchor 12, 18 — sweeps right; flip for left)
      function buildCalderaWave(frame) {
        const p = new Pix(24, 20);
        const crestY = frame ? 2 : 4;
        // Outer crimson-orange surging magma wave
        p.poly([
          [2, 18], [4, 12], [9, 6], [16, crestY], [22, crestY + 3],
          [18, 9], [21, 13], [22, 18],
        ], C.M1);
        // Bright molten orange core body
        p.poly([
          [4, 18], [7, 12], [11, 7], [17, crestY + 2], [20, crestY + 4],
          [16, 10], [19, 14], [19, 18],
        ], C.M2);
        // Incandescent gold-yellow leading wave edge
        p.poly([
          [9, 18], [12, 11], [17, crestY + 3], [19, crestY + 5], [15, 12], [17, 18],
        ], C.M3);
        p.line(12, 11, 18, crestY + 3, 1.6, frame ? C.M5 : C.M4);
        p.set(18, crestY + 3, C.M5);
        // Dark volcanic crust base spray
        p.rect(3, 16, 17, 2, C.O1);
        p.set(5, 16, C.M3); p.set(11, 16, C.M4); p.set(17, 16, C.M2);
        // Flying ember flecks
        p.set(frame ? 21 : 20, crestY + 1, C.M4);
        p.set(frame ? 6 : 8, 5, C.M3);
        return p.outline(C.K);
      }
      add('caldera_wave0', buildCalderaWave(0), 12, 18);
      add('caldera_wave1', buildCalderaWave(1), 12, 18);

      // 7. Trailing fire-wall pillars (16x28, anchor 8, 26)
      function buildCalderaFlame(frame) {
        const p = new Pix(16, 28);
        const shift = frame ? 1 : -1;
        // Outer crimson flame tongues
        p.poly([
          [2, 26], [1, 17], [4 + shift, 8], [8 + shift, 2],
          [11, 9], [14, 15], [14, 26],
        ], C.M1);
        p.tri(2, 17, 4, 10, 6, 16, C.M2);
        p.tri(14, 16, 12 - shift, 8, 10, 16, C.M2);
        // Vivid mid-orange blazing column
        p.poly([
          [3, 26], [3, 18], [6 + shift, 9], [8, 5],
          [11 - shift, 11], [13, 18], [13, 26],
        ], C.M2);
        // Bright gold inner flame core
        p.poly([
          [5, 26], [5, 18], [8 + (frame ? 0 : -1), 10], [11, 18], [11, 26],
        ], C.M3);
        // White-hot hearth flicker at center-base
        p.poly([[6, 26], [7, 18], [8, 14], [9, 18], [10, 26]], C.M4);
        p.rect(7, 20, 2, 5, C.M5);
        // Rising spark pips
        p.set(4, frame ? 4 : 6, C.M4);
        p.set(12, frame ? 6 : 4, C.M3);
        return p.outline(C.K);
      }
      add('caldera_flame0', buildCalderaFlame(0), 8, 26);
      add('caldera_flame1', buildCalderaFlame(1), 8, 26);
    })();
  });
})(typeof window !== 'undefined' ? (window.S3 = window.S3 || {}) : (globalThis.S3 = globalThis.S3 || {}));
