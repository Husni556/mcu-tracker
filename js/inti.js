/* inti.js — Mesin aplikasi MCU Tracker (pola gas-scale-turbo2):
 * klien API (POST text/plain, tanpa preflight), cache SWR + batch + prefetch,
 * sesi, router instan, shell, komponen UI (toast, modal, lencana), tema, PWA. */
'use strict';
var CFG = window.CONFIG || {};
var VERSI_APP = '1.0.14';
var HAK_CIPTA = '© 2026 Husni Syahuri';
/* Tanda aplikasi (menu samping, Menu lainnya, halaman masuk). Versi server hanya tampil untuk Admin bila berbeda dari versi aplikasi. */
function tandaApp() { return '<div class="tanda-app"><b>MCU Tracker <i>v' + VERSI_APP + '</i></b><small data-versi-server hidden></small><small>' + HAK_CIPTA + '</small></div>'; }
function tandaiVersiServer() {
  var v = API.versiServer, beda = !!v && v !== VERSI_APP && Sesi.admin();
  $$('[data-versi-server]').forEach(function (e) { e.hidden = !beda; e.textContent = beda ? 'Server v' + v : ''; });
}

/* ====================================================================
 * Utilitas
 * ================================================================== */
function $(s, r) { return (r || document).querySelector(s); }
function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function ikon(n, kls) { var p = (window.IKON || {})[n] || ''; return '<svg class="ikon ' + (kls || '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>'; }
function debounce(fn, ms) { var t; return function () { var a = arguments, s = this; clearTimeout(t); t = setTimeout(function () { fn.apply(s, a); }, ms); }; }
function jeda(ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); }
var BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
var BULAN_P = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
function tglId(s, panjang) { var m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})/); if (!m) return s ? esc(s) : '–'; return (+m[3]) + ' ' + (panjang ? BULAN_P : BULAN)[+m[2] - 1] + ' ' + m[1]; }
function hariIni() { var d = new Date(), p = function (n) { return (n < 10 ? '0' : '') + n; }; return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); }
function selisih(a, b) { var x = new Date(a + 'T12:00:00'), y = new Date(b + 'T12:00:00'); return Math.round((y - x) / 864e5); }
function angka(v, d) { if (v === null || v === undefined || v === '' || isNaN(v)) return '–'; return Number(v).toLocaleString('id-ID', { maximumFractionDigits: d == null ? 2 : d, minimumFractionDigits: d && d > 0 ? d : 0 }); }
function persen(a, b) { return b ? Math.round(a / b * 1000) / 10 : 0; }
function inisial(n) { return String(n || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(function (s) { return s[0]; }).join('').toUpperCase(); }
function kuartalDari(s) { var m = String(s).match(/^(\d{4})-(\d{2})-(\d{2})/); if (!m) return ''; var y = +m[1], b = +m[2], d = +m[3]; if (b === 12 && d >= 26) return (y + 1) + '-Q1'; var q = Math.ceil(b / 3); if (b % 3 === 0 && d >= 26) q++; return y + '-Q' + q; }
function labelKuartal(k) { var m = String(k).match(/^(\d{4})-Q(\d)$/); if (!m) return k; var y = +m[1], q = +m[2], a = q === 1 ? '26 Des ' + (y - 1) : '26 ' + BULAN[(q - 1) * 3 - 1]; return 'Q' + q + ' ' + y + ': ' + a + ' – 25 ' + BULAN[q * 3 - 1]; }
function daftarKuartal(n) { var out = [], k = kuartalDari(hariIni()); for (var i = 0; i < (n || 8); i++) { out.push(k); var m = k.match(/^(\d{4})-Q(\d)$/), y = +m[1], q = +m[2] - 1; if (q < 1) { q = 4; y--; } k = y + '-Q' + q; } return out; }

var STATUS_INFO = {
  'FIT': { k: 'fit', ik: 'circle-check', label: 'FIT' },
  'FU': { k: 'fu', ik: 'clock', label: 'FU' },
  'Temporary UNFIT': { k: 'tu', ik: 'triangle-alert', label: 'Temporary UNFIT' },
  'UNFIT': { k: 'unfit', ik: 'circle-x', label: 'UNFIT' },
  'Menunggu Verifikasi': { k: 'pend', ik: 'hourglass', label: 'Menunggu Verifikasi' }
};
function lencana(s) { var i = STATUS_INFO[s]; if (!i) return '<span class="st st-belum">' + ikon('info') + 'Belum MCU</span>'; return '<span class="st st-' + i.k + '">' + ikon(i.ik) + esc(i.label) + '</span>'; }
/* Tingkat risiko dari jumlah faktor (0–5). Batasnya diatur di Pengaturan > Master & Ambang.
 * terisi = berapa dari 5 kelompok faktor yang ada datanya; 0 berarti belum bisa dinilai, bukan Rendah. */
var TINGKAT_RISIKO = { Tinggi: { c: 'var(--unfit)', bg: 'var(--unfit-bg)', kls: 'merah' }, Sedang: { c: 'var(--tu)', bg: 'var(--tu-bg)', kls: 'oranye' }, Rendah: { c: 'var(--fit)', bg: 'var(--fit-bg)', kls: 'hijau' }, '': { c: 'var(--ink-3)', bg: 'var(--soft)', kls: '' } };
function batasRisiko() { var t = M().TingkatRisiko || {}; return { sedang: +t.Sedang || 2, tinggi: +t.Tinggi || 4 }; }
function tingkatRisiko(n, terisi) { if (n === '' || n == null || terisi === 0) return ''; var b = batasRisiko(); return n >= b.tinggi ? 'Tinggi' : n >= b.sedang ? 'Sedang' : 'Rendah'; }
function rentangRisiko(t) { var b = batasRisiko(), r = { Rendah: [0, b.sedang - 1], Sedang: [b.sedang, b.tinggi - 1], Tinggi: [b.tinggi, 5] }[t]; return (r[0] === r[1] ? r[0] : r[0] + '–' + r[1]) + ' faktor'; }
function risikoTerisi(r) { var a = function (x) { return x !== '' && x != null; }; return [a(r.Merokok), a(r.FlagBMI), a(r.FlagGula), a(r.FlagSistolik) || a(r.FlagDiastolik), a(r.FlagLDL) || a(r.FlagTC)].filter(Boolean).length; }
function barRisiko(n, terisi) {
  if (n === '' || n == null) return '<span class="muted">–</span>';
  var t = tingkatRisiko(n, terisi), w = TINGKAT_RISIKO[t].c;
  if (!t) return '<span class="chip" title="Data faktor risiko pada MCU terakhir masih kosong">Belum dinilai</span>';
  return '<span class="risiko"><span class="chip ' + TINGKAT_RISIKO[t].kls + '"><span class="sr">Risiko </span>' + t + '</span><span style="color:' + w + '">' + n + '/5</span><span class="bar"><i style="width:' + (n / 5 * 100) + '%;background:' + w + '"></i></span></span>' +
    (terisi < 5 && t !== 'Tinggi' ? '<span class="muted kecil">Data belum lengkap (' + terisi + ' dari 5)</span>' : '');
}
/* Deretan tombol saring per tingkat beserta jumlahnya. nilai aktif: '' semua, 'Tinggi', 'Sedang', 'Rendah', '-' belum dinilai */
function saringRisiko(daftarT, aktif) {
  var n = { Tinggi: 0, Sedang: 0, Rendah: 0, '': 0 }; daftarT.forEach(function (t) { n[t]++; });
  return '<div class="saring-r tak-cetak" role="group" aria-label="Saring menurut tingkat risiko"><span class="lbl">Tingkat risiko:</span>' + [['', 'Semua', daftarT.length], ['Tinggi', 'Tinggi', n.Tinggi], ['Sedang', 'Sedang', n.Sedang], ['Rendah', 'Rendah', n.Rendah], ['-', 'Belum dinilai', n['']]].map(function (x) {
    var on = (aktif || '') === x[0], tk = TINGKAT_RISIKO[x[0]];
    return '<button type="button" data-risiko="' + x[0] + '" aria-pressed="' + on + '"' + (tk && x[0] ? ' title="' + rentangRisiko(x[0]) + '"' : '') + '>' + (tk && x[0] ? '<i style="background:' + tk.c + '"></i>' : '') + x[1] + ' <b class="num">' + x[2] + '</b></button>'; }).join('') + '</div>';
}
function cocokRisiko(t, aktif) { return !aktif || (aktif === '-' ? !t : t === aktif); }

/* ====================================================================
 * Klien API — POST text/plain, batas waktu, ulang otomatis untuk BACA
 * ================================================================== */
var BACA = {};
function aksiBaca(d) { d.split(/\s+/).forEach(function (a) { if (a) BACA[a] = 1; }); }
aksiBaca('auth.boot dash.data karyawan.list karyawan.detail mcu.get fu.list lap.rekap lap.kuartal set.data log.list berkas.buka impor.pindai notif.antrean publik.verifikasi publik.logo karyawan.ekspor');
function ApiError(code, message, fields) { this.code = code || 'SERVER'; this.message = message || 'Terjadi kesalahan.'; this.fields = fields || null; }
ApiError.prototype = Object.create(Error.prototype);

var Muat = { n: 0, el: null,
  mulai: function () { this.n++; this.el = this.el || $('#muat'); if (!this.el) return; this.el.classList.add('on'); this.el.style.width = '30%'; var e = this.el; setTimeout(function () { if (Muat.n) e.style.width = '70%'; }, 400); },
  selesai: function () { this.n = Math.max(0, this.n - 1); if (!this.n && this.el) { var e = this.el; e.style.width = '100%'; setTimeout(function () { if (!Muat.n) { e.classList.remove('on'); e.style.width = '0'; } }, 220); } }
};

var API = {
  token: '', putus: false, lastMs: 0, versiServer: '',
  demo: function () { return !CFG.GAS_API_URL || /[?&]demo=1/.test(location.search) || sessionStorage.getItem('mcu_demo') === '1'; },
  panggil: function (action, payload, o) {
    o = o || {};
    var self = this, req = { action: action, token: this.token, payload: payload || {} };
    if (o.sesudah) req.payload._sesudah = o.sesudah;
    if (!o.diam) Muat.mulai();
    return this._kirim(req, o, 0).then(function (res) {
      if (!o.diam) Muat.selesai();
      if (res.tokenBaru) { self.token = res.tokenBaru; Sesi.simpanToken(res.tokenBaru); }
      if (res.ms != null) self.lastMs = res.ms;
      if (res.v && res.v !== self.versiServer) { self.versiServer = res.v; tandaiVersiServer(); }
      if (res.nq > 0) kurasNotif();
      if (!res.ok) {
        var er = res.error || {};
        if (er.code === 'AUTH_REQUIRED' && action.indexOf('auth.') !== 0) Sesi.berakhir(er.message);
        throw new ApiError(er.code, er.message, er.fields);
      }
      if (!BACA[action] && action !== 'batch') Data.setelahTulis(o.sesudah, res.sesudah);
      return o.lengkap ? res : res.data;
    }, function (err) {
      if (!o.diam) Muat.selesai();
      throw err instanceof ApiError ? err : new ApiError('JARINGAN', (err && err.message) || 'Koneksi gagal.');
    });
  },
  _kirim: function (req, o, coba) {
    var self = this, bolehUlang = BACA[req.action] || req.action === 'batch';
    if (this.demo()) return Demo.kirim(req);
    var ctrl = window.AbortController ? new AbortController() : null;
    var batas = setTimeout(function () { if (ctrl) ctrl.abort(); }, o.batasMs || 45000);
    return fetch(CFG.GAS_API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(req), redirect: 'follow', signal: ctrl ? ctrl.signal : undefined })
      .then(function (r) { clearTimeout(batas); if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); })
      .then(function (t) { try { return JSON.parse(t); } catch (e) { throw new Error('Respons bukan JSON. Periksa URL /exec dan akses "Siapa saja".'); } })
      .then(function (res) {
        self.setPutus(false);
        if (!res.ok && res.error && res.error.code === 'SERVER_BUSY' && coba < 3) return jeda(700 * (coba + 1)).then(function () { return self._kirim(req, o, coba + 1); });
        return res;
      }, function (err) {
        clearTimeout(batas);
        if (bolehUlang && coba < 2) return jeda(600 * (coba + 1)).then(function () { return self._kirim(req, o, coba + 1); });
        self.setPutus(true);
        throw new ApiError('JARINGAN', err && err.name === 'AbortError' ? 'Server tidak merespons (batas waktu). Coba lagi.' : 'Tidak dapat terhubung ke server. Periksa koneksi internet.');
      });
  },
  setPutus: function (v) { if (this.putus === v) return; this.putus = v; var b = $('#offline'); if (b) b.hidden = !v; },
  hangatkan: function (l) {
    if (this.demo() || !CFG.GAS_API_URL) return;
    try { var k = 'warm_' + l, t = +sessionStorage.getItem(k) || 0; if (Date.now() - t < 240000) return; sessionStorage.setItem(k, Date.now()); fetch(CFG.GAS_API_URL + '?w=' + l, { mode: 'no-cors' }).catch(function () { }); } catch (e) { }
  }
};
var kurasNotif = debounce(function () { API.panggil('notif.kuras', {}, { diam: true }).catch(function () { }); }, 600);

