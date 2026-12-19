/* audio.js — semua efek suara dibuat lewat WebAudio (tanpa file mp3) + suara boneka (speechSynthesis) */
const Sfx = (() => {
  'use strict';
  let ctx = null, master = null, muted = false, tuneTimer = 0, tuneStep = 0;
  const NADA = [523, 659, 784, 659, 587, 698, 880, 698];

  function init() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.85;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
  }

  function tone(f, st, d, type, vol, slideTo) {
    if (!ctx) return;
    const t0 = ctx.currentTime + st;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(f, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + d);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol || 0.2, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
    o.connect(g); g.connect(master);
    o.start(t0); o.stop(t0 + d + 0.05);
  }

  function noise(st, d, vol, f0, f1) {
    if (!ctx) return;
    const t0 = ctx.currentTime + st;
    const len = Math.max(1, Math.floor(ctx.sampleRate * d));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource(); src.buffer = buf;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 5;
    bp.frequency.setValueAtTime(f0, t0);
    bp.frequency.exponentialRampToValueAtTime(f1, t0 + d);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
    src.connect(bp); bp.connect(g); g.connect(master);
    src.start(t0);
  }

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

  function stopNyanyi() { clearInterval(tuneTimer); tuneTimer = 0; }

  return {
    init,
    get muted() { return muted; },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.85;
      if (muted && 'speechSynthesis' in window) speechSynthesis.cancel();
      return muted;
    },
    // Lampu hijau: tangga nada naik + suara boneka
    hijau() {
      if (!ctx || muted) return;
      [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.09, 0.25, 'triangle', 0.22));
      bicara('Lampu hijau!', 1.7, 0.95);
    },
    // Lampu merah: alarm rendah + suara boneka
    merah() {
      if (!ctx || muted) return;
      tone(260, 0, 0.28, 'square', 0.16);
      tone(196, 0.18, 0.4, 'square', 0.16);
      bicara('Lampu merah!', 1.1, 0.9);
    },
    // Kepala boneka berputar (derit)
    putar() {
      if (!ctx || muted) return;
      noise(0, 0.9, 0.14, 300, 1100);
      tone(90, 0, 0.9, 'sawtooth', 0.07, 150);
    },
    // Lagu kotak musik boneka selama lampu hijau
    nyanyi() {
      stopNyanyi();
      if (!ctx) return;
      tuneStep = 0;
      tuneTimer = setInterval(() => {
        if (muted) return;
        const f = NADA[tuneStep % NADA.length]; tuneStep++;
        tone(f, 0, 0.35, 'sine', 0.11);
        tone(f * 2, 0, 0.2, 'triangle', 0.04);
      }, 280);
    },
    stopNyanyi,
    // Pemain tereliminasi: bunyi "wah-wah-wah" lucu + buzzer (ramah anak, tanpa letusan)
    eliminasi() {
      if (!ctx || muted) return;
      [392, 349, 294].forEach((f, i) => tone(f, i * 0.17, 0.22, 'sawtooth', 0.17));
      tone(180, 0.55, 0.5, 'square', 0.15, 70);
      noise(0, 0.12, 0.2, 1500, 300);
    },
    // Fanfare kemenangan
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
