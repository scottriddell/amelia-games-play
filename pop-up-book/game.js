/* Amelia's Pop-Up Book: the screens. Pick a book, fill its pages with pictures (or draw your own), then sit
   together while a grown-up reads and everything springs up. No timers, no scores, nothing to lose.
   Rules and saves: book.js (window.PopUpBook). The 3D paper: scene.js. Sounds: sound.js. */
(() => {
  'use strict';
  const B = window.PopUpBook, S = window.PopUpSound;
  const $ = id => document.getElementById(id);
  const stage = $('stage');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- saves ---------- */
  const readSave = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
  let books = B.normaliseBooks(readSave(B.STORAGE.books)).list, soundOn = true;
  try { soundOn = localStorage.getItem(B.STORAGE.sound) !== 'off'; } catch (e) {}
  S.setOn(soundOn);
  const save = () => { try { localStorage.setItem(B.STORAGE.books, JSON.stringify({ v: 1, list: books })); } catch (e) {} };

  /* ---------- icons (buttons only; the pictures are painted) ---------- */
  const line = (d, w) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${w || 2.4}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const svg = inner => `<svg viewBox="0 0 24 24" aria-hidden="true">${inner}</svg>`;
  const ICON = {
    home: svg(line('M3 11.5 12 3.5l9 8M5.5 9.8V20h5v-6h3v6h5V9.8')),
    back: svg(line('M14.5 5 7.5 12l7 7', 3)), next: svg(line('M9.5 5l7 7-7 7', 3)), plus: svg(line('M12 5v14M5 12h14', 3)),
    minus: svg(line('M5 12h14', 3)),
    undo: svg(line('M8.5 6.5 4 11l4.5 4.5M4.5 11H14a5.5 5.5 0 0 1 0 11h-3', 2.8)),
    book: svg(line('M12 6.5C9.5 4.6 6 4.2 3 5v13.5c3-.8 6.500-.4 9 1.500 2.500-1.900 6-2.300 9-1.500V5c-3-.8-6.500-.4-9 1.500zM12 6.500V20', 2.2)),
    flip: svg(line('M12 4v16M8.500 7.500 3.500 16.500h5zM15.500 7.500l5 9h-5z', 2.2)),
    bin: svg(line('M6 8h12l-1 12.500H7zM4 8h16M9.500 8V5h5v3M10 11.500v6M14 11.500v6')),
    pen: svg(line('M4 20l1.200-4.800L16.500 4a2 2 0 0 1 2.900 0l.7.7a2 2 0 0 1 0 2.900L8.800 18.800zM14.500 6l3.500 3.500', 2.3)),
    brush: svg('<path d="M20.500 3.500c-3 1-7.500 5-9.500 8.500l2 2c3.500-2 7.500-6.500 8.500-9.500z" fill="currentColor"/><path d="M10 13c-2.500 0-3.700 1.500-4 3.500-.2 1.600-1 2.500-2.500 3 3.500 1.500 8.500.5 8.500-4z" fill="currentColor" opacity="0.75"/>'),
    scissors: svg(`<circle cx="6" cy="6.500" r="2.800" fill="none" stroke="currentColor" stroke-width="2.300"/><circle cx="6" cy="17.500" r="2.800" fill="none" stroke="currentColor" stroke-width="2.300"/>${line('M8.300 8.200 20 17M8.300 15.800 20 7', 2.3)}`),
    close: svg(line('M6 6l12 12M18 6 6 18', 3)), tick: svg(line('M4.500 12.500 9.500 17.500 19.500 6.500', 3.2)),
    soundOn: svg(`<path d="M4 9.500h3.500L12 5.500v13l-4.500-4H4z" fill="currentColor"/>${line('M15.500 9a4.500 4.500 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11', 2.2)}`),
    soundOff: svg(`<path d="M4 9.500h3.500L12 5.500v13l-4.500-4H4z" fill="currentColor"/>${line('M16 9.500l5 5M21 9.500l-5 5', 2.2)}`),
    hand: '<svg viewBox="0 0 120 140"><path d="M50 6c8 0 13 6 13 14v40l6-2c8-2 14 2 15 9v2c6-3 13-1 15 6v2c6-2 12 2 12 10v18c0 20-14 32-34 32H64c-15 0-25-7-33-19L13 86c-4-6-3-13 3-16 6-2 12 1 16 7l5 8V20c0-8 5-14 13-14z" fill="#FFFFFF" stroke="#4A3226" stroke-width="5" stroke-linejoin="round"/><path d="M63 60v24M84 67v18M99 75v13" stroke="#4A3226" stroke-width="4" stroke-linecap="round" opacity="0.5"/></svg>',
  };
  const icon = (id, name) => { $(id).innerHTML = ICON[name]; };
  for (const [id, name] of Object.entries({ home: 'home', shelf: 'back', prev: 'back', undo: 'undo', read: 'book', smaller: 'minus', bigger: 'plus', flip: 'flip', bin: 'bin', readBack: 'back', readPrev: 'back', readNext: 'next', drawUndo: 'undo', drawClose: 'close', drawDone: 'scissors', hand: 'hand' })) icon(id, name);

  /* ---------- the stage: 1200-1600 wide and at least 900 tall, scaled to fit ----------
     Upright, the spare height goes to a second row of pictures and to centring the book. */
  let W = 1200, scale = 1;
  function fit() {
    // Phones and tablets report the width of the widest thing on the page as innerWidth; clientWidth is the real screen.
    const vw = document.documentElement.clientWidth || innerWidth || 1200, vh = innerWidth ? (innerHeight * vw) / innerWidth : 900;
    W = Math.max(1200, Math.min(1600, Math.round(900 * vw / vh)));
    scale = Math.min(vw / W, vh / 900);
    const H = Math.max(900, Math.min(1900, Math.floor(vh / scale))), spare = H - 900, second = spare >= 160 ? 136 : 0;
    stage.style.width = W + 'px';
    stage.style.height = H + 'px';
    stage.style.setProperty('--make', Math.round((spare - second) * 0.55) + 'px');
    stage.style.setProperty('--read', Math.round(spare * 0.45) + 'px');
    stage.style.setProperty('--row', second + 'px');
    stage.classList.toggle('two', second > 0);
    stage.style.transform = `translate(${((vw - W * scale) / 2).toFixed(1)}px, ${((vh - H * scale) / 2).toFixed(1)}px) scale(${scale.toFixed(5)})`;
    placeKnobs();
  }
  const toStage = (x, y) => { const r = stage.getBoundingClientRect(); return { x: (x - r.left) / scale, y: (y - r.top) / scale }; };
  // Claim finger moves, except where something really scrolls: the picture strip and typing.
  document.addEventListener('touchmove', e => { if (e.cancelable && !e.target.closest('#strip, #sheet')) e.preventDefault(); }, { passive: false });

  /* ---------- screens ---------- */
  let screen = '', shownAt = 0, busy = false;
  // A double tap must not press whatever the next screen has in the same place.
  // Nor may a second finger press anything while the first is holding a page or a picture.
  for (const type of ['pointerdown', 'click']) stage.addEventListener(type, e => {
    // The first finger down can't be a second one, so an older touch still open here lost its ending.
    if (touch && type === 'pointerdown' && e.isPrimary && e.pointerId !== touch.id) letGo({ type: 'pointercancel', pointerId: touch.id, clientX: touch.x0, clientY: touch.y0, timeStamp: e.timeStamp });
    if (performance.now() - shownAt < 350 || (touch && (touch.way || touch.kind === 'piece'))) { e.preventDefault(); e.stopPropagation(); }
  }, true);
  function show(name) {
    shownAt = performance.now();
    screen = name;
    pick(null);
    hint(null);
    for (const s of document.querySelectorAll('.screen')) s.classList.toggle('on', s.id === 's-' + name);
    document.body.classList.toggle('reading', name === 'read');
    $('desk').classList.toggle('off', name === 'shelf');
  }

  /* ---------- pictures ---------- */
  function image(id) { const i = new Image(); i.decoding = 'async'; i.alt = ''; i.draggable = false; i.src = B.pic(id); return i; }
  const colour = id => B.get(B.PAINTS, id).c;
  function strokes(g, list, k, extra, fixed) {
    g.lineCap = g.lineJoin = 'round';
    for (const [c, w, p] of list) {
      g.strokeStyle = g.fillStyle = fixed || colour(c);
      g.lineWidth = (w + extra) * k;
      g.beginPath();
      if (p.length === 2) { g.arc(p[0] * k, p[1] * k, (w + extra) * k / 2, 0, 7); g.fill(); continue; }
      g.moveTo(p[0] * k, p[1] * k);
      for (let i = 2; i < p.length - 2; i += 2) g.quadraticCurveTo(p[i] * k, p[i + 1] * k, (p[i] + p[i + 2]) / 2 * k, (p[i + 1] + p[i + 3]) / 2 * k);
      g.lineTo(p[p.length - 2] * k, p[p.length - 1] * k);
      g.stroke();
    }
  }
  /* Her drawing, cut out of card: a cream edge all round, and anything she drew a line around is paper inside. */
  function cutOut(d) {
    const k = 1.5, c = document.createElement('canvas'), g = c.getContext('2d');
    c.width = Math.round(d.w * k); c.height = Math.round(d.h * k);
    // Find the outside on a small copy: whatever the outside can't reach is paper.
    const m = 0.25, s = document.createElement('canvas'), q = s.getContext('2d', { willReadFrequently: true }), w = s.width = Math.ceil(d.w * m) + 2, h = s.height = Math.ceil(d.h * m) + 2;
    q.translate(1, 1);
    strokes(q, d.s, m, 14, '#FFF9EC');
    const px = q.getImageData(0, 0, w, h), out = new Uint8Array(w * h), todo = [0];
    out[0] = 1;
    while (todo.length) {
      const i = todo.pop(), x = i % w;
      for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < w * h && !out[j] && px.data[j * 4 + 3] < 128) { out[j] = 1; todo.push(j); }
    }
    for (let i = 0; i < w * h; i++) if (!out[i]) { px.data[i * 4] = 255; px.data[i * 4 + 1] = 249; px.data[i * 4 + 2] = 236; px.data[i * 4 + 3] = 255; }
    q.putImageData(px, 0, 0);
    const paper = tint => { g.globalCompositeOperation = 'source-over'; strokes(g, d.s, k, 14, tint); };
    g.save(); g.translate(2, 3); paper('#D6C1A0'); g.restore();
    g.drawImage(s, 1, 1, w - 2, h - 2, 0, 0, c.width, c.height);
    paper('#FFF9EC');
    strokes(g, d.s, k, 0);
    return c;
  }
  const source = bit => (bit.d ? cutOut(bit.d) : image(bit.id));

  /* ---------- the book on the desk ---------- */
  const scene = window.PopUpScene.create($('desk'), { reduce });
  let book = null, at = 0, picked = null, uid = 0;
  const page = () => book.pages[at];
  const isEnd = i => i >= book.pages.length;
  function half(sceneId, side) {
    const svgText = B.renderGround(sceneId, 'g' + (++uid) + '-'), holder = document.createElement('div');
    holder.innerHTML = svgText;
    const el = holder.firstChild, f = document.createDocumentFragment();
    if (side) el.classList.add('right');
    f.append(el, document.createElement('i'));
    return f;
  }
  function specOf(bit) { const s = B.sizeOf(bit); return { source: source(bit), w: s.w, h: s.h, x: bit.x, z: bit.z, flip: !!bit.f, bit }; }
  function spreadOf(p) {
    const sc = B.get(B.SCENES, p.scene), pieces = [];
    if (sc.back) for (const side of [0, 1]) {
      const el = document.createElement('div');
      el.className = 'strip' + (side ? ' right' : '');
      el.style.backgroundImage = `url(${B.pic(sc.back)})`;
      pieces.push({ source: el, w: B.PAGE_W + 1, h: B.backHeight(sc), x: B.PAGE_W * (side + 0.5), z: B.BACK_Z, back: true });
    }
    for (const b of p.bits) pieces.push(specOf(b));
    return { print: side => half(p.scene, side), pieces };
  }
  const pageAt = i => (isEnd(i) ? B.endPage(book) : book.pages[i]);
  const pieceOf = bit => scene.pieces.find(p => p.spec.bit === bit);
  const note = b => 300 + ((b.id || 'mine').split('').reduce((n, c) => n + c.charCodeAt(0) * 7, 0) % 9) * 47;
  function dress() {
    const c = B.get(B.COVERS, book.cover);
    scene.book.style.setProperty('--cloth', c.cloth);
    scene.book.style.setProperty('--cloth-d', c.dark);
  }

  /* Turn to page i (one step either way), all in one go or finishing a page a finger has already lifted. */
  async function turnTo(i) {
    if (busy || touch) return;
    busy = true;
    pick(null);
    if (!scene.turning) scene.begin(spreadOf(pageAt(i)), i > at ? 1 : -1);
    S.play('turn');
    $('words').classList.add('away');
    const done = scene.finish();
    setTimeout(() => S.play('rise'), reduce ? 0 : 820);
    await done;
    at = i;
    scene.progress(at, book.pages.length + (screen === 'read' ? 1 : 0));
    busy = false;
    if (screen === 'read') words(); else making();
  }

  /* ---------- the shelf ---------- */
  function shelf() {
    show('shelf');
    const box = $('books');
    box.textContent = '';
    for (const b of books) {
      const c = B.get(B.COVERS, b.cover), el = document.createElement('button'), first = B.coverBit(b);
      el.type = 'button';
      el.className = 'tome';
      el.style.setProperty('--cloth', c.cloth);
      el.style.setProperty('--cloth-d', c.dark);
      const p = document.createElement('div'), plate = document.createElement('div'), label = document.createElement('span');
      p.className = 'pic'; plate.className = 'plate';
      if (first) p.appendChild(source(first));
      label.textContent = b.title || 'My story';
      plate.appendChild(label);
      el.append(p, plate);
      el.setAttribute('aria-label', 'Open ' + (b.title || 'My story'));
      el.addEventListener('click', () => { S.play('lift'); open(b); });
      box.appendChild(el);
    }
    if (books.length < B.MAX_BOOKS) {
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'tome new';
      el.innerHTML = ICON.plus;
      el.setAttribute('aria-label', 'Make a new book');
      el.addEventListener('click', () => { const b = B.newBook(books); books.push(b); save(); S.play('lift'); open(b); });
      box.appendChild(el);
      if (!books.length) hint(() => el);
    }
  }
  function open(b) {
    book = b; at = 0; past = [];
    dress();
    show('make');
    scene.look(0, 0);
    scene.setSpread(spreadOf(page()), true);
    scene.progress(at, book.pages.length);
    S.play('rise');
    scene.rise();
    tab(page().bits.length ? tabNow : 'friends');
    making();
  }

  /* ---------- making a page ---------- */
  let past = [], tabNow = 'friends';
  // Remember the page as it was, for Undo.
  function mark() { past.push({ at, was: JSON.stringify(page()) }); if (past.length > 40) past.shift(); }
  function making() {
    const last = at === book.pages.length - 1, full = book.pages.length >= B.MAX_PAGES;
    $('prev').hidden = at === 0;
    $('next').innerHTML = last ? ICON.plus : ICON.next;
    $('next').setAttribute('aria-label', last ? 'Add a page' : 'Next page');
    $('next').hidden = last && full;
    $('undo').disabled = !past.some(p => p.at === at);
    const w = page().words.replace(/\s+/g, ' ').trim();
    $('slip').innerHTML = ICON.pen;
    $('slip').append(w || 'Grown-ups: tap to write the words');
    $('slip').classList.toggle('empty', !w);
    if (tabNow === 'scenes') for (const el of $('strip').children) el.setAttribute('aria-pressed', el.dataset.id === page().scene);
    if (!page().bits.length) hint(() => (tabNow === 'scenes' ? null : $('strip').children[2] || $('strip').children[0])); else hint(null);
  }
  function redraw(rise) {
    pick(null);
    scene.setSpread(spreadOf(page()), rise);
    if (rise) { S.play('rise'); scene.rise(); }
    making();
  }
  const TABS = [{ id: 'scenes', name: 'Where the page is' }].concat(B.GROUPS, { id: 'draw', name: 'Draw your own' });
  for (const t of TABS) {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'tab';
    el.dataset.id = t.id;
    el.setAttribute('aria-label', t.name);
    if (t.id === 'draw') el.innerHTML = ICON.brush;
    else { el.setAttribute('role', 'tab'); el.appendChild(image(t.id === 'scenes' ? 'back-hills' : t.pic)); }
    el.addEventListener('click', () => { S.play('tap'); if (t.id === 'draw') easel(); else tab(t.id); });
    $('tabs').appendChild(el);
  }
  function tab(id) {
    tabNow = id;
    for (const el of $('tabs').children) if (el.dataset.id !== 'draw') el.setAttribute('aria-selected', el.dataset.id === id);
    const strip = $('strip');
    strip.textContent = '';
    strip.scrollLeft = 0;
    const list = id === 'scenes' ? B.SCENES : B.PICTURES.filter(p => p.group === id);
    for (const p of list) {
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'pick' + (id === 'scenes' ? ' place' : '');
      el.dataset.id = p.id;
      el.setAttribute('aria-label', p.name);
      if (id === 'scenes') {
        el.innerHTML = B.renderGround(p.id, 'g' + (++uid) + '-');
        if (p.back) el.appendChild(image(p.back));
        el.addEventListener('click', () => choose(p.id));
      } else {
        el.appendChild(image(p.id));
        el.addEventListener('click', () => add({ id: p.id }));
        el.addEventListener('pointerdown', e => lift(e, p.id));
      }
      strip.appendChild(el);
    }
    if (screen === 'make') making();
  }
  function choose(id) {
    if (busy || page().scene === id) return;
    mark();
    page().scene = id;
    save();
    redraw(true);
  }
  // A picture joins the page: where she dropped it, or in the emptiest good spot.
  function add(bit, spot) {
    if (busy || scene.turning) return null;
    const was = JSON.stringify(page()), b = B.addBit(page(), bit, spot);
    if (!b) { S.play('fold'); for (const p of scene.pieces) if (!p.spec.back) scene.wiggle(p); return null; }
    past.push({ at, was });
    save();
    S.play('pop');
    const p = scene.popUp(specOf(b));
    making();
    pick(p);
    return p;
  }

  /* ---------- the picked piece ---------- */
  function pick(p) {
    if (picked && picked.foot) picked.foot.classList.remove('picked');
    picked = p;
    if (p) p.foot.classList.add('picked');
    $('knobs').hidden = !p;
    placeKnobs();
  }
  function placeKnobs() {
    if (!picked) return;
    const f = scene.footOf(picked), s = toStage(f.x, f.y), w = 84 * 4 + 14 * 3;
    $('knobs').style.left = Math.max(128, Math.min(W - 128 - w, s.x - w / 2)) + 'px';
    $('knobs').style.top = Math.min(596 + $('desk').offsetTop, s.y + 14) + 'px';
  }
  function knob(id, fn) { $(id).addEventListener('click', () => { if (picked && !busy) fn(picked, picked.spec.bit); }); }
  const resize = way => (p, b) => {
    mark();
    B.resize(b, way);
    const s = B.sizeOf(b);
    scene.change(p, { w: s.w, h: s.h });
    S.play('size');
    save(); making(); pick(p);
  };
  knob('bigger', resize(1));
  knob('smaller', resize(-1));
  knob('flip', (p, b) => { mark(); if (b.f) delete b.f; else b.f = 1; scene.change(p, { flip: !!b.f }); S.play('size'); save(); making(); pick(p); });
  knob('bin', (p, b) => { mark(); page().bits = page().bits.filter(x => x !== b); pick(null); scene.remove(p); S.play('fold'); save(); making(); });
  $('undo').addEventListener('click', () => {
    if (busy) return;
    for (let i = past.length - 1; i >= 0; i--) if (past[i].at === at) {
      book.pages[at] = B.normalisePage(JSON.parse(past.splice(i, 1)[0].was));
      S.play('fold');
      save(); redraw(false);
      return;
    }
  });

  /* ---------- fingers on the book ---------- */
  // The piece under a point, front ones first, using each picture's touch map so clear corners don't count.
  function pieceAt(x, y) {
    const list = scene.pieces.filter(p => !p.spec.back).sort((a, b) => a.spec.z - b.spec.z || b.order - a.order);
    for (const p of list) {
      const r = p.el.getBoundingClientRect(), pad = 8 * scale;
      if (x < r.left - pad || x > r.right + pad || y < r.top - pad || y > r.bottom + pad) continue;
      const a = p.spec.bit.id && B.ART.pics[p.spec.bit.id];
      if (!a || !a[2]) return p;
      const n = B.ART.grid, rows = a[2].split('.');
      let u = Math.floor((x - r.left) / r.width * n), v = Math.floor((y - r.top) / r.height * n);
      if (p.spec.flip) u = n - 1 - u;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const row = rows[v + dy], c = u + dx;
        if (row != null && c >= 0 && c < n && (parseInt(row, 16) >> (n - 1 - c)) & 1) return p;
      }
    }
    return null;
  }
  let touch = null;
  // Move a piece so its feet stay the same distance from the finger all the way.
  function hold(e, p, dx, dy, fresh) {
    touch = { id: e.pointerId, kind: 'piece', p, dx, dy, x0: e.clientX, y0: e.clientY, moved: !!fresh, was: JSON.stringify(page()), fresh };
  }
  // Pulling a picture up out of the tray: it pops onto the page and stays under the finger.
  function lift(e, id) {
    if (busy || touch) return;
    touch = { id: e.pointerId, kind: 'tray', pic: id, x0: e.clientX, y0: e.clientY };
  }
  $('desk').addEventListener('pointerdown', e => {
    if (busy || touch || (screen !== 'make' && screen !== 'read')) return;
    const p = pieceAt(e.clientX, e.clientY);
    if (screen === 'make') {
      if (!p) { pick(null); touch = { id: e.pointerId, kind: 'page', x0: e.clientX, y0: e.clientY, t0: e.timeStamp }; return; }
      const f = scene.footOf(p);
      hold(e, p, f.x - e.clientX, f.y - e.clientY, false);
    } else touch = { id: e.pointerId, kind: 'page', p, x0: e.clientX, y0: e.clientY, t0: e.timeStamp };
  });
  addEventListener('pointermove', e => {
    if (!touch || e.pointerId !== touch.id) return;
    const mx = e.clientX - touch.x0, my = e.clientY - touch.y0;
    if (touch.kind === 'tray') {
      if (my < -22 * scale && Math.abs(my) > Math.abs(mx)) {
        const at0 = scene.toPaper(e.clientX, e.clientY), p = add({ id: touch.pic }, { x: at0.x, z: at0.z });
        swallow = performance.now();
        if (p) hold(e, p, 0, 40 * scale, true); else touch = null;
      }
      return;
    }
    if (touch.kind === 'piece') {
      if (!touch.moved && Math.hypot(mx, my) < 9) return;
      if (!touch.moved) { touch.moved = true; S.play('tap'); $('knobs').hidden = true; }
      const q = scene.toPaper(e.clientX + touch.dx, e.clientY + touch.dy), s = B.clampSpot(q.x, q.z), b = touch.p.spec.bit;
      b.x = s.x; b.z = s.z;
      scene.change(touch.p, s);
      return;
    }
    // A sideways pull on the book lifts the page, and the pictures fold and rise with it.
    if (!touch.way && Math.abs(mx) > 16 && Math.abs(mx) > Math.abs(my)) {
      const way = mx < 0 ? 1 : -1, to = at + way;
      if (to < 0 || to > book.pages.length - (screen === 'read' ? 0 : 1)) { touch.kind = 'look'; } else {
        touch.way = way; touch.to = to;
        pick(null);
        scene.begin(spreadOf(pageAt(to)), way);
        S.play('lift');
        $('words').classList.add('away');
      }
    }
    if (touch.way) scene.drag(Math.max(0, -mx * touch.way - 16) / (720 * scale));
    else if (touch.kind === 'look') { scene.book.classList.add('held'); scene.look(mx / scale / 34, 0); }
  });
  async function letGo(e) {
    if (!touch || e.pointerId !== touch.id) return;
    const t = touch;
    touch = null;
    if (t.kind === 'look') { scene.book.classList.remove('held'); scene.look(0, 0); return; }
    if (t.kind === 'piece') {
      if (t.moved) {
        if (!t.fresh) past.push({ at, was: t.was });
        S.play('pop'); save(); making();
      } else { S.play('hello', note(t.p.spec.bit)); scene.wiggle(t.p); }
      pick(t.p);
      return;
    }
    if (t.way) {
      const quick = Math.abs(e.clientX - t.x0) / Math.max(1, e.timeStamp - t.t0) > 0.5 && scene.at > 0.04;
      if (e.type !== 'pointercancel' && (scene.at > 0.3 || quick)) { turnTo(t.to); return; }
      busy = true;
      await scene.cancel();
      busy = false;
      $('words').classList.remove('away');
      return;
    }
    if (t.p) { S.play('hello', note(t.p.spec.bit)); scene.wiggle(t.p); }
  }
  addEventListener('pointerup', letGo);
  addEventListener('pointercancel', letGo);
  // A picture dragged out of the tray must not also count as a tap on it.
  let swallow = -1e9;
  $('strip').addEventListener('click', e => { if (performance.now() - swallow < 500 || (e.detail && touch)) { e.stopPropagation(); swallow = -1e9; } }, true);

  $('shelf').addEventListener('click', () => { if (!busy) { S.play('fold'); shelf(); } });
  $('prev').addEventListener('click', () => { if (at > 0) turnTo(at - 1); });
  $('next').addEventListener('click', () => {
    if (busy) return;
    if (at === book.pages.length - 1) {
      if (book.pages.length >= B.MAX_PAGES) return;
      const i = B.SCENES.findIndex(s => s.id === page().scene);
      book.pages.push(B.newPage(B.SCENES[(i + 1) % (B.SCENES.length - 1)].id));
      save();
    }
    turnTo(at + 1);
  });

  /* ---------- drawing her own picture ---------- */
  const paper = $('sheetPaper'), ink = paper.getContext('2d');
  let art = [], paintId = 'brown', brush = 'small', stroke = null, dots = 0;
  function paints() {
    const box = $('paints');
    for (const p of B.PAINTS) {
      const el = document.createElement('button');
      el.type = 'button'; el.className = 'dab'; el.dataset.paint = p.id;
      el.style.setProperty('--c', p.c);
      el.setAttribute('aria-label', p.name);
      el.addEventListener('click', () => { paintId = p.id; S.play('tap'); marks(); });
      box.appendChild(el);
    }
    box.appendChild(document.createElement('span'));
    for (const [id, d] of [['small', 16], ['big', 36]]) {
      const el = document.createElement('button');
      el.type = 'button'; el.className = 'brush'; el.dataset.brush = id;
      el.innerHTML = `<i style="width:${d}px;height:${d}px"></i>`;
      el.setAttribute('aria-label', id === 'small' ? 'Thin brush' : 'Fat brush');
      el.addEventListener('click', () => { brush = id; S.play('tap'); marks(); });
      box.appendChild(el);
    }
  }
  function marks() {
    for (const el of $('paints').children) {
      if (el.dataset.paint) el.setAttribute('aria-pressed', el.dataset.paint === paintId);
      if (el.dataset.brush) el.setAttribute('aria-pressed', el.dataset.brush === brush);
    }
    $('drawUndo').disabled = !art.length;
    $('drawDone').disabled = !art.length;
  }
  function paint() {
    ink.clearRect(0, 0, paper.width, paper.height);
    strokes(ink, art, paper.width / B.DRAW.side, 0);
  }
  // A panel over the page: while it is open, a keyboard can't reach the buttons behind it.
  function panel(id, open) {
    $(id).hidden = !open;
    for (const el of [$('s-make'), $('sound')]) el.inert = open;
    if (open) shownAt = performance.now();
  }
  function easel() {
    pick(null); hint(null);
    art = []; stroke = null; dots = 0;
    paint(); marks();
    panel('easel', true);
  }
  function onPaper(e) {
    const r = paper.getBoundingClientRect();
    return [Math.round((e.clientX - r.left) / r.width * B.DRAW.side), Math.round((e.clientY - r.top) / r.height * B.DRAW.side)];
  }
  paper.addEventListener('pointerdown', e => {
    if (stroke || art.length >= B.DRAW.strokes || dots >= B.DRAW.points) return;
    try { paper.setPointerCapture(e.pointerId); } catch (err) {}
    stroke = { id: e.pointerId, s: [paintId, B.BRUSH[brush], onPaper(e)] };
    art.push(stroke.s);
    dots++;
    paint(); marks();
  });
  paper.addEventListener('pointermove', e => {
    if (!stroke || e.pointerId !== stroke.id) return;
    const p = stroke.s[2], [x, y] = onPaper(e);
    if (dots >= B.DRAW.points || Math.hypot(x - p[p.length - 2], y - p[p.length - 1]) < 4) return;
    p.push(x, y);
    dots++;
    paint();
  });
  for (const type of ['pointerup', 'pointercancel']) paper.addEventListener(type, e => { if (stroke && e.pointerId === stroke.id) stroke = null; });
  $('drawUndo').addEventListener('click', () => { const s = art.pop(); if (s) dots -= s[2].length / 2; S.play('fold'); paint(); marks(); });
  $('drawClose').addEventListener('click', () => { S.play('fold'); panel('easel', false); making(); });
  $('drawDone').addEventListener('click', () => {
    if (!art.length) return;
    // Cut close round what she drew, leaving room for the card edge.
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const [, w, p] of art) for (let i = 0; i < p.length; i += 2) { const r = w / 2 + 10; x0 = Math.min(x0, p[i] - r); x1 = Math.max(x1, p[i] + r); y0 = Math.min(y0, p[i + 1] - r); y1 = Math.max(y1, p[i + 1] + r); }
    const d = { w: Math.min(B.DRAW.side, Math.ceil(x1 - x0)), h: Math.min(B.DRAW.side, Math.ceil(y1 - y0)), s: art.map(([c, w, p]) => [c, w, p.map((v, i) => Math.round(v - (i % 2 ? y0 : x0)))]) };
    panel('easel', false);
    S.play('snip');
    setTimeout(() => add({ d }), reduce ? 0 : 380);
  });
  paints();

  /* ---------- the grown-up's slip: words, name, and taking things away ---------- */
  let sure = null;
  function unsure() { sure = null; for (const id of ['dropPage', 'dropBook']) { $(id).classList.remove('sure'); $(id).textContent = id === 'dropPage' ? 'Remove this page' : 'Remove this book'; } }
  function keepWords() {
    const w = $('wordsIn').value.slice(0, B.MAX_WORDS), n = $('titleIn').value.slice(0, B.MAX_TITLE).trim();
    if (page().words !== w) page().words = w;
    book.title = n;
    save();
  }
  $('slip').addEventListener('click', () => {
    if (busy) return;
    pick(null); hint(null); unsure();
    $('wordsIn').value = page().words;
    $('titleIn').value = book.title;
    $('dropPage').hidden = book.pages.length < 2;
    panel('sheet', true);
    $('wordsIn').focus({ preventScroll: true });
  });
  for (const id of ['wordsIn', 'titleIn']) $(id).addEventListener('input', keepWords);
  function closeSheet() { document.activeElement.blur(); panel('sheet', false); scrollTo(0, 0); making(); }
  $('letter').addEventListener('submit', e => { e.preventDefault(); keepWords(); S.play('tap'); closeSheet(); });
  $('sheet').addEventListener('click', e => { if (e.target === $('sheet')) { keepWords(); closeSheet(); } });
  function twice(id, fn) {
    $(id).addEventListener('click', () => {
      if (sure === id) { unsure(); fn(); return; }
      unsure();
      sure = id;
      $(id).classList.add('sure');
      $(id).textContent = 'Tap again to remove';
    });
  }
  twice('dropPage', () => {
    book.pages.splice(at, 1);
    past = [];
    at = Math.min(at, book.pages.length - 1);
    save(); S.play('fold'); closeSheet();
    redraw(true);
    scene.progress(at, book.pages.length);
  });
  twice('dropBook', () => { books = books.filter(b => b !== book); save(); S.play('fold'); panel('sheet', false); shelf(); });

  /* ---------- story time ---------- */
  function words() {
    const end = isEnd(at), w = end ? 'The End' : page().words.trim(), el = $('words');
    el.textContent = w;
    el.hidden = !w;
    el.classList.toggle('end', end);
    // Big for a short line, smaller for a long page, and never tall enough to hide the pictures.
    el.style.fontSize = '';
    if (!end && w) {
      let size = 38;
      do { size -= 1; el.style.fontSize = size + 'px'; } while (size > 22 && el.offsetHeight > (size > 31 ? 150 : 196));
      if (el.offsetHeight > 240) el.textContent = w.replace(/\s+/g, ' ');
    }
    el.classList.remove('away');
    $('readPrev').hidden = at === 0;
    $('readNext').innerHTML = end ? ICON.tick : ICON.next;
    $('readNext').setAttribute('aria-label', end ? 'Finished' : 'Next page');
    if (end) S.play('end');
  }
  $('read').addEventListener('click', () => {
    if (busy) return;
    show('read');
    at = 0;
    scene.setSpread(spreadOf(page()), true);
    scene.progress(at, book.pages.length + 1);
    S.play('rise');
    setTimeout(() => { if (screen === 'read') scene.rise(); }, reduce ? 0 : 350);
    words();
  });
  function stopReading() {
    at = Math.min(at, book.pages.length - 1);
    show('make');
    scene.setSpread(spreadOf(page()), false);
    scene.progress(at, book.pages.length);
    making();
  }
  $('readBack').addEventListener('click', () => { if (!busy) { S.play('tap'); stopReading(); } });
  $('readPrev').addEventListener('click', () => { if (at > 0) turnTo(at - 1); });
  $('readNext').addEventListener('click', () => { if (busy) return; if (isEnd(at)) { S.play('fold'); shelf(); } else turnTo(at + 1); });

  function drawSound() { $('sound').innerHTML = soundOn ? ICON.soundOn : ICON.soundOff; $('sound').setAttribute('aria-pressed', soundOn); }
  $('sound').addEventListener('click', () => {
    soundOn = !soundOn;
    S.setOn(soundOn);
    try { localStorage.setItem(B.STORAGE.sound, soundOn ? 'on' : 'off'); } catch (e) {}
    drawSound();
    S.play('tap');
  });
  drawSound();
  addEventListener('keydown', e => {
    if (!$('sheet').hidden) { if (e.key === 'Escape') { keepWords(); closeSheet(); } return; }
    if (!$('easel').hidden) { if (e.key === 'Escape') $('drawClose').click(); return; }
    const go = { ArrowLeft: screen === 'read' ? 'readPrev' : 'prev', ArrowRight: screen === 'read' ? 'readNext' : 'next' }[e.key];
    if (go && screen !== 'shelf' && !$(go).hidden && !(screen === 'make' && e.key === 'ArrowRight' && at === book.pages.length - 1)) $(go).click();
  });

  /* ---------- the helping hand: after a quiet moment, it taps what to do next ---------- */
  let hintFor = null, hintTimer = 0, handAnim = null;
  function hint(target) {
    hintFor = target;
    clearTimeout(hintTimer);
    if (handAnim) { handAnim.cancel(); handAnim = null; }
    if (target) hintTimer = setTimeout(point, 3500);
  }
  function point() {
    const el = hintFor && hintFor();
    if (!el || !$('sheet').hidden || !$('easel').hidden) return;
    const r = el.getBoundingClientRect(), p = toStage(r.left + r.width / 2, r.top + r.height * 0.55);
    const spot = (dx, dy, k) => `translate(${p.x - 50 + dx}px, ${p.y - 6 + dy}px) scale(${k})`;
    handAnim = $('hand').animate(reduce
      ? [{ transform: spot(0, 0, 1), opacity: 0 }, { transform: spot(0, 0, 1), opacity: 1, offset: 0.2 }, { transform: spot(0, 0, 1), opacity: 1, offset: 0.8 }, { transform: spot(0, 0, 1), opacity: 0 }]
      : [{ transform: spot(26, 60, 1), opacity: 0 }, { transform: spot(0, 0, 1), opacity: 1, offset: 0.3 }, { transform: spot(0, 0, 0.9), opacity: 1, offset: 0.42 }, { transform: spot(0, 0, 1), opacity: 1, offset: 0.55 }, { transform: spot(0, 0, 0.9), opacity: 1, offset: 0.67 }, { transform: spot(0, 0, 1), opacity: 1, offset: 0.8 }, { transform: spot(20, 40, 1), opacity: 0 }], { duration: 1900, easing: 'ease-in-out' });
    handAnim.onfinish = () => { handAnim = null; hintTimer = setTimeout(point, 5000); };
  }
  stage.addEventListener('pointerdown', () => { if (hintFor) hint(hintFor); }, true);

  addEventListener('resize', fit);
  addEventListener('orientationchange', () => setTimeout(fit, 250));
  fit();
  shelf();
})();
