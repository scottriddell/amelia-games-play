/* Amelia's Pop-Up Book: soft paper sounds made in code (no files, works offline).
   Every sound is quiet and short, because someone is reading aloud. PopUpSound.play('name') does nothing while
   sound is off. */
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
    const t = ac.currentTime + (o.at || 0), dur = o.dur || 0.25;
    const osc = ac.createOscillator(), g = ac.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (o.slide) osc.frequency.exponentialRampToValueAtTime(o.slide, t + dur * 0.7);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(o.vol, t + (o.attack || 0.012));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g); g.connect(master);
    osc.start(t); osc.stop(t + dur + 0.05);
  }
  // Filtered noise: paper and card.
  function hiss(o) {
    const t = ac.currentTime + (o.at || 0), dur = o.dur || 0.3;
    const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    src.buffer = noise();
    src.loop = true;
    f.type = o.filter || 'bandpass';
    f.frequency.setValueAtTime(o.freq || 1000, t);
    if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + dur);
    f.Q.value = o.q == null ? 1 : o.q;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(o.vol, t + (o.attack || 0.02));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t, Math.random()); src.stop(t + dur + 0.05);
  }
  const bell = (f, at, vol, dur) => { tone(f, { at, vol, dur, attack: 0.004 }); tone(f * 2.01, { at, vol: vol * 0.3, dur: dur * 0.6, attack: 0.004 }); };

  const SFX = {
    tap: () => tone(740, { dur: 0.1, vol: 0.028 }),
    // A piece of card springing up.
    pop: () => { hiss({ dur: 0.09, freq: 2600, to: 1500, q: 0.8, vol: 0.05, attack: 0.004 }); tone(300, { dur: 0.16, vol: 0.05, slide: 620 }); },
    // Several at once, as a page opens.
    rise: () => { for (let i = 0; i < 4; i++) hiss({ at: i * 0.07, dur: 0.08, freq: 2100 + i * 260, to: 1400, q: 0.8, vol: 0.026, attack: 0.004 }); tone(262, { at: 0.03, dur: 0.3, vol: 0.03, slide: 523 }); },
    lift: () => hiss({ dur: 0.28, freq: 900, to: 2400, q: 0.7, vol: 0.035, attack: 0.05 }),
    turn: () => { hiss({ dur: 0.75, freq: 700, to: 2600, q: 0.6, vol: 0.045, attack: 0.18 }); hiss({ at: 0.86, dur: 0.12, filter: 'lowpass', freq: 420, q: 0.5, vol: 0.09, attack: 0.006 }); },
    fold: () => { hiss({ dur: 0.16, freq: 1700, to: 800, q: 0.8, vol: 0.04 }); tone(420, { dur: 0.13, vol: 0.022, slide: 230 }); },
    size: () => tone(520, { dur: 0.12, vol: 0.035, slide: 700 }),
    snip: () => { for (let i = 0; i < 3; i++) hiss({ at: i * 0.12, dur: 0.05, freq: 4800, q: 2, vol: 0.035, attack: 0.003 }); },
    end: () => { [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => bell(f, i * 0.13, 0.028, 1.3)); },
  };
  // Every picture has its own little note when it is tapped.
  function hello(base) {
    const b = base || 520;
    tone(b, { dur: 0.15, vol: 0.036, type: 'triangle', slide: b * 1.35 });
    tone(b * 1.25, { at: 0.14, dur: 0.2, vol: 0.03, type: 'triangle', slide: b * 1.1 });
  }
  function play(name, arg) {
    if (!on || !ctx()) return;
    try { if (name === 'hello') hello(arg); else if (SFX[name]) SFX[name](arg); } catch (e) {}
  }
  function setOn(v) {
    on = !!v;
    if (master) try { master.gain.setTargetAtTime(on ? 0.9 : 0.0001, ac.currentTime, 0.05); } catch (e) {}
  }
  // Wake the audio on the first touch (iPad Safari only allows sound after a tap).
  function unlock() { if (on) ctx(); }
  if (root.document) for (const type of ['touchend', 'pointerup', 'click']) root.document.addEventListener(type, unlock, true);
  root.PopUpSound = { play, setOn, isOn: () => on, names: Object.keys(SFX).concat('hello') };
})(typeof window === 'undefined' ? globalThis : window);
