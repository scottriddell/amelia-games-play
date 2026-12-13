/* Amelia's Magical Bakery: soft sounds made in code (no files, works offline).
   Every sound is quiet and short. window.BakerySound.play('name') does nothing while sound is off. */
(function (root) {
  'use strict';
  let ac = null, master = null, noiseBuf = null, on = true, hum = null;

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
  // One note. slide: glide to this frequency. vib: wobble depth in Hz.
  function tone(freq, o) {
    o = o || {};
    const t = ac.currentTime + (o.at || 0), dur = o.dur || 0.25, vol = o.vol == null ? 0.05 : o.vol;
    const osc = ac.createOscillator(), g = ac.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (o.slide) osc.frequency.exponentialRampToValueAtTime(o.slide, t + dur * (o.slideAt || 0.9));
    if (o.vib) {
      const lfo = ac.createOscillator(), lg = ac.createGain();
      lfo.frequency.value = o.vibRate || 14; lg.gain.value = o.vib;
      lfo.connect(lg); lg.connect(osc.frequency); lfo.start(t); lfo.stop(t + dur + 0.05);
    }
    const a = o.attack || 0.012;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g); g.connect(master);
    osc.start(t); osc.stop(t + dur + 0.05);
  }
  // Filtered noise: flour puffs, pours, swishes, crunches.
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

  const SFX = {
    tap: () => tone(740, { dur: 0.1, vol: 0.03 }),
    pick: () => tone(587, { dur: 0.16, vol: 0.045, slide: 880 }),
    pop: () => { tone(420, { dur: 0.14, vol: 0.06, slide: 900, slideAt: 0.5 }); },
    place: () => { tone(330, { dur: 0.12, vol: 0.05, slide: 520, slideAt: 0.4 }); hiss({ dur: 0.06, freq: 2500, vol: 0.015 }); },
    remove: () => { hiss({ dur: 0.25, freq: 1800, to: 600, vol: 0.03 }); tone(520, { dur: 0.14, vol: 0.025, slide: 260 }); },
    flour: () => { hiss({ dur: 0.7, freq: 1400, to: 380, q: 0.6, vol: 0.07, attack: 0.03 }); tone(150, { dur: 0.25, vol: 0.05, slide: 90 }); },
    sugar: () => { for (let i = 0; i < 9; i++) hiss({ at: i * 0.045 + Math.random() * 0.02, dur: 0.05, freq: 5200 + Math.random() * 2400, q: 6, vol: 0.025 }); },
    egg: () => {
      hiss({ dur: 0.05, freq: 3200, q: 2, vol: 0.06 }); hiss({ at: 0.06, dur: 0.05, freq: 2600, q: 2, vol: 0.05 });
      tone(260, { at: 0.22, dur: 0.2, vol: 0.06, slide: 140 });
    },
    milk: () => {
      hiss({ dur: 0.9, freq: 1100, q: 1.4, vol: 0.035, attack: 0.08 });
      for (let i = 0; i < 4; i++) tone(320 + Math.random() * 180, { at: 0.12 + i * 0.17, dur: 0.12, vol: 0.035, slide: 620 });
    },
    flavour: () => { tone(392, { dur: 0.2, vol: 0.05, slide: 784 }); tone(523, { at: 0.12, dur: 0.25, vol: 0.04, slide: 1046 }); },
    magic: () => { arp([1046.5, 1318.5, 1568, 2093, 2637], 0.07, { dur: 0.55, vol: 0.03 }); bell(1568, 0.38, 0.03, 1.6); },
    swish: () => hiss({ dur: 0.22, freq: 700 + Math.random() * 500, to: 420, q: 0.8, vol: 0.035 }),
    smooth: () => { arp([659.25, 783.99, 1046.5], 0.09, { dur: 0.4, vol: 0.04 }); },
    pour: () => { hiss({ dur: 1.4, freq: 520, q: 1.2, vol: 0.04, attack: 0.15 }); for (let i = 0; i < 5; i++) tone(200 + Math.random() * 90, { at: 0.2 + i * 0.22, dur: 0.14, vol: 0.03, slide: 380 }); },
    plop: () => tone(240, { dur: 0.22, vol: 0.07, slide: 110 }),
    roll: () => hiss({ dur: 0.45, filter: 'lowpass', freq: 380, q: 0.5, vol: 0.09 }),
    cut: () => { tone(190, { dur: 0.16, vol: 0.07, slide: 120 }); hiss({ dur: 0.06, freq: 3000, q: 3, vol: 0.03 }); },
    knob: () => { for (let i = 0; i < 3; i++) hiss({ at: i * 0.09, dur: 0.03, freq: 2400, q: 4, vol: 0.05 }); },
    oven: () => { hiss({ dur: 0.8, freq: 300, to: 900, q: 0.7, vol: 0.05 }); startHum(); },
    rise: () => tone(330, { dur: 1.6, vol: 0.025, slide: 660, type: 'triangle' }),
    ding: () => { stopHum(); bell(1568, 0, 0.06, 1.8); bell(2093, 0.16, 0.035, 1.4); },
    squish: () => { hiss({ dur: 0.35, filter: 'lowpass', freq: 500, to: 1400, q: 2, vol: 0.06 }); tone(180, { dur: 0.3, vol: 0.04, slide: 420 }); },
    pipe: () => hiss({ dur: 0.12, filter: 'lowpass', freq: 600, q: 3, vol: 0.03 }),
    shake: () => { for (let i = 0; i < 10; i++) hiss({ at: i * 0.04 + Math.random() * 0.02, dur: 0.035, freq: 4200 + Math.random() * 2600, q: 5, vol: 0.03 }); },
    whoosh: () => hiss({ dur: 0.45, freq: 400, to: 1800, q: 0.9, vol: 0.04 }),
    door: () => { bell(1318.5, 0, 0.045, 1.2); bell(1046.5, 0.26, 0.045, 1.4); },
    munch: () => { for (let i = 0; i < 3; i++) { hiss({ at: i * 0.16, dur: 0.09, freq: 1700, q: 1.2, vol: 0.06 }); hiss({ at: i * 0.16 + 0.03, dur: 0.06, freq: 650, q: 1, vol: 0.05 }); } },
    blow: () => hiss({ dur: 0.7, filter: 'lowpass', freq: 1400, to: 300, q: 0.4, vol: 0.06, attack: 0.08 }),
    tada: () => { arp([523.25, 659.25, 783.99, 1046.5], 0.08, { dur: 0.6, vol: 0.045, type: 'triangle' }); arp([1568, 2093], 0.1, { at: 0.34, dur: 0.6, vol: 0.02 }); },
    sticker: () => { arp([880, 1174.66, 1567.98], 0.07, { dur: 0.35, vol: 0.035 }); },
    page: () => hiss({ dur: 0.3, freq: 2200, to: 900, q: 0.6, vol: 0.03 }),
    bubble: () => tone(500 + Math.random() * 400, { dur: 0.12, vol: 0.04, slide: 1400, slideAt: 0.6 }),
    giggle: () => { for (let i = 0; i < 4; i++) tone(880 - i * 40, { at: i * 0.13, dur: 0.11, vol: 0.035, vib: 40, vibRate: 22, type: 'triangle' }); },
    float: () => tone(392, { dur: 1.2, vol: 0.03, slide: 784, vib: 6, vibRate: 5 }),
    hop: () => tone(300, { dur: 0.16, vol: 0.05, slide: 700, slideAt: 0.5 }),
    hiccup: () => { tone(620, { dur: 0.1, vol: 0.04, slide: 980 }); hiss({ at: 0.05, dur: 0.3, freq: 900, to: 500, vol: 0.025 }); },
    twinkle: () => arp([1567.98, 2093, 2637, 3136], 0.06, { dur: 0.4, vol: 0.022 }),
    sleepy: () => tone(523.25, { dur: 1.1, vol: 0.03, slide: 349.23, type: 'triangle' }),
    rainbow: () => arp([523.25, 587.33, 659.25, 783.99, 880, 1046.5], 0.06, { dur: 0.45, vol: 0.03, type: 'triangle' }),
    bloom: () => arp([784, 988, 1175], 0.1, { dur: 0.5, vol: 0.03 }),
    shutter: () => { hiss({ dur: 0.08, freq: 3000, q: 0.8, vol: 0.06 }); tone(880, { at: 0.09, dur: 0.2, vol: 0.03 }); },
  };
  // Each customer has their own happy tune built on their voice note.
  function yum(base) {
    const b = base || 660;
    arp([b, b * 1.26, b * 1.5, b * 2], 0.09, { dur: 0.32, vol: 0.04, type: 'triangle' });
  }
  function hello(base) {
    const b = base || 660;
    tone(b, { dur: 0.16, vol: 0.04, type: 'triangle', slide: b * 1.5 });
    tone(b * 1.33, { at: 0.16, dur: 0.22, vol: 0.035, type: 'triangle', slide: b * 1.12 });
  }
  function startHum() {
    stopHum();
    try {
      const o = ac.createOscillator(), g = ac.createGain(), f = ac.createBiquadFilter();
      o.type = 'sawtooth'; o.frequency.value = 82;
      f.type = 'lowpass'; f.frequency.value = 220;
      g.gain.setValueAtTime(0.0001, ac.currentTime);
      g.gain.linearRampToValueAtTime(0.018, ac.currentTime + 0.6);
      o.connect(f); f.connect(g); g.connect(master); o.start();
      hum = { o, g };
    } catch (e) { hum = null; }
  }
  function stopHum() {
    if (!hum || !ac) return;
    const { o, g } = hum;
    hum = null;
    try {
      g.gain.cancelScheduledValues(ac.currentTime);
      g.gain.setValueAtTime(g.gain.value, ac.currentTime);
      g.gain.linearRampToValueAtTime(0.0001, ac.currentTime + 0.3);
      o.stop(ac.currentTime + 0.35);
    } catch (e) {}
  }
  function play(name, arg) {
    if (!on || !ctx()) return;
    try {
      if (name === 'yum') yum(arg);
      else if (name === 'hello') hello(arg);
      else if (SFX[name]) SFX[name](arg);
    } catch (e) {}
  }
  // The audio itself starts on the first tap (unlock below): browsers refuse it before then.
  function setOn(v) {
    on = !!v;
    if (!on) stopHum();
  }
  // Wake the audio on the first touch (iPad Safari only allows sound after a tap).
  function unlock() { if (on) ctx(); }
  if (root.document) {
    root.document.addEventListener('touchend', unlock, true);
    root.document.addEventListener('pointerup', unlock, true);
    root.document.addEventListener('click', unlock, true);
  }
  root.BakerySound = { play, setOn, isOn: () => on, stopHum, names: Object.keys(SFX).concat(['yum', 'hello']) };
})(typeof window !== 'undefined' ? window : this);