/* ====================================================================
 * Lapisan data: SWR 30 dtk + dedupe + epoch tulis + batcher per tik + prefetch
 * ================================================================== */
function hashData(d) { var s = JSON.stringify(d) || '', h = 5381; for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return h; }
var Data = {
  c: {}, inflight: {}, epoch: 0, dipakai: {}, antre: null, SEGAR: 30000,
  kunci: function (a, p) { return a + '|' + JSON.stringify(p || {}); },
  ambil: function (a, p, o) {
    o = o || {}; var k = this.kunci(a, p), e = this.c[k], segar = o.ttl == null ? this.SEGAR : o.ttl;
    this.dipakai[k] = 1;
    if (e && !o.paksa && !e.tulis) { if (e.basi || Date.now() - e.t > segar) this._jaringan(a, p, k, true); return Promise.resolve(e.d); }
    return this._jaringan(a, p, k, false, o.paksa);
  },
  _jaringan: function (a, p, k, latar, fresh) {
    var self = this, ep = this.epoch;
    if (this.inflight[k]) return this.inflight[k];
    var pl = fresh ? Object.assign({ _fresh: true }, p) : p;
    var pr = this._antre(a, pl, latar).then(function (d) {
      delete self.inflight[k];
      if (ep !== self.epoch && latar) return d;
      var lama = self.c[k], h = hashData(d);
      self.c[k] = { d: d, t: Date.now(), h: h };
      self.simpanSesi();
      if (latar && lama && lama.h !== h && self.dipakai[k]) Router.segarkanDiam();
      return d;
    }, function (er) { delete self.inflight[k]; if (latar) return null; throw er; });
    this.inflight[k] = pr; return pr;
  },
  _antre: function (a, p, diam) {
    var self = this;
    return new Promise(function (ok, gagal) {
      if (!self.antre) { self.antre = []; setTimeout(function () { self._kirimAntre(); }, 0); }
      self.antre.push({ a: a, p: p, ok: ok, gagal: gagal, diam: diam });
    });
  },
  _kirimAntre: function () {
    var q = this.antre; this.antre = null;
    while (q && q.length) {
      var paket = q.splice(0, 10);
      if (paket.length === 1) { var j = paket[0]; API.panggil(j.a, j.p, { diam: j.diam }).then(j.ok, j.gagal); continue; }
      (function (paket) {
        API.panggil('batch', { calls: paket.map(function (j) { return { action: j.a, payload: j.p }; }) }, { diam: paket.every(function (j) { return j.diam; }) })
          .then(function (hasil) {
            paket.forEach(function (j, i) {
              var r = hasil[i] || {};
              if (r.tokenBaru) { API.token = r.tokenBaru; Sesi.simpanToken(r.tokenBaru); }
              if (r.ok) j.ok(r.data);
              else { if (r.error && r.error.code === 'AUTH_REQUIRED') Sesi.berakhir(r.error.message); j.gagal(new ApiError((r.error || {}).code, (r.error || {}).message)); }
            });
          }, function (er) { paket.forEach(function (j) { j.gagal(er); }); });
      })(paket);
    }
  },
  setelahTulis: function (minta, hasil) {
    this.epoch++; var c = this.c, self = this;
    Object.keys(c).forEach(function (k) { c[k].basi = true; c[k].tulis = true; });
    (hasil || []).forEach(function (r, i) { var q = minta && minta[i]; if (r && r.ok && q) self.c[self.kunci(q[0], q[1])] = { d: r.data, t: Date.now(), h: hashData(r.data) }; });
  },
  hapusSemua: function () { this.c = {}; this.inflight = {}; this.epoch++; try { sessionStorage.removeItem('swr_' + Sesi.uid()); } catch (e) { } },
  prefetch: function (daftar, segera) {
    var self = this, f = function () { daftar.forEach(function (x) { var k = self.kunci(x[0], x[1]); if (!self.c[k] && !self.inflight[k]) self._jaringan(x[0], x[1] || {}, k, true); }); };
    if (segera) f(); else if (window.requestIdleCallback) requestIdleCallback(f, { timeout: 2500 }); else setTimeout(f, 900);
  },
  simpanSesi: debounce(function () { try { var o = {}; Object.keys(Data.c).filter(function (k) { return k.indexOf('berkas.') !== 0 && k.indexOf('karyawan.ekspor') !== 0; }).sort(function (a, b) { return Data.c[b].t - Data.c[a].t; }).slice(0, 30).forEach(function (k) { o[k] = Data.c[k]; }); sessionStorage.setItem('swr_' + Sesi.uid(), JSON.stringify(o)); } catch (e) { } }, 1200),
  pulihkanSesi: function () { try { var o = JSON.parse(sessionStorage.getItem('swr_' + Sesi.uid()) || '{}'); Object.keys(o).forEach(function (k) { o[k].basi = true; Data.c[k] = o[k]; }); } catch (e) { } }
};
function Q(a, p, o) { return Data.ambil(a, p, o); }
function T(a, p, o) { return API.panggil(a, p, o); }

