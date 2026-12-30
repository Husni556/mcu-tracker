/* =====================================================================
 * dass.js — DASS-21: butir, skor, kategori, dan pembaca lingkaran jawaban dari foto/PDF formulir.
 * Pembacaan berjalan seluruhnya DI PERAMBAN: gambar formulir tidak dikirim ke server mana pun.
 * Cara kerja: cari tabel → luruskan (perspektif) → temukan garis baris & kolom → bandingkan banyaknya
 * tinta tiap sel jawaban. Sel yang dilingkari/dicentang/disilang tintanya jauh lebih banyak dari angka cetaknya.
 * ===================================================================== */
var DASS = (function () {
  'use strict';
  var BUTIR = ['Sulit bagi saya untuk menenangkan diri', 'Saya menyadari mulut saya kering', 'Saya tampaknya tidak mengalami perasaan positif sama sekali',
    'Saya mengalami kesulitan bernafas (misalnya: tersengal-sengal berlebihan, kehabisan nafas dengan tidak adanya tenaga fisik)', 'Saya sulit berinisiatif melakukan segala sesuatu',
    'Saya cenderung bereaksi berlebihan terhadap situasi yang ada', 'Saya mengalami gemetaran (misalnya di tangan)', 'Saya merasa bahwa saya menggunakan banyak energi kecemasan',
    'Saya khawatir dalam situasi di mana saya mungkin sedang panik atau mempermalukan diri sendiri', 'Saya merasa bahwa tidak ada sesuatu yang saya inginkan', 'Saya mendapati diri saya gelisah',
    'Saya merasa sulit untuk tenang', 'Saya merasa hati saya pedih dan pilu', 'Saya tidak toleran (mudah marah) terhadap segala sesuatu yang menghalangi saya untuk melanjutkan apa yang sedang saya lakukan',
    'Saya merasa hampir panik', 'Saya tidak bisa merasa bersemangat tentang apapun', 'Saya merasa diri saya tidak cukup berharga', 'Saya merasa diri saya agak mudah tersinggung',
    'Saya menyadari gejolak hati saya dengan tidak adanya tenaga fisik (misalnya detak jantung meningkat, jantung berhenti satu detakan)', 'Saya merasa ketakutan tanpa alasan yang jelas', 'Saya merasa bahwa hidup saya tidak berarti'];
  /* Sama dengan DASS_SKALA di backend Config.gs. batas = nilai tertinggi Normal, Ringan, Sedang, Berat (skor sudah dikali 2). */
  var SKALA = [
    { k: 'Depresi', label: 'Depresi', butir: [3, 5, 10, 13, 16, 17, 21], batas: [9, 13, 20, 27] },
    { k: 'Kecemasan', label: 'Kecemasan', butir: [2, 4, 7, 9, 15, 19, 20], batas: [7, 9, 14, 19] },
    { k: 'Stres', label: 'Stres', butir: [1, 6, 8, 11, 12, 14, 18], batas: [14, 18, 25, 33] }];
  var TINGKAT = ['Normal', 'Ringan', 'Sedang', 'Berat', 'Sangat Berat'];

  /* jawaban: larik 21 angka 0–3 (null = kosong). Skala yang belum lengkap → skor null. */
  function hitung(jawaban) {
    return SKALA.map(function (s) {
      var n = 0, lengkap = true;
      s.butir.forEach(function (b) { var v = jawaban[b - 1]; if (v == null || v === '') lengkap = false; else n += +v; });
      if (!lengkap) return { k: s.k, label: s.label, skor: null, kategori: '' };
      n *= 2; var t = 0; while (t < 4 && n > s.batas[t]) t++;
      return { k: s.k, label: s.label, skor: n, kategori: TINGKAT[t] };
    });
  }

  /* ---------- pengolahan gambar (murni, diuji di Node) */
  function ambang(g, w, h, jendela, t) {
    var I = new Float64Array((w + 1) * (h + 1)), out = new Uint8Array(w * h), x, y, r = jendela >> 1;
    for (y = 0; y < h; y++) { var s = 0; for (x = 0; x < w; x++) { s += g[y * w + x]; I[(y + 1) * (w + 1) + x + 1] = I[y * (w + 1) + x + 1] + s; } }
    for (y = 0; y < h; y++) {
      var y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1);
      for (x = 0; x < w; x++) {
        var x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1);
        var m = (I[y1 * (w + 1) + x1] - I[y0 * (w + 1) + x1] - I[y1 * (w + 1) + x0] + I[y0 * (w + 1) + x0]) / ((x1 - x0) * (y1 - y0));
        if (g[y * w + x] < m * t) out[y * w + x] = 1;
      }
    }
    return out;
  }
  /* Kelompok piksel gelap yang tersambung dan cukup besar untuk sebuah tabel, beserta 4 sudutnya. */
  function calonTabel(b, w, h) {
    var lihat = new Uint8Array(w * h), tumpuk = new Int32Array(w * h), hasil = [];
    for (var i = 0; i < b.length; i++) {
      if (!b[i] || lihat[i]) continue;
      var n = 0, x0 = w, x1 = 0, y0 = h, y1 = 0, a = [1e9, 0, 0], c = [-1e9, 0, 0], d = [-1e9, 0, 0], e = [1e9, 0, 0], luas = 0;
      tumpuk[n++] = i; lihat[i] = 1;
      while (n) {
        var p = tumpuk[--n], x = p % w, y = (p - x) / w; luas++;
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        if (x + y < a[0]) a = [x + y, x, y]; if (x + y > c[0]) c = [x + y, x, y];
        if (x - y > d[0]) d = [x - y, x, y]; if (x - y < e[0]) e = [x - y, x, y];
        for (var dy = -2; dy <= 2; dy++) for (var dx = -2; dx <= 2; dx++) {
          var xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
          var q = yy * w + xx; if (b[q] && !lihat[q]) { lihat[q] = 1; tumpuk[n++] = q; }
        }
      }
      if ((x1 - x0) * (y1 - y0) > w * h * 0.12 && luas > 500) hasil.push({ luas: (x1 - x0) * (y1 - y0), sudut: [[a[1], a[2]], [d[1], d[2]], [c[1], c[2]], [e[1], e[2]]] });
    }
    return hasil.sort(function (p, q) { return q.luas - p.luas; }).slice(0, 4);
  }
  /* Luruskan segi empat → persegi panjang W×H (transformasi perspektif, interpolasi bilinear). */
  function luruskan(g, w, h, s, W, H) {
    var x0 = s[0][0], y0 = s[0][1], x1 = s[1][0], y1 = s[1][1], x2 = s[2][0], y2 = s[2][1], x3 = s[3][0], y3 = s[3][1];
    var dx1 = x1 - x2, dx2 = x3 - x2, sx = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, sy = y0 - y1 + y2 - y3, det = dx1 * dy2 - dx2 * dy1;
    var gg = (sx * dy2 - dx2 * sy) / det, hh = (dx1 * sy - sx * dy1) / det;
    var a = x1 - x0 + gg * x1, b = x3 - x0 + hh * x3, d = y1 - y0 + gg * y1, e = y3 - y0 + hh * y3, out = new Uint8Array(W * H);
    for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) {
      var u = (x - 6) / (W - 12), v = (y - 6) / (H - 12), z = gg * u + hh * v + 1, X = (a * u + b * v + x0) / z, Y = (d * u + e * v + y0) / z;
      var xi = Math.floor(X), yi = Math.floor(Y);
      if (xi < 0 || yi < 0 || xi >= w - 1 || yi >= h - 1) { out[y * W + x] = 255; continue; }
      var fx = X - xi, fy = Y - yi, p = yi * w + xi;
      out[y * W + x] = (g[p] * (1 - fx) + g[p + 1] * fx) * (1 - fy) + (g[p + w] * (1 - fx) + g[p + w + 1] * fx) * fy;
    }
    return out;
  }
  /* Puncak (garis) pada profil tinta; garis bertetangga digabung. */
  function garis(prof, min, jarak) {
    var L = [], i = 0;
    while (i < prof.length) {
      if (prof[i] < min) { i++; continue; }
      var j = i, s = 0, t = 0; while (j < prof.length && prof[j] >= min) { s += prof[j] * j; t += prof[j]; j++; }
      L.push(s / t); i = j;
    }
    return L.reduce(function (a, v) { if (a.length && v - a[a.length - 1] < jarak) a[a.length - 1] = (a[a.length - 1] + v) / 2; else a.push(v); return a; }, []);
  }
  function median(a) { a = a.slice().sort(function (x, y) { return x - y; }); return a[a.length >> 1]; }
  /* Bagian terpanjang tiap baris/kolom yang gelap (toleransi ±2 px), sebagai pecahan dari panjang penuh. */
  function profil(b, W, arahX, a0, a1, b0, b1) {
    var P = new Float32Array(a1);
    for (var a = Math.max(2, a0); a < a1 - 2; a++) {
      var n = 0;
      for (var c = b0; c < b1; c++) { var ok = 0; for (var d = -2; d <= 2 && !ok; d++) ok = arahX ? b[c * W + a + d] : b[(a + d) * W + c]; n += ok; }
      P[a] = n / (b1 - b0);
    }
    return P;
  }

  function bacaTabel(g, w, h, sudut) {
    var jrk = function (p, q) { return Math.hypot(p[0] - q[0], p[1] - q[1]); };
    var lb = (jrk(sudut[0], sudut[1]) + jrk(sudut[3], sudut[2])) / 2, tg = (jrk(sudut[0], sudut[3]) + jrk(sudut[1], sudut[2])) / 2;
    if (lb < 150 || tg < 150) return null;
    var W = 1100, H = Math.round(Math.min(2200, Math.max(700, W * tg / lb)));
    var t = luruskan(g, w, h, sudut, W, H), b = ambang(t, W, H, 61, 0.86);
    var tegak = garis(profil(b, W, true, 0, W, 0, H), 0.72, 14);
    if (tegak.length < 6) return null;
    var k = tegak.slice(-5), lbr = [1, 2, 3, 4].map(function (i) { return k[i] - k[i - 1]; });
    if (Math.max.apply(0, lbr) > 2.3 * Math.min.apply(0, lbr) || Math.min.apply(0, lbr) < W * 0.05 || k[0] - tegak[tegak.length - 6] < W * 0.2) return null;
    /* garis tipis/terputus: ambang diturunkan bertahap sampai susunan 21 barisnya masuk akal */
    var pd = profil(b, W, false, 0, H, Math.round(k[0]) + 4, Math.round(k[4]) - 4), minG = [0.72, 0.6, 0.48];
    for (var q = 0; q < minG.length; q++) { var datar = garis(pd, minG[q], 8), h = datar.length < 22 ? null : bacaBaris(b, W, H, k, datar); if (h) return h; }
    return null;
  }
  function bacaBaris(b, W, H, k, datar) {
    var r = datar.slice(-22), sel = [], isi = 0, i, c;
    /* kertas sedikit miring/melengkung: letak tiap garis dicari ulang di masing-masing kolom */
    var lokal = r.map(function (v, i) {
      var maks = Math.min(14, 0.35 * Math.min(i ? v - r[i - 1] : 99, i < 21 ? r[i + 1] - v : 99));
      return [0, 1, 2, 3].map(function (c) {
        var x0 = Math.round(k[c] + 6), x1 = Math.round(k[c + 1] - 6), jml = 0, momen = 0, puncak = 0, p = [];
        for (var y = Math.max(0, Math.round(v - maks)); y <= Math.min(H - 1, v + maks); y++) { var n = 0; for (var x = x0; x < x1; x++) n += b[y * W + x]; p.push([y, n]); puncak = Math.max(puncak, n); }
        if (puncak < 0.5 * (x1 - x0)) return v;
        p.forEach(function (q) { if (q[1] > 0.5 * puncak) { jml += q[1]; momen += q[1] * q[0]; } });
        return momen / jml;
      });
    });
    for (i = 0; i < 21; i++) {
      var brs = []; if (r[i + 1] - r[i] < 12) return null;
      for (c = 0; c < 4; c++) {
        /* tepi baris diabaikan: ekor lingkaran sering masuk ke baris tetangga */
        var a0 = lokal[i][c], a1 = lokal[i + 1][c], my = Math.max(5, (a1 - a0) * 0.13), y0 = Math.round(a0 + my), y1 = Math.round(a1 - my), x0 = Math.round(k[c] + 6), x1 = Math.round(k[c + 1] - 6), n = 0;
        for (var y = y0; y < y1; y++) for (var x = x0; x < x1; x++) n += b[y * W + x];
        brs.push(n); if (n > 8) isi++;
      }
      sel.push(brs);
    }
    if (isi < 40) return bacaCentang(b, W, k, r, lokal, sel);     /* formulir dengan kotak kosong: hanya sel yang dicentang yang bertinta */
    if (isi < 76) return null;                                   /* bukan formulir DASS-21: hampir semua dari 84 sel harus berisi angka */
    /* tinta angka cetak per kolom (persentil 25 = sel yang tidak ditandai) */
    var dasar = [0, 1, 2, 3].map(function (c) { return sel.map(function (s) { return s[c]; }).sort(function (a, b) { return a - b; })[5]; }), md = median(dasar);
    dasar = dasar.map(function (v) { return Math.min(Math.max(v, 6), 1.7 * md); });
    /* satu garis terlewat → ada baris yang isinya dobel atau judul kolom terhitung sebagai baris: jangan dipakai, nomor butirnya bergeser */
    if (sel.some(function (s) { return s.filter(function (n, c) { return (n - dasar[c]) / md > 0.55; }).length >= 3; })) return null;
    var jawaban = [], ragu = [], lebih = [];
    sel.forEach(function (s, i) {
      var u = s.map(function (n, c) { return { c: c, v: Math.max(0, n - dasar[c]) / md }; }).sort(function (a, b) { return b.v - a.v; });
      lebih.push(u);
      if (u[0].v < 0.45) { jawaban.push(null); ragu.push(i + 1); return; }
      jawaban.push(u[0].c); if (u[0].v < 1 || u[1].v > 0.4 * u[0].v) ragu.push(i + 1);
    });
    if (jawaban.filter(function (j) { return j === null; }).length > 14) return { jawaban: jawaban.map(function () { return null; }), ragu: jawaban.map(function (x, i) { return i + 1; }), kosong: true };
    return { jawaban: jawaban, ragu: ragu, rinci: lebih };
  }
  /* Formulir yang kotak jawabannya kosong (jawaban ditandai centang/silang, angka 0–3 hanya di judul). */
  function bacaCentang(b, W, k, r, lokal, sel) {
    var ragu = [], jawaban, rata = median(sel.slice(1).map(function (s) { return Math.max.apply(0, s); }));
    if (rata < 25) return null;
    if (sel[0].filter(function (n) { return n > 0.25 * rata; }).length >= 3) {
      /* judul "0 1 2 3" menyatu dengan butir 1 (garis pembatasnya tidak terbaca): pakai bagian di bawah angka judul saja */
      var akhir = [0, 1, 2, 3].map(function (c) {
        var x0 = Math.round(k[c] + 6), x1 = Math.round(k[c + 1] - 6), y0 = Math.round(lokal[0][c] + 6), y1 = Math.round(lokal[1][c] - 6), t = y0;
        for (var y = y0; y < y0 + (y1 - y0) * 0.6; y++) { var n = 0; for (var x = x0; x < x1; x++) n += b[y * W + x]; if (n) t = y; }
        return t;
      }), mulai = median(akhir) + 3;
      sel[0] = [0, 1, 2, 3].map(function (c) { var n = 0; for (var y = mulai; y < lokal[1][c] - 6; y++) for (var x = Math.round(k[c] + 6); x < Math.round(k[c + 1] - 6); x++) n += b[y * W + x]; return n; });
      ragu.push(1);
    }
    jawaban = sel.map(function (s, i) {
      var u = s.map(function (n, c) { return { c: c, n: n }; }).sort(function (p, q) { return q.n - p.n; });
      if (u[0].n < 0.35 * rata) { if (ragu.indexOf(i + 1) < 0) ragu.push(i + 1); return null; }
      if (u[1].n > 0.3 * u[0].n && ragu.indexOf(i + 1) < 0) ragu.push(i + 1);
      return u[0].c;
    });
    /* hampir semua baris harus bertanda tunggal; tabel kosong lain (tanpa jawaban) tidak boleh dianggap DASS-21 */
    if (jawaban.filter(function (j) { return j !== null; }).length < 18 || ragu.length > 5) return null;
    return { jawaban: jawaban, ragu: ragu };
  }

  /* g: Uint8Array abu-abu w×h → { jawaban:[21], ragu:[nomor butir] } atau null bila tabel DASS-21 tidak ditemukan.
     Halaman yang terputar 90/180/270° dicoba dengan menggeser urutan sudut tabel. */
  function bacaAbu(g, w, h) {
    var T = [0.86, 0.93], terbaik = null, nilai = function (r) { return r.kosong ? 99 : r.ragu.length; };
    for (var i = 0; i < T.length; i++) {
      var cal = calonTabel(ambang(g, w, h, Math.max(31, Math.round(Math.max(w, h) / 28)), T[i]), w, h);
      for (var j = 0; j < cal.length; j++) for (var p = 0; p < 4; p++) {
        var s = cal[j].sudut, r = bacaTabel(g, w, h, s.slice(p).concat(s.slice(0, p))); if (!r) continue;
        /* tepi kertas di atas meja gelap juga tampak seperti kotak: pakai calon dengan bacaan paling jelas */
        if (!terbaik || nilai(r) < nilai(terbaik)) terbaik = r;
        if (nilai(r) <= 1) return r;
      }
    }
    return terbaik;
  }

  /* ---------- bagian peramban */
  function dariGambar(src, sw, sh) {
    var s = 1700 / Math.max(sw, sh), c = document.createElement('canvas'); s = Math.min(s, 2.5);
    c.width = Math.round(sw * s); c.height = Math.round(sh * s);
    var x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, c.width, c.height);
    var d = x.getImageData(0, 0, c.width, c.height).data, g = new Uint8Array(c.width * c.height);
    for (var i = 0; i < g.length; i++) g[i] = (d[i * 4] * 77 + d[i * 4 + 1] * 150 + d[i * 4 + 2] * 29) >> 8;
    return bacaAbu(g, c.width, c.height);
  }
  var _pdf = null;
  function muatPdf() {                                            /* pustaka PDF hanya diunduh saat pertama kali membaca PDF */
    if (!_pdf) _pdf = new Promise(function (ok, gagal) {
      var s = document.createElement('script'); s.src = './js/pdf/pdf.min.js';
      s.onload = function () { window.pdfjsLib.GlobalWorkerOptions.workerSrc = './js/pdf/pdf.worker.min.js'; ok(window.pdfjsLib); };
      s.onerror = function () { _pdf = null; s.remove(); gagal(new Error('Pembaca PDF tidak dapat dimuat. Periksa koneksi, atau unggah foto JPG/PNG.')); };
      document.head.appendChild(s);
    });
    return _pdf;
  }
  function bacaPdf(file) {
    return Promise.all([muatPdf(), file.arrayBuffer()]).then(function (a) {
      var tugas = a[0].getDocument({ data: a[1], isEvalSupported: false });
      return tugas.promise.then(function (doc) {
        var hal = function (n) {
          if (n > Math.min(doc.numPages, 30)) return null;
          return doc.getPage(n).then(function (pg) {
            var v1 = pg.getViewport({ scale: 1 }), v = pg.getViewport({ scale: 1700 / Math.max(v1.width, v1.height) }), c = document.createElement('canvas');
            c.width = Math.round(v.width); c.height = Math.round(v.height);
            return pg.render({ canvasContext: c.getContext('2d'), viewport: v }).promise.then(function () {
              var r = dariGambar(c, c.width, c.height); c.width = c.height = 0; pg.cleanup();
              if (r) { r.halaman = n; return r; }
              return hal(n + 1);
            });
          });
        };
        return Promise.resolve(hal(1)).finally(function () { tugas.destroy(); });
      });
    });
  }
  /* PDF hasil scan yang terlalu besar → digambar ulang jadi JPEG per halaman dalam PDF baru yang lebih kecil. */
  function kecilkanPdf(file, maks) {
    if (file.size <= maks) return Promise.resolve(file);
    return Promise.all([muatPdf(), file.arrayBuffer()]).then(function (a) {
      var tugas = a[0].getDocument({ data: a[1], isEvalSupported: false });
      return tugas.promise.then(function (doc) {
        if (doc.numPages > 30) throw new Error('PDF maksimal 30 halaman.');
        var coba = function (i) {
          var o = [[2200, 0.75], [1900, 0.6], [1600, 0.5]][i], hal = [];
          if (!o) throw new Error('PDF terlalu besar walau sudah dikecilkan. Pecah menjadi beberapa berkas.');
          var gambar = function (n) {
            if (n > doc.numPages) return hal;
            return doc.getPage(n).then(function (pg) {
              var v1 = pg.getViewport({ scale: 1 }), v = pg.getViewport({ scale: o[0] / Math.max(v1.width, v1.height) }), c = document.createElement('canvas');
              c.width = Math.round(v.width); c.height = Math.round(v.height);
              return pg.render({ canvasContext: c.getContext('2d'), viewport: v }).promise.then(function () {
                return new Promise(function (ok, gagal) { c.toBlob(function (b) { if (b) ok(b.arrayBuffer()); else gagal(new Error('PDF tidak dapat dikecilkan.')); }, 'image/jpeg', o[1]); });
              }).then(function (jpg) { hal.push({ jpg: jpg, w: c.width, h: c.height, pw: v1.width, ph: v1.height }); c.width = c.height = 0; pg.cleanup(); return gambar(n + 1); });
            });
          };
          return gambar(1).then(function (h) { var b = susunPdf(h, file.name); return b.size <= maks ? b : coba(i + 1); });
        };
        return coba(0).finally(function () { tugas.destroy(); });
      });
    });
  }
  function susunPdf(hal, nama) {
    var bagian = [], pos = 0, letak = [], enc = new TextEncoder();
    var tulis = function (x) { var u = typeof x === 'string' ? enc.encode(x) : new Uint8Array(x); bagian.push(u); pos += u.length; };
    var obj = function (n, isi) { letak[n] = pos; tulis(n + ' 0 obj\n'); isi(); tulis('\nendobj\n'); };
    tulis('%PDF-1.4\n');
    obj(1, function () { tulis('<< /Type /Catalog /Pages 2 0 R >>'); });
    obj(2, function () { tulis('<< /Type /Pages /Count ' + hal.length + ' /Kids [' + hal.map(function (x, i) { return (3 + i * 3) + ' 0 R'; }).join(' ') + '] >>'); });
    hal.forEach(function (x, i) {
      var n = 3 + i * 3, w = x.pw.toFixed(2), h = x.ph.toFixed(2), isi = 'q ' + w + ' 0 0 ' + h + ' 0 0 cm /G Do Q';
      obj(n, function () { tulis('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + w + ' ' + h + '] /Resources << /XObject << /G ' + (n + 1) + ' 0 R >> >> /Contents ' + (n + 2) + ' 0 R >>'); });
      obj(n + 1, function () { tulis('<< /Type /XObject /Subtype /Image /Width ' + x.w + ' /Height ' + x.h + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + x.jpg.byteLength + ' >>\nstream\n'); tulis(x.jpg); tulis('\nendstream'); });
      obj(n + 2, function () { tulis('<< /Length ' + isi.length + ' >>\nstream\n' + isi + '\nendstream'); });
    });
    var xref = pos, jml = letak.length;
    tulis('xref\n0 ' + jml + '\n0000000000 65535 f \n');
    for (var i = 1; i < jml; i++) tulis(('0000000000' + letak[i]).slice(-10) + ' 00000 n \n');
    tulis('trailer\n<< /Size ' + jml + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF');
    return new File(bagian, nama || 'scan.pdf', { type: 'application/pdf' });
  }
  /* Berkas (JPG/PNG/PDF) → hasil bacaAbu atau null */
  function bacaBerkasDass(file) {
    if (file.type === 'application/pdf') return bacaPdf(file);
    return new Promise(function (ok, gagal) {
      var u = URL.createObjectURL(file), img = new Image();
      img.onload = function () { try { ok(dariGambar(img, img.naturalWidth, img.naturalHeight)); } catch (e) { gagal(e); } finally { URL.revokeObjectURL(u); } };
      img.onerror = function () { URL.revokeObjectURL(u); gagal(new Error('Gambar tidak dapat dibaca.')); };
      img.src = u;
    });
  }
  return { BUTIR: BUTIR, SKALA: SKALA, TINGKAT: TINGKAT, hitung: hitung, bacaAbu: bacaAbu, baca: bacaBerkasDass, kecilkanPdf: kecilkanPdf };
})();
if (typeof module !== 'undefined') module.exports = DASS;
