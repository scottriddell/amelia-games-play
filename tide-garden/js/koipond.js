/* What happens at the koi pond: how the koi swim, rings on the water, rain, and thunder and lightning.
   The drawing is all in water.js, so Node can test this. */
(function () {
  'use strict';
  const rnd = Math.random, TAU = Math.PI * 2, K = TG.WORLD.k, ease = (dt, k) => 1 - Math.exp(-dt * k), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  const COUNT = 10, LEAP = 1.25, RING = 3.5;            // RING: how fast a ring spreads, to match the drawn ones
  const WET = [.3, .62, 1], DROPS = 110;                // drizzle, rain, downpour; and drops a second when it's pouring
  /* How the koi take a finger in the water, from shy to keen. 0: they carry on. 1: most drift over in their own time and circle wide. 2: all come, and swim close.
     come: how many of the ten. wide: how far out they circle. turn, grip: how sharply they steer. slow, fast, hurry: speeds, and how much faster from far off. */
  const MOODS = [null, { come: 6, wide: 2.9, turn: 1.15, grip: 1.3, slow: .7, fast: 1.5, hurry: .22, quick: .9, late: .45 }, { come: 10, wide: 2.1, turn: 2, grip: 2.1, slow: 1.15, fast: 3.2, hurry: .55, quick: 1.9, late: .08 }];

  class KoiPond {
    /* g: what the game lends us (see the bottom of game.js) */
    constructor(g) { this.g = g; this.on = false; this.fish = []; this.rings = []; this.later = []; this.raining = this.storm = false; this.level = 1; this.mood = 1; this.held = 0; this.reset(); }
    reset() { this.raining = this.storm = false; this.wet = 0; this.soaked = 0; this.bow = 0; this.bowLeft = 0; this.owed = 0; this.next = 0; this.strike = null; this.rings.length = this.later.length = 0; this.hop = 9; const v = this.g.view; v.gloom = v.flash = 0; this.onWeather && this.onWeather(); }

    visit(name) {
      this.on = name === 'koi'; this.reset(); if (!this.on) return; const a = this.g.area();
      this.fish = Array.from({ length: COUNT }, (_, i) => ({ i, x: (rnd() - .5) * a.x * 1.7, z: a.z0 + rnd() * (a.z1 - a.z0), deep: .62 + (i * 7 % COUNT) / COUNT * .95, y: -1, face: rnd() * TAU, v: .5, w: 0, phase: rnd() * 9, hard: .5, turn: 0, pitch: 0, roll: 0, size: [1.5, 1.25, 1.4, 1.1, 1.3, 1.45, 1.0, 1.35, 1.15, .9][i], leap: 0, wait: 0, tx: 0, tz: 0, rest: 0 }));
    }

    /* ---------- Koi ---------- */
    moveFish(dt, t) {
      const { shore, touches, pondlife } = this.g, a = this.g.area(), f0 = [...touches.values()].find(f => f.kind === 'water' || f.kind === 'thing'), rocks = this.g.rocks(), dance = pondlife.dance > 0;
      const M = dance ? MOODS[2] : MOODS[this.mood]; this.held = f0 && M ? this.held + dt : 0;
      if ((this.hop -= dt) < 0) { this.hop = 11 + rnd() * 16; this.leap(this.fish[Math.floor(rnd() * COUNT)]); }
      for (const f of this.fish) {
        /* they notice one after another, not all at once */
        const nth = f.i * 7 % COUNT, call = f0 && M && nth < M.come && this.held > nth * M.late ? f0 : dance ? { x: 0, z: (a.z0 + a.z1) / 2 } : null; let far = 1;
        if (call) {
          /* round and round the finger, like carp at feeding time: each aims a little further along its own circle */
          const R = (dance ? 3.4 : M.wide) + (f.i * 3 % 4) * .8, th = Math.atan2(f.z - call.z, f.x - call.x), d = Math.hypot(f.x - call.x, f.z - call.z), lead = d > R + 1.5 ? .25 : .75; f.tx = call.x + Math.cos(th + lead) * R; f.tz = call.z + Math.sin(th + lead) * R; f.wait = 0; far = d - R;
        } else if ((f.wait -= dt) < 0 || Math.hypot(f.tx - f.x, f.tz - f.z) < 1.4) { f.wait = 9 + rnd() * 9; f.tx = (rnd() - .5) * 2 * a.x; f.tz = a.z0 + rnd() * (a.z1 - a.z0); }
        /* they steer like fish: always forwards, never spinning on the spot */
        let hx = f.tx - f.x, hz = f.tz - f.z; const hd = Math.hypot(hx, hz) || 1; hx /= hd; hz /= hd;
        for (const [x, z, r] of rocks) { const ex = f.x - x, ez = f.z - z, e = Math.hypot(ex, ez) || .01, room = r + 2; if (e < room) { const k = (room - e) / 2 * 1.8; hx += ex / e * k; hz += ez / e * k; } }
        for (const o of this.fish) if (o !== f) { const ex = f.x - o.x, ez = f.z - o.z, e = Math.hypot(ex, ez) || .01; if (e < 2.7) { const k = (2.7 - e) * .5; hx += ex / e * k; hz += ez / e * k; } }
        const off = wrap(Math.atan2(hx, hz) - f.face), most = call ? M.turn : .95; f.w += (clamp(off * (call ? M.grip : 1.1), -most, most) - f.w) * ease(dt, call ? 1.5 + M.turn : 2.2); f.face += f.w * dt;
        const lazy = .42 + .3 * Math.sin(t * .31 + f.i * 2.4), want = (call ? clamp(M.slow + far * M.hurry, M.slow, M.fast) : .35 + lazy * .6) * (1 - .45 * Math.abs(off) / Math.PI) * (f.leap ? 1.7 : 1); f.v += (want - f.v) * ease(dt, call ? M.quick : 1);
        const [sx, sz] = shore.swirl(f.x, f.z); f.x = clamp(f.x + (Math.sin(f.face) * f.v + sx * .7) * dt, -a.x - 1.6, a.x + 1.6); f.z = clamp(f.z + (Math.cos(f.face) * f.v + sz * .7) * dt, a.z0 - 1.6, a.z1 + 1.6);
        for (const [x, z, r] of rocks) { const ex = f.x - x, ez = f.z - z, e = Math.hypot(ex, ez) || .01; if (e < r + .35) { const k = (r + .35 - e) * ease(dt, 8); f.x += ex / e * k; f.z += ez / e * k; } }
        f.phase += dt * (1.9 + f.v * 2.7); f.hard += (clamp(.32 + f.v * .26 + Math.abs(f.w) * .15, 0, 1.15) - f.hard) * ease(dt, 3); f.turn = clamp(f.w * .42, -.8, .8);
        /* they rise a little to a finger */
        let y = -f.deep * (call && !dance ? .8 : 1) + .05 * Math.sin(t * .6 + f.i), pitch = .05 * Math.sin(t * .5 + f.i * 2), roll = -f.w * .16;
        if (f.leap > 0) { const was = f.y; f.leap = Math.max(0, f.leap - dt / LEAP); const q = 1 - f.leap, up = Math.sin(q * Math.PI); y = y * (1 - up) + up * 1.75; pitch = -Math.cos(q * Math.PI) * 1.0; roll += Math.sin(q * Math.PI) * .35 * f.side; f.hard = .9; f.phase += dt * 6; if (was < 0 && y >= 0) this.splash(f.x, f.z, .6); if (was > 0 && y <= 0) this.splash(f.x, f.z, 1); f.y = y; }
        else f.y += (y - f.y) * ease(dt, 2.5);
        f.pitch = pitch; f.roll = roll;
      }
    }
    /* never up into the stones */
    leap(f) { const a = this.g.area(); if (f.leap || Math.abs(f.x) > a.x + .6 || f.z < a.z0 - .6 || f.z > a.z1 + .6) return; f.leap = 1; f.side = rnd() < .5 ? -1 : 1; }
    splash(x, z, k) { const w = this.g.water(); w.poke(x, z, -.6 * k, .36); w.fling(x, z, Math.round(16 * k), .55 + .45 * k); this.g.sound.plop(); this.ring(x, z, 1.2 * k); this.later.push({ left: .16, x, z, force: .55 * k, size: .34 }); }

    /* ---------- Rings ---------- */
    touch(x, z) {
      const w = this.g.water(); w.poke(x, z, -.75, .34); this.later.push({ left: .15, x, z, force: .5, size: .3 }, { left: .34, x, z, force: -.32, size: .28 }, { left: .56, x, z, force: .18, size: .26 }); this.g.sound.drop(clamp(x / this.g.room() * .5 + .5, 0, 1)); this.ring(x, z, 1);
      const f = this.fish.find(q => Math.hypot(q.x - x, q.z - z) < 1.05 * q.size); if (f) this.leap(f);
    }
    ring(x, z, power) { if (this.rings.length < 24) this.rings.push({ x, z, power, r: .2 }); }
    /* As a ring passes, whatever is floating there bobs and is nudged along */
    moveRings(dt) {
      for (let i = this.later.length - 1; i >= 0; i--) { const q = this.later[i]; if ((q.left -= dt) < 0) { this.later.splice(i, 1); this.g.water().poke(q.x, q.z, q.force, q.size); } }
      for (let i = this.rings.length - 1; i >= 0; i--) {
        const g = this.rings[i], was = g.r; g.r += RING * dt; if (g.r > 9) { this.rings.splice(i, 1); continue; } const k = g.power * Math.exp(-g.r * .3);
        for (const o of this.g.things) { if (o.worn || o.fly || o.d.held >= 0) continue; const q = o.d.p[0], dx = q.x - g.x, dz = q.z - g.z, d = Math.hypot(dx, dz) || .01; if (d >= was && d < g.r) { o.rock = Math.max(o.rock || 0, k); q.ox -= dx / d * k * .9 * dt; q.oz -= dz / d * k * .9 * dt; } }
        const P = this.g.pal, d = Math.hypot(P.x - g.x, P.z - g.z); if (d >= was && d < g.r) P.rock = Math.max(P.rock || 0, k);
      }
    }

    /* ---------- Weather ---------- */
    setRain(on) { this.raining = on; this.onWeather(); }
    setLevel(n) { this.level = n; this.onWeather(); }
    setMood(n) { this.mood = n; this.onWeather(); }
    setStorm(on) { this.storm = on; if (on) this.next = 1; this.onWeather(); }
    weather(dt) {
      const { view, sound } = this.g, a = this.g.area(), w = this.g.water(), goal = this.raining ? WET[this.level] : 0;
      this.wet += (goal - this.wet) * ease(dt, goal > this.wet ? .9 : .6); if (!this.raining && this.wet < .012) this.wet = 0;
      for (this.owed += DROPS * this.wet ** 1.7 * dt; this.owed >= 1; this.owed--) { const x = (rnd() * 2 - 1) * (a.x + 2.5), z = a.z0 - 2.5 + rnd() * (a.z1 - a.z0 + 5), big = rnd() ** 3; w.poke(x, z, -.045 - .11 * big, .15 + .08 * big); w.crown(x, z, .2 + .24 * big); }
      const dark = Math.max(this.storm ? .68 : 0, this.raining ? .26 + .15 * this.level : 0); view.gloom += (dark - view.gloom) * ease(dt, .8); if (!dark && view.gloom < .003) view.gloom = 0;
      /* after a good soak, a rainbow lies on the water for a while */
      if (this.raining) { this.soaked += dt; this.bowLeft = 0; } else if (this.soaked) { if (this.soaked > 12) this.bowLeft = 26; this.soaked = 0; }
      this.bowLeft = Math.max(0, this.bowLeft - dt); this.bow += ((this.bowLeft && !this.storm && this.wet < .2 && view.goal !== 'night' ? 1 : 0) - this.bow) * ease(dt, .5);

      /* Lightning is kept soft for little eyes: a slow-fading glow, never more than two pulses, and long gaps in between.
         Someone who asked their device for less movement gets one faint glow instead. */
      if (this.storm && (this.next -= dt) < 0) { const near = rnd(), calm = view.still; this.next = 12 + rnd() * 16; /* so each long roll has time to fade */ this.strike = { age: 0, near, x: (rnd() * 1.5 - .75) * a.x, seed: rnd() * 90, pulses: calm ? [[0, .3]] : [[0, .55 + .35 * near], [.42, .3 + .25 * near]], rise: calm ? .4 : .07, fade: calm ? .7 : .26, boom: .5 + (1 - near) * 2.6, said: false }; }
      const s = this.strike; let flash = 0; if (s) { s.age += dt; for (const [at, k] of s.pulses) { const q = s.age - at; if (q > 0) flash = Math.max(flash, k * Math.min(1, q / s.rise) * Math.exp(-Math.max(0, q - s.rise) / s.fade)); } if (!s.said && s.age > s.boom) { s.said = true; sound.thunder(s.near); } if (s.said && s.age > 4) this.strike = null; }
      view.flash = flash; this.bolt = s ? [s.x, s.seed, flash] : [0, 0, 0];
    }

    step(dt, t) {
      if (!this.on) return; this.moveFish(dt, t); this.moveRings(dt); this.weather(dt); const { shore, things, pal: P } = this.g, place = this.g.place(), pads = [];
      for (const o of things) if (!o.worn && !o.fly) pads.push([o.d.p[0].x, o.d.p[0].z, o.flat ? o.size * .95 : .3]); if (P.size > .5) pads.push([P.x, P.z, .85]); for (const [x, z, r] of place.solids) pads.push([x, z, r]);
      if (place.group) place.group.userData.wet = this.wet;
      const lamps = place.lamps.map(l => [l.position.x * K, .42 * K, l.position.z * K, clamp(l.userData.glow.emissiveIntensity * .28, 0, 1.3)]);
      this.g.water().step(dt, t, { fish: this.fish, pads, lamps, whirl: shore.whirl, rain: this.wet, bolt: this.bolt, bow: this.bow });
    }
  }
  TG.KoiPond = KoiPond; TG.KOI = { COUNT, DROPS, WET };
})();
