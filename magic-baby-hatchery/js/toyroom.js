(function () {
  'use strict';

  const H = window.Hatchery;
  if (!H) return;
  H.rooms = H.rooms || {};

  const $ = H.$;
  const SLOT_X = [90, 355, 620];
  const XYLO_NOTES = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];
  const ORDERED_PAIRS = [[0, 1], [1, 0], [0, 2], [2, 0], [1, 2], [2, 1]];
  const BUBBLE_COLORS = ['#ffb3c6', '#ffd6a5', '#fdffb6', '#caffbf', '#a0c4ff', '#bdb2ff'];

  let order = [0, 1, 2];
  let streak = 0;
  let roundToken = 0;
  let toyFxToken = 0;
  let phase = 'idle';
  let duckBasketIdx = 0;
  let lastDistract = false;
  let xyloIdx = 0;
  let bearTimer = null;

  function injectStyles() {
    if (typeof document === 'undefined' || !document.head || typeof document.head.appendChild !== 'function') return;
    if (document.querySelector('#toyroom-fx-css')) return;
    const style = document.createElement('style');
    style.id = 'toyroom-fx-css';
    style.textContent = [
      '.hop{animation:toyHop .48s ease-out}',
      '@keyframes toyHop{0%,100%{transform:translateY(0) rotate(0deg)}35%{transform:translateY(-28px) rotate(-6deg)}70%{transform:translateY(-10px) rotate(5deg)}}',
      '.toy-note{position:absolute;bottom:10px;font-size:46px;font-weight:700;pointer-events:none;animation:toyNoteFloat 1.25s ease-out forwards}',
      '@keyframes toyNoteFloat{0%{opacity:0;transform:translateY(0) scale(.7)}20%{opacity:1}100%{opacity:0;transform:translateY(-120px) scale(1.2)}}',
      '.toy-distract-butterfly{position:absolute;top:14%;left:10%;width:96px;height:96px;object-fit:contain;pointer-events:none;animation:toyButterflyFly 3.2s ease-in-out infinite}',
      '@keyframes toyButterflyFly{0%{transform:translate(0,0) rotate(-6deg)}50%{transform:translate(520px,-22px) rotate(8deg)}100%{transform:translate(0,0) rotate(-6deg)}}',
      '.toy-distract-bub{position:absolute;bottom:0;border-radius:50%;pointer-events:none;box-shadow:inset -3px -3px 6px rgba(255,255,255,.7);animation:toyBubRise 2.4s ease-out infinite}',
      '@keyframes toyBubRise{0%{opacity:0;transform:translateY(0) scale(.5)}20%{opacity:.8}100%{opacity:0;transform:translateY(-240px) scale(1.1)}}',
      '.toy-distract-peek{position:absolute;bottom:4px;left:6%;height:108px;width:auto;object-fit:contain;pointer-events:none;animation:toyBabyPeek 2.6s ease-in-out infinite}',
      '@keyframes toyBabyPeek{0%,100%{transform:translateY(70px);opacity:0}25%,75%{transform:translateY(0);opacity:1}}',
      '@media (prefers-reduced-motion:reduce){.hop,.toy-note,.toy-distract-butterfly,.toy-distract-bub,.toy-distract-peek{animation:none}}'
    ].join('\n');
    document.head.appendChild(style);
  }

  function getBaskets() {
    const scoped = document.querySelectorAll('#duckStage .duckBasket');
    if (scoped && scoped.length) return Array.from(scoped);
    return Array.from(document.querySelectorAll('.duckBasket'));
  }

  const baskets = getBaskets();

  function isReducedMotion() {
    return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function swapsFor(s) {
    if (s <= 0) return 3;
    if (s === 1) return 4;
    if (s === 2 || s === 3) return 5;
    if (s === 4) return 6;
    return Math.min(7, 5 + Math.floor(s / 2));
  }

  function durFor(s) {
    if (s <= 0) return 720;
    if (s === 1) return 620;
    if (s === 2) return 560;
    if (s === 3) return 500;
    if (s === 4) return 470;
    return Math.max(440, 500 - (s - 4) * 20);
  }

  function syncBasketSlots() {
    const labels = ['Left basket', 'Middle basket', 'Right basket'];
    baskets.forEach((basket, idx) => {
      const slot = order[idx];
      if (basket.dataset) basket.dataset.slot = String(slot);
      if (typeof basket.setAttribute === 'function') {
        basket.setAttribute('aria-label', labels[slot] || 'Basket');
      }
    });
  }

  function updateScore() {
    const scoreEl = $('#duckScore');
    if (!scoreEl) return;
    const S = H.getState();
    scoreEl.textContent = `Score: ${streak}  \u2605 Best: ${(S && S.duckBest) || 0}`;
  }

  function setDuckPrompt(text) {
    const el = $('#duckPrompt');
    if (el) H.setWords(el, text);
  }

  function setBoxPrompt(text) {
    const el = $('#toyBoxPrompt');
    if (el) H.setWords(el, text);
  }

  function clearDistract() {
    const box = $('#duckDistract');
    if (box) box.innerHTML = '';
  }

  function positionBasketsInstant() {
    baskets.forEach((basket, idx) => {
      basket.style.transition = 'none';
      basket.style.zIndex = '';
      basket.style.transform = `translate(${SLOT_X[order[idx]]}px, 0px)`;
    });
  }

  function setBasketsDisabled(disabled) {
    baskets.forEach((basket) => {
      basket.disabled = disabled;
    });
  }

  function spawnDistraction() {
    const box = $('#duckDistract');
    if (!box) return;
    box.innerHTML = '';
    const S = H.getState();
    const kinds = S && S.c ? ['butterfly', 'bubbles', 'peek'] : ['butterfly', 'bubbles'];
    const kind = H.rand(kinds);

    if (kind === 'butterfly') {
      const img = document.createElement('img');
      img.className = 'toy-distract-butterfly';
      img.classList.add('toy-distract-butterfly');
      img.src = `${H.IMG}prop-butterfly.png`;
      img.alt = '';
      box.appendChild(img);
    } else if (kind === 'bubbles') {
      for (let i = 0; i < 6; i++) {
        const b = document.createElement('div');
        b.className = 'toy-distract-bub';
        b.classList.add('toy-distract-bub');
        const size = 26 + Math.floor(Math.random() * 24);
        b.style.width = `${size}px`;
        b.style.height = `${size}px`;
        b.style.left = `${14 + i * 13}%`;
        b.style.background = `radial-gradient(circle at 35% 30%, #fff 0 20%, ${BUBBLE_COLORS[i % BUBBLE_COLORS.length]} 68%)`;
        b.style.animationDelay = `${(i * 0.22).toFixed(2)}s`;
        box.appendChild(b);
      }
    } else if (S && S.c) {
      const peek = document.createElement('img');
      peek.className = 'toy-distract-peek';
      peek.classList.add('toy-distract-peek');
      peek.src = H.kitImg('happy');
      peek.alt = '';
      box.appendChild(peek);
    }
  }

  async function startRound() {
    if (baskets.length < 3) return;
    const token = ++roundToken;
    phase = 'reveal';

    const reducedMotion = isReducedMotion();
    const hasDistraction = streak >= 2 && !reducedMotion;
    lastDistract = hasDistraction;

    setBasketsDisabled(true);
    baskets.forEach((b) => b.classList.remove('open'));
    clearDistract();

    const again = $('#duckAgain');
    if (again) again.hidden = true;

    order = [0, 1, 2];
    positionBasketsInstant();
    syncBasketSlots();

    duckBasketIdx = Math.floor(Math.random() * baskets.length);
    const toyDuck = $('#toyDuck');
    if (toyDuck) {
      baskets[duckBasketIdx].appendChild(toyDuck);
      toyDuck.hidden = false;
    }

    baskets[duckBasketIdx].classList.add('open');
    H.playTone(660, 0.14);
    setDuckPrompt('Watch Duck!');
    updateScore();

    await H.wait(1050);
    if (token !== roundToken) return;

    baskets[duckBasketIdx].classList.remove('open');
    H.sfx('egg-tap');

    await H.wait(420);
    if (token !== roundToken) return;
    if (toyDuck) toyDuck.hidden = true;

    phase = 'shuffle';
    setDuckPrompt('Follow the basket!');
    if (hasDistraction) spawnDistraction();

    const swaps = swapsFor(streak);
    const dur = durFor(streak);
    let lastPairKey = '';

    for (let i = 0; i < swaps; i++) {
      const candidates = ORDERED_PAIRS.filter(([p, q]) => {
        const key = p < q ? `${p}-${q}` : `${q}-${p}`;
        return key !== lastPairKey;
      });
      const [a, b] = H.rand(candidates);
      lastPairKey = a < b ? `${a}-${b}` : `${b}-${a}`;

      const tmp = order[a];
      order[a] = order[b];
      order[b] = tmp;

      const wide = Math.abs(order[a] - order[b]) === 2;
      const swapDur = reducedMotion ? Math.max(dur, 880) : (wide ? Math.round(dur * 1.15) : dur);

      if (reducedMotion) {
        const trans = `transform ${swapDur}ms ease-in-out`;
        baskets[a].style.transition = trans;
        baskets[b].style.transition = trans;
        baskets[a].style.transform = `translate(${SLOT_X[order[a]]}px, 0px)`;
        baskets[b].style.transform = `translate(${SLOT_X[order[b]]}px, 0px)`;

        await H.wait(swapDur);
        if (token !== roundToken) return;
      } else {
        const half = Math.round(swapDur / 2);
        const midX = (SLOT_X[order[a]] + SLOT_X[order[b]]) / 2;
        const trans = `transform ${half}ms ease-in-out`;
        const rest = [0, 1, 2].find((idx) => idx !== a && idx !== b);

        if (rest !== undefined && baskets[rest]) baskets[rest].style.zIndex = '2';
        baskets[a].style.transition = trans;
        baskets[b].style.transition = trans;
        baskets[a].style.zIndex = '1';
        baskets[b].style.zIndex = '4';
        baskets[a].style.transform = `translate(${midX}px, -55px)`;
        baskets[b].style.transform = `translate(${midX}px, 35px)`;

        await H.wait(half);
        if (token !== roundToken) return;

        baskets[a].style.transform = `translate(${SLOT_X[order[a]]}px, 0px)`;
        baskets[b].style.transform = `translate(${SLOT_X[order[b]]}px, 0px)`;

        await H.wait(half);
        if (token !== roundToken) return;

        baskets.forEach((basket) => { basket.style.zIndex = ''; });
      }
      H.playTone(390 + (i % 3) * 55, 0.06, 'sine', 0.03);
    }

    baskets.forEach((b) => {
      b.style.transition = '';
      b.style.zIndex = '';
    });
    syncBasketSlots();
    clearDistract();
    phase = 'pick';
    setBasketsDisabled(false);
    setDuckPrompt('Where is Duck?');
    if (typeof document !== 'undefined' && (!document.activeElement || document.activeElement === document.body)) {
      const leftBasket = baskets[order.indexOf(0)];
      if (leftBasket && typeof leftBasket.focus === 'function') leftBasket.focus({ preventScroll: true });
    }
  }

  async function pickBasket(idx) {
    if (phase !== 'pick' || !baskets[idx]) return;
    const token = roundToken;
    phase = 'done';
    setBasketsDisabled(true);
    baskets[idx].classList.add('open');

    const toyDuck = $('#toyDuck');
    const again = $('#duckAgain');
    const S = H.getState();

    if (idx === duckBasketIdx) {
      if (toyDuck) toyDuck.hidden = false;
      H.sfx('well-done');
      streak++;
      if (streak > ((S && S.duckBest) || 0)) {
        if (S) {
          S.duckBest = streak;
          H.save();
        }
        setDuckPrompt(`New best! ${streak} in a row!`);
      } else {
        setDuckPrompt('You found Duck!');
      }
      updateScore();
      if (again) {
        again.textContent = 'Play again';
        again.hidden = false;
        again.focus({ preventScroll: true });
      }
    } else {
      H.sfx('not-that-one');
      streak = 0;
      updateScore();
      await H.wait(450);
      if (token !== roundToken) return;

      baskets[duckBasketIdx].classList.add('open');
      if (toyDuck) toyDuck.hidden = false;
      setDuckPrompt('Oops! Duck was here!');
      if (again) {
        again.textContent = 'Try again';
        again.hidden = false;
        again.focus({ preventScroll: true });
      }
    }
  }

  function triggerAnim(el, cls) {
    if (!el) return;
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
  }

  function ball() {
    triggerAnim($('#toyBall'), 'bounce');
    H.playTone(280, 0.12);
    const t = toyFxToken;
    setTimeout(() => {
      if (t === toyFxToken) H.playTone(480, 0.14);
    }, 140);
    setBoxPrompt('Boing! Boing!');
  }

  function bear() {
    triggerAnim($('#toyBear'), 'bounce');
    const S = H.getState();
    const kitEl = $('#toyBoxKitImg');
    if (kitEl && S && S.c) {
      kitEl.src = H.kitImg('happy');
      clearTimeout(bearTimer);
      const t = toyFxToken;
      bearTimer = setTimeout(() => {
        const cur = H.getState();
        if (t === toyFxToken && kitEl && cur && cur.c) {
          kitEl.src = H.kitImg('normal');
        }
      }, 1200);
    }
    if (typeof H.playSpeciesHappy === 'function') {
      H.playSpeciesHappy(S && S.c ? S.c.type : undefined);
    }
    const babyWrap = $('#toyBoxBaby');
    if (babyWrap && typeof H.floatHeart === 'function') {
      H.floatHeart(babyWrap, 130, 40);
    }
    setBoxPrompt('Big teddy hug!');
  }

  function xylo() {
    const note = XYLO_NOTES[xyloIdx];
    xyloIdx = (xyloIdx + 1) % XYLO_NOTES.length;
    triggerAnim($('#toyXylo'), 'bounce');
    H.playTone(note, 0.28, 'triangle', 0.07);

    const fx = $('#toyFx');
    if (fx) {
      const span = document.createElement('span');
      span.className = 'toy-note';
      span.classList.add('toy-note');
      span.textContent = '\u266a';
      span.style.color = BUBBLE_COLORS[xyloIdx % BUBBLE_COLORS.length];
      span.style.left = `${20 + Math.random() * 60}%`;
      fx.appendChild(span);
      setTimeout(() => span.remove(), 1300);
    }
    setBoxPrompt('Ting tang ting!');
  }

  function duck() {
    triggerAnim($('#toySqueakDuck'), 'hop');
    H.playTone(880, 0.08);
    const t = toyFxToken;
    setTimeout(() => {
      if (t === toyFxToken) H.playTone(1040, 0.1);
    }, 110);
    setBoxPrompt('Quack quack!');
  }

  function openTab(tab = 'duck') {
    const isToys = tab === 'toys';
    const duckMode = $('#duckMode');
    const toyBoxMode = $('#toyBoxMode');
    const tabDuck = $('#tabDuck');
    const tabToys = $('#tabToys');

    if (duckMode) duckMode.hidden = isToys;
    if (toyBoxMode) toyBoxMode.hidden = !isToys;
    if (tabDuck) tabDuck.setAttribute('aria-pressed', isToys ? 'false' : 'true');
    if (tabToys) tabToys.setAttribute('aria-pressed', isToys ? 'true' : 'false');

    if (isToys) {
      roundToken++;
      phase = 'idle';
      clearDistract();
      const fx = $('#toyFx');
      if (fx) fx.innerHTML = '';

      const S = H.getState();
      const kitEl = $('#toyBoxKitImg');
      if (kitEl && S && S.c) kitEl.src = H.kitImg('normal');
      const babyWrap = $('#toyBoxBaby');
      if (babyWrap && typeof H.renderAccessory === 'function') {
        H.renderAccessory(babyWrap, S ? S.c : null);
      }
      setBoxPrompt('Tap a toy to play!');
    } else {
      toyFxToken++;
      clearTimeout(bearTimer);
      updateScore();
      startRound();
    }
  }

  function open(tab = 'duck') {
    if (typeof H.clearDoze === 'function') H.clearDoze();
    H.show('toy');
    openTab(tab);
    const back = $('#toyBack');
    if (back) back.focus({ preventScroll: true });
  }

  injectStyles();

  baskets.forEach((basket, idx) => {
    basket.addEventListener('click', () => pickBasket(idx));
  });

  const duckAgain = $('#duckAgain');
  if (duckAgain) duckAgain.addEventListener('click', () => startRound());

  const tabDuckBtn = $('#tabDuck');
  if (tabDuckBtn) tabDuckBtn.addEventListener('click', () => openTab('duck'));

  const tabToysBtn = $('#tabToys');
  if (tabToysBtn) tabToysBtn.addEventListener('click', () => openTab('toys'));

  const toyBallBtn = $('#toyBall');
  if (toyBallBtn) toyBallBtn.addEventListener('click', ball);

  const toyBearBtn = $('#toyBear');
  if (toyBearBtn) toyBearBtn.addEventListener('click', bear);

  const toyXyloBtn = $('#toyXylo');
  if (toyXyloBtn) toyXyloBtn.addEventListener('click', xylo);

  const toyDuckBtn = $('#toySqueakDuck');
  if (toyDuckBtn) toyDuckBtn.addEventListener('click', duck);

  const toyBackBtn = $('#toyBack');
  if (toyBackBtn) {
    toyBackBtn.addEventListener('click', () => {
      roundToken++;
      toyFxToken++;
      clearTimeout(bearTimer);
      phase = 'idle';
      clearDistract();
      H.goHome();
      const duckPlay = $('#duckPlay');
      if (duckPlay) duckPlay.focus({ preventScroll: true });
    });
  }

  function reset() {
    streak = 0;
    roundToken++;
    toyFxToken++;
    clearTimeout(bearTimer);
    phase = 'idle';
    clearDistract();
    updateScore();
  }

  H.rooms.toy = {
    open,
    openTab,
    startRound,
    pickBasket,
    reset,
    getRoundState: () => ({
      phase,
      streak,
      duckBasketIdx,
      swaps: swapsFor(streak),
      dur: durFor(streak),
      distraction: lastDistract,
      order: order.slice()
    }),
    tapToy: { ball, bear, xylo, duck }
  };
})();