/* ====================================================================
 * Sesi — token di localStorage (bukan data medis), boot & cache di sessionStorage
 * ================================================================== */
var Sesi = {
  me: null, boot: null,
  uid: function () { return (this.me && this.me.email) || 'anon'; },
  muat: function () { try { var o = JSON.parse(localStorage.getItem('mcu_sesi') || 'null'); if (o && o.token) { API.token = o.token; this.me = o.me; return true; } } catch (e) { } return false; },
  simpan: function (token, me) { API.token = token; this.me = me; try { localStorage.setItem('mcu_sesi', JSON.stringify({ token: token, me: me })); } catch (e) { } },
  simpanToken: function (t) { if (this.me) this.simpan(t, this.me); },
  bootTersimpan: function () { try { return JSON.parse(sessionStorage.getItem('boot_' + this.uid()) || 'null'); } catch (e) { return null; } },
  terapkanBoot: function (b) { this.boot = b; this.me = Object.assign({}, this.me || {}, b.me); try { sessionStorage.setItem('boot_' + this.uid(), JSON.stringify(b)); } catch (e) { } Logo.terapkanVersi(b.branding && b.branding.logo); },
  admin: function () { return this.boot && this.boot.me.peran === 'Admin'; },
  hapus: function () {
    Data.hapusSemua();
    try { sessionStorage.removeItem('boot_' + this.uid()); localStorage.removeItem('mcu_sesi'); } catch (e) { }
    API.token = ''; this.me = null; this.boot = null; HST = {};
  },
  berakhir: function (pesan) { if (!this.me) return; this.hapus(); Toast.tampil(pesan || 'Sesi berakhir. Silakan masuk kembali.', true); Aplikasi.layarMasuk(); },
  keluar: function () { T('auth.keluar', {}, { diam: true }).catch(function () { }); this.hapus(); Aplikasi.layarMasuk(); },
  masuk: function (res) {
    Data.hapusSemua();
    Sesi.simpan(res.data.token, res.data.me);
    var boot = res.sesudah && res.sesudah[0];
    if (!boot || !boot.ok) return Aplikasi.mulaiDenganBoot();
    Sesi.terapkanBoot(boot.data);
    (res.sesudah || []).slice(1).forEach(function (r, i) { var q = Aplikasi.muatAwal()[i]; if (r && r.ok && q) Data.c[Data.kunci(q[0], q[1])] = { d: r.data, t: Date.now(), h: hashData(r.data) }; });
    Aplikasi.tampilkanShell();
  }
};

