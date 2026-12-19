/* game.js — mesin permainan: fase hitung mundur → HIJAU (boleh gerak) → MERAH (wajib diam) → ...
   Pemain gugur jika: bergerak saat merah, terlalu lama diam saat hijau, atau menghilang dari kamera.
   Selesai jika tinggal 1 pemain atau waktu habis. */
const Game = (() => {
  'use strict';
  // Ambang gerak saat merah (satuan: panjang badan-atas). Makin kecil = makin sulit.
  const THR_POSE = { mudah: 0.30, normal: 0.20, sulit: 0.14 };
  const THR_ZONA = { mudah: 0.04, normal: 0.025, sulit: 0.014 };
  const IDLE_MAX = 5, IDLE_WARN = 3, HILANG_MAX = 4, HIT_MIN = 0.3, HIT_FRAMES = 3, SIAP_MAKS = 1.6, HILANG_MERAH = 1.6;

  let G = null, raf = 0, last = 0;
  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  function top3(a) {
    if (!a.length) return 0;
    a.sort((x, y) => y - x);
    const n = Math.min(3, a.length); let s = 0;
    for (let i = 0; i < n; i++) s += a[i];
    return s / n;
  }

  function mulai(o) {
    berhenti();
    o.canvas.width = 960; o.canvas.height = 540; // resolusi internal lebih ringan, tampilan tetap penuh
    G = {
      kelas: o.kelas, arena: o.arena, durasi: o.durasi, kep: o.kepekaan, ui: o.ui,
      ctx: o.canvas.getContext('2d'), ov: o.ov, ovx: o.ov.getContext('2d'),
      players: o.players.map(p => Object.assign({}, p, {
        hidup: true, skor: 0, poinGerak: 0, bertahan: 0, idle: 0, hilang: 0, hitT: 0, sm: null, ref: null,
        meter: 0, peringatan: false, alasan: '', elimAt: null, pos: { x: p.pos.x, y: p.pos.y },
        armed: false, hitN: 0, lastFid: -1, lastT: 0, ddt: 0.03, dispFrame: 0, kecepatan: 0, bergerak: false,
        o: null, baru: false, lastBox: null, scaleSm: 0, scaleRef: 0
      })),
      fase: 'hitung', faseT: 0, t: 0, turn: 0, light: 'off', sisa: o.durasi,
      armed: false, armT: 0, merahT: 0, merahDur: 3, durHijau: 5,
      selesai: false, endT: 0, dikirim: false, sebab: '', hudT: 0, cd: 4, lastTik: -1,
      peta: new Map(), orangAll: [], hasil: null, frame: 0, scanOn: false
    };
    Sfx.stopNyanyi();
    o.ui.chips(G.players);
    last = performance.now();
    raf = requestAnimationFrame(loop);
  }

  function berhenti() {
    cancelAnimationFrame(raf); raf = 0;
    Sfx.stopNyanyi(); Sfx.stopScan();
    if ('speechSynthesis' in window) { try { speechSynthesis.cancel(); } catch (e) { /* abaikan */ } }
    G = null;
  }

  function loop(ts) {
    if (!G) return;
    raf = requestAnimationFrame(loop);
    const dt = Math.min(0.1, Math.max(0.001, (ts - last) / 1000)); last = ts;
    const orang = Vision.deteksi(G.players.length);
    G.orangAll = orang;
    perbarui(dt, orang);
    if (!G) return;
    gambar(ts / 1000);
  }

  // ---------- pelacakan gerak per pemain ----------
  function haluskan(p, o, ddt) {
    if (o.kp) {
      if (!p.sm) { p.sm = o.kp.map(k => ({ x: k.x, y: k.y, v: k.v })); p.scaleSm = o.scale; }
      const sel = [];
      o.kp.forEach((k, i) => {
        const s = p.sm[i], nx = s.x * 0.4 + k.x * 0.6, ny = s.y * 0.4 + k.y * 0.6;
        if (k.v > 0.55 && s.v > 0.55) sel.push(Math.hypot(nx - s.x, ny - s.y) / Math.max(0.02, o.scale));
        s.x = nx; s.y = ny; s.v = k.v;
      });
      p.scaleSm = p.scaleSm * 0.8 + o.scale * 0.2;
      // "Bergerak" = perpindahan titik tubuh dalam jendela 0,6 detik (kebal terhadap getaran kecil deteksi)
      if (!p.snap || G.t - p.snapT >= 0.6) {
        if (p.snap) {
          const d = [];
          p.sm.forEach((s2, i) => { const r = p.snap[i]; if (s2.v > 0.55 && r.v > 0.55) d.push(Math.hypot(s2.x - r.x, s2.y - r.y) / Math.max(0.02, p.scaleSm)); });
          p.bergerak = top3(d) > 0.10;
        }
        p.snap = p.sm.map(k => ({ x: k.x, y: k.y, v: k.v })); p.snapT = G.t;
      }
      p.dispFrame = top3(sel);
    } else {
      p.dispFrame = o.motionFrame;
      p.bergerak = o.motionFrame > 0.012;
    }
  }

  function gerakMerah(p) {
    if (!p.sm || !p.ref) return 0;
    const sel = [];
    p.sm.forEach((s, i) => {
      const r = p.ref[i], min = i >= 9 ? 0.75 : 0.6; // lutut/tumit sering "bergetar": syaratnya lebih ketat
      if (s.v > min && r.v > min) sel.push(Math.hypot(s.x - r.x, s.y - r.y) / Math.max(0.02, p.scaleRef || p.scaleSm));
    });
    return top3(sel);
  }

  // ---------- alur fase ----------
  function ganti(f) {
    const g = G; g.fase = f; g.faseT = 0;
    const prog = clamp(1 - g.sisa / g.durasi, 0, 1);
    if (f === 'hijau') {
      g.light = 'green';
      g.durHijau = Math.max(2.8, rand(3.8, 7.2) - prog * 1.2);
      g.players.forEach(p => { p.peringatan = p.idle > IDLE_WARN; p.meter = 0; });
      Sfx.stopScan(); g.scanOn = false;
      Sfx.hijau();
      const judul = Sfx.nyanyi();
      if (g.ui.lagu) g.ui.lagu(judul);
      g.ui.banner('LAMPU HIJAU! GERAK!', 'hijau', 1100);
    } else if (f === 'merah') {
      g.light = 'red'; g.armed = false; g.armT = 0;
      g.merahDur = rand(2.6, 4.4) + prog * 1.2;
      g.players.forEach(p => { p.hitT = 0; p.hitN = 0; p.armed = false; p.ref = null; p.meter = 0; p.peringatan = false; });
      Sfx.stopNyanyi(); if (g.ui.lagu) g.ui.lagu('');
      Sfx.merah(); Sfx.putar();
      g.ui.banner('LAMPU MERAH! DIAM!', 'merah', 1300);
    }
  }

  function gugur(p, alasan) {
    if (!p.hidup || G.selesai) return;
    p.hidup = false; p.alasan = alasan; p.elimAt = G.durasi - Math.max(0, G.sisa);
    p.meter = 0; p.peringatan = false;
    Sfx.eliminasi();
    G.ui.banner(p.nama + ' TERELIMINASI!', 'merah', 1600);
  }

  function faseHijau(dt, hidup) {
    const g = G;
    if (g.faseT >= g.durHijau) { ganti('merah'); return; }
    if (g.turn > 0.3) return; // kepala masih berputar balik
    hidup.forEach(p => {
      if (!p.hidup || !p.o) return;
      if (p.bergerak) { p.poinGerak += dt * 10; p.idle = 0; p.peringatan = false; }
      else {
        p.idle += dt; p.peringatan = p.idle > IDLE_WARN;
        if (p.idle > IDLE_MAX) gugur(p, 'Terlalu lama diam saat hijau');
      }
    });
  }

  // Aturan merah yang adil: pemain diberi waktu berhenti setelah boneka menoleh (maks. SIAP_MAKS detik).
  // Begitu pemain sudah tenang, posisinya direkam sebagai acuan; gerak lanjutan dihitung dari acuan itu.
  function faseMerah(dt, hidup) {
    const g = G;
    if (g.turn >= 0.995) {
      g.armT += dt;
      if (!g.scanOn) { g.scanOn = true; Sfx.scan(); } // boneka mulai memindai gerakan
    }
    if (!g.armed && g.armT >= SIAP_MAKS) { g.armed = true; g.merahT = 0; }
    if (g.armed) g.merahT += dt;
    const thrP = THR_POSE[g.kep] || THR_POSE.normal, thrZ = THR_ZONA[g.kep] || THR_ZONA.normal;
    hidup.forEach(p => {
      if (!p.hidup) return;
      // belum dinilai: tunggu pemain tenang (atau waktu siap habis)
      if (!p.armed) {
        if (g.armT >= 0.35 && p.o && (!p.bergerak || g.armT >= SIAP_MAKS)) {
          p.armed = true; p.hitT = 0; p.hitN = 0; p.meter = 0;
          p.ref = p.sm ? p.sm.map(k => ({ x: k.x, y: k.y, v: k.v })) : null; p.scaleRef = p.scaleSm;
        }
        return;
      }
      if (!p.o) { // tidak terdeteksi saat merah: lama menghilang dianggap bergerak/keluar
        if (p.hilang > HILANG_MERAH) gugur(p, 'Keluar dari kamera');
        return;
      }
      if (p.baru) {
        const m = p.o.zona ? p.o.motionFrame : gerakMerah(p);
        const thr = p.o.zona ? thrZ : thrP;
        p.meter = clamp(m / thr, 0, 1.3);
        if (m > thr) { p.hitT += p.ddt; p.hitN++; } else { p.hitT = Math.max(0, p.hitT - p.ddt * 0.5); p.hitN = Math.max(0, p.hitN - 1); }
      }
      // harus melewati ambang secara berturut-turut (bukan 1 bingkai noise) dan cukup lama
      if (p.hitN >= HIT_FRAMES && p.hitT >= HIT_MIN) gugur(p, 'Bergerak saat merah');
    });
    if (g.armed && g.merahT >= g.merahDur && !g.selesai) ganti('hijau');
  }

  function hitungSkor() {
    const g = G, total = g.durasi - Math.max(0, g.sisa);
    g.players.forEach(p => {
      const t = p.hidup ? total : p.elimAt;
      p.bertahan = Math.round(t);
      p.skor = Math.round(p.poinGerak + t * 2 + (p.hidup ? (g.sebab === 'tinggal1' ? 100 : 50) : 0));
    });
    const urut = g.players.slice().sort((a, b) => {
      if (a.hidup !== b.hidup) return a.hidup ? -1 : 1;
      if (a.hidup) return b.skor - a.skor;
      return (b.elimAt - a.elimAt) || (b.skor - a.skor);
    });
    g.hasil = {
      kelas: g.kelas, arena: g.arena, durasi: g.durasi, sebab: g.sebab, total: Math.round(total),
      pemain: urut.map((p, i) => ({
        nama: p.nama, thumb: p.thumb, warna: p.warna, peringkat: i + 1, skor: p.skor,
        selamat: p.hidup, alasan: p.hidup ? '' : p.alasan, bertahan: p.bertahan
      }))
    };
  }

  function akhir(sebab) {
    const g = G; g.selesai = true; g.endT = 0; g.sebab = sebab; g.light = 'off';
    Sfx.stopNyanyi(); Sfx.stopScan(); if (g.ui.lagu) g.ui.lagu('');
    const adaHidup = g.players.some(p => p.hidup);
    hitungSkor();
    const juara = g.hasil.pemain[0];
    if (adaHidup) Sfx.menang();
    let teks;
    if (!adaHidup) teks = 'SEMUA TERELIMINASI!';
    else if (sebab === 'tinggal1') teks = juara.nama + ' MENANG! 🏆';
    else teks = 'WAKTU HABIS!';
    g.ui.banner(teks, 'kuning', 3200);
  }

  function perbarui(dt, orang) {
    const g = G;
    if (g.selesai) {
      g.endT += dt;
      if (g.endT > 3.3 && !g.dikirim) {
        g.dikirim = true;
        const hasil = g.hasil, ui = g.ui;
        berhenti();
        ui.selesai(hasil);
      }
      return;
    }
    g.t += dt; g.faseT += dt;
    const target = g.fase === 'merah' ? 1 : 0, sp = target ? 1.1 : 1.4;
    g.turn += clamp(target - g.turn, -sp * dt, sp * dt);

    const hidup = g.players.filter(p => p.hidup);
    g.peta = Vision.cocokkan(hidup, orang);
    const aktif = g.fase !== 'hitung';
    hidup.forEach(p => {
      const o = g.peta.get(p) || null; p.o = o; p.baru = false;
      if (!o) { if (aktif) p.hilang += dt; return; }
      p.hilang = 0; p.pos = { x: o.cx, y: o.cy }; p.lastBox = o.box;
      if (o.fid !== p.lastFid) {
        p.baru = true; p.ddt = Math.max(0.016, g.t - p.lastT); p.lastT = g.t; p.lastFid = o.fid;
        haluskan(p, o, p.ddt);
      }
    });

    if (g.fase === 'hitung') {
      const n = Math.ceil(3 - g.faseT);
      if (n !== g.cd && n > 0) { g.cd = n; g.ui.banner(String(n), 'kuning', 900); Sfx.mulai(n); }
      if (g.faseT >= 3) { g.ui.banner('MULAI!', 'hijau', 900); Sfx.mulai(0); ganti('hijau'); }
    } else {
      g.sisa -= dt;
      if (g.sisa <= 10 && g.sisa > 0 && Math.ceil(g.sisa) !== g.lastTik) { g.lastTik = Math.ceil(g.sisa); Sfx.tik(); }
      if (g.fase === 'hijau') faseHijau(dt, hidup); else faseMerah(dt, hidup);
      hidup.forEach(p => { if (p.hidup && p.hilang > HILANG_MAX) gugur(p, 'Keluar dari kamera'); });
      if (!g.selesai) {
        const sisaH = g.players.filter(p => p.hidup).length;
        if (sisaH <= 1) akhir('tinggal1');
        else if (g.sisa <= 0) akhir('waktu');
      }
    }
  }

  // ---------- gambar ----------
  function overlay() {
    const g = G, cv = g.ov, x = g.ovx;
    if (g.frame++ % 30 === 0 || !g.ovW) { const r = cv.getBoundingClientRect(); g.ovW = Math.max(2, Math.round(r.width)); g.ovH = Math.max(2, Math.round(r.height)); }
    const w = g.ovW, h = g.ovH;
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    x.clearRect(0, 0, w, h);
    const dipakai = new Set();
    g.players.forEach(p => {
      if (p.hidup && p.o) {
        dipakai.add(p.o);
        let warna = p.warna, tebal = 3;
        if (g.light === 'red' && p.armed && p.meter > 0.6) { warna = '#ff2b2b'; tebal = 5; }
        Vision.kotak(x, w, h, p.o.box, warna, p.nama, tebal);
      } else if (!p.hidup && p.lastBox) {
        Vision.silang(x, w, h, p.lastBox, p.nama);
      }
    });
    g.orangAll.forEach(o => { if (!dipakai.has(o) && !o.zona) Vision.kotak(x, w, h, o.box, '#aaaaaa', '?', 2, true); });
  }

  function gambar(t) {
    const g = G;
    g.ctx.setTransform(960 / Scene.W, 0, 0, 960 / Scene.W, 0, 0);
    Scene.render(g.ctx, g.arena, t, { turn: g.turn, light: g.light });
    overlay();
    g.hudT -= 1;
    if (g.hudT <= 0) {
      g.hudT = 6;
      g.ui.hud({ sisa: Math.max(0, g.sisa), light: g.light, fase: g.fase, hidup: g.players.filter(p => p.hidup).length, total: g.players.length });
      g.ui.chips(g.players);
    }
  }

  return { mulai, berhenti };
})();
