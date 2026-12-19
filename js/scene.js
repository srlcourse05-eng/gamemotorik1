/* scene.js — menggambar 6 arena, boneka raksasa, dan lampu lalu lintas memakai Canvas 2D.
   Tidak ada gambar eksternal: semua dibuat lewat kode, jadi ringan & tidak ada risiko hak cipta. */
const Scene = (() => {
  'use strict';
  const W = 1280, H = 720, HZ = 420;          // ukuran kanvas logis & garis cakrawala
  const WX = 200, WY = 140, WW = 880, WH = 280; // posisi tembok
  const TAU = Math.PI * 2;

  const ARENAS = [
    { nama: 'Lapangan Sekolah', ikon: '🏫', desk: 'Tembok bata sekolah di bawah langit cerah.' },
    { nama: 'Hutan Pinus Ajaib', ikon: '🌲', desk: 'Tembok batu berlumut di tengah hutan pinus.' },
    { nama: 'Pantai Senja', ikon: '🏖️', desk: 'Tembok karang di tepi laut saat matahari terbenam.' },
    { nama: 'Kota Malam Neon', ikon: '🌃', desk: 'Tembok beton berlampu neon dan bulan purnama.' },
    { nama: 'Gurun Piramida', ikon: '🏜️', desk: 'Tembok batu pasir di bawah terik matahari gurun.' },
    { nama: 'Kutub Salju', ikon: '❄️', desk: 'Tembok es dengan langit aurora dan salju turun.' }
  ];

  // ---------- util ----------
  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function grad(c, x0, y0, x1, y1, stops) {
    const g = c.createLinearGradient(x0, y0, x1, y1);
    stops.forEach(s => g.addColorStop(s[0], s[1]));
    return g;
  }
  function mk() { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; }
  function rr(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }
  function blocks(c, x, y, w, h, bw, bh, pal, seed, mortar) {
    const r = rng(seed);
    c.fillStyle = mortar; c.fillRect(x, y, w, h);
    const rows = Math.ceil(h / bh);
    for (let j = 0; j < rows; j++) {
      const off = (j % 2) * bw / 2, by = y + j * bh, by1 = Math.min(by + bh, y + h);
      for (let i = -1; i < Math.ceil(w / bw) + 1; i++) {
        const bx = x + i * bw - off;
        const x0 = Math.max(bx, x), x1 = Math.min(bx + bw, x + w);
        if (x1 <= x0 + 2) continue;
        c.fillStyle = pal[Math.floor(r() * pal.length)];
        c.fillRect(x0 + 1, by + 1, x1 - x0 - 2, by1 - by - 2);
        c.fillStyle = 'rgba(255,255,255,.08)'; c.fillRect(x0 + 1, by + 1, x1 - x0 - 2, 3);
        c.fillStyle = 'rgba(0,0,0,.14)'; c.fillRect(x0 + 1, by1 - 4, x1 - x0 - 2, 3);
      }
    }
  }
  function wallFinish(c, cap) {
    c.fillStyle = grad(c, 0, WY, 0, WY + WH, [[0, 'rgba(0,0,0,.28)'], [.5, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.38)']]);
    c.fillRect(WX, WY, WW, WH);
    c.fillStyle = grad(c, WX, 0, WX + WW, 0, [[0, 'rgba(0,0,0,.4)'], [.14, 'rgba(0,0,0,0)'], [.86, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.4)']]);
    c.fillRect(WX, WY, WW, WH);
    c.fillStyle = cap; c.fillRect(WX - 16, WY - 20, WW + 32, 22);
    c.fillStyle = 'rgba(255,255,255,.3)'; c.fillRect(WX - 16, WY - 20, WW + 32, 4);
    c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(WX - 16, WY, WW + 32, 6);
    c.fillStyle = grad(c, 0, WY + WH, 0, WY + WH + 46, [[0, 'rgba(0,0,0,.5)'], [1, 'rgba(0,0,0,0)']]);
    c.fillRect(WX - 16, WY + WH, WW + 32, 46);
  }
  function groundLines(c, col, a) {
    c.save(); c.strokeStyle = col; c.globalAlpha = a; c.lineWidth = 2;
    for (let i = -8; i <= 8; i++) { c.beginPath(); c.moveTo(640 + i * 30, HZ); c.lineTo(640 + i * 270, H); c.stroke(); }
    for (let k = 1; k <= 8; k++) { const y = HZ + Math.pow(k / 8, 2.2) * (H - HZ); c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
    c.restore();
  }
  function pine(c, x, base, h, c1, c2) {
    const w = h * 0.42;
    c.fillStyle = '#4b3320'; c.fillRect(x - h * 0.03, base - h * 0.14, h * 0.06, h * 0.14);
    for (let i = 0; i < 4; i++) {
      const ty = base - h * 0.1 - i * h * 0.2, tw = w * (1 - i * 0.2);
      c.fillStyle = i % 2 ? c1 : c2;
      c.beginPath(); c.moveTo(x, ty - h * 0.34); c.lineTo(x - tw / 2, ty); c.lineTo(x + tw / 2, ty); c.closePath(); c.fill();
    }
  }
  function palm(c, x, base, h, lean) {
    c.strokeStyle = '#2a1a10'; c.lineWidth = h * 0.05; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x, base); c.quadraticCurveTo(x + lean * 0.2, base - h * 0.6, x + lean, base - h); c.stroke();
    const tx = x + lean, ty = base - h;
    c.fillStyle = '#14301c';
    for (let i = 0; i < 7; i++) {
      c.save(); c.translate(tx, ty); c.rotate(-Math.PI / 2 + (i - 3) * 0.55);
      c.beginPath(); c.ellipse(h * 0.2, 0, h * 0.24, h * 0.05, 0, 0, TAU); c.fill(); c.restore();
    }
  }
  function cloud(c, x, y, s, col) {
    c.fillStyle = col;
    [[0, 0, 34], [30, -14, 40], [66, -4, 32], [96, 6, 26], [-28, 8, 24]].forEach(p => {
      c.beginPath(); c.arc(x + p[0] * s, y + p[1] * s, p[2] * s, 0, TAU); c.fill();
    });
  }
  function pyramid(c, x, base, w, h) {
    c.fillStyle = '#d9a95a'; c.beginPath(); c.moveTo(x - w / 2, base); c.lineTo(x, base - h); c.lineTo(x + w / 2, base); c.closePath(); c.fill();
    c.fillStyle = '#b58236'; c.beginPath(); c.moveTo(x, base - h); c.lineTo(x + w / 2, base); c.lineTo(x + w * 0.1, base); c.closePath(); c.fill();
  }
  function clipWall(c, fn) { c.save(); c.beginPath(); c.rect(WX, WY, WW, WH); c.clip(); fn(); c.restore(); }

  // ---------- 6 arena: lapisan belakang (langit) & depan (tanah + tembok) ----------
  const BG = [
    // 0 — Lapangan Sekolah
    {
      back(c) {
        c.fillStyle = grad(c, 0, 0, 0, HZ, [[0, '#3da5ff'], [.7, '#9ad7ff'], [1, '#dff4ff']]); c.fillRect(0, 0, W, HZ);
        const g = c.createRadialGradient(1050, 110, 10, 1050, 110, 230);
        g.addColorStop(0, 'rgba(255,250,210,1)'); g.addColorStop(.25, 'rgba(255,240,170,.55)'); g.addColorStop(1, 'rgba(255,240,170,0)');
        c.fillStyle = g; c.fillRect(780, 0, 500, 360);
        c.fillStyle = '#fffbe0'; c.beginPath(); c.arc(1050, 110, 34, 0, TAU); c.fill();
        c.fillStyle = '#86c995'; c.beginPath(); c.moveTo(0, HZ);
        for (let x = 0; x <= W; x += 20) c.lineTo(x, HZ - 50 - 26 * Math.sin(x * .008 + 1) - 12 * Math.sin(x * .023)); c.lineTo(W, HZ); c.fill();
        c.fillStyle = '#5fae6e'; c.beginPath(); c.moveTo(0, HZ);
        for (let x = 0; x <= W; x += 20) c.lineTo(x, HZ - 22 - 14 * Math.sin(x * .013 + 2)); c.lineTo(W, HZ); c.fill();
      },
      front(c) {
        c.fillStyle = grad(c, 0, HZ, 0, H, [[0, '#4fae4a'], [1, '#256f2c']]); c.fillRect(0, HZ, W, H - HZ);
        for (let i = 0; i < 10; i++) {
          c.fillStyle = i % 2 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.06)';
          const y0 = HZ + Math.pow(i / 10, 2) * (H - HZ), y1 = HZ + Math.pow((i + 1) / 10, 2) * (H - HZ);
          c.fillRect(0, y0, W, y1 - y0);
        }
        groundLines(c, '#ffffff', .16);
        c.fillStyle = '#5a3a1e'; c.fillRect(72, 250, 26, 175);
        [[85, 230, 74, '#2f8f3e'], [40, 262, 56, '#287a35'], [130, 264, 58, '#2c8539'], [85, 188, 52, '#3aa24a']].forEach(p => {
          c.fillStyle = p[3]; c.beginPath(); c.arc(p[0], p[1], p[2], 0, TAU); c.fill();
        });
        c.fillStyle = 'rgba(255,255,255,.12)'; c.beginPath(); c.arc(70, 205, 30, 0, TAU); c.fill();
        c.fillStyle = '#d0d6dd'; c.fillRect(1180, 120, 8, 305);
        c.fillStyle = '#e8202f'; c.fillRect(1188, 124, 64, 20); c.fillStyle = '#ffffff'; c.fillRect(1188, 144, 64, 20);
        blocks(c, WX, WY, WW, WH, 70, 32, ['#b5523b', '#a84632', '#c05d44', '#9e402d', '#b94d38'], 11, '#d9c9b2');
        c.fillStyle = '#2e8b57'; c.fillRect(WX, WY + WH - 46, WW, 46);
        c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(WX, WY + WH - 46, WW, 4);
        wallFinish(c, '#cfc3b4');
      }
    },
    // 1 — Hutan Pinus Ajaib
    {
      back(c) {
        c.fillStyle = grad(c, 0, 0, 0, HZ, [[0, '#0a2230'], [.6, '#1e5a4c'], [1, '#3e8a63']]); c.fillRect(0, 0, W, HZ);
        for (let i = 0; i < 5; i++) {
          const x = 300 + i * 170; c.fillStyle = 'rgba(255,246,190,.10)';
          c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 70, 0); c.lineTo(x + 250, HZ); c.lineTo(x + 120, HZ); c.fill();
        }
        const r = rng(5); for (let i = 0; i < 26; i++) pine(c, i * 52 + r() * 20, HZ + 6, 120 + r() * 60, '#12402f', '#0e3326');
      },
      front(c) {
        c.fillStyle = grad(c, 0, HZ, 0, H, [[0, '#1d4a2b'], [1, '#0d2616']]); c.fillRect(0, HZ, W, H - HZ);
        groundLines(c, '#9be8b0', .08);
        const r = rng(9);
        for (let i = 0; i < 90; i++) {
          c.fillStyle = ['rgba(120,170,60,.35)', 'rgba(170,120,40,.3)', 'rgba(60,110,50,.4)'][i % 3];
          c.beginPath(); c.ellipse(r() * W, HZ + 10 + r() * (H - HZ), 6 + r() * 12, 2 + r() * 4, 0, 0, TAU); c.fill();
        }
        pine(c, 70, HZ + 70, 440, '#14532f', '#0f4026'); pine(c, 175, HZ + 34, 300, '#176238', '#11492b');
        pine(c, 1210, HZ + 70, 450, '#14532f', '#0f4026'); pine(c, 1100, HZ + 34, 310, '#176238', '#11492b');
        blocks(c, WX, WY, WW, WH, 96, 46, ['#6f7d72', '#5f6e63', '#7c8b7e', '#56645a'], 21, '#2c3a31');
        clipWall(c, () => {
          const q = rng(8);
          for (let i = 0; i < 60; i++) {
            c.fillStyle = 'rgba(70,150,60,' + (0.25 + q() * 0.3) + ')';
            c.beginPath(); c.ellipse(WX + q() * WW, WY + q() * 90, 20 + q() * 40, 8 + q() * 14, 0, 0, TAU); c.fill();
          }
          c.strokeStyle = '#2d8a3c'; c.lineWidth = 4;
          for (let i = 0; i < 8; i++) {
            const x = WX + 60 + i * 105;
            c.beginPath(); c.moveTo(x, WY); c.bezierCurveTo(x + 20, WY + 60, x - 20, WY + 120, x + 10, WY + 170 + q() * 60); c.stroke();
          }
        });
        wallFinish(c, '#4d5c51');
      }
    },
    // 2 — Pantai Senja
    {
      back(c) {
        c.fillStyle = grad(c, 0, 0, 0, 340, [[0, '#241a4f'], [.35, '#a23a7d'], [.7, '#ff7f50'], [1, '#ffd08a']]); c.fillRect(0, 0, W, 340);
        const g = c.createRadialGradient(1000, 330, 10, 1000, 330, 260);
        g.addColorStop(0, 'rgba(255,240,180,1)'); g.addColorStop(.3, 'rgba(255,170,90,.6)'); g.addColorStop(1, 'rgba(255,130,80,0)');
        c.fillStyle = g; c.fillRect(700, 80, 580, 300);
        c.fillStyle = '#fff3c4'; c.beginPath(); c.arc(1000, 330, 62, Math.PI, 0); c.fill();
        c.fillStyle = grad(c, 0, 330, 0, HZ, [[0, '#2a3c78'], [1, '#10224a']]); c.fillRect(0, 330, W, HZ - 330);
        for (let i = 0; i < 9; i++) { c.fillStyle = 'rgba(255,200,120,.38)'; const w = 150 - i * 14; c.fillRect(1000 - w / 2, 336 + i * 9, w, 3); }
      },
      front(c) {
        c.fillStyle = grad(c, 0, HZ, 0, H, [[0, '#e6c28a'], [1, '#bf934f']]); c.fillRect(0, HZ, W, H - HZ);
        groundLines(c, '#7a5a2a', .13);
        const r = rng(3);
        for (let i = 0; i < 50; i++) { c.fillStyle = 'rgba(255,255,255,.22)'; c.beginPath(); c.ellipse(r() * W, HZ + 20 + r() * 280, 4 + r() * 6, 2 + r() * 3, 0, 0, TAU); c.fill(); }
        palm(c, 90, HZ + 80, 320, 60); palm(c, 175, HZ + 50, 230, -30);
        palm(c, 1190, HZ + 80, 330, -70); palm(c, 1105, HZ + 44, 225, 40);
        blocks(c, WX, WY, WW, WH, 110, 60, ['#6b5a4c', '#7a6857', '#5c4d41', '#84705c'], 31, '#3a2f27');
        clipWall(c, () => {
          const q = rng(12);
          for (let i = 0; i < 70; i++) { c.fillStyle = 'rgba(230,220,200,.3)'; c.beginPath(); c.arc(WX + q() * WW, WY + q() * WH, 2 + q() * 4, 0, TAU); c.fill(); }
        });
        wallFinish(c, '#8d7a66');
      }
    },
    // 3 — Kota Malam Neon
    {
      back(c) {
        c.fillStyle = grad(c, 0, 0, 0, HZ, [[0, '#040a20'], [1, '#22336b']]); c.fillRect(0, 0, W, HZ);
        const r = rng(200);
        for (let i = 0; i < 90; i++) { c.fillStyle = 'rgba(255,255,255,' + (0.3 + r() * 0.6) + ')'; c.fillRect(r() * W, r() * 260, 2, 2); }
        const g = c.createRadialGradient(210, 100, 10, 210, 100, 170);
        g.addColorStop(0, 'rgba(255,250,220,.95)'); g.addColorStop(.3, 'rgba(200,220,255,.35)'); g.addColorStop(1, 'rgba(200,220,255,0)');
        c.fillStyle = g; c.fillRect(0, 0, 420, 300);
        c.fillStyle = '#fffbe8'; c.beginPath(); c.arc(210, 100, 40, 0, TAU); c.fill();
        c.fillStyle = 'rgba(200,205,225,.5)'; c.beginPath(); c.arc(196, 90, 9, 0, TAU); c.arc(226, 112, 7, 0, TAU); c.fill();
        let x = -10;
        while (x < W) {
          const bw = 60 + r() * 60, bh = 120 + r() * 190;
          c.fillStyle = r() > .5 ? '#0b1233' : '#101a42'; c.fillRect(x, HZ - bh, bw, bh);
          for (let wy = HZ - bh + 14; wy < HZ - 16; wy += 22) for (let wx = x + 9; wx < x + bw - 12; wx += 18) {
            if (r() > .55) { c.fillStyle = r() > .7 ? 'rgba(120,230,255,.85)' : 'rgba(255,214,110,.85)'; c.fillRect(wx, wy, 8, 12); }
          }
          x += bw + 4;
        }
      },
      front(c) {
        c.fillStyle = grad(c, 0, HZ, 0, H, [[0, '#2b2f42'], [1, '#101320']]); c.fillRect(0, HZ, W, H - HZ);
        groundLines(c, '#48d8ff', .12);
        [[110, 150], [1170, 150]].forEach(p => {
          c.fillStyle = '#20242f'; c.fillRect(p[0] - 5, HZ - 130, 10, 270);
          const g = c.createRadialGradient(p[0], HZ - 140, 4, p[0], HZ - 140, 130);
          g.addColorStop(0, 'rgba(255,225,140,.9)'); g.addColorStop(1, 'rgba(255,225,140,0)');
          c.fillStyle = g; c.fillRect(p[0] - 140, HZ - 280, 280, 280);
          c.fillStyle = '#fff1b8'; c.beginPath(); c.arc(p[0], HZ - 140, 14, 0, TAU); c.fill();
        });
        blocks(c, WX, WY, WW, WH, 120, 60, ['#5a6070', '#656b7c', '#4f5566', '#6b7185'], 41, '#2b2f3c');
        c.save();
        c.shadowColor = '#ff3df2'; c.shadowBlur = 22; c.strokeStyle = '#ff7cf7'; c.lineWidth = 6;
        c.beginPath(); c.moveTo(WX + 30, WY + 40); c.lineTo(WX + WW - 30, WY + 40); c.stroke();
        c.shadowColor = '#27e7ff'; c.strokeStyle = '#7af2ff';
        c.beginPath(); c.moveTo(WX + 30, WY + WH - 56); c.lineTo(WX + WW - 30, WY + WH - 56); c.stroke();
        c.beginPath(); c.arc(WX + WW - 110, WY + 120, 36, 0, TAU); c.stroke();
        c.beginPath(); c.arc(WX + 110, WY + 120, 36, 0, TAU); c.stroke();
        c.restore();
        wallFinish(c, '#7a8196');
      }
    },
    // 4 — Gurun Piramida
    {
      back(c) {
        c.fillStyle = grad(c, 0, 0, 0, HZ, [[0, '#1f8fe0'], [.6, '#8fd0f2'], [1, '#ffe7b0']]); c.fillRect(0, 0, W, HZ);
        const g = c.createRadialGradient(220, 120, 10, 220, 120, 260);
        g.addColorStop(0, 'rgba(255,255,230,1)'); g.addColorStop(.25, 'rgba(255,235,150,.6)'); g.addColorStop(1, 'rgba(255,235,150,0)');
        c.fillStyle = g; c.fillRect(0, 0, 520, 400);
        c.fillStyle = '#fffbe8'; c.beginPath(); c.arc(220, 120, 44, 0, TAU); c.fill();
        pyramid(c, 120, HZ - 8, 260, 190); pyramid(c, 1160, HZ - 8, 220, 160); pyramid(c, 1000, HZ - 8, 120, 85);
        ['#e8c07a', '#dcae60'].forEach((col, k) => {
          c.fillStyle = col; c.beginPath(); c.moveTo(0, HZ);
          for (let x = 0; x <= W; x += 20) c.lineTo(x, HZ - 30 - k * 14 - 18 * Math.sin(x * .007 + k * 2)); c.lineTo(W, HZ); c.fill();
        });
      },
      front(c) {
        c.fillStyle = grad(c, 0, HZ, 0, H, [[0, '#e9c27b'], [1, '#bd8841']]); c.fillRect(0, HZ, W, H - HZ);
        groundLines(c, '#8a5a1e', .12);
        c.strokeStyle = 'rgba(140,90,30,.25)'; c.lineWidth = 3;
        for (let i = 0; i < 12; i++) { const y = HZ + 30 + i * 26; c.beginPath(); c.arc(300 + (i % 4) * 230, y + 400, 420, Math.PI * 1.2, Math.PI * 1.45); c.stroke(); }
        [[90, 260], [1195, 280]].forEach(p => {
          c.fillStyle = '#2f7a3b'; rr(c, p[0] - 14, p[1], 28, 190, 14); c.fill();
          rr(c, p[0] - 46, p[1] + 50, 18, 70, 9); c.fill(); c.fillRect(p[0] - 46, p[1] + 100, 36, 14);
          rr(c, p[0] + 28, p[1] + 30, 18, 70, 9); c.fill(); c.fillRect(p[0] + 8, p[1] + 80, 36, 14);
        });
        blocks(c, WX, WY, WW, WH, 120, 56, ['#d6a85f', '#cf9f52', '#dcb06a', '#c8984c'], 51, '#8c6a35');
        clipWall(c, () => {
          c.strokeStyle = 'rgba(90,55,20,.65)'; c.lineWidth = 4; c.lineCap = 'round';
          for (let k = 0; k < 4; k++) {
            const x = WX + 110 + k * 210;
            c.beginPath(); c.ellipse(x, WY + 70, 26, 12, 0, 0, TAU); c.stroke(); c.beginPath(); c.arc(x, WY + 70, 5, 0, TAU); c.stroke();
            c.beginPath(); c.arc(x, WY + 150, 12, 0, TAU); c.moveTo(x, WY + 162); c.lineTo(x, WY + 200); c.moveTo(x - 16, WY + 176); c.lineTo(x + 16, WY + 176); c.stroke();
            c.beginPath(); c.moveTo(x - 30, WY + 235); for (let z = 0; z < 6; z++) c.lineTo(x - 30 + z * 12, WY + 235 + (z % 2 ? 12 : 0)); c.stroke();
          }
        });
        wallFinish(c, '#e2bf85');
      }
    },
    // 5 — Kutub Salju
    {
      back(c) {
        c.fillStyle = grad(c, 0, 0, 0, HZ, [[0, '#050c24'], [.55, '#0f3055'], [1, '#2c6c86']]); c.fillRect(0, 0, W, HZ);
        const r = rng(60); for (let i = 0; i < 70; i++) { c.fillStyle = 'rgba(255,255,255,' + (0.3 + r() * 0.6) + ')'; c.fillRect(r() * W, r() * 240, 2, 2); }
        c.fillStyle = '#9db8d6'; c.beginPath(); c.moveTo(0, HZ);
        for (let x = 0; x <= W; x += 80) { c.lineTo(x + 40, HZ - 90 - r() * 80); c.lineTo(x + 80, HZ - 20); } c.lineTo(W, HZ); c.fill();
        c.fillStyle = '#e6f0fb'; c.beginPath(); c.moveTo(0, HZ);
        for (let x = 0; x <= W; x += 110) { c.lineTo(x + 55, HZ - 60 - r() * 60); c.lineTo(x + 110, HZ - 10); } c.lineTo(W, HZ); c.fill();
      },
      front(c) {
        c.fillStyle = grad(c, 0, HZ, 0, H, [[0, '#f1f8ff'], [1, '#b0cde6']]); c.fillRect(0, HZ, W, H - HZ);
        groundLines(c, '#6a90b6', .12);
        c.fillStyle = 'rgba(160,190,225,.35)';
        [[260, 560, 220, 34], [900, 600, 260, 38], [600, 680, 300, 30]].forEach(p => { c.beginPath(); c.ellipse(p[0], p[1], p[2], p[3], 0, 0, TAU); c.fill(); });
        c.fillStyle = '#eaf6ff'; c.beginPath(); c.ellipse(110, HZ + 70, 105, 96, 0, Math.PI, 0); c.fill();
        c.strokeStyle = 'rgba(120,160,200,.6)'; c.lineWidth = 3;
        for (let i = 1; i < 4; i++) { c.beginPath(); c.ellipse(110, HZ + 70, 105, 96 - i * 24, 0, Math.PI, 0); c.stroke(); }
        c.fillStyle = '#1b3a5c'; c.beginPath(); c.ellipse(110, HZ + 70, 28, 34, 0, Math.PI, 0); c.fill();
        pine(c, 1200, HZ + 70, 380, '#1b5a3e', '#17482f');
        c.fillStyle = 'rgba(255,255,255,.85)'; c.beginPath(); c.moveTo(1200, HZ - 240); c.lineTo(1160, HZ - 150); c.lineTo(1240, HZ - 150); c.fill();
        blocks(c, WX, WY, WW, WH, 110, 56, ['#bfe6ff', '#a9dcf7', '#cdeeff', '#b5e3fb'], 71, '#7fb4d6');
        clipWall(c, () => {
          c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 6;
          for (let i = 0; i < 10; i++) { c.beginPath(); c.moveTo(WX + i * 120, WY + WH); c.lineTo(WX + i * 120 + 160, WY); c.stroke(); }
        });
        wallFinish(c, '#ffffff');
      }
    }
  ];

  // ---------- animasi latar (di belakang tembok) & partikel (di depan) ----------
  const R = rng(99);
  const AWAN = Array.from({ length: 5 }, () => ({ x: R() * W, y: 40 + R() * 150, s: 0.7 + R() * 0.8, v: 6 + R() * 8 }));
  const BINTANG = Array.from({ length: 40 }, () => ({ x: R() * W, y: R() * 230, p: R() * 6 }));
  const KUNANG = Array.from({ length: 16 }, () => ({ x: 80 + R() * 1120, y: 300 + R() * 300, p: R() * 6 }));
  const SALJU = Array.from({ length: 90 }, () => ({ x: R() * W, s: 30 + R() * 60, o: R() * H, r: 1.5 + R() * 3, w: R() * 6 }));
  const DEBU = Array.from({ length: 40 }, () => ({ x: R() * W, y: 440 + R() * 260, s: 18 + R() * 30, p: R() * 6 }));

  const DYN = [
    { back(c, t) { AWAN.forEach(a => cloud(c, ((a.x + t * a.v) % (W + 400)) - 200, a.y, a.s, 'rgba(255,255,255,.9)')); } },
    {
      back(c, t) {
        for (let i = 0; i < 3; i++) {
          const x = ((i * 520 + t * 14) % (W + 600)) - 300;
          const g = c.createRadialGradient(x, 330, 10, x, 330, 300);
          g.addColorStop(0, 'rgba(210,240,220,.16)'); g.addColorStop(1, 'rgba(210,240,220,0)');
          c.fillStyle = g; c.fillRect(x - 300, 130, 600, 400);
        }
      },
      front(c, t) {
        KUNANG.forEach(f => {
          const x = f.x + Math.sin(t * .5 + f.p) * 60, y = f.y + Math.cos(t * .7 + f.p) * 30, a = 0.4 + 0.6 * Math.abs(Math.sin(t * 1.6 + f.p));
          c.fillStyle = 'rgba(230,255,120,' + (a * 0.2) + ')'; c.beginPath(); c.arc(x, y, 11, 0, TAU); c.fill();
          c.fillStyle = 'rgba(250,255,170,' + a + ')'; c.beginPath(); c.arc(x, y, 2.6, 0, TAU); c.fill();
        });
      }
    },
    {
      back(c, t) {
        AWAN.forEach(a => cloud(c, ((a.x + t * a.v * .6) % (W + 400)) - 200, a.y * .8, a.s, 'rgba(255,170,130,.55)'));
        for (let i = 0; i < 8; i++) {
          c.fillStyle = 'rgba(255,255,255,.12)';
          c.fillRect(((i * 190 + t * 20) % W), 340 + (i % 4) * 20, 60 + (i % 3) * 20, 2);
        }
      }
    },
    {
      back(c, t) { BINTANG.forEach(s => { c.fillStyle = 'rgba(255,255,255,' + (0.25 + 0.6 * Math.abs(Math.sin(t * 1.3 + s.p))) + ')'; c.fillRect(s.x, s.y, 2.5, 2.5); }); },
      front(c, t) {
        c.fillStyle = 'rgba(255,60,240,' + (0.03 + 0.04 * Math.abs(Math.sin(t * 7))) + ')'; c.fillRect(WX, WY, WW, 90);
      }
    },
    {
      front(c, t) {
        DEBU.forEach(d => {
          c.fillStyle = 'rgba(245,225,180,.3)';
          c.beginPath(); c.arc(((d.x + t * d.s) % (W + 40)) - 20, d.y + Math.sin(t + d.p) * 8, 2.4, 0, TAU); c.fill();
        });
      }
    },
    {
      back(c, t) {
        const cols = ['rgba(70,255,170,.17)', 'rgba(170,110,255,.13)', 'rgba(70,230,255,.12)'];
        cols.forEach((col, k) => {
          c.strokeStyle = col; c.lineWidth = 46; c.lineJoin = 'round'; c.beginPath();
          for (let x = 0; x <= W; x += 40) {
            const y = 90 + k * 46 + 30 * Math.sin(x * .006 + t * .5 + k * 1.7);
            if (x === 0) c.moveTo(x, y); else c.lineTo(x, y);
          }
          c.stroke();
        });
      },
      front(c, t) {
        SALJU.forEach(f => {
          const y = (f.o + t * f.s) % H, x = f.x + Math.sin(t * .8 + f.w) * 20;
          c.fillStyle = 'rgba(255,255,255,.85)'; c.beginPath(); c.arc((x + W) % W, y, f.r, 0, TAU); c.fill();
        });
      }
    }
  ];

  // ---------- lampu lalu lintas di kiri-kanan boneka ----------
  function lampu(c, light) {
    [[300, 505], [980, 505]].forEach(p => {
      const x = p[0], y = p[1];
      c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(x, y + 4, 32, 8, 0, 0, TAU); c.fill();
      c.fillStyle = '#2a2f3a'; c.fillRect(x - 5, y - 170, 10, 170);
      c.fillStyle = '#1b1f28'; rr(c, x - 30, y - 290, 60, 126, 14); c.fill();
      c.strokeStyle = '#4a5160'; c.lineWidth = 3; rr(c, x - 30, y - 290, 60, 126, 14); c.stroke();
      const lamp = (cy, on, col, off, glow) => {
        if (on) {
          const g = c.createRadialGradient(x, cy, 4, x, cy, 95);
          g.addColorStop(0, glow + '.75)'); g.addColorStop(1, glow + '0)');
          c.fillStyle = g; c.fillRect(x - 100, cy - 100, 200, 200);
        }
        c.fillStyle = on ? col : off; c.beginPath(); c.arc(x, cy, 22, 0, TAU); c.fill();
        if (on) { c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.arc(x - 7, cy - 8, 7, 0, TAU); c.fill(); }
      };
      lamp(y - 253, light === 'red', '#ff2a4a', '#4a1520', 'rgba(255,40,70,');
      lamp(y - 196, light === 'green', '#2dff86', '#0f3a22', 'rgba(40,255,130,');
    });
  }

  // ---------- kepala boneka: bola kepala yang benar-benar berputar (bukan sekadar gepeng) ----------
  // psi = arah wajah terhadap pemain: 0 = menghadap pemain, PI = membelakangi.
  function kepala(c, turn, red, t) {
    const e = turn <= 0 ? 0 : turn >= 1 ? 1 : turn * turn * (3 - 2 * turn); // pelan-cepat-pelan
    let psi = Math.PI * (1 - e);
    if (turn > 0.99) psi += Math.sin(t * 1.4) * 0.16; // menyapu kiri-kanan saat memindai
    const R = 47, RY = 52, TAUU = TAU;
    const X = a => R * Math.sin(a), CV = a => Math.cos(a);
    const hairG = c.createLinearGradient(-R, -RY, R, RY);
    hairG.addColorStop(0, '#2e1d18'); hairG.addColorStop(0.5, '#4d3027'); hairG.addColorStop(1, '#1d110e');
    const skin = '#ffe0cb', skinD = '#e8bda3';
    c.save(); c.rotate(Math.sin(e * Math.PI) * 0.06);

    // kucir (di belakang kepala bila menjauh dari pemain)
    const kucir = (sg, depan) => {
      const A = psi + sg * Math.PI / 2, d = CV(A);
      if ((d > 0.02) !== depan) return;
      const x = 1.15 * X(A), wid = 14 + 5 * Math.abs(d);
      c.fillStyle = hairG; c.beginPath(); c.ellipse(x, RY * 0.85, wid, 46, sg * 0.08, 0, TAUU); c.fill();
      c.fillStyle = '#d6203f'; c.beginPath(); c.ellipse(x, RY * 0.28, wid * 0.9, 9, 0, 0, TAUU); c.fill();
    };
    kucir(-1, false); kucir(1, false);

    // rambut dasar (seluruh bola kepala)
    c.fillStyle = hairG; c.beginPath(); c.ellipse(0, 0, R + 2, RY + 4, 0, 0, TAUU); c.fill();

    // telinga
    [-1, 1].forEach(sg => {
      const A = psi + sg * Math.PI / 2, k = CV(A);
      if (k < -0.3) return;
      c.fillStyle = skinD; c.beginPath(); c.ellipse(X(A), RY * 0.14, 4 + 5 * Math.max(0, k), 9, 0, 0, TAUU); c.fill();
    });

    // wajah & rambut poni, dipotong mengikuti bentuk kepala
    c.save(); c.beginPath(); c.ellipse(0, 0, R, RY, 0, 0, TAUU); c.clip();
    const a1 = Math.max(psi - 0.95, -Math.PI / 2), a2 = Math.min(psi + 0.95, Math.PI / 2);
    if (a2 - a1 > 0.02) {
      const xa = X(a1), xb = X(a2);
      const sg2 = c.createLinearGradient(xa, 0, xb, 0);
      sg2.addColorStop(0, skinD); sg2.addColorStop(0.25, skin); sg2.addColorStop(0.75, skin); sg2.addColorStop(1, skinD);
      c.fillStyle = sg2; c.beginPath(); c.ellipse((xa + xb) / 2, RY * 0.1, (xb - xa) / 2, RY * 0.93, 0, 0, TAUU); c.fill();
    }
    [-1, 1].forEach(sg => { // pipi
      const A = psi + sg * 0.78, k = CV(A);
      if (k > 0.2) { c.fillStyle = 'rgba(255,110,140,.4)'; c.beginPath(); c.ellipse(X(A), RY * 0.44, 8 * k + 1, 5.5, 0, 0, TAUU); c.fill(); }
    });
    { // mulut
      const k = CV(psi);
      if (k > 0.25) {
        const x = X(psi), y = RY * 0.56, w = 11 * k + 1;
        if (red) { c.strokeStyle = '#8a1f33'; c.lineWidth = 3; c.beginPath(); c.moveTo(x - w, y + 3); c.quadraticCurveTo(x, y - 4, x + w, y + 3); c.stroke(); }
        else { c.fillStyle = '#b3243f'; c.beginPath(); c.ellipse(x, y, w, 6.5, 0, 0, Math.PI); c.fill(); }
      }
    }
    [-1, 1].forEach(sg => { // mata
      const A = psi + sg * 0.40, k = CV(A);
      if (k < 0.12) return;
      const x = X(A), y = RY * 0.14, rx = Math.max(2, 10.5 * Math.pow(k, 0.75)), ry = 13.5;
      c.fillStyle = '#ffffff'; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAUU); c.fill();
      c.save();
      if (red) { c.shadowColor = '#ff1a1a'; c.shadowBlur = 24; }
      c.fillStyle = red ? '#ff2b2b' : '#3b2416'; c.beginPath(); c.ellipse(x, y + 1, rx * 0.68, ry * 0.74, 0, 0, TAUU); c.fill();
      c.restore();
      c.fillStyle = '#ffffff'; c.beginPath(); c.arc(x - rx * 0.25, y - ry * 0.3, 2.6 * Math.max(0.5, k), 0, TAUU); c.fill();
      c.strokeStyle = '#2a1a12'; c.lineWidth = 2.6; c.beginPath(); c.ellipse(x, y, rx, ry, 0, Math.PI * 1.08, Math.PI * 1.92); c.stroke();
      const by = y - ry - 5, xin = x - sg * rx * 0.9, xout = x + sg * rx * 0.9;
      c.lineWidth = 3; c.beginPath(); c.moveTo(xin, by + (red ? 4 : 0)); c.lineTo(xout, by - (red ? 5 : 1)); c.stroke();
    });
    { // poni mengikuti arah wajah
      const pts = [];
      for (let u = -1.2; u <= 1.2001; u += 0.1) {
        const A = psi + u;
        if (CV(A) > 0.02) pts.push([X(A), -RY * 0.42 + RY * 0.22 * Math.cos(u * 1.3)]);
      }
      if (pts.length > 1) {
        c.fillStyle = hairG; c.beginPath(); c.moveTo(pts[0][0], -RY - 6);
        pts.forEach(p => c.lineTo(p[0], p[1]));
        c.lineTo(pts[pts.length - 1][0], -RY - 6); c.closePath(); c.fill();
      }
    }
    c.strokeStyle = 'rgba(255,255,255,.14)'; c.lineWidth = 4; // kilau rambut
    c.beginPath(); c.ellipse(-R * 0.25, -RY * 0.55, R * 0.55, RY * 0.3, -0.2, Math.PI * 1.1, Math.PI * 1.8); c.stroke();
    c.restore();

    { // hidung (menonjol di luar siluet saat wajah menyamping)
      const k = CV(psi);
      if (k > -0.2) {
        const x = (R + 5) * Math.sin(psi), y = RY * 0.3;
        c.fillStyle = skinD; c.beginPath(); c.ellipse(x, y + 2, 4 + 2 * Math.abs(Math.sin(psi)), 5, 0, 0, TAUU); c.fill();
        c.fillStyle = skin; c.beginPath(); c.ellipse(x - 0.5, y, 3 + 1.5 * Math.abs(Math.sin(psi)), 4, 0, 0, TAUU); c.fill();
      }
    }
    kucir(-1, true); kucir(1, true);
    c.restore();
  }

  // ---------- boneka raksasa ----------
  function boneka(c, x, y, s, turn, light, t) {
    const red = light === 'red';
    const th = turn * Math.PI, cs = Math.cos(th);
    const sx = Math.max(0.16, Math.abs(cs)), depan = turn > 0.5;
    const sway = Math.sin(t * 1.7) * 1.5;
    const hair = grad(c, -50, -50, 50, 50, [[0, '#2b1b17'], [.5, '#4a2e25'], [1, '#1e120f']]);
    const skin = '#f4d6c0';

    c.save(); c.translate(x, y); c.scale(s, s);
    c.fillStyle = 'rgba(0,0,0,.38)'; c.beginPath(); c.ellipse(0, 4, 100, 17, 0, 0, TAU); c.fill();

    // kaki
    [-26, 26].forEach(lx => {
      c.fillStyle = skin; c.fillRect(lx - 9, -84, 18, 34);
      c.fillStyle = '#ffffff'; rr(c, lx - 12, -62, 24, 46, 8); c.fill();
      c.fillStyle = 'rgba(0,0,0,.08)'; c.fillRect(lx - 12, -62, 24, 6);
      c.fillStyle = '#c4204a'; rr(c, lx - 17, -18, 34, 18, 8); c.fill();
    });

    // gaun (tampak belakang)
    c.fillStyle = grad(c, -90, 0, 90, 0, [[0, '#e03a7c'], [.5, '#ff7db1'], [1, '#e03a7c']]);
    c.beginPath(); c.moveTo(-36, -176); c.lineTo(36, -176); c.bezierCurveTo(46, -130, 70, -100, 86, -72);
    for (let i = 0; i < 6; i++) c.quadraticCurveTo(86 - (i + 0.5) * (172 / 6), -62, 86 - (i + 1) * (172 / 6), -72);
    c.bezierCurveTo(-70, -100, -46, -130, -36, -176); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(120,0,50,.2)'; c.lineWidth = 2;
    for (let i = -4; i <= 4; i++) { c.beginPath(); c.moveTo(i * 8, -172); c.lineTo(i * 19, -70); c.stroke(); }

    // baju atas
    c.fillStyle = grad(c, 0, -250, 0, -166, [[0, '#fffaf5'], [1, '#ffe3d2']]); rr(c, -37, -252, 74, 88, 16); c.fill();
    // pita belakang
    c.fillStyle = '#ffffff'; c.strokeStyle = '#ff5c9a'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(0, -172); c.lineTo(-36, -190); c.lineTo(-36, -156); c.closePath(); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(0, -172); c.lineTo(36, -190); c.lineTo(36, -156); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#ff5c9a'; rr(c, -8, -182, 16, 20, 5); c.fill();
    // kerah
    c.fillStyle = '#ff5c9a';
    c.beginPath(); c.moveTo(-42, -254); c.lineTo(42, -254); c.lineTo(30, -214); c.quadraticCurveTo(0, -198, -30, -214); c.closePath(); c.fill();
    c.strokeStyle = '#ffffff'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(-34, -240); c.quadraticCurveTo(0, -212, 34, -240); c.stroke();

    // lengan
    [-1, 1].forEach(d => {
      const ax = d * 44, ay = -238, hx = d * (62 + sway * 0.4), hy = -152;
      c.strokeStyle = skin; c.lineWidth = 15; c.lineCap = 'round';
      c.beginPath(); c.moveTo(ax, ay + 10); c.lineTo(hx, hy); c.stroke();
      c.fillStyle = '#fffaf5'; c.beginPath(); c.arc(ax, ay + 4, 19, 0, TAU); c.fill();
      c.fillStyle = 'rgba(0,0,0,.07)'; c.beginPath(); c.arc(ax, ay + 12, 19, 0, Math.PI); c.fill();
      c.fillStyle = skin; c.beginPath(); c.arc(hx, hy + 6, 9, 0, TAU); c.fill();
    });

    // leher
    c.fillStyle = '#e8c2a8'; c.fillRect(-11, -270, 22, 28);

    c.save(); c.translate(0, -312);
    kepala(c, turn, red, t);
    c.restore();
    c.restore();
  }

  function sinar(c, t) {
    const ex = 640, ey = 570 - 312 + 8, sw = Math.sin(t * 1.4) * 0.32, L = 900;
    const a1 = Math.PI / 2 + sw - 0.26, a2 = Math.PI / 2 + sw + 0.26;
    const g = c.createRadialGradient(ex, ey, 10, ex, ey, L);
    g.addColorStop(0, 'rgba(255,40,60,.40)'); g.addColorStop(1, 'rgba(255,40,60,0)');
    c.fillStyle = g; c.beginPath(); c.moveTo(ex, ey);
    c.lineTo(ex + Math.cos(a1) * L, ey + Math.sin(a1) * L); c.lineTo(ex + Math.cos(a2) * L, ey + Math.sin(a2) * L);
    c.closePath(); c.fill();
  }

  // ---------- cache latar & render utama ----------
  const cache = {};
  function ambil(a) {
    if (!cache[a]) {
      const b = mk(), f = mk();
      BG[a].back(b.getContext('2d'));
      BG[a].front(f.getContext('2d'));
      cache[a] = { b, f };
    }
    return cache[a];
  }

  function render(c, a, t, st) {
    const k = ambil(a), d = DYN[a];
    c.drawImage(k.b, 0, 0);
    if (d.back) d.back(c, t);
    c.drawImage(k.f, 0, 0);
    lampu(c, st.light);
    boneka(c, 640, 570, 1.0, st.turn, st.light, t);
    if (st.light === 'red' && st.turn > 0.9) sinar(c, t);
    if (d.front) d.front(c, t);
    if (st.light === 'red') { c.fillStyle = 'rgba(255,0,40,.10)'; c.fillRect(0, 0, W, H); }
    else if (st.light === 'green') { c.fillStyle = 'rgba(0,255,110,.05)'; c.fillRect(0, 0, W, H); }
    const v = c.createRadialGradient(640, 360, 320, 640, 360, 820);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.48)');
    c.fillStyle = v; c.fillRect(0, 0, W, H);
  }

  function preview(canvas, a) {
    const c = canvas.getContext('2d');
    c.save(); c.scale(canvas.width / W, canvas.height / H);
    render(c, a, 0, { turn: 0, light: 'green' });
    c.restore();
  }

  return { ARENAS, W, H, render, preview };
})();
