/* xlsx.js — Baca & tulis .xlsx tanpa pustaka luar.
 * Baca: unzip (DecompressionStream 'deflate-raw') → sharedStrings + styles (deteksi tanggal) → baris.
 * Tulis: zip tanpa kompresi (stored) berisi satu lembar dengan kepala tebal. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.XLSXMini = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ---------- ZIP baca */
  function u16(b, o) { return b[o] | (b[o + 1] << 8); }
  function u32(b, o) { return (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0; }
  async function inflate(data) {
    var ds = new DecompressionStream('deflate-raw');
    var stream = new Blob([data]).stream().pipeThrough(ds);
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }
  async function unzip(buf) {
    var b = new Uint8Array(buf), eocd = -1;
    for (var i = b.length - 22; i >= Math.max(0, b.length - 65557); i--) if (u32(b, i) === 0x06054b50) { eocd = i; break; }
    if (eocd < 0) throw new Error('Berkas bukan .xlsx yang valid (zip tidak terbaca).');
    var n = u16(b, eocd + 10), off = u32(b, eocd + 16), files = {}, dec = new TextDecoder();
    for (var k = 0; k < n; k++) {
      if (u32(b, off) !== 0x02014b50) break;
      var metode = u16(b, off + 10), csize = u32(b, off + 20), nlen = u16(b, off + 28), xlen = u16(b, off + 30), clen = u16(b, off + 32), lho = u32(b, off + 42);
      var nama = dec.decode(b.subarray(off + 46, off + 46 + nlen));
      files[nama] = { metode: metode, csize: csize, lho: lho };
      off += 46 + nlen + xlen + clen;
    }
    return {
      nama: Object.keys(files),
      teks: async function (nm) {
        var f = files[nm]; if (!f) return null;
        var s = f.lho + 30 + u16(b, f.lho + 26) + u16(b, f.lho + 28), data = b.subarray(s, s + f.csize);
        var raw = f.metode === 0 ? data : await inflate(data);
        return dec.decode(raw);
      }
    };
  }

  /* ---------- XML ringan (regex, jalan di peramban & Node) */
  function unesc(s) { return String(s).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, function (m, d) { return String.fromCharCode(+d); }).replace(/&#x([0-9a-f]+);/gi, function (m, h) { return String.fromCharCode(parseInt(h, 16)); }).replace(/&amp;/g, '&'); }
  function attr(tag, nama) { var m = tag.match(new RegExp('\\s' + nama + '="([^"]*)"')); return m ? unesc(m[1]) : null; }
  function teksSi(x) { var out = '', re = /<t(?:\s[^>]*)?>([\s\S]*?)<\/t>|<t\/>/g, m; x = x.replace(/<rPh[\s\S]*?<\/rPh>/g, ''); while ((m = re.exec(x))) out += m[1] ? unesc(m[1]) : ''; return out; }
  function kolomKeIndeks(ref) { var s = ref.replace(/\d+/g, ''), n = 0; for (var i = 0; i < s.length; i++) n = n * 26 + (s.charCodeAt(i) - 64); return n - 1; }
  function serialKeTgl(v) {
    var ms = Math.round((v - 25569) * 864e5), d = new Date(ms);
    var p = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getUTCFullYear() + '-' + p(d.getUTCMonth() + 1) + '-' + p(d.getUTCDate());
  }

  async function baca(buf) {
    var z = await unzip(buf);
    var wb = await z.teks('xl/workbook.xml'), rels = await z.teks('xl/_rels/workbook.xml.rels') || '';
    var relMap = {}; (rels.match(/<Relationship\b[^>]*>/g) || []).forEach(function (t) { relMap[attr(t, 'Id')] = attr(t, 'Target'); });
    var sheets = (wb.match(/<sheet\b[^>]*>/g) || []).map(function (t) {
      var target = relMap[attr(t, 'r:id')] || '';
      target = target.replace(/^\/?xl\//, '').replace(/^\//, '');
      return { nama: attr(t, 'name'), path: 'xl/' + target };
    });
    var sst = [], sx = await z.teks('xl/sharedStrings.xml');
    if (sx) (sx.match(/<si>[\s\S]*?<\/si>|<si\/>/g) || []).forEach(function (si) { sst.push(teksSi(si)); });
    var st = await z.teks('xl/styles.xml') || '', fmtKustom = {};
    (st.match(/<numFmt\b[^>]*>/g) || []).forEach(function (t) { fmtKustom[attr(t, 'numFmtId')] = attr(t, 'formatCode'); });
    var xfs = ((st.match(/<cellXfs[\s\S]*?<\/cellXfs>/) || [''])[0].match(/<xf\b[^>]*>/g) || []).map(function (t) {
      var id = +attr(t, 'numFmtId'), kode = fmtKustom[id] || '';
      return (id >= 14 && id <= 22) || (id >= 45 && id <= 47) || (kode && /[dy]/i.test(kode.replace(/\[[^\]]*\]|"[^"]*"/g, '')));
    });
    return {
      lembar: sheets.map(function (s) { return s.nama; }),
      ambil: async function (nama) {
        var s = sheets.filter(function (x) { return x.nama === nama; })[0] || sheets[0];
        var xml = await z.teks(s.path); if (!xml) return [];
        var rows = [], reRow = /<row\b([^>]*)>([\s\S]*?)<\/row>/g, m;
        while ((m = reRow.exec(xml))) {
          var r = +attr('<row' + m[1] + '>', 'r') - 1, row = [], reC = /<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g, c;
          while ((c = reC.exec(m[2]))) {
            var tag = '<c' + c[1] + '>', ref = attr(tag, 'r'), t = attr(tag, 't'), s2 = attr(tag, 's'), isi = c[2] || '', v = null;
            var vm = isi.match(/<v>([\s\S]*?)<\/v>/);
            if (t === 's') v = vm ? sst[+vm[1]] : '';
            else if (t === 'inlineStr') v = teksSi(isi);
            else if (t === 'str' || t === 'e') v = vm ? unesc(vm[1]) : '';
            else if (t === 'b') v = vm ? vm[1] === '1' : '';
            else if (vm) { v = Number(vm[1]); if (s2 && xfs[+s2] && v > 0 && v < 200000) v = serialKeTgl(v); }
            if (v !== null && v !== '') row[ref ? kolomKeIndeks(ref) : row.length] = v;
          }
          rows[r] = row;
        }
        for (var i = 0; i < rows.length; i++) if (!rows[i]) rows[i] = [];
        return rows;
      }
    };
  }

  /* ---------- ZIP tulis (stored) */
  var CRC = (function () { var t = []; for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(b) { var c = 0xFFFFFFFF; for (var i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  function zip(files) {
    var enc = new TextEncoder(), lokal = [], pusat = [], off = 0;
    var le = function (n, l) { var a = []; for (var i = 0; i < l; i++) a.push((n >>> (i * 8)) & 0xff); return a; };
    files.forEach(function (f) {
      var nama = enc.encode(f.nama), data = typeof f.isi === 'string' ? enc.encode(f.isi) : f.isi, crc = crc32(data);
      var h = [].concat(le(0x04034b50, 4), le(20, 2), le(0x0800, 2), le(0, 2), le(0, 2), le(0x21, 2), le(crc, 4), le(data.length, 4), le(data.length, 4), le(nama.length, 2), le(0, 2));
      lokal.push(new Uint8Array(h), nama, data);
      pusat.push(new Uint8Array([].concat(le(0x02014b50, 4), le(20, 2), le(20, 2), le(0x0800, 2), le(0, 2), le(0, 2), le(0x21, 2), le(crc, 4), le(data.length, 4), le(data.length, 4), le(nama.length, 2), le(0, 2), le(0, 2), le(0, 2), le(0, 2), le(0, 4), le(off, 4))), nama);
      off += h.length + nama.length + data.length;
    });
    var cdLen = pusat.reduce(function (a, x) { return a + x.length; }, 0);
    var akhir = new Uint8Array([].concat(le(0x06054b50, 4), le(0, 2), le(0, 2), le(files.length, 2), le(files.length, 2), le(cdLen, 4), le(off, 4), le(0, 2)));
    return new Blob(lokal.concat(pusat, [akhir]), { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, ''); }
  function namaKolom(i) { var s = ''; i++; while (i > 0) { var m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; }
  /** tulis(namaLembar, kepala[], baris[][]) → Blob .xlsx */
  function tulis(nama, kepala, baris) {
    var semua = [kepala].concat(baris), xml = '';
    semua.forEach(function (r, i) {
      xml += '<row r="' + (i + 1) + '">';
      r.forEach(function (v, j) {
        var ref = namaKolom(j) + (i + 1), st = i === 0 ? ' s="1"' : '';
        if (v === null || v === undefined || v === '') return;
        if (typeof v === 'number' && isFinite(v)) xml += '<c r="' + ref + '"' + st + '><v>' + v + '</v></c>';
        else xml += '<c r="' + ref + '" t="inlineStr"' + st + '><is><t xml:space="preserve">' + esc(v) + '</t></is></c>';
      });
      xml += '</row>';
    });
    var lebar = kepala.map(function (h, j) { var m = String(h).length; baris.slice(0, 200).forEach(function (r) { m = Math.max(m, String(r[j] == null ? '' : r[j]).length); }); return '<col min="' + (j + 1) + '" max="' + (j + 1) + '" width="' + Math.min(50, m + 2) + '" customWidth="1"/>'; }).join('');
    var nm = esc(String(nama).slice(0, 31).replace(/[\\\/\?\*\[\]:]/g, ' '));
    return zip([
      { nama: '[Content_Types].xml', isi: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>' },
      { nama: '_rels/.rels', isi: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>' },
      { nama: 'xl/workbook.xml', isi: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="' + nm + '" sheetId="1" r:id="rId1"/></sheets></workbook>' },
      { nama: 'xl/_rels/workbook.xml.rels', isi: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>' },
      { nama: 'xl/styles.xml', isi: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE6F4F1"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf/><xf fontId="1" fillId="2" applyFont="1" applyFill="1"/></cellXfs></styleSheet>' },
      { nama: 'xl/worksheets/sheet1.xml', isi: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>' + lebar + '</cols><sheetData>' + xml + '</sheetData></worksheet>' }
    ]);
  }

  /**
   * tulisKaya({ nama, baris: [[sel]], gabung: ['A1:C3'], lebar: [n…], beku: 'E6', tinggi: {5: 48} }) → Blob .xlsx
   * sel: nilai biasa, atau { v, f (rumus tanpa '='), s (gaya), tgl: 'yyyy-mm-dd' }.
   * Gaya: 1 judul · 2 kepala · 3 isi · 4 isi tanggal · 5 isi "Ya" (merah) · 6 kepala grup.
   */
  function serialTgl(t) { var m = String(t).match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? (Date.UTC(+m[1], +m[2] - 1, +m[3]) - Date.UTC(1899, 11, 30)) / 864e5 : null; }
  function tulisKaya(o) {
    var xml = '';
    o.baris.forEach(function (r, i) {
      var t = o.tinggi && o.tinggi[i + 1];
      xml += '<row r="' + (i + 1) + '"' + (t ? ' ht="' + t + '" customHeight="1"' : '') + '>';
      (r || []).forEach(function (c, j) {
        if (c === null || c === undefined) return;
        if (typeof c !== 'object') c = { v: c };
        var ref = namaKolom(j) + (i + 1), st = c.s ? ' s="' + c.s + '"' : '', v = c.v;
        if (c.tgl) { var n = serialTgl(c.tgl); if (n === null) { v = c.tgl; } else { xml += '<c r="' + ref + '" s="' + (c.s || 4) + '"><v>' + n + '</v></c>'; return; } }
        if (c.f) { var num = typeof v === 'number' && isFinite(v); xml += '<c r="' + ref + '"' + st + (num ? '' : ' t="str"') + '><f>' + esc(c.f) + '</f>' + (v === '' || v == null ? '' : '<v>' + esc(v) + '</v>') + '</c>'; return; }
        if (v === '' || v == null) { if (c.s) xml += '<c r="' + ref + '"' + st + '/>'; return; }
        if (typeof v === 'number' && isFinite(v)) xml += '<c r="' + ref + '"' + st + '><v>' + v + '</v></c>';
        else xml += '<c r="' + ref + '" t="inlineStr"' + st + '><is><t xml:space="preserve">' + esc(v) + '</t></is></c>';
      });
      xml += '</row>';
    });
    var lebar = (o.lebar || []).map(function (w, j) { return '<col min="' + (j + 1) + '" max="' + (j + 1) + '" width="' + w + '" customWidth="1"/>'; }).join('');
    var gabung = (o.gabung || []).length ? '<mergeCells count="' + o.gabung.length + '">' + o.gabung.map(function (g) { return '<mergeCell ref="' + g + '"/>'; }).join('') + '</mergeCells>' : '';
    var beku = '';
    if (o.beku) { var m = o.beku.match(/^([A-Z]+)(\d+)$/), kol = 0; for (var q = 0; q < m[1].length; q++) kol = kol * 26 + m[1].charCodeAt(q) - 64; beku = '<pane xSplit="' + (kol - 1) + '" ySplit="' + (+m[2] - 1) + '" topLeftCell="' + o.beku + '" activePane="bottomRight" state="frozen"/>'; }
    var nm = esc(String(o.nama).slice(0, 31).replace(/[\\\/\?\*\[\]:]/g, ' '));
    var garis = '<border><left style="thin"><color rgb="FF9CA3AF"/></left><right style="thin"><color rgb="FF9CA3AF"/></right><top style="thin"><color rgb="FF9CA3AF"/></top><bottom style="thin"><color rgb="FF9CA3AF"/></bottom><diagonal/></border>';
    var gaya = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      '<numFmts count="1"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/></numFmts>' +
      '<fonts count="4"><font><sz val="10"/><name val="Calibri"/></font><font><b/><sz val="14"/><color rgb="FF00685B"/><name val="Calibri"/></font><font><b/><sz val="10"/><name val="Calibri"/></font><font><b/><sz val="10"/><color rgb="FFDC2626"/><name val="Calibri"/></font></fonts>' +
      '<fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE6F4F1"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFFF4CC"/></patternFill></fill></fills>' +
      '<borders count="2"><border/>' + garis + '</borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
      '<cellXfs count="7"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
      '<xf fontId="1" applyFont="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>' +
      '<xf fontId="2" fillId="2" borderId="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>' +
      '<xf borderId="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>' +
      '<xf numFmtId="164" borderId="1" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>' +
      '<xf fontId="3" borderId="1" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>' +
      '<xf fontId="2" fillId="3" borderId="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>' +
      '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
    return zip([
      { nama: '[Content_Types].xml', isi: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>' },
      { nama: '_rels/.rels', isi: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>' },
      { nama: 'xl/workbook.xml', isi: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="' + nm + '" sheetId="1" r:id="rId1"/></sheets><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>' },
      { nama: 'xl/_rels/workbook.xml.rels', isi: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>' },
      { nama: 'xl/styles.xml', isi: gaya },
      { nama: 'xl/worksheets/sheet1.xml', isi: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0">' + beku + '</sheetView></sheetViews><cols>' + lebar + '</cols><sheetData>' + xml + '</sheetData>' + gabung + '</worksheet>' }
    ]);
  }

  /**
   * Susun lembar persis format "MASTER SUMMARY 2026" (kolom A–AQ, kepala grup baris 4, kepala baris 5, data mulai baris 6,
   * rumus flag & jumlah faktor risiko seperti berkas asli). rows = hasil lap.rekap; ambang = Master.Ambang.
   */
  var KEPALA_SUMMARY = ['Nama', 'No ID (B/N)', 'Kategori MCU', 'Job Description', 'Departement/Section', 'MCU Place', 'DOB', 'Usia', 'Jenis Kelamin (L/P)', 'MCU Date',
    'Visus (Ya/Tidak) ', 'Resiko Merokok (Ya/Tidak) ', 'Blood Group', 'BMI', 'bmi>25 (Ya/Tidak)', 'Gula Darah', 'Gula Darah>110 (Ya/Tidak)', 'Sistolik', 'Diastolik',
    'Sistolik>130, Diastolik>80 (Ya/Tidak)', 'LDL Chloesterol', 'Total Cholesterol', 'LDL>150, Total Cholesterol>200 (Ya/Tidak)', 'JML Faktor Risiko', 'Tipe MCU',
    'Audiometry (Normal/Ubnormal)', 'Spirometry (Normal/Ubnormal)', 'X-Ray (Normal/Ubnormal)', 'Lab Urin (Normal/Ubnormal)', 'Lab Darah (Normal/Ubnormal)',
    'Tanggal keluar Verif', 'FIT/FU', 'Recomendation / Comment (FOLLOW UP 1)', 'FOLLOW UP 2', 'FOLLOW UP 3', 'FOLLOW UP 4', 'FOLLOW UP 5', 'FOLLOW UP 6', 'FOLLOW UP 7',
    'FOLLOW UP 8', 'FOLLOW UP DATE', 'FIT/FU', 'KET'];
  function susunSummaryMcu(rows, opsi) {
    opsi = opsi || {}; var A = opsi.ambang || {}, ab = function (k, d) { var v = +A[k]; return isFinite(v) && v > 0 ? v : d; };
    var tBMI = ab('BMI', 25), tGD = ab('GulaDarah', 110), tSi = ab('Sistolik', 130), tDi = ab('Diastolik', 80), tLDL = ab('LDL', 150), tTC = ab('TotalKolesterol', 200);
    var kep = KEPALA_SUMMARY.slice();
    kep[14] = 'bmi>' + tBMI + ' (Ya/Tidak)'; kep[16] = 'Gula Darah>' + tGD + ' (Ya/Tidak)'; kep[19] = 'Sistolik>' + tSi + ', Diastolik>' + tDi + ' (Ya/Tidak)'; kep[22] = 'LDL>' + tLDL + ', Total Cholesterol>' + tTC + ' (Ya/Tidak)';
    var angka = function (v) { if (v === '' || v == null) return ''; var n = +String(v).replace(',', '.'); return isFinite(n) ? n : v; };
    var ya = function (v) { return v === 'Ya' ? { v: 'Ya', s: 5 } : v; };
    var flagS = function (f, v) { return { f: f, v: v || '', s: v === 'Ya' ? 5 : 3 }; };
    var gab = function (a, b) { return a === 'Ya' || b === 'Ya' ? 'Ya' : (a || b ? 'Tidak' : ''); };
    var jk = function (v) { return /^p/i.test(v || '') ? 'Perempuan' : v ? 'Laki - Laki' : ''; };
    var teksFU = function (x) { return [x.Tindakan, x.Hasil && x.Hasil !== 'Masih FU' ? '→ ' + x.Hasil : ''].filter(String).join(' '); };
    var baris = [[{ v: opsi.judul || 'Summary MCU', s: 1 }], [], [], [], kep.map(function (h) { return { v: h, s: 2 }; })];
    var grup = []; for (var g = 0; g < kep.length; g++) grup.push({ v: '', s: 2 });
    grup[13] = { v: 'BMI', s: 6 }; grup[14] = { v: '', s: 6 }; grup[15] = { v: 'Gula Darah', s: 6 }; grup[16] = { v: '', s: 6 };
    grup[17] = { v: 'Tekanan Darah', s: 6 }; grup[18] = { v: '', s: 6 }; grup[19] = { v: '', s: 6 }; grup[20] = { v: 'Lemak Darah', s: 6 }; grup[21] = { v: '', s: 6 }; grup[22] = { v: '', s: 6 };
    baris[3] = grup;
    rows.forEach(function (r, i) {
      var n = i + 6, c = function (v) { return { v: v == null ? '' : v, s: 3 }; }, tg = function (t) { return t ? { tgl: t, s: 4 } : { v: '', s: 3 }; };
      var fu = (r.FU || []).slice(0, 8), fuKol = [];
      for (var k = 0; k < 8; k++) fuKol.push(c(fu[k] ? teksFU(fu[k]) : (k === 0 ? (r.Rekomendasi || '') : '')));
      var akhir = r.Status || '', awal = r.PernahFU === 'Ya' && ['FU', 'Temporary UNFIT', 'UNFIT'].indexOf(akhir) < 0 ? 'FU' : akhir;
      var tglFU = fu.length ? fu[fu.length - 1].Tanggal : '';
      var noid = /^\d+$/.test(String(r.NoID)) ? +r.NoID : r.NoID;
      baris.push([c(r.Nama), c(noid), c(r.Kategori), c(r.Jabatan), c(r.Departemen), c(r.TempatMCU), tg(r.TglLahir),
        { f: 'IF(G' + n + '="","",DATEDIF(G' + n + ',TODAY(),"y")&" TAHUN")', v: r.Usia !== '' && r.Usia != null ? r.Usia + ' TAHUN' : '', s: 3 },
        c(jk(r.JenisKelamin)), tg(r.TglMCU), c(r.Visus), Object.assign(c(r.Merokok), r.Merokok === 'Ya' ? { s: 5 } : {}), c(r.GolDarah),
        c(angka(r.BMI)), flagS('IF(N' + n + '="","",IF(N' + n + '>' + tBMI + ',"Ya","Tidak"))', r.FlagBMI),
        c(angka(r.GulaDarah)), flagS('IF(P' + n + '="","",IF(P' + n + '>' + tGD + ',"Ya","Tidak"))', r.FlagGula),
        c(angka(r.Sistolik)), c(angka(r.Diastolik)), flagS('IF(AND(R' + n + '="",S' + n + '=""),"",IF(OR(R' + n + '>' + tSi + ',S' + n + '>' + tDi + '),"Ya","Tidak"))', gab(r.FlagSistolik, r.FlagDiastolik)),
        c(angka(r.LDL)), c(angka(r.TotalKolesterol)), flagS('IF(AND(U' + n + '="",V' + n + '=""),"",IF(OR(U' + n + '>' + tLDL + ',V' + n + '>' + tTC + '),"Ya","Tidak"))', gab(r.FlagLDL, r.FlagTC)),
        { f: 'COUNTIF(L' + n + ':W' + n + ',"Ya")', v: angka(r.JmlFaktorRisiko) === '' ? 0 : angka(r.JmlFaktorRisiko), s: 3 }, c(r.TipeMCU),
        c(r.Audiometri), c(r.Spirometri), c(r.XRay), c(r.LabUrin), c(r.LabDarah), tg(r.TglEmailVerifikasi), c(awal)]
        .concat(fuKol, [tg(tglFU), c(akhir), r.TglPenutupan ? tg(r.TglPenutupan) : c(r.KeteranganRujukan || '')]));
    });
    var lebar = [26, 12, 12, 22, 24, 18, 11, 11, 12, 11, 14, 11, 8, 8, 11, 9, 11, 9, 9, 14, 9, 10, 15, 9, 10, 12, 12, 12, 12, 12, 11, 10, 34, 22, 22, 18, 18, 18, 18, 18, 12, 10, 14];
    return { nama: opsi.nama || 'MASTER SUMMARY', baris: baris, gabung: ['A1:AQ3', 'N4:O4', 'P4:Q4', 'R4:T4', 'U4:W4'], lebar: lebar, beku: 'E6', tinggi: { 5: 52 } };
  }

  /* ---------- Pemetaan format "MASTER SUMMARY 2026" berdasarkan NAMA header */
  function norm(s) { return String(s == null ? '' : s).toLowerCase().replace(/\s+/g, ' ').trim(); }
  var PETA = [
    ['Nama', function (h) { return h === 'nama' || h === 'nama karyawan'; }],
    ['NoID', function (h) { return /^no\.? ?id/.test(h) || h === 'noid' || h === 'nik'; }],
    ['Kategori', function (h) { return /^kategori mcu/.test(h); }],
    ['Jabatan', function (h) { return /^job desc|^jabatan/.test(h); }],
    ['Departemen', function (h) { return /^depart|^section/.test(h); }],
    ['TempatMCU', function (h) { return /^mcu place|^tempat mcu/.test(h); }],
    ['TglLahir', function (h) { return h === 'dob' || /^tgl lahir|^tanggal lahir/.test(h); }],
    ['JenisKelamin', function (h) { return /^jenis kelamin/.test(h); }],
    ['TglMCU', function (h) { return /^mcu date|^tgl mcu|^tanggal mcu/.test(h); }],
    ['Visus', function (h) { return /^visus/.test(h); }],
    ['Merokok', function (h) { return /merokok|smok/.test(h); }],
    ['GolDarah', function (h) { return /^blood group|^gol/.test(h); }],
    ['BMI', function (h) { return h === 'bmi' || h === 'imt'; }],
    ['GulaDarah', function (h) { return h === 'gula darah'; }],
    ['Sistolik', function (h) { return h === 'sistolik'; }],
    ['Diastolik', function (h) { return h === 'diastolik'; }],
    ['LDL', function (h) { return /^ldl ch|^ldl$/.test(h); }],
    ['TotalKolesterol', function (h) { return /^total ch|^total kol/.test(h); }],
    ['TipeMCU', function (h) { return /^tipe mcu/.test(h); }],
    ['Audiometri', function (h) { return /^audiomet/.test(h); }],
    ['Spirometri', function (h) { return /^spiromet/.test(h); }],
    ['XRay', function (h) { return /^x-?ray/.test(h); }],
    ['MantouxTest', function (h) { return /^mantoux/.test(h); }],
    ['LogamBerat', function (h) { return /^logam/.test(h); }],
    ['LabUrin', function (h) { return /^lab urin/.test(h); }],
    ['LabDarah', function (h) { return /^lab darah/.test(h); }],
    ['TglVerif', function (h) { return /keluar verif|tgl verif|tanggal verif/.test(h); }],
    ['TglFU', function (h) { return /^follow up date/.test(h); }],
    ['Ket', function (h) { return h === 'ket' || h === 'keterangan'; }]
  ];
  var BLN = { jan: 1, feb: 2, mar: 3, apr: 4, mei: 5, may: 5, jun: 6, jul: 7, agu: 8, agt: 8, aug: 8, sep: 9, okt: 10, oct: 10, nov: 11, des: 12, dec: 12 };
  /* '12/01/2026', '12-01-26', '01-Des-26', '1 Desember 2026' → 'yyyy-mm-dd' (hari di depan) */
  function tglTeks(v) {
    var s = String(v).trim(), m = s.match(/^(\d{1,2})[\/.\- ]([A-Za-z]{3,}|\d{1,2})[\/.\- ](\d{2}|\d{4})$/);
    if (!m) return s;
    var bl = /^\d+$/.test(m[2]) ? +m[2] : BLN[m[2].slice(0, 3).toLowerCase()], th = +m[3];
    if (!bl || bl > 12 || +m[1] > 31) return s;
    if (th < 100) th += 2000;
    return th + '-' + ('0' + bl).slice(-2) + '-' + ('0' + m[1]).slice(-2);
  }
  /** Cari baris header ('Nama' + 'No ID'), petakan kolom, kembalikan baris objek. */
  function petakanMasterSummary(rows) {
    var hi = -1;
    for (var i = 0; i < Math.min(rows.length, 30); i++) {
      var h = (rows[i] || []).map(norm);
      if (h.some(function (x) { return x === 'nama'; }) && h.some(function (x) { return /^no\.? ?id/.test(x); })) { hi = i; break; }
    }
    if (hi < 0) throw new Error('Header tidak ditemukan. Pastikan ada kolom "Nama" dan "No ID" (format MASTER SUMMARY).');
    var head = (rows[hi] || []).map(norm), idx = {}, fu = [], status = [];
    for (var j = 0; j < head.length; j++) {
      var x = head[j]; if (!x) continue;
      if (/^fit\/fu|^status/.test(x)) { status.push(j); continue; }
      if (/follow up \d|follow up 1\)|\(follow up 1\)|^follow.*up ?\d|recomendation|rekomendasi/.test(x) && !/date/.test(x)) { fu.push(j); continue; }
      PETA.forEach(function (p) { if (idx[p[0]] === undefined && p[1](x)) idx[p[0]] = j; });
    }
    var dikenali = Object.keys(idx).length + fu.length + status.length;
    var hasil = [];
    for (var r = hi + 1; r < rows.length; r++) {
      var row = rows[r] || [];
      if (row[idx.NoID] === undefined && row[idx.TglMCU] === undefined) continue;
      var o = { baris: r + 1 };
      Object.keys(idx).forEach(function (k) { var v = row[idx[k]]; if (v !== undefined) o[k] = typeof v === 'string' ? v.trim() : v; });
      o.FU = fu.map(function (c) { return row[c]; }).filter(function (v) { return v !== undefined && v !== ''; });
      o.Status1 = row[status[0]] || ''; o.StatusAkhir = status.length > 1 ? (row[status[status.length - 1]] || '') : '';
      ['TglMCU', 'TglLahir', 'TglVerif', 'TglFU', 'Ket'].forEach(function (k) {
        var v = o[k];
        if (typeof v === 'string') o[k] = tglTeks(v);
      });
      hasil.push(o);
    }
    return { baris: hasil, kolomDikenali: dikenali, barisHeader: hi + 1, peta: idx, kolomFU: fu.length, kolomStatus: status.length };
  }

  /** Susun daftar semua karyawan (hasil karyawan.ekspor) untuk tulisKaya. */
  function susunKaryawan(rows, opsi) {
    opsi = opsi || {};
    var K = [['No', 5], ['NoID', 15], ['Nama', 30], ['Jenis Kelamin', 13], ['Tanggal Lahir', 13], ['Usia', 7], ['Gol. Darah', 8], ['Jabatan', 26], ['Departemen', 22], ['Section', 18],
      ['Email Atasan', 28], ['No. WhatsApp', 16], ['Status Karyawan', 11], ['Jumlah MCU', 9], ['Tgl MCU Terakhir', 13], ['Kategori MCU', 14], ['Status MCU Terakhir', 20], ['Jml Faktor Risiko', 10], ['Tingkat Risiko', 13], ['Tgl MCU Berikutnya', 13]];
    var isi = function (v) { return { v: v, s: 3 }; }, tgl = function (v) { return v ? { tgl: v, s: 4 } : isi(''); };
    var teks = function (v) { return isi(v == null ? '' : String(v)); };
    return {
      nama: 'Data Karyawan', beku: 'D4', tinggi: { 3: 32 }, lebar: K.map(function (k) { return k[1]; }),
      baris: [[{ v: opsi.judul || 'Data Karyawan' }], [], K.map(function (k) { return { v: k[0], s: 2 }; })].concat(rows.map(function (r, i) {
        return [isi(i + 1), teks(r.NoID), teks(r.Nama), teks(r.JenisKelamin), tgl(r.TglLahir), isi(r.Usia), teks(r.GolDarah), teks(r.Jabatan), teks(r.Departemen), teks(r.Section),
          teks(r.EmailAtasan), teks(r.NoWA), teks(r.StatusAktif), isi(r.JumlahMCU), tgl(r.TglMCU), teks(r.Kategori), teks(r.Status || 'Belum MCU'), isi(r.JmlFaktorRisiko), teks(r.TingkatRisiko || 'Belum dinilai'), tgl(r.TglMCUBerikutnya)];
      }))
    };
  }
  return { susunKaryawan: susunKaryawan, baca: baca, tulis: tulis, tulisKaya: tulisKaya, susunSummaryMcu: susunSummaryMcu, petakanMasterSummary: petakanMasterSummary };
}));
