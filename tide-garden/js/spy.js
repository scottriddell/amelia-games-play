/* Notices what fingers are up to: rubbing circles in the sea, or drawing a heart in the sand.
   No drawing in here, so the tests can run it in Node. */
(function (root) {
  'use strict';
  const TAU = Math.PI * 2, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

  /* Adds up how far a finger has turned. Pushing and pulling cancels out, circles build up. */
  class Spin {
    constructor(x, z) { this.x = this.cx = x; this.z = this.cz = z; this.turn = 0; this.dir = null; }
    move(x, z) {
      const dx = x - this.x, dz = z - this.z, l = Math.hypot(dx, dz); if (l < 0.14) return;
      const dir = Math.atan2(dz, dx); if (this.dir !== null) { const d = wrap(dir - this.dir); if (Math.abs(d) < 2.1) this.turn += d; else this.turn *= 0.3; }
      const k = 1 - Math.exp(-l * 0.22); this.cx += (x - this.cx) * k; this.cz += (z - this.cz) * k; this.dir = dir; this.x = x; this.z = z;
    }
    /* forgets slowly, so a small child's lazy circles still count */
    step(dt) { this.turn *= Math.exp(-dt * 0.12); }
    get loops() { return Math.abs(this.turn) / TAU; }
    get way() { return this.turn < 0 ? -1 : 1; }
  }

  /* ---------- Hearts ---------- */
  const DOTS = 64;
  /* Evenly spaced dots along all the lines, stretched to fill the same square, so size and proportions don't matter */
  function dots(lines) {
    let long = 0; for (const l of lines) for (let i = 1; i < l.length; i++) long += Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]); if (!long) return null;
    const gap = long / DOTS, out = []; let left = 0;
    for (const l of lines) for (let i = 1; i < l.length; i++) { const [ax, ay] = l[i - 1], [bx, by] = l[i], d = Math.hypot(bx - ax, by - ay); while (left <= d && d) { out.push([ax + (bx - ax) * left / d, ay + (by - ay) * left / d]); left += gap; } left -= d; }
    return fit(out);
  }
  function fit(p) {
    const xs = p.map(q => q[0]), ys = p.map(q => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), w = x1 - x0, h = y1 - y0;
    if (w < h * 0.25 || h < w * 0.25) return null; return p.map(([x, y]) => [(x - x0) / w * 2 - 1, (y - y0) / h * 2 - 1]);
  }
  const around = f => dots([Array.from({ length: 121 }, (_, i) => f(i / 120 * TAU))]), corners = (...c) => dots([[...c, c[0]]]);
  const SHAPES = {
    heart: around(a => [16 * Math.sin(a) ** 3, 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)]),
    round: around(a => [Math.cos(a), Math.sin(a)]), square: corners([0, 0], [1, 0], [1, 1], [0, 1]), point: corners([0, 1], [1, 1], [0.5, 0]), tent: corners([0, 0], [1, 0], [0.5, 1]), kite: corners([0.5, 0], [1, 0.5], [0.5, 1], [0, 0.5]),
  };
  const nearest = (a, b) => { let s = 0; for (const p of a) { let m = 9; for (const q of b) m = Math.min(m, (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2); s += Math.sqrt(m); } return s / a.length; };
  const apart = (a, b) => (nearest(a, b) + nearest(b, a)) / 2;
  /* lines: a list of strokes, each a list of [x, y] with y pointing up. Any size, direction or number of strokes. */
  function isHeart(lines) {
    const seen = {}; for (const name in SHAPES) seen[name] = 9;
    for (const lean of [-0.3, -0.15, 0, 0.15, 0.3]) { const c = Math.cos(lean), s = Math.sin(lean), d = dots(lines.map(l => l.map(([x, y]) => [x * c - y * s, x * s + y * c]))); if (!d) return false; for (const name in SHAPES) seen[name] = Math.min(seen[name], apart(d, SHAPES[name])); }
    const { heart, ...rest } = seen; return heart < 0.11 && heart < Math.min(...Object.values(rest)) * 0.8;
  }

  const api = { Spin, isHeart };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.TG = Object.assign(root.TG || {}, api);
})(typeof window === 'undefined' ? globalThis : window);
