/* halaman.js — Halaman MCU Tracker: Dashboard, Karyawan & profil, Input MCU, Follow Up,
 * Laporan, Impor, Pengaturan. Setiap halaman mendeklarasikan muat(q) dengan kunci yang
 * SAMA dengan render, agar prefetch & cache SWR langsung terpakai. */
'use strict';

function M() { return (Sesi.boot && Sesi.boot.master) || { Departemen: [], Kategori: [], TipeMCU: [], Klinik: [], KategoriFU: [], Ambang: {}, Interval: {}, Rentang: {} }; }
function opsi(list, pilih, kosong) { return (kosong != null ? '<option value="">' + esc(kosong) + '</option>' : '') + list.map(function (v) { var val = typeof v === 'object' ? v.v : v, lb = typeof v === 'object' ? v.l : v; return '<option value="' + esc(val) + '"' + (String(val) === String(pilih) ? ' selected' : '') + '>' + esc(lb) + '</option>'; }).join(''); }
function kepala(judul, sub, aksi, eyebrow) { return '<header class="kepala"><div class="judul">' + (eyebrow ? '<div class="eyebrow">' + eyebrow + '</div>' : '') + '<h1>' + judul + '</h1>' + (sub ? '<p>' + sub + '</p>' : '') + '</div>' + (aksi ? '<div class="aksi-kepala">' + aksi + '</div>' : '') + '</header>'; }
/* Jadwal MCU ikut tanggal lahir (aturan di Master.JatuhTempo; bawaan bila backend belum diperbarui) */
function aturanTempo() { var a = M().JatuhTempo || {}; return { ada: !!M().JatuhTempo, jendela: +a.JendelaMCU || 1, p1: +a.Pengingat1 || 2, p2: +a.Pengingat2 || 1, maks: +a.JarakMaks || 18 }; }
function geserBulan(s, n) { var m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})/); if (!m) return ''; var b = +m[1] * 12 + +m[2] - 1 + n, y = Math.floor(b / 12), bl = b % 12, h = Math.min(+m[3], new Date(y, bl + 1, 0).getDate()), p = function (x) { return (x < 10 ? '0' : '') + x; }; return y + '-' + p(bl + 1) + '-' + p(h); }
function labelTempo(d) { return d.bulanTempo ? 'Jatuh Tempo ' + d.bulanTempo + ' Bulan' : 'Jatuh Tempo 30 Hari'; }
/* Keterangan di bawah "MCU berikutnya" pada profil karyawan */
function infoTempo(m, k) {
  var t = m.TglMCUBerikutnya; if (!t || !aturanTempo().ada) return '';
  var mulai = geserBulan(t, -aturanTempo().jendela), hari = hariIni();
  var teks = t < hari ? 'Sudah lewat jatuh tempo' : mulai <= hari ? 'Sudah bisa MCU sejak <b class="num">' + tglId(mulai) + '</b>' : 'Bisa MCU mulai: <b class="num" style="color:var(--ink)">' + tglId(mulai) + '</b>';
  return '<p class="muted kecil">' + teks + '</p>' + (Sesi.admin() && !k.TglLahir ? '<p class="kecil" style="color:var(--tu)">Tanggal lahir kosong, jadwal dihitung dari MCU terakhir.</p>' : '');
}
function kosong(teks, ik) { return '<div class="kosong">' + ikon(ik || 'info') + '<span>' + teks + '</span></div>'; }
function pilihanPeriode(nilai) {
  var o = daftarKuartal(8).map(function (k) { return { v: 'kuartal:' + k, l: labelKuartal(k) }; });
  var th = +hariIni().slice(0, 4); [th, th - 1].forEach(function (y) { o.push({ v: 'tahun:' + y, l: 'Tahun ' + y }); });
  var d = new Date(); for (var i = 0; i < 12; i++) { var x = new Date(d.getFullYear(), d.getMonth() - i, 1), k = x.getFullYear() + '-' + ('0' + (x.getMonth() + 1)).slice(-2); o.push({ v: 'bulan:' + k, l: BULAN_P[x.getMonth()] + ' ' + x.getFullYear() }); }
  return opsi(o, nilai);
}
function ikonTindakan(j) { return { lewat: ['calendar-clock', 'ik-unfit'], tempo: ['calendar-clock', 'ik-tu'], menunggu: ['hourglass', 'ik-pend'], fu: ['clock', 'ik-fu'], tu: ['triangle-alert', 'ik-tu'] }[j] || ['info', 'ik-teal']; }

/* =====================================================================
 * DASHBOARD (F-01)
 * =================================================================== */
function fDash() { var s = HST.dashboard = HST.dashboard || {}; if (!s.f) s.f = { jenis: 'kuartal', nilai: kuartalDari(hariIni()), dept: '', kategori: '' }; return s.f; }
Router.daftar('dashboard', {
  judul: 'Dashboard',
  muat: function () { return [['dash.data', fDash()]]; },
  render: function (ctx) {
    var f = fDash();
    return Q('dash.data', f).then(function (d) {
      if (ctx.basi()) return;
      if (!Sesi.admin()) return dashAtasan(ctx, d);
      var st = d.status, aktif = d.totalAktif || 0;
      var filter = '<select class="inp" id="fPeriode" aria-label="Periode">' + pilihanPeriode(f.jenis + ':' + f.nilai) + '</select>' +
        '<select class="inp" id="fDept" aria-label="Departemen">' + opsi(M().Departemen, f.dept, 'Semua Departemen') + '</select>' +
        '<select class="inp" id="fKat" aria-label="Kategori">' + opsi(M().Kategori, f.kategori, 'Semua Kategori') + '</select>' +
        '<a class="btn utama-b" href="#/input">' + ikon('plus') + 'Input MCU</a>';
      var kpi = function (kls, label, ik, angkaV, kecil, bawah) { return '<div class="kartu kpi ' + kls + '"><div class="atas"><span>' + label + '</span><span class="ik">' + ikon(ik) + '</span></div><div class="angka">' + angkaV + (kecil ? '<small>' + kecil + '</small>' : '') + '</div><div class="bawah-k">' + bawah + '</div></div>'; };
      var kpiS = function (status, label, n) { return '<a class="kartu kpi-s" href="#/karyawan?status=' + encodeURIComponent(status) + '"><div>' + lencana(status) + '<small>' + label + '</small></div><span class="angka">' + n + '</span></a>'; };
      var tind = d.tindakan.slice(0, 6).map(function (t) { var ik = ikonTindakan(t.jenis); return '<a class="item" href="' + (t.IDMCU && (t.jenis === 'menunggu') ? '#/input?id=' + encodeURIComponent(t.IDMCU) : t.jenis === 'fu' || t.jenis === 'tu' ? '#/followup?id=' + encodeURIComponent(t.IDMCU) : '#/karyawan/' + encodeURIComponent(t.NoID)) + '"><span class="ik ' + ik[1] + '">' + ikon(ik[0]) + '</span><div><b>' + esc(t.Nama || t.NoID) + ' — ' + esc(t.Departemen || '-') + '</b><p>' + esc(t.teks) + '</p></div>' + ikon('chevron-right', 'chev') + '</a>'; }).join('');
      var donatSeg = [{ label: 'FIT', n: st.FIT, c: 'var(--fit)' }, { label: 'FU', n: st.FU, c: 'var(--fu-c)' }, { label: 'Temporary UNFIT', n: st.TU, c: 'var(--tu)' }, { label: 'UNFIT', n: st.UNFIT, c: 'var(--unfit)' }, { label: 'Menunggu', n: st.MENUNGGU, c: 'var(--pend)' }, { label: 'Belum MCU', n: st.BELUM, c: 'var(--line-2)' }];
      var rk = d.risiko, kartuR = !rk ? '' : (function () {      /* rk kosong = backend belum diperbarui */
        var n = { Tinggi: 0, Sedang: 0, Rendah: 0 }, sebagian = 0;
        rk.jml.forEach(function (v, i) { var t = tingkatRisiko(i); n[t] += v; if (t !== 'Tinggi') sebagian += rk.sebagian[i]; });
        var k = function (t, nilai, label, ket) { return '<a class="kartu kpi-s" href="#/karyawan?risiko=' + (t || '-') + (f.dept ? '&dept=' + encodeURIComponent(f.dept) : '') + '"><div><span class="chip ' + TINGKAT_RISIKO[t].kls + '">' + label + '</span><small>' + ket + '</small></div><span class="angka">' + nilai + '</span></a>'; };
        return '<section class="mt2"><h2>Tingkat Risiko Karyawan</h2><p class="muted" style="margin-bottom:12px">Karyawan aktif menurut MCU terakhir. Klik untuk melihat namanya.' + (sebagian ? ' ' + sebagian + ' karyawan dinilai dari data yang belum lengkap, jadi tingkat sebenarnya bisa lebih tinggi.' : '') + '</p><div class="grid g4">' +
          ['Tinggi', 'Sedang', 'Rendah'].map(function (t) { return k(t, n[t], 'Risiko ' + t, rentangRisiko(t) + ' · ' + persen(n[t], aktif) + '%'); }).join('') + k('', rk.belum, 'Belum dinilai', 'Belum MCU atau data kosong') + '</div></section>';
      })();
      ctx.el.innerHTML = kepala('Dashboard Kesehatan Kerja', 'Ringkasan pemantauan Medical Check Up & kelaikan kerja ' + esc(Sesi.boot.branding.perusahaan) + ' · ' + esc(d.periode.label), filter) +
        '<section class="grid g4">' +
        kpi('', 'Total Karyawan Aktif', 'users', aktif, 'karyawan', 'Terdaftar aktif saat ini') +
        kpi('teal', 'MCU Periode Ini', 'clipboard-plus', d.mcuPeriode, persen(d.mcuPeriode, aktif) + '%', 'Dari total karyawan aktif') +
        kpi('fit', 'Status FIT', 'circle-check', st.FIT, persen(st.FIT, aktif) + '%', 'Laik bekerja (status terakhir)') +
        kpi('tempo', labelTempo(d), 'calendar-clock', d.jatuhTempo, d.lewat ? d.lewat + ' lewat' : 'Segera', 'Perlu penjadwalan ulang') +
        '</section><section class="grid g4 mt">' + kpiS('FU', 'Follow Up Medis', st.FU) + kpiS('Temporary UNFIT', 'Evaluasi Berkala', st.TU) + kpiS('UNFIT', 'Tidak Laik Kerja', st.UNFIT) + kpiS('Menunggu Verifikasi', 'Review Dokter Perusahaan', st.MENUNGGU) + '</section>' + kartuR +
        '<section class="grid g-dash mt"><div class="grid">' +
        '<div class="kartu"><div class="kartu-h"><div><h2>Jumlah MCU vs Follow Up</h2><p>Tren bulanan ' + d.periode.tahun + ': MCU selesai, perlu tindak lanjut, dan persentase follow-up</p></div><div class="legenda"><span><i style="background:var(--teal-d)"></i>MCU tanpa FU</span><span><i style="background:var(--fu-c)"></i>Follow Up</span><span><i style="background:#1E5BB8;height:2px;border-radius:0"></i>% Follow Up</span></div></div>' + Grafik.bulanan(d.bulanan) + '</div>' +
        '<div class="grid g2"><div class="kartu"><div class="kartu-h"><div><h2>Abnormal per Faktor Risiko</h2><p>Jumlah temuan di atas ambang batas pada periode ini</p></div></div>' + (d.mcuPeriode ? Grafik.hbar(d.abnormal, { total: d.mcuPeriode }) : kosong('Belum ada MCU pada periode ini.')) + '</div>' +
        '<div class="kartu"><div class="kartu-h"><div><h2>Sebaran Jumlah Faktor Risiko</h2><p>Distribusi karyawan berdasarkan jumlah faktor risiko (0–5)</p></div></div>' + (d.mcuPeriode ? Grafik.sebaran(d.sebaran, { batas: batasRisiko() }) : kosong('Belum ada MCU pada periode ini.')) + '</div></div></div>' +
        '<div class="grid"><div class="kartu"><div class="kartu-h"><div><h2>Perlu Tindakan</h2><p>Prioritas tindak lanjut HSE & medis</p></div><span class="chip merah num">' + d.jmlTindakan + ' item</span></div>' + (tind || kosong('Tidak ada yang perlu ditindaklanjuti. 👍', 'circle-check')) + (d.jmlTindakan > 6 ? '<button class="btn" style="width:100%;margin-top:12px" id="semuaTugas">Lihat Semua Tugas ' + ikon('arrow-right') + '</button>' : '') + '</div>' +
        '<div class="kartu"><div class="kartu-h"><div><h2>Komposisi Status Terakhir</h2><p>Karyawan aktif berdasarkan hasil MCU terakhir</p></div></div>' + Grafik.donat(donatSeg) + '</div>' +
        '<div class="kartu"><div class="kartu-h"><div><h2>Kategori Follow Up</h2><p>Jumlah catatan follow-up per kategori</p></div></div>' + (d.fuKategori.length ? Grafik.hbar(d.fuKategori.map(function (x) { return { label: x.label, n: x.n }; })) : kosong('Belum ada follow-up pada periode ini.')) + '</div></div></section>';
      var ubah = function () { var p = $('#fPeriode', ctx.el).value.split(':'); HST.dashboard.f = { jenis: p[0], nilai: p[1], dept: $('#fDept', ctx.el).value, kategori: $('#fKat', ctx.el).value }; Router.tampilkan({ tetapGulir: true }); };
      ['#fPeriode', '#fDept', '#fKat'].forEach(function (s) { $(s, ctx.el).onchange = ubah; });
      var sm = $('#semuaTugas', ctx.el); if (sm) sm.onclick = function () {
        var m = Modal.buka({ judul: 'Semua tugas (' + d.jmlTindakan + ')', kaki: false, lebar: true, tanpaFokus: true, isi: d.tindakan.map(function (t) { var ik = ikonTindakan(t.jenis); return '<a class="item" href="' + (t.jenis === 'menunggu' ? '#/input?id=' + encodeURIComponent(t.IDMCU) : t.jenis === 'fu' || t.jenis === 'tu' ? '#/followup?id=' + encodeURIComponent(t.IDMCU) : '#/karyawan/' + encodeURIComponent(t.NoID)) + '"><span class="ik ' + ik[1] + '">' + ikon(ik[0]) + '</span><div><b>' + esc(t.Nama) + ' — ' + esc(t.Departemen || '-') + '</b><p>' + esc(t.teks) + '</p></div>' + ikon('chevron-right', 'chev') + '</a>'; }).join('') });
        m.el.addEventListener('click', function (e) { if (e.target.closest('a.item')) m.tutup(); });
      };
    });
  }
});
function dashAtasan(ctx, d) {
  var st = d.status, perlu = st.FU + st.TU + st.UNFIT;
  ctx.el.innerHTML = kepala('Dashboard Tim', 'Status kelaikan kerja dan jadwal MCU anggota tim Anda. Detail medis hanya dapat diakses Admin HSE.') +
    '<section class="grid g4">' +
    '<div class="kartu kpi"><div class="atas"><span>Anggota Tim Aktif</span><span class="ik">' + ikon('users') + '</span></div><div class="angka">' + d.totalAktif + '</div><div class="bawah-k">Sesuai departemen yang Anda pantau</div></div>' +
    '<div class="kartu kpi fit"><div class="atas"><span>Status FIT</span><span class="ik">' + ikon('circle-check') + '</span></div><div class="angka">' + st.FIT + '<small>' + persen(st.FIT, d.totalAktif) + '%</small></div><div class="bawah-k">Laik bekerja</div></div>' +
    '<div class="kartu kpi tempo"><div class="atas"><span>Perlu Perhatian</span><span class="ik">' + ikon('triangle-alert') + '</span></div><div class="angka">' + perlu + '</div><div class="bawah-k">FU ' + st.FU + ' · Temporary UNFIT ' + st.TU + ' · UNFIT ' + st.UNFIT + '</div></div>' +
    '<div class="kartu kpi tempo"><div class="atas"><span>' + labelTempo(d) + '</span><span class="ik">' + ikon('calendar-clock') + '</span></div><div class="angka">' + d.jatuhTempo + (d.lewat ? '<small>' + d.lewat + ' lewat</small>' : '') + '</div><div class="bawah-k">Jadwalkan MCU berkala</div></div></section>' +
    '<section class="grid g2 mt"><div class="kartu"><div class="kartu-h"><div><h2>Jadwal MCU Perlu Diatur</h2><p>Sudah lewat atau jatuh tempo dalam ' + (d.bulanTempo ? d.bulanTempo + ' bulan' : '30 hari') + '</p></div></div>' +
    (d.daftarTempo.length ? d.daftarTempo.map(function (t) { return '<a class="item" href="#/karyawan/' + encodeURIComponent(t.NoID) + '"><span class="ik ' + (t.hari < 0 ? 'ik-unfit' : 'ik-tu') + '">' + ikon('calendar-clock') + '</span><div><b>' + esc(t.Nama) + '</b><p>' + (t.hari < 0 ? 'Lewat ' + (-t.hari) + ' hari' : 'Jatuh tempo dalam ' + t.hari + ' hari') + ' · ' + tglId(t.TglMCUBerikutnya) + (t.mulai && t.hari >= 0 ? (t.mulai <= d.hariIni ? ' · sudah bisa MCU' : ' · bisa MCU mulai ' + tglId(t.mulai)) : '') + '</p></div>' + ikon('chevron-right', 'chev') + '</a>'; }).join('') : kosong('Tidak ada jadwal yang mendesak.', 'circle-check')) + '</div>' +
    '<div class="kartu"><div class="kartu-h"><div><h2>Komposisi Status Tim</h2></div></div>' + Grafik.donat([{ label: 'FIT', n: st.FIT, c: 'var(--fit)' }, { label: 'FU', n: st.FU, c: 'var(--fu-c)' }, { label: 'Temporary UNFIT', n: st.TU, c: 'var(--tu)' }, { label: 'UNFIT', n: st.UNFIT, c: 'var(--unfit)' }, { label: 'Menunggu', n: st.MENUNGGU, c: 'var(--pend)' }, { label: 'Belum MCU', n: st.BELUM, c: 'var(--line-2)' }], { label: 'anggota' }) + '</div></section>';
}

/* =====================================================================
 * KARYAWAN (F-02)
 * =================================================================== */
