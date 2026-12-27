/* grafik.js — Grafik SVG buatan sendiri (tanpa pustaka). Warna dari token tema, bisa diekspor ke PNG. */
'use strict';
var Grafik = (function () {
  function w(nama) { return getComputedStyle(document.documentElement).getPropertyValue(nama).trim(); }
  function palet(terang) {
    if (terang) return { teal: '#00685B', fu: '#EAB308', biru: '#1E5BB8', grid: '#E5E7EB', teks: '#6B7280', ink: '#1F2937', fit: '#16A34A', tu: '#EA580C', unfit: '#DC2626', pend: '#64748B', soft: '#ECEEF0', bg: '#FFFFFF' };
    return { teal: w('--teal-d'), fu: w('--fu-c'), biru: w('--blue') === '' ? '#1E5BB8' : (document.documentElement.getAttribute('data-tema') === 'gelap' ? '#7FA8F0' : '#1E5BB8'), grid: w('--line'), teks: w('--ink-2'), ink: w('--ink'), fit: w('--fit'), tu: w('--tu'), unfit: w('--unfit'), pend: w('--pend'), soft: w('--soft-2'), bg: w('--card') };
  }
  function e(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function skalaAtas(m) { if (m <= 5) return 5; var p = Math.pow(10, Math.floor(Math.log10(m))), n = m / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p; }

  /* Batang bertumpuk bulanan (MCU selesai vs Follow Up) + garis % follow-up */
  function bulanan(data, o) {
    o = o || {}; var P = palet(o.terang), W = 640, H = 260, L = 34, R = 40, T = 14, B = 28;
    var maks = skalaAtas(Math.max.apply(null, data.map(function (d) { return d.mcu; }).concat([1]))), iw = (W - L - R) / data.length, bw = Math.min(30, iw * 0.5);
    var y = function (v) { return T + (H - T - B) * (1 - v / maks); }, yp = function (p) { return T + (H - T - B) * (1 - p / 100); };
    var s = '<svg class="grafik" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Grafik jumlah MCU dan follow up per bulan" style="font-family:Inter,sans-serif">';
    if (o.terang) s += '<rect width="' + W + '" height="' + H + '" fill="#fff"/>';
    for (var i = 0; i <= 4; i++) { var v = maks * i / 4, yy = y(v); s += '<line class="grid-l" x1="' + L + '" x2="' + (W - R) + '" y1="' + yy + '" y2="' + yy + '" stroke="' + P.grid + '" stroke-dasharray="3 4"/><text x="' + (L - 8) + '" y="' + (yy + 4) + '" text-anchor="end" fill="' + P.teks + '" font-size="11">' + Math.round(v) + '</text><text x="' + (W - R + 8) + '" y="' + (yy + 4) + '" fill="' + P.biru + '" font-size="11">' + (i * 25) + '%</text>'; }
    var titik = [];
    data.forEach(function (d, i) {
      var cx = L + iw * i + iw / 2, x = cx - bw / 2, sel = d.mcu - d.fu;
      s += '<g><title>' + e(d.bulan) + ': ' + d.mcu + ' MCU, ' + d.fu + ' follow up (' + d.persen + '%)</title>';
      if (sel > 0) s += '<rect x="' + x + '" y="' + y(sel) + '" width="' + bw + '" height="' + (y(0) - y(sel)) + '" fill="' + P.teal + '" rx="3"/>';
      if (d.fu > 0) s += '<rect x="' + x + '" y="' + y(d.mcu) + '" width="' + bw + '" height="' + (y(sel) - y(d.mcu)) + '" fill="' + P.fu + '" rx="3"/>';
      s += '<rect x="' + (cx - iw / 2) + '" y="' + T + '" width="' + iw + '" height="' + (H - T - B) + '" fill="transparent"/></g>';
      s += '<text x="' + cx + '" y="' + (H - 8) + '" text-anchor="middle" fill="' + P.teks + '" font-size="11">' + e(d.bulan) + '</text>';
      if (d.mcu) titik.push([cx, yp(d.persen)]);
    });
    if (titik.length > 1) s += '<polyline points="' + titik.map(function (t) { return t.join(','); }).join(' ') + '" fill="none" stroke="' + P.biru + '" stroke-width="2"/>';
    titik.forEach(function (t) { s += '<circle cx="' + t[0] + '" cy="' + t[1] + '" r="3.5" fill="' + P.bg + '" stroke="' + P.biru + '" stroke-width="2"/>'; });
    return s + '</svg>';
  }

  /* Batang vertikal sebaran faktor risiko 0–5; warna mengikuti tingkat (o.batas = { sedang, tinggi }) */
  function sebaran(nilai, o) {
    o = o || {}; var P = palet(o.terang), W = 380, H = 230, T = 22, B = 40, L = 10, R = 10;
    var bt = o.batas || { sedang: 2, tinggi: 4 }, warna = [0, 1, 2, 3, 4, 5].map(function (i) { return i >= bt.tinggi ? P.unfit : i >= bt.sedang ? P.tu : P.fit; }), maks = Math.max.apply(null, nilai.concat([1])), iw = (W - L - R) / 6, bw = iw * 0.72;
    var s = '<svg class="grafik" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Sebaran jumlah faktor risiko" style="font-family:Inter,sans-serif">';
    if (o.terang) s += '<rect width="' + W + '" height="' + H + '" fill="#fff"/>';
    nilai.forEach(function (v, i) {
      var h = (H - T - B) * v / maks, x = L + iw * i + (iw - bw) / 2, y0 = H - B - h;
      s += '<g><title>' + i + ' faktor risiko: ' + v + ' karyawan</title><rect x="' + x + '" y="' + y0 + '" width="' + bw + '" height="' + Math.max(h, 1) + '" rx="5" fill="' + warna[i] + '"/></g>';
      s += '<text x="' + (x + bw / 2) + '" y="' + (y0 - 7) + '" text-anchor="middle" fill="' + P.ink + '" font-size="12" font-weight="600">' + v + '</text>';
      s += '<text x="' + (x + bw / 2) + '" y="' + (H - 22) + '" text-anchor="middle" fill="' + P.teks + '" font-size="11">' + i + '</text><text x="' + (x + bw / 2) + '" y="' + (H - 8) + '" text-anchor="middle" fill="' + P.teks + '" font-size="11">Risiko</text>';
    });
    return s + '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + (H - B) + '" y2="' + (H - B) + '" stroke="' + P.grid + '"/></svg>';
  }

  /* Batang horizontal (abnormal per faktor) — HTML untuk layar, SVG untuk ekspor */
  function hbar(items, o) {
    o = o || {}; var maks = Math.max.apply(null, items.map(function (x) { return x.n; }).concat([1]));
    var warna = function (i) { return i < 2 ? 'var(--tu)' : i < 4 ? 'var(--fu-c)' : 'var(--teal-d)'; };
    var urut = items.slice().sort(function (a, b) { return b.n - a.n; });
    return '<div class="hbar">' + urut.map(function (x, i) { return '<div class="r"><div class="lb"><span>' + e(x.label) + '</span><b>' + x.n + (o.total ? ' <small class="muted">(' + Math.round(x.n / o.total * 1000) / 10 + '%)</small>' : '') + '</b></div><div class="tr"><i style="width:' + (x.n / maks * 100) + '%;background:' + warna(i) + '"></i></div></div>'; }).join('') + '</div>';
  }
  function hbarSvg(items, o) {
    o = o || {}; var P = palet(true), W = 560, baris = 30, H = items.length * baris + 16, L = 170, R = 60;
    var maks = Math.max.apply(null, items.map(function (x) { return x.n; }).concat([1])), urut = items.slice().sort(function (a, b) { return b.n - a.n; });
    var s = '<svg class="grafik" viewBox="0 0 ' + W + ' ' + H + '" style="font-family:Inter,sans-serif"><rect width="' + W + '" height="' + H + '" fill="#fff"/>';
    urut.forEach(function (x, i) {
      var y = 8 + i * baris, bw = (W - L - R) * x.n / maks, c = i < 2 ? P.tu : i < 4 ? P.fu : P.teal;
      s += '<text x="' + (L - 10) + '" y="' + (y + 17) + '" text-anchor="end" fill="' + P.ink + '" font-size="12">' + e(x.label) + '</text><rect x="' + L + '" y="' + (y + 6) + '" width="' + (W - L - R) + '" height="14" rx="7" fill="' + P.soft + '"/><rect x="' + L + '" y="' + (y + 6) + '" width="' + Math.max(bw, 2) + '" height="14" rx="7" fill="' + c + '"/>';
      s += '<text x="' + (L + bw + 8) + '" y="' + (y + 18) + '" fill="' + P.ink + '" font-size="12" font-weight="600">' + x.n + (o.total ? ' (' + Math.round(x.n / o.total * 1000) / 10 + '%)' : '') + '</text>';
    });
    return s + '</svg>';
  }

  /* Donat komposisi status */
  function donat(seg, o) {
    o = o || {}; var tot = seg.reduce(function (a, x) { return a + x.n; }, 0), R = 64, r = 42, cx = 76, cy = 76, a0 = -Math.PI / 2;
    var s = '<svg viewBox="0 0 152 152" width="152" height="152" role="img" aria-label="Komposisi status terakhir">';
    if (!tot) s += '<circle cx="76" cy="76" r="53" fill="none" stroke="var(--soft-2)" stroke-width="22"/>';
    seg.forEach(function (x) {
      if (!x.n) return; var a1 = a0 + Math.PI * 2 * x.n / tot, besar = a1 - a0 > Math.PI ? 1 : 0;
      if (x.n === tot) { s += '<circle cx="76" cy="76" r="53" fill="none" stroke="' + x.c + '" stroke-width="22"><title>' + e(x.label) + ': ' + x.n + '</title></circle>'; return; }
      var p = function (a, rr) { return (cx + rr * Math.cos(a)).toFixed(2) + ' ' + (cy + rr * Math.sin(a)).toFixed(2); };
      s += '<path d="M' + p(a0, R) + ' A' + R + ' ' + R + ' 0 ' + besar + ' 1 ' + p(a1, R) + ' L' + p(a1, r) + ' A' + r + ' ' + r + ' 0 ' + besar + ' 0 ' + p(a0, r) + 'Z" fill="' + x.c + '"><title>' + e(x.label) + ': ' + x.n + '</title></path>';
      a0 = a1;
    });
    s += '<text x="76" y="74" text-anchor="middle" style="font:700 22px Plus Jakarta Sans,Inter,sans-serif;fill:var(--ink)">' + tot + '</text><text x="76" y="92" text-anchor="middle" style="font:500 11px Inter,sans-serif;fill:var(--ink-2)">' + e(o.label || 'karyawan') + '</text></svg>';
    return '<div class="donat-w">' + s + '<div class="legenda">' + seg.map(function (x) { return '<span><i style="background:' + x.c + '"></i>' + e(x.label) + ' <b class="num">' + x.n + '</b>' + (tot ? ' <span class="muted">(' + Math.round(x.n / tot * 100) + '%)</span>' : '') + '</span>'; }).join('') + '</div></div>';
  }

  /* Garis tren (profil karyawan): seri [{label, warna, titik:[{x:'yyyy-mm-dd', y}]}], ambang opsional */
  function tren(seri, o) {
    o = o || {}; var P = palet(), W = 520, H = 200, L = 36, R = 14, T = 12, B = 26;
    var semua = []; seri.forEach(function (s) { s.titik.forEach(function (t) { if (t.y !== '' && t.y != null) semua.push(t); }); });
    if (!semua.length) return '<div class="kosong kecil">Belum ada data angka.</div>';
    var xs = semua.map(function (t) { return new Date(t.x).getTime(); }), x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs); if (x0 === x1) { x0 -= 864e5 * 180; x1 += 864e5 * 180; }
    var ys = semua.map(function (t) { return +t.y; }).concat(o.ambang ? o.ambang.map(function (a) { return a.v; }) : []), y0 = Math.min.apply(null, ys), y1 = Math.max.apply(null, ys), pad = (y1 - y0) * 0.15 || 5; y0 = Math.max(0, y0 - pad); y1 += pad;
    var X = function (d) { return L + (W - L - R) * (new Date(d).getTime() - x0) / (x1 - x0); }, Y = function (v) { return T + (H - T - B) * (1 - (v - y0) / (y1 - y0)); };
    var s = '<svg class="grafik" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + e(o.judul || 'Tren') + '">';
    for (var i = 0; i <= 3; i++) { var v = y0 + (y1 - y0) * i / 3; s += '<line class="grid-l" x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(v) + '" y2="' + Y(v) + '"/><text x="' + (L - 6) + '" y="' + (Y(v) + 4) + '" text-anchor="end">' + Math.round(v) + '</text>'; }
    (o.ambang || []).forEach(function (a) { s += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(a.v) + '" y2="' + Y(a.v) + '" stroke="' + P.unfit + '" stroke-dasharray="5 4" opacity=".6"/><text x="' + (W - R) + '" y="' + (Y(a.v) - 4) + '" text-anchor="end" style="fill:' + P.unfit + '">' + e(a.label) + '</text>'; });
    var tahun = {}; semua.forEach(function (t) { tahun[t.x.slice(0, 4)] = t.x; });
    Object.keys(tahun).forEach(function (th) { s += '<text x="' + X(tahun[th]) + '" y="' + (H - 6) + '" text-anchor="middle">' + th + '</text>'; });
    seri.forEach(function (sr) {
      var t = sr.titik.filter(function (p) { return p.y !== '' && p.y != null; }).sort(function (a, b) { return a.x < b.x ? -1 : 1; });
      if (t.length > 1) s += '<polyline fill="none" stroke="' + sr.warna + '" stroke-width="2" points="' + t.map(function (p) { return X(p.x) + ',' + Y(+p.y); }).join(' ') + '"/>';
      t.forEach(function (p) { s += '<circle cx="' + X(p.x) + '" cy="' + Y(+p.y) + '" r="4" fill="' + P.bg + '" stroke="' + sr.warna + '" stroke-width="2"><title>' + e(sr.label) + ' ' + p.x + ': ' + p.y + '</title></circle>'; });
    });
    return s + '</svg>';
  }

  /* SVG → PNG (data URL) untuk disisipkan di Laporan Kuartal (Google Docs) */
  function kePng(svgTeks, lebar) {
    return new Promise(function (ok) {
      var m = svgTeks.match(/viewBox="0 0 (\d+) (\d+)"/), vw = m ? +m[1] : 600, vh = m ? +m[2] : 300, sk = (lebar || 1200) / vw;
      var src = svgTeks.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="' + vw + '" height="' + vh + '" ');
      var img = new Image();
      img.onload = function () { var c = document.createElement('canvas'); c.width = Math.round(vw * sk); c.height = Math.round(vh * sk); var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height); ok(c.toDataURL('image/png')); };
      img.onerror = function () { ok(''); };
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(src);
    });
  }
  return { bulanan: bulanan, sebaran: sebaran, hbar: hbar, hbarSvg: hbarSvg, donat: donat, tren: tren, kePng: kePng };
})();
