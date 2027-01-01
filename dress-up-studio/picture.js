/* Dress-Up Studio: turns a photo (a saved look) into a real PNG picture to keep or send.
   Safari can leave out pictures nested inside an SVG when it draws that SVG on a canvas, so nothing is nested here:
   the drawn shapes and the paintings go on to the canvas one after another, in the same order as on the page. */
(() => {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const VIEW = [-20, -40, 440, 740], SCALE = 3, EDGE = 40;  // what the photo shows, pixels per unit, white edge

  const load = src => new Promise((resolve, reject) => {
    const pic = new Image();
    pic.onload = () => resolve(pic);
    pic.onerror = () => reject(new Error('Could not load ' + src.slice(0, 60)));
    pic.src = src;
  });

  // Where a painting ends up, after the mirroring and moving of every group it sits in.
  function placeOf(el, svg) {
    let m = svg.createSVGMatrix();
    for (let n = el; n !== svg; n = n.parentNode) {
      const own = n.transform && n.transform.baseVal.consolidate();
      if (own) m = own.matrix.multiply(m);
    }
    return m;
  }

  // Resolves to { canvas, blob }. blob is null when the game is opened from disk: browsers won't hand over the pixels there.
  async function make(look) {
    const DU = window.DressUp, [x, y, w, h] = VIEW, wide = w * SCALE, high = h * SCALE;
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', VIEW.join(' ')); svg.setAttribute('width', wide); svg.setAttribute('height', high);
    svg.innerHTML = DU.renderScene(look, 'pic-s') + DU.renderDoll(look, 'pic-d');

    // Number every shape by how many paintings come before it.
    const paintings = [];
    for (const el of svg.querySelectorAll('path, circle, ellipse, rect, image')) {
      if (el.closest('defs, clipPath, pattern')) continue;
      if (el.localName === 'image') paintings.push(el);
      else el.setAttribute('data-step', paintings.length);
    }
    const shapes = step => {
      const part = svg.cloneNode(true);
      let any = false;
      for (const el of part.querySelectorAll('[data-step], image')) {
        if (el.getAttribute('data-step') === String(step)) any = true; else el.remove();
      }
      return any ? load('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(part))) : null;
    };
    const drawn = await Promise.all(Array.from({ length: paintings.length + 1 }, (_, step) => shapes(step)));
    const painted = await Promise.all(paintings.map(el => load(el.getAttribute('href')).catch(() => null)));

    const canvas = document.createElement('canvas');
    canvas.width = wide + EDGE * 2; canvas.height = high + EDGE * 2;
    const g = canvas.getContext('2d');
    g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, canvas.width, canvas.height);
    g.imageSmoothingQuality = 'high';
    drawn.forEach((shape, step) => {
      if (shape) g.drawImage(shape, EDGE, EDGE, wide, high);
      const el = paintings[step], paint = painted[step];
      if (!paint) return;
      const at = key => parseFloat(el.getAttribute(key));
      g.save();
      g.beginPath(); g.rect(EDGE, EDGE, wide, high); g.clip();
      g.setTransform(SCALE, 0, 0, SCALE, EDGE - x * SCALE, EDGE - y * SCALE);
      const cut = el.closest('[clip-path]');
      if (cut) {
        const hole = svg.querySelector(cut.getAttribute('clip-path').slice(4, -1)).firstElementChild;
        const atCut = placeOf(cut, svg);
        g.transform(atCut.a, atCut.b, atCut.c, atCut.d, atCut.e, atCut.f);
        if (hole.localName === 'path') g.clip(new Path2D(hole.getAttribute('d')));
        else {
          g.beginPath();
          g.rect(...['x', 'y', 'width', 'height'].map(k => parseFloat(hole.getAttribute(k))));
          g.clip();
        }
        g.setTransform(SCALE, 0, 0, SCALE, EDGE - x * SCALE, EDGE - y * SCALE);
      }
      const m = placeOf(el, svg);
      g.transform(m.a, m.b, m.c, m.d, m.e, m.f);
      if (el.hasAttribute('opacity')) g.globalAlpha = at('opacity');
      g.drawImage(paint, at('x'), at('y'), at('width'), at('height'));
      g.restore();
    });
    const blob = await new Promise(resolve => {
      try { canvas.toBlob(resolve, 'image/png'); } catch (e) { resolve(null); }
    });
    return { canvas, blob };
  }

  window.DressUpPicture = { make };
})();
