/* api.js — komunikasi ke backend Google Apps Script (fetch + JSON).
   Game tetap bisa dimainkan walau GAS belum diisi / sedang offline. */
const Api = {
  aktif() {
    return typeof GAS_URL === 'string' && /^https:\/\/script\.google\.com\//.test(GAS_URL);
  },

  async _kirim(url, opsi, ms = 12000) {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), ms);
    try {
      const res = await fetch(url, Object.assign({}, opsi, { signal: ctl.signal }));
      return await res.json();
    } finally {
      clearTimeout(timer);
    }
  },

  async get(action, params = {}) {
    if (!this.aktif()) return { success: false, offline: true, message: 'GAS_URL belum diisi' };
    try {
      const q = new URLSearchParams(Object.assign({ action }, params));
      return await this._kirim(GAS_URL + '?' + q.toString(), { method: 'GET' });
    } catch (e) {
      return { success: false, message: e.message };
    }
  },

  async post(action, data) {
    if (!this.aktif()) return { success: false, offline: true, message: 'GAS_URL belum diisi' };
    try {
      return await this._kirim(GAS_URL, {
        method: 'POST',
        // WAJIB text/plain agar tidak memicu CORS preflight yang ditolak GAS
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action, data })
      });
    } catch (e) {
      return { success: false, message: e.message };
    }
  },

  ambilKonfigurasi() { return this.get('getConfig'); },
  ambilPapanJuara() { return this.get('getLeaderboard'); },
  simpanSesi(data) { return this.post('saveSession', data); }
};
