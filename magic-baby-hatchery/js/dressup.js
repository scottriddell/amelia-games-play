(function () {
  'use strict';

  const H = window.Hatchery;
  if (!H) return;
  H.rooms = H.rooms || {};

  let choiceEntries = [];

  /** Resolve an accessory image path against Hatchery.IMG when needed. */
  function accessoryImgSrc(item) {
    if (!item || !item.img) return '';
    const img = String(item.img);
    if ((H.IMG && img.startsWith(H.IMG)) || /^(?:assets\/|data:|https?:|\/)/i.test(img)) {
      return img;
    }
    return (H.IMG || 'assets/img/') + img;
  }

  /** Sync aria-pressed state across all #dressChoices buttons. */
  function syncChoicePressed(activeId) {
    const normalized = activeId || null;
    for (let i = 0; i < choiceEntries.length; i++) {
      const entry = choiceEntries[i];
      entry.btn.setAttribute('aria-pressed', entry.id === normalized ? 'true' : 'false');
    }
  }

  /** Build a single dress-up choice button (None or accessory item). */
  function createChoiceButton(id, label, imgSrc, isActive) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'card dressChoice';
    btn.classList.add('card', 'dressChoice');
    btn.dataset.accId = id || '';
    btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');

    if (id === null) {
      const icon = document.createElement('span');
      icon.className = 'dressNoneIcon';
      icon.classList.add('dressNoneIcon');
      icon.setAttribute('aria-hidden', 'true');
      icon.textContent = '✕';
      btn.appendChild(icon);
    } else {
      const img = document.createElement('img');
      img.src = imgSrc;
      img.alt = '';
      btn.appendChild(img);
    }

    const text = document.createElement('span');
    text.textContent = label;
    btn.appendChild(text);

    btn.addEventListener('click', function () {
      equip(id);
    });

    return btn;
  }

  /** Open the dress-up room and render choices for the current baby. */
  function open() {
    const S = H.getState();
    if (!S || !S.c) return;

    H.clearDoze();

    const kitImgEl = H.$('#dressKitImg');
    if (kitImgEl) kitImgEl.src = H.kitImg('happy', S.c);

    const previewEl = H.$('#dressPreview');
    if (previewEl) {
      previewEl.classList.remove('bounce');
      H.renderAccessory(previewEl, S.c);
    }

    const wordsEl = H.$('#dressWords');
    if (wordsEl) H.setWords(wordsEl, `Dress up ${S.c.name}!`);

    const choicesEl = H.$('#dressChoices');
    const accessories = Array.isArray(H.ACCESSORIES) ? H.ACCESSORIES : [];
    const activeId = accessories.some(function (a) { return a && a.id === S.c.accessory; })
      ? S.c.accessory
      : null;

    choiceEntries = [];
    if (choicesEl) {
      choicesEl.replaceChildren();

      const noneBtn = createChoiceButton(null, 'None', '', activeId === null);
      choiceEntries.push({ id: null, btn: noneBtn });
      choicesEl.appendChild(noneBtn);

      for (let i = 0; i < accessories.length; i++) {
        const item = accessories[i];
        if (!item || !item.id) continue;
        const btn = createChoiceButton(
          item.id,
          item.label || item.id,
          accessoryImgSrc(item),
          activeId === item.id
        );
        choiceEntries.push({ id: item.id, btn: btn });
        choicesEl.appendChild(btn);
      }
    }

    H.show('dressup');
    const back = H.$('#dressBack');
    if (back) back.focus({ preventScroll: true });
  }

  /** Equip an accessory (or null for None) and give playful feedback. */
  function equip(accId) {
    const S = H.getState();
    if (!S || !S.c) return;

    const nextId = accId || null;
    S.c.accessory = nextId;
    H.save();

    const previewEl = H.$('#dressPreview');
    if (previewEl) {
      H.renderAccessory(previewEl, S.c);
      previewEl.classList.remove('bounce');
      void previewEl.offsetWidth;
      previewEl.classList.add('bounce');
    }

    syncChoicePressed(nextId);

    H.playTone(nextId ? 740 : 520, 0.14);
    if (nextId) H.playSpeciesHappy(S.c.type);

    const wordsEl = H.$('#dressWords');
    if (wordsEl) {
      H.setWords(wordsEl, nextId ? `${S.c.name} looks lovely!` : 'All comfy!');
    }
  }

  const backBtn = H.$('#dressBack');
  if (backBtn) {
    backBtn.addEventListener('click', function () {
      H.goHome();
      const playBtn = H.$('#dressPlay');
      if (playBtn) playBtn.focus({ preventScroll: true });
    });
  }

  H.rooms.dressup = {
    open: open,
    equip: equip
  };
})();