Router.daftar('karyawan', {
  judul: 'Karyawan', kerangka: kerangkaTabel,
  muat: function () { return [['karyawan.list', HST.karyawan && HST.karyawan.semua ? { semua: true } : {}]]; },
  render: function (ctx) {
    if (ctx.param[0]) return renderProfil(ctx);
    var s = ctx.st; if (ctx.q.status !== undefined) { s.status = ctx.q.status; s.risiko = ''; s.hal = 1; }
    if (ctx.q.risiko !== undefined) { s.risiko = ctx.q.risiko; s.dept = ctx.q.dept || ''; s.status = ''; s.cari = ''; s.semua = false; s.hal = 1; }
    if (ctx.q.status !== undefined || ctx.q.risiko !== undefined) history.replaceState(null, '', '#/karyawan');   /* sekali pakai, supaya saringan yang diubah pengguna tidak kembali saat halaman menyegarkan diri */
    s.hal = s.hal || 1; s.cari = s.cari || ''; s.dept = s.dept || ''; s.status = s.status || ''; s.risiko = s.risiko || '';
    var admin = Sesi.admin();
    return Q('karyawan.list', s.semua ? { semua: true } : {}).then(function (rows) {
      if (ctx.basi()) return;
      var depts = M().Departemen.slice(); rows.forEach(function (r) { if (r.Departemen && depts.indexOf(r.Departemen) < 0) depts.push(r.Departemen); });
      ctx.el.innerHTML = kepala(admin ? 'Data Karyawan & Riwayat MCU' : 'Anggota Tim', admin ? 'Pantau status kelaikan medis, faktor risiko, dan jadwal pemeriksaan berkala seluruh karyawan.' : 'Status kelaikan kerja dan jadwal MCU anggota tim Anda.',
        admin ? '<button class="btn" id="unduhK" title="Semua karyawan, termasuk nonaktif dan yang belum MCU. Filter tidak berpengaruh.">' + ikon('file-spreadsheet') + 'Unduh Semua (Excel)</button><button class="btn utama-b" id="tambahK">' + ikon('user-plus') + 'Tambah Karyawan</button>' : '') +
        '<div class="kartu filter" style="padding:14px 16px"><label class="cari"><span class="sr">Cari</span>' + ikon('search') + '<input class="inp" id="kCari" placeholder="Cari nama atau NoID…" value="' + esc(s.cari) + '"></label>' +
        '<select class="inp" id="kDept" aria-label="Departemen" style="max-width:240px">' + opsi(depts, s.dept, 'Departemen: Semua') + '</select>' +
        '<select class="inp" id="kStatus" aria-label="Status" style="max-width:240px">' + opsi([{ v: 'FIT', l: 'FIT' }, { v: 'FU', l: 'FU' }, { v: 'Temporary UNFIT', l: 'Temporary UNFIT' }, { v: 'UNFIT', l: 'UNFIT' }, { v: 'Menunggu Verifikasi', l: 'Menunggu Verifikasi' }, { v: '-', l: 'Belum MCU' }, { v: 'jendela', l: 'Sudah bisa MCU' }, { v: 'tempo', l: 'Jatuh tempo ≤ ' + aturanTempo().p1 + ' bulan' }, { v: 'lewat', l: 'MCU sudah lewat' }], s.status, 'Status Terakhir: Semua') + '</select>' +
        (admin ? '<label class="saklar kecil"><input type="checkbox" id="kSemua"' + (s.semua ? ' checked' : '') + '> Tampilkan nonaktif</label>' : '') + '</div>' +
        (admin ? '<div id="kRisiko"></div>' : '') + '<div class="kartu rapat mt" id="kTabel"></div>';
      var gambar = function () {
        var q = s.cari.toLowerCase(), hari = hariIni(), at = aturanTempo(), batas = geserBulan(hari, at.p1);
        var f = rows.filter(function (r) {
          if (q && (String(r.Nama).toLowerCase().indexOf(q) < 0 && String(r.NoID).toLowerCase().indexOf(q) < 0)) return false;
          if (s.dept && r.Departemen !== s.dept) return false;
          if (s.status === '-') return !r.Status;
          if (s.status === 'tempo') return r.TglMCUBerikutnya && r.TglMCUBerikutnya >= hari && r.TglMCUBerikutnya <= batas;
          if (s.status === 'jendela') return r.TglMCUBerikutnya && r.TglMCUBerikutnya >= hari && geserBulan(r.TglMCUBerikutnya, -at.jendela) <= hari;
          if (s.status === 'lewat') return r.TglMCUBerikutnya && r.TglMCUBerikutnya < hari;
          if (s.status && r.Status !== s.status) return false;
          return true;
        });
        if (admin) {
          var tk = function (r) { return tingkatRisiko(r.JmlFaktorRisiko, r.RisikoTerisi); };
          $('#kRisiko', ctx.el).innerHTML = saringRisiko(f.map(tk), s.risiko);
          f = f.filter(function (r) { return cocokRisiko(tk(r), s.risiko); });
        }
        var per = 50, nHal = Math.max(1, Math.ceil(f.length / per)); if (s.hal > nHal) s.hal = nHal;
        var tampil = f.slice((s.hal - 1) * per, s.hal * per);
        var tglBer = function (r) { if (!r.TglMCUBerikutnya) return '<span class="muted">–</span>'; var lw = r.TglMCUBerikutnya < hari; return '<span class="num" style="' + (lw ? 'color:var(--unfit);font-weight:600' : '') + '">' + tglId(r.TglMCUBerikutnya) + '</span>'; };
        var html = !f.length ? kosong(rows.length ? 'Tidak ada karyawan yang cocok dengan filter.' : (admin ? 'Belum ada data karyawan. Tambahkan atau impor dari Excel.' : 'Belum ada anggota tim yang terdaftar untuk Anda.'), 'users') :
          '<div class="tabel-w berubah"><table class="t"><thead><tr><th>NoID</th><th>Nama Karyawan</th><th>Jabatan & Departemen</th><th>Usia</th><th>Tgl MCU Terakhir</th>' + (admin ? '<th>Tingkat Risiko</th>' : '') + '<th>Status Terakhir</th><th>Tgl MCU Berikutnya</th></tr></thead><tbody>' +
          tampil.map(function (r) { return '<tr class="klik" data-noid="' + esc(r.NoID) + '"><td class="num muted">' + esc(r.NoID) + '</td><td class="nama">' + esc(r.Nama) + (r.StatusAktif === 'Nonaktif' ? ' <span class="chip">Nonaktif</span>' : '') + '</td><td>' + esc(r.Jabatan || '-') + '<div class="sub">' + esc(r.Departemen || '') + '</div></td><td class="num" style="white-space:nowrap">' + (r.Usia !== '' ? r.Usia + ' thn' : '–') + '</td><td class="num">' + tglId(r.TglMCUTerakhir) + '</td>' + (admin ? '<td>' + barRisiko(r.JmlFaktorRisiko, r.RisikoTerisi) + '</td>' : '') + '<td>' + lencana(r.Status) + '</td><td>' + tglBer(r) + '</td></tr>'; }).join('') + '</tbody></table></div>' +
          '<div class="daftar-kartu">' + tampil.map(function (r) { return '<div class="dk" data-noid="' + esc(r.NoID) + '"><div class="a"><div><b>' + esc(r.Nama) + '</b><div class="sub muted kecil">' + esc(r.NoID) + ' · ' + esc(r.Departemen || '-') + '</div></div>' + lencana(r.Status) + '</div><div class="b"><span>MCU: ' + tglId(r.TglMCUTerakhir) + '</span><span>Berikutnya: ' + tglBer(r) + '</span>' + (admin && r.JmlFaktorRisiko !== '' ? '<span>' + barRisiko(r.JmlFaktorRisiko, r.RisikoTerisi) + '</span>' : '') + '</div></div>'; }).join('') + '</div>';
        var pg = '';
        if (f.length) {
          var tombol = []; for (var i = 1; i <= nHal; i++) if (i === 1 || i === nHal || Math.abs(i - s.hal) <= 1) tombol.push(i); else if (tombol[tombol.length - 1] !== '…') tombol.push('…');
          pg = '<div class="halaman-nav" style="border-top:1px solid var(--line)"><span class="muted">Menampilkan <b class="num">' + ((s.hal - 1) * per + 1) + '–' + Math.min(s.hal * per, f.length) + '</b> dari <b class="num">' + f.length + '</b> karyawan</span><div class="pg"><button data-hal="' + (s.hal - 1) + '"' + (s.hal <= 1 ? ' disabled' : '') + '>Sebelumnya</button>' +
            tombol.map(function (t) { return t === '…' ? '<button class="lain" disabled>…</button>' : '<button class="num' + (t === s.hal ? ' on' : '') + (Math.abs(t - s.hal) > 0 ? ' lain' : '') + '" data-hal="' + t + '">' + t + '</button>'; }).join('') +
            '<button data-hal="' + (s.hal + 1) + '"' + (s.hal >= nHal ? ' disabled' : '') + '>Berikutnya</button></div></div>';
        }
        $('#kTabel', ctx.el).innerHTML = html + pg;
      };
      gambar();
      $('#kCari', ctx.el).addEventListener('input', debounce(function (e) { s.cari = e.target.value.trim(); s.hal = 1; gambar(); }, 120));
      $('#kDept', ctx.el).onchange = function (e) { s.dept = e.target.value; s.hal = 1; gambar(); };
      $('#kStatus', ctx.el).onchange = function (e) { s.status = e.target.value; s.hal = 1; gambar(); };
      var ks = $('#kSemua', ctx.el); if (ks) ks.onchange = function () { s.semua = ks.checked; Router.tampilkan({ tetapGulir: true }); };
      ctx.on('click', '[data-risiko]', function (e, b) { s.risiko = b.getAttribute('data-risiko'); s.hal = 1; gambar(); $('[data-risiko="' + s.risiko + '"]', ctx.el).focus(); });
      ctx.on('click', '[data-hal]', function (e, b) { if (b.disabled) return; s.hal = +b.getAttribute('data-hal'); gambar(); $('#kTabel', ctx.el).scrollIntoView({ block: 'start', behavior: 'smooth' }); });
      ctx.on('click', '[data-noid]', function (e, r) { location.hash = '#/karyawan/' + encodeURIComponent(r.getAttribute('data-noid')); });
      ctx.on('mouseover', '[data-noid]', function (e, r) { var k = r.getAttribute('data-noid'); if (r._pf) return; r._pf = 1; Data.prefetch([['karyawan.detail', { NoID: k }]], true); });
      var uk = $('#unduhK', ctx.el); if (uk) uk.onclick = function () {
        sibuk(uk, Q('karyawan.ekspor', {}, { paksa: true }).then(function (semua) {
          if (!semua.length) return Toast.tampil('Belum ada data karyawan untuk diunduh.', true);
          unduhBlob(XLSXMini.tulisKaya(XLSXMini.susunKaryawan(semua, { judul: 'Data Karyawan ' + Sesi.boot.branding.perusahaan + ' · per ' + tglId(hariIni(), true) })), 'DATA KARYAWAN ' + hariIni() + '.xlsx');
          Toast.tampil(semua.length + ' karyawan diunduh ke Excel');
        }).catch(function (e) { Toast.galat(/tidak dikenal/.test(e.message) ? { message: 'Backend belum diperbarui. Tempel Auth.gs dan Mcu.gs terbaru, lalu buat Versi baru di Apps Script.' } : e); }));
      };
      var tk = $('#tambahK', ctx.el); if (tk) tk.onclick = function () { formKaryawan(null); };
    });
  }
});

/* Rhesus boleh kosong (A/B/AB/O) karena sebagian hasil klinik tidak mencantumkannya; nilai lama di luar daftar tetap ditampilkan. */
function opsiGol(ada) { var a = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'A', 'B', 'AB', 'O']; if (ada && a.indexOf(ada) < 0) a.push(ada); return a.map(function (v) { return { v: v, l: /^(A|B|AB|O)$/.test(v) ? v + ' (rhesus belum diketahui)' : v }; }); }
function warnaDass(kat) { return kat === 'Normal' ? 'hijau' : /Berat/.test(kat) ? 'merah' : kat ? 'kuning' : ''; }

function formKaryawan(k) {
  k = k || {}; var baru = !k.NoID;
  var isi = '<form class="fgrid d2" id="fK" novalidate>' +
    '<div class="f"><label>NoID' + (baru ? '' : ' *') + '</label><input class="inp num" name="NoID" value="' + esc(k.NoID || '') + '"' + (baru ? '' : ' readonly') + ' placeholder="' + (baru ? 'Kosongkan bila belum punya NoID' : '') + '">' + (baru ? '<small>Belum punya NoID (mis. calon karyawan / pre-employment)? Kosongkan: sistem memberi NoID sementara BARU-…, yang nanti diganti lewat tombol Ganti NoID.</small>' : '') + '</div>' +
    '<div class="f"><label>Nama lengkap *</label><input class="inp" name="Nama" value="' + esc(k.Nama || '') + '"></div>' +
    '<div class="f"><label>Jenis kelamin</label><select class="inp" name="JenisKelamin">' + opsi(['Laki-laki', 'Perempuan'], k.JenisKelamin, '—') + '</select></div>' +
    '<div class="f"><label>Tanggal lahir</label><input class="inp" type="date" name="TglLahir" value="' + esc(k.TglLahir || '') + '"></div>' +
    '<div class="f"><label>Golongan darah</label><select class="inp" name="GolDarah">' + opsi(opsiGol(k.GolDarah), k.GolDarah, '—') + '</select></div>' +
    '<div class="f"><label>Jabatan</label><input class="inp" name="Jabatan" value="' + esc(k.Jabatan || '') + '"></div>' +
    '<div class="f"><label>Departemen</label><input class="inp" name="Departemen" list="dlDept" value="' + esc(k.Departemen || '') + '"><datalist id="dlDept">' + M().Departemen.map(function (d) { return '<option value="' + esc(d) + '">'; }).join('') + '</datalist></div>' +
    '<div class="f"><label>Section</label><input class="inp" name="Section" value="' + esc(k.Section || '') + '"></div>' +
    '<div class="f"><label>Email atasan langsung</label><input class="inp" type="email" name="EmailAtasan" value="' + esc(k.EmailAtasan || '') + '" placeholder="nama@triwisnna.com"><small>Menerima email saat status Temporary UNFIT / UNFIT</small></div>' +
    '<div class="f"><label>No. WhatsApp karyawan</label><input class="inp" name="NoWA" inputmode="tel" value="' + esc(k.NoWA || '') + '" placeholder="08…"></div></form>';
  Modal.buka({ judul: baru ? 'Tambah Karyawan' : 'Ubah Data Karyawan', lebar: true, isi: isi, tombol: [{ teks: 'Batal' }, { teks: 'Simpan', kelas: 'utama-b', ikon: 'save', aksi: function (l) {
    var f = $('#fK', l), d = nilaiForm(f);
    return T('karyawan.simpan', { baru: baru, data: d }, { sesudah: [['karyawan.list', {}]] }).then(function (r) { Toast.tampil('Data karyawan berhasil disimpan'); if (baru) location.hash = '#/karyawan/' + encodeURIComponent(r.NoID); else Router.muatUlang(); }, function (e) { if (e.fields) { tandaiGalat(f, e.fields); return false; } throw e; });
  } }] });
}

function formGantiNoID(k) {
  var isi = '<form id="fG" novalidate><p class="muted" style="margin-bottom:12px">Ganti NoID <b class="num">' + esc(k.NoID) + '</b> milik <b>' + esc(k.Nama) + '</b>, misalnya NoID sementara atau ID internal menjadi ID KPC. Data karyawan, riwayat MCU, follow up, dan Surat Fit ikut pindah ke NoID baru. NoID lama tercatat di Log Aktivitas.</p>' +
    '<div class="f"><label>NoID baru *</label><input class="inp num" name="baru" placeholder="contoh Z12345" autocomplete="off"></div></form>';
  Modal.buka({ judul: 'Ganti NoID', isi: isi, tombol: [{ teks: 'Batal' }, { teks: 'Ganti NoID', kelas: 'utama-b', ikon: 'save', aksi: function (l) {
    var f = $('#fG', l), d = nilaiForm(f);
    return T('karyawan.gantiNoID', { lama: k.NoID, baru: d.baru }, { sesudah: [['karyawan.list', {}]] }).then(function (r) { Toast.tampil('NoID diganti menjadi ' + r.NoID + ' (' + r.mcu + ' riwayat MCU ikut pindah)'); location.hash = '#/karyawan/' + encodeURIComponent(r.NoID); }, function (e) { if (e.fields) { tandaiGalat(f, e.fields); return false; } throw e; });
  } }] });
}

