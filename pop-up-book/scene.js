/* Amelia's Pop-Up Book: the paper book itself, in CSS 3D.
   A spread is one 1120 x 620 sheet of paper lying on the table. Pieces stand on it, hinged at their feet, and
   everything about a page turn follows one number (0 = not started, 1 = landed), so a finger can drag the page
   and the pictures fold and rise with it. window.PopUpScene.create(host, opts) returns the book.

   iPad Safari: opacity, filter, overflow and masks flatten anything 3D inside them, so they are only ever used on
   things with no 3D children (page faces, pictures, shadows). Upright pieces are parallel, so they never cut
   through each other, and each stands a hair in front of the last so two in one spot don't flicker. */
(function (root) {
  'use strict';
  const PAGE_W = 560, PAGE_H = 620, SPREAD_W = PAGE_W * 2;
  const STAND = 80;                       // how far a piece stands up, in degrees (real ones lean back a touch)
  const TALL = 1.15;                      // pieces are cut this much taller, because looking down on them squashes them
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  // Where t sits between a and b, eased at both ends.
  const span = (t, a, b) => { const u = clamp((t - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
  // A small springy overshoot for a piece that has just come up.
  const spring = ms => (ms < 0 ? 0 : 1 - Math.exp(-ms / 130) * Math.cos(ms / 88));
  const px = v => v.toFixed(2) + 'px';

  function div(cls, parent) {
    const el = document.createElement('div');
    el.className = cls;
    if (parent) parent.appendChild(el);
    return el;
  }

  // The soft shadow of a picture: its own shape, tiny and dark, so scaling it up blurs it for free.
  // Drawing a picture into a canvas is fine from disk; only reading it back is not, and nothing here reads.
  function shadowOf(source, w, h) {
    const c = document.createElement('canvas'), k = 36 / Math.max(w, h), pad = 4;
    c.width = Math.max(4, Math.round(w * k)) + pad * 2;
    c.height = Math.max(4, Math.round(h * k)) + pad;
    const g = c.getContext('2d');
    const paint = () => {
      g.clearRect(0, 0, c.width, c.height);
      g.globalCompositeOperation = 'source-over';
      try { g.drawImage(source, pad, pad, c.width - pad * 2, c.height - pad); } catch (e) { return; }
      g.globalCompositeOperation = 'source-in';
      g.fillStyle = '#3B2418';
      g.fillRect(0, 0, c.width, c.height);
    };
    if (source.complete === false) source.addEventListener('load', paint, { once: true });
    else paint();
    return c;
  }

  /* One standing piece. spec: { source, w, h, x, z, flip, back, still }
     x is its middle across the spread, z how far up the page its foot is (0 = the reader's edge).
     back: one half of the tall scenery. still: takes no taps. */
  function makePiece(spec) {
    const el = div('piece' + (spec.back ? ' back' : '')), face = div('face', el);
    face.appendChild(spec.source);
    const p = { el, face, spec, shade: null, foot: null, half: 0, up: 1, wobble: 0, order: 0 };
    if (!spec.back) {
      p.shade = div('shade');
      p.shade.appendChild(shadowOf(spec.source, spec.w, spec.h));
      p.foot = div('foot');
    }
    return p;
  }
  const parts = p => [p.shade, p.foot, p.el].filter(Boolean);
  const halfOf = s => (s.back ? (s.x > PAGE_W ? 1 : 0) : s.x >= PAGE_W ? 1 : 0);

  // u: 0 folded away, 1 standing (a little over 1 while it springs).
  function pose(p, u) {
    const s = p.spec, x = s.x - (p.half ? PAGE_W : 0), y = PAGE_H - s.z + (s.back ? 0 : p.order * 0.9), up = Math.max(0, u), h = s.back ? s.h : s.h * TALL;
    // How far the middle fold is from the piece's own middle. A piece across the fold closes like a real V-fold.
    const fold = PAGE_W - s.x, across = !s.back && Math.abs(fold) < s.w / 2 - 6;
    let turn = STAND, wide = 1, tall = 1;
    if (s.back) tall = Math.max(0.001, up);                 // laid flat it would hang off the book, so it grows out of the fold
    else if (across) wide = Math.max(0.001, up);
    else { turn = STAND * up; tall = lerp(Math.min(1, (PAGE_H - s.z) / h), 1, Math.min(1, up)); }
    const gone = (s.back || across) && up < 0.012;
    p.el.style.width = px(s.w);
    p.el.style.height = px(h);
    p.el.style.transformOrigin = across ? `${px(s.w / 2 + fold)} 100%` : '50% 100%';
    p.el.style.transform = `translate3d(${px(x - s.w / 2)}, ${px(y - h)}, ${px(1.2 + p.order * 0.2)}) rotateX(${(-turn).toFixed(2)}deg) rotateZ(${p.wobble.toFixed(2)}deg) scale(${wide.toFixed(4)}, ${tall.toFixed(4)})`;
    p.el.style.visibility = gone ? 'hidden' : 'visible';
    p.face.style.transform = s.flip ? 'scaleX(-1)' : '';
    if (p.shade) {
      // Light comes from the front left, so shadows fall back and to the right.
      const k = Math.min(1, up), st = p.shade.style;
      st.width = px(s.w); st.height = px(s.h);
      st.transform = `translate3d(${px(x - s.w / 2)}, ${px(y - s.h)}, ${px(0.6 + p.order * 0.01)}) skewX(${(-30 * k).toFixed(2)}deg) scale(${(s.flip ? -wide : wide).toFixed(4)}, ${(0.44 * k + 0.001).toFixed(4)})`;
      st.opacity = (0.36 * k).toFixed(3);
      st.visibility = gone ? 'hidden' : 'visible';
      const w = clamp(s.w * 0.46, 34, 120), f = p.foot.style;
      f.width = px(w);
      f.transform = `translate3d(${px(x - w / 2)}, ${px(y - 1)}, ${px(0.9 + p.order * 0.01)}) scale(${wide.toFixed(4)}, 1)`;
      f.visibility = gone ? 'hidden' : 'visible';
    }
    p.up = u;
  }

  function create(host, opts) {
    const o = Object.assign({ reduce: false }, opts || {});
    const cam = div('cam', host), book = div('book', cam);
    div('board', book);
    const edgeL = div('edge l', book), edgeR = div('edge r', book);
    // Two fixed halves and one turning leaf. Each holds a printed face and the pieces standing on it.
    const make = (cls, parent) => { const h = div('half ' + cls, parent); return { el: h, print: div('print', h), stand: div('stand', h) }; };
    const left = make('l', book), right = make('r', book), leaf = div('leaf', book);
    const front = make('front', leaf), rear = make('rear', leaf);
    // Four pins at the corners of the page, so a finger's place on the glass can be turned into a place on the paper.
    const pins = [[0, 0], [SPREAD_W, 0], [SPREAD_W, PAGE_H], [0, PAGE_H]].map(([x, y]) => { const e = div('pin', book); e.style.transform = `translate3d(${x}px, ${y}px, 1px)`; return e; });
    leaf.style.visibility = 'hidden';

    let now = null, next = null, dir = 1, t = 0, raf = 0;

    /* A spread: { print: side => element, pieces: [spec] }. Pieces are shared out between the two pages. */
    function build(spread) {
      const pieces = spread.pieces.map(makePiece);
      for (const p of pieces) p.half = halfOf(p.spec);
      rank(pieces);
      return { spread, pieces };
    }
    // Back row first: it rises first, and sits lowest when everything is folded flat.
    function rank(pieces) { pieces.slice().sort((a, b) => b.spec.z - a.spec.z).forEach((p, i) => { p.order = i; }); }
    function put(half, built, side) {
      half.print.textContent = '';
      half.stand.textContent = '';
      if (!built) return;
      half.print.appendChild(built.spread.print(side));
      for (const p of built.pieces) if (p.half === side) half.stand.append(...parts(p));
    }
    function rest() {
      leaf.style.visibility = 'hidden';
      front.stand.style.visibility = rear.stand.style.visibility = '';
      put(front, null); put(rear, null);
      put(left, now, 0); put(right, now, 1);
    }
    function setSpread(spread, flat) {
      cancelAnimationFrame(raf);
      now = build(spread); next = null; t = 0;
      rest();
      for (const p of now.pieces) pose(p, flat ? 0 : 1);
    }
    // Everything on the open page springs up together, back row first.
    function rise() { return settle(now.pieces, 0, 70); }

    /* ---------- turning ---------- */
    // Lay out both spreads for a turn: forward lifts the right page over, backward the left.
    function begin(spread, way) {
      cancelAnimationFrame(raf);
      for (const id of running.values()) cancelAnimationFrame(id);
      running.clear();
      for (const p of now.pieces) p.wobble = 0;
      dir = way; next = build(spread); t = 0;
      const [from, to] = way > 0 ? [now, next] : [next, now];
      put(left, from, 0); put(front, from, 1); put(rear, to, 0); put(right, to, 1);
      drag(0);
      leaf.style.visibility = 'visible';
    }
    // Everything on both spreads for turn position v. Old pieces fold early, new ones rise late, and each page's
    // pieces wait until the leaf is clear of them.
    function drag(v) {
      t = clamp(v, 0, 1);
      const swing = dir > 0 ? t : 1 - t;
      leaf.style.transform = `translateZ(${(0.4 + Math.sin(Math.PI * swing) * 3).toFixed(2)}px) rotateY(${(-180 * swing).toFixed(3)}deg)`;
      // The page darkens as it turns away from the light, and shades the page under it.
      const dusk = Math.sin(Math.PI * swing);
      leaf.style.setProperty('--dusk', (dusk * 0.26).toFixed(3));
      book.style.setProperty('--under', (dusk * 0.3).toFixed(3));
      front.stand.style.visibility = swing < 0.5 ? 'visible' : 'hidden';
      rear.stand.style.visibility = swing > 0.5 ? 'visible' : 'hidden';
      for (const p of now.pieces) pose(p, 1 - span(t, p.half === (dir > 0 ? 1 : 0) ? 0 : 0.05, 0.27));
      for (const p of next.pieces) {
        const early = p.half === (dir > 0 ? 1 : 0), a = early ? 0.54 : 0.7;
        pose(p, span(t, a, a + 0.29) * (o.reduce ? 1 : 0.9));
      }
      // Hidden parts of a hidden stand stay hidden: a piece's own "visible" would otherwise win.
      for (const [half, on] of [[front, swing < 0.5], [rear, swing > 0.5]]) if (!on) for (const el of half.stand.children) el.style.visibility = 'hidden';
    }
    function glide(to, ms) {
      cancelAnimationFrame(raf);
      return new Promise(done => {
        const from = t, start = performance.now();
        if (o.reduce || ms <= 0) { drag(to); done(); return; }
        const step = clock => {
          const k = clamp((clock - start) / ms, 0, 1), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
          drag(lerp(from, to, e));
          if (k < 1) raf = requestAnimationFrame(step); else done();
        };
        raf = requestAnimationFrame(step);
      });
    }
    async function finish() {
      await glide(1, 350 + 1050 * (1 - t));
      now = next; next = null; t = 0;
      rest();
      settle(now.pieces, o.reduce ? 1 : 0.9, 24);
    }
    async function cancel() {
      await glide(0, 150 + 500 * t);
      next = null; t = 0;
      rest();
      for (const p of now.pieces) pose(p, 1);
    }
    // The spring as pieces reach their full height, back row first.
    function settle(pieces, from, gap) {
      cancelAnimationFrame(raf);
      return new Promise(done => {
        if (o.reduce) { for (const p of pieces) pose(p, 1); done(); return; }
        const start = performance.now(), last = pieces.length * gap + 850;
        const step = clock => {
          const ms = clock - start;
          for (const p of pieces) if (!running.has(p)) pose(p, ms >= last ? 1 : lerp(from, 1, spring(ms - p.order * gap)));
          if (ms < last) raf = requestAnimationFrame(step); else done();
        };
        raf = requestAnimationFrame(step);
      });
    }

    /* ---------- one piece at a time ---------- */
    const running = new Map();
    function animate(p, ms, fn) {
      cancelAnimationFrame(running.get(p));
      if (o.reduce) { fn(1); running.delete(p); return; }
      const start = performance.now();
      const step = clock => {
        const k = clamp((clock - start) / ms, 0, 1);
        fn(k);
        if (k < 1) running.set(p, requestAnimationFrame(step)); else running.delete(p);
      };
      running.set(p, requestAnimationFrame(step));
    }
    // A new piece jumps up from the page.
    function popUp(spec) {
      const p = makePiece(spec);
      p.half = halfOf(spec);
      now.pieces.push(p);
      rank(now.pieces);
      (p.half ? right : left).stand.append(...parts(p));
      pose(p, 0);
      animate(p, 900, k => pose(p, k >= 1 ? 1 : spring(k * 900)));
      return p;
    }
    // Put a piece somewhere else, or show it bigger, smaller or turned round.
    function change(p, to) {
      Object.assign(p.spec, to);
      const half = halfOf(p.spec);
      if (half !== p.half) { p.half = half; (half ? right : left).stand.append(...parts(p)); }
      if (to.z != null) { rank(now.pieces); for (const q of now.pieces) if (q !== p && !running.has(q)) pose(q, 1); }
      pose(p, running.has(p) ? p.up : 1);
    }
    function remove(p) {
      const i = now.pieces.indexOf(p);
      if (i >= 0) now.pieces.splice(i, 1);
      animate(p, 260, k => { pose(p, 1 - k); if (k >= 1) for (const el of parts(p)) el.remove(); });
    }
    // A tap makes it rock on its hinge.
    function wiggle(p) {
      animate(p, 900, k => {
        p.wobble = k >= 1 ? 0 : Math.sin(k * Math.PI * 6) * 6 * (1 - k);
        pose(p, 1 + (k >= 1 ? 0 : Math.sin(k * Math.PI * 4) * 0.12 * (1 - k)));
      });
    }

    /* ---------- fingers and camera ---------- */
    // Screen to paper: the perspective map that carries the page's four corners to where they are drawn.
    function toPaper(sx, sy) {
      const q = pins.map(e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
      const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q;
      const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
      const den = dx1 * dy2 - dx2 * dy1, g = (dx3 * dy2 - dx2 * dy3) / den, h = (dx1 * dy3 - dx3 * dy1) / den;
      const a = x1 - x0 + g * x1, b = x3 - x0 + h * x3, c = x0, d = y1 - y0 + g * y1, e = y3 - y0 + h * y3, f = y0;
      // Invert the 3 x 3 by hand.
      const A = e - f * h, B = c * h - b, C = b * f - c * e, D = f * g - d, E = a - c * g, F = c * d - a * f, G = d * h - e * g, H = b * g - a * h, I = a * e - b * d;
      const w = G * sx + H * sy + I;
      return { x: (A * sx + B * sy + C) / w * SPREAD_W, z: PAGE_H - (D * sx + E * sy + F) / w * PAGE_H };
    }
    // Where a piece's feet are on the screen.
    function footOf(p) { const r = p.foot.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top }; }
    function look(yaw, pitch) {
      book.style.setProperty('--yaw', clamp(yaw, -14, 14).toFixed(2) + 'deg');
      book.style.setProperty('--pitch', clamp(pitch, -8, 10).toFixed(2) + 'deg');
    }
    // How many pages lie on each side, so the book fills up on the left as it is read.
    function progress(i, n) {
      edgeL.style.setProperty('--n', clamp(i, 0, 12));
      edgeR.style.setProperty('--n', clamp(n - 1 - i, 0, 12));
    }

    return {
      cam, book, setSpread, rise, begin, drag, finish, cancel, popUp, change, remove, wiggle, look, progress, toPaper, footOf,
      get pieces() { return now ? now.pieces : []; },
      get turning() { return !!next; },
      get at() { return t; },
    };
  }

  root.PopUpScene = { create, PAGE_W, PAGE_H, SPREAD_W };
})(typeof window === 'undefined' ? globalThis : window);
