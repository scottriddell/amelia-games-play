(function () {
  'use strict';

  const H = window.Hatchery;
  if (!H) return;
  H.rooms = H.rooms || {};

  const PETAL_COLORS = ['#ffb7d5', '#ffd6e8', '#ffe7a3', '#d9c6ff', '#ffc9b9'];
  const CHIME_NOTES = [659, 784, 988, 1175];
  const FLY_SPOTS = [
    { left: '16%', top: '32%' },
    { left: '78%', top: '28%' },
    { left: '24%', top: '54%' },
    { left: '74%', top: '52%' },
    { left: '34%', top: '24%' },
    { left: '64%', top: '24%' },
    { left: '84%', top: '42%' },
    { left: '14%', top: '46%' }
  ];

  let gardenVisit = 0;
  let flyTimer = null;
  let brushTimer = null;
  let fxTimers = [];
  let petalChimeTimers = [];
  let petalEls = [];
  let flyState = [];

  /** Inject zero-specificity fallback animations for garden brush, petals, sparkles, and butterflies. */
  function injectStyles() {
    if (typeof document === 'undefined' || !document.head || typeof document.head.appendChild !== 'function') return;
    if (typeof document.querySelector === 'function' && document.querySelector('#garden-fx-css')) return;
    const style = document.createElement('style');
    style.id = 'garden-fx-css';
    style.textContent = [
      ':where(#gardenBrushFx.brushing){animation:gardenBrushGlide .9s ease-in-out}',
      '@keyframes gardenBrushGlide{0%,100%{transform:translate(-50%,-50%) translateX(-28px) rotate(-10deg)}35%{transform:translate(-50%,-50%) translateX(28px) rotate(10deg)}65%{transform:translate(-50%,-50%) translateX(-18px) rotate(-8deg)}}',
      ':where(.gardenSparkle){position:absolute;color:#ffe066;text-shadow:0 0 8px rgba(255,255,255,.85);pointer-events:none;animation:gardenSparklePop 1.3s ease-out forwards}',
      '@keyframes gardenSparklePop{0%{opacity:0;transform:scale(.5)}25%{opacity:1;transform:scale(1.15)}100%{opacity:0;transform:translateY(-36px) scale(.8)}}',
      ':where(.gardenPetal){position:absolute;width:18px;height:12px;border-radius:70% 30% 65% 35%;opacity:.9;pointer-events:none;animation:gardenPetalFall 3.2s ease-in-out forwards}',
      '@keyframes gardenPetalFall{0%{opacity:0;transform:translateY(0) translateX(0) rotate(0deg)}15%{opacity:.95}50%{transform:translateY(220px) translateX(22px) rotate(140deg)}100%{opacity:0;transform:translateY(460px) translateX(-16px) rotate(280deg)}}',
      ':where(.gardenFly){position:absolute;width:92px;height:92px;background:transparent;padding:0;transition:left 1.4s ease-in-out,top 1.4s ease-in-out}',
      ':where(.gardenFly img){width:100%;height:100%;object-fit:contain;display:block}',
      '@media (prefers-reduced-motion:reduce){:where(#gardenBrushFx.brushing),:where(.gardenSparkle),:where(.gardenPetal){animation:none}:where(.gardenFly){transition:none}}'
    ].join('\n');
    document.head.appendChild(style);
  }
  injectStyles();

  /** Clear all active timers inside the garden room. */
  function clearTimers() {
    clearTimeout(flyTimer);
    flyTimer = null;
    clearTimeout(brushTimer);
    brushTimer = null;
    for (let i = 0; i < fxTimers.length; i++) clearTimeout(fxTimers[i]);
    fxTimers = [];
    for (let i = 0; i < petalChimeTimers.length; i++) clearTimeout(petalChimeTimers[i]);
    petalChimeTimers = [];
  }

  /** Hide and reset the brushing prop effect. */
  function hideBrushFx() {
    const brushFx = H.$('#gardenBrushFx');
    if (!brushFx) return;
    brushFx.classList.remove('brushing', 'active');
    brushFx.hidden = true;
  }

  /** Spawn soft sparkle glyphs in #gardenFx. */
  function spawnSparkles(visit, count) {
    const fxEl = H.$('#gardenFx');
    if (!fxEl) return;
    for (let i = 0; i < count; i++) {
      const sp = document.createElement('span');
      sp.className = 'gardenSparkle';
      sp.classList.add('gardenSparkle');
      sp.textContent = '✦';
      sp.style.left = (15 + Math.random() * 70).toFixed(1) + '%';
      sp.style.top = (10 + Math.random() * 65).toFixed(1) + '%';
      sp.style.fontSize = (22 + Math.round(Math.random() * 14)) + 'px';
      sp.style.animationDelay = (i * 0.08).toFixed(2) + 's';
      fxEl.appendChild(sp);

      const t = setTimeout(function () {
        if (visit !== gardenVisit) return;
        if (sp.remove) sp.remove();
      }, 1500);
      fxTimers.push(t);
    }
  }

  /** Pick an available butterfly spot index different from current and others. */
  function pickFlySpot(flyIndex) {
    const current = flyState[flyIndex] ? flyState[flyIndex].spotIndex : -1;
    const occupied = new Set();
    for (let i = 0; i < flyState.length; i++) {
      if (i !== flyIndex) occupied.add(flyState[i].spotIndex);
    }
    const candidates = [];
    for (let s = 0; s < FLY_SPOTS.length; s++) {
      if (s !== current && !occupied.has(s)) candidates.push(s);
    }
    if (!candidates.length) {
      for (let s = 0; s < FLY_SPOTS.length; s++) {
        if (s !== current) candidates.push(s);
      }
    }
    return candidates[Math.floor(Math.random() * candidates.length)] || 0;
  }

  /** Apply spot coordinates to a butterfly button. */
  function moveFlyToSpot(flyIndex, spotIndex) {
    const entry = flyState[flyIndex];
    if (!entry) return;
    const spot = FLY_SPOTS[spotIndex] || FLY_SPOTS[0];
    entry.spotIndex = spotIndex;
    entry.btn.style.left = spot.left;
    entry.btn.style.top = spot.top;
  }

  /** Gently drift butterflies between spots while the garden is open. */
  function scheduleFlyDrift(visit) {
    clearTimeout(flyTimer);
    flyTimer = setTimeout(function () {
      if (visit !== gardenVisit || !flyState.length) return;
      const idx = Math.floor(Math.random() * flyState.length);
      moveFlyToSpot(idx, pickFlySpot(idx));
      scheduleFlyDrift(visit);
    }, 3200);
  }

  /** Open the sunny grooming garden in calm free-play mode. */
  function open() {
    const S = H.getState();
    if (!S || !S.c) return;

    gardenVisit++;
    clearTimers();
    petalEls = [];
    flyState = [];

    const fliesEl = H.$('#gardenFlies');
    if (fliesEl) fliesEl.replaceChildren();

    const fxEl = H.$('#gardenFx');
    if (fxEl) fxEl.replaceChildren();

    hideBrushFx();
    H.clearDoze();

    const kitImgEl = H.$('#gardenKitImg');
    if (kitImgEl) kitImgEl.src = H.kitImg('normal', S.c);

    const babyEl = H.$('#gardenBaby');
    if (babyEl) H.renderAccessory(babyEl, S.c);

    const wordsEl = H.$('#gardenWords');
    if (wordsEl) H.setWords(wordsEl, `Sunny garden for ${S.c.name}!`);

    H.show('garden');
    const back = H.$('#gardenBack');
    if (back) back.focus({ preventScroll: true });
  }

  /** Brush the baby gently with soft sparkle and happy feedback. */
  function brush() {
    const S = H.getState();
    if (!S || !S.c) return;

    const visit = gardenVisit;
    clearTimeout(brushTimer);

    const brushFx = H.$('#gardenBrushFx');
    if (brushFx) {
      brushFx.hidden = false;
      brushFx.classList.remove('brushing', 'active');
      void brushFx.offsetWidth;
      brushFx.classList.add('brushing', 'active');

      brushTimer = setTimeout(function () {
        if (visit !== gardenVisit) return;
        hideBrushFx();
      }, 900);
    }

    const kitImgEl = H.$('#gardenKitImg');
    if (kitImgEl) kitImgEl.src = H.kitImg('happy', S.c);

    H.playSpeciesHappy(S.c.type);

    const babyEl = H.$('#gardenBaby');
    if (babyEl) H.floatHeart(babyEl, 120, 40);

    spawnSparkles(visit, 4);

    const wordsEl = H.$('#gardenWords');
    if (wordsEl) H.setWords(wordsEl, `Soft and shiny, ${S.c.name}!`);
  }

  /** Scatter 14 pastel flower petals with ascending wind-chime tones. */
  function petals() {
    const visit = gardenVisit;
    const fxEl = H.$('#gardenFx');
    if (fxEl) {
      for (let i = 0; i < petalEls.length; i++) {
        if (petalEls[i].remove) petalEls[i].remove();
      }
      petalEls = [];

      for (let i = 0; i < 14; i++) {
        const petal = document.createElement('span');
        petal.className = 'gardenPetal';
        petal.classList.add('gardenPetal');
        petal.style.left = (6 + Math.random() * 88).toFixed(1) + '%';
        petal.style.top = (-8 - Math.random() * 14).toFixed(1) + '%';
        petal.style.backgroundColor = PETAL_COLORS[i % PETAL_COLORS.length];
        petal.style.animationDuration = (2.4 + Math.random() * 1.2).toFixed(2) + 's';
        petal.style.animationDelay = (i * 0.09).toFixed(2) + 's';
        fxEl.appendChild(petal);
        petalEls.push(petal);

        const t = setTimeout(function () {
          if (visit !== gardenVisit) return;
          if (petal.remove) petal.remove();
        }, 4200);
        fxTimers.push(t);
      }
    }

    for (let i = 0; i < petalChimeTimers.length; i++) clearTimeout(petalChimeTimers[i]);
    petalChimeTimers = [];
    CHIME_NOTES.forEach(function (freq, idx) {
      const t = setTimeout(function () {
        if (visit !== gardenVisit) return;
        const cur = H.getState();
        if (cur && cur.sound) H.playTone(freq, 0.28, 'sine', 0.045);
      }, idx * 120);
      petalChimeTimers.push(t);
    });

    const wordsEl = H.$('#gardenWords');
    if (wordsEl) H.setWords(wordsEl, 'Pretty flower petals!');
  }

  /** Spawn 3 clickable butterflies that flutter and sparkle when tapped. */
  function butterflies() {
    const visit = gardenVisit;
    const fliesEl = H.$('#gardenFlies');
    if (!fliesEl) return;

    clearTimeout(flyTimer);
    fliesEl.replaceChildren();
    flyState = [];

    const initialSpots = [0, 1, 3];
    const imgSrc = (H.IMG || 'assets/img/') + 'prop-butterfly.png';

    for (let i = 0; i < 3; i++) {
      (function (idx) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'gardenFly';
        btn.classList.add('gardenFly');

        const img = document.createElement('img');
        img.src = imgSrc;
        img.alt = 'Butterfly';
        btn.appendChild(img);

        flyState.push({ btn: btn, spotIndex: initialSpots[idx] });
        moveFlyToSpot(idx, initialSpots[idx]);

        btn.addEventListener('click', function () {
          if (visit !== gardenVisit) return;

          spawnSparkles(visit, 3);

          const babyEl = H.$('#gardenBaby');
          if (Number.isFinite(btn.offsetLeft) && btn.offsetLeft > 0) {
            H.floatHeart(fliesEl, btn.offsetLeft + 30, btn.offsetTop);
          } else if (babyEl) {
            H.floatHeart(babyEl, 100 + idx * 30, 40);
          }

          H.playTone(880 + idx * 110, 0.14);
          moveFlyToSpot(idx, pickFlySpot(idx));

          const wordsEl = H.$('#gardenWords');
          if (wordsEl) H.setWords(wordsEl, 'Flutter flutter!');
        });

        fliesEl.appendChild(btn);
      })(i);
    }

    scheduleFlyDrift(visit);
  }

  const babyEl = H.$('#gardenBaby');
  if (babyEl) babyEl.addEventListener('click', brush);

  const btnBrush = H.$('#btnBrush');
  if (btnBrush) btnBrush.addEventListener('click', brush);

  const btnPetals = H.$('#btnPetals');
  if (btnPetals) btnPetals.addEventListener('click', petals);

  const btnButterflies = H.$('#btnButterflies');
  if (btnButterflies) btnButterflies.addEventListener('click', butterflies);

  const backBtn = H.$('#gardenBack');
  if (backBtn) {
    backBtn.addEventListener('click', function () {
      gardenVisit++;
      clearTimers();
      petalEls = [];
      flyState = [];
      const fliesEl = H.$('#gardenFlies');
      if (fliesEl) fliesEl.replaceChildren();
      const fxEl = H.$('#gardenFx');
      if (fxEl) fxEl.replaceChildren();
      hideBrushFx();
      H.goHome();
      const playBtn = H.$('#gardenPlay');
      if (playBtn) playBtn.focus({ preventScroll: true });
    });
  }

  H.rooms.garden = {
    open: open,
    brush: brush,
    petals: petals,
    butterflies: butterflies
  };
})();
