/* Amelia's Christmas: soft sounds made in code (no files, works offline).
   Every sound is quiet and short. window.ChristmasSound.play('name') does nothing while sound is off.
   The two tunes are traditional carols, played once like a music box. */
(function (root) {
  'use strict';
  let ac = null, master = null, noiseBuf = null, on = true;

  function ctx() {
    try {
      if (!ac) {
        const Ctor = root.AudioContext || root.webkitAudioContext;
        if (!Ctor) return null;
        ac = new Ctor();
        master = ac.createGain();
        master.gain.value = 0.9;
        master.connect(ac.destination);
      }
      // iPad Safari can leave the context 'suspended' or 'interrupted' until a tap.
      if (ac.state !== 'running' && ac.resume) ac.resume().catch(() => {});
    } catch (e) { ac = null; }
    return ac;
  }
  function noise() {
    if (noiseBuf) return noiseBuf;
    const len = Math.floor(ac.sampleRate * 2), b = ac.createBuffer(1, len, ac.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return (noiseBuf = b);
  }
  // One note. slide: glide to this frequency.
  function tone(freq, o) {
    o = o || {};
    const t = ac.currentTime + (o.at || 0), dur = o.dur || 0.25, vol = o.vol == null ? 0.05 : o.vol;
    const osc = ac.createOscillator(), g = ac.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (o.slide) osc.frequency.exponentialRampToValueAtTime(o.slide, t + dur * (o.slideAt || 0.9));
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + (o.attack || 0.012));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g); g.connect(master);
    osc.start(t); osc.stop(t + dur + 0.05);
  }
  // Filtered noise: paper, snow, swishes.
  function hiss(o) {
    o = o || {};
    const t = ac.currentTime + (o.at || 0), dur = o.dur || 0.3, vol = o.vol == null ? 0.05 : o.vol;
    const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    src.buffer = noise();
    src.loop = true;
    f.type = o.filter || 'bandpass';
    f.frequency.setValueAtTime(o.freq || 1000, t);
    if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + dur);
    f.Q.value = o.q == null ? 1 : o.q;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + (o.attack || 0.02));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t, Math.random()); src.stop(t + dur + 0.05);
  }
  function bell(freq, at, vol, dur) {
    tone(freq, { at, vol, dur: dur || 1.4, attack: 0.004 });
    tone(freq * 2.01, { at, vol: vol * 0.35, dur: (dur || 1.4) * 0.6, attack: 0.004 });
    tone(freq * 3.02, { at, vol: vol * 0.12, dur: (dur || 1.4) * 0.35, attack: 0.004 });
  }
  const arp = (notes, gap, o) => notes.forEach((f, i) => tone(f, Object.assign({ at: i * gap }, o)));
  // One shake of a string of sleigh bells.
  function shake(at, vol) {
    for (const f of [3520, 4186, 4978]) tone(f * (0.98 + Math.random() * 0.04), { at, dur: 0.16, vol: vol * 0.3, attack: 0.003 });
    hiss({ at, dur: 0.09, freq: 7800, q: 2.5, vol, attack: 0.004 });
  }
  // A music box line: [note, beats] pairs.
  const N = { G4: 392, A4: 440, B4: 493.88, C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99 };
  function tune(line, beat, vol) {
    let at = 0;
    for (const [n, b] of line) { bell(N[n] * 2, at, vol, 0.5 + b * beat); at += b * beat; }
  }
  const DECK = [['G5', 1.5], ['F5', 0.5], ['E5', 1], ['D5', 1], ['C5', 1], ['D5', 1], ['E5', 1], ['C5', 1],
    ['D5', 0.5], ['E5', 0.5], ['F5', 0.5], ['D5', 0.5], ['E5', 1.5], ['D5', 0.5], ['C5', 1], ['B4', 1], ['C5', 2]];
  const JINGLE = [['E5', 1], ['E5', 1], ['E5', 2], ['E5', 1], ['E5', 1], ['E5', 2], ['E5', 1], ['G5', 1], ['C5', 1.5], ['D5', 0.5], ['E5', 3]];

  const SFX = {
    tap: () => tone(740, { dur: 0.1, vol: 0.03 }),
    pick: () => tone(587, { dur: 0.16, vol: 0.045, slide: 880 }),
    pop: () => tone(420, { dur: 0.14, vol: 0.06, slide: 900, slideAt: 0.5 }),
    hang: () => { bell(1046.5 + Math.random() * 500, 0, 0.03, 0.7); tone(330, { dur: 0.1, vol: 0.035, slide: 520, slideAt: 0.4 }); },
    remove: () => { hiss({ dur: 0.25, freq: 1800, to: 600, vol: 0.03 }); tone(520, { dur: 0.14, vol: 0.025, slide: 260 }); },
    lights: () => { arp([783.99, 987.77, 1174.66, 1567.98], 0.09, { dur: 0.7, vol: 0.03 }); bell(2093, 0.4, 0.02, 1.4); },
    tinsel: () => { for (let i = 0; i < 8; i++) hiss({ at: i * 0.05, dur: 0.06, freq: 5600 + Math.random() * 2200, q: 5, vol: 0.022 }); },
    topper: () => { arp([1046.5, 1318.5, 1568, 2093], 0.08, { dur: 0.6, vol: 0.032 }); bell(1568, 0.36, 0.03, 1.8); },
    plop: () => tone(240, { dur: 0.22, vol: 0.07, slide: 110 }),
    paper: () => hiss({ dur: 0.16, freq: 2600 + Math.random() * 1200, to: 1700, q: 0.8, vol: 0.035 }),
    wrapped: () => arp([659.25, 783.99, 1046.5], 0.09, { dur: 0.4, vol: 0.04 }),
    bow: () => { hiss({ dur: 0.2, freq: 1200, to: 3000, q: 1, vol: 0.03 }); tone(523.25, { at: 0.12, dur: 0.2, vol: 0.045, slide: 1046 }); },
    land: () => { tone(170, { dur: 0.2, vol: 0.07, slide: 90 }); bell(1318.5, 0.08, 0.025, 0.8); },
    bells: () => { for (let i = 0; i < 6; i++) shake(i * 0.19, i % 2 ? 0.014 : 0.024); },
    whoosh: () => hiss({ dur: 0.7, freq: 400, to: 1900, q: 0.8, vol: 0.04, attack: 0.1 }),
    drop: () => tone(1046.5, { dur: 0.7, vol: 0.035, slide: 330, slideAt: 1 }),
    chimney: () => { hiss({ dur: 0.4, filter: 'lowpass', freq: 700, to: 260, q: 0.5, vol: 0.06 }); arp([1318.5, 1568, 2093], 0.07, { at: 0.12, dur: 0.5, vol: 0.025 }); },
    rattle: () => { for (let i = 0; i < 4; i++) { tone(210 + Math.random() * 60, { at: i * 0.07, dur: 0.07, vol: 0.045 }); hiss({ at: i * 0.07, dur: 0.05, freq: 1500, vol: 0.02 }); } },
    open: () => { hiss({ dur: 0.3, freq: 900, to: 3200, q: 0.7, vol: 0.05 }); tone(392, { dur: 0.25, vol: 0.05, slide: 1046 }); },
    tada: () => { arp([523.25, 659.25, 783.99, 1046.5], 0.08, { dur: 0.6, vol: 0.045, type: 'triangle' }); arp([1568, 2093], 0.1, { at: 0.34, dur: 0.6, vol: 0.02 }); },
    twinkle: () => arp([1567.98, 2093, 2637, 3136], 0.06, { dur: 0.4, vol: 0.022 }),
    deck: () => tune(DECK, 0.3, 0.032),
    jingle: () => { tune(JINGLE, 0.24, 0.032); for (let i = 0; i < 16; i++) shake(i * 0.24, i % 2 ? 0.006 : 0.011); },
  };
  // Each friend says hello and thank you on their own note.
  function hello(base) {
    const b = base || 660;
    tone(b, { dur: 0.16, vol: 0.04, type: 'triangle', slide: b * 1.5 });
    tone(b * 1.33, { at: 0.16, dur: 0.22, vol: 0.035, type: 'triangle', slide: b * 1.12 });
  }
  function yay(base) {
    const b = base || 660;
    arp([b, b * 1.26, b * 1.5, b * 2], 0.09, { dur: 0.32, vol: 0.04, type: 'triangle' });
  }
  function play(name, arg) {
    if (!on || !ctx()) return;
    try {
      if (name === 'hello') hello(arg);
      else if (name === 'yay') yay(arg);
      else if (SFX[name]) SFX[name](arg);
    } catch (e) {}
  }
  // Fades out anything still sounding (a tune, say) when the sound goes off or the screen changes.
  function hush() {
    if (!ac || !master) return;
    try {
      const old = master, t = ac.currentTime;
      old.gain.setValueAtTime(old.gain.value, t);
      old.gain.linearRampToValueAtTime(0.0001, t + 0.25);
      setTimeout(() => { try { old.disconnect(); } catch (e) {} }, 400);
      master = ac.createGain();
      master.gain.value = 0.9;
      master.connect(ac.destination);
    } catch (e) {}
  }
  function setOn(v) {
    on = !!v;
    if (!on) hush();
  }
  // Wake the audio on the first touch (iPad Safari only allows sound after a tap).
  function unlock() { if (on) ctx(); }
  if (root.document) {
    root.document.addEventListener('touchend', unlock, true);
    root.document.addEventListener('pointerup', unlock, true);
    root.document.addEventListener('click', unlock, true);
  }
  root.ChristmasSound = { play, setOn, hush, isOn: () => on, names: Object.keys(SFX).concat(['hello', 'yay']) };
})(typeof window !== 'undefined' ? window : this);
