/* Amelia's Pop-Up Book: what a book is made of. Pictures, scenes, page rules, saves, and the painted ground.
   Pure (no page needed), so the tests load it in Node. window.PopUpBook.
   Saved books keep ids as strings: never rename or remove an id below, only add new ones. */
(function (root) {
  'use strict';
  const STORAGE = { books: 'apb-books', sound: 'apb-sound' };
  const PAGE_W = 560, PAGE_H = 620, SPREAD_W = PAGE_W * 2;
  const MAX_BOOKS = 6, MAX_PAGES = 12, MAX_BITS = 16, MAX_WORDS = 260, MAX_TITLE = 40;
  const SIZE = { min: 0.55, max: 1.9, step: 1.2 };
  // Where feet may stand: x across the spread, z up from the reader's edge. The back scenery stands behind.
  const FLOOR = { x0: 70, x1: SPREAD_W - 70, z0: 40, z1: 500 };
  const BACK_Z = 566;
  const ART = root.PopUpArt || { pics: {} };

  // h: how tall it stands on the page at its usual size.
  const PICTURES = [
    { id: 'kittencorn', name: 'Unicorn kitten', group: 'friends', h: 215 },
    { id: 'puppycorn', name: 'Unicorn puppy', group: 'friends', h: 215 },
    { id: 'babydragon', name: 'Baby dragon', group: 'friends', h: 215 },
    { id: 'griffin', name: 'Griffin', group: 'friends', h: 215 },
    { id: 'bunnydragon', name: 'Winged bunny', group: 'friends', h: 225 },
    { id: 'butterflycorn', name: 'Butterfly unicorn', group: 'friends', h: 215 },
    { id: 'bunny', name: 'Bunny', group: 'friends', h: 230 },
    { id: 'kitten', name: 'Kitten', group: 'friends', h: 215 },
    { id: 'puppy', name: 'Puppy', group: 'friends', h: 215 },
    { id: 'bear', name: 'Bear', group: 'friends', h: 225 },
    { id: 'fox', name: 'Fox', group: 'friends', h: 215 },
    { id: 'panda', name: 'Panda', group: 'friends', h: 220 },
    { id: 'unicorn', name: 'Unicorn', group: 'friends', h: 230 },
    { id: 'dragon', name: 'Dragon', group: 'friends', h: 225 },
    { id: 'reindeer', name: 'Reindeer', group: 'friends', h: 235 },
    { id: 'whale', name: 'Whale', group: 'friends', h: 190 },
    { id: 'princess', name: 'Princess', group: 'people', h: 250 },
    { id: 'knight', name: 'Knight', group: 'people', h: 250 },
    { id: 'fairy', name: 'Fairy', group: 'people', h: 220 },
    { id: 'wizard', name: 'Wizard', group: 'people', h: 275 },
    { id: 'mermaid', name: 'Mermaid', group: 'people', h: 220 },
    { id: 'pirate', name: 'Pirate', group: 'people', h: 245 },
    { id: 'astronaut', name: 'Astronaut', group: 'people', h: 240 },
    { id: 'ballerina', name: 'Ballerina', group: 'people', h: 245 },
    { id: 'queen', name: 'Queen', group: 'people', h: 255 },
    { id: 'storyteller', name: 'Storyteller', group: 'people', h: 240 },
    { id: 'castle', name: 'Castle', group: 'places', h: 380 },
    { id: 'cottage', name: 'Cottage', group: 'places', h: 290 },
    { id: 'mushroom', name: 'Mushroom house', group: 'places', h: 255 },
    { id: 'tree', name: 'Tree', group: 'places', h: 330 },
    { id: 'treehouse', name: 'Treehouse', group: 'places', h: 350 },
    { id: 'pine', name: 'Snowy tree', group: 'places', h: 310 },
    { id: 'housepink', name: 'Pink house', group: 'places', h: 280 },
    { id: 'housemint', name: 'Green house', group: 'places', h: 280 },
    { id: 'houseblue', name: 'Blue house', group: 'places', h: 280 },
    { id: 'cloudcastle', name: 'Cloud castle', group: 'places', h: 360 },
    { id: 'candyhouse', name: 'Candy house', group: 'places', h: 300 },
    { id: 'lighthouse', name: 'Lighthouse', group: 'places', h: 330 },
    { id: 'windmill', name: 'Windmill', group: 'places', h: 320 },
    { id: 'archway', name: 'Rose arch', group: 'places', h: 310 },
    { id: 'ship', name: 'Ship', group: 'things', h: 280 },
    { id: 'balloon', name: 'Hot-air balloon', group: 'things', h: 340 },
    { id: 'chest', name: 'Treasure chest', group: 'things', h: 160 },
    { id: 'sleigh', name: 'Sleigh', group: 'things', h: 240 },
    { id: 'rocket', name: 'Rocket', group: 'things', h: 230 },
    { id: 'train', name: 'Train', group: 'things', h: 150 },
    { id: 'robot', name: 'Robot', group: 'things', h: 180 },
    { id: 'dino', name: 'Dinosaur', group: 'things', h: 180 },
    { id: 'teddy', name: 'Teddy', group: 'things', h: 160 },
    { id: 'ball', name: 'Ball', group: 'things', h: 110 },
    { id: 'drum', name: 'Drum', group: 'things', h: 130 },
    { id: 'butterfly', name: 'Butterfly', group: 'things', h: 170 },
    { id: 'telescope', name: 'Telescope', group: 'things', h: 190 },
  ];
  const GROUPS = [
    { id: 'friends', name: 'Animals', pic: 'bunny' },
    { id: 'people', name: 'People', pic: 'princess' },
    { id: 'places', name: 'Places', pic: 'cottage' },
    { id: 'things', name: 'Things', pic: 'balloon' },
  ];
  // back: the painted strip that stands behind. ground: the washes painted on the page.
  const SCENES = [
    { id: 'meadow', name: 'Meadow', back: 'back-hills', ground: ['#D9D795', '#C0C276', '#F3E7B6'], bits: 'flowers' },
    { id: 'forest', name: 'Forest', back: 'back-forest', ground: ['#B9C48E', '#8FA671', '#EADBA2'], bits: 'leaves' },
    { id: 'sea', name: 'Seaside', back: 'back-sea', ground: ['#A9C6C6', '#7FA6B4', '#F4E6C2'], bits: 'ripples' },
    { id: 'snow', name: 'Snow', back: 'back-snow', ground: ['#F1EDF2', '#D3D3E6', '#FFFFFF'], bits: 'snow' },
    { id: 'night', name: 'Night', back: 'back-night', ground: ['#7A7A9E', '#565A85', '#9D93B8'], bits: 'stars' },
    { id: 'clouds', name: 'Clouds', back: 'back-clouds', ground: ['#F3E4EC', '#E3C3D4', '#FFF7E8'], bits: 'stars' },
    { id: 'garden', name: 'Garden', back: 'back-garden', ground: ['#D4DF9F', '#9FB874', '#F8EDC4'], bits: 'flowers' },
    { id: 'coral', name: 'Coral', back: 'back-coral', ground: ['#9AD0CE', '#6CA6B2', '#F0E3BC'], bits: 'ripples' },
    { id: 'plain', name: 'Paper', back: null, ground: ['#FBF4E4', '#F2E6CC', '#FFFBF0'], bits: 'none' },
  ];
  // How tall a scene's strip stands across the 1120-wide page.
  function backHeight(scene) { const a = scene.back && ART.pics[scene.back]; return a ? SPREAD_W * a[1] / a[0] : 0; }
  const COVERS = [
    { id: 'rose', cloth: '#C98A8E', dark: '#9C5F66' }, { id: 'sage', cloth: '#93AB8A', dark: '#66805F' },
    { id: 'slate', cloth: '#7F98B4', dark: '#566E8C' }, { id: 'honey', cloth: '#D9AE62', dark: '#A67C38' },
    { id: 'plum', cloth: '#9C7FA3', dark: '#6E5377' }, { id: 'teal', cloth: '#7FAFAC', dark: '#4F807E' },
  ];
  const PAINTS = [
    { id: 'brown', name: 'Brown', c: '#5B3A2B' }, { id: 'red', name: 'Red', c: '#D2504E' }, { id: 'orange', name: 'Orange', c: '#EC9447' },
    { id: 'yellow', name: 'Yellow', c: '#F3C94E' }, { id: 'green', name: 'Green', c: '#6FA35B' }, { id: 'blue', name: 'Blue', c: '#5B93C7' },
    { id: 'purple', name: 'Purple', c: '#8D6BB5' }, { id: 'pink', name: 'Pink', c: '#EC95B4' }, { id: 'white', name: 'White', c: '#FFFFFF' },
  ];
  const BRUSH = { small: 9, big: 24 };
  const DRAW = { side: 480, strokes: 80, points: 2600 };

  const has = (list, id) => list.some(x => x.id === id);
  const get = (list, id) => list.find(x => x.id === id) || null;
  const num = (v, a, b, d) => (typeof v === 'number' && isFinite(v) ? Math.max(a, Math.min(b, v)) : d);
  const text = (v, n) => (typeof v === 'string' ? v.replace(/[\u0000-\u0009\u000B-\u001F]/g, ' ').slice(0, n) : '');
  const pic = id => `assets/${id}.webp`;

  /* ---------- making and loading ---------- */
  const newPage = scene => ({ scene: has(SCENES, scene) ? scene : 'meadow', words: '', bits: [] });
  function newBook(books) {
    const used = (books || []).map(b => b.cover), free = COVERS.find(c => !used.includes(c.id)) || COVERS[0];
    return { id: 'b' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36), title: '', cover: free.id, pages: [newPage('meadow')] };
  }
  function normaliseDrawing(d) {
    if (!d || typeof d !== 'object' || !Array.isArray(d.s)) return null;
    const w = Math.round(num(d.w, 20, DRAW.side, 0)), h = Math.round(num(d.h, 20, DRAW.side, 0));
    if (!w || !h) return null;
    const s = [];
    let left = DRAW.points;
    for (const k of d.s.slice(0, DRAW.strokes)) {
      if (!Array.isArray(k) || !has(PAINTS, k[0]) || !Array.isArray(k[2])) continue;
      const p = k[2].slice(0, left * 2).map(v => Math.round(num(v, -40, DRAW.side + 40, 0)));
      if (p.length % 2) p.pop();
      if (!p.length) continue;
      left -= p.length / 2;
      s.push([k[0], Math.round(num(k[1], 4, 40, BRUSH.small)), p]);
      if (left <= 0) break;
    }
    return s.length ? { w, h, s } : null;
  }
  function normaliseBit(b) {
    if (!b || typeof b !== 'object') return null;
    const out = { x: Math.round(num(b.x, FLOOR.x0, FLOOR.x1, SPREAD_W / 2)), z: Math.round(num(b.z, FLOOR.z0, FLOOR.z1, 200)), s: +num(b.s, SIZE.min, SIZE.max, 1).toFixed(3) };
    if (b.f) out.f = 1;
    if (b.d) {
      const d = normaliseDrawing(b.d);
      return d ? Object.assign(out, { d }) : null;
    }
    return has(PICTURES, b.id) ? Object.assign(out, { id: b.id }) : null;
  }
  function normalisePage(p) {
    p = p && typeof p === 'object' ? p : {};
    const out = newPage(p.scene);
    out.words = text(p.words, MAX_WORDS);
    out.bits = (Array.isArray(p.bits) ? p.bits : []).map(normaliseBit).filter(Boolean).slice(0, MAX_BITS);
    return out;
  }
  function normaliseBooks(raw) {
    const list = raw && Array.isArray(raw.list) ? raw.list : [], seen = new Set(), out = [];
    for (const b of list) {
      if (!b || typeof b !== 'object' || out.length >= MAX_BOOKS) continue;
      const id = typeof b.id === 'string' && /^[a-z0-9]{2,24}$/i.test(b.id) && !seen.has(b.id) ? b.id : 'b' + out.length + 'x' + list.length;
      seen.add(id);
      const pages = (Array.isArray(b.pages) ? b.pages : []).slice(0, MAX_PAGES).map(normalisePage);
      out.push({ id, title: text(b.title, MAX_TITLE), cover: has(COVERS, b.cover) ? b.cover : COVERS[out.length % COVERS.length].id, pages: pages.length ? pages : [newPage('meadow')] });
    }
    return { v: 1, list: out };
  }

  /* ---------- pieces on a page ---------- */
  // How big a piece stands: pictures by their usual height, drawings by how big she drew them.
  const GROW = 1.16;
  function sizeOf(bit) {
    if (bit.d) { const k = 0.62 * bit.s; return { w: bit.d.w * k, h: bit.d.h * k }; }
    const p = get(PICTURES, bit.id), a = ART.pics[bit.id] || [100, 100], h = p.h * GROW * bit.s;
    return { w: h * a[0] / a[1], h };
  }
  const clampSpot = (x, z) => ({ x: Math.round(num(x, FLOOR.x0, FLOOR.x1, SPREAD_W / 2)), z: Math.round(num(z, FLOOR.z0, FLOOR.z1, 200)) });
  // The emptiest good place for a new piece: tall places to the back, friends to the front, off the middle fold.
  function findSpot(page, w, tall) {
    let best = null, top = -Infinity;
    for (const z of tall ? [430, 340] : [130, 230, 330]) {
      for (let x = 150; x <= SPREAD_W - 150; x += 41) {
        let room = 3.2;
        for (const b of page.bits) {
          const bw = sizeOf(b).w;
          room = Math.min(room, Math.hypot((b.x - x) / ((bw + w) * 0.5), (b.z - z) / 150));
        }
        const fold = Math.max(0, 1 - Math.abs(x - PAGE_W) / (w * 0.5 + 12));
        const score = room - fold * 0.8 - Math.abs(x - PAGE_W) / 1500 - (z === (tall ? 430 : 230) ? 0 : 0.12);
        if (score > top) { top = score; best = { x, z }; }
      }
    }
    return best;
  }
  function addBit(page, bit, at) {
    if (page.bits.length >= MAX_BITS) return null;
    const probe = normaliseBit(Object.assign({ x: 560, z: 200, s: 1 }, bit));
    if (!probe) return null;
    const size = sizeOf(probe), spot = at ? clampSpot(at.x, at.z) : findSpot(page, size.w, size.h > 270);
    Object.assign(probe, spot);
    page.bits.push(probe);
    return probe;
  }
  function resize(bit, way) { bit.s = +num(bit.s * (way > 0 ? SIZE.step : 1 / SIZE.step), SIZE.min, SIZE.max, 1).toFixed(3); return bit; }
  // Everyone in the story, once each, for the curtain call on the last page.
  function cast(book) {
    const seen = new Set(), out = [];
    const people = b => b.d || ['friends', 'people'].includes(get(PICTURES, b.id).group);
    for (const p of book.pages) for (const b of p.bits) {
      const key = b.d ? JSON.stringify(b.d.s).slice(0, 400) : b.id;
      if (people(b) && !seen.has(key)) { seen.add(key); out.push(b); }
    }
    return out.slice(0, 7);
  }
  function endPage(book) {
    // Shoulder to shoulder across the last scene, shrunk only if they wouldn't fit.
    const last = book.pages[book.pages.length - 1], page = newPage(last.scene);
    const row = cast(book).map(b => { const bit = Object.assign({}, b, { s: 1 }); bit.s = 262 / sizeOf(bit).h; return { bit, w: sizeOf(bit).w * 0.86 }; });
    const all = row.reduce((n, r) => n + r.w, 0), k = Math.min(1, 1000 / Math.max(1, all));
    let x = SPREAD_W / 2 - all * k / 2;
    row.forEach((r, i) => {
      page.bits.push(Object.assign(r.bit, { s: r.bit.s * Math.max(0.72, k), x: Math.round(x + r.w * k / 2), z: i % 2 ? 300 : 200 }));
      x += r.w * k;
    });
    return page;
  }
  // The picture on a book's cover: the first one she put in it.
  const coverBit = book => { for (const p of book.pages) if (p.bits.length) return p.bits[0]; return null; };

  /* ---------- the ground, painted on the paper ---------- */
  function dice(seed) { let a = seed; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; }
  function renderGround(sceneId, uid) {
    const s = get(SCENES, sceneId) || SCENES[0], r = dice(s.id.length * 977 + s.id.charCodeAt(0)), [base, deep, light] = s.ground;
    const n = v => v.toFixed(1), out = [];
    const blob = (cx, cy, rx, ry, c, o) => out.push(`<ellipse cx="${n(cx)}" cy="${n(cy)}" rx="${n(rx)}" ry="${n(ry)}" fill="url(#${uid}${c})" opacity="${o}"/>`);
    out.push(`<rect width="${SPREAD_W}" height="${PAGE_H}" fill="${base}"/>`);
    for (let i = 0; i < 9; i++) blob(r() * SPREAD_W, r() * 420, 150 + r() * 210, 50 + r() * 80, i % 2 ? 'a' : 'b', (0.45 + r() * 0.4).toFixed(2));
    const each = (count, fn) => { for (let i = 0; i < count; i++) fn(24 + r() * (SPREAD_W - 48), 40 + r() * (PAGE_H - 130), i); };
    if (s.bits === 'flowers' || s.bits === 'leaves') {
      out.push(`<path d="M430 0C470 90 640 130 600 250S360 400 470 ${PAGE_H}H730C640 430 860 380 800 240S640 90 610 0Z" fill="${light}" opacity="0.6"/>`);
      each(46, (x, y) => out.push(`<path d="M${n(x)} ${n(y)}q-3-9-7-12m7 12q0-10 1-15m-1 15q4-8 8-10" fill="none" stroke="${deep}" stroke-width="2.4" stroke-linecap="round"/>`));
      const petals = s.bits === 'flowers' ? ['#E9A9B0', '#FFF8EC', '#F2CB6B'] : ['#D99B5C', '#C6784F', '#E5C06A'];
      each(34, (x, y, i) => out.push(s.bits === 'flowers'
        ? `<g transform="translate(${n(x)} ${n(y)})" fill="${petals[i % 3]}"><circle cx="-4" r="4"/><circle cx="4" r="4"/><circle cy="-3.4" r="4"/><circle cy="3.4" r="4"/><circle r="2.6" fill="#C98F3E"/></g>`
        : `<ellipse cx="${n(x)}" cy="${n(y)}" rx="8" ry="3.8" fill="${petals[i % 3]}" transform="rotate(${Math.round(r() * 180)} ${n(x)} ${n(y)})"/>`));
    } else if (s.bits === 'ripples') {
      out.push(`<path d="M0 330C180 290 300 380 520 345S900 300 ${SPREAD_W} 350V${PAGE_H}H0Z" fill="${light}"/><path d="M0 330C180 290 300 380 520 345S900 300 ${SPREAD_W} 350" fill="none" stroke="#FFFFFF" stroke-width="13" stroke-linecap="round" opacity="0.8"/>`);
      for (let i = 0; i < 26; i++) { const x = r() * (SPREAD_W - 90), y = 20 + r() * 260; out.push(`<path d="M${n(x)} ${n(y)}q15-9 30 0t30 0" fill="none" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round" opacity="0.65"/>`); }
      for (let i = 0; i < 40; i++) out.push(`<circle cx="${n(r() * SPREAD_W)}" cy="${n(400 + r() * 130)}" r="${n(1.4 + r() * 2.4)}" fill="#D9BE8A"/>`);
    } else if (s.bits === 'snow') {
      for (let i = 0; i < 7; i++) { const x = r() * SPREAD_W, y = 80 + i * 66; out.push(`<path d="M${n(x - 260)} ${n(y)}q130-42 260 0t260 0" fill="none" stroke="${deep}" stroke-width="9" stroke-linecap="round" opacity="0.55"/>`); }
      each(50, (x, y) => out.push(`<circle cx="${n(x)}" cy="${n(y)}" r="${n(2 + r() * 3)}" fill="#FFFFFF"/>`));
    } else if (s.bits === 'stars') {
      each(44, (x, y) => { const k = (0.5 + r() * 0.7).toFixed(2); out.push(`<path transform="translate(${n(x)} ${n(y)}) scale(${k})" d="M0-9 2-2 9 0 2 2 0 9-2 2-9 0-2-2Z" fill="#FBE7B0"/>`); });
    }
    // The reader's edge stays bare paper, like the margin of a real book.
    out.push(`<rect y="${PAGE_H - 96}" width="${SPREAD_W}" height="96" fill="url(#${uid}m)"/>`);
    const glow = (id, c) => `<radialGradient id="${uid}${id}"><stop offset="0" stop-color="${c}"/><stop offset="0.6" stop-color="${c}" stop-opacity="0.6"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SPREAD_W} ${PAGE_H}" width="${SPREAD_W}" height="${PAGE_H}" aria-hidden="true"><defs>${glow('a', deep)}${glow('b', light)}<linearGradient id="${uid}m" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FBF4E4" stop-opacity="0"/><stop offset="0.75" stop-color="#FBF4E4" stop-opacity="0.9"/><stop offset="1" stop-color="#FBF4E4"/></linearGradient></defs>${out.join('')}</svg>`;
  }

  root.PopUpBook = {
    STORAGE, PICTURES, GROUPS, SCENES, COVERS, PAINTS, BRUSH, DRAW, SIZE, FLOOR, BACK_Z, PAGE_W, PAGE_H, SPREAD_W, MAX_BOOKS, MAX_PAGES, MAX_BITS, MAX_WORDS, MAX_TITLE,
    ART, has, get, pic, backHeight, newBook, newPage, normaliseBooks, normalisePage, normaliseBit, normaliseDrawing, sizeOf, clampSpot, findSpot, addBit, resize, cast, endPage, coverBit, renderGround,
  };
})(typeof window === 'undefined' ? globalThis : window);