/* ====================================================================
 * Logo perusahaan (menu & halaman masuk): disimpan kecil di peramban, diambil ulang hanya bila versinya berubah.
 * Tanpa logo atau gagal dimuat → ikon perisai bawaan.
 * ================================================================== */
var Logo = {
  dicoba: null,
  kunci: function () { return API.demo() ? 'mcu_logo_demo' : 'mcu_logo'; },
  baca: function () { try { var o = JSON.parse(localStorage.getItem(this.kunci()) || 'null'); return o && /^data:image\/png;base64,[A-Za-z0-9+\/=]+$/.test(o.src) ? o : null; } catch (e) { return null; } },
  isi: function () { var o = this.baca(); return o ? '<img src="' + o.src + '" alt="Logo perusahaan">' : ikon('shield-plus', 'b'); },
  html: function () { return '<span class="logo' + (this.baca() ? ' ada' : '') + '" data-logo>' + this.isi() + '</span>'; },
  gambar: function () { var ada = !!this.baca(); $$('[data-logo]').forEach(function (e) { e.classList.toggle('ada', ada); e.innerHTML = Logo.isi(); }); },
  simpan: function (o) { try { if (o) localStorage.setItem(this.kunci(), JSON.stringify(o)); else localStorage.removeItem(this.kunci()); } catch (e) { } this.gambar(); },
  /* v dari auth.boot: '' = tidak ada logo; selain itu versi logo (backend lama mengirim true/false) */
  terapkanVersi: function (v) {
    var o = this.baca();
    if (!v) { if (o) this.simpan(null); return; }
    if ((o && o.v === v) || this.dicoba === v) return;
    this.dicoba = v; this.sinkron();
  },
  sinkron: function () {
    var o = this.baca(), self = this;
    return T('publik.logo', { v: o ? o.v : '' }, { diam: true }).then(function (r) {
      if (r.sama) return;
      if (!r.v) return self.simpan(null);
      return self.kecilkan('data:' + r.mime + ';base64,' + r.b64, 320).then(function (c) { self.simpan({ v: r.v, src: c.toDataURL('image/png') }); });
    }).catch(function () { });
  },
  kecilkan: function (src, maks) {
    return new Promise(function (ok, gagal) {
      var img = new Image();
      img.onload = function () { var s = Math.min(1, maks / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.width * s)); c.height = Math.max(1, Math.round(img.height * s)); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); ok(c); };
      img.onerror = function () { gagal(new Error('Gambar tidak dapat dibaca.')); }; img.src = src;
    });
  },
  /* Berkas unggahan → {mime, b64}: maks 800 px, tetap PNG agar latar transparan tidak menjadi hitam */
  siapkan: function (file) {
    var url = URL.createObjectURL(file);
    return this.kecilkan(url, 800).then(function (c) { URL.revokeObjectURL(url); var j = file.type === 'image/jpeg'; return { mime: j ? 'image/jpeg' : 'image/png', b64: (j ? c.toDataURL('image/jpeg', 0.9) : c.toDataURL('image/png')).split(',')[1], nama: file.name }; }, function (e) { URL.revokeObjectURL(url); throw e; });
  }
};

/* ====================================================================
 * Toast & Modal
 * ================================================================== */
