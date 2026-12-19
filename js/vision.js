/* vision.js — kamera realtime, deteksi tubuh (MediaPipe Pose, jalan di browser) dan pengenalan pemain.
   Dua mode:
     'pose' : mengenali hingga 6 orang dari titik tubuh (wajah, bahu, pinggul, dll), warna baju, dan rasio badan.
     'zona' : cadangan bila model gagal dimuat — layar dibagi lajur; gerak dibaca lewat selisih gambar.
   Semua pemrosesan terjadi di perangkat pemain. Tidak ada gambar yang dikirim ke internet. */
const Vision = (() => {
  'use strict';
  const MP = '0.10.14';
  const MP_JS = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@' + MP + '/vision_bundle.mjs';
  const MP_WASM = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@' + MP + '/wasm';
  const MODEL = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';
  const MODEL_FULL = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task';
  const KP = [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]; // hidung, bahu, siku, pergelangan, pinggul, lutut, tumit

  const V = {
    mode: 'pose', paksa: false, interval: 80, landmarker: null, stream: null, terakhir: null, fid: 0,
    video: document.getElementById('vidSumber')
  };
  const wc = document.createElement('canvas'); wc.width = 320; wc.height = 240;
  const wx = wc.getContext('2d', { willReadFrequently: true });
  const zc = document.createElement('canvas'); zc.width = 80; zc.height = 60;
  const zx = zc.getContext('2d', { willReadFrequently: true });
  let prevGray = null, lastVT = -1, imgData = null, lastRun = 0;

  // ---------- kamera ----------
  V.mulaiKamera = async function () {
    if (V.stream) return true;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error('Browser tidak mendukung kamera. Gunakan Chrome/Edge terbaru lewat alamat https.');
    }
    V.stream = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 }, facingMode: 'user' }, audio: false
    });
    V.video.srcObject = V.stream;
    await new Promise(res => {
      if (V.video.readyState >= 1) return res();
      V.video.onloadedmetadata = () => res();
    });
    try { await V.video.play(); } catch (e) { /* abaikan */ }
    return true;
  };
  V.hentikanKamera = function () {
    if (V.stream) V.stream.getTracks().forEach(t => t.stop());
    V.stream = null; V.video.srcObject = null; prevGray = null; V.terakhir = null; lastVT = -1;
  };
  V.tampilkanDi = function (el) {
    el.srcObject = V.stream;
    const p = el.play(); if (p && p.catch) p.catch(() => {});
  };
  V.aspek = function () {
    return V.video.videoWidth && V.video.videoHeight ? V.video.videoWidth / V.video.videoHeight : 16 / 9;
  };

  // ---------- model ----------
  V.muatModel = async function (onStatus) {
    if (V.landmarker) { V.mode = 'pose'; return 'pose'; }
    const batas = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('waktu habis')), ms))]);
    try {
      onStatus && onStatus('Memuat pengenal tubuh (pertama kali agak lama)…');
      const mod = await batas(import(MP_JS), 15000);
      const fileset = await batas(mod.FilesetResolver.forVisionTasks(MP_WASM), 15000);
      const buat = (delegate, url) => mod.PoseLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: url, delegate },
        runningMode: 'IMAGE', numPoses: 6,
        minPoseDetectionConfidence: 0.3, minPosePresenceConfidence: 0.3, minTrackingConfidence: 0.3
      });
      // GPU + model "full" (lebih teliti untuk orang kecil/jauh); jika gagal, CPU + model "lite"
      try { V.landmarker = await batas(buat('GPU', MODEL_FULL), 25000); }
      catch (e) { V.landmarker = await batas(buat('CPU', MODEL), 30000); }
      V.mode = V.paksa ? 'zona' : 'pose';
    } catch (e) {
      console.warn('Model pose gagal dimuat, memakai Mode Zona:', e);
      V.landmarker = null; V.mode = 'zona';
    }
    return V.mode;
  };

  // ---------- deteksi ----------
  const vis = p => (p && p.visibility !== undefined ? p.visibility : 1);

  function warnaTorso(a, b, c, e, sw) {
    if (!c) { c = { x: a.x, y: a.y + sw * 1.3 }; e = { x: b.x, y: b.y + sw * 1.3 }; }
    const d = imgData.data; let r = 0, g = 0, bl = 0, n = 0;
    for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) {
      const u = 0.2 + 0.6 * (i / 4), w = 0.15 + 0.7 * (j / 4);
      const tx = a.x + (b.x - a.x) * u, ty = a.y + (b.y - a.y) * u;
      const bx = c.x + (e.x - c.x) * u, by = c.y + (e.y - c.y) * u;
      const px = Math.min(319, Math.max(0, Math.round((tx + (bx - tx) * w) * 320)));
      const py = Math.min(239, Math.max(0, Math.round((ty + (by - ty) * w) * 240)));
      const k = (py * 320 + px) * 4; r += d[k]; g += d[k + 1]; bl += d[k + 2]; n++;
    }
    return [r / n, g / n, bl / n];
  }

  function buatOrang(lm) {
    const a = lm[11], b = lm[12];
    if (!a || !b || vis(a) < 0.4 || vis(b) < 0.4) return null;
    const sw = Math.hypot(a.x - b.x, a.y - b.y);
    if (sw < 0.03) return null;
    const sx = (a.x + b.x) / 2, sy = (a.y + b.y) / 2;
    const hipOk = vis(lm[23]) > 0.4 && vis(lm[24]) > 0.4;
    const hx = hipOk ? (lm[23].x + lm[24].x) / 2 : sx, hy = hipOk ? (lm[23].y + lm[24].y) / 2 : sy + sw * 1.3;
    const torso = Math.hypot(sx - hx, sy - hy);
    let minx = 1, miny = 1, maxx = 0, maxy = 0;
    lm.forEach(p => {
      if (vis(p) > 0.3) { minx = Math.min(minx, p.x); miny = Math.min(miny, p.y); maxx = Math.max(maxx, p.x); maxy = Math.max(maxy, p.y); }
    });
    minx = Math.max(0, minx); miny = Math.max(0, miny); maxx = Math.min(1, maxx); maxy = Math.min(1, maxy);
    const nose = lm[0];
    let skorVis = 0; lm.forEach(p => { skorVis += vis(p); });
    return {
      skorVis, cx: sx, cy: (sy + hy) / 2,
      box: { x: minx, y: miny, w: Math.max(0.02, maxx - minx), h: Math.max(0.02, maxy - miny) },
      kp: KP.map(i => ({ x: lm[i].x, y: lm[i].y, v: vis(lm[i]) })),
      scale: Math.max(torso, sw * 0.9), ratio: torso / sw, sw,
      wajah: vis(nose) > 0.5, nose: { x: nose.x, y: nose.y },
      color: warnaTorso(a, b, hipOk ? lm[23] : null, hipOk ? lm[24] : null, sw)
    };
  }

  // ---------- deteksi pose dengan "petak" ----------
  // Model hanya melihat gambar ±256 px. Bila 3+ orang berjajar di bingkai lebar, orang di tepi jadi sangat kecil
  // dan sulit dikenali. Solusi: bingkai dipotong jadi 2–3 petak persegi (tinggi penuh) yang diperbesar, lalu hasilnya digabung.
  const tc = document.createElement('canvas'); tc.width = tc.height = 384;
  const tx = tc.getContext('2d');
  function buatPetak(vw, vh, n) {
    const jml = n <= 2 ? 1 : n <= 4 ? 2 : 3, s = Math.min(vh, vw);
    if (jml === 1 || vw <= s * 1.05) return [{ full: true }];
    const out = [];
    for (let i = 0; i < jml; i++) out.push({ x: Math.round((vw - s) * i / (jml - 1)), y: 0, w: s, h: s });
    return out;
  }
  function gabung(daftar) {
    daftar.sort((a, b) => b.skorVis - a.skorVis);
    const out = [];
    daftar.forEach(o => {
      if (out.every(k => Math.hypot(k.cx - o.cx, k.cy - o.cy) > Math.max(k.sw, o.sw) * 1.0)) out.push(o);
    });
    return out;
  }
  function deteksiPose(n) {
    const v = V.video, vw = v.videoWidth, vh = v.videoHeight, semua = [];
    buatPetak(vw, vh, n).forEach(tl => {
      let src = v;
      if (!tl.full) { tx.drawImage(v, tl.x, tl.y, tl.w, tl.h, 0, 0, 384, 384); src = tc; }
      let res = null;
      try { res = V.landmarker.detect(src); } catch (e) { res = null; }
      ((res && res.landmarks) || []).forEach(lm => {
        const k = tl.full ? lm : lm.map(p => ({ x: (tl.x + p.x * tl.w) / vw, y: (tl.y + p.y * tl.h) / vh, z: p.z, visibility: p.visibility }));
        const o = buatOrang(k); if (o) semua.push(o);
      });
    });
    const hasil = gabung(semua);
    hasil.sort((a, b) => b.cx - a.cx); // kiri→kanan sesuai tampilan cermin
    return hasil;
  }

  function deteksiZona(n) {
    zx.drawImage(V.video, 0, 0, 80, 60);
    const d = zx.getImageData(0, 0, 80, 60).data;
    const gray = new Uint8Array(4800);
    for (let i = 0; i < 4800; i++) gray[i] = d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11;
    const out = [];
    for (let i = 0; i < n; i++) {
      const rawStart = (n - 1 - i) / n; // lajur 0 = paling kiri sesuai tampilan cermin
      const x0 = Math.floor(rawStart * 80), x1 = Math.max(x0 + 1, Math.floor((rawStart + 1 / n) * 80));
      let ch = 0, tot = 0;
      if (prevGray) for (let y = 0; y < 60; y++) for (let x = x0; x < x1; x++) { tot++; if (Math.abs(gray[y * 80 + x] - prevGray[y * 80 + x]) > 22) ch++; }
      // warna baju: bagian tengah lajur
      let r = 0, g = 0, bl = 0, m = 0; const px = imgData.data;
      for (let yy = 0; yy < 5; yy++) for (let xx = 0; xx < 5; xx++) {
        const X = Math.min(319, Math.round((rawStart + (0.3 + 0.1 * xx) / n) * 320)), Y = Math.round((0.45 + 0.05 * yy) * 239);
        const k = (Y * 320 + X) * 4; r += px[k]; g += px[k + 1]; bl += px[k + 2]; m++;
      }
      out.push({
        lane: i, zona: true, cx: rawStart + 0.5 / n, cy: 0.5,
        box: { x: rawStart + 0.01, y: 0.04, w: 1 / n - 0.02, h: 0.92 },
        kp: null, scale: 1, ratio: 1, sw: 0.2, wajah: true, nose: null,
        color: [r / m, g / m, bl / m], motionFrame: tot ? ch / tot : 0
      });
    }
    prevGray = gray;
    return out;
  }

  // Panggil tiap frame. Mengembalikan daftar orang terurut dari KIRI ke KANAN sesuai tampilan cermin.
  V.deteksi = function (nZona) {
    const v = V.video;
    if (!v.videoWidth || v.readyState < 2) return V.terakhir || [];
    // Batasi laju deteksi supaya animasi tetap mulus (deteksi berat berjalan di thread utama)
    const now = performance.now();
    if (V.terakhir && now - lastRun < V.interval) return V.terakhir;
    if (v.currentTime === lastVT && V.terakhir) return V.terakhir;
    lastVT = v.currentTime; lastRun = now;
    wx.drawImage(v, 0, 0, 320, 240);
    imgData = wx.getImageData(0, 0, 320, 240);
    let hasil;
    if (V.mode === 'pose' && V.landmarker) {
      hasil = deteksiPose(nZona || 2);
      V.interval = Math.max(70, Math.min(420, (performance.now() - now) * 1.4)); // menyesuaikan kecepatan komputer
    } else {
      hasil = deteksiZona(nZona || 2);
      V.interval = 60;
    }
    V.fid++;
    hasil.forEach(o => { o.fid = V.fid; });
    V.terakhir = hasil;
    return hasil;
  };

  // Potong foto kepala pemain (hanya disimpan di memori perangkat)
  V.potongKepala = function (p) {
    const v = V.video, vw = v.videoWidth, vh = v.videoHeight;
    const c = document.createElement('canvas'); c.width = c.height = 96;
    let cx, cy, size;
    if (p.nose) { size = Math.max(p.sw * vw * 1.4, 60); cx = p.nose.x * vw; cy = p.nose.y * vh - size * 0.05; }
    else { size = Math.min(p.box.w * vw, p.box.h * vh * 0.45); cx = (p.box.x + p.box.w / 2) * vw; cy = (p.box.y + p.box.h * 0.22) * vh; }
    try { c.getContext('2d').drawImage(v, cx - size / 2, cy - size / 2, size, size, 0, 0, 96, 96); } catch (e) { /* abaikan */ }
    return c.toDataURL('image/jpeg', 0.82);
  };

  // Cocokkan orang terdeteksi dengan pemain terdaftar: warna baju + rasio badan + posisi sebelumnya
  V.cocokkan = function (pemain, orang) {
    const hasil = new Map();
    if (!orang.length) return hasil;
    if (orang[0].zona) {
      pemain.forEach(pl => { const o = orang.find(x => x.lane === pl.slot); if (o) hasil.set(pl, o); });
      return hasil;
    }
    const pairs = [];
    pemain.forEach(pl => orang.forEach((o, oi) => {
      const dc = Math.hypot(pl.sig.color[0] - o.color[0], pl.sig.color[1] - o.color[1], pl.sig.color[2] - o.color[2]) / 441;
      const dr = Math.abs(pl.sig.ratio - o.ratio);
      const dp = Math.hypot(pl.pos.x - o.cx, pl.pos.y - o.cy);
      pairs.push({ pl, oi, c: dc * 1.0 + dr * 0.3 + dp * 3.0 });
    }));
    pairs.sort((a, b) => a.c - b.c);
    const pakai = new Set();
    pairs.forEach(p => {
      if (hasil.has(p.pl) || pakai.has(p.oi) || p.c > 3.5) return;
      hasil.set(p.pl, orang[p.oi]); pakai.add(p.oi);
    });
    return hasil;
  };

  // ---------- gambar overlay (koordinat dicerminkan agar cocok dengan video cermin) ----------
  V.kotak = function (x, W, H, b, warna, label, tebal, putus) {
    const bx = (1 - (b.x + b.w)) * W, by = b.y * H, bw = b.w * W, bh = b.h * H;
    x.save(); x.lineWidth = tebal || 3; x.strokeStyle = warna;
    if (putus) x.setLineDash([8, 6]);
    x.strokeRect(bx, by, bw, bh); x.setLineDash([]);
    if (label) {
      const lh = Math.max(18, Math.round(H * 0.07));
      x.font = '700 ' + Math.round(lh * 0.62) + 'px Fredoka, sans-serif';
      const tw = x.measureText(label).width + 12, ly = Math.max(0, by - lh);
      x.fillStyle = warna; x.fillRect(bx - 1, ly, tw, lh);
      x.fillStyle = '#111'; x.textBaseline = 'middle'; x.fillText(label, bx + 5, ly + lh / 2);
    }
    x.restore();
  };
  V.silang = function (x, W, H, b, label) {
    const bx = (1 - (b.x + b.w)) * W, by = b.y * H, bw = b.w * W, bh = b.h * H;
    x.save(); x.strokeStyle = 'rgba(160,160,160,.9)'; x.lineWidth = 3; x.setLineDash([6, 6]); x.strokeRect(bx, by, bw, bh); x.setLineDash([]);
    x.strokeStyle = '#ff3b5c'; x.lineWidth = 6; x.beginPath();
    x.moveTo(bx + bw * 0.25, by + bh * 0.25); x.lineTo(bx + bw * 0.75, by + bh * 0.75);
    x.moveTo(bx + bw * 0.75, by + bh * 0.25); x.lineTo(bx + bw * 0.25, by + bh * 0.75); x.stroke();
    x.restore();
  };

  return V;
})();
