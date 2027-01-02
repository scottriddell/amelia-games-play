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
  let AC, out, sea, hiss, sand, hum, effects = true, decks = [], live = 0, mode = 'auto', when = 'day', current = null, onChange = () => {};

  function start() {
    if (AC) { if (AC.state !== 'running') AC.resume(); return; }
    const Ctx = window.AudioContext || window.webkitAudioContext; if (!Ctx) return; AC = new Ctx(); out = AC.createDynamicsCompressor(); out.connect(AC.destination);
    const buf = AC.createBuffer(2, AC.sampleRate * 5, AC.sampleRate); for (let c = 0; c < 2; c++) { const d = buf.getChannelData(c); let b = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; b = b * .97 + w * .03; d[i] = b * 5 + w * .12; } }
    const line = (type, f, q) => { const s = AC.createBufferSource(), fl = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = buf; s.loop = true; fl.type = type; fl.frequency.value = f; fl.Q.value = q; g.gain.value = 0; s.connect(fl).connect(g).connect(out); s.start(0, Math.random() * 4); return { f: fl.frequency, g: g.gain }; };
    sea = line('lowpass', 420, .3); hiss = line('highpass', 3200, .2); sand = line('bandpass', 2100, .6); hum = line('bandpass', 180, 1.2);
    /* Two players, both started by this first touch, because iPads only allow sound that a touch began */
    decks = [0, 1].map(() => { const el = new Audio(); el.preload = 'auto'; const d = { el, v: 0, goal: 0 }; if (!disk) { d.gain = AC.createGain(); d.gain.gain.value = 0; AC.createMediaElementSource(el).connect(d.gain).connect(out); } else el.volume = 0; return d; });
    if (mode !== 'off') { const first = pick(); load(decks[0], first); decks[0].goal = LOUD; current = first; live = 0; const spare = decks[1]; load(spare, next(first)); spare.el.pause(); onChange(); }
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
    bell: () => tone(SCALE[Math.floor(Math.random() * SCALE.length)], .1, 3),
    pop: () => tone(420 + Math.random() * 380, .05, .09, [[1, 1, 1]], 1100 + Math.random() * 500),
    chirp: () => { tone(620, .06, .16, [[1, 1, 1], [2, .2, 1]], 960); setTimeout(() => tone(780, .06, .2, [[1, 1, 1], [2, .2, 1]], 1240), 130); },
    update(dt, s) {
      if (!AC) return; const t = AC.currentTime, on = effects ? 1 : 0;
      sea.g.setTargetAtTime(on * Math.min(.42, .04 + s.push * .075 + s.fall * .04), t, .3); sea.f.setTargetAtTime(280 + Math.min(1700, s.push * 330), t, .25);
      hiss.g.setTargetAtTime(on * Math.min(.1, s.fall * .032 + s.stir * .006), t, .4); sand.g.setTargetAtTime(on * Math.min(.13, s.rake * .012), t, .07); hum.g.setTargetAtTime(on * s.gather * .5, t, .2); hum.f.setTargetAtTime(150 + s.gather * 260, t, .2);
      const a = decks[live]; if (current && a && a.goal && a.el.duration && a.el.currentTime > a.el.duration - MELT) meltTo(next(current));
      for (const d of decks) { const step = dt / MELT * LOUD * 1.6; d.v = d.v < d.goal ? Math.min(d.goal, d.v + step) : Math.max(d.goal, d.v - step); if (d.gain) d.gain.gain.value = d.v; else d.el.volume = d.v; if (!d.v && !d.goal && !d.el.paused) d.el.pause(); }
    },
    sleep(h) { if (!AC) return; if (h) { AC.suspend(); decks.forEach(d => { d.was = !d.el.paused; d.el.pause(); }); } else { AC.resume(); decks.forEach(d => d.was && d.el.play().catch(() => {})); } },
  };
  TG.sound = api;
})();
