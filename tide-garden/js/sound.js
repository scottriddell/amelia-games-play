/* Songs that melt into each other, plus sea, sand and little toy sounds made on the spot. */
(function () {
  'use strict';
  const SONGS = [
    { id: 'felt-piano-1', name: 'Felt piano', when: 'day' },
    { id: 'temple-garden', name: 'Temple garden', when: 'day' },
    { id: 'felt-piano-2', name: 'Felt piano, second song', when: 'day' },
    { id: 'handpan-dusk-1', name: 'Handpan at dusk', when: 'dusk' },
    { id: 'handpan-dusk-2', name: 'Handpan, second song', when: 'dusk' },
    { id: 'moonlit-lullaby', name: 'Moonlit lullaby', when: 'night' },
    { id: 'singing-bowls', name: 'Singing bowls', when: 'night' },
  ];
  const LOUD = .75, MELT = 7, disk = location.protocol === 'file:';
  let buf, line, rain = [], hold = 0, AC, out, sea, hiss, sand, hum, effects = true, decks = [], live = 0, mode = 'auto', when = 'day', current = null, onChange = () => {};

  function start() {
    /* After the iPad has been locked, only a touch may start the music again */
    if (AC) { if (AC.state !== 'running') AC.resume(); for (const d of decks) if (d.goal && d.el.paused) d.el.play().catch(() => {}); return; }
    const Ctx = window.AudioContext || window.webkitAudioContext; if (!Ctx) return; AC = new Ctx(); out = AC.createDynamicsCompressor(); out.connect(AC.destination);
    buf = AC.createBuffer(2, AC.sampleRate * 5, AC.sampleRate); for (let c = 0; c < 2; c++) { const d = buf.getChannelData(c); let b = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; b = b * .97 + w * .03; d[i] = b * 5 + w * .12; } }
    line = (type, f, q, from = buf) => { const s = AC.createBufferSource(), fl = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = from; s.loop = true; fl.type = type; fl.frequency.value = f; fl.Q.value = q; g.gain.value = 0; const pan = AC.createStereoPanner ? AC.createStereoPanner() : AC.createGain(); s.connect(fl).connect(g).connect(pan).connect(out); s.start(0, Math.random() * 4); return { f: fl.frequency, g: g.gain, pan: pan.pan }; };
    sea = line('lowpass', 420, .3); hiss = line('highpass', 3200, .2); sand = line('bandpass', 2100, .6); hum = line('bandpass', 180, 1.2);
    /* Two players, both started by this first touch, because iPads only allow sound that a touch began */
    decks = [0, 1].map(() => { const el = new Audio(); el.preload = 'auto'; const d = { el, v: 0, goal: 0 }; if (!disk) { d.gain = AC.createGain(); d.gain.gain.value = 0; AC.createMediaElementSource(el).connect(d.gain).connect(out); } else el.volume = 0; return d; });
    if (mode !== 'off') { const first = pick(); load(decks[0], first); decks[0].goal = LOUD; current = first; live = 0; const spare = decks[1]; spare.song = next(first); spare.el.src = `music/${spare.song.id}.mp3`; spare.el.play().then(() => { if (!spare.goal) spare.el.pause(); }).catch(() => {}); onChange(); }
  }
  /* One loop of a rain layer, written drop by drop. Drops near the end carry on at the start, so the loop has no join. */
  function rainBed(secs, layer) {
    const sr = AC.sampleRate, n = Math.round(sr * secs), b = AC.createBuffer(2, n, sr), L = b.getChannelData(0), R = b.getChannelData(1), rnd = Math.random;
    if (layer === 0) { /* pink-ish noise, cross-faded into its own beginning */
      const m = Math.round(sr * .8); for (const d of [L, R]) { const w = new Float32Array(n + m); let a = 0, c = 0, e = 0; for (let i = 0; i < n + m; i++) { const v = rnd() * 2 - 1; a = a * .997 + v * .03; c = c * .965 + v * .07; e = e * .75 + v * .12; w[i] = (a + c + e) * .55; } for (let i = 0; i < n; i++) { const k = i < m ? i / m : 1; d[i] = w[i] * Math.sqrt(k) + (i < m ? w[n + i] * Math.sqrt(1 - k) : 0); } } return b; }
    const count = Math.round(secs * (layer === 1 ? 420 : 11));
    for (let q = 0; q < count; q++) {
      const at = Math.floor(rnd() * n), pan = rnd(), far = rnd();
      /* patter: tiny soft ticks. drops: a bubble ringing, its note sliding up, which is what a drop in deep water does */
      const f0 = layer === 1 ? 900 + rnd() * 3600 : 420 + rnd() * rnd() * 1500, up = layer === 1 ? 0 : .35 + rnd() * .9, len = layer === 1 ? .004 + rnd() * .01 : .035 + rnd() * .07, v = layer === 1 ? .05 + .2 * far ** 4 : .08 + .3 * far ** 3, N = Math.round(len * 5 * sr); let ph = rnd() * 6.28;
      for (let i = 0; i < N; i++) { const s = i / sr, x = s / len; ph += 6.2832 * f0 * (1 + up * x * .3) / sr; const y = Math.sin(ph) * Math.exp(-x) * Math.min(1, s / .0015) * v, j = (at + i) % n; L[j] += y * Math.sqrt(1 - pan); R[j] += y * Math.sqrt(pan); }
    }
    return b;
  }
  const load = (d, s) => { d.song = s; d.el.src = `music/${s.id}.mp3`; d.el.play().catch(() => {}); };
  const pool = () => SONGS.filter(s => s.when === when), pick = () => mode === 'auto' ? pool()[0] : SONGS.find(s => s.id === mode) || SONGS[0];
  const next = s => { if (mode !== 'auto') return s; const p = pool(), i = p.indexOf(s); return p[(i + 1) % p.length]; };
  function meltTo(song) { const a = decks[live], b = decks[1 - live]; if (!b) return; a.goal = 0; live = 1 - live; if (b.song === song && b.el.src) { b.el.currentTime = 0; b.el.play().catch(() => {}); } else load(b, song); b.goal = LOUD; current = song; onChange(); }
  function choose(m) { mode = m; if (!AC) { start(); return onChange(); } if (m === 'off') { decks.forEach(d => d.goal = 0); current = null; return onChange(); } const s = pick(); if (s !== current) meltTo(s); onChange(); }
  function light(w) { when = w; if (AC && mode === 'auto' && current && current.when !== w) meltTo(pick()); }

  function tone(f, v, secs, parts = [[1, 1, 1], [2.76, .2, .4], [5.4, .06, .16]], to) {
    if (!AC || !effects) return; const t = AC.currentTime; for (const [m, a, d] of parts) { const o = AC.createOscillator(), g = AC.createGain(); o.frequency.setValueAtTime(f * m, t); if (to) o.frequency.exponentialRampToValueAtTime(to * m, t + secs * d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * a, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + secs * d); o.connect(g).connect(out); o.start(t); o.stop(t + secs * d + .02); } }
  const SCALE = [392, 440, 523.25, 587.33, 659.25, 783.99];
  const api = {
    SONGS, start, choose, light, get mode() { return mode; }, get current() { return current; }, get effects() { return effects; }, set effects(v) { effects = v; }, set onChange(f) { onChange = f; },
    /* little pearls ring high, big ones low */
    bell: (r = .46) => tone(SCALE[Math.max(0, Math.min(5, Math.round((.9 - r) * 8)))], .09, 3, [[1, 1, 1], [2, .25, .6], [3.01, .07, .3]]),
    purr: () => { tone(330, .045, .5, [[1, 1, 1], [1.5, .3, 1]], 392); setTimeout(() => tone(392, .04, .6, [[1, 1, 1], [1.5, .3, 1]], 440), 220); },
    plop: () => tone(300 + Math.random() * 90, .05, .14, [[1, 1, 1]], 150),
    /* a gathered wave breaking: a deep thump, and a long hush of foam */
    splash(big) { if (!AC || !effects) return; const t = AC.currentTime; tone(92, .22 * big, .5, [[1, 1, 1]], 42); sea.g.cancelScheduledValues(t); sea.g.setTargetAtTime(.1 + .34 * big, t, .05); hiss.g.setTargetAtTime(.05 * big, t, .09); hold = t + .35; },
    /* a fingertip in the koi pond: a round drop with a hint of a note, lower on the left and higher on the right */
    drop(k) { const f = SCALE[Math.max(0, Math.min(5, Math.round(k * 5)))]; tone(f * .72, .1, .2, [[1, 1, 1]], f * 1.25); tone(f, .028, 1.9, [[1, 1, 1], [2, .25, .5]]); },
    /* near: 0 far away to 1 close. Always a slow, round rumble and never a crack, because small children are listening. */
    thunder(near) {
      if (!AC || !effects) return; const t = AC.currentTime, secs = 5.5 + Math.random() * 2 + (1 - near) * 1.5;
      for (const [type, f0, f1, v, q] of [['lowpass', 150 + near * 190, 60, .62, .5], ['bandpass', 210 + near * 180, 110, .34, .6]]) {
        const s = AC.createBufferSource(), fl = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = buf; s.loop = true; fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f0, t); fl.frequency.exponentialRampToValueAtTime(f1, t + secs * .8);
        /* it swells, then rolls: a few smaller swells, each softer than the last */
        const top = v * (.45 + .55 * near); g.gain.setValueAtTime(0, t); let at = t + .16 + (1 - near) * .7; g.gain.linearRampToValueAtTime(top, at); for (let i = 1; i < 6; i++) { const k = top * (1 - i / 6.5) ** 1.3; at += secs * (.05 + Math.random() * .05); g.gain.linearRampToValueAtTime(k * (.35 + Math.random() * .2), at); at += secs * (.05 + Math.random() * .05); g.gain.linearRampToValueAtTime(k, at); } g.gain.setTargetAtTime(0, at, secs * .12);
        s.connect(fl).connect(g).connect(out); s.start(t, Math.random() * 4); s.stop(t + secs * 2);
      }
    },
    pop: () => tone(420 + Math.random() * 380, .05, .09, [[1, 1, 1]], 1100 + Math.random() * 500),
    note: (i, v = .08, secs = 2.4) => tone(SCALE[i % 6] * (i > 5 ? 2 : 1), v, secs),
    chord: () => [0, 2, 4, 6].forEach((n, i) => setTimeout(() => api.note(n, .06, 3.4), i * 110)),
    run: () => [0, 1, 2, 3, 4, 5, 6].forEach((n, i) => setTimeout(() => api.note(n, .045, 2.6), i * 120)),
    found: () => [2, 4, 7].forEach((n, i) => setTimeout(() => api.note(n, .07, 2.8), i * 140)),
    scuttle: () => [0, 1, 2, 3, 4].forEach(i => setTimeout(() => tone(900 + (i % 2) * 260, .03, .05, [[1, 1, 1]]), i * 75)),
    chirp: () => { tone(620, .06, .16, [[1, 1, 1], [2, .2, 1]], 960); setTimeout(() => tone(780, .06, .2, [[1, 1, 1], [2, .2, 1]], 1240), 130); },
    update(dt, s) {
      if (!AC) return; const t = AC.currentTime, on = effects ? 1 : 0;
      if (t > hold) sea.g.setTargetAtTime(on * Math.min(.42, .04 + s.push * .075 + s.fall * .04), t, .3); sea.f.setTargetAtTime(280 + Math.min(1700, s.push * 330), t, .25);
      hiss.g.setTargetAtTime(on * Math.min(.1, s.fall * .032 + s.stir * .006), t, .4); sand.g.setTargetAtTime(on * Math.min(.13, s.rake * .012), t, .07);
      /* raking sounds like where, how fast and how wide: a big rake is lower and softer, one finger is higher */
      sand.f.setTargetAtTime((1250 + Math.min(1500, s.rake * 130)) * s.grain, t, .09); if (sand.pan) sand.pan.setTargetAtTime(s.across * .6, t, .08); hum.g.setTargetAtTime(on * s.gather * .5, t, .2); hum.f.setTargetAtTime(150 + s.gather * 260, t, .2);
      /* rain: 0 dry, .3 a drizzle that's mostly single drops, 1 a downpour that's mostly hush */
      const w = on * (s.rain || 0);
      /* Three layers: a soft hush far away, a patter nearer, and single drops landing in the pond. Made when it first rains, one a frame, so nothing stutters. */
      if (w && rain.length < 3) rain.push(line('lowpass', [900, 5200, 6000][rain.length], .2, rainBed([7, 6.1, 8.3][rain.length], rain.length)));
      if (rain.length === 3) { const [hush, patter, drips] = rain; hush.g.setTargetAtTime(w * w * .5 + w * .06, t, .6); hush.f.setTargetAtTime(700 + w * 1900, t, .6); patter.g.setTargetAtTime(w * .55, t, .6); drips.g.setTargetAtTime(Math.min(w * 3, 1) * (.75 - .35 * w), t, .5); }
      const a = decks[live]; if (current && a && a.goal && a.el.duration && a.el.currentTime > a.el.duration - MELT) meltTo(next(current));
      for (const d of decks) { const step = dt / MELT * LOUD * 1.6; d.v = d.v < d.goal ? Math.min(d.goal, d.v + step) : Math.max(d.goal, d.v - step); if (d.gain) d.gain.gain.value = d.v; else d.el.volume = d.v; if (!d.v && !d.goal && !d.el.paused) d.el.pause(); }
    },
    sleep(h) { if (!AC) return; if (h) { AC.suspend(); decks.forEach(d => { d.was = !d.el.paused; d.el.pause(); }); } else { AC.resume(); decks.forEach(d => d.was && d.el.play().catch(() => {})); } },
  };
  TG.sound = api;
})();
