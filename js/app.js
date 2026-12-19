/* app.js — alur layar: Masuk → Kenali Pemain → Pilih Arena → Main → Peringkat */
(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const $$ = s => Array.from(document.querySelectorAll(s));
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const WARNA = ['#ff4d6d', '#ffd23f', '#3ddc97', '#4cc9f0', '#b388ff', '#ff9f1c'];

  const S = {
    kelas: '', jumlah: 2, players: [], arena: 0, menit: APP.durasiDefault / 60, kepekaan: APP.kepekaan,
    modelSiap: false, scanRaf: 0, heroRaf: 0, kunciBusy: false, token: 0, chipsN: 0, hasil: null
  };

  // ================= utilitas UI =================
  function tampil(id) {
    $$('.screen').forEach(el => el.classList.toggle('aktif', el.id === id));
    document.body.dataset.layar = id;
    if (id === 's-masuk') mulaiHero(); else stopHero();
    if (id !== 's-id') stopScan();
  }
  let toastT = 0;
  function toast(msg, ms) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('tampil');
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('tampil'), ms || 3000);
  }
  function konfirmasi(teks, ya) {
    $('#modalTeks').textContent = teks; const m = $('#modal'); m.hidden = false;
    $('#modalYa').onclick = () => { m.hidden = true; ya(); };
    $('#modalTidak').onclick = () => { m.hidden = true; };
  }
  function sizeCv(cv) {
    const r = cv.getBoundingClientRect(), w = Math.max(2, Math.round(r.width)), h = Math.max(2, Math.round(r.height));
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  }
  function setStatus(t, jenis) { const e = $('#statusId'); e.textContent = t; e.className = 'status' + (jenis ? ' ' + jenis : ''); }
  function setAspek() {
    const a = Vision.aspek();
    [$('#kamWrapId'), $('#pip')].forEach(el => { el.style.setProperty('--asp', String(a)); el.style.aspectRatio = String(a); });
  }
  function mmss(d) { d = Math.max(0, Math.ceil(d)); return String(Math.floor(d / 60)).padStart(2, '0') + ':' + String(d % 60).padStart(2, '0'); }

  // ================= layar 1: masuk =================
  function mulaiHero() {
    stopHero();
    const c = $('#heroCanvas').getContext('2d'); let turn = 0; const t0 = performance.now();
    const f = ts => {
      S.heroRaf = requestAnimationFrame(f);
      const t = (ts - t0) / 1000, k = t % 10, merah = k >= 4.5 && k < 8;
      turn += Math.max(-0.02, Math.min(0.02, (merah ? 1 : 0) - turn));
      Scene.render(c, 0, t, { turn, light: merah ? 'red' : 'green' });
    };
    S.heroRaf = requestAnimationFrame(f);
  }
  function stopHero() { cancelAnimationFrame(S.heroRaf); S.heroRaf = 0; }

  $('#formMasuk').addEventListener('submit', async e => {
    e.preventDefault();
    S.kelas = $('#inKelas').value.trim().slice(0, 24);
    S.jumlah = Math.max(APP.minPemain, Math.min(APP.maksPemain, +$('#inJumlah').value || 2));
    if (!S.kelas) { toast('Isi nama regu / kelas dulu ya.'); return; }
    Sfx.init();
    tampil('s-id');
    await mulaiIdentifikasi();
  });

  // ================= layar 2: kenali pemain =================
  function pesanKamera(e) {
    const n = e && e.name;
    if (n === 'NotAllowedError' || n === 'SecurityError') return 'Izin kamera ditolak. Klik ikon gembok di address bar, izinkan kamera, lalu tekan "Coba Lagi".';
    if (n === 'NotFoundError' || n === 'OverconstrainedError') return 'Kamera tidak ditemukan. Sambungkan kamera lalu tekan "Coba Lagi".';
    if (n === 'NotReadableError') return 'Kamera sedang dipakai aplikasi lain. Tutup aplikasi itu lalu tekan "Coba Lagi".';
    return (e && e.message) || 'Kamera tidak bisa dibuka.';
  }

  async function mulaiIdentifikasi() {
    const token = ++S.token;
    S.players = []; renderSlot(); stopScan();
    $('#btnCobaKamera').hidden = true; $('#btnKunci').hidden = false; $('#btnKunci').disabled = true;
    $('#btnUlang').hidden = true; $('#btnLanjutArena').disabled = true;
    setStatus('Meminta izin kamera…');
    try { await Vision.mulaiKamera(); }
    catch (e) { setStatus('⚠️ ' + pesanKamera(e), 'err'); $('#btnCobaKamera').hidden = false; $('#idModel').textContent = '❌ Kamera mati'; return; }
    if (token !== S.token) return;
    Vision.tampilkanDi($('#vidId')); setAspek();
    if (!S.modelSiap) {
      $('#idModel').textContent = '⏳ Memuat…';
      const t0 = performance.now();
      const tm = setInterval(() => {
        const d = Math.round((performance.now() - t0) / 1000);
        setStatus('Memuat pengenal tubuh… ' + d + ' detik. Jika terlalu lama, tekan "Pakai Mode Zona".');
        if (d >= 6) $('#btnZona').hidden = false;
      }, 1000);
      await Vision.muatModel(m => setStatus(m));
      clearInterval(tm);
      if (Vision.paksa) return; // pemain sudah memilih Mode Zona sendiri
      S.modelSiap = true;
      if (token !== S.token) return;
    }
    $('#btnZona').hidden = Vision.mode !== 'pose' ? true : false;
    $('#idModel').textContent = Vision.mode === 'pose' ? '🧠 Mode Pintar' : '🟦 Mode Zona';
    if (Vision.mode === 'zona') toast('Mode Zona aktif: tiap pemain berdiri di lajurnya masing-masing.', 4500);
    $('#btnKunci').disabled = false;
    mulaiScan();
  }

  function mulaiScan() {
    stopScan();
    const cv = $('#ovId'), x = cv.getContext('2d');
    let lastTxt = '';
    const loop = () => {
      S.scanRaf = requestAnimationFrame(loop);
      if ((S.frame = (S.frame || 0) + 1) % 30 === 1) sizeCv(cv);
      x.clearRect(0, 0, cv.width, cv.height);
      if (!S.modelSiap || !Vision.stream) return;
      const orang = Vision.deteksi(S.jumlah);
      const w = cv.width, h = cv.height;
      if (Vision.mode === 'zona') {
        x.save(); x.strokeStyle = 'rgba(255,255,255,.6)'; x.setLineDash([10, 8]); x.lineWidth = 2; x.fillStyle = '#fff'; x.font = '700 ' + Math.round(h * 0.06) + 'px Fredoka, sans-serif';
        for (let i = 0; i < S.jumlah; i++) {
          const lx = i * w / S.jumlah;
          if (i > 0) { x.beginPath(); x.moveTo(lx, 0); x.lineTo(lx, h); x.stroke(); }
          x.fillText('Pemain ' + (i + 1), lx + 8, h * 0.08);
        }
        x.restore();
      } else {
        orang.forEach((o, i) => Vision.kotak(x, w, h, o.box, WARNA[i % 6], '#' + (i + 1) + (o.wajah ? '' : ' (wajah?)'), 3));
      }
      if (S.players.length) { setStatus('✅ Identitas terkunci. Ubah nama pemain di sebelah kanan bila perlu.', 'ok'); return; }
      let t;
      if (Vision.mode === 'zona') t = 'Berdiri di lajur masing-masing, lalu tekan "Kunci Identitas".';
      else if (orang.length === 0) t = 'Belum ada pemain terlihat. Mundur sedikit supaya kepala sampai pinggang masuk kamera.';
      else t = 'Terdeteksi ' + orang.length + ' dari ' + S.jumlah + ' pemain' + (orang.length === S.jumlah ? ' ✔ Siap dikunci!' : '. Beri jarak antar pemain dan mundur sedikit sampai semua terlihat dari kepala sampai pinggang.');
      if (t !== lastTxt) { lastTxt = t; setStatus(t); }
    };
    loop();
  }
  function stopScan() { cancelAnimationFrame(S.scanRaf); S.scanRaf = 0; }

  function bentukBadan(rasio) { const sw = 1 / Math.max(0.3, rasio); return sw < 0.75 ? 'Ramping' : sw < 0.92 ? 'Sedang' : 'Tegap'; }
  function hex(c) { return '#' + c.map(v => Math.round(v).toString(16).padStart(2, '0')).join(''); }

  function renderSlot() {
    const box = $('#slotList'); box.innerHTML = '';
    const n = S.players.length || S.jumlah;
    for (let i = 0; i < n; i++) {
      const p = S.players[i], d = document.createElement('div');
      d.className = 'slot' + (p ? ' terisi' : ''); d.style.setProperty('--c', WARNA[i % 6]);
      if (p) {
        d.innerHTML = '<img alt="Foto pemain"><div class="slot-info"><input maxlength="14" aria-label="Nama pemain"><div class="tag">' +
          '<span class="sw"></span><span class="bd"></span><span>😀 Wajah terekam</span></div></div>';
        d.querySelector('img').src = p.thumb;
        const inp = d.querySelector('input'); inp.value = p.nama;
        inp.addEventListener('input', () => { p.nama = inp.value.trim().slice(0, 14) || ('Pemain ' + (i + 1)); });
        d.querySelector('.sw').style.background = hex(p.sig.color);
        d.querySelector('.bd').textContent = Vision.mode === 'pose' ? 'Badan: ' + bentukBadan(p.sig.ratio) : 'Lajur ' + (i + 1);
      } else {
        d.innerHTML = '<div class="slot-kosong">Menunggu Pemain ' + (i + 1) + '…</div>';
      }
      box.appendChild(d);
    }
  }

  async function kunci() {
    if (S.kunciBusy) return;
    if (!S.modelSiap) { toast('Sebentar, kamera masih disiapkan. Atau tekan "Pakai Mode Zona".', 3500); return; }
    const pose = Vision.mode === 'pose';
    S.kunciBusy = true; $('#btnKunci').disabled = true;
    const hc = $('#hitungId');
    let berhasil = false;
    try {
      let awal = Vision.deteksi(S.jumlah);
      if (pose && awal.length < APP.minPemain) {
        setStatus('⚠️ Baru ' + awal.length + ' pemain terlihat. Minimal ' + APP.minPemain + ' pemain harus terlihat (kepala sampai pinggang).', 'err'); return;
      }
      for (let c = 3; c >= 1; c--) { hc.textContent = c; hc.classList.add('tampil'); Sfx.tik(); await sleep(800); }
      hc.classList.remove('tampil'); hc.textContent = '';

      // kumpulkan beberapa bingkai, lalu pakai jumlah orang yang paling sering muncul
      const frames = []; let lastFid = -1; const t0 = performance.now();
      while (frames.length < 10 && performance.now() - t0 < 8000) {
        await sleep(50);
        const o = Vision.deteksi(S.jumlah);
        if (!o.length || o[0].fid === lastFid) continue;
        lastFid = o[0].fid; frames.push(o);
      }
      let n = S.jumlah, samp = frames;
      if (pose) {
        const hit = {}; frames.forEach(f => { hit[f.length] = (hit[f.length] || 0) + 1; });
        n = +Object.keys(hit).sort((x, y) => hit[y] - hit[x])[0] || 0;
        samp = frames.filter(f => f.length === n);
        if (n > S.jumlah) { setStatus('⚠️ Terdeteksi ' + n + ' orang padahal pemain ' + S.jumlah + '. Yang bukan pemain harap menjauh dari kamera.', 'err'); return; }
        if (n < APP.minPemain) { setStatus('⚠️ Pemain belum terlihat jelas. Mundur sedikit dan pastikan ruangan terang.', 'err'); return; }
      }
      if (samp.length < 3) {
        setStatus('⚠️ Deteksi belum stabil (' + samp.length + ' bingkai). Komputer mungkin lambat: coba lagi, atau tekan "Pakai Mode Zona".', 'err');
        $('#btnZona').hidden = false; return;
      }
      const lastSamp = samp[samp.length - 1], pemain = [];
      for (let i = 0; i < n; i++) {
        let r = 0, g = 0, b = 0, ra = 0, cx = 0, cy = 0;
        samp.forEach(sm => { const o = sm[i]; r += o.color[0]; g += o.color[1]; b += o.color[2]; ra += o.ratio; cx += o.cx; cy += o.cy; });
        const k = samp.length;
        pemain.push({
          slot: i, nama: 'Pemain ' + (i + 1), warna: WARNA[i % 6], thumb: Vision.potongKepala(lastSamp[i]),
          sig: { color: [r / k, g / k, b / k], ratio: ra / k }, pos: { x: cx / k, y: cy / k }
        });
      }
      S.players = pemain; S.jumlah = n; berhasil = true;
      renderSlot();
      $('#btnKunci').hidden = true; $('#btnUlang').hidden = false; $('#btnLanjutArena').disabled = false;
      setStatus('✅ ' + n + ' pemain terkunci! Tekan "Pilih Arena ➜" untuk lanjut.', 'ok');
      toast('✅ ' + n + ' pemain terkunci. Lanjut pilih arena!', 3500);
      try { Sfx.mulai(0); } catch (e) { /* abaikan */ }
    } catch (e) {
      console.error(e); setStatus('⚠️ Terjadi masalah saat mengunci: ' + e.message + '. Coba lagi.', 'err');
    } finally {
      hc.classList.remove('tampil'); hc.textContent = '';
      S.kunciBusy = false;
      if (!berhasil) $('#btnKunci').disabled = false;
    }
  }

  $('#btnZona').addEventListener('click', () => {
    Vision.paksa = true; Vision.mode = 'zona'; Vision.terakhir = null;
    S.modelSiap = true; S.players = []; renderSlot();
    $('#idModel').textContent = '🟦 Mode Zona'; $('#btnKunci').disabled = false; $('#btnKunci').hidden = false;
    $('#btnUlang').hidden = true; $('#btnZona').hidden = true;
    toast('Mode Zona: layar dibagi ' + S.jumlah + ' lajur. Tiap pemain berdiri di lajurnya, lalu tekan Kunci.', 5000);
    if (!S.scanRaf) mulaiScan();
  });
  $('#btnKunci').addEventListener('click', kunci);
  $('#btnUlang').addEventListener('click', () => {
    S.players = []; renderSlot();
    $('#btnKunci').hidden = false; $('#btnKunci').disabled = false; $('#btnUlang').hidden = true; $('#btnLanjutArena').disabled = true;
  });
  $('#btnCobaKamera').addEventListener('click', mulaiIdentifikasi);
  $('#btnIdKeluar').addEventListener('click', keluarSemua);
  $('#btnLanjutArena').addEventListener('click', () => { if (S.players.length) tampil('s-arena'); });

  // ================= layar 3: arena =================
  function bangunArena() {
    const g = $('#arenaGrid'); g.innerHTML = '';
    Scene.ARENAS.forEach((a, i) => {
      const d = document.createElement('button');
      d.type = 'button'; d.className = 'arena-kartu' + (i === S.arena ? ' dipilih' : '');
      d.innerHTML = '<canvas width="400" height="225"></canvas><div class="arena-info"><b></b><span></span></div>';
      d.querySelector('b').textContent = a.ikon + ' ' + a.nama;
      d.querySelector('span').textContent = a.desk;
      d.addEventListener('click', () => { S.arena = i; $$('.arena-kartu').forEach((el, k) => el.classList.toggle('dipilih', k === i)); });
      g.appendChild(d);
      try { Scene.preview(d.querySelector('canvas'), i); } catch (e) { /* abaikan */ }
    });
  }
  $('#btnArenaKembali').addEventListener('click', async () => {
    tampil('s-id'); Vision.tampilkanDi($('#vidId')); setAspek(); renderSlot();
    if (S.players.length) { $('#btnKunci').hidden = true; $('#btnUlang').hidden = false; $('#btnLanjutArena').disabled = false; }
    mulaiScan();
  });
  $('#btnMulai').addEventListener('click', () => {
    let m = parseFloat($('#inMenit').value);
    if (isNaN(m)) m = APP.durasiDefault / 60;
    m = Math.max(APP.durasiMin / 60, Math.min(APP.durasiMax / 60, m));
    $('#inMenit').value = m; S.menit = m;
    const kp = document.querySelector('input[name="kep"]:checked'); S.kepekaan = kp ? kp.value : 'normal';
    mulaiGame();
  });

  // ================= layar 4: permainan =================
  let bannerT = 0;
  function banner(teks, kelas, ms) {
    const b = $('#banner'); b.textContent = teks; b.className = 'banner tampil b-' + kelas;
    clearTimeout(bannerT); bannerT = setTimeout(() => { b.className = 'banner'; }, ms || 1200);
  }
  function chips(pl) {
    const w = $('#chips');
    if (S.chipsN !== pl.length || w.children.length !== pl.length) {
      w.innerHTML = ''; S.chipsN = pl.length;
      pl.forEach((p, i) => {
        const d = document.createElement('div'); d.className = 'chip'; d.id = 'chip' + i; d.style.setProperty('--c', p.warna);
        d.innerHTML = '<img alt=""><div class="cinfo"><b></b><span class="cst">Aman ✔</span><div class="meter"><i></i></div></div>';
        d.querySelector('img').src = p.thumb; d.querySelector('b').textContent = p.nama; w.appendChild(d);
      });
    }
    pl.forEach((p, i) => {
      const d = w.children[i]; if (!d) return;
      d.classList.toggle('gugur', !p.hidup); d.classList.toggle('bahaya', p.hidup && p.meter > 0.6); d.classList.toggle('diam', p.hidup && p.peringatan);
      d.querySelector('.cst').textContent = !p.hidup ? '❌ ' + p.alasan : p.peringatan ? '⚠️ Ayo bergerak!' : p.hilang > 1 ? '❓ Tidak terlihat' : 'Aman ✔';
      d.querySelector('.meter i').style.width = Math.round(Math.min(1, p.meter) * 100) + '%';
    });
  }
  function lagu(t) { const e = $('#hudLagu'); if (e) e.textContent = t ? '🎵 ' + t : ''; }
  function hud(h) {
    $('#hudWaktu').textContent = mmss(h.sisa);
    $('#hudWaktu').classList.toggle('kritis', h.sisa <= 10);
    $('#hudSisa').textContent = '👥 Pemain bertahan: ' + h.hidup + '/' + h.total;
    const b = $('#hudLampu');
    b.textContent = h.light === 'green' ? '🟢 LAMPU HIJAU' : h.light === 'red' ? '🔴 LAMPU MERAH' : h.fase === 'hitung' ? '⏳ BERSIAP' : '🏁 SELESAI';
    b.className = 'lampu-badge ' + (h.light === 'green' ? 'hijau' : h.light === 'red' ? 'merah' : '');
  }

  function mulaiGame() {
    tampil('s-game');
    Vision.tampilkanDi($('#vidGame')); setAspek();
    $('#hudArena').textContent = Scene.ARENAS[S.arena].ikon + ' ' + Scene.ARENAS[S.arena].nama;
    $('#btnSuara').textContent = Sfx.muted ? '🔇' : '🔊';
    S.chipsN = -1;
    Game.mulai({
      kelas: S.kelas, players: S.players, arena: S.arena, durasi: Math.round(S.menit * 60), kepekaan: S.kepekaan,
      canvas: $('#stage'), ov: $('#ovGame'), ui: { banner, chips, hud, lagu, selesai: tampilHasil }
    });
  }

  $('#btnSuara').addEventListener('click', () => { $('#btnSuara').textContent = Sfx.toggleMute() ? '🔇' : '🔊'; });
  function layarPenuh() {
    const d = document, el = d.documentElement;
    if (d.fullscreenElement || d.webkitFullscreenElement) { (d.exitFullscreen || d.webkitExitFullscreen).call(d); return; }
    const f = el.requestFullscreen || el.webkitRequestFullscreen;
    if (!f) { toast('Browser ini tidak mendukung layar penuh. Di iPhone: Bagikan → Tambah ke Layar Utama.', 4500); return; }
    Promise.resolve(f.call(el)).catch(() => toast('Layar penuh tidak bisa dibuka.'));
  }
  $('#btnFull').addEventListener('click', layarPenuh);
  $('#btnFullGlobal').addEventListener('click', layarPenuh);
  $('#btnKeArena').addEventListener('click', () => {
    konfirmasi('Kembali ke pilih arena? Permainan yang sedang berjalan akan diulang dari awal.', () => { Game.berhenti(); tampil('s-arena'); });
  });
  $('#btnKeluarGame').addEventListener('click', () => {
    konfirmasi('Keluar dari permainan? Semua progres akan direset.', keluarSemua);
  });

  function keluarSemua() {
    S.token++; Game.berhenti(); stopScan();
    if (document.fullscreenElement) { try { document.exitFullscreen(); } catch (e) { /* abaikan */ } }
    Vision.hentikanKamera(); Vision.paksa = false; if (Vision.landmarker) Vision.mode = 'pose'; S.players = []; S.kelas = ''; S.hasil = null;
    $('#formMasuk').reset(); tampil('s-masuk');
  }

  // ================= layar 5: peringkat =================
  const MEDALI = ['🥇', '🥈', '🥉'];
  function tampilHasil(h) {
    S.hasil = h; tampil('s-hasil');
    $('#hasilInfo').textContent = (h.sebab === 'tinggal1' ? 'Tinggal satu pemain tersisa!' : h.sebab === 'waktu' ? 'Waktu habis!' : 'Permainan selesai!') +
      ' • Arena: ' + Scene.ARENAS[h.arena].nama + ' • Lama bermain ' + mmss(h.total);
    const pod = $('#podium'); pod.innerHTML = '';
    [1, 0, 2].forEach(idx => {
      const p = h.pemain[idx]; if (!p) return;
      const d = document.createElement('div'); d.className = 'pod pod' + (idx + 1); d.style.setProperty('--c', p.warna);
      d.innerHTML = '<img alt=""><div class="medal"></div><b></b><span></span>';
      d.querySelector('img').src = p.thumb; d.querySelector('.medal').textContent = MEDALI[idx];
      d.querySelector('b').textContent = p.nama; d.querySelector('span').textContent = p.skor + ' poin';
      pod.appendChild(d);
    });
    const ol = $('#rankList'); ol.innerHTML = '';
    h.pemain.forEach(p => {
      const li = document.createElement('li'); li.style.setProperty('--c', p.warna);
      li.innerHTML = '<span class="no"></span><img alt=""><div class="rn"><b></b><small></small></div><span class="sk"></span>';
      li.querySelector('.no').textContent = '#' + p.peringkat; li.querySelector('img').src = p.thumb;
      li.querySelector('b').textContent = p.nama;
      li.querySelector('small').textContent = p.selamat ? '✅ Bertahan sampai akhir' : '❌ ' + p.alasan + ' (' + mmss(p.bertahan) + ')';
      li.querySelector('.sk').textContent = p.skor;
      ol.appendChild(li);
    });
    simpanDanMuatPapan(h);
  }

  async function simpanDanMuatPapan(h) {
    const si = $('#simpanInfo'); si.textContent = '';
    if (Api.aktif()) {
      si.textContent = '☁️ Menyimpan hasil…';
      const r = await Api.simpanSesi({
        kelas: h.kelas, arena: Scene.ARENAS[h.arena].nama, durasiDetik: h.total, sebab: h.sebab,
        pemain: h.pemain.map(p => ({ nama: p.nama, peringkat: p.peringkat, skor: p.skor, status: p.selamat ? 'bertahan' : 'tereliminasi', alasan: p.alasan, bertahan: p.bertahan }))
      });
      si.textContent = r.success ? '☁️ Hasil tersimpan di papan juara.' : '⚠️ Hasil belum tersimpan (' + (r.message || 'server tidak terjangkau') + '). Game tetap bisa dimainkan.';
    } else {
      si.textContent = 'ℹ️ Papan juara online belum aktif (GAS_URL belum diisi).';
    }
    const ol = $('#papanJuara'); ol.innerHTML = '';
    const r2 = await Api.ambilPapanJuara();
    if (r2.success && r2.data && r2.data.length) {
      r2.data.slice(0, 5).forEach((x, i) => {
        const li = document.createElement('li');
        li.textContent = (MEDALI[i] || (i + 1) + '.') + ' ' + x.nama + ' — ' + x.skor + ' poin (' + x.kelas + ')';
        ol.appendChild(li);
      });
    } else {
      const li = document.createElement('li'); li.className = 'kosong';
      li.textContent = Api.aktif() ? 'Belum ada data.' : 'Hubungkan GAS_URL untuk melihat papan juara.';
      ol.appendChild(li);
    }
  }

  $('#btnMainLagi').addEventListener('click', mulaiGame);
  $('#btnPilihArena').addEventListener('click', () => tampil('s-arena'));
  $('#btnHasilKeluar').addEventListener('click', keluarSemua);

  function ikonFull() {
    const aktif = !!(document.fullscreenElement || document.webkitFullscreenElement);
    $('#btnFull').firstChild.textContent = aktif ? '🗗 ' : '⛶ ';
    $('#btnFullGlobal').textContent = aktif ? '🗗' : '⛶';
    $('#btnFullGlobal').title = aktif ? 'Keluar dari layar penuh' : 'Layar penuh';
  }
  document.addEventListener('fullscreenchange', ikonFull);
  document.addEventListener('webkitfullscreenchange', ikonFull);

  // ================= mulai =================
  async function init() {
    bangunArena(); mulaiHero();
    const r = await Api.ambilKonfigurasi();
    if (r && r.success && r.data) {
      APP.durasiDefault = r.data.durasiDefault || APP.durasiDefault;
      APP.durasiMin = r.data.durasiMin || APP.durasiMin;
      APP.durasiMax = r.data.durasiMax || APP.durasiMax;
      S.menit = APP.durasiDefault / 60; $('#inMenit').value = S.menit;
      $('#inMenit').min = APP.durasiMin / 60; $('#inMenit').max = APP.durasiMax / 60;
      const kp = document.querySelector('input[name="kep"][value="' + r.data.kepekaan + '"]'); if (kp) kp.checked = true;
    }
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { /* font siap */ });
  init();
})();
