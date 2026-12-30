/* DIBUAT OTOMATIS oleh tools/bangun-demo.js dari folder backend/. Jangan diedit manual.
 * Hanya dimuat saat mode demo. Tidak ada data asli di sini. */
window.MCUBackend = function (g) {
  var SpreadsheetApp = g.SpreadsheetApp, CacheService = g.CacheService, PropertiesService = g.PropertiesService, LockService = g.LockService, Utilities = g.Utilities, Session = g.Session, ContentService = g.ContentService, HtmlService = g.HtmlService, MailApp = g.MailApp, UrlFetchApp = g.UrlFetchApp, DriveApp = g.DriveApp, ScriptApp = g.ScriptApp, Logger = g.Logger, DocumentApp = g.DocumentApp, Drive = g.Drive;

/* ===== Config.gs ===== */
/* =====================================================================
 * Config.gs — Struktur tabel, peran, status, dan nilai bawaan MCU Tracker
 * Tidak ada rahasia di berkas ini. Rahasia ada di Script Properties.
 * ===================================================================== */

var APP_NAME = 'MCU Tracker';
var APP_VERSION = '1.0.14';

/* Skema spreadsheet. key = kolom kunci unik (dipakai DB.get / DB.update). */
var SKEMA = {
  Karyawan: {
    key: 'NoID',
    kolom: ['NoID', 'Nama', 'JenisKelamin', 'TglLahir', 'GolDarah', 'Jabatan', 'Departemen', 'Section',
      'EmailAtasan', 'NoWA', 'StatusAktif', 'DibuatPada', 'DiubahPada'],
    teks: ['NoID', 'NoWA']
  },
  MCU: {
    key: 'IDMCU',
    kolom: ['IDMCU', 'NoID', 'TglMCU', 'Kategori', 'TipeMCU', 'TempatMCU', 'Visus', 'Merokok', 'BMI', 'GulaDarah',
      'Sistolik', 'Diastolik', 'LDL', 'TotalKolesterol', 'Audiometri', 'Spirometri', 'XRay', 'MantouxTest',
      'LogamBerat', 'LabUrin', 'LabDarah', 'KeteranganRujukan', 'Status', 'Rekomendasi', 'TglEmailVerifikasi',
      'DokterPemverifikasi', 'BuktiVerifikasiURL', 'TglMCUBerikutnya',
      'FlagBMI', 'FlagGula', 'FlagSistolik', 'FlagDiastolik', 'FlagLDL', 'FlagTC', 'JmlFaktorRisiko',
      'PernahFU', 'TglPenutupan', 'Sumber', 'Dihapus', 'DiinputOleh', 'DiinputPada', 'DiubahPada', 'KadarPb', 'KadarCr',
      'DASS21', 'SkorDepresi', 'KatDepresi', 'SkorKecemasan', 'KatKecemasan', 'SkorStres', 'KatStres'],
    teks: ['IDMCU', 'NoID', 'Visus', 'DASS21']
  },
  FollowUp: {
    key: 'IDFU',
    kolom: ['IDFU', 'IDMCU', 'Ke', 'Tanggal', 'Kategori', 'Tindakan', 'Hasil', 'Petugas', 'DibuatPada'],
    teks: ['IDFU', 'IDMCU']
  },
  Pengguna: {
    key: 'Email',
    kolom: ['Email', 'Nama', 'Peran', 'DepartemenDipantau', 'NoWA', 'Aktif', 'TerakhirMasuk', 'DibuatPada'],
    teks: ['Email', 'NoWA']
  },
  ProfilPerusahaan: { key: 'Kunci', kolom: ['Kunci', 'Nilai', 'Keterangan'], teks: ['Kunci', 'Nilai'] },
  IndikatorKuartal: {
    key: 'Periode',
    kolom: ['Periode', 'JamKerjaKumulatif', 'PekerjaKumulatif', 'PekerjaLayak', 'PekerjaSakit', 'HariHilang',
      'JumlahSpell', 'KasusPAK', 'KeteranganParameter', 'TempatTanggal', 'DiubahPada'],
    teks: ['Periode']
  },
  FaktorRisikoLingkungan: { key: 'ID', kolom: ['ID', 'Periode', 'Faktor', 'Ada', 'Keterangan'], teks: ['ID', 'Periode'] },
  ProgramKesehatan: { key: 'ID', kolom: ['ID', 'Periode', 'Urutan', 'Program'], teks: ['ID', 'Periode'] },
  Master: { key: 'ID', kolom: ['ID', 'Jenis', 'Kode', 'Nilai', 'Urutan'], teks: ['ID', 'Kode', 'Nilai'] },
  Dokumen: {
    key: 'Kode',
    kolom: ['Kode', 'Jenis', 'RefID', 'Nomor', 'NoID', 'Nama', 'Status', 'BerlakuSampai', 'FileIdPDF', 'FileIdDOCX',
      'HashPdf', 'DiterbitkanOleh', 'Terbit', 'Aktif'],
    teks: ['Kode', 'RefID', 'NoID']
  },
  AntrianNotif: {
    key: 'AntrianID',
    kolom: ['AntrianID', 'Kanal', 'Tujuan', 'NamaPenerima', 'Subjek', 'Pesan', 'Event', 'RefID', 'Status',
      'Percobaan', 'Respon', 'DibuatPada', 'DikirimPada'],
    teks: ['AntrianID', 'Tujuan']
  },
  Log: { key: 'ID', kolom: ['ID', 'Waktu', 'Email', 'Aksi', 'Sheet', 'IDData', 'Ringkasan'], teks: ['ID', 'IDData'] }
};

var PERAN = { ADMIN: 'Admin', ATASAN: 'Atasan' };

var STATUS = {
  MENUNGGU: 'Menunggu Verifikasi', FIT: 'FIT', FU: 'FU', TU: 'Temporary UNFIT', UNFIT: 'UNFIT'
};
var DAFTAR_STATUS = [STATUS.MENUNGGU, STATUS.FIT, STATUS.FU, STATUS.TU, STATUS.UNFIT];

/* Kolom hasil lab / medis: TIDAK PERNAH dikirim ke peran Atasan. */
var KOLOM_MEDIS = ['Visus', 'Merokok', 'BMI', 'GulaDarah', 'Sistolik', 'Diastolik', 'LDL', 'TotalKolesterol',
  'Audiometri', 'Spirometri', 'XRay', 'MantouxTest', 'LogamBerat', 'KadarPb', 'KadarCr', 'LabUrin', 'LabDarah', 'KeteranganRujukan',
  'Rekomendasi', 'TglEmailVerifikasi', 'DokterPemverifikasi', 'BuktiVerifikasiURL', 'FlagBMI', 'FlagGula',
  'FlagSistolik', 'FlagDiastolik', 'FlagLDL', 'FlagTC', 'JmlFaktorRisiko', 'TipeMCU', 'TempatMCU', 'DiinputOleh',
  'DASS21', 'SkorDepresi', 'KatDepresi', 'SkorKecemasan', 'KatKecemasan', 'SkorStres', 'KatStres'];

/* DASS-21 (Lovibond & Lovibond 1995): jumlah 7 butir tiap skala × 2. batas = nilai tertinggi Normal, Ringan, Sedang, Berat. */
var DASS_SKALA = [
  { k: 'Depresi', butir: [3, 5, 10, 13, 16, 17, 21], batas: [9, 13, 20, 27] },
  { k: 'Kecemasan', butir: [2, 4, 7, 9, 15, 19, 20], batas: [7, 9, 14, 19] },
  { k: 'Stres', butir: [1, 6, 8, 11, 12, 14, 18], batas: [14, 18, 25, 33] }
];
var DASS_TINGKAT = ['Normal', 'Ringan', 'Sedang', 'Berat', 'Sangat Berat'];
var GOL_DARAH = ['A', 'B', 'AB', 'O', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

var PARAMETER_MCU = [
  { k: 'Audiometri', label: 'Audiometri' }, { k: 'Spirometri', label: 'Spirometri' },
  { k: 'XRay', label: 'X-Ray' }, { k: 'MantouxTest', label: 'Mantoux Test' },
  { k: 'LogamBerat', label: 'Logam Berat' }, { k: 'LabDarah', label: 'Lab Darah' }, { k: 'LabUrin', label: 'Lab Urin' }
];

var FAKTOR_RISIKO = [
  { k: 'Merokok', flag: 'Merokok', label: 'Perokok' },
  { k: 'BMI', flag: 'FlagBMI', label: 'IMT > 25' },
  { k: 'Gula', flag: 'FlagGula', label: 'Gula Darah > 110' },
  { k: 'Sistolik', flag: 'FlagSistolik', label: 'TD Sistolik > 130' },
  { k: 'Diastolik', flag: 'FlagDiastolik', label: 'TD Diastolik > 80' },
  { k: 'LDL', flag: 'FlagLDL', label: 'LDL > 150' },
  { k: 'TC', flag: 'FlagTC', label: 'Kolesterol Total > 200' }
];

var FAKTOR_LINGKUNGAN = ['Kebisingan', 'Debu/Partikulat', 'Logam Berat (welder/painter)', 'Iklim Kerja Panas',
  'Manual Handling', 'Getaran', 'Gas Berbahaya', 'Bahan Kimia', 'Mikrobiologi', 'Gerakan Repetitif'];

/* Nilai awal sheet Master (bisa diubah Admin di menu Pengaturan). */
var MASTER_BAWAAN = {
  Departemen: ['Civil Work', 'Support Operation', 'LV Maintenance', 'Maintenance', 'HSE', 'HR & GA', 'Finance'],
  Kategori: ['Pre-employment', 'Renewal', 'Khusus'],
  TipeMCU: ['A', 'B', 'B, Treadmill Test', 'B, Logam PbCr', 'Paket Lengkap'],
  Klinik: ['RS Pelita Kasih', 'RS Pupuk Kaltim Prima', 'RS Medika Sangatta', 'RS Meloy', 'RS Restu Ibu Balikpapan'],
  KategoriFU: ['LP', 'THT', 'Gula', 'Tekanan Darah', 'Kolesterol', 'Paru', 'Mata', 'Lainnya'],
  /* Logam berat (laporan PbCr): Pb darah ≤ 9 µg/dL, Kromium urin < 25 µg/L dianggap dalam batas normal */
  AmbangLogam: { KadarPb: 9, KadarCr: 25 },
  Ambang: { BMI: 25, GulaDarah: 110, Sistolik: 130, Diastolik: 80, LDL: 150, TotalKolesterol: 200 },
  /* Tingkat risiko: jumlah faktor (0–5) mulai disebut Sedang / Tinggi. Di bawah batas Sedang = Rendah. */
  TingkatRisiko: { Sedang: 2, Tinggi: 4 },
  Interval: { 'Pre-employment': 12, Renewal: 12, Khusus: 6 },
  /* Jadwal MCU ikut tanggal lahir (bulan). JendelaMCU = MCU boleh dilakukan mulai sekian bulan sebelum tanggal lahir.
     JarakMaks 12-17 = jatuh tempo tidak boleh lebih lama dari itu sejak MCU terakhir; 18 = murni ikut tanggal lahir. */
  JatuhTempo: { JendelaMCU: 1, Pengingat1: 2, Pengingat2: 1, JarakMaks: 18 },
  Rentang: { BMI: '10-60', GulaDarah: '30-600', Sistolik: '60-250', Diastolik: '30-150', LDL: '20-400', TotalKolesterol: '50-600', KadarPb: '0-150', KadarCr: '0-300' }
};

var PROFIL_BAWAAN = [
  ['NamaPerusahaan', 'PT TRIWISNNA', 'Nama perusahaan di kop laporan'],
  ['NamaPJO', '', 'Penanggung Jawab Operasional'],
  ['NoIzin', '', 'Nomor izin usaha'],
  ['JenisUsaha', 'Jasa Pertambangan', 'Jenis usaha'],
  ['SubBidang', '', 'Sub bidang usaha (satu per baris)'],
  ['Aktivitas', '', 'Sekilas aktivitas perusahaan'],
  ['Alamat', '', 'Alamat kantor'],
  ['Kota', 'Sangatta', 'Kota tempat tanda tangan'],
  ['LogoFileId', '', 'ID berkas logo di Drive (diisi otomatis saat unggah logo)'],
  ['DibuatNama', '', 'Penanda tangan: Dibuat oleh'], ['DibuatJabatan', 'Dokter Perusahaan', ''],
  ['DiketahuiNama', '', 'Penanda tangan: Diketahui oleh'], ['DiketahuiJabatan', 'HSE Superintendent', ''],
  ['DisetujuiNama', '', 'Penanda tangan: Disetujui oleh'], ['DisetujuiJabatan', 'Penanggung Jawab Operasional', ''],
  ['SuratFitNama', '', 'Penanda tangan Surat Fit to Work'], ['SuratFitJabatan', 'Dokter Perusahaan', ''],
  ['APP_URL', '', 'Alamat frontend (GitHub Pages), untuk QR verifikasi & tautan email'],
  ['NotifEmailAktif', 'Ya', 'Kirim notifikasi email'],
  ['NotifWAAktif', 'Tidak', 'Kirim notifikasi WhatsApp (perlu token Fonnte)'],
  ['PengingatMCU', 'Tidak', 'Kirim pengingat jadwal MCU ke karyawan (WA), atasan & Admin HSE (email/WA)']
];

/* Notifikasi: tanpa detail medis. */
var NOTIF_EVENTS = {
  STATUS_TIDAK_FIT: {
    label: 'Anggota tim Temporary UNFIT / UNFIT (ke atasan)',
    subjek: '[MCU Tracker] {nama} berstatus {status}',
    pesan: 'Yth. {penerima},\n\nAnggota tim Anda:\nNama: {nama}\nNoID: {noid}\nDepartemen: {departemen}\nStatus kelaikan kerja: *{status}*\nBatas tindak lanjut: {batas}\n\nMohon koordinasi dengan HSE. Detail medis hanya dapat diakses oleh Admin HSE.\n— {perusahaan}'
  },
  PENGINGAT_KARYAWAN: {
    label: 'Pengingat jadwal MCU (ke karyawan)', subjek: '[MCU Tracker] Jadwal MCU Anda',
    pesan: 'Yth. {penerima},\n\nMCU berkala Anda jatuh tempo pada *{tempo}*.\n{arahan}\n\nMohon hubungi HSE untuk penjadwalan.\n— {perusahaan}'
  },
  PENGINGAT_ATASAN: {
    label: 'Pengingat jadwal MCU anggota tim (ke atasan)', subjek: '[MCU Tracker] Jadwal MCU {jumlah} anggota tim Anda',
    pesan: 'Yth. {penerima},\n\nAnggota tim Anda yang perlu dijadwalkan MCU:\n{daftar}\n\nMohon atur jadwal kerjanya bersama HSE.\n— {perusahaan}'
  },
  PENGINGAT_ADMIN: {
    label: 'Pengingat jadwal MCU (ke Admin HSE)', subjek: '[MCU Tracker] {jumlah} karyawan perlu dijadwalkan MCU',
    pesan: 'Yth. {penerima},\n\nKaryawan yang masuk masa pengingat MCU:\n{daftar}\n— {perusahaan}'
  },
  RINGKASAN_MINGGUAN: {
    label: 'Ringkasan mingguan (ke Admin HSE)',
    subjek: '[MCU Tracker] Ringkasan mingguan {tanggal}',
    pesan: '{isi}'
  },
  OTP: {
    label: 'Kode masuk', subjek: 'Kode masuk MCU Tracker: {kode}',
    pesan: 'Kode masuk MCU Tracker Anda: {kode}\nBerlaku 10 menit. Abaikan email ini bila Anda tidak meminta kode.'
  }
};

var SESI_JAM = 8;            // masa berlaku token sesi (PRD 8.1)
var OTP_MENIT = 10;          // masa berlaku kode OTP
var DOMAIN_BAWAAN = 'triwisnna.com';
var EMAIL_ADMIN_AWAL = 'husni@triwisnna.com';
var MAKS_UNGGAH_BYTE = 5 * 1024 * 1024;


/* ===== Core.gs ===== */
/* =====================================================================
 * Core.gs — Inti server: pintu masuk API, Script Properties, cache 2 lapis,
 * mesin tabel di memori, kunci tulis, token sesi HMAC, dan utilitas.
 * Pola: gas-pro-api + gas-scale-turbo2 + gas-rahasia-script-properties.
 * ===================================================================== */

/* ---------------------------------------------------------------------
 * 1. PINTU MASUK
 * POST text/plain { action, token, payload } → { ok, data, error, ms, v, cached?, tokenBaru?, nq?, sesudah? }
 * ------------------------------------------------------------------- */
function doPost(e) {
  var t0 = Date.now(), req, res;
  resetEksekusi_();
  try { req = JSON.parse(e.postData.contents); }
  catch (x) { return json_({ ok: false, error: { code: 'VALIDATION', message: 'Format permintaan tidak valid.' } }); }
  try {
    if (req.action === 'batch') {
      var calls = (req.payload && req.payload.calls) || [];
      res = { ok: true, data: calls.slice(0, 10).map(function (c) {
        var a = aksi_(c.action);
        if (!a || a.tulis) return { ok: false, error: { code: 'VALIDATION', message: 'Batch hanya untuk aksi baca.' } };
        return jalankan_({ action: c.action, token: req.token, payload: c.payload || {} });
      }) };
    } else {
      var sesudah = req.payload && req.payload._sesudah;
      if (sesudah) delete req.payload._sesudah;
      res = jalankan_(req);
      if (res.ok && sesudah) res.sesudah = bacaSesudah_(sesudah, res, req.token);
    }
  } catch (err) {
    console.error(err && err.stack);
    res = { ok: false, error: { code: 'SERVER', message: 'Terjadi kesalahan server: ' + (err && err.message) } };
  }
  res.ms = Date.now() - t0; res.v = APP_VERSION;
  if (_NQ > 0) res.nq = _NQ;
  if (res.ms > 5000) console.warn('LAMBAT ' + (req && req.action) + ' ' + res.ms + ' ms');
  return json_(res);
}

function doGet(e) {
  resetEksekusi_();
  var p = (e && e.parameter) || {};
  if (p.w) return json_({ ok: true, data: hangatkan_(String(p.w)) });
  if (p.v) return halamanVerifikasi_(String(p.v));
  if (p.ping !== undefined) return json_({ ok: true, success: true, data: { app: APP_NAME, versi: APP_VERSION, siap: !!prop_('SPREADSHEET_ID') } });
  return json_({ ok: true, success: true, data: { app: APP_NAME, versi: APP_VERSION } });
}

function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

/* Reset seluruh memo global (GAS memakai ulang global antar-permintaan pada mesin yang sama). */
function resetEksekusi_() { _SS = null; _DB = {}; _PEND = {}; _NQ = 0; _SEQ = {}; _PROP = null; _PROP_UBAH = {}; _VERS = null; _LOG = []; }

/* Registry aksi: { roles:[..], tulis:bool, publik:bool, fn(ctx, p) } */
var _REG = null;
function registry_() {
  if (_REG) return _REG;
  _REG = {};
  daftarAuth_(_REG); daftarKaryawan_(_REG); daftarMcu_(_REG); daftarDashboard_(_REG);
  daftarLaporan_(_REG); daftarDokumen_(_REG); daftarImpor_(_REG); daftarPengaturan_(_REG); daftarNotif_(_REG); daftarOcr_(_REG);
  return _REG;
}
function aksi_(nama) { return registry_()[nama]; }

/* Aksi baca yang hasilnya di-cache per pengguna (L2). */
var CACHE_AKSI = { 'auth.boot': 1, 'dash.data': 1, 'karyawan.list': 1, 'karyawan.detail': 1, 'fu.list': 1,
  'lap.rekap': 1, 'lap.kuartal': 1, 'set.data': 1, 'mcu.get': 1 };

function jalankan_(req) {
  var a = aksi_(req.action), p = req.payload || {}, kunci = null, sesi = {};
  if (!a) return gagal_('VALIDATION', 'Aksi tidak dikenal: ' + req.action);
  var user = null;
  if (!a.publik) {
    user = verifikasiToken_(req.token, sesi);
    if (!user) return gagal_('AUTH_REQUIRED', 'Sesi berakhir. Silakan masuk kembali.');
    if (a.roles && a.roles.indexOf(user.peran) < 0) return gagal_('FORBIDDEN', 'Anda tidak memiliki akses ke fitur ini.');
  }
  var fresh = !!p._fresh; delete p._fresh;
  if (!a.tulis && CACHE_AKSI[req.action] && !fresh) {
    kunci = 'r_' + versi_('data') + '_' + (user ? user.email : 'publik') + '_' + req.action + '_' + hashPendek_(JSON.stringify(p));
    var hit = CacheX.get(kunci);
    if (hit) { hit.cached = true; if (sesi.tokenBaru) hit.tokenBaru = sesi.tokenBaru; return hit; }
  }
  var res;
  try {
    var data = a.fn({ user: user, action: req.action }, p);
    res = { ok: true, data: data };
  } catch (err) {
    if (err && err.code) res = gagal_(err.code, err.message, err.fields);
    else { console.error(req.action + ': ' + (err && err.stack)); res = gagal_('SERVER', (err && err.message) || 'Kesalahan server.'); }
  }
  if (sesi.tokenBaru) res.tokenBaru = sesi.tokenBaru;
  if (kunci && res.ok) { var s = {}; Object.keys(res).forEach(function (k) { if (k !== 'tokenBaru') s[k] = res[k]; }); CacheX.put(kunci, s, 300); }
  if (!a.tulis && (Object.keys(_PEND).length || _LOG.length)) kunciDanFlush_();
  return res;
}

function bacaSesudah_(daftar, res, tokenAwal) {
  var token = res.tokenBaru || (res.data && res.data.token) || tokenAwal;
  return (daftar || []).slice(0, 6).map(function (c) {
    var a = aksi_(c[0]);
    if (!a || a.tulis) return gagal_('VALIDATION', '_sesudah hanya untuk aksi baca.');
    return jalankan_({ action: c[0], token: token, payload: c[1] || {} });
  });
}

function gagal_(code, message, fields) { return { ok: false, error: { code: code, message: message, fields: fields || null } }; }
function galat_(code, message, fields) { var e = new Error(message); e.code = code; e.fields = fields; return e; }
function wajib_(kondisi, message, fields) { if (!kondisi) throw galat_('VALIDATION', message, fields); }

/* ---------------------------------------------------------------------
 * 2. SCRIPT PROPERTIES — dibaca sekali per eksekusi, ditulis sekali
 * ------------------------------------------------------------------- */
var _PROP = null, _PROP_UBAH = {};
function props_() { return PropertiesService.getScriptProperties(); }
function prop_(k, def) {
  if (!_PROP) _PROP = props_().getProperties();
  var v = _PROP[k];
  return v === undefined || v === null || v === '' ? (def === undefined ? '' : def) : v;
}
function setProp_(k, v) { if (!_PROP) _PROP = props_().getProperties(); _PROP[k] = String(v); _PROP_UBAH[k] = String(v); }
function setPropSegera_(k, v) { props_().setProperty(k, String(v)); if (_PROP) _PROP[k] = String(v); }
function delProp_(k) { props_().deleteProperty(k); if (_PROP) delete _PROP[k]; }
function flushProp_() { if (Object.keys(_PROP_UBAH).length) { props_().setProperties(_PROP_UBAH); _PROP_UBAH = {}; } }

/* ---------------------------------------------------------------------
 * 3. CACHE — CacheX (nilai besar dipecah) + versi per lingkup
 * ------------------------------------------------------------------- */
var CacheX = {
  SZ: 90000,
  c: function () { return CacheService.getScriptCache(); },
  get: function (key) {
    try {
      var c = this.c(), head = c.get(key); if (head == null) return null;
      if (head.indexOf('__chunks:') !== 0) return JSON.parse(head);
      var n = +head.slice(9), keys = []; for (var i = 0; i < n; i++) keys.push(key + '#' + i);
      var parts = c.getAll(keys), s = '';
      for (var j = 0; j < n; j++) { if (parts[keys[j]] == null) return null; s += parts[keys[j]]; }
      return JSON.parse(s);
    } catch (e) { return null; }
  },
  put: function (key, val, ttl) {
    try {
      var s = JSON.stringify(val), c = this.c();
      if (s.length <= this.SZ) { c.put(key, s, ttl); return true; }
      var n = Math.ceil(s.length / this.SZ); if (n > 30) return false;
      var m = {}; for (var i = 0; i < n; i++) m[key + '#' + i] = s.substr(i * this.SZ, this.SZ);
      c.putAll(m, ttl); c.put(key, '__chunks:' + n, ttl); return true;
    } catch (e) { return false; }
  }
};

var _VERS = null;
function versi_(lingkup) {
  if (!_VERS) { var raw = CacheService.getScriptCache().get('vers'); _VERS = raw ? JSON.parse(raw) : {}; }
  if (!_VERS[lingkup]) { _VERS[lingkup] = Utilities.getUuid().slice(0, 8); CacheService.getScriptCache().put('vers', JSON.stringify(_VERS), 21600); }
  return _VERS[lingkup];
}
function naikkanVersi_(lingkup) {
  var c = CacheService.getScriptCache(), raw = c.get('vers'); _VERS = raw ? JSON.parse(raw) : {};
  lingkup.forEach(function (s) { _VERS[s] = Utilities.getUuid().slice(0, 8); });
  c.put('vers', JSON.stringify(_VERS), 21600);
}
/** Jalankan manual dari editor setelah mengedit data langsung di Google Sheets. */
function bersihkanCache() { CacheService.getScriptCache().remove('vers'); _VERS = null; Logger.log('✅ Cache dibersihkan. Data terbaru dari Sheets akan dimuat.'); }

/* ---------------------------------------------------------------------
 * 4. MESIN DB — tabel penuh di memori + unit-of-work + cache tabel (L1)
 * ------------------------------------------------------------------- */
var _SS = null, _DB = {}, _PEND = {}, _NQ = 0, _SEQ = {}, _LOG = [];
function ss_() {
  if (!_SS) {
    var id = prop_('SPREADSHEET_ID');
    if (!id) throw galat_('SETUP', 'Backend belum disiapkan. Jalankan setupAppEnvironment() di editor Apps Script.');
    _SS = SpreadsheetApp.openById(id);
  }
  return _SS;
}
function sheet_(t) { var sh = ss_().getSheetByName(t); if (!sh) throw galat_('SETUP', 'Tab "' + t + '" tidak ada. Jalankan setupAppEnvironment().'); return sh; }
function keString_(v) {
  if (v instanceof Date) {
    var tz = Session.getScriptTimeZone(), jam = Utilities.formatDate(v, tz, 'HH:mm');
    return v.getFullYear() < 1901 ? jam : Utilities.formatDate(v, tz, jam === '00:00' ? 'yyyy-MM-dd' : 'yyyy-MM-dd HH:mm');
  }
  return v;
}
function muatTabel_(t) {
  if (_DB[t]) return _DB[t];
  var key = 't_' + t + '_' + versi_('tab_' + t), hit = CacheX.get(key);
  if (hit) { _DB[t] = { head: hit.head, rows: hit.rows, n0: hit.rows.length, idx: null }; return _DB[t]; }
  var sh = sheet_(t), last = sh.getLastRow(), lastCol = Math.max(1, sh.getLastColumn());
  var head = sh.getRange(1, 1, 1, lastCol).getValues()[0].map(String);
  var vals = last > 1 ? sh.getRange(2, 1, last - 1, head.length).getValues() : [];
  var rows = vals.map(function (r) {
    var o = {}, kosong = true;
    head.forEach(function (h, j) { if (h) { o[h] = keString_(r[j]); if (o[h] !== '') kosong = false; } });
    if (kosong) o.__kosong = true;
    return o;
  });
  _DB[t] = { head: head, rows: rows, n0: rows.length, idx: null };
  CacheX.put(key, { head: head, rows: rows }, 3600);
  return _DB[t];
}
function kunciTabel_(t) { return (SKEMA[t] && SKEMA[t].key) || 'ID'; }
function indeks_(t) {
  var d = muatTabel_(t), k = kunciTabel_(t);
  if (!d.idx || d.idxN !== d.rows.length) {
    d.idx = {};
    d.rows.forEach(function (r, i) { if (!r.__kosong && r[k] !== '' && r[k] != null) d.idx[String(r[k])] = i; });
    d.idxN = d.rows.length;
  }
  return d.idx;
}
function sel_(v) {
  if (v === null || v === undefined) return '';
  if (typeof v === 'object') v = JSON.stringify(v);
  if (typeof v === 'string') {
    if (/^[=+\-@]/.test(v) && !/^-?\d/.test(v)) v = "'" + v;
    if (v.length > 45000) v = v.slice(0, 45000);
  }
  return v;
}
var DB = {
  all: function (t) { return muatTabel_(t).rows.filter(function (r) { return !r.__kosong; }); },
  get: function (t, id) { var i = indeks_(t)[String(id)]; return i === undefined ? null : muatTabel_(t).rows[i]; },
  insert: function (t, rows) {
    var d = muatTabel_(t), p = _PEND[t] = _PEND[t] || { tambah: [], ubah: {} };
    rows.forEach(function (r) { d.rows.push(r); p.tambah.push(r); });
  },
  update: function (t, id, patch) {
    var d = muatTabel_(t), i = indeks_(t)[String(id)];
    if (i === undefined) throw galat_('NOT_FOUND', 'Data ' + id + ' tidak ditemukan di ' + t + '.');
    Object.keys(patch).forEach(function (k) { d.rows[i][k] = patch[k]; });
    var p = _PEND[t] = _PEND[t] || { tambah: [], ubah: {} };
    if (i < d.n0) p.ubah[i] = 1;
    return d.rows[i];
  },
  upsert: function (t, row) { var k = kunciTabel_(t); if (DB.get(t, row[k])) return DB.update(t, row[k], row); DB.insert(t, [row]); return row; }
};
function flush_() {
  if (_LOG.length) { DB.insert('Log', _LOG); _LOG = []; }
  var ubahTab = [];
  Object.keys(_PEND).forEach(function (t) {
    var p = _PEND[t], d = _DB[t], sh = sheet_(t), head = d.head;
    var baris = function (r) { return head.map(function (c) { return c ? sel_(r[c]) : ''; }); };
    var idx = Object.keys(p.ubah).map(Number).sort(function (a, b) { return a - b; }), i = 0;
    while (i < idx.length) {
      var a = idx[i], b = a;
      while (i + 1 < idx.length && idx[i + 1] - b <= 1) { i++; b = idx[i]; }
      sh.getRange(a + 2, 1, b - a + 1, head.length).setValues(d.rows.slice(a, b + 1).map(baris));
      i++;
    }
    if (p.tambah.length) {
      var mulai = d.n0 + 2, perlu = mulai + p.tambah.length - 1, maks = sh.getMaxRows();
      if (perlu > maks) sh.insertRowsAfter(maks, perlu - maks + 200);
      sh.getRange(mulai, 1, p.tambah.length, head.length).setValues(p.tambah.map(baris));
      d.n0 = d.rows.length;
    }
    ubahTab.push(t);
  });
  if (ubahTab.length) {
    naikkanVersi_(ubahTab.map(function (t) { return 'tab_' + t; }).concat(['data']));
    ubahTab.forEach(function (t) { var d = _DB[t]; CacheX.put('t_' + t + '_' + versi_('tab_' + t), { head: d.head, rows: d.rows }, 3600); });
  }
  _PEND = {};
  Object.keys(_SEQ).forEach(function (k) { setProp_(k, _SEQ[k]); }); _SEQ = {};
  flushProp_();
}

/* Kunci tulis pendek: baca versi terbaru di dalam kunci, gagal = tidak ada yang tertulis. */
function kunci_(fn) {
  var l = LockService.getScriptLock();
  if (!l.tryLock(20000)) throw galat_('SERVER_BUSY', 'Server sedang sibuk. Mencoba ulang otomatis…');
  try { _DB = {}; _VERS = null; _PROP = null; var r = fn(); flush_(); return r; }
  catch (e) { _PEND = {}; _DB = {}; _SEQ = {}; _PROP_UBAH = {}; _LOG = []; throw e; }
  finally { l.releaseLock(); }
}
function kunciDanFlush_() { var l = LockService.getScriptLock(); if (!l.tryLock(15000)) return; try { flush_(); } finally { l.releaseLock(); } }

/* Nomor urut server: MCU-2026-0001 (dipanggil di dalam kunci_) */
function nomorBaru_(awalan, tahun, lebar) {
  var k = 'SEQ_' + awalan + '_' + tahun;
  var n = (+(_SEQ[k] || prop_(k, 0)) || 0) + 1; _SEQ[k] = n;
  var s = String(n); while (s.length < (lebar || 4)) s = '0' + s;
  return awalan + '-' + tahun + '-' + s;
}

/* Jejak audit — ditulis bersama flush_ (tanpa rahasia). */
function catatLog_(ctx, aksi, sheet, id, ringkasan) {
  _LOG.push({ ID: Utilities.getUuid().slice(0, 13), Waktu: sekarangStr_(), Email: (ctx && ctx.user && ctx.user.email) || 'sistem',
    Aksi: aksi, Sheet: sheet || '', IDData: id || '', Ringkasan: String(JSON.stringify(redaksi_(ringkasan || ''))).slice(0, 500) });
}

/* ---------------------------------------------------------------------
 * 5. KRIPTOGRAFI & SESI (Script Properties, HMAC stateless)
 * ------------------------------------------------------------------- */
function acak_(n, huruf) {
  huruf = huruf || 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  var s = '';
  while (s.length < n) {
    Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, Utilities.getUuid() + Date.now())
      .forEach(function (b) { if (s.length < n) s += huruf[(b & 0xff) % huruf.length]; });
  }
  return s;
}
function sandiAcak_(n) { var s = acak_(n || 16); return /\d/.test(s) && /[A-Za-z]/.test(s) ? s : sandiAcak_(n); }
function hashPass_(pass, salt) {
  var h = String(pass);
  for (var i = 0; i < 300; i++) h = Utilities.base64Encode(Utilities.computeHmacSha256Signature(h + salt, salt));
  return h;
}
function samaAman_(a, b) {
  a = String(a); b = String(b);
  if (a.length !== b.length) return false;
  var r = 0; for (var i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
function samarkan_(v) { v = String(v || ''); return !v ? '' : v.length <= 8 ? '••••••' : v.slice(0, 4) + '••••••' + v.slice(-3); }
function secret_(nama) {
  nama = nama || 'SESSION_SECRET';
  var s = prop_(nama);
  if (!s) { s = acak_(64); setPropSegera_(nama, s); }
  return s;
}
function hmac_(s, nama) {
  return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(String(s), secret_(nama))).replace(/=+$/, '');
}
function signToken_(p) {
  var body = Utilities.base64EncodeWebSafe(JSON.stringify(p)).replace(/=+$/, '');
  return body + '.' + hmac_(body);
}
function buatSesi_(email, peran, nama, darurat) {
  var now = Date.now();
  return signToken_({ e: email, r: peran, n: nama || '', i: now, x: now + SESI_JAM * 3600e3, d: darurat ? 1 : 0 });
}
function bacaToken_(t) {
  try {
    var parts = String(t || '').split('.');
    if (parts.length !== 2 || !samaAman_(hmac_(parts[0]), parts[1])) return null;
    var b = parts[0]; while (b.length % 4) b += '=';
    var p = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(b)).getDataAsString());
    if (!p.x || p.x < Date.now()) return null;
    var rev = Number(CacheService.getScriptCache().get('rev_' + p.e) || prop_('REV_' + p.e) || 0);
    if (p.i < rev) return null;
    return p;
  } catch (e) { return null; }
}
/* Verifikasi token + sliding session (token baru bila umur > separuh). Tanpa baca Sheets. */
function verifikasiToken_(t, sesi) {
  var p = bacaToken_(t); if (!p) return null;
  if (Date.now() - p.i > (p.x - p.i) / 2) sesi.tokenBaru = buatSesi_(p.e, p.r, p.n, p.d);
  return lengkapiUser_({ email: p.e, peran: p.r, nama: p.n, darurat: !!p.d });
}
function cabutSesi_(email) {
  var t = String(Date.now());
  setPropSegera_('REV_' + email, t);
  CacheService.getScriptCache().put('rev_' + email, t, 21600);
}
/** Jalankan dari editor untuk mengakhiri semua sesi aktif. */
function rotasiSecretSesi() { setPropSegera_('SESSION_SECRET', acak_(64)); Logger.log('✅ SESSION_SECRET dirotasi — semua sesi aktif berakhir.'); }

var POLA_RAHASIA = /(token|password|passwd|sandi|secret|rahasia|credential|kredensial|api[_-]?key|apikey|hash|salt|authorization|otp|pin|kode|b64)/i;
function redaksi_(o, depth) {
  depth = depth || 0;
  if (o === null || typeof o !== 'object' || depth > 4) return o;
  if (Array.isArray(o)) return o.slice(0, 20).map(function (x) { return redaksi_(x, depth + 1); });
  var out = {};
  Object.keys(o).forEach(function (k) { out[k] = POLA_RAHASIA.test(k) ? '[DISAMARKAN]' : redaksi_(o[k], depth + 1); });
  return out;
}
function hashPendek_(s) { return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, s)).slice(0, 16); }