/* ---------- Profil karyawan */
Router.daftar('profil', { induk: 'karyawan', render: function () { } });
function renderProfil(ctx) {
  var noid = ctx.param[0], admin = Sesi.admin();
  return Q('karyawan.detail', { NoID: noid }).then(function (d) {
    if (ctx.basi()) return;
    var k = d.karyawan, mcu = d.mcu || [], fu = d.followup || [], akhir = mcu[0] || {};
    var aksi = admin ? '<a class="btn utama-b" href="#/input?noid=' + encodeURIComponent(k.NoID) + '">' + ikon('clipboard-plus') + 'Input MCU</a>' + '<button class="btn" id="gantiNoID">' + ikon('key-round') + 'Ganti NoID</button>' + '<button class="btn" id="ubahK">' + ikon('pencil') + 'Ubah</button><button class="btn" id="aktifK">' + ikon(k.StatusAktif === 'Nonaktif' ? 'user-check' : 'user-x') + (k.StatusAktif === 'Nonaktif' ? 'Aktifkan' : 'Nonaktifkan') + '</button>' : '';
    var labFlag = function (m) {
      var x = [['BMI', m.BMI, m.FlagBMI], ['Gula', m.GulaDarah, m.FlagGula], ['TD', (m.Sistolik || '–') + '/' + (m.Diastolik || '–'), m.FlagSistolik === 'Ya' || m.FlagDiastolik === 'Ya' ? 'Ya' : ''], ['LDL', m.LDL, m.FlagLDL], ['TC', m.TotalKolesterol, m.FlagTC], ['Perokok', m.Merokok, m.Merokok === 'Ya' ? 'Ya' : '']];
      var p = (M().Parameter || []).filter(function (pm) { return m[pm.k] && !/^(normal|negatif|dalam batas)/i.test(m[pm.k]); }).map(function (pm) { return '<span class="ya">' + esc(pm.label) + ': ' + esc(m[pm.k]) + '</span>'; });
      return '<div class="nilai-lab">' + x.filter(function (v) { return v[1] !== '' && v[1] != null && v[1] !== '–/–'; }).map(function (v) { return '<span class="' + (v[2] === 'Ya' ? 'ya' : '') + '">' + v[0] + ' ' + esc(v[1]) + '</span>'; }).join('') + p.join('') +
        (m.KatStres ? [['Depresi', m.SkorDepresi, m.KatDepresi], ['Kecemasan', m.SkorKecemasan, m.KatKecemasan], ['Stres', m.SkorStres, m.KatStres]].map(function (x) { return '<span class="' + (x[2] === 'Normal' ? '' : 'ya') + '" title="Hasil skrining DASS21">DASS21 ' + x[0] + ' ' + esc(x[1]) + ' · ' + esc(x[2]) + '</span>'; }).join('') : '') + '</div>';
    };
    var timeline = mcu.length ? mcu.map(function (m) {
      var fuM = fu.filter(function (f) { return f.IDMCU === m.IDMCU; });
      return '<div class="tl"><span class="titik"></span><div class="isi"><div class="atas"><div><b class="num">' + tglId(m.TglMCU, true) + '</b> <span class="muted kecil">· ' + esc(m.Kategori || '') + (admin && m.TempatMCU ? ' · ' + esc(m.TempatMCU) : '') + (admin ? ' · ' + esc(m.IDMCU) : '') + '</span></div>' + lencana(m.Status) + '</div>' +
        (admin ? labFlag(m) + (m.Rekomendasi ? '<p class="kecil"><b>Rekomendasi:</b> ' + esc(m.Rekomendasi) + '</p>' : '') + (m.DokterPemverifikasi || m.TglEmailVerifikasi ? '<p class="kecil muted">Verifikasi: ' + esc(m.DokterPemverifikasi || '-') + ' · email ' + tglId(m.TglEmailVerifikasi) + '</p>' : '') +
          (fuM.length ? '<p class="kecil muted">' + fuM.length + ' catatan follow-up' + (m.TglPenutupan ? ' · ditutup ' + tglId(m.TglPenutupan) : '') + '</p>' : '') : '') +
        '<div class="kecil muted">MCU berikutnya: <b class="num" style="color:var(--ink)">' + tglId(m.TglMCUBerikutnya) + '</b></div>' +
        (admin ? '<div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn k" href="#/input?id=' + encodeURIComponent(m.IDMCU) + '">' + ikon('pencil', 'k') + (m.Status === 'Menunggu Verifikasi' ? 'Lengkapi verifikasi' : 'Ubah') + '</a>' + (m.BuktiVerifikasiURL ? '<button class="btn k" data-bukti="' + esc(m.BuktiVerifikasiURL) + '">' + ikon('eye', 'k') + 'Bukti verifikasi</button>' : '') + (m.Status === 'FIT' ? '<button class="btn k" data-surat="' + esc(m.IDMCU) + '">' + ikon('file-text', 'k') + 'Surat Fit to Work</button>' : '') + (m.Status === 'FU' || m.Status === 'Temporary UNFIT' ? '<a class="btn k" href="#/followup?id=' + encodeURIComponent(m.IDMCU) + '">' + ikon('clipboard-check', 'k') + 'Follow-up</a>' : '') + '<button class="btn k hantu" data-hapus="' + esc(m.IDMCU) + '" style="color:var(--unfit)">' + ikon('trash-2', 'k') + 'Hapus</button></div>' : '') +
        '</div></div>';
    }).join('') : kosong('Belum ada riwayat MCU.', 'clipboard-plus');
    var tren = '';
    if (admin && mcu.length) {
      var t = function (kol) { return mcu.map(function (m) { return { x: m.TglMCU, y: m[kol] }; }); }, A = M().Ambang;
      var kartuT = function (j, seri, amb) { return '<div class="kartu"><h3 style="margin-bottom:8px">' + j + '</h3><div class="legenda" style="margin-bottom:6px">' + seri.map(function (s) { return '<span><i style="background:' + s.warna + '"></i>' + s.label + '</span>'; }).join('') + '</div>' + Grafik.tren(seri, { ambang: amb, judul: j }) + '</div>'; };
      tren = '<h2 class="mt2" style="margin-bottom:12px">Tren Pemeriksaan</h2><div class="grid g2">' +
        kartuT('BMI (kg/m²)', [{ label: 'BMI', warna: 'var(--teal-d)', titik: t('BMI') }], [{ v: A.BMI, label: '> ' + A.BMI }]) +
        kartuT('Gula darah (mg/dL)', [{ label: 'Gula', warna: 'var(--tu)', titik: t('GulaDarah') }], [{ v: A.GulaDarah, label: '> ' + A.GulaDarah }]) +
        kartuT('Tekanan darah (mmHg)', [{ label: 'Sistolik', warna: 'var(--unfit)', titik: t('Sistolik') }, { label: 'Diastolik', warna: '#1E5BB8', titik: t('Diastolik') }], [{ v: A.Sistolik, label: 'Sis > ' + A.Sistolik }]) +
        kartuT('Kolesterol (mg/dL)', [{ label: 'Total', warna: 'var(--fu-c)', titik: t('TotalKolesterol') }, { label: 'LDL', warna: 'var(--teal-d)', titik: t('LDL') }], [{ v: A.TotalKolesterol, label: 'TC > ' + A.TotalKolesterol }]) + '</div>';
    }
    var daftarFu = admin && fu.length ? '<div class="kartu mt"><h2 style="margin-bottom:12px">Riwayat Follow-Up</h2><div class="grid">' + fu.map(function (f) { return '<div class="riwayat"><div class="atas">Ke-' + f.Ke + ' • ' + esc(f.Kategori || '-') + '<span class="num">' + tglId(f.Tanggal) + '</span></div><div>' + esc(f.Tindakan) + '</div><div class="kecil muted">Hasil: <b style="color:' + (f.Hasil === 'FIT' ? 'var(--fit)' : 'var(--ink)') + '">' + esc(f.Hasil) + '</b> · ' + esc(f.Petugas || '') + ' · ' + esc(f.IDMCU) + '</div></div>'; }).join('') + '</div></div>' : '';
    ctx.el.innerHTML = '<a href="#/karyawan" class="tautan kecil" style="display:inline-flex;gap:4px;align-items:center;margin-bottom:12px">' + ikon('chevron-left', 'k') + 'Kembali ke daftar</a>' +
      '<header class="kepala"><div class="profil-kepala"><span class="avatar">' + esc(inisial(k.Nama)) + '</span><div><h1>' + esc(k.Nama) + '</h1><p class="muted"><span class="num">' + esc(k.NoID) + '</span>' + (/^BARU-/.test(k.NoID) ? ' <span class="chip">NoID sementara</span>' : '') + ' · ' + esc(k.Jabatan || '-') + ' · ' + esc(k.Departemen || '-') + (k.StatusAktif === 'Nonaktif' ? ' · <span class="chip">Nonaktif</span>' : '') + '</p></div></div><div class="aksi-kepala">' + aksi + '</div></header>' +
      '<div class="grid g3"><div class="kartu"><h3 style="margin-bottom:12px">Status Terakhir</h3>' + lencana(akhir.Status) + '<p class="muted kecil" style="margin-top:10px">MCU terakhir: <b class="num" style="color:var(--ink)">' + tglId(akhir.TglMCU) + '</b></p><p class="muted kecil">MCU berikutnya: <b class="num" style="color:' + (akhir.TglMCUBerikutnya && akhir.TglMCUBerikutnya < hariIni() ? 'var(--unfit)' : 'var(--ink)') + '">' + tglId(akhir.TglMCUBerikutnya) + '</b></p>' + infoTempo(akhir, k) + (admin && akhir.JmlFaktorRisiko !== undefined && akhir.JmlFaktorRisiko !== '' ? '<p class="kecil muted" style="margin-top:8px">Faktor risiko: ' + barRisiko(+akhir.JmlFaktorRisiko) + '</p>' : '') + '</div>' +
      '<div class="kartu" style="grid-column:span 2"><h3 style="margin-bottom:12px">Data Diri</h3><dl class="dl">' +
      (admin ? '<dt>Jenis kelamin</dt><dd>' + esc(k.JenisKelamin || '-') + '</dd><dt>Tanggal lahir</dt><dd>' + tglId(k.TglLahir, true) + (k.Usia !== '' && k.Usia != null ? ' (' + k.Usia + ' tahun)' : '') + '</dd><dt>Golongan darah</dt><dd>' + esc(k.GolDarah || '-') + '</dd>' : '') +
      '<dt>Departemen</dt><dd>' + esc(k.Departemen || '-') + (k.Section ? ' / ' + esc(k.Section) : '') + '</dd>' + (admin ? '<dt>Email atasan</dt><dd>' + esc(k.EmailAtasan || '-') + '</dd><dt>No. WhatsApp</dt><dd>' + esc(k.NoWA || '-') + '</dd>' : '') + '</dl></div></div>' +
      tren + '<div class="kartu mt"><h2 style="margin-bottom:14px">Timeline MCU</h2><div class="timeline">' + timeline + '</div></div>' + daftarFu;
    if (!admin) return;
    $('#ubahK', ctx.el).onclick = function () { formKaryawan(k); };
    var gn = $('#gantiNoID', ctx.el); if (gn) gn.onclick = function () { formGantiNoID(k); };
    $('#aktifK', ctx.el).onclick = function () {
      var jadi = k.StatusAktif === 'Nonaktif';
      Modal.konfirmasi(jadi ? 'Aktifkan karyawan?' : 'Nonaktifkan karyawan?', jadi ? 'Karyawan akan kembali tampil di daftar dan dashboard.' : 'Karyawan tidak dihitung di dashboard & laporan. Riwayat MCU tetap tersimpan.', jadi ? 'Aktifkan' : 'Nonaktifkan', !jadi).then(function (y) { if (y) T('karyawan.aktif', { NoID: k.NoID, aktif: jadi }).then(function () { Toast.tampil('Status karyawan diperbarui'); Router.muatUlang(); }, Toast.galat); });
    };
    ctx.on('click', '[data-bukti]', function (e, b) { sibuk(b, bukaBerkas(b.getAttribute('data-bukti'))); });
    ctx.on('click', '[data-surat]', function (e, b) { suratFit(b.getAttribute('data-surat'), b); });
    ctx.on('click', '[data-hapus]', function (e, b) {
      var id = b.getAttribute('data-hapus');
      Modal.konfirmasi('Hapus data MCU ' + id + '?', 'Data ditandai terhapus dan tidak dihitung lagi di dashboard & laporan. Tindakan ini tercatat di log audit.', 'Hapus', true).then(function (y) { if (y) T('mcu.hapus', { IDMCU: id }).then(function () { Toast.tampil('Data MCU dihapus'); Router.muatUlang(); }, Toast.galat); });
    });
  });
}
function suratFit(idmcu, btn) {
  Q('mcu.get', { IDMCU: idmcu }).then(function (d) {
    var ada = (d.dokumen || []).filter(function (x) { return x.Jenis === 'SuratFit' && x.Aktif === 'Ya'; });
    var terbit = function () { Toast.tampil('Menyusun Surat Fit to Work… (±10–20 detik)'); return T('dok.suratFit', { IDMCU: idmcu }, { batasMs: 120000 }).then(function (r) { Toast.tampil('Surat ' + r.Nomor + ' terbit'); return bukaBerkas(r.FileIdPDF); }); };
    if (!ada.length) return sibuk(btn, terbit()).catch(Toast.galat);
    Modal.buka({ judul: 'Surat Keterangan Fit to Work', isi: ada.map(function (x) { return '<div class="item" style="cursor:default"><span class="ik ik-teal">' + ikon('file-text') + '</span><div><b>' + esc(x.Nomor) + '</b><p>Terbit ' + esc(String(x.Terbit).slice(0, 16)) + ' · berlaku s.d. ' + tglId(x.BerlakuSampai) + '</p></div><button class="btn k" data-buka="' + esc(x.FileIdPDF) + '">' + ikon('download', 'k') + 'Buka PDF</button></div>'; }).join(''),
      tombol: [{ teks: 'Tutup' }, { teks: 'Terbitkan ulang', ikon: 'refresh-cw', kelas: 'utama-b', aksi: function () { return terbit(); } }] }).el.addEventListener('click', function (e) { var b = e.target.closest('[data-buka]'); if (b) sibuk(b, bukaBerkas(b.getAttribute('data-buka'))); });
  }, Toast.galat);
}

/* =====================================================================
 * INPUT MCU (F-03) — dua langkah, faktor risiko langsung saat mengetik
 * =================================================================== */
