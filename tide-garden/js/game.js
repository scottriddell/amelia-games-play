/* Touch, tide, foam, seaweed, pearls and the axolotl, every frame. */
(function () {
  'use strict';
  const T = THREE, { WORLD, Shore, Drifter, Ground, Ripples, View, toys, sound } = TG, $ = s => document.querySelector(s), rnd = Math.random;
  const K = WORLD.k, SIDE = WORLD.w / 2, NEAR = WORLD.d / 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), side = x => clamp(x, -SIDE, SIDE), up = z => NEAR - z, canvas = $('#c');
  let view; try { view = new View(canvas); } catch (e) { $('#oops').hidden = false; console.error(e); return; }
  /* scene holds everything outdoors, so the glowworm cave can hide the lot at once */
  toys.init(); const scene = new T.Group(), shore = new Shore(), ground = new Ground(view.r), ripples = new Ripples(view.r); view.scene.add(scene);
  const beach = [ground.sandMesh(view.look), ground.seaMesh(view.look, null)]; scene.add(...beach); ground.seaUniforms.uRipple = ripples.out; beach[1].material.uniforms.uRipple = ripples.out;
  /* The koi pond has no beach, and its own water (made the first time someone goes there) */
  let water = null; const poke = (x, z, force, r = .03) => shore.full ? water.poke(x, z, force * -.9, r * WORLD.w * .32) : ripples.poke(x, z, force, r);
  /* Three sizes of each. Every rake keeps the same gap between its teeth, so patterns made with different ones match.
     Flower patterns draw eight at once, so they use smaller ones (petal). */
  const TOOLS = {
    rake: [{ half: .36, tines: 3, petal: 3 }, { half: .84, tines: 7, petal: 5 }, { half: 1.56, tines: 13, petal: 9 }],
    finger: [{ half: .16, tines: 1, amp: .8 }, { half: .28, tines: 1, amp: 1 }, { half: .55, tines: 1, amp: 1.7 }], pearl: [{ r: .28 }, { r: .46 }, { r: .85 }],
  };
  let tool = 'rake', size = 1, flower = false, t = 0, last = 0, stir = 0, raking = 0, rakeX = 0;

  /* ---------- Places: each is made the first time someone goes there ---------- */
  const PLACES = { palace: { name: 'Shell palace', build: toys.palace, friend: toys.axolotl, stone: () => ({ geo: toys.ball(1, 1, .68, 1, 36), mat: toys.pearl() }), colors: {} }, ...TG.places };
  /* The glowworm cave has no beach, tools or friend, and it's always dark. What happens there is in js/glow.js, and how it looks in js/cave.js. */
  let glow = null, cave = null; const DARK = TG.Cave.LIGHT; PLACES.cave = { name: 'Glowworm cave', friend: () => new T.Group(), stone: () => null, colors: { day: DARK, dusk: DARK, night: DARK }, build() { glow = new TG.GlowCave({ sound, view }); cave = new TG.Cave(view, glow); const g = new T.Group(); g.userData = { lamps: [], solids: [] }; return g; } };
  let here = null, pal = null, place = null;   // here: its name. place: its scenery, lamps and stones
  function open(name) {
    const p = PLACES[name]; if (!p.made) { const group = p.build(), friend = p.friend(), u = group.userData; group.scale.setScalar(K); scene.add(group, friend); p.made = { group, friend, lamps: u.lamps, star: u.star, tick: u.tick, stone: p.stone(), solids: u.solids.map(([x, z, r]) => [x * K, z * K, r * K]) }; }
    for (const q of Object.values(PLACES)) if (q.made) q.made.group.visible = q.made.friend.visible = q === p; here = name; place = p.made; pal = place.friend; view.dress(p.colors); view.look.uPond.value = shore.calm = name === 'pond' ? 1 : 0;
    const full = shore.full = name === 'koi'; if (full) water ||= new TG.Pond(view, TG.KOI.COUNT); if (water) water.group.visible = full; for (const m of [...beach, foam]) m.visible = !full;
    /* looking further down into the pond, so there's more water and the fish are easier to see */
    view.up = full ? .86 : .69; view.fu.uSoft.value = full ? .25 : name === 'cave' ? .3 : 1; /* or the stones round the edge blur */ view.under = full ? () => water.paint() : null; if (!full) view.lamps.forEach((l, i) => l.position.set((i * 2 - 1) * 3.5 * K, 1.1 * K, -5.5 * K));
    const dark = name === 'cave'; scene.visible = !dark; if (cave) cave.group.visible = dark; if (dark !== !!view.eye) { view.eye = dark ? s => cave.fitCamera(view.cam, view.w, view.h, s) : null; view.size(); }
  }

  /* The koi pond's stones follow the sides of the screen, so they're laid again if it changes shape. Everything afloat moves in to fit. */
  function layStones() {
    shore.bank = null; if (!shore.full) return; view.place(0); const top = view.ground(view.w, 0, .25), low = view.ground(view.w, view.h, .25), b = (low.x - top.x) / (low.z - top.z), a = top.x - b * top.z, band = clamp(Math.min(top.x, low.x) * .096, .58, 1.2), in_ = band * 1.6;
    place.group.userData.edge.lay({ a, b, z0: top.z, z1: low.z }, band, place.solids.slice(0, -place.lamps.length)); shore.bank = { a: a - in_, b, z0: top.z + in_, z1: low.z - in_ }; water.u.uBank.value.set(shore.bank.a, b, shore.bank.z0, shore.bank.z1);
    place.lamps.forEach((l, i) => { const [x, z] = shore.inside(l.userData.first[0] * K, l.userData.first[1] * K, 1.1), s = place.solids.at(i - place.lamps.length); l.userData.home[0] = x / K; l.userData.home[1] = z / K; s[0] = x; s[1] = z; l.position.set(x / K, 0, z / K); });
    view.lamps.forEach((l, i) => { const p = place.lamps[i].position; l.position.set(p.x * K, 1.5, p.z * K); }); const fit = [Math.min(1, (shore.bank.a + b * 5 - 1) / 11.6), Math.min(1, (shore.bank.z1 - 1) / 7.2)];
    for (const o of things) for (const q of o.d.p) { if (o.home && !o.fitted) { q.x *= fit[0]; q.z *= fit[1]; } [q.x, q.z] = shore.inside(q.x, q.z, .9); q.ox = q.x; q.oz = q.z; }
    for (const o of things) o.fitted = true;
  }

  /* ---------- Sand ---------- */
  const CENTRE = { x: 0, y: up(-1.75) };
  function stroke(ax, ay, bx, by, d, from) {
    const k = TOOLS[tool === 'finger' ? tool : 'rake'][size], n = flower ? 8 : 1, half = k.half * (flower ? .62 : 1);
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), sp = (x, y) => n > 1 ? [CENTRE.x + (x - CENTRE.x) * c - (y - CENTRE.y) * s, CENTRE.y + (x - CENTRE.x) * s + (y - CENTRE.y) * c] : [x, y], dr = v => [v[0] * c - v[1] * s, v[0] * s + v[1] * c]; ground.stroke(...sp(ax, ay), ...sp(bx, by), ...dr(from), half, flower && k.tines > 1 ? k.petal : k.tines, k.amp || 1); } void d;
  }
  /* What's already in the sand when you arrive, and the stones: [x, z, size, rings round it] */
  const STONES = {
    palace: [[0, -1.75, .46, 3], [-7.7, -3.7, .72, 3], [-6.5, -2.5, .4, 3], [8.3, -.7, .58, 3], [-10.9, .6, .46, 3]],
    cove: [[-5.6, -2.2, .8, 4], [-4.2, -1.5, .5, 2], [-5.1, -.9, .38, 2], [6.6, -2.4, .7, 4], [1.6, .4, .46, 5], [-10.8, .4, .6, 3]],
    /* a group of three and a pair, off centre, the way raked gardens do it */
    garden: [[-5.4, -2.3, .98, 6], [-3.9, -1.5, .56, 3], [-6.1, -.9, .38, 2], [7.4, -.5, .72, 5], [8.6, -1.3, .42, 3]],
    pond: [[-7.6, -2.5, .86, 4], [-6.4, -1.4, .5, 2], [7.9, -1.6, .74, 4], [9, -.5, .42, 2]],
    koi: [], cave: [],
  };
  /* What drifts in the water. weed: [x, z, colour, turn, width, links]. small: [kind, x, z, size, colour] */
  const FLOATS = {
    palace: {
      weed: [[-9, 6.9, 0x4fae97, .3], [-3.1, 7.6, 0xc77fb0, -.2], [3.6, 6.9, 0x6cbf8a, .15, .21, 11], [9.6, 7.3, 0x3f9d9b, 2.9, .19, 10], [7.2, 2.9, 0xd98fb6, .8, .15, 8], [-10.6, 3, 0x58b48c, -.5, .18], [.4, 8.3, 0xe0a24f, .5, .16]],
      small: [['shell', -7.2, 3.4, .46, 0xf0907f], ['shell', 10.9, .9, .54, 0xe88aa0], ['shell', 2.4, 4, .42, 0xfff4e2], ['shell', -12.4, -1.2, .44, 0xbd94dc], ['shell', 5.6, 4.3, .4, 0x86c9c0], ['shell', -2.9, 4.2, .42, 0xefb368]],
    },
    cove: {
      weed: [[-9, 6.9, 0x7d8a45, .3, .22, 11], [-2.6, 7.6, 0x9a7a3e, -.2, .2, 10], [4, 6.9, 0x5f8a58, .15, .24, 12], [9.6, 7.3, 0x8f8a4a, 2.9, .2, 10], [7.4, 3, 0xb08c4c, .8, .17, 8], [-10.6, 3, 0x6a8f5c, -.5, .2]],
      small: [['shell', -7.2, 3.4, .48, 0xf1e1c6], ['shell', 10.9, .9, .54, 0xdcae94], ['shell', 2.4, 4, .42, 0xa9c0c6], ['shell', -12.4, -1.2, .44, 0xd8bd92], ['shell', 5.6, 4.3, .4, 0xf6ead6], ['shell', -2.9, 4.2, .42, 0xc99a86]],
    },
    garden: {
      weed: [[-9.4, 6.9, 0x7ea58d, .3, .15], [3.8, 7.2, 0x5f927b, .15, .17, 11], [9.8, 7.1, 0x94b291, 2.9, .15], [-10.8, 3.2, 0x6c9a80, -.5, .14, 8]],
      small: [['leaf', -6.6, 3.7, .5, 0xc8553d], ['leaf', 6.4, 3.4, .46, 0xd9893f], ['leaf', -1.2, 7.4, .5, 0xb8433b], ['leaf', 11.2, -.4, .42, 0xcf6a3c], ['blossom', -3, 4.3, .36, 0xf7cfdb], ['blossom', -3.9, 5, .3, 0xfbe6ec], ['blossom', 1.9, 4.2, .34, 0xf3b9cb], ['blossom', 7.4, 6, .36, 0xfbe6ec], ['blossom', -8, 6, .32, 0xf3b9cb], ['blossom', -11.9, -1.2, .32, 0xf7cfdb]],
    },
    /* for a pad the last number is its shape, and for a lily whether it starts open */
    pond: {
      weed: [[-10.2, 7.9, 0x4d6a5c, .3, .13, 9], [10, 8.2, 0x5b7567, 2.9, .13, 9]],
      small: [['pad', -8.6, 6.7, .8, 0], ['pad', -1.4, 8.3, .85, 1], ['pad', 7.4, 6.6, .73, 2], ['pad', 4.6, 8.6, .8, 1], ['lily', -6.6, 7.6, .8, 0], ['lily', -3.6, 6.7, .8, 1], ['lily', 2.2, 7.1, .8, 0], ['lily', 5.9, 7.8, .8, 1], ['lily', 9.3, 7.2, .8, 0]],
    },
    /* round the edges, which leaves the middle clear for watching fish */
    koi: {
      weed: [],
      small: [['pad', -11.2, 4.2, .9, 0], ['pad', -8.7, 7, .8, 1], ['pad', -11.6, -2, .85, 2], ['pad', 9.6, 6.9, .85, 1], ['pad', 4.2, 5.2, .8, 2], ['pad', -5.2, 6.6, .85, 0], ['pad', 1, -5.6, .8, 1], ['lily', -10.9, 6.4, .8, 1], ['lily', -6.9, 5.1, .8, 0], ['lily', 2.5, 6.7, .8, 1], ['lily', 11.3, 5, .8, 0], ['lily', -.9, -6.8, .8, 0], ['blossom', -6.2, 3.2, .34, 0xf7cfdb], ['blossom', 7.2, 4.2, .32, 0xfbe6ec], ['blossom', 3.4, -3.8, .34, 0xf3b9cb]],
    },
    cave: { weed: [], small: [] },
  };
  function firstPattern() {
    if (here === 'koi' || here === 'cave') return;
    const along = (n, at, half, tines = 5, amp = () => .9) => { let p = null, d = null; for (let k = 0; k <= n; k++) { const [r, b] = at(k / n), x = CENTRE.x + Math.cos(b) * r * 1.12, y = CENTRE.y + Math.sin(b) * r * .88; if (p) { const l = Math.hypot(x - p[0], y - p[1]), e = [(x - p[0]) / l, (y - p[1]) / l]; ground.stroke(p[0], p[1], x, y, ...(d || e), half, tines, amp(k / n), 0); d = e; } p = [x, y]; } };
    /* the pond starts as plain paper with one brushed circle, not quite closed */
    if (here === 'pond') return along(150, q => [3.1 + .12 * Math.sin(q * 5), 4.3 - q * Math.PI * 1.9], .56, 9, q => 1.15 - .75 * q * q);
    /* the cove's lines roll like its waves, and the others are straight */
    for (let y = .8; y < WORLD.d + 1; y += 1.68) if (here === 'cove') { let p = null, d = null; for (let x = -SIDE - .5; x < SIDE + 1; x += .8) { const q = [x, y + .55 * Math.sin(x * .42 + .6)]; if (p) { const l = Math.hypot(q[0] - p[0], q[1] - p[1]), e = [(q[0] - p[0]) / l, (q[1] - p[1]) / l]; ground.stroke(...p, ...q, ...(d || e), .84, 7, .6, 0); d = e; } p = q; } } else ground.stroke(-SIDE - .5, y, SIDE + .5, y, 1, 0, .84, 7, here === 'garden' ? .75 : .42, 0);
    if (here !== 'palace') return;
    /* a slow swirl, tied off with one round stroke */
    for (let i = 0; i < 14; i++) along(40, q => [.3 + q * 4.05, i / 14 * Math.PI * 2 + q * 1.6], .5); along(120, q => [4.55, q * Math.PI * 2.02], .5);
  }

  /* ---------- Pearls ---------- */
  const pearls = [], rings = [];
  function addPearl(x, z, r, quiet) {
    if (pearls.length > 15) scene.remove(pearls.shift().m); const m = toys.mesh(place.stone.geo, place.stone.mat, x, 0, z); m.rotation.y = rnd() * 6; scene.add(m); const p = { m, r, grow: quiet ? 1 : 0 }; pearls.push(p); rings.push({ x, y: up(z), inner: r * .96, r: r * .9, to: r + .24 * (quiet || 5), glow: quiet ? 0 : 1, quick: quiet }); return p;
  }

  /* ---------- Foam: a soft roll along the shore, loose puffs in the water, little piles left on the sand ---------- */
  const ROLL = 720, LOOSE = 110, PILE = 130, foamGeo = toys.puffGeometry(), foamMat = new T.MeshPhysicalMaterial({ color: 0xffffff, roughness: 1, sheen: .6, sheenColor: new T.Color(0xffffff), envMapIntensity: .5, emissive: 0x49e4ff, emissiveIntensity: 0 });
  /* cotton: bright on top, a little sea colour underneath, and soft at the edges */
  foamMat.onBeforeCompile = s => { s.uniforms.uTint = view.look.uShallow; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uTint;').replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
    float upness=inverseTransformDirection(normal,viewMatrix).y, rim=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.); diffuseColor.rgb*=mix(mix(uTint,vec3(1.),.45),vec3(1.),smoothstep(-.35,.75,upness)); totalEmissiveRadiance+=diffuseColor.rgb*rim*rim*.22;`).replace('#include <emissivemap_fragment>', ''); };
  const foam = new T.InstancedMesh(foamGeo, foamMat, ROLL + LOOSE + PILE); foam.receiveShadow = true;   /* no shadows from foam: 960 puffs is a lot of extra drawing for something you can't see */ foam.frustumCulled = false; foam.renderOrder = 4; scene.add(foam);
  const roll = Array.from({ length: ROLL }, (_, i) => { const row = i % 3, x = (Math.floor(i / 3) / (ROLL / 3) - .5) * 43 + (rnd() - .5) * .2; return { x, s: [.02, .24, .5][row] + (rnd() - .5) * .18, r: [.15, .23, .17][row] * (.75 + rnd() * .65), z: 4, vz: 0, px: 0, pz: 0, a: rnd() * 6, seed: rnd() * 9, hop: 0 }; });
  const loose = Array.from({ length: LOOSE }, () => ({ life: 0 })), piles = Array.from({ length: PILE }, () => ({ life: 0 })); let li = 0, pi = 0;
  const M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), V = new T.Vector3(), S = new T.Vector3();
  const put = (i, x, y, z, r, a, b = 0, flat = 1) => { E.set(a, b, a * .3); foam.setMatrixAt(i, M.compose(V.set(x, y, z), Q.setFromEuler(E), S.set(r, r * flat, r))); };
  function addLoose(x, z, vx, vz, r) { if (shore.full) return; /* no foam on a pond */ Object.assign(loose[li++ % LOOSE], { x, z, vx, vz, r, life: 5 + rnd() * 3, full: 8, a: rnd() * 6 }); }
  function addPile(x, z, r) { Object.assign(piles[pi++ % PILE], { x, z, r, life: 7 + rnd() * 5, a: rnd() * 6, born: 0 }); }
  function popNear(x, z, reach) { let n = 0; for (const p of piles) if (p.life > .25 && Math.hypot(p.x - x, p.z - z) < reach + p.r) { p.life = .22; n++; } if (n) sound.pop(); return n; }
  const seaY = (x, z) => { if (shore.full) return .02 + .018 * Math.sin(t * .9 + x * .5 + z * .3); const d = shore.depth(x, z); if (d <= 0) return 0; const y = .02 + .3 * (1 - Math.exp(-d * 3.4)) + (1 - Math.exp(-d * .8)) * .07 * Math.sin(d * 1.15 - t * 1.05 + x * .22), w = shore.whirl; if (w.power < .03) return y; const r = Math.hypot(x - w.x, z - w.z); return y * (1 - .9 * w.power * Math.exp(-r * r * .8)) + w.power * .42 * Math.exp(-(((r - 1.9) / .8) ** 2)); };
  function moveFoam(dt) {
    const glow = view.look.uNight.value; foamMat.emissive.copy(view.now.glow); foamMat.emissiveIntensity = glow * .42; foamMat.color.copy(view.now.foam);
    roll.forEach((p, i) => {
      const e = shore.at(side(p.x)), v = shore.speedAt(side(p.x)), rush = clamp(v * .16, 0, 1), goal = up(0) - e + p.s * (1 + rush * .8) + .05 * Math.sin(t * .9 + p.seed * 3);
      p.vz += ((goal - p.z) * 130 - p.vz * 17) * dt; p.z += p.vz * dt; if (Math.abs(goal - p.z) > 2.5) p.z = goal; p.a += p.vz * dt * 1.6;
      for (const f of touches.values()) if (f.kind === 'sea') { const dx = p.x + p.px - f.x, dz = p.z + p.pz - f.z, d = Math.hypot(dx, dz); if (d < 1.3 && d > .01) { const k = (1.3 - d) * 9 * dt; p.px += dx / d * k; p.pz += dz / d * k; p.hop = Math.min(.5, p.hop + k * .5); } }
      const ease = Math.exp(-dt * 2.2); p.px *= ease; p.pz *= ease; p.hop *= Math.exp(-dt * 3.5); const r = p.r * (1 + rush * .75) * (1 + .07 * Math.sin(t * 1.3 + p.seed * 7)) * (v < -.4 ? .88 : 1);
      put(i, p.x + p.px, r * .42 + .07 + rush * .34 + Math.abs(Math.sin(t * 7 + p.seed)) * p.hop, p.z + p.pz, r, p.a, p.seed);
      /* the sea leaves little heaps of fluff behind as it slides out */
      if (v < -.55 && rnd() < dt * .022 * -v && Math.abs(p.x) < SIDE - .5) { const big = .12 + rnd() * .15, a = rnd() * 6.28; addPile(p.x, up(0) - e - .1, big); for (let k = 0, n = 2 + rnd() * 3 | 0; k < n; k++) { const b = a + k * 2.1, s = big * (.45 + rnd() * .35); addPile(p.x + Math.cos(b) * big * 1.05, up(0) - e - .1 + Math.sin(b) * big * .9, s); } }
    });
    loose.forEach((p, i) => {
      if (p.life <= 0) return put(ROLL + i, 0, -9, 0, .001, 0); p.life -= dt; const deep = shore.depth(p.x, p.z), flow = -shore.speedAt(side(p.x)) * Math.exp(-Math.max(0, deep) * .2), [sx, sz] = shore.swirl(p.x, p.z), k = 1 - Math.exp(-dt * (sx || sz ? 4 : 1.6));
      p.vx += (sx + Math.sin(t * .6 + p.a * 3) * .25 - p.vx) * k; p.vz += (sz + flow + Math.cos(t * .5 + p.a * 2) * .15 - p.vz) * k; if (deep < 0) { p.vx *= .8; p.vz *= .8; p.life -= dt; } p.x += p.vx * dt; p.z += p.vz * dt; p.a += (Math.abs(p.vx) + Math.abs(p.vz)) * dt;
      const s = Math.min(1, p.life, (p.full - p.life) * 5) * p.r; put(ROLL + i, p.x, seaY(p.x, p.z) + s * .25, p.z, Math.max(.001, s), p.a, p.a);
    });
    piles.forEach((p, i) => {
      if (p.life <= 0) return put(ROLL + LOOSE + i, 0, -9, 0, .001, 0); p.life -= dt; p.born += dt; if (shore.depth(p.x, p.z) > .2) p.life = Math.min(p.life, .35);
      const pop = p.life < .22 ? 1 + (.22 - p.life) * 2.5 : 1, s = p.r * Math.min(1, p.born * 4) * Math.min(1, p.life * 5, .35 + p.life * .1) * pop; put(ROLL + LOOSE + i, p.x, s * .5, p.z, Math.max(.001, s), p.a, p.a, .8);
    });
    foam.instanceMatrix.needsUpdate = true;
  }

  /* ---------- Seaweed and shells ---------- */
  const things = [];
  const weed = (x, z, color, turn, wide = .17, links = 9) => ({ d: new Drifter(x, z, links, .25, turn), r: new toys.Ribbon(links, color, wide, 1), seed: rnd(), lift: 0 });
  const SMALL = { shell: (r, c) => { const g = new T.Group(), m = toys.mesh(toys.fanShell(r), toys.clay(c, { roughness: .5, envMapIntensity: .8 })); m.position.z = r * .5; g.add(m); return g; }, leaf: toys.leaf, blossom: toys.blossom, pad: (r, c) => TG.pondlife.pad(c), lily: () => TG.pondlife.lily() };
  /* flat: lily pads, which lie level, bump gently into each other, and sit on a friend's head like a hat */
  const small = (kind, x, z, r, c) => { const g = SMALL[kind](r, c), o = { d: new Drifter(x, z, 1, .1), g, seed: rnd(), lift: 0, size: r }; g.rotation.y = rnd() * 6; if (kind === 'pad' || kind === 'lily') o.flat = true; if (kind === 'lily') { Object.assign(o, { bloom: c, goal: c, open: g.userData.open, glow: g.userData.glow }); o.open(c); } return o; };
  /* Each place keeps its own things, left where you last put them. Treasures you've found come along with you. */
  function stock(name) {
    for (let i = things.length - 1; i >= 0; i--) { const o = things[i]; if (!o.home) continue; if (o.g) { o.g.removeFromParent(); o.g.rotation.set(0, o.g.rotation.y, 0); o.g.scale.setScalar(1); } else o.r.mesh.removeFromParent(); o.fly = null; things.splice(i, 1); }
    const f = FLOATS[name], own = place.floats ||= [...f.weed.map(w => weed(...w)), ...f.small.map(s => small(...s))]; for (const o of own) { o.home = true; scene.add(o.g || o.r.mesh); things.push(o); }
  }
  const addThing = (g, x, z, r) => { scene.add(g); const o = { d: new Drifter(x, z, 1, .1), g, seed: rnd(), lift: 0, size: r }; things.push(o); return o; }, dropThing = o => { o.g.removeFromParent(); things.splice(things.indexOf(o), 1); };
  function moveThings(dt) {
    for (const a of things) if (a.flat && !a.worn && !a.fly) for (const b of things) if (b !== a && b.flat && !b.worn && !b.fly && b.d.held < 0) { const p = a.d.p[0], q = b.d.p[0], dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz) || .01, gap = (a.size + b.size) * .97; if (d < gap) { const k = (gap - d) / d * (1 - Math.exp(-dt * 9)); q.x += dx * k; q.z += dz * k; } }
    for (const o of things) {
      if (o.worn) continue;
      /* tossed through the air: a treasure coming up, or a friend handing something back */
      if (o.fly) { const f = o.fly, k = f.k = Math.min(1, f.k + dt * 1.05), e = 1 - (1 - k) ** 1.6; o.g.position.set(f.x0 + (f.x1 - f.x0) * e, f.y0 * (1 - k) + Math.sin(k * Math.PI) * f.high + .03, f.z0 + (f.z1 - f.z0) * e); o.g.rotation.set(0, k * 7 + o.seed * 6, Math.sin(k * Math.PI) * .7); o.g.scale.setScalar(Math.min(1, .2 + k * 2)); if (k === 1) { o.fly = null; o.g.rotation.z = 0; if (shore.depth(f.x1, f.z1) < 0) rings.push({ x: f.x1, y: up(f.z1), inner: .5, r: .5, to: 1.35, glow: 1 }); } continue; }
      o.d.step(dt, shore, t, o.seed, place.solids); o.lift += ((o.d.held >= 0 ? 1 : 0) - o.lift) * (1 - Math.exp(-dt * 9));
      o.d.p.forEach((q, i) => { const base = Math.max(.01, seaY(q.x, q.z)), near = o.d.held >= 0 ? Math.exp(-Math.abs(i - o.d.held) * .55) : .5; q.y += (base + o.lift * near * .55 - q.y) * (1 - Math.exp(-dt * 12)); });
      if (o.r) o.r.shape(o.d.p, t, o.seed); else { const q = o.d.p[0], wet = shore.depth(q.x, q.z) > .15; o.g.position.set(q.x, q.y + (o.flat && wet ? .07 : .03), q.z); if (wet) o.g.rotation.y += dt * .25 * Math.sin(o.seed * 20); o.g.rotation.x = wet ? Math.sin(t * 1.2 + o.seed * 9) * (o.flat ? .03 : .12) : o.g.rotation.x * .92;
        /* a ring has just gone under it */
        if (o.rock) { o.g.rotation.x += Math.sin(t * 7) * o.rock * .16; o.g.position.y += (.5 + .5 * Math.sin(t * 7)) * o.rock * .09; o.rock = o.rock < .02 ? 0 : o.rock * Math.exp(-dt * 1.8); } }
    }
  }

  /* ---------- The axolotl: company only, never asks for anything ---------- */
  const P = { x: 6.9, z: -4.2, tx: 6.9, tz: -4.2, face: -.35, wait: 4, joy: 0, size: 1, on: true, walk: 0, nap: 0, y: 0, hat: null };
  /* Bring her something and she wears it. What she had on before comes back to you. */
  function takeOff() { const o = P.hat; if (!o) return; P.hat = null; o.worn = false; scene.add(o.g); o.g.rotation.set(0, 0, 0); pal.userData.hat.visible = true; const x = clamp(P.x + (P.x > 0 ? -2.4 : 2.4), -view.room, view.room), z = P.z + .9, q = o.d.p[0]; q.x = q.ox = x; q.z = q.oz = z; o.fly = { k: 0, x0: P.x, y0: 1.6, z0: P.z, x1: x, z1: z, high: 1.2 }; }
  function offer(o) {
    if (!o.g || !P.on || P.nap > .5 || Math.hypot(o.d.p[0].x - P.x, o.d.p[0].z - P.z) > 1.7) return false; takeOff(); P.hat = o; o.worn = true; const u = pal.userData; u.hat.visible = false; u.head.add(o.g); o.g.position.set(0, u.headTop + o.size * .55, .02); o.g.rotation.set(Math.PI / 2 - .25, 0, 0); o.g.scale.setScalar(o.treasure ? .72 : .95); if (o.flat) { o.g.position.y = u.headTop - .02; o.g.rotation.x = -.1; o.g.scale.setScalar(.62); }
    P.joy = 2.2; sound.chirp(); secrets.love(P.x, 1.9, P.z); return true;
  }
  function movePal(dt) {
    const u = pal.userData, night = view.goal === 'night' || wdCalm > .55; P.size += ((P.on ? 1 : 0) - P.size) * (1 - Math.exp(-dt * 6)); pal.visible = P.size > .02; if (!pal.visible) return;
    const wet = shore.depth(P.x, P.z), swim = wet > .35; P.nap += ((night && (!swim || shore.full) && !P.joy ? 1 : 0) - P.nap) * (1 - Math.exp(-dt * .9)); P.joy = Math.max(0, P.joy - dt);
    const room = view.room; P.tx = clamp(P.tx, -room, room); if (t < .1) P.x = P.tx;   // stay where this screen can see her
    const dx = P.tx - P.x, dz = P.tz - P.z, far = Math.hypot(dx, dz); let want = P.face;
    if (far > .15 && P.nap < .3) { const sp = .9 * dt; P.x += dx / far * Math.min(sp, far); P.z += dz / far * Math.min(sp, far); P.walk += dt * 7; want = Math.atan2(dx, dz); }
    else if ((P.wait -= dt) < 0 && !night) { P.wait = 7 + rnd() * 12; P.tx = (rnd() - .5) * 20; P.tz = shore.full ? -5 + rnd() * 9 : -6.3 + rnd() * 6; } else want = Math.sin(t * .13) * .5;
    if (swim) { P.z -= shore.speedAt(P.x) * dt * .55; P.x += Math.sin(t * .8) * dt * .2; P.z = clamp(P.z, -7, 5); P.walk += dt * 3; }
    for (const [qx, qz, qr] of [...pearls.map(p => [p.m.position.x, p.m.position.z, p.r]), ...place.solids]) { const ex = P.x - qx, ez = P.z - qz, e = Math.hypot(ex, ez), min = qr + 1.2; if (e < min && e > .01) { const k = 1 - Math.exp(-dt * 6), side = ex * dz - ez * dx > 0 ? 1 : -1; P.x += ex / e * (min - e) * k; P.z += ez / e * (min - e) * k; if (far > .15) { P.x += ez / e * side * dt * .6; P.z -= ex / e * side * dt * .6; } if (Math.hypot(P.tx - qx, P.tz - qz) < min) { P.tx = P.x; P.tz = P.z; } } }
    if (shore.bank) { [P.x, P.z] = shore.inside(P.x, P.z, 1.1); [P.tx, P.tz] = shore.inside(P.tx, P.tz, 1.2); }
    let turn = want - P.face; turn = Math.atan2(Math.sin(turn), Math.cos(turn)); P.face += turn * (1 - Math.exp(-dt * 2.6)); P.y += ((swim ? seaY(P.x, P.z) - (shore.full ? .19 : .12) +Math.sin(t * 1.7) * .05 : 0) - P.y) * (1 - Math.exp(-dt * 7));
    const moving = far > .15 && P.nap < .3 || swim ? 1 : 0, hop = P.joy > 0 ? Math.abs(Math.sin(P.joy * 7)) * .55 * Math.min(1, P.joy) : here === 'pond' && moving && !swim ? Math.abs(Math.sin(P.walk * .55)) * .42 : 0;   /* frogs don't walk */ const rock = P.rock = (P.rock || 0) * Math.exp(-dt * 1.6); pal.position.set(P.x, P.y + hop + rock * .08 * Math.sin(t * 6), P.z); pal.rotation.set(rock * .12 * Math.sin(t * 6 + 1), P.face, 0); pal.scale.setScalar(1.05 * P.size);
    const br = Math.sin(t * (1.9 - P.nap)) * .016; u.body.scale.set(1 + br, 1 - br + hop * .08, 1 + br); u.body.position.y = -P.nap * .13; u.body.rotation.z = Math.sin(P.walk) * .05 * moving;
    /* she looks towards whatever you're doing */
    let look = 0, nod = 0; const f = [...touches.values()][0]; if (f && P.nap < .5) { look = Math.atan2(f.x - P.x, f.z - P.z) - P.face; look = clamp(Math.atan2(Math.sin(look), Math.cos(look)), -.75, .75); nod = .08; }
    u.head.rotation.y += (look - u.head.rotation.y) * (1 - Math.exp(-dt * 4)); u.head.rotation.x += (nod - .22 + P.nap * .02 - u.head.rotation.x) * (1 - Math.exp(-dt * 3)); u.head.rotation.z = Math.sin(t * .5) * .04 + P.nap * .1; u.head.position.y = u.headY - P.nap * .16;
    u.tail.rotation.y = Math.sin(t * (1.3 + moving * 2 + (P.joy > 0 ? 8 : 0))) * (.16 + moving * .2); u.legs.forEach((l, i) => { l.rotation.x = Math.sin(P.walk + (i % 3 ? Math.PI : 0)) * .5 * moving; }); for (const [g, z, s, i] of u.gills) g.rotation.z = z + s * Math.sin(t * 1.6 + i * .8) * .07 + s * (P.joy > 0 ? Math.sin(t * 22 + i) * .16 : 0);
    P.cuddle = Math.max(0, (P.cuddle || 0) - dt); if (swim && (P.paddle = (P.paddle || 0) - dt) < 0) { P.paddle = shore.full ? .5 : .28; poke(P.x, P.z, far > .15 || !shore.full ? .09 : .04, .04); }
    /* a happy duckling flaps */
    if (u.wings) u.wings.forEach((w, i) => { w.rotation.z = (i ? 1 : -1) * (.18 + (P.joy > 0 ? (.5 + .5 * Math.sin(t * 24)) * .9 : 0)); });
    const shut = P.nap > .55 || P.cuddle > 0 || (t % 5.3) < .13; u.eyes.forEach(e => e.visible = !shut); u.lids.forEach(e => e.visible = shut);
  }

  /* ---------- The golden rake ---------- */
  const rake = new T.Group(), rakes = TOOLS.rake.map(r => toys.goldRake(r.tines)); rake.add(...rakes); rake.visible = false; scene.add(rake); let rakeOn = 0, rakeAim = 0;

  /* ---------- Fingers ---------- */
  const touches = new Map();
  canvas.addEventListener('pointerdown', e => {
    e.preventDefault(); wake(); sound.start(); closeSongs(); try { canvas.setPointerCapture(e.pointerId); } catch {}
    if (here === 'cave') return touchCave(e);
    const g = view.ground(e.clientX, e.clientY, .1), id = e.pointerId;
    if (P.on && P.size > .5) { const o = view.aim(e.clientX, e.clientY).ray, hit = o.distanceToPoint(new T.Vector3(P.x, P.y + .75, P.z)); if (hit < .95) { P.joy = 1.3; sound.chirp(); touches.set(id, { kind: 'pal', ...g }); return; } }
    let best = { d: shore.depth(g.x, g.z) > 0 ? .55 : .65 }; for (const o of things) { if (o.worn || o.fly) continue; const n = o.d.near(g.x, g.z), d = n.d - (o.treasure || o.flat ? .2 : 0); if (d < best.d) best = { d, i: n.i, o }; }
    if (best.o) { best.o.d.hold(best.i, g.x, g.z); if (shore.full) koipond.touch(g.x, g.z); touches.set(id, { kind: 'thing', ...g, o: best.o, i: best.i, sx: g.x, sz: g.z }); return; }
    if (secrets.tap(view.aim(e.clientX, e.clientY).ray) || pondlife.tap(view.ray.ray, g.x, g.z)) { touches.set(id, { kind: 'tap', ...g }); return; }
    /* stones round the koi pond ring when tapped, low for big ones */
    if (shore.full) { const s = place.group.userData.edge.stones.find(s => Math.hypot(s.x - g.x, s.z - g.z) < s.r * .95); if (s) { sound.bell(.2 + s.r * .5); touches.set(id, { kind: 'tap', ...g }); return; } }
    if (shore.full) { koipond.touch(g.x, g.z); touches.set(id, { kind: 'water', ...g, lx: g.x, lz: g.z, gone: 0 }); return; }
    if (shore.depth(g.x, g.z) > -.3) { shore.grab(id, side(g.x), g.z); touches.set(id, { kind: 'sea', ...g, lx: g.x, lz: g.z, gone: 0, at: performance.now() }); sound.plop(); ripples.poke(g.x, g.z, .5, .035); for (let i = 0; i < 4; i++) addLoose(g.x + (rnd() - .5) * .6, g.z + (rnd() - .5) * .6, (rnd() - .5) * 2, (rnd() - .5) * 2, .07 + rnd() * .1); return; }
    if (popNear(g.x, g.z, .28)) { touches.set(id, { kind: 'pop', ...g }); return; }
    const i = pearls.findIndex(p => Math.hypot(p.m.position.x - g.x, p.m.position.z - g.z) < p.r * 1.25);
    if (i >= 0) { touches.set(id, { kind: 'pearl', ...g, p: pearls[i], sx: g.x, sz: g.z, moved: false }); return; }
    if (tool === 'pearl') { addPearl(g.x, g.z, TOOLS.pearl[size].r * (.85 + rnd() * .3)); sound.bell(TOOLS.pearl[size].r); return; }
    touches.set(id, { kind: 'sand', ...g, ax: g.x, ay: up(g.z), dir: null, speed: 0, line: [[g.x, up(g.z)]] });
  });
  canvas.addEventListener('pointermove', e => {
    const f = touches.get(e.pointerId); if (!f) return;
    if (f.kind === 'cave') { f.gone += Math.hypot(e.clientX - f.px, e.clientY - f.py) / view.h; f.px = e.clientX; f.py = e.clientY; f.moved = true; return; }
    const g = view.ground(e.clientX, e.clientY, .1); f.x = g.x; f.z = g.z;
    if (f.kind === 'sea') { const now = performance.now(); shore.move(e.pointerId, side(g.x), g.z, (now - f.at) / 1000); f.at = now; }
    else if (f.kind === 'pearl' && (f.moved || Math.hypot(g.x - f.sx, g.z - f.sz) > .2)) { f.moved = true; f.p.m.position.x = clamp(g.x, 1 - SIDE, SIDE - 1); f.p.m.position.z = clamp(g.z, 2 - NEAR, NEAR - 1); }
    else if (f.kind === 'pop') popNear(g.x, g.z, .2);
    /* rubbing her is a cuddle: she hums, and hearts come up */
    else if (f.kind === 'pal') { f.rub = (f.rub || 0) + Math.hypot(e.clientX - (f.px ?? e.clientX), e.clientY - (f.py ?? e.clientY)) / view.h; f.px = e.clientX; f.py = e.clientY; if (f.rub > .22) { f.rub = 0; P.cuddle = 1.6; secrets.love(P.x, P.y + 1.8, P.z, 2); sound.purr(); } }
  });
  function lift(e) {
    const f = touches.get(e.pointerId); if (!f) return; touches.delete(e.pointerId);
    if (f.kind === 'cave') glow.pointerUp(e.pointerId);
    else if (f.kind === 'sea') { const big = shore.release(e.pointerId); if (big > .2) { sound.splash(big); ripples.poke(f.x, f.z, big * 1.4, .09); for (let i = 0; i < big * 26; i++) addLoose(f.x + (rnd() - .5) * 5, f.z + (rnd() - .8) * 1.4, (rnd() - .5) * 2, -3 * big - rnd() * 3, .08 + rnd() * .16); } }
    else if (f.kind === 'thing') { f.o.d.drop(); if (!offer(f.o) && f.o.open && Math.hypot(f.x - f.sx, f.z - f.sz) < .3) pondlife.touchLily(f.o); }
    else if (f.kind === 'pearl') { const q = f.p.m.position; if (!f.moved && tool === 'pearl') { scene.remove(f.p.m); pearls.splice(pearls.indexOf(f.p), 1); sound.pop(); } else if (shore.depth(q.x, q.z) < 0) { rings.push({ x: q.x, y: up(q.z), inner: f.p.r * .96, r: f.p.r * .9, to: f.p.r + 1.2, glow: 1 }); sound.bell(f.p.r); } }
    else if (f.kind === 'sand') { drag(f, .12); if (!f.dir) ground.ring(f.ax, f.ay, .34, 0, .46); else if (!flower) secrets.drew(f.line);   /* a tap leaves a fingertip dimple */ }
  }
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(n, lift); canvas.addEventListener('gesturestart', e => e.preventDefault());
  /* On Amelia's games site, show the way back to the other games */
  if (/amelia/i.test(location.pathname)) { const h = $('#home'); h.href = '../index.html'; h.hidden = false; }

  /* The rake trails just behind the finger, which irons out wobbles */
  function drag(f, dt) {
    const k = 1 - Math.exp(-dt * 20), ty = up(f.z), nx = f.ax + (f.x - f.ax) * k, ny = f.ay + (ty - f.ay) * k, l = Math.hypot(nx - f.ax, ny - f.ay); f.speed = l / Math.max(dt, .001); if (l < .025) return;
    const d = [(nx - f.ax) / l, (ny - f.ay) / l]; stroke(f.ax, f.ay, nx, ny, d, f.dir || d); f.ax = nx; f.ay = ny; f.dir = d; if (f.line.length < 1500) f.line.push([nx, ny]); popNear(nx, up(ny), .25); secrets.dig(nx, up(ny), TOOLS[tool][size].half || .3, l);
  }
  function wind(f, dt) { const s = f.spin ||= new TG.Spin(f.x, f.z); s.move(f.x, f.z); s.step(dt); if (s.loops > .9) shore.spin(s.cx, s.cz, clamp((s.loops - .7) / 1.1, 0, 1), s.way); return s.loops; }
  /* At the koi pond: a wake behind the finger, made of small rings close together, and a quiet note now and then */
  function trail(f) {
    const ax = f.lx ?? f.x, az = f.lz ?? f.z, dx = f.x - ax, dz = f.z - az, l = Math.hypot(dx, dz), n = Math.min(5, Math.ceil(l / .22)); f.lx = f.x; f.lz = f.z; if (l < .02) return;
    for (let i = 1; i <= n; i++) water.poke(ax + dx * i / n, az + dz * i / n, -clamp(l / n * 1.4, .05, .26), .26); stir = Math.min(8, stir + l);
    if ((f.gone = (f.gone || 0) + l) > 3.2) { f.gone = 0; sound.drop(clamp(f.x / view.room * .5 + .5, 0, 1)); koipond.ring(f.x, f.z, .5); }
  }
  function fingers(dt) {
    let hand = null; raking = 0; stir *= Math.exp(-dt * 3); let gather = 0;
    for (const [id, f] of touches) {
      if (f.kind === 'sand') { drag(f, dt); raking = Math.max(raking, f.speed); rakeX = f.ax; hand ||= f; }
      else if (f.kind === 'thing') { f.o.d.hold(f.i, ...shore.inside(f.x, f.z, .7)); if (shore.depth(f.x, f.z) > .3) wind(f, dt); if (shore.full) trail(f); }   // stirring with a piece of seaweed works too
      else if (f.kind === 'water') { wind(f, dt); trail(f); }
      else if (f.kind === 'sea') {
        /* rubbing circles winds up a whirlpool, and lets go of the sea's edge while it does */
        shore.grip(id, clamp(1.5 - wind(f, dt) * 1.2, 0, 1));
        const dx = f.x - f.lx, dz = f.z - f.lz, l = Math.hypot(dx, dz); f.gone += l; stir = Math.min(12, stir + l * 2); if (l > .02) ripples.poke(f.x, f.z, clamp(l * .9, .04, .4), .03);
        if (f.gone > .34) { f.gone = 0; const v = 1 / Math.max(dt, .01); addLoose(f.x + (rnd() - .5) * .5, f.z + (rnd() - .5) * .5, clamp(dx * v * .35, -5, 5) + rnd() - .5, clamp(dz * v * .35, -5, 5) + rnd() - .5, .07 + rnd() * .13); } f.lx = f.x; f.lz = f.z;
        const g = shore.grabs.get(id); if (g && g.charge > .02) { gather = Math.max(gather, g.charge); if (rnd() < dt * 26 * g.charge) { const a = rnd() * 6.28, r = 1.6 + rnd() * 1.2; addLoose(f.x + Math.cos(a) * r, f.z + Math.sin(a) * r * .7, -Math.cos(a) * 1.7 - Math.sin(a), -Math.sin(a) * 1.3 + Math.cos(a), .06 + rnd() * .1); } if (rnd() < dt * 8) ripples.poke(f.x, f.z, .12 * g.charge, .05); }
      }
    }
    const show = hand && hand.dir && tool === 'rake'; rakes.forEach((r, i) => { r.visible = i === size; }); rakeOn += ((show ? 1 : 0) - rakeOn) * (1 - Math.exp(-dt * (show ? 14 : 5))); rake.visible = rakeOn > .03;
    if (show) { const a = Math.atan2(hand.dir[0], -hand.dir[1]), dd = Math.atan2(Math.sin(a - rakeAim), Math.cos(a - rakeAim)); rakeAim += dd * (1 - Math.exp(-dt * 12)); rake.position.set(hand.ax, 0, up(hand.ay)); rake.rotation.y = rakeAim; } rake.position.y = (1 - rakeOn) * .5; rake.scale.setScalar(Math.max(.01, rakeOn) * (flower ? .66 : 1));
    return Math.max(gather, shore.whirl.power * .55);
  }

  /* ---------- The glowworm cave ---------- */
  const feel = (x, y) => cave.pick(x / view.w * 2 - 1, 1 - y / view.h * 2, view.cam), STILL = { push: 0, fall: 0, stir: 0, rake: 0, gather: 0, across: 0, grain: 1, rain: 0 };
  function touchCave(e) {
    const h = feel(e.clientX, e.clientY), id = e.pointerId; if (!h) return; glow.pointerDown(id, h.kind === 'water' ? 'water' : 'roof'); touches.set(id, { kind: 'cave', x: h.x, y: h.y, z: h.z, px: e.clientX, py: e.clientY, gone: 0, moved: false });
    if (h.kind === 'secret') glow.touchSecret(); else if (h.kind === 'stalactite') glow.tapStalactite(h.index); else if (h.kind === 'water') glow.touchWater(h.x, h.z); else glow.touchRoof(h.x, h.y, h.z);
  }
  /* A finger drawn along wakes the glowworms or rings the water, with a quiet note now and then. Looked up once a frame, because finding the stone under a finger is slow work. */
  function caveTick(dt) {
    for (const f of touches.values()) {
      if (!f.moved) continue; f.moved = false; const h = feel(f.px, f.py); if (!h || Math.hypot(h.x - f.x, h.y - f.y, h.z - f.z) < .45) continue; f.x = h.x; f.y = h.y; f.z = h.z; const wet = h.kind === 'water', k = clamp(f.px / view.w, 0, 1);
      if (wet) glow.touchWater(h.x, h.z, true); else if (h.kind === 'roof') glow.touchRoof(h.x, h.y, h.z, true); if (f.gone > .24) { f.gone = 0; if (wet) sound.drop(k); else sound.note(Math.round(k * 6), .03, 2.6); }
    }
    glow.step(dt, t); view.light(dt, place.lamps); view.place(t); cave.sync(t, view.scale); sound.update(dt, STILL);
  }

  /* ---------- Buttons ---------- */
  let idle; function wake() { document.body.classList.remove('quiet'); clearTimeout(idle); idle = setTimeout(() => { if ($('#songs').hidden && $('#places').hidden) document.body.classList.add('quiet'); }, 3500); }
  document.addEventListener('pointerdown', wake); document.addEventListener('keydown', wake); const press = (b, v) => b.setAttribute('aria-pressed', v);
  document.querySelectorAll('[data-tool]').forEach(b => b.onclick = () => { sound.start(); tool = b.dataset.tool; document.querySelectorAll('[data-tool]').forEach(x => press(x, x === b)); });
  document.querySelectorAll('[data-size]').forEach(b => b.onclick = () => { sound.start(); size = +b.dataset.size; document.querySelectorAll('[data-size]').forEach(x => press(x, x === b)); });
  $('#flower').onclick = e => { sound.start(); flower = !flower; press(e.currentTarget, flower); };
  $('#pal').onclick = e => { sound.start(); P.on = !P.on; press(e.currentTarget, P.on); if (P.on) sound.chirp(); try { localStorage.setItem('tg-pal', P.on ? '1' : '0'); } catch {} };
  /* sky: the light somebody chose. The cave is always dark, and the chosen light is waiting outside. */
  const SKY = ['day', 'dusk', 'night']; let sky = 'day';
  const winddown = new TG.WindDown(), dimEl = $('#dim'), sleepBtn = $('#sleep');
  let wdCalm = 0, wdFade = 1, wdDim = 0;
  function syncSleepBtn() {
    const s = winddown.snapshot();
    press(sleepBtn, s.active);
    sleepBtn.style.setProperty('--wd-p', s.progress.toFixed(4));
    sleepBtn.setAttribute('aria-label', s.active ? 'Stop winding down' : 'Wind down for sleep');
  }
  function setSky(s, fromWindDown) {
    if (!fromWindDown && winddown.active) { winddown.stop(); syncSleepBtn(); }
    view.goal = s; document.body.dataset.sky = s; document.querySelectorAll('#sky svg').forEach(v => v.toggleAttribute('hidden', v.dataset.sky !== s)); $('#sky').setAttribute('aria-label', { day: 'Daytime. Change to sunset', dusk: 'Sunset. Change to night', night: 'Night. Change to daytime' }[s]); sound.light(s);
  }
  $('#sky').onclick = () => { sound.start(); setSky(sky = SKY[(SKY.indexOf(sky) + 1) % 3]); };
  sleepBtn.onclick = () => { sound.start(); winddown.toggle(here === 'cave' ? 'night' : sky, here); syncSleepBtn(); };
  function stepWindDown(dt) {
    const s = winddown.step(dt), k = 1 - Math.exp(-dt * (s.active ? 1.4 : 2.8));
    wdCalm += (s.calm - wdCalm) * k;
    wdFade += (s.volume - wdFade) * k;
    wdDim += (s.dim - wdDim) * k;
    shore.settle = wdCalm;
    sound.setFade(wdFade);
    if (s.active) {
      sleepBtn.style.setProperty('--wd-p', s.progress.toFixed(4));
      if (s.sky && here !== 'cave' && sky !== s.sky) { sky = s.sky; setSky(s.sky, true); }
      if (s.quietStorm && koipond.storm) koipond.setStorm(false);
    }
    dimEl.style.opacity = wdDim < .002 ? '0' : wdDim.toFixed(3);
    document.body.classList.toggle('sleeping', wdDim > .32);
  }
  $('#fx').onclick = e => { sound.start(); sound.effects = !sound.effects; press(e.currentTarget, sound.effects); };
  const LISTS = [['#music', '#songs'], ['#place', '#places']]; function closeSongs() { for (const [b, l] of LISTS) { $(l).hidden = true; $(b).setAttribute('aria-expanded', 'false'); } }
  for (const [b, l] of LISTS) $(b).onclick = () => { sound.start(); const show = $(l).hidden; closeSongs(); $(l).hidden = !show; $(b).setAttribute('aria-expanded', show); };
  function drawSongs() { const box = $('#songs'); box.textContent = ''; const row = (m, name, when) => { const b = document.createElement('button'); b.textContent = name; if (when) b.prepend(Object.assign(document.querySelector(`#sky svg[data-sky="${when}"]`).cloneNode(true), { hidden: false })); b.firstChild.removeAttribute?.('hidden'); const on = sound.mode === m; press(b, on); if (sound.current && sound.current.id === m) b.classList.add('playing'); b.onclick = () => sound.choose(m); box.append(b); }; row('auto', 'Follow the light'); sound.SONGS.forEach(s => row(s.id, s.name, s.when));   /* a sun, sunset or moon, for people who can't read yet */ row('off', 'No music'); box.append(Object.assign(document.createElement('p'), { innerHTML: 'Nature recorded by Felix Blume, thomasparis75015, rsillemann, Flavien Gillie, Matthes, Reuben Derrick, thomasmartinnutt, Veljo Runnel and the US National Park Service. Rain and thunder recorded by kvgarlic, valvalion, RHumphries and Matucha, and the cave by Vincent Duseigne, edited (<a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noopener">CC BY 3.0</a>)' })); }
  sound.onChange = drawSongs; document.addEventListener('visibilitychange', () => sound.sleep(document.hidden)); addEventListener('resize', () => { view.size(); layStones(); });

  /* ---------- Every frame ---------- */
  let slow = 0, count = 0, late = 0;
  function tick(dt) {
    t += dt; stepWindDown(dt); if (here === 'cave') return caveTick(dt); const gather = fingers(dt); shore.step(dt);
    for (let i = rings.length - 1; i >= 0; i--) { const g = rings[i]; g.r = g.quick ? g.to : Math.min(g.to, g.r + 1.5 * dt); ground.ring(g.x, g.y, g.r, g.inner, .24, g.glow); if (g.r >= g.to) rings.splice(i, 1); }
    for (const p of pearls) { p.grow = Math.min(1, p.grow + dt * 3); const k = p.grow, b = 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2, r = p.r * Math.max(.05, b); p.m.scale.setScalar(r); p.m.position.y = p.r * .34 + Math.max(0, shore.depth(p.m.position.x, p.m.position.z)) * 0; }
    if (!shore.full) { ground.step(dt, t, shore); ripples.step(dt); moveFoam(dt); } moveThings(dt); movePal(dt); secrets.step(dt, t); pondlife.step(dt, t); koipond.step(dt, t); if (place.tick) place.tick(t, dt, view.look.uNight.value); view.light(dt, place.lamps); view.place(t); sound.update(dt, { push: shore.push, fall: shore.fall, stir, rake: raking, gather, across: clamp(rakeX / view.room, -1, 1), grain: tool === 'finger' ? 1.45 : [1.2, 1, .8][size], rain: koipond.wet });
  }
  function frame(now) {
    const real = (now - last) / 1000 || .016; last = now; tick(Math.min(.05, real)); view.draw();
    /* If a device is struggling, draw a little less sharply rather than stutter */
    if (real < .5 && t > 4) { slow += real; if (++count === 90) { late = slow / 90 > .026 ? late + 1 : 0; slow = count = 0; if (late === 2 && view.scale > .8 && !document.hidden) { late = 0; view.scale = Math.max(.8, view.scale * .82); view.size(); } } } requestAnimationFrame(frame);
  }
  try { if (localStorage.getItem('tg-pal') === '0') { P.on = false; P.size = 0; press($('#pal'), false); } } catch {}
  /* ---------- Going somewhere ---------- */
  const lend = { scene, view, shore, ground, ripples: { poke }, sound, touches, things, pearls, seaY, addThing, dropThing, addLoose, time: () => t, place: () => place, solids: () => place.solids, room: () => view.room, cheer: s => { if (P.on && P.nap < .5) P.joy = Math.max(P.joy, s); } };
  const secrets = new TG.Secrets(lend), pondlife = new TG.Pondlife({ ...lend, burst: (...a) => secrets.burst(...a) });
  /* area: the open water inside the stones, x either side and z from far to near. rocks: what fish swim round (they can go under the lanterns). */
  const koipond = new TG.KoiPond({ ...lend, pondlife, pal: P, water: () => water, rocks: () => place.solids.slice(0, -place.lamps.length), area: () => { const b = shore.bank; return { x: Math.max(1.5, b.a + b.b * b.z1 - .9), z0: Math.max(b.z0 + .9, -18), z1: b.z1 - .9 }; } });
  koipond.onWeather = () => { press($('#rain'), koipond.raining); press($('#storm'), koipond.storm); $('#drops').hidden = !koipond.raining; document.querySelectorAll('[data-rain]').forEach(b => press(b, +b.dataset.rain === koipond.level)); const k = $('#keen'); k.dataset.mood = koipond.mood; k.setAttribute('aria-label', 'Koi: ' + ['swimming free', 'gently curious', 'playful'][koipond.mood]); };
  $('#keen').onclick = () => { sound.start(); koipond.setMood((koipond.mood + 1) % 3); try { localStorage.setItem('tg-koi', koipond.mood); } catch {} }; try { const m = localStorage.getItem('tg-koi'); if (/^[012]$/.test(m)) koipond.mood = +m; } catch {} koipond.onWeather();
  $('#rain').onclick = () => { sound.start(); koipond.setRain(!koipond.raining); }; $('#storm').onclick = () => { sound.start(); koipond.setStorm(!koipond.storm); }; document.querySelectorAll('[data-rain]').forEach(b => b.onclick = () => koipond.setLevel(+b.dataset.rain));
  function arrive(name) {
    if (P.hat) takeOff(); open(name); stock(name); layStones(); ground.wipe(); while (pearls.length) scene.remove(pearls.pop().m); rings.length = 0; firstPattern(); for (const [x, z, r, n] of STONES[name]) addPearl(x, z, r, n); rings.splice(0).forEach(g => ground.ring(g.x, g.y, g.to, g.inner, .24, 0));
    Object.assign(P, { x: 6.9, z: -4.2, tx: 6.9, tz: -4.2, face: -.35, wait: 4, joy: 0 }); if (shore.full) Object.assign(P, { x: 3.4, tx: 3.4, z: -2.4, tz: -2.4 }); P.x = P.tx = Math.min(P.x, view.room); secrets.newPlace(); pondlife.visit(name); koipond.visit(name); if (glow) glow.visit(name); if (winddown.active) winddown.place = name; sound.scene(name); setSky(name === 'cave' ? 'night' : sky, true); document.body.dataset.at = name; view.light(1, place.lamps, true); document.querySelectorAll('[data-place]').forEach(b => press(b, b.dataset.place === name)); $('#place use').setAttribute('href', '#i-' + name); $('#pal use').setAttribute('href', '#f-' + name);
  }
  let going = false;
  function go(name) {
    closeSongs(); if (going || name === here) return; going = true; $('#veil').classList.toggle('dark', name === 'cave' || sky === 'night'); $('#veil').classList.add('on'); touches.forEach((f, id) => lift({ pointerId: id }));
    setTimeout(() => { arrive(name); try { localStorage.setItem('tg-place', name); } catch {} sound.chord(); /* two frames, so the new place is drawn before the curtain lifts */ requestAnimationFrame(() => requestAnimationFrame(() => { $('#veil').classList.remove('on'); going = false; })); }, 480);
  }
  document.querySelectorAll('[data-place]').forEach(b => b.onclick = () => go(b.dataset.place));
  let start = 'palace'; try { start = localStorage.getItem('tg-place') || start; } catch {} if (!PLACES[start]) start = 'palace';
  arrive(start); drawSongs(); wake(); requestAnimationFrame(frame); TG.game = { view, shore, touches, P, pearls, things, loose, piles, tick, secrets, pondlife, koipond, winddown, go, offer, get here() { return here; }, get glow() { return glow; }, get cave() { return cave; } };
})();