var Toast = {
  tampil: function (pesan, salah) {
    var w = $('#toast'); if (!w) return;
    var t = document.createElement('div'); t.className = 'toast' + (salah ? ' salah' : ''); t.setAttribute('role', salah ? 'alert' : 'status');
    t.innerHTML = ikon(salah ? 'circle-alert' : 'circle-check') + '<span></span>'; t.querySelector('span').textContent = pesan;
    w.appendChild(t); setTimeout(function () { t.remove(); }, salah ? 5200 : 2800);
  },
  galat: function (e) { Toast.tampil((e && e.message) || 'Terjadi kesalahan.', true); }
};
var Modal = {
  buka: function (o) {
    var l = document.createElement('div'); l.className = 'modal-l';
    l.innerHTML = '<div class="modal ' + (o.lebar ? 'lebar' : '') + '" role="dialog" aria-modal="true"><div class="mh"><div><h2></h2>' + (o.sub ? '<p class="muted kecil" style="margin-top:4px"></p>' : '') + '</div><button class="ikon-btn" data-tutup aria-label="Tutup">' + ikon('x') + '</button></div><div class="mb"></div>' + (o.kaki === false ? '' : '<div class="mf"></div>') + '</div>';
    $('h2', l).textContent = o.judul || ''; if (o.sub) $('.mh p', l).textContent = o.sub;
    var mb = $('.mb', l); if (typeof o.isi === 'string') mb.innerHTML = o.isi; else if (o.isi) mb.appendChild(o.isi);
    var tutup = function (v) { l.remove(); document.removeEventListener('keydown', escK); if (o.saatTutup) o.saatTutup(v); };
    var escK = function (e) { if (e.key === 'Escape') tutup(); };
    l.addEventListener('click', function (e) { if (e.target === l || e.target.closest('[data-tutup]')) tutup(); });
    document.addEventListener('keydown', escK);
    var mf = $('.mf', l);
    (o.tombol || []).forEach(function (b) {
      var el = document.createElement('button'); el.type = 'button'; el.className = 'btn ' + (b.kelas || ''); el.innerHTML = (b.ikon ? ikon(b.ikon) : '') + esc(b.teks);
      el.onclick = function () {
        if (!b.aksi) return tutup();
        var r = b.aksi(l, el);
        if (r && r.then) { el.classList.add('sibuk'); r.then(function (v) { el.classList.remove('sibuk'); if (v !== false) tutup(v); }, function (e) { el.classList.remove('sibuk'); Toast.galat(e); }); }
        else if (r !== false) tutup(r);
      };
      mf.appendChild(el);
    });
    document.body.appendChild(l);
    var f = $('input:not([type=hidden]),select,textarea', mb); if (f && !o.tanpaFokus) setTimeout(function () { f.focus(); }, 30);
    return { el: l, tutup: tutup };
  },
  konfirmasi: function (judul, isi, teksOk, bahaya) {
    return new Promise(function (ok) {
      var selesai = false;
      Modal.buka({ judul: judul, isi: '<p>' + isi + '</p>', saatTutup: function () { if (!selesai) ok(false); },
        tombol: [{ teks: 'Batal' }, { teks: teksOk || 'Ya, lanjutkan', kelas: bahaya ? 'hapus' : 'utama-b', aksi: function () { selesai = true; ok(true); } }] });
    });
  }
};
/* Tandai galat validasi dari server pada form */
function tandaiGalat(form, fields) {
  $$('.err', form).forEach(function (e) { e.remove(); }); $$('.salah', form).forEach(function (e) { e.classList.remove('salah'); });
  var pertama = null;
  Object.keys(fields || {}).forEach(function (k) {
    var inp = form.querySelector('[name="' + k + '"]'); if (!inp) return;
    var w = inp.closest('.f') || inp.parentNode; inp.classList.add('salah');
    var e = document.createElement('span'); e.className = 'err'; e.textContent = fields[k]; w.appendChild(e);
    if (!pertama) pertama = inp;
  });
  if (pertama) { pertama.focus({ preventScroll: true }); pertama.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
}
function nilaiForm(form) { var o = {}; $$('[name]', form).forEach(function (el) { if (el.type === 'radio') { if (el.checked) o[el.name] = el.value; } else if (el.type === 'checkbox') o[el.name] = el.checked; else if (el.type !== 'file' && typeof el.value === 'string') o[el.name] = el.value.trim(); }); return o; }
function sibuk(btn, p) { btn.classList.add('sibuk'); btn.disabled = true; return p.finally(function () { btn.classList.remove('sibuk'); btn.disabled = false; }); }
function unduhBlob(blob, nama) { var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nama; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500); }
function b64KeBlob(b64, mime) { var bin = atob(b64), u = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new Blob([u], { type: mime }); }
function bukaBerkas(fileId, unduh) {
  return T('berkas.buka', { fileId: fileId }).then(function (r) {
    var blob = b64KeBlob(r.b64, r.mime);
    if (unduh) return unduhBlob(blob, r.nama);
    var w = window.open(URL.createObjectURL(blob), '_blank'); if (!w) unduhBlob(blob, r.nama);
  }).catch(Toast.galat);
}
/* Baca berkas → {mime, b64}; gambar dikompres di peramban (maks sisi 1600 px, JPEG 0.82) */
function bacaBerkas(file, maksByte) {
  return new Promise(function (ok, gagal) {
    if (!file) return ok(null);
    var keB64 = function (blob) { var fr = new FileReader(); fr.onload = function () { ok({ mime: blob.type || file.type, b64: String(fr.result).split(',')[1], nama: file.name, ukuran: blob.size }); }; fr.onerror = function () { gagal(new Error('Berkas tidak dapat dibaca.')); }; fr.readAsDataURL(blob); };
    if (/^image\/(jpeg|png)$/.test(file.type) && file.size > 350000) {
      var img = new Image(); img.onload = function () {
        var s = Math.min(1, 1600 / Math.max(img.width, img.height)), c = document.createElement('canvas');
        c.width = Math.round(img.width * s); c.height = Math.round(img.height * s); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        c.toBlob(function (b) { URL.revokeObjectURL(img.src); if (b.size > (maksByte || 5242880)) return gagal(new Error('Ukuran berkas melebihi 5 MB.')); keB64(b); }, 'image/jpeg', 0.82);
      }; img.onerror = function () { gagal(new Error('Gambar tidak dapat dibaca.')); }; img.src = URL.createObjectURL(file);
    } else { if (file.size > (maksByte || 5242880)) return gagal(new Error('Ukuran berkas melebihi 5 MB.')); keB64(file); }
  });
}

/* ====================================================================
 * Router instan: skeleton > 90 ms, penjaga seq, segarkan diam, muat ulang redup
 * ================================================================== */