/* ---------------------------------------------------------------------
 * 6. UTILITAS TANGGAL & TEKS
 * ------------------------------------------------------------------- */
function tz_() { return Session.getScriptTimeZone() || 'Asia/Makassar'; }
function hariIniStr_() { return Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd'); }
function sekarangStr_() { return Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd HH:mm:ss'); }
/* 'yyyy-MM-dd' → Date lokal tengah hari (aman dari geser zona). */
function tgl_(s) {
  if (!s) return null;
  if (s instanceof Date) return s;
  var m = String(s).match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? new Date(+m[1], +m[2] - 1, +m[3], 12) : null;
}
function fmtTgl_(d) { return Utilities.formatDate(d, tz_(), 'yyyy-MM-dd'); }
function tambahBulan_(s, n) { var d = tgl_(s); if (!d) return ''; var x = new Date(d.getFullYear(), d.getMonth() + n, d.getDate(), 12); if (x.getDate() !== d.getDate()) x = new Date(d.getFullYear(), d.getMonth() + n + 1, 0, 12); return fmtTgl_(x); }
function tambahHari_(s, n) { var d = tgl_(s); return d ? fmtTgl_(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12)) : ''; }
function selisihHari_(a, b) { var x = tgl_(a), y = tgl_(b); return x && y ? Math.round((y - x) / 864e5) : null; }
var BULAN_ID = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
function tglIndo_(s) { var d = tgl_(s); return d ? d.getDate() + ' ' + BULAN_ID[d.getMonth()] + ' ' + d.getFullYear() : '-'; }
function angka_(v) { if (v === '' || v === null || v === undefined) return null; var n = Number(String(v).replace(',', '.')); return isNaN(n) ? null : n; }
function teks_(v, maks) { return String(v == null ? '' : v).trim().slice(0, maks || 500); }
function emailNorm_(v) { return String(v || '').trim().toLowerCase(); }
function hp08_(v) { var s = String(v || '').replace(/[^\d]/g, ''); if (!s) return ''; if (s.indexOf('62') === 0) s = '0' + s.slice(2); else if (s[0] === '8') s = '0' + s; return s; }
function hp62_(v) { var s = hp08_(v); return s ? '62' + s.slice(1) : ''; }
function isiTemplate_(t, v) { return String(t || '').replace(/\{(\w+)\}/g, function (m, k) { return v[k] != null ? v[k] : ''; }); }
function salinObj_(o, kolom) { var r = {}; kolom.forEach(function (k) { r[k] = o[k] === undefined ? '' : o[k]; }); return r; }


/* ===== Auth.gs ===== */
/* =====================================================================
 * Auth.gs — Masuk dengan kode OTP ke email @triwisnna.com, akses darurat,
 * boot (satu panggilan untuk seluruh kerangka aplikasi), keluar.
 * ===================================================================== */

function daftarAuth_(R) {
  R['auth.otpMinta'] = { publik: true, tulis: true, fn: authOtpMinta_ };
  R['auth.otpMasuk'] = { publik: true, tulis: true, fn: authOtpMasuk_ };
  R['auth.darurat'] = { publik: true, tulis: true, fn: authDarurat_ };
  R['publik.logo'] = { publik: true, fn: publikLogo_ };
  R['auth.boot'] = { roles: [PERAN.ADMIN, PERAN.ATASAN], fn: authBoot_ };
  R['auth.keluar'] = { roles: [PERAN.ADMIN, PERAN.ATASAN], tulis: true, fn: function (ctx) { cabutSesi_(ctx.user.email); return { keluar: true }; } };
}

function domainIzin_() { return String(prop_('ALLOWED_DOMAIN', DOMAIN_BAWAAN)).toLowerCase().replace(/^@/, ''); }

/* Data pengguna dari sheet Pengguna (L1 cache). Null bila tidak terdaftar / nonaktif. */
function penggunaAktif_(email) {
  var u = DB.get('Pengguna', emailNorm_(email));
  if (!u || String(u.Aktif).toLowerCase() === 'tidak') return null;
  return u;
}
function lengkapiUser_(u) {
  if (u.darurat) { u.dept = []; return u; }
  var p = penggunaAktif_(u.email);
  if (!p) return null;
  u.peran = p.Peran === PERAN.ADMIN ? PERAN.ADMIN : PERAN.ATASAN;
  u.nama = p.Nama || u.nama;
  u.dept = String(p.DepartemenDipantau || '').split(/[,;\n]/).map(function (s) { return s.trim().toLowerCase(); }).filter(String);
  return u;
}

function authOtpMinta_(ctx, p) {
  var email = emailNorm_(p.email), dom = domainIzin_();
  wajib_(/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email), 'Format email tidak valid.', { email: 'Format email tidak valid.' });
  if (email.split('@')[1] !== dom) throw galat_('AKSES_DITOLAK', 'Hanya email @' + dom + ' yang dapat masuk.');
  if (!penggunaAktif_(email)) throw galat_('AKSES_DITOLAK', 'Akses ditolak. Email ' + email + ' belum terdaftar sebagai pengguna MCU Tracker. Hubungi Admin HSE.');
  var c = CacheService.getScriptCache();
  if (c.get('otpw_' + email)) throw galat_('RATE_LIMIT', 'Kode baru saja dikirim. Tunggu 60 detik sebelum meminta lagi.');
  var kode = String(100000 + (parseInt(acak_(8, '0123456789'), 10) % 900000));
  c.put('otp_' + email, JSON.stringify({ h: hmac_(email + ':' + kode), n: 0 }), OTP_MENIT * 60);
  c.put('otpw_' + email, '1', 60);
  var ev = NOTIF_EVENTS.OTP;
  MailApp.sendEmail({ to: email, subject: isiTemplate_(ev.subjek, { kode: kode }), body: isiTemplate_(ev.pesan, { kode: kode }), name: APP_NAME });
  return { terkirim: true, email: email, menit: OTP_MENIT };
}

function authOtpMasuk_(ctx, p) {
  var email = emailNorm_(p.email), kode = String(p.kode || '').replace(/\D/g, '');
  var c = CacheService.getScriptCache(), raw = c.get('otp_' + email);
  if (!raw) throw galat_('AUTH_GAGAL', 'Kode kedaluwarsa atau belum diminta. Minta kode baru.');
  var o = JSON.parse(raw);
  if (o.n >= 5) { c.remove('otp_' + email); throw galat_('AUTH_GAGAL', 'Terlalu banyak percobaan. Minta kode baru.'); }
  if (!samaAman_(o.h, hmac_(email + ':' + kode))) {
    o.n++; c.put('otp_' + email, JSON.stringify(o), OTP_MENIT * 60);
    throw galat_('AUTH_GAGAL', 'Kode salah. Sisa percobaan: ' + (5 - o.n) + '.');
  }
  c.remove('otp_' + email);
  var u = penggunaAktif_(email);
  if (!u) throw galat_('AKSES_DITOLAK', 'Akses ditolak.');
  return kunci_(function () {
    DB.update('Pengguna', email, { TerakhirMasuk: sekarangStr_() });
    catatLog_({ user: { email: email } }, 'masuk', 'Pengguna', email, { metode: 'OTP' });
    var peran = u.Peran === PERAN.ADMIN ? PERAN.ADMIN : PERAN.ATASAN;
    return { token: buatSesi_(email, peran, u.Nama, false), me: { email: email, nama: u.Nama, peran: peran } };
  });
}

/* Akses darurat (username + sandi dari log setup). Terkunci 15 menit setelah 5x gagal. */
function authDarurat_(ctx, p) {
  var kunciSampai = +prop_('DARURAT_KUNCI_SAMPAI', 0);
  if (kunciSampai > Date.now()) throw galat_('RATE_LIMIT', 'Akses darurat terkunci sampai ' + Utilities.formatDate(new Date(kunciSampai), tz_(), 'HH:mm') + '.');
  var okUser = samaAman_(String(p.user || '').trim(), prop_('EMERGENCY_USER', 'darurat'));
  var okPass = samaAman_(hashPass_(String(p.sandi || ''), prop_('EMERGENCY_SALT')), prop_('EMERGENCY_PASS_HASH'));
  if (!okUser || !okPass || !prop_('EMERGENCY_PASS_HASH')) {
    var n = +prop_('DARURAT_GAGAL', 0) + 1;
    if (n >= 5) { setPropSegera_('DARURAT_KUNCI_SAMPAI', Date.now() + 15 * 60e3); setPropSegera_('DARURAT_GAGAL', 0); }
    else setPropSegera_('DARURAT_GAGAL', n);
    throw galat_('AUTH_GAGAL', 'Nama pengguna atau sandi darurat salah.');
  }
  setPropSegera_('DARURAT_GAGAL', 0);
  catatLog_({ user: { email: 'darurat' } }, 'masuk', 'Pengguna', 'darurat', { metode: 'DARURAT' });
  kunciDanFlush_();
  return { token: buatSesi_('darurat', PERAN.ADMIN, 'Akses Darurat', true), me: { email: 'darurat', nama: 'Akses Darurat', peran: PERAN.ADMIN, darurat: true } };
}

/* Logo perusahaan untuk menu & halaman masuk (publik: hanya gambar logo, ID berkas Drive tidak ikut dikirim).
   Klien mengirim versi yang sudah dimilikinya; bila sama, gambar tidak dikirim ulang. */
function versiLogo_(profil) { return profil.LogoFileId ? hashPendek_('logo:' + profil.LogoFileId) : ''; }
function publikLogo_(ctx, p) {
  var v = versiLogo_(profilMap_());
  if (!v) return { v: '' };
  if (p.v === v) return { v: v, sama: true };
  var kunci = 'logo_' + v, hit = CacheX.get(kunci);
  if (hit) return hit;
  var blob = logoBlob_();
  if (!blob) throw galat_('NOT_FOUND', 'Berkas logo tidak dapat dibaca dari Drive.');   // klien tetap memakai logo tersimpan
  var r = { v: v, mime: blob.getContentType(), b64: Utilities.base64Encode(blob.getBytes()) };
  CacheX.put(kunci, r, 21600);
  return r;
}

/* Boot: semua yang dibutuhkan kerangka aplikasi dalam satu respons. */
function authBoot_(ctx) {
  var u = ctx.user, admin = u.peran === PERAN.ADMIN;
  var profil = profilMap_();
  var menu = admin
    ? ['dashboard', 'karyawan', 'input', 'followup', 'laporan', 'impor', 'pengaturan']
    : ['dashboard', 'karyawan'];
  var badge = {};
  if (admin) {
    var ring = ringkasStatus_(semuaKaryawanAktif_(), indeksMcuTerakhir_());
    badge.followup = ring.FU + ring.TU;
    badge.menunggu = ring.MENUNGGU;
  }
  return {
    me: { email: u.email, nama: u.nama, peran: u.peran, darurat: !!u.darurat, dept: u.dept },
    menu: menu, badge: badge,
    branding: { perusahaan: profil.NamaPerusahaan || 'PT TRIWISNNA', logo: versiLogo_(profil), appUrl: profil.APP_URL || '' },
    master: masterData_(),
    versi: APP_VERSION,
    hariIni: hariIniStr_()
  };
}


/* ===== Mcu.gs ===== */
/* =====================================================================
 * Mcu.gs — Data karyawan, hasil MCU, faktor risiko, follow-up, bukti
 * verifikasi. Atasan TIDAK PERNAH menerima angka lab (difilter di sini).
 * ===================================================================== */

function daftarKaryawan_(R) {
  var SEMUA = [PERAN.ADMIN, PERAN.ATASAN], ADM = [PERAN.ADMIN];
  R['karyawan.list'] = { roles: SEMUA, fn: karyawanList_ };
  R['karyawan.ekspor'] = { roles: ADM, fn: karyawanEkspor_ };
  R['karyawan.detail'] = { roles: SEMUA, fn: karyawanDetail_ };
  R['karyawan.simpan'] = { roles: ADM, tulis: true, fn: karyawanSimpan_ };
  R['karyawan.aktif'] = { roles: ADM, tulis: true, fn: karyawanAktif_ };
  R['karyawan.gantiNoID'] = { roles: ADM, tulis: true, fn: karyawanGantiNoID_ };
}
function daftarMcu_(R) {
  var ADM = [PERAN.ADMIN];
  R['mcu.get'] = { roles: ADM, fn: mcuGet_ };
  R['mcu.simpan'] = { roles: ADM, tulis: true, fn: mcuSimpan_ };
  R['mcu.hapus'] = { roles: ADM, tulis: true, fn: mcuHapus_ };
  R['fu.list'] = { roles: ADM, fn: fuList_ };
  R['fu.simpan'] = { roles: ADM, tulis: true, fn: fuSimpan_ };
  R['berkas.buka'] = { roles: ADM, fn: berkasBuka_ };
}

/* ---------------------------------------------------------------------
 * Data induk
 * ------------------------------------------------------------------- */
function masterData_() {
  var rows = DB.all('Master'), m = { Departemen: [], Kategori: [], TipeMCU: [], Klinik: [], KategoriFU: [], Ambang: {}, AmbangLogam: {}, TingkatRisiko: {}, Interval: {}, JatuhTempo: {}, Rentang: {} };
  rows.sort(function (a, b) { return (+a.Urutan || 0) - (+b.Urutan || 0); }).forEach(function (r) {
    if (!m[r.Jenis]) return;
    if (Array.isArray(m[r.Jenis])) m[r.Jenis].push(String(r.Kode));
    else m[r.Jenis][r.Kode] = r.Jenis === 'Rentang' ? String(r.Nilai) : Number(r.Nilai);
  });
  Object.keys(MASTER_BAWAAN).forEach(function (k) {
    var b = MASTER_BAWAAN[k];
    if (Array.isArray(b)) { if (!m[k].length) m[k] = b.slice(); }
    else Object.keys(b).forEach(function (kk) { if (m[k][kk] === undefined || m[k][kk] === '' || (typeof m[k][kk] === 'number' && isNaN(m[k][kk]))) m[k][kk] = b[kk]; });
  });
  m.Status = DAFTAR_STATUS; m.FaktorRisiko = FAKTOR_RISIKO; m.Parameter = PARAMETER_MCU; m.FaktorLingkungan = FAKTOR_LINGKUNGAN;
  return m;
}

/* ---------------------------------------------------------------------
 * Jadwal MCU berikutnya: ikut tanggal lahir
 * ------------------------------------------------------------------- */
function aturanTempo_(master) {
  var a = (master || masterData_()).JatuhTempo || {};
  return { jendela: +a.JendelaMCU || 1, p1: +a.Pengingat1 || 2, p2: +a.Pengingat2 || 1, maks: +a.JarakMaks || 18 };
}
/* Jatuh tempo = tanggal lahir yang paling dekat dengan TglMCU + interval kategori. Jadi MCU 1-2 bulan sebelum
   tanggal lahir dihitung untuk tahun itu, dan berikutnya tanggal lahir tahun depan.
   Interval < 12 bulan (MCU Khusus) atau tanggal lahir kosong: TglMCU + interval. */
function tempoMcu_(tglMcu, kategori, tglLahir, master) {
  var n = +(master.Interval[kategori] || 12), dasar = tambahBulan_(tglMcu, n), lahir = tgl_(tglLahir);
  if (!dasar || !lahir || n < 12) return dasar;
  var th = +dasar.slice(0, 4), lahirStr = fmtTgl_(lahir), pilih = '', beda = 1e9;
  [th - 1, th, th + 1].forEach(function (y) {
    var u = tambahBulan_(lahirStr, (y - lahir.getFullYear()) * 12), b = Math.abs(selisihHari_(dasar, u));   // 29 Feb → 28 Feb di tahun biasa
    if (b < beda) { beda = b; pilih = u; }
  });
  var maks = aturanTempo_(master).maks;
  if (maks < 18) { var batas = tambahBulan_(tglMcu, n - 12 + maks); if (pilih > batas) pilih = batas; }
  return pilih;
}
function mulaiMcu_(tempo, aturan) { return tambahBulan_(tempo, -aturan.jendela); }

/* Samakan TglMCUBerikutnya semua MCU dengan aturan sekarang (hanya baris yang berbeda yang ditulis). Panggil DI DALAM kunci_. */
function hitungUlangTempo_(noid) {
  var master = masterData_(), n = 0;
  mcuAktif_().forEach(function (m) {
    if (noid && String(m.NoID) !== String(noid)) return;
    var k = DB.get('Karyawan', m.NoID) || {}, t = tempoMcu_(m.TglMCU, m.Kategori, k.TglLahir, master);
    if (t && t !== m.TglMCUBerikutnya) { DB.update('MCU', m.IDMCU, { TglMCUBerikutnya: t }); n++; }
  });
  return n;
}
/** Hitung ulang semua jatuh tempo. Berjalan sendiri setelah pembaruan 1.0.12 dan tiap pagi; boleh juga dijalankan dari editor. */
function hitungUlangJatuhTempo() {
  resetEksekusi_();
  var n = kunci_(function () {
    var j = hitungUlangTempo_();
    if (j) catatLog_(null, 'hitung ulang jatuh tempo', 'MCU', '', { jumlah: j });
    setProp_('TEMPO_DOB', '1');
    return j;
  });
  Logger.log('✅ Jatuh tempo dihitung ulang: ' + n + ' data MCU berubah.');
  return n;
}

function profilMap_() { var o = {}; DB.all('ProfilPerusahaan').forEach(function (r) { o[r.Kunci] = r.Nilai; }); return o; }

/* ---------------------------------------------------------------------
 * Perhitungan faktor risiko (PRD 4.2) — ambang dari sheet Master
 * ------------------------------------------------------------------- */
function hitungRisiko_(m, ambang) {
  ambang = ambang || masterData_().Ambang;
  var f = function (v, a) { var n = angka_(v); return n === null ? '' : (n > a ? 'Ya' : 'Tidak'); };
  var r = {
    FlagBMI: f(m.BMI, ambang.BMI), FlagGula: f(m.GulaDarah, ambang.GulaDarah),
    FlagSistolik: f(m.Sistolik, ambang.Sistolik), FlagDiastolik: f(m.Diastolik, ambang.Diastolik),
    FlagLDL: f(m.LDL, ambang.LDL), FlagTC: f(m.TotalKolesterol, ambang.TotalKolesterol)
  };
  var ya = function (v) { return String(v).toLowerCase() === 'ya'; };
  r.JmlFaktorRisiko = [ya(m.Merokok), ya(r.FlagBMI), ya(r.FlagGula), ya(r.FlagSistolik) || ya(r.FlagDiastolik), ya(r.FlagLDL) || ya(r.FlagTC)]
    .filter(Boolean).length;
  return r;
}

/* Berapa dari 5 kelompok faktor yang datanya terisi. 0 = belum bisa dinilai (jangan dianggap Rendah). */
function risikoTerisi_(m) {
  var ada = function () { return Array.prototype.some.call(arguments, function (k) { return m[k] !== '' && m[k] != null; }); };
  return [ada('Merokok'), ada('FlagBMI'), ada('FlagGula'), ada('FlagSistolik', 'FlagDiastolik'), ada('FlagLDL', 'FlagTC')].filter(Boolean).length;
}
/* 'Rendah' | 'Sedang' | 'Tinggi' | '' (belum dinilai). batas = Master.TingkatRisiko */
function tingkatRisiko_(m, batas) {
  if (!risikoTerisi_(m)) return '';
  var n = +m.JmlFaktorRisiko || 0;
  return n >= batas.Tinggi ? 'Tinggi' : n >= batas.Sedang ? 'Sedang' : 'Rendah';
}

/* ---------------------------------------------------------------------
 * Indeks bantu (dipakai dashboard, laporan, notifikasi)
 * ------------------------------------------------------------------- */
function mcuAktif_() { return DB.all('MCU').filter(function (r) { return r.Dihapus !== 'Ya' && r.NoID; }); }
function urutMcu_(a, b) { return String(a.TglMCU).localeCompare(String(b.TglMCU)) || String(a.DiinputPada).localeCompare(String(b.DiinputPada)); }
function indeksMcuTerakhir_() {
  var idx = {};
  mcuAktif_().forEach(function (m) { var k = String(m.NoID), c = idx[k]; if (!c || urutMcu_(c, m) < 0) idx[k] = m; });
  return idx;
}
function semuaKaryawanAktif_() { return DB.all('Karyawan').filter(function (k) { return k.NoID && k.StatusAktif !== 'Nonaktif'; }); }
function kodeStatus_(s) {
  return s === STATUS.FIT ? 'FIT' : s === STATUS.FU ? 'FU' : s === STATUS.TU ? 'TU' : s === STATUS.UNFIT ? 'UNFIT' : s === STATUS.MENUNGGU ? 'MENUNGGU' : 'BELUM';
}
function ringkasStatus_(kar, idx) {
  var r = { FIT: 0, FU: 0, TU: 0, UNFIT: 0, MENUNGGU: 0, BELUM: 0 };
  kar.forEach(function (k) { var m = idx[String(k.NoID)]; r[kodeStatus_(m && m.Status)]++; });
  return r;
}
/* Anggota tim Atasan: departemen/section yang dipantau, atau EmailAtasan = email atasan. */
function dalamTim_(user, k) {
  if (user.peran === PERAN.ADMIN) return true;
  if (emailNorm_(k.EmailAtasan) === user.email) return true;
  var d = String(k.Departemen || '').toLowerCase(), s = String(k.Section || '').toLowerCase();
  return user.dept.some(function (x) { return x === d || (s && x === s) || x === '*'; });
}
function usia_(tglLahir) {
  var d = tgl_(tglLahir); if (!d) return '';
  var n = new Date(), u = n.getFullYear() - d.getFullYear();
  if (n.getMonth() < d.getMonth() || (n.getMonth() === d.getMonth() && n.getDate() < d.getDate())) u--;
  return u;
}

/* ---------------------------------------------------------------------
 * Karyawan
 * ------------------------------------------------------------------- */
function karyawanList_(ctx, p) {
  var u = ctx.user, admin = u.peran === PERAN.ADMIN, idx = indeksMcuTerakhir_();
  return DB.all('Karyawan').filter(function (k) {
    return k.NoID && (admin ? (p.semua || k.StatusAktif !== 'Nonaktif') : (k.StatusAktif !== 'Nonaktif' && dalamTim_(u, k)));
  }).map(function (k) {
    var m = idx[String(k.NoID)] || {};
    var o = { NoID: String(k.NoID), Nama: k.Nama, Jabatan: k.Jabatan, Departemen: k.Departemen, Section: k.Section,
      Usia: usia_(k.TglLahir), StatusAktif: k.StatusAktif || 'Aktif', TglMCUTerakhir: m.TglMCU || '', Status: m.Status || '',
      TglMCUBerikutnya: m.TglMCUBerikutnya || '' };
    if (admin) { o.JmlFaktorRisiko = m.JmlFaktorRisiko === '' || m.JmlFaktorRisiko == null ? '' : +m.JmlFaktorRisiko; o.RisikoTerisi = risikoTerisi_(m); o.IDMCU = m.IDMCU || ''; o.JenisKelamin = k.JenisKelamin; o.GolDarah = k.GolDarah || ''; }
    return o;
  }).sort(function (a, b) { return String(a.Nama).localeCompare(String(b.Nama)); });
}

/* Semua karyawan (aktif & nonaktif, sudah atau belum MCU) + ringkasan MCU terakhir, untuk unduhan Excel. */
function karyawanEkspor_(ctx, p) {
  var idx = indeksMcuTerakhir_(), jml = {}, batas = masterData_().TingkatRisiko;
  mcuAktif_().forEach(function (m) { var n = String(m.NoID); jml[n] = (jml[n] || 0) + 1; });
  return DB.all('Karyawan').filter(function (k) { return k.NoID; }).map(function (k) {
    var n = String(k.NoID), m = idx[n] || {};
    var o = salinObj_(k, ['Nama', 'JenisKelamin', 'TglLahir', 'GolDarah', 'Jabatan', 'Departemen', 'Section', 'EmailAtasan', 'NoWA']);
    o.NoID = n; o.Usia = usia_(k.TglLahir); o.StatusAktif = k.StatusAktif || 'Aktif'; o.JumlahMCU = jml[n] || 0;
    o.TglMCU = m.TglMCU || ''; o.Kategori = m.Kategori || ''; o.Status = m.Status || ''; o.TglMCUBerikutnya = m.TglMCUBerikutnya || '';
    o.JmlFaktorRisiko = m.JmlFaktorRisiko === '' || m.JmlFaktorRisiko == null ? '' : +m.JmlFaktorRisiko;
    o.TingkatRisiko = tingkatRisiko_(m, batas);
    return o;
  }).sort(function (a, b) { return String(a.Nama).localeCompare(String(b.Nama)); });
}

function karyawanDetail_(ctx, p) {
  var u = ctx.user, admin = u.peran === PERAN.ADMIN, k = DB.get('Karyawan', p.NoID);
  if (!k || !dalamTim_(u, k)) throw galat_('NOT_FOUND', 'Karyawan tidak ditemukan atau bukan anggota tim Anda.');
  var mcu = mcuAktif_().filter(function (m) { return String(m.NoID) === String(k.NoID); }).sort(urutMcu_).reverse();
  if (!admin) {
    return {
      karyawan: salinObj_(k, ['NoID', 'Nama', 'Jabatan', 'Departemen', 'Section', 'StatusAktif']),
      mcu: mcu.map(function (m) { return salinObj_(m, ['IDMCU', 'TglMCU', 'Kategori', 'Status', 'TglMCUBerikutnya']); })
    };
  }
  var ids = {}; mcu.forEach(function (m) { ids[m.IDMCU] = 1; });
  var fu = DB.all('FollowUp').filter(function (f) { return ids[f.IDMCU]; }).sort(function (a, b) { return String(b.Tanggal).localeCompare(String(a.Tanggal)) || (+b.Ke - +a.Ke); });
  var o = salinObj_(k, SKEMA.Karyawan.kolom); o.Usia = usia_(k.TglLahir);
  return { karyawan: o, mcu: mcu, followup: fu };
}

/* NoID disimpan seragam: huruf besar, tanpa spasi ("z 12345" → "Z12345").
   Bila NoID lama di Sheets tertulis lain (mis. "Z 12345"), NoID itu yang dipakai agar tidak tercatat dua kali. */
function normNoid_(s) { return String(s == null ? '' : s).trim().replace(/\.0$/, '').toUpperCase().replace(/\s+/g, ''); }
function noidTerdaftar_(s) {
  var n = normNoid_(s); if (!n) return '';
  if (DB.get('Karyawan', n)) return n;
  var k = DB.all('Karyawan').filter(function (x) { return normNoid_(x.NoID) === n; })[0];
  return k ? k.NoID : n;
}

function karyawanSimpan_(ctx, p) {
  var d = p.data || {}, noid = normNoid_(teks_(d.NoID, 40));
  wajib_(noid || p.baru, 'NoID wajib diisi.', { NoID: 'Wajib diisi' });
  wajib_(!noid || !noidSementara_(noid) || !p.baru, 'Awalan BARU- dipakai untuk NoID sementara buatan sistem. Kosongkan NoID bila belum ada.', { NoID: 'Kosongkan bila belum ada' });
  wajib_(teks_(d.Nama), 'Nama wajib diisi.', { Nama: 'Wajib diisi' });
  var tl = teks_(d.TglLahir, 10);
  wajib_(!tl || tgl_(tl), 'Tanggal lahir tidak valid.', { TglLahir: 'Format tanggal tidak valid' });
  var ea = emailNorm_(d.EmailAtasan);
  wajib_(!ea || /^[^@\s]+@[^@\s]+$/.test(ea), 'Email atasan tidak valid.', { EmailAtasan: 'Format email tidak valid' });
  return kunci_(function () {
    if (!noid) noid = noidSementaraBaru_();                       // karyawan baru belum punya NoID → nomor sementara
    else noid = noidTerdaftar_(noid);
    var ada = DB.get('Karyawan', noid), lahirLama = ada ? ada.TglLahir : '';
    if (p.baru && ada) throw galat_('VALIDATION', 'NoID ' + noid + ' sudah terdaftar atas nama ' + ada.Nama + '.', { NoID: 'Sudah terdaftar' });
    var row = {
      NoID: noid, Nama: teks_(d.Nama, 120), JenisKelamin: teks_(d.JenisKelamin, 20), TglLahir: tl, GolDarah: teks_(d.GolDarah, 5),
      Jabatan: teks_(d.Jabatan, 120), Departemen: teks_(d.Departemen, 80), Section: teks_(d.Section, 80), EmailAtasan: ea,
      NoWA: hp08_(d.NoWA), StatusAktif: d.StatusAktif === 'Nonaktif' ? 'Nonaktif' : 'Aktif', DiubahPada: sekarangStr_()
    };
    if (ada) { DB.update('Karyawan', noid, row); if (lahirLama !== tl) hitungUlangTempo_(noid); }
    else { row.DibuatPada = sekarangStr_(); DB.insert('Karyawan', [row]); }
    catatLog_(ctx, ada ? 'ubah' : 'tambah', 'Karyawan', noid, { Nama: row.Nama, Departemen: row.Departemen });
    return row;
  });
}

/* NoID sementara (BARU-YYYY-NNN) untuk karyawan baru / pre-employment yang belum menerima NoID dari HR. */
function noidSementara_(noid) { return /^BARU-/i.test(String(noid || '')); }
function noidSementaraBaru_() { return nomorBaru_('BARU', hariIniStr_().slice(0, 4), 3); }

/* Ganti NoID (biasanya NoID sementara → NoID asli). Riwayat MCU & dokumen ikut pindah; follow-up terhubung lewat IDMCU. */
function karyawanGantiNoID_(ctx, p) {
  var lama = teks_(p.lama, 40), baru = normNoid_(teks_(p.baru, 40));
  wajib_(lama && baru, 'NoID lama dan baru wajib diisi.', { baru: 'Wajib diisi' });
  wajib_(lama !== baru, 'NoID baru sama dengan NoID lama.', { baru: 'Sama dengan NoID lama' });
  wajib_(!noidSementara_(baru), 'NoID baru tidak boleh berawalan BARU-.', { baru: 'Isi NoID asli dari HR' });
  return kunci_(function () {
    var k = DB.get('Karyawan', lama);
    if (!k) throw galat_('NOT_FOUND', 'Karyawan ' + lama + ' tidak ditemukan.');
    var bentrok = DB.get('Karyawan', noidTerdaftar_(baru));
    if (bentrok && bentrok.NoID !== lama) throw galat_('VALIDATION', 'NoID ' + baru + ' sudah dipakai ' + bentrok.Nama + '.', { baru: 'Sudah terdaftar' });
    DB.update('Karyawan', lama, { NoID: baru, DiubahPada: sekarangStr_() });
    muatTabel_('Karyawan').idx = null;                              // kunci berubah → indeks dibangun ulang
    var nMcu = 0, nDok = 0;
    DB.all('MCU').forEach(function (m) { if (m.NoID === lama) { DB.update('MCU', m.IDMCU, { NoID: baru }); nMcu++; } });
    DB.all('Dokumen').forEach(function (d) { if (d.NoID === lama) { DB.update('Dokumen', d.Kode, { NoID: baru }); nDok++; } });
    catatLog_(ctx, 'ganti NoID', 'Karyawan', baru, { lama: lama, baru: baru, mcu: nMcu, dokumen: nDok });
    return { NoID: baru, lama: lama, mcu: nMcu, dokumen: nDok };
  });
}

function karyawanAktif_(ctx, p) {
  return kunci_(function () {
    var k = DB.update('Karyawan', p.NoID, { StatusAktif: p.aktif ? 'Aktif' : 'Nonaktif', DiubahPada: sekarangStr_() });
    catatLog_(ctx, p.aktif ? 'aktifkan' : 'nonaktifkan', 'Karyawan', p.NoID, { Nama: k.Nama });
    return { NoID: p.NoID, StatusAktif: k.StatusAktif };
  });
}

/* ---------------------------------------------------------------------
 * MCU
 * ------------------------------------------------------------------- */
function mcuGet_(ctx, p) {
  var m = DB.get('MCU', p.IDMCU);
  if (!m || m.Dihapus === 'Ya') throw galat_('NOT_FOUND', 'Data MCU tidak ditemukan.');
  var k = DB.get('Karyawan', m.NoID) || {};
  var fu = DB.all('FollowUp').filter(function (f) { return f.IDMCU === m.IDMCU; }).sort(function (a, b) { return +a.Ke - +b.Ke; });
  var dok = DB.all('Dokumen').filter(function (d) { return d.RefID === m.IDMCU && d.Aktif !== 'Tidak'; });
  return { mcu: m, karyawan: salinObj_(k, ['NoID', 'Nama', 'Jabatan', 'Departemen', 'Section', 'TglLahir', 'JenisKelamin', 'GolDarah']), followup: fu, dokumen: dok };
}

/* DASS-21: teks 21 jawaban "1-0-2-…" → skor & kategori. Kosong = tidak diisi; harus lengkap 21 butir agar skornya sah. */
function uraiDass_(v) {
  var a = String(v == null ? '' : v).trim().split('-').map(function (x) { return x.trim(); });
  if (!a.join('')) return { jawaban: '', galat: '' };
  var sah = a.filter(function (x) { return /^[0-3]$/.test(x); }).length;
  if (a.length !== 21 || sah !== 21) return { jawaban: '', galat: 'DASS21 belum lengkap: ' + Math.min(sah, 21) + ' dari 21 butir terisi. Lengkapi atau kosongkan semuanya.' };
  return { jawaban: a.join('-'), galat: '', butir: a.map(Number) };
}
function kolomDass_(v) {
  var u = uraiDass_(v), r = { DASS21: u.jawaban };
  DASS_SKALA.forEach(function (s) {
    r['Skor' + s.k] = ''; r['Kat' + s.k] = ''; if (!u.butir) return;
    var n = 2 * s.butir.reduce(function (j, b) { return j + u.butir[b - 1]; }, 0), t = 0;
    while (t < 4 && n > s.batas[t]) t++;
    r['Skor' + s.k] = n; r['Kat' + s.k] = DASS_TINGKAT[t];
  });
  return r;
}
/* Kolom DASS21 ditambahkan sendiri ke tab MCU saat pertama dipakai (aditif), jadi setup tidak perlu dijalankan ulang. */
function pastikanKolomDass_() {
  if (muatTabel_('MCU').head.indexOf('KatStres') >= 0) return;
  kunci_(function () {
    var ss = ss_(), sh = ss.getSheetByName('MCU'), perlu = sh.getLastColumn() + 7, maks = sh.getMaxColumns();
    if (perlu > maks) sh.insertColumnsAfter(maks, perlu - maks);
    migrasiSkema_(ss); SpreadsheetApp.flush(); naikkanVersi_(['tab_MCU']);
  });
  _DB = {};
}

var KOLOM_INPUT_MCU = ['NoID', 'TglMCU', 'Kategori', 'TipeMCU', 'TempatMCU', 'Visus', 'Merokok', 'BMI', 'GulaDarah', 'Sistolik',
  'Diastolik', 'LDL', 'TotalKolesterol', 'Audiometri', 'Spirometri', 'XRay', 'MantouxTest', 'LogamBerat', 'KadarPb', 'KadarCr', 'LabUrin', 'LabDarah',
  'KeteranganRujukan', 'Status', 'Rekomendasi', 'TglEmailVerifikasi', 'DokterPemverifikasi'];
var KOLOM_ANGKA = ['BMI', 'GulaDarah', 'Sistolik', 'Diastolik', 'LDL', 'TotalKolesterol', 'KadarPb', 'KadarCr'];

/* Validasi bersama form & impor. Mengembalikan { galat:{}, peringatan:[] } */
function validasiMcu_(d, master, opsi) {
  opsi = opsi || {};
  var galat = {}, peringatan = [], hari = hariIniStr_();
  if (!d.NoID) galat.NoID = 'NoID wajib diisi';
  else if (!opsi.lewatiCekKaryawan && !DB.get('Karyawan', d.NoID)) galat.NoID = 'NoID tidak ada di data karyawan';
  if (!tgl_(d.TglMCU)) galat.TglMCU = 'Tanggal MCU wajib diisi (yyyy-mm-dd)';
  else if (d.TglMCU > hari) galat.TglMCU = 'Tanggal MCU tidak boleh di masa depan';
  if (DAFTAR_STATUS.indexOf(d.Status) < 0) galat.Status = 'Status tidak dikenal';
  KOLOM_ANGKA.forEach(function (k) {
    if (d[k] === '' || d[k] == null || String(d[k]).trim() === '-') { d[k] = ''; return; }
    var n = angka_(d[k]);
    if (n === null) { galat[k] = 'Harus berupa angka'; return; }
    var r = String(master.Rentang[k] || '').split('-').map(Number);
    if (r.length === 2 && (n < r[0] || n > r[1])) peringatan.push(k + ' = ' + n + ' di luar rentang wajar ' + r[0] + '–' + r[1]);
  });
  var gd = uraiDass_(d.DASS21).galat; if (gd) galat.DASS21 = gd;
  if (d.GolDarah && GOL_DARAH.indexOf(d.GolDarah) < 0) galat.GolDarah = 'Golongan darah tidak dikenal';
  if (d.Status && d.Status !== STATUS.MENUNGGU && !opsi.impor) {
    if (!tgl_(d.TglEmailVerifikasi)) galat.TglEmailVerifikasi = 'Wajib diisi untuk status selain Menunggu Verifikasi';
    else if (d.TglEmailVerifikasi > hari) galat.TglEmailVerifikasi = 'Tidak boleh di masa depan';
    if (!opsi.adaBukti) galat.Bukti = 'Wajib unggah bukti email verifikasi dokter';
  }
  return { galat: galat, peringatan: peringatan };
}

