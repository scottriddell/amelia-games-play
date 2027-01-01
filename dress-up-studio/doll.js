/* Dress-Up Studio: the doll, her wardrobe, and the rules for wearing things.
   Classic script (no modules) so it works from file:// and loads in Node's vm for tests.
   Everything is drawn as SVG in one fixed frame: 400 wide x 720 tall, the doll centred on
   x 200 with her feet on y ~670. Hand-made art can later replace any layer if it is drawn
   to the same frame (see "Art pipeline" in ../DECISIONS.md). */
(function (root) {
  'use strict';

  /* ---------- colour helpers ---------- */
  const LINE = '#5B4262';
  const DARK = '#2A1B33';
  const rgb = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const hex = a => '#' + a.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  const mix = (a, b, t) => { const A = rgb(a), B = rgb(b); return hex(A.map((v, i) => v + (B[i] - v) * t)); };
  const shade = (c, t) => mix(c, '#3A2340', t == null ? 0.22 : t);
  const tint = (c, t) => mix(c, '#FFFFFF', t == null ? 0.45 : t);
  const lum = c => { const [r, g, b] = rgb(c); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; };
  const deep = skin => lum(skin) < 0.35;  // Espresso and Ebony: dark lines hardly show
  const r1 = n => Math.round(n * 10) / 10;

  /* ---------- svg helpers ---------- */
  const SW = 'stroke-linejoin="round" stroke-linecap="round"';
  const opA = op => (op == null ? '' : ` opacity="${op}"`);
  const tA = t => (t ? ` transform="${t}"` : '');
  const P = (d, fill, o = {}) => `<path d="${d}" fill="${fill}"${o.fo != null ? ` fill-opacity="${o.fo}"` : ''} stroke="${o.stroke || LINE}" stroke-width="${o.w == null ? 3 : o.w}" ${SW}${opA(o.op)}${tA(o.t)}/>`;
  const L = (d, stroke, w = 2.5, op) => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${w}" ${SW}${opA(op)}/>`;
  const F = (d, fill, op, t) => `<path d="${d}" fill="${fill}"${opA(op)}${tA(t)}/>`;
  const C = (cx, cy, r, fill, o = {}) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}"${o.stroke ? ` stroke="${o.stroke}" stroke-width="${o.w || 2}"` : ''}${opA(o.op)}/>`;
  const E = (cx, cy, rx, ry, fill, o = {}) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${fill}"${o.stroke ? ` stroke="${o.stroke}" stroke-width="${o.w || 2}"` : ''}${opA(o.op)}${tA(o.t)}/>`;
  const MIRROR = 'matrix(-1 0 0 1 400 0)';
  const both = m => m + `<g transform="${MIRROR}">${m}</g>`;

  // Mirror absolute path data (M L C Q Z only) across x = 200.
  function mirrorPath(d) {
    let parity = 0;
    return d.replace(/[A-Za-z]|-?\d*\.?\d+/g, tok => {
      if (/[A-Za-z]/.test(tok)) { parity = 0; return tok; }
      const n = parity === 0 ? r1(400 - parseFloat(tok)) : tok;
      parity ^= 1;
      return String(n);
    });
  }
  // Circle / ellipse as absolute cubic paths, so they can be mirrored and unioned.
  function ell(cx, cy, rx, ry) {
    const kx = rx * 0.5523, ky = ry * 0.5523;
    return `M${r1(cx - rx)} ${cy} C${r1(cx - rx)} ${r1(cy - ky)} ${r1(cx - kx)} ${r1(cy - ry)} ${cx} ${r1(cy - ry)} ` +
      `C${r1(cx + kx)} ${r1(cy - ry)} ${r1(cx + rx)} ${r1(cy - ky)} ${r1(cx + rx)} ${cy} ` +
      `C${r1(cx + rx)} ${r1(cy + ky)} ${r1(cx + kx)} ${r1(cy + ry)} ${cx} ${r1(cy + ry)} ` +
      `C${r1(cx - kx)} ${r1(cy + ry)} ${r1(cx - rx)} ${r1(cy + ky)} ${r1(cx - rx)} ${cy} Z`;
  }
  const circ = (cx, cy, r) => ell(cx, cy, r, r);
  function heart(cx, cy, s) {
    return `M${cx} ${r1(cy + s)} C${r1(cx - 1.7 * s)} ${r1(cy - 0.1 * s)} ${r1(cx - 0.9 * s)} ${r1(cy - 1.25 * s)} ${cx} ${r1(cy - 0.45 * s)} ` +
      `C${r1(cx + 0.9 * s)} ${r1(cy - 1.25 * s)} ${r1(cx + 1.7 * s)} ${r1(cy - 0.1 * s)} ${cx} ${r1(cy + s)} Z`;
  }
  function star(cx, cy, R, r, n = 5, rot = -90) {
    let d = '';
    for (let i = 0; i < n * 2; i++) {
      const rad = i % 2 ? r : R, a = (rot + i * 180 / n) * Math.PI / 180;
      d += (i ? ' L' : 'M') + r1(cx + Math.cos(a) * rad) + ' ' + r1(cy + Math.sin(a) * rad);
    }
    return d + ' Z';
  }
  const sparkle = (cx, cy, s) => `M${cx} ${r1(cy - s)} Q${cx} ${cy} ${r1(cx + s)} ${cy} Q${cx} ${cy} ${cx} ${r1(cy + s)} Q${cx} ${cy} ${r1(cx - s)} ${cy} Q${cx} ${cy} ${cx} ${r1(cy - s)} Z`;
  // A six-armed snowflake, as lines.
  function flake(cx, cy, s, c, w = 1.8) {
    let d = '';
    for (let i = 0; i < 6; i++) {
      const at = (r, turn) => { const a = (i * 60 + turn - 90) * Math.PI / 180; return `${r1(cx + Math.cos(a) * r)} ${r1(cy + Math.sin(a) * r)}`; };
      d += `M${cx} ${cy} L${at(s, 0)} M${at(s * 0.86, 24)} L${at(s * 0.52, 0)} L${at(s * 0.86, -24)} `;
    }
    return L(d.trim(), c, w);
  }
  const ICE = '#DDF2FF', ICE_LINE = '#6E9CC4';
  // Several shapes drawn as one: a shared outline, then the fills, then the pattern.
  function union(ds, fill, o = {}) {
    const line = o.stroke || LINE, w = o.w == null ? 3 : o.w;
    return ds.map(d => `<path d="${d}" fill="${line}" stroke="${line}" stroke-width="${w * 2}" ${SW}/>`).join('') +
      ds.map(d => `<path d="${d}" fill="${fill}"/>`).join('') +
      (o.over ? ds.map(d => `<path d="${d}" fill="${o.over}"/>`).join('') : '');
  }
  const cloth = (d, k, o = {}) => P(d, k.c, o) + (k.over ? F(d, k.over) : '');
  function rng(seed) {
    let s = seed >>> 0;
    return () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296;
  }

  /* ---------- palettes ---------- */
  const list = rows => rows.map(([id, name, c, extra]) => Object.assign({ id, name, c }, extra || {}));
  const SKINS = list([
    ['porcelain', 'Porcelain', '#FFF0E8'], ['rosy', 'Rosy', '#FFE6DA'], ['peach', 'Peach', '#FBD3B8'], ['honey', 'Honey', '#EFBC93'],
    ['almond', 'Almond', '#E2AB80'], ['caramel', 'Caramel', '#D99B6C'], ['tan', 'Tan', '#B97A4E'], ['bronze', 'Bronze', '#A4683F'],
    ['cocoa', 'Cocoa', '#8E5A3A'], ['espresso', 'Espresso', '#6A402A'], ['ebony', 'Ebony', '#51321F'],
    ['fairy', 'Fairy', '#DCD0FF'], ['mermaid', 'Mermaid', '#C9F0E2'], ['ice', 'Ice', '#D3ECFB'], ['candyfloss', 'Candyfloss', '#FFC6DD'],
    ['pixie', 'Pixie', '#C4E7A6'], ['sunbeam', 'Sunbeam', '#FCE6A4'], ['moonlight', 'Moonlight', '#AEC1F2'],
  ]);
  const FABRICS = list([
    ['pink', 'Pink', '#F8A9C9'], ['rose', 'Hot pink', '#EC5F9E'], ['red', 'Red', '#E5484D'], ['coral', 'Coral', '#FF8C75'],
    ['orange', 'Orange', '#F9A24B'], ['yellow', 'Yellow', '#F7D54E'], ['mint', 'Mint', '#9DE3C4'], ['green', 'Green', '#5DBB76'],
    ['teal', 'Teal', '#36B3AA'], ['sky', 'Sky', '#93D2F6'], ['blue', 'Blue', '#4C8BE0'], ['denim', 'Denim', '#5D7FB3'],
    ['lilac', 'Lilac', '#CBB5F3'], ['purple', 'Purple', '#8F62D6'], ['white', 'White', '#FBF8F5'], ['black', 'Black', '#3B3346'],
    ['gold', 'Gold', '#E9BE4C'], ['silver', 'Silver', '#C9CED9'],
  ]);
  const HAIR_COLORS = list([
    ['black', 'Black', '#2F2534'], ['darkbrown', 'Dark brown', '#553729'], ['brown', 'Brown', '#8A5A3B'],
    ['auburn', 'Auburn', '#A3452D'], ['ginger', 'Ginger', '#E07B39'], ['blonde', 'Blonde', '#F0CB66'],
    ['platinum', 'Platinum', '#F4E8D0'], ['pink', 'Pink', '#F59AC1'], ['lilac', 'Lilac', '#B89CEB'],
    ['blue', 'Blue', '#6FB3F0'], ['mint', 'Mint', '#84D8B7'],
    ['rainbow', 'Rainbow', '#F59AC1', { grad: ['#FF8FA3', '#FFB86B', '#FFE27A', '#8EE3A6', '#7EC8F7', '#B79CF2'] }],
    ['candy', 'Candy', '#E3A6E6', { grad: ['#FF9ECB', '#D9A8F0', '#8FC8F7'] }],
    ['sunset', 'Sunset', '#F9A66C', { grad: ['#FFD86E', '#FF9F6B', '#F2709C'] }],
    ['silver', 'Silver', '#C9CAD6'],
  ]);
  const EYE_COLORS = list([
    ['brown', 'Brown', '#7A4A2A'], ['hazel', 'Hazel', '#9B7B3B'], ['green', 'Green', '#3E9B6B'], ['blue', 'Blue', '#3B7FD1'],
    ['grey', 'Grey', '#6F8BA4'], ['purple', 'Purple', '#8A5CD1'], ['pink', 'Pink', '#E0679C'], ['gold', 'Gold', '#D9A520'],
    ['dark', 'Dark brown', '#47302A'], ['teal', 'Teal', '#1F9E98'], ['ice', 'Ice blue', '#86C8EE'], ['violet', 'Violet', '#C08BE8'],
  ]);
  const LIPS = list([
    ['natural', 'Natural', '#E59A9F'], ['pink', 'Pink', '#F27BA6'], ['red', 'Red', '#D9344B'],
    ['coral', 'Coral', '#FF7F66'], ['purple', 'Purple', '#9B59C9'],
    ['rose', 'Rose', '#C95B78'], ['berry', 'Berry', '#8E2F5C'], ['ice', 'Ice blue', '#8FC6EC'],
  ]);
  const PATTERNS = list([
    ['plain', 'Plain'], ['dots', 'Dots'], ['stripes', 'Stripes'], ['checks', 'Checks'], ['hearts', 'Hearts'], ['stars', 'Stars'], ['snowflakes', 'Snowflakes'],
  ]);
  const byId = (arr, id) => arr.find(x => x.id === id) || arr[0];

  // rainbow: the colour underneath changes, so the pattern is always white. big: how much larger to draw it.
  function patternDef(id, kind, base, { rainbow, big } = {}) {
    const light = lum(base) > 0.7 && !rainbow;
    const m = light ? shade(base, 0.4) : '#FFFFFF', op = (light ? 0.5 : rainbow ? 0.75 : 0.6) + (big ? 0.12 : 0), z = big ? 1.45 : 1;
    let w = 18, h = 18, body = '';
    if (kind === 'dots') body = C(4.5, 4.5, 2.6, m) + C(13.5, 13.5, 2.6, m);
    else if (kind === 'stripes') { w = 16; h = 16; body = `<rect x="0" y="0" width="16" height="6" fill="${m}"/>`; }
    else if (kind === 'checks') { w = 20; h = 20; body = `<rect x="0" y="0" width="10" height="20" fill="${m}" opacity=".6"/><rect x="0" y="0" width="20" height="10" fill="${m}" opacity=".6"/>`; }
    else if (kind === 'hearts') { w = 24; h = 24; body = F(heart(6, 7, 3.4 * z), m) + F(heart(18, 19, 3.4 * z), m); }
    else if (kind === 'stars') { w = 26; h = 26; body = F(star(7, 7, 4.6 * z, 2 * z, 5), m) + F(star(20, 20, 4.6 * z, 2 * z, 5), m); }
    else if (kind === 'snowflakes') { w = 28; h = 28; body = flake(7.5, 7.5, 5.8 * z ** 0.4, m, 1.5) + flake(21.5, 21.5, 5.8 * z ** 0.4, m, 1.5); }
    return `<pattern id="${id}" patternUnits="userSpaceOnUse" width="${w}" height="${h}"${big ? ` patternTransform="rotate(-14) scale(${big})"` : ''}><g opacity="${op}">${body}</g></pattern>`;
  }

  /* ---------- body geometry ---------- */
  const FACE = 'M128 154 C128 104 160 82 200 82 C240 82 272 104 272 154 C272 200 242 232 200 232 C158 232 128 200 128 154 Z';
  const NECK = 'M188 214 L212 214 L212 262 C206 268 194 268 188 262 Z';
  const TORSO = 'M186 258 C176 262 160 264 152 276 C148 284 152 300 158 322 C162 344 168 360 170 372 C165 388 161 402 160 414 L240 414 C239 402 235 388 230 372 C232 360 238 344 242 322 C248 300 252 284 248 276 C240 264 224 262 214 258 Z';
  const LEG = 'M163 400 C161 455 167 498 170 530 C173 568 174 606 175 648 L191 648 C192 606 193 568 195 530 C197 496 200 452 200 400 Z';
  const FOOT = ell(181, 658, 14, 10);
  const ARM = [[160, 282], [148, 356], [134, 430]];
  function armPt(t) {
    const u = 1 - t, [a, b, c] = ARM;
    return [u * u * a[0] + 2 * u * t * b[0] + t * t * c[0], u * u * a[1] + 2 * u * t * b[1] + t * t * c[1]];
  }
  function armTan(t) {
    const u = 1 - t, [a, b, c] = ARM;
    return [2 * u * (b[0] - a[0]) + 2 * t * (c[0] - b[0]), 2 * u * (b[1] - a[1]) + 2 * t * (c[1] - b[1])];
  }
  // A tapered band along the (left) arm, from t0 to t1 (0 = shoulder, 1 = wrist).
  function tube(t0, t1, w0, w1) {
    const n = 10, A = [], B = [];
    for (let i = 0; i <= n; i++) {
      const t = t0 + (t1 - t0) * i / n, [x, y] = armPt(t), [dx, dy] = armTan(t), len = Math.hypot(dx, dy) || 1;
      const w = (w0 + (w1 - w0) * i / n) / 2, nx = -dy / len * w, ny = dx / len * w;
      A.push(r1(x + nx) + ' ' + r1(y + ny)); B.push(r1(x - nx) + ' ' + r1(y - ny));
    }
    return 'M' + A.join(' L') + ' L' + B.reverse().join(' L') + ' Z';
  }
  const ARM_SKIN = tube(-0.04, 1, 23, 18);
  const HAND = ell(131, 442, 10.5, 12.5);
  const pair = d => [d, mirrorPath(d)];

  /* ---------- the look ---------- */
  function ctxFor(s, uid) {
    const ctx = { s, uid, defs: [] };
    const skin = byId(SKINS, s.skin).c;
    ctx.skin = skin;
    ctx.skinLine = mix(skin, LINE, PAINT['body-head'] ? 0.37 : 0.55);
    ctx.skinShade = shade(skin, 0.14);
    const hc = byId(HAIR_COLORS, s.hairColor);
    ctx.hairPaintOpacity = hc.grad ? 1 : Math.min(1, 0.55 + lum(hc.c) * 1.5);
    if (hc.grad) {
      const gid = uid + '-hair';
      ctx.defs.push(`<linearGradient id="${gid}" gradientUnits="userSpaceOnUse" x1="0" y1="60" x2="0" y2="430">` +
        hc.grad.map((c, i) => `<stop offset="${r1(i / (hc.grad.length - 1))}" stop-color="${c}"/>`).join('') + '</linearGradient>');
      ctx.hair = `url(#${gid})`; ctx.hairShade = 'rgba(80,40,90,0.25)'; ctx.brow = '#8A5A6E';
    } else {
      ctx.hair = hc.c;
      ctx.hairShade = lum(hc.c) < 0.3 ? tint(hc.c, 0.22) : shade(hc.c, 0.22);
      ctx.brow = lum(hc.c) < 0.3 ? hc.c : shade(hc.c, lum(hc.c) > 0.8 ? 0.45 : 0.3);
    }
    const fab = (colorKey, patternKey, slot) => {
      const c = byId(FABRICS, s[colorKey]).c;
      const k = { c, dark: shade(c, 0.16), light: tint(c, 0.5), over: null };
      const p = patternKey && s[patternKey];
      if (p && p !== 'plain') { const id = `${uid}-${slot}`; ctx.defs.push(patternDef(id, p, c)); k.over = `url(#${id})`; }
      return k;
    };
    const dress = s.outfit === 'dress';
    ctx.top = fab('topColor', dress ? null : 'topPattern', 'pt');
    ctx.bottom = fab('bottomColor', dress ? null : 'bottomPattern', 'pb');
    ctx.dress = fab('dressColor', dress ? 'dressPattern' : null, 'pd');
    ctx.shoe = fab('shoeColor'); ctx.hat = fab('hatColor'); ctx.bling = fab('bling');
    for (const key of SPARKLE) ctx[key] = fab(key + 'Color');
    const wing = byId(WING_COLORS, s.wingColor);
    ctx.wing = { c: wing.c, grad: wing.grad, dark: shade(wing.c, 0.16), light: tint(wing.c, 0.5) };
    if (s.wings !== 'none' && s.wingPattern !== 'plain') {
      ctx.defs.push(patternDef(uid + '-pw', s.wingPattern, wing.c, { rainbow: !!wing.grad, big: { stripes: 1.3, checks: 1.4, dots: 1.5 }[s.wingPattern] || 1.6 }));
      ctx.wing.over = `url(#${uid}-pw)`;
    }
    return ctx;
  }

  /* ---------- hair ---------- */
  const FRINGES = [
    { id: 'bangs', name: 'Bangs', d: 'M122 160 C112 98 150 56 200 56 C250 56 288 98 278 160 C272 144 266 130 258 120 C256 130 252 136 246 140 C242 126 236 116 228 110 C222 124 214 132 202 136 C202 124 196 114 188 108 C182 122 172 132 158 136 C158 128 154 120 148 116 C140 126 128 142 122 160 Z' },
    { id: 'side', name: 'Side sweep', d: 'M122 162 C112 98 152 56 204 56 C254 56 288 100 278 162 C272 138 262 118 246 106 C230 126 196 138 156 134 C142 140 130 150 122 162 Z' },
    { id: 'middle', name: 'Middle part', d: 'M122 174 C112 100 154 56 200 58 C246 56 288 100 278 174 C268 138 250 110 206 98 L200 90 L194 98 C150 110 132 138 122 174 Z' },
  ];
  const BACK = {
    long: 'M200 54 C140 54 110 98 112 154 C106 244 104 330 110 424 C150 438 250 438 290 424 C296 330 294 244 288 154 C290 98 260 54 200 54 Z',
    wavy: 'M200 54 C138 54 110 98 112 152 C100 190 120 220 106 260 C94 300 118 330 104 370 C96 400 112 420 122 438 C140 428 150 446 168 438 C186 448 214 448 232 438 C250 446 260 428 278 438 C288 420 304 400 296 370 C282 330 306 300 294 260 C280 220 300 190 288 152 C290 98 262 54 200 54 Z',
    bob: 'M200 54 C140 54 112 98 114 154 C114 198 116 232 124 254 C150 266 250 266 276 254 C284 232 286 198 286 154 C288 98 260 54 200 54 Z',
    cap: 'M200 54 C140 54 112 98 116 160 C118 190 126 208 136 218 L264 218 C274 208 282 190 284 160 C288 98 260 54 200 54 Z',
  };
  const LOCK = {
    long: 'M124 124 C112 176 114 240 122 304 C132 312 146 306 150 296 C144 244 140 186 148 132 Z',
    wavy: 'M124 124 C108 168 128 196 114 232 C104 264 126 284 118 314 C132 322 148 314 150 302 C140 274 154 250 142 220 C134 190 150 164 148 132 Z',
    bob: 'M124 124 C114 166 114 214 122 252 C130 262 146 258 152 248 C144 214 140 174 148 132 Z',
    wisp: 'M124 128 C118 150 118 176 124 196 C130 196 136 190 138 182 C134 164 136 146 144 134 Z',
  };
  const CURLS_BACK = [[200, 54, 36], [158, 60, 33], [242, 60, 33], [124, 88, 32], [276, 88, 32], [106, 128, 32], [294, 128, 32],
    [98, 172, 32], [302, 172, 32], [102, 216, 31], [298, 216, 31], [110, 256, 29], [290, 256, 29], [124, 290, 27], [276, 290, 27],
    [148, 304, 22], [252, 304, 22]];
  const CURLY_CAP = 'M124 168 C112 100 152 58 200 58 C248 58 288 100 276 168 C268 140 254 122 236 114 C214 124 186 124 164 114 C146 122 132 140 124 168 Z';
  const CURLS_FRONT = [[148, 114, 17], [174, 104, 18], [200, 100, 18], [226, 104, 18], [252, 114, 17], [130, 142, 14], [270, 142, 14]];
  const HAIRS = list([
    ['long', 'Long'], ['wavy', 'Wavy'], ['bob', 'Bob'], ['pigtails', 'Pigtails'],
    ['ponytail', 'Ponytail'], ['buns', 'Space buns'], ['plaits', 'Plaits'], ['curly', 'Curly'],
    ['side-plait', 'Side plait'], ['mermaid', 'Mermaid'], ['ringlets', 'Ringlets'], ['half-up', 'Half up'],
    ['ballet-bun', 'Ballet bun'], ['puffs', 'Puffs'], ['beads', 'Beads'], ['short', 'Short'], ['crop', 'Crop'],
    ['pixie', 'Pixie'], ['spiky', 'Spiky'], ['fluffy', 'Fluffy curls'], ['slick', 'Side part'],
  ]);
  // The newer styles are lists of shapes: behind her head, then in front of her shoulders. Lines are the strands
  // drawn when there is no painting. Ties and beads use their own colour and always go on top.
  const chain = (n, at) => Array.from({ length: n }, (_, i) => at(i, i / (n - 1)));
  const drop = (n, x, y, step, rx, ry, sway = 0) => chain(n, i => [r1(x + (i % 2 ? sway : -sway)), r1(y + i * step), rx, ry]);
  const lumps = spots => spots.map(([x, y, rx, ry]) => ell(x, y, rx, ry));
  const dips = spots => spots.map(([x, y, rx, ry]) => `M${r1(x - rx * 0.8)} ${r1(y - ry * 0.3)} Q${x} ${r1(y + ry * 0.8)} ${r1(x + rx * 0.8)} ${r1(y - ry * 0.1)}`).join(' ');
  const SIDE_PLAIT = chain(9, (i, t) => [r1(278 - 34 * t * t), 226 + 22 * i, r1(17 - 4 * t), r1(15 - 2.5 * t)]);
  const CAP_UP = 'M200 54 C140 54 112 98 117 158 C119 178 126 190 136 198 L264 198 C274 190 281 178 283 158 C288 98 260 54 200 54 Z';
  const lean = (spots, x0, x1) => spots.map(([x, y, rx, ry], i) => [r1(x + x0 + (x1 - x0) * Math.min(1, i / 5)), y, rx, ry]);  // out from her head, then straight down
  const RINGLETS = [lean(drop(12, 104, 118, 19, 14, 12, 3), 20, 0), drop(11, 126, 180, 19, 14, 12, -3), drop(9, 150, 214, 19, 14, 12, 3)].flat();
  const RINGLET_LOCK = drop(9, 132, 146, 18, 11, 10.5, 2.5);
  const BEADED = [lean(drop(20, 105, 122, 12.5, 6.5, 7.5), 17, 0), ...[[121, 200, 16], [137, 208, 15], [153, 214, 16]].map(([x, y, n]) => drop(n, x, y, 12.5, 6.5, 7.5))];
  const BEADED_LOCK = drop(12, 128, 156, 12.5, 6.5, 7.5);
  const HAIR_PUFF = [[104, 86, 33], ...chain(11, i => { const a = i * Math.PI * 2 / 11; return [r1(104 + 29 * Math.cos(a)), r1(86 + 29 * Math.sin(a)), 14]; })].map(([x, y, r]) => circ(x, y, r));
  const bead = (x, y, c) => C(x, y, 5.2, c, { stroke: LINE, w: 1.8 });
  const beadEnd = (spots, k) => { const [x, y] = spots[spots.length - 1]; return bead(x, y + 9, k.c) + bead(x, y + 19, k.light); };
  const BUN_TIE = (y, k) => E(200, y, 21, 6.5, k.c, { stroke: LINE, w: 2.4 });
  const STYLES = {
    'side-plait': {
      back: [CAP_UP, 'M252 120 C294 148 302 200 292 236 C282 252 256 248 248 226 Z'],
      locks: [...pair(LOCK.wisp), ...lumps(SIDE_PLAIT), 'M234 410 C228 432 238 446 246 454 C258 446 264 430 256 410 Z'],
      lockLines: SIDE_PLAIT.map(([x, y, rx], i) => `M${r1(x - rx * 0.8)} ${y - (i % 2 ? 6 : -4)} Q${x} ${y + 6} ${r1(x + rx * 0.8)} ${y - (i % 2 ? -4 : 6)}`).join(' '),
      frontTies: k => E(245, 415, 12, 7, k.c, { stroke: LINE, w: 2.4 }),
    },
    mermaid: {
      back: ['M200 54 C136 54 106 98 108 152 C92 196 114 230 98 276 C82 322 108 352 90 400 C80 436 96 466 112 488 C126 476 138 492 156 482 C172 498 188 486 200 494 C212 486 228 498 244 482 C262 492 274 476 288 488 C304 466 320 436 310 400 C292 352 318 322 302 276 C286 230 308 196 292 152 C294 98 264 54 200 54 Z'],
      backLines: 'M110 290 C98 330 118 366 104 410 C98 436 106 456 116 470 M290 290 C302 330 282 366 296 410 C302 436 294 456 284 470 M132 300 C120 350 138 390 128 440 M268 300 C280 350 262 390 272 440',
      locks: pair('M124 124 C106 170 128 200 112 240 C100 278 126 304 114 344 C108 366 122 384 134 390 C148 380 154 364 150 346 C140 308 156 268 144 226 C134 190 150 164 148 132 Z'),
      lockLines: 'M132 150 C122 190 138 214 126 250 C116 284 138 310 128 350 M268 150 C278 190 262 214 274 250 C284 284 262 310 272 350',
    },
    ringlets: {
      back: [BACK.cap, ...lumps(RINGLETS).flatMap(pair)], backLines: pair(dips(RINGLETS)).join(' '),
      locks: [...pair(LOCK.wisp), ...lumps(RINGLET_LOCK).flatMap(pair)], lockLines: pair(dips(RINGLET_LOCK)).join(' '),
    },
    'half-up': {
      back: ['M200 54 C140 54 110 98 112 154 C104 230 94 320 110 398 C122 422 150 426 168 412 C190 426 210 426 232 412 C250 426 278 422 290 398 C306 320 296 230 288 154 C290 98 260 54 200 54 Z', circ(200, 38, 25)],
      backLines: 'M184 40 C186 24 212 24 214 40 C214 50 200 52 196 44 M126 250 C116 310 118 360 128 402 M274 250 C284 310 282 360 272 402 M144 280 C138 330 140 370 148 408 M256 280 C262 330 260 370 252 408',
      locks: pair(LOCK.wisp), frontTies: k => BUN_TIE(60, k),
    },
    'ballet-bun': {
      back: [CAP_UP, circ(200, 32, 32)], backLines: 'M176 36 C178 12 218 10 222 34 C222 50 196 54 190 40 C190 30 206 28 208 36',
      locks: pair(LOCK.wisp), frontTies: k => BUN_TIE(60, k),
    },
    puffs: {
      back: [CAP_UP, ...HAIR_PUFF.flatMap(pair)], backLines: pair('M82 74 C84 62 98 62 98 74 M104 60 C108 50 122 54 118 66 M84 98 C80 110 96 114 98 102 M108 92 C108 80 124 82 122 94 M106 116 C112 124 124 118 120 108').join(' '),
      locks: pair(LOCK.wisp), frontTies: k => both(E(131, 101, 7, 12, k.c, { stroke: LINE, w: 2.4, t: 'rotate(28 131 101)' })),
    },
    beads: {
      back: [CAP_UP, ...BEADED.flatMap(lumps).flatMap(pair)], backLines: pair(BEADED.map(dips).join(' ')).join(' '),
      backTies: k => both(BEADED.map(spots => beadEnd(spots, k)).join('')),
      locks: [...pair(LOCK.wisp), ...lumps(BEADED_LOCK).flatMap(pair)], lockLines: pair(dips(BEADED_LOCK)).join(' '),
      frontTies: k => both(beadEnd(BEADED_LOCK, k)),
    },
    crop: {
      back: ['M200 49 C140 49 108 93 117 157 C119 176 132 186 140 192 L260 192 C268 186 281 176 283 157 C292 93 260 49 200 49 Z'],
      locks: pair('M119 126 C116 139 120 151 133 163 C131 151 139 140 142 117 Z'),
    },
    short: {
      back: ['M200 51 C134 51 105 98 110 150 C110 170 106 184 96 194 C107 198 117 195 124 189 C122 201 117 210 109 217 C124 220 138 213 145 201 L255 201 C262 213 276 220 291 217 C283 210 278 201 276 189 C283 195 293 198 304 194 C294 184 290 170 290 150 C295 98 266 51 200 51 Z'],
      locks: pair(LOCK.wisp),
    },
    pixie: {
      back: ['M200 44 C132 44 102 90 110 144 C108 158 114 172 126 178 C130 166 134 156 138 152 L262 152 C266 156 270 166 274 178 C286 172 292 158 290 144 C298 90 268 44 200 44 Z'],
      locks: pair('M114 114 C106 132 108 152 124 168 C126 152 132 136 138 116 Z'),
    },
    spiky: {
      // Playful angled boyish tufts mostly on the top and crown, tapering neatly above the ears.
      back: ['M120 156 L112 132 L117 118 L108 98 L124 88 L120 62 L144 62 L148 36 L172 50 L188 26 L206 46 L226 24 L236 48 L260 36 L262 60 L284 64 L276 88 L292 98 L283 118 L288 132 L280 156 L266 156 L134 156 Z'],
      locks: pair('M118 122 C114 136 118 148 126 158 C132 146 136 134 138 118 Z'),
    },
    fluffy: {
      back: [CAP_UP, ...[[200, 52, 26], [164, 58, 25], [236, 58, 25], [132, 82, 24], [268, 82, 24], [116, 114, 22], [284, 114, 22], [116, 146, 19], [284, 146, 19]].map(([x, y, r]) => circ(x, y, r))],
      locks: [...pair('M121 124 C118 136 121 148 128 156 C133 146 136 134 139 118 Z')],
    },
    slick: {
      // Sculpted taller swept quiff on top with neat tapered sides high above the ears.
      back: ['M126 152 C118 124 116 90 128 64 C144 36 176 26 210 26 C244 26 264 42 272 60 C282 78 286 118 274 152 L262 152 C264 134 260 116 254 108 C230 122 170 122 146 108 C140 116 136 134 138 152 Z'],
      locks: pair('M120 120 C118 132 120 142 126 150 C131 140 135 128 137 114 Z'),
    },
  };

  function braid(ctx) {
    const ds = [];
    for (let i = 0; i < 9; i++) ds.push(ell(r1(134 + 10 * i / 8), 206 + 24 * i, 14, 13.5));
    let m = union(ds, ctx.hair);
    for (let i = 0; i < 9; i++) {
      const x = r1(134 + 10 * i / 8), y = 206 + 24 * i;
      m += L(`M${x - 10} ${y - 6} C${x - 4} ${y + 2} ${x + 4} ${y + 4} ${x + 11} ${y + 2}`, ctx.hairShade, 2.2);
    }
    m += E(145, 412, 10, 6.5, ctx.bling.c, { stroke: LINE, w: 2.4 });
    m += P('M136 416 C136 436 154 436 154 416 Z', ctx.hair);
    return m;
  }

  function backHair(ctx) {
    const st = ctx.s.hair, h = ctx.hair, sh = ctx.hairShade;
    const paint = paintLayer(`hair-${st}-back`, ctx.hairPaintOpacity);
    const outline = paint ? hairOutline(ctx) : {};
    const style = STYLES[st];
    if (style) {
      return union(style.back, h, outline) + (paint || !style.backLines ? '' : L(style.backLines, sh, 2.2, 0.8)) +
        paint + (style.backTies ? style.backTies(ctx.bling) : '');
    }
    let m = '';
    let ties = '';
    if (st === 'long' || st === 'wavy' || st === 'bob') {
      m += union([BACK[st]], h, outline);
      if (st !== 'bob' && !paint) {
        m += L('M138 210 C130 290 130 360 136 424', sh, 2.5, 0.8) + L('M262 210 C270 290 270 360 264 424', sh, 2.5, 0.8);
        m += L('M122 260 C118 330 120 380 124 420', sh, 2, 0.6) + L('M278 260 C282 330 280 380 276 420', sh, 2, 0.6);
      }
    } else if (st === 'curly') {
      m += union([ell(200, 180, 98, 118)].concat(CURLS_BACK.map(([x, y, r]) => circ(x, y, r))), h, outline);
      if (!paint) for (const [x, y, r] of CURLS_BACK) m += L(`M${x - r * 0.45} ${y + r * 0.1} C${x - r * 0.3} ${y - r * 0.5} ${x + r * 0.4} ${y - r * 0.4} ${x + r * 0.35} ${y + r * 0.2}`, sh, 2.2, 0.8);
    } else {
      m += union([BACK.cap], h, outline);
      if (st === 'pigtails') {
        const tail = 'M126 132 C92 128 66 164 70 222 C74 276 94 316 116 340 C114 300 112 268 124 232 C132 204 138 168 130 140 Z';
        m += union(pair(tail), h, outline);
        if (!paint) m += both(L('M110 170 C92 210 90 260 104 312', sh, 2.2, 0.8));
        ties = both(E(128, 138, 8, 11, ctx.bling.c, { stroke: LINE, w: 2.4 }));
      } else if (st === 'ponytail') {
        const tail = 'M244 66 C300 50 334 112 320 196 C312 254 324 304 300 356 C290 318 274 292 272 242 C270 192 268 132 244 88 Z';
        m += union([tail], h, outline);
        if (!paint) m += L('M292 110 C306 170 296 250 302 320', sh, 2.2, 0.8);
      } else if (st === 'buns') {
        m += union([circ(146, 64, 30), circ(254, 64, 30)], h, outline);
        if (!paint) m += both(L('M134 58 C140 42 160 46 160 62 C160 74 146 76 142 66', sh, 2.4, 0.85));
      }
    }
    return m + paint + ties;
  }

  // part: undefined = all of it; 'fringe' or 'locks' = just that piece, flat (the art tools use these as masks).
  function frontHair(ctx, part) {
    const st = ctx.s.hair, h = ctx.hair, sh = ctx.hairShade;
    const style = STYLES[st];
    if (part === 'fringe') return st === 'curly' ? '' : union([byId(FRINGES, ctx.s.fringe).d], h);
    if (part === 'locks') {
      if (style) return union(style.locks, h);
      if (st === 'curly') return union([CURLY_CAP].concat(CURLS_FRONT.map(([x, y, r]) => circ(x, y, r))), h);
      return union(pair(LOCK[st] || LOCK.wisp), h) + (st === 'plaits' ? both(braid(ctx)) : '');
    }
    const locksPaint = paintLayer(`hair-${st}-locks`, ctx.hairPaintOpacity);
    const fringePaint = st === 'curly' ? '' : paintLayer(`fringe-${ctx.s.fringe}`, ctx.hairPaintOpacity);
    const outline = locksPaint || fringePaint ? hairOutline(ctx) : {};
    let m = '';
    if (st === 'curly') {
      m += union([CURLY_CAP].concat(CURLS_FRONT.map(([x, y, r]) => circ(x, y, r))), h, outline);
      if (!locksPaint) for (const [x, y, r] of CURLS_FRONT) m += L(`M${x - r * 0.45} ${y + r * 0.1} C${x - r * 0.3} ${y - r * 0.5} ${x + r * 0.4} ${y - r * 0.4} ${x + r * 0.35} ${y + r * 0.2}`, sh, 2, 0.8);
    } else {
      const fr = byId(FRINGES, ctx.s.fringe);
      const lock = LOCK[st] || LOCK.wisp;
      m += union([fr.d].concat(style ? style.locks : pair(lock)), h, outline);
      if (style && style.lockLines && !locksPaint) m += L(style.lockLines, sh, 2, 0.8);
      if (!fringePaint) m += L('M200 62 C194 80 188 96 186 106', sh, 2.2, 0.7) + L('M224 64 C234 80 240 96 242 110', sh, 2.2, 0.7) + L('M174 66 C164 80 156 96 152 110', sh, 2.2, 0.7);
      if (!locksPaint && !style) m += both(L('M134 140 C128 170 128 200 130 230', sh, 2, 0.6));
    }
    if (!fringePaint && !(st === 'curly' && locksPaint)) m += L('M150 82 C172 68 228 68 250 82', '#FFFFFF', 6, 0.3);
    if (st === 'plaits') m += both(braid(ctx));
    m += locksPaint + fringePaint;
    if (st === 'ponytail') m += E(250, 70, 11, 8, ctx.bling.c, { stroke: LINE, w: 2.4, t: 'rotate(35 250 70)' });
    if (style && style.frontTies) m += style.frontTies(ctx.bling);
    return m;
  }

  /* ---------- face ---------- */
  const EYES = list([['sparkle', 'Sparkle'], ['star', 'Star'], ['heart', 'Heart'], ['happy', 'Happy'], ['wink', 'Wink'], ['sleepy', 'Sleepy'],
    ['lashes', 'Long lashes'], ['snow', 'Snowflake'], ['flower', 'Flower'], ['galaxy', 'Galaxy'], ['kitty', 'Kitty'], ['wow', 'Wow'], ['bright', 'Bright']]);
  const MOUTHS = list([['smile', 'Smile'], ['grin', 'Big smile'], ['o', 'Ooh'], ['cat', 'Kitty'], ['tongue', 'Cheeky'], ['pout', 'Lipstick'],
    ['laugh', 'Laughing'], ['tooth', 'Wobbly tooth'], ['kiss', 'Kiss'], ['smirk', 'Sneaky'], ['bubble', 'Bubblegum'], ['fangs', 'Little fangs']]);
  const CHEEKS = list([['blush', 'Blush'], ['none', 'None'], ['freckles', 'Freckles'], ['hearts', 'Hearts'], ['stars', 'Stars'],
    ['snowflakes', 'Snowflakes'], ['flowers', 'Flowers'], ['butterflies', 'Butterflies'], ['rainbows', 'Rainbows'], ['gems', 'Gems'], ['whiskers', 'Whiskers']]);

  function eyeOpen(cx, cy, col, kind, skin) {
    // Under paint, the upper lash is a slim guide line and the brush supplies the separate lashes.
    const painted = !!PAINT['eyes-' + kind];
    let m = E(cx, cy + 1, 14.5, 17, '#FFFFFF');
    if (kind === 'wow') m += E(cx, cy + 2, 9, 11, col, { stroke: shade(col, 0.35), w: 1.6 }) + E(cx, cy + 2, 4.5, 5.5, DARK);
    else {
      m += E(cx, cy + 3, 12, 15, col, { stroke: shade(col, 0.35), w: 1.6 });
      if (!painted) m += E(cx, cy + 9, 9, 6, tint(col, 0.5), { op: 0.7 });
      m += kind === 'heart' ? F(heart(cx, cy + 4, 6.5), DARK) : kind === 'kitty' ? E(cx, cy + 3, 3.2, 11, DARK)
        : kind === 'flower' ? [0, 1, 2, 3, 4].map(i => C(r1(cx + Math.sin(i * 1.2566) * 4.4), r1(cy + 4 - Math.cos(i * 1.2566) * 4.4), 3.4, DARK)).join('') + C(cx, cy + 4, 3, DARK)
        : E(cx, cy + 3, 6, 8, DARK);
    }
    if (kind === 'star') m += F(sparkle(cx + 4.5, cy - 3, 6.5), '#FFFFFF');
    else if (kind === 'snow') m += flake(cx + 3, cy - 1, 7.5, '#FFFFFF', 1.7);
    else if (kind === 'galaxy') m += F(sparkle(cx + 4.5, cy - 3, 6), '#FFFFFF') + F(sparkle(cx - 5.5, cy + 1, 3.6), '#FFFFFF') + F(sparkle(cx + 4, cy + 11, 3.2), '#FFFFFF') + C(cx - 1, cy - 7, 1.2, '#FFFFFF');
    else m += kind === 'wow' ? C(cx + 3.5, cy - 2.5, 3, '#FFFFFF') : C(cx + 4.5, cy - 3, kind === 'flower' ? 3.2 : 4.2, '#FFFFFF');
    m += C(cx - 4.5, cy + 9, 2, '#FFFFFF', { op: 0.9 });
    if (kind === 'lashes') m += L(`M${cx - 15} ${cy - 8} L${cx - 22} ${cy - 13} M${cx - 11.5} ${cy - 12.5} L${cx - 17} ${cy - 20} M${cx - 6} ${cy - 16} L${cx - 8.5} ${cy - 24}`, DARK, 2.6);
    if (kind === 'kitty') m += L(`M${cx - 15} ${cy - 7} L${cx - 23} ${cy - 13}`, DARK, 3);
    if (kind === 'sleepy') {
      m += F(`M${cx - 17} ${cy - 1} C${cx - 17} ${cy - 23} ${cx + 17} ${cy - 23} ${cx + 17} ${cy - 1} C${cx + 8} ${cy - 6} ${cx - 8} ${cy - 6} ${cx - 17} ${cy - 1} Z`, skin);
      m += L(`M${cx + 16} ${cy - 1} C${cx + 8} ${cy - 7} ${cx - 8} ${cy - 7} ${cx - 17} ${cy}`, DARK, painted ? 2.8 : 4);
      if (!painted) m += L(`M${cx - 16} ${cy} L${cx - 21} ${cy - 4}`, DARK, 3);
    } else {
      m += L(`M${cx + 15} ${cy - 6} C${cx + 9} ${cy - 18} ${cx - 9} ${cy - 19} ${cx - 16} ${cy - 8}`, DARK, painted ? 2.8 : 4.2);
      if (!painted) m += L(`M${cx - 15} ${cy - 8} L${cx - 21} ${cy - 13}`, DARK, 3);
    }
    if (!painted) m += L(`M${cx - 11} ${cy + 18} Q${cx} ${cy + 21} ${cx + 9} ${cy + 18}`, shade(col, 0.3), 1.5, 0.35);
    return m;
  }
  function eyeShut(cx, cy) {
    return L(`M${cx - 14} ${cy + 4} C${cx - 7} ${cy - 9} ${cx + 7} ${cy - 9} ${cx + 14} ${cy + 4}`, DARK, PAINT['eyes-happy'] ? 3.2 : 4.2) +
      L(`M${cx - 13} ${cy + 2} L${cx - 19} ${cy - 2}`, DARK, 3);
  }
  function eyes(ctx) {
    const kind = ctx.s.eyes, col = byId(EYE_COLORS, ctx.s.eyeColor).c;
    // Each painting is her left-hand eye in the frame; the other one is its mirror image.
    const open = k => eyeOpen(170, 168, col, k, ctx.skin) + paintLayer('eyes-' + k);
    const shut = () => eyeShut(170, 170) + paintLayer('eyes-happy');
    if (kind === 'happy') return both(shut());
    if (kind === 'wink') return open('sparkle') + `<g transform="${MIRROR}">${shut()}</g>`;
    return both(open(kind));
  }
  function mouth(ctx) {
    const lip = byId(LIPS, ctx.s.lips).c;
    // Natural lips: rosy on light skin, darker on brown skin, and lighter on deep skin, so her smile always shows.
    const lipLine = ctx.s.lips !== 'natural' ? shade(lip, 0.12) : deep(ctx.skin) ? mix(ctx.skin, '#F0929E', 0.62)
      : lum(ctx.skin) < 0.7 ? mix(ctx.skin, '#521029', 0.78) : mix(ctx.skin, '#9C3F57', 0.7);
    const inside = '#8E3B55';
    switch (ctx.s.mouth) {
      case 'grin': return P('M187 205 C190 221 210 221 213 205 C204 208 196 208 187 205 Z', inside, { stroke: lipLine, w: 2.6 }) +
        F('M193 215 C196 211 204 211 207 215 C204 219 196 219 193 215 Z', '#F48FA8');
      case 'o': return E(200, 211, 5, 6, inside, { stroke: lipLine, w: 2.2 });
      case 'cat': return L('M189 206 C191 212 197 213 200 207 C203 213 209 212 211 206', lipLine, 3);
      case 'tongue': return P('M200 210 C200 221 210 221 210 210 Z', '#F48FA8', { stroke: lipLine, w: 2 }) + L('M189 207 C195 213 205 213 211 207', lipLine, 3);
      case 'pout': {
        const fill = ctx.s.lips === 'natural' ? mix(ctx.skin, '#E07A8C', 0.6) : lip;
        return P('M188 208 C192 202 197 203 200 205.5 C203 203 208 202 212 208 C206 210.5 194 210.5 188 208 Z', fill, { stroke: shade(fill, 0.25), w: 1.6 }) +
          P('M188 208 C193 217 207 217 212 208 C206 210.5 194 210.5 188 208 Z', fill, { stroke: shade(fill, 0.25), w: 1.6 }) +
          E(204, 212.5, 3, 1.5, '#FFFFFF', { op: 0.6 });
      }
      case 'kiss': {
        const fill = ctx.s.lips === 'natural' ? mix(ctx.skin, '#E07A8C', 0.6) : lip;
        return P(heart(200, 208, 6.6), fill, { stroke: shade(fill, 0.25), w: 1.6 }) + L('M194.5 207 Q200 209.5 205.5 207', shade(fill, 0.3), 1.4) + E(203.5, 205, 1.8, 1, '#FFFFFF', { op: 0.7 });
      }
      case 'laugh': return P('M185 203 C187 225 213 225 215 203 C206 206 194 206 185 203 Z', inside, { stroke: lipLine, w: 2.6 }) +
        F('M188 205 C195 207 205 207 212 205 L211 209.5 C204 211 196 211 189 209.5 Z', '#FFFFFF') + F('M192 216.5 C195 211.5 205 211.5 208 216.5 C204 220.5 196 220.5 192 216.5 Z', '#F48FA8');
      case 'tooth': return P('M186 204 C189 222 211 222 214 204 C205 207.5 195 207.5 186 204 Z', inside, { stroke: lipLine, w: 2.6 }) +
        F('M189 206 C192 207 194.5 207.3 197 207.4 L197 212.5 C194.5 212.5 192 212 190.5 211.3 Z M203 207.4 C205.5 207.3 208 207 211 206 L209.5 211.3 C208 212 205.5 212.5 203 212.5 Z', '#FFFFFF');
      case 'smirk': return L('M189 209 C197 213 207 211.5 212 203', lipLine, 3) + L('M216 199.5 C217.6 201.5 217.6 204 216.6 206', lipLine, 1.8);
      case 'bubble': return L('M192 204 C196 201.5 204 201.5 208 204', lipLine, 3) + C(200, 214, 11.5, '#FF9CC8', { stroke: '#D9628F', w: 1.8 }) + E(196, 209.5, 3.4, 2.4, '#FFFFFF', { op: 0.85 });
      case 'fangs': return P('M191.5 208.5 L194 214.5 L197 210.5 Z M208.5 208.5 L206 214.5 L203 210.5 Z', '#FFFFFF', { stroke: lipLine, w: 1.2 }) + L('M188 205.5 C194 212.5 206 212.5 212 205.5', lipLine, 3);
      default: return L('M189 206 C195 213 205 213 211 206', lipLine, 3);
    }
  }
  // A soft pink glow on both cheeks. Drawn in doll coordinates so it stays inside the face.
  function cheekGlow(ctx, flat, strength) {
    if (!PAINT['body-head']) return both(E(154, 198, 13, 7, '#FF8FAB', { op: flat }));
    const id = ctx.uid + '-blush';
    ctx.defs.push(`<radialGradient id="${id}"><stop offset="0" stop-color="#FF8FAB" stop-opacity="${strength}"/><stop offset="1" stop-color="#FF8FAB" stop-opacity="0"/></radialGradient>`);
    return E(154, 197, 17, 10, `url(#${id})`) + E(246, 197, 17, 10, `url(#${id})`);
  }
  function cheeks(ctx) {
    switch (ctx.s.cheeks) {
      // Painted blush brings its own pink, so only a hint sits beneath it.
      case 'blush': return PAINT['cheeks-blush'] ? both(E(154, 197, 15, 8.5, '#FF8FAB', { op: 0.16 })) : cheekGlow(ctx, 0.42, 0.58);
      case 'freckles': return cheekGlow(ctx, 0.2, 0.34) +
        both([[148, 192], [156, 197], [163, 191], [153, 201], [143, 199]].map(([x, y]) => C(x, y, 1.7, shade(ctx.skin, 0.4), { op: 0.75 })).join(''));
      case 'hearts': return cheekGlow(ctx, 0.25, 0.42) + both(F(heart(153, 196, 5.5), '#FF6F9F', 0.9));
      case 'stars': return cheekGlow(ctx, 0.25, 0.42) + both(P(star(153, 196, 7, 3, 5), '#FFD45C', { w: 1.2, stroke: '#E0A92E' }));
      case 'snowflakes': return cheekGlow(ctx, 0.25, 0.42) + both(flake(153, 196, 8, '#4F9FDB', 2) + flake(153, 196, 7.4, '#EAF7FF', 0.9));
      case 'flowers': return cheekGlow(ctx, 0.25, 0.42) + both([0, 1, 2, 3, 4].map(i => C(r1(153 + Math.sin(i * 1.2566) * 4.2), r1(196 - Math.cos(i * 1.2566) * 4.2), 3.4, '#FF8FBE', { stroke: '#D9628F', w: 0.9 })).join('') + C(153, 196, 2.6, '#FFD45C'));
      case 'butterflies': return cheekGlow(ctx, 0.2, 0.34) + both(P('M153 197 C150 188 142 187 143 193 C143 197 149 198 153 197 C149 199 146 203 149 205 C152 206 153 201 153 197 C153 201 154 206 157 205 C160 203 157 199 153 197 C157 198 163 197 163 193 C164 187 156 188 153 197 Z', '#B58BF0', { stroke: '#7A53BE', w: 1.2 }) + L('M153 192 L153 203', '#5B3E93', 1.6));
      case 'rainbows': return cheekGlow(ctx, 0.2, 0.34) + both([[10, '#FF7F8F'], [7.6, '#FFC24D'], [5.2, '#5DC98A'], [2.8, '#5AA9EC']].map(([r, c]) => L(`M${r1(155 - r)} 201 C${r1(155 - r)} ${r1(201 - r * 1.33)} ${r1(155 + r)} ${r1(201 - r * 1.33)} ${r1(155 + r)} 201`, c, 2.4)).join(''));
      case 'gems': return cheekGlow(ctx, 0.2, 0.34) + both([[147, 190, 4.2, '#7FD3F2'], [156, 195, 5, '#FF9CC8'], [148, 201, 3.6, '#C6A2F5']].map(([x, y, s, c]) => P(`M${x} ${r1(y - s)} L${r1(x + s * 0.8)} ${y} L${x} ${r1(y + s)} L${r1(x - s * 0.8)} ${y} Z`, c, { stroke: shade(c, 0.35), w: 1 }) + C(r1(x - s * 0.2), r1(y - s * 0.3), 1, '#FFFFFF')).join(''));
      case 'whiskers': return cheekGlow(ctx, 0.3, 0.5) + both(L('M155 193 L137 188 M155 198 L135 198 M155 203 L138 208', deep(ctx.skin) ? tint(ctx.skin, 0.55) : shade(ctx.skin, 0.62), 2));
      default: return '';
    }
  }
  function head(ctx) {
    const sk = ctx.skin, sl = ctx.skinLine;
    return both(P('M131 158 C118 154 112 176 121 187 C125 193 132 191 134 186 Z', sk, { stroke: sl }) + L('M125 168 C121 173 123 180 127 182', sl, 2, 0.7)) +
      P(FACE, sk, { stroke: sl });
  }
  // part: undefined = the whole face; or one piece on its own (the art tools use these as masks).
  function face(ctx, part) {
    // Brown brows melt into brown skin, so there they go nearly black. On deep skin her nose catches the light instead of a shadow.
    const brow = lum(ctx.skin) < 0.5 && Math.abs(lum(ctx.brow) - lum(ctx.skin)) < 0.16 ? mix(ctx.skin, '#1B1014', 0.88) : ctx.brow;
    const noseLine = deep(ctx.skin) ? tint(ctx.skin, 0.3) : ctx.skinLine;
    const s = ctx.s, pieces = {
      cheeks: () => cheeks(ctx) + paintLayer('cheeks-' + s.cheeks),
      brows: () => both(PAINT.nose ? F('M154.5 141.5 C160 133.6 172 131.2 182.6 135 C184.6 136 184 139 181.8 138.6 C172 136 163.5 137 155.6 142.2 C154.8 142.6 154.2 142 154.5 141.5 Z', brow, 0.88)
        : L('M156 140 C162 134 172 133 182 137', brow, 3.2)),
      nose: () => L('M197 193 Q200 196 203 193', noseLine, PAINT.nose ? 1.8 : 2.4) + paintLayer('nose'),
      eyes: () => eyes(ctx),
      mouth: () => mouth(ctx) + paintLayer('mouth-' + s.mouth),
    };
    return part ? pieces[part]() : Object.values(pieces).map(draw => draw()).join('');
  }

  /* ---------- body ---------- */
  function bodySkin(ctx) {
    return union([LEG, mirrorPath(LEG), FOOT, mirrorPath(FOOT)], ctx.skin, { stroke: ctx.skinLine }) +
      both(L('M176 528 C180 532 186 532 190 528', ctx.skinLine, 1.8, 0.6));
  }
  function torsoSkin(ctx) {
    return union([TORSO, NECK, ARM_SKIN, mirrorPath(ARM_SKIN)], ctx.skin, { stroke: ctx.skinLine }) +
      E(200, 226, 15, 6, ctx.skinShade, { op: 0.8 }) +
      both(L('M176 272 C184 276 190 276 194 274', ctx.skinLine, 1.6, 0.5));
  }
  // Arms again, below the waist, so wide skirts sit behind them. The outline is clipped a little
  // lower than the skin so the clip edge lands skin-on-skin and leaves no seam.
  function forearms(ctx) {
    const a = ctx.uid + '-lowa', b = ctx.uid + '-lowb', arms = [ARM_SKIN, mirrorPath(ARM_SKIN)];
    ctx.defs.push(`<clipPath id="${a}"><rect x="-60" y="368" width="520" height="400"/></clipPath>`,
      `<clipPath id="${b}"><rect x="-60" y="362" width="520" height="400"/></clipPath>`);
    return `<g clip-path="url(#${a})">${arms.map(d => `<path d="${d}" fill="${ctx.skinLine}" stroke="${ctx.skinLine}" stroke-width="6" ${SW}/>`).join('')}</g>` +
      `<g clip-path="url(#${b})">${arms.map(d => `<path d="${d}" fill="${ctx.skin}"/>`).join('')}</g>`;
  }
  function hands(ctx) {
    return union(pair(HAND), ctx.skin, { stroke: ctx.skinLine }) + both(L('M124 440 C124 446 127 450 131 451', ctx.skinLine, 1.6, 0.6));
  }

  /* ---------- tops ---------- */
  const TEE = 'M184 258 C190 270 210 270 216 258 C230 260 244 266 250 278 C254 290 248 306 243 326 C239 346 235 362 233 376 C237 388 241 398 242 410 C226 416 174 416 158 410 C159 398 163 388 167 376 C165 362 161 346 157 326 C152 306 146 290 150 278 C156 266 170 260 184 258 Z';
  const TANK = 'M176 258 L186 260 C190 276 210 276 214 260 L224 258 C226 272 236 286 244 298 C242 320 237 348 233 376 C237 388 241 398 242 410 C226 416 174 416 158 410 C159 398 163 388 167 376 C163 348 158 320 156 298 C164 286 174 272 176 258 Z';
  const sleeve = (t1, w0, w1) => [circ(158, 286, 16), tube(-0.02, t1, w0, w1)];
  const sleeves = (t1, w0, w1) => { const one = sleeve(t1, w0, w1); return one.concat(one.map(mirrorPath)); };
  const cuffs = (k, t0, t1, w) => union(pair(tube(t0, t1, w, w)), k.dark);
  const PUFF = ell(154, 290, 20, 17);

  const TOP_DESIGNS = list([
    ['none', 'Plain'], ['heart', 'Heart'], ['star', 'Star'], ['rainbow', 'Rainbow'],
    ['butterfly', 'Butterfly'], ['flower', 'Flower'], ['rocket', 'Rocket'], ['dino', 'Dino'],
    ['crown', 'Crown'], ['bolt', 'Lightning'], ['cat', 'Kitty'], ['moon', 'Moon'], ['soccer', 'Football'],
  ]);
  const DESIGNABLE_TOPS = new Set(['plain-tee', 'tee', 'tank', 'hoodie', 'jumper']);
  // Crisp storybook graphic badge printed on the front of casual tops (sits above painted fabric folds).
  function drawTopDesign(id, base) {
    const light = lum(base) > 0.72, edge = light ? '#4E3B59' : '#FFFFFF';
    const cy = 328;
    switch (id) {
      case 'heart': return P(heart(200, cy, 18), '#FF6F9F', { stroke: '#A8325C', w: 2.2 }) + E(192, cy - 5, 3.6, 2.2, '#FFFFFF', { op: 0.7, t: `rotate(-30 192 ${cy - 5})` });
      case 'star': return P(star(200, cy, 20, 9.5, 5), '#FFD64D', { stroke: '#B07B18', w: 2.2 }) + C(195, cy - 5, 2.6, '#FFFFFF', { op: 0.75 });
      case 'rainbow': return [[20, '#FF758F'], [15.5, '#FFB347'], [11, '#FFE156'], [6.5, '#6CD49B'], [2.5, '#6EC1F6']]
        .map(([r, c]) => L(`M${200 - r} ${cy + 9} A${r} ${r} 0 0 1 ${200 + r} ${cy + 9}`, c, 4.4)).join('') +
        C(180, cy + 10, 6.5, '#FFFFFF', { stroke: '#B9B0C7', w: 1.4 }) + C(220, cy + 10, 6.5, '#FFFFFF', { stroke: '#B9B0C7', w: 1.4 });
      case 'butterfly': return P('M200 326 C188 308 172 310 176 324 C178 331 190 332 200 329 C190 334 180 342 186 347 C192 351 198 340 200 331 C202 340 208 351 214 347 C220 342 210 334 200 329 C210 332 222 331 224 324 C228 310 212 308 200 326 Z', '#C09BFF', { stroke: '#6B46B5', w: 2 }) +
        C(185, 321, 3.2, '#FFAED3') + C(215, 321, 3.2, '#FFAED3') + L('M200 318 L200 341', '#4E3175', 2.8);
      case 'flower': return [0, 1, 2, 3, 4].map(i => C(r1(200 + Math.sin(i * 1.2566) * 11), r1(cy - Math.cos(i * 1.2566) * 11), 8.2, '#FF8FBE', { stroke: '#B94676', w: 1.8 })).join('') +
        C(200, cy, 7.2, '#FFD64D', { stroke: '#B07B18', w: 1.6 });
      case 'rocket': return P('M200 303 C190 314 189 330 191 340 L209 340 C211 330 210 314 200 303 Z', '#FFFFFF', { stroke: '#4E5A78', w: 2 }) +
        P('M191 330 L181 342 L191 340 Z M209 330 L219 342 L209 340 Z', '#F25C69', { stroke: '#9E2E3B', w: 1.6 }) +
        P('M196 341 L200 353 L204 341 Z', '#FFB84D', { stroke: '#C96F1C', w: 1.4 }) +
        C(200, 322, 5, '#72C8F2', { stroke: '#4E5A78', w: 1.6 });
      case 'dino': return P('M186 344 C182 328 188 310 202 310 C216 310 220 322 214 330 L220 336 L208 338 L206 344 Z', '#62C370', { stroke: '#2F7D3E', w: 2 }) +
        P('M186 318 L180 320 L185 326 L179 330 L186 334', '#4EA85B', { stroke: '#2F7D3E', w: 1.6 }) +
        C(206, 319, 2.5, '#2A1B33') + L('M207 328 Q212 330 215 326', '#2F7D3E', 1.6);
      case 'crown': return P('M182 339 L179 317 L191 329 L200 311 L209 329 L221 317 L218 339 Z', '#FFD24C', { stroke: '#A87416', w: 2 }) +
        C(191, 333, 2.5, '#EC5F9E') + C(200, 333, 3, '#5EB3F2') + C(209, 333, 2.5, '#EC5F9E');
      case 'bolt': return P('M204 304 L185 330 L199 330 L193 351 L216 323 L201 323 Z', '#FFE14D', { stroke: '#B87B0E', w: 2 });
      case 'cat': return P('M184 323 L184 309 L194 316 Q200 315 206 316 L216 309 L216 323 C220 335 212 344 200 344 C188 344 180 335 184 323 Z', '#FFFFFF', { stroke: '#6E5A7A', w: 2 }) +
        C(193, 327, 2.4, '#2A1B33') + C(207, 327, 2.4, '#2A1B33') + E(200, 332, 2.6, 1.8, '#FF8FAB') +
        L('M194 335 Q200 339 206 335 M188 331 L179 329 M188 335 L179 337 M212 331 L221 329 M212 335 L221 337', '#6E5A7A', 1.4);
      case 'moon': return P('M205 307 C185 308 180 334 198 345 C209 348 218 341 220 332 C204 338 193 324 205 307 Z', '#FFE680', { stroke: '#B88920', w: 2 }) +
        F(sparkle(212, 315, 5.5), edge, 0.95) + F(sparkle(221, 325, 3.6), edge, 0.9);
      case 'soccer': return C(200, cy, 17, '#FFFFFF', { stroke: '#3A3242', w: 2.2 }) +
        P('M200 319 L208 325 L205 335 L195 335 L192 325 Z', '#3A3242', { w: 1 }) +
        L('M200 319 L200 311 M208 325 L216 322 M205 335 L211 342 M195 335 L189 342 M192 325 L184 322', '#3A3242', 1.6);
      default: return '';
    }
  }
  const TOPS = list([['tee', 'T-shirt'], ['tank', 'Vest top'], ['blouse', 'Frilly top'], ['hoodie', 'Hoodie'], ['jumper', 'Jumper'], ['royal', 'Royal coat'],
    ['plain-tee', 'Plain T-shirt'], ['shirt', 'Button shirt'], ['king-robe', 'King robe'], ['king-jacket', 'King tunic']]);
  // Tiny dark ermine spots for royal fur collars, hems, and the king crown.
  const ermine = spots => spots.map(([x, y]) =>
    F(`M${x} ${r1(y - 3.6)} C${r1(x + 2.6)} ${r1(y - 1)} ${r1(x + 3.2)} ${r1(y + 2.8)} ${x} ${r1(y + 3.6)} C${r1(x - 3.2)} ${r1(y + 2.8)} ${r1(x - 2.6)} ${r1(y - 1)} ${x} ${r1(y - 3.6)} Z`, '#3A2E3D') +
    C(x, r1(y - 4.4), 1.3, '#3A2E3D')).join('');
  function drawTop(ctx, id, k) {
    const fold = foldLines('top-' + id);
    let m = '';
    if (id === 'plain-tee') {
      m += union([TEE].concat(sleeves(0.3, 32, 29)), k.c, { over: k.over });
      m += L('M184 260 C190 272 210 272 216 260', k.dark, 4);
      m += both(fold('M152 316 L160 320', k.dark, 1.8, 0.5)) + fold('M164 402 C188 408 212 408 236 402', k.dark, 1.6, 0.45);
    } else if (id === 'shirt') {
      m += union([TEE].concat(sleeves(0.95, 32, 25)), k.c, { over: k.over });
      m += cuffs(k, 0.87, 0.96, 26);
      m += P('M194 268 L206 268 L206 413 L194 413 Z', k.light, { stroke: k.dark, w: 1.5 });
      m += [288, 314, 340, 366, 392].map(y => C(200, y, 2.6, '#FFFFFF', { stroke: k.dark, w: 1.2 })).join('');
      m += both(P('M183 256 L200 271 L188 286 L174 268 Z', k.light, { stroke: k.dark, w: 2 }));
      m += P('M213 308 L232 308 L232 332 L213 332 Z', k.c, { stroke: k.dark, w: 1.6 }) + L('M213 313 L232 313', k.dark, 1.4);
      m += fold('M164 406 C188 412 212 412 236 406', k.dark, 1.8, 0.45);
    } else if (id === 'king-robe') {
      // Regal tunic with long sleeves, draped velvet mantle, ermine collar/trim, and gold chain clasp.
      m += union([TEE].concat(sleeves(0.95, 32, 25)), k.dark, { over: k.over });
      m += cuffs(k, 0.86, 0.96, 27);
      m += both(L('M127 408 L150 412', GOLD, 3.2));
      // Velvet mantle front panels draping down each side from the shoulders.
      const panel = 'M152 266 C144 282 142 330 144 416 L179 416 C180 356 182 298 182 262 Z';
      m += both(P(panel, k.c, { w: 2.6 }) + (k.over ? F(panel, k.over) : ''));
      // Ermine fur front strips down both inner edges of the mantle.
      m += both(P('M172 280 L182 280 L183 416 L171 416 Z', '#FCF9F4', { stroke: '#C8BCC8', w: 1.6 }));
      m += both(ermine([[177, 312], [177, 344], [177, 376], [177, 404]]));
      // Wide royal belt and gold buckle underneath the open mantle.
      m += P('M182 374 L218 374 L218 389 L182 389 Z', shade(k.c, 0.35), { w: 1.8 }) + P('M191 372 L209 372 L209 391 L191 391 Z', GOLD, { w: 1.6 }) + C(200, 381.5, 3.2, k.light);
      // Plush ermine fur capelet collar across shoulders and chest.
      const collar = 'M140 278 C144 256 170 250 184 256 C192 266 208 266 216 256 C230 250 256 256 260 278 C264 296 248 308 232 300 C222 308 210 302 200 308 C190 302 178 308 168 300 C152 308 136 296 140 278 Z';
      m += P(collar, '#FCF9F4', { stroke: '#BFB3C4', w: 2.2 });
      m += ermine([[156, 286], [176, 290], [200, 296], [224, 290], [244, 286]]);
      // Gold royal chain + circular medallion clasps across the collar.
      m += L('M172 280 Q200 299 228 280', '#885436', 5) + L('M172 280 Q200 299 228 280', '#FFD573', 2.8);
      m += both(C(171, 279, 6.2, GOLD, { stroke: '#885436', w: 1.5 }) + C(171, 279, 3, k.c));
    } else if (id === 'king-jacket') {
      // Ceremonial king tunic with high collar, diagonal royal sash, star medal, epaulets and gold trim.
      m += union([TEE].concat(sleeves(0.95, 32, 25)), k.c, { over: k.over });
      m += cuffs(k, 0.86, 0.96, 27);
      const braid = d => L(d, '#885436', 4.8) + L(d, '#FFD573', 2.8);
      m += both(braid('M127 409 L150 413'));
      // High standing collar with gold rim.
      m += P('M181 249 Q200 256 219 249 L219 266 Q200 278 181 266 Z', k.dark, { w: 2 });
      m += braid('M182 252 Q200 259 218 252');
      // Diagonal ceremonial royal sash running across the chest.
      const sash = 'M172 260 L190 264 L236 376 L216 378 Z';
      m += P(sash, '#FFF4E0', { stroke: '#885436', w: 1.8 }) + L('M175 266 L220 375', GOLD, 2.2) + L('M187 268 L233 374', GOLD, 2.2);
      // Gold shoulder epaulets with short fringe.
      m += both(P('M141 281 Q148 265 175 261 L175 273 Q156 276 145 285 Z', GOLD, { stroke: '#885436', w: 1.6 }) +
        L('M148 283 L149 289 M155 280 L156 286 M162 277 L163 283', GOLD, 2.8));
      // Double column of neat gold buttons.
      m += [294, 318, 342, 366].map(y => both(C(186, y, 3.2, '#FFD573', { stroke: '#885436', w: 1.2 }))).join('');
      // Royal star medal pinned on the right chest.
      m += P('M216 296 L228 296 L226 308 L222 311 L218 308 Z', k.dark, { w: 1.2 }) +
        P(star(222, 316, 8.5, 3.8, 6), '#FFD573', { stroke: '#885436', w: 1.4 }) + C(222, 316, 2.6, '#FFF8CC');
      // Waist belt + ornate buckle.
      m += P('M163 378 Q200 383 237 378 L240 392 Q200 398 160 392 Z', k.dark, { w: 2 }) +
        P('M190 379 L210 379 L210 394 L190 394 Z', GOLD, { stroke: '#885436', w: 1.6 }) + F(star(200, 386.5, 5.5, 2.5), '#FFF6CA');
    } else if (id === 'royal') {
      m += union([TEE].concat(sleeves(0.95, 32, 25)), k.c, { over: k.over });
      m += cuffs(k, 0.86, 0.96, 27);
      const braid = d => L(d, '#885436', 5) + L(d, '#FFD573', 3) + L(d, '#FFF5B9', 1);
      m += both(braid('M126 410 L149 414') + braid('M128 402 L151 406'));
      m += P('M182 250 Q200 257 218 250 L218 265 Q200 279 182 265 Z', k.dark, { w: 2 });
      m += braid('M183 252 Q200 259 217 252') + braid('M200 273 L200 412');
      m += both(P('M141 281 Q147 265 175 261 L175 274 Q156 277 145 286 Z', GOLD, { w: 1.6 }) +
        braid('M143 278 Q151 268 174 265') + L('M148 284 L149 290 M154 281 L155 287 M160 278 L161 284 M166 276 L167 282', GOLD, 3));
      for (const y of [293, 316, 339, 362]) {
        m += braid(`M181 ${y} Q200 ${y + 7} 219 ${y}`) +
          both(C(181, y, 4.4, '#F7C55A', { stroke: '#805134', w: 1.3 }) + C(180, y - 1, 1.8, '#FFF7C0'));
      }
      m += P('M163 379 Q200 384 237 379 L240 392 Q200 398 160 392 Z', k.dark, { w: 2 }) +
        P('M189 380 L211 380 L211 395 L189 395 Z', GOLD, { w: 1.6 }) + F(star(200, 388, 6, 3), '#FFF6CA');
    } else if (id === 'tank') {
      m += union([TANK], k.c, { over: k.over });
      m += fold('M186 262 C190 278 210 278 214 262', k.dark, 2, 0.6);
    } else if (id === 'blouse') {
      m += union([TEE].concat(sleeves(0.2, 28, 28)), k.c, { over: k.over });
      m += union(pair(PUFF), k.c, { over: k.over }) + both(fold('M140 296 C146 304 160 308 170 302', k.dark, 2, 0.6));
      m += both(P('M184 258 C176 268 178 284 196 281 C200 277 200 273 200 271 C193 270 188 266 184 258 Z', '#FFFFFF', { w: 2.4 }));
      m += [298, 326, 354].map(y => C(200, y, 3.2, '#FFFFFF', { stroke: LINE, w: 1.4 })).join('');
      m += fold('M160 406 C170 414 180 406 190 414 C200 406 210 414 220 406 C230 414 236 408 240 406', k.dark, 2, 0.6);
    } else if (id === 'hoodie') {
      m += union([TEE, 'M157 402 L243 402 L244 420 C226 426 174 426 156 420 Z'].concat(sleeves(0.95, 32, 25)), k.c, { over: k.over });
      m += cuffs(k, 0.86, 0.96, 26);
      m += P('M157 404 C174 410 226 410 243 404 L244 420 C226 426 174 426 156 420 Z', k.dark);
      m += P('M172 362 L228 362 L236 396 L164 396 Z', k.c, { stroke: k.dark, w: 2.2 });
      m += P('M170 264 C172 246 228 246 230 264 C224 280 212 284 200 284 C188 284 176 280 170 264 Z', k.dark);
      m += P('M184 262 C190 272 210 272 216 262 C212 254 188 254 184 262 Z', shade(k.c, 0.4), { w: 2 });
      m += L('M192 280 L190 318', '#FFFFFF', 2.4) + L('M208 280 L210 318', '#FFFFFF', 2.4) + C(190, 320, 2.6, '#FFFFFF') + C(210, 320, 2.6, '#FFFFFF');
    } else if (id === 'jumper') {
      m += union([TEE, 'M157 400 L243 400 L244 418 C226 424 174 424 156 418 Z'].concat(sleeves(0.95, 32, 25)), k.c, { over: k.over });
      m += cuffs(k, 0.86, 0.96, 27);
      m += P('M157 402 C174 408 226 408 243 402 L244 418 C226 424 174 424 156 418 Z', k.dark);
      for (let x = 166; x <= 234; x += 8) m += fold(`M${x} 408 L${x} 420`, shade(k.c, 0.3), 1.4, 0.5);
      m += L('M184 260 C190 272 210 272 216 260', k.dark, 6);
      if (!ctx.s.topDesign || ctx.s.topDesign === 'none') m += P(heart(200, 326, 16), lum(k.c) > 0.8 ? '#F27BA6' : '#FFFFFF', { w: 2.4 });
    } else {
      m += union([TEE].concat(sleeves(0.3, 32, 29)), k.c, { over: k.over });
      m += L('M184 260 C190 272 210 272 216 260', k.dark, 4);
      if (!ctx.s.topDesign || ctx.s.topDesign === 'none') m += P(star(200, 330, 14, 6, 5), lum(k.c) > 0.8 ? '#F7D54E' : '#FFFFFF', { w: 2 });
    }
    return m;
  }

  /* ---------- skirts & trousers ---------- */
  function scallop(x1, x0, y, n, depth) {
    let d = '';
    const step = (x0 - x1) / n;
    for (let i = 0; i < n; i++) {
      const xa = x1 + step * i, xb = xa + step;
      d += ` Q${r1((xa + xb) / 2)} ${r1(y + depth)} ${r1(xb)} ${y}`;
    }
    return d;
  }
  const tier = (top, hemY, w, n) => `M${200 - top} 366 L${200 + top} 366 C${200 + top + 10} ${366 + (hemY - 366) * 0.4} ${200 + w - 6} ${hemY - 16} ${200 + w} ${hemY}` + scallop(200 + w, 200 - w, hemY, n, 14) + ` C${200 - w + 6} ${hemY - 16} ${200 - top - 10} ${366 + (hemY - 366) * 0.4} ${200 - top} 366 Z`;
  const WAIST = 'M165 362 L235 362 L236 378 L164 378 Z';
  const BOTTOMS = list([['skirt', 'Skirt'], ['pleats', 'Pleated'], ['tutu', 'Tutu'], ['shorts', 'Shorts'], ['jeans', 'Trousers'], ['leggings', 'Leggings'],
    ['picnic-skirt', 'Picnic skirt'], ['royal-pants', 'Royal trousers'],
    ['cargo-shorts', 'Cargo shorts'], ['joggers', 'Joggers'], ['chinos', 'Smart trousers'], ['cargo-pants', 'Cargo trousers']]);
  function drawBottom(ctx, id, k) {
    const fold = foldLines('bottom-' + id);
    let m = '';
    if (id === 'cargo-shorts') {
      m += cloth('M166 366 L234 366 C239 396 244 434 246 474 L206 478 C204 452 202 434 200 422 C198 434 196 452 194 478 L154 474 C156 434 161 396 166 366 Z', k);
      m += both(P('M156 416 L174 416 L174 452 L155 452 Z', k.c, { stroke: k.dark, w: 2 }) + P('M155 416 L175 416 L175 426 L155 426 Z', k.dark, { w: 1.6 }) + C(165, 422, 1.8, k.light));
      m += both(L('M156 466 L194 470', k.dark, 2.2, 0.8)) + P(WAIST, k.dark) + C(200, 370, 2.8, '#E9BE4C', { stroke: LINE, w: 1.2 }) + fold('M200 378 L200 414', k.dark, 2, 0.7);
    } else if (id === 'joggers') {
      m += cloth('M165 366 L235 366 C241 392 243 422 241 456 C239 500 235 552 231 628 L208 628 C205 554 202 496 200 448 C198 496 195 554 192 628 L169 628 C165 552 161 500 159 456 C157 422 159 392 165 366 Z', k);
      m += both(P('M168 624 L193 624 L192 644 L169 644 Z', k.dark, { w: 2 }) + L('M171 384 C174 398 182 402 186 384', k.dark, 1.8, 0.65));
      m += P(WAIST, k.dark) + L('M196 372 Q192 388 190 400 M204 372 Q208 388 210 400', '#FFFFFF', 2.4) + C(190, 401, 2, '#FFFFFF') + C(210, 401, 2, '#FFFFFF');
    } else if (id === 'chinos') {
      m += cloth('M166 366 L234 366 C238 386 241 396 241 410 C242 452 236 496 233 530 C231 570 229 606 229 642 L205 642 C204 606 203 570 202 530 C202 500 201 470 200 446 C199 470 198 500 198 530 C197 570 196 606 195 642 L171 642 C171 606 169 570 167 530 C164 496 158 452 159 410 C159 396 162 386 166 366 Z', k);
      m += P(WAIST, k.dark) + C(200, 370, 2.8, shade(k.c, 0.35), { stroke: LINE, w: 1.2 }) + L('M200 378 L200 420', k.dark, 1.8, 0.7);
      m += both(L('M170 380 L178 408', k.dark, 1.8, 0.65) + P('M170 628 L196 628 L196 643 L170 643 Z', k.light, { stroke: k.dark, w: 1.8 }));
    } else if (id === 'cargo-pants') {
      m += cloth('M166 366 L234 366 C239 390 242 404 242 420 C242 464 237 506 234 540 C232 574 230 608 230 644 L204 644 C203 608 202 570 202 530 C202 500 201 470 200 446 C199 470 198 500 198 530 C198 570 197 608 196 644 L170 644 C170 608 168 574 166 540 C163 506 158 464 158 420 C158 404 161 390 166 366 Z', k);
      m += both(P('M160 462 L177 462 L177 504 L161 504 Z', k.c, { stroke: k.dark, w: 2 }) + P('M159 462 L178 462 L178 473 L159 473 Z', k.dark, { w: 1.6 }) + C(168.5, 469, 1.8, k.light));
      m += both(L('M167 536 L195 536', k.dark, 1.8, 0.55) + L('M170 632 L196 632', k.dark, 2, 0.65));
      m += P(WAIST, k.dark) + C(200, 370, 2.8, '#E9BE4C', { stroke: LINE, w: 1.2 }) + L('M200 378 L200 420', k.dark, 2, 0.75);
    } else if (id === 'royal-pants') {
      m += cloth('M166 366 L234 366 C238 386 241 396 241 410 C242 452 236 496 233 530 C231 570 229 606 229 642 L205 642 C204 606 203 570 202 530 C202 500 201 470 200 446 C199 470 198 500 198 530 C197 570 196 606 195 642 L171 642 C171 606 169 570 167 530 C164 496 158 452 159 410 C159 396 162 386 166 366 Z', k);
      // Gold braid stripes down each outer leg seam.
      const stripe = 'M169 380 C165 426 166 480 170 530 C172 570 174 606 174 640';
      m += both(L(stripe, '#885436', 6) + L(stripe, '#FFD573', 3.4));
      m += P(WAIST, k.dark) + P('M192 363 L208 363 L208 377 L192 377 Z', GOLD, { stroke: '#885436', w: 1.5 }) + L('M200 378 L200 420', k.dark, 2, 0.8);
      m += both(L('M171 630 L195 630', GOLD, 2.6, 0.85));
    } else if (id === 'pleats') {
      m += cloth('M168 366 L232 366 C236 396 248 440 258 482 L245 488 L232 482 L219 488 L206 482 L193 488 L180 482 L167 488 L154 482 L142 488 C150 440 162 396 168 366 Z', k);
      for (const [a, b] of [[176, 154], [188, 180], [200, 206], [212, 219], [224, 245]]) m += fold(`M${a} 380 L${b} 484`, k.dark, 2, 0.7);
      m += P(WAIST, k.dark);
    } else if (id === 'tutu') {
      m += cloth(tier(34, 470, 92, 9), { c: k.dark, over: k.over });
      m += cloth(tier(34, 446, 80, 8), k);
      m += cloth(tier(34, 420, 64, 7), { c: k.light, over: k.over });
      m += P(WAIST, k.dark);
    } else if (id === 'picnic-skirt') {
      m += cloth('M168 366 L232 366 C237 402 252 449 265 476 C232 492 168 492 135 476 C148 449 163 402 168 366 Z', k);
      m += L('M144 467 C171 480 229 480 256 467', k.light, 5) + P(WAIST, k.dark);
      m += both(fold('M171 388 Q181 399 187 389', k.dark, 2.2)) + P(heart(200, 370, 5), k.light, { w: 1.6 });
    } else if (id === 'shorts') {
      m += cloth('M166 366 L234 366 C238 390 242 420 244 452 L205 456 C204 440 202 428 200 420 C198 428 196 440 195 456 L156 452 C158 420 162 390 166 366 Z', k);
      m += both(L('M158 444 L196 448', k.dark, 2.4, 0.8)) + P(WAIST, k.dark) + fold('M200 378 L200 412', k.dark, 2, 0.7);
    } else if (id === 'jeans') {
      m += cloth('M166 366 L234 366 C238 386 241 396 241 410 C242 452 236 496 233 530 C231 570 229 606 229 642 L205 642 C204 606 203 570 202 530 C202 500 201 470 200 446 C199 470 198 500 198 530 C197 570 196 606 195 642 L171 642 C171 606 169 570 167 530 C164 496 158 452 159 410 C159 396 162 386 166 366 Z', k);
      m += P(WAIST, k.dark) + C(200, 370, 3, '#E9BE4C', { stroke: LINE, w: 1.2 }) + L('M200 378 L200 420', k.dark, 2, 0.8);
      m += both(L('M172 380 C176 394 186 396 190 380', k.dark, 2, 0.8) + L('M172 630 L194 630', k.dark, 2, 0.6));
    } else if (id === 'leggings') {
      m += cloth('M165 366 L235 366 C239 386 241 396 241 408 C241 452 235 496 232 530 C230 570 228 606 227 646 L209 646 C208 606 207 570 205 530 C203 500 201 470 200 448 C199 470 197 500 195 530 C193 570 192 606 191 646 L173 646 C172 606 170 570 168 530 C165 496 159 452 159 408 C159 396 161 386 165 366 Z', k);
      m += P(WAIST, k.dark);
    } else {
      m += cloth('M168 366 L232 366 C238 398 254 448 266 494 C238 506 162 506 134 494 C146 448 162 398 168 366 Z', k);
      m += fold('M186 384 L178 496', k.dark, 2, 0.5) + fold('M214 384 L222 496', k.dark, 2, 0.5) + P(WAIST, k.dark);
    }
    return m;
  }

  /* ---------- dresses ---------- */
  const BODICE_STRAPS = 'M176 258 L186 260 C190 276 210 276 214 260 L224 258 C226 272 236 286 244 298 C242 320 237 348 234 378 L166 378 C163 348 158 320 156 298 C164 286 174 272 176 258 Z';
  const BODICE_SWEET = 'M158 294 C168 282 188 280 200 294 C212 280 232 282 242 294 C240 320 236 348 234 378 L166 378 C164 348 160 320 158 294 Z';
  const BODICE_SLEEVE = 'M184 258 C190 272 210 272 216 258 C230 260 244 266 250 278 C254 290 248 306 243 326 C239 346 235 362 234 378 L166 378 C165 362 161 346 157 326 C152 306 146 290 150 278 C156 266 170 260 184 258 Z';
  const SASH = 'M165 366 L235 366 L235 382 L165 382 Z';
  const bow = (x, y, c, s = 1) => P(`M${x} ${y} C${x - 14 * s} ${y - 12 * s} ${x - 20 * s} ${y + 2 * s} ${x - 16 * s} ${y + 8 * s} C${x - 12 * s} ${y + 12 * s} ${x - 6 * s} ${y + 6 * s} ${x} ${y} Z`, c, { w: 2 }) +
    P(`M${x} ${y} C${x + 14 * s} ${y - 12 * s} ${x + 20 * s} ${y + 2 * s} ${x + 16 * s} ${y + 8 * s} C${x + 12 * s} ${y + 12 * s} ${x + 6 * s} ${y + 6 * s} ${x} ${y} Z`, c, { w: 2 }) +
    C(x, y, 4 * s, c, { stroke: LINE, w: 2 });
  const DRESSES = list([['sundress', 'Sundress'], ['party', 'Party dress'], ['princess', 'Princess gown'], ['fairy', 'Fairy dress'], ['skater', 'Skater dress'], ['mermaid', 'Mermaid gown'], ['ice', 'Ice gown'],
    ['flower-fairy', 'Flower fairy'], ['heart', 'Heart dress'], ['overalls', 'Overalls'], ['ballgown', 'Ballgown'], ['wedding', 'Wedding dress']]);
  // Ice stays icy blue whatever colour the gown is. Snowflakes turn blue on a very pale gown so they still show.
  const frost = k => (lum(k.c) > 0.86 ? '#79B4E0' : '#FFFFFF');
  // Wedding dress keeps a dreamy bridal softness even on bright colours, while staying tintable for paint-stage2.py.
  const bridalTone = k => ({ ...k, c: mix(k.c, '#FFFFFF', 0.62), dark: mix(k.c, '#E8DFEE', 0.4), light: '#FFFFFF' });
  function dressSkirt(ctx, id, k) {
    const fold = foldLines(`dress-${id}-skirt`);
    if (id === 'flower-fairy') {
      // Puffed-out knee-length flower petal skirt: fluffy lighter under-petals + wide overlapping outer petals.
      const under = 'M166 370 L234 370 C266 404 294 456 296 516 C282 534 268 518 256 534 C242 544 226 528 214 540 C206 546 194 546 186 540 C174 528 158 544 144 534 C132 518 118 534 104 516 C106 456 134 404 166 370 Z';
      const petal = d => cloth(d, k);
      return cloth(under, { c: k.light, over: k.over }) +
        // Wide outer side petals puffing out around the hips to knee length.
        petal('M166 372 C136 392 98 446 96 502 C118 524 148 504 166 480 C168 442 172 406 176 372 Z') +
        petal('M234 372 C264 392 302 446 304 502 C282 524 252 504 234 480 C232 442 228 406 224 372 Z') +
        // Mid overlapping petals.
        petal('M174 372 C152 408 134 468 138 520 C162 536 186 512 198 486 C198 442 194 404 188 372 Z') +
        petal('M226 372 C248 408 266 468 262 520 C238 536 214 512 202 486 C202 442 206 404 212 372 Z') +
        // Front centre blooming petal.
        petal('M182 372 C168 418 164 480 200 532 C236 480 232 418 218 372 Z') +
        // Darker calyx petals hugging the waist for a true flower silhouette.
        P('M166 370 L234 370 L248 412 Q232 400 220 422 Q208 402 200 428 Q192 402 180 422 Q168 400 152 412 Z', k.dark, { w: 2.2 }) +
        fold('M200 388 L200 518', k.dark, 1.8, 0.45) +
        [[134, 464, 5], [266, 464, 5], [170, 488, 4.5], [230, 488, 4.5], [200, 456, 5.5], [156, 434, 4], [244, 434, 4]].map(([x, y, s]) => F(sparkle(x, y, s), '#FFFFFF', 0.92)).join('');
    }
    if (id === 'heart') {
      // Classic clean A-line skirt flaring smoothly from the waist to mid-calf.
      return cloth('M166 370 L234 370 C248 424 274 498 290 572 C242 588 158 588 110 572 C126 498 152 424 166 370 Z', k) +
        fold('M184 388 C176 446 164 514 156 574', k.dark, 2, 0.45) +
        fold('M216 388 C224 446 236 514 244 574', k.dark, 2, 0.45) +
        fold('M200 390 L200 578', k.dark, 1.8, 0.35);
    }
    if (id === 'overalls') {
      // Simple short-length coloured overalls shorts.
      return cloth('M166 366 L234 366 C238 390 242 420 244 454 L205 458 C204 442 202 428 200 420 C198 428 196 442 195 458 L156 454 C158 420 162 390 166 366 Z', k) +
        both(L('M158 446 L196 450', k.dark, 2.4, 0.8) + L('M168 380 C172 394 184 398 190 382', k.dark, 1.8, 0.65)) +
        fold('M200 378 L200 412', k.dark, 2, 0.65) +
        L('M166 372 Q200 375 234 372', k.dark, 1.8, 0.65);
    }
    if (id === 'ballgown') {
      // Full dramatic puffing-out ballgown skirt billowing wide right from the hips.
      return cloth('M62 638 C108 668 292 668 338 638 C324 654 298 672 266 658 C238 676 216 658 200 668 C184 658 162 676 134 658 C102 672 76 654 62 638 Z', { c: k.light, over: k.over }) +
        cloth('M166 368 L234 368 C306 380 338 476 336 634 C276 664 124 664 64 634 C62 476 94 380 166 368 Z', k) +
        // Soft curved overskirt puff lines/folds radiating from the fitted waist.
        fold('M176 382 C136 426 108 524 102 632', k.dark, 2.2, 0.45) +
        fold('M224 382 C264 426 292 524 298 632', k.dark, 2.2, 0.45) +
        fold('M190 388 C174 456 158 552 154 642', k.dark, 2, 0.4) +
        fold('M210 388 C226 456 242 552 246 642', k.dark, 2, 0.4) +
        fold('M200 392 L200 648', k.dark, 1.8, 0.35) +
        // Delicate scalloped hem highlight trim.
        L('M66 628 C126 656 274 656 334 628', k.light, 4.5, 0.75) +
        [[108, 582, 5.5], [292, 582, 5.5], [154, 616, 4.5], [246, 616, 4.5], [200, 600, 5]].map(([x, y, s]) => F(sparkle(x, y, s), '#FFFFFF', 0.85)).join('');
    }
    if (id === 'wedding') {
      const w = bridalTone(k);
      const layer = (yTop, hemY, hw, n) =>
        `M${200 - 34} ${yTop} L${200 + 34} ${yTop} C${200 + hw * 0.78} ${yTop + (hemY - yTop) * 0.25} ${200 + hw} ${hemY - 52} ${200 + hw} ${hemY}` +
        scallop(200 + hw, 200 - hw, hemY, n, 14) +
        ` C${200 - hw} ${hemY - 52} ${200 - hw * 0.78} ${yTop + (hemY - yTop) * 0.25} ${200 - 34} ${yTop} Z`;
      return cloth(layer(370, 650, 122, 10), w) +
        // Soft scalloped white lace overskirt tiers for a fancy bridal silhouette.
        P(layer(370, 578, 102, 8), '#FFFFFF', { stroke: '#C9BED2', w: 2, fo: 0.72 }) +
        P(layer(370, 494, 78, 7), '#FFFFFF', { stroke: '#C9BED2', w: 2, fo: 0.82 }) +
        // Tiny scattered pearls & sparkles across the lace skirt.
        [[148, 466], [200, 476], [252, 466], [132, 548], [176, 560], [224, 560], [268, 548], [116, 622], [164, 636], [200, 630], [236, 636], [284, 622]]
          .map(([x, y]) => C(x, y, 2.8, '#FFFDF9', { stroke: '#CFC4D8', w: 0.9 })).join('') +
        [[168, 514, 5], [234, 520, 4.5], [200, 594, 5.5], [138, 596, 4], [262, 596, 4]].map(([x, y, s]) => F(sparkle(x, y, s), '#FFFFFF', 0.95)).join('');
    }
    if (id === 'ice') {
      return P('M110 600 L290 600 L304 634 L292 662 L280 638 L266 672 L250 642 L234 676 L217 644 L200 680 L183 644 L166 676 L150 642 L134 672 L120 638 L108 662 L96 634 Z', ICE, { stroke: ICE_LINE, w: 2.4 }) +
        cloth('M166 370 L234 370 C250 420 284 520 298 622 L286 640 L272 618 L256 646 L238 620 L220 650 L200 622 L180 650 L162 620 L144 646 L128 618 L114 640 L102 622 C116 520 150 420 166 370 Z', k) +
        fold('M184 420 C174 480 158 560 150 630', k.dark, 2, 0.5) + fold('M216 420 C226 480 242 560 250 630', k.dark, 2, 0.5) +
        [[150, 520, 10], [200, 500, 12], [246, 530, 10], [174, 572, 11], [226, 588, 12], [132, 584, 9], [268, 590, 9]].map(([x, y, s]) => flake(x, y, s, frost(k), 2)).join('') +
        P('M166 374 L234 374 L252 418 L240 452 L228 414 L217 474 L208 416 L200 492 L192 416 L183 474 L172 414 L160 452 L148 418 Z', ICE, { stroke: ICE_LINE, w: 2.4 }) +
        L('M200 384 L200 476 M184 384 L183 456 M216 384 L217 456 M170 386 L161 436 M230 386 L239 436', '#FFFFFF', 2);
    }
    if (id === 'party') return cloth(tier(34, 486, 100, 10), { c: k.dark, over: k.over }) + cloth(tier(34, 462, 88, 9), k) + cloth(tier(34, 432, 70, 8), { c: k.light, over: k.over }) +
      [[150, 450], [184, 470], [226, 452], [252, 474], [204, 430], [168, 420], [236, 418]].map(([x, y]) => F(sparkle(x, y, 5), '#FFFFFF', 0.9)).join('');
    if (id === 'princess') {
      return cloth('M166 370 L234 370 C252 420 290 520 306 640 C262 664 138 664 94 640 C110 520 148 420 166 370 Z', k) +
        P('M94 640 C120 630 120 664 146 652 C170 670 186 650 200 660 C214 650 230 670 254 652 C280 664 280 630 306 640 C262 664 138 664 94 640 Z', k.light, { w: 2.4 }) +
        fold('M182 392 C170 460 150 560 140 640', k.dark, 2, 0.5) + fold('M218 392 C230 460 250 560 260 640', k.dark, 2, 0.5) + fold('M200 396 L200 650', k.dark, 2, 0.35);
    }
    if (id === 'fairy') return cloth('M166 370 L234 370 C246 410 262 460 274 512 L254 492 L240 522 L222 496 L200 528 L178 496 L160 522 L146 492 L126 512 C138 460 154 410 166 370 Z', k) +
      fold('M200 384 L200 520', k.dark, 2, 0.5) + fold('M186 386 L162 512', k.dark, 2, 0.5) + fold('M214 386 L238 512', k.dark, 2, 0.5);
    if (id === 'skater') return cloth('M166 370 L234 370 C246 400 266 440 278 472 C244 484 156 484 122 472 C134 440 154 400 166 370 Z', k) +
      fold('M186 384 L168 478', k.dark, 2, 0.5) + fold('M214 384 L232 478', k.dark, 2, 0.5) + fold('M200 384 L200 482', k.dark, 2, 0.4);
    if (id === 'mermaid') {
      let m = cloth('M166 370 L234 370 C242 400 244 430 238 470 C234 500 230 530 230 556 C240 590 266 630 280 652 C250 664 150 664 120 652 C134 630 160 590 170 556 C170 530 166 500 162 470 C156 430 158 400 166 370 Z', k);
      for (let row = 0; row < 5; row++) {
        const y = 400 + row * 30, x0 = 172 + row * 2, x1 = 228 - row * 2;
        for (let x = x0; x < x1; x += 14) m += fold(`M${x} ${y} Q${x + 7} ${y + 9} ${x + 14} ${y}`, k.dark, 1.6, 0.45);
      }
      return m + fold('M180 572 C170 610 150 640 140 650', k.dark, 2, 0.5) + fold('M220 572 C230 610 250 640 260 650', k.dark, 2, 0.5) + fold('M200 570 L200 656', k.dark, 2, 0.4);
    }
    return cloth('M166 370 L234 370 C244 410 262 470 272 520 C240 532 160 532 128 520 C138 470 156 410 166 370 Z', k) +
      fold('M186 386 L170 522', k.dark, 2, 0.5) + fold('M214 386 L230 522', k.dark, 2, 0.5);
  }
  function dressTop(ctx, id, k) {
    const fold = foldLines(`dress-${id}-top`);
    let m = '';
    if (id === 'flower-fairy') {
      // Darker-shade strapless curved bodice covered in delicate sparkles + petal waist sash.
      const bodice = 'M159 294 C172 284 188 286 200 296 C212 286 228 284 241 294 C240 322 236 348 234 378 L166 378 C164 348 160 322 159 294 Z';
      return cloth(bodice, { c: k.dark, dark: shade(k.dark, 0.2), light: k.light, over: k.over }) +
        L('M160 296 C173 287 188 289 200 298 C212 289 227 287 240 296', k.light, 3, 0.8) +
        [[176, 314, 5], [222, 316, 4.5], [200, 326, 6], [182, 344, 4.2], [218, 346, 4.8], [200, 356, 3.8]].map(([x, y, s]) => F(sparkle(x, y, s), '#FFFFFF', 0.95)).join('') +
        P(SASH, k.light, { w: 2 }) + F(sparkle(200, 374, 7), '#FFFFFF');
    }
    if (id === 'heart') {
      // Darker-shade strapless heart-shaped bodice with distinct rounded heart lobes and deep centre dip.
      const heartBodice = 'M158 292 C164 274 188 272 200 298 C212 272 236 274 242 292 C240 322 236 348 234 378 L166 378 C164 348 160 322 158 292 Z';
      return cloth(heartBodice, { c: k.dark, dark: shade(k.dark, 0.2), light: k.light, over: k.over }) +
        L('M160 293 C165 278 187 276 200 299 C213 276 235 278 240 293', k.light, 2.8, 0.72) +
        P(SASH, k.c, { w: 2.2 }) + P(heart(200, 374, 5.6), k.light, { w: 1.4 });
    }
    if (id === 'overalls') {
      // Crisp white short-sleeve T-shirt tucked inside simple coloured overalls bib + brass buttons.
      const teeTucked = 'M184 258 C190 270 210 270 216 258 C230 260 244 266 250 278 C254 290 248 306 243 326 C239 346 235 362 233 374 L167 374 C165 362 161 346 157 326 C152 306 146 290 150 278 C156 266 170 260 184 258 Z';
      const tee = union([teeTucked].concat(sleeves(0.3, 32, 29)), '#FFFFFF', { stroke: LINE });
      const bib = 'M174 300 L226 300 L234 374 L166 374 Z';
      return tee + L('M184 260 C190 272 210 272 216 260', '#D7CEDC', 4) +
        both(P('M176 258 L187 260 L185 308 L173 308 Z', k.c, { w: 2.2 })) +
        cloth(bib, k) +
        P('M186 320 L214 320 L214 342 Q200 350 186 342 Z', k.c, { stroke: k.dark, w: 1.8 }) +
        L('M186 325 L214 325', k.dark, 1.4, 0.6) +
        both(C(180, 307, 4.4, '#E9BE4C', { stroke: LINE, w: 1.3 }) + C(179, 306, 1.3, '#FFF8CC')) +
        both(C(174, 370, 2.8, '#E9BE4C', { stroke: LINE, w: 1.1 }));
    }
    if (id === 'ballgown') {
      // Fitted sweetheart bodice with delicate off-the-shoulder straps and pointed basque waist.
      const bodice = 'M158 292 C170 280 189 280 200 295 C211 280 230 280 242 292 C239 320 235 348 234 370 Q200 400 166 370 C165 348 161 320 158 292 Z';
      return union(pair(ell(154, 288, 17, 10)), k.light, { w: 2.2 }) +
        cloth(bodice, k) +
        both(fold('M181 304 C182 328 184 352 186 374', k.dark, 1.8, 0.5)) +
        L('M160 294 C172 283 188 283 200 296 C212 283 228 283 240 294', k.light, 3.6, 0.85) +
        L('M166 370 Q200 398 234 370', k.light, 3, 0.85) +
        F(sparkle(200, 316, 5.5), '#FFFFFF', 0.9);
    }
    if (id === 'wedding') {
      // Fancy bridal lace sweetheart bodice with delicate off-shoulder lace puffs, pearls, and a coloured satin bow.
      const w = bridalTone(k);
      const bodice = 'M158 292 C169 279 189 279 200 295 C211 279 231 279 242 292 C240 320 236 348 234 378 L166 378 C164 348 160 320 158 292 Z';
      return union(pair(ell(152, 288, 19, 12)), '#FFFFFF', { stroke: '#C9BED2', w: 2.2 }) +
        cloth(bodice, w) +
        P('M158 292 C170 280 189 280 200 295 C211 280 230 280 242 292 L240 318 Q228 308 218 320 Q208 308 200 322 Q192 308 182 320 Q172 308 160 318 Z', '#FFFFFF', { stroke: '#C9BED2', w: 1.6, fo: 0.9 }) +
        [168, 178, 188, 200, 212, 222, 232].map(x => C(x, x === 200 ? 295 : 289, 2.5, '#FFFDF9', { stroke: '#C9BED2', w: 0.9 })).join('') +
        P(SASH, k.c, { w: 2.2 }) + bow(200, 374, k.c, 1.05);
    }
    if (id === 'ice') {
      return union([BODICE_SLEEVE.replace('M184 258 C190 272 210 272 216 258', 'M184 258 C188 284 212 284 216 258')].concat(sleeves(0.12, 28, 28)), k.c, { over: k.over }) +
        both(P('M136 300 L132 276 L142 286 L144 262 L154 278 L162 256 L168 276 L166 290 C156 288 144 292 136 300 Z', ICE, { stroke: ICE_LINE, w: 2.2 })) +
        P('M163 352 L172 330 L180 350 L190 322 L200 354 L210 322 L220 350 L228 330 L237 352 L234 378 L166 378 Z', ICE, { stroke: ICE_LINE, w: 2.2 }) +
        flake(200, 304, 11, frost(k), 2.2) + P(SASH, '#BFE0F7', { stroke: ICE_LINE, w: 2.2 }) + P('M200 364 L209 374 L200 385 L191 374 Z', '#FFFFFF', { stroke: ICE_LINE, w: 2 });
    }
    if (id === 'party' || id === 'mermaid') {
      m += union([BODICE_SWEET], k.c, { over: k.over }) + both(L('M172 286 L180 260', k.dark, 3.5));
    } else if (id === 'princess') {
      m += union([BODICE_SLEEVE].concat(sleeves(0.16, 28, 28)), k.c, { over: k.over });
      m += union(pair(PUFF), k.light) + both(fold('M140 296 C146 304 160 308 170 302', k.dark, 2, 0.6));
      m += L('M184 260 C190 274 210 274 216 260', k.dark, 3);
    } else if (id === 'skater') {
      m += union([BODICE_SLEEVE].concat(sleeves(0.95, 30, 24)), k.c, { over: k.over }) + cuffs(k, 0.88, 0.96, 25);
      m += L('M184 260 C190 272 210 272 216 260', k.dark, 4);
    } else {
      m += union([BODICE_STRAPS], k.c, { over: k.over });
      if (id === 'fairy') m += both(P('M176 258 C168 250 160 254 162 262 C164 268 172 268 178 264 Z', k.light, { w: 2 }));
    }
    const sashC = id === 'princess' || id === 'sundress' ? k.light : k.dark;
    m += P(SASH, sashC, { w: 2.4 });
    if (id === 'princess') m += bow(200, 374, k.light, 1.1);
    if (id === 'sundress') m += bow(228, 374, k.light, 0.8);
    return m;
  }

  /* ---------- shoes ---------- */
  const SHOES = list([['sneakers', 'Trainers'], ['maryjanes', 'Party shoes'], ['boots', 'Boots'], ['wellies', 'Gumboots'], ['sandals', 'Sandals'], ['slippers', 'Bunny slippers'], ['none', 'Bare feet'],
    ['daisy-sandals', 'Daisy sandals'], ['ice-boots', 'Ice boots'], ['ice-skates', 'Ice skates'], ['ballet', 'Ballet shoes'], ['roller-skates', 'Roller skates'],
    ['cowgirl', 'Cowgirl boots'], ['star-shoes', 'Star trainers']]);
  const FEET_HIDDEN = new Set(['ice-skates', 'roller-skates', 'ballet']);
  function drawShoe(ctx, id, k) {
    const sole = lum(k.c) > 0.85 ? '#E6DCE8' : '#FFFFFF';
    if (id === 'sneakers') return P('M166 655 C165 644 173 638 181 638 C190 638 197 644 197 655 L197 662 L166 662 Z', k.c) +
      P('M164 660 L199 660 C200 667 194 671 181 671 C168 671 163 667 164 660 Z', sole) + L('M175 645 L187 645 M174 651 L188 651', sole === '#FFFFFF' ? '#FFFFFF' : k.dark, 2);
    if (id === 'maryjanes') return P('M166 659 C166 651 172 647 181 647 C190 647 196 651 196 659 C196 667 190 671 181 671 C172 671 166 667 166 659 Z', k.c) +
      E(181, 652, 8, 3.5, ctx.skin) + L('M169 651 L194 647', LINE, 5) + L('M169 651 L194 647', k.c, 2.6) + C(192, 647.5, 2.6, '#F6C945', { stroke: LINE, w: 1 }) + F(sparkle(176, 662, 3), '#FFFFFF', 0.9);
    if (id === 'boots') return P('M168 566 L196 566 C196 600 196 628 197 648 C199 662 196 671 181 671 C169 671 164 665 165 653 C166 628 168 600 168 566 Z', k.c) +
      P('M165 560 L199 560 L199 578 L165 578 Z', k.light) + L('M166 664 C172 670 190 670 197 664', k.dark, 3);
    if (id === 'wellies') return P('M168 580 L196 580 C196 610 196 630 197 648 C199 662 196 671 181 671 C169 671 164 665 165 653 C166 630 168 610 168 580 Z', k.c) +
      P('M166 576 L198 576 L198 588 L166 588 Z', k.dark) + foldLines('shoes-wellies')('M174 596 L174 640', '#FFFFFF', 3, 0.55) + E(181, 669, 16, 3.5, k.dark);
    if (id === 'sandals') return E(181, 667, 16, 5, k.dark, { stroke: LINE, w: 2 }) + L('M168 653 L194 653', LINE, 6.5) + L('M168 653 L194 653', k.c, 4) +
      L('M170 661 L192 661', LINE, 6.5) + L('M170 661 L192 661', k.c, 4) + L('M174 642 L189 642', LINE, 5) + L('M174 642 L189 642', k.c, 2.6) + C(181, 653, 3.2, '#FFD45C', { stroke: LINE, w: 1 });
    if (id === 'slippers') return P(ell(181, 658, 19, 13), k.c) +
      P('M172 648 C164 632 168 622 174 626 C178 630 178 640 177 648 Z', k.c, { w: 2.4 }) + P('M186 648 C186 636 190 624 196 628 C200 634 194 642 190 649 Z', k.c, { w: 2.4 }) +
      C(175, 657, 2, DARK) + C(187, 657, 2, DARK) + E(181, 662, 3, 2, '#F48FA8') + F('M173 645 C171 637 172 632 174 633 C176 636 176 641 175 645 Z', '#FFB3CB');
    if (id === 'daisy-sandals') return E(181, 667, 16, 4, k.dark, { stroke: LINE, w: 2 }) +
      L('M174 639 L190 641 M168 655 Q181 643 194 655', LINE, 6) +
      L('M174 639 L190 641 M168 655 Q181 643 194 655', k.c, 3.8) + flower(181, 651, PEARL, 4.4);
    const ankleBoot = 'M168 604 L195 604 C195 622 195 636 197 646 C199 657 196 663 181 663 C168 663 164 658 165 648 C166 634 168 620 168 604 Z';
    if (id === 'ice-boots') return P('M168 592 L196 592 C196 612 196 630 197 648 C199 662 196 671 181 671 C169 671 164 665 165 653 C166 630 168 612 168 592 Z', k.c) +
      P('M165 606 L162 585 L168 594 L171 573 L177 590 L182 565 L187 590 L193 575 L195 594 L199 587 L198 606 C190 611 173 611 165 606 Z', ICE, { stroke: ICE_LINE, w: 2 }) +
      L('M171.5 584 L173 602 M182 576 L182 604 M192 584 L191 602', '#FFFFFF', 1.8) + flake(181, 630, 9, frost(k), 1.9) +
      P('M164 662 L168 652 L173 660 L178 648 L184 660 L190 650 L194 660 L198 654 L198 664 C196 670 190 672 181 672 C171 672 165 669 164 662 Z', ICE, { stroke: ICE_LINE, w: 2 });
    if (id === 'ice-skates') return L('M171 662 L171 669 M190 662 L190 669', '#8E9BB0', 4) + P('M197 668 L166 668 C163 668 162 666 162 664 L160 664 C159 669 162 673 167 673 L197 673 Z', '#DCE6F2', { stroke: '#7F8DA6', w: 1.6 }) +
      P(ankleBoot, k.c) + P(ell(181.5, 602, 17, 8), '#FFFFFF') + L('M176 616 L188 621 M188 616 L176 621 M176 627 L188 632 M188 627 L176 632', sole === '#FFFFFF' ? '#FFFFFF' : k.dark, 2.2) + flake(181, 648, 6.5, frost(k), 1.6);
    if (id === 'roller-skates') return P('M164 658 L198 658 L198 664 L164 664 Z', '#DCE6F2', { stroke: '#7F8DA6', w: 1.6 }) + [170, 192].map(x => C(x, 666.5, 5.6, k.light, { stroke: LINE, w: 2.2 }) + C(x, 666.5, 1.8, '#8E9BB0')).join('') +
      P('M168 604 L195 604 C195 622 195 632 197 642 C199 652 196 659 181 659 C168 659 164 653 165 644 C166 632 168 620 168 604 Z', k.c) + P('M166 600 L197 600 L197 611 L166 611 Z', k.light) + L('M175 614 L191 621 M191 614 L175 621 M175 621 L191 629.5 M191 621 L175 629.5 M175 629.5 L191 637 M191 629.5 L175 637', sole === '#FFFFFF' ? '#FFFFFF' : k.dark, 1.9);
    if (id === 'ballet') {
      const ribbon = 'M170 651 L191 631 M192 651 L173 631 M173 631 L191 611 M191 631 L174 611 M173 607 L191 607';
      return P('M166 660 C166 651 172 648 181 648 C190 648 196 651 196 660 C196 668 190 671 181 671 C172 671 166 668 166 660 Z', k.c) + E(181, 653, 9, 4.2, ctx.skin) +
        L(ribbon, LINE, 5) + L(ribbon, k.c, 2.8) + P(heart(181, 662, 2.8), k.light, { w: 1.2 }) +
        P('M182 607 C176 599 170 602 171 608 C172 613 178 611 182 607 C186 599 194 602 193 608 C192 613 186 611 182 607 Z', k.c, { w: 1.8 });
    }
    if (id === 'cowgirl') return P('M166 578 C172 580 178 586 182 592 C186 586 192 580 198 578 C197 606 196 630 197 648 C199 662 196 671 181 671 C169 671 164 665 165 653 C166 630 167 606 166 578 Z', k.c) +
      L('M170 590 C175 593 179 598 182 603 C185 598 189 593 194 590 M172 654 C176 646 187 646 191 654', lum(k.c) > 0.85 ? k.dark : k.light, 2.4) + P(star(182, 621, 9.6, 4.1, 5), '#F6C945', { w: 1.6 }) + L('M166 664 C172 670 190 670 197 664', k.dark, 3);
    if (id === 'star-shoes') return P('M168 608 L196 608 C195 626 196 642 198 655 L198 662 L165 662 C164 644 168 626 168 608 Z', k.c) + P('M169 659 C171 649 191 649 193 659 L194 662 L168 662 Z', sole, { w: 2 }) +
      P('M164 660 L199 660 C200 667 194 671 181 671 C168 671 163 667 164 660 Z', sole) + L('M175 617 L189 624.5 M189 617 L175 624.5 M175 624.5 L189 632 M189 624.5 L175 632 M175 640 L189 647 M189 640 L175 647', sole === '#FFFFFF' ? '#FFFFFF' : k.dark, 1.9) + P(star(182, 634, 6.6, 2.9, 5), '#F6C945', { w: 1.3 });
    return '';
  }

  /* ---------- hats ---------- */
  const HATS = list([['none', 'None'], ['crown', 'Crown'], ['tiara', 'Tiara'], ['bow', 'Big bow'], ['headband', 'Headband'], ['flowers', 'Flower crown'],
    ['cat', 'Kitty ears'], ['bunny', 'Bunny ears'], ['unicorn', 'Unicorn'], ['sunhat', 'Sun hat'], ['beanie', 'Bobble hat'],
    ['pearl-band', 'Pearl band'], ['butterfly-band', 'Butterfly band'], ['star-band', 'Star band'], ['ribbon-band', 'Ribbon band'],
    ['ice-tiara', 'Ice tiara'], ['ice-band', 'Ice band'], ['heart-tiara', 'Heart tiara'], ['star-tiara', 'Moon tiara'], ['flower-tiara', 'Flower tiara'], ['butterfly-tiara', 'Butterfly tiara'],
    ['king-crown', 'King crown']]);
  // How the Hats drawer groups them. Every hat belongs in one group (a test checks).
  const HAT_GROUPS = {
    tiaras: ['none', 'crown', 'king-crown', 'tiara', 'ice-tiara', 'heart-tiara', 'star-tiara', 'flower-tiara', 'butterfly-tiara'],
    bands: ['none', 'headband', 'flowers', 'pearl-band', 'butterfly-band', 'star-band', 'ribbon-band', 'ice-band'],
    ears: ['none', 'cat', 'bunny', 'unicorn'],
    hats: ['none', 'bow', 'sunhat', 'beanie'],
  };
  const HOOPS = new Set(['headband', 'flowers', 'cat', 'bunny', 'unicorn', 'pearl-band', 'butterfly-band', 'star-band', 'ribbon-band', 'ice-band']);
  const band = (d, c) => L(d, LINE, 13) + L(d, c, 8);
  const BAND = 'M130 132 C128 84 162 60 200 60 C238 60 272 84 270 132';
  const PEARL = '#FFF8EF';
  const GOLD = '#E3B23C';
  const CANDY_BEADS = ['#FFB1BF', '#FFD59F', '#FFF0A4', '#ACE3C7', '#A9DFFF', '#CFB6F6'];
  function flower(x, y, c, r = 6.5) {
    let m = '';
    for (let i = 0; i < 5; i++) {
      const a = (i * 72 - 90) * Math.PI / 180;
      m += C(r1(x + Math.cos(a) * r * 0.95), r1(y + Math.sin(a) * r * 0.95), r, c, { stroke: LINE, w: 1.4 });
    }
    return m + C(x, y, r * 0.55, '#FFD45C', { stroke: LINE, w: 1.2 });
  }
  function drawHat(ctx, id, k) {
    if (PAINT['hat-' + id]) {
      const wear = (position, piece) => `<g transform="${position}">${piece}</g>`;
      if (!HOOPS.has(id)) {
        const painted = tinted('hat-' + id, k.c);
        if (id === 'beanie') return wear('translate(200 0) scale(1.19 .88) translate(-200 0)', painted);
        if (id === 'sunhat') return wear('translate(200 0) scale(1.1 .96) translate(-200 0)', painted);
        if (id === 'bow') return wear('translate(243 86) rotate(22) scale(.77) translate(-200 -70)', painted);
        // The original paintings show the empty opening. Tuck the back rim behind the hair.
        const crown = id === 'crown' || id === 'king-crown';
        const edge = id === 'king-crown' ? 'M126 -10 H274 V88 Q200 72 126 88 Z'
          : crown ? 'M140 0 H260 V86 Q200 68 140 86 Z' : 'M110 0 H290 V117 Q200 108 110 117 Z';
        ctx.defs.push(`<clipPath id="${ctx.uid}-rim"><path d="${edge}"/></clipPath>`);
        const front = `<g clip-path="url(#${ctx.uid}-rim)">${painted}</g>`;
        const lift = ctx.s.hair === 'curly' ? -12 : 0;
        return wear(crown ? `translate(0 ${5 + lift})` : `translate(0 ${-6 + lift})`, front);
      }
      // The ends of a headband fade away under her hair, in the picture and in the colour below it.
      const fill = ctx.uid + '-hoop';
      ctx.defs.push(`<linearGradient id="${fill}" gradientUnits="userSpaceOnUse" x1="0" y1="116" x2="0" y2="138">` +
        `<stop offset="0" stop-color="${k.c}"/><stop offset="1" stop-color="${k.c}" stop-opacity="0"/></linearGradient>`);
      return tinted('hat-' + id, `url(#${fill})`);
    }
    const gold = '#F6C945', goldD = '#D9A42E';
    // Without paint.js, the newer tiaras borrow the first one's shape.
    switch (id.endsWith('-tiara') || id === 'ice-band' ? 'tiara' : id) {
      case 'crown':
        return P('M166 74 L162 34 L183 56 L200 24 L217 56 L238 34 L234 74 Z', gold) + P('M164 62 L236 62 L236 78 L164 78 Z', goldD) +
          C(182, 70, 4.2, k.c, { stroke: LINE, w: 1.4 }) + C(200, 70, 5, k.c, { stroke: LINE, w: 1.4 }) + C(218, 70, 4.2, k.c, { stroke: LINE, w: 1.4 }) +
          C(162, 34, 4.5, gold, { stroke: LINE, w: 1.6 }) + C(200, 24, 4.5, gold, { stroke: LINE, w: 1.6 }) + C(238, 34, 4.5, gold, { stroke: LINE, w: 1.6 });
      case 'king-crown':
        // Classic closed royal King crown: plush velvet dome, gold arches, orb + cross, jewels, and white ermine trim.
        return P('M152 68 C144 36 168 18 200 20 C232 18 256 36 248 68 Z', k.c, { w: 2.6 }) +
          L('M200 20 C190 36 186 52 186 68 M200 20 C210 36 214 52 214 68 M152 62 C152 26 178 16 200 20 C222 16 248 26 248 62', LINE, 8.5) +
          L('M200 20 C190 36 186 52 186 68 M200 20 C210 36 214 52 214 68 M152 62 C152 26 178 16 200 20 C222 16 248 26 248 62', gold, 4.5) +
          P('M200 1 L200 15 M194 7 L206 7', gold, { stroke: LINE, w: 4.5 }) + P('M200 1 L200 15 M194 7 L206 7', gold, { stroke: gold, w: 2.2 }) +
          C(200, 17, 6.5, gold, { stroke: LINE, w: 2 }) +
          P('M152 54 L168 62 L182 48 L200 60 L218 48 L232 62 L248 54 L248 72 L152 72 Z', goldD) +
          C(168, 63, 4.2, k.c, { stroke: LINE, w: 1.4 }) + C(200, 62, 5.2, k.c, { stroke: LINE, w: 1.4 }) + C(232, 63, 4.2, k.c, { stroke: LINE, w: 1.4 }) +
          [160, 176, 192, 208, 224, 240].map(x => C(x, 73, 5.8, '#FCF9F4', { stroke: '#BFB3C4', w: 1.4 })).join('') +
          [160, 176, 192, 208, 224, 240].map(x => C(x, 74, 1.4, '#3A2E3D')).join('');
      case 'tiara':
        return band('M146 98 C170 80 230 80 254 98', '#E3E8F2') + P('M172 86 L181 66 L190 82 L200 50 L210 82 L219 66 L228 86 C214 80 186 80 172 86 Z', '#EEF2FA', { w: 2.4 }) +
          P(heart(200, 72, 6), k.c, { w: 1.4 }) + C(181, 78, 3, k.c, { stroke: LINE, w: 1 }) + C(219, 78, 3, k.c, { stroke: LINE, w: 1 });
      case 'bow':
        return union(['M246 78 C232 50 206 54 212 78 C206 100 232 104 246 78 Z', 'M246 78 C262 54 288 56 282 80 C286 102 262 104 246 78 Z'], k.c) +
          P('M240 84 L230 110 L240 106 L246 114 L250 86 Z', k.dark, { w: 2.4 }) + C(246, 78, 8, k.dark, { stroke: LINE, w: 2.4 }) +
          L('M222 70 C226 64 232 66 236 72', k.light, 2.4, 0.8) + L('M270 70 C266 64 260 66 256 72', k.light, 2.4, 0.8);
      case 'headband':
        return band(BAND, k.c) + flower(150, 86, k.light, 6);
      case 'flowers': {
        let m = band(BAND, '#7CC47A');
        const pts = [190, 210, 230, 250, 270, 290, 310, 330, 350];
        pts.forEach((deg, i) => {
          const a = deg * Math.PI / 180;
          m += flower(r1(200 + Math.cos(a) * 74), r1(124 + Math.sin(a) * 62), [k.c, '#FFFFFF', k.light][i % 3], 6.5);
        });
        return m;
      }
      case 'cat':
        return band(BAND, k.dark) + both(P('M136 104 L142 48 L182 74 Z', k.c) + F('M145 94 L148 62 L170 77 Z', '#FFB3CB'));
      case 'bunny':
        return band(BAND, k.dark) + both(P('M166 78 C148 34 148 -4 162 -6 C176 -8 186 30 184 74 Z', k.c) + F('M168 70 C158 40 158 10 164 8 C172 8 176 36 177 70 Z', '#FFB3CB'));
      case 'unicorn':
        return band(BAND, k.c) + both(P('M150 88 L150 56 L178 70 Z', '#FFFFFF') + F('M155 80 L155 63 L170 71 Z', '#FFB3CB')) +
          P('M188 62 L200 2 L212 62 Z', gold) + L('M191 50 L209 44 M194 34 L206 30 M197 18 L203 16', goldD, 2) +
          flower(176, 70, k.light, 5.5) + flower(224, 70, '#FFFFFF', 5.5);
      case 'sunhat':
        return E(200, 96, 106, 22, k.c, { stroke: LINE, w: 3 }) + P('M144 94 C144 46 256 46 256 94 C230 100 170 100 144 94 Z', k.c) +
          P('M145 80 C170 88 230 88 255 80 L256 92 C230 100 170 100 144 92 Z', '#FFFFFF', { w: 2.4 }) + flower(240, 86, k.light, 6.5);
      case 'beanie': {
        let m = P('M124 120 C122 66 160 42 200 42 C240 42 278 66 276 120 Z', k.c);
        for (let x = 148; x <= 252; x += 13) m += L(`M${x} 112 C${x + (x - 200) * 0.05} 90 ${x + (x - 200) * 0.1} 70 ${200 + (x - 200) * 0.6} 52`, k.dark, 1.6, 0.6);
        return m + P('M120 106 C150 118 250 118 280 106 L282 130 C250 144 150 144 118 130 Z', k.dark) + P(circ(200, 40, 17), k.light) + both(L('M190 32 C194 28 198 28 200 30', '#FFFFFF', 2, 0.7));
      }
      case 'pearl-band':
        return band(BAND, k.c) + [[133, 106], [140, 93], [150, 81], [165, 71], [182, 63], [200, 60],
          [218, 63], [235, 71], [250, 81], [260, 93], [267, 106]].map(([x, y]) =>
          C(x, y, 5.3, PEARL, { stroke: k.dark, w: 1.3 })).join('');
      case 'butterfly-band':
        return band(BAND, k.c) +
          P('M244 76 C213 43 215 81 233 82 C217 96 239 105 244 83 C252 104 273 94 256 81 C274 77 273 45 244 76 Z', k.light, { w: 2 }) +
          L('M244 73 L245 86', k.dark, 3) + C(232, 72, 3, k.c) + C(256, 71, 3, k.c);
      case 'star-band':
        return band(BAND, k.dark) + P(star(200, 57, 17, 8), k.c, { w: 2.4 }) +
          both(P(star(174, 64, 10, 4.7), '#FFE27A', { w: 2 }) + C(156, 76, 4, k.light, { stroke: LINE, w: 1.4 }));
      case 'ribbon-band':
        return band(BAND, k.c) + L('M131 120 C139 88 166 72 200 72 C234 72 261 88 269 120', k.light, 3) +
          P('M151 78 C131 62 123 71 129 83 C133 92 142 88 151 83 C165 89 174 82 171 72 C168 62 160 68 151 78 Z', k.light, { w: 2.2 }) +
          C(151, 80, 5.5, k.dark, { stroke: LINE, w: 1.4 });
      default: return '';
    }
  }

  /* ---------- sparkle things ---------- */
  const GLASSES = list([['none', 'None'], ['round', 'Round'], ['hearts', 'Heart shades'], ['stars', 'Star shades'], ['cateye', 'Cat-eye'],
    ['daisy', 'Daisy shades'], ['butterfly', 'Butterfly shades'], ['square', 'Big square shades'], ['aviator', 'Aviator shades'], ['rainbow', 'Rainbow shades']]);
  const NECKLACES = list([['none', 'None'], ['pearls', 'Pearls'], ['locket', 'Heart locket'], ['choker', 'Choker'],
    ['star', 'Star pendant'], ['moon', 'Moon pendant'], ['daisy', 'Daisy necklace'], ['rainbow', 'Rainbow beads'], ['gem', 'Gem pendant']]);
  const BRACELETS = list([['none', 'None'], ['charm', 'Heart charm'], ['beads', 'Candy beads'], ['daisy', 'Daisy bracelet'], ['bangles', 'Double bangles']]);
  const EARRINGS = list([['none', 'None'], ['studs', 'Studs'], ['hoops', 'Hoops'], ['hearts', 'Hearts'], ['stars', 'Stars']]);
  const CARRY = list([['none', 'None'], ['bag', 'Handbag'], ['wand', 'Magic wand'], ['balloon', 'Balloon'], ['straw-bag', 'Straw bag']]);
  const WINGS = list([['none', 'None'], ['fairy', 'Fairy'], ['butterfly', 'Butterfly'], ['angel', 'Angel'],
    ['pegasus', 'Unicorn'], ['dragonfly', 'Dragonfly'], ['petal', 'Petal'], ['leaf', 'Leaf'],
    ['heart', 'Heart'], ['moon', 'Moon moth'], ['ice', 'Snow queen'], ['dragon', 'Dragon']]);
  const WING_COLORS = FABRICS.concat(HAIR_COLORS.filter(c => c.grad));
  const SHEER = { fairy: 0.84, dragonfly: 0.8, ice: 0.86 };  // wings you can see a little way through
  const PETS = list([['none', 'None'], ['kitten', 'Kitten'], ['puppy', 'Puppy'], ['bunny', 'Bunny'], ['fox', 'Fox cub'],
    ['penguin', 'Penguin'], ['polar-bear', 'Polar bear'], ['unicorn', 'Unicorn'], ['dragon', 'Dragon'],
    ['hamster', 'Hamster'], ['hamster-kitty', 'Hamster kitty'], ['polar-cub', 'Polar bear cub']]);
  // "Natural" gives each pet its own coat; the rest are the same for every pet.
  const PET_COATS = { kitten: '#F0A868', puppy: '#B98258', bunny: '#B9AFB4', fox: '#EC8648', penguin: '#5E7196', 'polar-bear': '#F6F1EA', unicorn: '#F3D3EA', dragon: '#86CF9A',
    hamster: '#F4B467', 'hamster-kitty': '#D09770', 'polar-cub': '#F0F8FF' };
  const PET_COLORS = list([
    ['natural', 'Natural', '#F0A868', { swatch: 'conic-gradient(#F0A868 0 33%, #FBF8F5 0 66%, #9A6A48 0)' }],
    ['cream', 'Cream', '#F5E2C4'], ['ginger', 'Ginger', '#EE9A54'], ['brown', 'Brown', '#9A6A48'], ['grey', 'Grey', '#A6A4B2'],
  ]).concat(['white', 'black', 'pink', 'rose', 'coral', 'yellow', 'mint', 'green', 'teal', 'sky', 'blue', 'lilac', 'purple'].map(id => byId(FABRICS, id)),
    HAIR_COLORS.filter(c => c.grad));

  function drawGlasses(ctx, id, k) {
    if (PAINT['glasses-' + id]) return tinted('glasses-' + id, k.c);
    const frame = lum(k.c) > 0.85 ? '#C9CED9' : k.c;
    if (id === 'round') return both(P(circ(170, 170, 21), '#FFFFFF', { fo: 0.15, w: 5.5 }) + P(circ(170, 170, 21), 'none', { stroke: frame, w: 3 }) + L('M149 166 L128 160', frame, 3)) +
      L('M191 168 Q200 162 209 168', frame, 3);
    if (id === 'hearts') return both(P(heart(170, 171, 19), k.c, { fo: 0.72 }) + L('M140 160 L128 158', LINE, 3)) + L('M187 160 Q200 154 213 160', LINE, 3);
    if (id === 'stars') return both(P(star(170, 170, 26, 13, 5), k.c, { fo: 0.72 }) + L('M146 160 L128 158', LINE, 3)) + L('M192 166 Q200 160 208 166', LINE, 3);
    if (id === 'cateye') return both(P('M146 160 C150 152 186 152 192 162 C192 178 182 188 170 188 C156 188 148 176 146 160 Z', k.c, { fo: 0.3 }) +
      P('M147 161 L136 146 L156 154 Z', frame, { w: 2 }) + L('M146 160 C150 152 186 152 192 162', frame, 4)) + L('M192 164 Q200 158 208 164', frame, 3);
    const lens = mix(k.c, DARK, 0.62);
    const shine = L('M156 169 Q159 162 166 160', '#FFFFFF', 2.2, 0.7);
    let rims;
    switch (id) {
      case 'daisy':
        rims = Array.from({ length: 10 }, (_, i) => {
          const a = i * Math.PI / 5;
          return C(r1(170 + 19 * Math.cos(a)), r1(170 + 19 * Math.sin(a)), 6, frame, { stroke: LINE, w: 1.3 });
        }).join('') + C(170, 170, 16, lens, { stroke: '#FFE27A', w: 2.4 });
        break;
      case 'butterfly':
        rims = P('M143 152 C151 146 172 153 192 162 C189 169 185 173 181 175 C195 193 164 202 153 188 C146 179 145 169 143 152 Z',
          lens, { stroke: frame, w: 5 }) + C(151, 155, 3, k.light);
        break;
      case 'square':
        rims = P('M151 151 L185 151 Q193 152 193 160 L189 181 Q188 187 181 188 L155 188 Q149 187 148 181 L145 160 Q144 153 151 151 Z',
          lens, { stroke: frame, w: 5 });
        break;
      case 'aviator':
        rims = P('M147 158 C159 151 184 151 192 160 C193 171 180 190 169 191 C156 191 146 176 147 158 Z',
          lens, { stroke: GOLD, w: 3 });
        return both(L('M146 161 L128 157', GOLD, 3) + rims + shine) +
          L('M190 162 Q200 157 210 162 M188 155 Q200 149 212 155', GOLD, 2.5);
      case 'rainbow':
        rims = C(170, 170, 21, lens, { stroke: frame, w: 4 }) +
          L('M146 167 A24 24 0 0 1 194 167', '#F89EAA', 4) +
          L('M150 167 A20 20 0 0 1 190 167', '#FFE27A', 3) +
          L('M153 167 A17 17 0 0 1 187 167', '#ACE3C7', 3);
        break;
      default: return '';
    }
    return both(L('M150 162 L129 157', frame, 3.5) + rims + shine) + L('M192 167 Q200 161 208 167', frame, 3.5);
  }
  function drawNecklace(ctx, id, k) {
    if (PAINT['necklace-' + id]) return tinted('necklace-' + id, k.c);
    const pt = t => { const u = 1 - t; return [r1(u * u * 182 + 2 * u * t * 200 + t * t * 218), r1(u * u * 264 + 2 * u * t * 320 + t * t * 264)]; };
    if (id === 'pearls') { let m = ''; for (let i = 0; i <= 10; i++) { const [x, y] = pt(i / 10); m += C(x, y, 3.8, '#FFFDF8', { stroke: '#BBAFC2', w: 1.2 }); } return m; }
    if (id === 'locket') return L('M182 264 Q200 320 218 264', '#E3B23C', 1.8) + P(heart(200, 296, 9), k.c, { w: 2 }) + C(197, 293, 1.8, '#FFFFFF', { op: 0.8 });
    if (id === 'choker') return P('M187 238 L213 238 L213 248 L187 248 Z', k.c, { w: 2 }) + C(200, 252, 4.5, k.light, { stroke: LINE, w: 1.6 });
    const chain = L('M182 263 Q200 313 218 263', GOLD, 2);
    switch (id) {
      case 'star': return chain + P(star(200, 294, 10, 4.5), k.c, { w: 1.8 }) + C(198, 291, 1.5, k.light);
      case 'moon': return chain + P('M202 283 C187 284 188 306 203 305 Q209 304 211 298 C200 302 195 291 202 283 Z', k.c, { w: 1.8 }) +
        P(star(205, 288, 4.5, 2), '#FFE27A', { w: 1 });
      case 'daisy': return chain + flower(200, 294, k.light, 5.5);
      case 'rainbow': return Array.from({ length: 11 }, (_, i) => {
        const [x, y] = pt(i / 10);
        return C(x, y, i === 5 ? 5.4 : 3.6, i === 5 ? k.c : CANDY_BEADS[i % CANDY_BEADS.length], { stroke: LINE, w: 1.15 });
      }).join('');
      case 'gem': return chain + P('M200 285 L209 293 L200 305 L191 293 Z', k.c, { w: 1.8 }) +
        F('M200 287 L204 293 L200 302 L196 293 Z', k.light) + L('M192 293 L208 293', k.dark, 1.1);
      default: return '';
    }
  }
  function drawBracelet(ctx, id, k) {
    if (PAINT['bracelet-' + id]) {
      const { top, dress, outfit } = ctx.s, sleeve = outfit === 'dress' ? dress === 'skater' : ['hoodie', 'jumper', 'royal', 'shirt', 'king-robe', 'king-jacket'].includes(top);
      const m = tinted('bracelet-' + id, k.c);
      // A long sleeve is wider than her wrist, so the bracelet goes round the cuff.
      return sleeve ? `<g transform="translate(264 420) scale(1.22) translate(-264 -420)">${m}</g>` : m;
    }
    // The doll's left wrist is on the right of the frame, clear of the bag and wand.
    const bandPath = 'M254 423 Q264 429 274 421';
    switch (id) {
      case 'charm': return L(bandPath, LINE, 4.8) + L(bandPath, GOLD, 2.8) +
        L('M265 428 L266 433', GOLD, 2) + P(heart(266, 435, 5.2), k.c, { w: 1.5 });
      case 'beads': return [[254, 422], [259, 425], [264, 426], [269, 425], [274, 422]].map(([x, y], i) =>
        C(x, y, 3.2, i === 2 ? k.c : CANDY_BEADS[i], { stroke: LINE, w: 1 })).join('');
      case 'daisy': return L(bandPath, LINE, 5.5) + L(bandPath, k.c, 3.5) + flower(264, 425, k.light, 3.8);
      case 'bangles': return L('M253 416 Q263 422 273 414 ' + bandPath, LINE, 5.5) +
        L('M253 416 Q263 422 273 414', k.light, 3.5) + L(bandPath, k.c, 3.5);
      default: return '';
    }
  }
  function drawEarrings(ctx, id, k) {
    if (PAINT['earrings-' + id]) return both(tinted('earrings-' + id, k.c));
    if (id === 'studs') return both(C(124, 186, 4.5, k.c, { stroke: LINE, w: 1.4 }) + C(122.5, 184.5, 1.3, '#FFFFFF'));
    if (id === 'hoops') return both(C(124, 196, 9, 'none', { stroke: '#E3B23C', w: 3 }));
    if (id === 'hearts') return both(L('M124 186 L124 192', '#E3B23C', 1.6) + P(heart(124, 199, 6), k.c, { w: 1.6 }));
    if (id === 'stars') return both(L('M124 186 L124 191', '#E3B23C', 1.6) + P(star(124, 199, 8, 3.5, 5), k.c, { w: 1.4 }));
    return '';
  }
  // The left wing is painted and the right one is its mirror image. Colour runs from her back out to the tips.
  function drawWings(ctx, id, k) {
    if (PAINT['wings-' + id]) {
      const fill = ctx.uid + '-wing', stops = k.grad || [shade(k.c, 0.1), k.c, tint(k.c, 0.28)];
      ctx.defs.push(`<linearGradient id="${fill}" gradientUnits="userSpaceOnUse" x1="190" y1="330" x2="50" y2="190">` +
        stops.map((c, i) => `<stop offset="${r1(i / (stops.length - 1))}" stop-color="${c}"/>`).join('') + '</linearGradient>');
      return both(tinted('wings-' + id, `url(#${fill})`, SHEER[id], k.over));
    }
    // Without paint.js, the newer wings borrow the fairy shape.
    if (id === 'fairy' || (id !== 'none' && id !== 'butterfly' && id !== 'angel')) return both(P('M196 296 C160 236 92 170 58 196 C28 222 70 292 188 314 Z', k.c, { op: 0.62, w: 2.4 }) +
      P('M190 322 C140 330 84 374 100 416 C116 452 166 400 194 336 Z', k.light, { op: 0.62, w: 2.4 }) +
      L('M190 304 C150 270 110 230 80 210', '#FFFFFF', 2, 0.8) + L('M188 328 C160 360 130 390 112 410', '#FFFFFF', 2, 0.8) +
      F(sparkle(86, 222, 6), '#FFFFFF', 0.9) + F(sparkle(120, 392, 5), '#FFFFFF', 0.9));
    if (id === 'butterfly') return both(P('M196 300 C170 220 70 150 40 200 C14 248 80 310 192 318 Z', k.c) +
      P('M192 324 C150 330 70 380 96 430 C120 470 176 410 196 338 Z', k.dark) +
      C(86, 212, 13, '#FFFFFF', { op: 0.75 }) + C(64, 238, 7, '#FFFFFF', { op: 0.75 }) + C(110, 410, 10, '#FFFFFF', { op: 0.7 }) +
      L('M190 306 C150 270 100 230 60 214', shade(k.c, 0.35), 2, 0.6));
    if (id === 'angel') {
      const c = tint(k.c, 0.75);
      return both(P('M196 300 C150 246 80 196 36 226 C56 236 46 248 66 254 C56 266 70 276 90 278 C82 292 102 300 120 300 C118 314 140 320 160 314 C164 328 184 328 194 320 Z', c) +
        L('M70 254 C110 260 150 280 190 304', shade(c, 0.25), 1.6, 0.6) + L('M96 280 C130 286 160 296 188 312', shade(c, 0.25), 1.6, 0.6));
    }
    return '';
  }
  function drawCarry(ctx, id, k) {
    const hand = union([HAND], ctx.skin, { stroke: ctx.skinLine }) +
      L('M124 440 C124 446 127 450 131 451', ctx.skinLine, 1.6, 0.6);
    if (PAINT['carry-' + id]) {
      // Move a point on the handle (or string) to the palm, then draw fingers over it.
      const grip = {
        wand: 'translate(131 442) scale(-1 1) translate(-94 -459)',
        balloon: 'translate(269 442) rotate(21) scale(.93) translate(-307 -425)',
        bag: 'translate(0 34)',
        'straw-bag': 'translate(0 33)',
      };
      return `<g transform="${grip[id]}">${tinted('carry-' + id, k.c)}</g>` +
        (id === 'balloon' ? `<g transform="${MIRROR}">${hand}</g>` : hand);
    }
    if (id === 'bag') return L('M116 456 C114 424 148 424 146 456', LINE, 7) + L('M116 456 C114 424 148 424 146 456', k.dark, 4) + hand +
      P('M104 452 L158 452 L162 496 C162 500 159 502 155 502 L107 502 C103 502 100 500 100 496 Z', k.c) +
      P('M104 452 L158 452 L157 472 C141 480 121 480 105 472 Z', k.dark) + C(131, 474, 4, '#F6C945', { stroke: LINE, w: 1.4 });
    if (id === 'wand') return L('M130 446 L94 376', LINE, 8) + L('M130 446 L94 376', '#FBE7F3', 5) + hand +
      L('M101 389 C90 398 104 405 95 415', k.c, 3.2) + P(star(90, 366, 21, 9, 5), '#FFD45C', { w: 2.6 }) + C(84, 360, 3, '#FFFFFF', { op: 0.8 }) +
      F(sparkle(62, 340, 7), '#FFE89A') + F(sparkle(120, 334, 5), '#FFE89A');
    if (id === 'balloon') return L('M268 438 C282 400 298 340 322 284', LINE, 1.6, 0.75) + P('M316 286 L322 278 L326 288 Z', k.c, { w: 1.6 }) +
      P(heart(322, 250, 26), k.c, { w: 2.6 }) + E(306, 236, 5, 9, '#FFFFFF', { op: 0.55, t: 'rotate(-30 306 236)' }) +
      `<g transform="${MIRROR}">${hand}</g>`;
    if (id === 'straw-bag') return L('M111 471 C107 430 150 430 146 471', LINE, 7) +
      L('M111 471 C107 430 150 430 146 471', k.c, 4.2) + hand +
      P('M100 465 Q129 473 158 465 L153 495 Q130 509 105 495 Z', '#E9BC7F') +
      L('M104 475 Q129 483 155 475 M105 482 Q129 491 154 482 M106 490 Q130 498 153 490', '#B67F51', 1.5) +
      L('M100 465 Q129 473 158 465', k.c, 5) + flower(145, 480, k.light, 4.5);
    return '';
  }

  // Keep the original pet and colour as the first place, including on older photos.
  const PET_SLOTS = 4;
  function petAt(look, slot) {
    return slot ? look.extraPets[slot - 1] : look;
  }
  function setPet(look, slot, key, value) {
    const next = normalise(look);
    if (Number.isInteger(slot) && slot >= 0 && slot < PET_SLOTS &&
        (key === 'pet' || key === 'petColor') && valid(key, value)) petAt(next, slot)[key] = value;
    return next;
  }
  function drawPets(ctx) {
    const pets = [ctx.s, ...ctx.s.extraPets].filter(p => p.pet !== 'none');
    const positions = [[], [320], [320, 80], [278, 80, 354], [278, 122, 354, 46]][pets.length];
    return pets.map((p, i) => {
      const x = positions[i], scale = pets.length <= 2 || x === 80 ? 1 : 0.59;
      const pet = drawPet(ctx, p.pet, p.petColor, i);
      return `<g transform="translate(${x} 683) scale(${scale}) translate(-320 -683)">${pet}</g>`;
    }).join('');
  }
  function drawPet(ctx, id, colour, index) {
    if (id === 'none') return '';
    const coat = byId(PET_COLORS, colour);
    const k = coat.id === 'natural' ? { c: PET_COATS[id] || coat.c } : coat;
    let fill = k.c;
    if (k.grad) {
      const gradient = ctx.uid + '-coat' + (index || '');
      fill = `url(#${gradient})`;
      ctx.defs.push(`<linearGradient id="${gradient}" gradientUnits="userSpaceOnUse" x1="300" y1="552" x2="330" y2="686">` +
        k.grad.map((c, i) => `<stop offset="${r1(i / (k.grad.length - 1))}" stop-color="${c}"/>`).join('') + '</linearGradient>');
    }
    const ground = E(320, 683, 44, 7, '#2A1B33', { op: 0.13 });
    if (PAINT['pet-' + id]) return ground + tinted('pet-' + id, fill);
    // Without paint.js, every pet is a simple round-eared friend.
    return ground + union([ell(320, 650, 34, 32), circ(320, 600, 32), circ(298, 574, 12), circ(342, 574, 12)], fill) +
      E(320, 658, 18, 20, '#FFFFFF', { op: 0.75 }) + C(309, 600, 4, DARK) + C(331, 600, 4, DARK) + E(320, 611, 5, 3.6, DARK) + L('M313 618 Q320 624 327 618', DARK, 2);
  }

  /* ---------- scenes ---------- */
  const SKY = (id, a, b) => `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="-200" x2="0" y2="600"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
  const BIG = (fill, y0 = -900, y1 = 600) => `<rect x="-1400" y="${y0}" width="3200" height="${y1 - y0}" fill="${fill}"/>`;
  const FLOOR = (fill, y = 596) => `<rect x="-1400" y="${y}" width="3200" height="1000" fill="${fill}"/>`;
  const cloud = (x, y, s) => F(`M${x - 40 * s} ${y} C${x - 44 * s} ${y - 22 * s} ${x - 16 * s} ${y - 30 * s} ${x - 6 * s} ${y - 18 * s} C${x} ${y - 40 * s} ${x + 34 * s} ${y - 36 * s} ${x + 30 * s} ${y - 14 * s} C${x + 50 * s} ${y - 16 * s} ${x + 52 * s} ${y + 4 * s} ${x + 36 * s} ${y + 6 * s} L${x - 36 * s} ${y + 6 * s} C${x - 50 * s} ${y + 6 * s} ${x - 52 * s} ${y - 2 * s} ${x - 40 * s} ${y} Z`, '#FFFFFF', 0.92);
  const tree = (x, y, s, leaf) => P(`M${x - 10 * s} ${y} L${x - 8 * s} ${y - 90 * s} L${x + 8 * s} ${y - 90 * s} L${x + 10 * s} ${y} Z`, '#9C6B4A', { w: 2.4 }) +
    union([circ(x, y - 130 * s, 50 * s), circ(x - 40 * s, y - 100 * s, 36 * s), circ(x + 40 * s, y - 100 * s, 36 * s)], leaf, { w: 2.4 });
  const RAINBOW = ['#FF9FAF', '#FFC49B', '#FFE59C', '#A0DFB9', '#A9DAF6', '#C8B6ED'];
  function picnicScene(uid) {
    const blanket = 'M-185 616 L95 616 L154 717 L-252 717 Z';
    return `<defs>${SKY(uid + '-sky', '#ABDDE8', '#FFF5D6')}${patternDef(uid + '-blanket', 'checks', '#E47088')}</defs>` +
      BIG(`url(#${uid}-sky)`) + C(309, 165, 44, '#FFE18A') + cloud(45, 180, 1) + cloud(355, 273, 0.9) +
      E(-80, 597, 410, 161, '#ADCF9B') + E(475, 620, 390, 164, '#BCDAA8') + FLOOR('#9AC18D', 590) +
      tree(-85, 570, 1.45, '#76A97F') + tree(390, 577, 1.5, '#86B889') + E(200, 689, 250, 56, '#ABD197') +
      P(blanket, '#E47088', { stroke: '#9A5366', w: 2 }) + F(blanket, `url(#${uid}-blanket)`) +
      E(51, 636, 40, 9, '#C26B7A', { op: 0.55 }) +
      C(27, 555, 14, '#B58763', { stroke: LINE, w: 2.2 }) + C(75, 555, 14, '#B58763', { stroke: LINE, w: 2.2 }) +
      C(27, 555, 7, '#E8B08D') + C(75, 555, 7, '#E8B08D') +
      E(29, 627, 18, 12, '#BA8966', { stroke: LINE, w: 2 }) + E(73, 627, 18, 12, '#BA8966', { stroke: LINE, w: 2 }) +
      E(51, 609, 26, 28, '#BA8966', { stroke: LINE, w: 2.4 }) + C(51, 575, 27, '#C59369', { stroke: LINE, w: 2.4 }) +
      C(42, 571, 2.6, DARK) + C(60, 571, 2.6, DARK) + E(51, 583, 13, 10, '#F2CCA9') + E(51, 579, 5, 3, DARK) +
      P(heart(51, 611, 9), '#F6A8B8', { w: 1.7 }) +
      [[326, 612], [360, 643], [298, 668], [411, 602], [-68, 688]].map(([x, y]) => flower(x, y, '#FFFCF5', 5)).join('');
  }
  function rainbowScene(uid) {
    return `<defs>${SKY(uid + '-sky', '#C0C5F1', '#F9E9F7')}</defs>` + BIG(`url(#${uid}-sky)`) +
      RAINBOW.map((colour, i) => {
        const radius = 181 - i * 13;
        return L(`M${200 - radius} 481 L${200 - radius} 317 A${radius} ${radius} 0 0 1 ${200 + radius} 317 L${200 + radius} 481`, colour, 13);
      }).join('') +
      cloud(8, 486, 1.4) + cloud(384, 488, 1.3) + cloud(-107, 346, 1.2) + cloud(511, 286, 1.3) +
      FLOOR('#DDD2F2', 574) + P('M116 574 L284 574 L376 752 L24 752 Z', '#F8C9E2', { stroke: '#C789BC', w: 2.5 }) +
      L('M129 587 L56 740 M271 587 L344 740', '#FFEBF6', 3) +
      [[104, 584], [87, 624], [65, 670]].map(([x, y]) => both(F(sparkle(x, y, 8), '#FFF6CA'))).join('') +
      [[37, 151], [353, 168], [330, 392], [87, 372]].map(([x, y]) => F(sparkle(x, y, 9), '#FFFFFF', 0.85)).join('');
  }
  function moonlightScene(uid) {
    return `<defs>${SKY(uid + '-sky', '#20284C', '#765985')}</defs>` + BIG(`url(#${uid}-sky)`) +
      C(315, 184, 56, '#FFE4AA', { op: 0.15 }) + C(315, 184, 41, '#FFF0C8') +
      E(303, 171, 8, 6, '#F1D8AC') + E(329, 193, 6, 4, '#F1D8AC') +
      [[29, 124], [91, 174], [172, 125], [239, 188], [116, 264], [55, 346], [345, 302], [385, 107],
        [-120, 172], [-58, 255], [474, 172], [520, 115]].map(([x, y], i) => F(sparkle(x, y, 4 + i % 3 * 2), '#FFF2C4', 0.82)).join('') +
      E(-75, 616, 400, 167, '#564770') + E(502, 626, 380, 172, '#64507A') + FLOOR('#BC9ABE', 581) +
      L('M-900 568 L900 568 M-900 548 L900 548', '#DFB7CF', 6) +
      [-430, -340, -250, -160, -70, 20, 110, 200, 290, 380, 470, 560, 650, 740].map(x =>
        L(`M${x} 548 L${x} 580`, '#DFB7CF', 5)).join('') +
      E(200, 692, 140, 36, '#E1BFD2') + E(200, 692, 122, 27, '#EDCCDC') +
      both(L('M56 602 L56 511', '#735B79', 5) + C(56, 504, 17, '#FFDDA0', { op: 0.24 }) +
        P('M43 494 L69 494 L65 516 L47 516 Z', '#FFE8AB', { stroke: '#735B79', w: 2 }) + L('M42 493 L56 481 L70 493 Z', '#735B79', 3));
  }
  // An ice throne-room: crystal walls, tall windows on to snowy mountains, icicles, and a shining floor.
  function icePalaceScene(uid) {
    const crystal = (x, y, w, h, turn, fill = '#BFE3FA') => `<g transform="rotate(${turn} ${x} ${y})">` +
      P(`M${x - w} ${y} L${x - w} ${y - h * 0.72} L${x} ${y - h} L${x + w} ${y - h * 0.72} L${x + w} ${y} Z`, fill, { stroke: ICE_LINE, w: 2 }) +
      F(`M${x - w} ${y} L${x - w} ${y - h * 0.72} L${x} ${y - h} L${x - w * 0.15} ${y} Z`, '#FFFFFF', 0.5) + '</g>';
    const arch = x => {
      const d = `M${x - 62} 540 L${x - 62} 214 C${x - 62} 150 ${x - 30} 116 ${x} 84 C${x + 30} 116 ${x + 62} 150 ${x + 62} 214 L${x + 62} 540 Z`;
      const inside = `<clipPath id="${uid}-w${x + 900}"><path d="${d}"/></clipPath><g clip-path="url(#${uid}-w${x + 900})">` +
        F(d, `url(#${uid}-out)`) +
        F(`M${x - 90} 480 L${x - 34} 322 L${x - 8} 382 L${x + 28} 290 L${x + 90} 470 L${x + 90} 560 L${x - 90} 560 Z`, '#8FA6DC') +
        F(`M${x - 34} 322 L${x - 48} 362 L${x - 34} 354 L${x - 24} 366 L${x - 18} 359 Z M${x + 28} 290 L${x + 11} 332 L${x + 27} 322 L${x + 40} 336 L${x + 46} 326 Z`, '#FFFFFF') +
        F(`M${x - 90} 500 C${x - 40} 462 ${x + 30} 470 ${x + 90} 492 L${x + 90} 560 L${x - 90} 560 Z`, '#F4FAFF') +
        [[-34, 190], [18, 168], [-8, 246], [36, 234], [-44, 280]].map(([dx, y], i) => C(x + dx, y, 2 + i % 2, '#FFFFFF')).join('') + '</g>';
      return inside + L(d, '#F2FAFF', 13) + L(d, ICE_LINE, 2) + L(`M${x} 96 L${x} 540 M${x - 58} 250 L${x + 58} 250 M${x - 58} 400 L${x + 58} 400`, '#F2FAFF', 5);
    };
    const pillar = x => F(`M${x - 21} -900 L${x + 21} -900 L${x + 21} 596 L${x - 21} 596 Z`, '#CDE8FA') + F(`M${x - 21} -900 L${x - 7} -900 L${x - 7} 596 L${x - 21} 596 Z`, '#FFFFFF', 0.65) +
      L(`M${x - 21} -900 L${x - 21} 596 M${x + 21} -900 L${x + 21} 596 M${x + 7} -900 L${x + 7} 596`, '#93BEDF', 2) +
      P(`M${x - 32} 598 L${x - 26} 566 L${x + 26} 566 L${x + 32} 598 Z`, '#E8F6FF', { stroke: ICE_LINE, w: 2 });
    const icicles = [-520, -400, -300, -190, -30, 76, 158, 242, 324, 430, 590, 700, 800, 920].map((x, i) => {
      const h = 46 + (i * 37) % 52, w = 13 + (i * 5) % 7;
      return F(`M${x - w} -44 L${x + w} -44 L${x} ${h - 44} Z`, '#E4F5FF') + L(`M${x - w} -44 L${x} ${h - 44} L${x + w} -44`, '#8FBDE0', 1.6);
    }).join('');
    const drift = [[-300, 610, 80], [-180, 604, 60], [600, 606, 70], [740, 612, 90]].map(([x, y, r]) => E(x, y, r, r * 0.28, '#FFFFFF')).join('');
    return `<defs>${SKY(uid + '-sky', '#A9D2F2', '#DDF0FF')}<linearGradient id="${uid}-out" gradientUnits="userSpaceOnUse" x1="0" y1="80" x2="0" y2="540"><stop offset="0" stop-color="#6E8FD6"/><stop offset=".55" stop-color="#B7B6EC"/><stop offset="1" stop-color="#FAD9EC"/></linearGradient>` +
      `<linearGradient id="${uid}-ice" gradientUnits="userSpaceOnUse" x1="0" y1="590" x2="0" y2="760"><stop offset="0" stop-color="#B4DAF3"/><stop offset="1" stop-color="#E9F7FF"/></linearGradient>` +
      `<radialGradient id="${uid}-glow"><stop offset="0" stop-color="#FFFFFF" stop-opacity=".85"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/></radialGradient></defs>` +
      BIG(`url(#${uid}-sky)`) + `<rect x="-1400" y="-900" width="3200" height="856" fill="#CFE8FA"/>` + L('M-1400 -44 L1800 -44', '#8FBDE0', 3) +
      [-430, -190, 50, 350, 590, 830].map(arch).join('') + [-310, -70, 200, 470, 710].map(pillar).join('') + icicles +
      C(200, 330, 250, `url(#${uid}-glow)`) + FLOOR(`url(#${uid}-ice)`, 592) + L('M-1400 592 L1800 592', '#8FBDE0', 3) +
      L('M200 592 L200 900 M110 592 L-60 900 M290 592 L460 900 M20 592 L-320 900 M380 592 L720 900 M-160 592 L-800 900 M560 592 L1200 900 M-1400 640 L1800 640 M-1400 716 L1800 716', '#FFFFFF', 2, 0.6) +
      E(200, 684, 158, 30, '#FFFFFF', { op: 0.55 }) + L('M42 684 A158 30 0 0 0 358 684 A158 30 0 0 0 42 684', '#8FBDE0', 2, 0.7) + drift +
      crystal(-52, 612, 15, 96, -14) + crystal(-20, 616, 12, 66, 10, '#D6EEFC') + crystal(-86, 618, 12, 62, -26, '#D6EEFC') +
      crystal(452, 612, 15, 96, 14) + crystal(420, 616, 12, 66, -10, '#D6EEFC') + crystal(486, 618, 12, 62, 26, '#D6EEFC') +
      [[104, 30, 13], [300, 26, 15], [40, 66, 10], [366, 64, 10],[-250, 60, 13], [650, 50, 13]].map(([x, y, s]) => flake(x, y, s, '#FFFFFF', 2.4)).join('') +
      [[62, 640], [338, 646], [120, 712], [292, 716], [-140, 670], [540, 676]].map(([x, y], i) => F(sparkle(x, y, 7 + i % 2 * 3), '#FFFFFF', 0.95)).join('');
  }
  // Hand-painted widescreen backdrops (1280 x 768, exact 5:3 ratio so picture.js draws them identically).
  const paintedScene = (id, sky, floor) => () =>
    BIG(sky) + FLOOR(floor, 588) + `<image href="scenes/${id}.jpg" x="-420" y="-40" width="1240" height="744" onerror="this.remove()"/>`;
  const SCENES = [
    { id: 'studio', name: 'Studio', draw: u => `<defs>${SKY(u + '-sky', '#FCE4F0', '#F1ECFF')}<radialGradient id="${u}-glow"><stop offset="0" stop-color="#FFFFFF" stop-opacity=".9"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/></radialGradient></defs>` +
      BIG(`url(#${u}-sky)`) + C(200, 330, 320, `url(#${u}-glow)`) + FLOOR('#F3DCEA') + E(200, 678, 200, 34, '#FFFFFF', { op: 0.6 }) +
      [[40, 120], [360, 90], [-80, 300], [480, 330], [330, 470], [70, 500], [-220, 140], [620, 160]].map(([x, y], i) => F(sparkle(x, y, 8 + (i % 3) * 3), '#FFFFFF', 0.85)).join('') },
    { id: 'bedroom', name: 'Bedroom', draw: u => `<defs><pattern id="${u}-wall" patternUnits="userSpaceOnUse" width="44" height="44"><rect width="44" height="44" fill="#FFE1EC"/><rect width="18" height="44" fill="#FFEEF4"/></pattern></defs>` +
      BIG(`url(#${u}-wall)`) + FLOOR('#E6C3A3') + `<rect x="-1400" y="584" width="3200" height="14" fill="#FFFFFF" stroke="${LINE}" stroke-width="2"/>` +
      [622, 656, 694].map(y => L(`M-1400 ${y} L1800 ${y}`, '#D2AD8D', 2)).join('') +
      P('M-250 170 L-60 170 L-60 400 L-250 400 Z', '#BFE6FF', { w: 6, stroke: '#FFFFFF' }) + L('M-155 170 L-155 400 M-250 285 L-60 285', '#FFFFFF', 6) +
      P('M-276 150 C-260 250 -270 350 -250 420 L-220 420 C-236 330 -230 240 -236 150 Z', '#F7A8C8') + P('M-34 150 C-50 250 -40 350 -60 420 L-90 420 C-74 330 -80 240 -74 150 Z', '#F7A8C8') +
      P('M10 300 L100 300 L100 312 L10 312 Z', '#FFFFFF') + C(40, 282, 16, '#C69C7A', { stroke: LINE, w: 2 }) + C(30, 268, 6, '#C69C7A', { stroke: LINE, w: 2 }) + C(50, 268, 6, '#C69C7A', { stroke: LINE, w: 2 }) + P('M68 300 L68 270 L90 270 L90 300 Z', '#93D2F6', { w: 2 }) +
      P('M318 190 L382 190 L382 250 L318 250 Z', '#FFFFFF', { w: 3 }) + P(heart(350, 222, 14), '#EC5F9E', { w: 2 }) +
      P('M470 470 L820 470 L820 600 L470 600 Z', '#CBB5F3') + P('M470 430 L520 430 L520 600 L470 600 Z', '#FFFFFF') + P('M520 470 C560 440 620 440 640 470 Z', '#FFFFFF') +
      E(200, 676, 170, 30, '#F7A8C8', { stroke: LINE, w: 2 }) + E(200, 676, 140, 22, '#FBC6DC') },
    { id: 'garden', name: 'Garden', draw: u => `<defs>${SKY(u + '-sky', '#A9DCFF', '#E8F7FF')}</defs>` + BIG(`url(#${u}-sky)`) +
      C(-110, 80, 46, '#FFE27A', { stroke: '#F6C945', w: 4 }) + cloud(70, 120, 1) + cloud(380, 80, 0.8) + cloud(620, 160, 1.1) + cloud(-300, 200, 0.9) +
      E(-200, 620, 420, 110, '#A8DC9B') + E(560, 630, 460, 120, '#9BD58F') + FLOOR('#86CC80', 590) +
      tree(-230, 600, 1, '#6FBF6B') + tree(610, 600, 1.2, '#79C774') +
      [[40, 630], [360, 640], [90, 700], [320, 700], [-60, 660], [470, 670], [-150, 700], [560, 700], [20, 690], [380, 600]].map(([x, y], i) => flower(x, y, ['#F8A9C9', '#FFFFFF', '#CBB5F3', '#F7D54E'][i % 4], 6)).join('') },
    { id: 'catwalk', name: 'Catwalk', draw: u => `<defs>${SKY(u + '-sky', '#2E2150', '#5B3A7A')}</defs>` + BIG(`url(#${u}-sky)`) +
      F('M200 -200 L20 640 L380 640 Z', '#FFFFFF', 0.1) + FLOOR('#2A1F45', 590) + P('M136 590 L264 590 L330 760 L70 760 Z', '#F3D2E4', { w: 2 }) +
      [600, 630, 664, 702].map((y, i) => C(r1(136 - (y - 590) * 0.4), y, 4, '#FFE27A') + C(r1(264 + (y - 590) * 0.4), y, 4, '#FFE27A')).join('') +
      P('M-1400 -900 L30 -900 C10 100 40 400 -40 640 L-1400 640 Z', '#C84B7A') + P('M370 -900 L1800 -900 L1800 640 L440 640 C360 400 390 100 370 -900 Z', '#C84B7A') +
      [-60, -160, -260].map(x => L(`M${x} -900 C${x - 10} 100 ${x + 10} 400 ${x - 40} 640`, '#9E355E', 4, 0.6)).join('') +
      [460, 560, 660].map(x => L(`M${x} -900 C${x + 10} 100 ${x - 10} 400 ${x + 40} 640`, '#9E355E', 4, 0.6)).join('') +
      [[90, 80], [310, 60], [200, 30], [120, 220], [290, 200]].map(([x, y]) => F(sparkle(x, y, 8), '#FFE89A', 0.9)).join('') },
    { id: 'beach', name: 'Beach', draw: u => `<defs>${SKY(u + '-sky', '#8ED3F5', '#DDF3FF')}</defs>` + BIG(`url(#${u}-sky)`) +
      C(330, 90, 40, '#FFE27A', { stroke: '#F6C945', w: 4 }) + cloud(-40, 150, 0.9) + cloud(560, 120, 1) +
      `<rect x="-1400" y="470" width="3200" height="130" fill="#4FB3D9"/>` + [500, 530, 560].map(y => L(`M-1400 ${y} C-1000 ${y - 8} -600 ${y + 8} -200 ${y} C200 ${y - 8} 600 ${y + 8} 1800 ${y}`, '#FFFFFF', 3, 0.5)).join('') +
      FLOOR('#F6DFA9', 592) + L('M-1400 594 C-600 584 200 604 1800 590', '#FFFFFF', 6, 0.7) +
      P('M520 600 C516 520 500 440 470 380 L486 374 C516 432 534 520 538 600 Z', '#B98A5E', { w: 2.4 }) +
      [[-60, 0], [0, -40], [60, -10], [-30, -70], [40, -80]].map(([dx, dy]) => P(`M478 378 C${478 + dx * 0.5} ${378 + dy * 0.6 - 20} ${478 + dx} ${378 + dy - 10} ${478 + dx * 1.6} ${378 + dy + 20} C${478 + dx} ${378 + dy} ${478 + dx * 0.4} ${378 + dy * 0.3} 478 378 Z`, '#5DBB76', { w: 2 })).join('') +
      P(star(40, 690, 16, 7, 5), '#FF8C75', { w: 2 }) + P('M340 662 C330 646 356 640 360 656 C364 668 344 674 340 662 Z', '#FBE7F3', { w: 2 }) },
    { id: 'castle', name: 'Castle', draw: u => {
      const tower = (x, y, w, h, roof) => P(`M${x} ${y} L${x + w} ${y} L${x + w} ${y + h} L${x} ${y + h} Z`, '#F9EAF2', { w: 2.4 }) + P(`M${x - 8} ${y} L${x + w / 2} ${y - w * 1.1} L${x + w + 8} ${y} Z`, roof, { w: 2.4 }) +
        L(`M${x + w / 2} ${y - w * 1.1} L${x + w / 2} ${y - w * 1.1 - 26}`, LINE, 2) + F(`M${x + w / 2} ${y - w * 1.1 - 26} L${x + w / 2 + 18} ${y - w * 1.1 - 20} L${x + w / 2} ${y - w * 1.1 - 14} Z`, '#EC5F9E') +
        P(`M${x + w / 2 - 8} ${y + 40} C${x + w / 2 - 8} ${y + 28} ${x + w / 2 + 8} ${y + 28} ${x + w / 2 + 8} ${y + 40} L${x + w / 2 + 8} ${y + 56} L${x + w / 2 - 8} ${y + 56} Z`, '#93D2F6', { w: 2 });
      let m = `<defs>${SKY(u + '-sky', '#FBD9EC', '#EAE2FF')}</defs>` + BIG(`url(#${u}-sky)`);
      ['#FF8FA3', '#FFB86B', '#FFE27A', '#8EE3A6', '#7EC8F7', '#B79CF2'].forEach((c, i) => { const r = 380 - i * 14; m += L(`M${-140 - r} 600 A${r} ${r} 0 0 1 ${-140 + r} 600`, c, 14, 0.55); });
      m += E(200, 610, 900, 90, '#D9C8F2') + cloud(60, 90, 0.8) + cloud(600, 60, 1);
      m += P('M400 600 L400 420 L660 420 L660 600 Z', '#F9EAF2', { w: 2.4 }) + tower(380, 330, 60, 270, '#F49AC1') + tower(620, 330, 60, 270, '#F49AC1') + tower(500, 280, 64, 320, '#CBB5F3');
      m += P('M510 600 L510 540 C510 520 550 520 550 540 L550 600 Z', '#B98A5E', { w: 2.4 });
      m += tower(-320, 380, 54, 220, '#CBB5F3') + tower(-200, 420, 50, 180, '#F49AC1');
      return m + FLOOR('#B8E3B0', 594) + P('M150 594 L250 594 L320 760 L80 760 Z', '#F2E3D3', { w: 2 }) + flower(40, 650, '#F8A9C9', 6) + flower(360, 640, '#FFFFFF', 6) + flower(-40, 700, '#CBB5F3', 6);
    } },
    { id: 'night', name: 'Starry night', draw: u => {
      const R = rng(7); let m = `<defs>${SKY(u + '-sky', '#151845', '#3B3577')}</defs>` + BIG(`url(#${u}-sky)`);
      for (let i = 0; i < 90; i++) m += C(r1(-900 + R() * 2200), r1(-500 + R() * 1060), r1(1 + R() * 2.2), '#FFFFFF', { op: r1(0.4 + R() * 0.6) });
      m += C(320, 100, 60, '#FFF3B8', { op: 0.12 }) + C(320, 100, 42, '#FFF3B8') + C(302, 92, 7, '#F2E2A0') + C(330, 118, 5, '#F2E2A0') + C(338, 86, 4, '#F2E2A0');
      m += [[60, 150], [-140, 90], [520, 200], [160, 40]].map(([x, y]) => F(sparkle(x, y, 9), '#FFE89A')).join('');
      m += E(-200, 620, 460, 110, '#2C3366') + E(560, 630, 480, 120, '#283062') + FLOOR('#232A55', 594);
      return m + [[30, 560], [380, 540], [-100, 620], [520, 600], [90, 690], [330, 700]].map(([x, y]) => C(x, y, 9, '#FFE27A', { op: 0.25 }) + C(x, y, 3, '#FFF6B0')).join('');
    } },
    { id: 'teddy-picnic', name: 'Teddy’s Picnic', draw: picnicScene },
    { id: 'rainbow-runway', name: 'Rainbow Runway', draw: rainbowScene },
    { id: 'moonlight-ball', name: 'Moonlight Ball', draw: moonlightScene },
    { id: 'ice-palace', name: 'Ice palace', draw: icePalaceScene },
    { id: 'space', name: 'Outer space', draw: paintedScene('space', '#1E214F', '#6B6B8A') },
    { id: 'underwater', name: 'Under the sea', draw: paintedScene('underwater', '#62CBE2', '#F0DCB2') },
    { id: 'forest', name: 'Fairy forest', draw: paintedScene('forest', '#BFE4B0', '#87B575') },
    { id: 'pirate-deck', name: 'Pirate ship', draw: paintedScene('pirate-deck', '#8AD2F5', '#C29164') },
    { id: 'snow-village', name: 'Snowy village', draw: paintedScene('snow-village', '#BBD8F2', '#F0F6FC') },
  ];

  const INVITATIONS = ['teddy-picnic', 'rainbow-runway', 'moonlight-ball'];
  const PICNIC_SET = {
    bottom: 'picnic-skirt', bottomColor: 'rose', bottomPattern: 'checks',
    shoes: 'daisy-sandals', shoeColor: 'rose', carry: 'straw-bag',
  };

  /* ---------- catalogue & rules ---------- */
  const SPARKLE = ['necklace', 'bracelet', 'glasses', 'earrings', 'carry'];
  const ROYAL = {
    prince: {
      hair: 'crop', fringe: 'side', eyes: 'bright', mouth: 'grin', cheeks: 'freckles', lips: 'natural',
      outfit: 'separates', top: 'royal', topColor: 'blue', topPattern: 'plain', bottom: 'jeans',
      bottomColor: 'black', bottomPattern: 'plain', shoes: 'boots', shoeColor: 'black', hat: 'crown', hatColor: 'red',
    },
    princess: {
      hair: 'long', fringe: 'bangs', eyes: 'sparkle', mouth: 'smile', cheeks: 'blush', lips: 'natural',
      outfit: 'dress', dress: 'princess', dressColor: 'lilac', dressPattern: 'plain',
      shoes: 'maryjanes', shoeColor: 'rose', hat: 'tiara', hatColor: 'rose',
    },
  };
  ROYAL['ice-prince'] = { ...ROYAL.prince, fringe: 'bangs', cheeks: 'snowflakes', topColor: 'white', topPattern: 'snowflakes',
    bottomColor: 'blue', shoes: 'ice-boots', hat: 'ice-tiara', hatColor: 'sky' };
  const LISTS = {
    royal: list([['princess', 'Princess'], ['prince', 'Prince']]),
    glassesColor: FABRICS, necklaceColor: FABRICS, earringsColor: FABRICS, braceletColor: FABRICS, carryColor: FABRICS,
    skin: SKINS, eyes: EYES, eyeColor: EYE_COLORS, mouth: MOUTHS, lips: LIPS, cheeks: CHEEKS,
    hair: HAIRS, fringe: FRINGES, hairColor: HAIR_COLORS,
    top: TOPS, topColor: FABRICS, topPattern: PATTERNS, topDesign: TOP_DESIGNS,
    bottom: BOTTOMS, bottomColor: FABRICS, bottomPattern: PATTERNS,
    dress: DRESSES, dressColor: FABRICS, dressPattern: PATTERNS,
    shoes: SHOES, shoeColor: FABRICS, hat: HATS, hatColor: FABRICS,
    glasses: GLASSES, necklace: NECKLACES, bracelet: BRACELETS, earrings: EARRINGS, carry: CARRY, bling: FABRICS,
    wings: WINGS, wingColor: WING_COLORS, wingPattern: PATTERNS, pet: PETS, petColor: PET_COLORS, scene: SCENES,
  };
  const DEFAULT = {
    royal: 'princess',
    glassesColor: 'rose', necklaceColor: 'rose', earringsColor: 'rose', braceletColor: 'rose', carryColor: 'rose',
    v: 1, skin: 'peach', eyes: 'sparkle', eyeColor: 'brown', mouth: 'smile', lips: 'natural', cheeks: 'blush',
    hair: 'long', fringe: 'bangs', hairColor: 'brown',
    top: 'blouse', topColor: 'pink', topPattern: 'plain', topDesign: 'none', bottom: 'tutu', bottomColor: 'lilac', bottomPattern: 'plain',
    dress: 'princess', dressColor: 'sky', dressPattern: 'plain', outfit: 'separates',
    shoes: 'maryjanes', shoeColor: 'rose', hat: 'none', hatColor: 'pink',
    glasses: 'none', necklace: 'none', bracelet: 'none', earrings: 'none', carry: 'none', bling: 'rose', wings: 'none', wingColor: 'lilac', wingPattern: 'plain',
    pet: 'none', petColor: 'natural', extraPets: Array.from({ length: PET_SLOTS - 1 }, () => ({ pet: 'none', petColor: 'natural' })), scene: 'studio',
  };
  // Tile crops (x y w h in the doll frame) so each wardrobe tile shows the part that changes.
  const VIEWS = {
    royal: '22 -16 356 450',
    eyes: '136 128 128 80', mouth: '170 184 60 44', cheeks: '128 140 144 90',
    hair: '56 -4 288 400', fringe: '106 44 188 150',
    top: '96 236 208 200', topDesign: '126 250 148 160', bottom: '96 352 208 320', dress: '46 236 308 436',
    shoes: '146 550 108 128', hat: '64 -34 272 232',
    glasses: '114 128 172 88', necklace: '146 226 108 92', bracelet: '239 403 49 49', earrings: '100 136 200 96',
    carry: '20 210 360 350', wings: '0 130 400 380', pet: '252 540 134 154', scene: '-200 -40 800 800',
  };
  const isDressKey = k => k === 'dress' || k === 'dressColor' || k === 'dressPattern';
  const isSeparatesKey = k => /^(top|bottom)(Color|Pattern|Design)?$/.test(k);

  function defaultLook() { return { ...DEFAULT, extraPets: DEFAULT.extraPets.map(p => ({ ...p })) }; }
  function valid(key, val) { return !!LISTS[key] && typeof val === 'string' && LISTS[key].some(x => x.id === val); }
  function normalise(raw) {
    const d = defaultLook();
    if (!raw || typeof raw !== 'object') return d;
    for (const key of Object.keys(LISTS)) if (valid(key, raw[key])) d[key] = raw[key];
    // Map retired royal presets safely so old saves keep their character vibe.
    if (raw.royal === 'ice-prince' || raw.royal === 'king' || raw.royal === 'ice-king') d.royal = 'prince';
    if (raw.royal === 'ice-princess') d.royal = 'princess';
    if (Array.isArray(raw.extraPets)) d.extraPets.forEach((place, i) => {
      const p = raw.extraPets[i];
      if (valid('pet', p?.pet)) place.pet = p.pet;
      if (valid('petColor', p?.petColor)) place.petColor = p.petColor;
    });
    // Old looks used one colour for the whole Sparkle drawer and hair ties.
    for (const key of SPARKLE) if (!valid(key + 'Color', raw[key + 'Color'])) d[key + 'Color'] = d.bling;
    d.outfit = raw.outfit === 'dress' ? 'dress' : 'separates';
    return d;
  }
  function apply(look, key, val) {
    const next = normalise(look);
    if (!valid(key, val)) return next;
    next[key] = val;
    if (key === 'royal') Object.assign(next, ROYAL[val]);
    if (key === 'topDesign' && val !== 'none' && !DESIGNABLE_TOPS.has(next.top)) next.top = 'plain-tee';
    if (isDressKey(key)) next.outfit = 'dress';
    else if (isSeparatesKey(key)) next.outfit = 'separates';
    return next;
  }
  // Is this option what she's wearing right now (for highlighting tiles)?
  function isWorn(look, key, val) {
    const s = normalise(look);
    if (s[key] !== val) return false;
    if (key === 'royal') return Object.entries(ROYAL[val]).every(([k, v]) => s[k] === v);
    if (key === 'dress') return s.outfit === 'dress';
    if (key === 'top' || key === 'bottom') return s.outfit === 'separates';
    return true;
  }
  const THEMES = [['pink', 'white', 'lilac'], ['mint', 'white', 'sky'], ['lilac', 'pink', 'white'], ['sky', 'denim', 'white'],
    ['yellow', 'denim', 'coral'], ['rose', 'black', 'pink'], ['purple', 'lilac', 'gold'], ['coral', 'white', 'mint'],
    ['teal', 'white', 'yellow'], ['red', 'black', 'white'], ['white', 'denim', 'pink'], ['green', 'yellow', 'white']];
  function randomLook(prev, rnd) {
    rnd = rnd || Math.random;
    const base = normalise(prev);
    const pick = arr => arr[Math.floor(rnd() * arr.length)].id;
    const real = arr => arr.filter(x => x.id !== 'none');
    const maybe = (p, arr) => (rnd() < p ? pick(real(arr)) : 'none');
    const th = THEMES[Math.floor(rnd() * THEMES.length)];
    const pat = () => (rnd() < 0.6 ? 'plain' : pick(PATTERNS));
    const royalGuy = base.royal === 'prince';
    return normalise({
      royal: base.royal, skin: base.skin, eyes: pick(EYES), eyeColor: base.eyeColor, mouth: pick(MOUTHS), lips: pick(LIPS), cheeks: pick(CHEEKS),
      hair: royalGuy ? pick(HAIRS.filter(x => ['crop', 'short', 'pixie', 'spiky', 'fluffy', 'slick'].includes(x.id))) : pick(HAIRS), fringe: pick(FRINGES), hairColor: rnd() < 0.5 ? base.hairColor : pick(HAIR_COLORS),
      top: pick(TOPS), topColor: th[0], topPattern: pat(), topDesign: rnd() < 0.5 ? 'none' : pick(TOP_DESIGNS),
      bottom: pick(BOTTOMS), bottomColor: th[1], bottomPattern: rnd() < 0.8 ? 'plain' : pick(PATTERNS),
      dress: pick(DRESSES), dressColor: th[0], dressPattern: pat(), outfit: !royalGuy && rnd() < 0.45 ? 'dress' : 'separates',
      shoes: pick(real(SHOES)), shoeColor: th[2], hat: maybe(0.55, HATS), hatColor: th[2],
      glasses: maybe(0.25, GLASSES), necklace: maybe(0.4, NECKLACES), earrings: maybe(0.4, EARRINGS), carry: maybe(0.35, CARRY),
      bling: th[0], wings: maybe(0.3, WINGS), wingColor: th[2], wingPattern: pat(), scene: pick(SCENES), bracelet: maybe(0.4, BRACELETS),
      pet: maybe(0.35, PETS), petColor: rnd() < 0.6 ? 'natural' : pick(PET_COLORS),
      ...(royalGuy ? {
        top: pick(TOPS.filter(x => ['royal', 'plain-tee', 'shirt', 'king-robe', 'king-jacket', 'hoodie'].includes(x.id))),
        bottom: pick(BOTTOMS.filter(x => ['jeans', 'royal-pants', 'shorts', 'cargo-shorts', 'joggers', 'chinos', 'cargo-pants'].includes(x.id))),
        hat: rnd() < 0.5 ? 'crown' : 'king-crown',
      } : {}),
    });
  }

  /* ---------- rendering ---------- */
  let seq = 0;
  const PAINT = root.DressUpPaint || {};
  function hairOutline(ctx) {
    const color = byId(HAIR_COLORS, ctx.s.hairColor);
    return { stroke: shade(color.c || color.grad[0], 0.42) };
  }
  // Transparent shading sits on the vector colours, including the rainbow
  // gradients. The silhouette still draws while paint loads or when it is absent, and a picture
  // that fails to load removes itself, so the browser's broken-image icon never covers her.
  function paintLayer(name, opacity = 1) {
    const frame = PAINT[name];
    if (!frame) return '';
    const [x, y, width, height] = frame;
    return `<image href="paint/${name}.png" x="${x}" y="${y}" width="${width}" height="${height}"${opA(r1(opacity))} onerror="this.remove()"/>`;
  }
  // Painted props. The part that takes her colour is only shading in the picture, and its outline is the
  // fifth thing in the frame, so the colour goes underneath.
  function tinted(name, fill, see, over) {
    const shape = PAINT[name] && PAINT[name][4];
    const cut = (paint, op) => `<path d="${shape}" fill="${paint}" fill-rule="evenodd"${op ? ` fill-opacity="${op}"` : ''}/>`;
    return (shape ? cut(fill, see) + (over ? cut(over) : '') : '') + paintLayer(name);
  }
  // Drawn fold and crease lines, left out when a painting supplies the real ones.
  const foldLines = name => (PAINT[name] ? () => '' : L);
  // Clothes and shoes: under paint, the outlines soften towards the fabric's own colour.
  function garment(name, svg, k) {
    const paint = paintLayer(name);
    return paint ? svg.replaceAll(LINE, mix(k.c, LINE, 0.68)) + paint : svg;
  }
  // Draw order, back to front. Earrings go before frontHair so hair never looks clipped by floating earrings.
  const LAYERS = ['shadow', 'wings', 'backHair', 'legs', 'shoes', 'torso', 'lower', 'forearms', 'upper', 'hands',
    'necklace', 'head', 'face', 'earrings', 'frontHair', 'glasses', 'hat', 'bracelet', 'carry', 'pet'];
  // The doll alone (no scene), in the 400 x 720 frame. uid keeps gradient/pattern ids unique per <svg>.
  // opts.hide: layer names to leave out (the art template tool uses this for a bald, blank-faced doll).
  function renderDoll(look, uid, opts) {
    const s = normalise(look);
    const ctx = ctxFor(s, uid || 'd' + (++seq));
    const dress = s.outfit === 'dress';
    const hide = new Set((opts && opts.hide) || []);
    const draw = {
      shadow: () => E(200, 672, 62, 9, '#2A1B33', { op: 0.13 }),
      wings: () => drawWings(ctx, s.wings, ctx.wing),
      backHair: () => {
        const hair = backHair(ctx);
        if (hide.has('hat') || !['beanie', 'sunhat'].includes(s.hat) || !['buns', 'curly'].includes(s.hair)) return hair;
        // Cover just the top of high buns and curls. Leave the sides and lengths visible.
        const edge = s.hat === 'beanie' ? 'M93 93 Q200 38 307 93' : 'M70 82 Q200 42 330 82';
        ctx.defs.push(`<clipPath id="${ctx.uid}-tuck"><path d="${edge} L360 155 V720 H40 V155 Z"/></clipPath>`);
        return `<g clip-path="url(#${ctx.uid}-tuck)">${hair}</g>`;
      },
      legs: () => {
        const m = bodySkin(ctx) + paintLayer('body-legs');
        if (!FEET_HIDDEN.has(s.shoes)) return m;
        // Skates lift her up on blades or wheels, and ballet shoes are narrower than her bare feet.
        ctx.defs.push(`<clipPath id="${ctx.uid}-feet"><rect x="0" y="380" width="400" height="268"/></clipPath>`);
        return `<g clip-path="url(#${ctx.uid}-feet)">${m}</g>`;
      },
      shoes: () => both(garment('shoes-' + s.shoes, drawShoe(ctx, s.shoes, ctx.shoe), ctx.shoe)),
      torso: () => torsoSkin(ctx) + paintLayer('body-torso'),
      lower: () => (dress ? garment(`dress-${s.dress}-skirt`, dressSkirt(ctx, s.dress, ctx.dress), ctx.dress)
        : garment('bottom-' + s.bottom, drawBottom(ctx, s.bottom, ctx.bottom), ctx.bottom)),
      forearms: () => forearms(ctx) + paintLayer('body-forearms'),
      upper: () => (dress ? garment(`dress-${s.dress}-top`, dressTop(ctx, s.dress, ctx.dress), ctx.dress)
        : garment('top-' + s.top, drawTop(ctx, s.top, ctx.top), ctx.top) +
          (s.topDesign && s.topDesign !== 'none' && DESIGNABLE_TOPS.has(s.top) ? drawTopDesign(s.topDesign, ctx.top.c) : '')),
      hands: () => hands(ctx) + paintLayer('body-hands'),
      necklace: () => drawNecklace(ctx, s.necklace, ctx.necklace),
      head: () => head(ctx) + paintLayer('body-head'),
      face: () => face(ctx, opts && opts.facePart),
      frontHair: () => frontHair(ctx, opts && opts.frontPart),
      earrings: () => drawEarrings(ctx, s.earrings, ctx.earrings),
      glasses: () => drawGlasses(ctx, s.glasses, ctx.glasses),
      hat: () => drawHat(ctx, s.hat, ctx.hat),
      carry: () => drawCarry(ctx, s.carry, ctx.carry),
      bracelet: () => drawBracelet(ctx, s.bracelet, ctx.bracelet),
      pet: () => drawPets(ctx),
    };
    const parts = LAYERS.filter(n => !hide.has(n)).map(n => draw[n]());
    return `<defs>${ctx.defs.join('')}</defs>` + parts.join('');
  }
  function renderScene(look, uid) {
    const s = normalise(look);
    return byId(SCENES, s.scene).draw(uid || 's' + (++seq));
  }
  // A fabric swatch (40 x 40) showing a pattern in a colour.
  function renderSwatch(colorId, patternId, uid) {
    const { c, grad } = byId(WING_COLORS, colorId), id = uid || 'w' + (++seq);
    const over = patternId && patternId !== 'plain' ? `<rect width="40" height="40" fill="url(#${id})"/>` : '';
    const fade = grad ? `<linearGradient id="${id}-g" x1="0" y1="0" x2="1" y2="1">${grad.map((g, i) => `<stop offset="${r1(i / (grad.length - 1))}" stop-color="${g}"/>`).join('')}</linearGradient>` : '';
    return `<defs>${over ? patternDef(id, patternId, c, { rainbow: !!grad }) : ''}${fade}</defs><rect width="40" height="40" fill="${grad ? `url(#${id}-g)` : c}"/>${over}`;
  }
  // CSS background for a colour swatch button (gradients for rainbow hair).
  function swatchCss(key, id) {
    const item = byId(LISTS[key], id);
    return item.swatch || (item.grad ? `linear-gradient(160deg, ${item.grad.join(', ')})` : item.c);
  }
  const MAX_PHOTOS = 18;
  function normalisePhotos(raw) {
    if (!Array.isArray(raw)) return [];
    return raw.filter(p => p && typeof p === 'object' && p.look && typeof p.look === 'object')
      .slice(-MAX_PHOTOS).map(p => ({ look: normalise(p.look), at: typeof p.at === 'number' ? p.at : 0 }));
  }

  root.DressUp = {
    LISTS, DEFAULT, VIEWS, LAYERS, MAX_PHOTOS, INVITATIONS, HAT_GROUPS,
    STORAGE: { look: 'dus-look', photos: 'dus-photos', sound: 'dus-sound' },
    normalise, apply, isWorn, defaultLook, randomLook, normalisePhotos, PET_SLOTS, petAt, setPet,
    wearPicnicSet: look => normalise({ ...look, ...PICNIC_SET, outfit: 'separates' }),
    renderDoll, renderScene, renderSwatch, swatchCss,
    _internal: { mirrorPath, mix, shade, tint, lum },
  };
})(typeof window !== 'undefined' ? window : globalThis);