var Halaman = {}, HST = {};
var Router = {
  seq: 0, kini: null,
  daftar: function (id, def) { Halaman[id] = def; },
  urai: function () {
    var h = location.hash.replace(/^#\/?/, ''), qi = h.indexOf('?'), jalur = qi >= 0 ? h.slice(0, qi) : h, qs = qi >= 0 ? h.slice(qi + 1) : '';
    var seg = jalur.split('/').filter(Boolean), q = {};
    qs.split('&').forEach(function (p) { if (!p) return; var kv = p.split('='); q[decodeURIComponent(kv[0])] = decodeURIComponent((kv[1] || '').replace(/\+/g, ' ')); });
    return { id: seg[0] || 'dashboard', param: seg.slice(1).map(decodeURIComponent), q: q };
  },
  ke: function (hash) { if (location.hash === hash) this.tampilkan(); else location.hash = hash; },
  tampilkan: function (o) {
    o = o || {};
    if (!Sesi.boot) return;
    var r = this.urai(), menu = Sesi.boot.menu, id = r.id;
    if (!Halaman[id] || (menu.indexOf(id) < 0 && !Halaman[id].induk) || (Halaman[id].induk && menu.indexOf(Halaman[id].induk) < 0)) id = 'dashboard';
    var def = Halaman[id], seq = ++this.seq, isi = $('#isi'), self = this;
    this.kini = { id: id, r: r };
    Shell.tandaiMenu(def.induk || id);
    document.title = (def.judul || 'MCU Tracker') + ' · MCU Tracker';
    var el = document.createElement('div'); el.className = 'isi-hal';
    var nanti = [];
    var ctx = { el: el, q: r.q, param: r.param, id: id, st: HST[id] = HST[id] || {},
      basi: function () { return seq !== self.seq; },
      on: function (ev, sel, fn) { el.addEventListener(ev, function (e) { var t = e.target.closest(sel); if (t && el.contains(t)) fn(e, t); }); },
      nanti: function (fn) { nanti.push(fn); },
      muatUlang: function () { self.muatUlang(); } };
    var tampil = false, skel = o.diam ? null : setTimeout(function () { if (!tampil && seq === self.seq) { isi.innerHTML = '<div class="isi-hal">' + (def.kerangka ? def.kerangka() : kerangkaUmum()) + '</div>'; } }, 90);
    var y = o.diam ? window.scrollY : 0;
    Promise.resolve().then(function () { return def.render(ctx); }).then(function () {
      tampil = true; clearTimeout(skel);
      if (seq !== self.seq) return;
      isi.innerHTML = ''; isi.appendChild(el);
      nanti.forEach(function (fn) { try { fn(); } catch (e) { console.error(e); } });
      if (o.diam) window.scrollTo(0, y); else if (!o.tetapGulir) window.scrollTo(0, 0);
    }, function (e) {
      tampil = true; clearTimeout(skel);
      if (seq !== self.seq) return;
      console.error(e);
      if (o.diam) return;
      isi.innerHTML = '<div class="kartu kosong">' + ikon(e && e.code === 'JARINGAN' ? 'wifi-off' : 'circle-alert') + '<b>' + esc((e && e.message) || 'Gagal memuat halaman.') + '</b><button class="btn" id="cobaLagi">' + ikon('refresh-cw') + 'Coba lagi</button></div>';
      $('#cobaLagi').onclick = function () { Router.tampilkan(); };
    });
  },
  segarkanDiam: debounce(function () { Router.tampilkan({ diam: true }); }, 120),
  muatUlang: function () { var h = $('#isi .isi-hal'); if (h) h.classList.add('redup'); this.tampilkan({ diam: true }); }
};
function kerangkaUmum() {
  return '<div class="skel" style="height:30px;width:280px;margin-bottom:10px"></div><div class="skel" style="height:16px;width:420px;max-width:80%;margin-bottom:24px"></div>' +
    '<div class="grid g4">' + '<div class="skel" style="height:118px"></div>'.repeat(4) + '</div><div class="skel mt" style="height:320px"></div>';
}
function kerangkaTabel() { return '<div class="skel" style="height:30px;width:300px;margin-bottom:22px"></div><div class="skel" style="height:64px;margin-bottom:16px"></div>' + '<div class="skel" style="height:52px;margin-bottom:8px"></div>'.repeat(7); }

/* ====================================================================
 * Shell: sidebar, menu bawah HP, tema, PWA
 * ================================================================== */
var MENU = {
  dashboard: { label: 'Dashboard', ik: 'layout-dashboard' }, karyawan: { label: 'Karyawan', ik: 'users' },
  input: { label: 'Input MCU', ik: 'clipboard-plus' }, followup: { label: 'Follow Up', ik: 'clipboard-check' },
  laporan: { label: 'Laporan', ik: 'chart-column' }, impor: { label: 'Impor', ik: 'file-up' }, pengaturan: { label: 'Pengaturan', ik: 'settings' }
};
var Shell = {
  gambar: function () {
    var b = Sesi.boot, menu = b.menu;
    var nav = menu.map(function (id) { var m = MENU[id], bd = Shell.badge(id); return '<a href="#/' + id + '" data-menu="' + id + '" title="' + m.label + '">' + ikon(m.ik) + '<span>' + m.label + '</span>' + bd + '</a>'; }).join('');
    var bawahIds = menu.length > 4 ? ['dashboard', 'karyawan', 'input', 'followup'] : menu.slice();
    var bawah = bawahIds.map(function (id) { var m = MENU[id]; return '<a href="#/' + id + '" data-menu="' + id + '">' + ikon(m.ik) + '<span>' + (id === 'input' ? 'Input' : m.label) + '</span>' + Shell.badge(id) + '</a>'; }).join('') +
      '<button type="button" id="btnLainnya">' + ikon('ellipsis') + '<span>Lainnya</span></button>';
    $('#app').innerHTML =
      '<div id="offline" class="offline" hidden>' + ikon('wifi-off', 'k') + ' Koneksi ke server terputus. Data yang tampil mungkin belum terbaru.</div>' +
      (API.demo() ? '<div class="offline" style="background:var(--teal-d)">Mode demo · data contoh tersimpan di browser ini saja · <button class="tautan" style="color:#fff;text-decoration:underline" id="keluarDemo">keluar demo</button></div>' : '') +
      '<div class="shell"><aside class="side"><div class="brand">' + Logo.html() + '<div><b>' + esc(b.branding.perusahaan) + '</b><small>MCU Tracker</small></div></div>' +
      '<nav class="nav" aria-label="Menu utama">' + nav + '</nav>' +
      '<div class="side-bawah"><button type="button" data-ganti-tema>' + ikon('moon') + '<span>Mode Gelap</span></button>' +
      '<button type="button" id="btnInstal" hidden>' + ikon('smartphone') + '<span>Pasang di HP/PC</span></button>' +
      '<div class="me">' + ikon('circle-user', 'b') + '<div><b>' + esc(b.me.nama || b.me.email) + '</b><small>' + esc(b.me.peran === 'Admin' ? 'Admin HSE' : 'Atasan') + '</small></div></div>' +
      '<button type="button" data-keluar>' + ikon('log-out') + '<span>Keluar</span></button>' + tandaApp() + '</div></aside>' +
      '<div class="utama"><main id="isi" tabindex="-1"></main></div></div>' +
      '<nav class="bawah" aria-label="Menu">' + bawah + '</nav>';
    $('#btnLainnya').onclick = Shell.lainnya;
    var kd = $('#keluarDemo'); if (kd) kd.onclick = function () { sessionStorage.removeItem('mcu_demo'); Sesi.hapus(); location.href = location.pathname; };
    Tema.tombol(); PWA.tombol(); tandaiVersiServer();
  },
  badge: function (id) { var b = (Sesi.boot.badge || {}); var n = id === 'followup' ? b.followup : 0; return n ? '<span class="badge num">' + n + '</span>' : ''; },
  tandaiMenu: function (id) { $$('[data-menu]').forEach(function (a) { a.classList.toggle('aktif', a.getAttribute('data-menu') === id); if (a.getAttribute('data-menu') === id) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); }); var l = $('#btnLainnya'); if (l) l.classList.toggle('aktif', ['laporan', 'impor', 'pengaturan'].indexOf(id) >= 0); },
  lainnya: function () {
    var menu = Sesi.boot.menu.filter(function (id) { return ['laporan', 'impor', 'pengaturan'].indexOf(id) >= 0; });
    var m = Modal.buka({ judul: 'Menu lainnya', kaki: false, tanpaFokus: true, isi: '<nav class="nav lainnya-dlg">' + menu.map(function (id) { return '<a href="#/' + id + '">' + ikon(MENU[id].ik) + '<span>' + MENU[id].label + '</span></a>'; }).join('') +
      '<a href="#" data-ganti-tema>' + ikon('moon') + '<span>Mode Gelap / Terang</span></a><a href="#" data-instal hidden>' + ikon('smartphone') + '<span>Pasang aplikasi di HP</span></a><a href="#" data-keluar>' + ikon('log-out') + '<span>Keluar (' + esc(Sesi.boot.me.email) + ')</span></a></nav>' + tandaApp() });
    tandaiVersiServer();
    if (PWA.prompt) $('[data-instal]', m.el).hidden = false;
    m.el.addEventListener('click', function (e) { if (e.target.closest('a')) { if (e.target.closest('[data-ganti-tema],[data-keluar],[data-instal]')) e.preventDefault(); if (e.target.closest('[data-instal]')) PWA.pasang(); m.tutup(); } });
  }
};
var Tema = {
  terapkan: function () { var t = localStorage.getItem('mcu_tema') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'gelap' : 'terang'); document.documentElement.setAttribute('data-tema', t); var mc = $('meta[name=theme-color]'); if (mc) mc.content = t === 'gelap' ? '#161D21' : '#00685B'; },
  ganti: function () { var t = document.documentElement.getAttribute('data-tema') === 'gelap' ? 'terang' : 'gelap'; localStorage.setItem('mcu_tema', t); Tema.terapkan(); Tema.tombol(); },
  tombol: function () { var g = document.documentElement.getAttribute('data-tema') === 'gelap'; $$('.side [data-ganti-tema]').forEach(function (b) { b.innerHTML = ikon(g ? 'sun' : 'moon') + '<span>' + (g ? 'Mode Terang' : 'Mode Gelap') + '</span>'; }); }
};
document.addEventListener('click', function (e) {
  if (e.target.closest('[data-ganti-tema]')) Tema.ganti();
  else if (e.target.closest('[data-keluar]')) Modal.konfirmasi('Keluar dari aplikasi?', 'Data yang tersimpan sementara di browser ini akan dihapus.', 'Keluar').then(function (y) { if (y) Sesi.keluar(); });
  else if (e.target.closest('#btnInstal')) PWA.pasang();
});
var PWA = {
  prompt: null,
  daftar: function () {
    if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('./sw.js').catch(function () { });
    window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); PWA.prompt = e; PWA.tombol(); });
  },
  tombol: function () { var b = $('#btnInstal'); if (b) b.hidden = !PWA.prompt; },
  pasang: function () { if (!PWA.prompt) return Toast.tampil('Buka menu browser → "Tambahkan ke layar utama".'); PWA.prompt.prompt(); PWA.prompt.userChoice.finally(function () { PWA.prompt = null; PWA.tombol(); }); }
};

