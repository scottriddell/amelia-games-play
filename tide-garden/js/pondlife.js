/* What lives at the lily pond: koi under the water, dragonflies above it, and lilies that open when you tap them.
   The models are in pond.js. */
(function () {
  'use strict';
  const rnd = Math.random, TAU = Math.PI * 2, NEAR = TG.WORLD.d / 2, K = TG.WORLD.k, ease = (dt, k) => 1 - Math.exp(-dt * k), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const turn = (from, to, k) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * k;

  class Pondlife {
    /* g: what the game lends us (see the bottom of game.js) */
    constructor(g) { this.g = g; this.on = false; this.koi = []; this.flies = []; this.dance = 0; this.danced = -99; this.hop = 12; }

    visit(here) {
      this.on = here === 'pond'; this.dance = 0;
      if (this.on && !this.koi.length) {
        for (let i = 0; i < 5; i++) { const m = TG.pondlife.koi(i); m.rotation.order = 'YXZ'; this.g.scene.add(m); this.koi.push({ m, i, vx: 0, vz: 0, face: rnd() * TAU, phase: rnd() * 9, leap: 0, wait: 0 }); }
        for (let i = 0; i < 3; i++) { const m = TG.pondlife.dragonfly(i); m.rotation.order = 'YXZ'; this.g.scene.add(m); this.flies.push({ m, i, vx: 0, vy: 0, vz: 0, face: 0, rate: 1, left: 0, down: false, perch: null }); }
      }
      for (const f of [...this.koi, ...this.flies]) f.m.visible = this.on; if (!this.on) return; const room = this.g.room();
      this.koi.forEach((f, i) => { f.x = (i - 2) / 2.5 * room; f.z = 7.4 + rnd() * 1.6; f.leap = f.wait = 0; }); this.flies.forEach((d, i) => { d.x = (i - 1) * 4; d.y = 2; d.z = -2; d.down = false; d.perch = null; });
    }

    /* ---------- Koi: they wander, and come to a finger in the water ---------- */
    moveKoi(dt, t) {
      const { shore, touches } = this.g, room = this.g.room(), f0 = [...touches.values()].find(f => (f.kind === 'sea' || f.kind === 'thing') && shore.depth(f.x, f.z) > .4);
      if ((this.hop -= dt) < 0) { this.hop = 14 + rnd() * 18; this.leap(this.koi[Math.floor(rnd() * 5)]); }
      for (const f of this.koi) {
        const lo = NEAR - shore.at(f.x) + 1.25, hi = Math.max(9.3, lo + .5);
        if (f0) { const a = t * .95 + f.i / 5 * TAU, r = 1 + .3 * (f.i % 2); f.tx = f0.x + Math.cos(a) * r; f.tz = f0.z + Math.sin(a) * r * .8; f.wait = 0; }
        else if ((f.wait -= dt) < 0 || Math.hypot(f.tx - f.x, f.tz - f.z) < .4) { f.wait = 6 + rnd() * 7; f.tx = (rnd() - .5) * 2 * room; f.tz = lo + rnd() * (hi - lo); }
        const dx = f.tx - f.x, dz = clamp(f.tz, lo, hi) - f.z, d = Math.hypot(dx, dz) || 1, sp = f0 ? clamp(d * 2.2, .5, 5.5) : clamp(d * .5, .3, .8), [sx, sz] = shore.swirl(f.x, f.z);
        let wx = dx / d * sp + sx, wz = dz / d * sp + sz - shore.speedAt(f.x) * .35;
        for (const o of this.koi) if (o !== f) { const ex = f.x - o.x, ez = f.z - o.z, e = Math.hypot(ex, ez) || .01; if (e < 1) { wx += ex / e * (1 - e) * 1.8; wz += ez / e * (1 - e) * 1.8; } }
        const k = ease(dt, f0 ? 3.6 : 1.3); f.vx += (wx - f.vx) * k; f.vz += (wz - f.vz) * k; f.x = clamp(f.x + f.vx * dt, -room - 2, room + 2); f.z += f.vz * dt;
        /* stay where the water is deep enough */
        if (f.z < lo) f.z += (lo - f.z) * ease(dt, 7); if (f.z > hi + 1) f.z += (hi + 1 - f.z) * ease(dt, 3);
        const v = Math.hypot(f.vx, f.vz); if (v > .08) f.face = turn(f.face, Math.atan2(f.vx, f.vz), ease(dt, 4)); f.phase += dt * (3 + v * 4.5); f.m.userData.swim(f.phase, .75 + Math.min(.5, v * .25));
        let y = .13, pitch = 0, tall = .5; if (f.leap > 0) { f.leap = Math.max(0, f.leap - dt * 1.05); const q = 1 - f.leap; y += Math.sin(q * Math.PI) * 1.7; pitch = -Math.cos(q * Math.PI) * 1.05; tall = .5 + .5 * Math.min(1, Math.sin(q * Math.PI) * 3); if (!f.leap) this.splash(f.x, f.z); }
        f.m.position.set(f.x, y, f.z); f.m.rotation.set(pitch, f.face, 0); f.m.scale.set(1.25, 1.25 * tall, 1.25);   // flattened a little under the water, which is only shallow
      }
    }
    leap(f) { if (f.leap || this.g.shore.depth(f.x, f.z) < 1) return; f.leap = 1; this.splash(f.x, f.z, .6); }
    splash(x, z, k = 1) { this.g.ripples.poke(x, z, .5 * k, .035); this.g.sound.plop(); for (let i = 0; i < 6 * k; i++) this.g.addLoose(x + (rnd() - .5) * .5, z + (rnd() - .5) * .5, (rnd() - .5) * 3, (rnd() - .5) * 3, .06 + rnd() * .08); }

    /* ---------- Dragonflies: they settle on lilies, stones and lanterns, and on a finger that keeps still ---------- */
    perches() {
      const { things, pearls } = this.g, list = [], { lamps } = this.g.place(), room = this.g.room();
      for (const o of things) if (o.flat && !o.worn && !o.fly) list.push({ key: o, ok: () => things.includes(o) && !o.worn && o.d.held < 0, at: () => { const q = o.d.p[0]; return [q.x, q.y + (o.open ? .2 + .28 * (1 - o.bloom * .55) : .12), q.z]; } });
      for (const p of pearls) list.push({ key: p, ok: () => pearls.includes(p), at: () => [p.m.position.x, p.r * .88, p.m.position.z] });
      for (const l of lamps) list.push({ key: l, ok: () => true, at: () => [l.position.x * K, 1.3 * K * l.scale.y, l.position.z * K] });
      return list.filter(p => Math.abs(p.at()[0]) < room + 1 && !this.flies.some(d => d.perch && d.perch.key === p.key));
    }
    moveFlies(dt, t) {
      const { touches, view } = this.g, night = view.look.uNight.value;
      for (const f of touches.values()) { if (Math.hypot(f.x - (f.sx0 ?? 99), f.z - (f.sz0 ?? 99)) > .18) { f.sx0 = f.x; f.sz0 = f.z; f.calm = 0; } else f.calm += dt; }
      const quiet = [...touches.values()].find(f => f.calm > .8 && ['sand', 'sea', 'pearl', 'tap', 'pop'].includes(f.kind));
      if (quiet && !this.dance && !this.flies.some(d => d.perch && d.perch.key === quiet)) {
        const d = this.flies.reduce((a, b) => Math.hypot(a.x - quiet.x, a.z - quiet.z) < Math.hypot(b.x - quiet.x, b.z - quiet.z) ? a : b);
        /* just above the fingertip, where the finger doesn't hide it */
        d.perch = { key: quiet, ok: () => [...touches.values()].includes(quiet) && quiet.calm > 0, at: () => [quiet.x, .5, quiet.z - .6], finger: true }; d.down = false; d.left = 99;
      }
      for (const d of this.flies) {
        if (!d.perch || !d.perch.ok() || (d.down && (d.left -= dt) < 0)) { const all = this.perches(); if (d.perch && d.down) d.vy += 2.2; d.perch = all.length ? all[Math.floor(rnd() * all.length)] : null; d.down = false; d.left = 6 + rnd() * 9; }
        let [x, y, z] = d.perch ? d.perch.at() : [0, 2, 0];
        if (this.dance > 0) { const a = t * 1.9 + d.i / 3 * TAU; x = Math.cos(a) * 3.4; z = .2 + Math.sin(a) * 2.2; y = 1.7 + Math.sin(a * 2) * .5; d.down = false; }
        const dx = x - d.x, dy = y - d.y, dz = z - d.z, far = Math.hypot(dx, dy, dz);
        if (d.down) { const k = ease(dt, 14); d.x += dx * k; d.y += dy * k; d.z += dz * k; d.vx = d.vy = d.vz = 0; d.rate += (0 - d.rate) * ease(dt, 7); }
        else {
          /* quick darts with little pauses between them, higher in the middle of a trip. One that's been called comes straight over. */
          const called = d.perch && d.perch.finger, dart = called ? 1.4 : .55 + .75 * Math.max(0, Math.sin(t * 1.7 + d.i * 2.1)), sp = clamp(far * 2.2, .35, this.dance > 0 ? 7 : 4.6 * dart), lift = Math.min(1.1, far * .35) + .08 * Math.sin(t * 5 + d.i), k = ease(dt, 4.5), l = far || 1;
          d.vx += (dx / l * sp - d.vx) * k; d.vz += (dz / l * sp - d.vz) * k; d.vy += ((dy + lift) * 2.4 - d.vy) * k; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; d.rate += (1 - d.rate) * ease(dt, 9);
          if (far < (called ? .3 : .16) && !(this.dance > 0)) { d.down = true; if (d.perch && d.perch.finger) this.g.sound.note(4 + d.i, .05, 2.2); } if (Math.hypot(d.vx, d.vz) > .3) d.face = turn(d.face, Math.atan2(d.vx, d.vz), ease(dt, 7));
        }
        d.m.position.set(d.x, Math.max(.05, d.y), d.z); d.m.rotation.set(-d.rate * .12, d.face, 0); d.m.scale.setScalar(1.3); d.m.userData.flap(t + d.i, d.rate); d.m.userData.glow.emissiveIntensity = night * (1.1 + .5 * Math.sin(t * 1.8 + d.i * 2)) + (this.dance > 0 ? .5 : 0);
      }
    }

    /* ---------- Lilies ---------- */
    moveLilies(dt) {
      const night = this.g.view.look.uNight.value;
      for (const o of this.g.things) if (o.open) { if (Math.abs(o.goal - o.bloom) > .002) { o.bloom += (o.goal - o.bloom) * ease(dt, 2); o.open(o.bloom); } o.glow.emissiveIntensity = o.bloom * (night * 1.5 + (this.dance > 0 ? .8 : 0)); }
    }
    touchLily(o) {
      o.goal = o.goal ? 0 : 1; const all = this.g.things.filter(q => q.open), n = all.filter(q => q.goal).length; this.g.sound.note(o.goal ? n : 0, .08, 2.8); if (!o.goal) return; const q = o.d.p[0]; this.g.burst(q.x, q.y + .3, q.z, 6, .8, 1.5);
      /* every lily open: the whole pond celebrates */
      if (n === all.length && this.g.time() - this.danced > 20) { this.danced = this.g.time(); this.dance = 9; this.g.sound.run(); this.g.cheer(2.4); this.koi.forEach((f, i) => setTimeout(() => this.on && this.leap(f), 500 + i * 420)); }
    }

    /* A tap in the water makes a fish under it leap; a tap on a dragonfly sends it off */
    tap(ray, x, z) {
      if (!this.on) return false; const at = new THREE.Vector3();
      for (const d of this.flies) if (ray.distanceToPoint(at.set(d.x, d.y, d.z)) < .5) { d.down = false; d.perch = null; d.vy = 3.5; this.g.sound.note(5 + d.i, .06, 1.8); return true; }
      const f = this.koi.find(q => Math.hypot(q.x - x, q.z - z) < .75); if (f) this.leap(f); return false;
    }
    /* the koi pond has lilies too, but its own koi and no dragonflies */
    step(dt, t) { this.dance = Math.max(0, this.dance - dt); this.moveLilies(dt); if (!this.on) return; this.moveKoi(dt, t); this.moveFlies(dt, t); }
  }
  TG.Pondlife = Pondlife;
})();