function hitungRisikoKlien(v) {
  var A = M().Ambang, n = function (x) { return x === '' || x == null || isNaN(+x) ? null : +x; }, f = function (x, a) { var y = n(x); return y === null ? '' : y > a ? 'Ya' : 'Tidak'; };
  var r = { FlagBMI: f(v.BMI, A.BMI), FlagGula: f(v.GulaDarah, A.GulaDarah), FlagSistolik: f(v.Sistolik, A.Sistolik), FlagDiastolik: f(v.Diastolik, A.Diastolik), FlagLDL: f(v.LDL, A.LDL), FlagTC: f(v.TotalKolesterol, A.TotalKolesterol) };
  r.Jml = [v.Merokok === 'Ya', r.FlagBMI === 'Ya', r.FlagGula === 'Ya', r.FlagSistolik === 'Ya' || r.FlagDiastolik === 'Ya', r.FlagLDL === 'Ya' || r.FlagTC === 'Ya'].filter(Boolean).length;
  return r;
}
Router.daftar('input', {
  judul: 'Input MCU',
  muat: function (q) { var a = [['karyawan.list', {}]]; if (q && q.id) a.push(['mcu.get', { IDMCU: q.id }]); return a; },
  render: function (ctx) {
    var id = ctx.q.id || '';
    return Promise.all([Q('karyawan.list', {}), id ? Q('mcu.get', { IDMCU: id }) : null]).then(function (h) {
      if (ctx.basi()) return;
      var kar = h[0], det = h[1], m = det ? det.mcu : {}, mm = M();
      var pilihNo = m.NoID || ctx.q.noid || '';
      var kPilih = kar.filter(function (k) { return k.NoID === String(pilihNo); })[0] || (det ? det.karyawan : null);
      var inp = function (n, lb, tipe, extra) { return '<div class="f"><label for="i' + n + '">' + lb + '</label><input class="inp' + (tipe === 'number' ? ' num' : '') + '" id="i' + n + '" name="' + n + '" type="' + (tipe || 'text') + '"' + (tipe === 'number' ? ' step="any" inputmode="decimal"' : '') + ' value="' + esc(m[n] == null ? '' : m[n]) + '"' + (extra || '') + '></div>'; };
      var sel = function (n, lb, list) { return '<div class="f"><label for="i' + n + '">' + lb + '</label><select class="inp" id="i' + n + '" name="' + n + '">' + opsi(list, m[n], '—') + '</select></div>'; };
      var hasil = ['Normal', 'Abnormal'], golAwal = (det && det.karyawan && det.karyawan.GolDarah) || (kPilih && kPilih.GolDarah) || '';
      var stBtn = [['FIT', 'fit', 'circle-check', 'FIT'], ['FU', 'fu', 'clock', 'FU'], ['Temporary UNFIT', 'tu', 'triangle-alert', 'Temp. UNFIT'], ['UNFIT', 'unfit', 'circle-x', 'UNFIT'], ['Menunggu Verifikasi', 'pend', 'hourglass', 'Menunggu']];
      var statusKini = m.Status || 'Menunggu Verifikasi';
      ctx.el.innerHTML = kepala(id ? 'Ubah Hasil MCU ' + esc(id) : 'Input Hasil Medical Check Up (MCU)', 'Lengkapi hasil pemeriksaan klinis dan verifikasi dokter untuk pembaruan status kelaikan kerja.', '<button class="btn" id="resetF" type="button">' + ikon('refresh-cw') + 'Reset Form</button>', 'Formulir F-03 • Rekam medis karyawan') +
        '<div class="kartu langkah" style="margin-bottom:16px"><button class="l on" type="button" data-ke="b1"><span class="n">1</span><span><small>Langkah 1</small><b>Hasil Pemeriksaan</b></span></button><span class="garis"><i></i></span><button class="l" type="button" data-ke="b3" id="l2"><span class="n">2</span><span><small>Langkah 2</small><b>Verifikasi Dokter</b></span></button></div>' +
        '<form id="fMcu" novalidate class="grid g-dash"><div class="grid">' +
        '<section class="kartu" id="b1"><div class="kartu-h"><h2>' + ikon('clipboard-plus') + ' Bagian 1: Identitas & Informasi MCU</h2></div>' +
        '<div class="f" style="position:relative"><label for="cariK">Pilih karyawan (pencarian otomatis) *</label><label class="cari">' + ikon('search') + '<input class="inp" id="cariK" autocomplete="off" placeholder="Ketik nama atau NoID…" value="' + esc(kPilih ? kPilih.NoID + ' - ' + kPilih.Nama : '') + '"' + (id ? ' readonly' : '') + '></label><input type="hidden" name="NoID" value="' + esc(pilihNo) + '"><div id="sarankan" class="kartu rapat" style="position:absolute;top:100%;left:0;right:0;z-index:20;margin-top:4px;max-height:280px;overflow:auto" hidden></div></div>' +
        '<div id="kartuK" class="mt"></div>' +
        '<div class="fgrid d2 mt">' + inp('TglMCU', 'Tanggal MCU *', 'date', ' max="' + hariIni() + '"') + sel('Kategori', 'Kategori MCU', mm.Kategori) +
        '<div class="f"><label for="iTipeMCU">Tipe MCU</label><input class="inp" id="iTipeMCU" name="TipeMCU" list="dlTipe" value="' + esc(m.TipeMCU || '') + '"><datalist id="dlTipe">' + mm.TipeMCU.map(function (x) { return '<option value="' + esc(x) + '">'; }).join('') + '</datalist></div>' +
        '<div class="f"><label for="iTempatMCU">Tempat MCU (Klinik/RS)</label><input class="inp" id="iTempatMCU" name="TempatMCU" list="dlKlinik" value="' + esc(m.TempatMCU || '') + '"><datalist id="dlKlinik">' + mm.Klinik.map(function (x) { return '<option value="' + esc(x) + '">'; }).join('') + '</datalist></div>' +
        '<div class="f"><label for="iGolDarah">Golongan darah</label><select class="inp" id="iGolDarah" name="GolDarah">' + opsi(opsiGol(golAwal), golAwal, '—') + '</select><small>Tersimpan di data karyawan. Bisa diubah kapan saja di sini atau di profilnya.</small></div></div></section>' +
        '<section class="kartu" id="b2"><div class="kartu-h"><h2>' + ikon('stethoscope') + ' Bagian 2: Angka & Pemeriksaan Klinis</h2><button type="button" class="btn sm" id="btnScan" title="Isi otomatis dari PDF/foto hasil MCU klinik, termasuk halaman DASS21 di berkas yang sama">' + ikon('scan-text') + ' Baca dari scan</button><input type="file" id="fileScan" accept="application/pdf,image/jpeg,image/png" hidden></div>' +
        '<div id="ocrHasil" hidden></div><div class="fgrid">' +
        inp('Visus', 'Visus (OD / OS)') + sel('Merokok', 'Merokok', ['Ya', 'Tidak']) + inp('BMI', 'BMI (kg/m²)', 'number') + inp('GulaDarah', 'Gula Darah (mg/dL)', 'number') + inp('Sistolik', 'TD Sistolik (mmHg)', 'number') + inp('Diastolik', 'TD Diastolik (mmHg)', 'number') +
        inp('LDL', 'LDL (mg/dL)', 'number') + inp('TotalKolesterol', 'Total Kolesterol (mg/dL)', 'number') + sel('Audiometri', 'Audiometri', hasil) + sel('Spirometri', 'Spirometri', hasil) + sel('XRay', 'X-Ray Thorax', hasil) +
        sel('MantouxTest', 'Mantoux Test', ['Negatif', 'Positif']) + sel('LogamBerat', 'Logam Berat', ['Dalam Batas Normal', 'Abnormal']) + inp('KadarPb', 'Pb darah (µg/dL)', 'number') + inp('KadarCr', 'Kromium urin (µg/L)', 'number') + sel('LabUrin', 'Lab Urin', hasil) + sel('LabDarah', 'Lab Darah', hasil) +
        '<div class="f penuh"><label for="iKet">Keterangan rujukan</label><input class="inp" id="iKet" name="KeteranganRujukan" placeholder="contoh: Audiometry ke SpTHT; Lipid profile" value="' + esc(m.KeteranganRujukan || '') + '"></div></div></section>' +
        '<section class="kartu" id="bDass"><div class="kartu-h"><h2>' + ikon('activity') + ' DASS21: Depresi, Kecemasan, Stres</h2><button type="button" class="btn sm" id="btnDass" title="Hanya bila formulir DASS21 berkasnya terpisah dari hasil MCU">' + ikon('scan-text') + ' Berkas DASS21 terpisah</button><input type="file" id="fileDass" accept="application/pdf,image/jpeg,image/png" hidden></div>' +
        '<input type="hidden" name="DASS21" value="' + esc(m.DASS21 || '') + '"><div id="dassSkor" class="dass-skor"></div><div id="dassInfo" hidden></div>' +
        '<details id="dassRinci"><summary>Lihat atau isi 21 jawaban</summary><p class="kecil muted" style="margin:8px 0">0 = tidak berlaku · 1 = kadang · 2 = cukup sering · 3 = sangat sering. Klik angka untuk mengoreksi.</p>' +
        DASS.BUTIR.map(function (t, i) { return '<div class="dass-b" data-b="' + (i + 1) + '" role="radiogroup" aria-label="Butir ' + (i + 1) + '"><span class="num muted">' + (i + 1) + '</span><span class="t">' + esc(t) + '</span><span class="p">' + [0, 1, 2, 3].map(function (n) { return '<button type="button" role="radio" aria-checked="false" data-dass="' + n + '">' + n + '</button>'; }).join('') + '</span></div>'; }).join('') +
        '<button type="button" class="btn sm hantu" id="dassKosong" style="margin-top:8px">Kosongkan DASS21</button></details>' +
        '<p class="kecil muted" style="margin-top:10px">Hanya terlihat oleh Admin. Hasil skrining, bukan diagnosis, dan tidak dihitung sebagai faktor risiko.</p></section>' +
        '<section class="kartu" id="b3"><div class="kartu-h"><h2>' + ikon('shield-plus') + ' Langkah 2: Verifikasi Dokter</h2></div>' +
        '<div class="f"><span class="lbl">Status verifikasi (sesuai email dokter perusahaan)</span><div class="pilih-status" role="radiogroup">' + stBtn.map(function (s) { return '<label><input type="radio" name="Status" value="' + s[0] + '"' + (statusKini === s[0] ? ' checked' : '') + '><span class="s-' + s[1] + '">' + ikon(s[2], 'k') + s[3] + '</span></label>'; }).join('') + '</div></div>' +
        '<div id="verifWajib"><div class="f mt"><label for="iRek">Rekomendasi dokter</label><textarea class="inp" id="iRek" name="Rekomendasi" placeholder="contoh: Diet rendah lemak, berhenti merokok, evaluasi tekanan darah 1 bulan.">' + esc(m.Rekomendasi || '') + '</textarea></div>' +
        '<div class="fgrid d2 mt">' + inp('TglEmailVerifikasi', 'Tanggal email verifikasi', 'date', ' max="' + hariIni() + '"') + inp('DokterPemverifikasi', 'Nama dokter pemverifikasi') + '</div>' +
        '<div class="f mt"><span class="lbl">Unggah bukti verifikasi</span>' + (m.BuktiVerifikasiURL ? '<div class="catatan info">' + ikon('file-text') + '<span>Bukti sudah tersimpan. <button type="button" class="tautan" data-bukti="' + esc(m.BuktiVerifikasiURL) + '">Lihat bukti</button> · unggah baru untuk mengganti.</span></div>' : '') +
        '<label class="unggah" id="zonaUnggah" name="Bukti"><input type="file" id="fileBukti" accept="application/pdf,image/jpeg,image/png" hidden>' + ikon('cloud-upload') + '<b id="namaBukti">Klik untuk unggah atau seret berkas ke sini</b><span class="kecil">Format: PDF, JPG, PNG (maks. 5 MB). Gambar dikompres otomatis.</span></label><input type="hidden" name="Bukti"></div></div>' +
        '<div class="catatan info mt" id="infoMenunggu" hidden>' + ikon('info') + '<span>Status <b>Menunggu Verifikasi</b>: simpan dulu hasil pemeriksaan, lalu lengkapi langkah 2 setelah email dokter datang.</span></div></section>' +
        '<div class="form-aksi" style="display:flex;justify-content:flex-end;gap:10px;flex-wrap:wrap"><a class="btn" href="' + (pilihNo ? '#/karyawan/' + encodeURIComponent(pilihNo) : '#/karyawan') + '">Batal</a><button class="btn utama-b" type="submit" id="btnSimpan">' + ikon('save') + 'Simpan Data MCU</button></div></div>' +
        '<aside class="kartu risiko-panel" id="panelRisiko"></aside></form>';

      var f = $('#fMcu', ctx.el), buktiFile = null;
      var kartuK = function (k) { $('#kartuK', ctx.el).innerHTML = k ? '<div class="riwayat" style="display:flex;gap:12px;align-items:center"><span class="avatar" style="width:38px;height:38px;font-size:13px">' + esc(inisial(k.Nama)) + '</span><div style="flex:1;min-width:0"><b>' + esc(k.Nama) + '</b><div class="kecil muted">NoID: <span class="num">' + esc(k.NoID) + '</span> • ' + esc(k.Departemen || '-') + (k.Status ? ' • status terakhir ' + esc(k.Status) : '') + '</div></div><span class="chip hijau">' + ikon('circle-check', 'k') + (k.StatusAktif || 'Aktif') + '</span></div>' : ''; };
      kartuK(kPilih);
      var panel = function () {
        var v = nilaiForm(f), r = hitungRisikoKlien(v), A = mm.Ambang;
        var tR = tingkatRisiko(r.Jml, risikoTerisi({ Merokok: v.Merokok, FlagBMI: r.FlagBMI, FlagGula: r.FlagGula, FlagSistolik: r.FlagSistolik, FlagDiastolik: r.FlagDiastolik, FlagLDL: r.FlagLDL, FlagTC: r.FlagTC }));
        var lvl = [tR ? 'Risiko ' + tR : 'Belum dinilai', TINGKAT_RISIKO[tR].c, TINGKAT_RISIKO[tR].bg];
        var baris = function (lb, flag, nilaiV) { var ya = flag === 'Ya'; return '<div class="flag-baris"><span>' + lb + '</span>' + (flag === '' ? '<span class="chip">Belum diisi</span>' : '<span class="st ' + (ya ? 'st-unfit' : 'st-fit') + '">' + ikon(ya ? 'flag' : 'circle-check') + (ya ? 'Flag' + (nilaiV != null ? ' (' + esc(nilaiV) + ')' : '') : 'Normal') + '</span>') + '</div>'; };
        $('#panelRisiko', ctx.el).innerHTML = '<div class="kartu-h"><h2>' + ikon('activity') + ' Kalkulasi Faktor Risiko Otomatis</h2></div>' +
          '<div class="skor"><div><small class="muted kecil" style="text-transform:uppercase;letter-spacing:.04em">Skor risiko</small><br><b>Jumlah Faktor Risiko: <span style="color:' + lvl[1] + '">' + r.Jml + ' / 5</span></b></div><span class="chip" style="background:' + lvl[2] + ';color:' + lvl[1] + '">' + lvl[0] + '</span></div>' +
          baris('Perokok', v.Merokok ? (v.Merokok === 'Ya' ? 'Ya' : 'Tidak') : '', v.Merokok) + baris('BMI > ' + A.BMI, r.FlagBMI, v.BMI) + baris('Gula > ' + A.GulaDarah + ' mg/dL', r.FlagGula, v.GulaDarah) +
          baris('Sistolik > ' + A.Sistolik + ' / Diastolik > ' + A.Diastolik, r.FlagSistolik === 'Ya' || r.FlagDiastolik === 'Ya' ? 'Ya' : (r.FlagSistolik === '' && r.FlagDiastolik === '' ? '' : 'Tidak'), (v.Sistolik || '–') + '/' + (v.Diastolik || '–')) +
          baris('LDL > ' + A.LDL + ' / TC > ' + A.TotalKolesterol, r.FlagLDL === 'Ya' || r.FlagTC === 'Ya' ? 'Ya' : (r.FlagLDL === '' && r.FlagTC === '' ? '' : 'Tidak'), (v.LDL || '–') + '/' + (v.TotalKolesterol || '–')) +
          '<div class="catatan info mt">' + ikon('info') + '<span>Dihitung otomatis dengan ambang dari menu Pengaturan. 5 kelompok: perokok, IMT, gula darah, tekanan darah, lemak darah.</span></div>';
        var adaS = v.Status && v.Status !== 'Menunggu Verifikasi';
        $('#verifWajib', ctx.el).style.opacity = adaS ? 1 : 0.6; $('#infoMenunggu', ctx.el).hidden = adaS;
        var l1 = v.NoID && v.TglMCU; $('[data-ke=b1]', ctx.el).classList.toggle('selesai', !!l1); $('#l2', ctx.el).classList.toggle('on', !!l1);
      };
      panel();
      f.addEventListener('input', debounce(panel, 60)); f.addEventListener('change', panel);
      /* pencarian karyawan */
      var cari = $('#cariK', ctx.el), sar = $('#sarankan', ctx.el), idx = -1, cocok = [];
      var tampilSaran = function () {
        var q = cari.value.trim().toLowerCase(); idx = -1;
        cocok = !q ? [] : kar.filter(function (k) { return (k.NoID + ' ' + k.Nama).toLowerCase().indexOf(q) >= 0; }).slice(0, 8);
        sar.hidden = !cocok.length && !q;
        sar.innerHTML = cocok.length ? cocok.map(function (k, i) { return '<div class="item" data-i="' + i + '" style="padding:10px 14px"><div><b>' + esc(k.Nama) + '</b><p class="num">' + esc(k.NoID) + ' · ' + esc(k.Departemen || '-') + '</p></div>' + lencana(k.Status) + '</div>'; }).join('') : (q ? '<div class="kosong kecil">Tidak ditemukan. <a href="#/karyawan" id="keTambah">Tambah karyawan baru</a></div>' : '');
      };
      /* golongan darah mengikuti karyawan yang dipilih; hasil scan dipakai bila data karyawan masih kosong */
      var ikutGol = function (k) {
        var el = f.elements.GolDarah, scan = el.classList.contains('ocr-isi') ? el.value : ''; golAwal = (k && k.GolDarah) || '';
        el.innerHTML = opsi(opsiGol(golAwal), golAwal || scan, '—'); if (golAwal) el.classList.remove('ocr-isi');
        if (scan && golAwal && golAwal.replace(/[+-]$/, '') !== scan.replace(/[+-]$/, '')) Toast.tampil('Golongan darah di scan (' + scan + ') berbeda dengan data karyawan (' + golAwal + '). Periksa dulu.', true);
      };
      var pilih = function (k) { ikutGol(k); f.NoID.value = k.NoID; cari.value = k.NoID + ' - ' + k.Nama; sar.hidden = true; kartuK(k); panel(); };
      if (!id) {
        cari.addEventListener('input', function () { if (f.NoID.value) ikutGol(null); f.NoID.value = ''; kartuK(null); tampilSaran(); });
        cari.addEventListener('keydown', function (e) { if (sar.hidden || !cocok.length) return; if (e.key === 'ArrowDown') { idx = Math.min(cocok.length - 1, idx + 1); e.preventDefault(); } else if (e.key === 'ArrowUp') { idx = Math.max(0, idx - 1); e.preventDefault(); } else if (e.key === 'Enter') { e.preventDefault(); pilih(cocok[Math.max(0, idx)]); return; } $$('[data-i]', sar).forEach(function (x, i) { x.style.background = i === idx ? 'var(--teal-bg)' : ''; }); });
        sar.addEventListener('mousedown', function (e) { var it = e.target.closest('[data-i]'); if (it) { e.preventDefault(); pilih(cocok[+it.getAttribute('data-i')]); } });
        cari.addEventListener('blur', function () { setTimeout(function () { sar.hidden = true; }, 150); });
        if (!pilihNo) setTimeout(function () { cari.focus(); }, 50);
      }
      /* unggah bukti */
      var zona = $('#zonaUnggah', ctx.el), fi = $('#fileBukti', ctx.el);
      var setFile = function (file) { if (!file) return; if (!/^(application\/pdf|image\/(jpeg|png))$/.test(file.type)) return Toast.tampil('Format harus PDF, JPG, atau PNG.', true); if (file.size > 5242880 && !/^image/.test(file.type)) return Toast.tampil('Ukuran berkas melebihi 5 MB.', true); buktiFile = file; $('#namaBukti', ctx.el).textContent = file.name + ' (' + Math.round(file.size / 1024) + ' KB)'; };
      fi.onchange = function () { setFile(fi.files[0]); };
      ['dragover', 'dragenter'].forEach(function (ev) { zona.addEventListener(ev, function (e) { e.preventDefault(); zona.classList.add('seret'); }); });
      ['dragleave', 'drop'].forEach(function (ev) { zona.addEventListener(ev, function (e) { e.preventDefault(); zona.classList.remove('seret'); if (ev === 'drop') setFile(e.dataTransfer.files[0]); }); });
      ctx.on('click', '[data-bukti]', function (e, b) { e.preventDefault(); sibuk(b, bukaBerkas(b.getAttribute('data-bukti'))); });
      ctx.on('click', '[data-ke]', function (e, b) { $('#' + b.getAttribute('data-ke'), ctx.el).scrollIntoView({ behavior: 'smooth', block: 'start' }); });
      $('#resetF', ctx.el).onclick = function () { Modal.konfirmasi('Reset form?', 'Semua isian yang belum disimpan akan dikosongkan.', 'Reset').then(function (y) { if (y) { location.hash = '#/input'; Router.tampilkan(); } }); };
      /* baca hasil MCU dari scan (OCR Google Drive) */
      var fs = $('#fileScan', ctx.el), bs = $('#btnScan', ctx.el), oh = $('#ocrHasil', ctx.el);
      var LABEL_OCR = { TglMCU: 'Tanggal MCU', TempatMCU: 'Tempat MCU', Visus: 'Visus', Merokok: 'Merokok', BMI: 'BMI', GulaDarah: 'Gula darah', Sistolik: 'Sistolik', Diastolik: 'Diastolik', LDL: 'LDL', TotalKolesterol: 'Total kolesterol', Audiometri: 'Audiometri', Spirometri: 'Spirometri', XRay: 'X-Ray', MantouxTest: 'Mantoux', TipeMCU: 'Tipe MCU', KeteranganRujukan: 'Keterangan rujukan', KadarPb: 'Pb darah', KadarCr: 'Kromium urin', LogamBerat: 'Logam berat', GolDarah: 'Golongan darah', LabUrin: 'Lab urin', LabDarah: 'Lab darah' };
      /* DASS21: 21 jawaban di layar ↔ satu isian tersembunyi "1-0-2-…" */
      var jwb = DASS.BUTIR.map(function () { return null; }), dInfo = $('#dassInfo', ctx.el);
      String(f.elements.DASS21.value || '').split('-').forEach(function (v, i) { if (/^[0-3]$/.test(v) && i < 21) jwb[i] = +v; });
      var gambarDass = function () {
        var n = jwb.filter(function (v) { return v !== null; }).length;
        f.elements.DASS21.value = n ? jwb.map(function (v) { return v === null ? '' : v; }).join('-') : '';
        $$('.dass-b', ctx.el).forEach(function (b, i) { $$('[data-dass]', b).forEach(function (x, c) { x.classList.toggle('on', jwb[i] === c); x.setAttribute('aria-checked', jwb[i] === c); }); b.classList.toggle('kosong-b', n > 0 && jwb[i] === null); });
        $('#dassSkor', ctx.el).innerHTML = !n ? '<span class="chip">Belum diisi</span>' : DASS.hitung(jwb).map(function (s) { return '<span class="chip ' + warnaDass(s.kategori) + '">' + s.label + ': <b class="num">' + (s.skor === null ? '–' : s.skor) + '</b>' + (s.kategori ? ' · ' + s.kategori : '') + '</span>'; }).join('') + (n < 21 ? '<span class="chip merah">' + (21 - n) + ' butir belum terisi</span>' : '');
      };
      gambarDass();
      ctx.on('click', '[data-dass]', function (e, b) { var w = b.closest('.dass-b'); jwb[+w.getAttribute('data-b') - 1] = +b.getAttribute('data-dass'); w.classList.remove('ragu'); gambarDass(); });
      $('#dassKosong', ctx.el).onclick = function () { jwb = jwb.map(function () { return null; }); $$('.dass-b', ctx.el).forEach(function (b) { b.classList.remove('ragu'); }); dInfo.hidden = true; gambarDass(); };
      var infoDass = function (jenis, isi) { dInfo.hidden = false; dInfo.innerHTML = '<div class="catatan ' + jenis + '" style="margin:10px 0">' + ikon(jenis === 'info' ? 'scan-text' : 'triangle-alert') + '<span>' + isi + '</span></div>'; };
      /* skor yang ditulis klinik di lembar kesimpulan (bila terbaca) dibandingkan dengan skor dari lingkaran */
      var bandingKlinik = function (kl) {
        if (!kl) return '';
        var ada = DASS.hitung(jwb).filter(function (s) { return kl[s.k] != null && s.skor !== null; }), beda = ada.filter(function (s) { return s.skor !== kl[s.k]; });
        if (!ada.length) return '';
        return beda.length ? ' <b style="color:var(--unfit)">Berbeda dengan skor yang ditulis klinik: ' + beda.map(function (s) { return s.label + ' ' + s.skor + ' di sini, ' + esc(kl[s.k]) + ' di lembar klinik'; }).join('; ') + '.</b>' : ' Skor ' + ada.map(function (s) { return s.label; }).join(', ') + ' cocok dengan yang ditulis klinik.';
      };
      var isiDass = function (d) {
        var beda = jwb.some(function (v, i) { return v !== null && v !== d.jawaban[i]; });
        return (beda ? Modal.konfirmasi('Ganti jawaban DASS21?', 'Jawaban di formulir yang dibaca berbeda dengan isian sekarang.', 'Ganti') : Promise.resolve(true)).then(function (y) {
          if (!y) return;
          jwb = d.jawaban.slice(); gambarDass();
          $$('.dass-b', ctx.el).forEach(function (b, i) { b.classList.toggle('ragu', d.ragu.indexOf(i + 1) >= 0); });
          $('#dassRinci', ctx.el).open = true;
          var n = jwb.filter(function (v) { return v !== null; }).length;
          infoDass(d.ragu.length ? 'warn' : 'info', d.kosong ? 'Tabel DASS21 ditemukan, tetapi tanda jawabannya tidak terbaca. Isi lewat daftar di bawah.' :
            '<b>' + n + ' dari 21 jawaban terbaca.</b> ' + (d.ragu.length ? 'Periksa butir berwarna kuning: ' + d.ragu.join(', ') + '. ' : '') + 'Cocokkan dengan kertasnya sebelum menyimpan.' + bandingKlinik(d.klinik) + (f.NoID.value ? '' : ' Pastikan karyawan yang dipilih benar.'));
        });
      };
      var fd = $('#fileDass', ctx.el), bd = $('#btnDass', ctx.el);
      bd.onclick = function () { fd.value = ''; fd.click(); };
      fd.onchange = function () {
        var file = fd.files[0]; if (!file) return;
        if (!/^(application\/pdf|image\/(jpeg|png))$/.test(file.type)) return Toast.tampil('Format harus PDF, JPG, atau PNG.', true);
        sibuk(bd, DASS.baca(file).then(function (d) {
          if (d) return isiDass(d);
          $('#dassRinci', ctx.el).open = true;
          infoDass('warn', 'Tabel DASS21 tidak ditemukan di berkas ini. Pastikan seluruh tabel terlihat dan tidak terpotong, lalu coba lagi, atau isi lewat daftar di bawah.');
        }).catch(Toast.galat));
      };
      var isiDariScan = function (r) {
        /* laporan terpisah (mis. PbCr) milik karyawan yang sudah punya MCU di tanggal dekat → tawarkan melengkapi MCU itu */
        if (!id && r.mcuSama && r.karyawan && r.karyawan.cocok && !r._lanjutBaru) {
          var ms = r.mcuSama, kc = r.karyawan.cocok;
          return Modal.konfirmasi('Lengkapi MCU yang sudah ada?', '<b>' + esc(kc.Nama) + ' (' + esc(kc.NoID) + ')</b> sudah punya MCU tanggal <b>' + esc(tglId(ms.TglMCU)) + '</b>' + (ms.selisihHari ? ' (selisih ' + ms.selisihHari + ' hari dari dokumen)' : '') + '. Hasil scan ini (mis. laporan PbCr) akan diisikan ke MCU itu, hanya pada kolom yang masih kosong.', 'Ya, lengkapi MCU itu').then(function (y) {
            if (y) { if (r.nilai) delete r.nilai.TglMCU; /* tanggal MCU yang sudah ada dipertahankan */ try { sessionStorage.setItem('ocrTitip', JSON.stringify({ id: ms.IDMCU, r: r, t: Date.now() })); } catch (e) { } location.hash = '#/input?id=' + encodeURIComponent(ms.IDMCU); return; }
            r._lanjutBaru = true; return isiDariScan(r);
          });
        }
        var nilai = r.nilai || {}, kosong = [], beda = [];
        /* karyawan di dokumen → pilih otomatis bila formulir belum memilih karyawan */
        var kr = r.karyawan || {}, dok = kr.dokumen || {}, ck = kr.cocok, infoK = '';
        var labelDok = esc([dok.nama, dok.noid].filter(String).join(' · '));
        if (ck && !id && !f.NoID.value) {
          var kk = kar.filter(function (k) { return String(k.NoID) === String(ck.NoID); })[0];
          if (kk) { pilih(kk); infoK = '<br>' + ikon('user-check') + ' Karyawan dipilih otomatis dari ' + (ck.cara === 'NoID' ? 'NoID' : 'nama') + ' di dokumen: <b>' + esc(kk.Nama) + ' (' + esc(kk.NoID) + ')</b>. Pastikan sudah benar.'; }
        } else if (ck && f.NoID.value && String(ck.NoID) !== String(f.NoID.value)) {
          infoK = '<br><b style="color:var(--unfit)">' + ikon('triangle-alert') + ' Dokumen ini atas nama ' + esc(ck.Nama) + ' (' + esc(ck.NoID) + '), bukan karyawan yang dipilih.</b>';
        } else if (!ck && r.karyawan && r.karyawan.ganda && !f.NoID.value) {
          infoK = '<br>' + ikon('triangle-alert') + ' Ada <b>' + esc(String(r.karyawan.ganda)) + ' karyawan</b> bernama <b>' + labelDok + '</b> di menu Karyawan. Pilih yang benar secara manual (cek NoID atau tanggal lahir).';
        } else if (!ck && labelDok && !f.NoID.value) {
          infoK = '<br>' + ikon('user-x') + ' Dokumen atas nama <b>' + labelDok + '</b> belum ditemukan di menu Karyawan. Pilih karyawan secara manual, atau daftarkan dulu lewat Karyawan → Tambah Karyawan.';
        }
        Object.keys(nilai).forEach(function (k) {
          var el = f.elements[k]; if (!el || el.type === 'file') return;
          var lama = String(el.value || '').trim(), baru = String(nilai[k]);
          if (k === 'GolDarah' && lama && lama !== baru && lama.replace(/[+-]$/, '') === baru.replace(/[+-]$/, '')) { if (!/[+-]$/.test(lama)) kosong.push(k); else if (/[+-]$/.test(baru)) beda.push(k); return; }   // rhesus baru melengkapi data lama
          if (!lama) kosong.push(k); else if (lama !== baru) beda.push(k);
        });
        var terapkan = function (daftar) {
          daftar.forEach(function (k) { var el = f.elements[k]; el.value = nilai[k]; el.classList.add('ocr-isi'); });
          f.dispatchEvent(new Event('change'));
          return daftar.length;
        };
        var tampil = function (n) {
          if (r.dass) isiDass(r.dass);
          oh.hidden = false;
          oh.innerHTML = '<div class="catatan ' + (n ? 'info' : 'warn') + '" style="margin-bottom:12px">' + ikon(n ? 'scan-text' : 'triangle-alert') + '<span>' +
            (n ? '<b>' + n + ' nilai terisi dari scan</b> (ditandai kuning). Periksa sekali lagi dengan berkas aslinya sebelum menyimpan.' : r.dass ? 'Jawaban DASS21 terbaca dari berkas ini. Lihat bagian DASS21 di bawah.' : 'Tidak ada nilai baru yang bisa dibaca dari berkas ini. Pastikan scan tegak, jelas, dan tidak buram.') + infoK +
            (n && r.dass ? '<br>' + ikon('circle-check') + ' Formulir DASS21 juga terbaca' + (r.dass.halaman ? ' di halaman ' + r.dass.halaman : '') + '. Periksa di bagian DASS21 di bawah.' : r.tanpaDass ? '<br>Jawaban formulir DASS21 tidak terbaca dari berkas ini. Bila formulirnya ada, isi lewat bagian DASS21 di bawah.' + (r.dassKlinik ? ' Skor yang ditulis klinik: ' + DASS.SKALA.filter(function (s) { return r.dassKlinik[s.k] != null; }).map(function (s) { return s.label + ' ' + esc(r.dassKlinik[s.k]); }).join(', ') + '.' : '') : '') +
            ((r.perhatian || []).length ? '<br>' + ikon('triangle-alert') + ' Ditandai lab di luar rujukan: <b>' + r.perhatian.map(esc).join(', ') + '</b>. Pertimbangkan saat mengisi Lab darah.' : '') +
            (r.teks ? '<details style="margin-top:6px"><summary>Lihat teks hasil baca</summary><pre class="ocr-teks"></pre></details>' : '') + '</span></div>';
          var pre = $('.ocr-teks', oh); if (pre) pre.textContent = r.teks;
          Toast.tampil(n || r.dass ? (n ? n + ' nilai' : 'DASS21') + ' terisi · periksa sebelum simpan' : 'Tidak ada nilai yang terbaca', !n && !r.dass);
        };
        if (!beda.length) return tampil(terapkan(kosong));
        return Modal.konfirmasi('Ganti isian yang sudah ada?', 'Hasil scan berbeda dengan isian sekarang:<ul style="margin:8px 0 0;padding-left:18px">' + beda.map(function (k) { return '<li>' + esc(LABEL_OCR[k] || k) + ': <s>' + esc(f.elements[k].value) + '</s> → <b>' + esc(nilai[k]) + '</b></li>'; }).join('') + '</ul>', 'Ganti').then(function (y) {
          tampil(terapkan(y ? kosong.concat(beda) : kosong));
        });
      };
      bs.onclick = function () { fs.value = ''; fs.click(); };
      if (id) { try { var titip = JSON.parse(sessionStorage.getItem('ocrTitip') || 'null'); if (titip && titip.id === id && Date.now() - (titip.t || 0) < 600000) ctx.nanti(function () { isiDariScan(titip.r); }); else if (titip) sessionStorage.removeItem('ocrTitip'); /* tetap disimpan sampai MCU disimpan: render ulang (data disegarkan) mengisi lagi */ } catch (e) { } }
      fs.onchange = function () {
        var file = fs.files[0]; if (!file) return;
        if (!/^(application\/pdf|image\/(jpeg|png))$/.test(file.type)) return Toast.tampil('Format harus PDF, JPG, atau PNG.', true);
        if (file.size > 31457280) return Toast.tampil('Ukuran berkas maksimal 30 MB.', true);
        /* formulir DASS21 yang ikut di berkas yang sama dibaca sekalian (di peramban) */
        var dass = DASS.baca(file).catch(function () { return null; });
        /* PDF di atas 5 MB dikecilkan dulu di peramban (batas kirim ke server) */
        var siap = file.type === 'application/pdf' && file.size > 5000000 ? dass.then(function () { return DASS.kecilkanPdf(file, 5000000); }) : Promise.resolve(file);
        sibuk(bs, siap.then(bacaBerkas).then(function (b) { return T('ocr.baca', { berkas: b }, { batasMs: 240000 /* berkas 30 halaman butuh lebih lama */ }); }).then(function (r) {
          return dass.then(function (d) { if (d && !d.kosong) r.dass = { jawaban: d.jawaban, ragu: d.ragu, halaman: d.halaman, klinik: r.dassKlinik }; else r.tanpaDass = true; return isiDariScan(r); });
        }, function (e) { Toast.galat(e); return dass.then(function (d) { if (d && !d.kosong) return isiDass(d); }); }));
      };
      f.addEventListener('input', function (e) { if (e.target.classList) e.target.classList.remove('ocr-isi'); });
      /* simpan */
      var kirim = function (konfirmasi) {
        try { sessionStorage.removeItem('ocrTitip'); } catch (e) { }
        var v = nilaiForm(f); delete v.Bukti;
        if (v.GolDarah === golAwal) delete v.GolDarah;                 /* hanya dikirim bila berubah */
        if (id) v.IDMCU = id;
        if (!v.NoID) { tandaiGalat(f, { NoID: 'Pilih karyawan dari daftar' }); cari.classList.add('salah'); cari.focus(); return Promise.resolve(); }
        return bacaBerkas(buktiFile).then(function (b) {
          return T('mcu.simpan', { data: v, bukti: b, konfirmasi: !!konfirmasi }, { sesudah: [['karyawan.detail', { NoID: v.NoID }]] });
        }).then(function (r) { Toast.tampil('Data berhasil disimpan · ' + r.IDMCU); location.hash = '#/karyawan/' + encodeURIComponent(r.NoID); }, function (e) {
          if (e.code === 'KONFIRMASI') {
            return Modal.konfirmasi('Periksa kembali sebelum menyimpan', '<ul style="margin:0;padding-left:18px">' + e.fields.peringatan.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ul><p class="muted kecil" style="margin-top:10px">Lanjutkan bila angka sudah benar.</p>', 'Tetap simpan').then(function (y) { if (y) return kirim(true); });
          }
          if (e.fields && e.fields.DASS21) { $('#dassRinci', ctx.el).open = true; infoDass('err', esc(e.fields.DASS21)); }
          if (e.fields) { if (e.fields.Bukti) zona.classList.add('salah'); tandaiGalat(f, e.fields); Toast.tampil(e.message, true); return; }
          Toast.galat(e);
        });
      };
      f.addEventListener('submit', function (e) { e.preventDefault(); sibuk($('#btnSimpan', ctx.el), kirim(false)); });
    });
  }
});

/* =====================================================================
 * FOLLOW UP (F-04)
 * =================================================================== */
Router.daftar('followup', {
  judul: 'Follow Up', kerangka: kerangkaTabel,
  muat: function () { return [['fu.list', {}]]; },
  render: function (ctx) {
    var s = ctx.st; s.status = s.status || ''; s.kat = s.kat || ''; s.cari = s.cari || ''; if (ctx.q.id) s.pilih = ctx.q.id;
    return Q('fu.list', {}).then(function (d) {
      if (ctx.basi()) return;
      var kats = []; d.item.forEach(function (i) { if (i.KategoriTerakhir && kats.indexOf(i.KategoriTerakhir) < 0) kats.push(i.KategoriTerakhir); });
      ctx.el.innerHTML = '<header class="kepala"><div class="judul"><div class="eyebrow">' + ikon('clipboard-check', 'k') + ' Modul Pemantauan Kesehatan Kerja</div><h1>Pemantauan Follow Up Karyawan</h1><p>Pantau status lanjutan karyawan dengan hasil MCU FU atau Temporary UNFIT hingga dinyatakan FIT.</p></div>' +
        '<div class="aksi-kepala"><div class="kartu kpi-s" style="cursor:default"><span class="ik ik-fu" style="width:40px;height:40px;border-radius:10px;display:grid;place-items:center">' + ikon('clipboard-check') + '</span><div><small style="margin:0">Total Perlu Follow Up</small><span class="angka">' + d.item.length + '</span></div></div>' +
        '<div class="kartu kpi-s" style="cursor:default;border-color:var(--unfit-bg)"><span class="ik ik-unfit" style="width:40px;height:40px;border-radius:10px;display:grid;place-items:center">' + ikon('triangle-alert') + '</span><div><small style="margin:0;color:var(--unfit)">Umur Follow Up &gt; 30 Hari</small><span class="angka" style="color:var(--unfit)">' + d.lebih30 + '</span></div></div></div></header>' +
        '<div class="kartu filter" style="padding:14px 16px"><span class="lbl">Status:</span><div class="segmen" id="segSt">' + [['', 'Semua'], ['FU', 'FU'], ['Temporary UNFIT', 'Temporary UNFIT']].map(function (x) { return '<button type="button" data-st="' + x[0] + '" class="' + (s.status === x[0] ? 'on' : '') + '">' + x[1] + '</button>'; }).join('') + '</div>' +
        '<select class="inp" id="fuKat" style="max-width:220px" aria-label="Kategori">' + opsi(kats, s.kat, 'Semua Kategori') + '</select><label class="cari">' + ikon('search') + '<input class="inp" id="fuCari" placeholder="Cari nama atau NoID…" value="' + esc(s.cari) + '"></label></div>' +
        '<div class="grid g-dash mt" style="grid-template-columns:minmax(0,1.3fr) minmax(320px,1fr)"><div><div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:10px"><h2 id="judulDaftar"></h2><span class="muted kecil">Klik untuk melihat detail</span></div><div class="grid" id="fuDaftar" style="gap:10px"></div></div><aside class="kartu" id="fuPanel" style="align-self:start;position:sticky;top:20px"></aside></div>';
      var gambar = function () {
        var q = s.cari.toLowerCase();
        var f = d.item.filter(function (i) { return (!s.status || i.Status === s.status) && (!s.kat || i.KategoriTerakhir === s.kat) && (!q || (i.Nama + ' ' + i.NoID).toLowerCase().indexOf(q) >= 0); });
        $('#judulDaftar', ctx.el).textContent = 'Daftar Karyawan (' + f.length + ')';
        if (s.pilih && !d.item.some(function (i) { return i.IDMCU === s.pilih; })) s.pilih = '';
        if (!s.pilih && f[0] && matchMedia('(min-width: 768px)').matches) s.pilih = f[0].IDMCU;
        $('#fuDaftar', ctx.el).innerHTML = f.length ? f.map(function (i) {
          return '<button type="button" class="pilih-k' + (i.IDMCU === s.pilih ? ' on' : '') + '" data-pilih="' + esc(i.IDMCU) + '"><div class="baris1"><div><b style="font-size:15px">' + esc(i.Nama) + '</b><span class="tag-id">' + esc(i.NoID) + '</span></div>' + lencana(i.Status) + '</div><div class="baris2"><span>' + esc(i.Departemen || '-') + ' • Kategori: <b style="color:var(--ink)">' + esc(i.KategoriTerakhir || '-') + '</b></span>' + (i.Umur > 30 ? '<span class="umur-merah">' + ikon('triangle-alert', 'k') + i.Umur + ' hari - Perlu Tindakan</span>' : '<span>' + i.Umur + ' hari sejak MCU</span>') + '</div></button>';
        }).join('') : '<div class="kartu">' + kosong(d.item.length ? 'Tidak ada yang cocok dengan filter.' : 'Tidak ada karyawan berstatus FU / Temporary UNFIT. 🎉', 'circle-check') + '</div>';
        panelFu();
      };
      var panelFu = function () {
        var i = d.item.filter(function (x) { return x.IDMCU === s.pilih; })[0], p = $('#fuPanel', ctx.el);
        if (!i) { p.innerHTML = kosong('Pilih karyawan di daftar untuk melihat riwayat dan menambah catatan follow-up.', 'clipboard-check'); return; }
        p.innerHTML = '<div style="display:flex;justify-content:space-between;gap:8px"><div><small class="muted">Karyawan Terpilih</small><h2 style="font-size:20px;margin-top:2px"><a href="#/karyawan/' + encodeURIComponent(i.NoID) + '" style="color:inherit;text-decoration:none">' + esc(i.Nama) + '</a></h2><p class="muted">' + esc(i.NoID) + ' • ' + esc(i.Departemen || '-') + '</p></div>' + lencana(i.Status) + '</div>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap;margin:10px 0 16px"><span class="chip">MCU ' + tglId(i.TglMCU) + '</span><span class="chip">Kategori: <b>' + esc(i.KategoriTerakhir || '-') + '</b></span><span class="chip ' + (i.Umur > 30 ? 'merah' : '') + '">' + i.Umur + ' hari' + (i.Umur > 30 ? ' - Perlu Tindakan' : '') + '</span></div>' +
          (i.Rekomendasi ? '<div class="catatan info" style="margin-bottom:14px">' + ikon('stethoscope') + '<span><b>Rekomendasi dokter:</b> ' + esc(i.Rekomendasi) + '</span></div>' : '') +
          '<h3 style="display:flex;gap:8px;align-items:center;margin:4px 0 10px">' + ikon('history') + 'Riwayat Follow-Up Sebelumnya</h3><div class="grid" style="gap:8px;max-height:260px;overflow:auto">' + (i.followup.length ? i.followup.slice().reverse().map(function (f) { return '<div class="riwayat"><div class="atas">Ke-' + f.Ke + ' • ' + esc(f.Kategori || '-') + '<span class="num">' + tglId(f.Tanggal) + '</span></div><div>' + esc(f.Tindakan) + '</div><div class="kecil muted">Hasil: <b style="color:var(--ink)">' + esc(f.Hasil) + '</b></div></div>'; }).join('') : '<p class="muted kecil">Belum ada catatan follow-up.</p>') + '</div>' +
          '<form id="fFu" class="grid" style="border-top:1px solid var(--line);margin-top:16px;padding-top:16px" novalidate><h3>Tambah Catatan Follow-Up</h3><div class="fgrid d2"><div class="f"><label>Tanggal</label><input class="inp" type="date" name="Tanggal" value="' + hariIni() + '" max="' + hariIni() + '"></div><div class="f"><label>Kategori</label><select class="inp" name="Kategori">' + opsi(M().KategoriFU, i.KategoriTerakhir) + '</select></div></div>' +
          '<div class="f"><label>Tindakan</label><textarea class="inp" name="Tindakan" placeholder="Catat hasil pemeriksaan ulang, konsultasi dokter, atau terapi…"></textarea></div>' +
          '<div class="f"><span class="lbl">Hasil</span><div class="radio-kartu"><label><input type="radio" name="Hasil" value="Masih FU" checked><span><b>Masih FU</b><small>Lanjutkan pemantauan</small></span></label><label><input type="radio" name="Hasil" value="FIT"><span><b style="color:var(--fit)">FIT</b><small>Otomatis menutup status menjadi FIT</small></span></label></div></div>' +
          '<button class="btn utama-b" type="submit" style="width:100%">' + ikon('save') + 'Simpan Catatan Follow-Up</button></form>';
        var ff = $('#fFu', p);
        ff.addEventListener('submit', function (e) {
          e.preventDefault(); var v = nilaiForm(ff); v.IDMCU = i.IDMCU;
          var lanjut = v.Hasil === 'FIT' ? Modal.konfirmasi('Tutup follow-up sebagai FIT?', 'Status MCU ' + esc(i.Nama) + ' akan berubah menjadi <b>FIT</b> dengan tanggal penutupan ' + tglId(v.Tanggal) + '.', 'Ya, FIT') : Promise.resolve(true);
          lanjut.then(function (y) { if (!y) return; sibuk($('button[type=submit]', ff), T('fu.simpan', v, { sesudah: [['fu.list', {}]] }).then(function (r) { Toast.tampil(r.statusMcu === 'FIT' ? 'Follow-up ditutup — status menjadi FIT' : 'Catatan follow-up tersimpan'); if (r.statusMcu === 'FIT') s.pilih = ''; Router.tampilkan({ diam: true }); }, function (er) { if (er.fields) tandaiGalat(ff, er.fields); else Toast.galat(er); })); });
        });
      };
      gambar();
      ctx.on('click', '[data-st]', function (e, b) { s.status = b.getAttribute('data-st'); $$('[data-st]', ctx.el).forEach(function (x) { x.classList.toggle('on', x === b); }); gambar(); });
      ctx.on('click', '[data-pilih]', function (e, b) { s.pilih = b.getAttribute('data-pilih'); $$('[data-pilih]', ctx.el).forEach(function (x) { x.classList.toggle('on', x === b); }); panelFu(); if (!matchMedia('(min-width: 1024px)').matches) $('#fuPanel', ctx.el).scrollIntoView({ behavior: 'smooth' }); });
      $('#fuKat', ctx.el).onchange = function (e) { s.kat = e.target.value; gambar(); };
      $('#fuCari', ctx.el).addEventListener('input', debounce(function (e) { s.cari = e.target.value.trim(); gambar(); }, 120));
    });
  }
});

/* =====================================================================
 * LAPORAN (F-05): Laporan Kuartal + Rekap Tabel
 * =================================================================== */
function fLap() { var s = HST.laporan = HST.laporan || {}; s.tab = s.tab || 'kuartal'; s.periode = s.periode || kuartalDari(hariIni()); s.rekap = s.rekap || { jenis: 'kuartal', nilai: s.periode, dept: '', status: '', kategori: '' }; return s; }
Router.daftar('laporan', {
  judul: 'Laporan',
  muat: function () { var s = fLap(); return s.tab === 'kuartal' ? [['lap.kuartal', { periode: s.periode }]] : [['lap.rekap', s.rekap]]; },
  render: function (ctx) {
    var s = fLap();
    var kepalaL = kepala('Laporan Pengelolaan Kesehatan Kerja (F-05)', 'Pelaporan berkala sesuai Kepdirjen Minerba No. 185.K/37.04/DJB/2019', '<span class="chip hijau">' + ikon('circle-check', 'k') + 'Data terhitung otomatis</span>') +
      '<div class="tabs" role="tablist"><button type="button" data-tab="kuartal" class="' + (s.tab === 'kuartal' ? 'on' : '') + '">Laporan Kuartal (Kepdirjen 185/2019)</button><button type="button" data-tab="rekap" class="' + (s.tab === 'rekap' ? 'on' : '') + '">Rekap Tabel MCU</button></div>';
    ctx.on('click', '[data-tab]', function (e, b) { s.tab = b.getAttribute('data-tab'); Router.tampilkan({ tetapGulir: true }); });
    return s.tab === 'kuartal' ? lapKuartal(ctx, s, kepalaL) : lapRekap(ctx, s, kepalaL);
  }
});
function lapKuartal(ctx, s, kepalaL) {
  return Q('lap.kuartal', { periode: s.periode }).then(function (L) {
    if (ctx.basi()) return;
    var I = L.indikator, X = L.indikatorInput;
    var indK = function (k, v, lb, warna) { return '<div class="kartu"><small style="font-weight:600;color:var(--ink)">' + k + '</small><b style="color:' + (warna || 'var(--ink)') + '">' + v + '</b><small>' + lb + '</small></div>'; };
    var tbl = function (kepalaT, baris, kanan) { return '<div class="kartu rapat"><div class="tabel-w"><table class="t"><thead><tr>' + kepalaT.map(function (h, i) { return '<th' + (kanan && i > 0 ? ' style="text-align:right"' : '') + '>' + h + '</th>'; }).join('') + '</tr></thead><tbody>' + baris.map(function (r) { return '<tr>' + r.map(function (c, i) { return '<td' + (kanan && i > 0 ? ' class="num" style="text-align:right"' : '') + '>' + c + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div></div>'; };
    var dok = L.dokumen.length ? '<div class="kartu mt"><h3 style="margin-bottom:8px">Dokumen terbit untuk ' + esc(L.periode.kuartal) + '</h3>' + L.dokumen.map(function (d) { return '<div class="item" style="cursor:default"><span class="ik ik-teal">' + ikon('file-text') + '</span><div><b>' + esc(d.Nama) + '</b><p>Terbit ' + esc(String(d.Terbit).slice(0, 16)) + ' oleh ' + esc(d.DiterbitkanOleh) + '</p></div><div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn k" data-buka="' + esc(d.FileIdPDF) + '">' + ikon('download', 'k') + 'PDF</button>' + (d.FileIdDOCX ? '<button class="btn k" data-unduh="' + esc(d.FileIdDOCX) + '">' + ikon('download', 'k') + 'DOCX</button>' : '') + '</div></div>'; }).join('') + '</div>' : '';
    ctx.el.innerHTML = kepalaL +
      '<div class="kartu filter tak-cetak" style="padding:14px 16px"><span class="lbl">Pilih Kuartal:</span><select class="inp" id="lpPer" style="max-width:300px">' + opsi(daftarKuartal(12).map(function (k) { return { v: k, l: labelKuartal(k) }; }), s.periode) + '</select>' +
      '<span style="flex:1"></span><button class="btn" id="isiData">' + ikon('pencil') + 'Isi Data Kuartal</button><button class="btn utama-b" id="terbit">' + ikon('cloud-upload') + 'Terbitkan PDF & DOCX ke Drive</button><button class="btn" id="cetakL">' + ikon('printer') + 'Cetak</button></div>' + dok +
      '<article class="kartu dokumen mt"><div class="dok-kop"><div style="display:flex;gap:14px"><span class="avatar" style="border-radius:12px">' + ikon('building-2', 'b') + '</span><div><div class="eyebrow" style="margin:0">Formulir standar F-05</div><h2 style="font-size:20px">LAPORAN PENGELOLAAN KESEHATAN KERJA</h2><p class="muted">Periode Pelaporan: Q' + L.periode.kuartal.slice(-1) + ' ' + L.periode.tahun + ' (' + tglId(L.periode.mulai, true) + ' – ' + tglId(L.periode.akhir, true) + ')</p></div></div><div style="text-align:right"><small class="muted">Kode Dokumen</small><br><b>' + esc(L.kodeDokumen) + '</b></div></div>' +
      '<div class="info-pt"><div><small>Nama Perusahaan</small><b>' + esc(L.profil.NamaPerusahaan || '-') + '</b></div><div><small>Penanggung Jawab Operasional (PJO)</small><b>' + esc(L.profil.NamaPJO || '— isi di Pengaturan') + '</b></div><div><small>No. Izin Usaha</small><b>' + esc(L.profil.NoIzin || '-') + '</b></div><div><small>Total Tenaga Kerja Aktif</small><b style="color:var(--teal-d)">' + L.jumlahKaryawan + ' Karyawan</b></div></div>' +
      '<section class="sec"><h3>1. Indikator Kinerja Kesehatan Kerja (Lagging Indicators)</h3><p>Data: jam kerja ' + angka(X.JamKerjaKumulatif, 0) + ' · pekerja kumulatif ' + angka(X.PekerjaKumulatif, 0) + ' · layak ' + angka(X.PekerjaLayak, 0) + (+X.PekerjaLayak === L.layakOtomatis ? ' (otomatis)' : '') + ' · sakit ' + angka(X.PekerjaSakit, 0) + ' · hari hilang ' + angka(X.HariHilang, 0) + ' · spell ' + angka(X.JumlahSpell, 0) + '</p><div class="ind">' +
      indK('RKK', I.RKK == null ? '–' : angka(I.RKK) + '%', 'Rasio Kelayakan Kerja', 'var(--fit)') + indK('CMR', I.CMR == null ? '–' : angka(I.CMR) + '%', 'Crude Morbidity Rate') + indK('MFR', I.MFR == null ? '–' : angka(I.MFR, 1), 'Morbidity Frequency Rate') + indK('SSR', I.SSR == null ? '–' : angka(I.SSR), 'Sickness Severity Rate') + indK('Keparahan Absensi', I.KeparahanAbsensi == null ? '–' : angka(I.KeparahanAbsensi, 1), 'Hari hilang / juta jam', 'var(--tu)') + indK('Kasus PAK', angka(I.PAK, 0), 'Penyakit Akibat Kerja', 'var(--fit)') + '</div></section>' +
      '<section class="sec"><h3>2. Faktor Risiko Lingkungan Kerja</h3><p>Centang per kuartal lewat tombol "Isi Data Kuartal".</p>' + tbl(['Faktor Risiko', 'Ada/Tidak', 'Keterangan'], L.lingkungan.map(function (x) { return [esc(x.Faktor), x.Ada === 'Ada' ? '<span class="st st-tu">' + ikon('triangle-alert') + 'Ada</span>' : '<span class="muted">' + esc(x.Ada || '-') + '</span>', esc(x.Keterangan || '')]; })) + '</section>' +
      '<section class="sec"><h3>3. Data Faktor Risiko Kesehatan Karyawan</h3><p>' + L.jumlahMcu + ' karyawan menjalani MCU pada periode ini. Persentase dari jumlah karyawan yang MCU.</p><div class="grid g2">' +
      tbl(['Jumlah Faktor Risiko', 'Jumlah Karyawan', '%'], L.sebaran.map(function (x) { return [x.j, x.n, x.pct + '%']; }).concat((L.tingkat || []).map(function (x) { return ['<b style="color:' + TINGKAT_RISIKO[x.tingkat].c + '">' + esc(x.label) + '</b>', x.n, x.pct + '%']; })), true) + tbl(['Abnormal Faktor Risiko Kesehatan', 'Jumlah', '%'], L.abnormal.map(function (x) { return [esc(x.label), x.n, x.pct + '%']; }), true) + '</div></section>' +
      '<section class="sec"><h3>4. Analisis Hasil MCU (Parameter Normal/Abnormal)</h3><p>Keterangan rujukan dapat diisi lewat "Isi Data Kuartal".</p>' + tbl(['Parameter MCU', 'Normal', 'Abnormal', 'Keterangan'], L.parameter.map(function (x) { return [esc(x.label), '<span style="color:var(--fit)">' + (x.normal || '-') + '</span>', '<span style="color:' + (x.abnormal ? 'var(--tu)' : 'inherit') + '">' + (x.abnormal || '-') + '</span>', esc(x.ket || '-')]; })) + '</section>' +
      '<section class="sec"><h3>5. Grafik Faktor Risiko Kesehatan</h3><div class="grid g2"><div class="kartu">' + (L.jumlahMcu ? Grafik.hbar(L.abnormal, { total: L.jumlahMcu }) : kosong('Belum ada MCU.')) + '</div><div class="kartu">' + (L.jumlahMcu ? Grafik.sebaran(L.sebaran.map(function (x) { return x.n; }), { batas: batasRisiko() }) : kosong('Belum ada MCU.')) + '</div></div></section>' +
      '<section class="sec"><h3>6. Rencana Program Kesehatan</h3>' + (L.program.length ? '<ol style="margin:0;padding-left:20px;display:grid;gap:6px">' + L.program.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ol>' : '<p class="muted">Belum ada program. Isi lewat "Isi Data Kuartal".</p>') + '</section>' +
      '<p style="text-align:right;margin-top:24px">' + esc(L.tempatTanggal) + '</p><div class="ttd"><div><small>Dibuat oleh,</small><b>' + esc(L.ttd.dibuat.nama || '(………………)') + '</b><small>' + esc(L.ttd.dibuat.jabatan) + '</small></div><div><small>Diketahui oleh,</small><b>' + esc(L.ttd.diketahui.nama || '(………………)') + '</b><small>' + esc(L.ttd.diketahui.jabatan) + '</small></div><div><small>Disetujui oleh,</small><b>' + esc(L.ttd.disetujui.nama || '(………………)') + '</b><small>' + esc(L.ttd.disetujui.jabatan) + '</small></div></div></article>';
    $('#lpPer', ctx.el).onchange = function (e) { s.periode = e.target.value; Router.tampilkan({ tetapGulir: true }); };
    $('#cetakL', ctx.el).onclick = function () { window.print(); };
    $('#isiData', ctx.el).onclick = function () { editorKuartal(L); };
    ctx.on('click', '[data-buka]', function (e, b) { sibuk(b, bukaBerkas(b.getAttribute('data-buka'))); });
    ctx.on('click', '[data-unduh]', function (e, b) { sibuk(b, bukaBerkas(b.getAttribute('data-unduh'), true)); });
    $('#terbit', ctx.el).onclick = function () {
      var b = this;
      Modal.konfirmasi('Terbitkan Laporan ' + esc(L.periode.kuartal) + '?', 'Sistem menyusun dokumen dari template Google Docs, lalu menyimpan PDF dan DOCX ke folder Drive "Laporan Kuartal/' + L.periode.tahun + '". Proses ±20–60 detik.', 'Terbitkan').then(function (y) {
        if (!y) return;
        sibuk(b, Promise.all([Grafik.kePng(Grafik.hbarSvg(L.abnormal, { total: L.jumlahMcu }), 1100), Grafik.kePng(Grafik.sebaran(L.sebaran.map(function (x) { return x.n; }), { terang: true, batas: batasRisiko() }), 1000)]).then(function (png) {
          Toast.tampil('Menyusun laporan… mohon tunggu');
          return T('dok.kuartal', { periode: L.periode.kuartal, grafik: { abnormal: png[0], sebaran: png[1] } }, { batasMs: 180000, sesudah: [['lap.kuartal', { periode: s.periode }]] });
        }).then(function (r) { Toast.tampil('Laporan terbit · ' + r.Nomor); Router.tampilkan({ diam: true }); return bukaBerkas(r.FileIdPDF); }, Toast.galat));
      });
    };
  });
}
function editorKuartal(L) {
  var X = L.indikatorInput, ketP = {}; L.parameter.forEach(function (p) { ketP[p.k] = p.ket; });
  var n = function (k, lb, kecil) { return '<div class="f"><label>' + lb + '</label><input class="inp num" type="number" min="0" step="any" name="' + k + '" value="' + esc(X[k]) + '">' + (kecil ? '<small>' + kecil + '</small>' : '') + '</div>'; };
  var isi = '<form id="fKw" class="grid" novalidate><h3>Indikator (data HR & klinik)</h3><div class="fgrid">' + n('JamKerjaKumulatif', 'Jam kerja kumulatif') + n('PekerjaKumulatif', 'Pekerja kumulatif') + n('PekerjaLayak', 'Pekerja layak', 'Otomatis: ' + L.layakOtomatis + ' (status terakhir FIT)') + n('PekerjaSakit', 'Pekerja sakit') + n('HariHilang', 'Hari hilang') + n('JumlahSpell', 'Jumlah spell / surat sakit') + n('KasusPAK', 'Kasus PAK') + '</div>' +
    '<h3 class="mt">Faktor risiko lingkungan kerja</h3><div class="grid" style="gap:8px">' + L.lingkungan.map(function (l, i) { return '<div style="display:grid;grid-template-columns:minmax(0,1.3fr) 120px minmax(0,1fr);gap:8px;align-items:center"><span>' + esc(l.Faktor) + '</span><select class="inp" data-lk="' + i + '">' + opsi(['Ada', 'Tidak'], l.Ada, '—') + '</select><input class="inp" data-lket="' + i + '" placeholder="Keterangan / hasil ukur" value="' + esc(l.Keterangan) + '"></div>'; }).join('') + '</div>' +
    '<h3 class="mt">Keterangan rujukan per parameter MCU</h3><div class="fgrid d2">' + L.parameter.map(function (p) { return '<div class="f"><label>' + esc(p.label) + '</label><input class="inp" data-kp="' + p.k + '" value="' + esc(ketP[p.k] || '') + '"></div>'; }).join('') + '</div>' +
    '<h3 class="mt">Rencana program kesehatan (satu per baris)</h3><textarea class="inp" id="kwProg" rows="5">' + esc(L.program.join('\n')) + '</textarea>' +
    '<div class="f"><label>Tempat & tanggal tanda tangan</label><input class="inp" name="TempatTanggal" value="' + esc(L.tempatTanggal) + '"></div></form>';
  Modal.buka({ judul: 'Data Kuartal ' + L.periode.kuartal, sub: labelKuartal(L.periode.kuartal), lebar: true, isi: isi, tombol: [{ teks: 'Batal' }, { teks: 'Simpan', kelas: 'utama-b', ikon: 'save', aksi: function (l) {
    var f = $('#fKw', l), v = nilaiForm(f), kp = {};
    $$('[data-kp]', f).forEach(function (x) { kp[x.getAttribute('data-kp')] = x.value.trim(); });
    v.KeteranganParameter = kp;
    var lk = L.lingkungan.map(function (x, i) { return { Faktor: x.Faktor, Ada: $('[data-lk="' + i + '"]', f).value, Keterangan: $('[data-lket="' + i + '"]', f).value.trim() }; });
    return T('set.kuartal', { periode: L.periode.kuartal, indikator: v, lingkungan: lk, program: $('#kwProg', f).value.split('\n') }, { sesudah: [['lap.kuartal', { periode: L.periode.kuartal }]] })
      .then(function () { Toast.tampil('Data kuartal tersimpan'); Router.tampilkan({ diam: true }); }, function (e) { if (e.fields) { tandaiGalat(f, e.fields); return false; } throw e; });
  } }] });
}
var KOLOM_REKAP = [['TglMCU', 'Tgl MCU'], ['IDMCU', 'ID MCU'], ['NoID', 'NoID'], ['Nama', 'Nama'], ['JenisKelamin', 'JK'], ['Usia', 'Usia'], ['Jabatan', 'Jabatan'], ['Departemen', 'Departemen'], ['Kategori', 'Kategori'], ['TipeMCU', 'Tipe'], ['TempatMCU', 'Tempat MCU'], ['Visus', 'Visus'], ['Merokok', 'Merokok'], ['BMI', 'BMI'], ['GulaDarah', 'Gula Darah'], ['Sistolik', 'Sistolik'], ['Diastolik', 'Diastolik'], ['LDL', 'LDL'], ['TotalKolesterol', 'Total Kolesterol'], ['FlagBMI', 'BMI>25'], ['FlagGula', 'Gula>110'], ['FlagSistolik', 'Sis>130'], ['FlagDiastolik', 'Dia>80'], ['FlagLDL', 'LDL>150'], ['FlagTC', 'TC>200'], ['JmlFaktorRisiko', 'Jml Faktor Risiko'], ['Audiometri', 'Audiometri'], ['Spirometri', 'Spirometri'], ['XRay', 'X-Ray'], ['MantouxTest', 'Mantoux'], ['LogamBerat', 'Logam Berat'], ['KadarPb', 'Pb (µg/dL)'], ['KadarCr', 'Cr (µg/L)'], ['LabUrin', 'Lab Urin'], ['LabDarah', 'Lab Darah'], ['KeteranganRujukan', 'Ket. Rujukan'], ['Status', 'Status'], ['Rekomendasi', 'Rekomendasi'], ['TglEmailVerifikasi', 'Tgl Verifikasi'], ['DokterPemverifikasi', 'Dokter'], ['TglMCUBerikutnya', 'MCU Berikutnya'], ['JumlahFollowUp', 'Jml Follow Up'], ['TglPenutupan', 'Tgl Penutupan'], ['Sumber', 'Sumber']];
function lapRekap(ctx, s, kepalaL) {
  var f = s.rekap;
  return Q('lap.rekap', f).then(function (d) {
    if (ctx.basi()) return;
    var tk = function (r) { return tingkatRisiko(r.JmlFaktorRisiko === '' ? '' : +r.JmlFaktorRisiko, risikoTerisi(r)); };
    var rows = d.rows.filter(function (r) { return cocokRisiko(tk(r), s.risiko); });
    ctx.el.innerHTML = kepalaL + '<div class="kartu filter tak-cetak" style="padding:14px 16px"><select class="inp" id="rPer" style="max-width:280px">' + pilihanPeriode(f.jenis + ':' + f.nilai) + '</select><select class="inp" id="rDept" style="max-width:200px">' + opsi(M().Departemen, f.dept, 'Semua Departemen') + '</select><select class="inp" id="rSt" style="max-width:200px">' + opsi(M().Status, f.status, 'Semua Status') + '</select><select class="inp" id="rKat" style="max-width:200px">' + opsi(M().Kategori, f.kategori, 'Semua Kategori') + '</select>' +
      '<span style="flex:1"></span><button class="btn" id="xls">' + ikon('file-spreadsheet') + 'Unduh Excel (Summary MCU)</button><button class="btn" id="pdf">' + ikon('printer') + 'Cetak / PDF</button></div>' + saringRisiko(d.rows.map(tk), s.risiko) +
      '<div class="kartu rapat mt"><div class="halaman-nav" style="border-bottom:1px solid var(--line)"><b>' + rows.length + ' pemeriksaan · ' + (s.risiko ? (s.risiko === '-' ? 'Belum dinilai' : 'Risiko ' + esc(s.risiko)) + ' · ' : '') + esc(d.periode.label) + '</b><span class="muted kecil">Kolom lengkap ada di berkas Excel</span></div>' +
      (rows.length ? '<div class="tabel-w"><table class="t"><thead><tr><th>Tgl MCU</th><th>NoID</th><th>Nama</th><th>Departemen</th><th>Kategori</th><th>BMI</th><th>Gula</th><th>TD</th><th>LDL</th><th>TC</th><th>Risiko</th><th>Status</th><th>Berikutnya</th></tr></thead><tbody>' +
        rows.map(function (r) { var fl = function (v, fg) { return '<td class="num" style="' + (fg === 'Ya' ? 'color:var(--unfit);font-weight:600' : '') + '">' + (v === '' ? '–' : esc(v)) + '</td>'; }; return '<tr class="klik" data-noid="' + esc(r.NoID) + '"><td class="num">' + tglId(r.TglMCU) + '</td><td class="num muted">' + esc(r.NoID) + '</td><td class="nama">' + esc(r.Nama) + '</td><td>' + esc(r.Departemen) + '</td><td>' + esc(r.Kategori) + '</td>' + fl(r.BMI, r.FlagBMI) + fl(r.GulaDarah, r.FlagGula) + '<td class="num">' + (r.Sistolik || '–') + '/' + (r.Diastolik || '–') + '</td>' + fl(r.LDL, r.FlagLDL) + fl(r.TotalKolesterol, r.FlagTC) + '<td>' + barRisiko(r.JmlFaktorRisiko === '' ? '' : +r.JmlFaktorRisiko, risikoTerisi(r)) + '</td><td>' + lencana(r.Status) + '</td><td class="num">' + tglId(r.TglMCUBerikutnya) + '</td></tr>'; }).join('') + '</tbody></table></div>' : kosong('Tidak ada data MCU untuk filter ini.', 'file-spreadsheet')) + '</div>';
    var ubah = function () { var p = $('#rPer', ctx.el).value.split(':'); s.rekap = { jenis: p[0], nilai: p[1], dept: $('#rDept', ctx.el).value, status: $('#rSt', ctx.el).value, kategori: $('#rKat', ctx.el).value }; Router.tampilkan({ tetapGulir: true }); };
    ['#rPer', '#rDept', '#rSt', '#rKat'].forEach(function (x) { $(x, ctx.el).onchange = ubah; });
    ctx.on('click', '[data-risiko]', function (e, b) { s.risiko = b.getAttribute('data-risiko'); Router.tampilkan({ tetapGulir: true }); });
    ctx.on('click', 'tr[data-noid]', function (e, r) { location.hash = '#/karyawan/' + encodeURIComponent(r.getAttribute('data-noid')); });
    $('#pdf', ctx.el).onclick = function () { window.print(); };
    $('#xls', ctx.el).onclick = function () {
      if (!rows.length) return Toast.tampil('Tidak ada data untuk diunduh.', true);
      var thn = String(f.nilai).slice(0, 4), blob = XLSXMini.tulisKaya(XLSXMini.susunSummaryMcu(rows, { judul: 'Summary MCU ' + (/^\d{4}$/.test(thn) ? thn : '') + ' · ' + d.periode.label, nama: 'MASTER SUMMARY ' + (/^\d{4}$/.test(thn) ? thn : ''), ambang: M().Ambang }));
      unduhBlob(blob, 'SUMMARY MCU ' + f.nilai + '.xlsx'); Toast.tampil('Berkas Excel (format Summary MCU) diunduh');
    };
  });
}

/* =====================================================================
 * IMPOR EXCEL (F-07): baca di peramban → pindai (dry-run) → simpan per 200 baris
 * =================================================================== */
Router.daftar('impor', {
  judul: 'Impor Excel',
  render: function (ctx) {
    var s = ctx.st;
    ctx.el.innerHTML = kepala('Impor Data MCU dari Excel', 'Unggah berkas berformat <b>MASTER SUMMARY</b>. Kolom dipetakan berdasarkan nama header, data dipindai dulu (tanpa menyimpan), lalu disimpan per 200 baris. Impor ulang berkas yang sama tidak membuat data ganda.') +
      '<div class="grid g2" style="align-items:start"><section class="kartu"><h2 style="margin-bottom:12px">1. Pilih berkas</h2><label class="unggah" id="zImpor"><input type="file" id="fImpor" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden>' + ikon('file-spreadsheet') + '<b id="nmImpor">' + esc(s.nama || 'Klik untuk memilih berkas .xlsx') + '</b><span class="kecil">Data dibaca di browser ini; hanya baris hasil pemetaan yang dikirim ke server.</span></label><div id="infoBaca" class="mt"></div></section>' +
      '<section class="kartu"><h2 style="margin-bottom:12px">Ketentuan</h2><ul class="muted" style="margin:0;padding-left:18px;display:grid;gap:6px"><li>Baris header harus memuat kolom <b>Nama</b> dan <b>No ID</b>.</li><li>Kunci unik: <b>NoID + Tanggal MCU</b>. Baris yang sudah ada diperbarui, bukan diduplikasi.</li><li>Data yang sudah diubah di aplikasi tidak akan ditimpa.</li><li>Kolom Follow Up 1–8 dipecah menjadi catatan follow-up.</li><li>Karyawan yang belum ada dibuat otomatis.</li></ul></section></div>' +
      '<section class="kartu mt" id="hasilPindai" hidden></section>';
    var baris = null;
    var fi = $('#fImpor', ctx.el), z = $('#zImpor', ctx.el);
    var olah = function (file) {
      if (!file) return; if (!/\.xlsx$/i.test(file.name)) return Toast.tampil('Pilih berkas .xlsx', true);
      if (!window.DecompressionStream) return Toast.tampil('Browser ini terlalu lama. Gunakan Chrome/Edge/Safari terbaru.', true);
      s.nama = file.name; $('#nmImpor', ctx.el).textContent = file.name + ' (' + Math.round(file.size / 1024) + ' KB)';
      $('#infoBaca', ctx.el).innerHTML = '<div class="catatan info">' + ikon('hourglass') + '<span>Membaca berkas…</span></div>';
      file.arrayBuffer().then(XLSXMini.baca).then(function (wb) {
        var nama = wb.lembar.filter(function (n) { return /master|summary|mcu/i.test(n); })[0] || wb.lembar[0];
        return wb.ambil(nama).then(function (rows) { return { wb: wb, nama: nama, p: XLSXMini.petakanMasterSummary(rows) }; });
      }).then(function (h) {
        baris = h.p.baris;
        $('#infoBaca', ctx.el).innerHTML = '<div class="catatan info">' + ikon('circle-check') + '<span>Lembar <b>' + esc(h.nama) + '</b> · header di baris ' + h.p.barisHeader + ' · ' + h.p.kolomDikenali + ' kolom dikenali (' + h.p.kolomFU + ' kolom follow-up, ' + h.p.kolomStatus + ' kolom status) · <b>' + baris.length + ' baris data</b>.</span></div><button class="btn utama-b mt" id="pindai" style="width:100%">' + ikon('search') + '2. Pindai data (tanpa menyimpan)</button>';
        $('#pindai', ctx.el).onclick = function () { sibuk(this, pindai()); };
      }).catch(function (e) { $('#infoBaca', ctx.el).innerHTML = '<div class="catatan err">' + ikon('circle-alert') + '<span>' + esc(e.message) + '</span></div>'; });
    };
    fi.onchange = function () { olah(fi.files[0]); };
    ['dragover', 'dragenter'].forEach(function (ev) { z.addEventListener(ev, function (e) { e.preventDefault(); z.classList.add('seret'); }); });
    ['dragleave', 'drop'].forEach(function (ev) { z.addEventListener(ev, function (e) { e.preventDefault(); z.classList.remove('seret'); if (ev === 'drop') olah(e.dataTransfer.files[0]); }); });
    var pindai = function () {
      var tot = { tambah: 0, perbarui: 0, lewati: 0, galat: 0, karyawanBaru: 0, noidSementara: 0, masalah: [] }, p = Promise.resolve();
      for (var i = 0; i < baris.length; i += 500) (function (bag) { p = p.then(function () { return T('impor.pindai', { rows: bag }); }).then(function (r) { ['tambah', 'perbarui', 'lewati', 'galat', 'karyawanBaru', 'noidSementara'].forEach(function (k) { tot[k] += r[k] || 0; }); tot.masalah = tot.masalah.concat(r.masalah); }); })(baris.slice(i, i + 500));
      return p.then(function () {
        var h = $('#hasilPindai', ctx.el); h.hidden = false;
        var kp = function (lb, n, w) { return '<div class="kartu kpi" style="padding:14px"><div class="atas"><span>' + lb + '</span></div><div class="angka" style="color:' + (w || 'var(--ink)') + '">' + n + '</div></div>'; };
        h.innerHTML = '<div class="kartu-h"><div><h2>Hasil pindai (dry-run)</h2><p>Belum ada data yang disimpan.</p></div></div><div class="grid" style="grid-template-columns:repeat(5,minmax(0,1fr))">' + kp('Akan ditambah', tot.tambah, 'var(--fit)') + kp('Akan diperbarui', tot.perbarui, 'var(--teal-d)') + kp('Dilewati', tot.lewati) + kp('Bermasalah', tot.galat, 'var(--unfit)') + kp('Karyawan baru', tot.karyawanBaru) + '</div>' +
          (tot.masalah.length ? '<h3 class="mt" style="margin-bottom:8px">Baris yang perlu diperiksa (' + tot.masalah.length + ')</h3><div class="tabel-w" style="max-height:380px;overflow:auto;border:1px solid var(--line);border-radius:8px"><table class="t"><thead><tr><th>Baris</th><th>NoID</th><th>Nama</th><th>Tindakan</th><th>Catatan</th></tr></thead><tbody>' + tot.masalah.map(function (m) { return '<tr><td class="num">' + m.baris + '</td><td class="num">' + esc(m.NoID) + '</td><td>' + esc(m.Nama) + '</td><td>' + (m.aksi === 'galat' ? '<span class="st st-unfit">' + ikon('circle-x') + 'Tidak diimpor</span>' : '<span class="chip">' + esc(m.aksi) + '</span>') + '</td><td class="kecil">' + esc(m.pesan) + '</td></tr>'; }).join('') + '</tbody></table></div><p class="muted kecil mt">Perbaiki baris "Tidak diimpor" di Excel (mis. isi NoID), lalu impor ulang. Baris lain tetap aman diimpor sekarang.</p>' : '') +
          '<div class="mt" id="progImpor"></div><button class="btn utama-b mt" id="simpanImpor" ' + (tot.tambah + tot.perbarui ? '' : 'disabled') + '>' + ikon('save') + '3. Simpan ' + (tot.tambah + tot.perbarui) + ' baris ke database</button>';
        $('#simpanImpor', ctx.el).onclick = function () { var b = this; Modal.konfirmasi('Simpan hasil impor?', (tot.tambah + tot.perbarui) + ' baris akan disimpan per 200 baris. Jangan tutup halaman sampai selesai.', 'Simpan').then(function (y) { if (y) sibuk(b, simpan()); }); };
        h.scrollIntoView({ behavior: 'smooth' });
      }, Toast.galat);
    };
    var simpan = function () {
      var tot = { tambah: 0, perbarui: 0, lewati: 0, galat: 0, karyawanBaru: 0, followup: 0, noidSementara: 0 }, p = Promise.resolve(), n = Math.ceil(baris.length / 200), k = 0, pr = $('#progImpor', ctx.el);
      var tampil = function () { pr.innerHTML = '<div class="progres"><i style="width:' + Math.round(k / n * 100) + '%"></i></div><p class="kecil muted" style="margin-top:6px">Bagian ' + k + ' dari ' + n + ' · ditambah ' + tot.tambah + ' · diperbarui ' + tot.perbarui + ' · follow-up ' + tot.followup + '</p>'; };
      tampil();
      for (var i = 0; i < baris.length; i += 200) (function (bag, ke) { p = p.then(function () { return T('impor.simpan', { rows: bag, bagian: ke }, { batasMs: 300000 }); }).then(function (r) { Object.keys(tot).forEach(function (x) { tot[x] += r[x] || 0; }); k++; tampil(); }); })(baris.slice(i, i + 200), i / 200 + 1);
      return p.then(function () {
        pr.innerHTML += '<div class="catatan info mt">' + ikon('circle-check') + '<span>Impor selesai: <b>' + tot.tambah + '</b> MCU ditambah, <b>' + tot.perbarui + '</b> diperbarui, <b>' + tot.karyawanBaru + '</b> karyawan baru' + (tot.noidSementara ? ' (<b>' + tot.noidSementara + '</b> baris memakai NoID sementara)' : '') + ', <b>' + tot.followup + '</b> catatan follow-up. <a href="#/dashboard">Buka dashboard</a></span></div>';
        Toast.tampil('Impor selesai');
      }, function (e) { Toast.galat(e); pr.innerHTML += '<div class="catatan err mt">' + ikon('circle-alert') + '<span>Berhenti di bagian ' + (k + 1) + '. Bagian sebelumnya sudah tersimpan. Jalankan ulang impor: baris yang sudah masuk tidak akan diduplikasi.</span></div>'; });
    };
  }
});

/* =====================================================================
 * PENGATURAN (F-08)
 * =================================================================== */
Router.daftar('pengaturan', {
  judul: 'Pengaturan',
  muat: function () { return [['set.data', {}]]; },
  render: function (ctx) {
    var s = ctx.st; s.tab = s.tab || 'pengguna';
    return Q('set.data', {}).then(function (d) {
      if (ctx.basi()) return;
      var tabs = [['pengguna', 'Pengguna & Peran'], ['profil', 'Profil & Penanda Tangan'], ['master', 'Master & Ambang'], ['notif', 'Notifikasi'], ['keamanan', 'Keamanan'], ['log', 'Log Audit']];
      ctx.el.innerHTML = kepala('Pengaturan', 'Kelola pengguna, profil perusahaan, data induk, ambang batas risiko, notifikasi, dan jejak audit.') +
        '<div class="tabs">' + tabs.map(function (t) { return '<button type="button" data-tab="' + t[0] + '" class="' + (s.tab === t[0] ? 'on' : '') + '">' + t[1] + '</button>'; }).join('') + '</div><div id="isiSet"></div>';
      ctx.on('click', '[data-tab]', function (e, b) { s.tab = b.getAttribute('data-tab'); $$('[data-tab]', ctx.el).forEach(function (x) { x.classList.toggle('on', x === b); }); gambar(); });
      var w = function () { return $('#isiSet', ctx.el); };
      var gambar = function () { ({ pengguna: setPengguna, profil: setProfil, master: setMaster, notif: setNotif, keamanan: setKeamanan, log: setLog })[s.tab](w(), d, ctx); };
      gambar();
    });
  }
});
function setPengguna(w, d) {
  w.innerHTML = '<div class="kartu rapat"><div class="halaman-nav" style="border-bottom:1px solid var(--line)"><div><b>' + d.pengguna.length + ' pengguna</b><p class="muted kecil">Hanya email @' + esc(d.rahasia.ALLOWED_DOMAIN.tampil) + '. Admin HSE: akses penuh. Atasan: status & jadwal timnya saja.</p></div><button class="btn utama-b" id="tbhU">' + ikon('user-plus') + 'Tambah Pengguna</button></div>' +
    '<div class="tabel-w"><table class="t"><thead><tr><th>Email</th><th>Nama</th><th>Peran</th><th>Departemen dipantau</th><th>No. WA</th><th>Aktif</th><th>Terakhir masuk</th></tr></thead><tbody>' +
    d.pengguna.map(function (u, i) { return '<tr class="klik" data-u="' + i + '"><td>' + esc(u.Email) + '</td><td class="nama">' + esc(u.Nama) + '</td><td><span class="chip ' + (u.Peran === 'Admin' ? 'hijau' : '') + '">' + esc(u.Peran === 'Admin' ? 'Admin HSE' : 'Atasan') + '</span></td><td class="kecil">' + esc(u.DepartemenDipantau || (u.Peran === 'Admin' ? 'Semua' : '-')) + '</td><td class="num">' + esc(u.NoWA || '-') + '</td><td>' + (u.Aktif === 'Tidak' ? '<span class="chip merah">Nonaktif</span>' : '<span class="chip hijau">Aktif</span>') + '</td><td class="num kecil">' + esc(u.TerakhirMasuk || '-') + '</td></tr>'; }).join('') + '</tbody></table></div></div>';
  var form = function (u) {
    u = u || { Peran: 'Atasan', Aktif: 'Ya' }; var baru = !u.Email, pilih = String(u.DepartemenDipantau || '').split(/[,;]/).map(function (x) { return x.trim(); }).filter(String);
    var semuaDept = M().Departemen.slice(); pilih.forEach(function (p) { if (semuaDept.indexOf(p) < 0) semuaDept.push(p); });
    Modal.buka({ judul: baru ? 'Tambah Pengguna' : 'Ubah Pengguna', isi: '<form id="fU" class="grid" novalidate><div class="fgrid d2"><div class="f"><label>Email *</label><input class="inp" name="Email" type="email" value="' + esc(u.Email || '') + '"' + (baru ? '' : ' readonly') + ' placeholder="nama@' + esc(d.rahasia.ALLOWED_DOMAIN.tampil) + '"></div><div class="f"><label>Nama *</label><input class="inp" name="Nama" value="' + esc(u.Nama || '') + '"></div>' +
      '<div class="f"><label>Peran</label><select class="inp" name="Peran">' + opsi([{ v: 'Admin', l: 'Admin HSE' }, { v: 'Atasan', l: 'Atasan' }], u.Peran) + '</select></div><div class="f"><label>No. WhatsApp</label><input class="inp" name="NoWA" inputmode="tel" value="' + esc(u.NoWA || '') + '" placeholder="08…"></div></div>' +
      '<div class="f" id="wDept"><span class="lbl">Departemen / section yang dipantau (Atasan)</span><div style="display:flex;flex-wrap:wrap;gap:8px">' + semuaDept.map(function (x) { return '<label class="chip" style="cursor:pointer"><input type="checkbox" data-dept value="' + esc(x) + '"' + (pilih.indexOf(x) >= 0 ? ' checked' : '') + '> ' + esc(x) + '</label>'; }).join('') + '</div><input class="inp" id="deptLain" placeholder="Section lain (pisahkan dengan koma)"><small>Atasan juga melihat karyawan yang mencantumkan emailnya sebagai "Email atasan".</small></div>' +
      '<label class="saklar"><input type="checkbox" name="AktifC"' + (u.Aktif !== 'Tidak' ? ' checked' : '') + '> Pengguna aktif</label></form>',
      tombol: [{ teks: 'Batal' }, { teks: 'Simpan', kelas: 'utama-b', ikon: 'save', aksi: function (l) {
        var f = $('#fU', l), v = nilaiForm(f), dept = $$('[data-dept]', f).filter(function (x) { return x.checked; }).map(function (x) { return x.value; }).concat($('#deptLain', f).value.split(',').map(function (x) { return x.trim(); }).filter(String));
        v.DepartemenDipantau = dept.join(', '); v.Aktif = v.AktifC ? 'Ya' : 'Tidak';
        return T('set.pengguna', { data: v }, { sesudah: [['set.data', {}]] }).then(function () { Toast.tampil('Pengguna tersimpan'); Router.tampilkan({ diam: true }); }, function (e) { if (e.fields) { tandaiGalat(f, e.fields); return false; } throw e; });
      } }] });
  };
  $('#tbhU', w).onclick = function () { form(); };
  $$('[data-u]', w).forEach(function (r) { r.onclick = function () { form(d.pengguna[+r.getAttribute('data-u')]); }; });
}
function setProfil(w, d) {
  var p = {}; d.profil.forEach(function (r) { p[r.Kunci] = r.Nilai; });
  var f = function (k, lb, tipe, kecil) { return '<div class="f' + (tipe === 'area' ? ' penuh' : '') + '"><label>' + lb + '</label>' + (tipe === 'area' ? '<textarea class="inp" name="' + k + '" rows="4">' + esc(p[k] || '') + '</textarea>' : '<input class="inp" name="' + k + '" value="' + esc(p[k] || '') + '">') + (kecil ? '<small>' + kecil + '</small>' : '') + '</div>'; };
  w.innerHTML = '<form id="fP" class="grid" novalidate><div class="kartu"><h2 style="margin-bottom:14px">Profil perusahaan (kop laporan)</h2><div class="fgrid">' + f('NamaPerusahaan', 'Nama perusahaan') + f('NamaPJO', 'Nama PJO') + f('NoIzin', 'No. izin usaha') + f('JenisUsaha', 'Jenis usaha') + f('Kota', 'Kota tanda tangan') + f('Alamat', 'Alamat') + f('SubBidang', 'Sub bidang usaha', 'area', 'Satu per baris') + f('Aktivitas', 'Sekilas aktivitas perusahaan', 'area') + '</div></div>' +
    '<div class="kartu"><h2 style="margin-bottom:14px">Penanda tangan</h2><div class="fgrid">' + f('DibuatNama', 'Dibuat oleh — nama') + f('DibuatJabatan', 'Dibuat oleh — jabatan') + '<span></span>' + f('DiketahuiNama', 'Diketahui oleh — nama') + f('DiketahuiJabatan', 'Diketahui oleh — jabatan') + '<span></span>' + f('DisetujuiNama', 'Disetujui oleh — nama') + f('DisetujuiJabatan', 'Disetujui oleh — jabatan') + '<span></span>' + f('SuratFitNama', 'Surat Fit — nama dokter') + f('SuratFitJabatan', 'Surat Fit — jabatan') + '</div></div>' +
    '<div class="kartu"><h2 style="margin-bottom:14px">Alamat aplikasi & logo</h2><div class="fgrid d2">' + f('APP_URL', 'Alamat frontend (GitHub Pages)', '', 'Contoh: https://husni556.github.io/mcu-tracker — dipakai QR verifikasi & tautan email') +
    '<div class="f"><span class="lbl">Logo perusahaan (PNG/JPG, maks 1 MB)</span><div style="display:flex;gap:10px;align-items:center">' + (p.LogoFileId ? '<span class="chip hijau">' + ikon('circle-check', 'k') + 'Logo tersimpan</span>' : '<span class="chip">Belum ada logo</span>') + '<label class="btn k">' + ikon('cloud-upload', 'k') + 'Unggah<input type="file" id="logoF" accept="image/png,image/jpeg" hidden></label></div><small>Tampil di menu aplikasi, halaman masuk, Surat Fit to Work, dan Laporan Kuartal.</small></div></div></div>' +
    '<div style="display:flex;justify-content:flex-end"><button class="btn utama-b" type="submit">' + ikon('save') + 'Simpan Profil</button></div></form>';
  var fm = $('#fP', w);
  fm.addEventListener('submit', function (e) { e.preventDefault(); sibuk($('button[type=submit]', fm), T('set.profil', { data: nilaiForm(fm) }, { sesudah: [['set.data', {}]] }).then(function () { Toast.tampil('Profil tersimpan'); Router.tampilkan({ diam: true }); }, Toast.galat)); });
  $('#logoF', w).onchange = function () { var file = this.files[0]; if (!file) return; if (file.size > 1048576) return Toast.tampil('Logo maksimal 1 MB.', true); Logo.siapkan(file).then(function (b) { return T('set.logo', { berkas: b }, { lengkap: true, sesudah: [['set.data', {}], ['auth.boot', {}]] }); }).then(function (r) { var bt = r.sesudah && r.sesudah[1]; if (bt && bt.ok) Sesi.terapkanBoot(bt.data); Toast.tampil('Logo tersimpan'); Router.tampilkan({ diam: true }); }, Toast.galat); };
}
function setMaster(w) {
  var m = M();
  var daftarK = [['Departemen', 'Departemen'], ['Kategori', 'Kategori MCU'], ['TipeMCU', 'Tipe MCU'], ['Klinik', 'Klinik / RS'], ['KategoriFU', 'Kategori follow-up']];
  var peta = function (jenis, judul, ket, nilai, label) { return '<div class="kartu"><h3>' + judul + '</h3><p class="muted kecil" style="margin:4px 0 12px">' + ket + '</p><form data-peta="' + jenis + '" class="grid" style="gap:10px">' + Object.keys(nilai).map(function (k) { return '<div style="display:grid;grid-template-columns:minmax(0,1fr) 130px;gap:10px;align-items:center"><span>' + esc((label && label[k]) || k) + '</span><input class="inp num" aria-label="' + esc((label && label[k]) || k) + '" name="' + esc(k) + '" value="' + esc(nilai[k]) + '"></div>'; }).join('') + '<button class="btn k" type="submit">' + ikon('save', 'k') + 'Simpan</button></form></div>'; };
  var at = aturanTempo(), interval = {}; m.Kategori.forEach(function (k) { interval[k] = m.Interval[k] != null ? m.Interval[k] : 12; });
  w.innerHTML = '<div class="grid g3 g-set">' + peta('Ambang', 'Ambang batas faktor risiko', 'Nilai di ATAS ambang = flag "Ya". Berlaku untuk input baru & yang diubah.', m.Ambang) +
    peta('TingkatRisiko', 'Tingkat risiko', 'Jumlah faktor (dari 5) mulai disebut Sedang dan Tinggi. Di bawah batas Sedang = Rendah. Langsung berlaku untuk semua data.', { Sedang: batasRisiko().sedang, Tinggi: batasRisiko().tinggi }, { Sedang: 'Sedang, mulai dari', Tinggi: 'Tinggi, mulai dari' }) + peta('Interval', 'Interval MCU (bulan)', '12 bulan = ikut tanggal lahir terdekat. Di bawah 12 bulan (mis. Khusus) = dihitung dari tanggal MCU.', interval) + (at.ada ? peta('JatuhTempo', 'Jadwal MCU ikut tanggal lahir (bulan)', 'MCU di dalam jendela dihitung untuk tanggal lahir tahun itu. Jarak 18 = murni ikut tanggal lahir; isi 12 bila MCU wajib tiap 12 bulan. Disimpan = semua jadwal dihitung ulang.', { JendelaMCU: at.jendela, Pengingat1: at.p1, Pengingat2: at.p2, JarakMaks: at.maks }, { JendelaMCU: 'Boleh MCU sebelum tgl lahir', Pengingat1: 'Pengingat pertama', Pengingat2: 'Pengingat kedua', JarakMaks: 'Jarak antar-MCU paling lama' }) : '') + peta('Rentang', 'Rentang wajar (min-max)', 'Di luar rentang memunculkan peringatan konfirmasi.', m.Rentang) +
    daftarK.map(function (x) { return '<div class="kartu"><h3>' + x[1] + '</h3><p class="muted kecil" style="margin:4px 0 12px">Satu nilai per baris. Urutan = urutan tampil.</p><form data-daftar="' + x[0] + '" class="grid" style="gap:10px"><textarea class="inp" rows="7">' + esc(m[x[0]].join('\n')) + '</textarea><button class="btn k" type="submit">' + ikon('save', 'k') + 'Simpan</button></form></div>'; }).join('') + '</div>';
  var simpan = function (jenis, nilai, btn) { sibuk(btn, T('set.master', { jenis: jenis, nilai: nilai }).then(function (mBaru) { Sesi.boot.master = mBaru; Sesi.terapkanBoot(Sesi.boot); Toast.tampil(jenis === 'TingkatRisiko' ? 'Batas tingkat risiko tersimpan' : jenis === 'JatuhTempo' ? 'Jadwal MCU dihitung ulang' : 'Master ' + jenis + ' tersimpan'); }, function (e) { Toast.galat(/Jenis master tidak dikenal/.test(e.message) ? { message: 'Backend belum diperbarui. Tempel berkas backend 1.0.10, lalu buat Versi baru di Apps Script.' } : e); })); };
  $$('form[data-peta]', w).forEach(function (f) { f.addEventListener('submit', function (e) { e.preventDefault(); simpan(f.getAttribute('data-peta'), nilaiForm(f), $('button', f)); }); });
  $$('form[data-daftar]', w).forEach(function (f) { f.addEventListener('submit', function (e) { e.preventDefault(); simpan(f.getAttribute('data-daftar'), $('textarea', f).value.split('\n').map(function (x) { return x.trim(); }).filter(String), $('button', f)); }); });
}
function setNotif(w, d) {
  var p = {}; d.profil.forEach(function (r) { p[r.Kunci] = r.Nilai; });
  var t = d.rahasia.FONNTE_TOKEN;
  w.innerHTML = '<div class="grid g2" style="align-items:start"><div class="kartu grid"><h2>Kanal notifikasi</h2>' +
    '<label class="saklar"><input type="checkbox" id="nEmail"' + (p.NotifEmailAktif !== 'Tidak' ? ' checked' : '') + '> Email (Gmail akun pemilik script) · sisa kuota hari ini: <b class="num">' + d.kuotaEmail + '</b></label>' +
    '<label class="saklar"><input type="checkbox" id="nWa"' + (p.NotifWAAktif === 'Ya' ? ' checked' : '') + '> WhatsApp lewat Fonnte</label>' +
    '<label class="saklar"><input type="checkbox" id="nMcu"' + (p.PengingatMCU === 'Ya' ? ' checked' : '') + '> Pengingat jadwal MCU ke karyawan (WhatsApp), atasan, dan Admin HSE, ' + aturanTempo().p1 + ' dan ' + aturanTempo().p2 + ' bulan sebelum jatuh tempo</label>' +
    '<div class="f"><label>Token Fonnte</label><input class="inp" id="tokF" type="password" autocomplete="off" placeholder="' + (t.ada ? esc(t.tampil) + ' (tersimpan — isi untuk mengganti)' : 'Tempel token dari dashboard fonnte.com') + '"><small>Disimpan di Script Properties, tidak pernah dikirim balik ke browser. Ketik <code>__HAPUS__</code> untuk menghapus.</small></div>' +
    '<button class="btn utama-b" id="simpanN">' + ikon('save') + 'Simpan pengaturan notifikasi</button>' +
    '<div class="catatan info">' + ikon('info') + '<span><b>Kapan terkirim?</b> Atasan: saat anggota tim menjadi Temporary UNFIT / UNFIT (tanpa detail medis). Pengingat jadwal MCU: tiap pagi, sekali per tahap, berhenti setelah MCU baru diinput. Admin HSE: ringkasan mingguan Senin pagi. Pengiriman lewat antrean, diproses segera dan dicek ulang tiap 5 menit.</span></div></div>' +
    '<div class="kartu grid"><h2>Uji kirim</h2><div class="fgrid d2"><div class="f"><label>Kanal</label><select class="inp" id="ujiK"><option value="EMAIL">Email</option><option value="WA">WhatsApp</option></select></div><div class="f"><label>Tujuan</label><input class="inp" id="ujiT" placeholder="email atau 08…"></div></div><button class="btn" id="ujiB">' + ikon('mail') + 'Kirim uji</button>' +
    '<h3 class="mt">Pemicu terpasang</h3><p class="kecil muted">' + (d.pemicu.length ? esc(d.pemicu.join(', ')) : 'Belum ada — jalankan setupAppEnvironment() atau pasangPemicu() di editor.') + '</p>' +
    '<h3 class="mt">Antrean terakhir</h3><div id="antreanN" class="kecil muted">Memuat…</div></div></div>';
  $('#simpanN', w).onclick = function () {
    var b = this, tok = $('#tokF', w).value.trim();
    sibuk(b, T('set.profil', { data: { NotifEmailAktif: $('#nEmail', w).checked ? 'Ya' : 'Tidak', NotifWAAktif: $('#nWa', w).checked ? 'Ya' : 'Tidak', PengingatMCU: $('#nMcu', w).checked ? 'Ya' : 'Tidak' } }).then(function () { return tok ? T('set.rahasia', { kunci: 'FONNTE_TOKEN', nilai: tok }) : null; }).then(function () { Toast.tampil('Pengaturan notifikasi tersimpan'); Router.tampilkan({ diam: true }); }, Toast.galat));
  };
  $('#ujiB', w).onclick = function () { var b = this; sibuk(b, T('notif.uji', { kanal: $('#ujiK', w).value, tujuan: $('#ujiT', w).value }).then(function (r) { Toast.tampil(r.ok ? (r.respon || 'Terkirim') : 'Gagal: ' + r.respon, !r.ok); }, Toast.galat)); };
  T('notif.antrean', {}, { diam: true }).then(function (a) {
    $('#antreanN', w).innerHTML = a.length ? '<div class="tabel-w"><table class="t"><thead><tr><th>Waktu</th><th>Kanal</th><th>Tujuan</th><th>Status</th></tr></thead><tbody>' + a.slice(0, 15).map(function (x) { return '<tr><td class="num">' + esc(String(x.DibuatPada).slice(5, 16)) + '</td><td>' + esc(x.Kanal) + '</td><td>' + esc(x.Tujuan) + '</td><td><span class="chip ' + (x.Status === 'Terkirim' ? 'hijau' : x.Status === 'Gagal' ? 'merah' : '') + '" title="' + esc(x.Respon) + '">' + esc(x.Status) + '</span></td></tr>'; }).join('') + '</tbody></table></div>' : 'Belum ada notifikasi.';
  }).catch(function () { $('#antreanN', w).textContent = 'Gagal memuat antrean.'; });
}
function setKeamanan(w, d) {
  w.innerHTML = '<div class="grid g2" style="align-items:start"><div class="kartu grid"><h2>Domain email yang boleh masuk</h2><p class="muted">Saat ini: <b>@' + esc(d.rahasia.ALLOWED_DOMAIN.tampil) + '</b>. Pengguna masuk dengan kode 6 digit yang dikirim ke email ini (berlaku 10 menit, sesi 8 jam).</p><div class="f"><label>Ganti domain</label><input class="inp" id="dom" placeholder="triwisnna.com"></div><button class="btn" id="simpanDom">' + ikon('save') + 'Simpan domain</button></div>' +
    '<div class="kartu grid"><h2>Akses darurat & rahasia</h2><ul class="muted" style="margin:0;padding-left:18px;display:grid;gap:6px"><li>Sandi darurat dibuat saat setup dan hanya tampil sekali di log. Lupa? Jalankan <code>resetAksesDarurat()</code> di editor Apps Script.</li><li>Akses darurat terkunci 15 menit setelah 5 kali salah.</li><li>Akhiri semua sesi aktif: jalankan <code>rotasiSecretSesi()</code>.</li><li>Setelah mengedit data langsung di Google Sheets, jalankan <code>bersihkanCache()</code> agar perubahan langsung terlihat (atau tunggu ≤ 1 jam).</li><li>Semua rahasia (token Fonnte, secret sesi & QR, ID spreadsheet) ada di Script Properties, bukan di kode atau browser.</li></ul></div></div>';
  $('#simpanDom', w).onclick = function () { var v = $('#dom', w).value.trim(); if (!v) return; var b = this; Modal.konfirmasi('Ganti domain login?', 'Hanya email @' + esc(v.replace(/^@/, '')) + ' yang bisa meminta kode masuk. Pastikan akun Anda sendiri memakai domain itu.', 'Ganti').then(function (y) { if (y) sibuk(b, T('set.rahasia', { kunci: 'ALLOWED_DOMAIN', nilai: v }).then(function () { Toast.tampil('Domain diganti'); Router.tampilkan({ diam: true }); }, Toast.galat)); }); };
}
function setLog(w) {
  w.innerHTML = '<div class="kartu rapat"><div class="halaman-nav" style="border-bottom:1px solid var(--line)"><label class="cari" style="flex:1 1 280px">' + ikon('search') + '<input class="inp" id="cariLog" placeholder="Cari email, aksi, ID data…"></label><span class="muted kecil">300 catatan terbaru</span></div><div id="isiLog" style="padding:16px">' + '<div class="skel" style="height:40px;margin-bottom:8px"></div>'.repeat(5) + '</div></div>';
  var muat = function (q) { Q('log.list', { q: q || '' }, { ttl: 5000 }).then(function (rows) { $('#isiLog', w).innerHTML = rows.length ? '<div class="tabel-w"><table class="t"><thead><tr><th>Waktu</th><th>Pengguna</th><th>Aksi</th><th>Sheet</th><th>ID</th><th>Ringkasan</th></tr></thead><tbody>' + rows.map(function (r) { return '<tr><td class="num kecil">' + esc(r.Waktu) + '</td><td class="kecil">' + esc(r.Email) + '</td><td><span class="chip">' + esc(r.Aksi) + '</span></td><td class="kecil">' + esc(r.Sheet) + '</td><td class="num kecil">' + esc(r.IDData) + '</td><td class="kecil muted" style="max-width:360px;overflow-wrap:anywhere">' + esc(r.Ringkasan) + '</td></tr>'; }).join('') + '</tbody></table></div>' : kosong('Belum ada catatan.', 'history'); }, Toast.galat); };
  muat(''); $('#cariLog', w).addEventListener('input', debounce(function (e) { muat(e.target.value.trim()); }, 300));
}

/* =====================================================================
 * Mulai
 * =================================================================== */
document.addEventListener('DOMContentLoaded', Aplikasi.mulai);
