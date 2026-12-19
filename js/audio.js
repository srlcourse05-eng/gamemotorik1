/* audio.js — semua suara dibuat lewat WebAudio (tanpa file mp3, bebas hak cipta).
   - 6 gaya lagu joget original yang berganti tiap lampu hijau
   - suara pemindai boneka saat lampu merah
   - efek tembakan saat pemain tereliminasi
   - suara boneka (speechSynthesis) */
const Sfx = (() => {
  'use strict';
  let ctx = null, master = null, muted = false, nbuf = null;
  let mus = null, scanTimer = 0, scanHum = null;
  const midi = m => 440 * Math.pow(2, (m - 69) / 12);

  function init() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.85;
      const comp = ctx.createDynamicsCompressor(); // mencegah suara pecah saat banyak instrumen
      master.connect(comp); comp.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
  }

  function noiseBuf() {
    if (!nbuf) {
      nbuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = nbuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    return nbuf;
  }

  // ---------- suara dasar ----------
  function vTone(dst, t, f, d, type, vol, slideTo, atk) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(f, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + d);
    const a = atk || 0.012;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g); g.connect(dst);
    o.start(t); o.stop(t + d + 0.05);
  }
  function vNoise(dst, t, d, vol, type, freq, q) {
    const s = ctx.createBufferSource(); s.buffer = noiseBuf();
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q || 1;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    s.connect(f); f.connect(g); g.connect(dst);
    s.start(t, Math.random() * 0.5); s.stop(t + d + 0.02);
  }
  function vKick(dst, t, v) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(165, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.13);
    g.gain.setValueAtTime(0.95 * (v || 1), t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
    o.connect(g); g.connect(dst); o.start(t); o.stop(t + 0.27);
  }
  const vHat = (d, t, v) => vNoise(d, t, 0.05, 0.16 * (v || 1), 'highpass', 7500);
  const vOHat = (d, t, v) => vNoise(d, t, 0.22, 0.14 * (v || 1), 'highpass', 6500);
  const vSnare = (d, t, v) => { vNoise(d, t, 0.15, 0.42 * (v || 1), 'bandpass', 1900, 0.8); vTone(d, t, 200, 0.09, 'sine', 0.3 * (v || 1)); };
  const vClap = (d, t, v) => { [0, 0.011, 0.023].forEach(o => vNoise(d, t + o, 0.09, 0.28 * (v || 1), 'bandpass', 1500, 1)); };
  const vDung = (d, t) => vTone(d, t, 150, 0.2, 'sine', 0.7, 85);        // kendang: dung
  const vTak = (d, t) => { vNoise(d, t, 0.05, 0.3, 'bandpass', 3200, 2); vTone(d, t, 360, 0.06, 'triangle', 0.14); }; // kendang: tak
  const vCow = (d, t) => { vTone(d, t, 820, 0.12, 'square', 0.07); vTone(d, t, 1230, 0.1, 'square', 0.04); };
  function vBass(dst, t, f, d, vol, type) {
    const o = ctx.createOscillator(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = type || 'sawtooth'; o.frequency.setValueAtTime(f, t);
    fl.type = 'lowpass'; fl.frequency.value = 520;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(fl); fl.connect(g); g.connect(dst); o.start(t); o.stop(t + d + 0.05);
  }
  function vChord(dst, t, notes, d, vol, type) {
    notes.forEach(n => vTone(dst, t, midi(n), d, type || 'square', vol / notes.length * 1.4, 0, 0.008));
  }
  function vLead(dst, t, f, d, vol, type, vib) {
    const o = ctx.createOscillator(), g = ctx.createGain(), l = ctx.createOscillator(), lg = ctx.createGain();
    o.type = type || 'sawtooth'; o.frequency.setValueAtTime(f, t);
    l.frequency.value = 5.5; lg.gain.value = f * (vib || 0.012); l.connect(lg); lg.connect(o.frequency);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.03);
    g.gain.setValueAtTime(vol, t + Math.max(0.04, d - 0.07)); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g); g.connect(dst); o.start(t); l.start(t); o.stop(t + d + 0.05); l.stop(t + d + 0.05);
  }
  function vMarimba(dst, t, f, vol) { vTone(dst, t, f, 0.34, 'sine', vol, 0, 0.004); vTone(dst, t, f * 4, 0.07, 'sine', vol * 0.3, 0, 0.004); }

  // melodi: daftar per bar -> [langkah, nada MIDI, panjang langkah]
  function mel(list, bar, s, t, sd, fn) {
    (list[bar] || []).forEach(n => { if (n[0] === s) fn(t, n[1], n[2] * sd); });
  }

  // ---------- 6 gaya lagu (semua komposisi original) ----------
  const GAYA = [
    { // 1. Joget Dangdut
      nama: 'Joget Dangdut', bpm: 126, bars: 4,
      bass: [45, 50, 52, 45], chord: [[60, 64, 69], [62, 65, 69], [59, 64, 68], [60, 64, 69]],
      m: [
        [[0, 76, 2], [2, 74, 1], [3, 72, 1], [4, 69, 4], [8, 72, 2], [10, 74, 2], [12, 76, 4]],
        [[0, 79, 2], [2, 76, 2], [4, 74, 2], [6, 72, 2], [8, 74, 8]],
        [[0, 76, 2], [2, 76, 1], [3, 74, 1], [4, 72, 2], [6, 69, 2], [8, 72, 4], [12, 74, 4]],
        [[0, 76, 3], [3, 74, 1], [4, 72, 2], [6, 74, 2], [8, 69, 8]]
      ],
      play(b, s, t, d, sd) {
        if ([0, 6, 8, 14].includes(s)) vDung(d, t);
        if ([3, 4, 11, 12].includes(s)) vTak(d, t);
        if ([0, 6, 8, 14].includes(s)) vBass(d, t, midi(this.bass[b]), sd * 2.2, 0.32, 'triangle');
        if (s === 4 || s === 12) vChord(d, t, this.chord[b], sd * 1.5, 0.12, 'square');
        if (s % 2 === 0) vHat(d, t, 0.6);
        mel(this.m, b, s, t, sd, (tt, n, du) => vLead(d, tt, midi(n), du, 0.15, 'sine', 0.02));
      }
    },
    { // 2. Disco Funk
      nama: 'Disco Funk', bpm: 118, bars: 4,
      bass: [38, 43, 36, 41], chord: [[62, 65, 69, 72], [59, 62, 65, 67], [60, 64, 67, 71], [60, 65, 69, 72]],
      m: [
        [[0, 74, 2], [3, 77, 1], [4, 79, 3], [8, 77, 2], [10, 74, 2], [12, 72, 4]],
        [[0, 74, 2], [2, 77, 2], [4, 79, 2], [6, 81, 2], [8, 79, 6], [14, 77, 2]],
        [[0, 76, 2], [3, 79, 1], [4, 81, 3], [8, 79, 2], [10, 76, 2], [12, 74, 4]],
        [[0, 77, 2], [2, 74, 2], [4, 72, 4], [8, 74, 4], [12, 77, 4]]
      ],
      play(b, s, t, d, sd) {
        if (s % 4 === 0) vKick(d, t);
        if (s === 4 || s === 12) vClap(d, t);
        if (s % 4 === 2) vOHat(d, t, 0.9); else if (s % 2 === 0) vHat(d, t, 0.5);
        const root = this.bass[b];
        if ([0, 3, 6, 8, 11, 14].includes(s)) vBass(d, t, midi(root + ([3, 11].includes(s) ? 12 : 0)), sd * 1.6, 0.3, 'sawtooth');
        if ([3, 7, 11].includes(s)) vChord(d, t, this.chord[b], sd * 0.9, 0.11, 'sawtooth');
        mel(this.m, b, s, t, sd, (tt, n, du) => vLead(d, tt, midi(n), du, 0.1, 'square', 0.008));
      }
    },
    { // 3. EDM Party
      nama: 'Pesta EDM', bpm: 128, bars: 4,
      bass: [45, 41, 36, 43], chord: [[57, 60, 64], [53, 57, 60], [60, 64, 67], [59, 62, 67]],
      m: [
        [[0, 81, 2], [2, 84, 2], [4, 81, 2], [6, 79, 2], [8, 76, 4], [12, 79, 4]],
        [[0, 77, 2], [2, 81, 2], [4, 84, 4], [8, 81, 2], [10, 79, 2], [12, 77, 4]],
        [[0, 84, 2], [2, 79, 2], [4, 76, 2], [6, 79, 2], [8, 84, 8]],
        [[0, 83, 2], [2, 79, 2], [4, 74, 4], [8, 79, 2], [10, 83, 2], [12, 86, 4]]
      ],
      play(b, s, t, d, sd) {
        if (s % 4 === 0) vKick(d, t, 1.1);
        if (s === 4 || s === 12) vClap(d, t, 1);
        if (s % 4 === 2) vOHat(d, t, 1);
        if (s % 2 === 1) vHat(d, t, 0.4);
        if (s % 4 === 2) vBass(d, t, midi(this.bass[b]), sd * 1.8, 0.34, 'sawtooth');
        if (s % 2 === 0) { const c = this.chord[b]; vTone(d, t, midi(c[(s / 2) % 3] + 12), sd * 1.4, 'sawtooth', 0.06, 0, 0.005); }
        if (s === 0) vChord(d, t, this.chord[b], sd * 3.5, 0.13, 'sawtooth');
        mel(this.m, b, s, t, sd, (tt, n, du) => vLead(d, tt, midi(n), du, 0.1, 'square', 0.006));
      }
    },
    { // 4. Reggae Santai
      nama: 'Reggae Santai', bpm: 92, bars: 4,
      bass: [36, 41, 43, 36], chord: [[60, 64, 67], [60, 65, 69], [62, 67, 71], [60, 64, 67]],
      m: [
        [[0, 76, 3], [4, 79, 2], [6, 76, 2], [8, 74, 4], [12, 72, 4]],
        [[0, 72, 2], [2, 76, 2], [4, 77, 4], [8, 76, 4], [12, 74, 4]],
        [[0, 74, 2], [2, 79, 2], [4, 79, 4], [8, 77, 2], [10, 76, 2], [12, 74, 4]],
        [[0, 76, 4], [4, 74, 2], [6, 72, 2], [8, 72, 8]]
      ],
      play(b, s, t, d, sd) {
        if (s === 8) { vKick(d, t, 0.9); vSnare(d, t, 0.7); }
        if (s % 2 === 0) vHat(d, t, 0.55);
        if (s === 6 || s === 14) vChord(d, t, this.chord[b], sd * 1.1, 0.16, 'square');
        const r = this.bass[b];
        if (s === 0) vBass(d, t, midi(r), sd * 2.4, 0.38, 'triangle');
        if (s === 3) vBass(d, t, midi(r + 7), sd * 1.6, 0.3, 'triangle');
        if (s === 8) vBass(d, t, midi(r), sd * 2.4, 0.36, 'triangle');
        if (s === 10) vBass(d, t, midi(r + 12), sd * 1.6, 0.28, 'triangle');
        if (s === 14) vBass(d, t, midi(r + 7), sd * 1.6, 0.3, 'triangle');
        mel(this.m, b, s, t, sd, (tt, n) => vMarimba(d, tt, midi(n), 0.2));
      }
    },
    { // 5. Pop Anak Ceria
      nama: 'Pop Anak Ceria', bpm: 112, bars: 4,
      bass: [36, 41, 43, 36], chord: [[60, 64, 67], [60, 65, 69], [62, 67, 71], [60, 64, 69]],
      m: [
        [[0, 76, 2], [2, 76, 2], [4, 79, 2], [6, 76, 2], [8, 74, 4], [12, 72, 4]],
        [[0, 72, 2], [2, 74, 2], [4, 76, 4], [8, 74, 4], [12, 72, 2], [14, 74, 2]],
        [[0, 76, 2], [2, 79, 2], [4, 81, 4], [8, 79, 4], [12, 76, 4]],
        [[0, 74, 2], [2, 72, 2], [4, 74, 2], [6, 76, 2], [8, 72, 8]]
      ],
      play(b, s, t, d, sd) {
        if (s === 0 || s === 8 || s === 10) vKick(d, t, 0.9);
        if (s === 4 || s === 12) vClap(d, t, 0.9);
        if (s % 2 === 0) vHat(d, t, 0.5);
        if (s % 4 === 0) vBass(d, t, midi(this.bass[b] + (s === 8 ? 7 : 0)), sd * 1.8, 0.3, 'triangle');
        if (s === 2 || s === 6 || s === 10 || s === 14) vBass(d, t, midi(this.bass[b] + 12), sd * 0.9, 0.18, 'triangle');
        if (s === 4 || s === 12) vChord(d, t, this.chord[b], sd * 1.4, 0.13, 'triangle');
        mel(this.m, b, s, t, sd, (tt, n) => vMarimba(d, tt, midi(n), 0.26));
      }
    },
    { // 6. Cha-Cha Latin
      nama: 'Cha-Cha Latin', bpm: 120, bars: 4,
      bass: [38, 43, 33, 38], chord: [[62, 65, 69], [58, 62, 67], [57, 61, 64], [62, 65, 69]],
      m: [
        [[0, 74, 2], [2, 77, 2], [4, 79, 4], [8, 77, 2], [10, 74, 2], [12, 72, 4]],
        [[0, 74, 2], [2, 72, 2], [4, 70, 4], [8, 72, 2], [10, 74, 2], [12, 77, 4]],
        [[0, 76, 2], [2, 79, 2], [4, 81, 4], [8, 79, 2], [10, 76, 2], [12, 73, 4]],
        [[0, 74, 4], [4, 77, 2], [6, 74, 2], [8, 74, 8]]
      ],
      play(b, s, t, d, sd) {
        if ([0, 3, 6, 10, 12].includes(s)) vTone(d, t, 1900, 0.04, 'square', 0.05);      // clave
        if (s % 4 === 0) vCow(d, t);
        if (s === 0 || s === 8) vKick(d, t, 0.8);
        if (s === 4 || s === 12) vSnare(d, t, 0.5);
        if (s % 2 === 1) vHat(d, t, 0.5);
        const r = this.bass[b];
        if (s === 6 || s === 12) vBass(d, t, midi(r), sd * 2, 0.34, 'triangle');
        if (s === 2 || s === 10) vBass(d, t, midi(r + 7), sd * 1.6, 0.3, 'triangle');
        if ([3, 6, 10, 14].includes(s)) vChord(d, t, this.chord[b], sd * 0.9, 0.12, 'square');
        mel(this.m, b, s, t, sd, (tt, n, du) => vLead(d, tt, midi(n), du * 0.9, 0.13, 'sawtooth', 0.01));
      }
    }
  ];

  let urutan = [], idxUrut = 0;
  function gayaBerikut() {
    if (idxUrut >= urutan.length) {
      urutan = GAYA.map((_, i) => i);
      for (let i = urutan.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const x = urutan[i]; urutan[i] = urutan[j]; urutan[j] = x; }
      idxUrut = 0;
    }
    return urutan[idxUrut++];
  }

  function musikMulai() {
    musikStop();
    if (!ctx) return '';
    const st = GAYA[gayaBerikut()];
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.9, ctx.currentTime + 0.1);
    gain.connect(master);
    const sd = 60 / st.bpm / 4;
    const m = { gain, st, step: 0, next: ctx.currentTime + 0.06, timer: 0 };
    mus = m;
    const tick = () => {
      if (mus !== m) return;
      while (m.next < ctx.currentTime + 0.25) {
        const bar = Math.floor(m.step / 16) % st.bars, s = m.step % 16;
        if (!muted) { try { st.play(bar, s, m.next, gain, sd); } catch (e) { /* abaikan */ } }
        m.next += sd; m.step++;
      }
    };
    m.timer = setInterval(tick, 50); tick();
    return st.nama;
  }
  function musikStop() {
    if (!mus) return;
    const m = mus; mus = null; clearInterval(m.timer);
    try {
      const t = ctx.currentTime;
      m.gain.gain.cancelScheduledValues(t);
      m.gain.gain.setValueAtTime(Math.max(0.0001, m.gain.gain.value), t);
      m.gain.gain.linearRampToValueAtTime(0.0001, t + 0.1);
    } catch (e) { /* abaikan */ }
    setTimeout(() => { try { m.gain.disconnect(); } catch (e) { /* abaikan */ } }, 500);
  }

  // ---------- suara pemindai boneka ----------
  function scanMulai() {
    scanStop();
    if (!ctx) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    const lfo = ctx.createOscillator(), lg = ctx.createGain();
    o.type = 'sawtooth'; o.frequency.value = 58;
    f.type = 'lowpass'; f.frequency.value = 280;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.09, t + 0.2);
    lfo.frequency.value = 3.2; lg.gain.value = 0.035; lfo.connect(lg); lg.connect(g.gain);
    o.connect(f); f.connect(g); g.connect(master);
    o.start(t); lfo.start(t);
    scanHum = { o, lfo, g };
    let k = 0;
    const bip = () => {
      if (muted || !ctx) return;
      const up = (k++ % 2 === 0), tt = ctx.currentTime;
      vTone(master, tt, up ? 1250 : 980, 0.17, 'sine', 0.1, up ? 2000 : 640);
      vNoise(master, tt, 0.32, 0.06, 'bandpass', up ? 900 : 3200, 3);
      if (k % 4 === 0) vTone(master, tt + 0.1, 2400, 0.05, 'square', 0.04);
    };
    bip(); scanTimer = setInterval(bip, 420);
  }
  function scanStop() {
    clearInterval(scanTimer); scanTimer = 0;
    if (scanHum && ctx) {
      const h = scanHum, t = ctx.currentTime; scanHum = null;
      try { h.g.gain.cancelScheduledValues(t); h.g.gain.setTargetAtTime(0.0001, t, 0.05); h.o.stop(t + 0.3); h.lfo.stop(t + 0.3); } catch (e) { /* abaikan */ }
    }
  }

  // ---------- efek tembakan ----------
  function tembak() {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime;
    vNoise(master, t0, 0.04, 1.0, 'highpass', 2800, 0.7);         // retakan tajam
    vNoise(master, t0, 0.3, 0.75, 'lowpass', 2400, 0.7);          // ledakan
    vTone(master, t0, 150, 0.26, 'sine', 0.7, 36, 0.003);         // dentuman rendah
    [0.07, 0.14, 0.23].forEach((o, i) => vNoise(master, t0 + o, 0.2, 0.2 / (i + 1), 'lowpass', 1100)); // gema
  }

  // ---------- suara boneka ----------
  function bicara(teks, pitch, rate) {
    if (muted || !('speechSynthesis' in window)) return;
    try {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(teks);
      u.lang = 'id-ID'; u.pitch = pitch || 1.6; u.rate = rate || 0.95; u.volume = 1;
      const v = speechSynthesis.getVoices().find(x => /^id/i.test(x.lang));
      if (v) u.voice = v;
      speechSynthesis.speak(u);
    } catch (e) { /* abaikan */ }
  }

  function tone(f, st, d, type, vol, slideTo) { if (ctx) vTone(master, ctx.currentTime + st, f, d, type, vol, slideTo); }

  return {
    init,
    get muted() { return muted; },
    get namaGaya() { return GAYA.map(g => g.nama); },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.85;
      if (muted && 'speechSynthesis' in window) speechSynthesis.cancel();
      return muted;
    },
    hijau() {
      if (!ctx || muted) return;
      [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.07, 0.22, 'triangle', 0.2));
      bicara('Lampu hijau!', 1.7, 0.95);
    },
    merah() {
      if (!ctx || muted) return;
      tone(260, 0, 0.26, 'square', 0.14); tone(196, 0.17, 0.4, 'square', 0.14);
      bicara('Lampu merah!', 1.1, 0.9);
    },
    putar() {
      if (!ctx || muted) return;
      vNoise(master, ctx.currentTime, 0.95, 0.14, 'bandpass', 300, 5);
      tone(90, 0, 0.95, 'sawtooth', 0.06, 160);
    },
    nyanyi() { return musikMulai(); },       // mulai lagu joget (berganti-ganti), mengembalikan judul gaya
    stopNyanyi: musikStop,
    scan: scanMulai,
    stopScan: scanStop,
    tembak,
    eliminasi() {
      if (!ctx || muted) return;
      tembak();
      tone(330, 0.5, 0.4, 'triangle', 0.09, 170);
    },
    menang() {
      if (!ctx || muted) return;
      [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.15, 0.3, 'triangle', 0.24));
      [1047, 1319, 1568].forEach(f => tone(f, 0.75, 1.0, 'sine', 0.16));
      tone(523, 0.75, 1.0, 'triangle', 0.14);
      setTimeout(() => bicara('Selamat! Kamu menang!', 1.5, 1), 900);
    },
    tik() { tone(900, 0, 0.07, 'sine', 0.14); },
    mulai(n) { if (n > 0) tone(660, 0, 0.18, 'sine', 0.2); else tone(990, 0, 0.5, 'triangle', 0.25); }
  };
})();
