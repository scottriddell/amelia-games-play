/* What happens in the glowworm cave: brightness, waking trails, constellations, water rings,
   splashing, stillness recovery, drips, stalactites, and the descending glowworm secret.
   No drawing and no THREE in here, so Node can test it directly. */
(function (root) {
  'use strict';

  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ease = (dt, k) => 1 - Math.exp(-dt * k);
  const smoothstep = (a, b, x) => {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };

  /* Deterministic PRNG (Park-Miller LCG, matching js/toys.js) so every run is repeatable */
  function makeRng(seed) {
    let s = (Math.floor(seed) % 2147483647 + 2147483647) % 2147483647 || 1;
    return () => {
      s = (s * 16807) % 2147483647;
      return s / 2147483647;
    };
  }

  /* Shared cave geometry constants (used by js/cave.js to build the exact matching vault) */
  const SEED = 20270102;
  const COUNT = 540;                 // 400..700 glowworms in loose clusters with dark gaps
  const MAX_RATE = 1.15;             // max brightness units/sec (< 1.5 so dim->full always takes > 0.5s)
  const DIM_FLOOR = 0.28;            // never below 25% of light (kept with margin at 28%)
  const TRAIL_TAU = 20;              // waking trail fades over ~20 seconds
  const STILL_DELAY = 8;             // seconds of stillness before recovery and bloom begin
  const SECRET_DELAY = 45;           // seconds of stillness before one glowworm drifts down
  const CONSTELLATION_FINISH = 4.0;  // seconds after lifting off before a constellation finishes
  const CONSTELLATION_LIFE = 210;    // finished constellations linger for ~3.5 minutes then fade
  const MAX_CONSTELLATIONS = 6;      // keep at most 6 finished constellations

  const CAVE = {
    rx: 15.5,
    zc: -1.5,
    rz: 14.85,
    height: 5.85,
    waterY: 0,
    zFar: -16.2,
    zNear: 12.5,
  };

  /* Curved limestone roof height at (x, z). Drops smoothly to 0 at the far and side walls. */
  function roofY(x, z) {
    const nx = x / CAVE.rx;
    const nz = (z - CAVE.zc) / CAVE.rz;
    const r2 = nx * nx + nz * nz;
    if (r2 >= 1) return 0;
    const rim = 1 - r2;
    const dome = CAVE.height * Math.pow(rim, 0.56);
    const undul =
      0.24 * Math.sin(x * 0.37 + z * 0.24) +
      0.15 * Math.cos(x * 0.61 - z * 0.43 + 1.1) +
      0.09 * Math.sin(x * 1.05 + z * 0.88 + 2.3) -
      /* folds of stone hanging down, in two directions */
      0.42 * Math.pow(1 - Math.abs(Math.sin(x * 0.42 + Math.sin(z * 0.35 + 1) * 1.1)), 2) -
      0.24 * Math.pow(1 - Math.abs(Math.sin(z * 0.5 + Math.sin(x * 0.3) * 1.3)), 2);
    return Math.max(0.05, dome + undul * Math.min(1, rim * 2.2));
  }

  /* Organic cluster centres across the vault, leaving deliberate dark gaps between them */
  const CLUSTERS = [
    /* Upper canopy & sweeping Milky Way band */
    { x: -7.8, z: -2.2, sx: 2.8, sz: 2.1, a: 0.35, w: 1.35 },
    { x: -2.4, z: -3.0, sx: 2.4, sz: 1.7, a: -0.25, w: 1.45 },
    { x: 4.1, z: -1.4, sx: 2.6, sz: 1.9, a: 0.40, w: 1.25 },
    { x: 9.2, z: -3.8, sx: 2.4, sz: 2.2, a: -0.50, w: 1.10 },
    /* Mid-vault constellations with darker pools between */
    { x: -10.5, z: -7.2, sx: 2.2, sz: 2.4, a: 0.20, w: 1.05 },
    { x: -4.8, z: -7.8, sx: 2.6, sz: 1.8, a: -0.30, w: 1.50 },
    { x: 1.6, z: -7.4, sx: 2.5, sz: 1.9, a: 0.18, w: 1.40 },
    { x: 7.4, z: -8.6, sx: 2.3, sz: 1.9, a: -0.40, w: 1.15 },
    /* Far wall arch clusters (prime reflections in the still water) */
    { x: -7.6, z: -11.6, sx: 2.2, sz: 1.4, a: 0.15, w: 1.10 },
    { x: -2.2, z: -12.4, sx: 2.5, sz: 1.5, a: -0.10, w: 1.40 },
    { x: 3.4, z: -12.1, sx: 2.4, sz: 1.5, a: 0.22, w: 1.35 },
    { x: 8.2, z: -11.2, sx: 2.0, sz: 1.4, a: -0.28, w: 0.95 },
    /* Closer overhead clusters (near top of screen) */
    { x: -5.4, z: 2.2, sx: 2.5, sz: 1.7, a: -0.18, w: 1.05 },
    { x: 0.8, z: 2.6, sx: 2.4, sz: 1.6, a: 0.25, w: 1.15 },
    { x: 6.8, z: 2.0, sx: 2.2, sz: 1.8, a: -0.32, w: 0.95 },
    /* Deep far rim glow */
    { x: -0.4, z: -14.4, sx: 3.0, sz: 0.9, a: 0.05, w: 0.90 },
  ];

  /* Musical stalactites hanging from the limestone arch */
  const STALACTITE_SPECS = [
    { x: -6.8, z: -6.2, len: 1.65, r: 0.34 },
    { x: -3.2, z: -10.8, len: 1.45, r: 0.30 },
    { x: 0.5, z: -13.4, len: 1.25, r: 0.27 },
    { x: 4.2, z: -9.8, len: 1.55, r: 0.32 },
    { x: 7.4, z: -5.6, len: 1.75, r: 0.36 },
  ];

  function createWorms(rnd) {
    const worms = [];
    const totalWeight = CLUSTERS.reduce((s, c) => s + c.w, 0);
    const gauss = () => (rnd() + rnd() + rnd() - 1.5) * 0.95;

    for (let i = 0; i < COUNT; i++) {
      let x = 0;
      let z = -5;
      let clusterIdx = -1;

      /* ~86% inside loose clusters, ~14% sparse field stars to keep dark gaps readable */
      if (i < Math.round(COUNT * 0.86)) {
        let pick = rnd() * totalWeight;
        let c = CLUSTERS[0];
        clusterIdx = 0;
        for (let k = 0; k < CLUSTERS.length; k++) {
          pick -= CLUSTERS[k].w;
          if (pick <= 0) {
            c = CLUSTERS[k];
            clusterIdx = k;
            break;
          }
        }
        const gx = gauss() * c.sx;
        const gz = gauss() * c.sz;
        const ca = Math.cos(c.a);
        const sa = Math.sin(c.a);
        x = c.x + gx * ca - gz * sa;
        z = c.z + gx * sa + gz * ca;
      } else {
        const ang = rnd() * TAU;
        const rad = Math.sqrt(rnd()) * 0.86;
        x = Math.cos(ang) * rad * CAVE.rx * 0.92;
        z = CAVE.zc + Math.sin(ang) * rad * CAVE.rz * 0.86;
        if (z > 4.2) z = 4.2 - rnd() * 6;
      }

      /* Keep inside visible arched vault above the waterline */
      const nx = x / CAVE.rx;
      const nz = (z - CAVE.zc) / CAVE.rz;
      const r2 = nx * nx + nz * nz;
      if (r2 > 0.88) {
        const sc = Math.sqrt(0.88 / r2);
        x *= sc;
        z = CAVE.zc + (z - CAVE.zc) * sc;
      }
      if (z > 4.6) z = 4.6 - rnd() * 2.5;

      const ry = roofY(x, z);
      const threadLen = 0.08 + rnd() * 0.24;
      const homeY = Math.max(0.55, ry - threadLen);

      /* ~28% of glowworms are shy sleepers that bloom during stillness so the roof grows fuller */
      const shy = rnd() < 0.28;
      const base = shy ? 0.06 + rnd() * 0.08 : 0.36 + rnd() * 0.28;
      const stillBoost = shy ? 0.48 + rnd() * 0.30 : 0.24 + rnd() * 0.16;
      const bloomAt = shy ? 0.06 + rnd() * 0.84 : 0;

      /* Skewed sizes: mostly delicate pinpoints with a few brighter guide stars */
      const size = 0.58 + Math.pow(rnd(), 2.2) * 0.98;
      const hue = rnd(); // 0 = cool blue-cyan, 0.5 = Waitomo blue-green, 1 = pale aqua-seafoam
      const phase = rnd() * TAU;
      const speed = 0.28 + rnd() * 0.42;

      worms.push({
        i,
        x,
        y: homeY,
        z,
        roofY: ry,
        homeY,
        threadLen,
        size,
        hue,
        shy,
        base,
        stillBoost,
        bloomAt,
        phase,
        speed,
        cluster: clusterIdx,
        wake: 0,
        dim: 0,
        light: base,
      });
    }

    /* Choose one calm hero glowworm near front-centre above open water for the 45s secret */
    let heroIdx = 0;
    let bestScore = Infinity;
    for (let i = 0; i < worms.length; i++) {
      const w = worms[i];
      if (w.shy) continue;
      const d = Math.hypot(w.x - 0.3, (w.z + 5.6) * 1.1);
      if (d < bestScore) {
        bestScore = d;
        heroIdx = i;
      }
    }

    return { worms, heroIdx };
  }

  class GlowCave {
    /* g: what the game lends us ({ sound, view, touches, ... }), matching KoiPond */
    constructor(g = {}, opts = {}) {
      this.g = g || {};
      this.seed = opts.seed !== undefined ? opts.seed : SEED;
      this.reducedMotion = Boolean(opts.reducedMotion);
      this.on = false;
      this.worms = [];
      this.stalactites = [];
      this.rings = [];
      this.drips = [];
      this.wakeWaves = [];
      this.dimWaves = [];
      this.constellations = [];
      this.draft = null;
      this.held = new Map();
      this.secret = null;
      this.reset(this.seed);
    }

    isReducedMotion() {
      return Boolean(this.reducedMotion || (this.g.view && this.g.view.still));
    }

    reset(seed = this.seed) {
      this.seed = seed;
      this.rnd = makeRng(this.seed);
      const made = createWorms(this.rnd);
      this.worms = made.worms;
      this.heroIdx = made.heroIdx;
      this._inStar = new Float32Array(this.worms.length);
      const hero = this.worms[this.heroIdx];

      this.stalactites = STALACTITE_SPECS.map((s, i) => ({
        i,
        x: s.x,
        y: roofY(s.x, s.z),
        z: s.z,
        len: s.len,
        r: s.r,
        ring: 0,
      }));

      this.rings.length = 0;
      this.drips.length = 0;
      this.wakeWaves.length = 0;
      this.dimWaves.length = 0;
      this.constellations.length = 0;
      this.draft = null;
      this.held.clear();

      this.time = 0;
      this.stillTime = 0;
      this.stillness = 0;
      this.splashEnergy = 0;
      this.nextConstellationId = 1;
      this.nextDrip = 5.5 + this.rnd() * 6.5;
      this.lastSplashWaveAt = -99;

      this.secret = {
        wormIndex: this.heroIdx,
        phase: 'idle',      // 'idle' | 'descending' | 'hovering' | 'ascending'
        progress: 0,        // 0 = roof, 1 = just above water
        x: hero.x,
        y: hero.homeY,
        z: hero.z,
        targetY: 0.24,
        glow: 0,
        swayPhase: 0,
        triggeredCount: 0,
      };
    }

    visit(name) {
      this.on = name === 'cave' || name === 'glow' || name === true;
      if (this.on) this.reset(this.seed);
    }

    /* ---------- Pointer lifecycle (for held touches & multi-touch) ---------- */
    pointerDown(id, kind = 'roof') {
      this.held.set(id, { kind });
      this.stillTime = 0;
      if (kind === 'roof' && this.draft) this.draft.idle = 0;
    }

    pointerUp(id) {
      this.held.delete(id);
    }

    release(id) {
      this.pointerUp(id);
    }

    /* ---------- Queries ---------- */
    nearestWorm(x, y, z, maxDist = 2.2) {
      let best = -1;
      let bestD = maxDist;
      for (let i = 0; i < this.worms.length; i++) {
        const w = this.worms[i];
        const d = Math.hypot(w.x - x, (w.y - y) * 1.15, w.z - z);
        if (d < bestD) {
          bestD = d;
          best = i;
        }
      }
      return best;
    }

    meanLight() {
      if (!this.worms.length) return 0;
      let sum = 0;
      for (let i = 0; i < this.worms.length; i++) sum += this.worms[i].light;
      return sum / this.worms.length;
    }

    activeCount(threshold = 0.24) {
      let n = 0;
      for (let i = 0; i < this.worms.length; i++) {
        if (this.worms[i].light >= threshold) n++;
      }
      return n;
    }

    /* ---------- Interactions ---------- */
    touch(kind, x, y, z, isDrag = false) {
      if (kind === 'roof') return this.touchRoof(x, y, z, isDrag);
      if (kind === 'water') return this.touchWater(x, z, isDrag);
      if (kind === 'stalactite') return this.tapStalactite(x);
      if (kind === 'secret') return this.touchSecret();
      return false;
    }

    tapRoof(x, y, z) {
      return this.touchRoof(x, y, z, false);
    }

    dragRoof(x, y, z) {
      return this.touchRoof(x, y, z, true);
    }

    touchRoof(x, y, z, isDrag = false) {
      this.stillTime = 0;
      const calm = this.isReducedMotion();

      /* Check if this touch meets the descending / hovering secret glowworm */
      const sec = this.secret;
      if (
        sec &&
        (sec.phase === 'hovering' || (sec.phase === 'descending' && sec.progress > 0.35)) &&
        Math.hypot(x - sec.x, y - sec.y, z - sec.z) < 1.35
      ) {
        return this.touchSecret();
      }

      const ry = y !== undefined && y !== null ? y : roofY(x, z);

      /* Spawn an outward-spreading wake ripple so nearby glowworms wake one after another */
      if (this.wakeWaves.length < 36) {
        this.wakeWaves.push({
          x,
          y: ry,
          z,
          age: 0,
          speed: calm ? 1.8 : 3.2,
          radius: isDrag ? 2.8 : 4.6,
          strength: (isDrag ? 0.82 : 0.96) * (calm ? 0.62 : 1.0),
          isSecret: false,
        });
      }

      /* On a tap (not a drag), connect glowworms into a constellation in order tapped */
      if (!isDrag) {
        const idx = this.nearestWorm(x, ry, z, 2.3);
        if (idx >= 0) {
          if (!this.draft) {
            this.draft = { nodes: [idx], idle: 0, glow: 0 };
          } else {
            const last = this.draft.nodes[this.draft.nodes.length - 1];
            if (last !== idx) this.draft.nodes.push(idx);
            this.draft.idle = 0;
          }
          const sound = this.g.sound;
          if (sound && sound.note) {
            const noteIdx = (this.draft.nodes.length - 1) % 7;
            sound.note(noteIdx, 0.055, 2.1);
          }
        }
      }
      return true;
    }

    touchWater(x, z, isDrag = false) {
      this.stillTime = 0;

      /* Check if tapping right on the secret glowworm's reflection kiss */
      const sec = this.secret;
      if (
        sec &&
        (sec.phase === 'hovering' || (sec.phase === 'descending' && sec.progress > 0.65)) &&
        Math.hypot(x - sec.x, z - sec.z) < 1.15
      ) {
        return this.touchSecret();
      }

      /* One slow ring spreads out across the cave water */
      const power = isDrag ? 0.45 : 0.78;
      this.addRing(x, z, power, isDrag ? 2.0 : 2.35);

      const sound = this.g.sound;
      if (!isDrag && sound && sound.drop) {
        sound.drop(clamp(x / 14 * 0.5 + 0.5, 0, 1));
      }

      /* Gentle single touches stay well below splash threshold (2.6) and do NOT dim glowworms.
         Fast repeated touches or vigorous splashing build energy past threshold and send a dimming wave. */
      this.splashEnergy = Math.min(8, this.splashEnergy + (isDrag ? 0.42 : 1.0));
      if (this.splashEnergy >= 2.6) {
        const excess = clamp((this.splashEnergy - 2.2) / 3.2, 0.45, 1.0);
        if (this.time - this.lastSplashWaveAt >= 0.16) {
          this.lastSplashWaveAt = this.time;
          if (this.dimWaves.length < 16) {
            this.dimWaves.push({
              x,
              z,
              age: 0,
              speed: this.isReducedMotion() ? 4.8 : 8.0,
              maxR: 32,
              strength: excess,
            });
          }
          if (sound && sound.plop) sound.plop();
        }
        /* Loud splashing gently sends the secret glowworm back up its thread */
        if (sec && (sec.phase === 'descending' || sec.phase === 'hovering')) {
          sec.phase = 'ascending';
        }
      }
      return true;
    }

    tapStalactite(index) {
      const s = this.stalactites[index];
      if (!s) return false;
      this.stillTime = 0;
      s.ring = 1;

      const sound = this.g.sound;
      if (sound && sound.note) sound.note(s.i, 0.13, 3.2);

      /* Softly wake glowworms nestled right near this stalactite */
      if (this.wakeWaves.length < 36) {
        const calm = this.isReducedMotion();
        this.wakeWaves.push({
          x: s.x,
          y: s.y - s.len * 0.3,
          z: s.z,
          age: 0,
          speed: calm ? 1.5 : 2.6,
          radius: 3.0,
          strength: calm ? 0.45 : 0.72,
          isSecret: false,
        });
      }

      /* Release a single drop from the stalactite tip */
      this.spawnDrip(s.x, Math.max(0.6, s.y - s.len), s.z);
      return true;
    }

    touchSecret() {
      const sec = this.secret;
      if (!sec || (sec.phase !== 'hovering' && sec.phase !== 'descending')) return false;
      this.stillTime = 0;
      sec.phase = 'ascending';
      sec.triggeredCount++;

      const calm = this.isReducedMotion();
      /* A slow, luminous wave of light sweeps serenely across the entire roof */
      this.wakeWaves.push({
        x: sec.x,
        y: roofY(sec.x, sec.z),
        z: sec.z,
        age: 0,
        speed: calm ? 2.4 : 4.4,
        radius: 34,
        strength: calm ? 0.55 : 1.0,
        isSecret: true,
      });

      /* One gentle ring where its light kissed the water */
      this.addRing(sec.x, sec.z, 0.95, 2.0);

      const sound = this.g.sound;
      if (sound && sound.note) sound.note(5, 0.11, 3.8);
      if (sound && sound.plop) sound.plop();
      return true;
    }

    addRing(x, z, power = 0.75, speed = 2.3) {
      if (this.rings.length >= 20) this.rings.shift();
      this.rings.push({ x, z, r: 0.12, maxR: 12.5, speed, power, age: 0 });
    }

    spawnDrip(x, y, z) {
      if (this.drips.length >= 6) return;
      this.drips.push({ x, y, z, vy: -0.35, startY: y });
    }

    /* ---------- Simulation step ---------- */
    step(dt, t) {
      if (!this.on) return;
      dt = clamp(dt, 0, 0.05);
      if (dt === 0) return;
      this.time = t !== undefined ? t : this.time + dt;
      const now = this.time;
      const calm = this.isReducedMotion();

      /* 1. Splash agitation decays steadily when water isn't being splashed */
      this.splashEnergy = Math.max(0, this.splashEnergy * Math.exp(-dt * 1.15) - dt * 0.25);

      /* 2. Stillness & recovery */
      if (this.held.size === 0) {
        this.stillTime += dt;
      } else {
        this.stillTime = 0;
      }

      const stillGoal =
        this.stillTime >= STILL_DELAY
          ? smoothstep(STILL_DELAY, STILL_DELAY + 26, this.stillTime)
          : 0;
      const stillRate = stillGoal > this.stillness ? 0.18 : 0.14 + this.splashEnergy * 0.25;
      this.stillness += (stillGoal - this.stillness) * ease(dt, stillRate);
      if (this.stillness < 0.001) this.stillness = 0;

      /* 3. Occasional single drip from the roof (does NOT disturb glowworms) */
      this.nextDrip -= dt;
      if (this.nextDrip <= 0) {
        this.nextDrip = 7.5 + this.rnd() * 7.0;
        const pick = this.rnd();
        let dx;
        let dz;
        let dy;
        if (pick < 0.55) {
          const s = this.stalactites[Math.floor(this.rnd() * this.stalactites.length)];
          dx = s.x;
          dz = s.z;
          dy = Math.max(0.8, s.y - s.len);
        } else {
          dx = (this.rnd() - 0.5) * 14;
          dz = -12 + this.rnd() * 11;
          dy = roofY(dx, dz) - 0.1;
        }
        this.spawnDrip(dx, dy, dz);
      }

      for (let i = this.drips.length - 1; i >= 0; i--) {
        const d = this.drips[i];
        d.vy -= 5.8 * dt;
        d.y += d.vy * dt;
        if (d.y <= CAVE.waterY) {
          this.drips.splice(i, 1);
          this.addRing(d.x, d.z, 0.58, 2.05);
          const sound = this.g.sound;
          if (sound && sound.drop) sound.drop(clamp(d.x / 14 * 0.5 + 0.5, 0, 1));
        }
      }

      /* 4. Water rings expand and soften */
      for (let i = this.rings.length - 1; i >= 0; i--) {
        const g = this.rings[i];
        g.age += dt;
        g.r += g.speed * dt;
        if (g.r > g.maxR) this.rings.splice(i, 1);
      }

      /* 5. Stalactite sympathetic ring decay */
      for (let i = 0; i < this.stalactites.length; i++) {
        const s = this.stalactites[i];
        if (s.ring > 0) {
          s.ring = Math.max(0, s.ring - dt * 0.42);
        }
      }

      /* 6. Constellations: auto-finish 4s after lifting off, linger ~3.5 mins, max 6 */
      let roofHeld = false;
      for (const h of this.held.values()) {
        if (h.kind === 'roof') { roofHeld = true; break; }
      }
      if (this.draft) {
        this.draft.glow = Math.min(1, this.draft.glow + dt * 0.9);
        if (!roofHeld) {
          this.draft.idle += dt;
          if (this.draft.idle >= CONSTELLATION_FINISH) {
            if (this.draft.nodes.length >= 2) {
              this.constellations.push({
                id: this.nextConstellationId++,
                nodes: this.draft.nodes.slice(),
                age: 0,
                alpha: this.draft.glow,
                maxAge: CONSTELLATION_LIFE,
              });
              while (this.constellations.length > MAX_CONSTELLATIONS) {
                this.constellations.shift();
              }
            }
            this.draft = null;
          }
        }
      }

      for (let i = this.constellations.length - 1; i >= 0; i--) {
        const c = this.constellations[i];
        c.age += dt;
        if (c.age >= c.maxAge) {
          this.constellations.splice(i, 1);
          continue;
        }
        const fadeOut = smoothstep(c.maxAge, c.maxAge - 30, c.age);
        const targetAlpha = fadeOut;
        c.alpha += (targetAlpha - c.alpha) * ease(dt, 1.5);
      }

      /* 7. Secret glowworm: descends on its silk thread after ~45s of stillness */
      const sec = this.secret;
      const hero = this.worms[sec.wormIndex];
      if (sec.phase === 'idle' && this.stillTime >= SECRET_DELAY) {
        sec.phase = 'descending';
      }
      if (sec.phase === 'descending') {
        sec.progress = Math.min(1, sec.progress + dt / 10.5);
        if (sec.progress >= 1) sec.phase = 'hovering';
      } else if (sec.phase === 'ascending') {
        sec.progress = Math.max(0, sec.progress - dt / 8.0);
        if (sec.progress <= 0) sec.phase = 'idle';
      }
      sec.swayPhase += dt * 0.55;
      const easedProg = smoothstep(0, 1, sec.progress);
      const sway = calm ? 0 : Math.sin(sec.swayPhase) * 0.08 * easedProg;
      sec.x = hero.x + sway;
      sec.z = hero.z + (calm ? 0 : Math.cos(sec.swayPhase * 0.7) * 0.05 * easedProg);
      sec.y = hero.homeY + (sec.targetY - hero.homeY) * easedProg;
      hero.y = sec.y;
      const secGlowGoal = sec.phase === 'idle' ? 0 : easedProg;
      sec.glow += (secGlowGoal - sec.glow) * ease(dt, 0.8);

      /* 8. Advance outward wake waves and splash dimming waves */
      for (let i = this.wakeWaves.length - 1; i >= 0; i--) {
        const wv = this.wakeWaves[i];
        wv.age += dt;
        const front = wv.age * wv.speed;
        const band = wv.isSecret ? 3.2 : 1.35;
        if (front - band > wv.radius) {
          this.wakeWaves.splice(i, 1);
          continue;
        }
        for (let j = 0; j < this.worms.length; j++) {
          const w = this.worms[j];
          const d = Math.hypot(w.x - wv.x, (w.y - wv.y) * 0.9, w.z - wv.z);
          if (d <= front && d <= wv.radius && d >= front - band) {
            const radial = wv.isSecret ? 1 - 0.18 * (d / wv.radius) : Math.max(0, 1 - d / wv.radius);
            const boost = wv.strength * radial;
            if (boost > w.wake) w.wake = boost;
          }
        }
      }

      for (let i = this.dimWaves.length - 1; i >= 0; i--) {
        const dw = this.dimWaves[i];
        dw.age += dt;
        const front = dw.age * dw.speed;
        const band = 2.8;
        if (front - band > dw.maxR) {
          this.dimWaves.splice(i, 1);
          continue;
        }
        for (let j = 0; j < this.worms.length; j++) {
          const w = this.worms[j];
          const d = Math.hypot(w.x - dw.x, w.z - dw.z);
          if (d <= front && d >= front - band) {
            const reach = dw.strength * (1 - 0.25 * clamp(d / dw.maxR, 0, 1));
            if (reach > w.dim) w.dim = Math.min(1, reach);
          }
        }
      }

      /* Mark worms belonging to active/finished constellations for a gentle star-glow */
      const inStar = this._inStar;
      inStar.fill(0);
      if (this.draft) {
        for (let k = 0; k < this.draft.nodes.length; k++) {
          const idx = this.draft.nodes[k];
          if (this.draft.glow > inStar[idx]) inStar[idx] = this.draft.glow;
        }
      }
      for (let c = 0; c < this.constellations.length; c++) {
        const cs = this.constellations[c];
        const a = cs.alpha * 0.72;
        for (let k = 0; k < cs.nodes.length; k++) {
          const idx = cs.nodes[k];
          if (a > inStar[idx]) inStar[idx] = a;
        }
      }

      /* 9. Update every glowworm's brightness with strict slew-rate limiting (never flashes) */
      const wakeDecay = Math.exp(-dt / TRAIL_TAU);
      const recovering = this.stillTime >= STILL_DELAY;
      const dimDecay = recovering ? Math.exp(-dt / 9.0) : Math.exp(-dt / 42.0);
      const maxDelta = (calm ? MAX_RATE * 0.65 : MAX_RATE) * dt;

      for (let i = 0; i < this.worms.length; i++) {
        const w = this.worms[i];
        w.wake *= wakeDecay;
        if (w.wake < 0.002) w.wake = 0;
        w.dim *= dimDecay;
        if (w.dim < 0.002) w.dim = 0;

        /* Base + stillness bloom (dormant worms wake up staggered so the roof gets fuller) */
        const bloom = w.shy
          ? smoothstep(w.bloomAt, Math.min(1, w.bloomAt + 0.28), this.stillness) * w.stillBoost
          : this.stillness * w.stillBoost;

        /* Gentle slow breathing twinkle (never harsh) */
        const breathAmp = calm ? 0.015 : 0.035 + 0.025 * this.stillness;
        const breath = Math.sin(now * w.speed + w.phase) * breathAmp;

        /* Dimming reduces light down toward DIM_FLOOR (28% > 25%), never pitch dark */
        const dimScale = 1 - (1 - DIM_FLOOR) * w.dim;
        let target = (w.base + bloom) * dimScale;

        /* Waking trail, constellation membership, and secret glow add serene radiance */
        target += w.wake * (w.shy ? 0.52 : 0.42);
        target += inStar[i] * 0.28;
        if (i === sec.wormIndex && sec.glow > 0.01) {
          target = Math.max(target, 0.72 + sec.glow * 0.28);
        }
        target += breath * dimScale;

        /* Enforce strict lower floor (>= DIM_FLOOR * w.base) and upper ceiling (1.0) */
        const floor = w.base * DIM_FLOOR;
        target = clamp(target, floor, 1.0);

        /* Smooth exponential approach + hard slew-rate cap so no worm changes too fast */
        const rate = target > w.light ? 1.55 : 0.95;
        const want = (target - w.light) * ease(dt, rate);
        const stepDelta = clamp(want, -maxDelta, maxDelta);
        w.light = clamp(w.light + stepDelta, 0, 1);
      }
    }
  }

  const GLOW = {
    SEED,
    COUNT,
    MAX_RATE,
    DIM_FLOOR,
    TRAIL_TAU,
    STILL_DELAY,
    SECRET_DELAY,
    CONSTELLATION_FINISH,
    CONSTELLATION_LIFE,
    MAX_CONSTELLATIONS,
    CAVE,
    STALACTITE_SPECS,
    roofY,
    makeRng,
  };

  const api = { GlowCave, GLOW };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.TG = Object.assign(root.TG || {}, api);
})(typeof window === 'undefined' ? globalThis : window);
