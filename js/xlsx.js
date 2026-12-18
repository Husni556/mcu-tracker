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

  return { baca: baca, tulis: tulis, petakanMasterSummary: petakanMasterSummary };
}));