function siapkanBaris_(d, master) {
  var row = {};
  KOLOM_INPUT_MCU.forEach(function (k) { row[k] = d[k] == null ? '' : (KOLOM_ANGKA.indexOf(k) >= 0 ? (angka_(d[k]) === null ? '' : angka_(d[k])) : teks_(d[k], k === 'Rekomendasi' || k === 'KeteranganRujukan' ? 2000 : 200)); });
  row.NoID = String(row.NoID);
  row.Merokok = /^ya/i.test(row.Merokok) ? 'Ya' : (row.Merokok ? 'Tidak' : '');
  var rk = hitungRisiko_(row, master.Ambang); Object.keys(rk).forEach(function (k) { row[k] = rk[k]; });
  if (d.DASS21 !== undefined) { var ds = kolomDass_(d.DASS21); Object.keys(ds).forEach(function (k) { row[k] = ds[k]; }); }   // tidak dikirim (mis. impor Excel) → DASS21 lama dipertahankan
  row.TglMCUBerikutnya = tempoMcu_(row.TglMCU, row.Kategori, (DB.get('Karyawan', row.NoID) || {}).TglLahir, master);
  return row;
}

function mcuSimpan_(ctx, p) {
  var d = p.data || {}, master = masterData_(), lama = d.IDMCU ? DB.get('MCU', d.IDMCU) : null;
  if (d.IDMCU && (!lama || lama.Dihapus === 'Ya')) throw galat_('NOT_FOUND', 'Data MCU tidak ditemukan.');
  d.NoID = teks_(d.NoID, 40); d.Status = d.Status || STATUS.MENUNGGU;
  var bukti = p.bukti && p.bukti.b64 ? p.bukti : null;
  var v = validasiMcu_(d, master, { adaBukti: !!bukti || !!(lama && lama.BuktiVerifikasiURL) });
  if (Object.keys(v.galat).length) throw galat_('VALIDATION', 'Periksa kembali isian yang ditandai.', v.galat);
  var dup = mcuAktif_().filter(function (m) { return m.NoID === d.NoID && m.TglMCU === d.TglMCU && m.IDMCU !== d.IDMCU; });
  if (dup.length) v.peringatan.push('Karyawan ini sudah punya MCU pada tanggal yang sama (' + dup[0].IDMCU + ')');
  if (v.peringatan.length && !p.konfirmasi) throw galat_('KONFIRMASI', 'Mohon konfirmasi sebelum menyimpan.', { peringatan: v.peringatan });

  if (d.DASS21) pastikanKolomDass_();

  /* Unggah bukti DI LUAR kunci (Drive lambat), lalu simpan baris di dalam kunci. */
  var buktiId = '';
  if (bukti) buktiId = simpanBukti_(bukti, d.NoID, d.TglMCU);

  var hasil = kunci_(function () {
    var row = siapkanBaris_(d, master), now = sekarangStr_(), id = d.IDMCU;
    row.DiubahPada = now;
    if (buktiId) row.BuktiVerifikasiURL = buktiId;
    var statusLama = lama ? lama.Status : '';
    if (row.Status === STATUS.FU || row.Status === STATUS.TU || row.Status === STATUS.UNFIT) row.PernahFU = 'Ya';
    if (lama) {
      if (lama.PernahFU === 'Ya') row.PernahFU = 'Ya';
      if (row.Status === STATUS.FIT && statusLama !== STATUS.FIT && lama.PernahFU === 'Ya') row.TglPenutupan = hariIniStr_();
      DB.update('MCU', id, row);
    } else {
      id = nomorBaru_('MCU', String(row.TglMCU).slice(0, 4), 4);
      row.IDMCU = id; row.Sumber = 'Manual'; row.Dihapus = ''; row.DiinputOleh = ctx.user.email; row.DiinputPada = now;
      DB.insert('MCU', [row]);
    }
    /* Golongan darah milik data karyawan. Kosong = tidak diubah, supaya data lama tidak terhapus tanpa sengaja. */
    var kr = d.GolDarah ? DB.get('Karyawan', row.NoID) : null;
    if (kr && kr.GolDarah !== d.GolDarah) {
      var golLama = kr.GolDarah || '';
      DB.update('Karyawan', row.NoID, { GolDarah: d.GolDarah, DiubahPada: now });
      catatLog_(ctx, 'ubah', 'Karyawan', row.NoID, { GolDarah: d.GolDarah, sebelumnya: golLama, lewat: id });
    }
    catatLog_(ctx, lama ? 'ubah' : 'tambah', 'MCU', id, { NoID: row.NoID, TglMCU: row.TglMCU, Status: row.Status, statusLama: statusLama });
    if ((row.Status === STATUS.TU || row.Status === STATUS.UNFIT) && statusLama !== row.Status) notifTidakFit_(row);
    return DB.get('MCU', id);
  });
  return hasil;
}

function mcuHapus_(ctx, p) {
  return kunci_(function () {
    var m = DB.update('MCU', p.IDMCU, { Dihapus: 'Ya', DiubahPada: sekarangStr_() });
    catatLog_(ctx, 'hapus', 'MCU', p.IDMCU, { NoID: m.NoID, TglMCU: m.TglMCU, alasan: teks_(p.alasan, 200) });
    return { IDMCU: p.IDMCU, dihapus: true };
  });
}

/* Simpan bukti ke Drive: MCU Tracker/Bukti Verifikasi/{Tahun}/{NoID}_{TglMCU}_verifikasi.ext */
function simpanBukti_(b, noid, tglMcu) {
  var mime = String(b.mime || '');
  wajib_(/^(application\/pdf|image\/(jpeg|png))$/.test(mime), 'Bukti harus PDF, JPG, atau PNG.', { Bukti: 'Format harus PDF/JPG/PNG' });
  var bytes = Utilities.base64Decode(String(b.b64));
  wajib_(bytes.length <= MAKS_UNGGAH_BYTE, 'Ukuran bukti maksimal 5 MB.', { Bukti: 'Maksimal 5 MB' });
  var ext = mime === 'application/pdf' ? 'pdf' : mime === 'image/png' ? 'png' : 'jpg';
  var folder = folderTahun_('FOLDER_BUKTI', String(tglMcu).slice(0, 4));
  var f = folder.createFile(Utilities.newBlob(bytes, mime, noid + '_' + tglMcu + '_verifikasi.' + ext));
  return f.getId();
}
function folderTahun_(kunciProp, tahun) {
  var induk = DriveApp.getFolderById(prop_(kunciProp)), it = induk.getFoldersByName(String(tahun));
  return it.hasNext() ? it.next() : induk.createFolder(String(tahun));
}

/* Buka berkas (bukti / dokumen terbitan) — hanya berkas yang tercatat di aplikasi. */
function berkasBuka_(ctx, p) {
  var id = String(p.fileId || '');
  var sah = mcuAktif_().some(function (m) { return m.BuktiVerifikasiURL === id; }) ||
    DB.all('Dokumen').some(function (d) { return d.FileIdPDF === id || d.FileIdDOCX === id; });
  if (!id || !sah) throw galat_('FORBIDDEN', 'Berkas tidak dikenal.');
  var f = DriveApp.getFileById(id), blob = f.getBlob();
  if (blob.getBytes().length > 8 * 1024 * 1024) throw galat_('VALIDATION', 'Berkas terlalu besar untuk dibuka di aplikasi.');
  catatLog_(ctx, 'buka berkas', 'Drive', id, { nama: f.getName() });
  return { nama: f.getName(), mime: blob.getContentType(), b64: Utilities.base64Encode(blob.getBytes()) };
}

/* ---------------------------------------------------------------------
 * Follow up
 * ------------------------------------------------------------------- */
function fuList_(ctx, p) {
  var kar = {}; DB.all('Karyawan').forEach(function (k) { kar[String(k.NoID)] = k; });
  var semuaFu = DB.all('FollowUp'), perMcu = {};
  semuaFu.forEach(function (f) { (perMcu[f.IDMCU] = perMcu[f.IDMCU] || []).push(f); });
  var hari = hariIniStr_();
  var item = mcuAktif_().filter(function (m) { return m.Status === STATUS.FU || m.Status === STATUS.TU; }).map(function (m) {
    var k = kar[String(m.NoID)] || {}, fu = (perMcu[m.IDMCU] || []).sort(function (a, b) { return +a.Ke - +b.Ke; });
    var terakhir = fu[fu.length - 1];
    return { IDMCU: m.IDMCU, NoID: m.NoID, Nama: k.Nama || '(tanpa nama)', Departemen: k.Departemen || '', Status: m.Status,
      TglMCU: m.TglMCU, Umur: selisihHari_(m.TglMCU, hari), Rekomendasi: m.Rekomendasi, KategoriTerakhir: terakhir ? terakhir.Kategori : '',
      TglFUTerakhir: terakhir ? terakhir.Tanggal : '', followup: fu };
  }).sort(function (a, b) { return b.Umur - a.Umur; });
  return { item: item, lebih30: item.filter(function (x) { return x.Umur > 30; }).length };
}

function fuSimpan_(ctx, p) {
  var tanggal = teks_(p.Tanggal, 10);
  wajib_(tgl_(tanggal), 'Tanggal follow-up wajib diisi.', { Tanggal: 'Wajib diisi' });
  wajib_(tanggal <= hariIniStr_(), 'Tanggal follow-up tidak boleh di masa depan.', { Tanggal: 'Tidak boleh di masa depan' });
  wajib_(teks_(p.Tindakan), 'Tindakan wajib diisi.', { Tindakan: 'Wajib diisi' });
  var hasil = p.Hasil === 'FIT' ? 'FIT' : 'Masih FU';
  return kunci_(function () {
    var m = DB.get('MCU', p.IDMCU);
    if (!m || m.Dihapus === 'Ya') throw galat_('NOT_FOUND', 'Data MCU tidak ditemukan.');
    var ke = DB.all('FollowUp').filter(function (f) { return f.IDMCU === m.IDMCU; }).length + 1;
    var row = { IDFU: nomorBaru_('FU', tanggal.slice(0, 4), 5), IDMCU: m.IDMCU, Ke: ke, Tanggal: tanggal, Kategori: teks_(p.Kategori, 60),
      Tindakan: teks_(p.Tindakan, 2000), Hasil: hasil, Petugas: ctx.user.nama || ctx.user.email, DibuatPada: sekarangStr_() };
    DB.insert('FollowUp', [row]);
    if (hasil === 'FIT') DB.update('MCU', m.IDMCU, { Status: STATUS.FIT, TglPenutupan: tanggal, PernahFU: 'Ya', DiubahPada: sekarangStr_() });
    catatLog_(ctx, 'follow-up', 'FollowUp', row.IDFU, { IDMCU: m.IDMCU, Ke: ke, Hasil: hasil });
    return { followup: row, statusMcu: hasil === 'FIT' ? STATUS.FIT : m.Status };
  });
}


/* ===== Dashboard.gs ===== */
/* =====================================================================
 * Dashboard.gs — Periode (kuartal 26–25), kartu ringkasan, grafik, dan
 * panel "Perlu tindakan". Atasan mendapat versi ringkas tanpa data medis.
 * ===================================================================== */

function daftarDashboard_(R) {
  R['dash.data'] = { roles: [PERAN.ADMIN, PERAN.ATASAN], fn: dashData_ };
}

/* Kuartal mengikuti tanggal 26 s/d 25: Q1 = 26 Des (thn lalu) – 25 Mar, Q2 = 26 Mar – 25 Jun, dst. */
function kuartalDari_(s) {
  var d = tgl_(s); if (!d) return '';
  var y = d.getFullYear(), m = d.getMonth() + 1, day = d.getDate();
  if (m === 12 && day >= 26) return (y + 1) + '-Q1';
  var q = Math.ceil(m / 3); if (m % 3 === 0 && day >= 26) q++;
  return y + '-Q' + q;
}
function rentangPeriode_(jenis, nilai) {
  var pad = function (n) { return (n < 10 ? '0' : '') + n; };
  nilai = String(nilai || '');
  if (jenis === 'bulan' && /^\d{4}-\d{2}$/.test(nilai)) {
    var y = +nilai.slice(0, 4), m = +nilai.slice(5), akhir = new Date(y, m, 0).getDate();
    return { mulai: nilai + '-01', akhir: nilai + '-' + pad(akhir), label: BULAN_ID[m - 1] + ' ' + y, tahun: y };
  }
  if (jenis === 'tahun' && /^\d{4}$/.test(nilai)) {
    return { mulai: (+nilai - 1) + '-12-26', akhir: nilai + '-12-25', label: 'Tahun ' + nilai + ' (26 Des ' + (+nilai - 1) + ' – 25 Des ' + nilai + ')', tahun: +nilai };
  }
  var mq = nilai.match(/^(\d{4})-Q([1-4])$/);
  if (!mq) { nilai = kuartalDari_(hariIniStr_()); mq = nilai.match(/^(\d{4})-Q([1-4])$/); }
  var th = +mq[1], q = +mq[2];
  var mulai = q === 1 ? (th - 1) + '-12-26' : th + '-' + pad((q - 1) * 3) + '-26';
  var ak = th + '-' + pad(q * 3) + '-25';
  return { mulai: mulai, akhir: ak, label: 'Q' + q + ' ' + th + ' (' + tglIndo_(mulai) + ' – ' + tglIndo_(ak) + ')', tahun: th, kuartal: nilai };
}
function dalamRentang_(s, r) { return s && s >= r.mulai && s <= r.akhir; }

function dashData_(ctx, p) {
  var u = ctx.user, admin = u.peran === PERAN.ADMIN, hari = hariIniStr_(), aturan = aturanTempo_(), batasTempo = tambahBulan_(hari, aturan.p1);
  var r = rentangPeriode_(p.jenis || 'kuartal', p.nilai);
  var kar = semuaKaryawanAktif_().filter(function (k) { return dalamTim_(u, k) && (!p.dept || k.Departemen === p.dept); });
  var karIdx = {}; kar.forEach(function (k) { karIdx[String(k.NoID)] = k; });
  var idx = indeksMcuTerakhir_(), status = ringkasStatus_(kar, idx);

  /* Jatuh tempo & lewat (berdasar MCU terakhir) */
  var tempo = [], lewat = [];
  kar.forEach(function (k) {
    var m = idx[String(k.NoID)];
    if (!m || !m.TglMCUBerikutnya) return;
    var sisa = selisihHari_(hari, m.TglMCUBerikutnya);
    var it = { NoID: String(k.NoID), Nama: k.Nama, Departemen: k.Departemen, TglMCUBerikutnya: m.TglMCUBerikutnya, hari: sisa, mulai: mulaiMcu_(m.TglMCUBerikutnya, aturan), Status: m.Status };
    if (m.TglMCUBerikutnya < hari) lewat.push(it); else if (m.TglMCUBerikutnya <= batasTempo) tempo.push(it);
  });
  tempo.sort(function (a, b) { return a.hari - b.hari; }); lewat.sort(function (a, b) { return a.hari - b.hari; });

  var dasar = { periode: r, totalAktif: kar.length, status: status, jatuhTempo: tempo.length, lewat: lewat.length, bulanTempo: aturan.p1, hariIni: hari };
  if (!admin) {
    dasar.daftarTempo = lewat.concat(tempo).slice(0, 100);
    dasar.tim = kar.map(function (k) { var m = idx[String(k.NoID)] || {}; return { NoID: String(k.NoID), Nama: k.Nama, Departemen: k.Departemen, Status: m.Status || '', TglMCUBerikutnya: m.TglMCUBerikutnya || '' }; });
    return dasar;
  }

  var semua = mcuAktif_().filter(function (m) { return karIdx[String(m.NoID)] && (!p.kategori || m.Kategori === p.kategori); });
  var mp = semua.filter(function (m) { return dalamRentang_(m.TglMCU, r); });

  /* Grafik bulanan (tahun kalender dari periode) */
  var bulanan = BULAN_ID.map(function (b, i) { return { bulan: b.slice(0, 3), mcu: 0, fu: 0 }; });
  semua.forEach(function (m) { var d = tgl_(m.TglMCU); if (d && d.getFullYear() === r.tahun) { var b = bulanan[d.getMonth()]; b.mcu++; if (m.PernahFU === 'Ya') b.fu++; } });
  bulanan.forEach(function (b) { b.persen = b.mcu ? Math.round(b.fu / b.mcu * 1000) / 10 : 0; });

  var sebaran = [0, 0, 0, 0, 0, 0], abnormal = FAKTOR_RISIKO.map(function (f) { return { label: f.label, n: 0 }; });
  mp.forEach(function (m) {
    var j = m.JmlFaktorRisiko; if (j !== '' && j != null && +j >= 0 && +j <= 5) sebaran[+j]++;
    FAKTOR_RISIKO.forEach(function (f, i) { if (String(m[f.flag]).toLowerCase() === 'ya') abnormal[i].n++; });
  });
  var idsP = {}; mp.forEach(function (m) { idsP[m.IDMCU] = 1; });
  var fuKat = {};
  DB.all('FollowUp').forEach(function (f) { if (dalamRentang_(f.Tanggal, r) || idsP[f.IDMCU]) { var k = f.Kategori || 'Lainnya'; fuKat[k] = (fuKat[k] || 0) + 1; } });

  /* Perlu tindakan */
  var tindakan = [];
  lewat.forEach(function (x) { tindakan.push({ jenis: 'lewat', NoID: x.NoID, Nama: x.Nama, Departemen: x.Departemen, teks: 'MCU sudah lewat ' + (-x.hari) + ' hari', urut: x.hari - 1000 }); });
  tempo.forEach(function (x) { tindakan.push({ jenis: 'tempo', NoID: x.NoID, Nama: x.Nama, Departemen: x.Departemen, teks: 'MCU jatuh tempo ' + tglIndo_(x.TglMCUBerikutnya) + ' (' + x.hari + ' hari lagi), ' + (x.mulai <= hari ? 'sudah bisa MCU' : 'bisa MCU mulai ' + tglIndo_(x.mulai)), urut: x.mulai <= hari ? x.hari : 120 + x.hari }); });
  semua.forEach(function (m) {
    var k = karIdx[String(m.NoID)];
    if (m.Status === STATUS.MENUNGGU) {
      var h = selisihHari_(m.DiinputPada || m.TglMCU, hari);
      tindakan.push({ jenis: 'menunggu', NoID: m.NoID, IDMCU: m.IDMCU, Nama: k.Nama, Departemen: k.Departemen, teks: 'Menunggu verifikasi dokter ' + h + ' hari' + (h > 7 ? ' (> 7 hari)' : ''), urut: h > 7 ? -500 + (30 - h) : 100 + h });
    } else if (m.Status === STATUS.FU || m.Status === STATUS.TU) {
      var umur = selisihHari_(m.TglMCU, hari);
      tindakan.push({ jenis: m.Status === STATUS.TU ? 'tu' : 'fu', NoID: m.NoID, IDMCU: m.IDMCU, Nama: k.Nama, Departemen: k.Departemen, teks: (m.Status === STATUS.TU ? 'Temporary UNFIT' : 'Follow-up') + ' tertunda ' + umur + ' hari', urut: umur > 30 ? -300 - umur : 200 - umur });
    }
  });
  tindakan.sort(function (a, b) { return a.urut - b.urut; });

  /* Karyawan aktif per jumlah faktor (MCU terakhir); tingkatnya dihitung di layar dari Master.TingkatRisiko.
     sebagian = data faktornya belum lengkap, jadi tingkat sebenarnya bisa lebih tinggi. */
  var risiko = { jml: [0, 0, 0, 0, 0, 0], sebagian: [0, 0, 0, 0, 0, 0], belum: 0 };
  kar.forEach(function (k) {
    var m = idx[String(k.NoID)], isi = m ? risikoTerisi_(m) : 0; if (!isi) { risiko.belum++; return; }
    var j = Math.min(5, +m.JmlFaktorRisiko || 0); risiko.jml[j]++; if (isi < 5) risiko.sebagian[j]++;
  });
  dasar.risiko = risiko;
  dasar.mcuPeriode = mp.length;
  dasar.fitPeriode = mp.filter(function (m) { return m.Status === STATUS.FIT; }).length;
  dasar.bulanan = bulanan; dasar.sebaran = sebaran; dasar.abnormal = abnormal;
  dasar.fuKategori = Object.keys(fuKat).map(function (k) { return { label: k, n: fuKat[k] }; }).sort(function (a, b) { return b.n - a.n; });
  dasar.tindakan = tindakan.slice(0, p.penuh ? tindakan.length : 60).map(function (t) { delete t.urut; return t; });
  dasar.jmlTindakan = tindakan.length;
  return dasar;
}


/* ===== Laporan.gs ===== */
/* =====================================================================
 * Laporan.gs — Rekap tabel MCU dan perhitungan Laporan Kuartal
 * (Laporan Pengelolaan Kesehatan Kerja, Kepdirjen Minerba 185/2019).
 * ===================================================================== */

function daftarLaporan_(R) {
  var ADM = [PERAN.ADMIN];
  R['lap.rekap'] = { roles: ADM, fn: lapRekap_ };
  R['lap.kuartal'] = { roles: ADM, fn: lapKuartal_ };
}

function lapRekap_(ctx, p) {
  var r = rentangPeriode_(p.jenis || 'kuartal', p.nilai);
  var kar = {}; DB.all('Karyawan').forEach(function (k) { kar[String(k.NoID)] = k; });
  var fuN = {}, fuL = {};
  DB.all('FollowUp').forEach(function (f) { fuN[f.IDMCU] = (fuN[f.IDMCU] || 0) + 1; (fuL[f.IDMCU] = fuL[f.IDMCU] || []).push({ Ke: +f.Ke || 0, Tanggal: f.Tanggal || '', Tindakan: f.Tindakan || '', Hasil: f.Hasil || '' }); });
  var rows = mcuAktif_().filter(function (m) {
    var k = kar[String(m.NoID)] || {};
    return dalamRentang_(m.TglMCU, r) && (!p.dept || k.Departemen === p.dept) && (!p.status || m.Status === p.status) && (!p.kategori || m.Kategori === p.kategori);
  }).sort(urutMcu_).map(function (m) {
    var k = kar[String(m.NoID)] || {};
    var o = { Nama: k.Nama || '', Jabatan: k.Jabatan || '', Departemen: k.Departemen || '', Section: k.Section || '', JenisKelamin: k.JenisKelamin || '', Usia: usia_(k.TglLahir),
      TglLahir: k.TglLahir || '', GolDarah: k.GolDarah || '' };
    SKEMA.MCU.kolom.forEach(function (c) { if (['Dihapus', 'DiinputOleh', 'DiubahPada', 'BuktiVerifikasiURL'].indexOf(c) < 0) o[c] = m[c]; });
    o.JumlahFollowUp = fuN[m.IDMCU] || 0;
    o.FU = (fuL[m.IDMCU] || []).sort(function (a, b) { return a.Ke - b.Ke; });   /* untuk Excel format Summary MCU */
    return o;
  });
  return { periode: r, rows: rows };
}

/* Rumus lagging indicator (PRD 5.5) */
function hitungIndikator_(x) {
  var n = function (v) { var a = angka_(v); return a === null ? 0 : a; };
  var kum = n(x.PekerjaKumulatif), layak = n(x.PekerjaLayak), sakit = n(x.PekerjaSakit), jam = n(x.JamKerjaKumulatif);
  var hilang = n(x.HariHilang), spell = n(x.JumlahSpell);
  var bagi = function (a, b, k) { return b ? a / b * (k || 1) : null; };
  return {
    RKK: bagi(layak, kum, 100), CMR: bagi(sakit, kum, 100), MFR: bagi(sakit, jam, 1e6),
    SSR: bagi(hilang, spell), KeparahanAbsensi: bagi(hilang, jam, 1e6), PAK: n(x.KasusPAK)
  };
}

function lapKuartal_(ctx, p) {
  var r = rentangPeriode_('kuartal', p.periode), per = r.kuartal;
  var profil = profilMap_(), kar = semuaKaryawanAktif_(), karIdx = {};
  DB.all('Karyawan').forEach(function (k) { karIdx[String(k.NoID)] = k; });
  var mp = mcuAktif_().filter(function (m) { return dalamRentang_(m.TglMCU, r); });
  var n = mp.length, pct = function (x) { return n ? Math.round(x / n * 1000) / 10 : 0; };

  var sebaran = [0, 1, 2, 3, 4, 5].map(function (j) { var c = mp.filter(function (m) { return m.JmlFaktorRisiko !== '' && +m.JmlFaktorRisiko === j; }).length; return { j: j, n: c, pct: pct(c) }; });
  /* Tingkat risiko: Rendah / Sedang / Tinggi (+ baris "Belum dinilai" bila ada MCU tanpa data faktor sama sekali) */
  var bt = masterData_().TingkatRisiko, rt = function (a, b) { return a === b ? a + ' faktor' : a + '–' + b + ' faktor'; };
  var tingkat = [['Rendah', rt(0, bt.Sedang - 1)], ['Sedang', rt(bt.Sedang, bt.Tinggi - 1)], ['Tinggi', rt(bt.Tinggi, 5)], ['', 'data faktor kosong']].map(function (t) {
    var c = mp.filter(function (m) { return tingkatRisiko_(m, bt) === t[0]; }).length;
    return { tingkat: t[0], label: (t[0] ? 'Risiko ' + t[0] : 'Belum dinilai') + ' (' + t[1] + ')', n: c, pct: pct(c) };
  }).filter(function (t) { return t.tingkat || t.n; });
  var abnormal = FAKTOR_RISIKO.map(function (f) { var c = mp.filter(function (m) { return String(m[f.flag]).toLowerCase() === 'ya'; }).length; return { label: f.label, n: c, pct: pct(c) }; });

  var ind = DB.get('IndikatorKuartal', per) || {};
  var ketParam = {}; try { ketParam = JSON.parse(ind.KeteranganParameter || '{}'); } catch (e) { }
  var parameter = PARAMETER_MCU.map(function (pm) {
    var normal = 0, ab = 0;
    mp.forEach(function (m) { var v = String(m[pm.k] || '').trim().toLowerCase(); if (!v || v === '-') return; if (/^(normal|negatif|dalam batas normal|dbn)/.test(v)) normal++; else ab++; });
    return { k: pm.k, label: pm.label, normal: normal, abnormal: ab, ket: ketParam[pm.k] || '' };
  });

  var lingkMap = {}; DB.all('FaktorRisikoLingkungan').forEach(function (f) { if (f.Periode === per) lingkMap[f.Faktor] = f; });
  var lingkungan = FAKTOR_LINGKUNGAN.map(function (f) { var x = lingkMap[f] || {}; return { Faktor: f, Ada: x.Ada || '-', Keterangan: x.Keterangan || '' }; });
  var program = DB.all('ProgramKesehatan').filter(function (x) { return x.Periode === per; }).sort(function (a, b) { return +a.Urutan - +b.Urutan; }).map(function (x) { return x.Program; });

  var idx = indeksMcuTerakhir_();
  var layakOtomatis = kar.filter(function (k) { var m = idx[String(k.NoID)]; return m && m.Status === STATUS.FIT; }).length;
  var input = salinObj_(ind, ['JamKerjaKumulatif', 'PekerjaKumulatif', 'PekerjaLayak', 'PekerjaSakit', 'HariHilang', 'JumlahSpell', 'KasusPAK']);
  if (input.PekerjaKumulatif === '') input.PekerjaKumulatif = kar.length;
  if (input.PekerjaLayak === '') input.PekerjaLayak = layakOtomatis;
  var dok = DB.all('Dokumen').filter(function (d) { return d.Jenis === 'LaporanKuartal' && d.RefID === per && d.Aktif !== 'Tidak'; })
    .sort(function (a, b) { return String(b.Terbit).localeCompare(String(a.Terbit)); });

  return {
    periode: r, kodeDokumen: 'HSE-F05/TW-' + r.tahun + '/Q' + per.slice(-1),
    profil: {
      NamaPerusahaan: profil.NamaPerusahaan || '', NamaPJO: profil.NamaPJO || '', NoIzin: profil.NoIzin || '', JenisUsaha: profil.JenisUsaha || '',
      SubBidang: profil.SubBidang || '', Aktivitas: profil.Aktivitas || '', Kota: profil.Kota || ''
    },
    jumlahKaryawan: kar.length, jumlahMcu: n, sebaran: sebaran, tingkat: tingkat, abnormal: abnormal, parameter: parameter,
    lingkungan: lingkungan, program: program, indikatorInput: input, layakOtomatis: layakOtomatis,
    indikator: hitungIndikator_(input),
    keteranganRujukan: mp.map(function (m) { return m.KeteranganRujukan; }).filter(String).slice(0, 30),
    tempatTanggal: ind.TempatTanggal || ((profil.Kota || 'Sangatta') + ', ' + tglIndo_(hariIniStr_())),
    ttd: {
      dibuat: { nama: profil.DibuatNama || '', jabatan: profil.DibuatJabatan || '' },
      diketahui: { nama: profil.DiketahuiNama || '', jabatan: profil.DiketahuiJabatan || '' },
      disetujui: { nama: profil.DisetujuiNama || '', jabatan: profil.DisetujuiJabatan || '' }
    },
    dokumen: dok
  };
}


/* ===== Dokumen.gs ===== */
/* =====================================================================
 * Dokumen.gs — Mesin dokumen (pola gas-doc-engine):
 * template Google Docs dengan placeholder {{...}}, salinan (master tidak
 * disentuh), QR verifikasi ber-HMAC, ekspor PDF/DOCX, hash SHA-256.
 *  - Surat Keterangan Fit to Work (F-06)
 *  - Laporan Pengelolaan Kesehatan Kerja per kuartal (F-05)
 * ===================================================================== */

function daftarDokumen_(R) {
  var ADM = [PERAN.ADMIN];
  R['dok.suratFit'] = { roles: ADM, tulis: true, fn: dokSuratFit_ };
  R['dok.kuartal'] = { roles: ADM, tulis: true, fn: dokKuartal_ };
  R['dok.tarik'] = { roles: ADM, tulis: true, fn: dokTarik_ };
  R['publik.verifikasi'] = { publik: true, fn: publikVerifikasi_ };
}

/* ---------- kode verifikasi: 10 karakter acak + 6 karakter HMAC (QR_SECRET) */
function kodeVerifikasiBaru_() { var r = acak_(10); return r + hmac_(r, 'QR_SECRET').replace(/[^A-Za-z0-9]/g, '').slice(0, 6); }
function kodeSah_(k) { k = String(k || ''); return k.length === 16 && samaAman_(hmac_(k.slice(0, 10), 'QR_SECRET').replace(/[^A-Za-z0-9]/g, '').slice(0, 6), k.slice(10)); }
function urlVerifikasi_(kode) {
  var app = String(profilMap_().APP_URL || '').replace(/\/+$/, '');
  if (app) return app + '/verifikasi.html?k=' + kode;
  return ScriptApp.getService().getUrl() + '?v=' + kode;
}
function qrBlob_(teks) {
  var qr = qrcode(0, 'M'); qr.addData(teks); qr.make();
  var b64 = qr.createDataURL(6, 2).split(',')[1];
  return Utilities.newBlob(Utilities.base64Decode(b64), 'image/gif', 'qr.gif');
}
function logoBlob_() {
  var id = profilMap_().LogoFileId;
  if (!id) return null;
  try { return DriveApp.getFileById(id).getBlob(); } catch (e) { return null; }
}

