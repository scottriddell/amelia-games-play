/* Amelia's Christmas: the screens. Decorate the tree, wrap presents for the animal friends, fly them out on
   Santa's sleigh, then open them on Christmas morning. No timers, no scores, nothing to lose.
   Rules and drawing: christmas.js (window.Christmas). Sounds: sound.js. Picture sizes: art.js. */
(() => {
  'use strict';
  const C = window.Christmas, S = window.ChristmasSound, GEO = C.ART.geo || {};
  const $ = id => document.getElementById(id);
  const pic = C.pic;
  const stage = $('stage');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rand = (a, b) => a + Math.random() * (b - a);
  const pickOne = list => list[Math.floor(Math.random() * list.length)];
  const wait = ms => new Promise(r => setTimeout(r, ms));

  /* ---------- saves ---------- */
  const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  let tree = C.normaliseTree(read(C.STORAGE.tree));
  let gifts = C.normaliseGifts(read(C.STORAGE.gifts));
  let soundOn = true;
  try { soundOn = localStorage.getItem(C.STORAGE.sound) !== 'off'; } catch (e) {}
  S.setOn(soundOn);
  const saveTree = () => write(C.STORAGE.tree, tree);
  const saveGifts = () => write(C.STORAGE.gifts, gifts);

  /* ---------- icons (buttons only; everything in the game is painted) ---------- */
  const line = (d, w) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${w || 2.4}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const ICON = {
    home: `<svg viewBox="0 0 24 24">${line('M3 11.5 12 3.5l9 8M5.5 9.8V20h5v-6h3v6h5V9.8')}</svg>`,
    back: `<svg viewBox="0 0 24 24">${line('M14.5 5 7.5 12l7 7', 3)}</svg>`,
    next: `<svg viewBox="0 0 24 24" color="#FFFFFF">${line('M5 12h12.5M12 5.5 18.5 12 12 18.5', 3.2)}</svg>`,
    tick: `<svg viewBox="0 0 24 24" color="#FFFFFF">${line('M4.5 12.5 9.5 17.5 19.5 6.5', 3.4)}</svg>`,
    soundOn: `<svg viewBox="0 0 24 24"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor"/>${line('M15.5 9a4.5 4.5 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11', 2.2)}</svg>`,
    soundOff: `<svg viewBox="0 0 24 24"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor"/>${line('M16 9.5l5 5M21 9.5l-5 5', 2.2)}</svg>`,
    undo: `<svg viewBox="0 0 24 24">${line('M8.5 6.5 4 11l4.5 4.5M4.5 11H14a5.5 5.5 0 0 1 0 11h-3', 2.8)}</svg>`,
    clear: `<svg viewBox="0 0 24 24">${line('M6 8h12l-1 12.5H7zM4 8h16M9.5 8V5h5v3M10 11.5v6M14 11.5v6')}</svg>`,
    none: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="6.5" fill="none" stroke="#BC9A8A" stroke-width="2"/><path d="M7.6 16.4 16.4 7.6" stroke="#BC9A8A" stroke-width="2" stroke-linecap="round"/></svg>',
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
  function centreOf(el) {
    const r = el.getBoundingClientRect(), s = stage.getBoundingClientRect();
    return { x: (r.left + r.width / 2 - s.left) / scale - (W - 1200) / 2, y: (r.top + r.height / 2 - s.top) / scale };
  }
  const toStageX = x => x + (W - 1200) / 2;
  // Claim every finger move: Chrome otherwise treats a quick rub as a fling and swallows the next tap
  // (see the Bakery's entry in DECISIONS.md). Nothing in this game scrolls.
  document.addEventListener('touchmove', e => { if (e.cancelable) e.preventDefault(); }, { passive: false });

  /* ---------- screens ---------- */
  const BG = { home: 'bg-room', tree: 'bg-room', load: 'bg-sky', fly: 'bg-sky', morning: 'bg-morning', party: 'bg-morning' };
  let screen = '', run = 0, shownAt = 0;
  const alive = token => token === run;
  // Turning the tree lights on makes it night in the living room.
  function nightTime() {
    const dark = (screen === 'tree' || screen === 'home') && !!tree.lights;
    $('dim').classList.toggle('on', dark);
    $('backdrop').classList.toggle('dark', dark);
  }
  // A double tap must not press whatever the next screen has in the same place (Back sits where Home does).
  for (const type of ['pointerdown', 'click']) {
    stage.addEventListener(type, e => { if (performance.now() - shownAt < 350) { e.preventDefault(); e.stopPropagation(); } }, true);
  }
  function show(name) {
    run++;
    shownAt = performance.now();
    cancelHint();
    endDrag();
    S.hush();
    for (const s of document.querySelectorAll('.screen')) s.classList.toggle('on', s.id === 's-' + name);
    const bg = `url(${pic(BG[name] || 'bg-workshop')})`;
    $('bg').style.backgroundImage = bg;
    $('bg').classList.toggle('room', BG[name] !== 'bg-sky');
    $('backdrop').style.backgroundImage = bg;
    screen = name;
    $('back').hidden = name === 'home';
    $('snow').hidden = !(name === 'load' || name === 'fly');
    nightTime();
    $('fx').textContent = '';
    return run;
  }

  /* ---------- the helping hand (shows what to do, no reading needed) ---------- */
  let hintSpec = null, hintTimer = 0, handAnim = null;
  const hand = $('hand');
  icon(hand, 'hand');
  function hint(spec, delay) { hintSpec = spec; armHint(delay == null ? 3200 : delay); }
  function armHint(delay) {
    clearTimeout(hintTimer);
    if (handAnim) { handAnim.cancel(); handAnim = null; }
    if (hintSpec) hintTimer = setTimeout(playHint, delay == null ? 5200 : delay);
  }
  function cancelHint() { hintSpec = null; armHint(); }
  // The fingertip is at (50, 6) in the 120 x 140 hand.
  const handAt = (x, y, extra) => `translate(${toStageX(x) - 50}px, ${y - 6}px) ${extra || ''}`;
  function playHint() {
    const h = typeof hintSpec === 'function' ? hintSpec() : hintSpec;
    if (!h) return;
    let frames;
    if (h.tap) {
      const { x, y } = h.tap, down = 'scale(0.9)';
      frames = [
        { transform: handAt(x + 30, y + 60), opacity: 0 }, { transform: handAt(x, y), opacity: 1, offset: 0.3 },
        { transform: handAt(x, y, down), opacity: 1, offset: 0.42 }, { transform: handAt(x, y), opacity: 1, offset: 0.55 },
        { transform: handAt(x, y, down), opacity: 1, offset: 0.67 }, { transform: handAt(x, y), opacity: 1, offset: 0.8 },
        { transform: handAt(x + 20, y + 40), opacity: 0 },
      ];
    } else if (h.drag) {
      const [a, b] = h.drag;
      frames = [
        { transform: handAt(a.x, a.y + 30), opacity: 0 }, { transform: handAt(a.x, a.y), opacity: 1, offset: 0.18 },
        { transform: handAt(a.x, a.y, 'scale(0.92)'), opacity: 1, offset: 0.28 }, { transform: handAt(b.x, b.y, 'scale(0.92)'), opacity: 1, offset: 0.75 },
        { transform: handAt(b.x, b.y), opacity: 1, offset: 0.85 }, { transform: handAt(b.x, b.y - 30), opacity: 0 },
      ];
    } else {
      const { x, y } = h.rub, dx = 150;
      frames = [{ transform: handAt(x - dx, y), opacity: 0 }];
      for (let i = 1; i < 6; i++) frames.push({ transform: handAt(x + (i % 2 ? dx : -dx), y, 'scale(0.94)'), opacity: 1, offset: i / 6 });
      frames.push({ transform: handAt(x, y), opacity: 0 });
    }
    if (reduce) { const mid = frames[Math.floor(frames.length / 2)].transform; frames = frames.map(f => Object.assign({}, f, { transform: mid })); }
    handAnim = hand.animate(frames, { duration: h.rub ? 2800 : 1900, easing: 'ease-in-out' });
    handAnim.onfinish = () => { handAnim = null; hintTimer = setTimeout(playHint, 4200); };
  }
  // Any touch restarts the wait before the hand shows again.
  stage.addEventListener('pointerdown', () => { if (hintSpec) armHint(); }, true);

  /* ---------- little effects ---------- */
  const PARTS = {
    heart: c => `<svg viewBox="-12 -12 24 24" width="40" height="40"><path d="M0 9C-9 3-10-3-7-6-4-9 0-7 0-4c0-3 4-5 7-2 3 3 2 9-7 15z" fill="${c || '#F2647C'}"/></svg>`,
    star: c => `<svg viewBox="-12 -12 24 24" width="40" height="40"><path d="M0-11 3-3.5 11-3 5 2 7 10 0 5.5-7 10-5 2-11-3-3-3.5z" fill="${c || '#FFD045'}"/></svg>`,
    spark: c => `<svg viewBox="-12 -12 24 24" width="34" height="34"><path d="M0-11 2.4-2.4 11 0 2.4 2.4 0 11-2.4 2.4-11 0-2.4-2.4z" fill="${c || '#FFFFFF'}"/></svg>`,
    puff: () => '<svg viewBox="-12 -12 24 24" width="60" height="60"><g fill="#FFFFFF" opacity="0.9"><circle cx="-4" cy="1" r="6"/><circle cx="3" cy="-2" r="6.5"/><circle cx="4" cy="4" r="5"/></g></svg>',
    zed: () => '<svg viewBox="-12 -12 24 24" width="44" height="44"><path d="M-6-7H6L-6 7H6" fill="none" stroke="#DCE8FF" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  };
  function particle(kind, colours) {
    const el = document.createElement('div');
    el.className = 'p';
    el.innerHTML = PARTS[kind](colours ? pickOne(colours) : null);
    el.style.opacity = 0;
    $('fx').appendChild(el);
    return el;
  }
  // Bits fly out from (x, y) in safe coordinates.
  function burst(x, y, kind, opts) {
    const o = Object.assign({ n: 10, spread: 120, rise: 60, dur: 1300, size: 1 }, opts || {});
    for (let i = 0; i < o.n; i++) {
      const el = particle(kind, o.colours), a = rand(0, Math.PI * 2), d = rand(o.spread * 0.4, o.spread), sz = o.size * rand(0.7, 1.2);
      const sx = toStageX(x) - 20, sy = y - 20, ex = sx + Math.cos(a) * d, ey = sy + Math.sin(a) * d * 0.7 - o.rise;
      const end = `translate(${ex}px, ${ey}px) scale(${sz})`;
      const frames = reduce ? [{ transform: end, opacity: 0 }, { transform: end, opacity: 1, offset: 0.3 }, { transform: end, opacity: 0 }]
        : [{ transform: `translate(${sx}px, ${sy}px) scale(${sz * 0.3})`, opacity: 0 },
          { transform: `translate(${(sx + ex) / 2}px, ${(sy + ey) / 2 - 20}px) scale(${sz}) rotate(${rand(-40, 40)}deg)`, opacity: 1, offset: 0.35 },
          { transform: `${end} rotate(${rand(-60, 60)}deg)`, opacity: 0 }];
      el.animate(frames, { duration: o.dur * rand(0.8, 1.2), easing: 'cubic-bezier(.2,.7,.3,1)' }).onfinish = () => el.remove();
    }
  }
  // Things drifting up from a spot (hearts, sleepy Zs).
  function drift(x, y, kind, opts) {
    const o = Object.assign({ n: 4, every: 260, height: 170, dur: 2200, wobble: 24, size: 1 }, opts || {});
    for (let i = 0; i < o.n; i++) {
      const el = particle(kind), sx = toStageX(x + rand(-o.wobble, o.wobble)) - 20, sy = y - 20, sz = o.size * rand(0.7, 1.1);
      const mid = `translate(${sx + rand(-14, 14)}px, ${sy - o.height * 0.4}px) scale(${sz})`;
      const frames = [{ transform: reduce ? mid : `translate(${sx}px, ${sy}px) scale(${sz * 0.5})`, opacity: 0 }, { transform: mid, opacity: 0.95, offset: 0.3 },
        { transform: reduce ? mid : `translate(${sx + rand(-30, 40)}px, ${sy - o.height}px) scale(${sz * 1.1})`, opacity: 0 }];
      el.animate(frames, { duration: o.dur * rand(0.85, 1.15), delay: i * o.every, easing: 'ease-out' }).onfinish = () => el.remove();
    }
  }
  // Something flies in an arc from a to b (safe coordinates of its middle), then done() runs.
  function flyTo(html, from, to, o, done) {
    const el = document.createElement('div');
    el.className = 'p';
    el.style.width = o.w + 'px';
    el.style.height = (o.h || o.w) + 'px';
    el.innerHTML = html;
    $('fx').appendChild(el);
    const at = (p, s, r) => `translate(${toStageX(p.x) - o.w / 2}px, ${p.y - (o.h || o.w) / 2}px) scale(${s}) rotate(${r}deg)`;
    const top = { x: (from.x + to.x) / 2, y: Math.min(from.y, to.y) - (o.arc == null ? 90 : o.arc) };
    const an = el.animate([{ transform: at(from, 1, 0) }, { transform: at(top, (1 + o.end) / 2 + 0.08, -8), offset: 0.5 }, { transform: at(to, o.end, 0) }],
      { duration: reduce ? 120 : o.dur || 620, easing: 'cubic-bezier(.4,.1,.5,1)' });
    an.onfinish = () => { el.remove(); done(); };
  }
  const replay = (el, cls) => { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); };

  /* ---------- picture helpers ---------- */
  let uidSeq = 0;
  const uid = p => `${p}${++uidSeq}_`;
  // A present as a picture. tight: crop to the box itself (for the little pictures in the trays).
  function giftSvg(g, opts, attrs) {
    const b = opts && opts.tight ? C.boxGeom(g.box) : null, side = b && Math.max(b.w, b.h) + 16;
    const view = b ? `${(150 - side / 2).toFixed(1)} ${(b.y + b.h / 2 - side / 2).toFixed(1)} ${side.toFixed(1)} ${side.toFixed(1)}` : `0 0 ${C.GIFT_W} ${C.GIFT_H}`;
    return `<svg viewBox="${view}" ${attrs || ''} aria-hidden="true">${C.renderGift(g, uid('g'), opts)}</svg>`;
  }
  const treeSvg = t => `<svg viewBox="0 0 ${C.TREE_W} ${C.TREE_H}" aria-hidden="true">${C.renderTree(t, uid('t'))}</svg>`;
  const img = (src, extra) => `<img src="${src}" alt="" ${extra || ''}>`;
  const friend = id => C.byId(C.FRIENDS, id) || C.FRIENDS[0];
  const button = (cls, label, html) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = cls;
    b.setAttribute('aria-label', label);
    b.innerHTML = html;
    return b;
  };

  /* ---------- dragging: every pick-up-able thing works by tap or by drag ---------- */
  let dragSize = null;
  function beginDrag(html, w, h) {
    dragSize = [w, h || w];
    const d = $('drag');
    d.innerHTML = html;
    d.style.width = dragSize[0] + 'px';
    d.style.height = dragSize[1] + 'px';
    d.hidden = false;
  }
  function moveDrag(p) {
    if (dragSize) $('drag').style.transform = `translate(${toStageX(p.x) - dragSize[0] / 2}px, ${p.y - dragSize[1] * 0.72}px) scale(1.05)`;
  }
  function endDrag() { dragSize = null; $('drag').hidden = true; $('drag').innerHTML = ''; }
  // o: ghost() html, w, h, over(point), drop(point, event), tap(), lift and settle (when a drag starts and ends).
  function dragOrTap(btn, o) {
    let start = null, moved = false, justDragged = false;
    btn.addEventListener('pointerdown', e => {
      if (start) return;
      start = Object.assign(toSafe(e), { id: e.pointerId });
      moved = false;
      try { btn.setPointerCapture(e.pointerId); } catch (err) {}
    });
    btn.addEventListener('pointermove', e => {
      if (!start || e.pointerId !== start.id) return;
      const p = toSafe(e);
      if (!moved && Math.hypot(p.x - start.x, p.y - start.y) > 14) {
        moved = true;
        beginDrag(o.ghost(), o.w, o.h);
        if (o.lift) o.lift();
        S.play('pick');
      }
      if (moved) moveDrag(p);
    });
    const finish = ok => e => {
      if (!start || e.pointerId !== start.id) return;
      const was = moved;
      start = null;
      moved = false;
      if (!was) return;
      endDrag();
      justDragged = true;
      setTimeout(() => { justDragged = false; }, 60);
      const p = toSafe(e), hit = ok && o.over(p);
      if (o.settle) o.settle(hit);
      if (hit) o.drop(p, e); else S.play('remove');
    };
    btn.addEventListener('pointerup', finish(true));
    btn.addEventListener('pointercancel', finish(false));
    btn.addEventListener('click', () => { if (!justDragged) o.tap(); });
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
    try { localStorage.setItem(C.STORAGE.sound, soundOn ? 'on' : 'off'); } catch (e) {}
    showSound();
    S.play('tap');
  });

  /* ---------- the living room ---------- */
  // Presents sit round the pot: [middle, floor, width]. The first ones go nearest the pot.
  const SPOTS = [[238, 850, 140], [526, 852, 140], [655, 838, 132], [112, 836, 132], [386, 886, 118], [772, 852, 132], [592, 890, 112], [178, 890, 112]];
  function enterHome(landed) {
    show('home');
    const bare = !tree.items.length && !tree.lights && !tree.tinsel && !tree.top;
    $('homeTree').innerHTML = treeSvg(tree);
    $('picTree').innerHTML = img(pic(tree.top ? 'top-' + tree.top : 'bauble-round-red'));
    $('picGift').innerHTML = giftSvg({ f: 'bunny', toy: 'teddy', paper: 'stars', ribbon: 'red' }, { noTag: true });
    const box = $('homeGifts');
    box.innerHTML = '';
    gifts.list.forEach((g, i) => {
      const [x, y, w] = SPOTS[i], h = (w * C.GIFT_H) / C.GIFT_W;
      box.insertAdjacentHTML('beforeend', giftSvg(g, {}, `style="z-index:${y};left:${x - w / 2}px;top:${(y - h).toFixed(1)}px;width:${w}px;height:${h.toFixed(1)}px"`));
      if (landed === g.f) {
        const el = box.lastElementChild, my = run;
        if (!reduce) el.animate([{ transform: 'translateY(-420px) rotate(-14deg)', opacity: 0 }, { transform: 'translateY(0) rotate(0)', opacity: 1, offset: 0.62 }, { transform: 'translateY(-26px) rotate(3deg)', offset: 0.78 }, { transform: 'none' }], { duration: 900, easing: 'ease-in' });
        setTimeout(() => { if (alive(my)) { S.play('land'); burst(x, y - 60, 'spark', { n: 8, spread: 90, colours: ['#FFF3C4', '#FFFFFF'] }); } }, reduce ? 0 : 560);
      }
    });
    $('goSleigh').classList.toggle('ready', gifts.list.length > 0);
    const next = bare ? 'goTree' : gifts.list.length ? 'goSleigh' : 'goGifts';
    hint(() => ({ tap: centreOf($(next)) }), landed ? 4200 : 3000);
  }
  const goTree = () => { S.play('pick'); enterTree(); };
  $('homeTree').addEventListener('click', goTree);
  $('goTree').addEventListener('click', goTree);
  $('goGifts').addEventListener('click', () => { S.play('pick'); enterWho(); });
  // Santa needs something to deliver: with no presents yet, wrapping one comes first.
  $('goSleigh').addEventListener('click', () => { S.play('bells'); if (gifts.list.length) enterLoad(); else enterWho(); });
  icon($('home'), 'home');
  icon($('back'), 'back');
  $('back').addEventListener('click', () => {
    S.play('tap');
    if (screen === 'toy') enterWho();
    else if (screen === 'wrap') enterToy(making.f);
    else enterHome();
  });

  /* ---------- decorating the tree ---------- */
  const svg = $('treeSvg');
  const TREE_TABS = [
    { id: 'baubles', name: 'Baubles', img: 'bauble-round-red' },
    { id: 'ornaments', name: 'Decorations', img: 'orn-cane' },
    { id: 'tinsel', name: 'Tinsel' },
    { id: 'lights', name: 'Lights' },
    { id: 'top', name: 'Top of the tree', img: 'top-star' },
  ];
  let past = [], treeTab = 'baubles', held = null;
  function enterTree() {
    show('tree');
    past = [];
    treeTab = 'baubles';
    $('treeClear').classList.remove('sure');
    drawTree();
    drawTreePanel();
    hint(() => {
      if (treeTab === 'baubles' || treeTab === 'ornaments') return { drag: [centreOf($('treeTray').children[1]), { x: 380, y: 500 }] };
      return { tap: centreOf($('treeTray').children[1]) };
    }, tree.items.length ? 7000 : 2600);
  }
  function drawTree() {
    svg.innerHTML = C.renderTree(tree, 'main_');
    $('treeUndo').disabled = !past.length;
    nightTime();
  }
  function change(next) {
    past.push(tree);
    if (past.length > 50) past.shift();
    tree = C.normaliseTree(next);
    saveTree();
    drawTree();
  }
  // A swatch of tinsel or lights: the real drawing, cropped to one loop.
  function swatch(kind, id) {
    const y = C.TREE.apex[1] + (kind === 'lights' ? 0.5 : 0.4) * (C.TREE.base - C.TREE.apex[1]);
    const art = kind === 'lights' ? C.drawLights(id, uid('sw')) : C.drawTinsel(id);
    return `<svg viewBox="${C.TREE.apex[0] - 46} ${y - 18} 92 92" style="overflow:hidden;border-radius:18px;background:${kind === 'lights' ? '#39406F' : '#5E9B6E'}" aria-hidden="true">${art}</svg>`;
  }
  function tabs(box, list, current, choose) {
    box.innerHTML = '';
    for (const t of list) {
      const b = button('tool', t.name, t.html || img(pic(t.img)));
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', String(t.id === current));
      b.addEventListener('click', () => { S.play('tap'); choose(t.id); });
      box.appendChild(b);
    }
  }
  function drawTreePanel() {
    tabs($('treeTools'), TREE_TABS.map(t => Object.assign({}, t, t.id === 'tinsel' ? { html: swatch('tinsel', 'gold') } : t.id === 'lights' ? { html: swatch('lights', 'rainbow') } : {})), treeTab,
      id => { treeTab = id; drawTreePanel(); armHint(); });
    const tray = $('treeTray');
    tray.innerHTML = '';
    tray.style.setProperty('--cols', treeTab === 'baubles' || treeTab === 'ornaments' ? 3 : 2);
    tray.style.setProperty('--rows', treeTab === 'baubles' ? '70px' : treeTab === 'ornaments' ? '108px' : '132px');
    if (treeTab === 'baubles' || treeTab === 'ornaments') {
      for (const it of treeTab === 'baubles' ? C.BAUBLES : C.ORNAMENTS) {
        const b = button('pickme', it.name, img(pic(it.img))), k = 832 / C.TREE_H;
        dragOrTap(b, {
          ghost: () => img(pic(it.img)), w: it.w * k * 1.1, h: C.heightAt(it.img, it.w) * k * 1.1,
          over: p => { const f = toTree(p); return C.onTree(f.x, f.y, 46); },
          drop: p => { const f = toTree(p); hang(it.id, { x: Math.round(f.x), y: Math.round(f.y - 12) }); },
          tap: () => hang(it.id, null),
        });
        tray.appendChild(b);
      }
      return;
    }
    const key = treeTab, list = { tinsel: C.TINSEL, lights: C.LIGHTS, top: C.TOPPERS }[key];
    for (const it of [null].concat(list)) {
      const on = it ? tree[key] === it.id : !tree[key];
      const b = button('pickme', it ? it.name : 'None', !it ? ICON.none : key === 'top' ? img(pic('top-' + it.id)) : swatch(key, it.id));
      b.setAttribute('aria-pressed', String(on));
      b.addEventListener('click', () => setTrim(key, it ? it.id : null));
      tray.appendChild(b);
    }
  }
  function setTrim(key, id) {
    if (tree[key] === id) return;
    change(Object.assign({}, tree, { [key]: id }));
    drawTreePanel();
    if (!id) { S.play('remove'); return; }
    S.play({ tinsel: 'tinsel', lights: 'lights', top: 'topper' }[key]);
    const tip = fromTree(C.TREE.apex[0], C.TREE.apex[1]);
    if (key === 'top') {
      burst(tip.x, tip.y - 40, 'star', { n: 9, spread: 150, colours: ['#FFD966', '#FFF1B8', '#FFFFFF'] });
      const el = svg.querySelector('.topper');
      if (el && !reduce) el.animate([{ transform: 'translateY(-60px)', opacity: 0 }, { transform: 'translateY(6px)', opacity: 1, offset: 0.7 }, { transform: 'none' }], { duration: 480, easing: 'ease-in' });
    } else burst(tip.x, 480, 'spark', { n: 12, spread: 260, rise: 20, colours: ['#FFF3C4', '#FFFFFF', '#FFD9E4'] });
  }
  // Tree-frame coordinates (600 x 780) to and from the safe area.
  const toTree = p => ({ x: ((p.x - 60) * C.TREE_W) / 640, y: ((p.y - 36) * C.TREE_H) / 832 });
  const fromTree = (x, y) => ({ x: 60 + (x * 640) / C.TREE_W, y: 36 + (y * 832) / C.TREE_H });
  function hang(id, at) {
    change(C.addItem(tree, id, at));
    S.play('hang');
    const it = tree.items[tree.items.length - 1], p = fromTree(it.x, it.y);
    burst(p.x, p.y, 'spark', { n: 5, spread: 60, rise: 16, size: 0.7, colours: ['#FFF3C4', '#FFFFFF'] });
    jiggle(tree.items.length - 1);
  }
  function jiggle(i) {
    const el = svg.querySelector(`.hang[data-i="${i}"] image`);
    if (!el || reduce) return;
    el.animate([{ transform: 'rotate(0deg)' }, { transform: 'rotate(-14deg)' }, { transform: 'rotate(11deg)' }, { transform: 'rotate(-5deg)' }, { transform: 'rotate(0deg)' }], { duration: 620, easing: 'ease-out' });
  }
  // Move something already on the tree; drop it off the tree to take it away; tap it to make it swing.
  svg.addEventListener('pointerdown', e => {
    const g = e.target.closest && e.target.closest('.hang');
    if (!g || held) return;
    const i = Number(g.getAttribute('data-i')), it = tree.items[i], f = toTree(toSafe(e));
    if (!it) return;
    held = { i, el: g, pid: e.pointerId, dx: it.x - f.x, dy: it.y - f.y, x: it.x, y: it.y, moved: false };
    try { svg.setPointerCapture(e.pointerId); } catch (err) {}
  });
  svg.addEventListener('pointermove', e => {
    if (!held || e.pointerId !== held.pid) return;
    const f = toTree(toSafe(e)), x = f.x + held.dx, y = f.y + held.dy, it = tree.items[held.i];
    if (!held.moved && Math.hypot(x - it.x, y - it.y) < 8) return;
    if (!held.moved) S.play('pick');
    Object.assign(held, { x, y, moved: true });
    held.el.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${it.r}) scale(1.12)`);
    held.el.style.opacity = C.onTree(x, y, 46) ? 1 : 0.45;
  });
  function letGo(e) {
    if (!held || e.pointerId !== held.pid) return;
    const h = held;
    held = null;
    if (!h.moved) { S.play('hang'); jiggle(h.i); return; }
    if (e.type !== 'pointerup') { drawTree(); return; }
    const items = tree.items.slice(), it = items.splice(h.i, 1)[0];
    if (C.onTree(h.x, h.y, 46)) {
      change(Object.assign({}, tree, { items: items.concat(Object.assign({}, it, { x: Math.round(h.x), y: Math.round(h.y) })) }));
      S.play('hang');
      jiggle(tree.items.length - 1);
    } else {
      change(Object.assign({}, tree, { items }));
      S.play('remove');
      const p = toSafe(e);
      burst(p.x, p.y, 'puff', { n: 4, spread: 40, rise: 10 });
    }
  }
  svg.addEventListener('pointerup', letGo);
  svg.addEventListener('pointercancel', letGo);
  icon($('treeUndo'), 'undo');
  icon($('treeClear'), 'clear');
  icon($('treeDone'), 'tick');
  $('treeUndo').addEventListener('click', () => {
    if (!past.length) return;
    tree = past.pop();
    saveTree();
    S.play('remove');
    drawTree();
    drawTreePanel();
  });
  // Taking everything off needs two taps, and Undo still brings it back.
  let clearTimer = 0;
  $('treeClear').addEventListener('click', () => {
    const b = $('treeClear');
    clearTimeout(clearTimer);
    if (!b.classList.contains('sure')) {
      b.classList.add('sure');
      S.play('tap');
      clearTimer = setTimeout(() => b.classList.remove('sure'), 2600);
      return;
    }
    b.classList.remove('sure');
    change(C.newTree());
    drawTreePanel();
    S.play('whoosh');
  });
  $('treeDone').addEventListener('click', () => {
    if (screen !== 'tree') return;
    enterHome();
    S.play('deck');
    burst(600, 330, 'star', { n: 14, spread: 330, rise: 40, dur: 1900, colours: ['#FFD966', '#FFF1B8', '#FF9FB0', '#A9E2B4'] });
  });

  /* ---------- presents: who, what, and wrapping it up ---------- */
  let making = null;            // the present being made: {f, toy, box, paper, ribbon, wish}
  const wishes = {};            // what each friend asked for, kept until their present is opened
  const wishOf = id => wishes[id] || (wishes[id] = C.makeWish(id));
  function enterWho() {
    show('who');
    const box = $('whoGrid');
    box.innerHTML = '';
    for (const f of C.FRIENDS) {
      const g = C.giftFor(gifts, f.id), s = C.FRIEND_SIZE[f.id], k = 520 / s[1];
      const b = button('who', f.name + (g ? ', has a present' : ''),
        `<div class="crop"><img src="${C.friendPic(f.id, 'wait')}" alt="" style="left:${(118 - s[2] * k).toFixed(1)}px"></div>` + (g ? giftSvg(g, { noTag: true }, 'class="has"') : ''));
      b.addEventListener('click', () => { S.play('hello', f.voice); enterToy(f.id); });
      box.appendChild(b);
    }
    const free = C.FRIENDS.findIndex(f => !C.giftFor(gifts, f.id));
    hint(() => ({ tap: centreOf(box.children[Math.max(0, free)]) }), 3000);
  }
  // The letter to Santa: the friend's face and a picture of what they would like.
  function letterSvg(f, toy) {
    const h = Math.min(124, C.heightAt('toy-' + toy, 150)), w = (150 * h) / C.heightAt('toy-' + toy, 150);
    return `<svg viewBox="0 0 214 286"><defs><clipPath id="letterFace"><circle cx="107" cy="66" r="60"/></clipPath></defs>
      <circle cx="107" cy="66" r="66" fill="#FBE0D2"/><g clip-path="url(#letterFace)">${C.faceImage(f, 107, 66, 64)}</g>
      <path d="M107 160c-10-7-12-13-8.500-17 3.200-3.600 7.500-2 8.500 1.600 1-3.600 5.300-5.200 8.500-1.600 3.500 4 1.500 10-8.500 17z" fill="#E5566B"/>
      <image href="${pic('toy-' + toy)}" x="${(107 - w / 2).toFixed(1)}" y="${(284 - h).toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}"/></svg>`;
  }
  const plainBox = (part, attrs) => giftSvg({ f: 'bunny', toy: 'teddy', box: 'square' }, { plain: true, part, noTag: true }, attrs);
  function enterToy(f) {
    const my = show('toy');
    making = { f, toy: null, box: 'square', paper: null, ribbon: null, wish: wishOf(f) };
    $('letter').innerHTML = letterSvg(f, making.wish);
    $('letter').setAttribute('aria-label', `${friend(f).name} would like a ${C.byId(C.TOYS, making.wish).name.toLowerCase()}`);
    $('openBox').innerHTML = plainBox('inside', 'style="z-index:-2"') + plainBox('base');
    const shelves = [$('shelfA'), $('shelfB')];
    shelves.forEach(s => { s.innerHTML = ''; });
    let wished = null;
    C.TOYS.forEach((t, i) => {
      const b = button('toy' + (t.id === making.wish ? ' wished' : ''), t.name, img(pic('toy-' + t.id)));
      if (t.id === making.wish) wished = b;
      dragOrTap(b, {
        ghost: () => img(pic('toy-' + t.id)), w: 170,
        over: p => p.y > 470,
        drop: p => packToy(t.id, b, p, my),
        tap: () => packToy(t.id, b, null, my),
        lift: () => { b.style.opacity = 0.25; },
        settle: ok => { if (!ok) b.style.opacity = ''; },
      });
      shelves[Math.floor(i / 5)].appendChild(b);
    });
    hint(() => ({ drag: [centreOf(wished), { x: 600, y: 620 }] }), 2800);
  }
  async function packToy(id, btn, at, my) {
    if (!alive(my) || making.toy) return;
    making.toy = id;
    cancelHint();
    btn.style.opacity = 0;
    const box = C.boxGeom('square'), k = 340 / C.GIFT_W, BOX_TOP = 374, rim = BOX_TOP + box.lidY * k;
    const w = 170, h = Math.min(200, C.heightAt('toy-' + id, w));
    S.play('pick');
    await new Promise(done => flyTo(img(pic('toy-' + id), 'style="width:100%;height:100%;object-fit:contain"'), at || centreOf(btn), { x: 600, y: rim - h / 2 - 10 }, { w, h, end: 1, dur: at ? 260 : 620, arc: at ? 20 : 60 }, done));
    if (!alive(my)) return;
    // It drops behind the front of the box, then the lid goes on.
    const inside = document.createElement('img');
    inside.className = 'in';
    inside.alt = '';
    inside.src = pic('toy-' + id);
    inside.style.cssText = `left:${170 - w / 2}px;top:${(rim - BOX_TOP - h - 10).toFixed(1)}px;width:${w}px;height:${h}px;z-index:-1`;
    $('openBox').prepend(inside);
    S.play('plop');
    const drop = inside.animate([{ transform: 'translateY(0) scale(1)' }, { transform: `translateY(${h + 6}px) scale(0.86)` }], { duration: reduce ? 60 : 420, easing: 'ease-in', fill: 'forwards' });
    await drop.finished.catch(() => {});
    if (!alive(my)) return;
    inside.remove();
    $('openBox').insertAdjacentHTML('beforeend', plainBox('lid'));
    const lid = $('openBox').lastElementChild;
    if (!reduce) lid.animate([{ transform: 'translateY(-190px) rotate(-9deg)', opacity: 0 }, { transform: 'translateY(0)', opacity: 1, offset: 0.75 }, { transform: 'translateY(-5px)', offset: 0.88 }, { transform: 'none' }], { duration: 520, easing: 'ease-in' });
    await wait(reduce ? 100 : 420);
    if (!alive(my)) return;
    S.play('land');
    await wait(420);
    if (alive(my)) enterWrap();
  }

  const WRAP_TABS = ['box', 'paper', 'ribbon'];
  let wrapTab = 'box', wrapped = 0;     // wrapped: how much of the box has paper on, 0 to 1
  function enterWrap() {
    show('wrap');
    wrapTab = 'box';
    wrapped = 0;
    making.paper = making.ribbon = null;
    drawWrap();
    drawWrapPanel();
    hint(() => {
      const kids = $('wrapTray').children;
      if (making.paper && wrapped < 1) return { rub: { x: 400, y: 600 } };
      if (making.ribbon) return { tap: centreOf($('wrapDone')) };
      return { tap: centreOf(kids[Math.min(1, kids.length - 1)]) };
    }, 2400);
  }
  function drawWrap() {
    const g = { f: making.f, toy: making.toy, box: making.box, paper: making.paper, ribbon: making.ribbon };
    $('wrapBox').innerHTML = giftSvg(g, { plain: !making.paper, wrap: wrapped, noRibbon: !making.ribbon, noTag: !making.ribbon });
    $('wrapDone').hidden = !making.ribbon;
  }
  function drawWrapPanel() {
    const g = { f: making.f, toy: making.toy, box: making.box, paper: making.paper || 'stars', ribbon: making.ribbon || 'red' };
    const icons = {
      box: giftSvg(g, { plain: true, noTag: true, tight: true }),
      paper: giftSvg(g, { noRibbon: true, noTag: true, tight: true }),
      ribbon: img(pic('bow-' + g.ribbon)),
    };
    const names = { box: 'Box', paper: 'Paper', ribbon: 'Ribbon' };
    tabs($('wrapTools'), WRAP_TABS.filter(t => t !== 'ribbon' || wrapped === 1).map(id => ({ id, name: names[id], html: icons[id] })), wrapTab,
      id => { wrapTab = id; drawWrapPanel(); armHint(); });
    const tray = $('wrapTray');
    tray.innerHTML = '';
    tray.style.setProperty('--cols', wrapTab === 'box' ? 1 : 2);
    tray.style.setProperty('--rows', wrapTab === 'box' ? '164px' : wrapTab === 'paper' ? '124px' : '132px');
    const list = { box: C.BOXES, paper: C.PAPERS, ribbon: C.RIBBONS }[wrapTab], key = wrapTab;
    for (const it of list) {
      const html = key === 'box' ? giftSvg(Object.assign({}, g, { box: it.id }), { plain: true, noTag: true, tight: true })
        : key === 'paper' ? giftSvg(Object.assign({}, g, { paper: it.id }), { noRibbon: true, noTag: true, tight: true }) : img(pic('bow-' + it.id));
      const b = button('pickme', it.name, html);
      b.setAttribute('aria-pressed', String(making[key] === it.id));
      b.addEventListener('click', () => chooseWrap(key, it.id));
      tray.appendChild(b);
    }
  }
  function chooseWrap(key, id) {
    making[key] = id;
    drawWrap();
    const box = $('wrapBox').firstElementChild;
    if (key === 'box') {
      S.play('pop');
      if (!reduce) box.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.06, 0.94)' }, { transform: 'scale(0.98, 1.03)' }, { transform: 'scale(1)' }], { duration: 380 });
      const my = run;
      // On to the paper, unless she is only changing her mind about a box that is already wrapped.
      if (!making.paper) setTimeout(() => { if (alive(my) && wrapTab === 'box') { wrapTab = 'paper'; drawWrapPanel(); armHint(1800); } }, 620);
    } else if (key === 'paper') {
      S.play('paper');
      if (wrapped < 1) armHint(1200);
    } else {
      S.play('bow');
      const bow = box.querySelector('.bow'), c = centreOf(bow);
      burst(c.x, c.y, 'spark', { n: 9, spread: 110, colours: ['#FFF3C4', '#FFFFFF', '#FFD9E4'] });
      armHint(3200);
    }
    drawWrapPanel();
  }
  // Rub the box to smooth the paper on (or just tap it a few times).
  function smooth(by) {
    if (!making.paper || wrapped >= 1) return;
    const before = wrapped;
    wrapped = Math.min(1, wrapped + by);
    if (Math.floor(before * 7) !== Math.floor(wrapped * 7)) S.play('paper');
    drawWrap();
    if (wrapped < 1) return;
    S.play('wrapped');
    burst(400, 600, 'star', { n: 10, spread: 230, colours: ['#FFD966', '#FFFFFF', '#FF9FB0'] });
    wrapTab = 'ribbon';
    drawWrapPanel();
    armHint(1800);
  }
  let rub = null;
  $('wrapBox').addEventListener('pointerdown', e => {
    rub = Object.assign(toSafe(e), { id: e.pointerId, far: 0 });
    try { $('wrapBox').setPointerCapture(e.pointerId); } catch (err) {}
  });
  $('wrapBox').addEventListener('pointermove', e => {
    if (!rub || e.pointerId !== rub.id) return;
    const p = toSafe(e), d = Math.hypot(p.x - rub.x, p.y - rub.y);
    if (d < 6) return;
    rub = Object.assign(p, { id: rub.id, far: rub.far + d });
    smooth(d / 1100);
  });
  const rubEnd = e => { if (rub && e.pointerId === rub.id) { const far = rub.far; rub = null; $('wrapBox').dataset.rubbed = far > 20 ? '1' : ''; } };
  $('wrapBox').addEventListener('pointerup', rubEnd);
  $('wrapBox').addEventListener('pointercancel', rubEnd);
  $('wrapBox').addEventListener('click', () => {
    if ($('wrapBox').dataset.rubbed) { $('wrapBox').dataset.rubbed = ''; return; }
    if (making.paper && wrapped < 1) { smooth(0.26); return; }
    // A shake to guess what is inside.
    S.play('rattle');
    const b = $('wrapBox').firstElementChild;
    if (b && !reduce) b.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(-3deg)' }, { transform: 'rotate(3deg)' }, { transform: 'rotate(-2deg)' }, { transform: 'rotate(0)' }], { duration: 360 });
  });
  icon($('wrapDone'), 'tick');
  $('wrapDone').addEventListener('click', () => {
    if (screen !== 'wrap' || !making.ribbon) return;
    gifts = C.addGift(gifts, making);
    saveGifts();
    S.play('whoosh');
    enterHome(making.f);
  });

  /* ---------- the sleigh, with its reindeer and a pile of presents ---------- */
  // The sleigh is w wide with its left edge at 0. Sizes are in the team's own pixels.
  const PILE = GEO.pile || [], HITCH = GEO.hitch || [0.9, 0.5], NECK = GEO.harness || [0.5, 0.65];
  function teamGeom(w) {
    const h = C.heightAt('sleigh', w), gift = w * 0.205;
    // front: roughly where the next present lands.
    return { w, h, gift, front: { x: 0.8 * w, y: 0.5 * h } };
  }
  function cargoHtml(list, g) {
    return list.map((gift, i) => {
      const [x, foot] = PILE[i], w = g.gift, h = (w * C.GIFT_H) / C.GIFT_W;
      return giftSvg(gift, { noTag: true }, `data-f="${gift.f}" style="left:${(x * g.w - w / 2).toFixed(1)}px;top:${(foot * g.h - h).toFixed(1)}px;width:${w.toFixed(1)}px;height:${h.toFixed(1)}px;z-index:${10 - i}"`);
    }).join('');
  }
  // Two reindeer in front (one picture, trotting out of step), with reins from the front of the sleigh.
  function buildTeam(el, w, list) {
    const g = teamGeom(w), dw = w * 0.42, dh = C.heightAt('reindeer', dw);
    const deer = [[w * 1.0, g.h * 0.96 - dh, 'a'], [w * 1.36, g.h * 0.88 - dh, 'b']];
    const hx = HITCH[0] * w, hy = HITCH[1] * g.h;
    const reins = deer.map(([x, y]) => {
      const nx = x + NECK[0] * dw, ny = y + NECK[1] * dh;
      return `<path d="M${hx.toFixed(0)} ${hy.toFixed(0)}Q${((hx + nx) / 2).toFixed(0)} ${(Math.max(hy, ny) + 22).toFixed(0)} ${nx.toFixed(0)} ${ny.toFixed(0)}" fill="none" stroke="#7E2A2A" stroke-width="4" stroke-linecap="round"/>`;
    }).join('');
    el.innerHTML = `<div class="cargo">${cargoHtml(list, g)}</div>` + img(pic('sleigh'), `style="left:0;top:0;width:${w}px;z-index:2"`) +
      deer.map(([x, y, c]) => img(pic('reindeer'), `class="deer ${c}" style="left:${x.toFixed(0)}px;top:${y.toFixed(0)}px;width:${dw.toFixed(0)}px;z-index:2"`)).join('') +
      `<svg class="in" style="left:0;top:0;width:${w}px;height:${g.h.toFixed(0)}px;z-index:3" viewBox="0 0 ${w} ${g.h.toFixed(0)}">${reins}</svg>`;
    el.style.width = w + 'px';
    el.style.height = g.h + 'px';
    return g;
  }
  function makeSnow() {
    let s = '';
    for (let i = 0; i < 26; i++) {
      const d = rand(5, 13);
      s += `<i style="left:${rand(0, 108).toFixed(1)}%;width:${d.toFixed(1)}px;height:${d.toFixed(1)}px;opacity:${rand(0.45, 0.9).toFixed(2)};animation-duration:${rand(9, 17).toFixed(1)}s;animation-delay:-${rand(0, 17).toFixed(1)}s"></i>`;
    }
    $('snow').innerHTML = s;
  }
  makeSnow();

  /* ---------- loading the sleigh ---------- */
  let loaded = [];
  function enterLoad() {
    const my = show('load'), team = $('loadTeam'), SW = 580, TX = 70;
    loaded = [];
    const geo = teamGeom(SW), TY = 690 - geo.h, n = gifts.list.length;
    Object.assign(team.style, { left: TX + 'px', top: TY + 'px' });
    buildTeam(team, SW, loaded);
    $('loadGo').hidden = true;
    const box = $('loadGifts');
    box.innerHTML = '';
    const seat = { x: TX + geo.front.x, y: TY + geo.front.y - 30 };
    gifts.list.forEach((g, i) => {
      // One row in the snow.
      const w = 146, h = (w * C.GIFT_H) / C.GIFT_W, step = Math.min(170, 1130 / n);
      const b = button('parcel', `Present for ${friend(g.f).name}`, giftSvg(g));
      Object.assign(b.style, { left: 600 + (i - (n - 1) / 2) * step - w / 2 + 'px', top: 878 - h - (i % 2) * 14 + 'px', width: w + 'px', height: h + 'px' });
      const put = () => {
        if (!alive(my) || loaded.includes(g)) return;
        loaded.push(g);
        S.play('land');
        buildTeam(team, SW, loaded);
        burst(seat.x, seat.y, 'spark', { n: 7, spread: 90, colours: ['#FFF3C4', '#FFFFFF'] });
        if (loaded.length === gifts.list.length) { $('loadGo').hidden = false; S.play('bells'); }
        armHint(2200);
      };
      dragOrTap(b, {
        ghost: () => giftSvg(g), w: 130, h: 147,
        over: p => p.x > TX - 60 && p.y > TY - 160 && p.y < TY + geo.h + 60,
        drop: () => { b.remove(); put(); },
        tap: () => {
          if (b.dataset.gone) return;
          b.dataset.gone = '1';
          const from = centreOf(b);
          b.style.visibility = 'hidden';
          S.play('pick');
          flyTo(giftSvg(g, {}, 'style="width:100%;height:100%"'), from, seat, { w, h, end: 0.68, arc: 150 }, () => { b.remove(); put(); });
        },
        lift: () => { b.style.opacity = 0.2; },
        settle: ok => { if (!ok) b.style.opacity = ''; },
      });
      box.appendChild(b);
    });
    hint(() => {
      const next = [...box.children].find(b => !b.dataset.gone);
      return next ? { drag: [centreOf(next), seat] } : { tap: centreOf($('loadGo')) };
    }, 2400);
  }
  icon($('loadGo'), 'next');
  $('loadGo').addEventListener('click', () => { if (screen === 'load') enterFly(); });

  /* ---------- flying from house to house ---------- */
  const GAP = 960, GROUND = 838;      // stage pixels between houses, and where they stand
  // The snowy lane the houses stand on, with little trees between them. It slides along under the sleigh.
  function laneSvg(n) {
    const x0 = -900, x1 = n * GAP + 1100;
    let d = `M${x0} 960V806`, pines = '';
    for (let x = x0; x < x1; x += 240) d += `q120 ${(x / 240) % 2 ? 34 : -34} 240 0`;
    const rnd = C.seeded(11);
    for (let x = x0 + 80; x < x1; x += 118) {
      const off = ((x - 430) % GAP + GAP) % GAP;
      if (off < 260 || off > GAP - 260) continue;
      const s = 0.7 + rnd() * 0.65, y = 812 + rnd() * 22;
      const h = 200 * s, w = (h * 120) / C.heightAt('pine', 120);
      pines += `<image href="${pic('pine')}" x="${(x + rnd() * 40 - w / 2).toFixed(0)}" y="${(y + 14 - h).toFixed(0)}" width="${w.toFixed(0)}" height="${h.toFixed(0)}"/>`;
    }
    return `<svg style="position:absolute;left:0;top:0" width="1200" height="900" viewBox="0 0 1200 900" aria-hidden="true"><defs><linearGradient id="laneSnow" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#C9D8F3"/></linearGradient></defs>${pines}<path d="${d}V960z" fill="url(#laneSnow)"/></svg>`;
  }
  async function enterFly() {
    const my = show('fly'), team = $('flyTeam'), street = $('street'), list = loaded.slice(), SW = 390;
    let aboard = list.slice();
    const g = buildTeam(team, SW, aboard), TX = 250, TY = 64;
    Object.assign(team.style, { left: TX + 'px', top: TY + 'px', transform: '' });
    const dropX = TX + g.front.x;
    street.innerHTML = laneSvg(list.length);
    const HW = 330, kinds = ['pink', 'mint', 'blue'];
    const houses = list.map((gift, i) => {
      const kind = kinds[i % 3], h = C.heightAt('house-' + kind, HW), chim = (GEO.houses && GEO.houses[kind]) || [0.5, 0];
      const b = button('house', `${friend(gift.f).name}’s house`,
        // A sign in the snow shows whose house it is.
        img(pic('house-' + kind)) + `<svg class="plate" viewBox="0 0 120 190" aria-hidden="true"><defs><clipPath id="door${i}"><circle cx="60" cy="60" r="49"/></clipPath></defs><path d="M54 104h13v78q-7 5-13 0z" fill="#A8744A" stroke="#6E4630" stroke-width="3"/><circle cx="60" cy="60" r="56" fill="#FFF9F1" stroke="#A8744A" stroke-width="6"/><g clip-path="url(#door${i})">${C.faceImage(gift.f, 60, 60, 52)}</g><path d="M36 184q24-17 48 0z" fill="#FFFFFF"/></svg>`);
      const left = dropX + (i + 1) * GAP - chim[0] * HW, top = GROUND - h;
      Object.assign(b.style, { left: left + 'px', top: top + 'px', width: HW + 'px' });
      b.disabled = true;
      street.appendChild(b);
      return { b, chimney: { x: dropX, y: top + chim[1] * h }, gift };
    });
    let at = 0;
    const slide = async i => {
      const to = -i * GAP;
      const an = street.animate([{ transform: `translateX(${at}px)` }, { transform: `translateX(${to}px)` }], { duration: reduce ? 300 : 2400, easing: 'cubic-bezier(.45,.05,.35,1)', fill: 'forwards' });
      at = to;
      await an.finished.catch(() => {});
      street.style.transform = `translateX(${to}px)`;
      an.cancel();
    };
    S.play('jingle');
    for (let i = 0; i < houses.length; i++) {
      const h = houses[i];
      if (i) S.play('bells');
      await slide(i + 1);
      if (!alive(my)) return;
      drift(h.chimney.x + 90, h.chimney.y + 40, 'zed', { n: 3, size: 0.8 });
      h.b.disabled = false;
      hint({ tap: { x: h.chimney.x, y: h.chimney.y + 60 } }, i ? 3600 : 1800);
      await new Promise(done => h.b.addEventListener('click', done, { once: true }));
      if (!alive(my)) return;
      h.b.disabled = true;
      cancelHint();
      // The present floats down into the chimney.
      const el = team.querySelector(`.cargo [data-f="${h.gift.f}"]`), from = el ? centreOf(el) : { x: dropX, y: TY + g.front.y };
      aboard = aboard.filter(x => x !== h.gift);
      buildTeam(team, SW, aboard);
      S.play('drop');
      const w = g.gift, gh = (w * C.GIFT_H) / C.GIFT_W;
      await new Promise(done => flyTo(giftSvg(h.gift, { noTag: true }, 'style="width:100%;height:100%"'), from, { x: h.chimney.x, y: h.chimney.y + 6 }, { w, h: gh, end: 0.42, dur: 900, arc: 40 }, done));
      if (!alive(my)) return;
      S.play('chimney');
      burst(h.chimney.x, h.chimney.y, 'puff', { n: 6, spread: 70, rise: 40 });
      burst(h.chimney.x, h.chimney.y, 'star', { n: 7, spread: 120, rise: 70, colours: ['#FFD966', '#FFF1B8'] });
      drift(h.chimney.x, h.chimney.y - 10, 'heart', { n: 3, height: 150, size: 0.8 });
      await wait(reduce ? 500 : 1150);
      if (!alive(my)) return;
    }
    S.play('bells');
    await team.animate([{ transform: 'translate(0, 0)' }, { transform: 'translate(-40px, 20px)', offset: 0.2 }, { transform: 'translate(1300px, -260px) rotate(-10deg)' }], { duration: reduce ? 200 : 1700, easing: 'ease-in', fill: 'forwards' }).finished.catch(() => {});
    if (!alive(my)) return;
    for (const an of team.getAnimations()) if (!(window.CSSAnimation && an instanceof CSSAnimation)) an.cancel();
    enterMorning(list);
  }

  /* ---------- Christmas morning: each friend opens their present ---------- */
  let queue = [], opened = [], taps = 0, opening = false;
  // Friends are drawn from the Bakery's pictures: every pose shares one size and a feet point.
  function placePal(el, id, height, x, floor) {
    const s = C.FRIEND_SIZE[id], k = height / 900;
    Object.assign(el.style, { width: (s[0] * k).toFixed(1) + 'px', height: (s[1] * k).toFixed(1) + 'px', left: (x - s[2] * k).toFixed(1) + 'px', top: (floor - s[3] * k).toFixed(1) + 'px' });
  }
  const mood = m => { const i = $('pal').querySelector('img'); if (i) i.src = C.friendPic(queue[0].f, m); };
  function enterMorning(list) {
    queue = list.slice();
    opened = [];
    nextFriend();
  }
  function nextFriend() {
    const my = show('morning'), g = queue[0], pal = $('pal');
    taps = 0;
    opening = false;
    for (const m of C.MOODS) { const im = new Image(); im.src = C.friendPic(g.f, m); }
    pal.className = 'pal bob';
    pal.innerHTML = img(C.friendPic(g.f, 'wait'));
    placePal(pal, g.f, 600, 400, 838);
    $('bigGift').innerHTML = giftSvg(g);
    $('bigGift').disabled = false;
    $('morningNext').hidden = true;
    if (!reduce) pal.animate([{ transform: 'translateX(-420px)' }, { transform: 'translateX(-180px) translateY(-18px)', offset: 0.5 }, { transform: 'none' }], { duration: 800, easing: 'ease-out' });
    setTimeout(() => { if (alive(my)) S.play('hello', friend(g.f).voice); }, reduce ? 100 : 700);
    hint(() => (opening ? { tap: centreOf($('morningNext')) } : { tap: { x: 860, y: 660 } }), 2600);
  }
  $('bigGift').addEventListener('click', () => {
    if (screen !== 'morning' || opening) return;
    taps++;
    if (taps < 3) {
      S.play('rattle');
      const b = $('bigGift').firstElementChild;
      if (!reduce) b.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(-5deg) translateY(-8px)' }, { transform: 'rotate(5deg)' }, { transform: 'rotate(-3deg)' }, { transform: 'rotate(0)' }], { duration: 420 });
      burst(860, 560, 'spark', { n: 4 + taps * 3, spread: 170, colours: ['#FFD966', '#FFFFFF'] });
      if (taps === 1) mood('wow');
      return;
    }
    openGift();
  });
  async function openGift() {
    const my = run, g = queue[0], box = $('bigGift');
    opening = true;
    box.disabled = true;
    cancelHint();
    // Opened presents leave the pile straight away, so going home now never brings one back.
    gifts = C.removeGift(gifts, g.f);
    saveGifts();
    const loved = wishes[g.f] === g.toy;
    delete wishes[g.f];
    const k = 440 / C.GIFT_W, geo = C.boxGeom(g.box), rim = geo.lidY * k;
    const th = Math.min(300, C.heightAt('toy-' + g.toy, 290)), tw = (290 * th) / C.heightAt('toy-' + g.toy, 290);
    box.innerHTML = giftSvg(g, { part: 'inside' }) + img(pic('toy-' + g.toy), `class="in" style="left:${220 - tw / 2}px;top:${rim.toFixed(0)}px;width:${tw.toFixed(0)}px;height:${th.toFixed(0)}px"`) +
      giftSvg(g, { part: 'base', noTag: true }) + giftSvg(g, { part: 'lid', noTag: true });
    const [, toy, , lid] = box.children;
    S.play('open');
    lid.animate([{ transform: 'none', opacity: 1 }, { transform: 'translate(60px, -230px) rotate(24deg)', opacity: 1, offset: 0.6 }, { transform: 'translate(190px, -170px) rotate(70deg)', opacity: 0 }], { duration: reduce ? 60 : 900, easing: 'ease-out', fill: 'forwards' });
    toy.animate([{ transform: 'translateY(0) scale(0.7)' }, { transform: `translateY(${-th - 24}px) scale(1.08)`, offset: 0.7 }, { transform: `translateY(${-th + 6}px) scale(1)` }], { duration: reduce ? 60 : 900, easing: 'ease-out', fill: 'forwards' });
    mood('wow');
    burst(860, 480, 'star', { n: 16, spread: 260, rise: 90, colours: ['#FFD966', '#FF9FB0', '#A9E2B4', '#96D3F5', '#FFFFFF'] });
    await wait(reduce ? 300 : 1000);
    if (!alive(my)) return;
    mood('happy');
    replay($('pal'), 'hop');
    S.play('yay', friend(g.f).voice);
    // Every toy is loved. The one they asked for gets a few more hearts.
    drift(420, 300, 'heart', { n: loved ? 9 : 4, every: 150, height: 220, wobble: loved ? 150 : 80 });
    await wait(reduce ? 200 : 900);
    if (!alive(my)) return;
    if (loved) S.play('tada');
    $('pal').className = 'pal bob';
    opened.push(g);
    $('morningNext').hidden = false;
    armNext();
  }
  const armNext = () => hint(() => ({ tap: centreOf($('morningNext')) }), 2600);
  $('pal').addEventListener('click', () => { if (screen === 'morning') { replay($('pal'), 'hop'); S.play('hello', friend(queue[0].f).voice); } });
  icon($('morningNext'), 'next');
  $('morningNext').addEventListener('click', () => {
    if (screen !== 'morning' || !opened.includes(queue[0])) return;
    S.play('pick');
    queue.shift();
    if (queue.length) nextFriend(); else enterParty();
  });

  /* ---------- everyone together by the tree ---------- */
  function enterParty() {
    show('party');
    $('partyTree').innerHTML = treeSvg(tree);
    const row = $('partyRow'), n = opened.length, step = Math.min(250, 1080 / n), height = Math.min(430, step * 1.7);
    row.innerHTML = '';
    opened.forEach((g, i) => {
      const x = 600 + (i - (n - 1) / 2) * step - (n > 5 ? 40 : 0);
      const b = button('pal bob', friend(g.f).name, img(C.friendPic(g.f, 'happy')) + img(pic('toy-' + g.toy), 'class="toyAt"'));
      placePal(b, g.f, height, x, 840 - (i % 2) * 26);
      b.style.zIndex = i % 2 ? 2 : 3;
      const feet = C.FRIEND_SIZE[g.f][2] * (height / 900);
      b.lastElementChild.style.left = feet + height * 0.03 + 'px';
      b.addEventListener('click', () => {
        replay(b, 'hop');
        S.play('yay', friend(g.f).voice);
        const c = centreOf(b);
        burst(c.x, c.y - height * 0.3, 'heart', { n: 4, spread: 80 });
      });
      row.appendChild(b);
    });
    S.play('jingle');
    burst(600, 300, 'star', { n: 22, spread: 460, rise: 60, dur: 2400, colours: ['#FFD966', '#FF9FB0', '#A9E2B4', '#96D3F5'] });
    hint({ tap: { x: 1085, y: 790 } }, 9000);
  }
  icon($('partyDone'), 'tick');
  $('partyDone').addEventListener('click', () => { if (screen === 'party') { S.play('pick'); enterHome(); } });

  /* ---------- start ---------- */
  showSound();
  enterHome();
  // For grown-ups and tests: a peek at the state (read-only copies).
  window.ChristmasGame = {
    state: () => ({ screen, tree: C.normaliseTree(tree), gifts: C.normaliseGifts(gifts), making: making && Object.assign({}, making), wrapped, loaded: loaded.length, opened: opened.length }),
  };
})();
