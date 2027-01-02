/* The sea's edge. 256 little springs side by side, so a pull in one spot travels along the beach.
   No drawing in here, so the tests can run it in Node. All distances are in world units. */
(function (root) {
  'use strict';
  /* Sand that can be drawn on: x -15.5..15.5, z -9.8 (palace) .. 9.8 (viewer). k: how much bigger the palace and view are
     than their original plan, while the rake, pearls and animals stay the same size. */
  const WORLD = { w: 31, d: 19.6, k: 1.4 }, SIDE = WORLD.w / 2, NEAR = WORLD.d / 2;
  const N = 256, REST = 4.4, LOW = 0.5, HIGH = 16.2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  class Shore {
    constructor() {
      this.reach = new Float32Array(N).fill(REST);   // how far up the beach the sea comes, from the viewer's side
      this.vel = new Float32Array(N);
      this.grabs = new Map();
      this.time = 0; this.push = 0; this.fall = 0;
    }
    index(x) { return clamp((x / WORLD.w + 0.5) * (N - 1), 0, N - 1); }
    at(x, list = this.reach) { const u = this.index(x), i = Math.floor(u), j = Math.min(N - 1, i + 1); return list[i] + (list[j] - list[i]) * (u - i); }
    speedAt(x) { return this.at(x, this.vel); }
    /* Is this spot under water? Positive means how deep into the sea it is. */
    depth(x, z) { return this.at(x) - (WORLD.d / 2 - z); }
    resting() { return REST + 0.5 * Math.sin(this.time * 0.56) + 0.2 * Math.sin(this.time * 0.23 + 1); }

    grab(id, x, z) { const y = WORLD.d / 2 - z; this.grabs.set(id, { x, y, y0: y, edge0: this.at(x), vy: 0, still: 0, charge: 0 }); }
    move(id, x, z, dt = 1 / 60) {
      const g = this.grabs.get(id); if (!g) return; const y = WORLD.d / 2 - z, step = Math.hypot(x - g.x, y - g.y);
      g.vy += ((y - g.y) / Math.max(dt, 0.004) - g.vy) * 0.4; g.x = x; g.y = y;
      if (step > 0.05) { g.still = 0; }
    }
    /* Letting go. A gathered wave rushes in, and a flick carries on. Returns how big it was, 0..1. */
    release(id) {
      const g = this.grabs.get(id); if (!g) return 0; this.grabs.delete(id);
      const kick = g.charge * g.charge * 24 + clamp(g.vy, -16, 16) * 0.45 * (g.still < 0.12 ? 1 : 0);
      for (let i = 0; i < N; i++) this.vel[i] += kick * this.bump(i, g.x, 6);
      return clamp(Math.abs(kick) / 24, 0, 1);
    }
    bump(i, x, wide) { const d = (i / (N - 1) - 0.5) * WORLD.w - x; return Math.exp(-(d * d) / (wide * wide)); }

    step(dt) {
      dt = Math.min(dt, 0.05); this.time += dt; const sub = 5, h = dt / sub, rest = this.resting(), r = this.reach, v = this.vel;
      for (const g of this.grabs.values()) {
        g.still += dt; if (g.still > 0.3) { g.charge = Math.min(1, g.charge + dt / 2); g.vy = 0; } else g.charge = Math.max(0, g.charge - dt * 0.8);
        g.goal = clamp(g.edge0 + (g.y - g.y0) - g.charge * 3, LOW, HIGH);
      }
      for (let k = 0; k < sub; k++) {
        for (let i = 0; i < N; i++) {
          const l = r[i ? i - 1 : 0], n = r[i < N - 1 ? i + 1 : N - 1];
          let a = (rest - r[i]) * 1.5 - v[i] * 1.2 + (l + n - 2 * r[i]) * 4200;
          if (r[i] > HIGH) a -= (r[i] - HIGH) * 60 + Math.max(0, v[i]) * 8;
          if (r[i] < LOW) a += (LOW - r[i]) * 60;
          for (const g of this.grabs.values()) { const w = this.bump(i, g.x, 5.2); a += w * ((g.goal - r[i]) * 42 - v[i] * 9); }
          v[i] += a * h;
        }
        for (let i = 0; i < N; i++) r[i] += v[i] * h;
      }
      let up = 0, down = 0; for (let i = 0; i < N; i++) { if (v[i] > 0) up += v[i]; else down -= v[i]; }
      this.push = up / N; this.fall = down / N;
    }
  }

  /* Seaweed and shells: points joined like a necklace. Water carries them, sand holds them still. */
  class Drifter {
    constructor(x, z, links, gap, turn = 0) {
      this.gap = gap; this.held = -1; this.p = [];
      for (let i = 0; i < links; i++) { const px = x + Math.cos(turn) * gap * i, pz = z + Math.sin(turn) * gap * i; this.p.push({ x: px, z: pz, ox: px, oz: pz, y: 0 }); }
    }
    near(x, z) { let best = { d: Infinity, i: -1 }; this.p.forEach((q, i) => { const d = Math.hypot(q.x - x, q.z - z); if (d < best.d) best = { d, i }; }); return best; }
    step(dt, shore, t, seed) {
      dt = Math.min(dt, 0.05);
      this.p.forEach((q, i) => {
        if (i === this.held) return;
        const wet = shore.depth(q.x, q.z), floating = wet > 0.15; let vx = (q.x - q.ox) / dt, vz = (q.z - q.oz) / dt;
        if (floating) {
          const flow = -shore.speedAt(q.x) * 1.15 * Math.exp(-wet * 0.1);     // the sea coming in moves towards the palace (-z)
          const k = 1 - Math.exp(-dt * 3.2);
          vx += (Math.sin(t * 0.7 + seed * 9 + i * 0.55) * 0.32 - vx) * k; vz += (flow + Math.cos(t * 0.55 + seed * 5 + i * 0.5) * 0.22 - vz) * k;
          const far = NEAR - 1, wide = SIDE - 3.5; if (q.z > far) vz -= (q.z - far) * dt * 3; if (Math.abs(q.x) > wide) vx -= Math.sign(q.x) * (Math.abs(q.x) - wide) * dt * 3;
        } else { const k = Math.exp(-dt * 11); vx *= k; vz *= k; if (Math.hypot(vx, vz) < 0.02) vx = vz = 0; }
        const sp = Math.hypot(vx, vz), cap = sp > 14 ? 14 / sp : 1;
        q.ox = q.x; q.oz = q.z; q.x = clamp(q.x + vx * cap * dt, 0.4 - SIDE, SIDE - 0.4); q.z = clamp(q.z + vz * cap * dt, 2 - NEAR, NEAR + 2);
      });
      for (let k = 0; k < 6; k++) for (let i = 1; i < this.p.length; i++) {
        const a = this.p[i - 1], b = this.p[i], dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 1e-4, off = (d - this.gap) / d;
        const wa = i - 1 === this.held ? 0 : i === this.held ? 1 : 0.5, wb = 1 - wa;
        a.x += dx * off * wa; a.z += dz * off * wa; b.x -= dx * off * wb; b.z -= dz * off * wb;
        /* felt is springy: it curves, but never folds flat on itself */
        for (const [far, least] of [[2, 1.82], [4, 3.1]]) {
          const c = this.p[i - 1 + far]; if (!c) continue; const ex = c.x - a.x, ez = c.z - a.z, e = Math.hypot(ex, ez) || 1e-4, min = this.gap * least; if (e >= min) continue;
          const push = (min - e) / e, ca = i - 1 === this.held ? 0 : i - 1 + far === this.held ? 1 : 0.5, cc = 1 - ca; a.x -= ex * push * ca; a.z -= ez * push * ca; c.x += ex * push * cc; c.z += ez * push * cc;
        }
      }
    }
    hold(i, x, z) { this.held = i; const q = this.p[i]; q.ox = q.x; q.oz = q.z; q.x = clamp(x, 0.4 - SIDE, SIDE - 0.4); q.z = clamp(z, 2 - NEAR, NEAR + 1); }
    drop() { const q = this.p[this.held]; if (q) { q.ox = q.x; q.oz = q.z; } this.held = -1; }
  }

  const api = { WORLD, N, REST, LOW, HIGH, Shore, Drifter };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.TG = Object.assign(root.TG || {}, api);
})(typeof window === 'undefined' ? globalThis : window);