/* ---------- render: salin template → isi placeholder → ekspor */
function escRegex_(s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
function bagianDok_(doc) { var a = [doc.getBody()]; if (doc.getHeader()) a.push(doc.getHeader()); if (doc.getFooter()) a.push(doc.getFooter()); return a; }
function gantiTeks_(doc, nilai) {
  bagianDok_(doc).forEach(function (b) {
    Object.keys(nilai).forEach(function (k) { b.replaceText('\\{\\{\\s*' + escRegex_(k) + '\\s*\\}\\}', String(nilai[k] == null ? '' : nilai[k]).replace(/\$/g, '\uFF04')); });
  });
}
/* Ganti paragraf berisi {{KUNCI}} dengan gambar (lebar px). */
function gantiGambar_(doc, kunci, blob, lebar) {
  bagianDok_(doc).forEach(function (b) {
    var r;
    while ((r = b.findText('\\{\\{\\s*' + kunci + '\\s*\\}\\}'))) {
      var el = r.getElement(), par = el.getParent();
      el.asText().deleteText(r.getStartOffset(), r.getEndOffsetInclusive());
      if (!blob) continue;
      var img = par.asParagraph ? par.asParagraph().appendInlineImage(blob) : par.appendInlineImage(blob);
      var w = img.getWidth(), h = img.getHeight(), s = lebar / w;
      img.setWidth(Math.round(w * s)).setHeight(Math.round(h * s));
    }
  });
}
/* Ganti paragraf penanda {{TABEL_x}} dengan tabel. baris[0] = kepala. */
function gantiTabel_(doc, kunci, baris, opsi) {
  opsi = opsi || {};
  var body = doc.getBody(), r = body.findText('\\{\\{\\s*' + kunci + '\\s*\\}\\}');
  if (!r) return;
  var par = r.getElement().getParent(); while (par.getParent() && par.getParent().getType() !== DocumentApp.ElementType.BODY_SECTION) par = par.getParent();
  var i = body.getChildIndex(par);
  var tbl = body.insertTable(i, baris.map(function (b) { return b.map(function (c) { return String(c == null ? '' : c); }); }));
  tbl.setBorderColor(opsi.tanpaGaris ? '#FFFFFF' : '#BFC5CC');
  var gaya = {}; gaya[DocumentApp.Attribute.FONT_SIZE] = 9.5; gaya[DocumentApp.Attribute.FONT_FAMILY] = 'Arial';
  for (var y = 0; y < tbl.getNumRows(); y++) {
    var row = tbl.getRow(y);
    for (var x = 0; x < row.getNumCells(); x++) {
      var cell = row.getCell(x); cell.setAttributes(gaya); cell.setPaddingTop(3).setPaddingBottom(3);
      if (y === 0 && !opsi.tanpaKepala) cell.setBackgroundColor('#E6F4F1').editAsText().setBold(true);
      if (opsi.tengah && x > 0) cell.getChild(0).asParagraph().setAlignment(DocumentApp.HorizontalAlignment.CENTER);
    }
  }
  par.removeFromParent();
  return tbl;
}
function eksporPdf_(docId, nama, folder) {
  var blob = DriveApp.getFileById(docId).getAs('application/pdf').setName(nama + '.pdf');
  var f = folder.createFile(blob);
  var hash = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, blob.getBytes()).map(function (b) { return ('0' + (b & 0xff).toString(16)).slice(-2); }).join('');
  return { id: f.getId(), hash: hash };
}
function eksporDocx_(docId, nama, folder) {
  var url = 'https://docs.google.com/document/d/' + docId + '/export?format=docx';
  var res = UrlFetchApp.fetch(url, { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) return '';
  return folder.createFile(res.getBlob().setName(nama + '.docx')).getId();
}

/* ---------- Surat Keterangan Fit to Work */
function dokSuratFit_(ctx, p) {
  var m = DB.get('MCU', p.IDMCU);
  if (!m || m.Dihapus === 'Ya') throw galat_('NOT_FOUND', 'Data MCU tidak ditemukan.');
  if (m.Status !== STATUS.FIT) throw galat_('VALIDATION', 'Surat Fit to Work hanya untuk MCU berstatus FIT.');
  var k = DB.get('Karyawan', m.NoID) || {}, profil = profilMap_();
  var tpl = prop_('TEMPLATE_SURAT_FIT'); if (!tpl) throw galat_('SETUP', 'Template Surat Fit belum ada. Jalankan setupAppEnvironment().');

  /* Fase 1 (kunci singkat): pesan nomor & kode */
  var pesan = kunci_(function () {
    var th = hariIniStr_().slice(0, 4), urut = nomorBaru_('SKF', th, 4);
    var nomor = urut.split('-').pop() + '/SKF-HSE/TW/' + romawi_(+hariIniStr_().slice(5, 7)) + '/' + th;
    var kode = kodeVerifikasiBaru_();
    DB.insert('Dokumen', [{ Kode: kode, Jenis: 'SuratFit', RefID: m.IDMCU, Nomor: nomor, NoID: m.NoID, Nama: k.Nama || '', Status: m.Status,
      BerlakuSampai: m.TglMCUBerikutnya, DiterbitkanOleh: ctx.user.email, Terbit: sekarangStr_(), Aktif: 'Proses' }]);
    return { nomor: nomor, kode: kode };
  });

  /* Fase 2 (di luar kunci): render & ekspor */
  var folder = folderTahun_('FOLDER_SURAT_FIT', hariIniStr_().slice(0, 4));
  var nama = 'SuratFit_' + m.NoID + '_' + m.TglMCU + '_' + pesan.kode.slice(0, 6);
  var salinan = DriveApp.getFileById(tpl).makeCopy(nama, folder), doc = DocumentApp.openById(salinan.getId());
  var url = urlVerifikasi_(pesan.kode);
  gantiTeks_(doc, {
    NOMOR: pesan.nomor, NAMA: k.Nama || '', NOID: m.NoID, JABATAN: k.Jabatan || '-', DEPARTEMEN: k.Departemen || '-',
    TGL_LAHIR: tglIndo_(k.TglLahir), JENIS_KELAMIN: k.JenisKelamin || '-', TGL_MCU: tglIndo_(m.TglMCU), TEMPAT_MCU: m.TempatMCU || '-',
    KATEGORI: m.Kategori || '-', STATUS: m.Status, BERLAKU_SAMPAI: tglIndo_(m.TglMCUBerikutnya), TANGGAL: tglIndo_(hariIniStr_()),
    KOTA: profil.Kota || '', NAMA_PERUSAHAAN: profil.NamaPerusahaan || '', ALAMAT: profil.Alamat || '',
    PENANDATANGAN_NAMA: profil.SuratFitNama || profil.DibuatNama || '', PENANDATANGAN_JABATAN: profil.SuratFitJabatan || 'Dokter Perusahaan',
    KODE_VERIFIKASI: pesan.kode, URL_VERIFIKASI: url
  });
  gantiGambar_(doc, 'QR', qrBlob_(url), 110);
  gantiGambar_(doc, 'LOGO', logoBlob_(), 70);
  doc.saveAndClose();
  var pdf = eksporPdf_(salinan.getId(), nama, folder);
  salinan.setTrashed(true);

  /* Fase 3 (kunci singkat): tandai terbit */
  return kunci_(function () {
    DB.update('Dokumen', pesan.kode, { FileIdPDF: pdf.id, HashPdf: pdf.hash, Aktif: 'Ya' });
    catatLog_(ctx, 'terbit surat fit', 'Dokumen', pesan.kode, { IDMCU: m.IDMCU, Nomor: pesan.nomor });
    return DB.get('Dokumen', pesan.kode);
  });
}

/* ---------- Laporan Kuartal */
function dokKuartal_(ctx, p) {
  var L = lapKuartal_(ctx, { periode: p.periode }), per = L.periode.kuartal;
  var tpl = prop_('TEMPLATE_KUARTAL'); if (!tpl) throw galat_('SETUP', 'Template Laporan Kuartal belum ada. Jalankan setupAppEnvironment().');
  var kode = kodeVerifikasiBaru_();
  var folder = folderTahun_('FOLDER_LAPORAN', String(L.periode.tahun));
  var nama = 'Laporan Kesehatan Kerja ' + per + ' ' + Utilities.formatDate(new Date(), tz_(), 'yyyyMMdd-HHmm');
  var salinan = DriveApp.getFileById(tpl).makeCopy(nama, folder), doc = DocumentApp.openById(salinan.getId());
  var f1 = function (v) { return v === null || v === undefined ? '-' : (Math.round(v * 100) / 100).toLocaleString('id-ID'); };
  var I = L.indikator, X = L.indikatorInput;
  gantiTeks_(doc, {
    PERIODE_LABEL: 'Q' + per.slice(-1) + ' - Periode ' + tglIndo_(L.periode.mulai) + ' s/d ' + tglIndo_(L.periode.akhir),
    KODE_DOKUMEN: L.kodeDokumen, NAMA_PERUSAHAAN: L.profil.NamaPerusahaan, NAMA_PJO: L.profil.NamaPJO || '-', NO_IZIN: L.profil.NoIzin || '-',
    JENIS_USAHA: L.profil.JenisUsaha || '-', SUB_BIDANG: L.profil.SubBidang || '', AKTIVITAS: L.profil.Aktivitas || '-',
    JUMLAH_KARYAWAN: L.jumlahKaryawan, JUMLAH_MCU: L.jumlahMcu, TEMPAT_TANGGAL: L.tempatTanggal, KODE_VERIFIKASI: kode,
    URL_VERIFIKASI: urlVerifikasi_(kode)
  });
  gantiTabel_(doc, 'TABEL_LINGKUNGAN', [['Faktor Risiko Lingkungan Kerja', 'Ada/Tidak', 'Keterangan']].concat(L.lingkungan.map(function (x) { return [x.Faktor, x.Ada, x.Keterangan]; })));
  gantiTabel_(doc, 'TABEL_SEBARAN', [['Jumlah Faktor Risiko', 'Jumlah Karyawan', '%']].concat(L.sebaran.map(function (x) { return [x.j, x.n, x.pct + '%']; }), L.tingkat.map(function (x) { return [x.label, x.n, x.pct + '%']; })), { tengah: true });
  gantiTabel_(doc, 'TABEL_ABNORMAL', [['Abnormal Faktor Risiko Kesehatan', 'Jumlah Karyawan', '%']].concat(L.abnormal.map(function (x) { return [x.label, x.n, x.pct + '%']; })), { tengah: true });
  gantiTabel_(doc, 'TABEL_PARAMETER', [['Parameter MCU', 'Normal', 'Abnormal', 'Keterangan']].concat(L.parameter.map(function (x) { return [x.label, x.normal || '-', x.abnormal || '-', x.ket || '-']; })));
  gantiTabel_(doc, 'TABEL_INDIKATOR', [
    ['Indikator', 'Rumus', 'Data', 'Hasil'],
    ['Rasio Kelayakan Kerja (RKK)', 'Pekerja layak ÷ pekerja kumulatif × 100%', X.PekerjaLayak + ' ÷ ' + X.PekerjaKumulatif, f1(I.RKK) + '%'],
    ['Angka Kesakitan Kasar (CMR)', 'Pekerja sakit ÷ pekerja kumulatif × 100%', X.PekerjaSakit + ' ÷ ' + X.PekerjaKumulatif, f1(I.CMR) + '%'],
    ['Tingkat Kekerapan Kesakitan (MFR)', 'Pekerja sakit ÷ jam kerja kumulatif × 1.000.000', X.PekerjaSakit + ' ÷ ' + X.JamKerjaKumulatif, f1(I.MFR)],
    ['Tingkat Keparahan Penyakit (SSR)', 'Hari hilang ÷ jumlah spell', X.HariHilang + ' ÷ ' + X.JumlahSpell, f1(I.SSR)],
    ['Keparahan berdasarkan absensi', 'Hari hilang ÷ jam kerja kumulatif × 1.000.000', X.HariHilang + ' ÷ ' + X.JamKerjaKumulatif, f1(I.KeparahanAbsensi)],
    ['Penyakit Akibat Kerja (PAK)', 'Jumlah kasus PAK', X.KasusPAK || 0, I.PAK]
  ]);
  gantiTabel_(doc, 'TABEL_PROGRAM', [['No', 'Rencana Program Kesehatan']].concat((L.program.length ? L.program : ['-']).map(function (x, i) { return [i + 1, x]; })));
  gantiTabel_(doc, 'TABEL_TTD', [
    ['Dibuat oleh,', 'Diketahui oleh,', 'Disetujui oleh,'],
    ['\n\n\n', '\n\n\n', '\n\n\n'],
    [L.ttd.dibuat.nama || '(.....................)', L.ttd.diketahui.nama || '(.....................)', L.ttd.disetujui.nama || '(.....................)'],
    [L.ttd.dibuat.jabatan, L.ttd.diketahui.jabatan, L.ttd.disetujui.jabatan]
  ], { tanpaGaris: true, tanpaKepala: true, tengah: true });
  var g = p.grafik || {};
  var gb = function (b64) { try { return b64 ? Utilities.newBlob(Utilities.base64Decode(String(b64).split(',').pop()), 'image/png', 'grafik.png') : null; } catch (e) { return null; } };
  gantiGambar_(doc, 'GRAFIK_ABNORMAL', gb(g.abnormal), 460);
  gantiGambar_(doc, 'GRAFIK_SEBARAN', gb(g.sebaran), 460);
  gantiGambar_(doc, 'QR', qrBlob_(urlVerifikasi_(kode)), 80);
  gantiGambar_(doc, 'LOGO', logoBlob_(), 60);
  doc.saveAndClose();
  var pdf = eksporPdf_(salinan.getId(), nama, folder);
  var docx = eksporDocx_(salinan.getId(), nama, folder);
  salinan.setTrashed(true);
  return kunci_(function () {
    var row = { Kode: kode, Jenis: 'LaporanKuartal', RefID: per, Nomor: L.kodeDokumen, NoID: '', Nama: nama, Status: 'Terbit',
      BerlakuSampai: '', FileIdPDF: pdf.id, FileIdDOCX: docx, HashPdf: pdf.hash, DiterbitkanOleh: ctx.user.email, Terbit: sekarangStr_(), Aktif: 'Ya' };
    DB.insert('Dokumen', [row]);
    catatLog_(ctx, 'terbit laporan kuartal', 'Dokumen', kode, { periode: per });
    return row;
  });
}

function dokTarik_(ctx, p) {
  return kunci_(function () {
    var d = DB.update('Dokumen', p.Kode, { Aktif: 'Tidak' });
    catatLog_(ctx, 'tarik dokumen', 'Dokumen', p.Kode, { Jenis: d.Jenis, Nomor: d.Nomor, alasan: teks_(p.alasan, 200) });
    return { Kode: p.Kode, Aktif: 'Tidak' };
  });
}

/* ---------- Verifikasi publik (QR): hanya nama, status, masa berlaku */
function publikVerifikasi_(ctx, p) {
  var k = String(p.k || '').trim();
  if (!kodeSah_(k)) return { valid: false, pesan: 'Kode verifikasi tidak dikenal.' };
  var d = DB.get('Dokumen', k), profil = profilMap_();
  if (!d || d.Aktif === 'Proses') return { valid: false, pesan: 'Dokumen tidak ditemukan.' };
  var hasil = { valid: d.Aktif === 'Ya', jenis: d.Jenis === 'SuratFit' ? 'Surat Keterangan Fit to Work' : 'Laporan Pengelolaan Kesehatan Kerja',
    nomor: d.Nomor, terbit: String(d.Terbit).slice(0, 10), perusahaan: profil.NamaPerusahaan || '' };
  if (d.Aktif === 'Tidak') hasil.pesan = 'Dokumen ini telah ditarik dan tidak berlaku.';
  if (d.Jenis === 'SuratFit') {
    var m = DB.get('MCU', d.RefID);
    hasil.nama = d.Nama; hasil.status = d.Status; hasil.berlakuSampai = d.BerlakuSampai;
    if (!m || m.Dihapus === 'Ya' || m.Status !== STATUS.FIT) { hasil.valid = false; hasil.pesan = 'Status kelaikan karyawan telah berubah. Surat ini tidak berlaku lagi.'; }
    else if (d.BerlakuSampai && d.BerlakuSampai < hariIniStr_()) { hasil.valid = false; hasil.pesan = 'Masa berlaku surat telah habis.'; }
  } else hasil.periode = d.RefID;
  return hasil;
}

/* Halaman verifikasi cadangan bila APP_URL (GitHub Pages) belum diisi: ?v=KODE */
function halamanVerifikasi_(kode) {
  var h = publikVerifikasi_({}, { k: kode });
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var isi = '<div style="font-family:Arial,sans-serif;max-width:420px;margin:40px auto;padding:24px;border:1px solid #E5E7EB;border-radius:12px">' +
    '<h2 style="margin:0 0 6px;color:' + (h.valid ? '#16A34A' : '#DC2626') + '">' + (h.valid ? '✓ Dokumen asli & berlaku' : '✗ Tidak berlaku') + '</h2>' +
    (h.pesan ? '<p>' + esc(h.pesan) + '</p>' : '') +
    (h.jenis ? '<p><b>' + esc(h.jenis) + '</b><br>No. ' + esc(h.nomor) + '<br>' + esc(h.perusahaan) + '</p>' : '') +
    (h.nama ? '<p>Nama: <b>' + esc(h.nama) + '</b><br>Status: <b>' + esc(h.status) + '</b><br>Berlaku sampai: <b>' + esc(tglIndo_(h.berlakuSampai)) + '</b></p>' : '') +
    '</div>';
  return HtmlService.createHtmlOutput(isi).setTitle('Verifikasi Dokumen').addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function romawi_(n) { return ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'][n] || ''; }


/* ===== Impor.gs ===== */
/* =====================================================================
 * Impor.gs — Impor berkas format "MASTER SUMMARY 2026" (F-07).
 * Peramban membaca .xlsx dan memetakan kolom berdasarkan NAMA header,
 * server menormalkan, menjalankan dry-run (pindai), lalu upsert idempoten
 * dengan kunci NoID + TglMCU per 200 baris (pola gas-migrasi-database).
 * ===================================================================== */

function daftarImpor_(R) {
  var ADM = [PERAN.ADMIN];
  R['impor.pindai'] = { roles: ADM, fn: imporPindai_ };
  R['impor.simpan'] = { roles: ADM, tulis: true, fn: imporSimpan_ };
}

function normStatus_(s) {
  s = String(s || '').trim().toUpperCase();
  if (!s || s === '-') return '';
  if (s.indexOf('TEMP') === 0) return STATUS.TU;
  if (s === 'UNFIT') return STATUS.UNFIT;
  if (s.indexOf('FU') === 0 || s.indexOf('FOLLOW') === 0) return STATUS.FU;
  if (s.indexOf('FIT') === 0) return STATUS.FIT;
  return '';
}
function normHasil_(s) { s = String(s || '').trim(); if (!s || s === '-') return ''; return /^ub?nor|^abn/i.test(s) ? 'Abnormal' : /^nor/i.test(s) ? 'Normal' : s; }
function normKategori_(s) {
  s = String(s || '').trim().toLowerCase();
  if (/new|pre|re-?hire|baru/.test(s)) return 'Pre-employment';
  if (/khusus|special/.test(s)) return 'Khusus';
  return 'Renewal';
}
function normJK_(s) { s = String(s || '').toLowerCase(); return /^p|wanita|perempuan/.test(s) ? 'Perempuan' : s ? 'Laki-laki' : ''; }
function normTgl_(s) { s = String(s || '').trim(); var m = s.match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? m[0] : ''; }
function kategoriFu_(teks, daftar) {
  var t = String(teks || '').toUpperCase(), awal = t.split(/[\s(,]/)[0];
  var cocok = daftar.filter(function (k) { return k.toUpperCase() === awal; })[0];
  if (cocok) return cocok;
  if (/\bLP\b/.test(t)) return 'LP';
  if (/THT|AUDIO|NIHL|TELINGA/.test(t)) return 'THT';
  if (/GULA|GDP|GDS|DM\b|HBA1C/.test(t)) return 'Gula';
  if (/\bTD\b|\bBP\b|HIPERTENSI|TENSI/.test(t)) return 'Tekanan Darah';
  if (/LDL|TC\b|LIPID|DISLIP|KOLESTEROL|CHOL/.test(t)) return 'Kolesterol';
  if (/PARU|X-?RAY|SPIRO|TB\b/.test(t)) return 'Paru';
  if (/MATA|VISUS/.test(t)) return 'Mata';
  return 'Lainnya';
}

/* Satu baris mentah (dari peramban) → { kar, mcu, fu[], galat{}, peringatan[] } */
function olahBarisImpor_(x, master) {
  var noid = noidTerdaftar_(x.NoID);
  var galat = {}, peringatan = [];
  if (!noid || !/\d/.test(noid)) galat.NoID = 'NoID kosong/tidak valid ("' + noid + '")';
  var nama = String(x.Nama == null ? '' : x.Nama).trim();
  if (!nama) peringatan.push('Nama kosong');
  else if (/^\d+$/.test(nama)) peringatan.push('Nama berupa angka ("' + nama + '")');
  var s1 = normStatus_(x.Status1), sAkhir = normStatus_(x.StatusAkhir);
  var fuTeks = (x.FU || []).map(function (t) { return String(t == null ? '' : t).trim(); }).filter(function (t) { return t && t !== '-'; });
  var status = sAkhir || s1 || STATUS.MENUNGGU;
  var mcu = {
    NoID: noid, TglMCU: normTgl_(x.TglMCU), Kategori: normKategori_(x.Kategori), TipeMCU: String(x.TipeMCU || '').trim(),
    TempatMCU: String(x.TempatMCU || '').trim().replace(/^rs /i, 'RS ').replace(/\s+/g, ' '), Visus: String(x.Visus || '').trim(),
    Merokok: String(x.Merokok || '').trim(), BMI: x.BMI, GulaDarah: x.GulaDarah, Sistolik: x.Sistolik, Diastolik: x.Diastolik,
    LDL: x.LDL, TotalKolesterol: x.TotalKolesterol, Audiometri: normHasil_(x.Audiometri), Spirometri: normHasil_(x.Spirometri),
    XRay: normHasil_(x.XRay), MantouxTest: normHasil_(x.MantouxTest), LogamBerat: normHasil_(x.LogamBerat),
    LabUrin: normHasil_(x.LabUrin), LabDarah: normHasil_(x.LabDarah), KeteranganRujukan: String(x.Ket && !/^\d{4}-\d{2}-\d{2}$/.test(x.Ket) ? x.Ket : '').trim(),
    Status: status, Rekomendasi: fuTeks[0] || '', TglEmailVerifikasi: normTgl_(x.TglVerif), DokterPemverifikasi: ''
  };
  if (!mcu.TglMCU) galat.TglMCU = 'Tanggal MCU kosong/tidak terbaca';
  var v = validasiMcu_(mcu, master, { impor: true, lewatiCekKaryawan: true });
  Object.keys(v.galat).forEach(function (k) { if (!galat[k]) galat[k] = v.galat[k]; });
  peringatan = peringatan.concat(v.peringatan);
  if (mcu.TglEmailVerifikasi && mcu.TglEmailVerifikasi > hariIniStr_()) peringatan.push('Tanggal verifikasi di masa depan (' + mcu.TglEmailVerifikasi + ')');
  if (!x.Status1 && !x.StatusAkhir) peringatan.push('Status kosong → Menunggu Verifikasi');
  var tutup = normTgl_(x.Ket) || normTgl_(x.TglFU);
  var fu = fuTeks.map(function (t, i) {
    return { Ke: i + 1, Tanggal: mcu.TglEmailVerifikasi || mcu.TglMCU, Kategori: kategoriFu_(t, master.KategoriFU), Tindakan: t,
      Hasil: (i === fuTeks.length - 1 && sAkhir === STATUS.FIT && (s1 === STATUS.FU || s1 === STATUS.TU)) ? 'FIT' : 'Masih FU' };
  });
  if (fu.length && fu[fu.length - 1].Hasil === 'FIT' && tutup) fu[fu.length - 1].Tanggal = tutup;
  var kar = { NoID: noid, Nama: nama, JenisKelamin: normJK_(x.JenisKelamin), TglLahir: normTgl_(x.TglLahir), GolDarah: String(x.GolDarah || '').trim(),
    Jabatan: String(x.Jabatan || '').trim(), Departemen: String(x.Departemen || '').trim() };
  return { kar: kar, mcu: mcu, fu: fu, pernahFU: s1 === STATUS.FU || s1 === STATUS.TU || s1 === STATUS.UNFIT, tutup: sAkhir === STATUS.FIT && s1 !== STATUS.FIT ? (tutup || '') : '',
    galat: galat, peringatan: peringatan };
}

/* Baris tanpa NoID tapi bernama → NoID sementara. Nama yang sama dipetakan ke NoID sementara yang sama,
 * sehingga impor ulang tetap tidak membuat data ganda. */
/* Peta nama (+ tanggal lahir) → NoID sementara. Nama kembar dibedakan lewat tanggal lahir, agar dua orang berbeda tidak digabung. */
function kunciSementara_(nama, lahir) { return normNama_(nama) + '|' + (normTgl_(lahir) || ''); }
function petaSementara_() { var o = {}; DB.all('Karyawan').forEach(function (k) { if (noidSementara_(k.NoID) && k.Nama) o[kunciSementara_(k.Nama, k.TglLahir)] = k.NoID; }); return o; }
function normNama_(s) { return String(s == null ? '' : s).trim().toLowerCase().replace(/\s+/g, ' '); }
function isiNoIdSementara_(x, peta, buat) {
  var noid = normNoid_(x.NoID), nama = normNama_(x.Nama);
  if ((noid && /\d/.test(noid)) || !nama) return false;
  var kunci = kunciSementara_(x.Nama, x.TglLahir);
  if (!peta[kunci]) peta[kunci] = buat();
  x.NoID = peta[kunci];
  return true;
}

function indeksMcuNoIdTgl_() { var o = {}; DB.all('MCU').forEach(function (m) { if (m.Dihapus !== 'Ya') o[m.NoID + '|' + m.TglMCU] = m; }); return o; }
function sudahDiubahDiApp_(m) { return m.Sumber !== 'Impor' || (m.DiubahPada && m.DiinputPada && m.DiubahPada > m.DiinputPada); }

function imporPindai_(ctx, p) {
  var rows = (p.rows || []).slice(0, 500), master = masterData_(), ada = indeksMcuNoIdTgl_(), lihat = {}, karBaru = {};
  var hasil = { tambah: 0, perbarui: 0, lewati: 0, galat: 0, karyawanBaru: 0, noidSementara: 0, masalah: [] };
  var peta = petaSementara_(), nSem = 0;
  rows.forEach(function (x) {
    x = Object.assign({}, x);
    var sem = isiNoIdSementara_(x, peta, function () { nSem++; return 'BARU-(baru ' + nSem + ')'; });
    var o = olahBarisImpor_(x, master);
    if (sem) { hasil.noidSementara++; o.peringatan.push('NoID kosong → diberi NoID sementara ' + (/\(baru/.test(x.NoID) ? '(dibuat saat simpan)' : x.NoID)); }
    var kunci = o.mcu.NoID + '|' + o.mcu.TglMCU, aksi;
    if (Object.keys(o.galat).length) aksi = 'galat';
    else if (lihat[kunci]) { aksi = 'lewati'; o.peringatan.push('Duplikat NoID + tanggal di berkas'); }
    else if (ada[kunci]) aksi = sudahDiubahDiApp_(ada[kunci]) ? 'lewati' : 'perbarui';
    else aksi = 'tambah';
    lihat[kunci] = 1; hasil[aksi]++;
    if (aksi !== 'galat' && !DB.get('Karyawan', o.mcu.NoID) && !karBaru[o.mcu.NoID]) { karBaru[o.mcu.NoID] = 1; hasil.karyawanBaru++; }
    if (aksi === 'galat' || o.peringatan.length || (aksi === 'lewati' && ada[kunci]))
      hasil.masalah.push({ baris: x.baris, NoID: o.mcu.NoID, Nama: o.kar.Nama, aksi: aksi,
        pesan: Object.keys(o.galat).map(function (k) { return o.galat[k]; }).concat(o.peringatan).concat(aksi === 'lewati' && ada[kunci] ? ['Sudah ada & telah diubah di aplikasi — tidak ditimpa'] : []).join('; ') });
  });
  hasil.masalah = hasil.masalah.slice(0, 300);
  return hasil;
}

function imporSimpan_(ctx, p) {
  var rows = (p.rows || []).slice(0, 200), master = masterData_();
  wajib_(rows.length, 'Tidak ada baris untuk disimpan.');
  return kunci_(function () {
    var ada = indeksMcuNoIdTgl_(), lihat = {}, now = sekarangStr_(), r = { tambah: 0, perbarui: 0, lewati: 0, galat: 0, karyawanBaru: 0, followup: 0 };
    var fuAda = {}; DB.all('FollowUp').forEach(function (f) { fuAda[f.IDFU] = 1; });
    var peta = petaSementara_(), lahirBaru = {};
    r.noidSementara = 0;
    rows.forEach(function (x) {
      x = Object.assign({}, x);
      if (isiNoIdSementara_(x, peta, noidSementaraBaru_)) r.noidSementara++;
      var o = olahBarisImpor_(x, master), kunci = o.mcu.NoID + '|' + o.mcu.TglMCU;
      if (Object.keys(o.galat).length) { r.galat++; return; }
      if (lihat[kunci]) { r.lewati++; return; }
      lihat[kunci] = 1;
      /* karyawan: buat bila belum ada; data lama hanya dilengkapi kolom yang masih kosong */
      var k = DB.get('Karyawan', o.kar.NoID);
      if (!k) { o.kar.StatusAktif = 'Aktif'; o.kar.DibuatPada = now; o.kar.DiubahPada = now; DB.insert('Karyawan', [o.kar]); r.karyawanBaru++; }
      else { var patch = {}; Object.keys(o.kar).forEach(function (c) { if ((k[c] === '' || k[c] == null) && o.kar[c]) patch[c] = o.kar[c]; }); if (Object.keys(patch).length) DB.update('Karyawan', o.kar.NoID, patch); if (patch.TglLahir) lahirBaru[o.kar.NoID] = 1; }
      var row = siapkanBaris_(o.mcu, master), lama = ada[kunci], id;
      row.PernahFU = o.pernahFU ? 'Ya' : ''; row.TglPenutupan = o.tutup;
      if (lama) {
        if (sudahDiubahDiApp_(lama)) { r.lewati++; return; }
        id = lama.IDMCU; row.DiubahPada = lama.DiinputPada; DB.update('MCU', id, row); r.perbarui++;
      } else {
        id = nomorBaru_('MCU', o.mcu.TglMCU.slice(0, 4), 4);
        row.IDMCU = id; row.Sumber = 'Impor'; row.Dihapus = ''; row.DiinputOleh = ctx.user.email; row.DiinputPada = now; row.DiubahPada = now;
        DB.insert('MCU', [row]); ada[kunci] = row; r.tambah++;
      }
      o.fu.forEach(function (f) {
        var fid = 'FU-IMP-' + id + '-' + f.Ke, fr = { IDFU: fid, IDMCU: id, Ke: f.Ke, Tanggal: f.Tanggal, Kategori: f.Kategori, Tindakan: f.Tindakan, Hasil: f.Hasil, Petugas: 'Impor Excel', DibuatPada: now };
        if (fuAda[fid]) DB.update('FollowUp', fid, fr); else { DB.insert('FollowUp', [fr]); fuAda[fid] = 1; }
        r.followup++;
      });
    });
    if (Object.keys(lahirBaru).length) hitungUlangTempo_();     // tanggal lahir baru terisi → jadwal MCU lamanya ikut disesuaikan
    catatLog_(ctx, 'impor', 'MCU', 'bagian ' + (p.bagian || 1), r);
    return r;
  });
}


/* ===== Pengaturan.gs ===== */
/* =====================================================================
 * Pengaturan.gs — Pengguna & peran, profil perusahaan & penanda tangan,
 * master data & ambang batas, data kuartal (indikator, lingkungan,
 * program), rahasia (tersamar), dan log audit (F-08).
 * ===================================================================== */

function daftarPengaturan_(R) {
  var ADM = [PERAN.ADMIN];
  R['set.data'] = { roles: ADM, fn: setData_ };
  R['set.pengguna'] = { roles: ADM, tulis: true, fn: setPengguna_ };
  R['set.profil'] = { roles: ADM, tulis: true, fn: setProfil_ };
  R['set.logo'] = { roles: ADM, tulis: true, fn: setLogo_ };
  R['set.master'] = { roles: ADM, tulis: true, fn: setMaster_ };
  R['set.kuartal'] = { roles: ADM, tulis: true, fn: setKuartal_ };
  R['set.rahasia'] = { roles: ADM, tulis: true, fn: setRahasia_ };
  R['log.list'] = { roles: ADM, fn: logList_ };
}

/* Allowlist rahasia yang boleh diubah dari aplikasi (R5). */
var RAHASIA_DASHBOARD = { FONNTE_TOKEN: 'Token WhatsApp Fonnte', ALLOWED_DOMAIN: 'Domain email yang boleh masuk' };

function setData_(ctx, p) {
  var rah = {};
  Object.keys(RAHASIA_DASHBOARD).forEach(function (k) {
    var v = prop_(k);
    rah[k] = { label: RAHASIA_DASHBOARD[k], ada: !!v, tampil: k === 'ALLOWED_DOMAIN' ? (v || DOMAIN_BAWAAN) : samarkan_(v) };
  });
  var periode = p.periode || kuartalDari_(hariIniStr_());
  var ind = DB.get('IndikatorKuartal', periode);
  return {
    pengguna: DB.all('Pengguna').map(function (u) { return salinObj_(u, SKEMA.Pengguna.kolom); }),
    profil: DB.all('ProfilPerusahaan').map(function (r) { return salinObj_(r, ['Kunci', 'Nilai', 'Keterangan']); }),
    master: DB.all('Master').map(function (r) { return salinObj_(r, SKEMA.Master.kolom); }),
    rahasia: rah,
    kuartal: {
      periode: periode,
      indikator: ind ? salinObj_(ind, SKEMA.IndikatorKuartal.kolom) : { Periode: periode },
      lingkungan: FAKTOR_LINGKUNGAN.map(function (f) { var x = DB.get('FaktorRisikoLingkungan', periode + '|' + f) || {}; return { Faktor: f, Ada: x.Ada || '', Keterangan: x.Keterangan || '' }; }),
      program: DB.all('ProgramKesehatan').filter(function (x) { return x.Periode === periode; }).sort(function (a, b) { return +a.Urutan - +b.Urutan; }).map(function (x) { return x.Program; })
    },
    pemicu: ScriptApp.getProjectTriggers().map(function (t) { return t.getHandlerFunction(); }),
    kuotaEmail: MailApp.getRemainingDailyQuota()
  };
}

function setPengguna_(ctx, p) {
  var d = p.data || {}, email = emailNorm_(d.Email), dom = domainIzin_();
  wajib_(/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email), 'Email tidak valid.', { Email: 'Format email tidak valid' });
  wajib_(email.split('@')[1] === dom, 'Email pengguna harus berdomain @' + dom + '.', { Email: 'Harus @' + dom });
  wajib_(teks_(d.Nama), 'Nama wajib diisi.', { Nama: 'Wajib diisi' });
  var peran = d.Peran === PERAN.ADMIN ? PERAN.ADMIN : PERAN.ATASAN;
  return kunci_(function () {
    var ada = DB.get('Pengguna', email);
    if (p.hapus) {
      if (!ada) throw galat_('NOT_FOUND', 'Pengguna tidak ditemukan.');
      if (email === ctx.user.email) throw galat_('VALIDATION', 'Anda tidak dapat menonaktifkan akun sendiri.');
      DB.update('Pengguna', email, { Aktif: 'Tidak' });
      cabutSesi_(email);
      catatLog_(ctx, 'nonaktifkan pengguna', 'Pengguna', email, {});
      return { Email: email, Aktif: 'Tidak' };
    }
    var adminLain = DB.all('Pengguna').filter(function (u) { return u.Peran === PERAN.ADMIN && u.Aktif !== 'Tidak' && u.Email !== email; }).length;
    if (ada && ada.Peran === PERAN.ADMIN && (peran !== PERAN.ADMIN || d.Aktif === 'Tidak') && !adminLain)
      throw galat_('VALIDATION', 'Harus ada minimal satu Admin aktif.');
    var row = { Email: email, Nama: teks_(d.Nama, 120), Peran: peran, DepartemenDipantau: teks_(d.DepartemenDipantau, 500), NoWA: hp08_(d.NoWA),
      Aktif: d.Aktif === 'Tidak' ? 'Tidak' : 'Ya' };
    if (ada) { DB.update('Pengguna', email, row); if (ada.Peran !== row.Peran || row.Aktif === 'Tidak') cabutSesi_(email); }
    else { row.DibuatPada = sekarangStr_(); row.TerakhirMasuk = ''; DB.insert('Pengguna', [row]); }
    catatLog_(ctx, ada ? 'ubah pengguna' : 'tambah pengguna', 'Pengguna', email, { Peran: peran, Dept: row.DepartemenDipantau });
    return row;
  });
}

function setProfil_(ctx, p) {
  var d = p.data || {};
  return kunci_(function () {
    Object.keys(d).forEach(function (k) {
      if (!/^[A-Za-z_]{2,40}$/.test(k) || k === 'LogoFileId') return;
      var v = teks_(d[k], 3000);
      if (k === 'APP_URL') v = v.replace(/\/+$/, '');
      if (DB.get('ProfilPerusahaan', k)) DB.update('ProfilPerusahaan', k, { Nilai: v });
      else DB.insert('ProfilPerusahaan', [{ Kunci: k, Nilai: v, Keterangan: '' }]);
    });
    catatLog_(ctx, 'ubah profil', 'ProfilPerusahaan', '', { kunci: Object.keys(d) });
    return { ok: true };
  });
}

function setLogo_(ctx, p) {
  var b = p.berkas || {};
  wajib_(/^image\/(png|jpeg)$/.test(b.mime || ''), 'Logo harus PNG atau JPG.');
  var bytes = Utilities.base64Decode(String(b.b64 || ''));
  wajib_(bytes.length <= 1024 * 1024, 'Ukuran logo maksimal 1 MB.');
  var f = DriveApp.getFolderById(prop_('ROOT_FOLDER_ID')).createFile(Utilities.newBlob(bytes, b.mime, 'logo-perusahaan.' + (b.mime === 'image/png' ? 'png' : 'jpg')));
  return kunci_(function () {
    if (DB.get('ProfilPerusahaan', 'LogoFileId')) DB.update('ProfilPerusahaan', 'LogoFileId', { Nilai: f.getId() });
    else DB.insert('ProfilPerusahaan', [{ Kunci: 'LogoFileId', Nilai: f.getId(), Keterangan: 'Logo' }]);
    catatLog_(ctx, 'ubah logo', 'ProfilPerusahaan', f.getId(), {});
    return { LogoFileId: f.getId() };
  });
}

/* Simpan satu jenis master sekaligus: daftar (Departemen, Klinik, ...) atau peta (Ambang, Interval, Rentang). */
function setMaster_(ctx, p) {
  var jenis = String(p.jenis || ''), izin = ['Departemen', 'Kategori', 'TipeMCU', 'Klinik', 'KategoriFU', 'Ambang', 'TingkatRisiko', 'Interval', 'JatuhTempo', 'Rentang'];
  wajib_(izin.indexOf(jenis) >= 0, 'Jenis master tidak dikenal.');
  var baris = [];
  if (Array.isArray(p.nilai)) p.nilai.map(function (s) { return teks_(s, 100); }).filter(String).forEach(function (s, i) { baris.push({ Kode: s, Nilai: '', Urutan: i + 1 }); });
  else Object.keys(p.nilai || {}).forEach(function (k, i) {
    var v = jenis === 'Rentang' ? teks_(p.nilai[k], 20) : angka_(p.nilai[k]);
    wajib_(v !== null && v !== '', 'Nilai ' + k + ' tidak valid.');
    baris.push({ Kode: k, Nilai: v, Urutan: i + 1 });
  });
  if (jenis === 'TingkatRisiko') {
    var t = {}; baris.forEach(function (b) { t[b.Kode] = b.Nilai; });
    var bulat = function (v) { return typeof v === 'number' && v % 1 === 0 && v >= 1 && v <= 5; };
    wajib_(baris.length === 2 && bulat(t.Sedang) && bulat(t.Tinggi) && t.Sedang < t.Tinggi, 'Isi angka bulat 1–5, dan batas Tinggi harus lebih besar dari batas Sedang.');
  }
  if (jenis === 'JatuhTempo') {
    var j = {}; baris.forEach(function (b) { j[b.Kode] = b.Nilai; });
    var antara = function (v, a, b) { return typeof v === 'number' && v % 1 === 0 && v >= a && v <= b; };
    wajib_(baris.length === 4 && antara(j.JendelaMCU, 1, 6), 'Jendela MCU: isi angka bulat 1–6 bulan.');
    wajib_(antara(j.Pengingat1, 2, 6) && antara(j.Pengingat2, 1, 5) && j.Pengingat1 > j.Pengingat2, 'Pengingat pertama (2–6 bulan) harus lebih awal dari pengingat kedua (1–5 bulan).');
    wajib_(antara(j.JarakMaks, 12, 18), 'Jarak paling lama antar-MCU: isi angka bulat 12–18 bulan.');
  }
  return kunci_(function () {
    var ada = {}; DB.all('Master').forEach(function (r) { if (r.Jenis === jenis) ada[r.Kode] = r; });
    var dipakai = {};
    baris.forEach(function (b) {
      var id = jenis + '|' + b.Kode; dipakai[id] = 1;
      if (DB.get('Master', id)) DB.update('Master', id, { Jenis: jenis, Nilai: b.Nilai, Urutan: b.Urutan });
      else DB.insert('Master', [{ ID: id, Jenis: jenis, Kode: b.Kode, Nilai: b.Nilai, Urutan: b.Urutan }]);
    });
    Object.keys(ada).forEach(function (kode) { var id = jenis + '|' + kode; if (!dipakai[id]) DB.update('Master', id, { Jenis: 'Arsip-' + jenis }); });
    if (jenis === 'JatuhTempo' || jenis === 'Interval') hitungUlangTempo_();
    catatLog_(ctx, 'ubah master', 'Master', jenis, { jumlah: baris.length });
    return masterData_();
  });
}

function setKuartal_(ctx, p) {
  var per = String(p.periode || '');
  wajib_(/^\d{4}-Q[1-4]$/.test(per), 'Periode kuartal tidak valid.');
  var x = p.indikator || {}, angkaK = ['JamKerjaKumulatif', 'PekerjaKumulatif', 'PekerjaLayak', 'PekerjaSakit', 'HariHilang', 'JumlahSpell', 'KasusPAK'];
  var row = { Periode: per, DiubahPada: sekarangStr_() };
  angkaK.forEach(function (k) { var v = x[k] === '' || x[k] == null ? '' : angka_(x[k]); wajib_(v === '' || (v !== null && v >= 0), k + ' harus angka ≥ 0.', (function () { var o = {}; o[k] = 'Harus angka ≥ 0'; return o; })()); row[k] = v; });
  if (x.KeteranganParameter !== undefined) row.KeteranganParameter = typeof x.KeteranganParameter === 'string' ? x.KeteranganParameter : JSON.stringify(x.KeteranganParameter || {});
  if (x.TempatTanggal !== undefined) row.TempatTanggal = teks_(x.TempatTanggal, 120);
  return kunci_(function () {
    DB.upsert('IndikatorKuartal', row);
    (p.lingkungan || []).forEach(function (l) {
      if (FAKTOR_LINGKUNGAN.indexOf(l.Faktor) < 0) return;
      DB.upsert('FaktorRisikoLingkungan', { ID: per + '|' + l.Faktor, Periode: per, Faktor: l.Faktor, Ada: l.Ada === 'Ada' ? 'Ada' : (l.Ada ? 'Tidak' : ''), Keterangan: teks_(l.Keterangan, 300) });
    });
    if (Array.isArray(p.program)) {
      var prog = p.program.map(function (s) { return teks_(s, 500); }).filter(String);
      DB.all('ProgramKesehatan').forEach(function (r) { if (r.Periode === per) DB.update('ProgramKesehatan', r.ID, { Periode: 'Arsip-' + per }); });
      DB.insert('ProgramKesehatan', prog.map(function (s, i) { return { ID: per + '|' + Utilities.getUuid().slice(0, 8), Periode: per, Urutan: i + 1, Program: s }; }));
    }
    catatLog_(ctx, 'ubah data kuartal', 'IndikatorKuartal', per, row);
    return { periode: per };
  });
}

function setRahasia_(ctx, p) {
  var k = String(p.kunci || '');
  if (!RAHASIA_DASHBOARD[k]) throw galat_('FORBIDDEN', 'Kunci tidak diizinkan.');
  var v = String(p.nilai == null ? '' : p.nilai).trim();
  if (!v) return { kunci: k, berubah: false };
  if (v === '__HAPUS__') delProp_(k);
  else {
    if (k === 'ALLOWED_DOMAIN') { v = v.toLowerCase().replace(/^@/, ''); wajib_(/^[a-z0-9.-]+\.[a-z]{2,}$/.test(v), 'Domain tidak valid.'); }
    setPropSegera_(k, v);
  }
  catatLog_(ctx, 'ubah rahasia', 'ScriptProperties', k, { kunci: k, dihapus: v === '__HAPUS__' });
  kunciDanFlush_();
  return { kunci: k, berubah: true, tampil: v === '__HAPUS__' ? '' : (k === 'ALLOWED_DOMAIN' ? v : samarkan_(v)) };
}

function logList_(ctx, p) {
  var q = String(p.q || '').toLowerCase();
  var rows = DB.all('Log');
  var hasil = [];
  for (var i = rows.length - 1; i >= 0 && hasil.length < (p.batas || 300); i--) {
    var r = rows[i];
    if (!q || (r.Email + ' ' + r.Aksi + ' ' + r.Sheet + ' ' + r.IDData + ' ' + r.Ringkasan).toLowerCase().indexOf(q) >= 0) hasil.push(r);
  }
  return hasil;
}


/* ===== Notifikasi.gs ===== */
/* =====================================================================
 * Notifikasi.gs — Antrean notifikasi email (MailApp) & WhatsApp (Fonnte)
 * Pola gas-notifikasi-wa-crm: transaksi hanya menulis baris antrean,
 * pengiriman dilakukan di eksekusi terpisah (notif.kuras / pemicu 5 menit).
 * Token Fonnte hanya di Script Properties. Tanpa detail medis.
 * ===================================================================== */

function daftarNotif_(R) {
  R['notif.kuras'] = { roles: [PERAN.ADMIN, PERAN.ATASAN], tulis: true, fn: function () { return prosesAntrianNotif({ paksa: true, maks: 20 }); } };
  R['notif.uji'] = { roles: [PERAN.ADMIN], tulis: true, fn: notifUji_ };
  R['notif.antrean'] = { roles: [PERAN.ADMIN], fn: function () { return DB.all('AntrianNotif').slice(-100).reverse().map(function (r) { var o = salinObj_(r, SKEMA.AntrianNotif.kolom); o.Pesan = String(o.Pesan).slice(0, 160); return o; }); } };
}

function emailAktif_() { return String(profilMap_().NotifEmailAktif || 'Ya') === 'Ya'; }
function waAktif_() { return String(profilMap_().NotifWAAktif || 'Tidak') === 'Ya' && !!prop_('FONNTE_TOKEN'); }

/* Tambah baris antrean (dipanggil DI DALAM kunci_ transaksi, ikut flush yang sama). */
function antreNotif_(event, penerima, vars, refId) {
  var ev = NOTIF_EVENTS[event]; if (!ev) return 0;
  var waOn = waAktif_(), emOn = emailAktif_(), rows = [], now = sekarangStr_();
  var dasar = { perusahaan: profilMap_().NamaPerusahaan || 'PT TRIWISNNA' };
  var sudah = {};
  penerima.forEach(function (p) {
    var v = Object.assign({}, dasar, vars || {}, { penerima: p.nama || 'Bapak/Ibu' });
    var em = emailNorm_(p.email), hp = hp62_(p.hp);
    if (emOn && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em) && !sudah['E' + em]) {
      sudah['E' + em] = 1;
      rows.push({ AntrianID: 'ANT-' + Utilities.getUuid().slice(0, 13), Kanal: 'EMAIL', Tujuan: em, NamaPenerima: p.nama || '', Subjek: isiTemplate_(ev.subjek, v),
        Pesan: isiTemplate_(ev.pesan, v).replace(/\*/g, ''), Event: event, RefID: refId || '', Status: 'Antri', Percobaan: 0, Respon: '', DibuatPada: now, DikirimPada: '' });
    }
    if (waOn && /^62\d{8,13}$/.test(hp) && !sudah['W' + hp]) {
      sudah['W' + hp] = 1;
      rows.push({ AntrianID: 'ANT-' + Utilities.getUuid().slice(0, 13), Kanal: 'WA', Tujuan: hp, NamaPenerima: p.nama || '', Subjek: '',
        Pesan: isiTemplate_(ev.pesan, v), Event: event, RefID: refId || '', Status: 'Antri', Percobaan: 0, Respon: '', DibuatPada: now, DikirimPada: '' });
    }
  });
  if (!rows.length) return 0;
  DB.insert('AntrianNotif', rows);
  setProp_('ANTRIAN_ADA', '1');
  _NQ += rows.length;
  return rows.length;
}

/* Status Temporary UNFIT / UNFIT → atasan langsung + Atasan yang memantau departemennya. */
function notifTidakFit_(mcu) {
  var k = DB.get('Karyawan', mcu.NoID); if (!k) return;
  var penerima = [];
  DB.all('Pengguna').forEach(function (u) {
    if (u.Aktif === 'Tidak' || u.Peran !== PERAN.ATASAN) return;
    var user = { peran: PERAN.ATASAN, email: emailNorm_(u.Email), dept: String(u.DepartemenDipantau || '').split(/[,;\n]/).map(function (s) { return s.trim().toLowerCase(); }).filter(String) };
    if (dalamTim_(user, k)) penerima.push({ nama: u.Nama, email: u.Email, hp: u.NoWA });
  });
  if (k.EmailAtasan && !penerima.some(function (p) { return emailNorm_(p.email) === emailNorm_(k.EmailAtasan); })) penerima.push({ nama: 'Atasan', email: k.EmailAtasan });
  antreNotif_('STATUS_TIDAK_FIT', penerima, { nama: k.Nama, noid: k.NoID, departemen: k.Departemen || '-', status: mcu.Status, batas: tglIndo_(tambahHari_(hariIniStr_(), 30)) }, mcu.IDMCU);
}

/* Proses antrean: kirim di LUAR kunci, tulis status di dalam kunci singkat. */
function prosesAntrianNotif(opsi) {
  opsi = opsi || {};
  resetEksekusiBila_();
  if (!opsi.paksa && prop_('ANTRIAN_ADA') !== '1') return { dikirim: 0 };
  var antri = DB.all('AntrianNotif').filter(function (r) { return r.Status === 'Antri' && (+r.Percobaan || 0) < 3; }).slice(0, opsi.maks || 40);
  if (!antri.length) { setPropSegera_('ANTRIAN_ADA', '0'); return { dikirim: 0 }; }
  var hasil = antri.map(function (r) {
    try {
      if (r.Kanal === 'EMAIL') { MailApp.sendEmail({ to: r.Tujuan, subject: r.Subjek, body: r.Pesan, name: APP_NAME }); return { id: r.AntrianID, ok: true, respon: 'email terkirim' }; }
      var res = kirimFonnte_(r.Tujuan, r.Pesan);
      return { id: r.AntrianID, ok: res.ok, respon: res.respon };
    } catch (e) { return { id: r.AntrianID, ok: false, respon: String(e.message).slice(0, 200) }; }
  });
  kunci_(function () {
    hasil.forEach(function (h) {
      var r = DB.get('AntrianNotif', h.id), n = (+r.Percobaan || 0) + 1;
      DB.update('AntrianNotif', h.id, { Status: h.ok ? 'Terkirim' : (n >= 3 ? 'Gagal' : 'Antri'), Percobaan: n, Respon: h.respon, DikirimPada: h.ok ? sekarangStr_() : '' });
    });
  });
  return { dikirim: hasil.filter(function (h) { return h.ok; }).length, gagal: hasil.filter(function (h) { return !h.ok; }).length };
}
function resetEksekusiBila_() { if (typeof _DB === 'undefined' || !_DB) resetEksekusi_(); }

function kirimFonnte_(tujuan, pesan) {
  var token = prop_('FONNTE_TOKEN'); if (!token) return { ok: false, respon: 'Token Fonnte belum diisi' };
  var res = UrlFetchApp.fetch('https://api.fonnte.com/send', { method: 'post', headers: { Authorization: token },
    payload: { target: tujuan, message: pesan, countryCode: '62' }, muteHttpExceptions: true });
  var t = res.getContentText(), j = {}; try { j = JSON.parse(t); } catch (e) { }
  return { ok: res.getResponseCode() === 200 && j.status === true, respon: String(j.reason || j.detail || t).slice(0, 200) };
}

function notifUji_(ctx, p) {
  var kanal = p.kanal === 'WA' ? 'WA' : 'EMAIL', tujuan = String(p.tujuan || '').trim();
  if (kanal === 'EMAIL') {
    wajib_(/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(tujuan), 'Email tujuan tidak valid.');
    MailApp.sendEmail({ to: tujuan, subject: '[MCU Tracker] Uji notifikasi email', body: 'Notifikasi email MCU Tracker berfungsi.', name: APP_NAME });
    return { ok: true, respon: 'Email uji terkirim ke ' + tujuan };
  }
  var hp = hp62_(tujuan); wajib_(/^62\d{8,13}$/.test(hp), 'Nomor WA tidak valid.');
  return kirimFonnte_(hp, 'Uji notifikasi WhatsApp MCU Tracker berhasil.');
}

/* ---------------------------------------------------------------------
 * Pemicu waktu (dipasang oleh setupAppEnvironment)
 * ------------------------------------------------------------------- */
/** Tiap 5 menit: kirim antrean + (opsional) panaskan cache. Sekali setelah pembaruan 1.0.12: hitung ulang jatuh tempo data lama. */
function pemicuLimaMenit() {
  resetEksekusi_();
  if (prop_('TEMPO_DOB') !== '1') { try { hitungUlangJatuhTempo(); } catch (e) { console.error('jatuh tempo: ' + e.message); } resetEksekusi_(); }
  try { prosesAntrianNotif({ maks: 40 }); } catch (e) { console.error('antrean: ' + e.message); }
  if (prop_('KEEP_WARM', 'on') !== 'off') { try { hangatkan_('tick'); } catch (e) { } }
}

/** Harian pukul ±06.00: hitung ulang jatuh tempo & antrekan pengingat MCU; Senin kirim ringkasan mingguan ke Admin HSE. */
function pemicuHarian() {
  resetEksekusi_();
  var hari = new Date();
  if (prop_('KEEP_WARM', 'on') !== 'off') { try { hangatkan_('harian'); } catch (e) { } }
  try { hitungUlangJatuhTempo(); resetEksekusi_(); antrePengingatMcu_(); } catch (e) { console.error('pengingat MCU: ' + e.message); }
  resetEksekusi_();
  if (hari.getDay() !== 1 && !prop_('RINGKASAN_SETIAP_HARI')) return;
  kirimRingkasanMingguan();
  resetEksekusi_();
  prosesAntrianNotif({ paksa: true, maks: 40 });
}

/* Pengingat jadwal MCU: tahap 1 (bawaan 2 bulan) dan tahap 2 (1 bulan) sebelum jatuh tempo, ke karyawan (WA), atasan, dan Admin HSE
 * (email/WA, satu pesan berisi semua nama). Berhenti sendiri setelah MCU baru diinput karena jatuh temponya pindah ke tahun depan.
 * Tiap tahap hanya sekali: kunci NoID|jatuhTempo|tahap dicatat di kolom RefID antrean. Bila mati, tidak ada yang dikirim. */
function pengingatAktif_() { return String(profilMap_().PengingatMCU || 'Tidak') === 'Ya'; }
function antrePengingatMcu_() {
  if (!pengingatAktif_()) return 0;
  return kunci_(function () {
    var a = aturanTempo_(), hari = hariIniStr_(), idx = indeksMcuTerakhir_(), sudah = {}, tim = {}, semua = [], n = 0;
    DB.all('AntrianNotif').forEach(function (r) {
      if (/^PENGINGAT_/.test(r.Event)) String(r.RefID).split(',').forEach(function (k) { sudah[r.Event + k] = 1; });
    });
    semuaKaryawanAktif_().forEach(function (k) {
      var m = idx[String(k.NoID)], t = m && m.TglMCUBerikutnya;
      if (!t || t < hari) return;                                     // sudah lewat → tampil di dashboard & ringkasan Admin HSE
      var tahap = hari >= tambahBulan_(t, -a.p2) ? 2 : hari >= tambahBulan_(t, -a.p1) ? 1 : 0;
      if (!tahap) return;
      var kunci = k.NoID + '|' + t + '|' + tahap, mulai = mulaiMcu_(t, a), bisa = mulai <= hari;
      var arahan = bisa ? 'Anda sudah bisa melaksanakan MCU sekarang.' : 'MCU dapat dilaksanakan mulai ' + tglIndo_(mulai) + '.';
      if (k.NoWA && !sudah['PENGINGAT_KARYAWAN' + kunci]) n += antreNotif_('PENGINGAT_KARYAWAN', [{ nama: k.Nama, hp: k.NoWA }], { tempo: tglIndo_(t), arahan: arahan }, kunci);
      var em = emailNorm_(k.EmailAtasan), it = { kunci: kunci, t: t,
        teks: '• ' + k.Nama + ' (' + k.NoID + '): jatuh tempo ' + tglIndo_(t) + ', ' + (bisa ? 'sudah bisa MCU' : 'bisa MCU mulai ' + tglIndo_(mulai)) };
      if (em && !sudah['PENGINGAT_ATASAN' + kunci]) (tim[em] = tim[em] || []).push(it);
      if (!sudah['PENGINGAT_ADMIN' + kunci]) semua.push(it);
    });
    var kirim = function (event, penerima, x) {
      x.sort(function (p, q) { return p.t < q.t ? -1 : 1; });
      n += antreNotif_(event, penerima, { jumlah: x.length, daftar: x.map(function (i) { return i.teks; }).join('\n') }, x.map(function (i) { return i.kunci; }).join(','));
    };
    Object.keys(tim).forEach(function (em) {
      var u = DB.get('Pengguna', em) || {};
      kirim('PENGINGAT_ATASAN', [{ nama: u.Nama || 'Atasan', email: em, hp: u.NoWA }], tim[em]);
    });
    if (semua.length) kirim('PENGINGAT_ADMIN', DB.all('Pengguna').filter(function (u) { return u.Peran === PERAN.ADMIN && u.Aktif !== 'Tidak'; }).map(function (u) { return { nama: u.Nama, email: u.Email, hp: u.NoWA }; }), semua);
    return n;
  });
}

function kirimRingkasanMingguan() {
  resetEksekusiBila_();
  var adminCtx = { user: { email: 'sistem', peran: PERAN.ADMIN, dept: [] } };
  var d = dashData_(adminCtx, { jenis: 'kuartal', penuh: true });
  var t = d.tindakan, baris = function (jenis, judul) {
    var x = t.filter(function (i) { return jenis.indexOf(i.jenis) >= 0; });
    return '\n' + judul + ' (' + x.length + ')\n' + (x.length ? x.slice(0, 40).map(function (i) { return '• ' + i.Nama + ' (' + i.NoID + ', ' + (i.Departemen || '-') + ') — ' + i.teks; }).join('\n') : '• Tidak ada');
  };
  var app = String(profilMap_().APP_URL || '');
  var isi = 'Ringkasan MCU Tracker per ' + tglIndo_(hariIniStr_()) + '\n' +
    'Karyawan aktif: ' + d.totalAktif + ' · FIT ' + d.status.FIT + ' · FU ' + d.status.FU + ' · Temporary UNFIT ' + d.status.TU + ' · UNFIT ' + d.status.UNFIT + ' · Menunggu ' + d.status.MENUNGGU + '\n' +
    baris(['lewat'], 'MCU sudah lewat jatuh tempo') + '\n' + baris(['tempo'], 'MCU jatuh tempo ' + d.bulanTempo + ' bulan ke depan') + '\n' +
    baris(['menunggu'], 'Menunggu verifikasi dokter') + '\n' + baris(['fu', 'tu'], 'Follow-up tertunda') + '\n\n' + (app ? 'Buka aplikasi: ' + app : '');
  var admin = DB.all('Pengguna').filter(function (u) { return u.Peran === PERAN.ADMIN && u.Aktif !== 'Tidak'; });
  return kunci_(function () {
    return antreNotif_('RINGKASAN_MINGGUAN', admin.map(function (u) { return { nama: u.Nama, email: u.Email }; }), { isi: isi, tanggal: tglIndo_(hariIniStr_()) }, 'mingguan-' + hariIniStr_());
  });
}


/* ===== Sistem.gs ===== */
/* =====================================================================
 * Sistem.gs — setupAppEnvironment (jalankan SEKALI, aman diulang),
 * migrasi skema aditif, template dokumen, pemicu, akses darurat, hangatkan.
 * ===================================================================== */

/** Jalankan sekali dari editor Apps Script. Aman dijalankan ulang (idempoten). */
function setupAppEnvironment() {
  resetEksekusi_();
  Logger.log('🚀 Memulai setup ' + APP_NAME + ' v' + APP_VERSION + '…');

  /* 1. Folder Drive (tidak dibagikan publik) */
  var root = folderProp_('ROOT_FOLDER_ID', null, 'MCU Tracker');
  folderProp_('FOLDER_BUKTI', root, 'Bukti Verifikasi');
  folderProp_('FOLDER_HASIL', root, 'Hasil MCU');
  folderProp_('FOLDER_SURAT_FIT', root, 'Surat Fit');
  folderProp_('FOLDER_LAPORAN', root, 'Laporan Kuartal');
  var folderTpl = folderProp_('FOLDER_TEMPLATE', root, 'Template');

  /* 2. Spreadsheet database */
  var ss = null, sid = prop_('SPREADSHEET_ID');
  if (sid) { try { ss = SpreadsheetApp.openById(sid); } catch (e) { ss = null; } }
  if (!ss) {
    ss = SpreadsheetApp.create('🗃️ Database — MCU Tracker');
    DriveApp.getFileById(ss.getId()).moveTo(root);
    setPropSegera_('SPREADSHEET_ID', ss.getId());
    Logger.log('📄 Spreadsheet dibuat: ' + ss.getUrl());
  } else Logger.log('📄 Spreadsheet dipakai ulang: ' + ss.getUrl());
  _SS = ss;
  ss.setSpreadsheetTimeZone(Session.getScriptTimeZone());
  migrasiSkema_(ss);

  /* 3. Data awal (hanya bila kosong) */
  resetEksekusi_(); _SS = ss; bersihkanCache();
  kunci_(function () {
    if (!DB.all('Master').length) {
      var m = [];
      ['Departemen', 'Kategori', 'TipeMCU', 'Klinik', 'KategoriFU'].forEach(function (j) { MASTER_BAWAAN[j].forEach(function (v, i) { m.push({ ID: j + '|' + v, Jenis: j, Kode: v, Nilai: '', Urutan: i + 1 }); }); });
      ['Ambang', 'Interval', 'Rentang'].forEach(function (j) { Object.keys(MASTER_BAWAAN[j]).forEach(function (k, i) { m.push({ ID: j + '|' + k, Jenis: j, Kode: k, Nilai: MASTER_BAWAAN[j][k], Urutan: i + 1 }); }); });
      DB.insert('Master', m);
    }
    var adaProfil = {}; DB.all('ProfilPerusahaan').forEach(function (r) { adaProfil[r.Kunci] = 1; });
    var profilBaru = PROFIL_BAWAAN.filter(function (r) { return !adaProfil[r[0]]; }).map(function (r) { return { Kunci: r[0], Nilai: r[1], Keterangan: r[2] }; });
    if (profilBaru.length) DB.insert('ProfilPerusahaan', profilBaru);
    if (!DB.all('Pengguna').some(function (u) { return u.Peran === PERAN.ADMIN; })) {
      DB.insert('Pengguna', [{ Email: EMAIL_ADMIN_AWAL, Nama: 'Admin HSE', Peran: PERAN.ADMIN, DepartemenDipantau: '', NoWA: '', Aktif: 'Ya', TerakhirMasuk: '', DibuatPada: sekarangStr_() }]);
      Logger.log('👤 Admin awal: ' + EMAIL_ADMIN_AWAL + ' (ubah/tambah di menu Pengaturan → Pengguna)');
    }
  });

  /* 4. Rahasia (dibangkitkan otomatis, tidak menimpa yang sudah ada) */
  secret_('SESSION_SECRET'); secret_('QR_SECRET');
  if (!prop_('ALLOWED_DOMAIN')) setPropSegera_('ALLOWED_DOMAIN', DOMAIN_BAWAAN);
  if (!prop_('EMERGENCY_PASS_HASH')) {
    var sandi = sandiAcak_(16), salt = Utilities.getUuid();
    props_().setProperties({ EMERGENCY_USER: 'darurat', EMERGENCY_SALT: salt, EMERGENCY_PASS_HASH: hashPass_(sandi, salt) });
    Logger.log('🔐 AKSES DARURAT (catat sekarang — hanya tampil sekali di log ini):');
    Logger.log('   Nama pengguna : darurat');
    Logger.log('   Kata sandi    : ' + sandi);
  }

  /* 5. Template dokumen (master tidak pernah diubah sistem; admin boleh mendesain ulang).
   *    Dibuat SETELAH rahasia, agar galat Google Docs tidak menghalangi sandi darurat tercetak. */
  try {
    if (!fileAda_(prop_('TEMPLATE_SURAT_FIT'))) { setPropSegera_('TEMPLATE_SURAT_FIT', buatTemplateSuratFit_(folderTpl)); Logger.log('📝 Template Surat Fit dibuat.'); }
    if (!fileAda_(prop_('TEMPLATE_KUARTAL'))) { setPropSegera_('TEMPLATE_KUARTAL', buatTemplateKuartal_(folderTpl)); Logger.log('📝 Template Laporan Kuartal dibuat.'); }
  } catch (e) {
    Logger.log('⚠️ Template dokumen belum dibuat (' + e.message + '). Aplikasi tetap bisa dipakai; jalankan setupAppEnvironment lagi nanti.');
  }

  /* 6. Pemicu waktu */
  pasangPemicu();
  bersihkanCache();
  Logger.log('📁 Folder Drive: ' + root.getUrl());
  Logger.log('✅ Setup selesai. Lanjutkan: Deploy → Deployment baru → Aplikasi web.');
}

function folderProp_(kunci, induk, nama) {
  var id = prop_(kunci);
  if (id) { try { var f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; } catch (e) { } }
  var baru = induk ? induk.createFolder(nama) : DriveApp.createFolder(nama);
  setPropSegera_(kunci, baru.getId());
  return baru;
}
function fileAda_(id) { if (!id) return false; try { return !DriveApp.getFileById(id).isTrashed(); } catch (e) { return false; } }

/* Migrasi skema ADITIF: buat tab yang belum ada, tambah kolom yang kurang di ujung kanan. Data lama tidak disentuh. */
function migrasiSkema_(ss) {
  Object.keys(SKEMA).forEach(function (t) {
    var sk = SKEMA[t], sh = ss.getSheetByName(t);
    if (!sh) {
      sh = ss.insertSheet(t);
      sh.getRange(1, 1, 1, sk.kolom.length).setValues([sk.kolom]);
      Logger.log('➕ Tab ' + t + ' dibuat.');
    } else {
      var head = sh.getRange(1, 1, 1, Math.max(1, sh.getLastColumn())).getValues()[0].map(String);
      var kurang = sk.kolom.filter(function (c) { return head.indexOf(c) < 0; });
      if (kurang.length) { sh.getRange(1, head.filter(String).length + 1, 1, kurang.length).setValues([kurang]); Logger.log('➕ ' + t + ': kolom ' + kurang.join(', ')); }
    }
    var head2 = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String);
    (sk.teks || []).forEach(function (c) { var i = head2.indexOf(c); if (i >= 0) sh.getRange(1, i + 1, sh.getMaxRows(), 1).setNumberFormat('@'); });
    sh.getRange(1, 1, 1, head2.length).setFontWeight('bold').setBackground('#E6F4F1');
    sh.setFrozenRows(1);
  });
  var s1 = ss.getSheetByName('Sheet1') || ss.getSheetByName('Lembar1');
  if (s1 && ss.getSheets().length > 1 && s1.getLastRow() === 0) ss.deleteSheet(s1);
}

/** Pasang ulang pemicu: tiap 5 menit (antrean notifikasi) dan harian 06.00 (ringkasan Senin). */
function pasangPemicu() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (['pemicuLimaMenit', 'pemicuHarian', 'pemicuMenit'].indexOf(t.getHandlerFunction()) >= 0) ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('pemicuLimaMenit').timeBased().everyMinutes(5).create();
  ScriptApp.newTrigger('pemicuHarian').timeBased().everyDays(1).atHour(6).create();
  Logger.log('⏰ Pemicu terpasang: pemicuLimaMenit (5 menit), pemicuHarian (06.00).');
}

/** Membuat sandi darurat baru (sandi lama tidak berlaku). */
function resetAksesDarurat() {
  var p = sandiAcak_(16), salt = Utilities.getUuid();
  props_().setProperties({ EMERGENCY_USER: 'darurat', EMERGENCY_SALT: salt, EMERGENCY_PASS_HASH: hashPass_(p, salt) });
  delProp_('DARURAT_KUNCI_SAMPAI');
  cabutSesi_('darurat');
  Logger.log('🔐 Akses darurat baru → nama pengguna: darurat · kata sandi: ' + p);
}

/** Tambah admin dari editor bila terkunci di luar aplikasi. Ubah email di bawah lalu Jalankan. */
function tambahAdminDariEditor() {
  var email = EMAIL_ADMIN_AWAL;
  resetEksekusi_();
  kunci_(function () { DB.upsert('Pengguna', { Email: email, Nama: 'Admin HSE', Peran: PERAN.ADMIN, Aktif: 'Ya' }); });
  Logger.log('✅ ' + email + ' aktif sebagai Admin.');
}

function hangatkan_(lingkup) {
  var c = CacheService.getScriptCache(), flag = 'warm_' + lingkup;
  if (c.get(flag)) return 'lewati';
  c.put(flag, '1', lingkup === 'tick' ? 240 : 60);
  if (!prop_('SPREADSHEET_ID')) return 'belum-setup';
  ['Pengguna', 'Master', 'ProfilPerusahaan', 'Karyawan', 'MCU', 'FollowUp'].forEach(function (t) { muatTabel_(t); });
  return 'ok';
}

/* ---------------------------------------------------------------------
 * Template Google Docs (dibuat sekali; admin boleh mengubah desainnya
 * asalkan placeholder {{...}} tetap ada)
 * ------------------------------------------------------------------- */
function gayaDok_(body) {
  body.setMarginTop(42).setMarginBottom(42).setMarginLeft(56).setMarginRight(56);
  var g = {}; g[DocumentApp.Attribute.FONT_FAMILY] = 'Arial'; g[DocumentApp.Attribute.FONT_SIZE] = 10.5; body.setAttributes(g);
}
function tabelPolos_(t) { t.setBorderWidth(0); return t; }
/* Paragraph.setText() di Apps Script tidak mengembalikan paragraf (void), jadi tidak boleh dirangkai. */
function teksPar_(par, s) { par.setText(s); return par; }

function buatTemplateSuratFit_(folder) {
  var doc = DocumentApp.create('Template — Surat Keterangan Fit to Work'), body = doc.getBody();
  gayaDok_(body);
  var kop = tabelPolos_(body.appendTable([['', '']]));
  teksPar_(kop.getCell(0, 0).setWidth(80).getChild(0).asParagraph(), '{{LOGO}}');
  var kanan = kop.getCell(0, 1);
  teksPar_(kanan.getChild(0).asParagraph(), '{{NAMA_PERUSAHAAN}}').editAsText().setBold(true).setFontSize(15).setForegroundColor('#00685B');
  kanan.appendParagraph('{{ALAMAT}}').editAsText().setFontSize(9).setForegroundColor('#6B7280').setBold(false);
  body.appendHorizontalRule();
  var j = body.appendParagraph('SURAT KETERANGAN FIT TO WORK'); j.setAlignment(DocumentApp.HorizontalAlignment.CENTER).editAsText().setBold(true).setFontSize(14);
  body.appendParagraph('Nomor: {{NOMOR}}').setAlignment(DocumentApp.HorizontalAlignment.CENTER).editAsText().setBold(false).setFontSize(10);
  body.appendParagraph('');
  body.appendParagraph('Yang bertanda tangan di bawah ini menerangkan bahwa:');
  var data = [['Nama', ': {{NAMA}}'], ['No. ID', ': {{NOID}}'], ['Jabatan', ': {{JABATAN}}'], ['Departemen', ': {{DEPARTEMEN}}'],
    ['Tanggal lahir', ': {{TGL_LAHIR}}'], ['Tanggal MCU', ': {{TGL_MCU}}'], ['Tempat MCU', ': {{TEMPAT_MCU}}'], ['Kategori MCU', ': {{KATEGORI}}']];
  var t = tabelPolos_(body.appendTable(data));
  for (var i = 0; i < t.getNumRows(); i++) t.getCell(i, 0).setWidth(120);
  body.appendParagraph('Berdasarkan hasil Medical Check Up dan verifikasi dokter perusahaan, karyawan tersebut dinyatakan:');
  var st = body.appendParagraph('{{STATUS}} — LAIK BEKERJA'); st.setAlignment(DocumentApp.HorizontalAlignment.CENTER).editAsText().setBold(true).setFontSize(16).setForegroundColor('#16A34A');
  body.appendParagraph('Surat keterangan ini berlaku sampai dengan {{BERLAKU_SAMPAI}} atau sampai hasil Medical Check Up berikutnya, mana yang lebih dahulu.').editAsText().setBold(false).setFontSize(10.5).setForegroundColor('#1F2937');
  body.appendParagraph('');
  var ttd = tabelPolos_(body.appendTable([['', '']]));
  var qr = ttd.getCell(0, 0); teksPar_(qr.getChild(0).asParagraph(), '{{QR}}');
  qr.appendParagraph('Pindai untuk cek keaslian').editAsText().setFontSize(8).setForegroundColor('#6B7280');
  qr.appendParagraph('Kode: {{KODE_VERIFIKASI}}').editAsText().setFontSize(8).setForegroundColor('#6B7280');
  var tt = ttd.getCell(0, 1);
  teksPar_(tt.getChild(0).asParagraph(), '{{KOTA}}, {{TANGGAL}}').setAlignment(DocumentApp.HorizontalAlignment.CENTER);
  tt.appendParagraph('{{PENANDATANGAN_JABATAN}}').setAlignment(DocumentApp.HorizontalAlignment.CENTER);
  tt.appendParagraph('\n\n');
  tt.appendParagraph('{{PENANDATANGAN_NAMA}}').setAlignment(DocumentApp.HorizontalAlignment.CENTER).editAsText().setBold(true).setUnderline(true);
  doc.saveAndClose();
  DriveApp.getFileById(doc.getId()).moveTo(folder);
  return doc.getId();
}

function buatTemplateKuartal_(folder) {
  var doc = DocumentApp.create('Template — Laporan Pengelolaan Kesehatan Kerja'), body = doc.getBody();
  gayaDok_(body);
  var kop = tabelPolos_(body.appendTable([['', '']]));
  teksPar_(kop.getCell(0, 0).setWidth(70).getChild(0).asParagraph(), '{{LOGO}}');
  teksPar_(kop.getCell(0, 1).getChild(0).asParagraph(), 'Laporan Pengelolaan Kesehatan Kerja').editAsText().setBold(true).setFontSize(15).setForegroundColor('#00685B');
  kop.getCell(0, 1).appendParagraph('{{PERIODE_LABEL}}').editAsText().setBold(false).setFontSize(10).setForegroundColor('#1F2937');
  kop.getCell(0, 1).appendParagraph('Kode dokumen: {{KODE_DOKUMEN}}').editAsText().setFontSize(8.5).setForegroundColor('#6B7280');
  body.appendHorizontalRule();
  var id = tabelPolos_(body.appendTable([['Nama Perusahaan', ': {{NAMA_PERUSAHAAN}}'], ['Nama PJO', ': {{NAMA_PJO}}'], ['No. Izin', ': {{NO_IZIN}}'],
    ['Jenis Usaha', ': {{JENIS_USAHA}}'], ['Sub Bidang Usaha', ': {{SUB_BIDANG}}'], ['Jumlah Karyawan', ': {{JUMLAH_KARYAWAN}} orang']]));
  for (var i = 0; i < id.getNumRows(); i++) id.getCell(i, 0).setWidth(130);
  var h = function (s) { var p = body.appendParagraph(s); p.setHeading(DocumentApp.ParagraphHeading.HEADING3); p.editAsText().setForegroundColor('#00685B').setFontSize(12).setBold(true); return p; };
  var teks = function (s) { var p = body.appendParagraph(s); p.setHeading(DocumentApp.ParagraphHeading.NORMAL); p.editAsText().setForegroundColor('#1F2937').setFontSize(10.5).setBold(false); return p; };
  h('1. Sekilas Aktivitas Perusahaan'); teks('{{AKTIVITAS}}');
  h('2. Faktor Risiko Lingkungan Kerja'); teks('{{TABEL_LINGKUNGAN}}');
  h('3. Data Faktor Risiko Kesehatan Karyawan'); teks('Jumlah karyawan yang menjalani MCU pada periode ini: {{JUMLAH_MCU}} orang.');
  teks('{{TABEL_SEBARAN}}'); teks(''); teks('{{TABEL_ABNORMAL}}');
  h('4. Analisis Hasil MCU'); teks('{{TABEL_PARAMETER}}');
  h('5. Grafik Faktor Risiko Kesehatan'); teks('{{GRAFIK_ABNORMAL}}'); teks('{{GRAFIK_SEBARAN}}');
  h('6. Data Lagging Indicator – Health Index'); teks('{{TABEL_INDIKATOR}}');
  h('7. Rencana Program Kesehatan'); teks('{{TABEL_PROGRAM}}');
  teks(''); teks('{{TEMPAT_TANGGAL}}').setAlignment(DocumentApp.HorizontalAlignment.RIGHT);
  teks('{{TABEL_TTD}}');
  teks('');
  var v = tabelPolos_(body.appendTable([['', '']]));
  teksPar_(v.getCell(0, 0).setWidth(80).getChild(0).asParagraph(), '{{QR}}');
  teksPar_(v.getCell(0, 1).getChild(0).asParagraph(), 'Dokumen diterbitkan oleh MCU Tracker. Cek keaslian: {{URL_VERIFIKASI}}').editAsText().setFontSize(8).setForegroundColor('#6B7280');
  doc.saveAndClose();
  DriveApp.getFileById(doc.getId()).moveTo(folder);
  return doc.getId();
}


/* ===== Ocr.gs ===== */
/* =====================================================================
 * Ocr.gs — Baca hasil MCU dari file scan (PDF/JPG/PNG) dengan OCR Google Drive,
 * lalu ambil angka & hasil pemeriksaan untuk MENGISI formulir Input MCU.
 * Tidak menyimpan apa pun ke database: Admin tetap memeriksa lalu klik Simpan.
 * File sementara (Google Docs hasil OCR) langsung dihapus. Data tidak keluar dari akun Google ini.
 * Butuh layanan lanjutan "Drive API" (v3) — sudah dideklarasikan di appsscript.json.
 * ===================================================================== */

function daftarOcr_(R) {
  R['ocr.baca'] = { roles: [PERAN.ADMIN], tulis: true, fn: ocrBaca_ };   // tulis: tidak digabung batch & tidak diulang otomatis
}

function ocrBaca_(ctx, p) {
  var b = p.berkas || {}, mime = String(b.mime || '');
  wajib_(/^(application\/pdf|image\/(jpeg|png))$/.test(mime), 'File harus PDF, JPG, atau PNG.', { Scan: 'Format harus PDF/JPG/PNG' });
  var bytes = Utilities.base64Decode(String(b.b64 || ''));
  wajib_(bytes.length && bytes.length <= MAKS_UNGGAH_BYTE, 'Ukuran file maksimal 5 MB.', { Scan: 'Maksimal 5 MB' });
  var teks = ocrTeks_(Utilities.newBlob(bytes, mime, 'ocr-mcu'));
  var hasil = uraiHasilMcu_(teks);
  hasil.karyawan = cocokKaryawanOcr_(hasil.identitas, DB.all('Karyawan'));
  hasil.mcuSama = mcuTerdekatOcr_(hasil.karyawan.cocok, hasil.nilai.TglMCU, mcuAktif_());
  hasil.teks = teks.slice(0, 15000);
  catatLog_(ctx, 'baca scan', 'MCU', '', { nilai: Object.keys(hasil.nilai).length });   // tanpa isi medis
  return hasil;
}

/* OCR: unggah sebagai Google Docs (Drive mengenali teks), baca teksnya, lalu hapus file sementara. */
function ocrTeks_(blob) {
  if (typeof Drive === 'undefined' || !Drive.Files) throw galat_('SERVER', 'Layanan Drive API belum aktif. Di Apps Script: Layanan (+) → Drive API → Tambahkan, lalu deploy versi baru.');
  var id = null;
  try {
    var f = Drive.Files.create({ name: 'ocr-sementara-' + Date.now(), mimeType: 'application/vnd.google-apps.document' }, blob, { ocrLanguage: 'id', fields: 'id' });
    id = f.id;
    return DocumentApp.openById(id).getBody().getText() || '';
  } catch (e) {
    if (e.code) throw e;
    throw galat_('SERVER', 'OCR gagal: ' + e.message + '. Coba foto yang lebih jelas atau PDF asli dari klinik.');
  } finally {
    if (id) { try { Drive.Files.remove(id); } catch (e2) { try { DriveApp.getFileById(id).setTrashed(true); } catch (e3) { } } }
  }
}

/* ---------------------------------------------------------------------
 * Pengurai teks hasil MCU (murni — diuji di Node). Mengembalikan
 * { nilai: {BMI, GulaDarah, Sistolik, Diastolik, LDL, TotalKolesterol, Visus, Merokok, Audiometri, …, TglMCU, TempatMCU},
 *   sumber: { kolom: 'baris teks asal' } }
 * Hanya nilai yang yakin terbaca yang diisi; sisanya dibiarkan kosong.
 * ------------------------------------------------------------------- */
var BULAN_OCR_ = { jan: 1, januari: 1, january: 1, feb: 2, februari: 2, february: 2, mar: 3, maret: 3, march: 3, apr: 4, april: 4, mei: 5, may: 5, jun: 6, juni: 6, june: 6,
  jul: 7, juli: 7, july: 7, agu: 8, agt: 8, ags: 8, agustus: 8, aug: 8, august: 8, sep: 9, sept: 9, september: 9, okt: 10, oktober: 10, oct: 10, october: 10,
  nov: 11, november: 11, des: 12, desember: 12, dec: 12, december: 12 };

function uraiHasilMcu_(teks) {
  /* ejaan yang berbeda antar klinik disamakan dulu; judul berkode lab ("LK11.3 Colesterol Total") dibuang karena mengulang nama di baris bawahnya */
  var baris = String(teks || '').replace(/\r/g, '').replace(/«/g, '<').replace(/»/g, '>').replace(/\bcolesterol/gi, 'Cholesterol').replace(/\bgl[ou][kc]osa\b/gi, 'Glukosa')
    .split('\n').map(function (s) { return s.replace(/\s+/g, ' ').trim(); }).filter(function (s) { return s && !/^L[A-Z][\dO]{2}[.,]\d\b/.test(s); });
  var nilai = {}, sumber = {};
  var angka = function (s) { var m = String(s).match(/(\d{1,3}(?:[.,]\d{1,2})?)/); return m ? +m[1].replace(',', '.') : null; };
  var prio = {};
  var grupMcu = '', m0;
  var isi = function (k, v, asal, pr) { pr = pr || 1; if (v === null || v === undefined || v === '' || (nilai[k] !== undefined && prio[k] >= pr)) return; nilai[k] = v; sumber[k] = asal; prio[k] = pr; };
  /* buang rentang rujukan agar "(<200)", "(76-110)", "70 - 140" tidak terbaca sebagai hasil */
  var tanpaRujukan = function (s) { return String(s).replace(/^\s*\d{1,3}\.(?=\s+\D|\s*$)/, ' ').replace(/\([^)]*\)/g, ' ').replace(/[<>≤≥]\s*=?\s*\d+(?:[.,]\d+)?/g, ' ').replace(/\b\d+(?:[.,]\d+)?\s*[-–]\s*\d+(?:[.,]\d+)?\b/g, ' '); };
  /* teks sesudah label pada baris itu, atau baris berikutnya bila kosong (tabel hasil OCR sering pecah per baris) */
  /* teks: true → isi teks apa pun pada baris yang sama dipakai (mis. "Spirometri : Restriksi ringan") */
  var sisaBaris = function (i, re) { var m = new RegExp(re.source, 'i').exec(baris[i]); return (m ? baris[i].slice(m.index + m[0].length) : baris[i]).replace(/^[\s:=\-–.|}\]]+/, '').trim(); };
  var sesudah = function (i, re, teks) { var s = sisaBaris(i, re); return (teks ? /[a-z0-9+]/i.test(s) : /\d|normal|abnormal|negatif|positif|ya|tidak/i.test(s)) ? s : (baris[i + 1] || ''); };
  /* baris kepala tabel (banyak kolom): nilai di baris bawahnya belum tentu milik label ini */
  var kepalaTabel = function (i) { return (baris[i].match(/[|}\]]/g) || []).length >= 3 || baris[i].split(' ').length > 8; };
  /* angka hasil: utamakan yang sebaris dengan label (prioritas 2), cadangan baris berikutnya (prioritas 1) */
  var isiAngka = function (k, i, re, a, b, asal) {
    var v = dalamRentang(angka(tanpaRujukan(sisaBaris(i, re))), a, b);
    if (v !== null) return isi(k, v, asal, 2);
    if (kepalaTabel(i)) return;
    /* beberapa nama pemeriksaan berurutan tanpa angka = tabel dipecah per kolom: angka di bawahnya milik nama yang pertama, bukan yang ini */
    var atas = String(baris[i - 1] || '').replace(/\([^)]*\)/g, ' ');
    if (!/\d/.test(atas) && /cholest|kolest|\b[hl]dl\b|gluko|gluco|gula|asam urat|uric|trigli|\bure(a|um)\b|creatin|kreatin|sgot|sgpt|gamma|bilirubin|protein|\balp\b/i.test(atas)) return;
    isi(k, dalamRentang(angka(tanpaRujukan(baris[i + 1] || '')), a, b), asal + ' → ' + (baris[i + 1] || ''), 1);
  };
  var dalamRentang = function (v, a, b) { return v !== null && v >= a && v <= b ? v : null; };

  baris.forEach(function (b, i) {
    var t = b.toLowerCase(), s;
    /* Tekanan darah 120/80 */
    if (/(tekanan darah|tensi|\btd\b|blood pressure|\bbp\b)/.test(t)) {
      s = sesudah(i, /(tekanan darah|tensi|\btd\b|blood pressure|\bbp\b)/i);
      var td = s.match(/(\d{2,3})\s*\/\s*(\d{2,3})/);
      if (td) { isi('Sistolik', dalamRentang(+td[1], 60, 250), b); isi('Diastolik', dalamRentang(+td[2], 30, 150), b); }
    }
    if (/(\bbmi\b|\bimt\b|indeks massa tubuh|body mass index)/.test(t)) isiAngka('BMI', i, /(\bbmi\b|\bimt\b|indeks massa tubuh|body mass index)/i, 10, 60, b);
    if (/(gula darah|glukosa|glucose|\bgds\b|\bgdp\b|\bgdsewaktu\b|\bgd puasa\b|\bgd2pp\b)/.test(t) && !/2\s*jam|2pp|hba1c/.test(t))
      isiAngka('GulaDarah', i, /(gula darah( sewaktu| puasa)?|glukosa( darah)?( sewaktu| puasa)?|glucose( fasting| puasa| sewaktu)?|\bgds\b|\bgdp\b)/i, 30, 600, b);
    if (/\bldl\b/.test(t)) isiAngka('LDL', i, /\bldl\b( ?-? ?(kolesterol|cholesterol|direk|direct|c))?/i, 20, 400, b);
    if (/(kolesterol total|total kolesterol|cholesterol total|total cholesterol|^kolesterol\b|^cholesterol\b)/.test(t) && !/\b(ldl|hdl)\b/.test(t))
      isiAngka('TotalKolesterol', i, /(kolesterol total|total kolesterol|cholesterol total|total cholesterol|kolesterol|cholesterol)/i, 50, 600, b);
    if (/(visus|ketajaman penglihatan|visual acuity)/.test(t)) {
      var vs = sesudah(i, /(visus|ketajaman penglihatan|visual acuity)/i).replace(/\|/g, ' ').match(/(v?o[ds]\s*)?\d{1,2}\s*\/\s*\d{1,3}(?:[.,]\d)?(\s*v?o[ds]\b)?(\s*[,;\/]?\s*(v?o[ds]\s*)?\d{1,2}\s*\/\s*\d{1,3}(?:[.,]\d)?(\s*v?o[ds]\b)?)?/i);
      if (vs) isi('Visus', visusRapi_(vs[0].replace(/\s+/g, ' ').trim(), baris, i), b);
    }
    if (/cigarettes?\s*\(\s*per\s*day\s*\)\s*[1-9]/.test(t)) isi('Merokok', 'Ya', b);
    if (/(merokok|perokok|smok)/.test(t)) {
      s = sesudah(i, /(riwayat )?(merokok|perokok|smoking|smoker|smoke)/i).toLowerCase();
      if (/(non[- ]?smok|tidak merokok|bukan perokok|never smok|\bnever\b|ex[- ]?smoker|mantan perokok)/.test(t)) isi('Merokok', 'Tidak', b);
      else if (/^(ya|yes|aktif|\+)\b/.test(s) || /\bsmoker\b|perokok aktif|\bmerokok\s*:?\s*(ya|aktif)\b/.test(t)) isi('Merokok', 'Ya', b);
      else if (/^(tidak|no|tdk|bukan|-)(\s|$)/.test(s)) isi('Merokok', 'Tidak', b);
    }
    /* Pemeriksaan penunjang: Normal / Abnormal */
    [['Audiometri', /(audiometri|audiometry|audiogram)/], ['Spirometri', /(spirometri|spirometry)/], ['XRay', /(rontgen|ro?ntgen|x\s*-?\s*ray|thorax|toraks)/],
      ['LabUrin', /(urin(alisa|alysis|e)?\b(?! ?drug)|urinalisis)/], ['LabDarah', /(darah rutin|darah lengkap|hematologi|ha?ematology|complete blood|\bcbc\b)/]].forEach(function (p) {
      if (!p[1].test(t)) return;
      var sisa = sisaBaris(i, p[1]), h = hasilPenunjang_(p[0], sisa, b), asal = b;
      /* baris yang sudah punya isi sendiri ("Hematologi : LED 25") tidak meminjam hasil dari baris di bawahnya */
      var polos = !/[a-z0-9]{3}/i.test(sisa.replace(RE_LABEL_PENUNJANG_G_, ' '));
      /* judul berjajar yang dipecah OCR: "Spirometry ⏎ Audiometry ⏎ hasil 1 ⏎ hasil 2" → judul kedua memakai hasil kedua */
      var lompat = i > 0 && polos && RE_JUDUL_PENUNJANG_.test(baris[i]) && RE_JUDUL_PENUNJANG_.test(baris[i - 1]) ? 1 : 0;
      for (var j = 1; h === null && polos && !kepalaTabel(i) && j <= 3 + lompat && baris[i + j]; j++) {
        var bj = baris[i + j];
        if (/\d|mg\/|u\/l|%/i.test(bj)) continue;
        if (/:\s*[a-z]/i.test(bj) && new RegExp(RE_LABEL_PENUNJANG_G_.source, 'i').test(bj)) break;
        h = hasilPenunjang_(p[0], bj, b); asal = b + ' → ' + bj;
        if (h !== null && lompat) { lompat = 0; h = null; }
      }
      isi(p[0], h, asal);
    });
    if (/(mantoux|tuberkulin|tuberculin)/.test(t)) { s = kepalaTabel(i) ? '' : sesudah(i, /(mantoux( test)?|tuberkulin|tuberculin)/i).toLowerCase(); if (/negatif|negative/.test(s)) isi('MantouxTest', 'Negatif', b); else if (/positif|positive/.test(s)) isi('MantouxTest', 'Positif', b); }
    if (/(logam berat|timbal|\bpb\b|kromium|\bcr\b|heavy metal)/.test(t)) { s = sesudah(i, /(logam berat|heavy metal)/i).toLowerCase(); if (/abnormal|tinggi|meningkat/.test(s)) isi('LogamBerat', 'Abnormal', b); else if (/normal|batas/.test(s)) isi('LogamBerat', 'Dalam Batas Normal', b); }
    /* Kelompok/paket MCU (mis. "MCU GROUP : B") */
    if (grupMcu === '' && !/blood|darah|hearing|blindness/i.test(b) && !/blood$/i.test(baris[i - 1] || '') && (m0 = b.match(/\b(?:GROUP|Group|group)\s*:?\s*([A-D])\b(?!\s*[(+\-])/))) grupMcu = m0[1];
    if (grupMcu === '' && (m0 = b.match(/(?:mcu\s*group|kelompok\s*mcu|paket\s*mcu|tipe\s*mcu)\s*:?\s*([a-z])\b/i))) grupMcu = m0[1].toUpperCase();
    /* Tanggal pemeriksaan */
    if (!/lahir|birth|\bdob\b|employment|hired|mulai bekerja|\bcal\.? ?date/.test(t) && /(tanggal|tgl|date)\s*(pemeriksaan|periksa|mcu|of exam|examination|kunjungan)?/.test(t) && nilai.TglMCU === undefined) { var tg = tglOcr_(b) || tglOcr_(baris[i + 1] || ''); if (tg) isi('TglMCU', tg, b); }
  });

  /* Tabel lab yang dipecah per kolom oleh OCR (label dulu, nilainya beberapa baris kemudian):
   * setiap label lab masuk antrean; setiap "nilai satuan" (mis. "95 mg/dl", "- U/L") mengambil label terdepan.
   * Nilai dari cara ini paling dipercaya (prioritas 3) karena terikat pada nama pemeriksaannya. */
  var RE_LAB = /(random glucose|glucose fasting|gula darah puasa|gula darah sewaktu|glukosa puasa|glukosa sewaktu|\bglucose\b|\bglukosa\b|total cholesterol|cholesterol total|kolesterol total|total kolesterol|\bhdl\b(?: ?-? ?(?:cholesterol|kolesterol))?|\bldl\b(?: ?-? ?(?:cholesterol|kolesterol))?|uric ?acid|asam urat|trigli[sc]eri[dt]e?a?|\burea\b|\bureum\b|creatinine?|kreatinin|\bsgot\b|\bsgpt\b|gamma ?-?gt)|(?:(-|\d{1,4}(?:[.,]\d{1,2})?)\s*)?(mg\/d[li]|u\/l|mmol\/l)/gi;
  var KOLOM_LAB = function (lbl) {
    lbl = lbl.toLowerCase();
    if (/fasting|puasa/.test(lbl)) return ['GulaDarah', 3.2];
    if (/glucose|glukosa|gula/.test(lbl)) return ['GulaDarah', 3];
    if (/^ldl/.test(lbl)) return ['LDL', 3];
    if (/total|^kolesterol total|^cholesterol total/.test(lbl)) return ['TotalKolesterol', 3];
    return null;                                   /* label lain tetap mengisi antrean agar urutan tidak bergeser */
  };
  var antre = [], labTerakhir = -99, sepi = 0;   /* sepi: baris berturut-turut tanpa label & tanpa nilai */
  baris.forEach(function (b, i) {
    if (/urine drug|narkoba/i.test(b)) { antre = []; return; }
    b = b.replace(/\([^)]*\)/g, ' ').replace(/[<>≤≥]\s*=?\s*\d+(?:[.,]\d+)?\s*(?:mg\/d[li]|u\/l|mmol\/l)?/gi, ' ');   // rentang rujukan bersatuan "( < 150mg/dl )" bukan hasil
    var m, re = new RegExp(RE_LAB.source, 'gi'), ada = false, sebaris = 0;   /* sebaris: label di baris ini yang belum mendapat nilai */
    while ((m = re.exec(b))) {
      ada = true;
      if (m[1]) { if (i - labTerakhir > 12 || sepi >= 3) antre = []; labTerakhir = i; sepi = 0; antre.push({ lbl: m[1], baris: b }); sebaris++; continue; }
      if (sebaris === 1) antre = antre.slice(-1);   /* "LDL 85 mg/dL" satu baris: pasti pasangannya; sisa antrean lama (satuannya gagal terbaca) dibuang */
      sebaris = 0;
      var lab = antre.shift(); if (!lab) continue;
      var k = KOLOM_LAB(lab.lbl); if (!k || !m[2] || m[2] === '-') continue;
      var v = +m[2].replace(',', '.'), rg = { GulaDarah: [30, 600], LDL: [20, 400], TotalKolesterol: [50, 600] }[k[0]];
      if (v >= rg[0] && v <= rg[1]) isi(k[0], v, lab.baris.trim() + ' → ' + b, k[1]);
    }
    sepi = ada ? 0 : sepi + 1;
  });

  var gol = golDarahOcr_(baris); if (gol) isi('GolDarah', gol.nilai, gol.asal);

  /* Rontgen: kesan kelainan paru/jantung mengalahkan "Normal" dari kolom sebelahnya */
  baris.forEach(function (b) { if (RE_PARU_.test(tanpaSangkalan_(b))) isi('XRay', 'Abnormal', b, 3); });

  /* Ringkasan "Laboratory : Dalam Batas Normal" berlaku untuk lab darah & urin, kecuali ada hasil yang ditandai HIGH/LOW */
  var perhatian = tandaLab_(baris);
  baris.forEach(function (b, i) {
    if (!perhatian.length && /^\W*(laboratory|laboratorium)\W*$/i.test(b) && baris[i + 1] && hasilNormal_(baris[i + 1]) === 'Normal' && !new RegExp(RE_LABEL_PENUNJANG_G_.source, 'i').test(baris[i + 1])) { isi('LabDarah', 'Normal', b + ' → ' + baris[i + 1]); isi('LabUrin', 'Normal', b + ' → ' + baris[i + 1]); }
    if (perhatian.length && /h[ae]*matologi\w*\s*:\s*\S.*\d/i.test(b) && hasilNormal_(b) !== 'Normal') isi('LabDarah', 'Abnormal', b);
  });

  fisikOcr_(baris, isi);
  if (nilai.Visus === undefined) { var vj = visusJauh_(baris); if (vj) isi('Visus', vj.nilai, vj.asal); }

  /* Keterangan rujukan: temuan ECG (tidak punya kolom sendiri), hasil treadmill, dan anjuran konsul dokter */
  var ket = [], asalKet = '', semuaKet = baris.join('\n');
  var RE_ECG = /(right bundle branch block|left bundle branch block|incomplete (?:right|left) bundle branch block|\b[rl]bbb\b|sinus (?:tachycardia|bradycardia|arrhythmia|aritmia)|atrial fibrillation|\bav block\b|st (?:depression|elevation)|t (?:wave )?inversion|left ventricular hypertrophy|\blvh\b|(?:left|right) axis deviation|old (?:myocardial )?infarct|iskemi[ak]?|ischemi[ac]?)/i;
  for (var e = 0; e < baris.length && !ket.length; e++) {
    if (/negati[fv]e?|tidak ada|no evidence|\brespon/i.test(baris[e])) continue;                     // "Respon Iskemik : Negatif" bukan temuan
    var mEcg = RE_ECG.exec(baris[e]), sumbu = mEcg ? null : /(?:ekg|ecg|elektrokardio\w*|electrocardio\w*|sinus)\b.*\b([LR])AD\b/i.exec(baris[e]);
    if (!mEcg && !sumbu) continue;
    var k0 = 'ECG: ' + (sumbu ? (sumbu[1].toUpperCase() === 'L' ? 'Left' : 'Right') + ' Axis Deviation' : mEcg[1].replace(/\b\w/g, function (c) { return c.toUpperCase(); }));
    if (/(?:follow ?-?up|konsul|rujuk|refer)[^\n]*(?:cardiolog|kardiolog|jantung|sp\.?\s*jp)/i.test(semuaKet)) k0 += ' → follow up ke dokter jantung (Sp.JP)';
    ket.push(k0); asalKet = baris[e];
  }
  var mTm = /treadmill?\b[^\n]{0,20}respon\w*\s*isk[ae]mi\w*\s*:?\s*(negatif|positif)/i.exec(semuaKet);
  if (mTm) { ket.push('Treadmill: respon iskemik ' + mTm[1].toLowerCase()); asalKet = asalKet || mTm[0]; }
  baris.forEach(function (b) {
    var mk = /\b((?:konsul\w*|rujuk)\s+(?:ke\s+)?(?:dr|dokter|sp|spesialis|poli)\b.*)$/i.exec(b); if (!mk) return;
    var kk = mk[1].replace(/[\s.|]+$/, '').slice(0, 160);
    if (/jantung|sp\.?\s*jp/i.test(kk) && /Sp\.JP/.test(ket.join())) return;
    if (!ket.some(function (x) { return x.toLowerCase().replace(/[^a-z]/g, '') === kk.toLowerCase().replace(/[^a-z]/g, ''); })) { ket.push(kk); asalKet = asalKet || b; }
  });
  if (ket.length) isi('KeteranganRujukan', ket.join('; '), asalKet, 2);

  /* Logam berat (laporan PbCr): Pb darah µg/dL & Kromium urin µg/L → isi kadar + LogamBerat */
  var semua = baris.join('\n'), ang = function (s) { return +String(s).replace(',', '.'); };
  var mPb = semua.match(/\bpb\b[^0-9\n]{0,25}(\d{1,3}(?:[.,]\d+)?)\s*(?:ug|µg|μg|mcg|pg)\s*\/\s*dl/i);
  var mCr = semua.match(/(?:chromium|kromium|\bcr\b)[^0-9\n]{0,25}(\d{1,3}(?:[.,]\d+)?)\s*(?:ug|µg|μg|mcg|pg)\s*\/\s*l\b/i);
  if (mPb && ang(mPb[1]) < 200) isi('KadarPb', ang(mPb[1]), mPb[0], 3);
  if (mCr && ang(mCr[1]) < 500) isi('KadarCr', ang(mCr[1]), mCr[0], 3);
  if (nilai.KadarPb !== undefined || nilai.KadarCr !== undefined) {
    var AL = (typeof MASTER_BAWAAN !== 'undefined' && MASTER_BAWAAN.AmbangLogam) || { KadarPb: 9, KadarCr: 25 };
    var abn = (nilai.KadarPb !== undefined && nilai.KadarPb > AL.KadarPb) || (nilai.KadarCr !== undefined && nilai.KadarCr >= AL.KadarCr);
    isi('LogamBerat', abn ? 'Abnormal' : 'Dalam Batas Normal', 'Pb ' + (nilai.KadarPb !== undefined ? nilai.KadarPb : '-') + ' · Cr ' + (nilai.KadarCr !== undefined ? nilai.KadarCr : '-'), 3);
  }

  if (grupMcu) isi('TipeMCU', grupMcu === 'B' && (nilai.KadarPb !== undefined || nilai.KadarCr !== undefined) ? 'B, Logam PbCr' : grupMcu === 'B' && (mTm || /pemeriksaan tmt\b/i.test(semuaKet)) ? 'B, Treadmill Test' : grupMcu, 'MCU GROUP : ' + grupMcu, 2);

  /* BMI dari tinggi & berat bila tidak tertulis */
  if (nilai.BMI === undefined) {
    var tb = null, bb = null, asal = [];
    baris.forEach(function (b, i) {
      var t = b.toLowerCase();
      if (/height|tinggi/.test(t) && /weight|berat/.test(t) && !/\d/.test(t.replace(/\([^)]*\)/g, '').replace(/^\D*\d\D*(?=height|tinggi)/, ''))) return;   // judul tabel: angka di bawahnya milik kolom lain
      if (tb === null && /(tinggi badan|\btb\b|height)/.test(t)) { tb = dalamRentang(angka(sesudah(i, /(tinggi badan|\btb\b|height)/i)), 120, 220); if (tb) asal.push(b); }
      if (bb === null && /(berat badan|\bbb\b|weight)/.test(t)) { bb = dalamRentang(angka(sesudah(i, /(berat badan|\bbb\b|weight)/i)), 30, 250); if (bb) asal.push(b); }
    });
    if (tb && bb && dalamRentang(bb / Math.pow(tb / 100, 2), 12, 60) !== null) isi('BMI', Math.round(bb / Math.pow(tb / 100, 2) * 10) / 10, asal.join(' · ') + ' (dihitung dari TB & BB)');
  }
  /* Tanggal: cadangan = tanggal pertama yang wajar di dokumen */
  var idn = identitasOcr_(baris);
  if (nilai.TglMCU === undefined) for (var j = 0; j < baris.length; j++) { var tj = tglOcr_(baris[j]); if (tj && tj !== idn.lahir && !/lahir|birth/i.test(baris[j]) && tj > '2000-01-01' && tj <= hariIniStr_()) { isi('TglMCU', tj, baris[j] + ' (tanggal pertama di dokumen)'); break; } }
  if (nilai.TglMCU && nilai.TglMCU > hariIniStr_()) { delete nilai.TglMCU; delete sumber.TglMCU; }
  /* Klinik / RS dari kop */
  var tempat = tempatOcr_(baris); if (tempat) isi('TempatMCU', tempat.nilai, tempat.asal);

  return { nilai: nilai, sumber: sumber, jumlah: Object.keys(nilai).length, identitas: idn, dassKlinik: dassKlinikOcr_(baris), perhatian: perhatian };
}

