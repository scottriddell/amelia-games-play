(function () {
  'use strict';

  const H = window.Hatchery;
  if (!H) return;
  H.rooms = H.rooms || {};

  const $ = H.$;
  const PAGE_SIZE = 6;
  let page = 0;

  function calcTotalPages(count) {
    return Math.max(1, Math.ceil(count / PAGE_SIZE));
  }

  function buildCard(fr) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'castleCard';
    card.classList.add('castleCard');

    const spriteWrap = document.createElement('div');
    spriteWrap.className = 'spriteWrap';
    spriteWrap.classList.add('spriteWrap');

    const img = document.createElement('img');
    img.className = 'kit';
    img.classList.add('kit');
    img.src = H.kitImg('happy', { type: fr.type, stage: H.STAGES - 1 });
    img.alt = '';
    spriteWrap.appendChild(img);

    if (typeof H.renderAccessory === 'function') {
      H.renderAccessory(spriteWrap, fr);
    }

    const nameSpan = document.createElement('span');
    nameSpan.className = 'castleName';
    nameSpan.classList.add('castleName');
    nameSpan.textContent = fr.name || '';

    card.appendChild(spriteWrap);
    card.appendChild(nameSpan);

    card.addEventListener('click', () => {
      card.classList.remove('bounce');
      void card.offsetWidth;
      card.classList.add('bounce');
      if (typeof H.playSpeciesHappy === 'function') {
        H.playSpeciesHappy(fr.type);
      }
      if (typeof H.floatHeart === 'function') {
        H.floatHeart(card, 70, 30);
      }
      const words = $('#castleWords');
      if (words) H.setWords(words, `Hi! I am ${fr.name}!`);
    });

    return card;
  }

  function render() {
    const S = H.getState();
    const friends = (S && Array.isArray(S.friends)) ? S.friends : [];

    const countEl = $('#castleCount');
    if (countEl) countEl.textContent = `Friends: ${friends.length}`;

    const wordsEl = $('#castleWords');
    const gridEl = $('#castleGrid');
    const pagerEl = $('#castlePager');

    if (friends.length === 0) {
      page = 0;
      if (wordsEl) H.setWords(wordsEl, 'Grow a baby to visit the castle!');
      if (gridEl) gridEl.innerHTML = '';
      if (pagerEl) pagerEl.hidden = true;
      return;
    }

    const totalPages = calcTotalPages(friends.length);
    if (page >= totalPages) page = totalPages - 1;
    if (page < 0) page = 0;

    if (wordsEl) H.setWords(wordsEl, 'Tap a friend to say hello!');

    if (gridEl) {
      gridEl.innerHTML = '';
      const slice = friends.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
      slice.forEach((fr) => {
        gridEl.appendChild(buildCard(fr));
      });
    }

    if (pagerEl) pagerEl.hidden = totalPages <= 1;
    const pageEl = $('#castlePage');
    if (pageEl) pageEl.textContent = `${page + 1} / ${totalPages}`;
    const prevEl = $('#castlePrev');
    if (prevEl) prevEl.disabled = page === 0;
    const nextEl = $('#castleNext');
    if (nextEl) nextEl.disabled = page >= totalPages - 1;
  }

  function nextPage() {
    const S = H.getState();
    const count = (S && Array.isArray(S.friends)) ? S.friends.length : 0;
    const totalPages = calcTotalPages(count);
    if (page < totalPages - 1) {
      page++;
      render();
    }
  }

  function prevPage() {
    if (page > 0) {
      page--;
      render();
    }
  }

  function open() {
    if (typeof H.clearDoze === 'function') H.clearDoze();
    page = 0;
    render();
    H.show('castle');
    const back = $('#castleBack');
    if (back) back.focus({ preventScroll: true });
  }

  const prevBtn = $('#castlePrev');
  if (prevBtn) prevBtn.addEventListener('click', prevPage);

  const nextBtn = $('#castleNext');
  if (nextBtn) nextBtn.addEventListener('click', nextPage);

  const backBtn = $('#castleBack');
  if (backBtn) {
    backBtn.addEventListener('click', () => {
      H.goHome();
      const castlePlay = $('#castlePlay');
      if (castlePlay) castlePlay.focus({ preventScroll: true });
    });
  }

  H.rooms.castle = {
    open,
    render,
    nextPage,
    prevPage,
    getPageInfo: () => {
      const S = H.getState();
      const count = (S && Array.isArray(S.friends)) ? S.friends.length : 0;
      return {
        page,
        totalPages: calcTotalPages(count),
        count
      };
    }
  };
})();
