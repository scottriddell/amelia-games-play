/* Dress-Up Studio: the screen. Tabs open wardrobe drawers; every tile previews the item on her own doll.
   All the dressing rules and drawing live in doll.js (window.DressUp). */
(() => {
  'use strict';
  const DU = window.DressUp;
  const $ = id => document.getElementById(id);
  const stage = $('stage'), stageSvg = $('stageSvg'), panel = $('panel'), tabsEl = $('tabs'), hint = $('hint');
  const KEYS = DU.STORAGE;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- saved state ---------- */
  const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  let look = DU.normalise(read(KEYS.look));
  let photos = DU.normalisePhotos(read(KEYS.photos));
  let history = [];

  /* ---------- sound (gentle chimes, off switch remembered) ---------- */
  let ac = null, soundOn = true;
  try { if (localStorage.getItem(KEYS.sound) === 'off') soundOn = false; } catch (e) {}
  function audio() {
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      if (ac.state !== 'running' && ac.resume) ac.resume().catch(() => {});
    } catch (e) { ac = null; }
    return ac;
  }
  document.addEventListener('touchend', () => { if (soundOn) audio(); }, true);
  document.addEventListener('click', () => { if (soundOn) audio(); }, true);
  function chime(notes, gap = 0.12) {
    if (!soundOn || !audio()) return;
    try {
      const t0 = ac.currentTime + 0.02;
      notes.forEach((f, i) => {
        const o = ac.createOscillator(), g = ac.createGain(), at = t0 + i * gap;
        o.type = 'sine'; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, at);
        g.gain.linearRampToValueAtTime(0.05, at + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0001, at + 0.7);
        o.connect(g); g.connect(ac.destination);
        o.start(at); o.stop(at + 0.8);
      });
    } catch (e) {}
  }
  function shutter() {
    if (!soundOn || !audio()) return;
    try {
      const len = Math.floor(ac.sampleRate * 0.08), buf = ac.createBuffer(1, len, ac.sampleRate), data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
      const src = ac.createBufferSource(), g = ac.createGain();
      g.gain.value = 0.12; src.buffer = buf; src.connect(g); g.connect(ac.destination); src.start();
    } catch (e) {}
    setTimeout(() => chime([880, 1174.66], 0.09), 90);
  }
  const soundBtn = $('sound');
  function showSound() { soundBtn.textContent = soundOn ? 'Sound on' : 'Sound off'; soundBtn.setAttribute('aria-pressed', String(soundOn)); }
  soundBtn.addEventListener('click', () => {
    soundOn = !soundOn; showSound();
    try { localStorage.setItem(KEYS.sound, soundOn ? 'on' : 'off'); } catch (e) {}
    if (soundOn) chime([523.25]);
  });

  /* ---------- the wardrobe drawers ---------- */
  const tiles = (key, label, opts) => Object.assign({ type: 'tiles', key, label }, opts || {});
  const swatches = (key, label) => ({ type: 'swatches', key, label });
  const patterns = (key, colorKey, label) => ({ type: 'patterns', key, colorKey, label });
  const TABS = [
    { id: 'show', icon: '💌', label: 'Show', sections: [
      tiles('scene', 'Pick an invitation', { ids: DU.INVITATIONS, view: '-30 24 460 670', invitations: true }),
      { type: 'picnic', label: 'Picnic outfit' }] },
    { id: 'me', icon: '🙂', label: 'Me', sections: [swatches('skin', 'Skin'), tiles('eyes', 'Eyes', { wide: true }), swatches('eyeColor', 'Eye colour'),
      tiles('mouth', 'Mouth'), swatches('lips', 'Lips'), tiles('cheeks', 'Cheeks', { wide: true })] },
    { id: 'hair', icon: '💇', label: 'Hair', sections: [tiles('hair', 'Hair style'), swatches('hairColor', 'Hair colour'), tiles('fringe', 'Fringe', { wide: true })] },
    { id: 'tops', icon: '👚', label: 'Tops', sections: [tiles('top', 'Tops'), swatches('topColor', 'Colour'), patterns('topPattern', 'topColor', 'Pattern')] },
    { id: 'bottoms', icon: '👖', label: 'Bottoms', sections: [tiles('bottom', 'Skirts and pants'), swatches('bottomColor', 'Colour'), patterns('bottomPattern', 'bottomColor', 'Pattern')] },
    { id: 'dresses', icon: '👗', label: 'Dresses', sections: [tiles('dress', 'Dresses'), swatches('dressColor', 'Colour'), patterns('dressPattern', 'dressColor', 'Pattern')] },
    { id: 'shoes', icon: '👟', label: 'Shoes', sections: [tiles('shoes', 'Shoes'), swatches('shoeColor', 'Colour')] },
    { id: 'hats', icon: '👑', label: 'Hats', sections: [tiles('hat', 'Hats, ears and headbands'), swatches('hatColor', 'Colour')] },
    { id: 'sparkle', icon: '💎', label: 'Sparkle', sections: [tiles('necklace', 'Necklaces'), tiles('bracelet', 'Bracelets'),
      tiles('glasses', 'Glasses and sunglasses', { wide: true }), tiles('earrings', 'Earrings', { wide: true }),
      tiles('carry', 'Hold'), swatches('bling', 'Sparkle colour')] },
    { id: 'wings', icon: '🦋', label: 'Wings', sections: [tiles('wings', 'Wings', { wide: true }), swatches('wingColor', 'Colour')] },
    { id: 'places', icon: '🌈', label: 'Places', sections: [tiles('scene', 'Places', { wide: true })] },
    { id: 'photos', icon: '📸', label: 'Photos', sections: [{ type: 'photos' }] },
  ];
  // Items you can take off again by tapping them twice.
  const OPTIONAL = new Set(['hat', 'glasses', 'necklace', 'bracelet', 'earrings', 'carry', 'wings']);
  let tab = 'hair', live = [];

  const nameOf = (key, id) => (DU.LISTS[key].find(x => x.id === id) || {}).name || id;
  const svgNS = 'http://www.w3.org/2000/svg';
  function svg(view) {
    const s = document.createElementNS(svgNS, 'svg');
    s.setAttribute('viewBox', view); s.setAttribute('aria-hidden', 'true');
    return s;
  }
  function button(cls, label) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = cls; b.setAttribute('aria-label', label);
    return b;
  }

  function buildTabs() {
    for (const t of TABS) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'tab'; b.id = 'tab-' + t.id;
      b.setAttribute('role', 'tab'); b.setAttribute('aria-controls', 'panel');
      b.innerHTML = `<span class="ic" aria-hidden="true">${t.icon}</span><span>${t.label}</span>`;
      b.addEventListener('click', () => { if (tab !== t.id) { tab = t.id; openTab(); chime([587.33]); } });
      tabsEl.append(b);
    }
  }

  function openTab() {
    for (const t of TABS) $('tab-' + t.id).setAttribute('aria-selected', String(t.id === tab));
    panel.textContent = ''; panel.scrollTop = 0; live = [];
    const t = TABS.find(x => x.id === tab);
    for (const sec of t.sections) {
      const box = document.createElement('div'); box.className = 'sec';
      if (sec.label) { const h = document.createElement('h2'); h.textContent = sec.label; box.append(h); }
      if (sec.type === 'tiles') box.append(buildTiles(sec));
      else if (sec.type === 'swatches') box.append(buildSwatches(sec));
      else if (sec.type === 'patterns') box.append(buildPatterns(sec));
      else if (sec.type === 'picnic') box.append(buildPicnicSet());
      else box.append(buildPhotos());
      panel.append(box);
    }
    refreshPanel();
  }

  function buildTiles(sec) {
    const grid = document.createElement('div'); grid.className = 'tiles' + (sec.wide ? ' wide' : '');
    if (sec.invitations) grid.classList.add('invitations');
    const view = sec.view || DU.VIEWS[sec.key];
    const items = DU.LISTS[sec.key];
    for (const item of sec.ids ? items.filter(item => sec.ids.includes(item.id)) : items) {
      const b = button('tile', item.name), pic = svg(view), word = document.createElement('span');
      word.textContent = item.name; b.append(pic, word);
      b.addEventListener('click', () => {
        const off = OPTIONAL.has(sec.key) && item.id !== 'none' && DU.isWorn(look, sec.key, item.id);
        change(sec.key, off ? 'none' : item.id);
        if (sec.invitations) say('Dress up, then tap Photo! 📷');
      });
      const uid = `t-${sec.key}-${item.id}`;
      live.push(() => {
        const preview = DU.apply(look, sec.key, item.id);
        pic.innerHTML = (sec.key === 'scene' ? DU.renderScene(preview, uid + '-s') : '') + DU.renderDoll(preview, uid);
        b.setAttribute('aria-pressed', String(DU.isWorn(look, sec.key, item.id)));
      });
      grid.append(b);
    }
    return grid;
  }
  function buildPicnicSet() {
    const wrap = document.createElement('div');
    const description = document.createElement('p');
    description.className = 'picnic-description';
    description.textContent = 'Gingham skirt, straw bag and daisy sandals.';
    const wear = button('act picnic-wear', 'Wear picnic set');
    wear.textContent = 'Wear picnic set';
    wear.addEventListener('click', () => {
      const outfit = DU.wearPicnicSet(look);
      if (Object.keys(outfit).some(key => outfit[key] !== look[key])) {
        remember();
        look = outfit;
        saved('Picnic set on!');
        chime([659.25, 783.99]);
      }
    });
    wrap.append(description, wear);
    return wrap;
  }
  function buildSwatches(sec) {
    const row = document.createElement('div'); row.className = 'swatches';
    for (const item of DU.LISTS[sec.key]) {
      const b = button('swatch', item.name);
      b.style.background = DU.swatchCss(sec.key, item.id);
      b.addEventListener('click', () => change(sec.key, item.id));
      live.push(() => b.setAttribute('aria-pressed', String(look[sec.key] === item.id)));
      row.append(b);
    }
    return row;
  }
  function buildPatterns(sec) {
    const row = document.createElement('div'); row.className = 'swatches';
    for (const item of DU.LISTS[sec.key]) {
      const b = button('swatch', item.name + ' pattern'), pic = svg('0 0 40 40');
      b.append(pic);
      b.addEventListener('click', () => change(sec.key, item.id));
      live.push(() => {
        pic.innerHTML = DU.renderSwatch(look[sec.colorKey], item.id, `p-${sec.key}-${item.id}`);
        b.setAttribute('aria-pressed', String(look[sec.key] === item.id));
      });
      row.append(b);
    }
    return row;
  }

  /* ---------- photos ---------- */
  let sureTimer = 0;
  function buildPhotos() {
    const wrap = document.createElement('div');
    const tools = document.createElement('div'); tools.className = 'photo-tools';
    const snap = document.createElement('button'); snap.type = 'button'; snap.className = 'act'; snap.textContent = '📷 Take a photo';
    snap.addEventListener('click', takePhoto);
    tools.append(snap); wrap.append(tools);
    if (!photos.length) {
      const p = document.createElement('p'); p.className = 'empty'; p.textContent = 'No photos yet. Tap 📷 to save this look!';
      wrap.append(p); return wrap;
    }
    const grid = document.createElement('div'); grid.className = 'tiles wide';
    photos.slice().reverse().forEach((ph, ri) => {
      const i = photos.length - 1 - ri;
      const cell = document.createElement('div'); cell.className = 'photo';
      const b = button('tile', 'Wear photo ' + (ri + 1)), pic = svg('-10 -10 420 700');
      pic.innerHTML = DU.renderScene(ph.look, 'ph' + i + 's') + DU.renderDoll(ph.look, 'ph' + i);
      b.append(pic);
      b.addEventListener('click', () => { remember(); look = DU.normalise(ph.look); saved('Wearing that look again!'); chime([659.25, 880]); });
      const del = button('del', 'Delete photo ' + (ri + 1)); del.textContent = '✕';
      del.addEventListener('click', () => {
        if (!del.classList.contains('sure')) {
          del.classList.add('sure'); del.textContent = 'Delete?';
          clearTimeout(sureTimer); sureTimer = setTimeout(() => { del.classList.remove('sure'); del.textContent = '✕'; }, 3000);
          return;
        }
        photos.splice(i, 1); write(KEYS.photos, photos); say('Photo deleted.'); openTab();
      });
      cell.append(b, del); grid.append(cell);
    });
    wrap.append(grid);
    return wrap;
  }
  function takePhoto() {
    if (photos.length >= DU.MAX_PHOTOS) { say('The album is full. Delete a photo to make room.'); return; }
    photos.push({ look: DU.normalise(look), at: Date.now() });
    write(KEYS.photos, photos);
    const flash = $('flash');
    if (reduce) { stage.classList.add('snap'); setTimeout(() => stage.classList.remove('snap'), 500); }
    else { flash.classList.remove('go'); void flash.offsetWidth; flash.classList.add('go'); }
    const pt = $('tab-photos'); pt.classList.remove('ping'); void pt.offsetWidth; pt.classList.add('ping');
    shutter();
    say('Saved in Photos! 📸');
    if (tab === 'photos') openTab();
  }

  /* ---------- changing the look ---------- */
  function remember() { history.push(look); if (history.length > 60) history.shift(); }
  function say(text) { hint.textContent = text; }
  function saved(text) { write(KEYS.look, look); drawStage(); refreshPanel(); say(text); }
  function change(key, id) {
    if (look[key] === id && DU.isWorn(look, key, id)) { say(nameOf(key, id)); return; }
    remember();
    look = DU.apply(look, key, id);
    saved(id === 'none' ? 'Taken off.' : nameOf(key, id));
    chime([659.25, 783.99]);
  }
  $('undo').addEventListener('click', () => {
    if (!history.length) return;
    look = history.pop(); saved('Undone.'); chime([783.99, 659.25]);
  });
  $('surprise').addEventListener('click', () => {
    remember(); look = DU.randomLook(look); saved('Ta-da! ✨'); chime([523.25, 659.25, 783.99, 1046.5], 0.1);
  });
  $('fresh').addEventListener('click', () => {
    remember(); look = DU.defaultLook(); saved('Fresh start! Undo brings the old look back.'); chime([523.25, 392]);
  });
  $('photo').addEventListener('click', takePhoto);

  /* ---------- drawing ---------- */
  function refreshPanel() {
    for (const f of live) f();
    $('undo').disabled = history.length === 0;
  }
  function fitStage() {
    const r = stage.getBoundingClientRect();
    if (!r.width || !r.height) return;
    // Show at least x 30..370 (the doll plus most of her wings) and y -12..692 (bunny ears to shadow).
    const top = -12, tall = 704, minW = 340, aspect = r.width / r.height;
    let w, h;
    if (aspect > minW / tall) { h = tall; w = h * aspect; } else { w = minW; h = w / aspect; }
    stageSvg.setAttribute('viewBox', `${(200 - w / 2).toFixed(1)} ${(top + tall / 2 - h / 2).toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)}`);
  }
  function drawStage() {
    stageSvg.innerHTML = DU.renderScene(look, 'stage-s') + DU.renderDoll(look, 'stage-d');
  }

  /* ---------- start ---------- */
  buildTabs(); showSound(); fitStage(); drawStage(); openTab();
  if (window.ResizeObserver) new ResizeObserver(fitStage).observe(stage);
  else window.addEventListener('resize', fitStage);
})();
