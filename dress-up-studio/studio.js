/* Dress-Up Studio: the screen. Tabs open wardrobe drawers; every tile previews the item on her own doll.
   A drawer that holds several kinds of thing shows one kind at a time, picked with the chips on top.
   All the dressing rules and drawing live in doll.js (window.DressUp). */
(() => {
  'use strict';
  const DU = window.DressUp;
  const $ = id => document.getElementById(id);
  const stage = $('stage'), stageSvg = $('stageSvg'), panel = $('panel'), tabsEl = $('tabs'), hint = $('hint');
  const chips = $('chips'), shelf = $('shelf'), dock = $('dock');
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
  // Tab and chip pictures are the wardrobe's own art: just the named layers of the doll, cropped.
  const art = (view, layers, look) => ({ view, draw: uid => DU.renderDoll(look, uid, { hide: DU.LAYERS.filter(n => !layers.includes(n)) }) });
  const line = path => ({ view: '0 0 24 24', draw: () => `<g fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${path}</g>` });
  const HEAD = ['head', 'face'];
  // Each drawer holds one or more kinds of thing. shelf: what scrolls. dock: colours that stay in reach below it.
  const TABS = [
    { id: 'show', icon: line('<path d="M2.5 5.5h19v14h-19zM3 6l9 7.5L21 6"/><path d="M12 17.8c-1.9-1.7-3.9-3-3.9-5a2.1 2.1 0 0 1 3.9-1.1 2.1 2.1 0 0 1 3.9 1.1c0 2-2 3.3-3.9 5Z" fill="#EC5F9E" stroke="none"/>'), label: 'Show', kinds: [
      { shelf: [tiles('scene', 'Pick an invitation', { ids: DU.INVITATIONS, view: '-30 24 460 670', invitations: true }), { type: 'picnic', label: 'Picnic outfit' }] }] },
    { id: 'me', icon: art('92 38 216 212', ['backHair', 'frontHair', ...HEAD], { hair: 'buns' }), label: 'Me', kinds: [
      { label: 'Doll', pic: art('100 -6 200 246', ['backHair', 'frontHair', ...HEAD, 'hat'], DU.apply({}, 'royal', 'prince')), shelf: [tiles('royal', 'Pick a look')] },
      { label: 'Eyes', pic: art('122 138 156 58', HEAD, { cheeks: 'none', eyeColor: 'blue' }), shelf: [tiles('eyes')], dock: [swatches('eyeColor', 'Eye colour')] },
      { label: 'Mouth', pic: art('156 187 88 33', HEAD, { mouth: 'grin', lips: 'red' }), shelf: [tiles('mouth')], dock: [swatches('lips', 'Lips')] },
      { label: 'Cheeks', pic: art('122 172 156 58', HEAD, { cheeks: 'hearts' }), shelf: [tiles('cheeks')] },
      { label: 'Skin', pic: art('150 244 100 37', ['torso', 'head'], {}), shelf: [swatches('skin', 'Skin')] }] },
    { id: 'hair', icon: art('86 40 228 226', ['backHair', 'frontHair'], { hair: 'bob', hairColor: 'auburn' }), label: 'Hair', kinds: [
      { label: 'Style', pic: art('40 40 320 330', ['backHair', 'frontHair'], { hair: 'pigtails', hairColor: 'auburn' }), shelf: [tiles('hair')], dock: [swatches('hairColor', 'Hair colour')] },
      { label: 'Fringe', pic: art('110 52 180 104', ['head', 'frontHair'], { hair: 'bob', fringe: 'side', hairColor: 'auburn' }), shelf: [tiles('fringe')], dock: [swatches('hairColor', 'Hair colour')] },
      { label: 'Hair ties', pic: art('95 90 210 100', ['backHair', ...HEAD, 'frontHair'], { hair: 'pigtails' }),
        shelf: [tiles('hair', '', { ids: ['pigtails', 'ponytail', 'plaits', 'side-plait', 'half-up', 'ballet-bun', 'puffs', 'beads'], view: '36 0 328 440' })],
        dock: [swatches('bling', 'Hair ties and beads')] }] },
    { id: 'tops', icon: art('126 250 148 160', ['upper'], { top: 'blouse', topColor: 'pink' }), label: 'Tops', kinds: [
      { shelf: [tiles('top')], dock: [swatches('topColor', 'Colour'), patterns('topPattern', 'topColor', 'Pattern')] }] },
    { id: 'bottoms', icon: art('126 366 148 270', ['lower'], { bottom: 'jeans', bottomColor: 'denim' }), label: 'Bottoms', kinds: [
      { shelf: [tiles('bottom')], dock: [swatches('bottomColor', 'Colour'), patterns('bottomPattern', 'bottomColor', 'Pattern')] }] },
    { id: 'dresses', icon: art('70 248 260 420', ['lower', 'upper'], { outfit: 'dress', dress: 'princess', dressColor: 'sky' }), label: 'Dresses', kinds: [
      { shelf: [tiles('dress')], dock: [swatches('dressColor', 'Colour'), patterns('dressPattern', 'dressColor', 'Pattern')] }] },
    { id: 'shoes', icon: art('156 588 88 84', ['shoes'], { shoes: 'wellies', shoeColor: 'yellow' }), label: 'Shoes', kinds: [{ shelf: [tiles('shoes')], dock: [swatches('shoeColor', 'Colour')] }] },
    { id: 'hats', icon: art('138 2 124 92', ['hat'], { hat: 'crown', hatColor: 'red' }), label: 'Hats', kinds: [
      { label: 'Tiaras', pic: art('116 2 168 128', ['hat'], { hat: 'ice-tiara', hatColor: 'sky' }), shelf: [tiles('hat', '', { ids: DU.HAT_GROUPS.tiaras })], dock: [swatches('hatColor', 'Colour')] },
      { label: 'Bands', pic: art('108 26 184 116', ['hat'], { hat: 'headband', hatColor: 'pink' }), shelf: [tiles('hat', '', { ids: DU.HAT_GROUPS.bands })], dock: [swatches('hatColor', 'Colour')] },
      { label: 'Ears', pic: art('108 0 184 140', ['hat'], { hat: 'cat', hatColor: 'lilac' }), shelf: [tiles('hat', '', { ids: DU.HAT_GROUPS.ears })], dock: [swatches('hatColor', 'Colour')] },
      { label: 'Hats', pic: art('65 -10 270 140', ['hat'], { hat: 'sunhat', hatColor: 'red' }), shelf: [tiles('hat', '', { ids: DU.HAT_GROUPS.hats })], dock: [swatches('hatColor', 'Colour')] }] },
    { id: 'sparkle', icon: art('172 252 56 62', ['necklace'], { necklace: 'gem', bling: 'blue' }), label: 'Sparkle', kinds: [
      { label: 'Necklace', pic: art('172 252 56 48', ['necklace'], { necklace: 'pearls', bling: 'pink' }), shelf: [tiles('necklace')], dock: [swatches('necklaceColor', 'Necklace colour')] },
      { label: 'Bracelet', pic: art('248 410 32 28', ['bracelet'], { bracelet: 'charm', bling: 'red' }), shelf: [tiles('bracelet')], dock: [swatches('braceletColor', 'Bracelet colour')] },
      { label: 'Glasses', pic: art('134 138 132 62', ['glasses'], { glasses: 'hearts', bling: 'rose' }), shelf: [tiles('glasses')], dock: [swatches('glassesColor', 'Glasses colour')] },
      { label: 'Earrings', pic: art('108 178 32 30', ['earrings'], { earrings: 'stars', bling: 'gold' }), shelf: [tiles('earrings')], dock: [swatches('earringsColor', 'Earrings colour')] },
      { label: 'Hold', pic: art('82 434 100 122', ['carry'], { carry: 'bag', bling: 'purple' }), shelf: [tiles('carry')], dock: [swatches('carryColor', 'Hold colour')] }] },
    { id: 'wings', icon: art('24 178 352 280', ['wings'], { wings: 'butterfly', wingColor: 'candy' }), label: 'Wings', kinds: [
      { shelf: [tiles('wings')], dock: [swatches('wingColor', 'Colour'), patterns('wingPattern', 'wingColor', 'Pattern')] }] },
    { id: 'pets', icon: art('258 548 122 144', ['pet'], { pet: 'kitten' }), label: 'Pets', kinds: Array.from({ length: DU.PET_SLOTS },
      () => ({ shelf: [tiles('pet')], dock: [swatches('petColor', 'Colour')] })) },
    { id: 'places', icon: { view: '-200 -40 800 760', draw: uid => DU.renderScene({ scene: 'garden' }, uid) }, label: 'Places', kinds: [{ shelf: [tiles('scene')] }] },
    { id: 'photos', icon: line('<path d="M4.5 7.5h3L9 5h6l1.5 2.5h3A1.5 1.5 0 0 1 21 9v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18V9a1.5 1.5 0 0 1 1.5-1.5Z"/><circle cx="12" cy="13" r="3.6"/>'), label: 'Photos', kinds: [{ shelf: [{ type: 'photos' }] }] },
  ];
  const BIN = '<svg class="line-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 7h15M9 7V4.5h6V7M6.5 7l1 12.5h9l1-12.5M10.2 10.5V16M13.8 10.5V16"/></svg>';
  // Items you can take off again by tapping them twice.
  const OPTIONAL = new Set(['hat', 'glasses', 'necklace', 'bracelet', 'earrings', 'carry', 'wings', 'pet']);
  const SEND = '<svg class="line-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 14.5V3.5M7.5 8 12 3.5 16.5 8M7 11.5H5v9h14v-9h-2"/></svg>';
  let tab = 'me', live = [];
  const kindOpen = {};  // which chip each drawer was left on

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

  function picture(icon, uid) {
    const pic = svg(icon.view);
    pic.innerHTML = icon.draw(uid);
    return pic;
  }

  function buildTabs() {
    TABS.forEach((t, i) => {
      const b = document.createElement('button'), word = document.createElement('span');
      b.type = 'button'; b.className = 'tab'; b.id = 'tab-' + t.id;
      b.setAttribute('role', 'tab'); b.setAttribute('aria-controls', 'panel');
      word.textContent = t.label; b.append(picture(t.icon, 'i-' + t.id), word);
      b.addEventListener('click', () => pickTab(t.id));
      b.addEventListener('keydown', e => {
        const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
        if (!step) return;
        e.preventDefault();
        const next = TABS[(i + step + TABS.length) % TABS.length].id;
        pickTab(next); $('tab-' + next).focus();
      });
      tabsEl.append(b);
    });
  }
  function pickTab(id) {
    if (tab === id) return;
    tab = id; openTab(); chime([587.33]);
  }

  function openTab() {
    for (const t of TABS) {
      const b = $('tab-' + t.id), on = t.id === tab;
      b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1;
      if (on) { panel.setAttribute('aria-label', t.label); if (b.scrollIntoView) b.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
    }
    const { kinds } = TABS.find(x => x.id === tab);
    chips.textContent = ''; chips.hidden = kinds.length < 2;
    if (!chips.hidden) kinds.forEach((kind, i) => {
      const b = document.createElement('button'), word = document.createElement('span');
      b.type = 'button'; b.className = 'chip';
      if (tab !== 'pets') {
        word.textContent = kind.label; b.append(picture(kind.pic, 'k-' + i), word);
      }
      b.addEventListener('click', () => { if ((kindOpen[tab] || 0) !== i) { kindOpen[tab] = i; openKind(); chime([587.33]); } });
      chips.append(b);
    });
    openKind();
  }

  // Fill the drawer with one kind of thing, and show what she is wearing now.
  function openKind() {
    const { kinds } = TABS.find(x => x.id === tab), at = kindOpen[tab] || 0;
    [...chips.children].forEach((b, i) => b.setAttribute('aria-pressed', String(i === at)));
    live = [];
    if (tab === 'pets') live.push(() => {
      [...chips.children].forEach((b, i) => {
        const { pet, petColor } = DU.petAt(look, i);
        const empty = pet === 'none';
        b.setAttribute('aria-label', 'Pet ' + (i + 1) + (empty ? ', add a pet' : ', ' + nameOf('pet', pet)));
        const icon = empty ? line('<path d="M5 12h14M12 5v14"/>') : art(DU.VIEWS.pet, ['pet'], { pet, petColor });
        b.replaceChildren(picture(icon, 'place-' + i), String(i + 1));
      });
    });
    for (const [place, sections] of [[shelf, kinds[at].shelf], [dock, kinds[at].dock || []]]) {
      place.textContent = ''; place.scrollTop = 0; place.hidden = !sections.length;
      for (const sec of sections) {
        if (sec.label) { const h = document.createElement('h2'); h.textContent = sec.label; place.append(h); }
        if (sec.type === 'tiles') place.append(buildTiles(sec));
        else if (sec.type === 'swatches') place.append(buildSwatches(sec));
        else if (sec.type === 'patterns') place.append(buildPatterns(sec));
        else if (sec.type === 'picnic') place.append(buildPicnicSet());
        else place.append(buildPhotos());
      }
    }
    refreshPanel();
    const worn = shelf.querySelector('.tile[aria-pressed="true"]');
    if (worn && worn.offsetTop + worn.offsetHeight > shelf.offsetTop + shelf.clientHeight) shelf.scrollTop = worn.offsetTop - shelf.offsetTop - 60;
    for (const on of dock.querySelectorAll('.swatch[aria-pressed="true"]')) {
      on.parentNode.scrollLeft = on.offsetLeft - on.parentNode.offsetLeft - on.parentNode.clientWidth / 2 + 22;
    }
  }

  function buildTiles(sec) {
    const view = sec.view || DU.VIEWS[sec.key];
    const hide = { shoes: ['lower', 'upper'], pet: ['shadow'] }[sec.key] || [];  // or a long gown would cover every pair
    const items = DU.LISTS[sec.key].filter(item => !sec.ids || sec.ids.includes(item.id));
    const grid = document.createElement('div'); grid.className = 'tiles' + (items.length > 3 && items.length < 9 ? ' few' : '');
    if (sec.key === 'royal') grid.classList.add('royal');
    for (const item of items) {
      const alone = sec.key === 'pet' && item.id === 'none';  // no pet: just her own two feet
      const b = button('tile', item.name), pic = svg(alone ? '133 532 134 154' : view), word = document.createElement('span');
      word.textContent = item.name; b.append(pic, word);
      b.addEventListener('click', () => {
        const off = OPTIONAL.has(sec.key) && item.id !== 'none' && DU.isWorn(currentChoice(), sec.key, item.id);
        change(sec.key, off ? 'none' : item.id);
        if (sec.invitations) say('Dress up, then tap Photo! 📷');
      });
      const uid = `t-${sec.key}-${item.id}`;
      live.push(() => {
        const preview = sec.key === 'pet'
          ? { ...look, extraPets: [], pet: item.id, petColor: currentChoice().petColor }
          : DU.apply(look, sec.key, item.id);
        pic.innerHTML = (sec.key === 'scene' ? DU.renderScene(preview, uid + '-s') : '') + DU.renderDoll(preview, uid, { hide });
        b.setAttribute('aria-pressed', String(DU.isWorn(currentChoice(), sec.key, item.id)));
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
      if (JSON.stringify(outfit) !== JSON.stringify(look)) {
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
    const row = swatchRow(sec);
    for (const item of DU.LISTS[sec.key]) {
      const b = button('swatch', item.name);
      b.style.background = DU.swatchCss(sec.key, item.id);
      b.addEventListener('click', () => change(sec.key, item.id));
      live.push(() => b.setAttribute('aria-pressed', String(currentChoice()[sec.key] === item.id)));
      row.append(b);
    }
    return row;
  }
  function swatchRow(sec) {
    const row = document.createElement('div');
    row.className = 'swatches'; row.setAttribute('role', 'group'); row.setAttribute('aria-label', sec.label);
    return row;
  }
  function buildPatterns(sec) {
    const row = swatchRow(sec);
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
    const snap = document.createElement('button'); snap.type = 'button'; snap.className = 'act take'; snap.textContent = 'Take a photo';
    snap.addEventListener('click', takePhoto);
    wrap.append(snap);
    if (!photos.length) {
      const p = document.createElement('p'); p.className = 'empty'; p.textContent = 'No photos yet. Take one to save this look!';
      wrap.append(p); return wrap;
    }
    const grid = document.createElement('div'); grid.className = 'album';
    photos.slice().reverse().forEach((ph, ri) => {
      const i = photos.length - 1 - ri;
      const cell = document.createElement('div'); cell.className = 'photo';
      const b = button('tile', 'Wear photo ' + (ri + 1)), pic = svg('-10 -10 420 700');
      pic.innerHTML = DU.renderScene(ph.look, 'ph' + i + 's') + DU.renderDoll(ph.look, 'ph' + i);
      b.append(pic);
      b.addEventListener('click', () => { remember(); look = DU.normalise(ph.look); saved('Wearing that look again!'); chime([659.25, 880]); });
      const del = button('del', 'Delete photo ' + (ri + 1)); del.innerHTML = BIN;
      del.addEventListener('click', () => {
        if (!del.classList.contains('sure')) {
          for (const other of grid.querySelectorAll('.sure')) { other.classList.remove('sure'); other.innerHTML = BIN; }
          del.classList.add('sure'); del.textContent = 'Delete?';
          clearTimeout(sureTimer); sureTimer = setTimeout(() => { del.classList.remove('sure'); del.innerHTML = BIN; }, 3000);
          return;
        }
        photos.splice(i, 1); write(KEYS.photos, photos); say('Photo deleted.'); openTab();
      });
      const send = button('send', 'Send or save photo ' + (ri + 1)), row = document.createElement('div');
      send.innerHTML = SEND; row.className = 'photo-row';
      send.addEventListener('click', () => makePicture(ph.look, send));
      row.append(send, del); cell.append(b, row); grid.append(cell);
    });
    wrap.append(grid);
    return wrap;
  }

  /* ---------- a real picture to keep or send ---------- */
  const box = $('pictureBox'), sendBtn = $('pictureSend');
  let made = null;  // the picture in the box: { file, url }
  async function makePicture(photo, from) {
    if (from.disabled) return;
    from.disabled = true; say('Making your picture…');
    try {
      const { canvas, blob } = await window.DressUpPicture.make(photo);
      closePicture();
      const show = blob ? new Image() : canvas;
      made = blob && { file: new File([blob], 'dress-up-photo.png', { type: 'image/png' }), url: URL.createObjectURL(blob) };
      if (blob) { show.src = made.url; show.alt = 'Your dress-up photo'; }
      $('pictureShow').replaceChildren(show);
      sendBtn.hidden = !blob; sendBtn.textContent = canSend() ? 'Send or save' : 'Save picture';
      $('pictureNote').textContent = blob ? 'Ask a grown-up to help you send it.' : 'To save it, a grown-up can open the game from its web page.';
      if (box.showModal) box.showModal(); else box.setAttribute('open', '');
      say('Your picture is ready!'); chime([783.99, 1046.5]);
    } catch (e) { say('That picture didn’t work. Try again.'); }
    from.disabled = false;
  }
  // A tablet or phone has a share sheet, which can also save to its photos. A computer just saves the file.
  function canSend() {
    try { return navigator.maxTouchPoints > 0 && !!navigator.canShare && navigator.canShare({ files: [made.file] }); } catch (e) { return false; }
  }
  function savePicture() {
    const a = document.createElement('a');
    a.href = made.url; a.download = made.file.name;
    document.body.append(a); a.click(); a.remove();
    say('Picture saved!');
  }
  function closePicture() {
    if (box.open) { if (box.close) box.close(); else box.removeAttribute('open'); }
    if (made) URL.revokeObjectURL(made.url);
    made = null; $('pictureShow').textContent = '';
  }
  sendBtn.addEventListener('click', () => {
    if (!canSend()) { savePicture(); return; }
    navigator.share({ files: [made.file] }).catch(e => { if (e.name !== 'AbortError' && made) savePicture(); });
  });
  $('pictureDone').addEventListener('click', closePicture);
  box.addEventListener('cancel', e => { e.preventDefault(); closePicture(); });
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
  function currentChoice() {
    return tab === 'pets' ? DU.petAt(look, kindOpen.pets || 0) : look;
  }
  function change(key, id) {
    if (currentChoice()[key] === id && DU.isWorn(currentChoice(), key, id)) { say(nameOf(key, id)); return; }
    remember();
    look = tab === 'pets' ? DU.setPet(look, kindOpen.pets || 0, key, id) : DU.apply(look, key, id);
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
    // Include both pairs of pets even on narrow stages.
    const top = -32, tall = 724, minW = 400, aspect = r.width / r.height;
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
  // Fetch the rest of the paintings quietly, a few at a time, so a drawer never opens on flat colours.
  const waiting = Object.keys(window.DressUpPaint || {}), ready = [];
  function fetchNext() {
    if (!waiting.length) return;
    const pic = new Image();
    pic.onload = pic.onerror = fetchNext;
    pic.src = `paint/${waiting.shift()}.png`;
    ready.push(pic);
  }
  window.addEventListener('load', () => { for (let i = 0; i < 4; i++) fetchNext(); });
})();
