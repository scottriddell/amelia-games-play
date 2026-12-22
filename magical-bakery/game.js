/* Amelia's Magical Bakery: the screens. Customers order with pictures; Amelia mixes, pours or rolls,
   bakes and decorates; the customer eats it and loves it. No timers, no scores, nothing to lose.
   Rules and drawing: bakery.js (window.Bakery). Sounds: sound.js (window.BakerySound). Art frames: art.js. */
(() => {
  'use strict';
  const B = window.Bakery, S = window.BakerySound, ART = window.BakeryArt || { frames: {}, sizes: {}, geo: {} };
  const GEO = ART.geo || {};
  const $ = id => document.getElementById(id);
  const pic = B.pic;
  const stage = $('stage');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rand = (a, b) => a + Math.random() * (b - a);
  const pickOne = list => list[Math.floor(Math.random() * list.length)];

  /* ---------- saves ---------- */
  const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
  let book = B.normaliseBook(read(B.STORAGE.book));
  let album = B.normaliseAlbum(read(B.STORAGE.album));
  let soundOn = true;
  try { soundOn = localStorage.getItem(B.STORAGE.sound) !== 'off'; } catch (e) {}
  S.setOn(soundOn);
  const saveBook = () => write(B.STORAGE.book, book);
  function saveAlbum() {
    // If the browser is full, quietly let the oldest photos go rather than lose the newest.
    while (!write(B.STORAGE.album, album) && album.length > 1) album = album.slice(1);
  }

  /* ---------- icons (UI chrome only; game things are painted) ---------- */
  const ICON = {
    home: '<svg viewBox="0 0 24 24"><path d="M3 11.5 12 3.5l9 8M5.5 9.8V20h5v-6h3v6h5V9.8" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    back: '<svg viewBox="0 0 24 24"><path d="M14.5 5 7.5 12l7 7" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    next: '<svg viewBox="0 0 24 24"><path d="M5 12h12.5M12 5.5 18.5 12 12 18.5" fill="none" stroke="#FFFFFF" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    tick: '<svg viewBox="0 0 24 24"><path d="M4.5 12.5 9.5 17.5 19.5 6.5" fill="none" stroke="#FFFFFF" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    soundOn: '<svg viewBox="0 0 24 24"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor"/><path d="M15.5 9a4.5 4.5 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
    soundOff: '<svg viewBox="0 0 24 24"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor"/><path d="M16 9.5l5 5M21 9.5l-5 5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
    undo: '<svg viewBox="0 0 24 24"><path d="M8.5 6.5 4 11l4.5 4.5" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M4.5 11H14a5.5 5.5 0 0 1 0 11h-3" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/></svg>',
    clear: '<svg viewBox="0 0 24 24"><path d="M6 8h12l-1 12.5H7z" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/><path d="M4 8h16M9.5 8V5h5v3M10 11.5v6M14 11.5v6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>',
    none: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8" fill="none" stroke="#C9A99A" stroke-width="2.4"/><path d="M6.5 17.5 17.5 6.5" stroke="#C9A99A" stroke-width="2.4" stroke-linecap="round"/></svg>',
    friends: '<svg viewBox="0 0 24 24"><circle cx="8" cy="9" r="3.6" fill="currentColor"/><circle cx="16.5" cy="9.5" r="3" fill="currentColor"/><path d="M2 20c0-4 2.7-6.5 6-6.5s6 2.5 6 6.5zM13.5 20c.2-2.2-.4-4.1-1.5-5.4 1.2-.8 2.6-1.1 4.5-1.1 3 0 5.5 2.3 5.5 6.5z" fill="currentColor"/></svg>',
    magic: '<svg viewBox="0 0 24 24"><path d="M4 20 14 10" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><path d="M16 2.5l1.2 3.3 3.3 1.2-3.3 1.2L16 11.5l-1.2-3.3L11.5 7l3.3-1.2zM7 3l.7 1.8 1.8.7-1.8.7L7 8l-.7-1.8L4.5 5.5l1.8-.7zM20 13l.6 1.6 1.6.6-1.6.6L20 17.4l-.6-1.6-1.6-.6 1.6-.6z" fill="#F2B632"/></svg>',
    recipes: '<svg viewBox="0 0 24 24"><path d="M4 5.5C7 4 9.5 4 12 5.8 14.5 4 17 4 20 5.5V19c-3-1.4-5.5-1.4-8 .5-2.5-1.9-5-1.9-8-.5z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/><path d="M12 6v13" stroke="currentColor" stroke-width="2"/></svg>',
    photos: '<svg viewBox="0 0 24 24"><rect x="3" y="6.5" width="18" height="13" rx="3" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M8.5 6.5 10 4h4l1.5 2.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/><circle cx="12" cy="13" r="3.4" fill="none" stroke="currentColor" stroke-width="2.2"/></svg>',
    heart: '<svg viewBox="0 0 24 24"><path d="M12 20.5C4.5 15.5 3 11 4.6 7.8 6.3 4.6 10.3 4.6 12 7.6c1.7-3 5.7-3 7.4.2 1.6 3.2.1 7.7-7.4 12.7z" fill="#FF7BA9" stroke="#C94A74" stroke-width="1.2"/></svg>',
    hand: '<svg viewBox="0 0 120 140"><path d="M50 6c8 0 13 6 13 14v40l6-2c8-2 14 2 15 9v2c6-3 13-1 15 6v2c6-2 12 2 12 10v18c0 20-14 32-34 32H64c-15 0-25-7-33-19L13 86c-4-6-3-13 3-16 6-2 12 1 16 7l5 8V20c0-8 5-14 13-14z" fill="#FFFFFF" stroke="#4A2E25" stroke-width="5" stroke-linejoin="round"/><path d="M63 60v24M84 67v18M99 75v13" stroke="#4A2E25" stroke-width="4" stroke-linecap="round" opacity="0.5"/></svg>',
  };
  const icon = (el, name) => { el.innerHTML = ICON[name]; };

  /* ---------- the stage: 900 tall, 1200-1600 wide, scaled to fit ---------- */
  let W = 1200, scale = 1;
  function fit() {
    // Phones and tablets report the width of the widest thing on the page as innerWidth, and the stage is 1200
    // before it is scaled. clientWidth is the real screen; the height keeps the same proportion.
    const vw = document.documentElement.clientWidth || innerWidth || 1200;
    const vh = innerWidth ? (innerHeight * vw) / innerWidth : 900;
    W = Math.max(1200, Math.min(1600, Math.round(900 * vw / vh)));
    scale = Math.min(vw / W, vh / 900);
    stage.style.width = W + 'px';
    stage.style.transform = `translate(${((vw - W * scale) / 2).toFixed(1)}px, ${((vh - 900 * scale) / 2).toFixed(1)}px) scale(${scale.toFixed(5)})`;
  }
  addEventListener('resize', fit);
  addEventListener('orientationchange', () => setTimeout(fit, 250));
  fit();
  // Pointer position in the centred 1200 x 900 safe area.
  function toSafe(e) {
    const r = stage.getBoundingClientRect();
    return { x: (e.clientX - r.left) / scale - (W - 1200) / 2, y: (e.clientY - r.top) / scale };
  }
  // Centre of an element in safe coordinates.
  function centreOf(el) {
    const r = el.getBoundingClientRect(), s = stage.getBoundingClientRect();
    return { x: (r.left + r.width / 2 - s.left) / scale - (W - 1200) / 2, y: (r.top + r.height / 2 - s.top) / scale };
  }
  const toStageX = x => x + (W - 1200) / 2;
  // Chrome treats a finger that lifts mid-flick (a quick stir or roll) as a fling, then swallows the
  // next tap as the one that "stops" it, even where nothing can scroll. Claiming the finger's moves
  // prevents that (and stray pinch zooms). The decoration tray is the one thing that scrolls.
  document.addEventListener('touchmove', e => {
    const t = e.target;
    const scrollsTray = t.closest && t.closest('#tray') && !t.closest('.tray-item');
    if (e.cancelable && !scrollsTray) e.preventDefault();
  }, { passive: false });

  /* ---------- screens ---------- */
  const BG = { title: 'bg-title', counter: 'bg-shop', book: 'bg-book' };
  let screen = '', run = 0;
  const alive = token => token === run;
  const wait = ms => new Promise(r => setTimeout(r, ms));
  function show(name) {
    run++;
    cancelHint();
    endDrag();
    S.stopHum();
    for (const s of document.querySelectorAll('.screen')) s.classList.toggle('on', s.id === 's-' + name);
    const bg = `url(${pic(BG[name] || 'bg-kitchen')})`;
    $('bg').style.backgroundImage = bg;
    $('backdrop').style.backgroundImage = bg;
    screen = name;
    $('back').hidden = name === 'title';
    $('back').classList.remove('sure');
    $('ticket').hidden = !(mode === 'order' && order && ['pick', 'mix', 'shape', 'bake', 'deco'].includes(name));
    $('fx').textContent = '';
    return run;
  }

  /* ---------- the helping hand (shows what to do, no reading needed) ---------- */
  let hintSpec = null, hintTimer = 0, handAnim = null;
  const hand = $('hand');
  icon(hand, 'hand');
  function hint(spec, delay) {
    hintSpec = spec;
    armHint(delay == null ? 3200 : delay);
  }
  function armHint(delay) {
    clearTimeout(hintTimer);
    if (handAnim) { handAnim.cancel(); handAnim = null; }
    hand.style.opacity = 0;
    if (!hintSpec) return;
    hintTimer = setTimeout(playHint, delay == null ? 5200 : delay);
  }
  function cancelHint() { hintSpec = null; armHint(); }
  // The fingertip is at (50, 6) in the 120 x 140 hand.
  const handAt = (x, y, extra) => `translate(${toStageX(x) - 50}px, ${y - 6}px) ${extra || ''}`;
  function playHint() {
    const h = typeof hintSpec === 'function' ? hintSpec() : hintSpec;
    if (!h) return;
    let frames;
    if (h.tap) {
      const [x, y] = h.tap;
      frames = [
        { transform: handAt(x + 30, y + 60), opacity: 0 }, { transform: handAt(x, y), opacity: 1, offset: 0.3 },
        { transform: handAt(x, y, 'scale(0.9)'), opacity: 1, offset: 0.42 }, { transform: handAt(x, y), opacity: 1, offset: 0.55 },
        { transform: handAt(x, y, 'scale(0.9)'), opacity: 1, offset: 0.67 }, { transform: handAt(x, y), opacity: 1, offset: 0.8 },
        { transform: handAt(x + 20, y + 40), opacity: 0 },
      ];
    } else if (h.drag) {
      const [[x1, y1], [x2, y2]] = h.drag;
      frames = [
        { transform: handAt(x1, y1 + 30), opacity: 0 }, { transform: handAt(x1, y1), opacity: 1, offset: 0.18 },
        { transform: handAt(x1, y1, 'scale(0.92)'), opacity: 1, offset: 0.28 }, { transform: handAt(x2, y2, 'scale(0.92)'), opacity: 1, offset: 0.75 },
        { transform: handAt(x2, y2), opacity: 1, offset: 0.85 }, { transform: handAt(x2, y2 - 30), opacity: 0 },
      ];
    } else if (h.circle) {
      const [cx, cy, rx, ry] = h.circle;
      frames = [];
      for (let i = 0; i <= 24; i++) {
        const a = (i / 24) * Math.PI * 4;
        frames.push({ transform: handAt(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, 'scale(0.94)'), opacity: i === 0 || i === 24 ? 0 : 1, offset: i / 24 });
      }
    } else if (h.rub) {
      const [cx, cy, dx] = h.rub;
      frames = [{ transform: handAt(cx - dx, cy), opacity: 0 }];
      for (let i = 1; i < 8; i++) frames.push({ transform: handAt(cx + (i % 2 ? dx : -dx), cy, 'scale(0.94)'), opacity: 1, offset: i / 8 });
      frames.push({ transform: handAt(cx, cy), opacity: 0 });
    }
    if (!frames) return;
    if (reduce) frames = frames.map(f => Object.assign({}, f, { transform: frames[Math.floor(frames.length / 2)].transform }));
    handAnim = hand.animate(frames, { duration: h.circle || h.rub ? 2600 : 1900, easing: 'ease-in-out' });
    handAnim.onfinish = () => { hand.style.opacity = 0; handAnim = null; hintTimer = setTimeout(playHint, 4200); };
  }
  // Any touch restarts the wait before the hand shows again.
  stage.addEventListener('pointerdown', () => { if (hintSpec) armHint(); }, true);

  /* ---------- little effects (all in stage coordinates) ---------- */
  const PARTS = {
    heart: c => `<svg viewBox="-12 -12 24 24" width="40" height="40"><path d="M0 9C-9 3-10-3-7-6-4-9 0-7 0-4c0-3 4-5 7-2 3 3 2 9-7 15z" fill="${c || '#FF7BA9'}"/></svg>`,
    star: c => `<svg viewBox="-12 -12 24 24" width="40" height="40"><path d="M0-11 3-3.5 11-3 5 2 7 10 0 5.5-7 10-5 2-11-3-3-3.5z" fill="${c || '#FFD045'}"/></svg>`,
    spark: c => `<svg viewBox="-12 -12 24 24" width="34" height="34"><path d="M0-11 2.4-2.4 11 0 2.4 2.4 0 11-2.4 2.4-11 0-2.4-2.4z" fill="${c || '#FFFFFF'}"/></svg>`,
    bubble: () => '<svg viewBox="-12 -12 24 24" width="46" height="46"><circle r="10" fill="rgba(190,230,255,0.35)" stroke="rgba(120,190,235,0.9)" stroke-width="1.2"/><circle cx="-4" cy="-4" r="2.6" fill="#FFFFFF" opacity="0.9"/></svg>',
    flower: c => `<svg viewBox="-12 -12 24 24" width="40" height="40"><g fill="${c || '#FFB3CB'}"><circle cx="0" cy="-6" r="4.6"/><circle cx="5.7" cy="-1.9" r="4.6"/><circle cx="3.5" cy="4.9" r="4.6"/><circle cx="-3.5" cy="4.9" r="4.6"/><circle cx="-5.7" cy="-1.9" r="4.6"/></g><circle r="3.4" fill="#FFD045"/></svg>`,
    puff: c => `<svg viewBox="-12 -12 24 24" width="60" height="60"><g fill="${c || '#FFFFFF'}" opacity="0.85"><circle cx="-4" cy="1" r="6"/><circle cx="3" cy="-2" r="6.5"/><circle cx="4" cy="4" r="5"/></g></svg>`,
    crumb: c => `<svg viewBox="-6 -6 12 12" width="16" height="16"><path d="M-4-2 0-5 4-3 5 2 1 5-4 3z" fill="${c || '#D9A066'}"/></svg>`,
    note: c => `<svg viewBox="-12 -12 24 24" width="40" height="40"><path d="M-2 6a4 3 0 1 1-1-5V-9l10-2v12a4 3 0 1 1-1-5v-5l-8 1.6V6z" fill="${c || '#B79CF0'}"/></svg>`,
    moon: c => `<svg viewBox="-12 -12 24 24" width="40" height="40"><path d="M3-10a10 10 0 1 0 7 15A8 8 0 0 1 3-10z" fill="${c || '#FFE9A8'}"/></svg>`,
    rainbow: () => '<svg viewBox="-24 -14 48 28" width="90" height="52"><g fill="none" stroke-width="3.4" stroke-linecap="round"><path d="M-20 12a20 20 0 0 1 40 0" stroke="#FF8FA8"/><path d="M-16 12a16 16 0 0 1 32 0" stroke="#FFC86B"/><path d="M-12 12a12 12 0 0 1 24 0" stroke="#FFE27A"/><path d="M-8 12a8 8 0 0 1 16 0" stroke="#8EDB9E"/><path d="M-4 12a4 4 0 0 1 8 0" stroke="#7CC8F0"/></g></svg>',
  };
  // Particles fly out from (x, y) in safe coordinates. opts: n, kind, colours, spread, rise, size, dur.
  function burst(x, y, kind, opts) {
    const o = Object.assign({ n: 10, spread: 120, rise: 60, dur: 1300, size: 1 }, opts || {});
    const fx = $('fx');
    for (let i = 0; i < o.n; i++) {
      const el = document.createElement('div');
      el.className = 'p';
      el.innerHTML = PARTS[kind] ? PARTS[kind](o.colours ? pickOne(o.colours) : null) : '';
      fx.appendChild(el);
      const a = rand(0, Math.PI * 2), d = rand(o.spread * 0.4, o.spread);
      const sx = toStageX(x) - 20, sy = y - 20, ex = sx + Math.cos(a) * d, ey = sy + Math.sin(a) * d * 0.7 - o.rise;
      const sz = o.size * rand(0.7, 1.2);
      const frames = reduce
        ? [{ transform: `translate(${ex}px, ${ey}px) scale(${sz})`, opacity: 0 }, { transform: `translate(${ex}px, ${ey}px) scale(${sz})`, opacity: 1, offset: 0.3 }, { transform: `translate(${ex}px, ${ey}px) scale(${sz})`, opacity: 0 }]
        : [{ transform: `translate(${sx}px, ${sy}px) scale(${sz * 0.3}) rotate(0deg)`, opacity: 0 }, { transform: `translate(${(sx + ex) / 2}px, ${(sy + ey) / 2 - 20}px) scale(${sz}) rotate(${rand(-40, 40)}deg)`, opacity: 1, offset: 0.35 },
          { transform: `translate(${ex}px, ${ey}px) scale(${sz * 0.9}) rotate(${rand(-60, 60)}deg)`, opacity: 0 }];
      const an = el.animate(frames, { duration: o.dur * rand(0.8, 1.2), easing: 'cubic-bezier(.2,.7,.3,1)', delay: (o.stagger || 0) * i });
      an.onfinish = () => el.remove();
    }
  }
  // Things drifting up from a spot (steam, bubbles, notes).
  function drift(x, y, kind, opts) {
    const o = Object.assign({ n: 6, every: 160, height: 260, dur: 2200, wobble: 30, size: 1 }, opts || {});
    const fx = $('fx');
    for (let i = 0; i < o.n; i++) {
      const el = document.createElement('div');
      el.className = 'p';
      el.innerHTML = PARTS[kind] ? PARTS[kind](o.colours ? pickOne(o.colours) : null) : '';
      el.style.opacity = 0;
      fx.appendChild(el);
      const sx = toStageX(x + rand(-o.wobble, o.wobble)) - 20, sy = y - 20, sz = o.size * rand(0.7, 1.15);
      const frames = [{ transform: `translate(${sx}px, ${sy}px) scale(${sz * 0.5})`, opacity: 0 },
        { transform: `translate(${sx + rand(-20, 20)}px, ${sy - o.height * 0.4}px) scale(${sz})`, opacity: 0.95, offset: 0.3 },
        { transform: `translate(${sx + rand(-40, 40)}px, ${sy - o.height}px) scale(${sz * 1.1})`, opacity: 0 }];
      const an = el.animate(reduce ? frames.map(f => Object.assign({}, f, { transform: frames[1].transform })) : frames,
        { duration: o.dur * rand(0.85, 1.15), delay: i * o.every, easing: 'ease-out' });
      an.onfinish = () => el.remove();
    }
  }
  function flash() {
    const f = $('flash');
    f.classList.remove('go'); void f.offsetWidth; f.classList.add('go');
  }

  /* ---------- sound button ---------- */
  function showSound() {
    icon($('sound'), soundOn ? 'soundOn' : 'soundOff');
    $('sound').setAttribute('aria-pressed', String(soundOn));
    $('sound').setAttribute('aria-label', soundOn ? 'Sound on' : 'Sound off');
  }
  $('sound').addEventListener('click', () => {
    soundOn = !soundOn;
    S.setOn(soundOn);
    try { localStorage.setItem(B.STORAGE.sound, soundOn ? 'on' : 'off'); } catch (e) {}
    showSound();
    S.play('tap');
  });

  /* ---------- picture helpers ---------- */
  const custSrc = (id, mood) => pic(`cust-${id}-${mood}`);
  const custOf = id => B.byId(B.CUSTOMERS, id) || B.CUSTOMERS[0];
  let uidSeq = 0;
  const uid = p => `${p}${++uidSeq}`;
  // Treat SVG sized to its own frame (used everywhere a treat is shown).
  // view: a viewBox, or 'fit' to frame the treat and its decorations snugly.
  function treatSvg(t, opts, view) {
    const vb = view === 'fit' ? B.treatBox(t) : view || '0 0 500 500';
    return `<svg viewBox="${vb}" aria-hidden="true">${B.renderTreat(t, uid('t'), opts)}</svg>`;
  }
  function partsHtml(parts, okList) {
    return parts.map((p, i) => `<div class="part${okList && okList[i] ? ' ok' : ''}">${B.partIcon(p, uid('pi'))}</div>`).join('');
  }

  /* ---------- game state ---------- */
  let mode = 'order';      // order (customers) or free (bake anything)
  let order = null;        // what the customer asked for
  let treat = null;        // the treat being made
  let lastCust = null;
  let guest = null;        // who will eat it

  /* ---------- title ---------- */
  function enterTitle() {
    show('title');
    order = null;
    // Her last three bakes stand on the painted window shelf: [centre x, shelf y, width] in the safe area.
    const win = $('window');
    const g = GEO.window || [600, 520, 380];
    const size = Math.min(130, Math.floor((g[2] - 16) / 3));
    Object.assign(win.style, { left: (g[0] - g[2] / 2) + 'px', top: (g[1] - size) + 'px', width: g[2] + 'px', height: size + 'px' });
    win.style.setProperty('--tw', size + 'px');
    win.innerHTML = album.slice(-3).reverse()
      .map(p => treatSvg(p.t, { still: true }, 'fit').replace('<svg ', '<svg preserveAspectRatio="xMidYMax meet" ')).join('');
    if (!book.bakes) hint({ tap: [centreOf($('goShop')).x, centreOf($('goShop')).y] }, 2600);
  }
  $('goShop').addEventListener('click', () => { S.play('door'); mode = 'order'; newCustomer(); });
  $('goFree').addEventListener('click', () => { S.play('pick'); mode = 'free'; order = null; goPick(); });
  $('goBook').addEventListener('click', () => { S.play('page'); openBook('friends'); });
  icon($('home'), 'home');
  icon($('back'), 'back');
  showSound();

  /* ---------- the counter: a customer arrives and orders with pictures ---------- */
  const custEl = $('cust'), custImg = $('custImg');
  // Every pose of a customer shares one picture size and a feet point (from the art tool),
  // so they all stand in the same place behind the counter and swapping moods never jumps.
  const CUST_H = 540, CUST_K = CUST_H / 900;   // a waiting customer is 540 stage pixels tall
  const counterTop = () => (GEO.counterY ? GEO.counterY * 900 / 928 : 600);
  function placeCustomer(id) {
    const a = (ART.cust && ART.cust[id]) || [460, 900, 230, 900];
    const feetY = counterTop() + 200;   // feet hidden behind the counter, head and paws above it
    Object.assign(custEl.style, {
      width: (a[0] * CUST_K).toFixed(1) + 'px', height: (a[1] * CUST_K).toFixed(1) + 'px',
      left: (600 - a[2] * CUST_K).toFixed(1) + 'px', top: (feetY - a[3] * CUST_K).toFixed(1) + 'px',
    });
    const tap = $('custTap');
    tap.style.top = (feetY - CUST_H) + 'px';
    tap.style.height = (counterTop() - (feetY - CUST_H)) + 'px';
    // The served treat sits on the counter top, its base about 40px in front of the back edge.
    $('served').style.top = (counterTop() + 40 - 0.38 * 300).toFixed(1) + 'px';
  }
  function setMood(mood) {
    if (!guest) return;
    custImg.src = custSrc(guest, mood);
    custImg.alt = '';
  }
  // Load every pose of the next customer early so mood changes are instant.
  function preloadCustomer(id) {
    for (const m of B.MOODS) { const im = new Image(); im.src = custSrc(id, m); }
  }
  async function newCustomer() {
    order = B.makeOrder(Math.random, book.orders, lastCust);
    lastCust = order.cust;
    guest = order.cust;
    const my = show('counter');
    resetCounter();
    await customerArrives(my);
    if (!alive(my)) return;
    await showBubble(my);
    if (!alive(my)) return;
    $('bakeGo').hidden = false;
    hint({ tap: [1200 - 145, 900 - 125] }, 3000);
  }
  function resetCounter() {
    $('bubble').hidden = true;
    $('bubble').innerHTML = '';
    $('served').hidden = true;
    $('friends').hidden = true;
    $('bakeGo').hidden = true;
    $('nextBell').hidden = true;
    custEl.hidden = true;
  }
  async function customerArrives(my) {
    placeCustomer(guest);
    preloadCustomer(guest);
    setMood('wait');
    custEl.className = '';
    custEl.hidden = false;
    void custEl.offsetWidth;
    custEl.className = 'walk-in';
    S.play('door');
    await wait(reduce ? 200 : 1450);
    if (!alive(my)) return;
    custEl.className = 'bob';
    S.play('hello', custOf(guest).voice);
  }
  async function showBubble(my) {
    const bub = $('bubble');
    bub.innerHTML = '';
    bub.hidden = false;
    const parts = B.orderParts(order);
    bub.setAttribute('aria-label', 'Order: ' + parts.map(p => partName(p)).join(', '));
    for (const p of parts) {
      const d = document.createElement('div');
      d.className = 'part pop';
      d.innerHTML = B.partIcon(p, uid('ob'));
      bub.appendChild(d);
      S.play('pop');
      await wait(reduce ? 60 : 380);
      if (!alive(my)) return;
    }
  }
  function partName(p) {
    if (p.kind === 'type') return (p.shape ? B.byId(B.SHAPES, p.shape).name + ' ' : '') + B.byId(B.TREATS, p.id).name;
    if (p.kind === 'icing') return B.byId(B.ICINGS, p.id).name + ' icing';
    if (p.kind === 'flavour') return B.byId(B.FLAVOURS, p.id).name;
    if (p.kind === 'magic') return B.byId(B.MAGIC, p.id).name;
    return (B.byId(B.ITEMS, p.id) || { name: p.id }).name;
  }
  $('custTap').addEventListener('click', () => {
    if (custEl.hidden || !guest) return;
    custEl.classList.remove('hop'); void custEl.offsetWidth; custEl.classList.add('hop');
    S.play('hello', custOf(guest).voice);
    const c = centreOf(custEl);
    burst(c.x, c.y - 120, 'heart', { n: 3, spread: 70, rise: 50 });
  });
  icon($('bakeGo'), 'next');
  $('bakeGo').addEventListener('click', () => { S.play('pick'); goPick(); });
  $('nextBell').addEventListener('click', () => { S.play('door'); newCustomer(); });

  // The order ticket follows Amelia into the kitchen.
  function showTicket() {
    const tk = $('ticket');
    if (mode !== 'order' || !order) { tk.hidden = true; return; }
    const parts = B.orderParts(order);
    const m = treat ? B.matchOrder(order, treat).checks.map(c => c.ok) : [];
    tk.innerHTML = `<img src="${custSrc(order.cust, 'wait')}" alt="">` + partsHtml(parts, m);
  }

  /* ---------- pick a treat ---------- */
  function goPick() {
    show('pick');
    treat = null;
    showTicket();
    $('ticket').hidden = mode !== 'order';
    const row = $('pickRow');
    row.innerHTML = '';
    for (const t of B.TREATS) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'pickCard' + (order && order.type === t.id ? ' wanted' : '');
      // Each card shows the treat iced, the way it can end up (biscuits stay plain so they read as biscuits).
      const sample = B.newTreat(t.id);
      if (t.id === 'biscuit') sample.shape = order && order.shape ? order.shape : 'heart';
      sample.icing = { cupcake: 'pink', cake: 'white', doughnut: 'chocolate' }[t.id] || null;
      b.innerHTML = treatSvg(sample, { still: true }, 'fit') + `<span>${t.name}</span>`;
      b.setAttribute('aria-label', t.name);
      b.addEventListener('click', () => {
        treat = B.newTreat(t.id);
        if (t.id === 'biscuit' && order && order.shape) treat.shape = order.shape;
        S.play('pick');
        goMix();
      });
      row.appendChild(b);
    }
    const wanted = row.querySelector('.wanted') || row.firstChild;
    hint(() => { const c = centreOf(wanted); return { tap: [c.x, c.y] }; }, 2800);
  }

  /* ---------- mixing: four basics, flavours, one magic, then stir ---------- */
  const mix = { basics: new Set(), stir: 0, smooth: false, angle: 0 };
  const BOWL = () => GEO.bowl || { cx: 235, cy: 128, rx: 172, ry: 62 };
  function goMix() {
    const my = show('mix');
    showTicket();
    mix.basics = new Set();
    mix.stir = 0;
    mix.smooth = false;
    mix.angle = 0;
    $('mixNext').hidden = true;
    $('spoon').hidden = true;
    buildShelves();
    drawBowl();
    mixHint();
    return my;
  }
  function ingButton(cls, src, label, onAdd) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'ing ' + cls;
    b.setAttribute('aria-label', label);
    b.innerHTML = `<img src="${src}" alt="">`;
    dragToBowl(b, src, onAdd);
    return b;
  }
  function buildShelves() {
    const basics = $('basics'), flavours = $('flavours'), magic = $('magicShelf');
    basics.innerHTML = ''; flavours.innerHTML = ''; magic.innerHTML = '';
    for (const it of B.BASICS) basics.appendChild(ingButton('basic', pic('ing-' + it.id), it.name, () => addBasic(it.id)));
    for (const f of B.FLAVOURS) {
      const b = ingButton('flavour', pic(f.img), f.name, () => addFlavour(f.id));
      const blob = document.createElement('span');
      blob.className = 'blob';
      blob.style.background = f.batter;
      b.prepend(blob);
      b.dataset.id = f.id;
      flavours.appendChild(b);
    }
    for (const m of B.MAGIC) {
      const b = ingButton('magic', pic('magic-' + m.id), m.name, () => addMagic(m.id));
      b.dataset.id = m.id;
      magic.appendChild(b);
    }
    refreshShelves();
  }
  function refreshShelves() {
    for (const b of $('basics').children) {
      const id = b.getAttribute('aria-label').toLowerCase();
      b.classList.toggle('used', mix.basics.has(id));
      b.disabled = mix.basics.has(id);
    }
    for (const b of $('flavours').children) {
      b.classList.toggle('used', treat.flavours.includes(b.dataset.id));
      b.setAttribute('aria-pressed', String(treat.flavours.includes(b.dataset.id)));
    }
    for (const b of $('magicShelf').children) {
      b.classList.toggle('used', !!treat.magic && treat.magic !== b.dataset.id);
      b.setAttribute('aria-pressed', String(treat.magic === b.dataset.id));
    }
    const allBasics = mix.basics.size === B.BASICS.length;
    for (const b of $('basics').children) b.classList.toggle('glow', !allBasics && !b.disabled);
  }
  function mixHint() {
    hint(() => {
      const missing = [...$('basics').children].find(b => !b.disabled);
      const bowl = centreOf($('bowlWrap'));
      if (missing) { const c = centreOf(missing); return { drag: [[c.x, c.y], [bowl.x, bowl.y - 40]] }; }
      if (!mix.smooth) return { circle: [bowl.x, bowl.y - 50, 120, 40] };
      return { tap: [1200 - 125, 900 - 121] };
    }, 2600);
  }
  // Drag (or tap) an ingredient into the bowl.
  function dragToBowl(btn, src, onAdd) {
    let start = null, moved = false, ghost = null;
    btn.addEventListener('pointerdown', e => {
      if (btn.disabled) return;
      start = toSafe(e); moved = false;
      try { btn.setPointerCapture(e.pointerId); } catch (err) {}
    });
    btn.addEventListener('pointermove', e => {
      if (!start) return;
      const p = toSafe(e);
      if (!moved && Math.hypot(p.x - start.x, p.y - start.y) > 14) {
        moved = true;
        ghost = beginDrag(`<img src="${src}" alt="">`, 130);
        S.play('pick');
      }
      if (moved) moveDrag(p);
    });
    const finish = e => {
      if (!start) return;
      const p = toSafe(e), wasMoved = moved;
      start = null; moved = false;
      if (wasMoved) {
        const bowl = centreOf($('bowlWrap'));
        const inBowl = Math.abs(p.x - bowl.x) < 250 && Math.abs(p.y - bowl.y) < 190;
        endDrag();
        ghost = null;
        if (inBowl) onAdd(p);
        else S.play('remove');
      }
    };
    btn.addEventListener('pointerup', finish);
    btn.addEventListener('pointercancel', () => { start = null; moved = false; endDrag(); });
    // A tap (or Enter / Space) flies it into the bowl.
    btn.addEventListener('click', () => {
      if (btn.disabled || btn.dataset.justDragged) return;
      flyToBowl(src, centreOf(btn), () => onAdd(null));
    });
  }
  function flyToBowl(src, from, done) {
    const bowl = centreOf($('bowlWrap'));
    const el = document.createElement('div');
    el.className = 'p';
    el.innerHTML = `<img src="${src}" alt="" style="width:120px;height:120px;object-fit:contain">`;
    $('fx').appendChild(el);
    const sx = toStageX(from.x) - 60, sy = from.y - 60, ex = toStageX(bowl.x) - 60, ey = bowl.y - 150;
    const an = el.animate([
      { transform: `translate(${sx}px, ${sy}px) scale(1)` },
      { transform: `translate(${(sx + ex) / 2}px, ${Math.min(sy, ey) - 90}px) scale(1.1) rotate(-12deg)`, offset: 0.5 },
      { transform: `translate(${ex}px, ${ey}px) scale(0.9) rotate(-35deg)` },
    ], { duration: reduce ? 120 : 520, easing: 'cubic-bezier(.4,.1,.4,1)' });
    an.onfinish = () => { el.remove(); done(); };
  }
  function addBasic(id) {
    if (mix.basics.has(id)) return;
    mix.basics.add(id);
    mix.smooth = false;
    mix.stir = Math.min(mix.stir, 0.35);
    S.play(id);
    const bowl = centreOf($('bowlWrap'));
    if (id === 'flour') burst(bowl.x, bowl.y - 70, 'puff', { n: 8, spread: 110, rise: 50, colours: ['#FFFFFF', '#FBF5EC'] });
    if (id === 'sugar') burst(bowl.x, bowl.y - 70, 'spark', { n: 8, spread: 90, rise: 40, colours: ['#FFFFFF', '#FFF4C8'] });
    if (id === 'egg') burst(bowl.x, bowl.y - 60, 'crumb', { n: 5, spread: 60, rise: 20, colours: ['#FFFFFF', '#F2E6D8'] });
    if (id === 'milk') drift(bowl.x, bowl.y - 40, 'bubble', { n: 4, every: 120, height: 90, size: 0.6 });
    drawBowl();
    refreshShelves();
    afterAdd();
  }
  function addFlavour(id) {
    if (treat.flavours.includes(id)) return;
    if (treat.flavours.length >= B.MAX_FLAVOURS) treat.flavours.shift();
    treat.flavours.push(id);
    mix.smooth = false;
    mix.stir = Math.min(mix.stir, 0.5);
    S.play('flavour');
    const bowl = centreOf($('bowlWrap'));
    burst(bowl.x, bowl.y - 60, 'spark', { n: 7, spread: 90, colours: [B.batterColour([id]), '#FFFFFF'] });
    drawBowl();
    refreshShelves();
    afterAdd();
  }
  function addMagic(id) {
    if (treat.magic === id) return;
    treat.magic = id;
    mix.smooth = false;
    mix.stir = Math.min(mix.stir, 0.5);
    const m = B.byId(B.MAGIC, id);
    S.play('magic');
    const bowl = centreOf($('bowlWrap'));
    burst(bowl.x, bowl.y - 80, 'star', { n: 12, spread: 170, rise: 90, colours: [m.c, m.glow, '#FFFFFF'] });
    flash();
    drawBowl();
    refreshShelves();
    afterAdd();
  }
  function afterAdd() {
    showTicket();
    $('mixNext').hidden = true;
    if (mix.basics.size === B.BASICS.length) $('spoon').hidden = false;
    placeSpoon(null);
    mixHint();
  }
  // The painted batter is one pale round picture, tinted to the flavour colour with the same
  // gradient-map trick as the sponges, then squashed into the bowl's (or tin's) opening.
  function batterFilter(id, colour) {
    const stops = [B.mix(colour, '#6A3A2E', 0.3), B.mix(colour, '#6A3A2E', 0.06), colour, B.mix(colour, '#FFFFFF', 0.62)];
    return B.mapFilter(id, stops, ART.tones['batter-top']);
  }
  // A round patch of batter of radius r, centred on 0,0 (callers place it with a transform).
  const batterImg = (r, filterId) =>
    `<image href="${pic('batter-top')}" x="${-r}" y="${-r}" width="${r * 2}" height="${r * 2}" filter="url(#${filterId})"/>`;
  // Where each basic lands in the bowl, from the middle of the opening (they swirl round as you stir).
  const LUMPS = [['flour', -112, -8], ['sugar', 108, -14], ['milk', -48, 34], ['egg', 58, 26]];
  const FLAVOUR_AT = [[-150, 30], [150, 34]];
  function lumpSize(id) {
    const s = ART.sizes['lump-' + id] || [300, 220], k = 128 / Math.max(s[0], s[1]);
    return [s[0] * k, s[1] * k];
  }
  // What is in the bowl, drawn over the painted bowl: built when something goes in...
  function drawBowl() {
    const b = BOWL(), t = treat || { flavours: [], magic: null };
    let s = `<defs><clipPath id="bowlClip"><ellipse cx="${b.cx}" cy="${b.cy}" rx="${b.rx}" ry="${b.ry}"/></clipPath>` +
      batterFilter('batF', B.batterColour(t.flavours)) +
      t.flavours.map((f, i) => batterFilter('flvF' + i, B.byId(B.FLAVOURS, f).batter)).join('') + '</defs>';
    if (mix.basics.size || t.flavours.length || t.magic) {
      s += `<g clip-path="url(#bowlClip)"><g id="batterG">${batterImg(b.rx, 'batF')}</g></g>`;
      t.flavours.forEach((f, i) => { s += `<g class="blob" data-at="${FLAVOUR_AT[i]}"><g transform="scale(1 0.42)">${batterImg(40, 'flvF' + i)}</g></g>`; });
      for (const [id, dx, dy] of LUMPS) {
        if (!mix.basics.has(id)) continue;
        const [w, h] = lumpSize(id);
        s += `<g class="lump" data-at="${dx},${dy}"><image href="${pic('lump-' + id)}" x="${(-w / 2).toFixed(1)}" y="${(-h * 0.8).toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}"/></g>`;
      }
      if (t.magic) {
        const m = B.byId(B.MAGIC, t.magic);
        let stars = '';
        for (let i = 0; i < 7; i++) {
          const a = i * 0.9, r = (0.2 + i * 0.1) * b.rx;
          stars += `<path transform="translate(${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}) scale(${(0.8 + (i % 3) * 0.3).toFixed(2)})" d="M0-9 2-2 9 0 2 2 0 9-2 2-9 0-2-2z" fill="${i % 2 ? m.c : '#FFFFFF'}"/>`;
        }
        s += `<g id="magicG" opacity="0.95">${stars}</g>`;
      }
    }
    $('bowlSvg').innerHTML = s;
    updateBowl();
  }
  // ...and moved as you stir: the batter turns and rises, lumps swirl round and melt in.
  function updateBowl() {
    const svg = $('bowlSvg'), g = svg.querySelector('#batterG');
    if (!g) return;
    const b = BOWL(), k = Math.min(1, mix.stir), lumps = 1 - k, ang = mix.angle, deg = (ang * 57.2958).toFixed(1);
    const squash = b.ry / b.rx;
    const level = 0.55 + 0.45 * Math.min(1, mix.basics.size / 4);
    const wet = mix.basics.has('egg') || mix.basics.has('milk') || (treat && treat.flavours.length > 0);
    g.setAttribute('transform', `translate(${b.cx} ${(b.cy + b.ry * (1 - level) * 0.6).toFixed(1)}) scale(${level.toFixed(3)} ${(level * squash).toFixed(3)}) rotate(${deg})`);
    g.setAttribute('opacity', ((wet ? 0.5 : 0.12) + (wet ? 0.5 : 0.88) * k).toFixed(2));
    const at = (dx, dy) => {
      const c = Math.cos(ang), s = Math.sin(ang), y = dy / squash;
      return [b.cx + dx * c - y * s, b.cy + (dx * s + y * c) * squash];
    };
    for (const el of svg.querySelectorAll('.lump, .blob')) {
      const [dx, dy] = el.dataset.at.split(',').map(Number), [x, y] = at(dx, dy);
      el.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${(0.5 + 0.5 * lumps).toFixed(3)})`);
      el.setAttribute('opacity', Math.max(0, lumps * 1.15 - 0.15).toFixed(2));
    }
    const mg = svg.querySelector('#magicG');
    if (mg) mg.setAttribute('transform', `translate(${b.cx} ${b.cy}) scale(1 ${squash.toFixed(3)}) rotate(${(ang * 2 * 57.2958).toFixed(1)}) scale(1 ${(1 / squash).toFixed(3)})`);
  }
  // Stirring: circle a finger over the bowl (or tap it, a little stir each time).
  const bowlHit = $('bowlHit');
  let stirring = null;
  function bowlCentreSafe() {
    const c = centreOf($('bowlWrap')), b = BOWL();
    return { x: c.x - 235 + b.cx, y: c.y - 170 + b.cy };
  }
  bowlHit.addEventListener('pointerdown', e => {
    if (!canStir()) return;
    const p = toSafe(e), c = bowlCentreSafe();
    stirring = { last: Math.atan2(p.y - c.y, (p.x - c.x) * 0.5), travel: 0, swishAt: 0, moved: false };
    try { bowlHit.setPointerCapture(e.pointerId); } catch (err) {}
    placeSpoon(p);
  });
  bowlHit.addEventListener('pointermove', e => {
    if (!stirring) return;
    const p = toSafe(e), c = bowlCentreSafe();
    const a = Math.atan2(p.y - c.y, (p.x - c.x) * 0.5);
    let d = a - stirring.last;
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    stirring.last = a;
    if (Math.abs(d) > 0.6) return;
    stirring.travel += Math.abs(d);
    if (stirring.travel > 0.2) stirring.moved = true;
    mix.angle += d;
    stirBy(Math.abs(d) / (Math.PI * 5));
    if (stirring.travel - stirring.swishAt > Math.PI / 2) { stirring.swishAt = stirring.travel; S.play('swish'); }
    placeSpoon(p);
  });
  // A mouse also fires a click when a stir ends on the bowl: that click is not a tap.
  let stirredAt = 0;
  const stopStir = () => {
    if (stirring && stirring.moved) stirredAt = performance.now();
    stirring = null;
    placeSpoon(null);
  };
  bowlHit.addEventListener('pointerup', stopStir);
  bowlHit.addEventListener('pointercancel', stopStir);
  bowlHit.addEventListener('click', () => {
    if (!canStir()) return;
    if (performance.now() - stirredAt < 400) return;
    // a tap gives the spoon a quarter turn (six taps make smooth batter)
    S.play('swish');
    const steps = 12;
    let i = 0;
    const tick = () => {
      mix.angle += Math.PI / 2 / steps;
      stirBy(0.17 / steps);
      const c = bowlCentreSafe(), a = mix.angle;
      placeSpoon({ x: c.x + Math.cos(a) * 110, y: c.y + Math.sin(a) * 40 }, true);
      if (++i < steps && screen === 'mix') requestAnimationFrame(tick);
      else placeSpoon(null);
    };
    tick();
  });
  function canStir() { return screen === 'mix' && mix.basics.size > 0 && !mix.smooth; }
  function stirBy(amount) {
    if (mix.smooth) return;
    mix.stir = Math.min(1, mix.stir + amount);
    updateBowl();
    if (mix.stir >= 1 && mix.basics.size === B.BASICS.length) {
      mix.smooth = true;
      updateBowl();
      S.play('smooth');
      const c = bowlCentreSafe();
      burst(c.x, c.y - 30, 'spark', { n: 10, spread: 150, rise: 40, colours: ['#FFFFFF', '#FFF2B8'] });
      $('mixNext').hidden = false;
      $('mixNext').classList.add('ready');
      $('spoon').hidden = true;
      mixHint();
    } else if (mix.stir >= 1) {
      mix.stir = 0.95;
    }
  }
  function placeSpoon(p, auto) {
    const sp = $('spoon');
    if (sp.hidden) return;
    const c = bowlCentreSafe();
    const at = p || { x: c.x + Math.cos(mix.angle) * 90, y: c.y + Math.sin(mix.angle) * 34 };
    sp.style.transform = `translate(${at.x - 60}px, ${at.y - 230}px) rotate(${(Math.cos(mix.angle) * 14).toFixed(1)}deg)`;
    sp.style.opacity = p || auto ? 1 : 0.92;
  }
  icon($('mixNext'), 'next');
  $('mixNext').addEventListener('click', () => { S.play('pick'); goShape(); });

  /* ---------- shaping: pour into the case or tin, or roll and cut biscuits ---------- */
  const shape = { filled: 0, pouring: false, rolls: 0, cut: false };
  function goShape() {
    const my = show('shape');
    showTicket();
    shape.filled = 0; shape.pouring = false; shape.rolls = 0; shape.cut = false;
    $('shapeNext').hidden = true;
    $('stream').innerHTML = '';
    const biscuit = treat.type === 'biscuit';
    $('tinWrap').hidden = biscuit;
    $('pourBowl').hidden = biscuit;
    $('pourBowl').classList.remove('tip');
    $('doughWrap').hidden = !biscuit;
    $('pin').hidden = !biscuit;
    $('cutters').hidden = true;
    if (biscuit) { drawDough(); hint({ rub: [600, 330, 120] }, 2400); }
    else { drawTin(); drawPourBowl(); hint({ tap: [600, 250] }, 2400); }
    return my;
  }
  const TIN = { cupcake: 'case', cake: 'tin-cake', doughnut: 'tin-doughnut' };
  // The tin (or paper case) fills with batter: the batter's surface rises inside the tin's opening.
  // tins geometry is measured from the art (fractions of the picture); the picture is fitted into 420 x 300.
  const TIN_DEFAULT = { fill: [0.5, 0.3, 0.42, 0.14], depth: 0.3 };
  function tinBox(name) {
    const sz = ART.sizes[name] || [420, 300];
    const k = Math.min(400 / sz[0], 290 / sz[1]);
    const iw = sz[0] * k, ih = sz[1] * k;
    return { x: (420 - iw) / 2, y: 300 - ih - 4, w: iw, h: ih };
  }
  // The tin's opening in tinSvg units (the picture is fitted into 420 x 300).
  function tinGeom() {
    const name = TIN[treat.type];
    const g = Object.assign({}, TIN_DEFAULT, GEO.tins && GEO.tins[name]);
    const box = tinBox(name);
    const X = f => box.x + f * box.w, Y = f => box.y + f * box.h;
    return { name, g, box, X, Y, cx: X(g.fill[0]), cy: Y(g.fill[1]), rx: g.fill[2] * box.w, ry: g.fill[3] * box.h };
  }
  // Built once per screen; tinLevel() then raises the painted batter inside the opening as it pours
  // (round the middle post of the doughnut tin).
  function drawTin() {
    const T = tinGeom(), f1 = v => v.toFixed(1);
    // The doughnut tin's middle post stands up through the batter: ring = [cx, cy at the rim, rx, ry, y of its top].
    // The batter is masked away from the post's top down to where it meets the batter (the post shows in front).
    const ring = T.g.ring, hole = ring ? (() => {
      const px = f1(T.X(ring[0])), prx = ring[2] * T.box.w, pry = ring[3] * T.box.h;
      return `<mask id="tinHole" maskUnits="userSpaceOnUse" x="0" y="0" width="420" height="300"><rect width="420" height="300" fill="#FFFFFF"/><g fill="#000000">` +
        `<ellipse cx="${px}" cy="${f1(T.Y(ring[4] ?? ring[1]))}" rx="${f1(prx)}" ry="${f1(pry)}"/>` +
        `<rect id="tinHoleR" x="${f1(T.X(ring[0]) - prx)}" y="${f1(T.Y(ring[4] ?? ring[1]))}" width="${f1(prx * 2)}" height="0"/>` +
        `<ellipse id="tinHoleE" cx="${px}" rx="${f1(prx)}" ry="${f1(pry)}"/></g></mask>`;
    })() : '';
    const stars = treat.magic ? `<g id="tinStars" fill="${B.byId(B.MAGIC, treat.magic).c}">${[-1, 0, 1].map(i => `<path transform="translate(${f1(T.cx + i * T.rx * 0.45)} ${f1(T.cy + (i ? 4 : -4))}) scale(0.8)" d="M0-9 2-2 9 0 2 2 0 9-2 2-9 0-2-2z"/>`).join('')}</g>` : '';
    $('tinSvg').innerHTML = `<image href="${pic(T.name)}" x="${f1(T.box.x)}" y="${f1(T.box.y)}" width="${f1(T.box.w)}" height="${f1(T.box.h)}"/>` +
      `<defs>${batterFilter('tinF', B.batterColour(treat.flavours))}<clipPath id="tinClip"><ellipse cx="${f1(T.cx)}" cy="${f1(T.cy)}" rx="${f1(T.rx)}" ry="${f1(T.ry)}"/></clipPath>${hole}</defs>` +
      `<g id="tinBatter" clip-path="url(#tinClip)"${hole ? ' mask="url(#tinHole)"' : ''}><g id="tinLevel">${batterImg(T.rx, 'tinF')}</g>` +
      `<ellipse id="tinGloss" rx="${f1(T.rx * 0.35)}" ry="${f1(T.ry * 0.18)}" fill="#FFFFFF" opacity="0.3"/>${stars}</g>`;
    tinLevel(shape.filled);
  }
  // The batter's surface: starts low in the tin and rises to a little below the rim.
  const tinLevelY = (T, k) => T.cy + ((T.g.full || 0) + T.g.depth * (1 - k)) * T.box.h;
  function tinLevel(k) {
    const T = tinGeom(), svg = $('tinSvg'), f1 = v => v.toFixed(1);
    const level = tinLevelY(T, k), drop = level - T.cy;
    const el = id => svg.querySelector('#' + id);
    if (!el('tinBatter')) return;
    el('tinBatter').setAttribute('opacity', k > 0 ? '1' : '0');
    el('tinLevel').setAttribute('transform', `translate(${f1(T.cx)} ${f1(level)}) scale(1 ${(T.ry / T.rx).toFixed(3)}) rotate(${f1(k * 140)})`);
    el('tinGloss').setAttribute('cx', f1(T.cx - T.rx * 0.3));
    el('tinGloss').setAttribute('cy', f1(level - T.ry * 0.35));
    if (el('tinHoleE')) {
      const holeY = drop + T.Y(T.g.ring[1]);
      el('tinHoleE').setAttribute('cy', f1(holeY));
      el('tinHoleR').setAttribute('height', f1(Math.max(0, holeY - T.Y(T.g.ring[4] ?? T.g.ring[1]))));
    }
    if (el('tinStars')) el('tinStars').setAttribute('transform', `translate(0 ${f1(drop)})`);
  }
  // The full bowl waiting to be poured: its batter drops as it pours.
  function drawPourBowl() {
    const b = BOWL();
    $('pourSvg').innerHTML = `<defs>${batterFilter('pourF', B.batterColour(treat.flavours))}<clipPath id="pourClip"><ellipse cx="${b.cx}" cy="${b.cy}" rx="${b.rx}" ry="${b.ry}"/></clipPath></defs>` +
      `<g clip-path="url(#pourClip)"><g id="pourLevel">${batterImg(b.rx, 'pourF')}</g></g>`;
    pourLevel(0);
  }
  function pourLevel(k) {
    const b = BOWL(), lv = Math.max(0.2, 1 - 0.8 * k), g = $('pourSvg').querySelector('#pourLevel');
    if (g) g.setAttribute('transform', `translate(${b.cx} ${(b.cy + b.ry * (1 - lv) * 0.7).toFixed(1)}) scale(${lv.toFixed(3)} ${(lv * b.ry / b.rx).toFixed(3)}) rotate(${(k * -90).toFixed(1)})`);
  }
  // Where the batter lands, in safe-area coordinates: the middle of the tin's opening, or for the
  // doughnut tin the channel on the side nearest the bowl (not on top of the middle post).
  function tinTarget() {
    const T = tinGeom();
    const x = T.g.ring ? T.cx - (T.rx + T.g.ring[2] * T.box.w) / 2 : T.cx;
    return { x: 600 - 210 + x, y: 620 - 150 + tinLevelY(T, shape.filled) };
  }
  $('pourBowl').addEventListener('click', pour);
  async function pour() {
    if (shape.pouring || shape.filled >= 1) return;
    const my = run;
    shape.pouring = true;
    cancelHint();
    $('pourBowl').classList.add('tip');
    S.play('pour');
    await wait(reduce ? 50 : 450);
    const t0 = performance.now(), dur = reduce ? 300 : 1500;
    const batter = B.batterColour(treat.flavours);
    const shade = B.mix(batter, '#5A3A2A', 0.18), shine = B.mix(batter, '#FFFFFF', 0.6);
    const step = now => {
      if (!alive(my)) return;
      const k = Math.min(1, (now - t0) / dur);
      shape.filled = k;
      tinLevel(k);
      pourLevel(k);
      const tgt = tinTarget();
      const lip = { x: 452, y: 318 };
      // A glossy ribbon of batter: thick at the lip, thinning as the bowl empties.
      const w = (22 - 8 * k) + Math.sin(now / 90) * 2.5;
      const d = `M${lip.x} ${lip.y} C${lip.x - 6} ${lip.y + 90} ${(tgt.x - 40).toFixed(1)} ${(tgt.y - 150).toFixed(1)} ${tgt.x.toFixed(1)} ${tgt.y.toFixed(1)}`;
      $('stream').innerHTML = k < 1 ? `<path d="${d}" fill="none" stroke="${shade}" stroke-width="${(w + 4).toFixed(1)}" stroke-linecap="round"/>` +
        `<path d="${d}" fill="none" stroke="${batter}" stroke-width="${w.toFixed(1)}" stroke-linecap="round"/>` +
        `<path d="${d}" fill="none" stroke="${shine}" stroke-width="${(w * 0.28).toFixed(1)}" stroke-linecap="round" opacity="0.7" transform="translate(-${(w * 0.22).toFixed(1)} 0)"/>` : '';
      if (k < 1) requestAnimationFrame(step);
      else finishPour(my);
    };
    requestAnimationFrame(step);
  }
  async function finishPour(my) {
    $('pourBowl').classList.remove('tip');
    S.play('plop');
    const tin = centreOf($('tinWrap'));
    burst(tin.x, tin.y - 40, 'spark', { n: 8, spread: 110, colours: ['#FFFFFF', '#FFF2B8'] });
    await wait(reduce ? 50 : 500);
    if (!alive(my)) return;
    $('pourBowl').hidden = true;
    $('shapeNext').hidden = false;
    $('shapeNext').classList.add('ready');
    hint({ tap: [1200 - 125, 900 - 121] }, 2600);
  }
  // Biscuits: roll the dough flat, then press a cutter.
  function drawDough() {
    const dw = $('doughWrap');
    if (shape.cut) return;
    // A ball of dough, then a sheet that gets wider and flatter with each roll.
    const sizes = [[250, null], [340, 200], [430, 250], [510, 292]];
    const [w, h] = sizes[Math.min(3, shape.rolls)];
    const img = dw.querySelector('img');
    if (shape.rolls === 0 || !img || img.dataset.kind !== 'sheet') {
      dw.innerHTML = `<img data-kind="${shape.rolls ? 'sheet' : 'ball'}" src="${pic(shape.rolls ? 'dough-sheet' : 'dough-ball')}" alt="" style="width:${w}px;height:${h ? h + 'px' : 'auto'};transition:width .35s,height .35s">`;
    } else {
      img.style.width = w + 'px';
      img.style.height = h + 'px';
    }
  }
  const pin = $('pin');
  let rolling = null;
  pin.addEventListener('pointerdown', e => {
    if (shape.rolls >= 3) return;
    rolling = { x: toSafe(e).x, dist: 0, base: 0, travel: 0 };
    try { pin.setPointerCapture(e.pointerId); } catch (err) {}
  });
  pin.addEventListener('pointermove', e => {
    if (!rolling) return;
    const x = toSafe(e).x, dx = x - rolling.x;
    rolling.x = x;
    rolling.dist += Math.abs(dx);
    rolling.travel += Math.abs(dx);
    rolling.base += dx;
    pin.style.transform = `translate(calc(-50% + ${Math.max(-160, Math.min(160, rolling.base)).toFixed(0)}px), calc(-50% + 140px)) rotate(${(rolling.base / 3).toFixed(0)}deg)`;
    if (rolling.dist > 260) { rolling.dist = 0; rollOnce(); }
  });
  // A mouse also fires a click when a roll ends on the pin: that click is not a tap.
  let rolledAt = 0;
  const stopRoll = () => {
    if (rolling && rolling.travel > 30) rolledAt = performance.now();
    rolling = null;
    pin.style.transform = '';
  };
  pin.addEventListener('pointerup', stopRoll);
  pin.addEventListener('pointercancel', stopRoll);
  pin.addEventListener('click', () => { if (performance.now() - rolledAt > 400) rollOnce(true); });
  function rollOnce(tapped) {
    if (shape.rolls >= 3) return;
    shape.rolls++;
    S.play('roll');
    if (tapped && !reduce) pin.animate([{ transform: 'translate(-50%, -50%)' }, { transform: 'translate(calc(-50% - 120px), calc(-50% + 140px))' }, { transform: 'translate(calc(-50% + 120px), calc(-50% + 140px))' }, { transform: 'translate(-50%, -50%)' }], { duration: 700, easing: 'ease-in-out' });
    drawDough();
    const d = centreOf($('doughWrap'));
    burst(d.x, d.y, 'puff', { n: 4, spread: 160, rise: 20, colours: ['#FFFFFF'] });
    if (shape.rolls >= 3) {
      pin.hidden = true;
      showCutters();
    }
  }
  function cutterSvg(id, stroke) {
    return `<svg viewBox="0 0 100 100"><defs><linearGradient id="cg-${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F4F6FA"/><stop offset="0.5" stop-color="#B7BFCC"/><stop offset="1" stop-color="#E7EBF1"/></linearGradient></defs>` +
      `<path d="${CUT[id]}" fill="none" stroke="url(#cg-${id})" stroke-width="${stroke || 7}" stroke-linejoin="round"/><path d="${CUT[id]}" fill="none" stroke="#8A93A3" stroke-width="1.4" stroke-linejoin="round" opacity="0.7"/></svg>`;
  }
  const CUT = {
    round: 'M50 12a38 38 0 1 0 0.01 0Z',
    heart: 'M50 86C20 66 8 48 14 30 20 14 40 12 50 28 60 12 80 14 86 30 92 48 80 66 50 86Z',
    star: 'M50 8 61 37 92 38 67 57 76 88 50 70 24 88 33 57 8 38 39 37Z',
    flower: 'M50 14c9-10 25-4 23 10 13-4 22 11 13 21 11 6 6 24-8 22 2 14-14 20-23 10-9 10-25 4-23-10-14 2-19-16-8-22-9-10 0-25 13-21-2-14 14-20 23-10Z',
    bunny: 'M36 10c8 0 10 12 10 26l4 0c0-14 2-26 10-26s10 16 6 32c12 6 18 18 16 30-2 14-16 20-32 20s-30-6-32-20c-2-12 4-24 16-30-4-16-2-32 2-32Z',
  };
  function showCutters() {
    const row = $('cutters');
    row.innerHTML = '';
    row.hidden = false;
    for (const sh of B.SHAPES) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'cutter';
      b.setAttribute('aria-label', sh.name + ' cutter');
      b.setAttribute('aria-pressed', String(order && order.shape === sh.id));
      b.innerHTML = cutterSvg(sh.id);
      b.addEventListener('click', () => cutBiscuit(sh.id, b));
      row.appendChild(b);
    }
    const first = row.querySelector('[aria-pressed="true"]') || row.firstChild;
    hint(() => { const c = centreOf(first); return { tap: [c.x, c.y] }; }, 2200);
  }
  async function cutBiscuit(id, btn) {
    if (shape.cut) return;
    const my = run;
    shape.cut = true;
    treat.shape = id;
    cancelHint();
    for (const b of $('cutters').children) b.setAttribute('aria-pressed', String(b === btn));
    // the cutter flies down and presses into the dough
    const from = centreOf(btn), d = centreOf($('doughWrap'));
    const el = document.createElement('div');
    el.className = 'p';
    el.innerHTML = cutterSvg(id, 5).replace('<svg ', '<svg width="300" height="300" ');
    $('fx').appendChild(el);
    const an = el.animate([
      { transform: `translate(${toStageX(from.x) - 150}px, ${from.y - 150}px) scale(0.4)` },
      { transform: `translate(${toStageX(d.x) - 150}px, ${d.y - 190}px) scale(1)`, offset: 0.6 },
      { transform: `translate(${toStageX(d.x) - 150}px, ${d.y - 150}px) scale(0.96)` },
    ], { duration: reduce ? 100 : 700, easing: 'cubic-bezier(.4,0,.3,1)' });
    await new Promise(r => { an.onfinish = r; });
    if (!alive(my)) { el.remove(); return; }
    S.play('cut');
    el.remove();
    const raw = B.newTreat('biscuit');
    raw.shape = id;
    raw.flavours = treat.flavours.slice();
    $('doughWrap').innerHTML = `<img src="${pic('dough-sheet')}" alt="" style="width:510px;height:292px;opacity:.4">` + treatSvg(raw, { raw: true, still: true }).replace('<svg ', '<svg style="width:300px;height:300px" ');
    burst(d.x, d.y, 'spark', { n: 10, spread: 150, colours: ['#FFFFFF', '#FFF2B8'] });
    $('cutters').hidden = true;
    $('shapeNext').hidden = false;
    $('shapeNext').classList.add('ready');
    hint({ tap: [1200 - 125, 900 - 121] }, 2600);
  }
  icon($('shapeNext'), 'next');
  $('shapeNext').addEventListener('click', () => { S.play('pick'); goBake(); });

  /* ---------- baking: turn the knob, watch it rise, ding! ---------- */
  const bake = { on: false, done: false };
  function goBake() {
    const my = show('bake');
    showTicket();
    bake.on = false; bake.done = false;
    $('bakeNext').hidden = true;
    // The oven box takes the painting's shape so the measured window lines up exactly.
    const g = Object.assign({ window: [0.27, 0.36, 0.46, 0.33], knob: [0.5, 0.12] }, GEO.oven);
    const os = ART.sizes.oven;
    if (os) $('ovenWrap').style.width = Math.round(700 * os[0] / os[1]) + 'px';
    const [wx, wy, ww, wh] = g.window;
    const inside = $('ovenInside'), glass = $('ovenGlass');
    for (const el of [inside, glass]) Object.assign(el.style, { left: wx * 100 + '%', top: wy * 100 + '%', width: ww * 100 + '%', height: wh * 100 + '%', borderRadius: g.round === false ? '9%' : '50%' });
    inside.classList.remove('hot');
    const knob = $('knob');
    knob.style.left = `calc(${g.knob[0] * 100}% - 56px)`;
    knob.style.top = `calc(${g.knob[1] * 100}% - 56px)`;
    knob.innerHTML = `<img src="${pic('knob')}" alt="">`;
    knob.firstChild.style.transform = 'rotate(0deg)';
    // The last bake's rise is held at its end (fill: forwards) and would show this one fully risen.
    for (const a of $('ovenTreat').getAnimations()) a.cancel();
    $('ovenWrap').classList.remove('busy');
    $('ovenTreat').innerHTML = treatSvg(treat, { raw: true, still: true, noMagic: true });
    $('ovenTreat').style.transform = 'translateX(-50%) scale(0.9, 0.78)';
    $('bakeTray').innerHTML = '';
    hint(() => { const c = centreOf(knob); return { tap: [c.x, c.y] }; }, 2000);
    return my;
  }
  const knobEl = $('knob');
  let knobTurn = null;
  knobEl.addEventListener('pointerdown', e => {
    if (bake.on) return;
    const c = centreOf(knobEl), p = toSafe(e);
    knobTurn = { start: Math.atan2(p.y - c.y, p.x - c.x), turned: 0 };
    try { knobEl.setPointerCapture(e.pointerId); } catch (err) {}
  });
  knobEl.addEventListener('pointermove', e => {
    if (!knobTurn) return;
    const c = centreOf(knobEl), p = toSafe(e);
    let d = Math.atan2(p.y - c.y, p.x - c.x) - knobTurn.start;
    if (d < -Math.PI) d += Math.PI * 2;
    if (d > Math.PI) d -= Math.PI * 2;
    knobTurn.turned = Math.max(0, Math.min(Math.PI * 0.75, d));
    knobEl.firstChild.style.transform = `rotate(${(knobTurn.turned * 180 / Math.PI).toFixed(0)}deg)`;
    if (knobTurn.turned > Math.PI * 0.45) { knobTurn = null; startOven(); }
  });
  const stopKnob = () => { if (knobTurn && !bake.on) knobEl.firstChild.style.transform = 'rotate(0deg)'; knobTurn = null; };
  knobEl.addEventListener('pointerup', stopKnob);
  knobEl.addEventListener('pointercancel', stopKnob);
  knobEl.addEventListener('click', () => { if (!bake.on) startOven(); });
  async function startOven() {
    if (bake.on) return;
    const my = run;
    bake.on = true;
    cancelHint();
    knobEl.firstChild.style.transform = 'rotate(135deg)';
    S.play('knob');
    await wait(200);
    S.play('oven');
    $('ovenInside').classList.add('hot');
    $('ovenWrap').classList.add('busy');
    const ot = $('ovenTreat');
    const oven = centreOf($('ovenWrap'));
    const top = { x: oven.x, y: oven.y - 330 };
    // rise: grow from raw to baked over ~4 seconds
    const riseMs = reduce ? 600 : 3800;
    S.play('rise');
    const an = ot.animate([{ transform: 'translateX(-50%) scale(0.9, 0.78)' }, { transform: 'translateX(-50%) scale(1, 1)' }], { duration: riseMs, easing: 'cubic-bezier(.4,.1,.3,1)', fill: 'forwards' });
    setTimeout(() => { if (alive(my)) ot.innerHTML = treatSvg(treat, { still: true, noMagic: true }); }, riseMs * 0.55);
    drift(top.x, top.y, 'puff', { n: 5, every: 600, height: 160, dur: 2600, colours: ['#FFFFFF'], size: 1.1 });
    ovenMagic(my, oven);
    await new Promise(r => { an.onfinish = r; });
    if (!alive(my)) return;
    $('ovenWrap').classList.remove('busy');
    S.play('ding');
    bake.done = true;
    flash();
    burst(oven.x, oven.y + 40, 'spark', { n: 12, spread: 200, rise: 60, colours: ['#FFFFFF', '#FFE27A'] });
    await wait(reduce ? 100 : 700);
    if (!alive(my)) return;
    // out it comes
    $('ovenInside').classList.remove('hot');
    ot.innerHTML = '';
    $('bakeTray').innerHTML = plateTag(treat) + treatSvg(treat, { still: true });
    $('bakeTray').animate([{ transform: 'translate(-50%, -110%) scale(0.6)', opacity: 0 }, { transform: 'translate(-50%, -50%) scale(1)', opacity: 1 }], { duration: reduce ? 100 : 600, easing: 'cubic-bezier(.3,1.4,.5,1)' });
    S.play('tada');
    $('bakeNext').hidden = false;
    $('bakeNext').classList.add('ready');
    hint({ tap: [1200 - 125, 900 - 121] }, 2600);
  }
  // Each magic ingredient does something surprising in the oven.
  function ovenMagic(my, oven) {
    if (!treat.magic) return;
    const m = B.byId(B.MAGIC, treat.magic), x = oven.x, y = oven.y;
    const at = (ms, fn) => setTimeout(() => { if (alive(my)) fn(); }, ms);
    switch (treat.magic) {
      case 'rainbow': at(900, () => { S.play('rainbow'); burst(x, y - 60, 'rainbow', { n: 5, spread: 260, rise: 120, dur: 2200 }); }); break;
      case 'stars': at(800, () => { S.play('twinkle'); burst(x, y - 30, 'star', { n: 16, spread: 300, rise: 80, dur: 2000, colours: ['#FFD045', '#FFF1B8'] }); }); at(2200, () => S.play('twinkle')); break;
      case 'bubbles': at(700, () => { drift(x, y - 160, 'bubble', { n: 12, every: 200, height: 360, dur: 2800, wobble: 120, size: 1.4 }); }); for (let i = 0; i < 6; i++) at(900 + i * 380, () => S.play('bubble')); break;
      case 'cloud': at(800, () => { S.play('float'); drift(x, y - 150, 'puff', { n: 8, every: 300, height: 260, dur: 3000, wobble: 140, size: 1.8, colours: ['#FFFFFF', '#E9F2FF'] }); }); break;
      case 'giggle': at(900, () => { S.play('giggle'); burst(x, y - 120, 'note', { n: 6, spread: 220, rise: 90, colours: ['#FF8FC6', '#B79CF0'] }); }); at(2300, () => S.play('giggle')); break;
      case 'moon': at(700, () => { S.play('sleepy'); burst(x, y - 120, 'moon', { n: 4, spread: 240, rise: 80, dur: 2400 }); burst(x, y - 120, 'star', { n: 10, spread: 300, rise: 60, dur: 2400, colours: ['#E3E0FF', '#FFFFFF'] }); }); break;
      case 'flower': at(900, () => { S.play('bloom'); burst(x, y - 80, 'flower', { n: 12, spread: 260, rise: 70, dur: 2200, colours: ['#FFB3CB', '#FFD45C', '#B79CF0', '#FFFFFF'] }); }); break;
      case 'dragon': at(900, () => { S.play('hiccup'); drift(x, y - 350, 'heart', { n: 6, every: 260, height: 200, dur: 2400, wobble: 50, colours: ['#FF8A9E', '#FFB3C1'] }); }); at(2100, () => S.play('hiccup')); break;
      default: burst(x, y, 'spark', { n: 10, colours: [m.c] });
    }
  }
  icon($('bakeNext'), 'next');
  $('bakeNext').addEventListener('click', () => { S.play('pick'); goDeco(); });

  /* ---------- decorating ---------- */
  const TOOLS = [
    { id: 'icing', label: 'Icing' },
    { id: 'pipe', label: 'Draw with icing' },
    { id: 'sprinkles', label: 'Sprinkles' },
    { id: 'fruit', label: 'Fruit and sweets' },
    { id: 'face', label: 'Faces' },
    { id: 'top', label: 'Toppers' },
  ];
  const deco = { tool: 'icing', pipe: 'pink', history: [], drag: null, drawing: null, lastShake: 0 };
  const decoSvg = $('decoSvg');
  // A plate under a treat drawn in the 500 frame, as CSS percentages of that frame. A cupcake or cake
  // stands on it. A flat treat lies in the middle of it: seen from above while decorating (the plate is
  // drawn a little rounder to match), or squashed by `squash` about LIE_Y to lie on the shop counter.
  const LIE_Y = 425;  // 85% of the frame: keep in step with `#served svg.lying` in index.html
  function plateStyle(t, squash) {
    const fr = ART.frames[B.baseName(t)] || [50, 60, 400, 380];
    const ps = ART.sizes.plate || [777, 561];
    const flat = t.type === 'biscuit' || t.type === 'doughnut';
    const topDown = flat && !squash;
    const w = Math.max(fr[2], flat ? 300 : 0) * (topDown ? 1.4 : 1.3), h = w / (topDown ? 1.15 : ps[0] / ps[1]);
    const cx = fr[0] + fr[2] / 2;
    let cy = fr[1] + fr[3] - h * 0.16;
    if (topDown) cy = fr[1] + fr[3] * 0.53;
    else if (flat) {
      const y0 = LIE_Y + (fr[1] - LIE_Y) * squash, y1 = LIE_Y + (fr[1] + fr[3] - LIE_Y) * squash;
      cy = (y0 + y1) / 2 + (y1 - y0) * 0.08;
    }
    const pc = v => (v / 5).toFixed(2) + '%';
    return { left: pc(cx - w / 2), top: pc(cy - h / 2), width: pc(w), height: pc(h) };
  }
  const plateTag = (t, squash) => {
    const s = plateStyle(t, squash);
    return `<img class="plate" src="${pic('plate')}" alt="" style="left:${s.left};top:${s.top};width:${s.width};height:${s.height}">`;
  };
  function goDeco() {
    const my = show('deco');
    showTicket();
    $('s-deco').classList.toggle('free', mode !== 'order');
    deco.history = [];
    deco.drawing = null;
    deco.drag = null;
    deco.tool = treat.icing ? 'fruit' : 'icing';
    // Flat treats lie on a plate; cupcakes and cakes stand on the cake stand.
    const stand = $('decoStand');
    const flat = treat.type === 'biscuit' || treat.type === 'doughnut';
    stand.src = pic(flat ? 'plate' : 'stand');
    if (flat) Object.assign(stand.style, plateStyle(treat), { transform: 'none' });
    else Object.assign(stand.style, { left: '', height: '', transform: '', width: '560px', top: '470px' });
    buildTools();
    openTool(deco.tool);
    drawDeco();
    decoHint();
    return my;
  }
  function buildTools() {
    const box = $('tools');
    box.innerHTML = '';
    // Painted pictures for every tool; the face tool is a biscuit with candy eyes on it.
    const pics = {
      icing: B.icingIcon('pink', 'tool-ic'),
      pipe: `<img src="${pic('piping-bag')}" alt="">`,
      sprinkles: `<img src="${pic('shaker')}" alt="">`,
      fruit: `<img src="${pic('deco-strawberry')}" alt="">`,
      face: `<svg viewBox="0 0 100 100"><image href="${pic('treat-biscuit-round')}" x="4" y="4" width="92" height="92"/>` +
        `<g transform="translate(36 44)">${B.drawFace('eye-googly', 19)}</g><g transform="translate(64 44)">${B.drawFace('eye-googly', 19)}</g>` +
        `<g transform="translate(50 66)">${B.drawFace('mouth-smile', 30)}</g></svg>`,
      top: `<img src="${pic('deco-crown')}" alt="">`,
    };
    for (const t of TOOLS) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'tool';
      b.id = 'tool-' + t.id;
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-label', t.label);
      b.innerHTML = pics[t.id];
      b.addEventListener('click', () => { S.play('tap'); openTool(t.id); });
      box.appendChild(b);
    }
  }
  function openTool(id) {
    deco.tool = id;
    for (const t of TOOLS) $('tool-' + t.id).setAttribute('aria-selected', String(t.id === id));
    const tray = $('tray');
    tray.innerHTML = '';
    tray.scrollTop = 0;
    if (id === 'icing' || id === 'pipe') {
      const list = id === 'icing' ? [null].concat(B.ICINGS.map(i => i.id)) : B.ICINGS.filter(i => !i.magic).map(i => i.id);
      for (const ic of list) {
        const b = trayButton(ic ? B.byId(B.ICINGS, ic).name + (id === 'pipe' ? ' piping' : ' icing') : 'No icing', 'swatch' + (ic ? '' : ' none'));
        b.innerHTML = ic ? B.icingIcon(ic, uid('sw')) : '';
        b.setAttribute('aria-pressed', String(id === 'icing' ? treat.icing === ic : deco.pipe === ic));
        b.addEventListener('click', () => {
          if (id === 'icing') setIcing(ic);
          else { deco.pipe = ic; S.play('tap'); openTool('pipe'); }
        });
        tray.appendChild(b);
      }
    } else if (id === 'sprinkles') {
      for (const k of B.SPRINKLES) {
        const b = trayButton(k.name, 'sprinkle');
        let dots = '';
        for (let i = 0; i < 9; i++) dots += B.drawSprinkle([k.id, Math.round(Math.cos(i * 2.4) * (8 + i * 3.4)), Math.round(Math.sin(i * 2.4) * (8 + i * 3.4)), (i * 47) % 360, i % k.colours.length]);
        b.innerHTML = `<svg viewBox="-42 -42 84 84"><g transform="scale(1.3)">${dots}</g></svg>`;
        dragSprinkles(b, k.id);
        tray.appendChild(b);
      }
    } else {
      for (const it of B.ITEMS.filter(i => i.cat === id)) {
        const b = trayButton(it.name, 'thing');
        b.innerHTML = it.svg ? `<svg viewBox="-50 -50 100 100">${B.drawFace(it.id, 64)}</svg>` : `<img src="${pic('deco-' + it.id)}" alt="">`;
        dragItem(b, it);
        tray.appendChild(b);
      }
    }
    decoHint();
  }
  function trayButton(label, cls) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'tray-item ' + cls;
    b.setAttribute('aria-label', label);
    return b;
  }
  function decoHint() {
    hint(() => {
      const first = $('tray').querySelector('.tray-item:not(.none)');
      const c = centreOf($('decoStage'));
      if (deco.tool === 'pipe') return { rub: [c.x, c.y - 40, 90] };
      if (!first) return null;
      const f = centreOf(first);
      if (deco.tool === 'icing') return { tap: [f.x, f.y] };
      return { drag: [[f.x, f.y], [c.x, c.y - 40]] };
    }, treat.icing || treat.items.length ? 7000 : 3000);
  }
  // Treat-frame coordinates (0-500) from a pointer.
  function toFrame(e) {
    const r = decoSvg.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * 500, y: ((e.clientY - r.top) / r.height) * 500 };
  }
  function overTreat(e, pad) {
    const f = toFrame(e), p = pad == null ? 40 : pad;
    return f.x > -p && f.x < 500 + p && f.y > -p && f.y < 500 + p && B.inSurface(treat, f.x, f.y, 70 + p);
  }
  function remember() {
    deco.history.push(JSON.stringify(treat));
    if (deco.history.length > 50) deco.history.shift();
    $('decoUndo').disabled = false;
  }
  function drawDeco() {
    decoSvg.innerHTML = B.renderTreat(treat, 'deco', { hit: deco.tool !== 'pipe' });
    $('decoUndo').disabled = !deco.history.length;
    showTicket();
  }
  function setIcing(ic) {
    if (treat.icing === ic) return;
    remember();
    treat.icing = ic;
    drawDeco();
    openTool('icing');
    S.play(ic ? 'squish' : 'remove');
    if (ic) {
      const c = centreOf($('decoStage'));
      burst(c.x, c.y - 60, ic === 'rainbow' ? 'rainbow' : 'spark', { n: ic === 'rainbow' ? 4 : 8, spread: 160, colours: [B.byId(B.ICINGS, ic).c, '#FFFFFF'] });
      if (!reduce) decoSvg.animate([{ transform: 'scale(1, 1)' }, { transform: 'scale(1.04, 0.96)' }, { transform: 'scale(0.98, 1.02)' }, { transform: 'scale(1, 1)' }], { duration: 450, easing: 'ease-out' });
    }
  }
  // Drag a decoration from the tray onto the treat (or tap to pop it on).
  function dragItem(btn, it) {
    let start = null, moved = false;
    btn.addEventListener('pointerdown', e => { start = toSafe(e); moved = false; try { btn.setPointerCapture(e.pointerId); } catch (err) {} });
    btn.addEventListener('pointermove', e => {
      if (!start) return;
      const p = toSafe(e);
      if (!moved && Math.hypot(p.x - start.x, p.y - start.y) > 12) {
        moved = true;
        beginDrag(btn.innerHTML, dragSize(it));
        S.play('pick');
      }
      if (moved) moveDrag(p);
    });
    btn.addEventListener('pointerup', e => {
      if (!start) return;
      const wasMoved = moved;
      start = null; moved = false;
      if (!wasMoved) return;
      endDrag();
      btn.dataset.justDragged = '1';
      setTimeout(() => { delete btn.dataset.justDragged; }, 50);
      if (overTreat(e, 60)) {
        const f = toFrame(e);
        addItem(it.id, { x: Math.round(f.x), y: Math.round(f.y) });
      } else S.play('remove');
    });
    btn.addEventListener('pointercancel', () => { start = null; moved = false; endDrag(); });
    btn.addEventListener('click', () => { if (!btn.dataset.justDragged) addItem(it.id, null); });
  }
  function dragSize(it) {
    const r = decoSvg.getBoundingClientRect();
    return Math.max(60, Math.min(260, (it.w / 500) * r.width / scale));
  }
  function addItem(id, at) {
    if (treat.items.length >= B.LIMITS.items) { S.play('remove'); return; }
    remember();
    const item = B.placeItem(treat, id, Math.random);
    if (at) { item.x = at.x; item.y = at.y; }
    treat.items.push(item);
    drawDeco();
    S.play('place');
    popItem(treat.items.length - 1);
    const it = B.byId(B.ITEMS, id);
    if (it && it.flame) S.play('twinkle');
  }
  // An SVG transform attribute in CSS syntax (units and commas), which the Web Animations API needs.
  const cssTransform = t => (t || '').replace(/translate\(([-\d.]+)[ ,]+([-\d.]+)\)/g, 'translate($1px, $2px)').replace(/rotate\(([-\d.]+)\)/g, 'rotate($1deg)');
  function popItem(i) {
    const el = decoSvg.querySelector(`.deco[data-i="${i}"]`);
    if (!el || reduce) return;
    const base = cssTransform(el.getAttribute('transform'));
    el.animate([{ transform: base + ' scale(0.3)' }, { transform: base + ' scale(1.15)', offset: 0.6 }, { transform: base }], { duration: 380, easing: 'ease-out' });
  }
  // Sprinkles: tap to shake over the treat, or drag the jar and sprinkle where you like.
  function dragSprinkles(btn, kindId) {
    let active = false, moved = false, start = null;
    btn.addEventListener('pointerdown', e => { active = true; moved = false; start = toSafe(e); try { btn.setPointerCapture(e.pointerId); } catch (err) {} });
    btn.addEventListener('pointermove', e => {
      if (!active) return;
      const p = toSafe(e);
      if (!moved && Math.hypot(p.x - start.x, p.y - start.y) > 12) { moved = true; remember(); showShaker(p); }
      if (!moved) return;
      showShaker(p);
      const now = performance.now();
      if (now - deco.lastShake > 140 && overTreat(e, 40)) {
        deco.lastShake = now;
        const f = toFrame(e);
        sprinkleAt(kindId, 6, [f.x, f.y + 40]);
        shakeShaker();
      }
    });
    btn.addEventListener('pointerup', () => {
      if (!active) return;
      active = false;
      $('shaker').hidden = true;
      if (moved) { btn.dataset.justDragged = '1'; setTimeout(() => { delete btn.dataset.justDragged; }, 50); }
    });
    btn.addEventListener('pointercancel', () => { active = false; $('shaker').hidden = true; });
    btn.addEventListener('click', async () => {
      if (btn.dataset.justDragged) return;
      const my = run;
      remember();
      const c = centreOf($('decoStage'));
      showShaker({ x: c.x + 40, y: c.y - 250 });
      for (let i = 0; i < 3; i++) {
        if (!alive(my)) return;
        shakeShaker();
        sprinkleAt(kindId, 6, null);
        await wait(reduce ? 30 : 230);
      }
      $('shaker').hidden = true;
    });
  }
  function showShaker(p) {
    const sh = $('shaker');
    sh.hidden = false;
    sh.style.left = toStageX(p.x) - 55 + 'px';
    sh.style.top = p.y - 150 + 'px';
  }
  function shakeShaker() {
    const sh = $('shaker');
    sh.classList.remove('shake'); void sh.offsetWidth; sh.classList.add('shake');
    S.play('shake');
  }
  function sprinkleAt(kindId, n, around) {
    if (treat.sprinkles.length >= B.LIMITS.sprinkles) return;
    const add = B.scatterSprinkles(treat, kindId, n, Math.random, around);
    treat.sprinkles.push(...add);
    treat.sprinkles = treat.sprinkles.slice(-B.LIMITS.sprinkles);
    drawDeco();
  }
  // On the treat: move a decoration by dragging it, drag it off to take it away; draw with the piping bag.
  // One finger at a time on the treat: a second finger is ignored until the first lifts.
  decoSvg.addEventListener('pointerdown', e => {
    if (screen !== 'deco' || deco.drawing || deco.drag) return;
    deco.pid = e.pointerId;
    if (deco.tool === 'pipe') {
      if (!overTreat(e, 20)) return;
      remember();
      const f = toFrame(e);
      deco.drawing = { c: deco.pipe, w: 14, p: [Math.round(f.x), Math.round(f.y)] };
      treat.lines.push(deco.drawing);
      if (treat.lines.length > B.LIMITS.lines) treat.lines.shift();
      try { decoSvg.setPointerCapture(e.pointerId); } catch (err) {}
      livePipe();
      S.play('pipe');
      return;
    }
    const g = e.target.closest ? e.target.closest('.deco') : null;
    if (!g) return;
    const i = Number(g.getAttribute('data-i'));
    if (!treat.items[i]) return;
    remember();
    const f = toFrame(e);
    deco.drag = { i, el: g, dx: treat.items[i].x - f.x, dy: treat.items[i].y - f.y, moved: false };
    try { decoSvg.setPointerCapture(e.pointerId); } catch (err) {}
    S.play('pick');
  });
  decoSvg.addEventListener('pointermove', e => {
    if (e.pointerId !== deco.pid) return;
    if (deco.drawing) {
      const f = toFrame(e), p = deco.drawing.p;
      const lx = p[p.length - 2], ly = p[p.length - 1];
      if (Math.hypot(f.x - lx, f.y - ly) < 5 || p.length >= B.LIMITS.points * 2) return;
      p.push(Math.round(f.x), Math.round(f.y));
      livePipe();
      if (p.length % 16 === 0) S.play('pipe');
      return;
    }
    if (!deco.drag) return;
    const f = toFrame(e), it = treat.items[deco.drag.i];
    if (!it) return;
    it.x = Math.round(f.x + deco.drag.dx);
    it.y = Math.round(f.y + deco.drag.dy);
    deco.drag.moved = true;
    deco.drag.el.setAttribute('transform', `translate(${it.x} ${it.y}) rotate(${it.r}) scale(1.08)`);
    deco.drag.el.style.opacity = overTreat(e, 80) ? 1 : 0.45;
  });
  function endDecoPointer(e) {
    if (e && e.pointerId !== deco.pid) return;
    if (deco.drawing) {
      deco.drawing = null;
      drawDeco();
      return;
    }
    if (!deco.drag) return;
    const d = deco.drag;
    deco.drag = null;
    if (!d.moved) { deco.history.pop(); drawDeco(); wiggleItem(d.i); return; }
    if (e && e.type === 'pointerup' && !overTreat(e, 80)) {
      treat.items.splice(d.i, 1);
      S.play('remove');
      const p = toSafe(e);
      burst(p.x, p.y, 'puff', { n: 5, spread: 50, rise: 10, colours: ['#FFFFFF'] });
    } else S.play('place');
    drawDeco();
  }
  decoSvg.addEventListener('pointerup', endDecoPointer);
  decoSvg.addEventListener('pointercancel', endDecoPointer);
  decoSvg.addEventListener('lostpointercapture', endDecoPointer);
  function livePipe() {
    let live = decoSvg.querySelector('#livePipe');
    if (!live) { live = document.createElementNS('http://www.w3.org/2000/svg', 'g'); live.id = 'livePipe'; decoSvg.appendChild(live); }
    live.innerHTML = B.drawLine(deco.drawing);
  }
  // Tapping a decoration makes it jiggle (googly eyes wobble).
  function wiggleItem(i) {
    const el = decoSvg.querySelector(`.deco[data-i="${i}"]`);
    if (!el || reduce) return;
    S.play('pop');
    const base = cssTransform(el.getAttribute('transform'));
    el.animate([{ transform: base }, { transform: base + ' rotate(-12deg)' }, { transform: base + ' rotate(10deg)' }, { transform: base }], { duration: 400 });
    for (const pupil of el.querySelectorAll('.googly')) pupil.animate([{ transform: 'translate(0,0)' }, { transform: 'translate(-6px,-4px)' }, { transform: 'translate(5px,3px)' }, { transform: 'translate(0,0)' }], { duration: 500 });
  }
  icon($('decoUndo'), 'undo');
  icon($('decoClear'), 'clear');
  icon($('decoDone'), 'tick');
  $('decoUndo').addEventListener('click', () => {
    if (!deco.history.length) return;
    deco.drag = deco.drawing = null;
    treat = B.normaliseTreat(JSON.parse(deco.history.pop()));
    S.play('remove');
    drawDeco();
    openTool(deco.tool);
  });
  let clearSure = 0;
  $('decoClear').addEventListener('click', () => {
    const btn = $('decoClear');
    if (!btn.classList.contains('sure')) {
      btn.classList.add('sure');
      S.play('tap');
      clearTimeout(clearSure);
      clearSure = setTimeout(() => btn.classList.remove('sure'), 2600);
      return;
    }
    btn.classList.remove('sure');
    remember();
    Object.assign(treat, { icing: null, lines: [], sprinkles: [], items: [] });
    S.play('whoosh');
    drawDeco();
    openTool('icing');
  });
  $('decoDone').addEventListener('click', () => { if (screen === 'deco') { S.play('tada'); finishTreat(); } });

  /* ---------- finishing: save it, then someone eats it ---------- */
  let freshRecipes = [];
  function finishTreat() {
    const r = B.recordBake(book, treat, Date.now());
    book = r.book;
    freshRecipes = r.fresh;
    saveBook();
    album = B.addToAlbum(album, treat, mode === 'order' && order ? order.cust : null, Date.now());
    saveAlbum();
    if (mode === 'order' && order) serve(order.cust, true);
    else goFinish();
  }
  function goFinish() {
    show('finish');
    $('finishTreat').innerHTML = plateTag(treat) + treatSvg(treat, {});
    const row = $('finishWho');
    row.innerHTML = '';
    for (const c of B.CUSTOMERS) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'friend';
      b.setAttribute('aria-label', `Give it to ${c.name} the ${c.animal}`);
      b.innerHTML = `<img src="${custSrc(c.id, 'wait')}" alt="">`;
      b.addEventListener('click', () => { if (screen === 'finish') { S.play('door'); serve(c.id, false); } });
      row.appendChild(b);
    }
    showFound();
    hint(() => { const c = centreOf(row.children[2]); return { tap: [c.x, c.y] }; }, 3000);
  }
  icon($('finishAgain'), 'next');
  $('finishAgain').style.cssText = 'right:50px;bottom:200px';
  $('finishAgain').addEventListener('click', () => { S.play('pick'); goPick(); });
  // A secret recipe found for the first time pops up with its picture.
  async function showFound() {
    const list = freshRecipes;
    freshRecipes = [];
    for (const id of list) {
      const r = B.byId(B.RECIPES, id);
      const el = document.createElement('div');
      el.className = 'found';
      el.innerHTML = treatSvg(treat, { still: true }, 'fit') + `<span>${B.esc(r.name)}!</span>`;
      stage.appendChild(el);
      S.play('sticker');
      await wait(3400);
      el.remove();
    }
  }

  // On the counter a biscuit or doughnut lies on a plate (its top-down picture squashed to lie flat),
  // so it sits below the customer's face; cupcakes and cakes stand up on their own.
  const LIE = 0.58;
  function servedHtml(opts) {
    if (treat.type !== 'biscuit' && treat.type !== 'doughnut') return treatSvg(treat, opts);
    return `<div class="lie">${plateTag(treat, LIE)}${treatSvg(treat, opts).replace('<svg ', '<svg class="lying" ')}</div>`;
  }
  async function serve(custId, isOrder) {
    const my = show('counter');
    resetCounter();
    guest = custId;
    // Counted as soon as it is handed over, so leaving during the eating keeps the new friend.
    book = B.recordServe(book, custId, isOrder);
    saveBook();
    if (isOrder) {
      $('bubble').hidden = false;
      $('bubble').innerHTML = B.orderParts(order).map(p => `<div class="part">${B.partIcon(p, uid('ob'))}</div>`).join('');
      placeCustomer(guest);
      setMood('wait');
      custEl.hidden = false;
      custEl.className = 'bob';
    } else {
      await customerArrives(my);
      if (!alive(my)) return;
    }
    const served = $('served');
    served.innerHTML = servedHtml({});
    served.hidden = false;
    served.className = 'slide';
    S.play('whoosh');
    await wait(reduce ? 100 : 900);
    if (!alive(my)) return;
    setMood('wow');
    S.play('hello', custOf(custId).voice);
    let mood = 'happy';
    if (isOrder) {
      const m = B.matchOrder(order, treat);
      mood = m.mood;
      const parts = $('bubble').children;
      for (let i = 0; i < m.checks.length; i++) {
        if (!m.checks[i].ok) continue;
        const t = document.createElement('div');
        t.className = 'tick';
        t.innerHTML = ICON.tick;
        parts[i].appendChild(t);
        S.play('twinkle');
        await wait(reduce ? 60 : 420);
        if (!alive(my)) return;
      }
    }
    await wait(reduce ? 100 : 800);
    if (!alive(my)) return;
    // candles get blown out first
    if (treat.items.some(i => (B.byId(B.ITEMS, i.id) || {}).flame)) {
      S.play('blow');
      const c = centreOf(served);
      burst(c.x, c.y - 120, 'puff', { n: 6, spread: 80, rise: 70, colours: ['#FFFFFF', '#EFE7F5'] });
      served.innerHTML = servedHtml({ blown: true });
      await wait(reduce ? 100 : 500);
      S.play('tada');
      burst(c.x, c.y - 140, 'star', { n: 10, spread: 200, colours: ['#FFD045', '#FFFFFF'] });
      await wait(reduce ? 100 : 900);
      if (!alive(my)) return;
    }
    $('bubble').hidden = true;
    setMood('eat');
    for (let b = 1; b <= 3; b++) {
      S.play('munch');
      const c = centreOf(served);
      burst(c.x, c.y - 40, 'crumb', { n: 7, spread: 90, rise: -30, colours: ['#E0AE74', '#C9905A', '#F3D6A8'] });
      served.innerHTML = servedHtml({ bites: b, blown: true });
      await wait(reduce ? 120 : 700);
      if (!alive(my)) return;
    }
    served.hidden = true;
    setMood('happy');
    custEl.classList.remove('hop'); void custEl.offsetWidth; custEl.classList.add('hop');
    S.play('yum', custOf(custId).voice);
    const head = centreOf(custEl);
    burst(head.x, head.y - 160, 'heart', { n: mood === 'love' ? 14 : 8, spread: mood === 'love' ? 240 : 170, rise: 90, dur: 1800 });
    if (mood === 'love') { await wait(300); S.play('tada'); burst(head.x, head.y - 160, 'star', { n: 8, spread: 220, rise: 80, colours: ['#FFD045', '#FFF1B8'] }); }
    await wait(reduce ? 200 : 1100);
    if (!alive(my)) return;
    if (treat.magic) await magicReaction(treat.magic, my);
    if (!alive(my)) return;
    showFound();
    await wait(reduce ? 200 : 900);
    if (!alive(my)) return;
    custEl.className = 'walk-out';
    S.play('hop');
    await wait(reduce ? 100 : 1200);
    if (!alive(my)) return;
    custEl.hidden = true;
    if (isOrder) {
      $('nextBell').hidden = false;
      $('nextBell').classList.add('ready');
      hint({ tap: [1200 - 149, 900 - 129] }, 2600);
    } else {
      afterFreeServe();
    }
  }
  function afterFreeServe() {
    $('bakeGo').hidden = false;
    $('bakeGo').setAttribute('aria-label', 'Bake again');
    hint({ tap: [1200 - 145, 900 - 125] }, 3000);
  }
  // What the magic does to whoever eats it.
  async function magicReaction(id, my) {
    const img = custImg, c = centreOf(custEl), head = { x: c.x, y: c.y - 160 };
    const anim = (frames, ms) => (reduce ? null : img.animate(frames, { duration: ms, easing: 'ease-in-out' }));
    switch (id) {
      case 'rainbow':
        S.play('rainbow');
        anim([{ filter: 'hue-rotate(0deg) saturate(1)' }, { filter: 'hue-rotate(360deg) saturate(1.6)' }, { filter: 'hue-rotate(720deg) saturate(1)' }], 2600);
        burst(head.x, head.y, 'rainbow', { n: 4, spread: 220, rise: 120, dur: 2400 });
        break;
      case 'stars':
        S.play('twinkle');
        anim([{ filter: 'drop-shadow(0 0 0 #FFD045)' }, { filter: 'drop-shadow(0 0 22px #FFD045)' }, { filter: 'drop-shadow(0 0 0 #FFD045)' }], 2400);
        for (let i = 0; i < 3; i++) setTimeout(() => { if (alive(my)) burst(head.x, head.y, 'star', { n: 8, spread: 220, rise: 60, colours: ['#FFD045', '#FFF1B8', '#FFFFFF'] }); }, i * 600);
        break;
      case 'bubbles': {
        S.play('float');
        const bub = document.createElement('div');
        bub.className = 'p';
        bub.innerHTML = '<svg viewBox="-50 -50 100 100" width="420" height="420"><circle r="46" fill="rgba(200,236,255,0.25)" stroke="rgba(130,200,240,0.9)" stroke-width="1.6"/><ellipse cx="-20" cy="-24" rx="12" ry="7" fill="#FFFFFF" opacity="0.8" transform="rotate(-30 -20 -24)"/></svg>';
        $('fx').appendChild(bub);
        const x = toStageX(c.x) - 210, y = c.y - 330;
        bub.animate([{ transform: `translate(${x}px, ${y}px) scale(0.2)`, opacity: 0 }, { transform: `translate(${x}px, ${y}px) scale(1)`, opacity: 1, offset: 0.2 }, { transform: `translate(${x}px, ${y - 120}px) scale(1)`, opacity: 1, offset: 0.75 }, { transform: `translate(${x}px, ${y - 120}px) scale(1.2)`, opacity: 0 }], { duration: 2800, easing: 'ease-in-out' }).onfinish = () => bub.remove();
        anim([{ transform: 'translateY(0)' }, { transform: 'translateY(0)', offset: 0.2 }, { transform: 'translateY(-120px)', offset: 0.75 }, { transform: 'translateY(-120px)', offset: 0.8 }, { transform: 'translateY(0)' }], 3200);
        setTimeout(() => { if (alive(my)) { S.play('bubble'); burst(head.x, head.y - 100, 'bubble', { n: 10, spread: 200, rise: 40 }); } }, 2200);
        break;
      }
      case 'cloud':
        S.play('float');
        drift(c.x, c.y + 120, 'puff', { n: 6, every: 120, height: 60, dur: 2600, wobble: 110, size: 2, colours: ['#FFFFFF', '#E9F2FF'] });
        anim([{ transform: 'translateY(0)' }, { transform: 'translateY(-90px) rotate(-3deg)', offset: 0.35 }, { transform: 'translateY(-70px) rotate(3deg)', offset: 0.65 }, { transform: 'translateY(0)' }], 3000);
        break;
      case 'giggle':
        S.play('giggle');
        anim([{ transform: 'rotate(0)' }, { transform: 'rotate(-6deg)' }, { transform: 'rotate(6deg)' }, { transform: 'rotate(-5deg)' }, { transform: 'rotate(5deg)' }, { transform: 'rotate(-3deg)' }, { transform: 'rotate(0)' }], 1600);
        setTimeout(() => { if (alive(my)) S.play('giggle'); }, 900);
        burst(head.x, head.y, 'note', { n: 8, spread: 200, rise: 80, colours: ['#FF8FC6', '#B79CF0', '#7CC8F0'] });
        break;
      case 'moon': {
        S.play('sleepy');
        const dark = document.createElement('div');
        dark.className = 'p';
        dark.style.cssText = `width:${W}px;height:900px;background:radial-gradient(circle at 50% 40%, rgba(60,50,120,.2), rgba(30,26,70,.6))`;
        $('fx').appendChild(dark);
        dark.animate([{ opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }], { duration: 3000 }).onfinish = () => dark.remove();
        anim([{ filter: 'drop-shadow(0 0 0 #E3E0FF)' }, { filter: 'drop-shadow(0 0 26px #E3E0FF) brightness(1.08)', offset: 0.5 }, { filter: 'drop-shadow(0 0 0 #E3E0FF)' }], 3000);
        burst(head.x, head.y - 40, 'star', { n: 14, spread: 340, rise: 40, dur: 2600, colours: ['#FFFFFF', '#E3E0FF', '#FFF1B8'] });
        burst(head.x, head.y - 60, 'moon', { n: 2, spread: 200, rise: 60, dur: 2600 });
        break;
      }
      case 'flower':
        S.play('bloom');
        for (let i = 0; i < 9; i++) {
          const a = Math.PI + (i / 8) * Math.PI;
          setTimeout(() => { if (alive(my)) burst(head.x + Math.cos(a) * 130, head.y - 40 + Math.sin(a) * 80, 'flower', { n: 1, spread: 4, rise: 0, dur: 2200, size: 1.3, colours: ['#FFB3CB', '#FFD45C', '#B79CF0', '#FFFFFF'] }); }, i * 90);
        }
        break;
      case 'dragon':
        for (let i = 0; i < 3; i++) setTimeout(() => {
          if (!alive(my)) return;
          S.play('hiccup');
          if (!reduce) img.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-26px)' }, { transform: 'translateY(0)' }], { duration: 300 });
          drift(head.x + 20, head.y + 40, 'heart', { n: 2, every: 80, height: 160, dur: 1600, wobble: 20, colours: ['#FF8A9E', '#FFB3C1'] });
        }, i * 650);
        break;
      default: break;
    }
    await wait(reduce ? 300 : 3000);
  }

  /* ---------- the back button (two taps when something is being baked) ---------- */
  let backSure = 0;
  $('back').addEventListener('click', () => {
    const btn = $('back');
    const kitchen = ['mix', 'shape', 'bake', 'deco'].includes(screen);
    if (kitchen && !btn.classList.contains('sure')) {
      btn.classList.add('sure');
      S.play('tap');
      clearTimeout(backSure);
      backSure = setTimeout(() => btn.classList.remove('sure'), 2600);
      return;
    }
    btn.classList.remove('sure');
    S.play('tap');
    if (screen === 'book' && !$('bigView').hidden) { $('bigView').hidden = true; return; }
    if (mode === 'order' && order && ['pick', 'mix', 'shape', 'bake', 'deco'].includes(screen)) { backToCustomer(); return; }
    enterTitle();
  });
  // The customer waits patiently with their order (nothing is lost).
  async function backToCustomer() {
    const my = show('counter');
    resetCounter();
    guest = order.cust;
    placeCustomer(guest);
    setMood('wait');
    custEl.hidden = false;
    custEl.className = 'bob';
    await showBubble(my);
    if (!alive(my)) return;
    $('bakeGo').hidden = false;
  }

  /* ---------- the recipe book ---------- */
  const PAGES = [
    { id: 'friends', label: 'Friends' },
    { id: 'magic', label: 'Magic' },
    { id: 'recipes', label: 'Secret recipes' },
    { id: 'photos', label: 'My bakes' },
  ];
  let bookTab = 'friends', bookPage = 0;
  function openBook(tab) {
    show('book');
    bookTab = tab || bookTab;
    bookPage = 0;
    const tabs = $('bookTabs');
    tabs.innerHTML = '';
    for (const p of PAGES) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'bookTab';
      b.id = 'btab-' + p.id;
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-label', p.label);
      b.innerHTML = ICON[p.id];
      b.addEventListener('click', () => { S.play('page'); bookTab = p.id; bookPage = 0; drawBook(); });
      tabs.appendChild(b);
    }
    drawBook();
  }
  icon($('pagePrev'), 'back');
  $('pageNext').innerHTML = ICON.back.replace('<svg ', '<svg style="transform:scaleX(-1)" ');
  $('pagePrev').addEventListener('click', () => { if (bookPage > 0) { bookPage--; S.play('page'); drawBook(); } });
  $('pageNext').addEventListener('click', () => { bookPage++; S.play('page'); drawBook(); });
  function card(inner, cls, label, onTap) {
    const el = document.createElement(onTap ? 'button' : 'div');
    if (onTap) { el.type = 'button'; el.addEventListener('click', onTap); }
    el.className = 'page-card' + (cls ? ' ' + cls : '');
    if (label) el.setAttribute('aria-label', label);
    el.innerHTML = inner;
    return el;
  }
  function drawBook() {
    for (const p of PAGES) $('btab-' + p.id).setAttribute('aria-selected', String(p.id === bookTab));
    const pages = $('pages');
    pages.innerHTML = '';
    let items = [];
    if (bookTab === 'friends') {
      items = B.CUSTOMERS.map(c => {
        const met = book.served[c.id] > 0;
        const hearts = met ? `<div class="hints">${ICON.heart.replace('<svg ', '<svg width="30" height="30" ').repeat(Math.min(5, book.served[c.id]))}</div>` : '';
        return card(`<img src="${custSrc(c.id, met ? 'happy' : 'wait')}" alt="">${met ? `<div class="name">${B.esc(c.name)}</div>` : ''}${hearts}`, met ? '' : 'locked',
          met ? `${c.name} the ${c.animal}` : 'A friend you have not met yet', met ? ev => { S.play('hello', c.voice); const r = centreOf(ev.currentTarget); burst(r.x, r.y - 40, 'heart', { n: 6, spread: 90 }); } : null);
      });
    } else if (bookTab === 'magic') {
      items = B.MAGIC.map(m => {
        const got = !!book.magic[m.id];
        return card(`<img src="${pic('magic-' + m.id)}" alt="">${got ? `<div class="name">${B.esc(m.name)}</div>` : ''}`, got ? '' : 'locked',
          got ? m.name : 'Magic not found yet', got ? ev => { const r = centreOf(ev.currentTarget); S.play('magic'); burst(r.x, r.y - 30, 'star', { n: 10, spread: 120, colours: [m.c, m.glow, '#FFFFFF'] }); } : null);
      });
    } else if (bookTab === 'recipes') {
      items = B.RECIPES.map(r => {
        const got = book.recipes[r.id];
        if (got) return card(treatSvg(got.t, { still: true }, 'fit') + `<div class="name">${B.esc(r.name)}</div>`, '', r.name, () => bigView(got.t, null));
        const hints = B.recipeHints(r.id).map(h => B.partIcon(h, uid('rh'))).join('');
        return card(treatSvg(B.exampleFor(r.id), { silhouette: true, still: true }, 'fit').replace('<svg ', '<svg style="width:120px;height:120px" ') + `<div class="hints">${hints}</div>`, 'locked', 'A secret recipe to find');
      });
    } else {
      items = album.slice().reverse().map(p => card(treatSvg(p.t, { still: true }, 'fit') + (p.c ? `<img src="${custSrc(p.c, 'happy')}" alt="" style="position:absolute;right:6px;bottom:6px;height:70px">` : ''), '', 'One of my bakes', () => bigView(p.t, p.c)));
      if (!items.length) items = [card(`<img src="${pic('bowl')}" alt="" style="height:120px;opacity:.5">`, 'locked alone', 'No bakes yet')];
    }
    const per = 8, pagesN = Math.max(1, Math.ceil(items.length / per));
    bookPage = Math.min(bookPage, pagesN - 1);
    for (const el of items.slice(bookPage * per, bookPage * per + per)) pages.appendChild(el);
    $('pager').hidden = pagesN < 2;
    $('pagePrev').disabled = bookPage === 0;
    $('pageNext').disabled = bookPage >= pagesN - 1;
  }
  function bigView(t, custId) {
    const v = $('bigView');
    v.innerHTML = treatSvg(t, {}) + (custId ? `<img src="${custSrc(custId, 'happy')}" alt="" style="position:absolute;right:${(W - 1200) / 2 + 80}px;bottom:40px;height:300px">` : '');
    v.hidden = false;
    S.play('pop');
  }
  $('bigView').addEventListener('click', () => { $('bigView').hidden = true; S.play('tap'); });

  /* ---------- drag ghost ---------- */
  let dragging = false;
  function beginDrag(html, size) {
    const d = $('drag');
    d.innerHTML = html;
    d.style.width = d.style.height = size + 'px';
    d.hidden = false;
    dragging = true;
    return d;
  }
  function moveDrag(p) {
    if (!dragging) return;
    const d = $('drag'), s = parseFloat(d.style.width);
    d.style.transform = `translate(${toStageX(p.x) - s / 2}px, ${p.y - s * 0.75}px) scale(1.05)`;
  }
  function endDrag() {
    dragging = false;
    const d = $('drag');
    if (d) { d.hidden = true; d.innerHTML = ''; }
    const sh = $('shaker');
    if (sh) sh.hidden = true;
  }

  /* ---------- start ---------- */
  // Keep tapped buttons from also firing as drags in the bowl shelves.
  for (const id of ['basics', 'flavours', 'magicShelf']) {
    $(id).addEventListener('pointerup', e => {
      const b = e.target.closest && e.target.closest('.ing');
      if (b && dragging) { b.dataset.justDragged = '1'; setTimeout(() => { delete b.dataset.justDragged; }, 50); }
    }, true);
  }
  enterTitle();
  // For grown-ups and tests: a peek at the state (read-only copies).
  window.BakeryGame = {
    state: () => ({ screen, mode, order: order && Object.assign({}, order), treat: treat && B.cloneTreat(treat), book: B.normaliseBook(book), album: album.length }),
  };
})();
