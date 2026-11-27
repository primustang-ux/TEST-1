/* ---------- audio: quirky sound effects + a synthesized background song (host screen only; no audio files needed) ---------- */
const AUDIO = (() => {
  let ctx = null, sfxG = null, musG = null, noiseBuf = null;
  const st = { sfx: true, music: true };
  const get = () => {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      sfxG = ctx.createGain(); sfxG.gain.value = 0.9; sfxG.connect(ctx.destination);
      musG = ctx.createGain(); musG.gain.value = 0.5; musG.connect(ctx.destination);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  };
  return { st, get, out: (k) => { get(); return k === 'music' ? musG : sfxG; }, noise: () => { get(); return noiseBuf; } };
})();

// one oscillator note with a pitch glide and a snappy envelope
const voice = (dest, type, f1, f2, t, dur, vol, atk = 0.005) => {
  const c = AUDIO.get(), o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(f1, t);
  if (f2 && f2 !== f1) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + atk);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.03);
};
// filtered noise burst (drums, whooshes). f1->f2 sweeps a band-pass; otherwise hp/lp.
const noiseHit = (dest, t, dur, vol, hp, lp, f2) => {
  const c = AUDIO.get(), s = c.createBufferSource(), g = c.createGain();
  s.buffer = AUDIO.noise();
  let node = s;
  if (f2) {
    const b = c.createBiquadFilter(); b.type = 'bandpass'; b.Q.value = 1.2;
    b.frequency.setValueAtTime(hp, t); b.frequency.exponentialRampToValueAtTime(f2, t + dur);
    node.connect(b); node = b;
  } else {
    const h = c.createBiquadFilter(); h.type = 'highpass'; h.frequency.value = hp;
    const l = c.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = lp;
    node.connect(h); h.connect(l); node = l;
  }
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  node.connect(g); g.connect(dest);
  s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.03);
};
const kick = (d, t, v) => voice(d, 'sine', 150, 45, t, 0.15, v);
const snare = (d, t, v) => { noiseHit(d, t, 0.13, v, 1400, 9000); voice(d, 'triangle', 200, 120, t, 0.08, v * 0.6); };
const hat = (d, t, v) => noiseHit(d, t, 0.04, v, 7000, 16000);
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

const SFX = (() => {
  const go = (fn, when = 0) => {
    if (!AUDIO.st.sfx) return;
    try { const c = AUDIO.get(); fn(c.currentTime + when, AUDIO.out('sfx')); } catch (e) {}
  };
  return {
    pop() { go((t, d) => { voice(d, 'triangle', 520, 520, t, 0.12, 0.14); voice(d, 'triangle', 780, 780, t + 0.06, 0.12, 0.12); }); },
    boing() { go((t, d) => { voice(d, 'sine', 160, 560, t, 0.16, 0.3); voice(d, 'sine', 560, 150, t + 0.16, 0.4, 0.28); voice(d, 'triangle', 320, 1100, t, 0.16, 0.08); }); },
    tick() { go((t, d) => voice(d, 'square', 1000, 1000, t, 0.05, 0.05)); },
    whoosh() { go((t, d) => noiseHit(d, t, 0.45, 0.6, 300, 0, 5000)); },
    slideUp() { go((t, d) => { voice(d, 'sine', 300, 1700, t, 0.45, 0.16); voice(d, 'sine', 600, 3400, t, 0.45, 0.04); }); },
    oops() { go((t, d) => { voice(d, 'sine', 1500, 260, t, 0.55, 0.16); voice(d, 'triangle', 750, 130, t, 0.55, 0.08); }); },
    bonk() { go((t, d) => { voice(d, 'sine', 320, 70, t, 0.16, 0.4); noiseHit(d, t, 0.05, 0.12, 800, 4000); }); },
    honk() { go((t, d) => { voice(d, 'square', 207, 207, t, 0.28, 0.1); voice(d, 'square', 220, 220, t, 0.28, 0.1); voice(d, 'sawtooth', 110, 110, t, 0.28, 0.08); }); },
    drum() { go((t, d) => { for (let i = 0; i < 18; i++) noiseHit(d, t + i * 0.075, 0.07, 0.04 + i * 0.012, 400, 4000); kick(d, t + 1.4, 0.7); }); },
    ding() { go((t, d) => [784, 988, 1175, 1568].forEach((f, i) => { voice(d, 'triangle', f, f, t + i * 0.08, 0.6, 0.14); voice(d, 'sine', f * 2, f * 2, t + i * 0.08, 0.4, 0.04); })); },
    buzz() { go((t, d) => { voice(d, 'sawtooth', 110, 90, t, 0.7, 0.16); voice(d, 'square', 116, 96, t, 0.7, 0.08); }); },
    sad() { go((t, d) => { [311, 293, 277].forEach((f, i) => voice(d, 'sawtooth', f, f * 0.98, t + i * 0.3, 0.28, 0.08));
      voice(d, 'sawtooth', 261, 233, t + 0.9, 1.0, 0.09); voice(d, 'sawtooth', 264, 230, t + 0.9, 1.0, 0.06); }); },
    fanfare() { go((t, d) => [523, 659, 784, 659, 784, 1047].forEach((f, i) => { voice(d, 'square', f, f, t + i * 0.14, 0.34, 0.08); voice(d, 'triangle', f / 2, f / 2, t + i * 0.14, 0.34, 0.12); })); },
    cheer() { go((t, d) => { noiseHit(d, t, 1.2, 0.5, 700, 0, 3200); noiseHit(d, t + 0.1, 1.0, 0.3, 1500, 0, 2500); }); },
  };
})();

