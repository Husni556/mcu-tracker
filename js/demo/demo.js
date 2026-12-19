/* demo.js — Server tiruan di peramban untuk MODE DEMO.
 * Menjalankan kode backend asli (backend.js) di atas GasMock, dengan DATA SINTETIS (bukan data karyawan asli).
 * Data demo tersimpan di localStorage peramban ini saja; tombol "Keluar demo" + reset menghapusnya. */
(function () {
  'use strict';
  var AWALAN = 'mcu_demo_v1_';
  var tunda = null, antre = {};
  var simpanan = {
    get: function (k) { try { return JSON.parse(localStorage.getItem(AWALAN + k) || 'null'); } catch (e) { return null; } },
    set: function (k, v) {
      antre[k] = v;
      if (tunda) return;
      tunda = setTimeout(function () {
        tunda = null;
        Object.keys(antre).forEach(function (x) { try { localStorage.setItem(AWALAN + x, JSON.stringify(antre[x])); } catch (e) { } });
        antre = {};
      }, 400);
    }
  };
  var log = [];
  var g = GasMock.buat({ simpanan: simpanan, log: function (s) { log.push(String(s)); } });
  var B = window.MCUBackend(g);

  function post(req) { return JSON.parse(B.doPost({ postData: { contents: JSON.stringify(req) } }).getContent()); }

  /* ---------- Data sintetis (nama & angka acak buatan, tidak mewakili orang sungguhan) */
  var acakN = 20260101;
  function acak() { acakN = (acakN * 1103515245 + 12345) % 2147483648; return acakN / 2147483648; }
  function pilih(a) { return a[Math.floor(acak() * a.length)]; }
  function antara(a, b) { return Math.round(a + acak() * (b - a)); }
  var DEPAN = ['Andi', 'Budi', 'Citra', 'Dewi', 'Eko', 'Fajar', 'Gilang', 'Hendra', 'Indah', 'Joko', 'Kurnia', 'Lestari', 'Made', 'Nanda', 'Oki', 'Putri', 'Rahmat', 'Sari', 'Taufik', 'Umar', 'Wahyu', 'Yusuf', 'Rizki', 'Agus', 'Bayu', 'Dimas', 'Fitri', 'Hasan', 'Irfan', 'Lina'];
  var BELAKANG = ['Pratama', 'Saputra', 'Wijaya', 'Hidayat', 'Kusuma', 'Siregar', 'Nugroho', 'Lubis', 'Santoso', 'Rahman', 'Setiawan', 'Halim', 'Putra', 'Gunawan', 'Firmansyah'];
  var JABATAN = { 'Civil Work': ['Operator Dump Truck', 'Operator Excavator', 'Foreman Civil', 'Helper'], 'Support Operation': ['Driver LV', 'Dispatcher', 'Operator Water Truck'], 'LV Maintenance': ['Mekanik LV', 'Tyreman'], Maintenance: ['Mekanik Alat Berat', 'Welder', 'Electrician'], HSE: ['Safety Officer', 'Paramedis'], 'HR & GA': ['Staf HR', 'Admin GA'], Finance: ['Staf Keuangan'] };
  var FU = { Gula: 'Kontrol gula darah ke dokter penyakit dalam', 'Tekanan Darah': 'Kontrol tekanan darah, ulang cek 2 minggu', Kolesterol: 'Diet rendah lemak, ulang profil lipid', THT: 'Pemeriksaan THT lanjutan (audiometri ulang)', Paru: 'Rontgen ulang & konsultasi paru', Mata: 'Pemeriksaan visus ke dokter mata', LP: 'Konsultasi gizi untuk lingkar perut' };

  function tglGeser(hari) { return B.tambahHari_(B.hariIniStr_(), hari); }
  function barisSintetis() {
    var rows = [], dept = Object.keys(JABATAN);
    for (var i = 0; i < 64; i++) {
      var d = i < 14 ? 'Civil Work' : pilih(dept), jk = acak() < 0.85 ? 'Laki-laki' : 'Perempuan';
      var umur = antara(21, 55), lahir = tglGeser(-umur * 365 - antara(0, 300));
      var hari = i % 8 === 0 ? -antara(2, 20) : -antara(5, 395), tgl = tglGeser(hari);
      var bmi = +(19 + acak() * 12).toFixed(1), gula = antara(78, 170), sis = antara(105, 155), dia = antara(65, 98), ldl = antara(80, 210), tc = antara(140, 290);
      var r = acak(), s1, sAkhir = '', fu = [];
      if (i % 8 === 0) { s1 = ''; }
      else if (r < 0.62) s1 = 'FIT';
      else if (r < 0.86) { s1 = 'FU'; var k = gula > 125 ? 'Gula' : sis > 140 ? 'Tekanan Darah' : ldl > 170 ? 'Kolesterol' : pilih(Object.keys(FU)); fu.push(FU[k]); if (acak() < 0.5) { fu.push('Hasil kontrol membaik'); sAkhir = 'FIT'; } }
      else if (r < 0.95) { s1 = 'TEMPORARY UNFIT'; fu.push(FU[pilih(['Gula', 'Tekanan Darah', 'Paru'])]); }
      else s1 = 'UNFIT';
      rows.push({
        NoID: String(70100 + i), Nama: pilih(DEPAN) + ' ' + pilih(BELAKANG), JenisKelamin: jk, TglLahir: lahir, GolDarah: pilih(['A', 'B', 'O', 'AB']),
        Jabatan: pilih(JABATAN[d]), Departemen: d, TglMCU: tgl, Kategori: acak() < 0.15 ? 'New Hire' : 'Renewal', TipeMCU: pilih(['A', 'B', 'B, Treadmill Test']),
        TempatMCU: pilih(['RS Pelita Kasih', 'RS Medika Sangatta', 'RS Pupuk Kaltim Prima']), Visus: pilih(['6/6', '6/6', '6/9', '6/12']),
        Merokok: acak() < 0.4 ? 'Ya' : 'Tidak', BMI: bmi, GulaDarah: gula, Sistolik: sis, Diastolik: dia, LDL: ldl, TotalKolesterol: tc,
        Audiometri: acak() < 0.1 ? 'Abnormal' : 'Normal', Spirometri: acak() < 0.08 ? 'Abnormal' : 'Normal', XRay: acak() < 0.06 ? 'Abnormal' : 'Normal',
        LabUrin: 'Normal', LabDarah: acak() < 0.1 ? 'Abnormal' : 'Normal', Status1: s1, StatusAkhir: sAkhir, FU: fu,
        TglVerif: s1 ? B.tambahHari_(tgl, 6) : '', Ket: sAkhir ? B.tambahHari_(tgl, 20) : ''
      });
    }
    return rows;
  }

  function semai() {
    var p = g.PropertiesService.getScriptProperties();
    var tpl = g.DriveApp.createFolder('Template');
    p.setProperties({ TEMPLATE_SURAT_FIT: tpl.createFile(g.Utilities.newBlob('x')).getId(), TEMPLATE_KUARTAL: tpl.createFile(g.Utilities.newBlob('x')).getId() });
    B.setupAppEnvironment();
    var sandi = (log.filter(function (l) { return /Kata sandi/.test(l); })[0] || '').split(': ').pop().trim();
    var r = post({ action: 'auth.darurat', payload: { user: 'darurat', sandi: sandi } });
    if (!r.ok) throw new Error('Semai demo gagal: ' + (r.error && r.error.message));
    var tok = r.data.token;
    post({ action: 'set.pengguna', token: tok, payload: { data: { Email: 'atasan.civil@triwisnna.com', Nama: 'Atasan Civil Work (demo)', Peran: 'Atasan', DepartemenDipantau: 'Civil Work', NoWA: '081200000000' } } });
    post({ action: 'set.profil', token: tok, payload: { data: { NamaPJO: 'Nama PJO (demo)', DibuatNama: 'dr. Contoh (demo)', DiketahuiNama: 'Nama HSE (demo)', DisetujuiNama: 'Nama PJO (demo)', SuratFitNama: 'dr. Contoh (demo)', Alamat: 'Alamat kantor (demo)' } } });
    r = post({ action: 'impor.simpan', token: tok, payload: { rows: barisSintetis() } });
    if (!r.ok) console.warn('Semai impor demo:', r.error);
    p.setProperty('DEMO_SANDI', sandi);
    post({ action: 'auth.keluar', token: tok, payload: {} });
  }
  if (!g.PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID')) semai();

  var DOK = { 'dok.suratFit': 1, 'dok.kuartal': 1 };
  /* Contoh teks scan (fiktif) untuk mencoba "Baca dari scan" tanpa Google Drive */
  var CONTOH_SCAN = ['KLINIK CONTOH SEHAT', 'HASIL MEDICAL CHECK UP', 'Nama : Pasien Contoh', 'Tanggal Pemeriksaan : 14/11/2026',
    'Tinggi Badan : 168 cm', 'Berat Badan : 74 kg', 'Tekanan Darah : 132 / 84 mmHg', 'Visus : 6/6 OD 6/6 OS', 'Riwayat Merokok : Tidak',
    'Glukosa Darah Sewaktu 118 mg/dL 70 - 140', 'Kolesterol Total 212 mg/dL < 200', 'HDL Kolesterol 48 mg/dL', 'LDL Kolesterol 141 mg/dL < 130',
    'Audiometri : Normal', 'Spirometri : Normal', 'Rontgen Thorax : Cor dan pulmo dalam batas normal', 'Urinalisa : Dalam batas normal', 'Hematologi : Normal'].join('\n');
  function jawab(req) {
    if (req.action === 'ocr.baca') {
      var daftar = (post({ action: 'karyawan.list', token: req.token, payload: {} }).data || []), k0 = daftar[0] || {};
      var teks = CONTOH_SCAN.replace('Nama : Pasien Contoh', 'Nama : ' + (k0.Nama || 'Pasien Contoh') + '\nID Karyawan : ' + (k0.NoID || '-'));
      var hasil = B.uraiHasilMcu_(teks), kc = B.cocokKaryawanOcr_(hasil.identitas, daftar), ms = null;
      try { ms = B.mcuTerdekatOcr_(kc.cocok, hasil.nilai.TglMCU, B.mcuAktif_()); } catch (e) { }
      return { ok: true, data: { nilai: hasil.nilai, sumber: hasil.sumber, jumlah: hasil.jumlah, karyawan: kc, mcuSama: ms, teks: '[Mode demo: berkas Anda tidak dibaca. Ini contoh teks scan fiktif atas nama karyawan pertama di daftar.]\n\n' + teks } };
    }
    if (DOK[req.action]) return { ok: false, error: { code: 'DEMO', message: 'Mode demo: pembuatan PDF/Word lewat Google Docs hanya berjalan di server asli. Pratinjau dan Cetak tetap bisa dipakai.' } };
    var nAwal = g.__hitung.email.length, res = post(req);
    if (req.action === 'auth.otpMinta' && res.ok && g.__hitung.email.length > nAwal) {
      var m = (g.__hitung.email[g.__hitung.email.length - 1].subject || '').match(/(\d{6})/);
      if (m) res.data = Object.assign({}, res.data, { demoKode: m[1] });
    }
    if (req.action === 'auth.otpMinta' && !res.ok && res.error && res.error.code === 'RATE_LIMIT') {   /* demo: tampilkan lagi kode terakhir */
      var em = String((req.payload || {}).email || '').trim().toLowerCase(), terakhir = g.__hitung.email.filter(function (x) { return String(x.to).toLowerCase() === em; }).pop();
      var mk = terakhir && (terakhir.subject || '').match(/(\d{6})/);
      if (mk) res = { ok: true, data: { menit: 10, demoKode: mk[1] } };
    }
    if (req.action === 'auth.darurat' && !res.ok) {
      res.error.message += ' (Mode demo: sandi darurat = ' + g.PropertiesService.getScriptProperties().getProperty('DEMO_SANDI') + ')';
    }
    if (res.nq) { try { B.prosesAntrianNotif(); } catch (e) { } }
    return res;
  }

  window.DEMO_SERVER = {
    post: function (req) {
      var cfg = window.CONFIG || {}, ms = cfg.DEMO_LATENSI != null ? cfg.DEMO_LATENSI : 90 + Math.random() * 160;
      req = JSON.parse(JSON.stringify(req));
      return new Promise(function (ok) { setTimeout(function () { ok(jawab(req)); }, ms); });
    },
    reset: function () { Object.keys(localStorage).forEach(function (k) { if (k.indexOf(AWALAN) === 0) localStorage.removeItem(k); }); }
  };
})();
