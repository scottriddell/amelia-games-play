/* Amelia's Christmas: the rules and the drawing.
   Pure data, rules and SVG strings with no DOM, so tests can load it in Node's vm.
   game.js (the screens) uses window.Christmas. Picture sizes and measured points come from art.js. */
(function (root) {
  'use strict';
  const ART = Object.assign({ sizes: {}, geo: {} }, root.ChristmasArt || {});
  const pic = name => `assets/${name}.webp`;
  // The eight animal friends are the Bakery's customers (same pictures, already cached for offline play).
  const friendPic = (id, mood) => `../magical-bakery/assets/cust-${id}-${mood}.webp`;

  /* ---------- save keys (never rename: Amelia's tree and presents live here) ---------- */
  const STORAGE = { tree: 'amc-tree', gifts: 'amc-gifts', sound: 'amc-sound' };
  const MAX_ITEMS = 60;

  /* ---------- friends ---------- */
  // voice: base note for their hello; wishes: toys they ask Santa for.
  const FRIENDS = [
    { id: 'bunny', name: 'Rosie', voice: 784, wishes: ['doll', 'paints', 'teddy'] },
    { id: 'kitten', name: 'Mimi', voice: 698, wishes: ['ball', 'unicorn', 'doll'] },
    { id: 'puppy', name: 'Biscuit', voice: 587, wishes: ['ball', 'train', 'robot'] },
    { id: 'bear', name: 'Bramble', voice: 440, wishes: ['drum', 'teddy', 'train'] },
    { id: 'fox', name: 'Fern', voice: 659, wishes: ['rocket', 'paints', 'dino'] },
    { id: 'panda', name: 'Bao', voice: 523, wishes: ['drum', 'robot', 'teddy'] },
    { id: 'unicorn', name: 'Twinkle', voice: 880, wishes: ['unicorn', 'paints', 'doll'] },
    { id: 'dragon', name: 'Ember', voice: 392, wishes: ['dino', 'rocket', 'train'] },
  ];
  const MOODS = ['wait', 'wow', 'happy'];

  /* ---------- presents ---------- */
  const TOYS = [
    { id: 'teddy', name: 'Teddy' },
    { id: 'doll', name: 'Doll' },
    { id: 'train', name: 'Train' },
    { id: 'ball', name: 'Ball' },
    { id: 'drum', name: 'Drum' },
    { id: 'robot', name: 'Robot' },
    { id: 'rocket', name: 'Rocket' },
    { id: 'paints', name: 'Paints' },
    { id: 'dino', name: 'Dinosaur' },
    { id: 'unicorn', name: 'Unicorn' },
  ];
  // w: how wide the box is in the 300 x 340 present frame.
  const BOXES = [
    { id: 'square', name: 'Square box', w: 236 },
    { id: 'tall', name: 'Tall box', w: 172 },
    { id: 'wide', name: 'Hat box', w: 284 },
  ];
  const PAPERS = [
    { id: 'stars', name: 'Stars' },
    { id: 'hearts', name: 'Hearts' },
    { id: 'spots', name: 'Spots' },
    { id: 'stripes', name: 'Candy stripes' },
    { id: 'snow', name: 'Snowflakes' },
    { id: 'trees', name: 'Christmas trees' },
    { id: 'rainbow', name: 'Rainbow' },
    { id: 'holly', name: 'Holly' },
  ];
  const RIBBONS = [
    { id: 'red', name: 'Red ribbon' },
    { id: 'gold', name: 'Gold ribbon' },
    { id: 'green', name: 'Green ribbon' },
    { id: 'pink', name: 'Pink ribbon' },
    { id: 'blue', name: 'Blue ribbon' },
    { id: 'white', name: 'White ribbon' },
  ];

  /* ---------- the tree ---------- */
  const COLOURS = [
    { id: 'red', name: 'Red' },
    { id: 'gold', name: 'Gold' },
    { id: 'pink', name: 'Pink' },
    { id: 'blue', name: 'Blue' },
    { id: 'purple', name: 'Purple' },
    { id: 'green', name: 'Green' },
    { id: 'white', name: 'White' },
  ];
  const SHAPES = [
    { id: 'round', name: 'bauble', w: 58 },
    { id: 'stripe', name: 'stripy bauble', w: 58 },
    { id: 'drop', name: 'drop bauble', w: 46 },
  ];
  const BAUBLES = COLOURS.flatMap(c => SHAPES.map(s => ({ id: `${s.id}-${c.id}`, name: `${c.name} ${s.name}`, w: s.w, img: `bauble-${s.id}-${c.id}` })));
  const ORNAMENTS = [
    { id: 'cane', name: 'Candy cane', w: 58 },
    { id: 'gingerbread', name: 'Gingerbread man', w: 66 },
    { id: 'bell', name: 'Bell', w: 64 },
    { id: 'snowflake', name: 'Snowflake', w: 70 },
    { id: 'robin', name: 'Robin', w: 66 },
    { id: 'heart', name: 'Heart', w: 60 },
    { id: 'stocking', name: 'Stocking', w: 60 },
    { id: 'snowman', name: 'Snowman', w: 62 },
    { id: 'unicorn', name: 'Unicorn', w: 68 },
  ].map(o => Object.assign(o, { img: `orn-${o.id}` }));
  const ITEMS = BAUBLES.concat(ORNAMENTS);
  const TOPPERS = [
    { id: 'star', name: 'Star', w: 128 },
    { id: 'angel', name: 'Angel', w: 106 },
    { id: 'bow', name: 'Big bow', w: 120 },
    { id: 'crystal', name: 'Ice star', w: 124 },
  ];
  const LIGHTS = [
    { id: 'warm', name: 'Golden lights', c: ['#FFD66B', '#FFE6A3'] },
    { id: 'rainbow', name: 'Rainbow lights', c: ['#FF7A8A', '#FFC24D', '#7FE08A', '#6EC3FF', '#C79BFF'] },
    { id: 'pink', name: 'Pink lights', c: ['#FF9CC4', '#FFD3E4'] },
    { id: 'ice', name: 'Icy lights', c: ['#9FDCFF', '#E6F7FF'] },
  ];
  const TINSEL = [
    { id: 'gold', name: 'Gold tinsel', kind: 'tinsel', c: ['#B57A17', '#F2BE45', '#FFEBA8'] },
    { id: 'silver', name: 'Silver tinsel', kind: 'tinsel', c: ['#8792A6', '#C9D3E2', '#FFFFFF'] },
    { id: 'pink', name: 'Pink tinsel', kind: 'tinsel', c: ['#B5487A', '#F48DB4', '#FFD9E7'] },
    { id: 'beads', name: 'Red beads', kind: 'beads', c: ['#8F1F33', '#D8344A', '#FF9AA6'] },
    { id: 'popcorn', name: 'Popcorn string', kind: 'beads', c: ['#C9A66B', '#FFF4DC', '#FFFFFF'] },
  ];

  /* ---------- little helpers ---------- */
  const byId = (list, id) => list.find(x => x.id === id);
  const has = (list, id) => list.some(x => x.id === id);
  const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
  const int = (v, lo, hi, d) => (typeof v === 'number' && isFinite(v) ? Math.round(Math.min(hi, Math.max(lo, v))) : d);
  const r1 = v => Math.round(v * 10) / 10;
  function seeded(seed) {
    let s = (Math.abs(Math.floor(seed)) % 2147483646) + 1;
    return () => (s = (s * 16807) % 2147483647) / 2147483647;
  }
  const pick = (rnd, list) => list[Math.floor(rnd() * list.length) % list.length];
  // Height of a picture drawn at width w.
  function heightAt(name, w) {
    const s = ART.sizes[name];
    return s ? (w * s[1]) / s[0] : w;
  }

  /* ---------- the tree: one 600 x 780 frame ---------- */
  const TREE_W = 600, TREE_H = 780;
  // The painted tree stands in the frame at this place; apex, base and half are where its branches are.
  const TREE = Object.assign({ x: 40, y: 70, w: 520, h: 700, apex: [300, 86], base: 640, half: 236 }, ART.geo.tree || {});
  const newTree = () => ({ v: 1, lights: null, tinsel: null, top: null, items: [] });
  function normaliseTree(raw) {
    const t = newTree();
    if (!isObj(raw)) return t;
    if (has(LIGHTS, raw.lights)) t.lights = raw.lights;
    if (has(TINSEL, raw.tinsel)) t.tinsel = raw.tinsel;
    if (has(TOPPERS, raw.top)) t.top = raw.top;
    if (Array.isArray(raw.items)) {
      for (const it of raw.items.slice(-MAX_ITEMS)) {
        if (!isObj(it) || !has(ITEMS, it.id)) continue;
        t.items.push({ id: it.id, x: int(it.x, 0, TREE_W, 300), y: int(it.y, 0, TREE_H, 400), r: int(it.r, -30, 30, 0) });
      }
    }
    return t;
  }
  // Half the width of the branches at height y (0 above the tip and below the bottom branches).
  function halfAt(y) {
    const t = (y - TREE.apex[1]) / (TREE.base - TREE.apex[1]);
    return t < 0 || t > 1 ? 0 : TREE.half * (0.1 + 0.9 * t);
  }
  function onTree(x, y, pad) {
    const p = pad || 0;
    const cy = Math.min(TREE.base, Math.max(TREE.apex[1], y));
    return Math.abs(y - cy) <= p && Math.abs(x - TREE.apex[0]) <= halfAt(cy) + p;
  }
  // Where a tapped decoration goes: the emptiest bit of tree out of a handful of tries.
  function placeItem(tree, id, rnd) {
    rnd = rnd || seeded(tree.items.length * 7919 + String(id).length * 31 + 5);
    let best = null, bestGap = -1;
    for (let i = 0; i < 60; i++) {
      const t = 0.2 + 0.74 * Math.sqrt(rnd());
      const y = TREE.apex[1] + t * (TREE.base - TREE.apex[1]);
      const x = TREE.apex[0] + (rnd() * 2 - 1) * halfAt(y) * 0.84;
      let gap = 999;
      for (const o of tree.items) gap = Math.min(gap, Math.hypot(o.x - x, o.y - y));
      if (gap > bestGap) { bestGap = gap; best = [x, y]; }
      if (!tree.items.length) break;
    }
    return { id, x: Math.round(best[0]), y: Math.round(best[1]), r: Math.round((rnd() * 2 - 1) * 8) };
  }
  function addItem(tree, id, at, rnd) {
    const t = normaliseTree(tree);
    if (!has(ITEMS, id)) return t;
    const it = placeItem(t, id, rnd);
    if (at) { it.x = int(at.x, 0, TREE_W, it.x); it.y = int(at.y, 0, TREE_H, it.y); }
    t.items.push(it);
    if (t.items.length > MAX_ITEMS) t.items.shift();
    return t;
  }
  // Garlands hang in loops across the tree. t: how far down, dip: how far the middle sags.
  function swag(t, dip, tilt) {
    const y = TREE.apex[1] + t * (TREE.base - TREE.apex[1]), h = halfAt(y) * 0.95, cx = TREE.apex[0];
    const pts = [];
    for (let i = 0; i <= 24; i++) {
      const k = i / 24, x = cx - h + 2 * h * k;
      pts.push([x, y + dip * (4 * k * (1 - k)) + tilt * (k - 0.5)]);
    }
    return pts;
  }
  const TINSEL_ROWS = [[0.2, 16, 14], [0.4, 26, -18], [0.61, 34, 20], [0.82, 40, -20]];
  const LIGHT_ROWS = [[0.12, 10, -10], [0.29, 22, 16], [0.5, 30, -18], [0.71, 38, 20], [0.91, 38, -16]];
  const pathOf = pts => pts.map((p, i) => `${i ? 'L' : 'M'}${r1(p[0])} ${r1(p[1])}`).join('');
  // Evenly spaced points along a line of points.
  function along(pts, gap) {
    const out = [];
    let left = gap / 2;
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1], [bx, by] = pts[i], d = Math.hypot(bx - ax, by - ay);
      let at = left;
      while (at <= d) {
        out.push([ax + ((bx - ax) * at) / d, ay + ((by - ay) * at) / d]);
        at += gap;
      }
      left = at - d;
    }
    return out;
  }
  function drawTinsel(id) {
    const g = byId(TINSEL, id);
    if (!g) return '';
    return TINSEL_ROWS.map(([t, dip, tilt], row) => {
      const pts = swag(t, dip, tilt);
      if (g.kind === 'beads') {
        return along(pts, 15).map(([x, y]) =>
          `<circle cx="${r1(x)}" cy="${r1(y)}" r="7" fill="${g.c[1]}" stroke="${g.c[0]}" stroke-width="1.4"/><circle cx="${r1(x - 2)}" cy="${r1(y - 2.4)}" r="2.1" fill="${g.c[2]}"/>`).join('');
      }
      // Tinsel: lots of little strands standing off a soft middle line.
      const rnd = seeded(row * 101 + 7), strands = ['', '', ''];
      for (const [x, y] of along(pts, 3)) {
        for (let i = 0; i < 2; i++) {
          const a = rnd() * Math.PI * 2, len = 8 + rnd() * 11;
          strands[Math.floor(rnd() * 3)] += `M${r1(x)} ${r1(y)}l${r1(Math.cos(a) * len)} ${r1(Math.sin(a) * len)}`;
        }
      }
      return `<path d="${pathOf(pts)}" fill="none" stroke="${g.c[0]}" stroke-width="9" stroke-linecap="round" opacity="0.5"/>` +
        strands.map((d, i) => `<path d="${d}" fill="none" stroke="${g.c[i]}" stroke-width="2" stroke-linecap="round"/>`).join('');
    }).join('');
  }
  // Bulbs come in three groups that twinkle in turn (class tw0-tw2), so nothing flashes.
  function drawLights(id, uid) {
    const l = byId(LIGHTS, id);
    if (!l) return '';
    let n = 0, wires = '';
    const groups = ['', '', ''];
    const glow = l.c.map((c, i) => `<radialGradient id="${uid}gl${i}"><stop offset="0" stop-color="${c}" stop-opacity="0.95"/><stop offset="0.35" stop-color="${c}" stop-opacity="0.45"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`).join('');
    for (const [t, dip, tilt] of LIGHT_ROWS) {
      const pts = swag(t, dip, tilt);
      wires += `<path d="${pathOf(pts)}" fill="none" stroke="#2F5A3C" stroke-width="2.4" stroke-linecap="round" opacity="0.7"/>`;
      for (const [x, y] of along(pts, 36)) {
        const c = n % l.c.length;
        groups[n % 3] += `<circle cx="${r1(x)}" cy="${r1(y + 6)}" r="30" fill="url(#${uid}gl${c})"/><ellipse cx="${r1(x)}" cy="${r1(y + 6)}" rx="6.5" ry="9" fill="${l.c[c]}"/><ellipse cx="${r1(x - 1.8)}" cy="${r1(y + 3)}" rx="2" ry="3" fill="#FFFFFF"/>`;
        n++;
      }
    }
    return `<defs>${glow}</defs>${wires}` + groups.map((g, i) => `<g class="tw tw${i}">${g}</g>`).join('');
  }
  function drawTop(id) {
    const t = byId(TOPPERS, id);
    if (!t) return '';
    const h = heightAt('top-' + id, t.w), cx = TREE.apex[0];
    // The topper's foot sits a little way down the tip.
    return `<g class="topper"><image href="${pic('top-' + id)}" x="${r1(cx - t.w / 2)}" y="${r1(TREE.apex[1] + 34 - h)}" width="${t.w}" height="${r1(h)}"/></g>`;
  }
  function drawItem(it, i) {
    const d = byId(ITEMS, it.id);
    if (!d) return '';
    const h = heightAt(d.img, d.w);
    return `<g class="hang" data-i="${i}" transform="translate(${it.x} ${it.y}) rotate(${it.r})"><circle r="40" fill="transparent"/><image href="${pic(d.img)}" x="${r1(-d.w / 2)}" y="${r1(-h / 2)}" width="${d.w}" height="${r1(h)}"/></g>`;
  }
  // Everything on the tree, back to front. uid keeps the ids unique when two trees share a page.
  function renderTree(tree, uid) {
    const t = normaliseTree(tree);
    return `<image href="${pic('tree')}" x="${TREE.x}" y="${TREE.y}" width="${TREE.w}" height="${TREE.h}"/>` +
      drawTinsel(t.tinsel) + drawLights(t.lights, uid) + t.items.map(drawItem).join('') + drawTop(t.top);
  }

  /* ---------- presents ---------- */
  function normaliseGift(raw) {
    if (!isObj(raw) || !has(FRIENDS, raw.f) || !has(TOYS, raw.toy)) return null;
    return {
      f: raw.f, toy: raw.toy,
      box: has(BOXES, raw.box) ? raw.box : 'square',
      paper: has(PAPERS, raw.paper) ? raw.paper : 'stars',
      ribbon: has(RIBBONS, raw.ribbon) ? raw.ribbon : 'red',
    };
  }
  // One present for each friend, in the order they were wrapped.
  function normaliseGifts(raw) {
    const list = [];
    for (const g of (isObj(raw) && Array.isArray(raw.list) ? raw.list : [])) {
      const n = normaliseGift(g);
      if (n && !list.some(x => x.f === n.f)) list.push(n);
    }
    return { v: 1, list };
  }
  function addGift(gifts, gift) {
    const g = normaliseGift(gift), s = normaliseGifts(gifts);
    return g ? { v: 1, list: s.list.filter(x => x.f !== g.f).concat(g) } : s;
  }
  const removeGift = (gifts, friend) => ({ v: 1, list: normaliseGifts(gifts).list.filter(x => x.f !== friend) });
  const giftFor = (gifts, friend) => normaliseGifts(gifts).list.find(x => x.f === friend) || null;
  // What a friend asks for this time. Any toy makes them happy; this one makes extra hearts.
  function makeWish(friend, rnd) {
    const f = byId(FRIENDS, friend) || FRIENDS[0];
    return pick(rnd || Math.random, f.wishes);
  }

  // A present in a 300 x 340 frame, standing on y 332. opts:
  //   plain: no paper yet; wrap: 0-1, how much paper is on (from the left); noRibbon; noTag;
  //   part: 'lid', 'base' or 'inside' (what shows behind the front of the open box), for lifting the lid off.
  const GIFT_W = 300, GIFT_H = 340, FLOOR = 332;
  function boxGeom(id) {
    const b = byId(BOXES, id) || BOXES[0], h = heightAt('gift-' + b.id + '-plain', b.w);
    const lid = (ART.geo.lids && ART.geo.lids[b.id]) || 0.24;
    return { x: (GIFT_W - b.w) / 2, y: FLOOR - h, w: b.w, h, lidY: FLOOR - h + h * lid };
  }
  function renderGift(gift, uid, opts) {
    const o = opts || {}, g = normaliseGift(gift) || normaliseGift({ f: 'bunny', toy: 'teddy' });
    const b = boxGeom(g.box), at = `x="${r1(b.x)}" y="${r1(b.y)}" width="${r1(b.w)}" height="${r1(b.h)}"`;
    const img = name => `<image href="${pic(name)}" ${at}/>`;
    if (o.part === 'inside') {
      const l = b.x + b.w * 0.045, r = b.x + b.w * 0.955, y = b.lidY + 2, d = g.box === 'wide' ? 22 : 17;
      const shape = g.box === 'wide' ? `M${r1(l)} ${r1(y)}C${r1(l + 10)} ${r1(y - d)} ${r1(r - 10)} ${r1(y - d)} ${r1(r)} ${r1(y)}z` : `M${r1(l)} ${r1(y)}L${r1(l + 15)} ${r1(y - d)}H${r1(r - 15)}L${r1(r)} ${r1(y)}z`;
      return `<path d="${shape}" fill="#B79C84" stroke="#6E5648" stroke-width="1.8" stroke-linejoin="round"/>`;
    }
    const wrap = o.plain ? 0 : o.wrap == null ? 1 : Math.min(1, Math.max(0, o.wrap));
    let defs = '', body = '';
    if (wrap < 1) body += img(`gift-${g.box}-plain`);
    if (wrap > 0) {
      const paper = img(`gift-${g.box}-${g.paper}`);
      if (wrap < 1) {
        const x = b.x + b.w * wrap;
        defs += `<clipPath id="${uid}wrap"><path d="M0-40H${r1(x + 8)}L${r1(x - 8)} ${GIFT_H}H0Z"/></clipPath>`;
        body += `<g clip-path="url(#${uid}wrap)">${paper}</g>`;
      } else body += paper;
    }
    if (!o.noRibbon && wrap === 1) {
      const bw = Math.min(150, b.w * 0.66), bh = heightAt('bow-' + g.ribbon, bw);
      body += img(`band-${g.box}-${g.ribbon}`) + `<g class="bow"><image href="${pic('bow-' + g.ribbon)}" x="${r1(150 - bw / 2)}" y="${r1(b.y - bh * 0.72)}" width="${r1(bw)}" height="${r1(bh)}"/></g>`;
    }
    if (o.part) {
      const lid = o.part === 'lid';
      defs += `<clipPath id="${uid}part"><rect x="-60" y="${lid ? -160 : r1(b.lidY)}" width="420" height="${lid ? r1(b.lidY + 160) : 340}"/></clipPath>`;
      body = `<g clip-path="url(#${uid}part)">${body}</g>`;
    }
    // The gift tag: whose present it is, as a picture.
    if (!o.noTag && !o.part && !o.plain) {
      const cx = b.x + b.w - 34, cy = b.y + b.h - 42;
      defs += `<clipPath id="${uid}tag"><circle cx="${r1(cx)}" cy="${r1(cy)}" r="30"/></clipPath>`;
      body += `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="34" fill="#FFFFFF" stroke="#EBD3C3" stroke-width="3"/><g clip-path="url(#${uid}tag)">${faceImage(g.f, cx, cy, 34)}</g>`;
    }
    return (defs ? `<defs>${defs}</defs>` : '') + body;
  }
  // A friend's face filling a circle of radius r. FACE: face centre and size as fractions of the picture's height.
  const FACE = { bunny: [0.4, 0.2], kitten: [0.27, 0.23], puppy: [0.29, 0.25], bear: [0.27, 0.23], fox: [0.29, 0.24], panda: [0.29, 0.26], unicorn: [0.36, 0.21], dragon: [0.33, 0.23] };
  // [width, height, feet x, feet y] of each friend's pictures, measured by the Bakery's art tool.
  const CUST = (root.BakeryArt && root.BakeryArt.cust) || {};
  const FRIEND_SIZE = Object.fromEntries(FRIENDS.map(f => [f.id, CUST[f.id] || [560, 900, 280, 897]]));
  function faceImage(id, cx, cy, r) {
    const [fy, fr] = FACE[id] || [0.28, 0.24], s = FRIEND_SIZE[id] || [560, 900, 280, 897];
    const k = r / (fr * s[1]);
    return `<image href="${friendPic(id, 'wait')}" x="${r1(cx - s[2] * k)}" y="${r1(cy - fy * s[1] * k)}" width="${r1(s[0] * k)}" height="${r1(s[1] * k)}"/>`;
  }

  root.Christmas = {
    ART, STORAGE, MAX_ITEMS, FRIENDS, MOODS, TOYS, BOXES, PAPERS, RIBBONS, COLOURS, SHAPES, BAUBLES, ORNAMENTS, ITEMS, TOPPERS, LIGHTS, TINSEL,
    TREE, TREE_W, TREE_H, GIFT_W, GIFT_H, FRIEND_SIZE,
    pic, friendPic, byId, has, seeded, heightAt,
    newTree, normaliseTree, onTree, halfAt, placeItem, addItem, renderTree, drawTinsel, drawLights,
    normaliseGift, normaliseGifts, addGift, removeGift, giftFor, makeWish, renderGift, boxGeom, faceImage,
  };
})(typeof window !== 'undefined' ? window : this);
