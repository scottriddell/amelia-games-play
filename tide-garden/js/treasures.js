/* Buried treasures, night jellyfish, shy crab, and small floating shapes. */
(function () {
  'use strict';
  const T = THREE, { toys } = TG, TAU = Math.PI * 2;
  const KINDS = ['starfish', 'goldshell', 'conch', 'seaglass', 'sanddollar', 'bluestar', 'pearlshell'];
  const mix = (a, b, k) => a + (b - a) * k;
  const smooth = (a, b, x) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };

  /* Shapes and materials are built on first use because toys.init() makes the bump textures later. */
  const geo = {}, mat = {};
  const G = (k, fn) => geo[k] ||= fn();
  const M = (k, fn) => mat[k] ||= fn();

  /* Merge parts into one draw call, matching index presence and attributes so mergeGeometries never fails. */
  function join(parts) {
    if (parts.length === 1) return parts[0];
    const unindexed = parts.some(g => !g.index);
    const list = parts.map(g => {
      const c = unindexed && g.index ? g.toNonIndexed() : g;
      if (!c.attributes.normal) c.computeVertexNormals();
      if (!c.attributes.uv) c.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(c.attributes.position.count * 2), 2));
      for (const k of Object.keys(c.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') c.deleteAttribute(k);
      return c;
    });
    const out = T.mergeGeometries(list, false);
    for (const g of list) g.dispose();
    for (const g of parts) if (!list.includes(g)) g.dispose();
    return out;
  }

  /* Shift every geometry in a treasure together so its lowest point rests cleanly on y = 0. */
  function ground(list) {
    let lo = Infinity;
    for (const g of list) { g.computeBoundingBox(); lo = Math.min(lo, g.boundingBox.min.y); }
    if (lo !== 0 && Number.isFinite(lo)) for (const g of list) g.translate(0, -lo, 0);
    return list;
  }

  /* Blend normals across a wrapped seam (i = 0 and i = na) and optionally pin degenerate pole normals. */
  function weldSeam(g, na, nr, topN, botN) {
    g.computeVertexNormals();
    const n = g.attributes.normal, row = na + 1;
    for (let j = 0; j <= nr; j++) {
      const a = j * row, b = a + na;
      let nx = n.getX(a) + n.getX(b), ny = n.getY(a) + n.getY(b), nz = n.getZ(a) + n.getZ(b);
      const l = Math.hypot(nx, ny, nz) || 1;
      n.setXYZ(a, nx / l, ny / l, nz / l); n.setXYZ(b, nx / l, ny / l, nz / l);
    }
    if (topN) for (let i = 0; i <= na; i++) n.setXYZ(i, topN[0], topN[1], topN[2]);
    if (botN) for (let i = 0; i <= na; i++) n.setXYZ(nr * row + i, botN[0], botN[1], botN[2]);
    n.needsUpdate = true; return g;
  }

  /* Smooth the shared outer rim where a top and bottom shell sheet meet. */
  function weldRim(g, na, nr) {
    g.computeVertexNormals();
    const n = g.attributes.normal, row = na + 1, half = row * (nr + 1);
    const pair = (i, j) => {
      const a = j * row + i, b = half + a;
      const nx = n.getX(a) + n.getX(b), ny = n.getY(a) + n.getY(b), nz = n.getZ(a) + n.getZ(b), l = Math.hypot(nx, ny, nz);
      if (l > 1e-4) { n.setXYZ(a, nx / l, ny / l, nz / l); n.setXYZ(b, nx / l, ny / l, nz / l); }
    };
    for (let i = 0; i <= na; i++) { pair(i, 0); pair(i, nr); }
    for (let j = 0; j <= nr; j++) { pair(0, j); pair(na, j); }
    n.needsUpdate = true; return g;
  }

  /* Build an indexed polar pillow/star from top pole (+y) to bottom pole (-y); theta = 0 faces +z. */
  function polarShape(na, nr, at) {
    const pos = [], uv = [], idx = [], row = na + 1;
    for (let j = 0; j <= nr; j++) for (let i = 0; i <= na; i++) {
      const p = at(i / na, j / nr);
      pos.push(p[0], p[1], p[2]); uv.push(i / na * 2, j / nr);
    }
    for (let j = 0; j < nr; j++) for (let i = 0; i < na; i++) {
      const a = j * row + i, b = a + row;
      if (j > 0) idx.push(a, b, a + 1);
      if (j < nr - 1) idx.push(a + 1, b, b + 1);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    return weldSeam(g, na, nr, [0, 1, 0], [0, -1, 0]);
  }

  /* ---------- Starfish & Blue Star ---------- */
  function starRadii(th) {
    const w = .5 + .5 * Math.cos(5 * th), arm = Math.pow(w, .85);
    return [arm, .25 + .34 * arm];
  }
  function starTopY(s, arm) {
    const c = Math.sqrt(Math.max(0, 1 - s * s));
    return c * (1 + .22 * s * s) * (.195 - .035 * s * s * (1 - .65 * arm)) - .022 * s * s * arm;
  }
  function starGeos() {
    return G('star', () => {
      const body = polarShape(70, 16, (u, v) => {
        const th = u * TAU, a = v * Math.PI, s = Math.sin(a), c = Math.cos(a), [arm, R] = starRadii(th), r = s * R;
        const y = c >= 0 ? starTopY(s, arm) : c * .095 * (.85 + .15 * arm) + .014 * Math.exp(-s * s * 10) - .022 * s * s * arm;
        return [Math.sin(th) * r, y, Math.cos(th) * r];
      });
      const dots = [], addDot = (s, th, r) => {
        const [arm, R] = starRadii(th), y = starTopY(s, arm) - r * .14;
        dots.push(toys.ball(r, 1, .65, 1, 8).translate(Math.sin(th) * s * R, y, Math.cos(th) * s * R));
      };
      addDot(0, 0, .056);
      for (let k = 0; k < 5; k++) {
        const a = k * TAU / 5;
        addDot(.25, a + TAU / 10, .031);
        for (const [s, r] of [[.28, .043], [.47, .038], [.65, .032], [.81, .025]]) addDot(s, a, r);
      }
      return ground([body, join(dots)]);
    });
  }

  /* ---------- Gold Scallop Shell ---------- */
  /* Thick watertight ribbed fan shell; hinge at -z so it stands upright as a crown on its -z edge. */
  function shellFan(na, nr, rMax, aMax, ribs, domeH, thickH, cup = false) {
    const pos = [], uv = [], idx = [], row = na + 1, half = row * (nr + 1);
    for (let side = 0; side < 2; side++) for (let j = 0; j <= nr; j++) for (let i = 0; i <= na; i++) {
      const q = i / na, p = j / nr, k = Math.sin(p * Math.PI * .5), a = mix(-aMax, aMax, q);
      const rib = .5 - .5 * Math.cos(q * ribs * TAU), sideE = Math.pow(Math.sin(q * Math.PI), .35);
      const R = rMax * k * (1 - .14 * Math.abs(a / aMax) ** 2.3) * (1 + .05 * rib * k);
      const dome = (cup ? -domeH : domeH) * Math.sin(k * Math.PI) * (1 - .38 * (a / aMax) ** 2);
      const ripple = (cup ? .018 : .024) * rib * k * sideE + (cup ? 0 : .007 * Math.sin(k * 3 * TAU) * Math.sin(k * Math.PI));
      const midY = dome + ripple, th = thickH * Math.pow(Math.sin(p * Math.PI), .55) * sideE;
      const y = side ? midY - th * (cup ? .95 + .35 * rib : .46 - .08 * rib) : midY + th * (cup ? .62 : .68 + .32 * rib);
      pos.push(Math.sin(a) * R, y, Math.cos(a) * R); uv.push(q * 1.4, k * 1.4);
    }
    for (let side = 0; side < 2; side++) for (let j = 0; j < nr; j++) for (let i = 0; i < na; i++) {
      const a = side * half + j * row + i, b = a + row;
      if (!side) { if (j > 0) idx.push(a, b, a + 1); idx.push(a + 1, b, b + 1); }
      else { if (j > 0) idx.push(a, a + 1, b); idx.push(a + 1, b + 1, b); }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    return weldRim(g, na, nr);
  }
  function goldShellGeo() {
    return G('goldshell', () => {
      const fan = shellFan(54, 12, .89, .88, 9, .145, .115, false).translate(0, 0, -.44);
      const umbo = toys.ball(.125, 1.15, .74, 1.08, 14).translate(0, .088, -.41);
      const earL = toys.ball(.135, 1.25, .52, .72, 12).rotateY(.22).translate(-.20, .068, -.38);
      const earR = toys.ball(.135, 1.25, .52, .72, 12).rotateY(-.22).translate(.20, .068, -.38);
      return ground([join([fan, umbo, earL, earR])])[0];
    });
  }

  /* ---------- Conch Shell ---------- */
  function conchGeos() {
    return G('conch', () => {
      /* Solid tapered core running from anterior base (-z) to spiral apex (+z). */
      const spinePts = [
        [0, -.52], [.042, -.51], [.078, -.46], [.120, -.36], [.175, -.22], [.205, -.06],
        [.198, .08], [.168, .18], [.140, .28], [.102, .38], [.065, .46], [.030, .52], [0, .54]
      ].map(p => new T.Vector2(p[0], p[1]));
      const spindle = new T.LatheGeometry(spinePts, 24).rotateX(Math.PI / 2);

      /* Coiled outer whorl tube wrapping 3.1 turns from apex (+z) down to body whorl, opening upward. */
      const nu = 56, nv = 16, pos = [], uv = [], idx = [], row = nv + 1;
      for (let i = 0; i <= nu; i++) {
        const u = i / nu, th = (u * 3.10 - .02) * TAU, z = .51 - .61 * Math.pow(u, 1.25);
        const rh = .02 + .155 * Math.pow(u, 1.2), cap = Math.sin(Math.min(1, u * 14) * Math.PI * .5) * Math.sin(Math.min(1, (1 - u) * 14) * Math.PI * .5);
        const rt = (.028 + .165 * Math.pow(u, 1.15)) * cap, cx = Math.cos(th), sy = Math.sin(th);
        for (let j = 0; j <= nv; j++) {
          const v = j / nv * TAU, rr = rt * (1 + .05 * Math.cos(3 * v)), cv = Math.cos(v) * rr, sv = Math.sin(v) * rr * 1.22;
          pos.push((rh + cv) * cx, (rh + cv) * sy, z + sv); uv.push(u * 4, j / nv);
        }
      }
      for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
        const a = i * row + j, b = a + row;
        if (i > 0) idx.push(a, b, a + 1);
        if (i < nu - 1) idx.push(a + 1, b, b + 1);
      }
      const spiral = new T.BufferGeometry();
      spiral.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      spiral.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
      spiral.setIndex(idx);
      weldSeam(spiral, nv, nu);

      /* Rounded shoulder knobs along the spiral crown, like a chunky clay queen conch. */
      const creamParts = [spindle, spiral];
      for (let k = 0; k < 8; k++) {
        const u = .52 + k / 7 * .42, th = (u * 3.10 - .02) * TAU, z = .51 - .61 * Math.pow(u, 1.25) + .05 * u;
        const r = .02 + .155 * Math.pow(u, 1.2) + (.028 + .165 * Math.pow(u, 1.15)) * .82, kr = .034 + .034 * u;
        creamParts.push(toys.ball(kr, 1.1, .95, .95, 8).translate(Math.cos(th) * r, Math.sin(th) * r, z));
      }

      /* Flared glossy rosy-pink lip wing curling upward on the +x side, cleanly above the cream core. */
      const lna = 22, lnr = 10, lpos = [], luv = [], lidx = [], lrow = lna + 1, lhalf = lrow * (lnr + 1);
      for (let side = 0; side < 2; side++) for (let j = 0; j <= lnr; j++) for (let i = 0; i <= lna; i++) {
        const q = i / lna, p = j / lnr, k = Math.sin(p * Math.PI * .5), sq = Math.sin(q * Math.PI);
        /* starts inside the body and rolls outwards, so it reads as the shell's mouth rather than something resting on top */
        const flare = Math.pow(sq, .65) * (.36 + .12 * Math.sin(q * Math.PI * .85));
        const x = .0 + k * flare, z = mix(-.46, .16, q) + .03 * k * sq;
        const midY = .09 + .13 * Math.sin(k * Math.PI * .8) * Math.sqrt(sq) - .12 * k * k;
        const th = .048 * Math.pow(Math.sin(p * Math.PI), .5) * Math.pow(sq, .4);
        lpos.push(x, side ? midY - th : midY + th, z); luv.push(q, k);
      }
      for (let side = 0; side < 2; side++) for (let j = 0; j < lnr; j++) for (let i = 0; i < lna; i++) {
        const a = side * lhalf + j * lrow + i, b = a + lrow;
        side ? lidx.push(a, b, a + 1, a + 1, b, b + 1) : lidx.push(a, a + 1, b, a + 1, b + 1, b);
      }
      const lip = new T.BufferGeometry();
      lip.setAttribute('position', new T.Float32BufferAttribute(lpos, 3));
      lip.setAttribute('uv', new T.Float32BufferAttribute(luv, 2));
      lip.setIndex(lidx);
      weldRim(lip, lna, lnr);
      const throat = toys.ball(.15, .95, .72, 1.65, 14).translate(.15, .15, -.12);

      const cream = join(creamParts).translate(-.06, 0, 0), pink = join([lip, throat]).translate(-.06, 0, 0);
      return ground([cream, pink]);
    });
  }

  /* ---------- Sea Glass Trio ---------- */
  function pebble(rx, ry, rz, tri, seed) {
    const g = new T.SphereGeometry(1, 24, 16), p = g.attributes.position, v = new T.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const a = Math.atan2(v.z, v.x), k = 1 + tri * Math.cos(3 * a + seed) + .06 * Math.sin(2 * a - seed);
      const flatY = v.y * (1.14 - .14 * v.y * v.y), wave = .028 * Math.sin(v.x * 3.1 + seed) * Math.cos(v.z * 2.9 - seed);
      p.setXYZ(i, v.x * rx * k, (flatY + wave) * ry, v.z * rz * k);
    }
    g.computeVertexNormals(); return g;
  }
  function seaGlassGeos() {
    return G('seaglass', () => {
      const a = pebble(.34, .155, .27, .08, 1.1).rotateZ(.04).rotateY(.42).translate(-.18, 0, -.16);
      const b = pebble(.29, .145, .25, .11, 2.7).rotateZ(-.05).rotateY(-.75).translate(.25, 0, -.01);
      const c = pebble(.24, .135, .21, .09, 4.3).rotateX(.04).rotateY(1.15).translate(-.08, 0, .25);
      /* Ground each pebble individually so none hovers even with its slight tilt. */
      ground([a]); ground([b]); ground([c]);
      return [a, b, c];
    });
  }

  /* ---------- Sand Dollar ---------- */
  function dollarBase(s) { return .185 * Math.sqrt(Math.max(0, 1 - s * s)) * (1 + .35 * s * s); }
  function dollarRadius(th) { return .56 * (1 + .018 * Math.cos(5 * th)); }
  function dollarDelta(th) { const step = TAU / 5, d = ((th % step) + step) % step; return d > step * .5 ? step - d : d; }
  function sandDollarGeos() {
    return G('sanddollar', () => {
      const disc = polarShape(75, 16, (u, v) => {
        const th = u * TAU, a = v * Math.PI, s = Math.sin(a), c = Math.cos(a), R = dollarRadius(th), d = dollarDelta(th);
        let y;
        if (c >= 0) {
          const pu = (s - .13) / .60, pw = pu > 0 && pu < 1 ? .23 * Math.sin(pu * Math.PI) : 0;
          const petal = pw > 0 ? smooth(1, .28, d / pw) * smooth(0, .14, pu) * smooth(1, .84, pu) : 0;
          const cen = smooth(.12, .04, s);
          const ku = (s - .76) / .14, key = ku > 0 && ku < 1 ? smooth(.075, .025, d) * smooth(0, .25, ku) * smooth(1, .75, ku) : 0;
          y = dollarBase(s) - .046 * petal - .024 * cen - .028 * key;
        } else {
          const groove = smooth(.09, .02, d) * smooth(.08, .22, s) * smooth(.92, .72, s);
          y = c * .085 * (1 + .30 * s * s) + .012 * groove;
        }
        return [Math.sin(th) * s * R, y, Math.cos(th) * s * R];
      });
      /* Warm tinted biscuit-clay inlay nestled below the cream rim so the 5-petal flower reads at 50px. */
      const inlayParts = [toys.ball(.044, 1, .45, 1, 10).translate(0, dollarBase(0) - .016, 0)];
      for (let k = 0; k < 5; k++) {
        const th0 = k * TAU / 5, pg = new T.SphereGeometry(1, 12, 8), p = pg.attributes.position, v = new T.Vector3();
        for (let i = 0; i < p.count; i++) {
          v.fromBufferAttribute(p, i);
          const pu = .5 + .5 * v.z, s = .17 + .52 * pu, dth = v.x * .155 * (.65 + .35 * Math.sin(pu * Math.PI)), th = th0 + dth, r = s * dollarRadius(th);
          p.setXYZ(i, Math.sin(th) * r, dollarBase(s) - .032 + v.y * .016, Math.cos(th) * r);
        }
        pg.computeVertexNormals(); inlayParts.push(pg);
        const kg = new T.SphereGeometry(1, 8, 6), kp = kg.attributes.position;
        for (let i = 0; i < kp.count; i++) {
          v.fromBufferAttribute(kp, i);
          const s = .83 + .05 * v.z, th = th0 + v.x * .036, r = s * dollarRadius(th);
          kp.setXYZ(i, Math.sin(th) * r, dollarBase(s) - .026 + v.y * .012, Math.cos(th) * r);
        }
        kg.computeVertexNormals(); inlayParts.push(kg);
      }
      return ground([disc, join(inlayParts)]);
    });
  }

  /* ---------- Open Pearl Oyster ---------- */
  function nacreLining() {
    const na = 24, nr = 6, pos = [], uv = [], idx = [], row = na + 1;
    for (let j = 0; j <= nr; j++) for (let i = 0; i <= na; i++) {
      const uA = i / na, uK = j / nr, p = mix(.16, .74, uK), k = Math.sin(p * Math.PI * .5), q = mix(.12, .88, uA);
      const a = mix(-.88, .88, q), rib = .5 - .5 * Math.cos(q * 7 * TAU), sideE = Math.pow(Math.sin(q * Math.PI), .35);
      const R = .82 * k * (1 - .14 * Math.abs(a / .88) ** 2.3) * (1 + .05 * rib * k);
      const midY = -.145 * Math.sin(k * Math.PI) * (1 - .38 * (a / .88) ** 2) + .018 * rib * k * sideE;
      const th = .068 * Math.pow(Math.sin(p * Math.PI), .55) * sideE, env = Math.sin(uK * Math.PI) * Math.sin(uA * Math.PI);
      const y = midY + th * .62 - .008 + .026 * Math.pow(env, .45);
      pos.push(Math.sin(a) * R, y, Math.cos(a) * R); uv.push(uA, uK);
    }
    for (let j = 0; j < nr; j++) for (let i = 0; i < na; i++) {
      const a = j * row + i, b = a + row;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  function pearlShellGeos() {
    return G('pearlshell', () => {
      const lowV = shellFan(36, 10, .82, .88, 7, .145, .068, true).translate(0, 0, -.42);
      const upV = shellFan(36, 10, .82, .88, 7, .145, .068, true).rotateZ(Math.PI).rotateX(-1.08).translate(0, .03, -.42);
      const hinge = toys.ball(.105, 1.45, .85, .95, 12).translate(0, .01, -.42);
      const lowN = nacreLining().translate(0, 0, -.42);
      const upN = nacreLining().rotateZ(Math.PI).rotateX(-1.08).translate(0, .03, -.42);
      const pearl = toys.ball(.235, 1, .96, 1, 24).translate(0, .130, 0);
      return ground([join([lowV, upV, hinge]), join([lowN, upN]), pearl]);
    });
  }

  /* ---------- Materials for Treasures ---------- */
  function seaGlassMat(key, color, emissive, sheen) {
    return M(key, () => new T.MeshPhysicalMaterial({
      color, roughness: .42, metalness: 0, bumpMap: toys.clay(0xf8e4cb).bumpMap, bumpScale: .35,
      sheen: .95, sheenRoughness: .35, sheenColor: new T.Color(sheen),
      clearcoat: .25, clearcoatRoughness: .55, emissive, emissiveIntensity: .22, envMapIntensity: .95
    }));
  }

  function make(kind) {
    const g = new T.Group(), add = (shape, material) => g.add(toys.mesh(shape, material));
    if (kind === 'starfish' || kind === 'bluestar') {
      const [body, dots] = starGeos();
      if (kind === 'bluestar') {
        add(body, M('blueFelt', () => toys.felt(0x4b6ab6)));
        add(dots, M('brass', () => toys.brass()));
      } else {
        add(body, M('coralFelt', () => toys.felt(0xea6d60)));
        add(dots, M('creamDot', () => toys.clay(0xfdf0d8, { roughness: .78 })));
      }
    } else if (kind === 'goldshell') {
      add(goldShellGeo(), M('brass', () => toys.brass()));
    } else if (kind === 'conch') {
      const [cream, pink] = conchGeos();
      add(cream, M('conchCream', () => toys.clay(0xfbf0de, { roughness: .62, envMapIntensity: .75 })));
      add(pink, M('conchPink', () => toys.clay(0xf7b3ac, { roughness: .32, envMapIntensity: .95 })));
    } else if (kind === 'seaglass') {
      const [a, b, c] = seaGlassGeos();
      add(a, seaGlassMat('sgAqua', 0x52d6cb, 0x2fb8b0, 0xd8fffb));
      add(b, seaGlassMat('sgGreen', 0x63c98d, 0x38a66a, 0xd8ffe6));
      add(c, seaGlassMat('sgBlue', 0x87c2f5, 0x5094dc, 0xe2f2ff));
    } else if (kind === 'sanddollar') {
      const [disc, inlay] = sandDollarGeos();
      add(disc, M('dollarCream', () => toys.clay(0xfaf0df, { roughness: .78, envMapIntensity: .6 })));
      add(inlay, M('dollarInlay', () => toys.clay(0xc79e82, { roughness: .92, envMapIntensity: .35 })));
    } else if (kind === 'pearlshell') {
      const [outer, inner, pearl] = pearlShellGeos();
      add(outer, M('oysterOuter', () => toys.clay(0xdba0b6, { roughness: .72, envMapIntensity: .65 })));
      add(inner, M('oysterInner', () => toys.clay(0xfff0ea, { roughness: .30, envMapIntensity: 1.0 })));
      add(pearl, M('pearl', () => toys.pearl()));
    } else {
      return make('starfish');
    }
    return g;
  }

  /* ---------- Night Visitor: Moon Jellyfish ---------- */
  function jellyTentacle(x0, z0, len, swayX, swayZ, phase) {
    const nu = 12, nv = 8, pos = [], uv = [], idx = [], row = nv + 1;
    for (let i = 0; i <= nu; i++) {
      const u = i / nu, cy = mix(.16, -len, u);
      const cx = x0 + swayX * Math.sin(u * Math.PI * 1.35 + phase) * u, cz = z0 + swayZ * Math.sin(u * Math.PI * 1.2 + phase + 1.1) * u;
      const r = u === 0 ? 0 : u < .85 ? mix(.044, .030, u / .85) : .030 * Math.cos(((u - .85) / .15) * Math.PI * .5);
      for (let j = 0; j <= nv; j++) {
        const th = j / nv * TAU;
        pos.push(cx + Math.sin(th) * r, cy, cz + Math.cos(th) * r); uv.push(j / nv, u);
      }
    }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const a = i * row + j, b = a + row;
      if (i > 0) idx.push(a, b, a + 1);
      if (i < nu - 1) idx.push(a + 1, b, b + 1);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    return weldSeam(g, nv, nu, [0, 1, 0], [0, -1, 0]);
  }
  function jellyGeos() {
    return G('jelly', () => {
      /* Closed thick bell profile (CCW in r,y): inner vault -> ruffled skirt rim -> smooth outer dome. */
      const prof = [
        [0, .16, 0], [.11, .155, 0], [.22, .13, 0], [.31, .08, .05], [.37, .01, .25],
        [.405, -.04, .70], [.432, -.055, 1.0], [.450, -.032, .95], [.448, .005, .65]
      ];
      for (let k = 1; k <= 10; k++) {
        const t = k / 10, a = t * Math.PI * .5, fw = Math.max(0, 1 - t * 3.5) ** 2 * .65;
        prof.push([.448 * Math.cos(a) * (1 + .05 * Math.sin(2 * a)), .005 + .275 * Math.sin(a) * (1 + .12 * Math.cos(a) ** 2), fw]);
      }
      const na = 56, nr = prof.length - 1, pos = [], uv = [], idx = [], row = na + 1;
      for (let j = 0; j <= nr; j++) {
        const [r0, y0, fw] = prof[j];
        for (let i = 0; i <= na; i++) {
          const th = i / na * TAU, r = r0 + .022 * fw * Math.sin(th * 12), y = y0 + .020 * fw * Math.cos(th * 12);
          pos.push(Math.sin(th) * r, y, Math.cos(th) * r); uv.push(i / na, j / nr);
        }
      }
      for (let j = 0; j < nr; j++) for (let i = 0; i < na; i++) {
        const a = j * row + i, b = a + row;
        if (j > 0) idx.push(a, a + 1, b);
        if (j < nr - 1) idx.push(a + 1, b + 1, b);
      }
      const bell = new T.BufferGeometry();
      bell.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      bell.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
      bell.setIndex(idx);
      weldSeam(bell, na, nr, [0, -1, 0], [0, 1, 0]);

      /* Four-petal clover markings hugging the top dome of a moon jellyfish. */
      const petals = [];
      for (let k = 0; k < 4; k++) {
        const a = (k + .5) * Math.PI * .5;
        const p = new T.TorusGeometry(.068, .020, 8, 16).rotateX(Math.PI / 2).scale(1, .48, 1).rotateX(.18).translate(0, .265, .135).rotateY(a);
        petals.push(p);
      }
      /* Six short chunky undulating tentacles anchored inside the bell ceiling. */
      const tents = [];
      for (let k = 0; k < 6; k++) {
        const a = k * TAU / 6 + .25, rad = k % 2 ? .20 : .14, len = k % 2 ? .32 : .28;
        tents.push(jellyTentacle(Math.sin(a) * rad, Math.cos(a) * rad, len, .038, .032, k * 1.1));
      }
      return [bell, join(petals), join(tents)];
    });
  }
  function jelly() {
    const [bellGeo, petalGeo, tentGeo] = jellyGeos();
    /* Each jelly gets its own emissive materials so it can brighten on its own. */
    const bellMat = new T.MeshPhysicalMaterial({
      color: 0xaef6ff, emissive: 0x45e0ff, emissiveIntensity: .72, roughness: .25, metalness: 0,
      clearcoat: .85, clearcoatRoughness: .18, sheen: .9, sheenColor: new T.Color(0xe2c8ff), iridescence: .7, envMapIntensity: .9
    });
    const petalMat = new T.MeshPhysicalMaterial({
      color: 0xe6ccff, emissive: 0xb678ff, emissiveIntensity: .95, roughness: .28, metalness: 0,
      clearcoat: .6, clearcoatRoughness: .22, envMapIntensity: .8
    });
    const tentMat = new T.MeshPhysicalMaterial({
      color: 0xc9b4ff, emissive: 0x8d6bff, emissiveIntensity: .78, roughness: .35, metalness: 0,
      sheen: .85, sheenColor: new T.Color(0x7ef6ff), envMapIntensity: .75
    });
    const root = new T.Group(), bell = new T.Group(), tents = new T.Group();
    bell.add(toys.mesh(bellGeo, bellMat, 0, 0, 0, false), toys.mesh(petalGeo, petalMat, 0, 0, 0, false));
    tents.add(toys.mesh(tentGeo, tentMat, 0, 0, 0, false));
    root.add(bell, tents);
    const pulse = k => {
      const s = k * 2 - 1;
      bell.scale.set(1 - s * .13, 1 + s * .16, 1 - s * .13);
      bell.position.y = s * .025;
      tents.scale.set(1 - s * .16, 1 + s * .18, 1 - s * .16);
      tents.position.y = -s * .02;
    };
    root.userData = { glow: [bellMat, petalMat, tentMat], pulse };
    return root;
  }

  /* ---------- Night Visitor: Shy Felt Crab ---------- */
  function crabGeos() {
    return G('crab', () => {
      const body = new T.SphereGeometry(1, 20, 14), bp = body.attributes.position, v = new T.Vector3();
      for (let i = 0; i < bp.count; i++) {
        v.fromBufferAttribute(bp, i);
        const w = 1 + .08 * v.z, y = v.y < 0 ? v.y * .78 : v.y;
        bp.setXYZ(i, v.x * .235 * w, y * .140, v.z * .195);
      }
      body.computeVertexNormals();
      const belly = toys.ball(.18, 1.05, .50, .92, 14);
      const blush = join([
        toys.ball(.034, 1.15, .75, .45, 10).rotateY(-.55).translate(-.115, .175, .178),
        toys.ball(.034, 1.15, .75, .45, 10).rotateY(.55).translate(.115, .175, .178)
      ]);
      const smile = new T.TorusGeometry(.032, .007, 6, 12, Math.PI * .82).rotateZ(Math.PI * 1.09);

      /* One stubby curved leg pointing +x from root (0,0,0) down to y = -0.117; mirror cleanly by rotateY(PI). */
      const thigh = new T.CapsuleGeometry(.032, .075, 4, 10).rotateZ(-Math.PI / 2 + .14).translate(.042, .006, 0);
      const shin = new T.CapsuleGeometry(.028, .095, 4, 10).rotateZ(.413).translate(.110, -.045, 0);
      const legR = join([thigh, shin]), legL = legR.clone().rotateY(Math.PI);

      /* Rounded mitten claws, built per side so normals never invert. */
      const makeClaw = s => join([
        new T.CapsuleGeometry(.031, .085, 4, 10).rotateX(Math.PI / 2 - .16).rotateY(s * .56).translate(s * .028, .008, .042),
        toys.ball(.072, .90, .78, 1.25, 14).rotateZ(s * .18).rotateY(-s * .42).translate(s * .072, .038, .145),
        toys.ball(.038, .85, .75, 1.25, 10).rotateY(-s * .15).translate(s * .018, .048, .148)
      ]);
      const makeStalk = s => join([
        new T.CapsuleGeometry(.025, .055, 4, 10).rotateZ(-s * .14).translate(s * .008, .042, .004),
        toys.ball(.064, 1, 1.02, .88, 14).translate(s * .014, .092, .005)
      ]);
      const pupil = toys.ball(.052, 1, 1.04, .68, 14);
      const shine = join([
        toys.ball(.016, 1, 1, .55, 8).translate(.016, .018, .031),
        toys.ball(.008, 1, 1, .55, 8).translate(-.014, -.016, .032)
      ]);
      return { body, belly, blush, smile, legL, legR, clawL: makeClaw(-1), clawR: makeClaw(1), stalkL: makeStalk(-1), stalkR: makeStalk(1), pupil, shine };
    });
  }
  function crab() {
    const g = crabGeos(), COL = 0xee7460;
    const skin = M('crabFelt', () => toys.felt(COL));
    const cream = M('crabBelly', () => toys.felt(0xfce0cc));
    const rosy = M('crabBlush', () => toys.felt(0xff8fa8));
    const dark = M('dark', () => new T.MeshPhysicalMaterial({ color: 0x1c1420, roughness: .12, clearcoat: 1, envMapIntensity: 1.2 }));
    const white = M('white', () => new T.MeshBasicMaterial({ color: 0xffffff }));

    const root = new T.Group(), shell = toys.mesh(g.body, skin, 0, .185, 0);
    toys.fuzz(shell, g.body, COL, 3, .022);
    root.add(shell, toys.mesh(g.belly, cream, 0, .135, .02), toys.mesh(g.blush, rosy, 0, 0, 0, false), toys.mesh(g.smile, dark, 0, .192, .200, false));

    const legs = [], claws = [], eyes = [];
    const legPos = [[.165, .075, .30], [.180, -.005, 0], [.160, -.085, -.32]];
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const [x, z, ry] = legPos[i], leg = new T.Group();
        leg.position.set(s * x, .117, z); leg.rotation.y = -s * ry;
        leg.add(toys.mesh(s < 0 ? g.legL : g.legR, skin));
        root.add(leg); legs.push(leg);
      }
      const claw = new T.Group();
      claw.position.set(s * .145, .145, .135);
      claw.add(toys.mesh(s < 0 ? g.clawL : g.clawR, skin));
      root.add(claw); claws.push(claw);

      const eye = new T.Group();
      eye.position.set(s * .092, .270, .115);
      eye.add(
        toys.mesh(s < 0 ? g.stalkL : g.stalkR, skin),
        toys.mesh(g.pupil, dark, s * .014, .094, .036, false),
        toys.mesh(g.shine, white, s * .014, .094, .036, false)
      );
      root.add(eye); eyes.push(eye);
    }
    root.userData = { legs, claws, eyes };
    return root;
  }

  /* ---------- Small Floating Shapes (facing +z, centred, ~1 across) ---------- */
  /* Closed front-to-back pillow from a CW 2D outline (t = 0 at +y, moving toward +x). */
  function pillow(na, nr, ring, outline) {
    const pos = [], uv = [], idx = [], row = na + 1;
    for (let j = 0; j <= nr; j++) {
      const [s, z] = ring(j / nr);
      for (let i = 0; i <= na; i++) {
        const [ox, oy] = outline(i / na * TAU);
        pos.push(ox * s, oy * s, z); uv.push(i / na, j / nr);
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
    g.setIndex(idx);
    return weldSeam(g, na, nr, [0, 0, 1], [0, 0, -1]);
  }
  function heartGeometry() {
    return G('heart', () => pillow(36, 8, v => {
      const a = v * Math.PI, s = Math.sin(a), c = Math.cos(a);
      return [s, .24 * c * (1 + .18 * s * s)];
    }, t => {
      const hx = 16 * Math.sin(t) ** 3;
      const hy = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
      return [hx / 31, (hy + 2.5) / 30];
    }));
  }
  function sparkGeometry() {
    const rings = [[0, .22], [1, .085], [1, -.085], [0, -.22]];
    return G('spark', () => pillow(24, 3, v => rings[Math.round(v * 3)], t => {
      const r = .21 + .29 * Math.pow(.5 + .5 * Math.cos(4 * t), 1.15);
      return [Math.sin(t) * r, Math.cos(t) * r];
    }));
  }

  TG.treasures = { KINDS, make, jelly, crab, heartGeometry, sparkGeometry };
})();