/* ---------- pembantu format antar klinik ---------- */
var RE_LABEL_PENUNJANG_G_ = /(audiometr\w*|audiogram|spirometr\w*|(?:foto\s*)?r[oö]e?ntgen|chest|x\s*-?\s*ray|thorax|toraks|\becg\b|\bekg\b|elektrokardio\w*|electrocardio\w*|analisa urine?|urinalis\w*|h[ae]*matolog\w*|serologi|treadmill?|laborator\w*)/gi;
var RE_JUDUL_PENUNJANG_ = /^\W*(?:audiometr\w*|spirometr\w*|(?:chest\s*)?x\s*-?\s*ray|(?:foto\s*)?(?:thorax|rontgen)|ecg|ekg)\W*$/i;
/* kelainan khas foto toraks (sesudah kalimat sangkalan dibuang) */
var RE_PARU_ = /(\bsusp\w*\.?\s*(?:kp|tb)\b|\b(?:kp|tb)\s*(?:paru\s*)?dup?le[kx]|bercak[^.]{0,30}(?:paru|inf)|\binf[il]+t?rat\b|k?[ck]ardiomegal[iy]|efusi pleura|pleural effusion|(?:kesan|kesimpulan|impression)\s*:.*(?:\btb\b|\bkp\b|tuberkul|tubercul|bronk\w*|bronch\w*|pneumoni))/i;

