/* Wind-down mode: the light, waves and music slowly settle, then the screen dims.
   No DOM or Three.js in here, so Node can test the whole curve cleanly. */
(function (root) {
  'use strict';

  const DEFAULT_SECONDS = 600; // 10 minutes
  const MAX_DIM = 0.84;        // sleepy nightlight glow, never dead-black
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const smoothstep = (e0, e1, x) => {
    const t = clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  };

  class WindDown {
    constructor(duration = DEFAULT_SECONDS) {
      this.duration = Math.max(10, Number(duration) || DEFAULT_SECONDS);
      this.active = false;
      this.elapsed = 0;
      this.startSky = 'day';
      this.place = 'palace';
    }

    start(currentSky = 'day', place = 'palace', duration) {
      if (duration != null) this.duration = Math.max(10, Number(duration) || DEFAULT_SECONDS);
      this.active = true;
      this.elapsed = 0;
      this.startSky = currentSky || 'day';
      this.place = place || 'palace';
      return this.snapshot();
    }

    stop() {
      this.active = false;
      this.elapsed = 0;
      return this.snapshot();
    }

    toggle(currentSky = 'day', place = 'palace', duration) {
      return this.active ? this.stop() : this.start(currentSky, place, duration);
    }

    step(dt) {
      const safeDt = clamp(Number(dt) || 0, 0, 0.5);
      if (this.active) {
        this.elapsed = Math.min(this.duration, this.elapsed + safeDt);
      }
      return this.snapshot();
    }

    snapshot() {
      if (!this.active) {
        return {
          active: false,
          progress: 0,
          calm: 0,
          volume: 1,
          dim: 0,
          sky: null,
          quietStorm: false,
          done: false,
        };
      }

      const p = clamp(this.elapsed / this.duration, 0, 1);

      // Light settles smoothly towards dusk then night (cave stays dark).
      let sky = null;
      if (this.place !== 'cave') {
        if (this.startSky === 'day') {
          sky = p >= 0.38 ? 'night' : p >= 0.14 ? 'dusk' : 'day';
        } else if (this.startSky === 'dusk') {
          sky = p >= 0.22 ? 'night' : 'dusk';
        } else {
          sky = 'night';
        }
      }

      // Waves, koi and friend gradually settle over the first 85% of the session.
      const calm = smoothstep(0, 0.85, p);

      // Music and nature sounds gently cosine-fade over the second half (50% -> 96%).
      const fadeT = clamp((p - 0.5) / 0.46, 0, 1);
      const volume = 0.5 * (1 + Math.cos(Math.PI * fadeT));

      // Screen dims softly in the final third (62% -> 100%) to a warm sleepy nightlight glow.
      const dim = smoothstep(0.62, 1, p) * MAX_DIM;

      return {
        active: true,
        progress: p,
        calm,
        volume,
        dim,
        sky,
        quietStorm: p >= 0.42,
        done: p >= 1,
      };
    }
  }

  const api = { WindDown, DEFAULT_SECONDS, MAX_DIM };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.TG = Object.assign(root.TG || {}, api);
})(typeof window === 'undefined' ? globalThis : window);
