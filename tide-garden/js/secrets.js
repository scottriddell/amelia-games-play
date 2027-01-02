/* Things to stumble upon. Nothing on screen points them out, nothing counts them, and none of them can go wrong. */
(function () {
  'use strict';
  const T = THREE, rnd = Math.random, TAU = Math.PI * 2, K = TG.WORLD.k, NEAR = TG.WORLD.d / 2;

  /* A handful of small things in the air (sparkles, hearts), drawn in one go */
  class Drift {
    constructor(scene, geo, mat, n) { this.m = new T.InstancedMesh(geo, mat, n); this.m.frustumCulled = false; this.m.renderOrder = 6; this.m.visible = false; scene.add(this.m); this.list = Array.from({ length: n }, () => ({ life: 0 })); this.i = 0; this.o = new T.Object3D(); }
    add(x, y, z, vx, vy, vz, r, life, fall = 0) { Object.assign(this.list[this.i++ % this.list.length], { x, y, z, vx, vy, vz, r, life, full: life, fall, a: rnd() * TAU }); this.m.visible = true; }
    step(dt) {
      if (!this.m.visible) return; let any = false;
      this.list.forEach((p, i) => {
        p.life -= dt; const k = Math.max(0, p.life) / (p.full || 1); if (p.life > 0) { any = true; p.vy -= p.fall * dt; p.x += (p.vx + Math.sin(p.a + p.life * 2.2) * .25) * dt; p.y += p.vy * dt; p.z += p.vz * dt; }
        /* leaning back, so they face the camera above */
        this.o.position.set(p.x || 0, k ? p.y : -9, p.z || 0); this.o.rotation.set(-.72, Math.sin(p.a + p.life * 1.6) * .5, Math.sin(p.a * 2 + p.life * 2) * .3); this.o.scale.setScalar(Math.max(.001, p.r * Math.min(1, k * 2.4, (1 - k) * 7))); this.o.updateMatrix(); this.m.setMatrixAt(i, this.o.matrix);
      });
      this.m.instanceMatrix.needsUpdate = true; this.m.visible = any;
    }
  }

  class Secrets {
    /* g: what the game lends us (see the bottom of game.js) */
    constructor(g) {
      this.g = g; const { treasures, toys } = TG;
      this.sparks = new Drift(g.scene, treasures.sparkGeometry(), new T.MeshBasicMaterial({ color: new T.Color(1.9, 1.6, 1.05) }), 90);
      this.hearts = new Drift(g.scene, treasures.heartGeometry(), toys.felt(0xf27fa8, { emissive: 0xd0406f, emissiveIntensity: .35 }), 40);
      this.flies = Array.from({ length: 26 }, () => ({ a: rnd() * 90, b: rnd() * 90, x: (rnd() - .5) * 17, z: -6.5 + rnd() * 9 })); this.flyLeft = 0; this.flyMat = new T.MeshBasicMaterial({ color: 0 });
      this.fly = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), this.flyMat, this.flies.length); this.fly.frustumCulled = false; this.fly.visible = false; g.scene.add(this.fly); this.o = new T.Object3D();
      this.jellies = []; this.quiet = 0; this.stirred = 0; this.starWait = 0; this.spots = []; this.glint = 4; this.dug = 0; this.found = 0; try { this.found = +localStorage.getItem('tg-found') || 0; } catch {}
      this.crab = null; this.lines = [];
    }
    burst(x, y, z, n = 14, wide = 1.6, up = 2.6) { if (this.g.view.still) n = Math.ceil(n / 3); for (let i = 0; i < n; i++) { const a = rnd() * TAU, v = (.3 + rnd() * .7) * wide; this.sparks.add(x, y, z, Math.cos(a) * v, up * (.5 + rnd() * .7), Math.sin(a) * v, .09 + rnd() * .12, .8 + rnd() * .8, 3.2); } }
    love(x, y, z, n = 7) { for (let i = 0; i < n; i++) this.hearts.add(x + (rnd() - .5) * 1.1, y + rnd() * .3, z + (rnd() - .5) * .6, (rnd() - .5) * .5, .7 + rnd() * .5, 0, .2 + rnd() * .2, 1.8 + rnd() * 1.2); }

    /* ---------- Treasure: a few things are always buried somewhere on this screen ---------- */
    bury(n = 4) {
      for (let tries = 0; this.spots.length < n && tries < 60; tries++) { const x = (rnd() - .5) * 2 * (this.g.room() - .5), z = -5 + rnd() * 7.5; if ([...this.g.solids(), ...this.g.pearls.map(p => [p.m.position.x, p.m.position.z, p.r]), ...this.spots.map(s => [s.x, s.z, 1.5])].every(([a, b, r]) => Math.hypot(a - x, b - z) > r + 1.1)) this.spots.push({ x, z, rub: 0 }); }
    }
    newPlace() { this.spots.length = 0; this.bury(); this.lines.length = 0; this.flyLeft = 0; if (this.crab) this.crab.left = 0; this.starWait = 6; this.g.place().lamps.forEach(l => { l.userData.rang = -99; l.userData.ring = 0; }); }
    dig(x, z, half, long) {
      for (let i = this.spots.length - 1; i >= 0; i--) { const s = this.spots[i]; if (Math.hypot(s.x - x, s.z - z) > half + .3) continue; s.rub += long; if (s.rub < .45) continue; this.spots.splice(i, 1); this.dug++;
        if (this.dug % 3 === 2) { this.callCrab(s.x, s.z); } else this.give(s.x, .1, s.z, s.x + (rnd() - .5) * .8, s.z + .9, 1.5); }
    }
    give(x0, y0, z0, x1, z1, high) {
      const kind = TG.treasures.KINDS[this.found++ % TG.treasures.KINDS.length]; try { localStorage.setItem('tg-found', this.found); } catch {}
      const o = this.g.addThing(TG.treasures.make(kind), x1, z1, .55); o.treasure = true; o.fly = { k: 0, x0, y0, z0, x1, z1, high }; this.burst(x0, y0 + .3, z0); this.g.sound.found(); const old = this.g.things.filter(q => q.treasure && !q.worn && q !== o && q.d.held < 0); if (old.length > 7) this.g.dropThing(old[0]); return o;
    }

    /* ---------- A shy crab, who was only having a nap ---------- */
    callCrab(x, z) {
      if (!this.crab) { this.crab = { m: TG.treasures.crab(), left: 0 }; this.g.scene.add(this.crab.m); } const c = this.crab; c.x = x; c.z = z; c.left = 14; c.age = 0; c.way = x > 0 ? 1 : -1; c.walk = 0; this.burst(x, .3, z, 6, 1); this.g.sound.scuttle();
    }
    moveCrab(dt, t) {
      const c = this.crab; if (!c) return; c.m.visible = c.left > 0; if (!c.m.visible) return; c.left -= dt; c.age += dt;
      const peek = Math.min(1, c.age * 2.5), run = c.age > 1.5 && Math.sin(c.age * 1.7) > -.35 ? 1 : 0; if (run) { c.x += c.way * 2.1 * dt; c.z += .35 * dt; c.walk += dt * 22; } if (Math.abs(c.x) > this.g.room() + 3 || this.g.shore.depth(c.x, c.z) > .5) c.left = Math.min(c.left, .4);
      const u = c.m.userData; c.m.position.set(c.x, (peek - 1) * .6 + Math.abs(Math.sin(c.walk)) * .05 * run, c.z); c.m.scale.setScalar(Math.max(.01, 1.75 * Math.min(1, c.left * 2.5))); c.m.rotation.y = Math.sin(t * .8) * .15;
      u.legs.forEach((l, i) => { l.rotation.x = Math.sin(c.walk + i * 2.1) * .4 * run; }); u.claws.forEach((l, i) => { l.rotation.x = run ? 0 : -.35 - Math.sin(t * 7 + i * 2) * .25; });
    }

    /* ---------- A heart drawn in the sand ---------- */
    drew(line) {
      const now = performance.now(); this.lines = this.lines.filter(l => now - l.at < 6000).slice(-1); this.lines.push({ at: now, p: line }); const long = l => { let s = 0; for (let i = 1; i < l.length; i++) s += Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]); return s; };
      for (const use of [[this.lines.at(-1).p], this.lines.map(l => l.p)]) {
        if (use.reduce((s, l) => s + long(l), 0) < 3.5 || !TG.isHeart(use)) continue; this.lines.length = 0;
        for (const l of use) for (let i = 1; i < l.length; i++) { const [ax, ay] = l[i - 1], [bx, by] = l[i], d = Math.hypot(bx - ax, by - ay); if (d > .01) this.g.ground.stroke(ax, ay, bx, by, (bx - ax) / d, (by - ay) / d, .3, 1, 1.15, 1); }
        const all = use.flat(), step = Math.max(1, Math.floor(all.length / 22)); for (let i = 0; i < all.length; i += step) this.love(all[i][0], .2, NEAR - all[i][1], 1); this.g.sound.chord(); this.g.cheer(2.4); return true;
      }
    }

    /* ---------- Taps on the scenery ---------- */
    tap(ray) {
      const at = new T.Vector3(), { lamps, star } = this.g.place();
      for (let i = 0; i < lamps.length; i++) { const p = lamps[i].position; if (ray.distanceToPoint(at.set(p.x * K, .8 * K, p.z * K)) < .95) { this.ring(lamps[i], i); return true; } }
      for (const j of this.jellies) if (j.size > .5 && ray.distanceToPoint(at.copy(j.m.position)) < .75) { j.shine = 1; j.vx += (rnd() - .5) * 3; j.vz += 1.5; this.g.sound.note(j.i + 1, .09, 2.6); return true; }
      if (ray.distanceToPoint(at.set(star.x * K, star.y * K, star.z * K)) < 2.4) { this.wakeStar(); return true; } return false;
    }
    /* Each lantern has its own note. Ring every one you can see, and the fireflies come. */
    ring(lamp, i) {
      const u = lamp.userData, now = this.g.time(); u.ring = 1; u.rang = now; this.g.sound.note(i * 2 % 6, .1, 3.2); const near = this.g.place().lamps.filter(l => Math.abs(l.position.x * K) < this.g.room() + 1.6);
      if (this.flyLeft < 5 && near.every(l => now - l.userData.rang < 15)) { this.flyLeft = 50; near.forEach(l => { l.userData.rang = -99; }); setTimeout(() => this.g.sound.chord(), 500); this.g.cheer(1.5); }
    }
    moveFlies(dt, t) {
      this.flyLeft = Math.max(0, this.flyLeft - dt); const show = Math.min(1, this.flyLeft / 6, (50 - this.flyLeft) / 3 + .02); this.fly.visible = this.flyLeft > 0; if (!this.fly.visible) return; this.flyMat.color.setRGB(2.7 * show, 2.1 * show, .75 * show);
      this.flies.forEach((f, i) => { const s = .055 + .05 * Math.max(0, Math.sin(t * 1.3 + f.a)); this.o.position.set(f.x + Math.sin(t * .23 + f.a) * 2.4 + Math.sin(t * .61 + f.b) * .8, .9 + Math.sin(t * .47 + f.b) * .6 + Math.sin(t * .9 + f.a) * .25, f.z + Math.cos(t * .27 + f.b) * 2); this.o.rotation.set(0, 0, 0); this.o.scale.setScalar(s * show); this.o.updateMatrix(); this.fly.setMatrixAt(i, this.o.matrix); }); this.fly.instanceMatrix.needsUpdate = true;
    }
    /* The heart of each place answers when a wave reaches it, or when it's tapped */
    wakeStar() { if (this.starWait > 0) return; this.starWait = 5; const s = this.g.place().star; for (let i = 0; i < 5; i++) setTimeout(() => this.burst((s.x + (rnd() - .5) * 4) * K, (s.y * .6 + rnd()) * K, (s.z + 1) * K, 7, 1, 2), i * 130); this.g.sound.run(); this.g.place().lamps.forEach(l => { l.userData.ring = Math.max(l.userData.ring || 0, .8); }); this.g.cheer(1.2); }

    /* ---------- A quiet sea at night has visitors ---------- */
    moveJellies(dt, t) {
      const { g } = this, night = g.view.goal === 'night' && !g.shore.full /* not in with the koi */, sea = [...g.touches.values()].some(f => f.kind === 'sea'); this.quiet = night && !sea && g.shore.push < 3 ? this.quiet + dt : night ? Math.max(0, Math.min(this.quiet, 9) - dt * (sea ? 1 : 3)) : 0; const out = night && this.quiet > 9;
      if (out && !this.jellies.length) for (let i = 0; i < 5; i++) { const m = TG.treasures.jelly(); m.visible = false; g.scene.add(m); this.jellies.push({ m, i, size: 0, x: 0, z: 0, vx: 0, vz: 0, shine: 0, seed: rnd() * 9 }); }
      this.jellies.forEach((j, i) => {
        const want = (out ? this.quiet > 9 + i * 1.6 : j.size > .5 && night && this.quiet > 5) ? 1 : 0; if (j.size < .02) { j.m.visible = false; if (!want) { j.size = 0; return; } j.x = (i - 2) / 2.6 * g.room() + (rnd() - .5) * 2; j.z = NEAR - g.shore.at(j.x) + 1.8 + rnd() * 2.2; j.vx = j.vz = 0; }
        j.size += (want - j.size) * (1 - Math.exp(-dt * 1.1)); j.m.visible = true; const beat = .5 + .5 * Math.sin(t * 1.5 + j.seed), home = NEAR - g.shore.at(j.x) + 1.7 + (i % 3) * .8, k = 1 - Math.exp(-dt * 1.3), [sx, sz] = g.shore.swirl(j.x, j.z); j.vx += (Math.sin(t * .17 + j.seed * 3) * .45 + sx - j.vx) * k; j.vz += ((home - j.z) * .6 + sz - j.vz) * k; j.x = Math.max(-g.room(), Math.min(g.room(), j.x + j.vx * dt)); j.z += j.vz * dt;
        j.shine *= Math.exp(-dt * 1.2); j.m.position.set(j.x, g.seaY(j.x, j.z) - .55 * (1 - j.size) + .02 + beat * .05, j.z); j.m.rotation.set(Math.sin(t * .6 + j.seed) * .12, j.seed + t * .1, Math.cos(t * .5 + j.seed) * .12); j.m.scale.setScalar(1.15 * j.size + .001); j.m.userData.pulse(beat); j.m.userData.glow.forEach((m, n) => { m.emissiveIntensity = (.55 + .35 * beat + j.shine * 2.2) * j.size * (n === 1 ? 1.7 : .6); });   // brightest in the four rings on top
      });
    }

    step(dt, t) {
      const { g } = this, w = g.shore.whirl; this.sparks.step(dt); this.hearts.step(dt); this.moveFlies(dt, t); this.moveJellies(dt, t); this.moveCrab(dt, t);
      for (const l of g.place().lamps) if (l.userData.ring > 0) { l.userData.ring = Math.max(0, l.userData.ring - dt * .5); l.rotation.z = Math.sin(t * 13) * .09 * l.userData.ring; }
      /* keep the whirlpool going, and it gives something up */
      this.stirred = w.power > .8 ? this.stirred + dt : Math.min(0, this.stirred + dt); if (this.stirred > 1.3) { this.stirred = -7; const x = Math.max(-g.room() + 1, Math.min(g.room() - 1, w.x + (rnd() - .5) * 3)); this.give(w.x, .2, w.z, x, Math.max(-4.5, NEAR - g.shore.at(x) - 2 - rnd() * 1.5), 3.4); }
      this.starWait = Math.max(0, this.starWait - dt); if (g.shore.at(0) > 16 && g.shore.speedAt(0) > 0) { if (!this.starWait) { this.wakeStar(); this.starWait = 12; } this.fresh = true; } else if (this.fresh && g.shore.at(0) < 7) { this.fresh = false; this.bury(); }   // a big wave brings new things to find
      if ((this.glint -= dt) < 0 && this.spots.length) { this.glint = 2.5 + rnd() * 4; const s = this.spots[Math.floor(rnd() * this.spots.length)]; if (g.shore.depth(s.x, s.z) < 0) for (let i = 0; i < 3; i++) this.sparks.add(s.x + (rnd() - .5) * .5, .12, s.z + (rnd() - .5) * .4, 0, .25, 0, .1 + rnd() * .09, 1.1 + i * .25); }
    }
  }
  TG.Secrets = Secrets;
})();
