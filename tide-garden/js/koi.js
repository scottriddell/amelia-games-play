/* The koi pond's models: floating lanterns, a stone lantern on a mossy rock, iris, and a duckling in a rain hat. The koi are in water.js. */
(function () {
  'use strict';
  const T = THREE, { toys } = TG, TAU = Math.PI * 2;
  const rnd = (seed => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; })(5012027);

  const colors = {
    day: { sun: 0xfff3dc, sky: 0xd9ecf0, floor: 0x9dbfae, back: 0xeaf5f0, shallow: 0x74b8a8, deep: 0x17595f, foam: 0xf5fbf7, glow: 0xffdf9e, amb: 0x879490 },
    dusk: { sun: 0xffb98c, sky: 0xc9a6c4, floor: 0x7d7088, back: 0xf6bf9f, shallow: 0x5d86a0, deep: 0x1b3557, foam: 0xfff0e6, glow: 0xffcf9a, amb: 0x7c7088 },
    night: { sun: 0xa9c0f0, sky: 0x4a62a0, floor: 0x24345a, back: 0x2c4178, shallow: 0x265f80, deep: 0x071a36, foam: 0xd2e6ff, glow: 0xffd798, amb: 0x42527a },
  };

  /* A rock with moss on its shoulders: the moss is painted on wherever the surface faces up */
  function rockGeo(r, seed, sx, sy, sz) {
    const g = toys.lump(r, .075, seed, sx, sy, sz), p = g.attributes.position, n = g.attributes.normal, a = [], grey = new T.Color(0x5c6468), dark = new T.Color(0x394146), moss = new T.Color(0x6c8f4e), c = new T.Color();
    for (let i = 0; i < p.count; i++) { const up = n.getY(i) + .22 * Math.sin(p.getX(i) * 4.1 + seed) * Math.cos(p.getZ(i) * 3.7), k = Math.max(0, Math.min(1, (up - .5) * 3.2)); c.copy(dark).lerp(grey, Math.max(0, Math.min(1, .5 + n.getY(i) * .6))).lerp(moss, k); a.push(c.r, c.g, c.b); }
    g.setAttribute('color', new T.Float32BufferAttribute(a, 3)); return g;
  }

  /* Everything in a group that shares a material becomes one shape. Dozens of little parts would each cost a drawing step. */
  function fuse(group) {
    group.updateMatrixWorld(true); const back = group.matrixWorld.clone().invert(), by = new Map(), old = [];
    group.traverse(m => { if (!m.isMesh) return; old.push(m); const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(); for (const k in g.attributes) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); g.applyMatrix4(new T.Matrix4().multiplyMatrices(back, m.matrixWorld)); if (!by.has(m.material)) by.set(m.material, { list: [], cast: false }); const e = by.get(m.material); e.list.push(g); e.cast ||= m.castShadow; });
    for (const m of old) m.removeFromParent(); for (const [mat, e] of by) { const m = toys.mesh(T.mergeGeometries(e.list), mat); m.castShadow = e.cast; group.add(m); } return group;
  }

  /* ---------- The stone edge: flat, roundish stones of all sizes, packed along the sides of whatever screen this is ---------- */
  function flatStone(seed) {
    const N = 22, H = .24, RINGS = [[0, 1], [.45, 1], [.72, .97], [.87, .86], [.96, .58], [1, .15], [.97, -.35], [.84, -1]], pos = [], col = [], idx = [], c = new T.Color(), moss = new T.Color(0x7c9a52);
    for (const [k, y] of RINGS) for (let i = 0; i < N; i++) {
      const a = i / N * TAU, R = (1 + .085 * Math.sin(a * 2 + seed) + .055 * Math.sin(a * 3 + seed * 2.3) + .03 * Math.sin(a * 5 + seed * 4.1)) * k, x = Math.cos(a) * R, z = Math.sin(a) * R; pos.push(x, y * H + .022 * Math.sin(x * 3.3 + seed) * Math.cos(z * 2.9 + seed * 1.7) + .05 * x * Math.sin(seed * 5), z);
      c.setScalar(.93 + .07 * Math.sin(x * 5.1 + seed * 3) * Math.cos(z * 4.3 + seed)); c.lerp(moss, Math.max(0, Math.sin(a + seed * 7) - .35) * Math.max(0, k - .62) * 2.1); col.push(c.r, c.g, c.b);
    }
    for (let j = 0; j < RINGS.length - 1; j++) for (let i = 0; i < N; i++) { const a = j * N + i, b = j * N + (i + 1) % N; if (j) idx.push(a, b, a + N); idx.push(b, b + N, a + N); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); const n = g.attributes.normal; for (let i = 0; i < N; i++) n.setXYZ(i, 0, 1, 0); return g;
  }
  const GREYS = [0x989d9a, 0xaaa294, 0x7f888c, 0xbab2a3, 0x8f9484, 0xa59a8c].map(h => new T.Color(h));
  function stoneEdge(mat, earth) {
    const MOST = 70, root = new T.Group(), kinds = [1.3, 2.9, 4.4, 5.8].map(s => { const m = new T.InstancedMesh(flatStone(s), mat, MOST); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; root.add(m); return m; }), ground = toys.mesh(new T.BufferGeometry(), earth); ground.castShadow = false; ground.frustumCulled = false; root.add(ground);
    const api = { root, stones: [] };
    /* see: the part of the world on screen, as in Shore.bank. band: about how wide a big stone's radius is. */
    api.lay = (see, band, rocks) => {
      let s = 7151; const r1 = () => (s = (s * 16807) % 2147483647) / 2147483647, list = api.stones = [], half = z => see.a + see.b * z, q = [[-half(see.z0), see.z0], [half(see.z0), see.z0], [half(see.z1), see.z1], [-half(see.z1), see.z1]];
      const along = [0, 1, 2, 3].map(i => { const [ax, az] = q[i], [bx, bz] = q[(i + 1) % 4], len = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / len, dz = (bz - az) / len; return { len, at: (d, inset) => [ax + dx * d - dz * inset, az + dz * d + dx * inset] }; });
      /* a mossy rock that reaches the edge stands in for the stones there */
      const fits = (x, z, r, snug) => !list.some(o => Math.hypot(o.x - x, o.z - z) < (o.r + r) * snug) && !rocks.some(o => Math.hypot(o[0] - x, o[1] - z) < o[2] * .8 + r * .7), add = (x, z, r) => list.push({ x, z, r });
      /* A row of all sizes, far enough in to see them whole, then smaller ones behind and in the gaps, and a few pebbles at the water. */
      for (const e of along) for (let d = band * .5, r = band * .9; d < e.len;) { const next = band * (r1() < .3 ? .45 + r1() * .2 : .68 + r1() * .5), [x, z] = e.at(d, r * .62 + band * (.12 + r1() * .5)); if (fits(x, z, r, .93)) add(x, z, r); d += (r + next) * .95; r = next; }
      for (const [tries, big, small, lo, hi] of [[500, .75, .45, -.7, .9], [900, .45, .24, -.3, 1.45], [500, .24, .13, .2, 1.95]]) for (let i = 0; i < tries; i++) { const e = along[Math.floor(r1() * 4)], r = band * (small + r1() * (big - small)), [x, z] = e.at(r1() * e.len, band * (lo + r1() * (hi - lo))); if (fits(x, z, r, .97)) add(x, z, r); }
      const o = new T.Object3D(), used = kinds.map(() => 0), c = new T.Color(); o.rotation.order = 'YXZ';
      for (const t of list) { let k = Math.floor(r1() * 4); for (let i = 0; i < 4 && used[k] >= MOST; i++) k = (k + 1) % 4; if (used[k] >= MOST) break; o.position.set(t.x, .1 + r1() * .07, t.z); o.rotation.set((r1() - .5) * .09, r1() * TAU, (r1() - .5) * .09); o.scale.set(t.r, .5 + .4 * Math.min(1, t.r) + r1() * .2, t.r); o.updateMatrix(); kinds[k].setMatrixAt(used[k], o.matrix); kinds[k].setColorAt(used[k]++, c.copy(GREYS[Math.floor(r1() * GREYS.length)]).multiplyScalar(.9 + r1() * .2)); }
      kinds.forEach((m, i) => { m.count = used[i]; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; });
      /* mossy earth under them with a ragged edge, so no water shows behind the stones */
      const S = new T.Shape(), hole = new T.Path(), out = 70, pts = along.flatMap(e => { const n = Math.ceil(e.len / band); return Array.from({ length: n - 3 }, (_, i) => e.at((i + 2) / n * e.len, band * (.6 + r1() * .4))); }); S.moveTo(-out, -out); S.lineTo(out, -out); S.lineTo(out, out); S.lineTo(-out, out); S.closePath(); pts.forEach(([x, z], i) => hole[i ? 'lineTo' : 'moveTo'](x, -z)); hole.closePath(); S.holes.push(hole);
      ground.geometry.dispose(); ground.geometry = new T.ShapeGeometry(S).rotateX(-Math.PI / 2); ground.position.y = .07;
    };
    return api;
  }

  function build() {
    const { clay, felt, mesh, ball, brass, roundStep, slab } = toys, g = new T.Group(), solids = [], lamps = [];
    const rock = clay(0xffffff, { vertexColors: true, roughness: .9 }).clone(), stone = clay(0x9a9f9c).clone(), stoneDark = clay(0x7d8482).clone(), paper = { color: 0xfff1d8, emissive: 0xffb864, emissiveIntensity: .7, roughness: .7 }, wood = clay(0x6a4a36).clone();
    const put = (x, z, r, seed, sx = 1.15, sy = .62, sz = 1) => { const m = mesh(rockGeo(r, seed, sx, sy, sz), rock, x, -.08 * r, z); m.layers.enable(1); /* so its foot shows under the water */ g.add(m); solids.push([x, z, r * 1.12]); };

    /* ---------- The island: one big mossy rock with a snow-viewing lantern on it ---------- */
    put(5.9, -4.7, 1.15, 2.2, 1.35, .46, 1.05); put(7.35, -3.9, .6, 4.1); put(4.5, -4.0, .42, 1.2); put(7.9, -5.3, .8, 6.3);
    const light = new T.Group(); light.position.set(5.85, .40, -4.8); g.add(light); const glass = new T.MeshStandardMaterial(paper);
    for (let i = 0; i < 4; i++) { const a = (i + .5) / 4 * TAU, l = mesh(new T.CapsuleGeometry(.085, .42, 5, 10), stone, Math.cos(a) * .40, .2, Math.sin(a) * .40); l.rotation.set(Math.sin(a) * .28, 0, -Math.cos(a) * .28); light.add(l); }
    light.add(mesh(roundStep(.52, .12), stoneDark, 0, .44), mesh(ball(.27, 1, .95, 1, 18), glass, 0, .78, 0, false));
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; light.add(mesh(new T.CapsuleGeometry(.045, .38, 4, 8), stone, Math.cos(a) * .31, .78, Math.sin(a) * .31)); }
    /* its wide roof, like a mushroom with a little knob */
    const roof = [[0, .36], [.16, .34], [.5, .2], [.86, .03], [.9, -.03], [.84, -.07], [.4, -.05], [0, -.05]].reverse().map(p => new T.Vector2(...p));
    light.add(mesh(new T.LatheGeometry(new T.SplineCurve(roof).getPoints(40), 40), stone, 0, 1.09), mesh(ball(.12, 1, 1.1, 1, 14), stoneDark, 0, 1.52)); fuse(light);

    /* ---------- A second cluster, with iris ---------- */
    put(-7.7, -5.0, .95, 3.3, 1.2, .55, 1); put(-6.5, -5.7, .52, 5.2); put(-8.8, -3.9, .6, 7.7); put(9.9, 2.6, .9, 8.8, 1.2, .5, 1); put(8.9, 3.5, .45, 2.9);
    const blade = new T.Shape(); blade.moveTo(-.05, 0); blade.quadraticCurveTo(-.075, .8, 0, 1.5); blade.quadraticCurveTo(.075, .8, .05, 0); blade.closePath();
    const bladeGeo = slab(blade, .012, .012, true), green = clay(0x5d8a55).clone(), sway = [], petal = ball(.15, .62, .22, 1, 12).translate(0, 0, .13);
    for (const [x, z, n, blooms] of [[-7.0, -4.35, 11, 3], [-8.6, -4.9, 9, 2], [7.0, -5.3, 9, 2], [9.5, 3.5, 9, 2]]) {
      const c = new T.Group(); c.position.set(x, -.05, z); g.add(c); sway.push([c, rnd() * 9]);
      for (let i = 0; i < n; i++) { const a = rnd() * TAU, d = rnd() * .3, b = mesh(bladeGeo, green, Math.cos(a) * d, 0, Math.sin(a) * d); b.rotation.set(Math.sin(a) * (.12 + rnd() * .25), rnd() * TAU, -Math.cos(a) * (.12 + rnd() * .25)); b.scale.setScalar(.7 + rnd() * .5); c.add(b); }
      for (let i = 0; i < blooms; i++) { const a = rnd() * TAU, d = .12 + rnd() * .2, h = 1.15 + rnd() * .4, f = new T.Group(); f.position.set(Math.cos(a) * d * 2, h, Math.sin(a) * d * 2); c.add(mesh(new T.CapsuleGeometry(.022, h, 4, 6).translate(0, h / 2, 0), green, Math.cos(a) * d * 2, 0, Math.sin(a) * d * 2)); for (let k = 0; k < 6; k++) { const m = mesh(petal, k % 2 ? felt(0x8a78d0) : felt(0xb3a4ea)); m.rotation.set(k % 2 ? .45 : -.75, k / 6 * TAU, 0, 'YXZ'); f.add(m); } f.add(mesh(ball(.05), felt(0xf2cf62), 0, .05, 0)); c.add(f); }
      fuse(c);
    }

    /* ---------- Four paper lanterns afloat on little wooden trays ---------- */
    const tray = slab((() => { const s = new T.Shape(), h = .42; s.moveTo(-h, -h); s.lineTo(h, -h); s.lineTo(h, h); s.lineTo(-h, h); s.closePath(); return s; })(), .05, .05).rotateX(Math.PI / 2);
    for (const [x, z, k] of [[-3.1, -5.3, 1], [2.1, -5.2, .95], [-5.9, .7, .95], [6.4, .9, 1]]) {
      const l = new T.Group(); l.position.set(x, 0, z); l.scale.setScalar(k); l.rotation.y = x; const glow = l.userData.glow = new T.MeshStandardMaterial(paper);
      l.add(mesh(tray, wood, 0, .05, 0), mesh(new T.CylinderGeometry(.27, .24, .62, 4, 1).rotateY(Math.PI / 4).scale(1.15, 1, 1.15), glow, 0, .42, 0));
      for (let i = 0; i < 4; i++) { const a = (i + .5) / 4 * TAU; l.add(mesh(new T.CapsuleGeometry(.028, .62, 4, 6), wood, Math.cos(a) * .31, .42, Math.sin(a) * .31)); }
      for (const y of [.12, .74]) { const r = mesh(new T.TorusGeometry(.31, .03, 6, 4).rotateX(Math.PI / 2).rotateY(Math.PI / 4), wood, 0, y, 0); l.add(r); } fuse(l); g.add(l); lamps.push(l); solids.push([x, z, .5]); l.userData.home = [x, z, rnd() * 9]; l.userData.first = [x, z];
    }
    const flat = clay(0xffffff, { vertexColors: true, roughness: .88 }).clone(), earth = clay(0x4d5a3a).clone(), edge = stoneEdge(flat, earth); edge.root.scale.setScalar(1 / TG.WORLD.k); g.add(edge.root);

    const mats = [[flat, .5], [earth, .34], [rock, .30], [stone, .36], [stoneDark, .36], [green, .34], [wood, .45]].map(([m, k]) => ({ m, day: m.color.clone(), dark: m.color.clone().multiplyScalar(k).lerp(new T.Color(0x22345c), .35) })); let was = -1;
    function tick(t, dt, night) {
      for (const l of lamps) { const [x, z, s] = l.userData.home; l.position.set(x + Math.sin(t * .11 + s) * .22, .02 + Math.sin(t * 1.1 + s) * .02, z + Math.cos(t * .09 + s) * .16); l.rotation.x = Math.sin(t * .9 + s) * .035; l.rotation.y = x + Math.sin(t * .07 + s) * .5; }
      for (const [c, s] of sway) { c.rotation.z = Math.sin(t * .8 + s) * .03; c.rotation.x = Math.cos(t * .63 + s) * .02; }
      glass.emissiveIntensity = .5 + lamps[0].userData.glow.emissiveIntensity * .75; /* stones go darker and shinier in the rain */
      const wet = g.userData.wet || 0, now = night + wet * 9; if (now === was) return; was = now; for (const k of mats) k.m.color.copy(k.day).lerp(k.dark, night); for (const m of [flat, rock]) { m.color.multiplyScalar(1 - .3 * wet); m.roughness = .88 - .5 * wet; }
    }
    Object.assign(g.userData, { edge, lamps, solids, star: { x: 5.85, y: 1.2, z: -4.8 }, tick }); return g;
  }

  /* ---------- A duckling. It only ever floats, so what's under the water is left out. ---------- */
  function friend() {
    const { clay, felt, mesh, ball, fuzz } = toys, root = new T.Group(), body = new T.Group(); root.add(body); const YELLOW = 0xf7cf58, down = felt(YELLOW), pale = felt(0xfbe396), bill = clay(0xf0913f, { roughness: .6 }), dark = new T.MeshPhysicalMaterial({ color: 0x1c1420, roughness: .12, clearcoat: 1, envMapIntensity: 1.2 }), white = new T.MeshBasicMaterial({ color: 0xffffff });
    const fluffy = (parent, geo, x, y, z, len = .05) => { const m = mesh(geo, down, x, y, z); parent.add(m); fuzz(m, geo, YELLOW, 6, len); return m; };
    fluffy(body, ball(.62, .98, .74, 1.28, 32), 0, .36, -.12); body.add(mesh(ball(.44, .98, .8, .8), pale, 0, .36, .36));
    const wings = [-1, 1].map(s => { const w = new T.Group(); w.position.set(s * .55, .48, -.12); const geo = ball(.34, .34, .62, 1.25, 20).translate(0, -.04, -.12); w.add(mesh(geo, down)); fuzz(w.children[0], geo, 0xf2c244, 5, .04); w.rotation.set(-.12, s * -.16, s * .18); body.add(w); return w; });
    const tail = new T.Group(); tail.position.set(0, .52, -.82); body.add(tail); const tip = new T.ConeGeometry(.2, .46, 16).rotateX(-Math.PI / 2 + .55).translate(0, .08, -.12); tail.add(mesh(tip, down)); fuzz(tail.children[0], tip, YELLOW, 4, .04);
    const headY = .98, head = new T.Group(); head.position.set(0, headY, .42); body.add(head); fluffy(head, ball(.47, 1.05, .97, 1, 32), 0, .08, 0, .045);
    head.add(mesh(ball(.2, 1.15, .34, 1.15, 20), bill, 0, .0, .52), mesh(ball(.17, 1.05, .28, 1.05, 18), clay(0xd97a30, { roughness: .6 }), 0, -.055, .49));
    const eyes = [], lids = []; for (const s of [-1, 1]) {
      const e = new T.Group(); e.position.set(s * .27, .15, .365); e.rotation.y = s * .45; e.add(mesh(ball(.083, 1, 1.12, .7, 18), dark, 0, 0, 0, false), mesh(ball(.028, 1, 1, .6, 8), white, .026, .036, .052, false)); head.add(e); eyes.push(e);
      const lid = mesh(new T.TorusGeometry(.078, .017, 7, 14, Math.PI).rotateZ(Math.PI), dark, s * .285, .17, .40, false); lid.rotation.y = s * .45; lid.visible = false; head.add(lid); lids.push(lid);
      head.add(mesh(ball(.09, 1.1, .75, .35, 12), new T.MeshStandardMaterial({ color: 0xf7977c, roughness: 1, transparent: true, opacity: .75 }), s * .38, .0, .29, false));
    }
    /* a straw rain hat, held on with a red cord */
    const hat = new T.Group(); hat.position.set(0, .40, -.02); hat.rotation.x = -.12; const cone = new T.LatheGeometry(new T.SplineCurve([[.6, 0], [.62, .03], [.42, .15], [.2, .28], [.05, .36], [0, .37]].map(p => new T.Vector2(...p))).getPoints(30), 40); hat.add(mesh(cone, clay(0xdcb673, { side: T.DoubleSide })));
    for (const [r, y] of [[.5, .115], [.36, .195], [.22, .28]]) hat.add(mesh(new T.TorusGeometry(r, .014, 6, 40).rotateX(Math.PI / 2), clay(0xb98d4c), 0, y, 0, false)); hat.add(mesh(ball(.05), felt(0xcf4b3f), 0, .385, 0)); head.add(hat);
    const legs = [0, 1, 2, 3].map(() => { const l = new T.Group(); body.add(l); return l; });
    Object.assign(root.userData, { body, head, tail, legs, eyes, lids, gills: [], hat, headTop: .46, headY, wings }); root.scale.setScalar(1.05); return root;
  }

  (TG.places ||= {}).koi = { name: 'Koi pond', build, friend, stone: TG.places.pond.stone, colors };
})();
