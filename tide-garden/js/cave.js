/* How the glowworm cave looks: folded limestone, rocks along the shore, glowworms that light the stone
   around them, silk threads, still water that mirrors it all, chiming stalactites and a little clay boat.
   What happens in the cave is in js/glow.js. Colours here are linear, for the game's soft-glow finish (js/view.js). */
(function () {
  'use strict';
  const T = THREE, { GLOW } = TG, { CAVE, roofY } = GLOW, TAU = Math.PI * 2;
  const MAX_RINGS = 14, MAX_DRIPS = 6, SAG = 4, MAX_LINE = 64 * SAG * 2, NEAR = 8;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k, C = h => new T.Color(h);
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

  /* The colours js/view.js should use in here. It is always night in a cave, so all three are the same. */
  const LIGHT = { sun: 0xb4b2ff, power: 2.1, dir: [-9, 4.6, 6.5], sky: 0x8c98f2, floor: 0x5f70cc, fill: 1.5, env: .1, back: 0x141a46, night: 1, lamp: 0, expo: 1.1 };

  /* How the water leans at a spot. The surface and every reflection share this, so they bend together. */
  const RIPPLE = `
    uniform float uTime, uCalm; uniform vec4 uRings[${MAX_RINGS}]; uniform int uRingCount;
    vec2 lean(vec2 p, out float crest) {
      float swell = mix(1., .35, uCalm); crest = 0.;
      vec2 g = vec2(.75, .66) * cos(dot(p, vec2(.55, .48)) + uTime * .52) * .009 * swell + vec2(-.52, .85) * cos(dot(p, vec2(-.46, .72)) - uTime * .41) * .007 * swell;
      for (int i = 0; i < ${MAX_RINGS}; i++) {
        if (i >= uRingCount) break;
        vec4 r = uRings[i]; vec2 d = p - r.xy; float far = length(d) + .0001, off = far - r.z, wide = .42 + r.z * .065;
        float env = exp(-off * off / (wide * wide)) * r.w, wave = cos(off * 5.2) * env;
        g += d / far * (wave * .14 - off / (wide * wide) * sin(off * 5.2) * env * .06); crest += max(0., wave * .5 + .5) * env;
      }
      return g;
    }
    /* Where the eye sees a mirrored point on the water */
    vec3 onWater(vec3 m) { return mix(cameraPosition, m, cameraPosition.y / max(.01, cameraPosition.y - m.y)); }`;
  const WORM_COLOR = `
    vec3 wormColor(float hue, float light) {
      vec3 c = hue < .5 ? mix(vec3(.14, .52, 1.), vec3(.05, .80, .78), hue * 2.) : mix(vec3(.05, .80, .78), vec3(.22, .92, .60), hue * 2. - 1.);
      return mix(c, vec3(.75, .97, 1.), smoothstep(.65, 1., light) * .4);
    }`;

  /* ---------- Stone ---------- */
  const LOW = C(0x575a9e), MID = C(0x686bb4), HIGH = C(0x484c94), PALE = C(0xa3a0d6), tone = new T.Color();
  /* Paint a shape: paler bands like old waterlines, darker up high */
  function paint(geo, lift = 0) {
    const p = geo.attributes.position, col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), h = clamp(y / CAVE.height, 0, 1);
      if (h < .4) tone.copy(LOW).lerp(MID, h / .4); else tone.copy(MID).lerp(HIGH, (h - .4) / .6);
      const band = Math.pow(.5 + .5 * Math.sin(y * 4.6 + Math.sin(x * .7) * 1.1 + Math.sin(z * .6) * 1.1), 3), patch = .5 + .5 * Math.sin(x * .83 + z * .52) * Math.cos(z * .71 - x * .31);
      tone.lerp(PALE, clamp(band * .34 * (1 - h) + patch * .12 + lift, 0, 1)); tone.multiplyScalar(.84 + .22 * Math.sin(x * 1.7 + y * 2.3) * Math.sin(z * 1.9 - y));
      /* dark creases where the folds meet */
      const c1 = Math.abs(Math.sin(x * .9 + Math.sin(z * .8 + y) * 1.3)), c2 = Math.abs(Math.sin(z * 1.1 + Math.sin(x * .7 - y * 1.3) * 1.5)); tone.multiplyScalar(.56 + .44 * smooth(0, .5, Math.min(c1, c2 * 1.2)));
      tone.toArray(col, i * 3);
    }
    geo.setAttribute('color', new T.BufferAttribute(col, 3)); return geo;
  }
  function vault() {
    const around = 168, up = 62, pos = [], uv = [], idx = [];
    for (let j = 0; j <= up; j++) for (let i = 0; i <= around; i++) {
      const f = j / up, a = i / around * TAU, rad = .00001 + .99999 * (1 - Math.pow(1 - f, 2.1)), x = Math.cos(a) * rad * CAVE.rx, z = CAVE.zc + Math.sin(a) * rad * CAVE.rz, y = j === up ? -.03 : roofY(x, z);
      /* hollows and ledges in the lower walls. They only go outwards, so no glowworm ends up inside the rock. */
      const low = 1 - smooth(2.2, 4.4, y), hollow = .5 + .5 * Math.sin(a * 9 + 1.6 * Math.sin(y * .9 + a * 2)), small = .5 + .5 * Math.sin(a * 23 + y * 1.7), ledge = Math.pow(.5 + .5 * Math.sin(y * 4.2 + Math.sin(a * 5) * 1.2), 2), k = 1 + low * (.075 * hollow + .022 * small + .03 * ledge);
      pos.push(x * k, y, CAVE.zc + (z - CAVE.zc) * k); uv.push(x * .42 + y * .25, z * .42 + y * .38);
    }
    const row = around + 1; for (let j = 0; j < up; j++) for (let i = 0; i < around; i++) { const a = j * row + i, b = a + row; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    /* close the seam where the first and last columns meet */
    const n = g.attributes.normal; for (let j = 0; j <= up; j++) { const a = j * row, b = a + around, x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), l = Math.hypot(x, y, z) || 1; n.setXYZ(a, x / l, y / l, z / l); n.setXYZ(b, x / l, y / l, z / l); }
    return paint(g);
  }
  function rock(x, y, z, r, flat, seed) {
    const g = new T.SphereGeometry(r, 16, 11), p = g.attributes.position, v = new T.Vector3();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); const n = Math.sin(v.x * 3.1 + seed) * Math.cos(v.y * 2.7 + seed * 2) + .5 * Math.sin(v.z * 5.3 + seed * 3 + v.x * 2); v.multiplyScalar(r * (1 + n * .1)); p.setXYZ(i, v.x * 1.2, v.y * flat, v.z); }
    g.rotateY(seed); g.translate(x, y, z); g.computeVertexNormals(); return paint(g, .08);
  }
  /* A dripstone: hangs from y when len is positive, stands on y when it is negative.
     sunk: how much of it is buried in the roof, so that it flares out just where it meets the rock. */
  function drip(x, y, z, r, len, seed, sides = 9, steps = 9, sunk = 0) {
    const pts = []; for (let k = 0; k <= steps; k++) { const u = k / steps, out = Math.max(0, (u * Math.abs(len) - sunk) / (Math.abs(len) - sunk)), root = Math.pow(1 - out, 7) * 1.1; pts.push(new T.Vector2(k === steps ? .002 : r * (root + .16 + .84 * Math.pow(1 - out, .8)) * (1 + .1 * Math.sin(u * 13 + seed)) * (u > .93 ? .75 : 1), -u * len)); }
    if (len > 0) pts.reverse(); const g = new T.LatheGeometry(pts, sides), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const u = p.getY(i) / -len; p.setX(i, p.getX(i) + Math.sin(u * 3 + seed) * r * .22 * u); } g.computeVertexNormals(); return g.translate(x, y, z);
  }
  /* Hanging stone, painted like the roof where it joins and paler towards the tip */
  function hang(x, y, z, r, len, seed, sides, steps, sunk, lift) {
    const g = paint(drip(x, y + sunk, z, r, len + sunk, seed, sides, steps, sunk), lift), p = g.attributes.position, c = g.attributes.color;
    for (let i = 0; i < p.count; i++) { const k = mix(.5, 1, smooth(0, .45, (y - p.getY(i)) / len)); c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k); } return g;
  }
  function stonework(rnd) {
    const parts = [vault()], wall = (a, k) => [Math.cos(a) * k * CAVE.rx, CAVE.zc + Math.sin(a) * k * CAVE.rz];
    /* A tumbled bank all along the waterline, so the shore is never one clean curve */
    for (let i = 0; i < 66; i++) { const a = Math.PI * .93 + (i + rnd() * .8) / 66 * Math.PI * 1.14, big = rnd(), r = .28 + big * big * .95, [x, z] = wall(a, 1.0 - rnd() * .07 - r * .012); parts.push(rock(x, -r * .12, z, r, .5 + rnd() * .35, rnd() * 9)); }
    for (const [x, z, r] of [[-7.2, -12.0, .9], [-6.1, -12.5, .5], [6.6, -12.4, .75], [10.9, -7.4, .95], [-11.6, -5.6, .8], [1.9, -14.6, .6]]) parts.push(rock(x, -.06, z, r, .55, x));
    /* Two old pillars, and smaller dripstone in loose groups */
    for (const [x, z, r] of [[-9.6, -8.6, .55], [9.9, -9.0, .62], [-4.9, -13.3, .34]]) { const y = roofY(x, z); parts.push(hang(x, y, z, r, y * .68, x, 14, 20, 1, .12), paint(drip(x, -.1, z, r * 1.25, -y * .5, x + 1, 13, 12), .12)); }
    for (let c = 0; c < 15; c++) { const cx = (rnd() - .5) * 21, cz = -12.5 + rnd() * 13.5; for (let i = 0; i < 5; i++) { const x = cx + (rnd() - .5) * 2.2, z = cz + (rnd() - .5) * 1.8, y = roofY(x, z); if (y < 1.6) continue; const len = .22 + rnd() * rnd() * 1.1; parts.push(hang(x, y, z, .06 + len * .1, len, rnd() * 9, 8, 11, .4, .1)); } }
    for (let i = 0; i < 9; i++) { const [x, z] = wall(Math.PI * (1.08 + i * .105), .9 + rnd() * .05); parts.push(paint(drip(x, -.05, z, .16 + rnd() * .16, -(.45 + rnd() * .9), rnd() * 9, 9, 8), .14)); }
    return T.mergeGeometries(parts);
  }

  /* ---------- The boat and the stepping stone ---------- */
  function boat() {
    const g = new T.Group(), { clay, felt, brass, ball, mesh, roundStep } = TG.toys, L = 1.25, red = clay(0xd98a74, { side: T.DoubleSide }), cream = clay(0xf3dfc8), wood = clay(0xb07a5e, { side: T.DoubleSide });
    const wide = u => .50 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), 2.5)), .72), rim = u => .33 + .20 * u * u + (u < 0 ? .10 * u * u : 0), keel = u => -.05 + .36 * Math.pow(Math.abs(u), 3.4);
    const shell = (k, lift, drop) => {
      const pos = [], uv = [], idx = [], A = 34, B = 16;
      for (let i = 0; i <= A; i++) for (let j = 0; j <= B; j++) { const u = mix(-1, 1, i / A), th = mix(-1, 1, j / B) * Math.PI / 2, s = Math.sin(th), c = Math.cos(th), top = rim(u) - drop, bot = Math.min(top, keel(u) + lift); pos.push(wide(u) * k * Math.sign(s) * Math.pow(Math.abs(s), .72), top - (top - bot) * Math.pow(c, .7), u * L * (k > .99 ? 1 : .955)); uv.push(j / B * 1.5, i / A * 3); }
      const row = B + 1; for (let i = 0; i < A; i++) for (let j = 0; j < B; j++) { const a = i * row + j, b = a + row; idx.push(a, a + 1, b, a + 1, b + 1, b); }
      const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); q.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); q.setIndex(idx); q.computeVertexNormals(); return q;
    };
    g.add(mesh(shell(1, 0, 0), red), mesh(shell(.86, .12, .01), wood));
    const edge = []; for (const s of [1, -1]) for (let i = 0; i < 20; i++) { const u = mix(-1, 1, i / 20) * s; edge.push(new T.Vector3(wide(u) * .95 * s, rim(u), u * L * .99)); }
    g.add(mesh(new T.TubeGeometry(new T.CatmullRomCurve3(edge, true), 110, .052, 8, true), cream));
    for (const z of [-.42, .46]) g.add(mesh(new T.CapsuleGeometry(.07, .74, 5, 12).rotateZ(Math.PI / 2).scale(1, .5, 1.5), cream, 0, .26, z));
    const cushion = mesh(ball(.2, 1.25, .5, .95, 20), felt(0x8f86d8), 0, .36, .46); g.add(cushion);
    const oar = new T.Group(); oar.position.set(.30, .42, .1); oar.rotation.set(.1, .24, 0); oar.add(mesh(new T.CapsuleGeometry(.026, 1.25, 4, 8).rotateX(Math.PI / 2), cream), mesh(ball(.1, .85, .24, 2.1, 14), cream, 0, 0, .74)); g.add(oar);
    /* The lantern hangs from a curved brass stem at the bow */
    const stem = new T.CatmullRomCurve3([[0, .5, -1.12], [0, .82, -1.2], [0, 1.06, -1.06], [0, 1.02, -.86]].map(p => new T.Vector3(...p))), glass = new T.MeshStandardMaterial({ color: 0xfff0cf, emissive: 0xffb95e, emissiveIntensity: 2.6, roughness: .5 }), lamp = new T.Group(); lamp.position.set(0, .80, -.86);
    lamp.add(mesh(ball(.105, 1, 1.25, 1, 16), glass, 0, 0, 0, false), mesh(roundStep(.1, .05).scale(1, .8, 1), brass(), 0, .11), mesh(roundStep(.1, .05).scale(1, .8, 1), brass(), 0, -.16)); g.add(mesh(new T.TubeGeometry(stem, 24, .022, 7), brass()), lamp);
    const light = new T.PointLight(0xffb866, 5, 7, 1.7); light.position.set(0, .86, -.72); g.add(light); g.userData = { glass, light }; return g;
  }
  function steppingStone() {
    const g = new T.Group(), { lump, clay, felt, mesh, ball, pearl } = TG.toys;
    /* cut off flat at the waterline, so its reflection starts exactly where it ends */
    const half = q => { const p = q.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) p.setY(i, 0); q.computeVertexNormals(); return q; };
    g.add(mesh(half(lump(.8, .05, 4.2, 1.25, .46, .95)), clay(0x8a8cc4)), mesh(half(lump(.42, .06, 9.7, 1.15, .5, .95)), clay(0x7c7fb8), -1.12, 0, .4), mesh(lump(.46, .07, 2.3, 1.2, .22, .85), felt(0x5fa796), .2, .30, -.1), mesh(ball(.1, 1, .92, 1, 16), pearl(), -.42, .36, .2)); return g;
  }

  class Cave {
    /* view: the game's View, or anything with a scene. logic: a TG.GlowCave. */
    constructor(view, logic) {
      this.scene = view.scene || view; this.logic = logic; this.group = new T.Group(); this.scene.add(this.group);
      this.ray = new T.Raycaster(); this.ndc = new T.Vector2(); this.plane = new T.Plane(new T.Vector3(0, 1, 0), 0); this.hit = new T.Vector3(); this.spot = new T.Vector3(); this.look = new T.Vector3(); this.hits = []; this.dummy = new T.Object3D(); this.turn = 0;
      const sun = C(LIGHT.sun).multiplyScalar(LIGHT.power / Math.PI), sky = C(LIGHT.sky).multiplyScalar(LIGHT.fill / Math.PI), floor = C(LIGHT.floor).multiplyScalar(LIGHT.fill / Math.PI);
      this.u = { uTime: { value: 0 }, uCalm: { value: 0 }, uStill: { value: 0 }, uDot: { value: 250 }, uRings: { value: Array.from({ length: MAX_RINGS }, () => new T.Vector4()) }, uRingCount: { value: 0 }, uSecret: { value: new T.Vector3(0, 5, -5) }, uSecretGlow: { value: 0 }, uGlowCol: { value: new T.Color(.10, .92, .80) }, uSunDir: { value: new T.Vector3(...LIGHT.dir).normalize() }, uSun: { value: sun }, uSky: { value: sky }, uFloor: { value: floor }, uBack: { value: C(LIGHT.back) } };
      this.makeStone(); this.makeChimes(); this.makeFront(); this.makeWater(); this.makeWorms(); this.makeLines(); this.makeDrips();
    }
    makeStone() {
      const geo = stonework(GLOW.makeRng(GLOW.SEED + 7)), p = geo.attributes.position, n = p.count, worms = this.logic.worms; this.near = new Uint16Array(n * NEAR); this.share = new Float32Array(n * NEAR); this.stoneGlow = new T.BufferAttribute(new Float32Array(n), 1).setUsage(T.DynamicDrawUsage); geo.setAttribute('aGlow', this.stoneGlow);
      /* Each bit of stone remembers the glowworms closest to it, and how much each one lights it */
      const best = new Float32Array(NEAR), who = new Uint16Array(NEAR);
      for (let i = 0; i < n; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i); best.fill(1e9); who.fill(0);
        for (let w = 0; w < worms.length; w++) { const q = worms[w], dx = q.x - x, dy = q.homeY - y, dz = q.z - z, d = dx * dx + dy * dy + dz * dz; if (d >= best[NEAR - 1]) continue; let k = NEAR - 1; while (k > 0 && best[k - 1] > d) { best[k] = best[k - 1]; who[k] = who[k - 1]; k--; } best[k] = d; who[k] = w; }
        for (let k = 0; k < NEAR; k++) { this.near[i * NEAR + k] = who[k]; this.share[i * NEAR + k] = worms[who[k]].size * (.75 * Math.exp(-best[k] / .16) + .17 * Math.exp(-best[k] / 1.3)); }
      }
      const mat = TG.toys.clay(0xffffff, { vertexColors: true, bumpScale: 2.2 }).clone(), u = this.u; mat.onBeforeCompile = s => {
        s.uniforms.uGlowCol = u.uGlowCol; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aGlow; varying float vGlow;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = aGlow;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGlow; uniform vec3 uGlowCol;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat grain = clamp(1. + 2.6 * dot(normal - nonPerturbedNormal, vec3(.35, .9, .2)), .25, 2.);\ntotalEmissiveRadiance += mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(.3, .5, .2))), .55) * uGlowCol * vGlow * grain;');
      }; mat.customProgramCacheKey = () => 'cave-stone';
      this.stone = new T.Mesh(geo, mat); this.stone.receiveShadow = true; this.stone.frustumCulled = false; this.group.add(this.stone); for (let i = 0; i < 4; i++) this.lightStone();
      /* The same stone upside down under the water, bent by the ripples. Cheaper than a true mirror. */
      this.mirrorMat = new T.ShaderMaterial({ uniforms: u, vertexColors: true, side: T.BackSide,
        vertexShader: `attribute float aGlow; varying vec3 vCol; varying float vY, vFar; uniform vec3 uGlowCol, uSunDir, uSun, uSky, uFloor; ${RIPPLE}
          void main() { vec3 m = vec3(position.x, -position.y, position.z); float crest; vec2 g = lean(onWater(m).xz, crest); m.xz += g * (.7 + position.y * .5); vY = position.y;
            vCol = color * (uSun * max(0., dot(normal, uSunDir)) + mix(uFloor, uSky, normal.y * .5 + .5)) + mix(color, vec3(dot(color, vec3(.3, .5, .2))), .55) * uGlowCol * aGlow; vec4 mv = viewMatrix * vec4(m, 1.); vFar = -mv.z; gl_Position = projectionMatrix * mv; }`,
        fragmentShader: 'varying vec3 vCol; varying float vY, vFar; uniform vec3 uBack; void main() { if (vY < 0.) discard; gl_FragColor = vec4(mix(vCol, uBack, smoothstep(16., 52., vFar)), 1.); }' });
      const twin = new T.Mesh(geo, this.mirrorMat); twin.frustumCulled = false; this.group.add(twin);
    }
    /* A quarter of the stone each frame is plenty, because the lights change slowly */
    lightStone() {
      const a = this.stoneGlow, n = a.count, from = Math.floor(n * this.turn / 4), to = Math.floor(n * (this.turn + 1) / 4), w = this.logic.worms; this.turn = (this.turn + 1) % 4;
      for (let i = from, k = from * NEAR; i < to; i++) { let s = 0; for (let j = 0; j < NEAR; j++, k++) s += this.share[k] * w[this.near[k]].light; a.array[i] = s; }
      if (!this.lit) { this.lit = this.turn === 0; a.needsUpdate = true; return; } a.clearUpdateRanges(); a.addUpdateRange(from, to - from); a.needsUpdate = true;
    }
    makeChimes() {
      const { mesh, ball, clay } = TG.toys; this.chimes = []; this.picks = [];
      this.logic.stalactites.forEach((s, i) => {
        const g = new T.Group(), geo = hang(0, -.6, 0, s.r * .8, s.len, i * 2.3, 18, 30, .6, .5), mat = clay(0xffffff, { vertexColors: true, roughness: .6 }).clone(); mat.emissive = C(0x59d8ea); mat.emissiveIntensity = .05; g.position.set(s.x, s.y + .6, s.z);
        const body = mesh(geo, mat, 0, 0, 0, false), tipMat = new T.MeshStandardMaterial({ color: 0xbaf6ff, emissive: 0x4fdbe8, emissiveIntensity: .9, roughness: .15 }), tip = mesh(ball(.05, .85, 1.25, .85, 12), tipMat, Math.sin(3 + i * 2.3) * s.r * .176, -s.len - .62, 0, false); body.userData.chime = tip.userData.chime = i; g.add(body, tip); this.group.add(g); this.chimes.push({ g, mat, tipMat }); this.picks.push(body, tip);
        const t = geo.clone().translate(s.x, s.y + .6, s.z); t.setAttribute('aGlow', new T.BufferAttribute(new Float32Array(t.attributes.position.count).fill(.25), 1)); const twin = new T.Mesh(t, this.mirrorMat); twin.frustumCulled = false; this.group.add(twin);
      });
    }
    makeFront() {
      const twin = o => { const t = o.clone(), lights = []; t.traverse(c => { c.castShadow = false; if (c.isLight) lights.push(c); }); lights.forEach(l => l.parent.remove(l)); t.scale.y *= -1; this.group.add(t); return t; };
      this.boat = boat(); this.boat.scale.setScalar(.98); this.home = { x: -2.2, z: 4.5, turn: -.95 }; this.stepping = steppingStone(); this.stepping.rotation.y = -.3; this.group.add(this.boat, this.stepping); this.boatTwin = twin(this.boat); this.stepTwin = twin(this.stepping);
    }
    makeWater() {
      const mat = new T.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, premultipliedAlpha: true,
        vertexShader: 'varying vec3 vW; void main() { vW = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }',
        fragmentShader: `varying vec3 vW; uniform vec3 uSecret; uniform float uSecretGlow, uStill; ${RIPPLE}
          void main() {
            vec2 p = vW.xz; float crest; vec2 g = lean(p, crest); vec3 v = normalize(cameraPosition - vW); float graze = pow(1. - clamp(dot(normalize(vec3(-g.x, 1., -g.y)), v), 0., 1.), 2.5), thick = mix(.84, .32, graze);
            vec3 c = mix(vec3(.010, .020, .075), vec3(.022, .060, .135), graze) * thick, add = vec3(.05, .36, .42) * min(crest, 1.) * (1. + .3 * uStill);
            /* the secret's light meeting its reflection */
            vec2 s = p - uSecret.xz + g * 1.8; float close = exp(-max(0., uSecret.y) * .55); add += vec3(.12, .85, .80) * exp(-dot(s, s) * (1.2 + close * 1.8)) * uSecretGlow * (.15 + .5 * close);
            gl_FragColor = vec4(c + add, thick);
          }` });
      const w = new T.Mesh(new T.PlaneGeometry(CAVE.rx * 2.5, CAVE.rz * 2.5).rotateX(-Math.PI / 2), mat); w.position.z = CAVE.zc; w.renderOrder = 1; this.group.add(w);
    }
    /* Glowworms in one draw call and their reflections in a second, sharing the same numbers */
    makeWorms() {
      const w = this.logic.worms, n = w.length, geo = new T.BufferGeometry(), at = (name, size, f) => { const a = new T.BufferAttribute(new Float32Array(n * size), size); w.forEach((q, i) => a.array.set(f(q), i * size)); geo.setAttribute(name, a); return a; };
      this.wormAt = at('position', 3, q => [q.x, q.y, q.z]).setUsage(T.DynamicDrawUsage); this.wormLight = at('aLight', 1, q => [q.light]).setUsage(T.DynamicDrawUsage); at('aSize', 1, q => [q.size]); at('aHue', 1, q => [q.hue]);
      const mat = (vs, fs) => new T.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: `attribute float aLight, aSize, aHue; uniform float uDot; varying float vLight, vHue, vBend; ${RIPPLE} void main() { vLight = aLight; vHue = aHue; vBend = 0.; float s = aSize * (.5 + .95 * sqrt(max(0., aLight))); ${vs} }`, fragmentShader: `varying float vLight, vHue, vBend; ${WORM_COLOR} void main() { vec2 q = gl_PointCoord * 2. - 1.; float r = dot(q, q); if (r > 1.) discard; float edge = smoothstep(1., .5, r); ${fs} }` });
      const add = (m, order) => { const o = new T.Points(geo, m); o.frustumCulled = false; o.renderOrder = order; this.group.add(o); };
      add(mat('vec4 mv = viewMatrix * vec4(position, 1.); gl_PointSize = clamp(s * uDot / max(1.5, -mv.z), 2.5, 90.); gl_Position = projectionMatrix * mv;', 'gl_FragColor = vec4(wormColor(vHue, vLight) * (exp(-r * 26.) * 3.4 + exp(-r * 5.) * .30) * (.10 + 1.15 * vLight) * edge, 1.);'), 4);
      add(mat('vec3 m = vec3(position.x, -position.y, position.z), h = onWater(m); float crest; vec2 g = lean(h.xz, crest); h.xz += g * vec2(1., 1.35) * (1.2 + position.y * .42) * mix(1., .35, uCalm); h.y = .02; vBend = clamp(length(g) * 10. + crest * .55, 0., 1.5); gl_PointSize = clamp(s * uDot * (1. + vBend * .5) / max(2., length(m - cameraPosition)), 2.5, 90.); gl_Position = projectionMatrix * viewMatrix * vec4(h, 1.);', 'gl_FragColor = vec4(wormColor(vHue, vLight) * (exp(-r * mix(20., 7., min(vBend, 1.))) * 1.5 + exp(-r * 4.5) * .2) * (.08 + .9 * vLight) * edge / (1. + vBend * .6), 1.);'), 2);
    }
    makeLines() {
      const lines = (count, mirrored, order, geo) => {
        if (!geo) { geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(new Float32Array(count * 3), 3).setUsage(T.DynamicDrawUsage)); geo.setAttribute('aA', new T.BufferAttribute(new Float32Array(count), 1).setUsage(T.DynamicDrawUsage)); }
        const m = new T.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: `attribute float aA; varying float vA; ${RIPPLE} void main() { vA = aA; vec3 p = position; ${mirrored ? 'p = onWater(vec3(p.x, -p.y, p.z)); float crest; vec2 g = lean(p.xz, crest); p.xz += g * vec2(1., 1.35) * (1.2 + position.y * .42) * mix(1., .35, uCalm); p.y = .02; vA *= .5;' : ''} gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`, fragmentShader: 'varying float vA; void main() { gl_FragColor = vec4(vec3(.30, .88, 1.) * vA, 1.); }' });
        const o = new T.LineSegments(geo, m); o.frustumCulled = false; o.renderOrder = order; this.group.add(o); return geo;
      };
      const w = this.logic.worms; this.silk = lines(w.length * 2, false, 3); const p = this.silk.attributes.position; w.forEach((q, i) => { p.setXYZ(i * 2, q.x, q.roofY, q.z); p.setXYZ(i * 2 + 1, q.x, q.y, q.z); });
      this.stars = lines(MAX_LINE, false, 3); lines(0, true, 2, this.stars); this.stars.setDrawRange(0, 0);
    }
    makeDrips() {
      this.dripMesh = new T.InstancedMesh(TG.toys.ball(.048, .72, 1.45, .72, 10), new T.MeshStandardMaterial({ color: 0xdafaff, emissive: 0x62e5f2, emissiveIntensity: 1.1, roughness: .12 }), MAX_DRIPS); this.dripMesh.frustumCulled = false; this.dripMesh.count = 0; this.group.add(this.dripMesh);
    }

    /* ---------- Camera: the far shore sits 60% of the way down, in every screen shape ---------- */
    fitCamera(cam, w, h, t = 0) {
      const a = w / Math.max(1, h), fov = a < 1 ? clamp(54 + (1 - clamp(a, .45, 1)) * 22, 54, 66) : 54; if (Math.abs(cam.aspect - a) > .001 || Math.abs(cam.fov - fov) > .01) { cam.aspect = a; cam.fov = fov; cam.updateProjectionMatrix(); }
      const half = Math.tan(fov * Math.PI / 360), s = this.logic.isReducedMotion() ? 0 : 1, x = (Math.sin(t * .27) * .18 + Math.sin(t * .13 + 1.2) * .08) * s, y = 1.95 + Math.sin(t * .34 + .5) * .045 * s, z = 10.6, pitch = Math.atan2(-y, z - CAVE.zFar) + Math.atan(.2 * half);
      cam.position.set(x, y, z); cam.lookAt(this.look.set(x * .35, y + (z + 10) * Math.tan(pitch), -10)); cam.updateMatrixWorld(); this.u.uDot.value = h / (2 * half) * .36;
      /* keep the boat and the stone on screen when it is narrow */
      const side = 6.2 * half * a; const small = a < .7 ? .68 : 1; this.home.x = -Math.min(2.3, side * .36); this.boat.scale.setScalar(.98 * small); this.boatTwin.scale.set(.98 * small, -.98 * small, .98 * small); this.stepping.position.set(Math.min(3, side * .62), 0, 5.2); this.stepping.scale.setScalar(small * .72); this.stepTwin.position.copy(this.stepping.position); this.stepTwin.scale.copy(this.stepping.scale); this.stepTwin.scale.y *= -1;
    }

    /* ---------- What is under a finger: the secret, a chime, the water or the roof ---------- */
    pick(x, y, cam) {
      this.ray.setFromCamera(this.ndc.set(x, y), cam); const ray = this.ray.ray, s = this.logic.secret, first = list => { this.hits.length = 0; this.ray.intersectObjects(list, false, this.hits); return this.hits[0]; };
      if (s.phase === 'hovering' || (s.phase === 'descending' && s.progress > .32)) if (ray.distanceToPoint(this.spot.set(s.x, s.y, s.z)) < 1.1) return { kind: 'secret', x: s.x, y: s.y, z: s.z };
      const c = first(this.picks); if (c) return { kind: 'stalactite', index: c.object.userData.chime, x: c.point.x, y: c.point.y, z: c.point.z };
      const r = first([this.stone]), w = ray.intersectPlane(this.plane, this.hit); if (w && (!r || w.distanceTo(cam.position) < r.distance)) return { kind: 'water', x: w.x, y: 0, z: w.z };
      return r ? { kind: 'roof', x: r.point.x, y: r.point.y, z: r.point.z } : null;
    }

    /* ---------- Every frame ---------- */
    sync(t, sharpness = 1) {
      const L = this.logic, u = this.u, calm = L.isReducedMotion(), s = L.secret, w = L.worms; u.uTime.value = t; u.uCalm.value = calm ? 1 : 0; u.uStill.value = L.stillness; u.uDot.value *= sharpness;
      const n = Math.min(MAX_RINGS, L.rings.length); u.uRingCount.value = n; for (let i = 0; i < n; i++) { const g = L.rings[L.rings.length - n + i]; u.uRings.value[i].set(g.x, g.z, g.r, g.power * Math.max(0, 1 - g.r / g.maxR) * Math.exp(-g.r * .16)); }
      u.uSecret.value.set(s.x, s.y, s.z); u.uSecretGlow.value = s.glow; const silk = this.silk.attributes, hero = s.wormIndex;
      for (let i = 0; i < w.length; i++) { this.wormLight.array[i] = w[i].light; const a = i === hero ? .06 + s.glow * .45 : w[i].light * (.05 + L.stillness * .16); silk.aA.array[i * 2] = a * .2; silk.aA.array[i * 2 + 1] = a; }
      this.wormAt.setXYZ(hero, s.x, s.y, s.z); silk.position.setXYZ(hero * 2 + 1, s.x, s.y, s.z); this.wormAt.needsUpdate = this.wormLight.needsUpdate = silk.position.needsUpdate = silk.aA.needsUpdate = true; this.lightStone();
      let v = 0; const sp = this.stars.attributes.position, sa = this.stars.attributes.aA;
      const join = (list, alpha) => { for (let k = 0; k + 1 < list.length && v + SAG * 2 <= MAX_LINE; k++) { const a = w[list[k]], b = w[list[k + 1]], sag = Math.min(.45, Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) * .065); for (let j = 0; j < SAG * 2; j++) { const q = ((j + 1) >> 1) / SAG; sp.setXYZ(v, mix(a.x, b.x, q), mix(a.y, b.y, q) - 4 * q * (1 - q) * sag, mix(a.z, b.z, q)); sa.array[v++] = alpha * (.6 + .3 * Math.sin(q * Math.PI)); } } };
      if (L.draft) join(L.draft.nodes, L.draft.glow * .9); for (const c of L.constellations) join(c.nodes, c.alpha * .75); this.stars.setDrawRange(0, v); sp.needsUpdate = sa.needsUpdate = true;
      this.chimes.forEach((c, i) => { const r = L.stalactites[i].ring; c.mat.emissiveIntensity = .04 + L.stillness * .06 + r * .5; c.tipMat.emissiveIntensity = .9 + r * 2; c.g.rotation.z = calm ? 0 : Math.sin(t * 7.5 + i) * r * .025; });
      const d = Math.min(MAX_DRIPS, L.drips.length); this.dripMesh.count = d; for (let i = 0; i < d; i++) { this.dummy.position.copy(L.drips[i]); this.dummy.updateMatrix(); this.dripMesh.setMatrixAt(i, this.dummy.matrix); } if (d) this.dripMesh.instanceMatrix.needsUpdate = true;
      /* the boat rocks on the swell and on every ring that passes under it */
      const H = this.home, b = this.boat, tw = this.boatTwin; let bob = 0, rx = 0, rz = 0; if (!calm) { bob = Math.sin(t * .75) * .022; rx = Math.sin(t * .58 + .7) * .022; rz = Math.cos(t * .66) * .026; for (const g of L.rings) { const q = Math.hypot(H.x - g.x, H.z - g.z) - g.r; if (Math.abs(q) < 1.3) { const k = Math.exp(-q * q * 1.8) * g.power * Math.exp(-g.r * .18); bob += Math.sin(q * 4.5) * k * .04; rz += Math.cos(q * 4.5) * k * .055; } } }
      b.position.set(H.x, .03 + bob, H.z); b.rotation.set(rx, H.turn, rz); tw.position.set(H.x, -.03 - bob, H.z); tw.rotation.set(-rx, H.turn, -rz); const f = 1 + (calm ? 0 : Math.sin(t * 2.1) * .06 + Math.sin(t * 3.7) * .03); b.userData.glass.emissiveIntensity = 2.6 * f; b.userData.light.intensity = 5 * f;
    }
    dispose() { this.scene.remove(this.group); this.group.traverse(o => { if (o.geometry) o.geometry.dispose(); }); }
  }
  TG.Cave = Cave; TG.Cave.LIGHT = LIGHT;
})();
