/* Everything you could pick up if this were a real toy set: palace, pearls, foam, seaweed, shells and the axolotl. */
(function () {
  'use strict';
  const T = THREE, { WORLD } = TG, TAU = Math.PI * 2;
  const rnd = (seed => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; })(20270102);
  const mix = (a, b, k) => a + (b - a) * k;

  /* ---------- Materials ---------- */
  function grainTexture(soft) {
    const s = 256, c = document.createElement('canvas'); c.width = c.height = s; const g = c.getContext('2d'), im = g.createImageData(s, s);
    const layer = n => { const v = Array.from({ length: n * n }, rnd); return (x, y) => { const u = x / s * n, w = y / s * n, i = Math.floor(u), j = Math.floor(w), f = u - i, h = w - j, at = (a, b) => v[(b % n) * n + a % n], e = f * f * (3 - 2 * f), k = h * h * (3 - 2 * h); return mix(mix(at(i, j), at(i + 1, j), e), mix(at(i, j + 1), at(i + 1, j + 1), e), k); }; };
    const a = layer(128), b = layer(40), d = layer(9);
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) { const v = soft ? a(x, y) * .7 + b(x, y) * .3 : a(x, y) * .35 + b(x, y) * .3 + d(x, y) * .35, i = (y * s + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = v * 255; im.data[i + 3] = 255; }
    g.putImageData(im, 0, 0); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; return t;
  }
  let clayBump, feltBump; const made = {};
  const clay = (color, o = {}) => made[color + JSON.stringify(o)] ||= new T.MeshStandardMaterial({ color, roughness: .86, bumpMap: clayBump, bumpScale: 1.6, envMapIntensity: .5, ...o });
  const felt = (color, o = {}) => new T.MeshPhysicalMaterial({ color, roughness: 1, bumpMap: feltBump, bumpScale: 1.4, sheen: .8, sheenRoughness: .55, sheenColor: new T.Color(color).lerp(new T.Color(0xffffff), .55), envMapIntensity: .35, ...o });
  const brass = () => made.brass ||= new T.MeshStandardMaterial({ color: 0xe0b25c, metalness: .85, roughness: .32, envMapIntensity: 1.1 });
  const pearl = () => made.pearl ||= new T.MeshPhysicalMaterial({ color: 0xf1dfe4, roughness: .2, metalness: 0, clearcoat: 1, clearcoatRoughness: .12, iridescence: .9, iridescenceIOR: 1.4, iridescenceThicknessMinimum: 180, iridescenceThicknessMaximum: 420, sheen: .4, sheenColor: new T.Color(0xffd9ec), envMapIntensity: 1.25 });
  const mesh = (g, m, x = 0, y = 0, z = 0, cast = true) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; return o; };
  const ball = (r, sx = 1, sy = 1, sz = 1, n = 28) => new T.SphereGeometry(r, n, Math.round(n * .7)).scale(sx, sy, sz);

  /* ---------- Shapes ---------- */
  /* A wall top made of scallops, like the edge of a shell */
  function scallopWall(w, h, rise, bumps, hole) {
    const s = new T.Shape(); s.moveTo(-w / 2, 0); s.lineTo(-w / 2, h);
    const pts = []; for (let i = 0; i <= bumps; i++) { const a = Math.PI * (1 - i / bumps); pts.push([Math.cos(a) * w / 2, h + Math.sin(a) * rise]); }
    for (let i = 1; i < pts.length; i++) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], mx = (x0 + x1) / 2, my = (y0 + y1) / 2, dx = x1 - x0, dy = y1 - y0, k = .62; s.bezierCurveTo(x0 - dy * k, y0 + dx * k, x1 - dy * k, y1 + dx * k, x1, y1); void mx; void my; }
    s.lineTo(w / 2, 0); s.closePath(); if (hole) s.holes.push(archPath(hole[0], hole[1], new T.Path())); return s;
  }
  function archPath(w, h, p) { p.moveTo(-w / 2, .001); p.lineTo(-w / 2, h); p.absarc(0, h, w / 2, Math.PI, 0, true); p.lineTo(w / 2, .001); p.closePath(); return p; }
  /* small: for little pieces used many times over, like roof shingles, which don't need fine edges */
  const slab = (shape, depth, bevel = .12, small = false) => new T.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: small ? 2 : 5, curveSegments: small ? 4 : 18 }).translate(0, 0, -depth / 2);
  function archTrim(w, h, t, depth, mat) { const s = archPath(w + t * 2, h, new T.Shape()); s.holes.push(archPath(w, h, new T.Path())); return mesh(slab(s, depth, .07), mat); }
  /* A fan shell: ridged, and cupped a little */
  function fanShell(r, ribs = 9) {
    const na = ribs * 6, nr = 10, pos = [], idx = [], uv = [];
    for (let side = 0; side < 2; side++) for (let j = 0; j <= nr; j++) for (let i = 0; i <= na; i++) {
      const a = mix(-.98, .98, i / na) * 1.15, k = j / nr, rib = Math.cos(i / na * ribs * TAU) * -.5 + .5, R = r * k * (1 + .05 * rib * k) * (1 - .16 * Math.abs(a / 1.15) ** 3);
      const up = Math.sin(k * Math.PI * .5) * r * .30 * (1 - (a / 1.25) ** 2 * .6) * (1 - .55 * k * k) + rib * .045 * r * k; pos.push(Math.sin(a) * R, side ? up - .05 * r : up, -Math.cos(a) * R); uv.push(i / na, k);
    }
    const row = na + 1, half = row * (nr + 1); for (let side = 0; side < 2; side++) for (let j = 0; j < nr; j++) for (let i = 0; i < na; i++) { const a = side * half + j * row + i, b = a + row; side ? idx.push(a, a + 1, b, a + 1, b + 1, b) : idx.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  function roundStep(r, h) { const b = .14, pts = [[0, h], [r - b, h]]; for (let i = 1; i <= 6; i++) { const a = i / 6 * Math.PI / 2; pts.push([r - b + Math.sin(a) * b, h - b + Math.cos(a) * b]); } pts.push([r, 0]); return new T.LatheGeometry(pts.reverse().map(p => new T.Vector2(...p)), 64); }
  function lump(r, rough, seed, sx = 1, sy = 1, sz = 1) {
    const g = new T.SphereGeometry(r, 30, 22), p = g.attributes.position, v = new T.Vector3();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); const n = Math.sin(v.x * 3.1 + seed) * Math.cos(v.y * 2.7 + seed * 2) + .5 * Math.sin(v.z * 5.3 + seed * 3 + v.x * 2); v.multiplyScalar(r * (1 + n * rough)); p.setXYZ(i, v.x * sx, v.y * sy, v.z * sz); } g.computeVertexNormals(); return g;
  }

  function palace() {
    const g = new T.Group(), pink = clay(0xf0a9ae), rose = clay(0xe58d98), cream = clay(0xf8e4cb), blush = clay(0xf7c3bf), glowMat = new T.MeshStandardMaterial({ color: 0xfff0cf, emissive: 0xffc46b, emissiveIntensity: .7, roughness: .6 });
    g.userData.star = { x: 0, y: 1.6, z: -8.1 }; g.userData.solids = [[0, -7.4, 2.95], [-3.5, -5.9, .42], [3.5, -5.9, .42], [-8.6, -4.2, .4], [8.7, -4, .4]];
    const back = new T.Group(); back.position.z = -8.3; g.add(back);
    /* the middle arch, open to the dunes behind */
    back.add(mesh(slab(scallopWall(5.4, 2.7, 2.5, 7, [3, 2.1]), .75), pink, 0, .35, 0)); const trim = archTrim(3, 2.1, .34, 1.0, cream); trim.position.y = .35; back.add(trim);
    for (const s of [-1, 1]) { const post = mesh(roundStep(.42, .3), cream, s * 1.72, .35, .32); back.add(post); const cap = mesh(roundStep(.44, .26), cream, s * 1.72, 2.25, .2); back.add(cap); }
    const crest = mesh(fanShell(1.0), clay(0xfbe9d6), 0, 5.35, .55); crest.rotation.x = Math.PI / 2 - .12; back.add(crest);
    [[2.9, .5], [2.35, .36], [1.85, .24]].forEach(([r, h], i) => back.add(mesh(roundStep(r, .24), i % 2 ? blush : rose, 0, i * .22 - .02, .9 - i * .18)));
    /* wings, curving round the sand */
    for (const s of [-1, 1]) {
      const wing = new T.Group(); wing.position.set(s * 5.2, 0, .45); wing.rotation.y = -s * .20; back.add(wing);
      wing.add(mesh(slab(scallopWall(4.9, 1.9, 1.45, 5), .7), s < 0 ? blush : blush)); const niche = archTrim(1.7, 1.15, .26, .3, cream); niche.position.set(0, .1, .42); wing.add(niche);
      const inner = mesh(slab(archPath(1.7, 1.15, new T.Shape()), .05, .02), rose, 0, .1, .38); wing.add(inner); const sh = mesh(fanShell(.62), cream, 0, .62, .62); sh.rotation.x = Math.PI / 2 - .1; wing.add(sh);
      const end = new T.Group(); end.position.set(s * 9.6, 0, 1.9); end.rotation.y = -s * .62; back.add(end);
      end.add(mesh(slab(scallopWall(4.4, 1.15, 1.15, 5), .65), pink)); const ball2 = mesh(ball(.34), pearl(), 0, 2.72, 0); end.add(ball2);
      const low = new T.Group(); low.position.set(s * 12.2, 0, 5.2); low.rotation.y = -s * 1.12; back.add(low); low.add(mesh(slab(scallopWall(5, .55, .8, 6), .6), blush));
    }
    /* pearl garlands */
    const spots = [], hang = (a, b, sag, n) => { for (let i = 0; i <= n; i++) { const k = i / n; spots.push([mix(a[0], b[0], k), mix(a[1], b[1], k) - sag * 4 * k * (1 - k), mix(a[2], b[2], k), i % 4 === 2 ? .13 : .095]); } };
    for (const s of [-1, 1]) { hang([s * 2.75, 3.9, -7.75], [s * 5.1, 3.25, -7.2], .75, 15); hang([s * 5.1, 3.25, -7.2], [s * 7.5, 2.6, -6.75], .6, 15); hang([s * 7.6, 2.5, -6.7], [s * 9.5, 2.25, -5.85], .45, 12); }
    const beads = new T.InstancedMesh(ball(1, 1, 1, 1, 12), pearl(), spots.length), M = new T.Matrix4(); spots.forEach((p, i) => beads.setMatrixAt(i, M.makeScale(p[3], p[3], p[3]).setPosition(p[0], p[1], p[2]))); beads.castShadow = true; g.add(beads);
    /* lanterns */
    g.userData.lamps = []; for (const [x, z, k] of [[-3.5, -5.9, 1], [3.5, -5.9, 1], [-8.6, -4.2, .9], [8.7, -4.0, .9]]) {
      const l = new T.Group(); l.position.set(x, 0, z); l.scale.setScalar(k); l.add(mesh(roundStep(.40, .16), brass()), mesh(roundStep(.3, .12), brass(), 0, .16), mesh(ball(.24, 1, 1.45, 1, 18), l.userData.glow = glowMat.clone(), 0, .68, 0, false), mesh(roundStep(.3, .1), brass(), 0, 1.0), mesh(ball(.2, 1, .7, 1, 14), brass(), 0, 1.12));
      for (let i = 0; i < 5; i++) { const a = i / 5 * TAU, r = mesh(new T.CylinderGeometry(.022, .022, .8, 6), brass(), Math.cos(a) * .29, .66, Math.sin(a) * .29); l.add(r); } const ring = mesh(new T.TorusGeometry(.13, .028, 8, 20), brass(), 0, 1.36); l.add(ring); g.add(l); g.userData.lamps.push(l);
    }
    /* soft dunes seen through the arch, and coral at the sides */
    for (const [x, z, r, sy, c] of [[-5, -17, 7, .34, 0xf6d3c6], [6, -19, 8, .36, 0xf3c5c2], [0, -24, 12, .36, 0xf1bfc6], [-15, -15, 7, .4, 0xf4cbc2], [16, -15, 7, .42, 0xf2c4c4]]) g.add(mesh(ball(r, 1.3, sy, 1, 40), clay(c), x, -.3, z, false));
    /* cotton clouds, for tall screens that see the sky */
    const wool = clay(0xfff3ee, { roughness: 1, fog: false }); for (const [x, y, z, s] of [[-6.5, 9.2, -15, 1], [6.8, 11.4, -16, 1.25], [-2.5, 14.6, -18, 1.1], [5, 17.5, -19, .9], [-14, 12, -18, 1.4], [15, 8.4, -17, 1.1]]) for (const [dx, dy, r] of [[-1.3, 0, .75], [-.4, .35, 1.05], [.7, .2, .9], [1.6, -.05, .6]]) g.add(mesh(ball(r * s, 1.1, .85, .8, 24), wool, x + dx * s, y + dy * s, z, false));
    const branch = (len, r, depth, mat) => { const b = new T.Group(); b.add(mesh(new T.CapsuleGeometry(r, len, 6, 12).translate(0, len / 2, 0), mat)); if (depth) for (let i = 0; i < 3; i++) { const c = branch(len * .66, r * .74, depth - 1, mat); c.position.y = len * (.55 + .2 * i); c.rotation.set((rnd() - .5) * 1.1, i * 2.1 + rnd(), (i - 1) * .75 + (rnd() - .5) * .3); b.add(c); } return b; };
    for (const [x, z, s, c] of [[-10.6, -1.9, 1, 0xf28b82], [10.7, -1.7, 1.05, 0xf6a68c], [-11.6, .4, .8, 0xe9a0bf]]) { const b = branch(1.0, .17, 2, felt(c)); b.position.set(x, -.05, z); b.scale.setScalar(s); g.add(b); }
    for (const [x, z, r, c] of [[-11.2, -.8, .9, 0xf3dccb], [11.3, -.5, 1.0, 0xf0d6c8], [-12.2, 1.7, 1.2, 0xeed0c6], [12.3, 2.0, 1.3, 0xf3dccb], [-10.2, -3.2, .5, 0xf7e6d8], [10.3, -3.1, .45, 0xf7e6d8]]) g.add(mesh(lump(r, .06, x, 1.15, .72, 1), clay(c), x, r * .15, z));
    return g;
  }

  /* ---------- The axolotl ---------- */
  function fuzz(target, geo, color, layers = 7, len = .05) {
    for (let i = 1; i <= layers; i++) {
      const k = i / layers, m = new T.MeshStandardMaterial({ color: new T.Color(color).lerp(new T.Color(0xffffff), .06 + k * .2), roughness: 1, envMapIntensity: .3 });
      /* uHair: how far out this layer sits, how much it droops, how sparse it is. Every layer shares one shader, so the game starts faster. */
      m.onBeforeCompile = s => {
        s.uniforms.uHair = { value: new T.Vector3(len * k, len * k * k * .25, .34 + k * .36) };
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO; uniform vec3 uHair;').replace('#include <begin_vertex>', 'vec3 transformed=position+normal*uHair.x; transformed.y-=uHair.y; vO=position;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vO; uniform vec3 uHair; float h3(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
          float n3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }`)
          .replace('#include <clipping_planes_fragment>', 'if(n3(vO*46.)<uHair.z) discard;');
      };
      m.customProgramCacheKey = () => 'fuzz'; const o = new T.Mesh(geo, m); o.receiveShadow = true; target.add(o);
    }
  }
  function axolotl() {
    const root = new T.Group(), body = new T.Group(); root.add(body); const LILAC = 0xb99ae0, PINK = 0xf08cb4, BELLY = 0xe4d2f4, skin = felt(LILAC), frill = felt(PINK), dark = new T.MeshPhysicalMaterial({ color: 0x1c1420, roughness: .12, clearcoat: 1, envMapIntensity: 1.2 }), white = new T.MeshBasicMaterial({ color: 0xffffff });
    const plush = (parent, geo, x, y, z, len) => { const m = mesh(geo, skin, x, y, z); parent.add(m); fuzz(m, geo, LILAC, 6, len || .045); return m; };
    plush(body, ball(.56, 1.0, .88, 1.35), 0, .58, -.25); body.add(mesh(ball(.5, .9, .7, 1.25), felt(BELLY), 0, .46, -.12));
    const head = new T.Group(); head.position.set(0, .82, .62); body.add(head); plush(head, ball(.68, 1.18, .88, .92, 36), 0, .06, 0, .05);
    for (const s of [-1, 1]) {
      const eye = new T.Group(); eye.position.set(s * .40, .12, .555); eye.add(mesh(ball(.105, 1, 1.12, .7, 20), dark, 0, 0, 0, false), mesh(ball(.034, 1, 1, .6, 10), white, .034, .046, .066, false), mesh(ball(.016, 1, 1, .6, 8), white, -.03, -.03, .07, false)); head.add(eye); (root.userData.eyes ||= []).push(eye);
      const lid = mesh(new T.TorusGeometry(.1, .02, 8, 16, Math.PI).rotateZ(Math.PI), dark, s * .40, .15, .60, false); lid.visible = false; head.add(lid); (root.userData.lids ||= []).push(lid);
      head.add(mesh(ball(.13, 1.1, .75, .3, 16), new T.MeshStandardMaterial({ color: 0xff9dba, roughness: 1, transparent: true, opacity: .8 }), s * .58, -.10, .46, false));
      for (let i = 0; i < 3; i++) { const gill = new T.Group(); gill.position.set(s * .68, .30 - i * .21, -.10); gill.rotation.set(0, -s * .35, s * -(1.02 + i * .36)); gill.add(mesh(new T.CapsuleGeometry(.062, .46, 5, 10).translate(0, .25, 0), skin)); for (let k = 0; k < 6; k++) for (const e of [-1, 1]) gill.add(mesh(ball(.078 - k * .006, .85, 1.25, .7, 10), frill, e * .085, .13 + k * .085, 0, false)); gill.add(mesh(ball(.085, 1, 1.2, .8, 10), frill, 0, .62, 0)); head.add(gill); (root.userData.gills ||= []).push([gill, gill.rotation.z, s, i]); }
    }
    const smile = mesh(new T.TorusGeometry(.095, .016, 8, 18, Math.PI * .86).rotateZ(Math.PI * 1.07), dark, 0, -.055, .632, false); head.add(smile);
    const crown = new T.Group(); crown.position.set(0, .60, .02); crown.rotation.x = -.16; const fan = mesh(fanShell(.34, 7), brass()); fan.rotation.x = Math.PI / 2 - .1; crown.add(fan, mesh(new T.TorusGeometry(.17, .035, 8, 24).rotateX(Math.PI / 2), brass(), 0, .02, 0), mesh(ball(.05), pearl(), 0, .08, .15)); head.add(crown);
    const tail = new T.Group(); tail.position.set(0, .58, -.9); body.add(tail); const fin = new T.Shape(); fin.moveTo(.1, -.20); fin.bezierCurveTo(-.5, -.42, -1.1, -.36, -1.42, .10); fin.bezierCurveTo(-1.5, .34, -1.25, .52, -.95, .50); fin.bezierCurveTo(-.5, .52, -.1, .42, .1, .26); fin.closePath();
    tail.add(mesh(slab(fin, .05, .07).rotateY(-Math.PI / 2), frill)); const core = ball(.27, .62, .72, 2.4, 20); const tc = mesh(core, skin, 0, .03, -.48); tail.add(tc); fuzz(tc, core, LILAC, 5, .04);
    const legs = []; for (const [x, z] of [[-.46, .28], [.46, .28], [-.46, -.62], [.46, -.62]]) { const l = new T.Group(); l.position.set(x, .36, z); const lg = new T.CapsuleGeometry(.155, .16, 6, 14).translate(0, -.14, 0); l.add(mesh(lg, skin)); fuzz(l.children[0], lg, LILAC, 4, .035); for (let i = -1; i < 2; i++) l.add(mesh(ball(.062, 1, .7, 1.2, 10), felt(BELLY), i * .085, -.31, .13, false)); l.rotation.z = Math.sign(x) * .22; body.add(l); legs.push(l); }
    Object.assign(root.userData, { body, head, tail, legs, smile, hat: crown, headTop: .62, headY: .82 }); root.scale.setScalar(1.05); return root;
  }

  /* ---------- Small things ---------- */
  function puffGeometry() { const g = new T.SphereGeometry(1, 11, 8), p = g.attributes.position, v = new T.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = Math.sin(v.x * 3.1 + 1) * Math.sin(v.y * 3.3 + 2) * Math.sin(v.z * 3.2); v.multiplyScalar(1 + n * .14); p.setXYZ(i, v.x, v.y * .9, v.z); } g.computeVertexNormals(); return g; }
  /* Flat felt things that float: a five-pointed maple leaf, and a cherry blossom */
  function leaf(r, color) {
    const s = new T.Shape(), at = (a, k) => [Math.sin(a) * r * k, Math.cos(a) * r * k], tips = [[-1.95, .62], [-1, .92], [0, 1], [1, .92], [1.95, .62]];
    s.moveTo(...at(Math.PI, .3)); tips.forEach(([a, k], i) => { s.quadraticCurveTo(...at(a - .3, k * .62), ...at(a, k)); s.quadraticCurveTo(...at(a + .3, k * .62), ...(i < 4 ? at((a + tips[i + 1][0]) / 2, .42) : at(Math.PI, .3))); });
    const g = new T.Group(); g.add(mesh(slab(s, r * .05, r * .07, true).rotateX(-Math.PI / 2), felt(color), 0, r * .09, 0), mesh(new T.CapsuleGeometry(r * .045, r * .5, 4, 8).rotateX(Math.PI / 2 - .12), felt(color), 0, r * .1, r * .55)); return g;
  }
  function blossom(r, color) {
    const s = new T.Shape(); for (let i = 0; i <= 70; i++) { const a = i / 70 * TAU, k = Math.abs(Math.cos(a * 2.5)), R = r * (.42 + .56 * k ** .55 - .13 * Math.max(0, k - .93) / .07), x = Math.sin(a) * R, y = Math.cos(a) * R; i ? s.lineTo(x, y) : s.moveTo(x, y); } s.closePath();
    const g = new T.Group(); g.add(mesh(slab(s, r * .05, r * .07, true).rotateX(-Math.PI / 2), felt(color), 0, r * .09, 0), mesh(ball(r * .2, 1, .6, 1, 12), felt(0xe9b85c), 0, r * .18, 0)); return g;
  }
  /* A felt ribbon that is re-shaped every frame to follow its points */
  class Ribbon {
    constructor(links, color, wide, frilly) {
      this.n = links; this.rings = links * 3; this.side = 8; this.wide = wide; this.frilly = frilly; const v = (this.rings + 1) * this.side, idx = [], uv = [];
      for (let r = 0; r <= this.rings; r++) for (let s = 0; s < this.side; s++) { uv.push(s / this.side * .6, r / 8); if (r < this.rings) { const a = r * this.side + s, b = r * this.side + (s + 1) % this.side; idx.push(a, b, a + this.side, b, b + this.side, a + this.side); } }
      const g = this.g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(v * 3), 3).setUsage(T.DynamicDrawUsage)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
      this.mesh = new T.Mesh(g, felt(color, { side: T.DoubleSide })); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.mesh.renderOrder = 3; this.pts = Array.from({ length: links }, () => new T.Vector3()); this.curve = new T.CatmullRomCurve3(this.pts);
    }
    shape(points, t, seed) {
      points.forEach((q, i) => this.pts[i].set(q.x, q.y, q.z)); const a = this.g.attributes.position.array, c = new T.Vector3(), d = new T.Vector3(); let k = 0;
      for (let r = 0; r <= this.rings; r++) {
        const u = r / this.rings; this.curve.getPoint(u, c); this.curve.getTangent(u, d); const l = Math.hypot(d.x, d.z) || 1, nx = -d.z / l, nz = d.x / l, w = this.wide * Math.sin(Math.PI * Math.min(1, .12 + u * .9)) ** .6 * (1 + this.frilly * .28 * Math.sin(u * 26 + seed * 9));
        for (let s = 0; s < this.side; s++) { const an = s / this.side * TAU, ex = Math.cos(an), ey = Math.sin(an), wave = this.frilly * .05 * Math.sin(u * 22 + ex * 2 + t * 1.3); a[k++] = c.x + nx * ex * w; a[k++] = c.y + ey * .045 + wave * Math.abs(ex) + .05; a[k++] = c.z + nz * ex * w; }
      }
      this.g.attributes.position.needsUpdate = true; this.g.computeVertexNormals();
    }
  }
  function goldRake(teeth) { const g = new T.Group(), m = brass(), half = (teeth - 1) * .12; g.add(mesh(new T.CapsuleGeometry(.12, half * 2 + .06, 8, 16).rotateZ(Math.PI / 2), m, 0, .46, 0)); for (let i = 0; i < teeth; i++) g.add(mesh(new T.CapsuleGeometry(.072, .28, 6, 10), m, i * .24 - half, .22, 0)); const h = mesh(new T.CapsuleGeometry(.1, 1.7, 8, 14).translate(0, .95, 0), clay(0xf7c3bf), 0, .46, 0); h.rotation.x = .8; g.add(h); g.add(mesh(ball(.17, 1, 1, 1, 16), m, 0, .5, .03), mesh(ball(.2), pearl(), 0, .46 + Math.cos(.8) * 1.98, Math.sin(.8) * 1.98)); return g; }

  TG.toys = { init() { clayBump = grainTexture(false); clayBump.repeat.set(.9, .9); feltBump = grainTexture(true); feltBump.repeat.set(3, 3); }, palace, axolotl, puffGeometry, fanShell, leaf, blossom, Ribbon, goldRake, pearl, felt, clay, brass, ball, mesh, rnd, slab, archPath, archTrim, roundStep, lump, fuzz, scallopWall };
})();
