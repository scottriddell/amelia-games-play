/* Touch, tide, foam, seaweed, pearls and the axolotl, every frame. */
(function () {
  'use strict';
  const T = THREE, { WORLD, Shore, Drifter, Ground, Ripples, View, toys, sound } = TG, $ = s => document.querySelector(s), rnd = Math.random;
  const K = WORLD.k, SIDE = WORLD.w / 2, NEAR = WORLD.d / 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), side = x => clamp(x, -SIDE, SIDE), up = z => NEAR - z, canvas = $('#c');
  let view; try { view = new View(canvas); } catch (e) { $('#oops').hidden = false; console.error(e); return; }
  toys.init(); const scene = view.scene, shore = new Shore(), ground = new Ground(view.r), ripples = new Ripples(view.r), palace = toys.palace(); palace.scale.setScalar(K);
  scene.add(palace, ground.sandMesh(view.look), ground.seaMesh(view.look, null)); ground.seaUniforms.uRipple = ripples.out; scene.children.at(-1).material.uniforms.uRipple = ripples.out;
  const TOOLS = { rake: { half: .84, tines: 7 }, finger: { half: .26, tines: 1 }, pearl: {} };
  let tool = 'rake', flower = false, t = 0, last = 0, stir = 0, raking = 0;

  /* ---------- Sand ---------- */
  const CENTRE = { x: 0, y: up(-1.75) };
  function stroke(ax, ay, bx, by, d, from) {
    const k = TOOLS[tool] || TOOLS.rake, n = flower ? 8 : 1, half = k.half * (flower ? .62 : 1);
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), sp = (x, y) => n > 1 ? [CENTRE.x + (x - CENTRE.x) * c - (y - CENTRE.y) * s, CENTRE.y + (x - CENTRE.x) * s + (y - CENTRE.y) * c] : [x, y], dr = v => [v[0] * c - v[1] * s, v[0] * s + v[1] * c]; ground.stroke(...sp(ax, ay), ...sp(bx, by), ...dr(from), half, flower && k.tines > 1 ? 5 : k.tines); } void d;
  }
  function firstPattern() {
    for (let y = .8; y < WORLD.d + 1; y += 1.68) ground.stroke(-SIDE - .5, y, SIDE + .5, y, 1, 0, .84, 7, .42, 0);
    /* a slow swirl, tied off with one round stroke */
    const along = (n, at, half) => { let p = null, d = null; for (let k = 0; k <= n; k++) { const [r, b] = at(k / n), x = CENTRE.x + Math.cos(b) * r * 1.12, y = CENTRE.y + Math.sin(b) * r * .88; if (p) { const l = Math.hypot(x - p[0], y - p[1]), e = [(x - p[0]) / l, (y - p[1]) / l]; ground.stroke(p[0], p[1], x, y, ...(d || e), half, 5, .9, 0); d = e; } p = [x, y]; } };
    for (let i = 0; i < 14; i++) along(40, q => [.3 + q * 4.05, i / 14 * Math.PI * 2 + q * 1.6], .5); along(120, q => [4.55, q * Math.PI * 2.02], .5);
  }

  /* ---------- Pearls ---------- */
  const pearls = [], rings = [], pearlGeo = toys.ball(1, 1, .68, 1, 36);
  function addPearl(x, z, r, quiet) {
    if (pearls.length > 15) scene.remove(pearls.shift().m); const m = toys.mesh(pearlGeo, toys.pearl(), x, 0, z); m.rotation.y = rnd() * 6; scene.add(m); const p = { m, r, grow: quiet ? 1 : 0 }; pearls.push(p); rings.push({ x, y: up(z), inner: r * .96, r: r * .9, to: r + .24 * (quiet ? 3 : 5), glow: quiet ? 0 : 1, quick: quiet }); return p;
  }

  /* ---------- Foam: a soft roll along the shore, loose puffs in the water, little piles left on the sand ---------- */
  const ROLL = 720, LOOSE = 110, PILE = 130, foamGeo = toys.puffGeometry(), foamMat = new T.MeshPhysicalMaterial({ color: 0xffffff, roughness: 1, sheen: .6, sheenColor: new T.Color(0xffffff), envMapIntensity: .5, emissive: 0x49e4ff, emissiveIntensity: 0 });
  /* cotton: bright on top, a little sea colour underneath, and soft at the edges */
  foamMat.onBeforeCompile = s => { s.uniforms.uTint = view.look.uShallow; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uTint;').replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
    float upness=inverseTransformDirection(normal,viewMatrix).y, rim=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.); diffuseColor.rgb*=mix(mix(uTint,vec3(1.),.45),vec3(1.),smoothstep(-.35,.75,upness)); totalEmissiveRadiance+=diffuseColor.rgb*rim*rim*.22;`).replace('#include <emissivemap_fragment>', ''); };
  const foam = new T.InstancedMesh(foamGeo, foamMat, ROLL + LOOSE + PILE); foam.castShadow = foam.receiveShadow = true; foam.frustumCulled = false; foam.renderOrder = 4; scene.add(foam);
  const roll = Array.from({ length: ROLL }, (_, i) => { const row = i % 3, x = (Math.floor(i / 3) / (ROLL / 3) - .5) * 43 + (rnd() - .5) * .2; return { x, s: [.02, .24, .5][row] + (rnd() - .5) * .18, r: [.15, .23, .17][row] * (.75 + rnd() * .65), z: 4, vz: 0, px: 0, pz: 0, a: rnd() * 6, seed: rnd() * 9, hop: 0 }; });
  const loose = Array.from({ length: LOOSE }, () => ({ life: 0 })), piles = Array.from({ length: PILE }, () => ({ life: 0 })); let li = 0, pi = 0;
  const M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), V = new T.Vector3(), S = new T.Vector3();
  const put = (i, x, y, z, r, a, b = 0, flat = 1) => { E.set(a, b, a * .3); foam.setMatrixAt(i, M.compose(V.set(x, y, z), Q.setFromEuler(E), S.set(r, r * flat, r))); };
  function addLoose(x, z, vx, vz, r) { Object.assign(loose[li++ % LOOSE], { x, z, vx, vz, r, life: 5 + rnd() * 3, full: 8, a: rnd() * 6 }); }
  function addPile(x, z, r) { Object.assign(piles[pi++ % PILE], { x, z, r, life: 7 + rnd() * 5, a: rnd() * 6, born: 0 }); }
  function popNear(x, z, reach) { let n = 0; for (const p of piles) if (p.life > .25 && Math.hypot(p.x - x, p.z - z) < reach + p.r) { p.life = .22; n++; } if (n) sound.pop(); return n; }
  const seaY = (x, z) => { const d = shore.depth(x, z); return d > 0 ? .02 + .3 * (1 - Math.exp(-d * 3.4)) + (1 - Math.exp(-d * .8)) * .07 * Math.sin(d * 1.15 - t * 1.05 + x * .22) : 0; };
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
      if (p.life <= 0) return put(ROLL + i, 0, -9, 0, .001, 0); p.life -= dt; const deep = shore.depth(p.x, p.z), flow = -shore.speedAt(side(p.x)) * Math.exp(-Math.max(0, deep) * .2), k = 1 - Math.exp(-dt * 1.6);
      p.vx += (Math.sin(t * .6 + p.a * 3) * .25 - p.vx) * k; p.vz += (flow + Math.cos(t * .5 + p.a * 2) * .15 - p.vz) * k; if (deep < 0) { p.vx *= .8; p.vz *= .8; p.life -= dt; } p.x += p.vx * dt; p.z += p.vz * dt; p.a += (Math.abs(p.vx) + Math.abs(p.vz)) * dt;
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
  const weed = (x, z, color, turn, wide = .17, links = 9) => { const d = new Drifter(x, z, links, .25, turn), r = new toys.Ribbon(links, color, wide, 1); scene.add(r.mesh); things.push({ d, r, seed: rnd(), lift: 0 }); };
  weed(-9, 6.9, 0x4fae97, .3); weed(-3.1, 7.6, 0xc77fb0, -.2, .17, 9); weed(3.6, 6.9, 0x6cbf8a, .15, .21, 11); weed(9.6, 7.3, 0x3f9d9b, 2.9, .19, 10); weed(7.2, 2.9, 0xd98fb6, .8, .15, 8); weed(-10.6, 3, 0x58b48c, -.5, .18, 9); weed(.4, 8.3, 0xe0a24f, .5, .16, 9);
  const shell = (x, z, r, c) => { const g = new T.Group(), m = toys.mesh(toys.fanShell(r), toys.clay(c, { roughness: .5, envMapIntensity: .8 })); m.position.z = r * .5; g.add(m); g.rotation.y = rnd() * 6; scene.add(g); things.push({ d: new Drifter(x, z, 1, .1), g, seed: rnd(), lift: 0, size: r }); };
  shell(-7.2, 3.4, .46, 0xffd9c9); shell(10.9, .9, .54, 0xf7b9c4); shell(2.4, 4, .38, 0xfff0dc); shell(-12.4, -1.2, .44, 0xe6c4ee); shell(5.6, 4.3, .36, 0xe6c4ee); shell(-2.9, 4.2, .4, 0xf7b9c4);
  function moveThings(dt) {
    for (const o of things) {
      o.d.step(dt, shore, t, o.seed); o.lift += ((o.d.held >= 0 ? 1 : 0) - o.lift) * (1 - Math.exp(-dt * 9));
      o.d.p.forEach((q, i) => { const base = Math.max(.01, seaY(q.x, q.z)), near = o.d.held >= 0 ? Math.exp(-Math.abs(i - o.d.held) * .55) : .5; q.y += (base + o.lift * near * .55 - q.y) * (1 - Math.exp(-dt * 12)); });
      if (o.r) o.r.shape(o.d.p, t, o.seed); else { const q = o.d.p[0], wet = shore.depth(q.x, q.z) > .15; o.g.position.set(q.x, q.y + .03, q.z); if (wet) o.g.rotation.y += dt * .25 * Math.sin(o.seed * 20); o.g.rotation.x = wet ? Math.sin(t * 1.2 + o.seed * 9) * .12 : o.g.rotation.x * .92; }
    }
  }

  /* ---------- The axolotl: company only, never asks for anything ---------- */
  const pal = toys.axolotl(), SOLID = [[0, -7.4, 2.7], [-3.5, -5.9, .3], [3.5, -5.9, .3], [-8.6, -4.2, .3], [8.7, -4, .3]].map(([x, z, r]) => ({ r: r * K, m: { position: { x: x * K, z: z * K } } })), P = { x: 6.9, z: -4.2, tx: 6.9, tz: -4.2, face: -.35, wait: 4, joy: 0, size: 1, on: true, walk: 0, nap: 0, y: 0 }; scene.add(pal);
  function movePal(dt) {
    const u = pal.userData, night = view.goal === 'night'; P.size += ((P.on ? 1 : 0) - P.size) * (1 - Math.exp(-dt * 6)); pal.visible = P.size > .02; if (!pal.visible) return;
    const wet = shore.depth(P.x, P.z), swim = wet > .35; P.nap += ((night && !swim && !P.joy ? 1 : 0) - P.nap) * (1 - Math.exp(-dt * .9)); P.joy = Math.max(0, P.joy - dt);
    const room = Math.max(1.5, view.far * .268 * view.cam.aspect - 1.5); P.tx = clamp(P.tx, -room, room); if (t < .1) P.x = P.tx;   // stay where this screen can see her
    const dx = P.tx - P.x, dz = P.tz - P.z, far = Math.hypot(dx, dz); let want = P.face;
    if (far > .15 && P.nap < .3) { const sp = .9 * dt; P.x += dx / far * Math.min(sp, far); P.z += dz / far * Math.min(sp, far); P.walk += dt * 7; want = Math.atan2(dx, dz); }
    else if ((P.wait -= dt) < 0 && !night) { P.wait = 7 + rnd() * 12; P.tx = (rnd() - .5) * 20; P.tz = -6.3 + rnd() * 6; } else want = Math.sin(t * .13) * .5;
    if (swim) { P.z -= shore.speedAt(P.x) * dt * .55; P.x += Math.sin(t * .8) * dt * .2; P.z = clamp(P.z, -7, 5); P.walk += dt * 3; }
    for (const q of [...pearls, ...SOLID]) { const ex = P.x - q.m.position.x, ez = P.z - q.m.position.z, e = Math.hypot(ex, ez), min = q.r + 1.25; if (e < min && e > .01) { const k = 1 - Math.exp(-dt * 6), side = ex * dz - ez * dx > 0 ? 1 : -1; P.x += ex / e * (min - e) * k; P.z += ez / e * (min - e) * k; if (far > .15) { P.x += ez / e * side * dt * .6; P.z -= ex / e * side * dt * .6; } if (Math.hypot(P.tx - q.m.position.x, P.tz - q.m.position.z) < min) { P.tx = P.x; P.tz = P.z; } } }
    let turn = want - P.face; turn = Math.atan2(Math.sin(turn), Math.cos(turn)); P.face += turn * (1 - Math.exp(-dt * 2.6)); P.y += ((swim ? seaY(P.x, P.z) - .12 + Math.sin(t * 1.7) * .05 : 0) - P.y) * (1 - Math.exp(-dt * 7));
    const moving = far > .15 && P.nap < .3 || swim ? 1 : 0, hop = P.joy > 0 ? Math.abs(Math.sin(P.joy * 7)) * .55 * Math.min(1, P.joy) : 0; pal.position.set(P.x, P.y + hop, P.z); pal.rotation.set(0, P.face, 0); pal.scale.setScalar(1.05 * P.size);
    const br = Math.sin(t * (1.9 - P.nap)) * .016; u.body.scale.set(1 + br, 1 - br + hop * .08, 1 + br); u.body.position.y = -P.nap * .13; u.body.rotation.z = Math.sin(P.walk) * .05 * moving;
    /* she looks towards whatever you're doing */
    let look = 0, nod = 0; const f = [...touches.values()][0]; if (f && P.nap < .5) { look = Math.atan2(f.x - P.x, f.z - P.z) - P.face; look = clamp(Math.atan2(Math.sin(look), Math.cos(look)), -.75, .75); nod = .08; }
    u.head.rotation.y += (look - u.head.rotation.y) * (1 - Math.exp(-dt * 4)); u.head.rotation.x += (nod - .22 + P.nap * .02 - u.head.rotation.x) * (1 - Math.exp(-dt * 3)); u.head.rotation.z = Math.sin(t * .5) * .04 + P.nap * .1; u.head.position.y = .82 - P.nap * .16;
    u.tail.rotation.y = Math.sin(t * (1.3 + moving * 2 + (P.joy > 0 ? 8 : 0))) * (.16 + moving * .2); u.legs.forEach((l, i) => { l.rotation.x = Math.sin(P.walk + (i % 3 ? Math.PI : 0)) * .5 * moving; }); for (const [g, z, s, i] of u.gills) g.rotation.z = z + s * Math.sin(t * 1.6 + i * .8) * .07 + s * (P.joy > 0 ? Math.sin(t * 22 + i) * .16 : 0);
    const shut = P.nap > .55 || (t % 5.3) < .13; u.eyes.forEach(e => e.visible = !shut); u.lids.forEach(e => e.visible = shut);
  }

  /* ---------- The golden rake ---------- */
  const rake = toys.goldRake(); rake.visible = false; scene.add(rake); let rakeOn = 0, rakeAim = 0;

  /* ---------- Fingers ---------- */
  const touches = new Map();
  canvas.addEventListener('pointerdown', e => {
    e.preventDefault(); wake(); sound.start(); closeSongs(); try { canvas.setPointerCapture(e.pointerId); } catch {}
    const g = view.ground(e.clientX, e.clientY, .1), id = e.pointerId;
    if (P.on && P.size > .5) { const o = view.aim(e.clientX, e.clientY).ray, hit = o.distanceToPoint(new T.Vector3(P.x, P.y + .75, P.z)); if (hit < .95) { P.joy = 1.3; sound.chirp(); touches.set(id, { kind: 'pal', ...g }); return; } }
    let best = { d: shore.depth(g.x, g.z) > 0 ? .38 : .6 }; for (const o of things) { const n = o.d.near(g.x, g.z); if (n.d < best.d) best = { d: n.d, i: n.i, o }; }
    if (best.o) { best.o.d.hold(best.i, g.x, g.z); touches.set(id, { kind: 'thing', ...g, o: best.o, i: best.i }); return; }
    if (shore.depth(g.x, g.z) > -.3) { shore.grab(id, side(g.x), g.z); touches.set(id, { kind: 'sea', ...g, lx: g.x, lz: g.z, gone: 0, at: performance.now() }); ripples.poke(g.x, g.z, .5, .035); for (let i = 0; i < 4; i++) addLoose(g.x + (rnd() - .5) * .6, g.z + (rnd() - .5) * .6, (rnd() - .5) * 2, (rnd() - .5) * 2, .07 + rnd() * .1); return; }
    if (popNear(g.x, g.z, .28)) { touches.set(id, { kind: 'pop', ...g }); return; }
    const i = pearls.findIndex(p => Math.hypot(p.m.position.x - g.x, p.m.position.z - g.z) < p.r * 1.25);
    if (i >= 0) { touches.set(id, { kind: 'pearl', ...g, p: pearls[i], sx: g.x, sz: g.z, moved: false }); return; }
    if (tool === 'pearl') { addPearl(g.x, g.z, .3 + rnd() * .34); sound.bell(); return; }
    touches.set(id, { kind: 'sand', ...g, ax: g.x, ay: up(g.z), dir: null, speed: 0 });
  });
  canvas.addEventListener('pointermove', e => {
    const f = touches.get(e.pointerId); if (!f) return; const g = view.ground(e.clientX, e.clientY, .1); f.x = g.x; f.z = g.z;
    if (f.kind === 'sea') { const now = performance.now(); shore.move(e.pointerId, side(g.x), g.z, (now - f.at) / 1000); f.at = now; }
    else if (f.kind === 'pearl' && (f.moved || Math.hypot(g.x - f.sx, g.z - f.sz) > .2)) { f.moved = true; f.p.m.position.x = clamp(g.x, 1 - SIDE, SIDE - 1); f.p.m.position.z = clamp(g.z, 2 - NEAR, NEAR - 1); }
    else if (f.kind === 'pop') popNear(g.x, g.z, .2);
  });
  function lift(e) {
    const f = touches.get(e.pointerId); if (!f) return; touches.delete(e.pointerId);
    if (f.kind === 'sea') { const big = shore.release(e.pointerId); if (big > .2) { ripples.poke(f.x, f.z, big * 1.4, .09); for (let i = 0; i < big * 26; i++) addLoose(f.x + (rnd() - .5) * 5, f.z + (rnd() - .8) * 1.4, (rnd() - .5) * 2, -3 * big - rnd() * 3, .08 + rnd() * .16); } }
    else if (f.kind === 'thing') f.o.d.drop();
    else if (f.kind === 'pearl') { const q = f.p.m.position; if (!f.moved && tool === 'pearl') { scene.remove(f.p.m); pearls.splice(pearls.indexOf(f.p), 1); sound.pop(); } else if (shore.depth(q.x, q.z) < 0) { rings.push({ x: q.x, y: up(q.z), inner: f.p.r * .96, r: f.p.r * .9, to: f.p.r + 1.2, glow: 1 }); sound.bell(); } }
    else if (f.kind === 'sand') drag(f, .12);
  }
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(n, lift); canvas.addEventListener('gesturestart', e => e.preventDefault());
  /* On Amelia's games site, show the way back to the other games */
  if (/amelia/i.test(location.pathname)) { const h = $('#home'); h.href = '../index.html'; h.hidden = false; }

  /* The rake trails just behind the finger, which irons out wobbles */
  function drag(f, dt) {
    const k = 1 - Math.exp(-dt * 20), ty = up(f.z), nx = f.ax + (f.x - f.ax) * k, ny = f.ay + (ty - f.ay) * k, l = Math.hypot(nx - f.ax, ny - f.ay); f.speed = l / Math.max(dt, .001); if (l < .025) return;
    const d = [(nx - f.ax) / l, (ny - f.ay) / l]; stroke(f.ax, f.ay, nx, ny, d, f.dir || d); f.ax = nx; f.ay = ny; f.dir = d; popNear(nx, up(ny), .25);
  }
  function fingers(dt) {
    let hand = null; raking = 0; stir *= Math.exp(-dt * 3); let gather = 0;
    for (const [id, f] of touches) {
      if (f.kind === 'sand') { drag(f, dt); raking = Math.max(raking, f.speed); hand = f; }
      else if (f.kind === 'thing') f.o.d.hold(f.i, f.x, f.z);
      else if (f.kind === 'sea') {
        const dx = f.x - f.lx, dz = f.z - f.lz, l = Math.hypot(dx, dz); f.gone += l; stir = Math.min(12, stir + l * 2); if (l > .02) ripples.poke(f.x, f.z, clamp(l * .9, .04, .4), .03);
        if (f.gone > .34) { f.gone = 0; const v = 1 / Math.max(dt, .01); addLoose(f.x + (rnd() - .5) * .5, f.z + (rnd() - .5) * .5, clamp(dx * v * .35, -5, 5) + rnd() - .5, clamp(dz * v * .35, -5, 5) + rnd() - .5, .07 + rnd() * .13); } f.lx = f.x; f.lz = f.z;
        const g = shore.grabs.get(id); if (g && g.charge > .02) { gather = Math.max(gather, g.charge); if (rnd() < dt * 26 * g.charge) { const a = rnd() * 6.28, r = 1.6 + rnd() * 1.2; addLoose(f.x + Math.cos(a) * r, f.z + Math.sin(a) * r * .7, -Math.cos(a) * 1.7 - Math.sin(a), -Math.sin(a) * 1.3 + Math.cos(a), .06 + rnd() * .1); } if (rnd() < dt * 8) ripples.poke(f.x, f.z, .12 * g.charge, .05); }
      }
    }
    const show = hand && hand.dir && TOOLS[tool].tines > 1; rakeOn += ((show ? 1 : 0) - rakeOn) * (1 - Math.exp(-dt * (show ? 14 : 5))); rake.visible = rakeOn > .03;
    if (show) { const a = Math.atan2(hand.dir[0], -hand.dir[1]), dd = Math.atan2(Math.sin(a - rakeAim), Math.cos(a - rakeAim)); rakeAim += dd * (1 - Math.exp(-dt * 12)); rake.position.set(hand.ax, 0, up(hand.ay)); rake.rotation.y = rakeAim; } rake.position.y = (1 - rakeOn) * .5; rake.scale.setScalar(Math.max(.01, rakeOn) * (flower ? .66 : 1));
    return gather;
  }

  /* ---------- Buttons ---------- */
  let idle; function wake() { document.body.classList.remove('quiet'); clearTimeout(idle); idle = setTimeout(() => { if ($('#songs').hidden) document.body.classList.add('quiet'); }, 3500); }
  document.addEventListener('pointerdown', wake); document.addEventListener('keydown', wake); const press = (b, v) => b.setAttribute('aria-pressed', v);
  document.querySelectorAll('[data-tool]').forEach(b => b.onclick = () => { sound.start(); tool = b.dataset.tool; document.querySelectorAll('[data-tool]').forEach(x => press(x, x === b)); });
  $('#flower').onclick = e => { sound.start(); flower = !flower; press(e.currentTarget, flower); };
  $('#pal').onclick = e => { sound.start(); P.on = !P.on; press(e.currentTarget, P.on); if (P.on) sound.chirp(); try { localStorage.setItem('tg-pal', P.on ? '1' : '0'); } catch {} };
  const SKY = ['day', 'dusk', 'night']; function setSky(s) { view.goal = s; document.body.dataset.sky = s; document.querySelectorAll('#sky svg').forEach(v => v.toggleAttribute('hidden', v.dataset.sky !== s)); $('#sky').setAttribute('aria-label', { day: 'Daytime. Change to sunset', dusk: 'Sunset. Change to night', night: 'Night. Change to daytime' }[s]); sound.light(s); }
  $('#sky').onclick = () => { sound.start(); setSky(SKY[(SKY.indexOf(view.goal) + 1) % 3]); };
  $('#fx').onclick = e => { sound.start(); sound.effects = !sound.effects; press(e.currentTarget, sound.effects); };
  function closeSongs() { $('#songs').hidden = true; $('#music').setAttribute('aria-expanded', 'false'); }
  $('#music').onclick = e => { sound.start(); const s = $('#songs'); s.hidden = !s.hidden; e.currentTarget.setAttribute('aria-expanded', !s.hidden); };
  function drawSongs() { const box = $('#songs'); box.textContent = ''; const row = (m, name) => { const b = document.createElement('button'); b.textContent = name; const on = sound.mode === m; press(b, on); if (sound.current && sound.current.id === m) b.classList.add('playing'); b.onclick = () => sound.choose(m); box.append(b); }; row('auto', 'Follow the light'); sound.SONGS.forEach(s => row(s.id, s.name)); row('off', 'No music'); }
  sound.onChange = drawSongs; document.addEventListener('visibilitychange', () => sound.sleep(document.hidden)); addEventListener('resize', () => view.size());

  /* ---------- Every frame ---------- */
  let slow = 0, count = 0, late = 0;
  function tick(dt) {
    t += dt; const gather = fingers(dt); shore.step(dt);
    for (let i = rings.length - 1; i >= 0; i--) { const g = rings[i]; g.r = g.quick ? g.to : Math.min(g.to, g.r + 1.5 * dt); ground.ring(g.x, g.y, g.r, g.inner, .24, g.glow); if (g.r >= g.to) rings.splice(i, 1); }
    for (const p of pearls) { p.grow = Math.min(1, p.grow + dt * 3); const k = p.grow, b = 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2, r = p.r * Math.max(.05, b); p.m.scale.setScalar(r); p.m.position.y = p.r * .34 + Math.max(0, shore.depth(p.m.position.x, p.m.position.z)) * 0; }
    ground.step(dt, t, shore); ripples.step(); moveThings(dt); moveFoam(dt); movePal(dt); view.light(dt, palace); view.place(t); sound.update(dt, { push: shore.push, fall: shore.fall, stir, rake: raking, gather });
  }
  function frame(now) {
    const real = (now - last) / 1000 || .016; last = now; tick(Math.min(.05, real)); view.draw();
    /* If a device is struggling, draw a little less sharply rather than stutter */
    if (real < .5 && t > 4) { slow += real; if (++count === 90) { late = slow / 90 > .026 ? late + 1 : 0; slow = count = 0; if (late === 2 && view.scale > .8 && !document.hidden) { late = 0; view.scale = Math.max(.8, view.scale * .82); view.size(); } } } requestAnimationFrame(frame);
  }
  try { if (localStorage.getItem('tg-pal') === '0') { P.on = false; P.size = 0; press($('#pal'), false); } } catch {}
  firstPattern(); addPearl(CENTRE.x, up(CENTRE.y), .46, true); addPearl(-7.7, -3.7, .72, true); addPearl(-6.5, -2.5, .4, true); addPearl(8.3, -.7, .58, true); addPearl(-10.9, .6, .46, true); rings.splice(0).forEach(g => ground.ring(g.x, g.y, g.to, g.inner, .24, 0));
  setSky('day'); view.light(1, palace, true); drawSongs(); wake(); requestAnimationFrame(frame); TG.game = { view, shore, touches, P, pearls, things, loose, piles, tick };
})();
