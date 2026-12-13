/* Amelia's Magical Bakery: the rules and the drawing.
   Pure data, rules and SVG strings with no DOM, so tests can load it in Node's vm.
   game.js (the screens) uses window.Bakery. Art frames come from art.js (window.BakeryArt). */
(function (root) {
  'use strict';
  const ART = Object.assign({ frames: {}, sizes: {}, tones: {}, geo: {}, cust: {} }, root.BakeryArt || {});
  const IMG = 'assets/';
  // Every painted picture is a WebP in assets/ (made by tools/art/bakery-art.py).
  const pic = name => `${IMG}${name}.webp`;

  /* ---------- save keys (never rename: Amelia's book lives here) ---------- */
  const STORAGE = { book: 'amb-book', album: 'amb-album', sound: 'amb-sound' };
  const MAX_ALBUM = 24;
  const LIMITS = { items: 60, sprinkles: 360, lines: 40, points: 160 };

  /* ---------- what you can bake ---------- */
  const TREATS = [
    { id: 'cupcake', name: 'Cupcake' },
    { id: 'cake', name: 'Cake' },
    { id: 'biscuit', name: 'Biscuit' },
    { id: 'doughnut', name: 'Doughnut' },
  ];
  // Biscuit cutters.
  const SHAPES = [
    { id: 'round', name: 'Round' },
    { id: 'heart', name: 'Heart' },
    { id: 'star', name: 'Star' },
    { id: 'flower', name: 'Flower' },
    { id: 'bunny', name: 'Bunny' },
  ];
  // The four things that go in every bowl, in any order.
  const BASICS = [
    { id: 'flour', name: 'Flour' },
    { id: 'sugar', name: 'Sugar' },
    { id: 'egg', name: 'Egg' },
    { id: 'milk', name: 'Milk' },
  ];
  // Flavours colour the batter and the baked sponge. map: gradient-map stops (dark to light) for the sponge.
  // img: the picture on the flavour shelf and in orders (shown sitting in a splash of its batter).
  const FLAVOURS = [
    { id: 'vanilla', name: 'Vanilla', batter: '#F5DFA0', map: null, img: 'flavour-vanilla' },
    { id: 'chocolate', name: 'Chocolate', batter: '#8B5A3C', map: ['#2E190E', '#6E4128', '#B98559', '#DDB48F'], img: 'deco-choc-piece' },
    { id: 'strawberry', name: 'Strawberry', batter: '#F6A4BC', map: ['#7E2F47', '#D9708F', '#F4A7BE', '#FFE0EA'], img: 'deco-strawberry' },
    { id: 'blueberry', name: 'Blueberry', batter: '#B4A2E6', map: ['#3F2F6E', '#8470C2', '#B8A6EA', '#E8E0FF'], img: 'deco-blueberries' },
    { id: 'lemon', name: 'Lemon', batter: '#FBE07A', map: ['#946414', '#DDB03A', '#F8DC72', '#FFF6C8'], img: 'deco-lemon-slice' },
    { id: 'mint', name: 'Mint', batter: '#A6DFC0', map: ['#245640', '#5FAF86', '#A8E0C2', '#E6FFF1'], img: 'deco-mint-leaf' },
  ];
  const MAX_FLAVOURS = 2;
  // Icing colours: gradient-map stops for the pale painted icing (shadow, mid, main, highlight).
  const ICINGS = [
    { id: 'white', name: 'Vanilla', c: '#FFF8EE', map: ['#CDBBAD', '#F3EAE0', '#FFFBF5', '#FFFFFF'] },
    { id: 'pink', name: 'Pink', c: '#F9A8C6', map: ['#B04A72', '#EE8CB0', '#FAB5CE', '#FFE6EF'] },
    { id: 'chocolate', name: 'Chocolate', c: '#7B4A33', map: ['#2A150C', '#5C3522', '#865438', '#C48F6E'] },
    { id: 'lemon', name: 'Lemon', c: '#FCE38A', map: ['#D39A1E', '#F6D150', '#FDE68E', '#FFFBE3'] },
    { id: 'mint', name: 'Mint', c: '#A8E6C9', map: ['#3E8C67', '#82CFA9', '#AEE8CC', '#EBFFF5'] },
    { id: 'lilac', name: 'Lilac', c: '#C9B3F2', map: ['#6A4FA8', '#A98FE0', '#CDB9F4', '#F3ECFF'] },
    { id: 'sky', name: 'Sky blue', c: '#A9D8F6', map: ['#3E7EAD', '#86BFE8', '#B0DCF7', '#EDF8FF'] },
    { id: 'peach', name: 'Peach', c: '#FFC7A1', map: ['#D9784C', '#F8AB84', '#FFCFB1', '#FFF3EA'] },
    { id: 'rainbow', name: 'Rainbow', c: '#F9A8C6', map: ['#B04A72', '#EE8CB0', '#FAB5CE', '#FFE6EF'], magic: true },
  ];
  // Magic ingredients: one per bake. Each has an oven moment, a look on the treat and a reaction.
  const MAGIC = [
    { id: 'rainbow', name: 'Rainbow dust', c: '#F59BC6', glow: '#FFD1E6' },
    { id: 'stars', name: 'Star sugar', c: '#FFCF4D', glow: '#FFF1B8' },
    { id: 'bubbles', name: 'Bubble berry', c: '#7CC8F0', glow: '#D6F1FF' },
    { id: 'cloud', name: 'Cloud cream', c: '#C9DDF7', glow: '#FFFFFF' },
    { id: 'giggle', name: 'Giggle drops', c: '#FF8FC6', glow: '#FFD6EC' },
    { id: 'moon', name: 'Moon milk', c: '#A9A3F5', glow: '#E3E0FF' },
    { id: 'flower', name: 'Flower honey', c: '#FFB547', glow: '#FFE7B3' },
    { id: 'dragon', name: 'Dragon pepper', c: '#FF7A59', glow: '#FFD2C4' },
  ];
  const SPRINKLES = [
    { id: 'strands', name: 'Rainbow strands', colours: ['#FF7BA9', '#FFD45C', '#7CC8F0', '#8EDB9E', '#B79CF0', '#FF9F68'] },
    { id: 'pearls', name: 'Sugar pearls', colours: ['#FFFFFF', '#FFD1E2', '#D9ECFF', '#E7DCFF', '#FFF1C2'] },
    { id: 'stars', name: 'Star sprinkles', colours: ['#FFD045', '#FFE89A', '#FFB43B'] },
    { id: 'hearts', name: 'Heart sprinkles', colours: ['#FF6E9C', '#FFA9C6', '#E2366F'] },
    { id: 'glitter', name: 'Sparkle sugar', colours: ['#FFFFFF', '#FFF6D6', '#E9F6FF'] },
  ];
  // Decorations. cat: fruit (fruit and sweets), top (toppers), face (drawn in icing and candy).
  // w: width in treat-frame units. at: where a tap puts it (top = on top of the treat, face spots, or anywhere).
  // layer: back (behind the treat), on (on the surface), top (stands up from the top).
  const ITEMS = [
    { id: 'strawberry', cat: 'fruit', name: 'Strawberry', w: 74 },
    { id: 'cherry', cat: 'fruit', name: 'Cherry', w: 64, at: 'top' },
    { id: 'blueberries', cat: 'fruit', name: 'Blueberries', w: 70 },
    { id: 'raspberry', cat: 'fruit', name: 'Raspberry', w: 52 },
    { id: 'lemon-slice', cat: 'fruit', name: 'Lemon slice', w: 72 },
    { id: 'kiwi-slice', cat: 'fruit', name: 'Kiwi slice', w: 70 },
    { id: 'mint-leaf', cat: 'fruit', name: 'Mint leaf', w: 60 },
    { id: 'choc-piece', cat: 'fruit', name: 'Chocolate', w: 66 },
    { id: 'marshmallow', cat: 'fruit', name: 'Marshmallow', w: 58 },
    { id: 'gummy-bear', cat: 'fruit', name: 'Jelly bear', w: 52 },
    { id: 'candy-heart', cat: 'fruit', name: 'Sweetheart', w: 54 },
    { id: 'macaron', cat: 'fruit', name: 'Macaron', w: 76 },
    { id: 'candle', cat: 'top', name: 'Candle', w: 24, at: 'top', layer: 'top', flame: true },
    { id: 'crown', cat: 'top', name: 'Crown', w: 140, at: 'top', layer: 'top' },
    { id: 'horn', cat: 'top', name: 'Unicorn horn', w: 84, at: 'top', layer: 'top' },
    { id: 'cat-ears', cat: 'top', name: 'Kitten ears', w: 250, at: 'ears', layer: 'top' },
    { id: 'bunny-ears', cat: 'top', name: 'Bunny ears', w: 210, at: 'ears', layer: 'top' },
    { id: 'bear-ears', cat: 'top', name: 'Bear ears', w: 270, at: 'ears', layer: 'top' },
    { id: 'star', cat: 'top', name: 'Star', w: 96, at: 'top', layer: 'top' },
    { id: 'moon', cat: 'top', name: 'Moon', w: 92, at: 'top', layer: 'top' },
    { id: 'heart', cat: 'top', name: 'Heart', w: 90, at: 'top', layer: 'top' },
    { id: 'flower', cat: 'top', name: 'Flower', w: 84 },
    { id: 'butterfly', cat: 'top', name: 'Butterfly', w: 100 },
    { id: 'rainbow', cat: 'top', name: 'Rainbow', w: 170, at: 'top', layer: 'top' },
    { id: 'wings', cat: 'top', name: 'Fairy wings', w: 420, at: 'wings', layer: 'back' },
    { id: 'eye-googly', cat: 'face', name: 'Googly eye', w: 54, at: 'eye', svg: true },
    { id: 'eye-shiny', cat: 'face', name: 'Shiny eye', w: 44, at: 'eye', svg: true },
    { id: 'eye-happy', cat: 'face', name: 'Happy eye', w: 50, at: 'eye', svg: true },
    { id: 'eye-sleepy', cat: 'face', name: 'Sleepy eye', w: 50, at: 'eye', svg: true },
    { id: 'mouth-smile', cat: 'face', name: 'Smile', w: 84, at: 'mouth', svg: true },
    { id: 'mouth-grin', cat: 'face', name: 'Big grin', w: 80, at: 'mouth', svg: true },
    { id: 'mouth-tongue', cat: 'face', name: 'Silly tongue', w: 76, at: 'mouth', svg: true },
    { id: 'mouth-cat', cat: 'face', name: 'Kitty mouth', w: 70, at: 'mouth', svg: true },
    { id: 'cheek', cat: 'face', name: 'Rosy cheek', w: 52, at: 'cheek', svg: true },
    { id: 'nose', cat: 'face', name: 'Button nose', w: 36, at: 'nose', svg: true },
  ];
  const FRUITS = ITEMS.filter(i => i.cat === 'fruit' && !['choc-piece', 'marshmallow', 'gummy-bear', 'candy-heart', 'macaron'].includes(i.id)).map(i => i.id);
  // Things customers ask for, drawn as pictures in their order bubble.
  const ORDER_ITEMS = ['strawberry', 'cherry', 'blueberries', 'raspberry', 'lemon-slice', 'choc-piece', 'marshmallow', 'gummy-bear',
    'candy-heart', 'macaron', 'candle', 'crown', 'horn', 'cat-ears', 'bunny-ears', 'star', 'moon', 'heart', 'flower', 'butterfly', 'rainbow'];

  /* ---------- customers ---------- */
  // voice: base note for their happy tune; likes: favourite icing colours (orders lean towards them).
  const CUSTOMERS = [
    { id: 'bunny', name: 'Rosie', animal: 'Bunny', voice: 784, likes: ['pink', 'white', 'lilac'], items: ['strawberry', 'flower', 'bunny-ears'] },
    { id: 'kitten', name: 'Mimi', animal: 'Kitten', voice: 698, likes: ['lilac', 'pink', 'sky'], items: ['cat-ears', 'heart', 'gummy-bear'] },
    { id: 'puppy', name: 'Biscuit', animal: 'Puppy', voice: 587, likes: ['chocolate', 'peach', 'sky'], items: ['choc-piece', 'star', 'marshmallow'] },
    { id: 'bear', name: 'Bramble', animal: 'Bear cub', voice: 440, likes: ['chocolate', 'lemon', 'white'], items: ['blueberries', 'raspberry', 'candle'] },
    { id: 'fox', name: 'Fern', animal: 'Fox cub', voice: 659, likes: ['peach', 'lemon', 'mint'], items: ['lemon-slice', 'cherry', 'butterfly'] },
    { id: 'panda', name: 'Bao', animal: 'Panda', voice: 523, likes: ['mint', 'white', 'chocolate'], items: ['macaron', 'candy-heart', 'moon'] },
    { id: 'unicorn', name: 'Twinkle', animal: 'Unicorn', voice: 880, likes: ['rainbow', 'lilac', 'pink'], items: ['horn', 'rainbow', 'star'] },
    { id: 'dragon', name: 'Ember', animal: 'Dragon', voice: 392, likes: ['mint', 'peach', 'sky'], items: ['crown', 'heart', 'cherry'] },
  ];
  const MOODS = ['wait', 'wow', 'eat', 'happy'];

  /* ---------- secret recipes for the book ---------- */
  // need: type, shape, icing, flavour, magic, items (all of them), face (any face part), fruits (how many different fruits).
  const RECIPES = [
    { id: 'unicorn-cupcake', name: 'Unicorn Cupcake', need: { type: 'cupcake', items: ['horn'] } },
    { id: 'kitty-cupcake', name: 'Kitty Cupcake', need: { type: 'cupcake', items: ['cat-ears'], face: true } },
    { id: 'moon-cupcake', name: 'Moonlight Cupcake', need: { type: 'cupcake', magic: 'moon', items: ['moon'] } },
    { id: 'bear-cupcake', name: 'Chocolate Bear Cupcake', need: { type: 'cupcake', flavour: 'chocolate', items: ['bear-ears'] } },
    { id: 'birthday-cake', name: 'Birthday Cake', need: { type: 'cake', items: ['candle'] } },
    { id: 'rainbow-cake', name: 'Rainbow Cake', need: { type: 'cake', magic: 'rainbow' } },
    { id: 'cloud-cake', name: 'Cloud Cake', need: { type: 'cake', magic: 'cloud', icing: 'white' } },
    { id: 'garden-cake', name: 'Flower Garden Cake', need: { type: 'cake', magic: 'flower', items: ['flower'] } },
    { id: 'heart-biscuit', name: 'Love Heart Biscuit', need: { type: 'biscuit', shape: 'heart', icing: 'pink' } },
    { id: 'starry-biscuit', name: 'Starry Biscuit', need: { type: 'biscuit', shape: 'star', magic: 'stars' } },
    { id: 'giggle-biscuit', name: 'Giggle Biscuit', need: { type: 'biscuit', magic: 'giggle', face: true } },
    { id: 'fruity-biscuit', name: 'Fruity Biscuit', need: { type: 'biscuit', fruits: 3 } },
    { id: 'bunny-doughnut', name: 'Bunny Doughnut', need: { type: 'doughnut', items: ['bunny-ears'], face: true } },
    { id: 'bubble-doughnut', name: 'Bubble Doughnut', need: { type: 'doughnut', magic: 'bubbles' } },
    { id: 'dragon-doughnut', name: 'Dragon Doughnut', need: { type: 'doughnut', magic: 'dragon' } },
    { id: 'royal-doughnut', name: 'Royal Doughnut', need: { type: 'doughnut', items: ['crown'] } },
  ];

  /* ---------- little helpers ---------- */
  const byId = (list, id) => list.find(x => x.id === id);
  const has = (list, id) => list.some(x => x.id === id);
  const num = (v, lo, hi, d) => (typeof v === 'number' && isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
  const int = (v, lo, hi, d) => Math.round(num(v, lo, hi, d));
  const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
  function seeded(seed) {
    let s = (Math.abs(Math.floor(seed)) % 2147483646) + 1;
    return () => (s = (s * 16807) % 2147483647) / 2147483647;
  }
  const pick = (rnd, list) => list[Math.floor(rnd() * list.length) % list.length];
  function hexRgb(hex) {
    const n = parseInt(String(hex).replace('#', ''), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  const rgbHex = rgb => '#' + rgb.map(v => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('').toUpperCase();
  function mix(a, b, t) {
    const x = hexRgb(a), y = hexRgb(b);
    return rgbHex(x.map((v, i) => v + (y[i] - v) * t));
  }
  function average(colours) {
    if (!colours.length) return null;
    const sum = colours.map(hexRgb).reduce((s, c) => s.map((v, i) => v + c[i]), [0, 0, 0]);
    return rgbHex(sum.map(v => v / colours.length));
  }
  const esc = s => String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

  /* ---------- the treat being made ---------- */
  function newTreat(type) {
    return {
      type: has(TREATS, type) ? type : 'cupcake', shape: 'round', flavours: [], magic: null, icing: null,
      lines: [], sprinkles: [], items: [],
    };
  }
  // Repairs anything (old saves, broken data) into a treat that draws safely.
  function normaliseTreat(raw) {
    const t = newTreat(isObj(raw) ? raw.type : null);
    if (!isObj(raw)) return t;
    if (t.type === 'biscuit' && has(SHAPES, raw.shape)) t.shape = raw.shape;
    if (Array.isArray(raw.flavours)) {
      for (const f of raw.flavours) if (has(FLAVOURS, f) && !t.flavours.includes(f) && t.flavours.length < MAX_FLAVOURS) t.flavours.push(f);
    }
    if (has(MAGIC, raw.magic)) t.magic = raw.magic;
    if (has(ICINGS, raw.icing)) t.icing = raw.icing;
    if (Array.isArray(raw.lines)) {
      for (const l of raw.lines.slice(-LIMITS.lines)) {
        if (!isObj(l) || !has(ICINGS, l.c) || !Array.isArray(l.p)) continue;
        const p = [];
        for (let i = 0; i + 1 < l.p.length && p.length < LIMITS.points * 2; i += 2) p.push(int(l.p[i], -50, 550, 250), int(l.p[i + 1], -50, 550, 250));
        if (p.length >= 2) t.lines.push({ c: l.c, w: int(l.w, 6, 30, 14), p });
      }
    }
    if (Array.isArray(raw.sprinkles)) {
      for (const s of raw.sprinkles.slice(-LIMITS.sprinkles)) {
        if (!Array.isArray(s) || !has(SPRINKLES, s[0])) continue;
        const kind = byId(SPRINKLES, s[0]);
        t.sprinkles.push([s[0], int(s[1], -50, 550, 250), int(s[2], -50, 550, 250), int(s[3], 0, 359, 0), int(s[4], 0, kind.colours.length - 1, 0)]);
      }
    }
    if (Array.isArray(raw.items)) {
      for (const it of raw.items.slice(-LIMITS.items)) {
        if (!isObj(it) || !has(ITEMS, it.id)) continue;
        t.items.push({ id: it.id, x: int(it.x, -50, 550, 250), y: int(it.y, -50, 550, 250), r: int(it.r, -180, 180, 0), s: num(it.s, 0.5, 2, 1) });
      }
    }
    return t;
  }
  const cloneTreat = t => normaliseTreat(JSON.parse(JSON.stringify(t)));
  function batterColour(flavours) {
    const list = (flavours || []).map(f => byId(FLAVOURS, f)).filter(Boolean);
    return average(list.map(f => f.batter)) || '#F7EBC8';
  }
  // Gradient map stops for the baked sponge (null = the painted vanilla colour).
  function spongeMap(flavours) {
    const maps = (flavours || []).map(f => byId(FLAVOURS, f)).filter(f => f && f.map);
    const plain = (flavours || []).some(f => f === 'vanilla');
    if (!maps.length) return null;
    const stops = maps[0].map.map((_, i) => average(maps.map(m => m.map[i])));
    // Vanilla mixed with a flavour softens it towards golden.
    return plain ? stops.map((c, i) => mix(c, ['#5A3A1C', '#C49250', '#EFCB8A', '#FFF2D6'][i], 0.35)) : stops;
  }
  function icingMap(id) {
    const ic = byId(ICINGS, id);
    return ic ? ic.map : null;
  }
  function isFace(id) {
    const it = byId(ITEMS, id);
    return !!it && it.cat === 'face';
  }

  /* ---------- orders ---------- */
  // How many things a customer asks for grows slowly with the orders already served (never more than 4).
  function orderSize(served) {
    if (served < 3) return 1;
    if (served < 7) return 2;
    return served % 3 === 0 ? 3 : 2;
  }
  function makeOrder(rnd, served, lastCustomer) {
    rnd = rnd || Math.random;
    served = int(served, 0, 1e6, 0);
    let cust = pick(rnd, CUSTOMERS);
    if (cust.id === lastCustomer) cust = CUSTOMERS[(CUSTOMERS.indexOf(cust) + 1 + Math.floor(rnd() * (CUSTOMERS.length - 1))) % CUSTOMERS.length];
    const order = { cust: cust.id, type: pick(rnd, TREATS).id };
    if (order.type === 'biscuit' && served >= 2 && rnd() < 0.6) order.shape = pick(rnd, SHAPES.filter(s => s.id !== 'round')).id;
    const kinds = ['icing', 'item', 'flavour', 'magic'];
    const wanted = new Set(['icing']);
    const size = orderSize(served);
    while (wanted.size < size) {
      const k = kinds[1 + Math.floor(rnd() * 3)];
      if (k === 'magic' && served < 5) continue;
      if (k === 'flavour' && served < 3) continue;
      wanted.add(k);
      if (wanted.size >= kinds.length) break;
    }
    const likes = cust.likes.concat(ICINGS.filter(i => !i.magic).map(i => i.id));
    if (wanted.has('icing')) order.icing = rnd() < 0.7 ? pick(rnd, cust.likes) : pick(rnd, likes);
    if (wanted.has('item')) order.item = rnd() < 0.5 ? pick(rnd, cust.items) : pick(rnd, ORDER_ITEMS);
    if (wanted.has('flavour')) order.flavour = pick(rnd, FLAVOURS.filter(f => f.id !== 'vanilla')).id;
    if (wanted.has('magic')) order.magic = pick(rnd, MAGIC).id;
    return order;
  }
  function normaliseOrder(raw) {
    if (!isObj(raw) || !has(CUSTOMERS, raw.cust) || !has(TREATS, raw.type)) return null;
    const o = { cust: raw.cust, type: raw.type };
    if (raw.type === 'biscuit' && has(SHAPES, raw.shape)) o.shape = raw.shape;
    if (has(ICINGS, raw.icing)) o.icing = raw.icing;
    if (ORDER_ITEMS.includes(raw.item)) o.item = raw.item;
    if (has(FLAVOURS, raw.flavour)) o.flavour = raw.flavour;
    if (has(MAGIC, raw.magic)) o.magic = raw.magic;
    return o;
  }
  // The parts of an order, in the order the bubble shows them.
  function orderParts(order) {
    const o = normaliseOrder(order);
    if (!o) return [];
    const parts = [{ kind: 'type', id: o.type, shape: o.shape || null }];
    if (o.flavour) parts.push({ kind: 'flavour', id: o.flavour });
    if (o.icing) parts.push({ kind: 'icing', id: o.icing });
    if (o.item) parts.push({ kind: 'item', id: o.item });
    if (o.magic) parts.push({ kind: 'magic', id: o.magic });
    return parts;
  }
  // There is no wrong answer: every treat is loved. mood is love (everything asked for),
  // happy (some of it) or surprise (something different, which they are delighted by anyway).
  function matchOrder(order, treat) {
    const t = normaliseTreat(treat);
    const checks = orderParts(order).map(p => {
      let ok = false;
      if (p.kind === 'type') ok = t.type === p.id && (!p.shape || t.shape === p.shape);
      else if (p.kind === 'flavour') ok = t.flavours.includes(p.id);
      else if (p.kind === 'icing') ok = t.icing === p.id;
      else if (p.kind === 'item') ok = t.items.some(i => i.id === p.id);
      else if (p.kind === 'magic') ok = t.magic === p.id;
      return Object.assign({}, p, { ok });
    });
    const got = checks.filter(c => c.ok).length;
    const mood = !checks.length ? 'happy' : got === checks.length ? 'love' : got ? 'happy' : 'surprise';
    return { checks, got, total: checks.length, mood };
  }

  /* ---------- secret recipes ---------- */
  function meets(need, t) {
    if (need.type && t.type !== need.type) return false;
    if (need.shape && t.shape !== need.shape) return false;
    if (need.icing && t.icing !== need.icing) return false;
    if (need.flavour && !t.flavours.includes(need.flavour)) return false;
    if (need.magic && t.magic !== need.magic) return false;
    if (need.items && !need.items.every(id => t.items.some(i => i.id === id))) return false;
    if (need.face && !t.items.some(i => isFace(i.id))) return false;
    if (need.fruits && new Set(t.items.filter(i => FRUITS.includes(i.id)).map(i => i.id)).size < need.fruits) return false;
    return true;
  }
  function findRecipes(treat) {
    const t = normaliseTreat(treat);
    return RECIPES.filter(r => meets(r.need, t)).map(r => r.id);
  }
  // Picture hints for an undiscovered recipe: what to put in, as pictures (no reading needed).
  function recipeHints(id) {
    const r = byId(RECIPES, id);
    if (!r) return [];
    const n = r.need, out = [{ kind: 'type', id: n.type, shape: n.shape || null }];
    if (n.flavour) out.push({ kind: 'flavour', id: n.flavour });
    if (n.icing) out.push({ kind: 'icing', id: n.icing });
    if (n.magic) out.push({ kind: 'magic', id: n.magic });
    for (const it of n.items || []) out.push({ kind: 'item', id: it });
    if (n.face) out.push({ kind: 'item', id: 'eye-googly' });
    if (n.fruits) FRUITS.slice(0, n.fruits).forEach(f => out.push({ kind: 'item', id: f }));
    return out;
  }
  // A treat that makes the recipe (used for the book's silhouettes and the tests).
  function exampleFor(id) {
    const r = byId(RECIPES, id);
    if (!r) return null;
    const n = r.need, t = newTreat(n.type);
    if (n.shape) t.shape = n.shape;
    if (n.flavour) t.flavours = [n.flavour];
    t.icing = n.icing || (n.type === 'biscuit' ? 'white' : 'pink');
    if (n.magic) t.magic = n.magic;
    for (const itemId of n.items || []) t.items.push(placeItem(t, itemId));
    if (n.face) {
      t.items.push(placeItem(t, 'eye-shiny'));
      t.items.push(placeItem(t, 'eye-shiny'));
      t.items.push(placeItem(t, 'mouth-smile'));
    }
    if (n.fruits) FRUITS.slice(0, n.fruits).forEach(f => t.items.push(placeItem(t, f)));
    return normaliseTreat(t);
  }

  /* ---------- where things go on each treat (treat frame is 500 x 500) ---------- */
  // surface: ellipse (cx, cy, rx, ry) where sprinkles and fruit land; top: the highest point of the treat
  // (toppers stand here); face: eye line, mouth line and spacing. Frosted cupcakes are taller.
  const GEO = {
    cupcake: { surface: [250, 262, 118, 62], top: [250, 205], face: { eyes: 268, mouth: 322, gap: 52 }, ears: 215, wings: [250, 280] },
    cupcakeIced: { surface: [250, 236, 126, 82], top: [250, 128], face: { eyes: 228, mouth: 290, gap: 54 }, ears: 150, wings: [250, 260] },
    cake: { surface: [250, 236, 176, 62], top: [250, 214], face: { eyes: 306, mouth: 368, gap: 66 }, ears: 214, wings: [250, 280] },
    biscuit: { surface: [250, 262, 132, 126], top: [250, 168], face: { eyes: 236, mouth: 300, gap: 60 }, ears: 150, wings: [250, 262] },
    doughnut: { surface: [250, 258, 150, 128], top: [250, 160], face: { eyes: 192, mouth: 340, gap: 62 }, ears: 150, wings: [250, 258], hole: [250, 258, 50, 42] },
  };
  // The doughnut's hole is measured from its painting by the art tool.
  if (Array.isArray(ART.geo['doughnut-hole'])) GEO.doughnut.hole = ART.geo['doughnut-hole'];
  function geoFor(t) {
    if (t.type === 'cupcake' && t.icing && ART.frames['treat-cupcake-iced']) return GEO.cupcakeIced;
    return GEO[t.type] || GEO.cupcake;
  }
  function inSurface(t, x, y, pad) {
    const g = geoFor(t), [cx, cy, rx, ry] = g.surface, p = pad || 0;
    const dx = (x - cx) / (rx + p), dy = (y - cy) / (ry + p);
    if (dx * dx + dy * dy > 1) return false;
    if (g.hole) {
      const [hx, hy, hrx, hry] = g.hole, ex = (x - hx) / hrx, ey = (y - hy) / hry;
      if (ex * ex + ey * ey < 1) return false;
    }
    return true;
  }
  function randomSpot(t, rnd) {
    const g = geoFor(t), [cx, cy, rx, ry] = g.surface;
    for (let i = 0; i < 40; i++) {
      const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * 0.92;
      const x = cx + Math.cos(a) * rx * d, y = cy + Math.sin(a) * ry * d;
      if (inSurface(t, x, y)) return [Math.round(x), Math.round(y)];
    }
    return [cx, Math.round(cy - ry * 0.6)];
  }
  // Where a tapped decoration lands: faces build themselves (left eye, right eye, mouth...),
  // toppers stand on top, everything else finds the emptiest spot on the surface.
  function placeItem(t, id, rnd) {
    rnd = rnd || seeded(t.items.length * 7919 + id.length * 31 + 17);
    const it = byId(ITEMS, id);
    const g = geoFor(t), f = g.face, count = k => t.items.filter(i => (byId(ITEMS, i.id) || {}).at === k).length;
    let x, y;
    if (!it) return { id, x: 250, y: 250, r: 0, s: 1 };
    if (it.at === 'eye') {
      const n = count('eye');
      x = 250 + (n % 2 === 0 ? -f.gap : f.gap) * (n < 2 ? 1 : 0.4); y = f.eyes - (n >= 2 ? 40 : 0);
    } else if (it.at === 'mouth') { x = 250; y = f.mouth + count('mouth') * 18; }
    else if (it.at === 'cheek') { const n = count('cheek'); x = 250 + (n % 2 === 0 ? -1 : 1) * (f.gap + 34); y = f.mouth - 22; }
    else if (it.at === 'nose') { x = 250; y = Math.round((f.eyes + f.mouth) / 2); }
    else if (it.at === 'ears') { x = 250; y = g.ears; }
    else if (it.at === 'wings') { [x, y] = g.wings; }
    else if (it.at === 'top') {
      const n = t.items.filter(i => { const d = byId(ITEMS, i.id); return d && d.at === 'top'; }).length;
      const spread = [0, -46, 46, -88, 88, -24, 24][n % 7];
      x = g.top[0] + spread; y = g.top[1] + Math.abs(spread) * 0.35;
    } else {
      let best = null, bestD = -1;
      for (let i = 0; i < 24; i++) {
        const [px, py] = randomSpot(t, rnd);
        const d = t.items.reduce((m, o) => Math.min(m, Math.hypot(o.x - px, o.y - py)), 999);
        if (d > bestD) { bestD = d; best = [px, py]; }
      }
      [x, y] = best;
    }
    const tilt = it.cat === 'fruit' ? Math.round((rnd() - 0.5) * 40) : 0;
    return { id, x: Math.round(x), y: Math.round(y), r: tilt, s: 1 };
  }
  function scatterSprinkles(t, kindId, n, rnd, around) {
    const kind = byId(SPRINKLES, kindId) || SPRINKLES[0];
    const out = [];
    for (let i = 0; i < n * 3 && out.length < n; i++) {
      let x, y;
      if (around) { const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * 46; x = around[0] + Math.cos(a) * d; y = around[1] + Math.sin(a) * d * 0.8; }
      else [x, y] = randomSpot(t, rnd);
      if (!inSurface(t, x, y, 8)) continue;
      out.push([kind.id, Math.round(x), Math.round(y), Math.floor(rnd() * 360), Math.floor(rnd() * kind.colours.length)]);
    }
    return out;
  }

  /* ---------- the book and the album (saved) ---------- */
  function newBook() { return { served: {}, magic: {}, recipes: {}, bakes: 0, orders: 0 }; }
  function normaliseBook(raw) {
    const b = newBook();
    if (!isObj(raw)) return b;
    if (isObj(raw.served)) for (const c of CUSTOMERS) if (raw.served[c.id] > 0) b.served[c.id] = int(raw.served[c.id], 0, 1e6, 0);
    if (isObj(raw.magic)) for (const m of MAGIC) if (raw.magic[m.id]) b.magic[m.id] = true;
    if (isObj(raw.recipes)) {
      for (const r of RECIPES) {
        const e = raw.recipes[r.id];
        if (!isObj(e)) continue;
        const t = normaliseTreat(e.t);
        b.recipes[r.id] = { at: int(e.at, 0, 9e15, 0), t: meets(r.need, t) ? t : exampleFor(r.id) };
      }
    }
    b.bakes = int(raw.bakes, 0, 1e6, 0);
    b.orders = int(raw.orders, 0, 1e6, 0);
    return b;
  }
  function normaliseAlbum(raw) {
    if (!Array.isArray(raw)) return [];
    return raw.filter(isObj).map(p => ({ t: normaliseTreat(p.t), c: has(CUSTOMERS, p.c) ? p.c : null, at: int(p.at, 0, 9e15, 0) }))
      .slice(-MAX_ALBUM);
  }
  // A finished bake: returns the new book and the recipes found for the first time.
  function recordBake(book, treat, at) {
    const b = normaliseBook(book), t = normaliseTreat(treat), fresh = [];
    b.bakes += 1;
    if (t.magic) b.magic[t.magic] = true;
    for (const id of findRecipes(t)) if (!b.recipes[id]) { b.recipes[id] = { at: at || 0, t }; fresh.push(id); }
    return { book: b, fresh };
  }
  function recordServe(book, custId, isOrder) {
    const b = normaliseBook(book);
    if (has(CUSTOMERS, custId)) b.served[custId] = (b.served[custId] || 0) + 1;
    if (isOrder) b.orders += 1;
    return b;
  }
  function addToAlbum(album, treat, custId, at) {
    return normaliseAlbum(normaliseAlbum(album).concat([{ t: treat, c: custId || null, at: at || 0 }]));
  }

  /* ---------- drawing ---------- */
  let seq = 0;
  const r1 = v => Math.round(v * 10) / 10;
  const r3 = v => Math.round(v * 1000) / 1000;
  const INK = '#4A2E25';
  const frame = name => ART.frames[name] || null;
  function imgTag(name, extra) {
    const f = frame(name);
    if (!f) return '';
    return `<image href="${pic(name)}" x="${f[0]}" y="${f[1]}" width="${f[2]}" height="${f[3]}"${extra || ''}/>`;
  }
  // Gradient map: brightness -> colours. The painting's own brightness range (tones, measured by the art
  // tool) is stretched over the stops, and the darkest ink lines get a deeper shade of the first stop.
  function mapTable(stops, range) {
    const lo = range ? range[0] : 0, hi = range ? range[1] : 1;
    const ink = mix(stops[0], INK, 0.5), n = 17, out = [[], [], []];
    for (let i = 0; i < n; i++) {
      const L = i / (n - 1);
      let c;
      if (L <= lo) c = mix(ink, stops[0], lo > 0 ? L / lo : 1);
      else {
        const t = Math.min(1, (L - lo) / Math.max(0.001, hi - lo)) * (stops.length - 1);
        const k = Math.min(stops.length - 2, Math.floor(t));
        c = mix(stops[k], stops[k + 1], t - k);
      }
      hexRgb(c).forEach((v, j) => out[j].push(r3(v / 255)));
    }
    return out.map(a => a.join(' '));
  }
  const GREY = '<feColorMatrix type="matrix" values="0.3 0.59 0.11 0 0 0.3 0.59 0.11 0 0 0.3 0.59 0.11 0 0 0 0 0 1 0"/>';
  function mapFilter(id, stops, range) {
    const [r, g, b] = mapTable(stops, range);
    return `<filter id="${id}" color-interpolation-filters="sRGB">${GREY}` +
      `<feComponentTransfer><feFuncR type="table" tableValues="${r}"/><feFuncG type="table" tableValues="${g}"/>` +
      `<feFuncB type="table" tableValues="${b}"/></feComponentTransfer></filter>`;
  }
  // Flat colour silhouette (book shadows, the white mask under rainbow icing).
  function floodFilter(id, colour, opacity) {
    return `<filter id="${id}" color-interpolation-filters="sRGB"><feFlood flood-color="${colour}" flood-opacity="${opacity == null ? 1 : opacity}"/>` +
      '<feComposite in2="SourceAlpha" operator="in"/></filter>';
  }
  // Royal-icing glaze for biscuits: the biscuit's own shape in flat colour, with a soft rim of shade and shine.
  function glazeFilter(id, colour) {
    const shade = mix(colour, '#6A3A48', 0.32), shine = mix(colour, '#FFFFFF', 0.7);
    return `<filter id="${id}" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB">` +
      `<feFlood flood-color="${colour}"/><feComposite in2="SourceAlpha" operator="in" result="base"/>` +
      '<feGaussianBlur in="SourceAlpha" stdDeviation="5" result="soft"/>' +
      '<feOffset in="soft" dx="-5" dy="-6" result="up"/><feComposite in="SourceAlpha" in2="up" operator="out" result="low"/>' +
      `<feFlood flood-color="${shade}" flood-opacity="0.6"/><feComposite in2="low" operator="in" result="dim"/>` +
      '<feOffset in="soft" dx="4" dy="5" result="down"/><feComposite in="SourceAlpha" in2="down" operator="out" result="high"/>' +
      `<feFlood flood-color="${shine}" flood-opacity="0.85"/><feComposite in2="high" operator="in" result="lit"/>` +
      '<feMerge><feMergeNode in="base"/><feMergeNode in="dim"/><feMergeNode in="lit"/></feMerge></filter>';
  }
  // Rainbow icing: pastel colour bands laid over pale icing (multiply keeps its shading); they drift slowly.
  const RAINBOW = ['#FF9DBB', '#FFBE95', '#FFE58A', '#A6E8BA', '#97D5F7', '#C9B0F7', '#FF9DBB'];
  const PALE = ['#C9B7C2', '#EFE6EC', '#FFFAFC', '#FFFFFF'];
  function rainbowWash(id, maskShape, still, defs) {
    defs.push(floodFilter(`${id}-wh`, '#FFFFFF'));
    defs.push(`<mask id="${id}-rm" maskUnits="userSpaceOnUse" x="-100" y="-100" width="700" height="700">${maskShape}</mask>`);
    const drift = still ? '' : '<animateTransform attributeName="gradientTransform" type="translate" from="0 0" to="0.5 0.25" dur="8s" repeatCount="indefinite"/>';
    defs.push(`<linearGradient id="${id}-rg" x1="0" y1="0" x2="0.5" y2="0.25" spreadMethod="repeat">` +
      RAINBOW.map((c, i) => `<stop offset="${r3(i / (RAINBOW.length - 1))}" stop-color="${c}"/>`).join('') + `${drift}</linearGradient>`);
    return `<rect x="-100" y="-100" width="700" height="700" fill="url(#${id}-rg)" mask="url(#${id}-rm)" style="mix-blend-mode:multiply"/>`;
  }
  // One painted icing layer in the chosen colour.
  function icingLayer(name, ic, id, still, defs) {
    const range = ART.tones[name];
    defs.push(mapFilter(`${id}-ic`, ic.id === 'rainbow' ? PALE : ic.map, range));
    const layer = imgTag(name, ` filter="url(#${id}-ic)"`);
    if (!layer || ic.id !== 'rainbow') return layer;
    return layer + rainbowWash(id, imgTag(name, ` filter="url(#${id}-wh)"`), still, defs);
  }
  function glaze(base, ic, id, still, defs) {
    const f = frame(base);
    if (!f) return '';
    const cx = r1(f[0] + f[2] / 2), cy = r1(f[1] + f[3] / 2);
    const wrap = inner => `<g transform="translate(${cx} ${cy}) scale(0.86) translate(${-cx} ${-cy})">${inner}</g>`;
    defs.push(glazeFilter(`${id}-gl`, ic.id === 'rainbow' ? '#FFF6FA' : ic.c));
    const layer = wrap(imgTag(base, ` filter="url(#${id}-gl)"`));
    if (ic.id !== 'rainbow') return layer;
    return layer + rainbowWash(id, wrap(imgTag(base, ` filter="url(#${id}-wh)"`)), still, defs);
  }

  /* Face parts are drawn like icing and candy eyes. Each is centred on 0,0 at width w. */
  function drawFace(id, w) {
    const k = w / 50;
    const s = v => r1(v * k);
    switch (id) {
      case 'eye-googly': return `<circle r="${s(25)}" fill="#FFFFFF" stroke="${INK}" stroke-width="${s(2.4)}"/>` +
        `<circle class="googly" cx="${s(4)}" cy="${s(6)}" r="${s(12)}" fill="#1E1A22"/><circle cx="${s(-6)}" cy="${s(-8)}" r="${s(4.5)}" fill="#FFFFFF" opacity="0.9"/>`;
      case 'eye-shiny': return `<ellipse rx="${s(19)}" ry="${s(24)}" fill="#2B1D24"/><circle cx="${s(-6)}" cy="${s(-9)}" r="${s(7)}" fill="#FFFFFF"/>` +
        `<circle cx="${s(7)}" cy="${s(8)}" r="${s(3.4)}" fill="#FFFFFF" opacity="0.85"/>`;
      case 'eye-happy': return `<path d="M${s(-20)} ${s(8)} Q0 ${s(-22)} ${s(20)} ${s(8)}" fill="none" stroke="${INK}" stroke-width="${s(7)}" stroke-linecap="round"/>`;
      case 'eye-sleepy': return `<path d="M${s(-20)} ${s(-4)} Q0 ${s(16)} ${s(20)} ${s(-4)}" fill="none" stroke="${INK}" stroke-width="${s(7)}" stroke-linecap="round"/>` +
        `<path d="M${s(-14)} ${s(9)} l${s(-5)} ${s(7)} M0 ${s(12)} v${s(8)} M${s(14)} ${s(9)} l${s(5)} ${s(7)}" stroke="${INK}" stroke-width="${s(3.5)}" stroke-linecap="round"/>`;
      case 'mouth-smile': return `<path d="M${s(-24)} ${s(-6)} Q0 ${s(22)} ${s(24)} ${s(-6)}" fill="none" stroke="${INK}" stroke-width="${s(7)}" stroke-linecap="round"/>`;
      case 'mouth-grin': return `<path d="M${s(-24)} ${s(-10)} Q0 ${s(-4)} ${s(24)} ${s(-10)} Q${s(20)} ${s(22)} 0 ${s(22)} Q${s(-20)} ${s(22)} ${s(-24)} ${s(-10)}Z" fill="#7A2E3A" stroke="${INK}" stroke-width="${s(4)}" stroke-linejoin="round"/>` +
        `<path d="M${s(-12)} ${s(14)} Q0 ${s(4)} ${s(12)} ${s(14)} Q0 ${s(22)} ${s(-12)} ${s(14)}Z" fill="#FF8FA8"/>`;
      case 'mouth-tongue': return `<path d="M${s(8)} ${s(2)} q${s(2)} ${s(18)} ${s(10)} ${s(18)} q${s(9)} 0 ${s(9)} ${s(-17)}" fill="#FF7E9D" stroke="${INK}" stroke-width="${s(3)}"/>` +
        `<path d="M${s(-24)} ${s(-4)} Q0 ${s(16)} ${s(24)} ${s(-4)}" fill="none" stroke="${INK}" stroke-width="${s(6.5)}" stroke-linecap="round"/>`;
      case 'mouth-cat': return `<path d="M${s(-22)} ${s(-4)} Q${s(-11)} ${s(12)} 0 ${s(-2)} Q${s(11)} ${s(12)} ${s(22)} ${s(-4)}" fill="none" stroke="${INK}" stroke-width="${s(6)}" stroke-linecap="round" stroke-linejoin="round"/>`;
      case 'cheek': return `<ellipse rx="${s(24)}" ry="${s(15)}" fill="#FF8FAE" opacity="0.55"/><circle cx="${s(-9)}" cy="${s(-4)}" r="${s(3)}" fill="#FFFFFF" opacity="0.7"/>`;
      case 'nose': return `<path d="M${s(-16)} ${s(-8)} Q0 ${s(-14)} ${s(16)} ${s(-8)} Q${s(8)} ${s(12)} 0 ${s(12)} Q${s(-8)} ${s(12)} ${s(-16)} ${s(-8)}Z" fill="#E96C8D" stroke="${INK}" stroke-width="${s(2.6)}" stroke-linejoin="round"/>` +
        `<ellipse cx="${s(-5)}" cy="${s(-5)}" rx="${s(4)}" ry="${s(2.4)}" fill="#FFFFFF" opacity="0.75"/>`;
      default: return '';
    }
  }
  function drawSprinkle(sp) {
    const [k, x, y, rot, ci] = sp, kind = byId(SPRINKLES, k) || SPRINKLES[0];
    const c = kind.colours[ci] || kind.colours[0];
    const at = `transform="translate(${x} ${y}) rotate(${rot})"`;
    switch (kind.id) {
      case 'strands': return `<g ${at}><rect x="-8" y="-2.6" width="16" height="5.2" rx="2.6" fill="${c}"/><rect x="-6" y="-1.8" width="9" height="1.4" rx="0.7" fill="#FFFFFF" opacity="0.55"/></g>`;
      case 'pearls': return `<g ${at}><circle r="4.4" fill="${c}"/><circle cx="-1.4" cy="-1.5" r="1.4" fill="#FFFFFF" opacity="0.9"/></g>`;
      case 'stars': return `<g ${at}><path d="M0 -7 L2 -2.2 L7 -2.2 L3 1 L4.4 6.4 L0 3.3 L-4.4 6.4 L-3 1 L-7 -2.2 L-2 -2.2Z" fill="${c}" stroke="#E0A21E" stroke-width="0.6"/></g>`;
      case 'hearts': return `<g ${at}><path d="M0 5.6 C-7.5 0.6 -6.4 -5.8 -2.6 -5.8 C-1.2 -5.8 -0.4 -4.8 0 -4 C0.4 -4.8 1.2 -5.8 2.6 -5.8 C6.4 -5.8 7.5 0.6 0 5.6Z" fill="${c}"/></g>`;
      default: return `<g ${at}><path d="M0 -4.6 L1.2 -1.2 L4.6 0 L1.2 1.2 L0 4.6 L-1.2 1.2 L-4.6 0 L-1.2 -1.2Z" fill="${c}" opacity="0.95"/></g>`;
    }
  }
  function linePath(p) {
    let d = `M${p[0]} ${p[1]}`;
    if (p.length === 2) return d + ` l0.1 0`;
    for (let i = 2; i < p.length; i += 2) d += ` L${p[i]} ${p[i + 1]}`;
    return d;
  }
  function drawLine(l) {
    const ic = byId(ICINGS, l.c) || ICINGS[0], d = linePath(l.p), w = l.w;
    const shade = mix(ic.c, '#5A3A40', 0.28), shine = mix(ic.c, '#FFFFFF', 0.6);
    return `<path d="${d}" fill="none" stroke="${shade}" stroke-width="${w + 3}" stroke-linecap="round" stroke-linejoin="round" opacity="0.55" transform="translate(0 2)"/>` +
      `<path d="${d}" fill="none" stroke="${ic.c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<path d="${d}" fill="none" stroke="${shine}" stroke-width="${r1(w * 0.32)}" stroke-linecap="round" stroke-linejoin="round" opacity="0.8" transform="translate(${r1(-w * 0.12)} ${r1(-w * 0.16)})"/>`;
  }
  // Size of an item in the frame, from its painted picture's shape.
  function itemSize(id) {
    const it = byId(ITEMS, id);
    if (!it) return [40, 40];
    if (it.svg) return [it.w, it.w];
    const sz = ART.sizes['deco-' + id];
    return [it.w, sz ? r1(it.w * sz[1] / sz[0]) : it.w];
  }
  function drawItem(item, i, opts) {
    const it = byId(ITEMS, item.id);
    if (!it) return '';
    const [w, h] = itemSize(item.id).map(v => r1(v * item.s));
    const t = `translate(${item.x} ${item.y}) rotate(${item.r})`;
    let body;
    if (it.svg) body = drawFace(item.id, w);
    else body = `<image href="${pic('deco-' + item.id)}" x="${r1(-w / 2)}" y="${r1(-h / 2)}" width="${w}" height="${h}"/>`;
    if (it.flame && !opts.blown) {
      body += `<g class="flame" transform="translate(0 ${r1(-h / 2 - 8)})"><ellipse rx="${r1(w * 0.42)}" ry="${r1(w * 0.42)}" cy="-8" fill="#FFE9A8" opacity="0.45"/>` +
        `<path d="M0 -26 C8 -14 9 -4 0 2 C-9 -4 -8 -14 0 -26Z" fill="#FFB43B"/><path d="M0 -16 C4 -9 4 -4 0 0 C-4 -4 -4 -9 0 -16Z" fill="#FFF3C4"/></g>`;
    }
    const hit = opts.hit ? ` data-i="${i}" class="deco"` : '';
    return `<g transform="${t}"${hit}>${body}</g>`;
  }
  // The base picture of a treat: biscuits by shape; the others have a plain and an iced painting.
  function baseName(t) {
    const plain = t.type === 'biscuit' ? `treat-biscuit-${t.shape}` : `treat-${t.type}`;
    return t.icing && frame(plain + '-iced') ? plain + '-iced' : plain;
  }
  // A square view box around a treat and its decorations (order bubbles, book pages, thumbnails).
  function treatBox(treat, pad) {
    const t = normaliseTreat(treat), f = frame(baseName(t));
    if (!f) return '20 20 460 460';
    let [x0, y0, x1, y1] = [f[0], f[1], f[0] + f[2], f[1] + f[3]];
    for (const it of t.items) {
      const [w, h] = itemSize(it.id).map(v => v * it.s / 2);
      x0 = Math.min(x0, it.x - w); x1 = Math.max(x1, it.x + w);
      y0 = Math.min(y0, it.y - h); y1 = Math.max(y1, it.y + h);
    }
    const s = Math.max(x1 - x0, y1 - y0) * (1 + (pad == null ? 0.12 : pad));
    return [(x0 + x1) / 2 - s / 2, (y0 + y1) / 2 - s / 2, s, s].map(r1).join(' ');
  }
  // The treat as SVG in its 500 x 500 frame. uid keeps filter ids unique on a page.
  // opts: hit (decorations can be picked up), still (no animation), raw (unbaked), bites (0-3),
  // silhouette (a dark shape for the book), noDeco, blown (candles blown out), noMagic.
  function renderTreat(treat, uid, opts) {
    const t = normaliseTreat(treat);
    const o = opts || {};
    const id = (uid || 'tr' + (++seq)).replace(/[^A-Za-z0-9_-]/g, '');
    const defs = [], back = [], body = [], front = [];
    const base = baseName(t);
    const sponge = spongeMap(t.flavours);
    // The flavour tints the sponge (only the sponge layer of a cupcake, so its paper case keeps its colours).
    const spongeF = name => {
      if (!sponge) return '';
      defs.push(mapFilter(`${id}-sp`, sponge, ART.tones[name]));
      return ` filter="url(#${id}-sp)"`;
    };
    const ic = t.icing ? byId(ICINGS, t.icing) : null;
    const deco = o.noDeco ? [] : t.items.map((it, i) => ({ it, i, d: byId(ITEMS, it.id) }));

    // fairy wings sit behind
    for (const x of deco) if (x.d && x.d.layer === 'back') back.push(drawItem(x.it, x.i, o));
    // the baked base, then the icing (a painted layer tinted to the colour; plain biscuits without
    // an iced painting fall back to a drawn glaze)
    if (t.type === 'cupcake') {
      body.push(imgTag(base));
      if (sponge) body.push(imgTag(base + '-sponge', spongeF(base + '-sponge')));
    } else body.push(imgTag(base, spongeF(base)));
    if (ic && base.endsWith('-iced')) body.push(icingLayer(base.replace(/-iced$/, '-icing'), ic, id, o.still, defs));
    else if (ic && t.type === 'biscuit') body.push(glaze(base, ic, id, o.still, defs));
    // piped icing, sprinkles, then decorations (toppers last so they stand up in front)
    if (!o.noDeco) {
      for (const l of t.lines) body.push(drawLine(l));
      for (const sp of t.sprinkles) body.push(drawSprinkle(sp));
      for (const x of deco) if (x.d && x.d.layer !== 'back' && x.d.layer !== 'top') front.push(drawItem(x.it, x.i, o));
      for (const x of deco) if (x.d && x.d.layer === 'top') front.push(drawItem(x.it, x.i, o));
    }
    let inner = back.join('') + body.join('') + front.join('');
    // a few bites taken out of the top (the customer is eating it)
    const bites = int(o.bites, 0, 3, 0);
    if (bites) {
      const g = geoFor(t);
      const spots = [[g.top[0] + 70, g.top[1] + 18, 62], [g.top[0] - 64, g.top[1] + 30, 66], [g.top[0] + 4, g.top[1] + 60, 80]];
      const holes = spots.slice(0, bites).map(([x, y, r]) =>
        `<circle cx="${x}" cy="${y}" r="${r}"/><circle cx="${x - r * 0.75}" cy="${y + r * 0.45}" r="${r * 0.42}"/><circle cx="${x + r * 0.75}" cy="${y + r * 0.45}" r="${r * 0.42}"/>`).join('');
      defs.push(`<mask id="${id}-bite" maskUnits="userSpaceOnUse" x="-100" y="-100" width="700" height="700"><rect x="-100" y="-100" width="700" height="700" fill="#FFFFFF"/><g fill="#000000">${holes}</g></mask>`);
      inner = `<g mask="url(#${id}-bite)">${inner}</g>`;
    }
    if (o.silhouette) {
      defs.push(floodFilter(`${id}-sil`, '#5B4A66', 0.32));
      inner = `<g filter="url(#${id}-sil)">${inner}</g>`;
    } else if (o.raw) {
      defs.push(`<filter id="${id}-raw" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="0.62 0.3 0.1 0 0.12 0.28 0.62 0.1 0 0.12 0.24 0.26 0.5 0 0.14 0 0 0 1 0"/></filter>`);
      inner = `<g filter="url(#${id}-raw)">${inner}</g>`;
    }
    // magic shows on the treat too
    let magic = '';
    if (t.magic && !o.noMagic && !o.silhouette) magic = drawMagicGlow(t, id, o);
    const cls = t.magic && !o.still && !o.silhouette ? ` class="magic-${t.magic}"` : '';
    return `<defs>${defs.join('')}</defs><g${cls}>${magic}${inner}</g>`;
  }
  function drawMagicGlow(t, id, o) {
    const m = byId(MAGIC, t.magic), g = geoFor(t), [cx, cy] = g.surface;
    // The glow sits behind the treat; a doughnut's hole would show it as a flat disc, so its middle stays clear.
    const inner = t.type === 'doughnut' ? `<stop offset="0.26" stop-color="${m.glow}" stop-opacity="0"/><stop offset="0.45" stop-color="${m.glow}" stop-opacity="0.85"/>`
      : `<stop offset="0" stop-color="${m.glow}" stop-opacity="0.85"/>`;
    const glow = `<radialGradient id="${id}-mg">${inner}<stop offset="1" stop-color="${m.glow}" stop-opacity="0"/></radialGradient>`;
    let sparks = '';
    const pts = [[-170, -60], [160, -90], [-120, 90], [185, 40], [0, -170], [-200, 10]];
    pts.forEach(([dx, dy], i) => {
      sparks += `<path class="spark s${i}" transform="translate(${cx + dx} ${cy + dy})" d="M0 -12 L3 -3 L12 0 L3 3 L0 12 L-3 3 L-12 0 L-3 -3Z" fill="${m.c}" opacity="0.85"/>`;
    });
    return `<defs>${glow}</defs><ellipse class="mglow" cx="${cx}" cy="${cy + 10}" rx="230" ry="190" fill="url(#${id}-mg)"/>` + (o.still ? '' : sparks);
  }

  /* ---------- small pictures (order bubbles, hints, buttons) ---------- */
  // A picture of one order part, as an SVG fragment in a 100 x 100 box.
  function partIcon(part, uid) {
    const id = (uid || 'pi' + (++seq)).replace(/[^A-Za-z0-9_-]/g, '');
    if (part.kind === 'type') {
      const t = newTreat(part.id);
      if (part.shape) t.shape = part.shape;
      return `<svg viewBox="${treatBox(t, 0.06)}">${renderTreat(t, id, { still: true })}</svg>`;
    }
    if (part.kind === 'icing') return icingIcon(part.id, id);
    if (part.kind === 'flavour') return flavourIcon(part.id);
    if (part.kind === 'magic') return `<svg viewBox="0 0 100 100"><image href="${pic('magic-' + part.id)}" x="4" y="4" width="92" height="92"/></svg>`;
    if (part.kind === 'item') {
      const it = byId(ITEMS, part.id);
      if (it && it.svg) return `<svg viewBox="-50 -50 100 100">${drawFace(part.id, 70)}</svg>`;
      return `<svg viewBox="0 0 100 100"><image href="${pic('deco-' + part.id)}" x="6" y="6" width="88" height="88"/></svg>`;
    }
    return '';
  }
  // A flavour: its fruit (or chocolate, or vanilla pod) sitting in a splash of its own batter.
  function flavourIcon(flavourId) {
    const f = byId(FLAVOURS, flavourId) || FLAVOURS[0];
    return `<svg viewBox="0 0 100 100"><ellipse cx="50" cy="74" rx="45" ry="20" fill="${mix(f.batter, '#5A3A2A', 0.2)}"/>` +
      `<ellipse cx="50" cy="71" rx="43" ry="17" fill="${f.batter}"/><ellipse cx="36" cy="67" rx="15" ry="4.5" fill="#FFFFFF" opacity="0.5"/>` +
      `<image href="${pic(f.img)}" x="18" y="4" width="64" height="64"/></svg>`;
  }
  // A swirl of icing in a colour (the cupcake's own frosting, tinted).
  function icingIcon(icingId, uid) {
    const id = (uid || 'ii' + (++seq)).replace(/[^A-Za-z0-9_-]/g, '');
    const ic = byId(ICINGS, icingId) || ICINGS[0];
    const box = ART.geo['cupcake-icing-box'];
    if (!box || !frame('treat-cupcake-icing')) return `<svg viewBox="0 0 100 100"><circle cx="50" cy="55" r="36" fill="${ic.c}"/></svg>`;
    const defs = [];
    const layer = icingLayer('treat-cupcake-icing', ic, id, false, defs);
    const s = Math.max(box[2], box[3]) * 1.08;
    const vb = [box[0] + box[2] / 2 - s / 2, box[1] + box[3] / 2 - s / 2, s, s].map(r1).join(' ');
    return `<svg viewBox="${vb}"><defs>${defs.join('')}</defs>${layer}</svg>`;
  }

  root.Bakery = {
    STORAGE, MAX_ALBUM, LIMITS, TREATS, SHAPES, BASICS, FLAVOURS, MAX_FLAVOURS, ICINGS, MAGIC, SPRINKLES, ITEMS, FRUITS,
    ORDER_ITEMS, CUSTOMERS, MOODS, RECIPES, GEO, IMG, ART, pic,
    byId, seeded, mix, average, esc,
    newTreat, normaliseTreat, cloneTreat, batterColour, spongeMap, icingMap, isFace,
    orderSize, makeOrder, normaliseOrder, orderParts, matchOrder,
    findRecipes, recipeHints, exampleFor, meets,
    geoFor, inSurface, randomSpot, placeItem, scatterSprinkles, itemSize,
    newBook, normaliseBook, normaliseAlbum, recordBake, recordServe, addToAlbum,
    renderTreat, treatBox, baseName, drawFace, drawSprinkle, drawLine, partIcon, flavourIcon, icingIcon, mapFilter, mapTable,
  };
})(typeof window !== 'undefined' ? window : this);