function tanpaSangkalan_(s) { return String(s || '').replace(/\b(?:tidak|tak|tdk|no|without|tanpa)\s+(?:tampak|ada|ditemukan|terdapat|terlihat|evidence|sign)[^.;]*/gi, ' normal '); }

/* Hasil satu pemeriksaan. Bila barisnya memuat dua pemeriksaan berjajar ("Spirometry Audiometry" → "Restriksi Normal"),
 * kata kelainan dicocokkan ke pemeriksaan yang khas; bila tidak jelas milik siapa → dikosongkan. */
function hasilPenunjang_(kol, s, label) {
  var h = hasilNormal_(s); if (h !== 'Abnormal') return h;
  var khas = { XRay: RE_PARU_, Spirometri: /restri[ck]|obstru[ck]/i, Audiometri: /dengar|hearing loss|deaf|tuli|telinga|nihl/i };
  var jml = {}; (String(label).match(RE_LABEL_PENUNJANG_G_) || []).forEach(function (x) { jml[/audio/i.test(x) ? 'a' : /spiro/i.test(x) ? 's' : /ecg|ekg|kardio/i.test(x) ? 'e' : 'x'] = 1; });
  if (Object.keys(jml).length < 2 || (khas[kol] && khas[kol].test(s))) return h;
  var lain = Object.keys(khas).some(function (k) { return k !== kol && khas[k].test(s); });
  return lain && /(^|[^b])normal/i.test(s) ? 'Normal' : null;
}

/* Tabel fisik berjajar: Blood Pressure | Pulse | Height | Weight | Index Body Mass → satu deret angka. BMI dicek terhadap TB & BB. */
function fisikOcr_(baris, isi) {
  var t = baris.join(' '), n = function (x) { return +String(x).replace(',', '.'); };
  var m = /(?:index body mass|body mass index|\bbmi\b|\bimt\b)[^0-9]{0,60}(\d{2,3})\s*\/\s*(\d{2,3})\D{1,15}(\d{2,3})\D{1,12}(1\d{2})(?:[.,]\d+)?\D{1,10}(\d{2,3}(?:[.,]\d+)?)\D{1,10}(\d{2}(?:[.,]\d+)?)/i.exec(t);
  if (!m || +m[1] < 60 || +m[1] > 250 || +m[2] < 30 || +m[2] >= +m[1]) return;
  if (Math.abs(n(m[5]) / Math.pow(+m[4] / 100, 2) - n(m[6])) > 1) return;
  isi('Sistolik', +m[1], m[0]); isi('Diastolik', +m[2], m[0]); isi('BMI', n(m[6]), m[0]);
}

/* "6/19 6/19 Tanpa Kacamata" + baris "6/6 6/6 Dengan Kacamata" → "VOD 6/19 VOS 6/19 (kacamata 6/6 6/6)" */
function visusRapi_(v, baris, i) {
  var p = v.match(/\d{1,2}\s*\/\s*\d{1,3}(?:[.,]\d)?/g) || [];
  if (/v?o[ds]/i.test(v) || p.length !== 2) return v;
  if (/righ[^a-z]*t?\W*left|kanan\W*kiri/i.test(baris.slice(Math.max(0, i - 3), i + 1).join(' '))) v = 'VOD ' + p[0] + ' VOS ' + p[1];
  for (var j = i; j <= i + 2 && j < baris.length; j++) {
    var k = /(\d{1,2}\/\d{1,3})\W+(\d{1,2}\/\d{1,3})\W*(?:dengan kaca ?mata|with glasses)/i.exec(baris[j]);
    if (k) return v + ' (kacamata ' + k[1] + ' ' + k[2] + ')';
  }
  return v;
}
/* Tabel "Vision | Left | Right … Distant 6/6 6/6": urutan kiri/kanan dibaca dari judul kolomnya. */
function visusJauh_(baris) {
  for (var i = 0; i < baris.length; i++) {
    if (!/^\W*distant\b/i.test(baris[i])) continue;
    var v = /distant\W*(\d{1,2}\/\d{1,3})\W+(\d{1,2}\/\d{1,3})/i.exec(baris.slice(i, i + 4).join(' ')); if (!v) continue;
    var kepala = baris.slice(Math.max(0, i - 14), i).join(' '), u = kepala.toLowerCase().lastIndexOf('unaided'), sisi = u < 0 ? [] : (kepala.slice(u).match(/\b(left|right)\b/gi) || []);
    if (sisi.length < 2 || sisi[0].toLowerCase() === sisi[1].toLowerCase()) return { nilai: v[1] + ' ' + v[2], asal: baris[i] };
    var kananDulu = /right/i.test(sisi[0]);
    return { nilai: 'VOD ' + v[kananDulu ? 1 : 2] + ' VOS ' + v[kananDulu ? 2 : 1], asal: baris[i] };
  }
  return null;
}

