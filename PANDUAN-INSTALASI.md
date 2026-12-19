# Panduan Instalasi — Lampu Merah Lampu Hijau
Dibuat oleh **AHMAD SHOLEH S.Pd.**

Arsitektur: **Frontend** (folder ini) di **GitHub Pages** ⇄ **Backend** `Kode.gs` di **Google Apps Script**.
Backend hanya menyimpan nama panggilan, peringkat, dan skor (papan juara). Foto/wajah **tidak pernah dikirim**.

---

## A. Pasang Backend (Google Apps Script) — kerjakan DULU
1. Buka https://script.google.com → **Proyek baru**.
2. Hapus isi `Code.gs`, tempel seluruh isi file **`Kode.gs`** (file terpisah, bukan dari ZIP).
3. Pilih fungsi **`setupAppEnvironment`** di dropdown → ▶ **Run** → **Review permissions** → izinkan.
   - Cek **Execution log**: semua baris ✅. Jalankan **hanya sekali**.
   - Di Google Drive akan muncul folder 📁 *Lampu Merah Lampu Hijau* berisi spreadsheet database.
4. **Deploy → New deployment → Web app**
   - Execute as: **Me**
   - Who has access: **Anyone**
   - Klik **Deploy**, lalu **salin URL yang berakhiran `/exec`**.
5. Uji: buka `URL/exec?action=ping` di browser → harus tampil `{"success":true,...}`.

## B. Isi alamat backend di frontend
Buka file **`js/config.js`**, ganti:
```js
const GAS_URL = 'GANTI_DENGAN_URL_EXEC_ANDA';
```
dengan URL `/exec` dari langkah A4. (Tanpa ini game tetap jalan, hanya papan juara online tidak aktif.)

## C. Unggah ke GitHub Pages
**Folder kerja = folder hasil ekstrak ZIP ini** (yang langsung berisi `index.html`, `css/`, `js/`). Jangan masuk lebih dalam atau naik satu tingkat.

1. Pasang Git: https://git-scm.com/download/win (Windows) lalu buka **PowerShell**.
2. Buat akun di https://github.com → tombol **+** → **New repository** → nama bebas (mis. `lampu-merah-hijau`), pilih **Public**, **jangan** centang README.
3. Buka PowerShell **di folder hasil ekstrak** (di File Explorer klik address bar, ketik `powershell`, Enter). Pastikan `dir` menampilkan `index.html`, `css`, `js`.
4. Jalankan satu per satu:
```bash
git config --global user.name "Nama Anda"
git config --global user.email "email@akun-github.com"
git init
git add .
git commit -m "Upload pertama"
git branch -M main
git remote add origin https://github.com/USERNAME/NAMA-REPO.git
git push -u origin main
```
5. Saat diminta password, tempel **Personal Access Token** (bukan password akun): https://github.com/settings/tokens → *Generate new token (classic)* → centang **repo**. Saat menempel, layar tampak kosong — itu normal.
6. Di repo GitHub: **Settings → Pages → Deploy from a branch → main / (root) → Save**. Centang **Enforce HTTPS** (wajib untuk kamera).
7. Tunggu 1–2 menit. Situs hidup di `https://USERNAME.github.io/NAMA-REPO/`.

**Update nanti:** `git add .` → `git commit -m "perubahan"` → `git push`, lalu Ctrl+Shift+R di browser.

## D. Cara bermain & tips kamera
- Pakai **Chrome/Edge terbaru** di laptop/Chromebook; izinkan kamera.
- Letakkan kamera setinggi dada, mundur 2–3 meter supaya **kepala sampai pinggang** semua pemain terlihat. Ruangan terang, latar tidak ramai.
- Pemain jangan bertumpuk; beri jarak antar pemain. Hindari baju yang warnanya persis sama bila bisa.
- Pertama kali, model pengenal tubuh (±6 MB) diunduh dari internet.
- Jika model gagal dimuat atau komputer lambat, tekan tombol **Pakai Mode Zona** (muncul di halaman Kenali Pemain): layar dibagi lajur, tiap pemain berdiri di lajurnya.
- Kepekaan: **Mudah** untuk kelas rendah, **Normal** umum, **Sulit** untuk tantangan.

## E. Suara dan musik
- Lampu hijau: lagu joget berganti-ganti (Dangdut, Disco Funk, Pesta EDM, Reggae, Pop Anak, Cha-Cha). Semua lagu dibuat lewat kode (original), tanpa file mp3.
- Lampu merah: lagu berhenti, terdengar suara pemindai boneka.
- Pemain tereliminasi: efek tembakan. Atur volume perangkat sebelum bermain di kelas.

## E2. Aturan tambahan di game
- Hijau: pemain harus tetap **bergerak** (jalan di tempat/ayunkan tangan). Diam terlalu lama (±5 detik kumulatif) dianggap gugur.
- Merah: boneka menoleh dulu; pemain punya waktu sekitar 1,5 detik setelah boneka menghadap untuk berhenti. Setelah itu sensor aktif.
- Hilang dari kamera >4 detik = gugur.
- Skor = poin bergerak saat hijau + 2 poin/detik bertahan + bonus menang.

## F. Masalah umum
| Gejala | Solusi |
|---|---|
| Kamera tidak muncul | Klik ikon gembok di address bar → izinkan kamera; pastikan alamat `https://` |
| 404 di GitHub Pages | `index.html` tidak ada di root repo → ulangi push dari folder yang benar |
| Halaman tanpa warna/gaya | Folder `css/` & `js/` rata/tidak ikut → push lewat terminal, bukan "Upload files" |
| "GAS_URL belum diisi" | Isi `js/config.js` lalu push ulang |
| Papan juara gagal | Deploy GAS harus *Anyone*; setelah ubah kode buat **New deployment** |
| Pemain gugur padahal diam | Pilih kepekaan **Mudah**, perbaiki cahaya, dan minta pemain berdiri lebih jauh |

## G. Tampilan layar
- Di PC, laptop, dan IFP (lebar ≥ 861 px) semua halaman dibuat **muat satu layar tanpa scroll**; ukuran huruf dan tombol mengikuti ukuran layar.
- Di HP (tegak maupun miring) halaman juga dibuat muat satu layar; untuk pengalaman terbaik pakai HP miring atau tablet
- Tombol ⛶ di pojok kanan atas tersedia di semua halaman (di halaman permainan ada di barisan tombol atas). F11 juga bisa dipakai di PC.
