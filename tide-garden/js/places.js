/* Two more toy beaches to visit: a sunny wooden cove with a sea turtle, and a quiet Japanese garden with a red panda. */
(function () {
  'use strict';
  const T = THREE, { toys } = TG, TAU = Math.PI * 2;
  const mix = (a, b, k) => a + (b - a) * k, clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* ---------- Shared shape and batching helpers (run only after toys.init) ---------- */

  /* Rounded rectangle in XY so steps, decks and frames have soft toy edges rather than sharp box corners */
  function roundRect(w, h, r, centerY = false) {
    const s = new T.Shape(), hw = w / 2, y0 = centerY ? -h / 2 : 0, y1 = y0 + h, cr = Math.min(r, hw * .48, h * .48);
    s.moveTo(-hw + cr, y0); s.lineTo(hw - cr, y0);
    s.absarc(hw - cr, y0 + cr, cr, -Math.PI / 2, 0, false); s.lineTo(hw, y1 - cr);
    s.absarc(hw - cr, y1 - cr, cr, 0, Math.PI / 2, false); s.lineTo(-hw + cr, y1);
    s.absarc(-hw + cr, y1 - cr, cr, Math.PI / 2, Math.PI, false); s.lineTo(-hw, y0 + cr);
    s.absarc(-hw + cr, y0 + cr, cr, Math.PI, Math.PI * 1.5, false); s.closePath();
    return s;
  }

  /* Small bevelled disc for lantern caps, post bases and stepping stones without the 64-segment cost of roundStep */
  function disc(r, h, bev, seg = 22) {
    const b = Math.min(bev ?? .05, r * .38, h * .46), pts = [[0, 0], [r, 0], [r, h - b]];
    for (let i = 1; i <= 4; i++) { const a = i / 4 * Math.PI / 2; pts.push([r - b + Math.cos(a) * b, h - b + Math.sin(a) * b]); }
    pts.push([0, h]);
    return new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), seg);
  }

  /* Low-segment organic pebble for InstancedMesh scatters so dozens of stones stay cheap on iPad */
  function pebbleGeo(seed = 1.7) {
    const g = new T.SphereGeometry(1, 12, 9), p = g.attributes.position, v = new T.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).normalize();
      const n = Math.sin(v.x * 3.2 + seed) * Math.cos(v.z * 2.9 - seed) * .08;
      p.setXYZ(i, v.x * (1 + n), v.y * .56 * (1 + n * .5), v.z * (.92 + n));
    }
    g.computeVertexNormals(); return g;
  }

  /* Pack repeated parts into one InstancedMesh draw call; never pass negative scales so normals stay outward */
  function scatter(geo, mat, list, cast = true) {
    const im = new T.InstancedMesh(geo, mat, list.length);
    const M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), V = new T.Vector3(), S = new T.Vector3();
    for (let i = 0; i < list.length; i++) {
      const [x, y, z, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0] = list[i];
      E.set(rx, ry, rz); Q.setFromEuler(E); V.set(x, y, z); S.set(sx, sy, sz);
      im.setMatrixAt(i, M.compose(V, Q, S));
    }
    im.castShadow = cast; im.receiveShadow = true; im.instanceMatrix.needsUpdate = true;
    return im;
  }

  /* Each lamp needs its own emissive material so the game can dim or light them one by one */
  /* Hills and leaves far from the lanterns turn blue and quiet at night, or they'd still look like daytime */
  function nightfall(mats, tint, soft = []) {
    const night = new T.Color(tint), dim = (k, b) => m => ({ m, day: m.color.clone(), dark: m.color.clone().multiplyScalar(k).lerp(night, b), sheen: m.sheen || 0 }), kept = [...mats.map(dim(.34, .5)), ...soft.map(dim(.66, .2))]; let last = -1;   // soft: things by the lanterns, which only dim a little
    return n => { if (n === last) return; last = n; for (const k of kept) { k.m.color.copy(k.day).lerp(k.dark, n); if (k.sheen) k.m.sheen = k.sheen * (1 - .7 * n); } };
  }
  const lampGlow = () => new T.MeshStandardMaterial({ color: 0xfff0cf, emissive: 0xffc46b, emissiveIntensity: .7, roughness: .6 });

  /* ==========================================================================
     1. THE SUNNY COVE
     ========================================================================== */

  const coveColors = {
    day: {
      sun: 0xfff3dc, sky: 0xdceeff, floor: 0xeac998, back: 0xdff0f7,
      sand: 0xf5deb3, sandDeep: 0xc0975c, shallow: 0x76e4d8, deep: 0x1396a6, foam: 0xf7fbfa, glow: 0x6ef0ff,
    },
    dusk: {
      sun: 0xffb87c, sky: 0xf0c9b8, floor: 0xd69b72, back: 0xf2c6a8,
      sand: 0xecc49a, sandDeep: 0xa47148, shallow: 0x7ec8c9, deep: 0x2a6f8e, foam: 0xfff4ea, glow: 0xffcb96,
    },
    night: {
      sun: 0xb4cbff, sky: 0x6f8ad8, floor: 0x4b4a78, back: 0x1e2b58,
      sand: 0xbab4d4, sandDeep: 0x635d8c, shallow: 0x38a8cc, deep: 0x143d75, foam: 0xe0f3ff, glow: 0x4ef2ff,
    },
  };

  /* Pointed-bow, curved-transom hull outline for the little shore dinghy */
  function boatPath(len, wid, p = new T.Shape()) {
    const hw = wid / 2, hl = len / 2;
    p.moveTo(-hw * .62, -hl);
    p.quadraticCurveTo(0, -hl - wid * .08, hw * .62, -hl);
    p.bezierCurveTo(hw * 1.05, -hl * .45, hw * 1.06, hl * .32, 0, hl);
    p.bezierCurveTo(-hw * 1.06, hl * .32, -hw * 1.05, -hl * .45, -hw * .62, -hl);
    p.closePath(); return p;
  }

  function buildCove() {
    const { clay, felt, brass, ball, mesh, slab, archPath, archTrim, lump, fanShell, puffGeometry, rnd } = toys;
    const g = new T.Group(), solids = [], swayTrees = [];

    const honey = clay(0xd99b56), lightWood = clay(0xeab877), cedar = clay(0xb8763c), darkWood = clay(0x7c5032);
    const driftMat = clay(0xcbbba3), cream = clay(0xf7ead4), seaBlue = clay(0x4c91a3);
    const rockA = clay(0x9d9991), rockB = clay(0x8b877f), rockC = clay(0xafa9a0);
    const leafA = felt(0x6b8c3b), leafB = felt(0x557933), leafC = felt(0x87a64d);
    const succA = clay(0x74a067, { roughness: .72 }), succB = clay(0x91b468, { roughness: .72 });
    const winGlow = new T.MeshStandardMaterial({ color: 0xffe9c4, emissive: 0xffb347, emissiveIntensity: .12, roughness: .55 });

    /* ---------- The Star: Honey-wood beach hut (steps stop at z = -5.38 to keep the sand clear) ---------- */
    const hut = new T.Group(); hut.position.set(0, 0, -7.75); g.add(hut);
    /* Timber deck and two wide steps reaching down to the sand */
    hut.add(mesh(slab(roundRect(3.86, 2.94, .22, true), .24, .06).rotateX(Math.PI / 2), cedar, 0, .16, .20));
    hut.add(mesh(slab(roundRect(1.94, .52, .12, true), .16, .04).rotateX(Math.PI / 2), honey, 0, .12, 1.84));
    hut.add(mesh(slab(roundRect(2.24, .50, .12, true), .08, .04).rotateX(Math.PI / 2), lightWood, 0, .05, 2.08));

    /* Gabled cabin body */
    const wall = new T.Shape();
    wall.moveTo(-1.54, 0); wall.lineTo(1.54, 0); wall.lineTo(1.54, 1.20); wall.lineTo(0, 2.04); wall.lineTo(-1.54, 1.20); wall.closePath();
    hut.add(mesh(slab(wall, 1.88, .07), honey, 0, .34, -.32));
    const logGeo = new T.CapsuleGeometry(.105, 1.16, 5, 10);
    const logs = [[-1.56, .94, .64], [1.56, .94, .64], [-1.56, .94, -1.28], [1.56, .94, -1.28]];
    /* Porch posts, tie beam, gable king-post and low side railings */
    for (const x of [-1.68, -.78, .78, 1.68]) logs.push([x, .89, 1.54, .82, .94, .82]);
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) logs.push([s * (.98 + i * .24), .53, 1.54, .42, .30, .42]);
    hut.add(scatter(logGeo, lightWood, logs));
    hut.add(mesh(new T.BoxGeometry(3.64, .13, .16), lightWood, 0, 1.44, 1.54));
    hut.add(mesh(T.mergeGeometries([
      new T.CapsuleGeometry(.075, .74, 5, 8).translate(0, 1.88, 1.54),
      new T.CapsuleGeometry(.055, .82, 5, 8).rotateZ(Math.PI / 2).translate(-1.23, .72, 1.54),
      new T.CapsuleGeometry(.055, .82, 5, 8).rotateZ(Math.PI / 2).translate(1.23, .72, 1.54),
    ]), lightWood));

    /* Rounded wooden door with brass knob, plus glowing front, side and attic windows */
    hut.add(mesh(slab(archPath(.74, .76, new T.Shape()), .06, .03), cedar, 0, .34, .69));
    const dTrim = archTrim(.74, .76, .09, .10, lightWood); dTrim.position.set(0, .34, .70); hut.add(dTrim);
    hut.add(mesh(ball(.052, 1, 1, 1, 10), brass(), .23, .82, .77));

    const paneGeo = slab(roundRect(.48, .48, .08, true), .04, .02, true), sillGeo = new T.BoxGeometry(.64, .07, .14);
    const frameS = roundRect(.60, .60, .10, true); frameS.holes.push(roundRect(.44, .44, .06, true));
    const frameGeo = slab(frameS, .07, .025, true), barGeo = new T.BoxGeometry(.48, .045, .05);
    const panes = [], frames = [], bars = [], sills = [];
    for (const s of [-1, 1]) {
      panes.push([s * 1.02, 1.02, .69, 1, 1, 1, 0, 0, 0], [s * 1.62, 1.02, -.32, 1, 1, 1, 0, Math.PI / 2, 0]);
      frames.push([s * 1.02, 1.02, .70, 1, 1, 1, 0, 0, 0], [s * 1.63, 1.02, -.32, 1, 1, 1, 0, Math.PI / 2, 0]);
      sills.push([s * 1.02, .70, .73, 1, 1, 1, 0, 0, 0], [s * 1.65, .70, -.32, 1, 1, 1, 0, Math.PI / 2, 0]);
      bars.push([s * 1.02, 1.02, .72, 1, 1, 1, 0, 0, 0], [s * 1.02, 1.02, .72, 1, 1, 1, 0, 0, Math.PI / 2]);
      bars.push([s * 1.65, 1.02, -.32, 1, 1, 1, 0, Math.PI / 2, 0], [s * 1.65, 1.02, -.32, 1, 1, 1, 0, Math.PI / 2, Math.PI / 2]);
    }
    hut.add(scatter(paneGeo, winGlow, panes, false), scatter(frameGeo, lightWood, frames), scatter(barGeo, cedar, bars), scatter(sillGeo, cedar, sills));
    /* Tiny attic porthole window in the front gable */
    hut.add(mesh(ball(.20, 1, 1, .3, 14), winGlow, 0, 1.72, .69, false));
    hut.add(mesh(new T.TorusGeometry(.20, .048, 8, 18), lightWood, 0, 1.72, .72));

    /* Pitched roof and chunky overlapping wood shingles seen from above */
    const SLOPE = Math.atan2(.84, 1.54), roofDecks = [];
    const shGeo = slab(roundRect(.36, .42, .08, true), .045, .025, true).rotateX(Math.PI / 2), shA = [], shB = [];
    for (const s of [-1, 1]) {
      roofDecks.push(slab(roundRect(2.38, 3.44, .14, true), .08, .04).rotateX(Math.PI / 2).translate(s * 1.16, 0, 0).rotateZ(-s * SLOPE).translate(0, 2.46, .16));
      for (let r = 0; r < 5; r++) for (let c = 0; c < 8; c++) {
        const d = .28 + r * .44, z = -1.48 + c * .42 + (r % 2) * .08 - .04;
        const cs = Math.cos(-s * SLOPE), sn = Math.sin(-s * SLOPE), lx = s * d, ly = .065 + (4 - r) * .012;
        const wx = lx * cs - ly * sn, wy = 2.46 + lx * sn + ly * cs, wz = .16 + z;
        (rnd() > .46 ? shA : shB).push([wx, wy, wz, .96 + rnd() * .1, 1, .95 + rnd() * .1, (rnd() - .5) * .04, (rnd() - .5) * .05, -s * (SLOPE - .05)]);
      }
    }
    hut.add(mesh(T.mergeGeometries(roofDecks), cedar), scatter(shGeo, honey, shA), scatter(shGeo, cedar, shB));
    hut.add(mesh(new T.CapsuleGeometry(.11, 3.42, 6, 10).rotateX(Math.PI / 2), lightWood, 0, 2.52, .16));

    /* String of shells and little pastel flags hung along the porch beam */
    const bunting = new T.Group(); bunting.position.set(0, 1.38, 1.58); hut.add(bunting);
    const flagS = new T.Shape(); flagS.moveTo(-.09, 0); flagS.lineTo(.09, 0); flagS.lineTo(0, -.20); flagS.closePath();
    const flagGeo = slab(flagS, .02, .012, true), shGarland = [], flA = [], flB = [];
    const swag = (x0, x1, sag, n) => {
      for (let i = 1; i < n; i++) {
        const k = i / n, x = mix(x0, x1, k), y = -sag * 4 * k * (1 - k);
        if (i % 2) shGarland.push([x, y, .03, 1, 1, 1, Math.PI / 2 - .15, 0, 0]);
        else (i % 4 === 0 ? flA : flB).push([x, y + .02, .02, 1, 1, 1, .08, 0, (k - .5) * .35]);
      }
    };
    swag(-1.64, -.80, .14, 6); swag(-.76, .76, .20, 9); swag(.80, 1.64, .14, 6);
    bunting.add(scatter(fanShell(.10, 5), cream, shGarland, false), scatter(flagGeo, felt(0xf08b6d), flA, false), scatter(flagGeo, felt(0x6ec4b8), flB, false));
    solids.push([0, -7.50, 2.05], [-1.55, -7.65, 1.25], [1.55, -7.65, 1.25]);

    /* ---------- Rowing boat pulled up on the upper-left shore, plus driftwood ---------- */
    const boat = new T.Group(); boat.position.set(-6.50, .18, -6.55); boat.rotation.set(-.03, .38, .06); g.add(boat);
    const hullWall = boatPath(2.08, 1.06, new T.Shape()); hullWall.holes.push(boatPath(1.72, .74, new T.Path()));
    const rimS = boatPath(2.14, 1.12, new T.Shape()); rimS.holes.push(boatPath(1.70, .72, new T.Path()));
    boat.add(mesh(slab(boatPath(1.94, .94), .08, .04).rotateX(Math.PI / 2), cedar, 0, .06, 0));
    boat.add(mesh(slab(hullWall, .26, .05).rotateX(Math.PI / 2), cream, 0, .22, 0));
    boat.add(mesh(slab(rimS, .04, .03).rotateX(Math.PI / 2), seaBlue, 0, .39, 0));
    boat.add(mesh(T.mergeGeometries([new T.BoxGeometry(.84, .06, .22).translate(0, .27, -.10), new T.BoxGeometry(.66, .06, .20).translate(0, .27, -.62)]), lightWood));
    boat.add(mesh(new T.TorusGeometry(.14, .038, 7, 16).rotateX(Math.PI / 2), felt(0xe3cfa6), 0, .16, .62, false));
    const oarShafts = [], oarBlades = [];
    for (const s of [-1, 1]) {
      oarShafts.push(new T.CapsuleGeometry(.032, 1.15, 4, 8).rotateX(Math.PI / 2).rotateZ(s * .08).rotateY(s * .14).rotateX(.04).translate(s * .30, .43, -.08));
      oarBlades.push(ball(.11, .75, .22, 2.2, 10).translate(0, 0, -.68).rotateZ(s * .08).rotateY(s * .14).rotateX(.04).translate(s * .30, .43, -.08));
    }
    boat.add(mesh(T.mergeGeometries(oarShafts), lightWood), mesh(T.mergeGeometries(oarBlades), seaBlue));
    solids.push([-6.50, -6.55, 1.10]);

    /* Sun-bleached forked driftwood logs merged into one draw call */
    const driftGeos = [];
    for (const [x, z, ry, sc] of [[6.55, -5.88, 1.32, 1], [10.45, -3.75, .24, .88]]) {
      const main = new T.CapsuleGeometry(.11 * sc, 1.25 * sc, 5, 10).rotateZ(Math.PI / 2).rotateY(ry).translate(x, .11 * sc, z);
      const fork = new T.CapsuleGeometry(.075 * sc, .55 * sc, 5, 8).rotateZ(Math.PI / 2).rotateY(-.55).rotateZ(.18).translate(.32 * sc, .05 * sc, .18 * sc).rotateY(ry).translate(x, .11 * sc, z);
      driftGeos.push(main, fork);
    }
    g.add(mesh(T.mergeGeometries(driftGeos), driftMat));
    solids.push([6.55, -5.88, .55], [10.45, -3.75, .50]);

    /* ---------- Big rounded coastal boulders (batched by stone shade) & scattered shore pebbles ---------- */
    const boulders = [
      [-2.75, -7.25, .86, 0], [-4.15, -6.88, 1.16, 1], [-8.30, -6.55, 1.04, 2],
      [2.75, -7.20, .84, 2], [4.35, -6.88, 1.20, 0], [6.10, -6.72, .98, 1], [8.15, -6.52, .94, 0],
      [-10.85, -5.10, 1.08, 1], [-11.45, -3.20, 1.28, 0], [-11.95, -1.00, 1.38, 2], [-12.20, 1.30, 1.26, 1], [-10.75, .30, .78, 0],
      [10.85, -4.90, 1.08, 2], [11.50, -2.90, 1.28, 1], [12.00, -.70, 1.36, 0], [12.30, 1.50, 1.26, 2], [10.75, -1.70, .76, 0],
    ];
    const rockBuckets = [[], [], []], rockMats = [rockA, rockB, rockC], pebbles = [];
    for (let i = 0; i < boulders.length; i++) {
      const [x, z, r, mi] = boulders[i];
      rockBuckets[mi].push(lump(r, .065, i * 2.3 + 1.1, 1.14, .74, .98).rotateY(i * 1.7).translate(x, r * .28, z));
      solids.push([x, z, r * 1.08]);
      for (let k = 0; k < 3; k++) {
        const a = i * 2.1 + k * 2.05 + rnd() * .5, d = r * (.92 + rnd() * .35), pr = .14 + rnd() * .16;
        const px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
        if (pz < -5.38 || Math.abs(px) > 9.65) pebbles.push([px, pr * .24, pz, pr * 1.15, pr, pr * .95, 0, rnd() * TAU, 0]);
      }
    }
    rockBuckets.forEach((list, i) => g.add(mesh(T.mergeGeometries(list), rockMats[i])));
    g.add(scatter(pebbleGeo(2.4), rockC, pebbles));

    /* ---------- Felt bobble trees in three coastal greens ---------- */
    const puffGeo = puffGeometry();
    const treeSpecs = [
      [-3.55, 0, -8.55, 1.05, .05], [-5.75, 0, -8.15, 1.18, -.06], [-8.65, 0, -7.80, .96, .07],
      [3.60, 0, -8.60, 1.02, -.05], [5.95, 0, -8.20, 1.22, .06], [8.80, 0, -7.75, .95, -.04],
      [-11.35, .25, -4.15, .94, .08], [11.45, .20, -3.95, .92, -.08],
    ];
    const greens = [leafA, leafB, leafC];
    treeSpecs.forEach(([x, y, z, s, lean], idx) => {
      const tr = new T.Group(); tr.position.set(x, y, z); tr.rotation.set(-.02, idx * 1.1, lean); tr.scale.setScalar(s);
      tr.add(mesh(new T.CapsuleGeometry(.17, 1.15, 5, 10).translate(0, .62, 0), darkWood));
      const pA = [puffGeo.clone().scale(.82 * 1.15, .82 * .90, .82 * 1.08).translate(0, 1.78, 0), puffGeo.clone().scale(.64 * 1.15, .64 * .90, .64 * 1.08).translate(.46, 1.52, -.16)];
      const pB = [puffGeo.clone().scale(.62 * 1.15, .62 * .90, .62 * 1.08).translate(-.44, 1.48, .22), puffGeo.clone().scale(.58 * 1.15, .58 * .90, .58 * 1.08).translate(.06, 2.22, -.08)];
      tr.add(mesh(T.mergeGeometries(pA), greens[idx % 3]), mesh(T.mergeGeometries(pB), greens[(idx + 1) % 3]));
      g.add(tr); swayTrees.push({ g: tr, rx: tr.rotation.x, rz: tr.rotation.z, p: idx * 1.37 });
    });

    /* Fat little rosette succulents tucked among the boulders (leaf points +X so Rz pitches up before Ry spins around Y) */
    const sLeafGeo = ball(1, 1, .22, .38, 10).translate(.78, 0, 0), sLeavesA = [], sLeavesB = [];
    const succSpots = [
      [-2.15, .10, -6.95, .36], [-4.85, .14, -6.20, .42], [2.20, .10, -6.90, .35], [5.15, .12, -6.18, .40],
      [-7.55, .10, -5.95, .34], [-10.35, .14, -4.15, .44], [-10.85, .16, -1.95, .38], [10.35, .14, -3.95, .42], [10.95, .16, -.65, .38],
    ];
    succSpots.forEach(([x, y, z, s], idx) => {
      const dst = idx % 2 ? sLeavesA : sLeavesB;
      for (let ring = 0; ring < 2; ring++) {
        const n = ring ? 5 : 7, tilt = ring ? .85 : .38, sc = s * (ring ? .68 : 1);
        for (let i = 0; i < n; i++) dst.push([x, y + ring * .05, z, sc, sc, sc, 0, i / n * TAU + ring * .45 + idx, tilt]);
      }
    });
    g.add(scatter(sLeafGeo, succA, sLeavesA), scatter(sLeafGeo, succB, sLeavesB));

    /* ---------- Paper lanterns on short wooden posts ---------- */
    const standPts = [[0, 0], [.28, 0], [.28, .17], [.24, .20], [.078, .20], [.066, .46], [.19, .46], [.19, .51], [.16, .53], [0, .53]];
    const capPts = [[0, 0], [.20, 0], [.20, .06], [.16, .08], [.05, .09], [.044, .18], [.02, .21], [0, .21]];
    const standGeo = new T.LatheGeometry(standPts.map(p => new T.Vector2(p[0], p[1])), 18);
    const capGeo = new T.LatheGeometry(capPts.map(p => new T.Vector2(p[0], p[1])), 16);
    const ringGeo = new T.TorusGeometry(.242, .014, 6, 18), lamps = [];
    const rings = [[0, .66, 0, 1, 1, 1, Math.PI / 2, 0, 0], [0, .78, 0, 1.05, 1.05, 1, Math.PI / 2, 0, 0], [0, .90, 0, .98, .98, 1, Math.PI / 2, 0, 0]];
    for (const [x, z, k] of [[-3.5, -5.9, 1], [3.5, -5.9, 1], [-8.6, -4.2, .92], [8.6, -4.2, .92]]) {
      const l = new T.Group(), glow = lampGlow(); l.position.set(x, 0, z); l.scale.setScalar(k); l.userData.glow = glow;
      l.add(mesh(standGeo, darkWood), mesh(ball(.25, 1, 1.24, 1, 18), glow, 0, .78, 0, false), scatter(ringGeo, cedar, rings, false), mesh(capGeo, darkWood, 0, 1.06, 0));
      g.add(l); lamps.push(l); solids.push([x, z, .34]);
    }

    /* ---------- Low green headlands behind, distant hilltop trees and sky clouds ---------- */
    const hills = [
      [-9.2, -.4, -14.2, 6.8, .44, 0x7b9b50], [9.5, -.4, -14.5, 7.0, .45, 0x74944b],
      [-2.0, -.5, -17.5, 8.8, .38, 0x88a65c], [5.8, -.5, -19.5, 9.6, .40, 0x7f9e54],
    ];
    for (const [x, y, z, r, sy, c] of hills) g.add(mesh(ball(r, 1.32, sy, 1, 32), clay(c), x, y, z, false));
    g.add(mesh(T.mergeGeometries([ball(6.2, 1.32, .48, 1, 28).translate(-15.8, -.4, -11.5), ball(6.4, 1.32, .47, 1, 28).translate(16.0, -.4, -11.8)]), clay(0x6d8d46), 0, 0, 0, false));

    const wool = clay(0xfff8ee, { roughness: 1, fog: false }), clouds = [];
    const darken = nightfall([leafA, leafB, leafC, wool, clay(0x6d8d46), ...hills.map(h => clay(h[5]))], 0x27386b);
    for (const [x, y, z, s] of [[-6.8, 9.4, -16, 1.05], [6.6, 11.2, -17, 1.2], [-1.8, 14.4, -19, 1.1], [5.2, 16.8, -20, .9], [-13.5, 11.8, -18, 1.3], [14.2, 8.8, -17, 1.05]]) {
      for (const [dx, dy, r] of [[-1.25, 0, .74], [-.35, .34, 1.04], [.72, .18, .88], [1.55, -.05, .58]]) {
        clouds.push([x + dx * s, y + dy * s, z, r * s * 1.12, r * s * .84, r * s * .80]);
      }
    }
    g.add(scatter(ball(1, 1, 1, 1, 16), wool, clouds, false));

    function tick(t, dt, night) {
      void dt;
      const w = night > 0 ? Math.pow(night, .6) : 0;
      darken(night);
      winGlow.emissiveIntensity = .12 + w * 2.85 + w * .10 * Math.sin(t * 1.9);
      for (let i = 0; i < swayTrees.length; i++) {
        const o = swayTrees[i];
        o.g.rotation.z = o.rz + Math.sin(t * .65 + o.p) * .026;
        o.g.rotation.x = o.rx + Math.cos(t * .52 + o.p * 1.3) * .016;
      }
      boat.rotation.z = .06 + Math.sin(t * .85) * .025;
      boat.rotation.x = -.03 + Math.cos(t * .62 + 1.1) * .016;
      boat.position.y = .18 + Math.sin(t * .85 + .6) * .012;
      bunting.rotation.x = Math.sin(t * 1.15) * .04;
    }

    Object.assign(g.userData, { lamps, solids, star: { x: 0, y: 1.4, z: -7.6 }, tick });
    return g;
  }

  /* Plump green sea turtle with a quilted felt shell, spotted flippers and a braided straw sunhat */
  function coveFriend() {
    const { clay, felt, ball, mesh } = toys;
    const root = new T.Group(), body = new T.Group(); root.add(body);
    const SKIN = 0x84a850, SHELL = 0x456632, QUILT = 0x52783b, RIM = 0x678c48, BELLY = 0xc9d685;
    const skin = felt(SKIN), shellMat = felt(SHELL), quiltMat = felt(QUILT), rimMat = felt(RIM), bellyMat = felt(BELLY);
    const dark = new T.MeshPhysicalMaterial({ color: 0x1c1420, roughness: .12, clearcoat: 1, envMapIntensity: 1.2 });
    const white = new T.MeshBasicMaterial({ color: 0xffffff });
    const blushMat = new T.MeshStandardMaterial({ color: 0xffa38f, roughness: 1, transparent: true, opacity: .72 });
    const shineGeo = T.mergeGeometries([ball(.031, 1, 1, .6, 8).translate(.030, .042, .058), ball(.015, 1, 1, .6, 6).translate(-.026, -.026, .062)]);

    /* Soft plastron underneath, domed carapace on top, rolled rim and quilted scute cushions */
    body.add(mesh(ball(.62, 1.04, .40, 1.18, 22), bellyMat, 0, .33, -.18));
    const domeGeo = ball(.68, 1.06, .74, 1.22, 26), dome = mesh(domeGeo, shellMat, 0, .54, -.18);
    body.add(dome);   // no loose fur here, so the quilted cushions show
    const rimGeo = new T.TorusGeometry(.63, .095, 9, 24).rotateX(Math.PI / 2).scale(1.06, .72, 1.22);
    body.add(mesh(rimGeo, rimMat, 0, .39, -.18));

    const scuteGeo = ball(1, 1, .34, 1.12, 12), scutes = [
      [0, 1.04, -.18, .24, .25, .25, 0, 0, 0], [0, .98, .22, .21, .23, .21, .42, 0, 0], [0, .98, -.58, .21, .23, .21, -.44, 0, 0],
      [-.37, .96, .03, .22, .23, .23, .18, 0, .56], [.37, .96, .03, .22, .23, .23, .18, 0, -.56],
      [-.37, .96, -.39, .21, .23, .22, -.20, 0, .56], [.37, .96, -.39, .21, .23, .22, -.20, 0, -.56],
    ];
    body.add(scatter(scuteGeo, quiltMat, scutes));

    /* Rounded friendly head with neck bridge so nodding leaves no gap */
    const headY = .62, headTop = .38, head = new T.Group(); head.position.set(0, headY, .64); body.add(head);
    const neck = mesh(new T.CapsuleGeometry(.21, .26, 5, 10).rotateX(Math.PI / 2), skin, 0, -.06, -.22); head.add(neck);
    const headGeo = ball(.42, .98, .88, 1.12, 26), skull = mesh(headGeo, skin, 0, .04, .06);
    head.add(skull);   // smooth felt: loose fur looked speckled on the turtle
    head.add(mesh(ball(.31, .86, .48, .96, 16), bellyMat, 0, -.12, .11));

    const eyes = [], lids = [];
    for (const s of [-1, 1]) {
      const eye = new T.Group(); eye.position.set(s * .30, .10, .385); eye.rotation.y = s * .36;
      eye.add(mesh(ball(.090, 1, 1.1, .7, 16), dark, 0, 0, 0, false), mesh(shineGeo, white, 0, 0, 0, false));
      head.add(eye); eyes.push(eye);
      const lid = mesh(new T.TorusGeometry(.086, .018, 7, 14, Math.PI).rotateZ(Math.PI), dark, s * .315, .12, .41, false);
      lid.rotation.y = s * .36; lid.visible = false; head.add(lid); lids.push(lid);
    }
    head.add(mesh(T.mergeGeometries([-1, 1].map(s => ball(.085, 1.1, .72, .35, 10).translate(s * .36, -.05, .34))), blushMat, 0, 0, 0, false));
    const smile = mesh(new T.TorusGeometry(.082, .014, 7, 16, Math.PI * .82).rotateZ(Math.PI * 1.09), dark, 0, -.065, .535, false);
    head.add(smile);

    /* Woven straw sunhat: concentric braided coils over a wavy brim and rounded crown */
    const hat = new T.Group(); hat.position.set(0, headTop, -.01); hat.rotation.x = -.06; head.add(hat);
    const strawA = clay(0xe3c27e), strawB = clay(0xcfa861);
    const brimPts = [[0, 0], [.55, -.02], [.57, .02], [.34, .055], [.30, .24], [.18, .31], [0, .33]];
    hat.add(mesh(new T.LatheGeometry(brimPts.map(p => new T.Vector2(p[0], p[1])), 24), strawA));
    const coils = [];
    for (const [r, y] of [[.52, .005], [.44, .026], [.36, .045], [.29, .12], [.25, .19], [.18, .26]]) coils.push([0, y, 0, r, r, 1, Math.PI / 2, 0, 0]);
    hat.add(scatter(new T.TorusGeometry(1, .024, 6, 22), strawB, coils));
    hat.add(mesh(new T.TorusGeometry(.315, .030, 7, 22).rotateX(Math.PI / 2), felt(0xc97850), 0, .072, 0));

    /* Tiny stubby turtle tail */
    const tail = new T.Group(); tail.position.set(0, .33, -.92); body.add(tail);
    const tailGeo = ball(.11, .75, .70, 1.65, 12), tm = mesh(tailGeo, skin, 0, -.02, -.12);
    tm.rotation.x = -.18; tail.add(tm);

    /* Four paddle flippers (FL, FR, BL, BR); resting tilt lives on child meshes because movePal drives leg.rotation.x */
    const legs = [], spotGeo = ball(.052, 1, .38, 1.15, 8);
    const flipSpecs = [[-.56, .30, .32, 1, true], [.56, .30, .32, 1, true], [-.50, .26, -.58, .82, false], [.50, .26, -.58, .82, false]];
    for (const [x, y, z, sc, front] of flipSpecs) {
      const s = Math.sign(x), l = new T.Group(); l.position.set(x, y, z);
      const pad = new T.Group(); pad.position.set(s * .14 * sc, -.14 * sc, (front ? .08 : -.08) * sc);
      pad.rotation.set(front ? .18 : -.16, s * (front ? .32 : -.38), -s * .46);
      const pGeo = ball(.27 * sc, .56, .32, 1.38, 16), pm = mesh(pGeo, skin);
      pad.add(pm);
      const spots = front ? [[0, .085 * sc, .08 * sc, 1], [-s * .04 * sc, .082 * sc, -.06 * sc, .82], [s * .05 * sc, .078 * sc, .20 * sc, .74]]
        : [[0, .072 * sc, -.02 * sc, .82], [s * .03 * sc, .068 * sc, -.14 * sc, .68]];
      pad.add(scatter(spotGeo, shellMat, spots, false));
      l.add(pad); body.add(l); legs.push(l);
    }

    Object.assign(root.userData, { body, head, tail, legs, eyes, lids, gills: [], hat, headTop, headY, smile });
    root.scale.setScalar(1.05); return root;
  }

  function coveStone() {
    return {
      geo: toys.lump(1, .045, 3.7, 1.04, .65, .95),
      mat: toys.clay(0x9a9790, { roughness: .72, bumpScale: 1.9, envMapIntensity: .58 }),
    };
  }

  /* ==========================================================================
     2. THE JAPANESE GARDEN
     ========================================================================== */

  const gardenColors = {
    day: {
      sun: 0xfff6e8, sky: 0xe4ecef, floor: 0xd8d5cc, back: 0xe3eaec,
      sand: 0xeae8e1, sandDeep: 0xa8a59b, shallow: 0x82cbb7, deep: 0x2c7d6c, foam: 0xf5f8f6, glow: 0x9ef0d8,
    },
    dusk: {
      sun: 0xffc49b, sky: 0xd8cce2, floor: 0xc4a9a8, back: 0xe2cad2,
      sand: 0xdfd4d2, sandDeep: 0x94858a, shallow: 0x76b3ad, deep: 0x2b5f66, foam: 0xf9f1ee, glow: 0xffd2b8,
    },
    night: {
      sun: 0xbacfff, sky: 0x7488ba, floor: 0x454e68, back: 0x222c44,
      sand: 0xb8bfd1, sandDeep: 0x5f6780, shallow: 0x3f8f8c, deep: 0x184752, foam: 0xe4f3f1, glow: 0x78ebd8,
    },
  };

  /* Concave-swept irimoya hipped roof with gently upturned eaves corners and closed eaves thickness */
  function curvedRoof(w, d, rise, ridgeFrac = .36, lift = .16, thick = .12) {
    const NX = 20, NZ = 14, row = NX + 1, half = row * (NZ + 1), pos = [], uv = [], idx = [];
    const hAt = (u, v) => {
      const dx = Math.max(0, (Math.abs(u) - ridgeFrac) / (1 - ridgeFrac)), dz = Math.abs(v);
      const s = Math.min(1, Math.max(dx, dz) * .9 + Math.hypot(dx, dz) * .0707);
      return rise * Math.pow(1 - s, 1.52) + lift * (u * u * v * v) + .04 * u * u * (1 - s);
    };
    for (let side = 0; side < 2; side++) for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) {
      const u = i / NX * 2 - 1, v = j / NZ * 2 - 1, y = hAt(u, v) - (side ? thick : 0);
      pos.push(u * w / 2, y, v * d / 2); uv.push(i / NX * 2, j / NZ * 1.4);
    }
    for (let side = 0; side < 2; side++) for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
      const a = side * half + j * row + i, b = a + row;
      side ? idx.push(a, a + 1, b, a + 1, b + 1, b) : idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
    /* Crisp perimeter eaves fascia connecting top and bottom sheets */
    const addRim = (getIdx, flip) => {
      const base = pos.length / 3;
      for (let k = 0; k < getIdx.length; k++) {
        const ti = getIdx[k] * 3, bi = (getIdx[k] + half) * 3, u = k / (getIdx.length - 1);
        pos.push(pos[ti], pos[ti + 1], pos[ti + 2], pos[bi], pos[bi + 1], pos[bi + 2]); uv.push(u, 1, u, 0);
        if (k > 0) {
          const t0 = base + (k - 1) * 2, b0 = t0 + 1, t1 = t0 + 2, b1 = t0 + 3;
          flip ? idx.push(t0, t1, b0, t1, b1, b0) : idx.push(t0, b0, t1, t1, b0, b1);
        }
      }
    };
    const front = [], back = [], left = [], right = [];
    for (let i = 0; i <= NX; i++) { back.push(i); front.push(NZ * row + i); }
    for (let j = 0; j <= NZ; j++) { left.push(j * row); right.push(j * row + NX); }
    addRim(front, false); addRim(back, true); addRim(left, false); addRim(right, true);
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals(); return g;
  }

  function buildGarden() {
    const { clay, felt, brass, ball, mesh, slab, lump, puffGeometry, rnd } = toys;
    const g = new T.Group(), solids = [], pinePads = [];

    const hinoki = clay(0xc59663), cedar = clay(0x7c5338), darkTimber = clay(0x4e3529), slateRoof = clay(0x484e57, { roughness: .76 });
    const granite = clay(0x8e928e), darkStone = clay(0x52575d), stepStone = clay(0x63686e);
    const vermilion = clay(0xc84738, { roughness: .74 }), bambooA = clay(0x98a266), bambooB = clay(0xb3a56f), knotMat = clay(0x36312e);
    const mossA = felt(0x5a8243), mossB = felt(0x6d954e);
    const pineA = felt(0x2e593d), pineB = felt(0x3f704b), pineC = felt(0x548758);
    const sakA = felt(0xf9dde5), sakB = felt(0xf3bacc), sakC = felt(0xe59bb2);
    const screenGlow = new T.MeshStandardMaterial({ color: 0xfff6e8, emissive: 0xffc878, emissiveIntensity: .10, roughness: .76 });
    const orbMat = new T.MeshStandardMaterial({ color: 0xfff8ea, emissive: 0xffefd0, emissiveIntensity: .55, roughness: 1, fog: false });

    /* ---------- The Star: Open tea pavilion (steps stop at z = -5.45 to keep sand clear) ---------- */
    const pav = new T.Group(); pav.position.set(0, 0, -7.85); g.add(pav);
    pav.add(mesh(slab(roundRect(4.36, 2.68, .18, true), .20, .05).rotateX(Math.PI / 2), granite, 0, .13, 0));
    pav.add(mesh(slab(roundRect(4.06, 2.42, .14, true), .07, .03).rotateX(Math.PI / 2), hinoki, 0, .31, 0));
    pav.add(mesh(slab(roundRect(2.86, .66, .16, true), .16, .04).rotateX(Math.PI / 2), granite, 0, .12, 1.58));
    pav.add(mesh(slab(roundRect(3.26, .68, .18, true), .08, .04).rotateX(Math.PI / 2), stepStone, 0, .05, 2.02));

    /* Eight wooden posts on small stone footings, leaving the front engawa veranda open and airy */
    const postList = [], baseList = [], barUnit = new T.BoxGeometry(1, 1, 1);
    const cedarBars = [[0, 1.56, 1.06, 3.84, .11, .13], [0, 1.56, -1.06, 3.84, .11, .13], [-1.78, 1.56, 0, .13, .11, 2.24], [1.78, 1.56, 0, .13, .11, 2.24]];
    for (const [x, z] of [[-1.78, 1.06], [-.68, 1.06], [.68, 1.06], [1.78, 1.06], [-1.78, -.16], [1.78, -.16], [-1.78, -1.06], [1.78, -1.06]]) {
      baseList.push([x, .36, z]); postList.push([x, 1.00, z]);
    }
    pav.add(scatter(disc(.13, .05, .02, 14), darkStone, baseList));
    pav.add(scatter(new T.CylinderGeometry(.082, .09, 1.24, 10), cedar, postList));

    /* Sliding shoji paper screens with wooden kickboards and kumiko lattice bars */
    cedarBars.push([0, .50, -.18, 3.48, .26, .08], [-1.76, .50, -.62, .08, .26, .92], [1.76, .50, -.62, .08, .26, .92]);
    const shojiFront = [[-1.26, 1.08, -.15], [-.42, 1.08, -.21], [.42, 1.08, -.21], [1.26, 1.08, -.15]];
    const shojiAll = [...shojiFront, [-1.76, 1.08, -.62, 1.04, 1, 1, 0, Math.PI / 2, 0], [1.76, 1.08, -.62, 1.04, 1, 1, 0, Math.PI / 2, 0]];
    pav.add(scatter(new T.BoxGeometry(.84, .92, .03), screenGlow, shojiAll, false));
    for (const [px, , pz] of shojiFront) {
      for (const dx of [-.41, 0, .41]) cedarBars.push([px + dx, 1.08, pz + .02, .032, .92, .025]);
      for (const y of [.64, .93, 1.22, 1.51]) cedarBars.push([px, y, pz + .02, .85, .03, .025]);
    }
    pav.add(scatter(barUnit, cedar, cedarBars));

    /* Small surprise on the open veranda: two floor cushions and a tiny tea tray with iron pot and cups */
    pav.add(mesh(slab(roundRect(.46, .44, .08, true), .05, .03).rotateX(Math.PI / 2), felt(0x4a5e78), -.32, .40, .52));
    pav.add(mesh(slab(roundRect(.46, .44, .08, true), .05, .03).rotateX(Math.PI / 2), felt(0x637d52), .84, .40, .52));
    pav.add(mesh(slab(roundRect(.50, .34, .05, true), .025, .015).rotateX(Math.PI / 2), darkTimber, .26, .39, .54));
    pav.add(mesh(ball(.095, 1, .82, 1, 12), darkStone, .18, .47, .53));
    pav.add(mesh(new T.TorusGeometry(.065, .012, 6, 14, Math.PI), brass(), .18, .53, .53, false));
    pav.add(mesh(T.mergeGeometries([new T.CylinderGeometry(.038, .03, .055, 10).translate(.36, .43, .48), new T.CylinderGeometry(.038, .03, .055, 10).translate(.39, .43, .60)]), clay(0xcfdcd2)));

    /* Generous curved irimoya roof with ridge beam, hip rolls and curved tile ribs hugging the concave slope */
    const roofY = 1.56, RW = 5.16, RD = 3.56, RISE = 1.04;
    const roofH = (u, v) => {
      const dx = Math.max(0, (Math.abs(u) - .36) / .64), dz = Math.abs(v);
      const s = Math.min(1, Math.max(dx, dz) * .9 + Math.hypot(dx, dz) * .0707);
      return RISE * Math.pow(1 - s, 1.52) + .16 * (u * u * v * v) + .04 * u * u * (1 - s);
    };
    pav.add(mesh(curvedRoof(RW, RD, RISE, .36, .16, .12), slateRoof, 0, roofY, 0));
    pav.add(mesh(new T.CapsuleGeometry(.085, 1.88, 6, 10).rotateZ(Math.PI / 2), slateRoof, 0, roofY + RISE + .03, 0));
    pav.add(mesh(T.mergeGeometries([-1, 1].map(s => ball(.12, .85, 1.2, 1.1, 12).translate(s * 1.02, roofY + RISE + .07, 0))), slateRoof));
    const hipGeos = [];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const pts = [0, .33, .67, 1].map(k => { const u = mix(.36, 1, k), v = k; return new T.Vector3(sx * u * RW / 2, roofY + roofH(u, v) + .025, sz * v * RD / 2); });
      hipGeos.push(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 12, .050, 7, false));
    }
    pav.add(mesh(T.mergeGeometries(hipGeos), slateRoof));
    const ribPts = [.08, .36, .66, .97].map(v => new T.Vector3(0, roofH(0, v) + .018, v * RD / 2));
    const ribGeo = new T.TubeGeometry(new T.CatmullRomCurve3(ribPts), 10, .022, 6, false), tileRibs = [];
    for (const ry of [0, Math.PI]) for (let i = -3; i <= 3; i++) tileRibs.push([i * .30, roofY, 0, 1, 1, 1, 0, ry, 0]);
    pav.add(scatter(ribGeo, slateRoof, tileRibs));
    solids.push([0, -7.55, 2.10], [-1.55, -7.70, 1.35], [1.55, -7.70, 1.35]);

    /* ---------- Cherry tree in full blossom on the left, with 25 drifting petals ---------- */
    const sakura = new T.Group(); sakura.position.set(-4.65, 0, -7.55); g.add(sakura);
    const trunkCurve = new T.CatmullRomCurve3([new T.Vector3(0, 0, 0), new T.Vector3(.22, .72, .08), new T.Vector3(.62, 1.42, .22), new T.Vector3(1.18, 1.98, .36)]);
    const boughL = new T.CatmullRomCurve3([new T.Vector3(.38, 1.05, .14), new T.Vector3(-.45, 1.65, -.12), new T.Vector3(-1.35, 2.08, .10)]);
    const boughB = new T.CatmullRomCurve3([new T.Vector3(.55, 1.32, .18), new T.Vector3(.18, 1.95, -.52), new T.Vector3(-.32, 2.38, -.82)]);
    sakura.add(mesh(T.mergeGeometries([
      new T.TubeGeometry(trunkCurve, 14, .18, 9, false),
      new T.TubeGeometry(boughL, 10, .11, 8, false),
      new T.TubeGeometry(boughB, 10, .10, 8, false),
    ]), darkTimber));

    const blossom = new T.Group(); blossom.position.set(.15, 1.85, .05); sakura.add(blossom);
    const puff = puffGeometry(), blA = [], blB = [], blC = [];
    const cloudsData = [
      [1.15, .18, .34, .72, 0], [1.68, .05, .44, .56, 1], [.62, .38, .22, .78, 1], [.08, .55, -.05, .84, 0],
      [-.58, .36, -.10, .76, 2], [-1.28, .22, .08, .68, 0], [-1.75, .08, .18, .52, 1], [-.42, .58, -.68, .72, 0],
      [.35, .64, -.52, .66, 2], [.95, .42, -.24, .64, 1], [-.92, .45, -.46, .62, 1], [.18, .82, -.22, .62, 0],
      [.78, .22, .64, .54, 2], [-.15, .28, .48, .58, 1], [-.88, .16, .42, .52, 2], [1.38, .36, .08, .54, 0],
    ];
    for (const [bx, by, bz, br, kind] of cloudsData) {
      const item = [bx, by, bz, br * 1.24, br * .76, br * 1.14, 0, rnd() * TAU, 0];
      (kind === 0 ? blA : kind === 1 ? blB : blC).push(item);
    }
    blossom.add(scatter(puff, sakA, blA), scatter(puff, sakB, blB), scatter(puff, sakC, blC));
    solids.push([-4.65, -7.55, 1.15]);

    /* 25 falling petals around the cherry tree (updated in tick with zero allocations) */
    const PETALS = 25, petalMesh = new T.InstancedMesh(ball(.082, 1, .26, .66, 8), sakB, PETALS);
    petalMesh.castShadow = false; petalMesh.receiveShadow = false; g.add(petalMesh);
    const petals = Array.from({ length: PETALS }, (_, i) => ({
      x: -4.55 + (rnd() - .42) * 3.5, y: 1.75 + rnd() * .95, z: -7.45 + (rnd() - .35) * 2.1,
      sp: .075 + rnd() * .045, dr: .22 + rnd() * .28, ph: i / PETALS + rnd() * .04, rx: rnd() * 6, ry: rnd() * 6,
    }));

    /* ---------- Cloud-pruned niwaki pines on the right side ---------- */
    const makePine = (px, py, pz, sc, flip) => {
      const pg = new T.Group(); pg.position.set(px, py, pz); pg.scale.setScalar(sc); g.add(pg);
      const s = flip ? -1 : 1;
      const c1 = new T.CatmullRomCurve3([new T.Vector3(0, 0, 0), new T.Vector3(-s * .25, .68, .08), new T.Vector3(-s * .85, 1.32, .22), new T.Vector3(-s * 1.42, 1.62, .30)]);
      const c2 = new T.CatmullRomCurve3([new T.Vector3(-s * .32, .78, .10), new T.Vector3(s * .42, 1.38, -.12), new T.Vector3(s * .95, 1.72, .05)]);
      const c3 = new T.CatmullRomCurve3([new T.Vector3(-s * .55, 1.08, .14), new T.Vector3(-s * .12, 1.78, -.22), new T.Vector3(-s * .05, 2.16, -.18)]);
      pg.add(mesh(T.mergeGeometries([
        new T.TubeGeometry(c1, 12, .14, 8, false),
        new T.TubeGeometry(c2, 10, .095, 7, false),
        new T.TubeGeometry(c3, 10, .09, 7, false),
      ]), darkTimber));
      const canopy = new T.Group(); pg.add(canopy);
      const pA = [], pB = [], pC = [];
      const pads = [
        [-s * 1.46, 1.68, .32, .62, 0], [-s * .88, 1.42, .26, .54, 1], [s * .98, 1.78, .06, .58, 2],
        [s * .44, 1.46, -.14, .50, 0], [-s * .06, 2.22, -.18, .66, 2], [-s * .48, 1.92, -.10, .52, 1],
      ];
      for (const [cx, cy, cz, cr, k] of pads) (k === 0 ? pA : k === 1 ? pB : pC).push([cx, cy, cz, cr * 1.48, cr * .38, cr * 1.24]);
      canopy.add(scatter(puff, pineA, pA), scatter(puff, pineB, pB), scatter(puff, pineC, pC));
      pinePads.push({ g: canopy, rz: 0, p: px });
    };
    makePine(4.55, 0, -7.55, 1.04, false);
    makePine(8.55, 0, -7.15, .92, true);
    makePine(11.35, .18, -3.75, .86, false);
    solids.push([4.55, -7.55, 1.05], [8.55, -7.15, .95], [11.35, -3.75, .95]);

    /* ---------- Little vermilion arched bridge over a dry pebble stream ---------- */
    const bridge = new T.Group(); bridge.position.set(6.75, 0, -6.45); bridge.rotation.y = -.22; g.add(bridge);
    const archH = u => .05 + .41 * (1 - u * u), bridgeTubes = [];
    for (const sz of [-1, 1]) {
      const z = sz * .46;
      const beam = new T.QuadraticBezierCurve3(new T.Vector3(-1.12, .05, z), new T.Vector3(0, .87, z), new T.Vector3(1.12, .05, z));
      const railTop = new T.QuadraticBezierCurve3(new T.Vector3(-1.08, .52, z), new T.Vector3(0, 1.34, z), new T.Vector3(1.08, .52, z));
      const railMid = new T.QuadraticBezierCurve3(new T.Vector3(-1.08, .31, z), new T.Vector3(0, 1.13, z), new T.Vector3(1.08, .31, z));
      bridgeTubes.push(new T.TubeGeometry(beam, 16, .062, 8, false), new T.TubeGeometry(railTop, 16, .042, 7, false), new T.TubeGeometry(railMid, 16, .028, 6, false));
    }
    bridge.add(mesh(T.mergeGeometries(bridgeTubes), vermilion));
    const planks = [], bPosts = [], finials = [];
    for (let i = -5; i <= 5; i++) {
      const u = i / 5.4, x = u * 1.06, y = archH(u) + .04, a = Math.atan2(-.82 * u, 1.08);
      planks.push([x, y, 0, 1, 1, 1, 0, 0, a]);
    }
    for (const sz of [-1, 1]) for (const u of [-.92, -.32, .32, .92]) {
      const x = u * 1.08, y = archH(u);
      bPosts.push([x, y + .25, sz * .46]); finials.push([x, y + .53, sz * .46]);
    }
    bridge.add(scatter(slab(roundRect(.16, .88, .03, true), .04, .016, true).rotateX(Math.PI / 2), hinoki, planks));
    bridge.add(scatter(new T.CylinderGeometry(.044, .048, .48, 8), vermilion, bPosts));
    bridge.add(scatter(ball(.062, 1, 1.35, 1, 10), brass(), finials));
    solids.push([6.75, -6.45, 1.05]);

    /* ---------- Mossy mounds, dark slate rocks, dry-stream pebbles & stepping stones ---------- */
    const mounds = [
      [-3.35, -7.45, 1.25, 0], [-5.55, -7.15, 1.45, 1], [-7.95, -6.85, 1.35, 0],
      [3.35, -7.40, 1.22, 1], [5.15, -7.30, 1.30, 0], [8.55, -6.95, 1.38, 1],
      [-10.95, -4.85, 1.25, 1], [-11.55, -2.65, 1.42, 0], [-12.05, -.35, 1.45, 1], [-12.25, 1.75, 1.30, 0],
      [10.95, -4.75, 1.25, 0], [11.60, -2.55, 1.40, 1], [12.10, -.25, 1.45, 0], [12.30, 1.80, 1.28, 1],
    ];
    const mossBuckets = [[], []];
    mounds.forEach(([x, z, r, mi], i) => {
      mossBuckets[mi].push(lump(r, .05, i * 1.9 + .7, 1.32, .48, 1.12).translate(x, r * .10, z));
      if (Math.abs(x) > 9.5) solids.push([x, z, r * 1.1]);
    });
    g.add(mesh(T.mergeGeometries(mossBuckets[0]), mossA), mesh(T.mergeGeometries(mossBuckets[1]), mossB));

    const rocks = [
      [-2.75, -6.95, .74], [-6.65, -6.55, .86], [2.85, -6.90, .72], [5.55, -6.65, .68], [7.95, -6.48, .76],
      [-10.75, -3.65, .82], [-11.35, -.95, .94], [10.80, -3.45, .80], [11.45, -1.05, .92],
    ];
    const stoneBuckets = [[], []];
    rocks.forEach(([x, z, r], i) => {
      stoneBuckets[i % 2].push(lump(r, .07, i * 3.1 + 2.2, 1.12, .72, .96).rotateY(i * 1.4).translate(x, r * .24, z));
      solids.push([x, z, r * 1.05]);
    });
    g.add(mesh(T.mergeGeometries(stoneBuckets[0]), stepStone), mesh(T.mergeGeometries(stoneBuckets[1]), darkStone));

    /* Flat stepping stones leading from the pavilion towards the cherry tree and the vermilion bridge */
    const steps = [
      [-2.15, .02, -5.86, .35, 1, .31, 0, .2, 0], [-3.05, .02, -6.14, .33, 1, .29, 0, -.4, 0], [-3.95, .02, -6.46, .36, 1, .31, 0, .5, 0],
      [2.15, .02, -5.84, .35, 1, .31, 0, -.3, 0], [3.12, .02, -6.04, .33, 1, .30, 0, .4, 0], [4.15, .02, -6.22, .35, 1, .31, 0, -.2, 0], [5.18, .02, -6.38, .33, 1, .29, 0, .3, 0],
    ];
    g.add(scatter(disc(1, .12, .04, 16), stepStone, steps));

    /* Dry-stream pebble bed winding underneath the bridge */
    const stream = [];
    for (let i = 0; i < 34; i++) {
      const u = i / 33, z = mix(-8.4, -5.55, u), x = 6.95 - u * .45 + Math.sin(u * 5) * .24 + (rnd() - .5) * .62;
      const r = .13 + rnd() * .16;
      stream.push([x, r * .22, z, r * 1.15, r * .85, r, 0, rnd() * TAU, 0]);
    }
    g.add(scatter(pebbleGeo(5.1), darkStone, stream));

    /* ---------- Low bamboo takegaki fence ---------- */
    const culmGeo = new T.CylinderGeometry(.036, .038, 1, 7), bamA = [], bamB = [], knots = [];
    const fenceRun = (ax, az, bx, bz, bays) => {
      const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz), ry = -Math.atan2(dz, dx);
      for (let i = 0; i <= bays; i++) {
        const k = i / bays, x = mix(ax, bx, k), z = mix(az, bz, k);
        bamA.push([x, .42, z, 1.25, .84, 1.25, 0, 0, 0]);
        knots.push([x, .68, z, 1, 1, 1], [x, .28, z, 1, 1, 1]);
      }
      const mx = (ax + bx) / 2, mz = (az + bz) / 2;
      for (const y of [.28, .68]) bamA.push([mx, y, mz, .95, len + .08, .95, 0, ry, Math.PI / 2]);
      const slats = bays * 3;
      for (let i = 0; i < slats; i++) {
        const k = (i + .5) / slats, x = mix(ax, bx, k), z = mix(az, bz, k);
        bamB.push([x, .48, z, .72, .56, .72, 0, ry, .48], [x, .48, z, .72, .56, .72, 0, ry, -.48]);
      }
    };
    fenceRun(-5.8, -8.7, -9.6, -7.3, 4);
    fenceRun(-10.5, -6.1, -11.1, -2.1, 4);
    fenceRun(9.6, -7.4, 10.9, -4.4, 3);
    g.add(scatter(culmGeo, bambooA, bamA), scatter(culmGeo, bambooB, bamB), scatter(ball(.052, 1, .75, 1, 8), knotMat, knots, false));

    /* ---------- Four stone lanterns (rounded mushroom-like kasa roof & glowing middle) ---------- */
    const pedPts = [[0, 0], [.33, 0], [.33, .10], [.29, .13], [.15, .14], [.12, .38], [.27, .38], [.27, .45], [.23, .48], [0, .48]];
    const kasaPts = [[0, 0], [.42, -.02], [.44, .03], [.34, .16], [.15, .27], [.055, .30], [.094, .37], [.06, .45], [0, .49]];
    const pedGeo = new T.LatheGeometry(pedPts.map(p => new T.Vector2(p[0], p[1])), 20);
    const kasaGeo = new T.LatheGeometry(kasaPts.map(p => new T.Vector2(p[0], p[1])), 22);
    const pillarGeo = new T.CylinderGeometry(.032, .034, .38, 6), lamps = [], pillars = [];
    for (let i = 0; i < 4; i++) { const a = (i + .5) / 4 * TAU; pillars.push([Math.cos(a) * .185, .64, Math.sin(a) * .185]); }
    for (const [x, z, k] of [[-3.5, -5.9, 1], [3.5, -5.9, 1], [-8.6, -4.2, .92], [8.6, -4.2, .92]]) {
      const l = new T.Group(), glow = lampGlow(); l.position.set(x, 0, z); l.scale.setScalar(k); l.userData.glow = glow;
      l.add(mesh(pedGeo, granite), mesh(ball(.185, 1, 1.15, 1, 16), glow, 0, .63, 0, false), scatter(pillarGeo, granite, pillars), mesh(kasaGeo, granite, 0, .82, 0));
      g.add(l); lamps.push(l); solids.push([x, z, .36]);
    }

    /* ---------- Soft layered misty hills, pale round sun/moon and quiet mist wisps ---------- */
    const hills = [
      [-8.5, -.4, -14.8, 7.2, .42, 0x89a096], [8.8, -.4, -15.2, 7.4, .44, 0x839a91],
      [-1.5, -.5, -18.5, 9.4, .38, 0x9cb1aa], [5.5, -.5, -21.0, 10.5, .40, 0xaec0bc],
    ];
    for (const [x, y, z, r, sy, c] of hills) g.add(mesh(ball(r, 1.35, sy, 1, 32), clay(c), x, y, z, false));
    g.add(mesh(T.mergeGeometries([ball(6.4, 1.35, .46, 1, 28).translate(-15.5, -.4, -12.2), ball(6.5, 1.35, .45, 1, 28).translate(15.8, -.4, -12.5)]), clay(0x7d948a), 0, 0, 0, false));

    const orb = mesh(ball(1.85, 1, 1, .16, 32), orbMat, 2.6, 7.5, -21.5, false);
    orb.receiveShadow = false; g.add(orb);

    const mistMat = clay(0xf5f7f6, { roughness: 1, fog: false }), mists = [];
    const darken = nightfall([mossA, mossB, pineA, pineB, pineC, mistMat, clay(0x7d948a), ...hills.map(h => clay(h[5]))], 0x25385f, [sakA, sakB, sakC]);
    for (const [x, y, z, s] of [[-5.8, 9.8, -18, 1.1], [6.8, 11.6, -19, 1.0], [-1.2, 14.2, -20, 1.15], [-12.5, 10.6, -18, 1.2], [13.2, 9.2, -18, 1.0]]) {
      for (const [dx, dy, r] of [[-1.4, 0, .62], [-.3, .16, .84], [.85, .08, .72], [1.8, -.04, .48]]) {
        mists.push([x + dx * s, y + dy * s, z, r * s * 1.45, r * s * .56, r * s * .70]);
      }
    }
    g.add(scatter(ball(1, 1, 1, 1, 14), mistMat, mists, false));

    /* Pre-allocated scratch transforms so tick allocates zero memory per frame */
    const pM = new T.Matrix4(), pQ = new T.Quaternion(), pE = new T.Euler(), pV = new T.Vector3(), pS = new T.Vector3();
    function tick(t, dt, night) {
      void dt;
      const w = night > 0 ? Math.pow(night, .6) : 0;
      darken(night);
      screenGlow.emissiveIntensity = .10 + w * 2.75 + w * .08 * Math.sin(t * 1.6);
      orbMat.emissiveIntensity = .55 + w * 1.35;
      blossom.rotation.z = Math.sin(t * .55) * .024;
      blossom.rotation.x = Math.cos(t * .43 + .8) * .016;
      for (let i = 0; i < pinePads.length; i++) {
        const o = pinePads[i];
        o.g.rotation.z = o.rz + Math.sin(t * .42 + o.p) * .012;
      }
      for (let i = 0; i < PETALS; i++) {
        const p = petals[i], u = (t * p.sp + p.ph) % 1;
        const fade = u < .10 ? u * 10 : u > .88 ? (1 - u) / .12 : 1, s = Math.max(.001, fade);
        pV.set(p.x + Math.sin(t * .8 + p.ph * TAU) * p.dr + u * .42, p.y * (1 - u) + .04 * u, p.z + Math.cos(t * .68 + p.ph * TAU) * p.dr * .72 + u * .18);
        pE.set(p.rx + t * .9 + u * 2.4, p.ry + t * .7, Math.sin(t * 1.4 + p.ph * 9) * .5);
        pQ.setFromEuler(pE); pS.set(s, s, s); pM.compose(pV, pQ, pS);
        petalMesh.setMatrixAt(i, pM);
      }
      petalMesh.instanceMatrix.needsUpdate = true;
    }

    Object.assign(g.userData, { lamps, solids, star: { x: 0, y: 1.4, z: -7.75 }, tick });
    return g;
  }

  /* Red panda with cream face masks, dark espresso legs, big ringed fluffy tail and a small green leaf hat */
  function gardenFriend() {
    const { clay, felt, ball, mesh, slab, fuzz } = toys;
    const root = new T.Group(), body = new T.Group(); root.add(body);
    const RUST = 0xc95b33, AMBER = 0xe79a62, CREAM = 0xf7ead9, DARK = 0x362420;
    const rust = felt(RUST), amber = felt(AMBER), cream = felt(CREAM), darkFur = felt(DARK);
    const eyeMat = new T.MeshPhysicalMaterial({ color: 0x1c1420, roughness: .12, clearcoat: 1, envMapIntensity: 1.2 });
    const white = new T.MeshBasicMaterial({ color: 0xffffff });
    const blushMat = new T.MeshStandardMaterial({ color: 0xff9b93, roughness: 1, transparent: true, opacity: .72 });
    const shineGeo = T.mergeGeometries([ball(.032, 1, 1, .6, 8).translate(.032, .044, .062), ball(.015, 1, 1, .6, 6).translate(-.028, -.028, .066)]);

    const plush = (parent, geo, mat, col, x, y, z, layers = 4, len = .044) => {
      const m = mesh(geo, mat, x, y, z); parent.add(m); fuzz(m, geo, col, layers, len); return m;
    };

    /* Plump cinnamon-rust torso with dark espresso chest and belly */
    plush(body, ball(.54, .98, .86, 1.28, 26), rust, RUST, 0, .54, -.20, 4, .044);
    body.add(mesh(ball(.47, .88, .66, 1.15, 18), darkFur, 0, .42, -.15));

    /* Broad plush head with cream cheek puffs, cream muzzle, eyebrows and fluffy twitching ears */
    const headY = .80, headTop = .55, head = new T.Group(); head.position.set(0, headY, .56); body.add(head);
    plush(head, ball(.58, 1.14, .92, .96, 30), rust, RUST, 0, .06, 0, 4, .046);
    plush(head, ball(.24, 1.08, .82, .86, 16), cream, CREAM, 0, -.07, .46, 2, .026);
    plush(head, T.mergeGeometries([-1, 1].map(s => ball(.32, 1.02, .78, .54, 16).translate(s * .33, -.04, .375))), cream, CREAM, 0, 0, 0, 2, .028);
    head.add(mesh(T.mergeGeometries([-1, 1].map(s => ball(.092, 1.15, .76, .45, 10).translate(s * .21, .26, .515))), cream));
    head.add(mesh(T.mergeGeometries([-1, 1].map(s => ball(.095, 1.1, .72, .32, 10).translate(s * .40, -.08, .49))), blushMat, 0, 0, 0, false));

    const eyes = [], lids = [], gills = [];
    for (const s of [-1, 1]) {
      const ear = new T.Group(); ear.position.set(s * .46, .40, -.04); ear.rotation.set(.08, -s * .18, -s * .42);
      ear.add(mesh(ball(.21, .95, 1.12, .50, 14), rust));
      plush(ear, ball(.155, .88, .96, .48, 12), cream, CREAM, -s * .02, -.01, .05, 1, .026);
      head.add(ear); gills.push([ear, ear.rotation.z, s, s < 0 ? 0 : 1]);

      const eye = new T.Group(); eye.position.set(s * .24, .11, .535);
      eye.add(mesh(ball(.096, 1, 1.1, .7, 16), eyeMat, 0, 0, 0, false), mesh(shineGeo, white, 0, 0, 0, false));
      head.add(eye); eyes.push(eye);

      const lid = mesh(new T.TorusGeometry(.092, .018, 7, 14, Math.PI).rotateZ(Math.PI), eyeMat, s * .24, .13, .575, false);
      lid.visible = false; head.add(lid); lids.push(lid);
    }
    head.add(mesh(ball(.066, 1.16, .88, .85, 12), eyeMat, 0, .01, .66, false));
    const smile = mesh(new T.TorusGeometry(.075, .014, 7, 16, Math.PI * .82).rotateZ(Math.PI * 1.09), eyeMat, 0, -.10, .672, false);
    head.add(smile);

    /* Small leaf perched on the crown of the head as the hat */
    const hat = new T.Group(); hat.position.set(0, headTop, .04); hat.rotation.set(-.08, .22, .16); head.add(hat);
    const leafS = new T.Shape();
    leafS.moveTo(0, -.26); leafS.bezierCurveTo(.24, -.20, .26, .10, 0, .30); leafS.bezierCurveTo(-.26, .10, -.24, -.20, 0, -.26);
    const leafMesh = mesh(slab(leafS, .025, .018).rotateX(Math.PI / 2), felt(0x5c9642), 0, .03, .02);
    hat.add(leafMesh);
    const stemCurve = new T.QuadraticBezierCurve3(new T.Vector3(0, .045, .18), new T.Vector3(0, .06, -.16), new T.Vector3(-.04, .16, -.28));
    hat.add(mesh(new T.TubeGeometry(stemCurve, 8, .020, 6, false), clay(0x477833)));

    /* Big ringed fluffy tail curving gently upwards so it never drags inside the sand */
    const tail = new T.Group(); tail.position.set(0, .52, -.82); body.add(tail);
    const tailRust = [], tailAmber = [];
    for (const [ty, tz, tr, isRust] of [[.01, -.14, .24, true], [.04, -.32, .28, false], [.09, -.51, .31, true], [.16, -.70, .30, false], [.24, -.88, .27, true], [.31, -1.03, .21, false]]) {
      (isRust ? tailRust : tailAmber).push(ball(tr, .96, .94, .92, 16).translate(0, ty, tz));
    }
    plush(tail, T.mergeGeometries(tailRust), rust, RUST, 0, 0, 0, 2, .040);
    plush(tail, T.mergeGeometries(tailAmber), amber, AMBER, 0, 0, 0, 2, .040);

    /* Four dark espresso legs with rounded paw beans */
    const legs = [];
    const toesGeo = T.mergeGeometries([-1, 0, 1].map(i => ball(.056, 1, .68, 1.15, 8).translate(i * .078, -.30, .12)));
    for (const [x, z] of [[-.38, .24], [.38, .24], [-.40, -.54], [.40, -.54]]) {
      const l = new T.Group(); l.position.set(x, .36, z);
      const lg = new T.CapsuleGeometry(.152, .16, 6, 12).translate(0, -.14, 0);
      l.add(mesh(lg, darkFur));   // smooth felt: loose fur looks like grey speckles on a colour this dark
      l.add(mesh(toesGeo, darkFur, 0, 0, 0, false));
      l.rotation.z = Math.sign(x) * .12; body.add(l); legs.push(l);
    }

    Object.assign(root.userData, { body, head, tail, legs, eyes, lids, gills, hat, headTop, headY, smile });
    root.scale.setScalar(1.05); return root;
  }

  /* Dark Kyoto slate stone with a soft cap of velvet moss on top via linear-sRGB vertex colours */
  function gardenStone() {
    const geo = toys.lump(1, .062, 7.1, 1.05, .64, .94);
    const p = geo.attributes.position, n = geo.attributes.normal, cols = new Float32Array(p.count * 3);
    const cSlateA = new T.Color(0x3d4248), cSlateB = new T.Color(0x525860);
    const cMossA = new T.Color(0x58823f), cMossB = new T.Color(0x749e52), c = new T.Color(), mc = new T.Color();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ny = n.getY(i);
      const grain = .5 + .5 * Math.sin(x * 4.2 + y * 5.1 - z * 3.7);
      c.copy(cSlateA).lerp(cSlateB, grain);
      const patch = ny + .20 * Math.sin(x * 3.3 + 1.1) + .17 * Math.cos(z * 3.8 - .7);
      const moss = clamp((patch - .58) * 3.5, 0, 1);
      if (moss > 0) {
        mc.copy(cMossA).lerp(cMossB, .5 + .5 * Math.cos(x * 6.5 + z * 6.1));
        c.lerp(mc, moss * moss * (3 - 2 * moss));
      }
      cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b;
    }
    geo.setAttribute('color', new T.Float32BufferAttribute(cols, 3));
    return {
      geo,
      mat: toys.clay(0xffffff, { vertexColors: true, roughness: .88, bumpScale: 1.8 }),
    };
  }

  TG.places = {
    cove: { name: 'Sunny cove', build: buildCove, friend: coveFriend, stone: coveStone, colors: coveColors },
    garden: { name: 'Japanese garden', build: buildGarden, friend: gardenFriend, stone: gardenStone, colors: gardenColors },
  };
})();