/* Prefetch niat: kursor/jari/fokus pada tautan menu → ambil data halaman segera */
var niatTerakhir = {};
['mouseover', 'touchstart', 'focusin'].forEach(function (ev) {
  document.addEventListener(ev, function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#/"]'); if (!a || !Sesi.boot) return;
    var id = a.getAttribute('href').slice(2).split(/[?\/]/)[0], d = Halaman[id];
    if (!d || !d.muat || Date.now() - (niatTerakhir[id] || 0) < 30000) return;
    niatTerakhir[id] = Date.now(); Data.prefetch(d.muat({}, []), true);
  }, { passive: true });
});

/* Polling adaptif ringan: hanya saat tab terlihat, untuk badge */
var aktifTerakhir = Date.now();
['click', 'keydown', 'touchstart'].forEach(function (ev) { document.addEventListener(ev, function () { aktifTerakhir = Date.now(); }, { passive: true }); });
function polling() {
  var jeda2 = Date.now() - aktifTerakhir > 120000 ? 180000 : 60000;
  setTimeout(function () {
    if (Sesi.boot && document.visibilityState === 'visible' && !API.demo()) {
      API.panggil('auth.boot', {}, { diam: true }).then(function (b) { if (hashData(b.badge) !== hashData(Sesi.boot.badge)) { Sesi.terapkanBoot(b); Shell.gambar(); Router.tampilkan({ diam: true }); } }).catch(function () { });
    }
    polling();
  }, jeda2);
}

/* ====================================================================
 * Aplikasi: boot tanpa menunggu (F5), login 1 panggilan, layar masuk
 * ================================================================== */
var Demo = { kirim: function (req) { return Demo.siap().then(function () { return window.DEMO_SERVER.post(req); }); },
  siap: function () {
    if (window.DEMO_SERVER) return Promise.resolve();
    if (!Demo._p) Demo._p = ['js/demo/gas-mock.js', 'js/demo/backend.js', 'js/demo/demo.js'].reduce(function (p, src) { return p.then(function () { return new Promise(function (ok, gagal) { var s = document.createElement('script'); s.src = src + '?v=' + VERSI_APP; s.onload = ok; s.onerror = function () { gagal(new Error('Berkas mode demo tidak ditemukan.')); }; document.head.appendChild(s); }); }); }, Promise.resolve());
    return Demo._p;
  } };

