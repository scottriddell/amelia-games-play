/* An ink-painting lily pond: charcoal moon gate, weeping willow, lotus grove, wooden punt, felt frog and pond life. */
(function () {
  'use strict';
  const T = THREE, { toys } = TG, TAU = Math.PI * 2;
  const mix = (a, b, k) => a + (b - a) * k;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
  const makeRnd = seed => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

  /* Lazy caches for pondlife: nothing runs until toys.init() has made the grain textures */
  const geoCache = {}, matCache = {};
  const G = (k, fn) => geoCache[k] ||= fn();
  const M = (k, fn) => matCache[k] ||= fn();

  /* ---------- Shared shape, vertex-colour and batching helpers ---------- */

  function roundRect(w, h, r, centerY = false) {
    const s = new T.Shape(), hw = w / 2, y0 = centerY ? -h / 2 : 0, y1 = y0 + h, cr = Math.min(r, hw * .48, h * .48);
    s.moveTo(-hw + cr, y0); s.lineTo(hw - cr, y0);
    s.absarc(hw - cr, y0 + cr, cr, -Math.PI / 2, 0, false); s.lineTo(hw, y1 - cr);
    s.absarc(hw - cr, y1 - cr, cr, 0, Math.PI / 2, false); s.lineTo(-hw + cr, y1);
    s.absarc(-hw + cr, y1 - cr, cr, Math.PI / 2, Math.PI, false); s.lineTo(-hw, y0 + cr);
    s.absarc(-hw + cr, y0 + cr, cr, Math.PI, Math.PI * 1.5, false); s.closePath();
    return s;
  }

  function disc(r, h, bev, seg = 20) {
    const b = Math.min(bev ?? .04, r * .38, h * .46), pts = [[0, 0], [r, 0], [r, h - b]];
    for (let i = 1; i <= 4; i++) { const a = i / 4 * Math.PI / 2; pts.push([r - b + Math.cos(a) * b, h - b + Math.sin(a) * b]); }
    pts.push([0, h]);
    return new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), seg);
  }

  function pebbleGeo(seed = 3.1) {
    const g = new T.SphereGeometry(1, 12, 8), p = g.attributes.position, v = new T.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).normalize();
      const n = Math.sin(v.x * 3.1 + seed) * Math.cos(v.z * 2.8 - seed) * .07;
      p.setXYZ(i, v.x * (1 + n), v.y * .52 * (1 + n * .4), v.z * (.90 + n));
    }
    g.computeVertexNormals(); return g;
  }

  /* Pack repeated parts into one InstancedMesh draw call; never pass negative scales */
  function scatter(geo, mat, list, cast = true) {
    const im = new T.InstancedMesh(geo, mat, list.length);
    const mat4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), v = new T.Vector3(), s = new T.Vector3();
    for (let i = 0; i < list.length; i++) {
      const [x, y, z, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0] = list[i];
      e.set(rx, ry, rz); q.setFromEuler(e); v.set(x, y, z); s.set(sx, sy, sz);
      im.setMatrixAt(i, mat4.compose(v, q, s));
    }
    im.castShadow = cast; im.receiveShadow = true; im.instanceMatrix.needsUpdate = true;
    return im;
  }

  /* Merge geometries safely, aligning index presence and vertex attributes (including optional vertex colours) */
  function join(parts, keepColor = false) {
    if (parts.length === 1) return parts[0];
    const unindexed = parts.some(g => !g.index);
    const wantColor = keepColor || parts.some(g => g.attributes.color);
    const list = parts.map(g => {
      const c = unindexed && g.index ? g.toNonIndexed() : g;
      if (!c.attributes.normal) c.computeVertexNormals();
      const count = c.attributes.position.count;
      if (!c.attributes.uv) c.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(count * 2), 2));
      if (wantColor && !c.attributes.color) {
        const a = new Float32Array(count * 3); a.fill(1);
        c.setAttribute('color', new T.Float32BufferAttribute(a, 3));
      }
      for (const k of Object.keys(c.attributes)) {
        if (k !== 'position' && k !== 'normal' && k !== 'uv' && !(wantColor && k === 'color')) c.deleteAttribute(k);
      }
      return c;
    });
    const out = T.mergeGeometries(list, false);
    for (const g of list) g.dispose();
    for (const g of parts) if (!list.includes(g)) g.dispose();
    return out;
  }

  /* Paint every vertex of a geometry in linear-sRGB using a callback fn(x, y, z, nx, ny, nz, outColor) */
  function paintGeo(g, fn) {
    if (!g.attributes.normal) g.computeVertexNormals();
    const p = g.attributes.position, n = g.attributes.normal, cols = new Float32Array(p.count * 3), c = new T.Color();
    for (let i = 0; i < p.count; i++) {
      fn(p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i), c);
      cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new T.Float32BufferAttribute(cols, 3));
    return g;
  }

  function fillColor(g, hex) {
    const c = new T.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    g.setAttribute('color', new T.Float32BufferAttribute(a, 3));
    return g;
  }

  function ground(list) {
    let lo = Infinity;
    for (const g of list) { g.computeBoundingBox(); lo = Math.min(lo, g.boundingBox.min.y); }
    if (lo !== 0 && Number.isFinite(lo)) for (const g of list) g.translate(0, -lo, 0);
    return list;
  }

  /* Smooth wrapped seam normals and optional degenerate pole normals on a single polar surface */
  function weldSeam(g, na, nr, botN, topN) {
    g.computeVertexNormals();
    const n = g.attributes.normal, row = na + 1;
    for (let j = 0; j <= nr; j++) {
      const a = j * row, b = a + na;
      const nx = n.getX(a) + n.getX(b), ny = n.getY(a) + n.getY(b), nz = n.getZ(a) + n.getZ(b), l = Math.hypot(nx, ny, nz) || 1;
      n.setXYZ(a, nx / l, ny / l, nz / l); n.setXYZ(b, nx / l, ny / l, nz / l);
    }
    if (botN) for (let i = 0; i <= na; i++) n.setXYZ(i, botN[0], botN[1], botN[2]);
    if (topN) for (let i = 0; i <= na; i++) n.setXYZ(nr * row + i, topN[0], topN[1], topN[2]);
    n.needsUpdate = true; return g;
  }

  /* Smooth shared perimeter normals where a top and bottom sheet meet (plus optional full-circle seam) */
  function weldDouble(g, na, nr, wrap = false) {
    g.computeVertexNormals();
    const n = g.attributes.normal, row = na + 1, half = row * (nr + 1);
    const pair = (a, b) => {
      const nx = n.getX(a) + n.getX(b), ny = n.getY(a) + n.getY(b), nz = n.getZ(a) + n.getZ(b), l = Math.hypot(nx, ny, nz);
      if (l > 1e-4) { n.setXYZ(a, nx / l, ny / l, nz / l); n.setXYZ(b, nx / l, ny / l, nz / l); }
    };
    for (let i = 0; i <= na; i++) { pair(i, half + i); pair(nr * row + i, half + nr * row + i); }
    if (wrap) {
      for (let s = 0; s < 2; s++) for (let j = 0; j <= nr; j++) pair(s * half + j * row, s * half + j * row + na);
      for (let i = 0; i <= na; i++) { n.setXYZ(i, 0, 1, 0); n.setXYZ(half + i, 0, -1, 0); }
    } else {
      for (let j = 0; j <= nr; j++) { pair(j * row, half + j * row); pair(j * row + na, half + j * row + na); }
    }
    n.needsUpdate = true; return g;
  }

  /* Hills, mist and foliage turn deep blue-grey at night; vertex-coloured white mats scale darker so mist doesn't glow */
  function nightfall(mats, tint, darkMats = []) {
    const night = new T.Color(tint);
    const pack = (list, sc, mk) => list.map(m => ({ m, day: m.color.clone(), dark: m.color.clone().multiplyScalar(sc).lerp(night, mk), sheen: m.sheen || 0 }));
    const kept = [...pack(mats, .34, .50), ...pack(darkMats, .22, .56)];
    let last = -1;
    return n => {
      if (n === last) return; last = n;
      for (let i = 0; i < kept.length; i++) {
        const k = kept[i];
        k.m.color.copy(k.day).lerp(k.dark, n);
        if (k.sheen) k.m.sheen = k.sheen * (1 - .7 * n);
      }
    };
  }

  /* ==========================================================================
     1. THE INK-PAINTING LILY POND (TG.places.pond)
     ========================================================================== */

  /* Rice-paper sand with brushed ink grooves, dark teal pond water, dim restful night (no bright purple) */
  const pondColors = {
    day: {
      sun: 0xfff8ec, sky: 0xe6eae8, floor: 0xd6d3c9, back: 0xe2e7e5,
      sand: 0xf1eadb, sandDeep: 0x3b3f45, shallow: 0x6fa9a4, deep: 0x14393f, foam: 0xf7f8f5, glow: 0xf5d79c, amb: 0x868c8c,
    },
    dusk: {
      sun: 0xffcca0, sky: 0xd5ccd4, floor: 0xbaa8a0, back: 0xd9c9c8,
      sand: 0xe2d6c8, sandDeep: 0x34363d, shallow: 0x5c8f8e, deep: 0x14323b, foam: 0xf7f0e8, glow: 0xf5c894, amb: 0x7d767e,
    },
    night: {
      sun: 0xb9cee3, sky: 0x627794, floor: 0x313c4b, back: 0x17222e,
      sand: 0x8b94a0, sandDeep: 0x202731, shallow: 0x2d6568, deep: 0x0b2029, foam: 0xd8e6e4, glow: 0xf5d396, amb: 0x455264,
    },
  };

  /* Rounded shanshui mountain ridge painted dark at the crest, melting softly into pale mist at the foot */
  function inkMountain(w, h, d, seed, ridgeHex, footHex, lobes = 1.6) {
    const NX = 24, NZ = 12, row = NX + 1, pos = [], uv = [], cols = [], idx = [];
    const cRidge = new T.Color(ridgeHex), cFoot = new T.Color(footHex), c = new T.Color();
    for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) {
      const u = i / NX * 2 - 1, v = j / NZ * 2 - 1;
      const ex = Math.max(0, 1 - u * u), ez = Math.max(0, 1 - v * v);
      const wave = .68 + .26 * Math.cos(u * lobes * Math.PI + seed) + .16 * Math.sin(u * (lobes + 1.4) * Math.PI - seed * 1.5);
      const hNorm = clamp(Math.pow(ex, .82) * Math.pow(ez, .88) * clamp(wave, .38, 1.12), 0, 1);
      const y = -.12 + h * Math.pow(hNorm, .86);
      pos.push(u * w / 2, y, v * d / 2); uv.push(i / NX * 2, j / NZ);
      const brush = .06 * Math.sin(u * 8.5 + v * 4.2 + seed * 3) * (1 - hNorm * .45);
      const t = clamp(Math.pow(hNorm, .72) + brush, 0, 1);
      c.copy(cFoot).lerp(cRidge, t * t * (3 - 2 * t));
      cols.push(c.r, c.g, c.b);
    }
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
      const a = j * row + i, b = a + row;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setAttribute('color', new T.Float32BufferAttribute(cols, 3));
    g.setIndex(idx); g.computeVertexNormals(); return g;
  }

  /* Cupped wavy round lotus leaf for tall shore stalks, dark ink-celadon at centre and rim */
  function tallLotusLeafGeo() {
    const na = 24, nr = 5, row = na + 1, half = row * (nr + 1), pos = [], uv = [], cols = [], idx = [];
    const cMid = new T.Color(0x527866), cRim = new T.Color(0x233a38), cVein = new T.Color(0x7da18e), c = new T.Color();
    for (let side = 0; side < 2; side++) for (let j = 0; j <= nr; j++) for (let i = 0; i <= na; i++) {
      const q = i / na, p = j / nr, a = q * TAU, k = Math.sin(p * Math.PI * .5);
      const wave = Math.sin(a * 6 + .4) * .045 * k * k;
      const R = .62 * k * (1 + .05 * Math.cos(a * 6));
      const cup = .14 * Math.pow(k, 1.8) + wave;
      const vein = Math.pow(Math.max(0, Math.cos(a * 10)), 6) * Math.sin(k * Math.PI);
      const th = .028 * Math.pow(Math.sin(p * Math.PI), .45);
      const y = cup - .010 * vein + (side ? -th : th);
      pos.push(Math.sin(a) * R, y, Math.cos(a) * R); uv.push(q * 2, k);
      c.copy(cMid).lerp(cRim, smooth(.55, 1, k) * .85 + (1 - smooth(0, .28, k)) * .35);
      if (!side) c.lerp(cVein, vein * .48);
      else c.multiplyScalar(.72);
      cols.push(c.r, c.g, c.b);
    }
    for (let side = 0; side < 2; side++) for (let j = 0; j < nr; j++) for (let i = 0; i < na; i++) {
      const a = side * half + j * row + i, b = a + row;
      if (!side) { if (j > 0) idx.push(a, b, a + 1); idx.push(a + 1, b, b + 1); }
      else { if (j > 0) idx.push(a, a + 1, b); idx.push(a + 1, b + 1, b); }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setAttribute('color', new T.Float32BufferAttribute(cols, 3));
    g.setIndex(idx); return weldDouble(g, na, nr, true);
  }

  /* Plump ribbed closed lotus bud (used for both lanterns and tall shore lotus buds) */
  function lotusBudGeo(rMax, h, ribs = 6, colBase = 0xfff6ea, colTip = 0xf5b8c8, na = 24, nr = 10) {
    const row = na + 1, pos = [], uv = [], cols = [], idx = [];
    const cA = new T.Color(colBase), cB = new T.Color(colTip), c = new T.Color();
    for (let j = 0; j <= nr; j++) {
      const v = j / nr, env = Math.pow(Math.sin(v * Math.PI), .72) * (1 + .26 * Math.sin(v * Math.PI * .75) * (1 - v));
      const r0 = rMax * env, y = v * h;
      for (let i = 0; i <= na; i++) {
        const th = i / na * TAU, lobe = 1 + .07 * Math.cos(ribs * th) * Math.sin(v * Math.PI);
        const r = r0 * lobe;
        pos.push(Math.sin(th) * r, y, Math.cos(th) * r); uv.push(i / na, v);
        c.copy(cA).lerp(cB, smooth(.28, .92, v));
        cols.push(c.r, c.g, c.b);
      }
    }
    for (let j = 0; j < nr; j++) for (let i = 0; i < na; i++) {
      const a = j * row + i, b = a + row;
      if (j > 0) idx.push(a, a + 1, b);
      if (j < nr - 1) idx.push(a + 1, b + 1, b);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setAttribute('color', new T.Float32BufferAttribute(cols, 3));
    g.setIndex(idx); return weldSeam(g, na, nr, [0, -1, 0], [0, 1, 0]);
  }

  /* Flat-bottomed East Asian punt outline: gently curved flanks with softly rounded square ends */
  function puntPath(len, wid, p = new T.Shape()) {
    const hw = wid / 2, hl = len / 2, ew = hw * .56;
    p.moveTo(-ew, -hl); p.quadraticCurveTo(0, -hl - wid * .05, ew, -hl);
    p.bezierCurveTo(hw * 1.04, -hl * .45, hw * 1.04, hl * .45, ew, hl);
    p.quadraticCurveTo(0, hl + wid * .06, -ew, hl);
    p.bezierCurveTo(-hw * 1.04, hl * .45, -hw * 1.04, -hl * .45, -ew, -hl);
    p.closePath(); return p;
  }

  function buildPond() {
    const { clay, felt, brass, ball, mesh, slab, lump, puffGeometry } = toys;
    const rnd = makeRnd(4092027);
    const g = new T.Group(), solids = [];

    /* Private cloned materials for anything nightfall darkens so shared toys caches stay untouched */
    const charcoal = clay(0x32363c).clone(), inkStone = clay(0x4b5158).clone(), midStone = clay(0x6d737a).clone(), paleStone = clay(0x8e9397).clone();
    const inkWood = clay(0x2d3035).clone(), puntWood = clay(0x4c413a).clone(), puntDeck = clay(0x7c6c5d).clone(), bambooPole = clay(0xa5a782).clone();
    const stemMat = clay(0x3d5146).clone(), reedMat = clay(0x526559).clone(), rushHead = felt(0x3a322f).clone();
    const willowA = felt(0x637a6d).clone(), willowB = felt(0x7d9285).clone(), vermilion = felt(0xc64234).clone();
    const rockMat = clay(0xffffff, { vertexColors: true, roughness: .84, bumpScale: 1.5 }).clone();
    const mtnMat = clay(0xffffff, { vertexColors: true, roughness: .94, bumpScale: .7 }).clone();
    const leafMat = clay(0xffffff, { vertexColors: true, roughness: .68, bumpScale: .8 }).clone();
    const strandMat = felt(0xffffff, { vertexColors: true }).clone();
    const lotusPetMat = felt(0xffffff, { vertexColors: true }).clone();
    const budMat = felt(0xffffff, { vertexColors: true }).clone();
    const goldCenter = clay(0xe6bb58, { roughness: .52 }).clone();
    const mistMat = new T.MeshStandardMaterial({ color: 0xf1f4f2, roughness: 1, transparent: true, opacity: .66, depthWrite: false, fog: false });
    const goldRimMat = new T.MeshStandardMaterial({ color: 0xe8be68, metalness: .76, roughness: .28, emissive: 0xffc65a, emissiveIntensity: .06, envMapIntensity: 1.1 });
    const moonMat = new T.MeshStandardMaterial({ color: 0xfbf6e8, emissive: 0xffe9b8, emissiveIntensity: .35, roughness: .92, fog: false });
    const puntGlow = new T.MeshStandardMaterial({ color: 0xfff2dc, emissive: 0xffbf66, emissiveIntensity: .22, roughness: .62 });

    /* ---------- The Star: Round Charcoal Moon Gate with Steps, Gold Rim & Misty Moon View ---------- */
    const gate = new T.Group(); gate.position.set(0, 0, -7.85); g.add(gate);
    /* Plinth and three wide low steps; front apron ends at z = -5.44 so the sand stays clear */
    gate.add(mesh(slab(roundRect(4.56, 1.32, .20, true), .28, .06).rotateX(Math.PI / 2), inkStone, 0, .18, 0));
    gate.add(mesh(slab(roundRect(2.82, .84, .18, true), .16, .05).rotateX(Math.PI / 2), paleStone, 0, .13, 1.13));
    gate.add(mesh(slab(roundRect(3.26, .78, .18, true), .10, .04).rotateX(Math.PI / 2), midStone, 0, .07, 1.75));
    gate.add(mesh(slab(roundRect(3.64, .60, .18, true), .05, .03).rotateX(Math.PI / 2), paleStone, 0, .03, 2.08));

    /* Low flanking shoulder walls anchoring the round gate so it sits like a classic ink-garden wall */
    const wings = [];
    for (const s of [-1, 1]) {
      wings.push(slab(roundRect(.92, .72, .14, false), .34, .05, true).translate(s * 1.66, .34, 0));
    }
    gate.add(mesh(join(wings), paleStone));

    /* Thick rounded charcoal ring (top at y = 2.70 < 3) plus dark coping caps on the side wings */
    const ringParts = [
      new T.TorusGeometry(1.24, .20, 14, 46).scale(1, 1, 1.15).translate(0, 1.26, 0),
      slab(roundRect(1.04, .46, .10, true), .10, .04, true).rotateX(Math.PI / 2).translate(-1.68, 1.09, 0),
      slab(roundRect(1.04, .46, .10, true), .10, .04, true).rotateX(Math.PI / 2).translate(1.68, 1.09, 0),
    ];
    gate.add(mesh(join(ringParts), charcoal));
    /* Slim gold inner rim lining the circular opening; softly glows at night */
    gate.add(mesh(new T.TorusGeometry(1.03, .045, 10, 44).scale(1, 1, 3.8), goldRimMat, 0, 1.26, 0));

    /* Pale moon and two miniature misty hills framed directly through the gate at the 44-degree view */
    const moon = mesh(ball(.42, 1, 1, .14, 24), moonMat, .10, .58, -9.45, false);
    moon.receiveShadow = false; g.add(moon);
    const miniHills = join([
      inkMountain(2.35, .64, 1.15, 1.2, 0x3b444c, 0xd8dfdd, 1.3).translate(-.74, 0, -8.92),
      inkMountain(2.15, .54, 1.10, 3.8, 0x5d6770, 0xdde3e1, 1.4).translate(.82, 0, -9.12),
    ], true);
    g.add(mesh(miniHills, mtnMat, 0, 0, 0, false));
    solids.push([0, -7.65, 1.95], [-1.65, -7.65, 1.05], [1.65, -7.65, 1.05]);

    /* ---------- Left Side: Weeping Willow with Swaying Grey-Green Leaf Strands ---------- */
    const trunkParts = [];
    const addWillowWood = (ox, oy, oz, sc, curves) => {
      trunkParts.push(new T.CylinderGeometry(.20 * sc, .32 * sc, .44 * sc, 10).translate(ox, oy + .20 * sc, oz));
      for (const [pts, r] of curves) {
        const cv = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(ox + p[0] * sc, oy + p[1] * sc, oz + p[2] * sc)));
        trunkParts.push(new T.TubeGeometry(cv, 12, r * sc, 8, false));
        const end = pts[pts.length - 1];
        trunkParts.push(ball(r * sc, 1, 1, 1, 8).translate(ox + end[0] * sc, oy + end[1] * sc, oz + end[2] * sc));
      }
    };
    /* Main bent ink-dark willow leaning asymmetrically towards the moon gate */
    addWillowWood(-4.95, 0, -7.65, 1.0, [
      [[[0, 0, 0], [.24, .75, .14], [.78, 1.48, .34], [1.45, 2.02, .48]], .17],
      [[[.55, 1.25, .26], [-.35, 1.72, .02], [-1.35, 1.96, .18]], .11],
      [[[.85, 1.56, .35], [1.72, 1.84, .82], [2.25, 1.72, 1.08]], .09],
      [[[.42, 1.18, .20], [.08, 1.88, -.48], [-.55, 2.15, -.78]], .10],
    ]);
    /* Smaller companion willow framing the far-left edge */
    addWillowWood(-11.15, .12, -4.25, .78, [
      [[[0, 0, 0], [.22, .72, .16], [.68, 1.46, .38], [1.22, 1.92, .52]], .16],
      [[[.46, 1.16, .26], [-.32, 1.66, -.12], [-1.05, 1.88, .12]], .10],
    ]);
    g.add(mesh(join(trunkParts), inkWood));
    solids.push([-4.95, -7.65, 1.15], [-11.15, -4.25, 1.05]);

    /* Soft ink-celadon canopy pads above the boughs */
    const puff = puffGeometry(), puffA = [], puffB = [];
    const willowPuffs = [
      [-4.95 + 1.38, 2.12, -7.65 + .45, .72, 0], [-4.95 + .58, 2.26, -7.65 + .05, .78, 1],
      [-4.95 - .45, 2.15, -7.65 - .12, .74, 0], [-4.95 - 1.32, 2.02, -7.65 + .16, .66, 1],
      [-4.95 + 2.10, 1.86, -7.65 + .98, .58, 1], [-4.95 - .52, 2.28, -7.65 - .68, .66, 0],
      [-4.95 + .18, 2.08, -7.65 + .62, .62, 0], [-4.95 - .95, 1.98, -7.65 + .55, .58, 1],
      [-11.15 + .85, 1.66, -4.25 + .40, .58, 0], [-11.15 + .10, 1.78, -4.25 + .05, .62, 1], [-11.15 - .75, 1.62, -4.25 + .10, .52, 0],
    ];
    for (const [x, y, z, r, k] of willowPuffs) (k ? puffB : puffA).push([x, y, z, r * 1.32, r * .54, r * 1.18, 0, rnd() * TAU, 0]);
    g.add(scatter(puff, willowA, puffA), scatter(puff, willowB, puffB));

    /* Hanging weeping leaf strands split into 3 phased sway groups (each 1 vertex-coloured draw call) */
    const swayGroups = [];
    const cStrTop = new T.Color(0x4c6358), cStrTip = new T.Color(0x8ea396), cTmp = new T.Color();
    const strandClusters = [
      { piv: [-5.95, 2.02, -7.45], ph: 0.0, list: [
        [-.52, -.02, .22, 1.15], [-.18, .08, .42, 1.25], [.18, .12, .12, 1.20], [-.78, -.08, -.04, 1.05],
        [-.35, .14, -.28, 1.10], [.42, .08, .48, 1.18], [-.05, .04, -.46, 1.02],
      ] },
      { piv: [-4.40, 2.16, -7.25], ph: 1.7, list: [
        [-.32, .04, .36, 1.30], [.05, .08, .55, 1.35], [.48, -.04, .42, 1.26], [-.12, .10, -.18, 1.15],
        [.36, .04, -.26, 1.12], [.82, -.12, .62, 1.22], [1.18, -.28, .88, 1.10], [-.58, -.02, .52, 1.16],
      ] },
      { piv: [-10.60, 1.66, -3.95], ph: 3.1, list: [
        [-.48, -.04, .18, 1.05], [-.08, .06, .34, 1.12], [.34, -.06, .24, 1.08], [.62, -.14, .42, .98], [-.24, .04, -.24, .95],
      ] },
    ];
    for (const cl of strandClusters) {
      const grp = new T.Group(); grp.position.set(cl.piv[0], cl.piv[1], cl.piv[2]);
      const parts = [];
      for (const [sx, sy, sz, len] of cl.list) {
        const beads = 6;
        for (let b = 0; b < beads; b++) {
          const u = (b + .5) / beads, y = sy - u * len;
          const dr = Math.sin(u * Math.PI * .7) * .08, w = .072 * (1 - .28 * u), h = .135 * (1 - .18 * u);
          const bg = new T.SphereGeometry(1, 6, 5).scale(w, h, w * .72).rotateZ((u - .4) * .16).translate(sx + dr, y, sz + dr * .4);
          cTmp.copy(cStrTop).lerp(cStrTip, u);
          parts.push(fillColor(bg, cTmp.getHex()));
        }
      }
      grp.add(mesh(join(parts, true), strandMat));
      g.add(grp); swayGroups.push({ g: grp, ph: cl.ph });
    }

    /* ---------- Right Side & Gate Feet: Tall Lotus Plants, Leaves, Pink Blooms & Buds ---------- */
    const lotusGrove = new T.Group(); g.add(lotusGrove);
    const stemGeos = [], leafList = [], flowerList = [], budList = [];
    const addStem = (x0, z0, x1, y1, z1, r = .042) => {
      const mx = mix(x0, x1, .52) + (x1 - x0) * .18, mz = mix(z0, z1, .52);
      const cv = new T.QuadraticBezierCurve3(new T.Vector3(x0, -.04, z0), new T.Vector3(mx, y1 * .56, mz), new T.Vector3(x1, y1, z1));
      stemGeos.push(new T.TubeGeometry(cv, 8, r, 6, false));
    };

    /* Tall asymmetrical lotus grove on the right shore plus shorter clusters hugging the moon gate's feet */
    const tallLeaves = [
      /* Right lotus grove: staggered heights (0.72..2.18) so big round cupped leaves cascade cleanly */
      [3.55, 1.38, -7.25, .92, .22, -.28], [4.25, 2.02, -7.75, 1.08, .18, -.16], [4.85, 1.15, -6.95, .86, .26, -.20],
      [5.35, 2.18, -8.15, 1.12, .16, .12], [5.85, 1.56, -7.35, .96, .24, .18], [4.05, .88, -6.65, .78, .28, -.24],
      [6.35, 1.85, -7.95, 1.02, .18, .22], [3.15, .98, -7.65, .84, .22, -.30], [5.10, 1.68, -7.55, .94, .20, .06],
      [8.35, 1.32, -7.55, .90, .20, .24], [8.95, 1.72, -7.85, .96, .18, .16],
      /* Right side flank */
      [10.55, 1.24, -3.55, .92, .20, -.28], [10.95, 1.68, -2.55, 1.02, .16, -.34], [10.75, 1.06, -1.55, .86, .24, -.24],
      /* Moon gate feet: low clusters tucked beside the steps */
      [-1.78, .54, -6.58, .72, .26, -.22], [-2.35, .78, -6.92, .80, .22, -.16], [-1.52, .38, -6.12, .58, .28, -.18],
      [1.76, .56, -6.54, .74, .26, .22], [2.38, .82, -6.94, .82, .22, .18], [1.56, .36, -6.08, .58, .28, .20],
    ];
    for (const [x, y, z, sc, rx, rz] of tallLeaves) {
      addStem(x - rz * .45, z - .14, x, y, z, .042 * sc);
      leafList.push([x, y, z, sc, sc, sc, rx, rnd() * TAU, rz]);
    }

    /* Open pink lotus blooms on tall slender stalks */
    const openBlooms = [
      [3.88, 1.76, -7.08, .86, .18, -.14], [5.18, 2.28, -7.68, .92, .14, .08], [6.08, 1.38, -7.05, .82, .20, .14],
      [10.42, 1.56, -2.95, .86, .16, -.26], [-2.08, .92, -6.78, .76, .22, -.16], [2.14, .96, -6.72, .74, .22, .16],
    ];
    for (const [x, y, z, sc, rx, rz] of openBlooms) {
      addStem(x - rz * .35, z - .10, x, y, z, .036 * sc);
      flowerList.push([x, y, z, sc, sc, sc, rx, rnd() * TAU, rz]);
    }

    /* Closed pink lotus buds clustering at the moon gate feet and among the tall lotus leaves */
    const shoreBuds = [
      [-1.58, .66, -6.34, .82, .12, -.18], [-2.52, 1.02, -7.12, .90, .10, -.12],
      [1.64, .68, -6.30, .80, .12, .18], [2.62, 1.08, -7.18, .92, .10, .14],
      [4.58, 1.62, -6.88, .94, .14, -.08], [5.62, 2.02, -7.28, .96, .10, .12], [10.65, 1.42, -2.02, .88, .12, -.20],
    ];
    for (const [x, y, z, sc, rx, rz] of shoreBuds) {
      addStem(x - rz * .3, z - .08, x, y, z, .032 * sc);
      budList.push([x, y, z, sc, sc, sc, rx, rnd() * TAU, rz]);
    }

    /* Static open lotus flower geometry for the tall stalks (12 plump pink-tipped petals + gold seed centre) */
    const basePet = petalGeo(), shorePetalParts = [];
    for (let ring = 0; ring < 2; ring++) {
      const n = ring ? 6 : 6, pitch = ring ? .68 : 1.12, rad = ring ? .065 : .095, sc = ring ? .84 : 1.0;
      for (let i = 0; i < n; i++) {
        const a = (i + ring * .5) / n * TAU;
        shorePetalParts.push(basePet.clone().scale(sc, sc, sc).rotateX(pitch).translate(0, .02, rad).rotateY(a));
      }
    }
    const shoreFlowerPetals = join(shorePetalParts, true);
    const shoreFlowerGold = ball(.11, 1, .68, 1, 10).translate(0, .08, 0);

    lotusGrove.add(
      mesh(join(stemGeos), stemMat),
      scatter(tallLotusLeafGeo(), leafMat, leafList),
      scatter(shoreFlowerPetals, lotusPetMat, flowerList),
      scatter(shoreFlowerGold, goldCenter, flowerList, false),
      scatter(lotusBudGeo(.135, .36, 6, 0xfff3f4, 0xeb7f9e, 16, 7), budMat, budList)
    );
    solids.push([4.55, -7.45, 1.15], [5.85, -7.55, 1.05], [10.75, -2.65, 1.05]);

    /* ---------- Flat-Bottomed Wooden Punt with One Vermilion Cushion & Prow Lantern ---------- */
    const punt = new T.Group(); punt.position.set(7.25, .02, -6.75); punt.rotation.set(-.02, -.46, .03); g.add(punt);
    const hullWall = puntPath(2.16, .94, new T.Shape()); hullWall.holes.push(puntPath(1.80, .64, new T.Path()));
    const rimS = puntPath(2.22, 1.00, new T.Shape()); rimS.holes.push(puntPath(1.78, .62, new T.Path()));
    const puntBody = join([
      slab(hullWall, .26, .045, true).rotateX(Math.PI / 2).translate(0, .20, 0),
      slab(rimS, .045, .025, true).rotateX(Math.PI / 2).translate(0, .35, 0),
      new T.TubeGeometry(new T.QuadraticBezierCurve3(new T.Vector3(0, .34, .76), new T.Vector3(0, .96, .88), new T.Vector3(0, .89, 1.10)), 10, .026, 6, false),
      disc(.085, .04, .015, 12).translate(0, .82, 1.10),
      disc(.075, .035, .012, 12).translate(0, .55, 1.10),
    ]);
    const puntInner = join([
      slab(puntPath(1.98, .80), .08, .035, true).rotateX(Math.PI / 2).translate(0, .05, 0),
      new T.BoxGeometry(.76, .055, .24).translate(0, .25, -.34),
      new T.BoxGeometry(.72, .055, .22).translate(0, .25, .36),
      new T.BoxGeometry(.46, .055, .28).translate(0, .30, .80),
    ]);
    punt.add(
      mesh(puntBody, puntWood),
      mesh(puntInner, puntDeck),
      /* One vermilion silk seat cushion: the single warm red seal accent of the ink painting */
      mesh(slab(roundRect(.44, .32, .10, true), .055, .032, true).rotateX(Math.PI / 2), vermilion, 0, .30, -.34),
      /* Long slender bamboo punting pole resting along the gunwale */
      mesh(new T.CapsuleGeometry(.026, 2.34, 4, 8).rotateX(Math.PI / 2).rotateY(-.06).rotateX(.03), bambooPole, .31, .40, -.06),
      /* Hanging prow lantern glowing softly at night */
      mesh(ball(.115, 1, 1.28, 1, 14), puntGlow, 0, .70, 1.10, false),
      mesh(ball(.032, 1, 1.2, 1, 8), brass(), 0, .88, 1.10, false)
    );
    solids.push([7.25, -6.75, 1.12]);

    /* ---------- Ink-Wash Rocks, Shore Pebbles, Stepping Stones & Reeds/Bulrushes ---------- */
    const rockSpecs = [
      [-2.78, -7.25, .82], [-4.18, -7.12, .96], [-6.65, -6.78, 1.05], [-8.55, -6.58, 1.02],
      [2.78, -7.22, .80], [4.45, -7.08, .92], [5.95, -7.18, .84], [8.85, -6.62, .98],
      [-10.85, -5.05, 1.08], [-11.45, -2.85, 1.24], [-11.90, -.55, 1.32], [-12.25, 1.65, 1.22],
      [10.85, -4.95, 1.06], [11.50, -2.65, 1.24], [11.95, -.35, 1.30], [12.25, 1.75, 1.20],
    ];
    const rockGeos = [], pebbles = [];
    const cRockDark = new T.Color(0x2d3238), cRockMid = new T.Color(0x525961), cRockMist = new T.Color(0x9ca4a8);
    rockSpecs.forEach(([x, z, r], i) => {
      const rg = lump(r, .062, i * 2.4 + 1.3, 1.16, .68, .98).rotateY(i * 1.5);
      paintGeo(rg, (vx, vy, vz, nx, ny, nz, out) => {
        void nx; void nz;
        const h = smooth(-.45 * r, .55 * r, vy);
        const wash = .5 + .5 * Math.sin(vx * 2.8 + vz * 2.4 + i);
        out.copy(cRockMist).lerp(cRockMid, smooth(0, .55, h)).lerp(cRockDark, smooth(.45, 1, h) * (.65 + .35 * wash));
        if (ny > .55) out.lerp(cRockDark, (ny - .55) * .6);
      });
      rg.translate(x, r * .24, z);
      rockGeos.push(rg);
      solids.push([x, z, r * 1.05]);
      for (let k = 0; k < 3; k++) {
        const a = i * 2.3 + k * 2.1 + rnd() * .4, d = r * (.94 + rnd() * .34), pr = .13 + rnd() * .15;
        const px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
        if (pz < -5.48 || Math.abs(px) > 9.75) pebbles.push([px, pr * .20, pz, pr * 1.15, pr * .9, pr * .95, 0, rnd() * TAU, 0]);
      }
    });
    g.add(mesh(join(rockGeos, true), rockMat), scatter(pebbleGeo(4.3), inkStone, pebbles));

    /* Low flat slate stepping stones leading softly outwards from the moon gate apron */
    const steps = [
      [-2.18, .02, -5.88, .35, 1, .30, 0, .24, 0], [-3.08, .02, -6.16, .33, 1, .28, 0, -.36, 0],
      [2.18, .02, -5.86, .35, 1, .30, 0, -.22, 0], [3.10, .02, -6.10, .33, 1, .28, 0, .32, 0],
      [4.05, .02, -6.28, .34, 1, .29, 0, -.18, 0], [5.08, .02, -6.42, .32, 1, .28, 0, .26, 0],
    ];
    g.add(scatter(disc(1, .11, .04, 16), inkStone, steps));

    /* Reeds and velvety bulrushes tucked among the shore rocks on both flanks */
    const reedCurve = new T.QuadraticBezierCurve3(new T.Vector3(0, 0, 0), new T.Vector3(.06, .55, 0), new T.Vector3(.22, 1.0, 0));
    const reedGeo = new T.TubeGeometry(reedCurve, 6, .024, 5, false);
    const stalkGeo = new T.CylinderGeometry(.018, .024, 1, 5).translate(0, .5, 0);
    const headGeo = new T.CapsuleGeometry(.048, .20, 4, 8);
    const reeds = [], stalks = [], heads = [];
    const reedSpots = [
      [-6.05, -6.55, 9, 3], [-7.85, -6.38, 10, 3], [-9.35, -6.12, 8, 2],
      [-10.35, -3.75, 10, 3], [-10.85, -1.35, 9, 3], [-11.15, .85, 8, 2],
      [8.35, -6.32, 8, 2], [9.55, -6.05, 8, 2], [10.35, -3.85, 9, 3], [10.95, -.95, 9, 2], [11.25, .95, 7, 2],
    ];
    for (const [rx, rz, nr, nb] of reedSpots) {
      for (let i = 0; i < nr; i++) {
        const a = rnd() * TAU, d = .12 + rnd() * .42, h = .72 + rnd() * .58;
        reeds.push([rx + Math.cos(a) * d, -.02, rz + Math.sin(a) * d, 1, h, 1, (rnd() - .5) * .22, rnd() * TAU, (rnd() - .5) * .22]);
      }
      for (let i = 0; i < nb; i++) {
        const a = rnd() * TAU, d = .10 + rnd() * .34, h = .88 + rnd() * .38, lean = (rnd() - .5) * .16, yaw = rnd() * TAU;
        const bx = rx + Math.cos(a) * d, bz = rz + Math.sin(a) * d;
        stalks.push([bx, -.02, bz, 1, h + .14, 1, 0, yaw, lean]);
        const hy = h - .04;
        heads.push([bx - Math.sin(lean) * hy * Math.cos(yaw), -.02 + hy * Math.cos(lean), bz + Math.sin(lean) * hy * Math.sin(yaw), 1, 1, 1, 0, yaw, lean]);
      }
    }
    g.add(scatter(reedGeo, reedMat, reeds), scatter(stalkGeo, reedMat, stalks), scatter(headGeo, rushHead, heads));

    /* ---------- Four Paper Lanterns Shaped Like Closed Lotus Buds on Short Dark Stands ---------- */
    const standPts = [[0, 0], [.28, 0], [.29, .08], [.25, .13], [.12, .15], [.085, .36], [.22, .40], [.25, .48], [.20, .52], [0, .52]];
    const standParts = [new T.LatheGeometry(standPts.map(p => new T.Vector2(p[0], p[1])), 18)];
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * TAU;
      standParts.push(ball(.085, .65, 1.55, .45, 8).rotateX(.36).translate(0, .54, .19).rotateY(a));
    }
    const standGeo = join(standParts);
    const budLanternGeo = lotusBudGeo(.265, .70, 6, 0xfff6ea, 0xf7bfd0, 22, 10).translate(0, .48, 0);
    const finPts = [[0, 0], [.06, 0], [.05, .04], [.035, .08], [.012, .13], [0, .14]];
    const finGeo = new T.LatheGeometry(finPts.map(p => new T.Vector2(p[0], p[1])), 12);
    const lamps = [];
    for (const [x, z, k] of [[-3.5, -5.9, 1], [3.5, -5.9, 1], [-8.6, -4.2, .92], [8.6, -4.2, .92]]) {
      const l = new T.Group(); l.position.set(x, 0, z); l.scale.setScalar(k);
      /* Unshared emissive bud material so view.js & secrets.js can brighten each lantern independently */
      const glow = new T.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, emissive: 0xffc680, emissiveIntensity: .7, roughness: .62 });
      l.userData.glow = glow;
      l.add(mesh(standGeo, inkWood), mesh(budLanternGeo, glow, 0, 0, 0, false), mesh(finGeo, brass(), 0, 1.15, 0));
      g.add(l); lamps.push(l); solids.push([x, z, .34]);
    }

    /* ---------- Five Layered Ink-Wash Mountains (Dark to Very Pale) & Brushed Mist Wisps ---------- */
    const mtns = join([
      /* Layer 1: Near dark charcoal flanks framing the moon gate without blocking the moon */
      inkMountain(10.8, 3.35, 5.4, 1.1, 0x2f373f, 0xcfd7d6, 1.7).translate(-10.2, 0, -11.8),
      inkMountain(11.0, 3.25, 5.4, 2.7, 0x323a42, 0xcfd7d6, 1.6).translate(10.6, 0, -12.0),
      /* Layer 2: Mid-near smoky slate peaks */
      inkMountain(11.8, 3.85, 5.8, 4.2, 0x4b555d, 0xd8dfdd, 1.8).translate(-5.0, 0, -14.2),
      inkMountain(11.6, 3.65, 5.8, 5.6, 0x525c64, 0xd8dfdd, 1.7).translate(5.5, 0, -14.5),
      /* Layer 3: Mid misty centre ridge plus far side flanks for wide screens */
      inkMountain(16.4, 4.45, 6.2, 2.1, 0x768188, 0xdfe5e3, 2.0).translate(-.6, 0, -17.2),
      inkMountain(11.0, 3.40, 5.6, 6.3, 0x465058, 0xd4dcda, 1.5).translate(-16.8, 0, -13.6),
      inkMountain(11.2, 3.35, 5.6, .8, 0x48525a, 0xd4dcda, 1.5).translate(16.8, 0, -13.8),
      /* Layer 4: Far pale peaks */
      inkMountain(19.5, 5.20, 6.8, 3.4, 0x9ba6ab, 0xe2e7e5, 2.1).translate(3.4, 0, -20.4),
      /* Layer 5: Furthest pale ghost ridge */
      inkMountain(22.5, 5.85, 7.0, 5.1, 0xbcc4c6, 0xe2e7e5, 1.9).translate(-3.8, 0, -23.6),
    ], true);
    g.add(mesh(mtns, mtnMat, 0, 0, 0, false));

    /* Long thin brushed mist wisps tucked between mountain layers and across the tall-screen sky */
    const wispGeo = new T.SphereGeometry(1, 14, 7), wp = wispGeo.attributes.position;
    for (let i = 0; i < wp.count; i++) {
      const x = wp.getX(i), y = wp.getY(i), z = wp.getZ(i);
      const taper = 1 - .38 * x * x;
      wp.setXYZ(i, x, y * .13 * taper + .05 * Math.sin(x * 2.4), z * .24 * taper);
    }
    wispGeo.computeVertexNormals();
    const mistA = new T.Group(), mistB = new T.Group();
    const wispsA = [
      /* Mist right behind the moon gate & nestled between mountain layers */
      [.0, .16, -8.72, 1.35, .75, .9], [-6.8, .72, -10.7, 3.4, 1.1, 1.0], [7.2, .68, -10.9, 3.6, 1.1, 1.0],
      [-2.8, 1.25, -13.1, 4.6, 1.2, 1.0], [8.8, 1.35, -13.3, 4.2, 1.2, 1.0], [-12.5, 1.15, -12.8, 4.4, 1.2, 1.0],
      [1.8, 1.85, -15.8, 5.8, 1.3, 1.0], [-9.2, 1.95, -16.1, 5.2, 1.3, 1.0], [11.5, 1.80, -16.0, 4.8, 1.2, 1.0],
      [-4.2, 2.55, -18.9, 6.4, 1.4, 1.0], [6.4, 2.70, -19.2, 6.0, 1.4, 1.0], [0.5, 3.35, -21.8, 7.2, 1.5, 1.0],
    ];
    const wispsB = [
      /* Higher thin brushed ink-scroll wisps seen on upright tablets and phones */
      [-5.2, 3.6, -15.5, 4.2, 1.0, .9], [5.8, 4.2, -16.5, 4.6, 1.0, .9], [-1.4, 5.2, -18.0, 5.4, 1.1, .9],
      [-8.5, 5.8, -18.5, 4.8, 1.0, .9], [7.2, 6.4, -19.5, 4.6, 1.0, .9], [1.2, 7.4, -20.5, 5.6, 1.1, .9],
    ];
    const imMistA = scatter(wispGeo, mistMat, wispsA, false), imMistB = scatter(wispGeo, mistMat, wispsB, false);
    imMistA.receiveShadow = imMistB.receiveShadow = false; imMistA.renderOrder = imMistB.renderOrder = 1;
    mistA.add(imMistA); mistB.add(imMistB); g.add(mistA, mistB);

    const darken = nightfall(
      [inkWood, charcoal, inkStone, midStone, paleStone, puntWood, puntDeck, bambooPole, stemMat, reedMat, rushHead, willowA, willowB, vermilion, goldCenter],
      0x20314a,
      [mtnMat, rockMat, leafMat, strandMat, lotusPetMat, budMat, mistMat]
    );

    function tick(t, dt, night) {
      void dt;
      const w = night > 0 ? Math.pow(night, .6) : 0;
      darken(night);
      mistMat.opacity = mix(.66, .42, night);
      moonMat.emissiveIntensity = .35 + w * 1.65;
      goldRimMat.emissiveIntensity = .06 + w * .92;
      puntGlow.emissiveIntensity = .22 + w * 2.55 + w * .08 * Math.sin(t * 1.8);
      for (let i = 0; i < swayGroups.length; i++) {
        const s = swayGroups[i];
        s.g.rotation.z = Math.sin(t * .68 + s.ph) * .045;
        s.g.rotation.x = Math.cos(t * .52 + s.ph * 1.2) * .025;
      }
      punt.rotation.z = .03 + Math.sin(t * .78 + .4) * .018;
      punt.rotation.x = -.02 + Math.cos(t * .62 + 1.1) * .012;
      punt.position.y = .02 + Math.sin(t * .78 + .9) * .008;
      mistA.position.x = Math.sin(t * .09) * .48;
      mistB.position.x = -Math.sin(t * .07 + 1.4) * .56;
    }

    Object.assign(g.userData, { lamps, solids, star: { x: 0, y: 1.4, z: -7.8 }, tick });
    return g;
  }

  /* ==========================================================================
     2. THE POND FRIEND: PLUMP CELADON FELT FROG (smooth felt, no fuzz)
     ========================================================================== */

  function pondFriend() {
    const { clay, felt, ball, mesh } = toys;
    const root = new T.Group(), body = new T.Group(); root.add(body);

    const skin = felt(0x7ca68a), spotMat = felt(0x638c73), cream = felt(0xf3ebd8), padMat = felt(0xc7d9ba);
    const eyeMat = new T.MeshPhysicalMaterial({ color: 0x1a171c, roughness: .12, clearcoat: 1, envMapIntensity: 1.2 });
    const white = new T.MeshBasicMaterial({ color: 0xffffff });
    const blushMat = new T.MeshStandardMaterial({ color: 0xf49ba8, roughness: 1, transparent: true, opacity: .78 });
    const shineGeo = join([ball(.038, 1, 1, .6, 8).translate(.036, .048, .072), ball(.017, 1, 1, .6, 6).translate(-.030, -.030, .076)]);

    /* Plump seated celadon torso with warm cream belly and soft back spots */
    const torso = mesh(ball(.56, 1.05, .98, 1.04, 24), skin, 0, .54, -.06); torso.rotation.x = -.16; body.add(torso);
    const belly = mesh(ball(.46, .92, .86, .76, 20), cream, 0, .49, .21); belly.rotation.x = -.16; body.add(belly);
    const backSpots = join([
      ball(.14, 1.15, .55, 1.0, 10).rotateX(.45).translate(-.22, .72, -.52),
      ball(.11, 1.05, .55, 1.0, 10).rotateX(.52).translate(.24, .66, -.54),
      ball(.10, 1.10, .52, 1.0, 10).rotateX(.35).translate(.04, .82, -.48),
    ]);
    body.add(mesh(backSpots, spotMat, 0, 0, 0, false));

    /* Wide smiling frog head with big high-set eyes, pink cheeks and small smile */
    const headY = .88, headTop = .44, head = new T.Group(); head.position.set(0, headY, .18); body.add(head);
    const skull = join([
      ball(.52, 1.18, .74, .96, 24).translate(0, .06, .04),
      ball(.21, 1.02, 1.05, .98, 16).translate(-.34, .34, .16),
      ball(.21, 1.02, 1.05, .98, 16).translate(.34, .34, .16),
    ]);
    head.add(mesh(skull, skin));
    head.add(mesh(ball(.40, 1.08, .46, .82, 16), cream, 0, -.12, .14));

    const eyes = [], lids = [];
    for (const s of [-1, 1]) {
      const eye = new T.Group(); eye.position.set(s * .34, .36, .31); eye.rotation.y = s * .18;
      eye.add(mesh(ball(.115, 1, 1.06, .72, 16), eyeMat, 0, 0, 0, false), mesh(shineGeo, white, 0, 0, 0, false));
      head.add(eye); eyes.push(eye);
      const lid = mesh(new T.TorusGeometry(.095, .020, 7, 14, Math.PI).rotateZ(Math.PI), eyeMat, s * .34, .38, .372, false);
      lid.rotation.y = s * .18; lid.visible = false; head.add(lid); lids.push(lid);
    }
    const cheeks = join([-1, 1].map(s => ball(.115, 1.15, .74, .38, 10).rotateY(s * .45).translate(s * .43, -.04, .36)));
    head.add(mesh(cheeks, blushMat, 0, 0, 0, false));
    const faceMarks = join([
      new T.TorusGeometry(.105, .016, 7, 16, Math.PI * .76).rotateZ(Math.PI * 1.12).rotateX(.24).translate(0, .03, .534),
      ball(.016, 1, .85, .8, 6).translate(-.08, .065, .535),
      ball(.016, 1, .85, .8, 6).translate(.08, .065, .535),
    ]);
    const smile = mesh(faceMarks, eyeMat, 0, 0, 0, false); head.add(smile);

    /* Hat: small pink water lily perched neatly behind the high frog eyes */
    const hat = new T.Group(); hat.position.set(0, headTop, -.03); hat.rotation.x = -.08; head.add(hat);
    hat.add(mesh(disc(.26, .035, .016, 18), felt(0x527a62)));
    const hatPet = petalGeo(), outerP = [], innerP = [];
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * TAU;
      outerP.push(hatPet.clone().scale(.52, .52, .52).rotateX(1.12).translate(0, .03, .05).rotateY(a));
    }
    for (let i = 0; i < 5; i++) {
      const a = (i + .5) / 5 * TAU;
      innerP.push(hatPet.clone().scale(.42, .44, .42).rotateX(.64).translate(0, .04, .035).rotateY(a));
    }
    hat.add(
      mesh(join(outerP), felt(0xf092ac)),
      mesh(join(innerP), felt(0xfbe0e8)),
      mesh(ball(.064, 1, .72, 1, 10), clay(0xe6ba58), 0, .075, 0, false)
    );

    /* Empty tail group matching the friend interface */
    const tail = new T.Group(); body.add(tail);

    /* Four frog legs (FL, FR, BL, BR) with splayed fingers and round toe pads; resting tilt sits on children */
    const legs = [];
    for (const s of [-1, 1]) {
      const fl = new T.Group(); fl.position.set(s * .38, .34, .30);
      const armSkin = [
        new T.CapsuleGeometry(.098, .22, 5, 10).rotateZ(s * .22).rotateX(-.22).translate(s * .04, -.16, .05),
        ball(.095, 1.12, .46, 1.08, 10).translate(s * .08, -.30, .12),
      ];
      const armPads = [];
      for (let i = -1; i <= 1; i++) {
        const a = i * .46 + s * .14;
        armSkin.push(new T.CapsuleGeometry(.032, .08, 4, 6).rotateX(Math.PI / 2).rotateY(a).translate(s * .08 + Math.sin(a) * .09, -.30, .12 + Math.cos(a) * .09));
        armPads.push(ball(.048, 1, .56, 1, 8).translate(s * .08 + Math.sin(a) * .15, -.30, .12 + Math.cos(a) * .15));
      }
      fl.add(mesh(join(armSkin), skin), mesh(join(armPads), padMat, 0, 0, 0, false));
      body.add(fl); legs.push(fl);
    }
    for (const s of [-1, 1]) {
      const bl = new T.Group(); bl.position.set(s * .46, .30, -.14);
      const legSkin = [
        ball(.23, .72, .84, 1.32, 14).rotateY(s * .24).rotateX(-.22).translate(s * .06, -.02, -.02),
        new T.CapsuleGeometry(.092, .22, 5, 10).rotateX(Math.PI / 2 + .22).rotateY(s * .36).translate(s * .14, -.18, .08),
        ball(.115, 1.15, .42, 1.18, 10).translate(s * .18, -.26, .24),
      ];
      const legPads = [];
      for (let i = -1; i <= 1; i++) {
        const a = i * .44 + s * .30;
        legSkin.push(new T.CapsuleGeometry(.034, .10, 4, 6).rotateX(Math.PI / 2).rotateY(a).translate(s * .18 + Math.sin(a) * .11, -.26, .24 + Math.cos(a) * .11));
        legPads.push(ball(.054, 1, .55, 1, 8).translate(s * .18 + Math.sin(a) * .18, -.26, .24 + Math.cos(a) * .18));
      }
      bl.add(mesh(join(legSkin), skin), mesh(join(legPads), padMat, 0, 0, 0, false));
      body.add(bl); legs.push(bl);
    }

    Object.assign(root.userData, { body, head, tail, legs, eyes, lids, gills: [], hat, headTop, headY, smile });
    root.scale.setScalar(1.05); return root;
  }

  /* ==========================================================================
     3. RIVER STONE: SMOOTH INK-BLACK PEBBLE WITH ONE SOFT PALE VEIN
     ========================================================================== */

  function pondStone() {
    const geo = new T.SphereGeometry(1, 36, 26), p = geo.attributes.position, v = new T.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).normalize();
      const n = Math.sin(v.x * 3.1 + 4.9) * Math.cos(v.y * 2.7 + 9.8) + .45 * Math.sin(v.z * 4.8 + 14.7 + v.x * 2);
      v.multiplyScalar(1 + n * .030);
      p.setXYZ(i, v.x * 1.08, v.y * .56, v.z * .92);
    }
    geo.computeVertexNormals();
    const cInkA = new T.Color(0x202429), cInkB = new T.Color(0x2f353d), cVein = new T.Color(0xd8d3c8);
    paintGeo(geo, (x, y, z, nx, ny, nz, out) => {
      void nx; void ny; void nz;
      const g = .5 + .5 * Math.sin(x * 3.5 + y * 4.1 - z * 3.2);
      out.copy(cInkA).lerp(cInkB, g);
      const d = Math.abs((x * .56 + z * .83) - .12 - .22 * Math.sin(x * 2.1 - z * 1.4));
      const w = .082 + .024 * Math.sin(x * 3.7 + .6);
      const vein = smooth(w * 2.2, w * .45, d);
      if (vein > 0) out.lerp(cVein, vein * .78);
    });
    return {
      geo,
      mat: toys.clay(0xffffff, { vertexColors: true, roughness: .34, bumpScale: .35, envMapIntensity: .95 }).clone(),
    };
  }

  /* ==========================================================================
     4. POND LIFE: LILY PADS, OPENING LOTUS, SWIMMING KOI & DRAGONFLIES
     ========================================================================== */

  /* ---------- Floating Lily Pad (3 variants, 1 draw call, ~704 tris) ---------- */
  const PAD_SPECS = [
    { r: .80, notch: .21, lobes: .022, rim: .072, veins: 11, rot: 0.0, cIn: 0x456e5f, cOut: 0x1d3436, cVein: 0x769d89 },
    { r: .85, notch: .32, lobes: .036, rim: .064, veins: 9, rot: .9, cIn: 0x50745d, cOut: 0x223632, cVein: 0x82a386 },
    { r: .73, notch: .25, lobes: .026, rim: .086, veins: 10, rot: -.7, cIn: 0x3b6562, cOut: 0x192e36, cVein: 0x6f9894 },
  ];

  function padGeo(variant) {
    return G('pad' + variant, () => {
      const sp = PAD_SPECS[variant], na = 32, nr = 6, row = na + 1, half = row * (nr + 1);
      const pos = [], uv = [], cols = [], idx = [];
      const cIn = new T.Color(sp.cIn), cOut = new T.Color(sp.cOut), cVein = new T.Color(sp.cVein), c = new T.Color();
      for (let side = 0; side < 2; side++) for (let j = 0; j <= nr; j++) for (let i = 0; i <= na; i++) {
        const q = i / na, p = j / nr, k = Math.sin(p * Math.PI * .5), a = mix(sp.notch, TAU - sp.notch, q) + sp.rot;
        const sideE = Math.pow(Math.sin(q * Math.PI), .30);
        const R = sp.r * k * (1 + sp.lobes * Math.sin(a * 5 + variant * 2) * k);
        const vein = Math.pow(Math.max(0, Math.cos(a * sp.veins + .14 * Math.sin(k * 3.8 + variant))), 6) * Math.sin(k * Math.PI) * sideE;
        const midY = sp.rim * Math.pow(k, 3.2) * sideE - .014 * Math.exp(-k * k * 14) - (side ? 0 : .010 * vein);
        const th = .036 * Math.pow(Math.sin(p * Math.PI), .42) * sideE;
        pos.push(Math.sin(a) * R, side ? midY - th : midY + th, Math.cos(a) * R); uv.push(q * 2, k);
        const mott = .5 + .5 * Math.sin(a * 3 + k * 5 + variant);
        c.copy(cIn).lerp(cOut, smooth(.52, 1, k) * .92 + .12 * mott);
        if (!side) c.lerp(cVein, vein * .55);
        else c.multiplyScalar(.68);
        cols.push(c.r, c.g, c.b);
      }
      for (let side = 0; side < 2; side++) for (let j = 0; j < nr; j++) for (let i = 0; i < na; i++) {
        const a = side * half + j * row + i, b = a + row;
        if (!side) { if (j > 0) idx.push(a, b, a + 1); idx.push(a + 1, b, b + 1); }
        else { if (j > 0) idx.push(a, a + 1, b); idx.push(a + 1, b + 1, b); }
      }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
      g.setAttribute('color', new T.Float32BufferAttribute(cols, 3));
      g.setIndex(idx); weldDouble(g, na, nr, false);
      return ground([g])[0];
    });
  }

  function padMat() {
    return M('padMat', () => toys.clay(0xffffff, { vertexColors: true, roughness: .62, bumpScale: .7, envMapIntensity: .65 }).clone());
  }

  function pad(i = 0) {
    const v = ((i | 0) % 3 + 3) % 3;
    const g = new T.Group();
    g.add(toys.mesh(padGeo(v), padMat()));
    return g;
  }

  /* ---------- Animated Water Lily (3 draw calls, ~2,136 tris, zero-alloc open(k)) ---------- */
  function petalGeo() {
    return G('lilyPetal', () => {
      const nu = 4, nv = 5, row = nu + 1, half = row * (nv + 1), pos = [], uv = [], cols = [], idx = [];
      const cWhite = new T.Color(0xfffaf6), cBlush = new T.Color(0xfce6ec), cPinkIn = new T.Color(0xf498b3), cPinkOut = new T.Color(0xe6799b), c = new T.Color();
      for (let side = 0; side < 2; side++) for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
        const q = i / nu, p = j / nv, u = q * 2 - 1;
        const w = .118 * Math.pow(Math.sin(p * Math.PI), .72) * (1 + .22 * (1 - p));
        const curlZ = .056 * Math.sin(p * Math.PI) - .088 * p * p;
        const cupZ = -.022 * u * u * Math.sin(p * Math.PI);
        const th = .024 * Math.pow(Math.sin(p * Math.PI), .55) * Math.pow(Math.sin(q * Math.PI), .55);
        pos.push(u * w, p * .44, curlZ + cupZ + (side ? -th : th)); uv.push(q, p);
        if (side) c.copy(cWhite).lerp(cPinkIn, smooth(.52, 1, p));
        else c.copy(cBlush).lerp(cPinkOut, smooth(.25, .95, p));
        cols.push(c.r, c.g, c.b);
      }
      for (let side = 0; side < 2; side++) for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
        const a = side * half + j * row + i, b = a + row;
        if (!side) { if (j > 0) idx.push(a, a + 1, b); if (j < nv - 1) idx.push(a + 1, b + 1, b); }
        else { if (j > 0) idx.push(a, b, a + 1); if (j < nv - 1) idx.push(a + 1, b, b + 1); }
      }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
      g.setAttribute('color', new T.Float32BufferAttribute(cols, 3));
      g.setIndex(idx); return weldDouble(g, nu, nv, false);
    });
  }

  function lilyCenterGeo() {
    return G('lilyCenter', () => {
      const parts = [toys.ball(.095, 1, .68, 1, 10).translate(0, .05, 0)];
      for (let i = 0; i < 8; i++) {
        const a = i / 8 * TAU;
        parts.push(toys.ball(.024, .85, 1.45, .85, 6).rotateX(.30).translate(0, .085, .072).rotateY(a));
      }
      return join(parts);
    });
  }

  function lily() {
    const g = new T.Group();
    g.add(toys.mesh(padGeo(0), padMat()));

    /* 3 rings of 6 petals packed into 1 InstancedMesh so open(k) animates 18 petals in 1 draw call */
    const pMat = M('lilyPetalMat', () => toys.felt(0xffffff, { vertexColors: true }).clone());
    const ringSpecs = [
      { n: 6, r0: .095, r1: .115, p0: .05, p1: 1.18, sc: 1.00, y: .075, off: 0 },
      { n: 6, r0: .076, r1: .094, p0: .04, p1: .84, sc: .88, y: .082, off: .5 },
      { n: 6, r0: .062, r1: .072, p0: .03, p1: .45, sc: .74, y: .090, off: .25 },
    ];
    const petals = [];
    for (let r = 0; r < ringSpecs.length; r++) {
      const rs = ringSpecs[r];
      for (let i = 0; i < rs.n; i++) petals.push({ a: (i + rs.off) / rs.n * TAU, rs });
    }
    const im = new T.InstancedMesh(petalGeo(), pMat, petals.length);
    im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false;
    g.add(im);

    /* Unshared emissive gold centre, off by default; scales snugly inside the closed bud */
    const glow = new T.MeshStandardMaterial({ color: 0xf0c25a, emissive: 0xffd36e, emissiveIntensity: 0, roughness: .42, envMapIntensity: .75 });
    const center = toys.mesh(lilyCenterGeo(), glow, 0, .08, 0, false);
    g.add(center);

    /* Pre-allocated scratch transforms so open(k) allocates zero memory */
    const m4 = new T.Matrix4(), q = new T.Quaternion(), eu = new T.Euler(0, 0, 0, 'YXZ'), pos = new T.Vector3(), sc = new T.Vector3();
    function open(k) {
      const t = clamp(k, 0, 1), e = t * t * (3 - 2 * t);
      center.scale.setScalar(mix(.62, 1, e));
      for (let i = 0; i < petals.length; i++) {
        const pt = petals[i], rs = pt.rs;
        const rad = mix(rs.r0, rs.r1, e), pitch = mix(rs.p0, rs.p1, e);
        pos.set(Math.sin(pt.a) * rad, rs.y, Math.cos(pt.a) * rad);
        eu.set(pitch, pt.a, 0); q.setFromEuler(eu);
        sc.set(rs.sc, rs.sc, rs.sc);
        m4.compose(pos, q, sc);
        im.setMatrixAt(i, m4);
      }
      im.instanceMatrix.needsUpdate = true;
    }
    open(1);
    g.userData = { open, glow };
    return g;
  }

  /* ---------- Plump Swimming Koi (5 variants, 4 nested draw calls, ~1,600 tris, zero-alloc swim) ---------- */
  function koiPaint(variant, x, y, z, out) {
    /* Paint in continuous body space (z from +0.56 snout to -0.94 tail) so markings flow seamlessly across joints */
    const top = smooth(-.08, .08, y);
    if (variant === 0) {
      /* White with bold vermilion Kohaku patches */
      out.setHex(0xf6f2e8);
      const p1 = smooth(.20, .06, Math.hypot(x * 1.15, (z - .34) * 1.25));
      const p2 = smooth(.28, .09, Math.hypot((x - .05) * .95, (z - .02) * .85));
      const p3 = smooth(.22, .07, Math.hypot((x + .04) * 1.1, (z + .34) * 1.05));
      out.lerp(new T.Color(0xd93e2b), Math.max(p1, p2, p3) * (.35 + .65 * top));
    } else if (variant === 1) {
      /* Ink black with glowing gold markings */
      out.setHex(0x23272e);
      const g1 = smooth(.21, .06, Math.hypot(x * 1.1, (z - .36) * 1.2));
      const g2 = smooth(.27, .09, Math.hypot((x + .04) * .95, (z + .04) * .85));
      const fin = smooth(.22, .38, Math.abs(x)) + smooth(-.48, -.78, z);
      out.lerp(new T.Color(0xeab84a), clamp(Math.max(g1, g2) * (.45 + .55 * top) + fin * .62, 0, 1));
    } else if (variant === 2) {
      /* All gold Yamabuki Ogon: rich honey spine fading to creamy gold fin tips */
      out.setHex(0xf2c14e).lerp(new T.Color(0xd88f28), smooth(.04, .16, y) * .55);
      const tip = clamp(smooth(.20, .42, Math.abs(x)) + smooth(-.50, -.88, z), 0, 1);
      out.lerp(new T.Color(0xfce49c), tip * .65);
    } else if (variant === 3) {
      /* White with ink black and vermilion Sanke/Showa patches */
      out.setHex(0xf5f1e7);
      const r1 = smooth(.25, .08, Math.hypot((x + .04) * 1.0, (z - .22) * 1.0));
      const r2 = smooth(.24, .08, Math.hypot((x - .05) * 1.05, (z + .16) * .95));
      const k1 = smooth(.16, .05, Math.hypot((x - .08) * 1.2, (z - .02) * 1.1));
      const k2 = smooth(.15, .05, Math.hypot((x + .06) * 1.15, (z + .36) * 1.1));
      const k3 = smooth(.14, .05, Math.hypot((x + .02) * 1.2, (z - .40) * 1.2));
      out.lerp(new T.Color(0xd93e2b), Math.max(r1, r2) * (.35 + .65 * top));
      out.lerp(new T.Color(0x21252b), Math.max(k1, k2, k3) * (.4 + .6 * top));
    } else {
      /* Pale blue-grey Asagi with soft slate dorsal wash and pale cream fin edges */
      out.setHex(0x9fb3bd).lerp(new T.Color(0x5c7382), smooth(.03, .15, y) * smooth(.20, .02, Math.abs(x)) * .75);
      const edge = clamp(smooth(.20, .42, Math.abs(x)) + smooth(-.50, -.88, z), 0, 1);
      out.lerp(new T.Color(0xdce5e7), edge * .72);
    }
  }

  function koiProfile(z) {
    const u = clamp((.56 - z) / 1.08, 0, 1);
    const s0 = Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, 1 - u / .24), 2)));
    const rx = .225 * s0 * (u < .24 ? 1 : Math.pow(Math.max(.08, 1 - (u - .24) / .84), .80));
    const ry = .162 * s0 * (u < .24 ? 1 : Math.pow(Math.max(.12, 1 - (u - .24) / .88), .74));
    const cy = .014 * Math.sin(u * Math.PI);
    return [rx, ry, cy];
  }

  /* Closed spindle segment from zStart down to zEnd with rounded overlap caps so S-bends never gap */
  function koiBodySeg(zStart, zEnd, pivotZ, capFront, capBack, na, nz, variant) {
    const row = na + 1, pos = [], uv = [], cols = [], idx = [], c = new T.Color();
    for (let j = 0; j <= nz; j++) {
      const v = j / nz, z = mix(zStart, zEnd, v);
      let [rx, ry, cy] = koiProfile(z);
      if (capFront && v < .18) { const k = Math.sin(v / .18 * Math.PI * .5); rx *= k * .94; ry *= k * .94; }
      if (capBack && v > .82) { const k = Math.sin((1 - v) / .18 * Math.PI * .5); rx *= k * .94; ry *= k * .94; }
      if (j === 0) { rx = 0; ry = 0; }
      if (j === nz) { rx = 0; ry = 0; }
      for (let i = 0; i <= na; i++) {
        const th = i / na * TAU, x = Math.sin(th) * rx, y = cy + Math.cos(th) * ry;
        pos.push(x, y, z - pivotZ); uv.push(i / na, v);
        koiPaint(variant, x, y, z, c); cols.push(c.r, c.g, c.b);
      }
    }
    for (let j = 0; j < nz; j++) for (let i = 0; i < na; i++) {
      const a = j * row + i, b = a + row;
      if (j > 0) idx.push(a, a + 1, b);
      if (j < nz - 1) idx.push(a + 1, b + 1, b);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setAttribute('color', new T.Float32BufferAttribute(cols, 3));
    g.setIndex(idx); return weldSeam(g, na, nz, [0, 0, 1], [0, 0, -1]);
  }

  /* Soft horizontal koi fin (pectoral or pelvic), explicitly wound per side so normals always point out */
  function koiSideFin(sideSign, x0, z0, span, chord, y0, pivotZ, variant) {
    const nu = 5, nv = 4, row = nu + 1, half = row * (nv + 1), pos = [], uv = [], cols = [], idx = [], c = new T.Color();
    for (let s = 0; s < 2; s++) for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv;
      const fan = Math.pow(Math.sin(u * Math.PI), .55) * (.55 + .55 * u);
      const x = sideSign * (x0 + u * span);
      const z = z0 - v * chord * (.45 + .55 * fan) - u * chord * .52;
      const th = .018 * Math.pow(Math.sin(u * Math.PI), .5) * Math.pow(Math.sin(v * Math.PI), .5);
      const y = y0 - .022 * u + .012 * Math.sin(u * Math.PI) + (s ? -th : th);
      pos.push(x, y, z - pivotZ); uv.push(u, v);
      koiPaint(variant, x, y, z, c); cols.push(c.r, c.g, c.b);
    }
    for (let s = 0; s < 2; s++) for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = s * half + j * row + i, b = a + row;
      const flip = (sideSign < 0) !== Boolean(s);
      if (!flip) idx.push(a, a + 1, b, a + 1, b + 1, b);
      else idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setAttribute('color', new T.Float32BufferAttribute(cols, 3));
    g.setIndex(idx); return weldDouble(g, nu, nv, false);
  }

  /* Flowing koi dorsal or forked caudal tail fin (widened slightly so it reads lushly from 45 degrees above) */
  function koiTailOrDorsal(isTail, pivotZ, variant) {
    const nu = isTail ? 7 : 5, nv = isTail ? 8 : 3, row = nu + 1, half = row * (nv + 1);
    const pos = [], uv = [], cols = [], idx = [], c = new T.Color();
    for (let s = 0; s < 2; s++) for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv;
      let x, y, z, th;
      if (isTail) {
        const dy = v * 2 - 1;
        const fork = 1 - .32 * Math.exp(-dy * dy * 7.5);
        const len = .48 * fork;
        z = -.46 - u * len;
        const flare = (.045 + .185 * Math.pow(u, .82)) * (1 + .15 * Math.abs(dy));
        y = dy * flare;
        const splayX = .042 * Math.sin(u * Math.PI * .95) * (1 - .4 * dy * dy) + .065 * u * Math.abs(dy) * Math.sign(dy || 1) * .35;
        th = .026 * (1 - .55 * u) * Math.pow(Math.sin(v * Math.PI), .45) * Math.pow(Math.sin(Math.min(1, u * .92 + .08) * Math.PI), .45);
        x = splayX + (s ? -th : th);
      } else {
        z = mix(.06, -.28, u);
        const h = .105 * Math.pow(Math.sin(u * Math.PI), .65) * (1 + .22 * u);
        y = .125 + v * h;
        th = .018 * Math.pow(Math.sin(u * Math.PI), .5) * Math.pow(Math.sin(v * Math.PI), .5);
        x = .012 * Math.sin(u * Math.PI) * v + (s ? -th : th);
      }
      pos.push(x, y, z - pivotZ); uv.push(u, v);
      koiPaint(variant, x, y, z, c); cols.push(c.r, c.g, c.b);
    }
    for (let s = 0; s < 2; s++) for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = s * half + j * row + i, b = a + row;
      if (!s) idx.push(a, a + 1, b, a + 1, b + 1, b);
      else idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setAttribute('color', new T.Float32BufferAttribute(cols, 3));
    g.setIndex(idx); return weldDouble(g, nu, nv, false);
  }

  function koiGeos(variant) {
    return G('koi' + variant, () => {
      const eyeL = fillColor(toys.ball(.032, .85, .95, 1.05, 8).translate(-.132, .058, .41), 0x14161a);
      const eyeR = fillColor(toys.ball(.032, .85, .95, 1.05, 8).translate(.132, .058, .41), 0x14161a);
      const g0 = join([
        koiBodySeg(.56, -.02, 0, false, true, 12, 7, variant),
        koiSideFin(-1, .14, .28, .28, .24, -.02, 0, variant),
        koiSideFin(1, .14, .28, .28, .24, -.02, 0, variant),
        eyeL, eyeR,
      ], true);
      const g1 = join([
        koiBodySeg(.06, -.28, .02, true, true, 12, 6, variant),
        koiTailOrDorsal(false, .02, variant),
        koiSideFin(-1, .09, -.02, .14, .14, -.08, .02, variant),
        koiSideFin(1, .09, -.02, .14, .14, -.08, .02, variant),
      ], true);
      const g2 = koiBodySeg(-.20, -.52, -.24, true, true, 10, 6, variant);
      const g3 = koiTailOrDorsal(true, -.48, variant);
      return [g0, g1, g2, g3];
    });
  }

  function koi(i = 0) {
    const v = ((i | 0) % 5 + 5) % 5;
    const [g0, g1, g2, g3] = koiGeos(v);
    const mat = M('koiMat', () => toys.clay(0xffffff, { vertexColors: true, roughness: .36, bumpScale: .30, envMapIntensity: .85 }).clone());
    const root = new T.Group();
    const s0 = new T.Group(), s1 = new T.Group(), s2 = new T.Group(), s3 = new T.Group();
    s0.add(toys.mesh(g0, mat, 0, 0, 0, false));
    s1.position.z = .02; s1.add(toys.mesh(g1, mat, 0, 0, 0, false)); s0.add(s1);
    s2.position.z = -.26; s2.add(toys.mesh(g2, mat, 0, 0, 0, false)); s1.add(s2);
    s3.position.z = -.24; s3.add(toys.mesh(g3, mat, 0, 0, 0, false)); s2.add(s3);
    root.add(s0);

    function swim(phase, strength = 1) {
      s0.rotation.y = Math.sin(phase) * .14 * strength;
      s1.rotation.y = Math.sin(phase - 1.05) * .24 * strength;
      s2.rotation.y = Math.sin(phase - 2.10) * .34 * strength;
      s3.rotation.y = Math.sin(phase - 3.05) * .44 * strength;
    }
    root.userData = { swim };
    return root;
  }

  /* ---------- Chunky Toy Dragonfly (3 variants, 3 draw calls, ~1,560 tris, zero-alloc flap) ---------- */
  const DF_SPECS = [
    { body: 0x2e8c8d, band: 0x184c52, eye: 0x192a38, glow: 0x5ce8e0 },
    { body: 0xd84635, band: 0x452422, eye: 0x26171a, glow: 0xff8264 },
    { body: 0xe3b344, band: 0x5e421e, eye: 0x2a2016, glow: 0xffe278 },
  ];

  function wingGeo() {
    return G('dfWing', () => {
      const nu = 6, nv = 4, row = nu + 1, half = row * (nv + 1), pos = [], uv = [], idx = [];
      for (let side = 0; side < 2; side++) for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
        const p = i / nu, q = j / nv, v = q * 2 - 1;
        const w = .094 * Math.pow(Math.sin(p * Math.PI), .58) * (.64 + .50 * p);
        const th = .010 * Math.pow(Math.sin(p * Math.PI), .5) * Math.pow(Math.sin(q * Math.PI), .5);
        pos.push(p * .54, side ? -th : th, v * w); uv.push(p, q);
      }
      for (let side = 0; side < 2; side++) for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
        const a = side * half + j * row + i, b = a + row;
        if (!side) { if (i > 0) idx.push(a, b, a + 1); if (i < nu - 1) idx.push(a + 1, b, b + 1); }
        else { if (i > 0) idx.push(a, a + 1, b); if (i < nu - 1) idx.push(a + 1, b + 1, b); }
      }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
      g.setIndex(idx); return weldDouble(g, nu, nv, false);
    });
  }

  function dragonflyGeos(variant) {
    return G('df' + variant, () => {
      const sp = DF_SPECS[variant], cBody = new T.Color(sp.body), cBand = new T.Color(sp.band), cEye = new T.Color(sp.eye), cHi = new T.Color(0xedf7f8);
      /* Plump toy thorax, head and big round compound eyes merged into 1 draw call */
      const thorax = paintGeo(toys.ball(.105, .95, .86, 1.38, 12).translate(0, .09, .02), (x, y, z, nx, ny, nz, out) => {
        void x; void nx; void ny; void nz;
        out.copy(cBody).lerp(cBand, smooth(.04, .12, Math.abs(z - .02)) * .45 + (1 - smooth(.02, .14, y)) * .25);
      });
      const head = fillColor(toys.ball(.082, 1.10, .92, .92, 10).translate(0, .098, .185), sp.body);
      const makeEye = s => paintGeo(toys.ball(.074, .92, 1.02, 1.02, 12).translate(s * .064, .112, .208), (x, y, z, nx, ny, nz, out) => {
        void nx; void nz;
        const hi = smooth(.048, .012, Math.hypot(x - s * .078, y - .155, z - .252));
        out.copy(cEye).lerp(cHi, hi * .9 + smooth(.5, 1, ny) * .12);
      });
      const bodyGeo = join([thorax, head, makeEye(-1), makeEye(1)], true);

      /* Chunky 6-segment tapering tail merged into 1 draw call so it glows cleanly via userData.glow */
      const segs = [];
      for (let k = 0; k < 6; k++) {
        const u = k / 5, r = mix(.056, .028, u), z = -.12 - k * .078, y = .082 - .006 * u;
        const sg = toys.ball(r, .96, .88, 1.55, 8).translate(0, y, z);
        paintGeo(sg, (x, py, pz, nx, ny, nz, out) => {
          void x; void py; void nx; void ny; void nz;
          const stripe = smooth(.016, .036, Math.abs(pz - z));
          out.copy(cBody).lerp(cBand, stripe * .65);
        });
        segs.push(sg);
      }
      return [bodyGeo, join(segs, true)];
    });
  }

  function dragonfly(i = 0) {
    const v = ((i | 0) % 3 + 3) % 3, sp = DF_SPECS[v];
    const [bodyGeo, tailGeo] = dragonflyGeos(v);
    const bodyMat = M('dfBodyMat', () => toys.clay(0xffffff, { vertexColors: true, roughness: .38, bumpScale: .35, envMapIntensity: .9 }).clone());
    const wingMat = M('dfWingMat', () => new T.MeshPhysicalMaterial({
      color: 0xeef6f6, roughness: .14, metalness: .04, clearcoat: 1, clearcoatRoughness: .10,
      transparent: true, opacity: .62, depthWrite: false, envMapIntensity: 1.25,
    }));
    /* Unshared emissive material for the segmented tail, off by default */
    const glow = new T.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, emissive: sp.glow, emissiveIntensity: 0, roughness: .40, envMapIntensity: .75 });

    const root = new T.Group();
    root.add(toys.mesh(bodyGeo, bodyMat, 0, 0, 0, false), toys.mesh(tailGeo, glow, 0, 0, 0, false));

    /* All 4 wings in 1 InstancedMesh (rotateY = PI for left wings so scale stays positive) */
    const im = new T.InstancedMesh(wingGeo(), wingMat, 4);
    im.castShadow = false; im.receiveShadow = false; im.frustumCulled = false;
    root.add(im);

    /* [x, y, z, yaw, scaleLen, phaseOff] for right-fore, left-fore, right-hind, left-hind */
    const wSpecs = [
      [.045, .118, .055, -.16, 1.00, 0],
      [-.045, .118, .055, Math.PI + .16, 1.00, 0],
      [.045, .105, -.022, .14, .92, .72],
      [-.045, .105, -.022, Math.PI - .14, .92, .72],
    ];
    const m4 = new T.Matrix4(), q = new T.Quaternion(), eu = new T.Euler(0, 0, 0, 'YZX'), pos = new T.Vector3(), sc = new T.Vector3();
    function flap(t, rate = 0) {
      const r = Math.max(0, rate), amp = Math.min(1, r) * .44;
      for (let k = 0; k < 4; k++) {
        const w = wSpecs[k];
        const lift = r > 0 ? Math.sin(t * 28 + w[5]) * amp + .05 * Math.min(1, r) : 0;
        pos.set(w[0], w[1], w[2]);
        eu.set(0, w[3], lift); q.setFromEuler(eu);
        sc.set(w[4], 1, w[4]);
        m4.compose(pos, q, sc);
        im.setMatrixAt(k, m4);
      }
      im.instanceMatrix.needsUpdate = true;
    }
    flap(0, 0);
    root.userData = { flap, glow };
    return root;
  }

  /* ---------- Register place and pond life ---------- */
  TG.places = TG.places || {};
  TG.places.pond = { name: 'Lily pond', build: buildPond, friend: pondFriend, stone: pondStone, colors: pondColors };
  TG.pondlife = { pad, lily, koi, dragonfly };
})();
