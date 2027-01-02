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
  let buf, line, sky, rain = [], roll = null, last = -1, asked = false, hold = 0, AC, out, sea, hiss, sand, hum, effects = true, decks = [], live = 0, mode = 'auto', when = 'day', current = null, onChange = () => {};

  function start() {
    /* After the iPad has been locked, only a touch may start the music again */
    if (AC) { if (AC.state !== 'running') AC.resume(); for (const d of decks) if (d.goal && d.el.paused) d.el.play().catch(() => {}); return; }
    const Ctx = window.AudioContext || window.webkitAudioContext; if (!Ctx) return; AC = new Ctx(); if (asked) weather(); out = AC.createDynamicsCompressor(); out.connect(AC.destination);
    buf = AC.createBuffer(2, AC.sampleRate * 5, AC.sampleRate); for (let c = 0; c < 2; c++) { const d = buf.getChannelData(c); let b = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; b = b * .97 + w * .03; d[i] = b * 5 + w * .12; } }
    line = (type, f, q, from = buf) => { const s = AC.createBufferSource(), fl = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = from; s.loop = true; fl.type = type; fl.frequency.value = f; fl.Q.value = q; g.gain.value = 0; const pan = AC.createStereoPanner ? AC.createStereoPanner() : AC.createGain(); s.connect(fl).connect(g).connect(pan).connect(out); s.start(0, Math.random() * 4); return { f: fl.frequency, g: g.gain, pan: pan.pan }; };
    sea = line('lowpass', 420, .3); hiss = line('highpass', 3200, .2); sand = line('bandpass', 2100, .6); hum = line('bandpass', 180, 1.2);
    /* Two players, both started by this first touch, because iPads only allow sound that a touch began */
    decks = [0, 1].map(() => { const el = new Audio(); el.preload = 'auto'; const d = { el, v: 0, goal: 0 }; if (!disk) { d.gain = AC.createGain(); d.gain.gain.value = 0; AC.createMediaElementSource(el).connect(d.gain).connect(out); } else el.volume = 0; return d; });
    if (mode !== 'off') { const first = pick(); load(decks[0], first); decks[0].goal = LOUD; current = first; live = 0; const spare = decks[1]; spare.song = next(first); spare.el.src = `music/${spare.song.id}.mp3`; spare.el.play().then(() => { if (!spare.goal) spare.el.pause(); }).catch(() => {}); onChange(); }
  }
  /* Rain and thunder are real recordings. They're big, so they have their own file, which is only fetched once someone goes to the koi pond. */
  const unpack = b64 => { const s = atob(b64), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return new Promise((yes, no) => AC.decodeAudioData(a.buffer, yes, no)); };
  async function weather() {
    if (!asked) { asked = true; const s = document.createElement('script'); s.src = 'js/weather.js'; s.onload = weather; s.onerror = () => { asked = false; }; document.head.append(s); return; }
    if (!AC || !TG.weather || sky) return;
    /* its own way out, so a roll of thunder never makes the music dip */
    const soft = AC.createDynamicsCompressor(); soft.threshold.value = -8; soft.knee.value = 8; soft.ratio.value = 10; soft.attack.value = .004; soft.release.value = .3; sky = AC.createGain(); sky.connect(soft).connect(AC.destination);
    try {
      for (const b of TG.weather.rain) { const s = AC.createBufferSource(), g = AC.createGain(), skip = .3; s.buffer = await unpack(b); s.loop = true; s.loopStart = skip; s.loopEnd = skip + TG.weather.loop; g.gain.value = 0; s.connect(g).connect(sky); s.start(0, skip + Math.random() * TG.weather.loop); rain.push(g.gain); }
      await nextRoll();
    } catch (e) { console.warn('No rain sounds', e); }
  }
  /* one roll of thunder is kept ready, never the same one twice running */
  async function nextRoll() { roll = null; const all = TG.weather.thunder; let i = last; while (i === last) i = Math.floor(Math.random() * all.length); last = i; roll = await unpack(all[i]); }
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
      if (!AC || !effects || !roll) return; const s = AC.createBufferSource(), fl = AC.createBiquadFilter(), g = AC.createGain(), pan = AC.createStereoPanner ? AC.createStereoPanner() : AC.createGain();
      s.buffer = roll; s.playbackRate.value = .84 + near * .1 + Math.random() * .1; fl.type = 'lowpass'; fl.Q.value = .4; fl.frequency.value = 240 + near * 760; g.gain.value = .6 + .55 * near; if (pan.pan) pan.pan.value = Math.random() * .7 - .35;
      s.connect(fl).connect(g).connect(pan).connect(sky); s.start(); nextRoll().catch(() => {});
    },
    weather,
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
      /* rain: 0 dry, .3 a few drops, .62 steady, 1 pouring. One recording melts into the next, and the whole lot slowly comes and goes like real weather. */
      if (sky) { const w = s.rain || 0, a = Math.max(0, Math.min(1, (w - .3) / .32)), b = Math.max(0, Math.min(1, (w - .62) / .38)), v = w * 1.5 * (1 + .13 * Math.sin(t * .21) + .09 * Math.sin(t * .53)); sky.gain.setTargetAtTime(on, t, .4); [1 - a, a - b, b].forEach((k, i) => rain[i] && rain[i].setTargetAtTime(v * Math.sqrt(Math.max(0, k)), t, .5)); }
      const a = decks[live]; if (current && a && a.goal && a.el.duration && a.el.currentTime > a.el.duration - MELT) meltTo(next(current));
      for (const d of decks) { const step = dt / MELT * LOUD * 1.6; d.v = d.v < d.goal ? Math.min(d.goal, d.v + step) : Math.max(d.goal, d.v - step); if (d.gain) d.gain.gain.value = d.v; else d.el.volume = d.v; if (!d.v && !d.goal && !d.el.paused) d.el.pause(); }
    },
    sleep(h) { if (!AC) return; if (h) { AC.suspend(); decks.forEach(d => { d.was = !d.el.paused; d.el.pause(); }); } else { AC.resume(); decks.forEach(d => d.was && d.el.play().catch(() => {})); } },
  };
  TG.sound = api;
})();