const MUSIC = (() => {
  const M = {
    // bouncy cartoon oom-pah (lobby, scoreboards, finale)
    party: {
      bpm: 128, roots: [48, 45, 41, 43], chords: [[60, 64, 67], [57, 60, 64], [57, 60, 65], [59, 62, 67]],
      lead: { 0:76,2:79,4:76,6:72,8:74,10:76,12:74, 16:72,18:76,20:81,22:79,24:76,26:72,28:74, 32:81,34:84,36:81,38:77,40:79,42:81,44:79,46:77, 48:74,50:79,52:83,54:81,56:79,58:78,60:79 },
      play(d, t, s, sd) {
        const bar = s >> 4, i = s & 15, r = this.roots[bar];
        if (i === 0 || i === 8) voice(d, 'triangle', mtof(r), 0, t, sd * 3, 0.5);
        if (i === 4 || i === 12) voice(d, 'triangle', mtof(r + 7), 0, t, sd * 3, 0.42);
        if (i === 14) voice(d, 'triangle', mtof(r + 12), 0, t, sd * 1.5, 0.3);
        if (i % 4 === 2) this.chords[bar].forEach((n) => voice(d, 'square', mtof(n), 0, t, sd * 1.4, 0.035));
        const n = this.lead[s];
        if (n) { voice(d, 'square', mtof(n), 0, t, sd * 1.8, 0.07); voice(d, 'sine', mtof(n + 12), 0, t, sd * 1.2, 0.04); }
        if (i === 0 || i === 8 || (i === 10 && bar % 2)) kick(d, t, 0.5);
        if (i === 4 || i === 12) snare(d, t, 0.2);
        if (bar === 3 && i >= 13) snare(d, t, 0.1);
        if (i % 2 === 0) hat(d, t, i % 4 === 2 ? 0.07 : 0.035);
      },
    },
    // sneaky pizzicato (while players write their lies)
    think: {
      bpm: 104, roots: [48, 48, 44, 43],
      lead: { 0:72,3:75,6:79,8:75,10:74,12:72, 16:72,19:75,22:79,24:80,26:79,28:75,30:74, 32:80,35:84,38:80,40:77,42:75,44:72,46:75, 48:74,51:77,54:79,56:83,58:79,60:74,62:71 },
      play(d, t, s, sd) {
        const bar = s >> 4, i = s & 15, r = this.roots[bar];
        if ([0, 3, 6, 8, 11, 14].includes(i)) voice(d, 'triangle', mtof(r + (i === 8 ? 12 : 0)), 0, t, sd * 1.4, 0.45);
        const n = this.lead[s];
        if (n) { voice(d, 'triangle', mtof(n), 0, t, sd * 1.3, 0.24); voice(d, 'sine', mtof(n + 12), 0, t, sd * 0.6, 0.05); }
        if (i % 4 === 2) voice(d, 'square', 1500, 0, t, 0.03, 0.035);
        if (i === 4 || i === 12) voice(d, 'square', 900, 0, t, 0.02, 0.04);
        if (i === 0 || i === 10) kick(d, t, 0.32);
      },
    },
    // driving game-show tension (while voting)
    vote: {
      bpm: 140, roots: [50, 46, 48, 45], iv: [[0, 3, 7], [0, 4, 7], [0, 4, 7], [0, 4, 7]],
      play(d, t, s, sd) {
        const bar = s >> 4, i = s & 15, r = this.roots[bar], iv = this.iv[bar];
        if (i % 2 === 0) voice(d, 'square', mtof(r + (i % 4 === 2 ? 12 : 0)), 0, t, sd * 1.6, 0.15);
        voice(d, 'square', mtof(r + 24 + iv[[0, 1, 2, 1][i % 4]]), 0, t, sd * 0.9, 0.035);
        if (i % 4 === 0) kick(d, t, 0.5);
        if (i === 4 || i === 12) snare(d, t, 0.22);
        if (i % 4 === 2) hat(d, t, 0.07); else if (i % 2 === 0) hat(d, t, 0.03);
        if (bar === 3 && i >= 12) snare(d, t, 0.12);
      },
    },
  };
  let cfg = null, timer = null, next = 0, step = 0, name = 'off';
  const pump = () => {
    if (!cfg || !AUDIO.st.music) return;
    try {
      const c = AUDIO.get(), sd = 60 / cfg.bpm / 4;
      if (next < c.currentTime) next = c.currentTime + 0.05;
      while (next < c.currentTime + 0.2) { cfg.play(AUDIO.out('music'), next, step % 64, sd); next += sd; step++; }
    } catch (e) {}
  };
  return {
    get name() { return name; },
    set(n) {
      if (n === name) return;
      name = n; step = 0;
      if (n === 'off') { cfg = null; return; }
      cfg = M[n];
      try { next = AUDIO.get().currentTime + 0.05; } catch (e) {}
      if (!timer) timer = setInterval(pump, 50);
    },
  };
})();

