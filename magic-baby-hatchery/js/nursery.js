(function () {
  'use strict';

  const H = window.Hatchery;
  if (!H) return;
  H.rooms = H.rooms || {};

  const LULLABY_NOTES = [523.25, 493.88, 440, 392, 440, 523.25];

  let careMode = false;
  let tucked = false;
  let nurseryVisit = 0;
  let busyNursery = false;
  let lullabyTimers = [];
  let starTimers = [];

  /** Inject zero-specificity fallback keyframes for drifting nursery stars. */
  function injectStyles() {
    if (typeof document === 'undefined' || !document.head || typeof document.head.appendChild !== 'function') return;
    if (typeof document.querySelector === 'function' && document.querySelector('#nursery-fx-css')) return;
    const style = document.createElement('style');
    style.id = 'nursery-fx-css';
    style.textContent = [
      ':where(.nurseryStar){position:absolute;color:#ffd84d;text-shadow:0 0 8px rgba(255,224,102,.75);pointer-events:none;animation:nurseryStarDrift 2.6s ease-out forwards}',
      '@keyframes nurseryStarDrift{0%{opacity:0;transform:translateY(12px) scale(.6)}20%{opacity:1}100%{opacity:0;transform:translateY(-80px) scale(1.15)}}',
      '@media (prefers-reduced-motion:reduce){:where(.nurseryStar){animation:none;opacity:.85}}'
    ].join('\n');
    document.head.appendChild(style);
  }
  injectStyles();

  /** Cancel any scheduled lullaby notes and star cleanup timers. */
  function clearNurseryTimers() {
    for (let i = 0; i < lullabyTimers.length; i++) clearTimeout(lullabyTimers[i]);
    lullabyTimers = [];
    for (let i = 0; i < starTimers.length; i++) clearTimeout(starTimers[i]);
    starTimers = [];
  }

  /** Enable or disable the nursery back, say, and tool buttons together. */
  function setControlsDisabled(disabled) {
    const ids = ['#nurseryBack', '#nurserySay', '#btnTuck', '#btnLullaby', '#btnWake'];
    for (let i = 0; i < ids.length; i++) {
      const el = H.$(ids[i]);
      if (el) el.disabled = disabled;
    }
  }

  /** Show or hide the spoken-hint capability on #nurseryCard and #nurserySay. */
  function setCanHear(on) {
    const cardEl = H.$('#nurseryCard');
    const sayBtn = H.$('#nurserySay');
    if (cardEl) cardEl.classList.toggle('canHear', !!on);
    if (sayBtn) sayBtn.hidden = !on;
  }

  /** Spawn soft drifting golden stars inside #nurseryStars. */
  function spawnStars(visit) {
    const starsEl = H.$('#nurseryStars');
    if (!starsEl) return;
    starsEl.replaceChildren();

    const glyphs = ['★', '✦'];
    for (let i = 0; i < 8; i++) {
      const star = document.createElement('span');
      star.className = 'nurseryStar';
      star.classList.add('nurseryStar');
      star.textContent = glyphs[i % 2];
      star.style.left = (12 + Math.random() * 76).toFixed(1) + '%';
      star.style.top = (14 + Math.random() * 52).toFixed(1) + '%';
      star.style.fontSize = (24 + Math.round(Math.random() * 18)) + 'px';
      star.style.animationDelay = (i * 0.16).toFixed(2) + 's';
      starsEl.appendChild(star);

      const t = setTimeout(function () {
        if (visit !== nurseryVisit) return;
        if (star.remove) star.remove();
      }, 2800);
      starTimers.push(t);
    }
  }

  /** Open the nursery in either care mode or free-play mode. */
  function open(opts) {
    const care = !!(opts && opts.care);
    const S = H.getState();
    if (!S || !S.c) return;

    nurseryVisit++;
    clearNurseryTimers();
    careMode = care;
    tucked = false;
    busyNursery = false;

    H.clearDoze();
    setControlsDisabled(false);

    const blanketEl = H.$('#nurseryBlanket');
    if (blanketEl) blanketEl.hidden = true;

    const zzzEl = H.$('#nurseryZzz');
    if (zzzEl) zzzEl.hidden = true;

    const starsEl = H.$('#nurseryStars');
    if (starsEl) starsEl.replaceChildren();

    setCanHear(false);

    const kitImgEl = H.$('#nurseryKitImg');
    if (kitImgEl) kitImgEl.src = H.kitImg(careMode ? 'sleepy' : 'normal', S.c);

    const babyEl = H.$('#nurseryBaby');
    if (babyEl) H.renderAccessory(babyEl, S.c);

    const wordsEl = H.$('#nurseryWords');
    if (wordsEl) {
      H.setWords(wordsEl, careMode ? H.needText().card : 'Cosy nursery');
    }

    H.show('nursery');
    const back = H.$('#nurseryBack');
    if (back) back.focus({ preventScroll: true });
  }

  /** Tuck the baby under the cosy blanket. */
  function tuckIn() {
    if (busyNursery) return;
    const S = H.getState();
    if (!S || !S.c) return;

    tucked = true;

    const blanketEl = H.$('#nurseryBlanket');
    if (blanketEl) blanketEl.hidden = false;

    const zzzEl = H.$('#nurseryZzz');
    if (zzzEl) zzzEl.hidden = false;

    const kitImgEl = H.$('#nurseryKitImg');
    if (kitImgEl) kitImgEl.src = H.kitImg('sleepy', S.c);

    H.playTone(440, 0.22, 'sine', 0.05);

    const wordsEl = H.$('#nurseryWords');
    if (wordsEl) {
      H.setWords(wordsEl, careMode ? 'Now play a lullaby!' : `Sweet dreams, ${S.c.name}!`);
    }
  }

  /** Play the 6-note lullaby with drifting stars, completing nap care if tucked. */
  async function playLullaby() {
    if (busyNursery) return;
    const S = H.getState();
    if (!S || !S.c) return;

    const wordsEl = H.$('#nurseryWords');

    if (careMode && !tucked) {
      if (wordsEl) H.setWords(wordsEl, 'Tuck me in first!');
      if (S.sound) setCanHear(true);
      H.sfx('not-that-one');
      return;
    }

    const visit = nurseryVisit;
    for (let i = 0; i < lullabyTimers.length; i++) clearTimeout(lullabyTimers[i]);
    lullabyTimers = [];

    spawnStars(visit);

    LULLABY_NOTES.forEach(function (freq, i) {
      const t = setTimeout(function () {
        if (visit !== nurseryVisit) return;
        const cur = H.getState();
        if (cur && cur.sound) H.playTone(freq, 0.36, 'sine', 0.05);
      }, i * 280);
      lullabyTimers.push(t);
    });

    if (careMode && tucked) {
      busyNursery = true;
      setControlsDisabled(true);
      if (wordsEl) H.setWords(wordsEl, 'Night night...');
      await H.wait(1800);
      if (visit !== nurseryVisit) return;
      busyNursery = false;
      await H.careDone('nap');
    } else if (wordsEl) {
      H.setWords(wordsEl, tucked ? `Sweet dreams, ${S.c.name}!` : 'Soft lullaby!');
    }
  }

  /** Wake the baby in free-play mode, or gently nudge in care mode. */
  function wakeUp() {
    if (busyNursery) return;
    const S = H.getState();
    if (!S || !S.c) return;

    const wordsEl = H.$('#nurseryWords');

    if (careMode) {
      if (wordsEl) H.setWords(wordsEl, tucked ? 'Now play a lullaby!' : H.needText().card);
      if (S.sound) setCanHear(true);
      return;
    }

    tucked = false;

    const blanketEl = H.$('#nurseryBlanket');
    if (blanketEl) blanketEl.hidden = true;

    const zzzEl = H.$('#nurseryZzz');
    if (zzzEl) zzzEl.hidden = true;

    const kitImgEl = H.$('#nurseryKitImg');
    if (kitImgEl) kitImgEl.src = H.kitImg('happy', S.c);

    H.playSpeciesHappy(S.c.type);

    const babyEl = H.$('#nurseryBaby');
    if (babyEl) H.floatHeart(babyEl, 140, 40);

    if (wordsEl) H.setWords(wordsEl, `Good morning, ${S.c.name}!`);
  }

  const btnTuck = H.$('#btnTuck');
  if (btnTuck) btnTuck.addEventListener('click', tuckIn);

  const btnLullaby = H.$('#btnLullaby');
  if (btnLullaby) btnLullaby.addEventListener('click', playLullaby);

  const btnWake = H.$('#btnWake');
  if (btnWake) btnWake.addEventListener('click', wakeUp);

  const sayBtn = H.$('#nurserySay');
  if (sayBtn) {
    sayBtn.addEventListener('click', function () {
      const text = H.needText();
      if (text && text.card) H.speak(text.card);
    });
  }

  const backBtn = H.$('#nurseryBack');
  if (backBtn) {
    backBtn.addEventListener('click', function () {
      if (busyNursery) return;
      nurseryVisit++;
      clearNurseryTimers();
      const starsEl = H.$('#nurseryStars');
      if (starsEl) starsEl.replaceChildren();
      H.goHome();
      const playBtn = H.$('#nurseryPlay');
      if (playBtn) playBtn.focus({ preventScroll: true });
    });
  }

  H.rooms.nursery = {
    open: open,
    tuckIn: tuckIn,
    playLullaby: playLullaby,
    wakeUp: wakeUp,
    isCareMode: function () { return careMode; }
  };
})();