var Aplikasi = {
  muatAwal: function () { var d = Halaman.dashboard; return d && d.muat ? d.muat({}, []) : []; },
  mulai: function () {
    Tema.terapkan(); PWA.daftar();
    if (/[?&]demo=1/.test(location.search)) sessionStorage.setItem('mcu_demo', '1');
    window.addEventListener('hashchange', function () { Router.tampilkan(); });
    window.addEventListener('online', function () { API.setPutus(false); });
    if (!Sesi.muat()) return Aplikasi.layarMasuk();
    var bootLama = Sesi.bootTersimpan();
    if (bootLama) {
      Sesi.terapkanBoot(bootLama); Data.pulihkanSesi(); Aplikasi.tampilkanShell();
      API.panggil('auth.boot', {}, { diam: true }).then(function (b) {
        if (hashData(b) !== hashData(bootLama)) { Sesi.terapkanBoot(b); Shell.gambar(); Router.tampilkan({ diam: true }); }
      }).catch(function (er) { if (er.code === 'AUTH_REQUIRED') Sesi.berakhir(er.message); });
    } else Aplikasi.mulaiDenganBoot();
  },
  mulaiDenganBoot: function () {
    $('#app').innerHTML = '<div style="display:grid;place-items:center;min-height:100vh"><div class="kosong">' + ikon('shield-plus', 'b') + '<b>Memuat MCU Tracker…</b></div></div>';
    Data.pulihkanSesi();
    return T('auth.boot', {}).then(function (b) { Sesi.terapkanBoot(b); Aplikasi.tampilkanShell(); }, function (e) { if (e.code === 'AUTH_REQUIRED') return; Aplikasi.layarMasuk(e.message); });
  },
  tampilkanShell: function () {
    Shell.gambar(); Router.tampilkan(); polling();
    var menu = Sesi.boot.menu;
    Data.prefetch(menu.slice(0, 5).reduce(function (a, id) { var d = Halaman[id]; return d && d.muat ? a.concat(d.muat({}, [])) : a; }, []));
  },
  layarMasuk: function (pesan) {
    API.hangatkan('masuk'); Logo.sinkron();
    if (!CFG.GAS_API_URL && !API.demo()) return Aplikasi.layarSetup();
    var demo = API.demo();
    $('#app').innerHTML = '<div class="login"><section class="kiri"><div>' + Logo.html() + '<h1>Kesehatan kerja, tercatat rapi.</h1><p>Riwayat Medical Check Up karyawan PT TRIWISNNA, status fit-to-work, pengingat jatuh tempo, dan Laporan Kuartal dalam satu tempat.</p>' +
      '<ul><li>' + ikon('circle-check') + 'Status FIT / FU / Temporary UNFIT / UNFIT terpantau</li><li>' + ikon('calendar-clock') + 'Jadwal MCU mengikuti tanggal lahir</li><li>' + ikon('file-text') + 'Laporan Kepdirjen 185/2019 otomatis</li></ul></div>' +
      tandaApp() + '</section>' +
      '<section class="kanan"><form id="fMasuk" novalidate><div><h1>Masuk</h1><p class="muted" style="margin-top:6px">' + (demo ? 'Mode demo: gunakan email contoh di bawah. Kode OTP tampil di layar.' : 'Gunakan email perusahaan @triwisnna.com. Kode 6 digit akan dikirim ke email Anda.') + '</p></div>' +
      (pesan ? '<div class="catatan err">' + ikon('circle-alert') + '<span>' + esc(pesan) + '</span></div>' : '') +
      '<div id="langkahEmail" class="f"><label for="inEmail">Email perusahaan</label><input class="inp" id="inEmail" name="email" type="email" autocomplete="email" inputmode="email" placeholder="nama@triwisnna.com" value="' + esc((Sesi.me && Sesi.me.email) || localStorage.getItem('mcu_email') || (demo ? 'husni@triwisnna.com' : '')) + '"></div>' +
      '<div id="langkahKode" class="f" hidden><label>Kode dari email</label><div class="otp">' + '<input class="inp" inputmode="numeric" maxlength="1" autocomplete="one-time-code">'.repeat(6) + '</div><small id="infoKode"></small></div>' +
      '<button class="btn utama-b" id="btnMasuk" type="submit">' + ikon('mail') + 'Kirim kode masuk</button>' +
      '<div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><button type="button" class="tautan" id="btnUlang" hidden>Kirim ulang kode</button><button type="button" class="tautan" id="btnDarurat">' + ikon('key-round', 'k') + ' Akses darurat</button></div>' +
      (demo ? '<p class="kecil muted">Akun demo: <b>husni@triwisnna.com</b> (Admin HSE) · <b>atasan.civil@triwisnna.com</b> (Atasan).</p>' : (!CFG.GAS_API_URL ? '' : '<p class="kecil muted">Belum terdaftar? Hubungi Admin HSE untuk didaftarkan.</p>')) +
      '</form></section></div>';
    Aplikasi.pasangLogin();
  },
  pasangLogin: function () {
    var f = $('#fMasuk'), tahap = 'email', email = '';
    var otp = $$('.otp input', f);
    otp.forEach(function (inp, i) {
      inp.addEventListener('input', function () { inp.value = inp.value.replace(/\D/g, '').slice(-1); if (inp.value && otp[i + 1]) otp[i + 1].focus(); if (otp.every(function (x) { return x.value; })) f.requestSubmit(); });
      inp.addEventListener('keydown', function (e) { if (e.key === 'Backspace' && !inp.value && otp[i - 1]) otp[i - 1].focus(); });
      inp.addEventListener('paste', function (e) { var t = (e.clipboardData.getData('text') || '').replace(/\D/g, '').slice(0, 6); if (t.length === 6) { e.preventDefault(); otp.forEach(function (x, j) { x.value = t[j]; }); f.requestSubmit(); } });
    });
    var minta = function () {
      email = $('#inEmail').value.trim().toLowerCase();
      var bukaKode = function (info) {
        localStorage.setItem('mcu_email', email);
        tahap = 'kode'; $('#langkahKode').hidden = false; $('#btnUlang').hidden = false; $('#inEmail').readOnly = true;
        $('#infoKode').textContent = info;
        $('#btnMasuk').innerHTML = ikon('log-out') + 'Masuk'; otp[0].focus();
      };
      return T('auth.otpMinta', { email: email }).then(function (r) {
        bukaKode(r.demoKode ? 'Mode demo — kode Anda: ' + r.demoKode : 'Kode dikirim ke ' + email + '. Berlaku ' + r.menit + ' menit. Periksa juga folder Spam.');
      }, function (er) {
        /* kode sudah dikirim < 60 detik lalu (mis. klik dua kali): langsung ke isian kode, jangan berhenti di pesan galat */
        if (er.code === 'RATE_LIMIT' && tahap === 'email') return bukaKode('Kode sudah dikirim ke ' + email + ' kurang dari 1 menit lalu. Masukkan kode dari email itu, atau tekan Kirim ulang setelah 60 detik.');
        throw er;
      });
    };
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var btn = $('#btnMasuk'); $$('.catatan', f).forEach(function (x) { x.remove(); });
      var gagal = function (er) { var c = document.createElement('div'); c.className = 'catatan err'; c.innerHTML = ikon('circle-alert') + '<span></span>'; c.querySelector('span').textContent = er.message; f.insertBefore(c, $('#langkahEmail')); if (er.code === 'AUTH_GAGAL') { otp.forEach(function (x) { x.value = ''; }); otp[0].focus(); } };
      if (tahap === 'email') return sibuk(btn, minta()).catch(gagal);
      var kode = otp.map(function (x) { return x.value; }).join('');
      if (kode.length < 6) return;
      sibuk(btn, T('auth.otpMasuk', { email: email, kode: kode }, { lengkap: true, sesudah: [['auth.boot', {}]].concat(Aplikasi.muatAwal()) }).then(Sesi.masuk)).catch(gagal);
    });
    $('#btnUlang').onclick = function () { minta().then(function () { Toast.tampil('Kode baru dikirim.'); }, Toast.galat); };
    $('#btnDarurat').onclick = function () {
      Modal.buka({ judul: 'Akses darurat', sub: 'Hanya untuk admin saat email tidak bisa dipakai. Sandi ada di Log eksekusi setupAppEnvironment.', isi: '<form class="grid" id="fDar"><div class="f"><label>Nama pengguna</label><input class="inp" name="user" value="darurat" autocomplete="username"></div><div class="f"><label>Kata sandi</label><input class="inp" name="sandi" type="password" autocomplete="current-password"></div></form>',
        tombol: [{ teks: 'Batal' }, { teks: 'Masuk', kelas: 'utama-b', aksi: function (l) { var v = nilaiForm($('#fDar', l)); return T('auth.darurat', v, { lengkap: true, sesudah: [['auth.boot', {}]].concat(Aplikasi.muatAwal()) }).then(Sesi.masuk); } }] });
    };
  },
  layarSetup: function () {
    $('#app').innerHTML = '<div style="display:grid;place-items:center;min-height:100vh;padding:20px"><div class="kartu" style="max-width:520px;display:grid;gap:14px"><span class="eyebrow">' + ikon('settings', 'k') + ' Konfigurasi belum lengkap</span><h1>MCU Tracker belum terhubung ke server</h1>' +
      '<p class="muted">Isi alamat Web App Google Apps Script (berakhiran <code>/exec</code>) di berkas <code>js/config.js</code>, lalu kirim ulang ke GitHub. Ikuti panduan instalasi.</p>' +
      '<div style="display:flex;gap:10px;flex-wrap:wrap"><a class="btn utama-b" href="?demo=1">' + ikon('eye') + 'Coba mode demo</a></div></div></div>';
  }
};
