/* Songs that melt into each other, real recordings of sea, sand, water, birds and weather, and little toy sounds made on the spot. */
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
  /* What each place sounds like. sea: how near the waves are. air: how loud each recording is by [day, dusk, night]. calls: a bush warbler sings now and then.
     echo: notes and drops ring on. song: the one to begin with there. */
  const PLACES = {
    palace: { sea: 1, air: {} },
    cove: { sea: 1, air: { bellbirds: [.2, .13, 0], crickets: [0, .03, .08] } },
    garden: { sea: .5, air: { jar: [.2, .18, .15], brook: [.16, .14, .11], crickets: [0, .03, .07] }, calls: true },
    pond: { sea: .3, air: { lake: [.26, .18, 0], frogs: [0, .1, .24], crickets: [0, .03, .06] } },
    koi: { sea: 0, air: {} },
    cave: { sea: 0, air: { cave: [.24, .24, .24] }, echo: true, song: 'singing-bowls' },
  };
  const TIMES = ['day', 'dusk', 'night'], LOUD = .75, MELT = 7, SKIP = .3, disk = location.protocol === 'file:', files = {}, air = {}, rain = [], clamp = k => Math.max(0, Math.min(1, k));
  let AC, out, echo, sky, sea, foam, sand, hum, waves, calls, thunders, asked = false, wet = false, place = PLACES.palace, callWait = 6, effects = true, masterFade = 1, decks = [], live = 0, mode = 'auto', when = 'day', current = null, onChange = () => {};

  function start() {
    /* After the iPad has been locked, only a touch may start the music again */
    if (AC) { if (AC.state !== 'running') AC.resume(); for (const d of decks) if (d.goal && d.el.paused) d.el.play().catch(() => {}); return; }
    const Ctx = window.AudioContext || window.webkitAudioContext; if (!Ctx) return; AC = new Ctx(); out = AC.createDynamicsCompressor(); out.connect(AC.destination);
    /* recordings have their own way out, so a wave or a roll of thunder never makes the music dip */
    const soft = AC.createDynamicsCompressor(); soft.threshold.value = -8; soft.knee.value = 8; soft.ratio.value = 10; soft.attack.value = .004; soft.release.value = .3; sky = AC.createGain(); sky.connect(soft).connect(AC.destination);
    sea = voice('lowpass', 900, .3, sky); foam = voice('highpass', 1500, .2, sky); sand = voice('bandpass', 2100, .6, sky); hum = voice('bandpass', 180, 1.2, out);
    /* a low hum for the whirlpool and a wave being gathered */
    const buf = AC.createBuffer(2, AC.sampleRate * 5, AC.sampleRate), s = AC.createBufferSource(); for (let c = 0; c < 2; c++) { const d = buf.getChannelData(c); let b = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; b = b * .97 + w * .03; d[i] = b * 5 + w * .12; } } s.buffer = buf; s.loop = true; s.connect(hum.to); s.start();
    /* Two players, both started by this first touch, because iPads only allow sound that a touch began */
    decks = [0, 1].map(() => { const el = new Audio(); el.preload = 'auto'; const d = { el, v: 0, goal: 0 }; if (!disk) { d.gain = AC.createGain(); d.gain.gain.value = 0; AC.createMediaElementSource(el).connect(d.gain).connect(out); } else el.volume = 0; return d; });
    if (mode !== 'off') { const first = pick(); load(decks[0], first); decks[0].goal = LOUD; current = first; live = 0; const spare = decks[1]; spare.song = next(first); spare.el.src = `music/${spare.song.id}.mp3`; spare.el.play().then(() => { if (!spare.goal) spare.el.pause(); }).catch(() => {}); onChange(); }
    beach(); settle(); if (asked) weather();
  }

  /* ---------- Recordings ---------- */
  /* They're big, so they live in files of their own: js/sea.js comes soon after the game opens, js/wild.js and js/weather.js only when somebody goes where they're heard. */
  const bring = name => files[name] ||= new Promise((yes, no) => { const s = document.createElement('script'); s.src = `js/${name}.js`; s.onload = yes; s.onerror = () => { files[name] = null; no(new Error(`js/${name}.js didn't load`)); }; document.head.append(s); });
  const unpack = b64 => { const s = atob(b64), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return new Promise((yes, no) => AC.decodeAudioData(a.buffer, yes, no)); };
  const fail = e => console.warn('Some sounds are missing', e);
  function voice(type, f, q, way) { const to = AC.createBiquadFilter(), g = AC.createGain(), pan = AC.createStereoPanner ? AC.createStereoPanner() : AC.createGain(); to.type = type; to.frequency.value = f; to.Q.value = q; g.gain.value = 0; to.connect(g).connect(pan).connect(way); return { to, f: to.frequency, g: g.gain, pan: pan.pan }; }
  /* round and round for ever, from a different spot each time. The first moment of the file is skipped, because mp3s begin with a little silence. */
  async function round(mp3, secs, to) { const s = AC.createBufferSource(); s.buffer = await unpack(mp3); s.loop = true; s.loopStart = SKIP; s.loopEnd = SKIP + secs; s.connect(to); s.start(0, SKIP + Math.random() * secs); return s; }
  /* A handful of recordings of the same thing. One is always kept ready, and never the same one twice running. */
  function handful(all) { let last = -1; const h = { ready: null, async next() { let i = last; while (i === last) i = Math.floor(Math.random() * all.length); last = i; h.ready = await unpack(all[i]); } }; h.next().catch(fail); return h; }
  function once(h, { loud, low = 20000, from = 0, side = 0, speed = 1 }) { const s = AC.createBufferSource(), v = voice('lowpass', low, .4, sky); s.buffer = h.ready; s.playbackRate.value = speed; v.g.value = loud; if (v.pan) v.pan.value = side; s.connect(v.to); s.start(0, from); h.next().catch(fail); }

  async function beach() {
    try { await bring('sea'); const { loops, shots } = TG.sea; waves = handful(shots.wave); for (const [k, v] of [['sea', sea], ['foam', foam], ['rake', sand]]) await round(loops[k].mp3, loops[k].secs, v.to); } catch (e) { fail(e); }
  }
  /* Start what this place needs, and let go of what it doesn't: unpacked sound takes a lot of a tablet's memory. */
  async function settle() {
    if (!AC) return; const at = place;
    for (const k in air) if (!at.air[k]) { const a = air[k]; delete air[k]; a.gone = true; a.g.cancelScheduledValues(AC.currentTime); a.g.setTargetAtTime(0, AC.currentTime, .4); setTimeout(() => a.s && a.s.stop(), 2500); }
    try {
      if (Object.keys(at.air).length) await bring('wild'); if (at.calls) calls ||= handful(TG.wild.shots.call);
      for (const k in at.air) { if (place !== at) return; if (air[k]) continue; const g = AC.createGain(), a = air[k] = { g: g.gain }, l = TG.wild.loops[k]; g.gain.value = 0; g.connect(sky); a.s = await round(l.mp3, l.secs, g); if (a.gone) a.s.stop(); }
    } catch (e) { fail(e); }
  }
  async function weather() {
    asked = true; try { await bring('weather'); } catch (e) { return fail(e); }
    if (!AC || wet) return; wet = true; const w = TG.weather; thunders = handful(w.thunder);
    try { for (const b of w.rain) { const g = AC.createGain(); g.gain.value = 0; g.connect(sky); await round(b, w.loop, g); rain.push(g.gain); } } catch (e) { fail(e); }
  }
  /* Somebody has arrived somewhere */
  function scene(name) { place = PLACES[name] || PLACES.palace; callWait = 6; settle(); if (name === 'koi') weather(); else if (Object.keys(place.air).length) bring('wild').catch(fail); setTimeout(() => bring('sea').catch(fail), 1500); }

  /* ---------- Songs ---------- */
  const load = (d, s) => { d.song = s; d.el.src = `music/${s.id}.mp3`; d.el.play().catch(() => {}); };
  const pool = () => SONGS.filter(s => s.when === when), pick = () => mode === 'auto' ? pool().find(s => s.id === place.song) || pool()[0] : SONGS.find(s => s.id === mode) || SONGS[0];
  const next = s => { if (mode !== 'auto') return s; const p = pool(), i = p.indexOf(s); return p[(i + 1) % p.length]; };
  function meltTo(song) { const a = decks[live], b = decks[1 - live]; if (!b) return; a.goal = 0; live = 1 - live; if (b.song === song && b.el.src) { b.el.currentTime = 0; b.el.play().catch(() => {}); } else load(b, song); b.goal = LOUD; current = song; onChange(); }
  function choose(m) { mode = m; if (!AC) { start(); return onChange(); } if (m === 'off') { decks.forEach(d => d.goal = 0); current = null; return onChange(); } const s = pick(); if (s !== current) meltTo(s); onChange(); }
  function light(w) { when = w; if (AC && mode === 'auto' && current && current.when !== w) meltTo(pick()); }

  /* The cave's echo: a long tail of fading noise that grows softer and duller, the way stone does it */
  function hall() {
    if (echo) return echo; const n = Math.round(AC.sampleRate * 3), b = AC.createBuffer(2, n, AC.sampleRate), wet = AC.createGain(); echo = AC.createConvolver(); wet.gain.value = .8;
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let low = 0; for (let i = 0; i < n; i++) { const k = 1 - i / n; low += (Math.random() * 2 - 1 - low) * (.04 + .4 * k * k); d[i] = low * k ** 4; } } echo.buffer = b; echo.connect(wet).connect(out); return echo;
  }
  function tone(f, v, secs, parts = [[1, 1, 1], [2.76, .2, .4], [5.4, .06, .16]], to) {
    if (!AC || !effects || masterFade < .015) return; const t = AC.currentTime, amp = v * masterFade; for (const [m, a, d] of parts) { const o = AC.createOscillator(), g = AC.createGain(); o.frequency.setValueAtTime(f * m, t); if (to) o.frequency.exponentialRampToValueAtTime(to * m, t + secs * d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(amp * a, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + secs * d); o.connect(g).connect(out); if (place.echo) g.connect(hall()); o.start(t); o.stop(t + secs * d + .02); } }
  const SCALE = [392, 440, 523.25, 587.33, 659.25, 783.99];
  const api = {
    SONGS, PLACES, start, choose, light, scene, setFade(v) { masterFade = clamp(v); }, get fade() { return masterFade; }, get mode() { return mode; }, get current() { return current; }, get effects() { return effects; }, set effects(v) { effects = v; }, set onChange(f) { onChange = f; },
    /* little pearls ring high, big ones low */
    bell: (r = .46) => tone(SCALE[Math.max(0, Math.min(5, Math.round((.9 - r) * 8)))], .09, 3, [[1, 1, 1], [2, .25, .6], [3.01, .07, .3]]),
    purr: () => { tone(330, .045, .5, [[1, 1, 1], [1.5, .3, 1]], 392); setTimeout(() => tone(392, .04, .6, [[1, 1, 1], [1.5, .3, 1]], 440), 220); },
    plop: () => tone(300 + Math.random() * 90, .05, .14, [[1, 1, 1]], 150),
    /* a gathered wave let go: a soft thump, then a real wave, which breaks about when the drawn one reaches the top of the beach */
    splash(big) { if (!AC || !effects || masterFade < .015) return; tone(92, .16 * big, .5, [[1, 1, 1]], 42); if (waves && waves.ready) once(waves, { loud: .2 + .5 * big, low: 1400 + 7000 * big, from: .6, side: Math.random() * .5 - .25, speed: 1.06 - .14 * big }); },
    /* a fingertip in the koi pond: a round drop with a hint of a note, lower on the left and higher on the right */
    drop(k) { const f = SCALE[Math.max(0, Math.min(5, Math.round(k * 5)))]; tone(f * .72, .1, .2, [[1, 1, 1]], f * 1.25); tone(f, .028, 1.9, [[1, 1, 1], [2, .25, .5]]); },
    /* near: 0 far away to 1 close. Always a slow, round rumble and never a crack, because small children are listening. */
    thunder(near) { if (AC && effects && masterFade >= .015 && thunders && thunders.ready) once(thunders, { loud: .6 + .55 * near, low: 240 + near * 760, side: Math.random() * .7 - .35, speed: .84 + near * .1 + Math.random() * .1 }); },
    pop: () => tone(420 + Math.random() * 380, .05, .09, [[1, 1, 1]], 1100 + Math.random() * 500),
    note: (i, v = .08, secs = 2.4) => tone(SCALE[i % 6] * (i > 5 ? 2 : 1), v, secs),
    chord: () => [0, 2, 4, 6].forEach((n, i) => setTimeout(() => api.note(n, .06, 3.4), i * 110)),
    run: () => [0, 1, 2, 3, 4, 5, 6].forEach((n, i) => setTimeout(() => api.note(n, .045, 2.6), i * 120)),
    found: () => [2, 4, 7].forEach((n, i) => setTimeout(() => api.note(n, .07, 2.8), i * 140)),
    scuttle: () => [0, 1, 2, 3, 4].forEach(i => setTimeout(() => tone(900 + (i % 2) * 260, .03, .05, [[1, 1, 1]]), i * 75)),
    chirp: () => { tone(620, .06, .16, [[1, 1, 1], [2, .2, 1]], 960); setTimeout(() => tone(780, .06, .2, [[1, 1, 1], [2, .2, 1]], 1240), 130); },
    update(dt, s) {
      if (!AC) return; const t = AC.currentTime, now = TIMES.indexOf(when), close = place.sea * (when === 'night' ? .8 : 1); sky.gain.setTargetAtTime(effects ? masterFade : 0, t, .4);
      /* the sea swells louder and brighter as it comes in, and fizzes as it slides back */
      sea.g.setTargetAtTime(close * Math.min(1.3, .16 + s.push * .3 + s.fall * .12), t, .3); sea.f.setTargetAtTime(900 + Math.min(6000, s.push * 1100), t, .25);
      foam.g.setTargetAtTime(Math.min(.5, close * s.fall * .16 + s.stir * .03), t, .4);
      /* raking sounds like where, how fast and how wide: a big rake is lower and softer, one finger is higher */
      sand.g.setTargetAtTime(Math.min(.6, s.rake * .055), t, .07); sand.f.setTargetAtTime((1250 + Math.min(1500, s.rake * 130)) * s.grain, t, .09); if (sand.pan) sand.pan.setTargetAtTime(s.across * .6, t, .08);
      hum.g.setTargetAtTime(effects ? s.gather * .5 * masterFade : 0, t, .2); hum.f.setTargetAtTime(150 + s.gather * 260, t, .2);
      /* birds, frogs and water come and go a little, each in its own time */
      let i = 0; for (const k in air) { i++; if (place.air[k]) air[k].g.setTargetAtTime(place.air[k][now] * (1 + .22 * Math.sin(t * (.13 + .04 * i) + i * 2)), t, 1.5); }
      if (place.calls && when !== 'night' && effects && masterFade >= .1 && calls && calls.ready && (callWait -= dt) < 0) { const far = Math.random(); callWait = (when === 'day' ? 13 : 24) + Math.random() * 20; once(calls, { loud: .34 - .2 * far, low: 6500 - 3800 * far, side: Math.random() * 1.4 - .7 }); }
      /* rain: 0 dry, .3 a few drops, .62 steady, 1 pouring. One recording melts into the next, and the whole lot slowly comes and goes like real weather. */
      if (wet) { const w = s.rain || 0, a = clamp((w - .3) / .32), b = clamp((w - .62) / .38), v = w * 1.5 * (1 + .13 * Math.sin(t * .21) + .09 * Math.sin(t * .53)); [1 - a, a - b, b].forEach((k, i) => rain[i] && rain[i].setTargetAtTime(v * Math.sqrt(Math.max(0, k)), t, .5)); }
      const a = decks[live]; if (current && a && a.goal && masterFade > .02 && a.el.duration && a.el.currentTime > a.el.duration - MELT) meltTo(next(current));
      for (const d of decks) { const target = d.goal * masterFade, step = dt / MELT * LOUD * 1.6; if (target > .005 && d.el.paused && d.el.src) d.el.play().catch(() => {}); d.v = d.v < target ? Math.min(target, d.v + step) : Math.max(target, d.v - step); if (d.gain) d.gain.gain.value = d.v; else d.el.volume = d.v; if (!d.v && !target && !d.el.paused) d.el.pause(); }
    },
    sleep(h) { if (!AC) return; if (h) { AC.suspend(); decks.forEach(d => { d.was = !d.el.paused; d.el.pause(); }); } else { AC.resume(); decks.forEach(d => d.was && d.el.play().catch(() => {})); } },
  };
  TG.sound = api;
})();