/* Nilai yang ditandai HIGH/LOW oleh lab → ditampilkan sebagai peringatan, tidak disimpan. */
function tandaLab_(baris) {
  var out = [], ada = {};
  baris.forEach(function (b) {
    var re = /([A-Za-z][A-Za-z.%#]*(?: [A-Za-z.%#]+){0,3})\s*(?:\([^)]*\)\s*)?(\d+(?:[.,]\d+)?)\s((?:(?!normal|high|low)[^\n]){0,40}?)[|}\]\s]\s*(high|low)\b/gi, m;
    while ((m = re.exec(b))) {
      var nm = m[1].replace(/^(?:normal|v)\s+/i, '').trim(), kunci = nm.toLowerCase(); if (ada[kunci] || /\b(is|yes|no)\b/i.test(nm)) continue; ada[kunci] = 1;
      out.push(nm + ' ' + m[2] + ' (' + (/high/i.test(m[4]) ? 'tinggi' : 'rendah') + ')');
    }
  });
  return out.slice(0, 12);
}

/* Nama klinik/RS: dari kop halaman pertama; kop bergambar yang gagal terbaca → nama RS yang paling sering muncul di dokumen. */
function tempatOcr_(baris) {
  var rapi = function (s) { return s.replace(/^rumah sakit(?: umum)?/i, 'RS').replace(/\s+(file\s*no|no\.?\s*file|no\.?\s*rm|tanggal|tgl|date)\b.*$/i, '').replace(/(?:\s+(?:mcu|\d+))+$/i, '').replace(/[\s:.,-]+$/, '').slice(0, 80); };
  for (var i = 0; i < Math.min(8, baris.length); i++) {
    var b = baris[i]; if (!/^(rs|rsu|rsud|rumah sakit|klinik|clinic|laboratorium|lab\.?|prodia|kimia farma)\b/i.test(b)) continue;
    if (/^(rumah sakit|rs)( umum)?\W*$/i.test(b)) {                      // "RUMAH SAKIT UMUM ⏎ “MELOY”"
      var nm = /([A-Z][A-Z ]{2,40})\W*$/.exec(baris[i + 1] || ''); if (!nm) continue;
      return { nilai: 'RS ' + nm[1].trim(), asal: b + ' → ' + baris[i + 1] };
    }
    return { nilai: rapi(b), asal: b };
  }
  var hit = {}, pilih = null;
  baris.forEach(function (b) { var m = /\b(?:RS|RSU|RSUD|RUMAH SAKIT|KLINIK)\.? [A-Z]{3,}(?: [A-Z]{3,}){0,5}\b/.exec(b); if (!m) return; var k = rapi(m[0]); hit[k] = (hit[k] || 0) + 1; if (!pilih || hit[k] > hit[pilih]) pilih = k; });
  return pilih ? { nilai: pilih, asal: pilih } : null;
}

/* Golongan darah: "Golongan Darah : O Rh +", "Blood Group: AB", "Gol. Darah / Rhesus : B / Positif".
 * Cadangan untuk tabel yang dipecah OCR: huruf yang menempel dengan tanda plus ("O+") bila hanya ada satu macam di dokumen. */
function golDarahOcr_(baris) {
  var RE = /(golongan\s*darah|gol\.?\s*darah|goldar|blood\s*(?:group|type)|\babo\b)/i;
  var tanda = function (s) { return /^[\s,\/(]*(?:rh(?:esus)?\b[\s.:()]*(?:factor|faktor)?[\s.:()]*)?(?:\+|pos)/i.test(s) ? '+' : /^[\s,\/(]*(?:rh(?:esus)?\b[\s.:()]*(?:factor|faktor)?[\s.:()]*)?(?:neg|[-–−](?=\s*(?:$|\)|\/)))/i.test(s) ? '-' : ''; };
  var uraikan = function (s) {
    s = String(s || '').replace(/^\s*(?:[&\/,+]|dan|and|\(?\s*abo\s*\)?|system|sistem|\(?\s*rh(?:esus)?\b\s*(?:factor|faktor)?\s*\)?|[\s:=.|])+/i, '');
    var m = /^["'“(]*(AB|A|B|O|0)(?![a-z0-9])["'”]*/i.exec(s); if (!m) return null;
    return { huruf: m[1].toUpperCase().replace('0', 'O'), rh: tanda(s.slice(m[0].length)) };
  };
  var ada = false, hasil = null;
  for (var i = 0; i < baris.length; i++) {
    var m = RE.exec(baris[i]); if (!m) continue; ada = true;
    var sisa = baris[i].slice(m.index + m[0].length), u = uraikan(sisa), asal = baris[i];
    if (!u && !/[a-z0-9]/i.test(sisa.replace(/rh(?:esus)?|abo|faktor|factor/gi, ''))) { u = uraikan(baris[i + 1]); asal += ' → ' + (baris[i + 1] || ''); }
    if (!u) continue;
    if (!u.rh) for (var j = Math.max(0, i - 2); j <= i + 3 && j < baris.length && !u.rh; j++) {
      var r = /(?:^\W*(?:v\s+)?rh|\brhes+us+)\b\s*(?:factor|faktor)?[\s.:=|]*(.*)$/i.exec(baris[j]);   // "V Rhesuss Positive" (salah ketik di formulir klinik) ikut dikenali
      if (r) { u.rh = tanda(r[1] || baris[j + 1] || ''); if (u.rh) asal += ' · ' + baris[j]; }
    }
    hasil = { nilai: u.huruf + u.rh, asal: asal }; break;
  }
  /* judul tabel dua baris: "… Vertigo Blood" ⏎ "… Hearing Group" */
  if (!ada) ada = /\bblood\W*\n(?:[^\n]*\W)?group\b/i.test(baris.join('\n'));
  if (!ada || (hasil && /[+-]$/.test(hasil.nilai))) return hasil;
  var ketemu = {}, asalT = '';
  baris.forEach(function (b) { if (/hepatitis|vitamin|influen/i.test(b)) return; var re = /(?:^|[\s|])(AB|A|B|O|0)\s?(?:\+|\(\s?\+\s?\))(?=$|[\s|])/g, m; while ((m = re.exec(b))) { ketemu[m[1].replace('0', 'O') + '+'] = 1; asalT = b; } });
  var k = Object.keys(ketemu);
  if (k.length !== 1 || (hasil && k[0] !== hasil.nilai + '+')) return hasil;
  return { nilai: k[0], asal: asalT };
}

/* Skor DASS-21 yang ditulis klinik di lembar kesimpulan ("Score Depression 2 (Normal)") — pembanding hasil baca lingkaran. */
function dassKlinikOcr_(baris) {
  var t = baris.join(' '), amb = function (re) { var m = re.exec(t); return m && +m[1] <= 42 ? +m[1] : null; };
  /* "DASS 21: D 0 (Normal) A 0 (Normal) S 0 (Normal)" · "DASS-21 Scoring (Depresi : 0, Anxiety : 0, Stress : 0)" */
  var re = /dass\s*-?\s*21/gi, md;
  while ((md = re.exec(t))) {
    var j = t.slice(md.index + md[0].length, md.index + 320), sk = function (kata, h) { var m = new RegExp('(?:' + kata + ')\\s*[:=]?\\s*(\\d{1,2}|O)l?\\b', 'i').exec(j) || new RegExp('(?:^|[^A-Za-z])' + h + '\\s*[:=]?\\s*(\\d{1,2}|O)\\s*\\(').exec(j); return m ? (/o/i.test(m[1]) ? 0 : +m[1] <= 42 ? +m[1] : null) : null; };
    var d = { Depresi: sk('depress?i\\w*', 'D'), Kecemasan: sk('anxiet\\w*|kecemasan|cemas', 'A'), Stres: sk('stress?', 'S') };
    if (d.Depresi !== null && d.Kecemasan !== null && d.Stres !== null) return d;
  }
  var r = { Depresi: amb(/scores?\s*:?\s*depress?i\w*\s*[:=]?\s*(\d{1,2})\b/i), Kecemasan: amb(/scores?\s*:?\s*anxiet\w*\s*[:=]?\s*(\d{1,2})\b/i), Stres: amb(/scores?\s*:?\s*stress?\s*[:=]?\s*(\d{1,2})\b/i) };
  return r.Depresi === null && r.Kecemasan === null && r.Stres === null ? null : r;
}

function hasilNormal_(s) {
  s = tanpaSangkalan_(s).toLowerCase();
  if (/(abnormal|tidak normal|kelainan|\bsusp|bercak|hearing loss|\bdeaf|restrict|obstruct|efusi|effusion|gangguan|penurunan|tuli|restriksi|obstruksi|infiltrat|[ck]ardiomegal|bronkitis|tb paru|positif|\+)/.test(s)) return 'Abnormal';
  if (/(normal|dalam batas|dbn|\bwnl\b|tidak tampak kelainan|tak tampak kelainan|negatif|cor dan pulmo)/.test(s)) return 'Normal';
  return null;
}

function tglOcr_(s, lahir) {               // lahir=true: izinkan tahun 1930–2099 (tanggal lahir)
  s = String(s || ''); var minY = lahir ? 1930 : 2000;
  var m = s.match(/\b(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4}|\d{2})\b/);
  if (m) { var y = m[3].length === 2 ? (lahir && +m[3] > new Date().getFullYear() % 100 ? 1900 : 2000) + +m[3] : +m[3]; return tglValid_(y, +m[2], +m[1], minY); }
  m = s.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
  if (m) return tglValid_(+m[1], +m[2], +m[3], minY);
  m = s.match(/\b(\d{1,2})\s*[\-\s]\s*([A-Za-z]{3,9})\.?\s*[\-\s]\s*(\d{4})\b/);
  if (m && BULAN_OCR_[m[2].toLowerCase()]) return tglValid_(+m[3], BULAN_OCR_[m[2].toLowerCase()], +m[1], minY);
  m = s.match(/\b([A-Za-z]{3,9})\.?\s+(\d{1,2})\s*,\s*(\d{4})\b/);                                   // "June 18, 2026"
  if (m && BULAN_OCR_[m[1].toLowerCase()]) return tglValid_(+m[3], BULAN_OCR_[m[1].toLowerCase()], +m[2], minY);
  return null;
}
function tglValid_(y, mo, d, minY) {
  if (y < (minY || 2000) || y > 2100 || mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  var p = function (n) { return (n < 10 ? '0' : '') + n; };
  return y + '-' + p(mo) + '-' + p(d);
}


/* ---------------------------------------------------------------------
 * Identitas pasien di dokumen (NoID/badge & nama) → cocokkan dengan menu Karyawan
 * ------------------------------------------------------------------- */
function identitasOcr_(baris) {
  var noid = '', nama = '', lahir = '';
  var RE_LAHIR = /(tanggal lahir|tgl\.? ?lahir|date of birth|birth ?date|\bdob\b)/i;
  var RE_ID = /(badge number|badge no|no\.? ?badge|file ?\/ ?badge number|id karyawan|no\.? ?id(?: karyawan)?|\bnik\b|\bnpk\b(?:\s*\/\s*badge ?number)?|employee id|nomor induk)/i;
  var RE_NAMA = /^(?:[a-z]\s+)?(name|nama(?: karyawan| pasien| lengkap)?|patient name)\b/i;
  var ambilId = function (s) { var m = String(s).replace(/^[\s:.\-]+/, '').match(/^([A-Za-z]{0,3}[\s.]{0,2}-?\s?\d{3,10})\b/); return m ? m[1].replace(/\./g, ' ').replace(/\s+/g, ' ').trim() : ''; };
  var bersihNama = function (s) { return String(s).replace(/^[\s:.\/\-]+/, '').replace(/^name\b[\s:.]*/i, '').replace(/^(tn|ny|nn|mr|mrs|ms|sdr|sdri|bpk|ibu)\.?\s+/i, '').replace(/\s{2,}.*$/, '').replace(/\s+(badge|file|job|no\.?|nik|age|umur|occupation|company|laki-laki|perempuan|pria|wanita)\b.*$/i, '').trim(); };
  for (var i = 0; i < baris.length && (!noid || !nama || !lahir); i++) {
    var b = baris[i], m;
    if (!lahir && (m = RE_LAHIR.exec(b))) { lahir = tglOcr_(b.slice(m.index + m[0].length), true) || tglOcr_(baris[i + 1] || '', true); }
    if (!noid && (m = RE_ID.exec(b))) { noid = ambilId(b.slice(m.index + m[0].length)) || ambilId(baris[i + 1] || ''); }
    if (!nama && (m = RE_NAMA.exec(b))) {
      var n = bersihNama(b.slice(m.index + m[0].length)); if (!/[a-z]{2}/i.test(n)) n = bersihNama(baris[i + 1] || '');
      if (/^[a-z .,'-]{3,60}$/i.test(n) && n.split(' ').length <= 6) nama = n;
    }
  }
  return { noid: noid, nama: nama, lahir: lahir };
}
/* MCU karyawan yang sama dengan tanggal terdekat (±30 hari) — laporan terpisah (mis. PbCr) bisa dilengkapkan ke MCU itu. */
function mcuTerdekatOcr_(cocok, tgl, daftar) {
  if (!cocok || !tgl) return null;
  var t = Date.parse(tgl), pilih = null, jarak = 31;
  (daftar || []).forEach(function (m) {
    if (String(m.NoID) !== String(cocok.NoID)) return;
    var d = Math.abs(Date.parse(String(m.TglMCU).slice(0, 10)) - t) / 864e5;
    if (d < jarak) { jarak = d; pilih = m; }
  });
  return pilih ? { IDMCU: pilih.IDMCU, TglMCU: String(pilih.TglMCU).slice(0, 10), selisihHari: Math.round(jarak) } : null;
}
function normNoidOcr_(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]/g, ''); }
function normNamaOcr_(s) { return String(s || '').toLowerCase().replace(/^(tn|ny|nn|mr|mrs|ms)\.?\s+/, '').replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim(); }
/* Cocok bila NoID sama (abaikan spasi/tanda baca; "Z 12345" = "Z12345"; atau angka saja sama), atau nama persis sama dan hanya satu. */
function cocokKaryawanOcr_(idn, kar) {
  idn = idn || {}; kar = (kar || []).filter(function (k) { return k.StatusAktif !== 'Nonaktif'; });
  var ringkas = function (k, cara) { return { NoID: k.NoID, Nama: k.Nama, Departemen: k.Departemen || '', cara: cara }; };
  var nid = normNoidOcr_(idn.noid), angka = nid.replace(/\D/g, '');
  if (nid) {
    var a = kar.filter(function (k) { return normNoidOcr_(k.NoID) === nid; });
    if (a.length === 1) return { dokumen: idn, cocok: ringkas(a[0], 'NoID') };
    var b = angka.length >= 4 ? kar.filter(function (k) { return normNoidOcr_(k.NoID).replace(/\D/g, '') === angka; }) : [];
    if (b.length === 1) return { dokumen: idn, cocok: ringkas(b[0], 'NoID') };
  }
  var nn = normNamaOcr_(idn.nama);
  if (nn) {
    var c = kar.filter(function (k) { return normNamaOcr_(k.Nama) === nn; });
    if (c.length === 1) return { dokumen: idn, cocok: ringkas(c[0], 'nama') };
    if (c.length > 1) {                                   // nama kembar → pakai tanggal lahir di dokumen bila ada
      var d = idn.lahir ? c.filter(function (k) { return String(k.TglLahir || '').slice(0, 10) === idn.lahir; }) : [];
      if (d.length === 1) return { dokumen: idn, cocok: ringkas(d[0], 'nama + tanggal lahir') };
      return { dokumen: idn, cocok: null, ganda: c.length };
    }
  }
  return { dokumen: idn, cocok: null };
}


/* ===== QrLib.gs ===== */
/* QrLib.gs — Pembuat QR code mandiri (tanpa layanan luar) untuk Surat Fit & Laporan.
 * Pustaka: qrcode-generator 2.0.4 oleh Kazuhiko Arase, lisensi MIT (lihat kepala di bawah). */
//---------------------------------------------------------------------
//
// QR Code Generator for JavaScript
//
// Copyright (c) 2009 Kazuhiko Arase
//
// URL: http://www.d-project.com/
//
// Licensed under the MIT license:
//  http://www.opensource.org/licenses/mit-license.php
//
// The word 'QR Code' is registered trademark of
// DENSO WAVE INCORPORATED
//  http://www.denso-wave.com/qrcode/faqpatent-e.html
//
//---------------------------------------------------------------------

var qrcode = function() {

  //---------------------------------------------------------------------
  // qrcode
  //---------------------------------------------------------------------

  /**
   * qrcode
   * @param typeNumber 1 to 40
   * @param errorCorrectionLevel 'L','M','Q','H'
   */
  var qrcode = function(typeNumber, errorCorrectionLevel) {

    var PAD0 = 0xEC;
    var PAD1 = 0x11;

    var _typeNumber = typeNumber;
    var _errorCorrectionLevel = QRErrorCorrectionLevel[errorCorrectionLevel];
    var _modules = null;
    var _moduleCount = 0;
    var _dataCache = null;
    var _dataList = [];

    var _this = {};

    var makeImpl = function(test, maskPattern) {

      _moduleCount = _typeNumber * 4 + 17;
      _modules = function(moduleCount) {
        var modules = new Array(moduleCount);
        for (var row = 0; row < moduleCount; row += 1) {
          modules[row] = new Array(moduleCount);
          for (var col = 0; col < moduleCount; col += 1) {
            modules[row][col] = null;
          }
        }
        return modules;
      }(_moduleCount);

      setupPositionProbePattern(0, 0);
      setupPositionProbePattern(_moduleCount - 7, 0);
      setupPositionProbePattern(0, _moduleCount - 7);
      setupPositionAdjustPattern();
      setupTimingPattern();
      setupTypeInfo(test, maskPattern);

      if (_typeNumber >= 7) {
        setupTypeNumber(test);
      }

      if (_dataCache == null) {
        _dataCache = createData(_typeNumber, _errorCorrectionLevel, _dataList);
      }

      mapData(_dataCache, maskPattern);
    };

    var setupPositionProbePattern = function(row, col) {

      for (var r = -1; r <= 7; r += 1) {

        if (row + r <= -1 || _moduleCount <= row + r) continue;

        for (var c = -1; c <= 7; c += 1) {

          if (col + c <= -1 || _moduleCount <= col + c) continue;

          if ( (0 <= r && r <= 6 && (c == 0 || c == 6) )
              || (0 <= c && c <= 6 && (r == 0 || r == 6) )
              || (2 <= r && r <= 4 && 2 <= c && c <= 4) ) {
            _modules[row + r][col + c] = true;
          } else {
            _modules[row + r][col + c] = false;
          }
        }
      }
    };

    var getBestMaskPattern = function() {

      var minLostPoint = 0;
      var pattern = 0;

      for (var i = 0; i < 8; i += 1) {

        makeImpl(true, i);

        var lostPoint = QRUtil.getLostPoint(_this);

        if (i == 0 || minLostPoint > lostPoint) {
          minLostPoint = lostPoint;
          pattern = i;
        }
      }

      return pattern;
    };

    var setupTimingPattern = function() {

      for (var r = 8; r < _moduleCount - 8; r += 1) {
        if (_modules[r][6] != null) {
          continue;
        }
        _modules[r][6] = (r % 2 == 0);
      }

      for (var c = 8; c < _moduleCount - 8; c += 1) {
        if (_modules[6][c] != null) {
          continue;
        }
        _modules[6][c] = (c % 2 == 0);
      }
    };

    var setupPositionAdjustPattern = function() {

      var pos = QRUtil.getPatternPosition(_typeNumber);

      for (var i = 0; i < pos.length; i += 1) {

        for (var j = 0; j < pos.length; j += 1) {

          var row = pos[i];
          var col = pos[j];

          if (_modules[row][col] != null) {
            continue;
          }

          for (var r = -2; r <= 2; r += 1) {

            for (var c = -2; c <= 2; c += 1) {

              if (r == -2 || r == 2 || c == -2 || c == 2
                  || (r == 0 && c == 0) ) {
                _modules[row + r][col + c] = true;
              } else {
                _modules[row + r][col + c] = false;
              }
            }
          }
        }
      }
    };

    var setupTypeNumber = function(test) {

      var bits = QRUtil.getBCHTypeNumber(_typeNumber);

      for (var i = 0; i < 18; i += 1) {
        var mod = (!test && ( (bits >> i) & 1) == 1);
        _modules[Math.floor(i / 3)][i % 3 + _moduleCount - 8 - 3] = mod;
      }

      for (var i = 0; i < 18; i += 1) {
        var mod = (!test && ( (bits >> i) & 1) == 1);
        _modules[i % 3 + _moduleCount - 8 - 3][Math.floor(i / 3)] = mod;
      }
    };

    var setupTypeInfo = function(test, maskPattern) {

      var data = (_errorCorrectionLevel << 3) | maskPattern;
      var bits = QRUtil.getBCHTypeInfo(data);

      // vertical
      for (var i = 0; i < 15; i += 1) {

        var mod = (!test && ( (bits >> i) & 1) == 1);

        if (i < 6) {
          _modules[i][8] = mod;
        } else if (i < 8) {
          _modules[i + 1][8] = mod;
        } else {
          _modules[_moduleCount - 15 + i][8] = mod;
        }
      }

      // horizontal
      for (var i = 0; i < 15; i += 1) {

        var mod = (!test && ( (bits >> i) & 1) == 1);

        if (i < 8) {
          _modules[8][_moduleCount - i - 1] = mod;
        } else if (i < 9) {
          _modules[8][15 - i - 1 + 1] = mod;
        } else {
          _modules[8][15 - i - 1] = mod;
        }
      }

      // fixed module
      _modules[_moduleCount - 8][8] = (!test);
    };

    var mapData = function(data, maskPattern) {

      var inc = -1;
      var row = _moduleCount - 1;
      var bitIndex = 7;
      var byteIndex = 0;
      var maskFunc = QRUtil.getMaskFunction(maskPattern);

      for (var col = _moduleCount - 1; col > 0; col -= 2) {

        if (col == 6) col -= 1;

        while (true) {

          for (var c = 0; c < 2; c += 1) {

            if (_modules[row][col - c] == null) {

              var dark = false;

              if (byteIndex < data.length) {
                dark = ( ( (data[byteIndex] >>> bitIndex) & 1) == 1);
              }

              var mask = maskFunc(row, col - c);

              if (mask) {
                dark = !dark;
              }

              _modules[row][col - c] = dark;
              bitIndex -= 1;

              if (bitIndex == -1) {
                byteIndex += 1;
                bitIndex = 7;
              }
            }
          }

          row += inc;

          if (row < 0 || _moduleCount <= row) {
            row -= inc;
            inc = -inc;
            break;
          }
        }
      }
    };

    var createBytes = function(buffer, rsBlocks) {

      var offset = 0;

      var maxDcCount = 0;
      var maxEcCount = 0;

      var dcdata = new Array(rsBlocks.length);
      var ecdata = new Array(rsBlocks.length);

      for (var r = 0; r < rsBlocks.length; r += 1) {

        var dcCount = rsBlocks[r].dataCount;
        var ecCount = rsBlocks[r].totalCount - dcCount;

        maxDcCount = Math.max(maxDcCount, dcCount);
        maxEcCount = Math.max(maxEcCount, ecCount);

        dcdata[r] = new Array(dcCount);

        for (var i = 0; i < dcdata[r].length; i += 1) {
          dcdata[r][i] = 0xff & buffer.getBuffer()[i + offset];
        }
        offset += dcCount;

        var rsPoly = QRUtil.getErrorCorrectPolynomial(ecCount);
        var rawPoly = qrPolynomial(dcdata[r], rsPoly.getLength() - 1);

        var modPoly = rawPoly.mod(rsPoly);
        ecdata[r] = new Array(rsPoly.getLength() - 1);
        for (var i = 0; i < ecdata[r].length; i += 1) {
          var modIndex = i + modPoly.getLength() - ecdata[r].length;
          ecdata[r][i] = (modIndex >= 0)? modPoly.getAt(modIndex) : 0;
        }
      }

      var totalCodeCount = 0;
      for (var i = 0; i < rsBlocks.length; i += 1) {
        totalCodeCount += rsBlocks[i].totalCount;
      }

      var data = new Array(totalCodeCount);
      var index = 0;

      for (var i = 0; i < maxDcCount; i += 1) {
        for (var r = 0; r < rsBlocks.length; r += 1) {
          if (i < dcdata[r].length) {
            data[index] = dcdata[r][i];
            index += 1;
          }
        }
      }

      for (var i = 0; i < maxEcCount; i += 1) {
        for (var r = 0; r < rsBlocks.length; r += 1) {
          if (i < ecdata[r].length) {
            data[index] = ecdata[r][i];
            index += 1;
          }
        }
      }

      return data;
    };

    var createData = function(typeNumber, errorCorrectionLevel, dataList) {

      var rsBlocks = QRRSBlock.getRSBlocks(typeNumber, errorCorrectionLevel);

      var buffer = qrBitBuffer();

      for (var i = 0; i < dataList.length; i += 1) {
        var data = dataList[i];
        buffer.put(data.getMode(), 4);
        buffer.put(data.getLength(), QRUtil.getLengthInBits(data.getMode(), typeNumber) );
        data.write(buffer);
      }

      // calc num max data.
      var totalDataCount = 0;
      for (var i = 0; i < rsBlocks.length; i += 1) {
        totalDataCount += rsBlocks[i].dataCount;
      }

      if (buffer.getLengthInBits() > totalDataCount * 8) {
        throw 'code length overflow. ('
          + buffer.getLengthInBits()
          + '>'
          + totalDataCount * 8
          + ')';
      }

      // end code
      if (buffer.getLengthInBits() + 4 <= totalDataCount * 8) {
        buffer.put(0, 4);
      }

      // padding
      while (buffer.getLengthInBits() % 8 != 0) {
        buffer.putBit(false);
      }

      // padding
      while (true) {

        if (buffer.getLengthInBits() >= totalDataCount * 8) {
          break;
        }
        buffer.put(PAD0, 8);

        if (buffer.getLengthInBits() >= totalDataCount * 8) {
          break;
        }
        buffer.put(PAD1, 8);
      }

      return createBytes(buffer, rsBlocks);
    };

    _this.addData = function(data, mode) {

      mode = mode || 'Byte';

      var newData = null;

      switch(mode) {
      case 'Numeric' :
        newData = qrNumber(data);
        break;
      case 'Alphanumeric' :
        newData = qrAlphaNum(data);
        break;
      case 'Byte' :
        newData = qr8BitByte(data);
        break;
      case 'Kanji' :
        newData = qrKanji(data);
        break;
      default :
        throw 'mode:' + mode;
      }

      _dataList.push(newData);
      _dataCache = null;
    };

    _this.isDark = function(row, col) {
      if (row < 0 || _moduleCount <= row || col < 0 || _moduleCount <= col) {
        throw row + ',' + col;
      }
      return _modules[row][col];
    };

    _this.getModuleCount = function() {
      return _moduleCount;
    };

    _this.make = function() {
      if (_typeNumber < 1) {
        var typeNumber = 1;

        for (; typeNumber < 40; typeNumber++) {
          var rsBlocks = QRRSBlock.getRSBlocks(typeNumber, _errorCorrectionLevel);
          var buffer = qrBitBuffer();

          for (var i = 0; i < _dataList.length; i++) {
            var data = _dataList[i];
            buffer.put(data.getMode(), 4);
            buffer.put(data.getLength(), QRUtil.getLengthInBits(data.getMode(), typeNumber) );
            data.write(buffer);
          }

          var totalDataCount = 0;
          for (var i = 0; i < rsBlocks.length; i++) {
            totalDataCount += rsBlocks[i].dataCount;
          }

          if (buffer.getLengthInBits() <= totalDataCount * 8) {
            break;
          }
        }

        _typeNumber = typeNumber;
      }

      makeImpl(false, getBestMaskPattern() );
    };

    _this.createTableTag = function(cellSize, margin) {

      cellSize = cellSize || 2;
      margin = (typeof margin == 'undefined')? cellSize * 4 : margin;

      var qrHtml = '';

      qrHtml += '<table style="';
      qrHtml += ' border-width: 0px; border-style: none;';
      qrHtml += ' border-collapse: collapse;';
      qrHtml += ' padding: 0px; margin: ' + margin + 'px;';
      qrHtml += '">';
      qrHtml += '<tbody>';

      for (var r = 0; r < _this.getModuleCount(); r += 1) {

        qrHtml += '<tr>';

        for (var c = 0; c < _this.getModuleCount(); c += 1) {
          qrHtml += '<td style="';
          qrHtml += ' border-width: 0px; border-style: none;';
          qrHtml += ' border-collapse: collapse;';
          qrHtml += ' padding: 0px; margin: 0px;';
          qrHtml += ' width: ' + cellSize + 'px;';
          qrHtml += ' height: ' + cellSize + 'px;';
          qrHtml += ' background-color: ';
          qrHtml += _this.isDark(r, c)? '#000000' : '#ffffff';
          qrHtml += ';';
          qrHtml += '"/>';
        }

        qrHtml += '</tr>';
      }

      qrHtml += '</tbody>';
      qrHtml += '</table>';

      return qrHtml;
    };

    _this.createSvgTag = function(cellSize, margin, alt, title) {

      var opts = {};
      if (typeof arguments[0] == 'object') {
        // Called by options.
        opts = arguments[0];
        // overwrite cellSize and margin.
        cellSize = opts.cellSize;
        margin = opts.margin;
        alt = opts.alt;
        title = opts.title;
      }

      cellSize = cellSize || 2;
      margin = (typeof margin == 'undefined')? cellSize * 4 : margin;

      // Compose alt property surrogate
      alt = (typeof alt === 'string') ? {text: alt} : alt || {};
      alt.text = alt.text || null;
      alt.id = (alt.text) ? alt.id || 'qrcode-description' : null;

      // Compose title property surrogate
      title = (typeof title === 'string') ? {text: title} : title || {};
      title.text = title.text || null;
      title.id = (title.text) ? title.id || 'qrcode-title' : null;

      var size = _this.getModuleCount() * cellSize + margin * 2;
      var c, mc, r, mr, qrSvg='', rect;

      rect = 'l' + cellSize + ',0 0,' + cellSize +
        ' -' + cellSize + ',0 0,-' + cellSize + 'z ';

      qrSvg += '<svg version="1.1" xmlns="http://www.w3.org/2000/svg"';
      qrSvg += !opts.scalable ? ' width="' + size + 'px" height="' + size + 'px"' : '';
      qrSvg += ' viewBox="0 0 ' + size + ' ' + size + '" ';
      qrSvg += ' preserveAspectRatio="xMinYMin meet"';
      qrSvg += (title.text || alt.text) ? ' role="img" aria-labelledby="' +
          escapeXml([title.id, alt.id].join(' ').trim() ) + '"' : '';
      qrSvg += '>';
      qrSvg += (title.text) ? '<title id="' + escapeXml(title.id) + '">' +
          escapeXml(title.text) + '</title>' : '';
      qrSvg += (alt.text) ? '<description id="' + escapeXml(alt.id) + '">' +
          escapeXml(alt.text) + '</description>' : '';
      qrSvg += '<rect width="100%" height="100%" fill="white" cx="0" cy="0"/>';
      qrSvg += '<path d="';

      for (r = 0; r < _this.getModuleCount(); r += 1) {
        mr = r * cellSize + margin;
        for (c = 0; c < _this.getModuleCount(); c += 1) {
          if (_this.isDark(r, c) ) {
            mc = c*cellSize+margin;
            qrSvg += 'M' + mc + ',' + mr + rect;
          }
        }
      }

      qrSvg += '" stroke="transparent" fill="black"/>';
      qrSvg += '</svg>';

      return qrSvg;
    };

    _this.createDataURL = function(cellSize, margin) {

      cellSize = cellSize || 2;
      margin = (typeof margin == 'undefined')? cellSize * 4 : margin;

      var size = _this.getModuleCount() * cellSize + margin * 2;
      var min = margin;
      var max = size - margin;

      return createDataURL(size, size, function(x, y) {
        if (min <= x && x < max && min <= y && y < max) {
          var c = Math.floor( (x - min) / cellSize);
          var r = Math.floor( (y - min) / cellSize);
          return _this.isDark(r, c)? 0 : 1;
        } else {
          return 1;
        }
      } );
    };

    _this.createImgTag = function(cellSize, margin, alt) {

      cellSize = cellSize || 2;
      margin = (typeof margin == 'undefined')? cellSize * 4 : margin;

      var size = _this.getModuleCount() * cellSize + margin * 2;

      var img = '';
      img += '<img';
      img += '\u0020src="';
      img += _this.createDataURL(cellSize, margin);
      img += '"';
      img += '\u0020width="';
      img += size;
      img += '"';
      img += '\u0020height="';
      img += size;
      img += '"';
      if (alt) {
        img += '\u0020alt="';
        img += escapeXml(alt);
        img += '"';
      }
      img += '/>';

      return img;
    };

    var escapeXml = function(s) {
      var escaped = '';
      for (var i = 0; i < s.length; i += 1) {
        var c = s.charAt(i);
        switch(c) {
        case '<': escaped += '&lt;'; break;
        case '>': escaped += '&gt;'; break;
        case '&': escaped += '&amp;'; break;
        case '"': escaped += '&quot;'; break;
        default : escaped += c; break;
        }
      }
      return escaped;
    };

    var _createHalfASCII = function(margin) {
      var cellSize = 1;
      margin = (typeof margin == 'undefined')? cellSize * 2 : margin;

      var size = _this.getModuleCount() * cellSize + margin * 2;
      var min = margin;
      var max = size - margin;

      var y, x, r1, r2, p;

      var blocks = {
        '██': '█',
        '█ ': '▀',
        ' █': '▄',
        '  ': ' '
      };

      var blocksLastLineNoMargin = {
        '██': '▀',
        '█ ': '▀',
        ' █': ' ',
        '  ': ' '
      };

      var ascii = '';
      for (y = 0; y < size; y += 2) {
        r1 = Math.floor((y - min) / cellSize);
        r2 = Math.floor((y + 1 - min) / cellSize);
        for (x = 0; x < size; x += 1) {
          p = '█';

          if (min <= x && x < max && min <= y && y < max && _this.isDark(r1, Math.floor((x - min) / cellSize))) {
            p = ' ';
          }

          if (min <= x && x < max && min <= y+1 && y+1 < max && _this.isDark(r2, Math.floor((x - min) / cellSize))) {
            p += ' ';
          }
          else {
            p += '█';
          }

          // Output 2 characters per pixel, to create full square. 1 character per pixels gives only half width of square.
          ascii += (margin < 1 && y+1 >= max) ? blocksLastLineNoMargin[p] : blocks[p];
        }

        ascii += '\n';
      }

      if (size % 2 && margin > 0) {
        return ascii.substring(0, ascii.length - size - 1) + Array(size+1).join('▀');
      }

      return ascii.substring(0, ascii.length-1);
    };

    _this.createASCII = function(cellSize, margin) {
      cellSize = cellSize || 1;

      if (cellSize < 2) {
        return _createHalfASCII(margin);
      }

      cellSize -= 1;
      margin = (typeof margin == 'undefined')? cellSize * 2 : margin;

      var size = _this.getModuleCount() * cellSize + margin * 2;
      var min = margin;
      var max = size - margin;

      var y, x, r, p;

      var white = Array(cellSize+1).join('██');
      var black = Array(cellSize+1).join('  ');

      var ascii = '';
      var line = '';
      for (y = 0; y < size; y += 1) {
        r = Math.floor( (y - min) / cellSize);
        line = '';
        for (x = 0; x < size; x += 1) {
          p = 1;

          if (min <= x && x < max && min <= y && y < max && _this.isDark(r, Math.floor((x - min) / cellSize))) {
            p = 0;
          }

          // Output 2 characters per pixel, to create full square. 1 character per pixels gives only half width of square.
          line += p ? white : black;
        }

        for (r = 0; r < cellSize; r += 1) {
          ascii += line + '\n';
        }
      }

      return ascii.substring(0, ascii.length-1);
    };

    _this.renderTo2dContext = function(context, cellSize) {
      cellSize = cellSize || 2;
      var length = _this.getModuleCount();
      for (var row = 0; row < length; row++) {
        for (var col = 0; col < length; col++) {
          context.fillStyle = _this.isDark(row, col) ? 'black' : 'white';
          context.fillRect(col * cellSize, row * cellSize, cellSize, cellSize);
        }
      }
    }

    return _this;
  };

  //---------------------------------------------------------------------
  // qrcode.stringToBytes
  //---------------------------------------------------------------------

  qrcode.stringToBytesFuncs = {
    'default' : function(s) {
      var bytes = [];
      for (var i = 0; i < s.length; i += 1) {
        var c = s.charCodeAt(i);
        bytes.push(c & 0xff);
      }
      return bytes;
    }
  };

  qrcode.stringToBytes = qrcode.stringToBytesFuncs['default'];

  //---------------------------------------------------------------------
  // qrcode.createStringToBytes
  //---------------------------------------------------------------------

  /**
   * @param unicodeData base64 string of byte array.
   * [16bit Unicode],[16bit Bytes], ...
   * @param numChars
   */
  qrcode.createStringToBytes = function(unicodeData, numChars) {

    // create conversion map.

    var unicodeMap = function() {

      var bin = base64DecodeInputStream(unicodeData);
      var read = function() {
        var b = bin.read();
        if (b == -1) throw 'eof';
        return b;
      };

      var count = 0;
      var unicodeMap = {};
      while (true) {
        var b0 = bin.read();
        if (b0 == -1) break;
        var b1 = read();
        var b2 = read();
        var b3 = read();
        var k = String.fromCharCode( (b0 << 8) | b1);
        var v = (b2 << 8) | b3;
        unicodeMap[k] = v;
        count += 1;
      }
      if (count != numChars) {
        throw count + ' != ' + numChars;
      }

      return unicodeMap;
    }();

    var unknownChar = '?'.charCodeAt(0);

    return function(s) {
      var bytes = [];
      for (var i = 0; i < s.length; i += 1) {
        var c = s.charCodeAt(i);
        if (c < 128) {
          bytes.push(c);
        } else {
          var b = unicodeMap[s.charAt(i)];
          if (typeof b == 'number') {
            if ( (b & 0xff) == b) {
              // 1byte
              bytes.push(b);
            } else {
              // 2bytes
              bytes.push(b >>> 8);
              bytes.push(b & 0xff);
            }
          } else {
            bytes.push(unknownChar);
          }
        }
      }
      return bytes;
    };
  };

  //---------------------------------------------------------------------
  // QRMode
  //---------------------------------------------------------------------

  var QRMode = {
    MODE_NUMBER :    1 << 0,
    MODE_ALPHA_NUM : 1 << 1,
    MODE_8BIT_BYTE : 1 << 2,
    MODE_KANJI :     1 << 3
  };

  //---------------------------------------------------------------------
  // QRErrorCorrectionLevel
  //---------------------------------------------------------------------

  var QRErrorCorrectionLevel = {
    L : 1,
    M : 0,
    Q : 3,
    H : 2
  };

  //---------------------------------------------------------------------
  // QRMaskPattern
  //---------------------------------------------------------------------

  var QRMaskPattern = {
    PATTERN000 : 0,
    PATTERN001 : 1,
    PATTERN010 : 2,
    PATTERN011 : 3,
    PATTERN100 : 4,
    PATTERN101 : 5,
    PATTERN110 : 6,
    PATTERN111 : 7
  };

  //---------------------------------------------------------------------
  // QRUtil
  //---------------------------------------------------------------------

  var QRUtil = function() {

    var PATTERN_POSITION_TABLE = [
      [],
      [6, 18],
      [6, 22],
      [6, 26],
      [6, 30],
      [6, 34],
      [6, 22, 38],
      [6, 24, 42],
      [6, 26, 46],
      [6, 28, 50],
      [6, 30, 54],
      [6, 32, 58],
      [6, 34, 62],
      [6, 26, 46, 66],
      [6, 26, 48, 70],
      [6, 26, 50, 74],
      [6, 30, 54, 78],
      [6, 30, 56, 82],
      [6, 30, 58, 86],
      [6, 34, 62, 90],
      [6, 28, 50, 72, 94],
      [6, 26, 50, 74, 98],
      [6, 30, 54, 78, 102],
      [6, 28, 54, 80, 106],
      [6, 32, 58, 84, 110],
      [6, 30, 58, 86, 114],
      [6, 34, 62, 90, 118],
      [6, 26, 50, 74, 98, 122],
      [6, 30, 54, 78, 102, 126],
      [6, 26, 52, 78, 104, 130],
      [6, 30, 56, 82, 108, 134],
      [6, 34, 60, 86, 112, 138],
      [6, 30, 58, 86, 114, 142],
      [6, 34, 62, 90, 118, 146],
      [6, 30, 54, 78, 102, 126, 150],
      [6, 24, 50, 76, 102, 128, 154],
      [6, 28, 54, 80, 106, 132, 158],
      [6, 32, 58, 84, 110, 136, 162],
      [6, 26, 54, 82, 110, 138, 166],
      [6, 30, 58, 86, 114, 142, 170]
    ];
    var G15 = (1 << 10) | (1 << 8) | (1 << 5) | (1 << 4) | (1 << 2) | (1 << 1) | (1 << 0);
    var G18 = (1 << 12) | (1 << 11) | (1 << 10) | (1 << 9) | (1 << 8) | (1 << 5) | (1 << 2) | (1 << 0);
    var G15_MASK = (1 << 14) | (1 << 12) | (1 << 10) | (1 << 4) | (1 << 1);

    var _this = {};

    var getBCHDigit = function(data) {
      var digit = 0;
      while (data != 0) {
        digit += 1;
        data >>>= 1;
      }
      return digit;
    };

    _this.getBCHTypeInfo = function(data) {
      var d = data << 10;
      while (getBCHDigit(d) - getBCHDigit(G15) >= 0) {
        d ^= (G15 << (getBCHDigit(d) - getBCHDigit(G15) ) );
      }
      return ( (data << 10) | d) ^ G15_MASK;
    };

    _this.getBCHTypeNumber = function(data) {
      var d = data << 12;
      while (getBCHDigit(d) - getBCHDigit(G18) >= 0) {
        d ^= (G18 << (getBCHDigit(d) - getBCHDigit(G18) ) );
      }
      return (data << 12) | d;
    };

    _this.getPatternPosition = function(typeNumber) {
      return PATTERN_POSITION_TABLE[typeNumber - 1];
    };

    _this.getMaskFunction = function(maskPattern) {

      switch (maskPattern) {

      case QRMaskPattern.PATTERN000 :
        return function(i, j) { return (i + j) % 2 == 0; };
      case QRMaskPattern.PATTERN001 :
        return function(i, j) { return i % 2 == 0; };
      case QRMaskPattern.PATTERN010 :
        return function(i, j) { return j % 3 == 0; };
      case QRMaskPattern.PATTERN011 :
        return function(i, j) { return (i + j) % 3 == 0; };
      case QRMaskPattern.PATTERN100 :
        return function(i, j) { return (Math.floor(i / 2) + Math.floor(j / 3) ) % 2 == 0; };
      case QRMaskPattern.PATTERN101 :
        return function(i, j) { return (i * j) % 2 + (i * j) % 3 == 0; };
      case QRMaskPattern.PATTERN110 :
        return function(i, j) { return ( (i * j) % 2 + (i * j) % 3) % 2 == 0; };
      case QRMaskPattern.PATTERN111 :
        return function(i, j) { return ( (i * j) % 3 + (i + j) % 2) % 2 == 0; };

      default :
        throw 'bad maskPattern:' + maskPattern;
      }
    };

    _this.getErrorCorrectPolynomial = function(errorCorrectLength) {
      var a = qrPolynomial([1], 0);
      for (var i = 0; i < errorCorrectLength; i += 1) {
        a = a.multiply(qrPolynomial([1, QRMath.gexp(i)], 0) );
      }
      return a;
    };

    _this.getLengthInBits = function(mode, type) {

      if (1 <= type && type < 10) {

        // 1 - 9

        switch(mode) {
        case QRMode.MODE_NUMBER    : return 10;
        case QRMode.MODE_ALPHA_NUM : return 9;
        case QRMode.MODE_8BIT_BYTE : return 8;
        case QRMode.MODE_KANJI     : return 8;
        default :
          throw 'mode:' + mode;
        }

      } else if (type < 27) {

        // 10 - 26

        switch(mode) {
        case QRMode.MODE_NUMBER    : return 12;
        case QRMode.MODE_ALPHA_NUM : return 11;
        case QRMode.MODE_8BIT_BYTE : return 16;
        case QRMode.MODE_KANJI     : return 10;
        default :
          throw 'mode:' + mode;
        }

      } else if (type < 41) {

        // 27 - 40

        switch(mode) {
        case QRMode.MODE_NUMBER    : return 14;
        case QRMode.MODE_ALPHA_NUM : return 13;
        case QRMode.MODE_8BIT_BYTE : return 16;
        case QRMode.MODE_KANJI     : return 12;
        default :
          throw 'mode:' + mode;
        }

      } else {
        throw 'type:' + type;
      }
    };

    _this.getLostPoint = function(qrcode) {

      var moduleCount = qrcode.getModuleCount();

      var lostPoint = 0;

      // LEVEL1

      for (var row = 0; row < moduleCount; row += 1) {
        for (var col = 0; col < moduleCount; col += 1) {

          var sameCount = 0;
          var dark = qrcode.isDark(row, col);

          for (var r = -1; r <= 1; r += 1) {

            if (row + r < 0 || moduleCount <= row + r) {
              continue;
            }

            for (var c = -1; c <= 1; c += 1) {

              if (col + c < 0 || moduleCount <= col + c) {
                continue;
              }

              if (r == 0 && c == 0) {
                continue;
              }

              if (dark == qrcode.isDark(row + r, col + c) ) {
                sameCount += 1;
              }
            }
          }

          if (sameCount > 5) {
            lostPoint += (3 + sameCount - 5);
          }
        }
      };

      // LEVEL2

      for (var row = 0; row < moduleCount - 1; row += 1) {
        for (var col = 0; col < moduleCount - 1; col += 1) {
          var count = 0;
          if (qrcode.isDark(row, col) ) count += 1;
          if (qrcode.isDark(row + 1, col) ) count += 1;
          if (qrcode.isDark(row, col + 1) ) count += 1;
          if (qrcode.isDark(row + 1, col + 1) ) count += 1;
          if (count == 0 || count == 4) {
            lostPoint += 3;
          }
        }
      }

      // LEVEL3

      for (var row = 0; row < moduleCount; row += 1) {
        for (var col = 0; col < moduleCount - 6; col += 1) {
          if (qrcode.isDark(row, col)
              && !qrcode.isDark(row, col + 1)
              &&  qrcode.isDark(row, col + 2)
              &&  qrcode.isDark(row, col + 3)
              &&  qrcode.isDark(row, col + 4)
              && !qrcode.isDark(row, col + 5)
              &&  qrcode.isDark(row, col + 6) ) {
            lostPoint += 40;
          }
        }
      }

      for (var col = 0; col < moduleCount; col += 1) {
        for (var row = 0; row < moduleCount - 6; row += 1) {
          if (qrcode.isDark(row, col)
              && !qrcode.isDark(row + 1, col)
              &&  qrcode.isDark(row + 2, col)
              &&  qrcode.isDark(row + 3, col)
              &&  qrcode.isDark(row + 4, col)
              && !qrcode.isDark(row + 5, col)
              &&  qrcode.isDark(row + 6, col) ) {
            lostPoint += 40;
          }
        }
      }

      // LEVEL4

      var darkCount = 0;

      for (var col = 0; col < moduleCount; col += 1) {
        for (var row = 0; row < moduleCount; row += 1) {
          if (qrcode.isDark(row, col) ) {
            darkCount += 1;
          }
        }
      }

      var ratio = Math.abs(100 * darkCount / moduleCount / moduleCount - 50) / 5;
      lostPoint += ratio * 10;

      return lostPoint;
    };

    return _this;
  }();

  //---------------------------------------------------------------------
  // QRMath
  //---------------------------------------------------------------------

  var QRMath = function() {

    var EXP_TABLE = new Array(256);
    var LOG_TABLE = new Array(256);

    // initialize tables
    for (var i = 0; i < 8; i += 1) {
      EXP_TABLE[i] = 1 << i;
    }
    for (var i = 8; i < 256; i += 1) {
      EXP_TABLE[i] = EXP_TABLE[i - 4]
        ^ EXP_TABLE[i - 5]
        ^ EXP_TABLE[i - 6]
        ^ EXP_TABLE[i - 8];
    }
    for (var i = 0; i < 255; i += 1) {
      LOG_TABLE[EXP_TABLE[i] ] = i;
    }

    var _this = {};

    _this.glog = function(n) {

      if (n < 1) {
        throw 'glog(' + n + ')';
      }

      return LOG_TABLE[n];
    };

    _this.gexp = function(n) {

      while (n < 0) {
        n += 255;
      }

      while (n >= 256) {
        n -= 255;
      }

      return EXP_TABLE[n];
    };

    return _this;
  }();

  //---------------------------------------------------------------------
  // qrPolynomial
  //---------------------------------------------------------------------

  function qrPolynomial(num, shift) {

    if (typeof num.length == 'undefined') {
      throw num.length + '/' + shift;
    }

    var _num = function() {
      var offset = 0;
      while (offset < num.length && num[offset] == 0) {
        offset += 1;
      }
      var _num = new Array(num.length - offset + shift);
      for (var i = 0; i < num.length - offset; i += 1) {
        _num[i] = num[i + offset];
      }
      return _num;
    }();

    var _this = {};

    _this.getAt = function(index) {
      return _num[index];
    };

    _this.getLength = function() {
      return _num.length;
    };

    _this.multiply = function(e) {

      var num = new Array(_this.getLength() + e.getLength() - 1);

      for (var i = 0; i < _this.getLength(); i += 1) {
        for (var j = 0; j < e.getLength(); j += 1) {
          num[i + j] ^= QRMath.gexp(QRMath.glog(_this.getAt(i) ) + QRMath.glog(e.getAt(j) ) );
        }
      }

      return qrPolynomial(num, 0);
    };

    _this.mod = function(e) {

      if (_this.getLength() - e.getLength() < 0) {
        return _this;
      }

      var ratio = QRMath.glog(_this.getAt(0) ) - QRMath.glog(e.getAt(0) );

      var num = new Array(_this.getLength() );
      for (var i = 0; i < _this.getLength(); i += 1) {
        num[i] = _this.getAt(i);
      }

      for (var i = 0; i < e.getLength(); i += 1) {
        num[i] ^= QRMath.gexp(QRMath.glog(e.getAt(i) ) + ratio);
      }

      // recursive call
      return qrPolynomial(num, 0).mod(e);
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // QRRSBlock
  //---------------------------------------------------------------------

  var QRRSBlock = function() {

    var RS_BLOCK_TABLE = [

      // L
      // M
      // Q
      // H

      // 1
      [1, 26, 19],
      [1, 26, 16],
      [1, 26, 13],
      [1, 26, 9],

      // 2
      [1, 44, 34],
      [1, 44, 28],
      [1, 44, 22],
      [1, 44, 16],

      // 3
      [1, 70, 55],
      [1, 70, 44],
      [2, 35, 17],
      [2, 35, 13],

      // 4
      [1, 100, 80],
      [2, 50, 32],
      [2, 50, 24],
      [4, 25, 9],

      // 5
      [1, 134, 108],
      [2, 67, 43],
      [2, 33, 15, 2, 34, 16],
      [2, 33, 11, 2, 34, 12],

      // 6
      [2, 86, 68],
      [4, 43, 27],
      [4, 43, 19],
      [4, 43, 15],

      // 7
      [2, 98, 78],
      [4, 49, 31],
      [2, 32, 14, 4, 33, 15],
      [4, 39, 13, 1, 40, 14],

      // 8
      [2, 121, 97],
      [2, 60, 38, 2, 61, 39],
      [4, 40, 18, 2, 41, 19],
      [4, 40, 14, 2, 41, 15],

      // 9
      [2, 146, 116],
      [3, 58, 36, 2, 59, 37],
      [4, 36, 16, 4, 37, 17],
      [4, 36, 12, 4, 37, 13],

      // 10
      [2, 86, 68, 2, 87, 69],
      [4, 69, 43, 1, 70, 44],
      [6, 43, 19, 2, 44, 20],
      [6, 43, 15, 2, 44, 16],

      // 11
      [4, 101, 81],
      [1, 80, 50, 4, 81, 51],
      [4, 50, 22, 4, 51, 23],
      [3, 36, 12, 8, 37, 13],

      // 12
      [2, 116, 92, 2, 117, 93],
      [6, 58, 36, 2, 59, 37],
      [4, 46, 20, 6, 47, 21],
      [7, 42, 14, 4, 43, 15],

      // 13
      [4, 133, 107],
      [8, 59, 37, 1, 60, 38],
      [8, 44, 20, 4, 45, 21],
      [12, 33, 11, 4, 34, 12],

      // 14
      [3, 145, 115, 1, 146, 116],
      [4, 64, 40, 5, 65, 41],
      [11, 36, 16, 5, 37, 17],
      [11, 36, 12, 5, 37, 13],

      // 15
      [5, 109, 87, 1, 110, 88],
      [5, 65, 41, 5, 66, 42],
      [5, 54, 24, 7, 55, 25],
      [11, 36, 12, 7, 37, 13],

      // 16
      [5, 122, 98, 1, 123, 99],
      [7, 73, 45, 3, 74, 46],
      [15, 43, 19, 2, 44, 20],
      [3, 45, 15, 13, 46, 16],

      // 17
      [1, 135, 107, 5, 136, 108],
      [10, 74, 46, 1, 75, 47],
      [1, 50, 22, 15, 51, 23],
      [2, 42, 14, 17, 43, 15],

      // 18
      [5, 150, 120, 1, 151, 121],
      [9, 69, 43, 4, 70, 44],
      [17, 50, 22, 1, 51, 23],
      [2, 42, 14, 19, 43, 15],

      // 19
      [3, 141, 113, 4, 142, 114],
      [3, 70, 44, 11, 71, 45],
      [17, 47, 21, 4, 48, 22],
      [9, 39, 13, 16, 40, 14],

      // 20
      [3, 135, 107, 5, 136, 108],
      [3, 67, 41, 13, 68, 42],
      [15, 54, 24, 5, 55, 25],
      [15, 43, 15, 10, 44, 16],

      // 21
      [4, 144, 116, 4, 145, 117],
      [17, 68, 42],
      [17, 50, 22, 6, 51, 23],
      [19, 46, 16, 6, 47, 17],

      // 22
      [2, 139, 111, 7, 140, 112],
      [17, 74, 46],
      [7, 54, 24, 16, 55, 25],
      [34, 37, 13],

      // 23
      [4, 151, 121, 5, 152, 122],
      [4, 75, 47, 14, 76, 48],
      [11, 54, 24, 14, 55, 25],
      [16, 45, 15, 14, 46, 16],

      // 24
      [6, 147, 117, 4, 148, 118],
      [6, 73, 45, 14, 74, 46],
      [11, 54, 24, 16, 55, 25],
      [30, 46, 16, 2, 47, 17],

      // 25
      [8, 132, 106, 4, 133, 107],
      [8, 75, 47, 13, 76, 48],
      [7, 54, 24, 22, 55, 25],
      [22, 45, 15, 13, 46, 16],

      // 26
      [10, 142, 114, 2, 143, 115],
      [19, 74, 46, 4, 75, 47],
      [28, 50, 22, 6, 51, 23],
      [33, 46, 16, 4, 47, 17],

      // 27
      [8, 152, 122, 4, 153, 123],
      [22, 73, 45, 3, 74, 46],
      [8, 53, 23, 26, 54, 24],
      [12, 45, 15, 28, 46, 16],

      // 28
      [3, 147, 117, 10, 148, 118],
      [3, 73, 45, 23, 74, 46],
      [4, 54, 24, 31, 55, 25],
      [11, 45, 15, 31, 46, 16],

      // 29
      [7, 146, 116, 7, 147, 117],
      [21, 73, 45, 7, 74, 46],
      [1, 53, 23, 37, 54, 24],
      [19, 45, 15, 26, 46, 16],

      // 30
      [5, 145, 115, 10, 146, 116],
      [19, 75, 47, 10, 76, 48],
      [15, 54, 24, 25, 55, 25],
      [23, 45, 15, 25, 46, 16],

      // 31
      [13, 145, 115, 3, 146, 116],
      [2, 74, 46, 29, 75, 47],
      [42, 54, 24, 1, 55, 25],
      [23, 45, 15, 28, 46, 16],

      // 32
      [17, 145, 115],
      [10, 74, 46, 23, 75, 47],
      [10, 54, 24, 35, 55, 25],
      [19, 45, 15, 35, 46, 16],

      // 33
      [17, 145, 115, 1, 146, 116],
      [14, 74, 46, 21, 75, 47],
      [29, 54, 24, 19, 55, 25],
      [11, 45, 15, 46, 46, 16],

      // 34
      [13, 145, 115, 6, 146, 116],
      [14, 74, 46, 23, 75, 47],
      [44, 54, 24, 7, 55, 25],
      [59, 46, 16, 1, 47, 17],

      // 35
      [12, 151, 121, 7, 152, 122],
      [12, 75, 47, 26, 76, 48],
      [39, 54, 24, 14, 55, 25],
      [22, 45, 15, 41, 46, 16],

      // 36
      [6, 151, 121, 14, 152, 122],
      [6, 75, 47, 34, 76, 48],
      [46, 54, 24, 10, 55, 25],
      [2, 45, 15, 64, 46, 16],

      // 37
      [17, 152, 122, 4, 153, 123],
      [29, 74, 46, 14, 75, 47],
      [49, 54, 24, 10, 55, 25],
      [24, 45, 15, 46, 46, 16],

      // 38
      [4, 152, 122, 18, 153, 123],
      [13, 74, 46, 32, 75, 47],
      [48, 54, 24, 14, 55, 25],
      [42, 45, 15, 32, 46, 16],

      // 39
      [20, 147, 117, 4, 148, 118],
      [40, 75, 47, 7, 76, 48],
      [43, 54, 24, 22, 55, 25],
      [10, 45, 15, 67, 46, 16],

      // 40
      [19, 148, 118, 6, 149, 119],
      [18, 75, 47, 31, 76, 48],
      [34, 54, 24, 34, 55, 25],
      [20, 45, 15, 61, 46, 16]
    ];

    var qrRSBlock = function(totalCount, dataCount) {
      var _this = {};
      _this.totalCount = totalCount;
      _this.dataCount = dataCount;
      return _this;
    };

    var _this = {};

    var getRsBlockTable = function(typeNumber, errorCorrectionLevel) {

      switch(errorCorrectionLevel) {
      case QRErrorCorrectionLevel.L :
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 0];
      case QRErrorCorrectionLevel.M :
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 1];
      case QRErrorCorrectionLevel.Q :
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 2];
      case QRErrorCorrectionLevel.H :
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 3];
      default :
        return undefined;
      }
    };

    _this.getRSBlocks = function(typeNumber, errorCorrectionLevel) {

      var rsBlock = getRsBlockTable(typeNumber, errorCorrectionLevel);

      if (typeof rsBlock == 'undefined') {
        throw 'bad rs block @ typeNumber:' + typeNumber +
            '/errorCorrectionLevel:' + errorCorrectionLevel;
      }

      var length = rsBlock.length / 3;

      var list = [];

      for (var i = 0; i < length; i += 1) {

        var count = rsBlock[i * 3 + 0];
        var totalCount = rsBlock[i * 3 + 1];
        var dataCount = rsBlock[i * 3 + 2];

        for (var j = 0; j < count; j += 1) {
          list.push(qrRSBlock(totalCount, dataCount) );
        }
      }

      return list;
    };

    return _this;
  }();

  //---------------------------------------------------------------------
  // qrBitBuffer
  //---------------------------------------------------------------------

  var qrBitBuffer = function() {

    var _buffer = [];
    var _length = 0;

    var _this = {};

    _this.getBuffer = function() {
      return _buffer;
    };

    _this.getAt = function(index) {
      var bufIndex = Math.floor(index / 8);
      return ( (_buffer[bufIndex] >>> (7 - index % 8) ) & 1) == 1;
    };

    _this.put = function(num, length) {
      for (var i = 0; i < length; i += 1) {
        _this.putBit( ( (num >>> (length - i - 1) ) & 1) == 1);
      }
    };

    _this.getLengthInBits = function() {
      return _length;
    };

    _this.putBit = function(bit) {

      var bufIndex = Math.floor(_length / 8);
      if (_buffer.length <= bufIndex) {
        _buffer.push(0);
      }

      if (bit) {
        _buffer[bufIndex] |= (0x80 >>> (_length % 8) );
      }

      _length += 1;
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // qrNumber
  //---------------------------------------------------------------------

  var qrNumber = function(data) {

    var _mode = QRMode.MODE_NUMBER;
    var _data = data;

    var _this = {};

    _this.getMode = function() {
      return _mode;
    };

    _this.getLength = function(buffer) {
      return _data.length;
    };

    _this.write = function(buffer) {

      var data = _data;

      var i = 0;

      while (i + 2 < data.length) {
        buffer.put(strToNum(data.substring(i, i + 3) ), 10);
        i += 3;
      }

      if (i < data.length) {
        if (data.length - i == 1) {
          buffer.put(strToNum(data.substring(i, i + 1) ), 4);
        } else if (data.length - i == 2) {
          buffer.put(strToNum(data.substring(i, i + 2) ), 7);
        }
      }
    };

    var strToNum = function(s) {
      var num = 0;
      for (var i = 0; i < s.length; i += 1) {
        num = num * 10 + chatToNum(s.charAt(i) );
      }
      return num;
    };

    var chatToNum = function(c) {
      if ('0' <= c && c <= '9') {
        return c.charCodeAt(0) - '0'.charCodeAt(0);
      }
      throw 'illegal char :' + c;
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // qrAlphaNum
  //---------------------------------------------------------------------

  var qrAlphaNum = function(data) {

    var _mode = QRMode.MODE_ALPHA_NUM;
    var _data = data;

    var _this = {};

    _this.getMode = function() {
      return _mode;
    };

    _this.getLength = function(buffer) {
      return _data.length;
    };

    _this.write = function(buffer) {

      var s = _data;

      var i = 0;

      while (i + 1 < s.length) {
        buffer.put(
          getCode(s.charAt(i) ) * 45 +
          getCode(s.charAt(i + 1) ), 11);
        i += 2;
      }

      if (i < s.length) {
        buffer.put(getCode(s.charAt(i) ), 6);
      }
    };

    var getCode = function(c) {

      if ('0' <= c && c <= '9') {
        return c.charCodeAt(0) - '0'.charCodeAt(0);
      } else if ('A' <= c && c <= 'Z') {
        return c.charCodeAt(0) - 'A'.charCodeAt(0) + 10;
      } else {
        switch (c) {
        case ' ' : return 36;
        case '$' : return 37;
        case '%' : return 38;
        case '*' : return 39;
        case '+' : return 40;
        case '-' : return 41;
        case '.' : return 42;
        case '/' : return 43;
        case ':' : return 44;
        default :
          throw 'illegal char :' + c;
        }
      }
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // qr8BitByte
  //---------------------------------------------------------------------

  var qr8BitByte = function(data) {

    var _mode = QRMode.MODE_8BIT_BYTE;
    var _data = data;
    var _bytes = qrcode.stringToBytes(data);

    var _this = {};

    _this.getMode = function() {
      return _mode;
    };

    _this.getLength = function(buffer) {
      return _bytes.length;
    };

    _this.write = function(buffer) {
      for (var i = 0; i < _bytes.length; i += 1) {
        buffer.put(_bytes[i], 8);
      }
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // qrKanji
  //---------------------------------------------------------------------

  var qrKanji = function(data) {

    var _mode = QRMode.MODE_KANJI;
    var _data = data;

    var stringToBytes = qrcode.stringToBytesFuncs['SJIS'];
    if (!stringToBytes) {
      throw 'sjis not supported.';
    }
    !function(c, code) {
      // self test for sjis support.
      var test = stringToBytes(c);
      if (test.length != 2 || ( (test[0] << 8) | test[1]) != code) {
        throw 'sjis not supported.';
      }
    }('\u53cb', 0x9746);

    var _bytes = stringToBytes(data);

    var _this = {};

    _this.getMode = function() {
      return _mode;
    };

    _this.getLength = function(buffer) {
      return ~~(_bytes.length / 2);
    };

    _this.write = function(buffer) {

      var data = _bytes;

      var i = 0;

      while (i + 1 < data.length) {

        var c = ( (0xff & data[i]) << 8) | (0xff & data[i + 1]);

        if (0x8140 <= c && c <= 0x9FFC) {
          c -= 0x8140;
        } else if (0xE040 <= c && c <= 0xEBBF) {
          c -= 0xC140;
        } else {
          throw 'illegal char at ' + (i + 1) + '/' + c;
        }

        c = ( (c >>> 8) & 0xff) * 0xC0 + (c & 0xff);

        buffer.put(c, 13);

        i += 2;
      }

      if (i < data.length) {
        throw 'illegal char at ' + (i + 1);
      }
    };

    return _this;
  };

  //=====================================================================
  // GIF Support etc.
  //

  //---------------------------------------------------------------------
  // byteArrayOutputStream
  //---------------------------------------------------------------------

  var byteArrayOutputStream = function() {

    var _bytes = [];

    var _this = {};

    _this.writeByte = function(b) {
      _bytes.push(b & 0xff);
    };

    _this.writeShort = function(i) {
      _this.writeByte(i);
      _this.writeByte(i >>> 8);
    };

    _this.writeBytes = function(b, off, len) {
      off = off || 0;
      len = len || b.length;
      for (var i = 0; i < len; i += 1) {
        _this.writeByte(b[i + off]);
      }
    };

    _this.writeString = function(s) {
      for (var i = 0; i < s.length; i += 1) {
        _this.writeByte(s.charCodeAt(i) );
      }
    };

    _this.toByteArray = function() {
      return _bytes;
    };

    _this.toString = function() {
      var s = '';
      s += '[';
      for (var i = 0; i < _bytes.length; i += 1) {
        if (i > 0) {
          s += ',';
        }
        s += _bytes[i];
      }
      s += ']';
      return s;
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // base64EncodeOutputStream
  //---------------------------------------------------------------------

  var base64EncodeOutputStream = function() {

    var _buffer = 0;
    var _buflen = 0;
    var _length = 0;
    var _base64 = '';

    var _this = {};

    var writeEncoded = function(b) {
      _base64 += String.fromCharCode(encode(b & 0x3f) );
    };

    var encode = function(n) {
      if (n < 0) {
        // error.
      } else if (n < 26) {
        return 0x41 + n;
      } else if (n < 52) {
        return 0x61 + (n - 26);
      } else if (n < 62) {
        return 0x30 + (n - 52);
      } else if (n == 62) {
        return 0x2b;
      } else if (n == 63) {
        return 0x2f;
      }
      throw 'n:' + n;
    };

    _this.writeByte = function(n) {

      _buffer = (_buffer << 8) | (n & 0xff);
      _buflen += 8;
      _length += 1;

      while (_buflen >= 6) {
        writeEncoded(_buffer >>> (_buflen - 6) );
        _buflen -= 6;
      }
    };

    _this.flush = function() {

      if (_buflen > 0) {
        writeEncoded(_buffer << (6 - _buflen) );
        _buffer = 0;
        _buflen = 0;
      }

      if (_length % 3 != 0) {
        // padding
        var padlen = 3 - _length % 3;
        for (var i = 0; i < padlen; i += 1) {
          _base64 += '=';
        }
      }
    };

    _this.toString = function() {
      return _base64;
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // base64DecodeInputStream
  //---------------------------------------------------------------------

  var base64DecodeInputStream = function(str) {

    var _str = str;
    var _pos = 0;
    var _buffer = 0;
    var _buflen = 0;

    var _this = {};

    _this.read = function() {

      while (_buflen < 8) {

        if (_pos >= _str.length) {
          if (_buflen == 0) {
            return -1;
          }
          throw 'unexpected end of file./' + _buflen;
        }

        var c = _str.charAt(_pos);
        _pos += 1;

        if (c == '=') {
          _buflen = 0;
          return -1;
        } else if (c.match(/^\s$/) ) {
          // ignore if whitespace.
          continue;
        }

        _buffer = (_buffer << 6) | decode(c.charCodeAt(0) );
        _buflen += 6;
      }

      var n = (_buffer >>> (_buflen - 8) ) & 0xff;
      _buflen -= 8;
      return n;
    };

    var decode = function(c) {
      if (0x41 <= c && c <= 0x5a) {
        return c - 0x41;
      } else if (0x61 <= c && c <= 0x7a) {
        return c - 0x61 + 26;
      } else if (0x30 <= c && c <= 0x39) {
        return c - 0x30 + 52;
      } else if (c == 0x2b) {
        return 62;
      } else if (c == 0x2f) {
        return 63;
      } else {
        throw 'c:' + c;
      }
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // gifImage (B/W)
  //---------------------------------------------------------------------

  var gifImage = function(width, height) {

    var _width = width;
    var _height = height;
    var _data = new Array(width * height);

    var _this = {};

    _this.setPixel = function(x, y, pixel) {
      _data[y * _width + x] = pixel;
    };

    _this.write = function(out) {

      //---------------------------------
      // GIF Signature

      out.writeString('GIF87a');

      //---------------------------------
      // Screen Descriptor

      out.writeShort(_width);
      out.writeShort(_height);

      out.writeByte(0x80); // 2bit
      out.writeByte(0);
      out.writeByte(0);

      //---------------------------------
      // Global Color Map

      // black
      out.writeByte(0x00);
      out.writeByte(0x00);
      out.writeByte(0x00);

      // white
      out.writeByte(0xff);
      out.writeByte(0xff);
      out.writeByte(0xff);

      //---------------------------------
      // Image Descriptor

      out.writeString(',');
      out.writeShort(0);
      out.writeShort(0);
      out.writeShort(_width);
      out.writeShort(_height);
      out.writeByte(0);

      //---------------------------------
      // Local Color Map

      //---------------------------------
      // Raster Data

      var lzwMinCodeSize = 2;
      var raster = getLZWRaster(lzwMinCodeSize);

      out.writeByte(lzwMinCodeSize);

      var offset = 0;

      while (raster.length - offset > 255) {
        out.writeByte(255);
        out.writeBytes(raster, offset, 255);
        offset += 255;
      }

      out.writeByte(raster.length - offset);
      out.writeBytes(raster, offset, raster.length - offset);
      out.writeByte(0x00);

      //---------------------------------
      // GIF Terminator
      out.writeString(';');
    };

    var bitOutputStream = function(out) {

      var _out = out;
      var _bitLength = 0;
      var _bitBuffer = 0;

      var _this = {};

      _this.write = function(data, length) {

        if ( (data >>> length) != 0) {
          throw 'length over';
        }

        while (_bitLength + length >= 8) {
          _out.writeByte(0xff & ( (data << _bitLength) | _bitBuffer) );
          length -= (8 - _bitLength);
          data >>>= (8 - _bitLength);
          _bitBuffer = 0;
          _bitLength = 0;
        }

        _bitBuffer = (data << _bitLength) | _bitBuffer;
        _bitLength = _bitLength + length;
      };

      _this.flush = function() {
        if (_bitLength > 0) {
          _out.writeByte(_bitBuffer);
        }
      };

      return _this;
    };

    var getLZWRaster = function(lzwMinCodeSize) {

      var clearCode = 1 << lzwMinCodeSize;
      var endCode = (1 << lzwMinCodeSize) + 1;
      var bitLength = lzwMinCodeSize + 1;

      // Setup LZWTable
      var table = lzwTable();

      for (var i = 0; i < clearCode; i += 1) {
        table.add(String.fromCharCode(i) );
      }
      table.add(String.fromCharCode(clearCode) );
      table.add(String.fromCharCode(endCode) );

      var byteOut = byteArrayOutputStream();
      var bitOut = bitOutputStream(byteOut);

      // clear code
      bitOut.write(clearCode, bitLength);

      var dataIndex = 0;

      var s = String.fromCharCode(_data[dataIndex]);
      dataIndex += 1;

      while (dataIndex < _data.length) {

        var c = String.fromCharCode(_data[dataIndex]);
        dataIndex += 1;

        if (table.contains(s + c) ) {

          s = s + c;

        } else {

          bitOut.write(table.indexOf(s), bitLength);

          if (table.size() < 0xfff) {

            if (table.size() == (1 << bitLength) ) {
              bitLength += 1;
            }

            table.add(s + c);
          }

          s = c;
        }
      }

      bitOut.write(table.indexOf(s), bitLength);

      // end code
      bitOut.write(endCode, bitLength);

      bitOut.flush();

      return byteOut.toByteArray();
    };

    var lzwTable = function() {

      var _map = {};
      var _size = 0;

      var _this = {};

      _this.add = function(key) {
        if (_this.contains(key) ) {
          throw 'dup key:' + key;
        }
        _map[key] = _size;
        _size += 1;
      };

      _this.size = function() {
        return _size;
      };

      _this.indexOf = function(key) {
        return _map[key];
      };

      _this.contains = function(key) {
        return typeof _map[key] != 'undefined';
      };

      return _this;
    };

    return _this;
  };

  var createDataURL = function(width, height, getPixel) {
    var gif = gifImage(width, height);
    for (var y = 0; y < height; y += 1) {
      for (var x = 0; x < width; x += 1) {
        gif.setPixel(x, y, getPixel(x, y) );
      }
    }

    var b = byteArrayOutputStream();
    gif.write(b);

    var base64 = base64EncodeOutputStream();
    var bytes = b.toByteArray();
    for (var i = 0; i < bytes.length; i += 1) {
      base64.writeByte(bytes[i]);
    }
    base64.flush();

    return 'data:image/gif;base64,' + base64;
  };

  //---------------------------------------------------------------------
  // returns qrcode function.

  return qrcode;
}();

// multibyte support
!function() {

  qrcode.stringToBytesFuncs['UTF-8'] = function(s) {
    // http://stackoverflow.com/questions/18729405/how-to-convert-utf8-string-to-byte-array
    function toUTF8Array(str) {
      var utf8 = [];
      for (var i=0; i < str.length; i++) {
        var charcode = str.charCodeAt(i);
        if (charcode < 0x80) utf8.push(charcode);
        else if (charcode < 0x800) {
          utf8.push(0xc0 | (charcode >> 6),
              0x80 | (charcode & 0x3f));
        }
        else if (charcode < 0xd800 || charcode >= 0xe000) {
          utf8.push(0xe0 | (charcode >> 12),
              0x80 | ((charcode>>6) & 0x3f),
              0x80 | (charcode & 0x3f));
        }
        // surrogate pair
        else {
          i++;
          // UTF-16 encodes 0x10000-0x10FFFF by
          // subtracting 0x10000 and splitting the
          // 20 bits of 0x0-0xFFFFF into two halves
          charcode = 0x10000 + (((charcode & 0x3ff)<<10)
            | (str.charCodeAt(i) & 0x3ff));
          utf8.push(0xf0 | (charcode >>18),
              0x80 | ((charcode>>12) & 0x3f),
              0x80 | ((charcode>>6) & 0x3f),
              0x80 | (charcode & 0x3f));
        }
      }
      return utf8;
    }
    return toUTF8Array(s);
  };

}();



  return { uraiHasilMcu_: typeof uraiHasilMcu_ === 'function' ? uraiHasilMcu_ : null, cocokKaryawanOcr_: typeof cocokKaryawanOcr_ === 'function' ? cocokKaryawanOcr_ : null, mcuTerdekatOcr_: typeof mcuTerdekatOcr_ === 'function' ? mcuTerdekatOcr_ : null, mcuAktif_: typeof mcuAktif_ === 'function' ? mcuAktif_ : null, doPost: typeof doPost === 'function' ? doPost : null, doGet: typeof doGet === 'function' ? doGet : null, setupAppEnvironment: typeof setupAppEnvironment === 'function' ? setupAppEnvironment : null, hariIniStr_: typeof hariIniStr_ === 'function' ? hariIniStr_ : null, tambahHari_: typeof tambahHari_ === 'function' ? tambahHari_ : null, tambahBulan_: typeof tambahBulan_ === 'function' ? tambahBulan_ : null, prosesAntrianNotif: typeof prosesAntrianNotif === 'function' ? prosesAntrianNotif : null };
};
