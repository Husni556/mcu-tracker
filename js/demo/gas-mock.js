/* gas-mock.js — Tiruan layanan Google Apps Script untuk UJI (Node) dan MODE DEMO (peramban).
 * Menghitung getValues/setValues agar anggaran performa (gas-scale-turbo2 §6) bisa diukur.
 * Tidak dipakai di produksi. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.GasMock = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ---------- SHA-256 / HMAC murni (sinkron, untuk peramban & Node) */
  var K = [0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2];
  function sha256(bytes) {
    var h = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    var l = bytes.length, m = bytes.slice(); m.push(0x80);
    while (m.length % 64 !== 56) m.push(0);
    var bits = l * 8; for (var i = 7; i >= 0; i--) m.push(i > 3 ? 0 : (bits >>> (i * 8)) & 0xff);
    var w = new Array(64);
    for (var o = 0; o < m.length; o += 64) {
      for (var t = 0; t < 16; t++) w[t] = (m[o + t * 4] << 24) | (m[o + t * 4 + 1] << 16) | (m[o + t * 4 + 2] << 8) | m[o + t * 4 + 3];
      for (t = 16; t < 64; t++) {
        var s0 = ror(w[t - 15], 7) ^ ror(w[t - 15], 18) ^ (w[t - 15] >>> 3), s1 = ror(w[t - 2], 17) ^ ror(w[t - 2], 19) ^ (w[t - 2] >>> 10);
        w[t] = (w[t - 16] + s0 + w[t - 7] + s1) | 0;
      }
      var a = h[0], b = h[1], c = h[2], d = h[3], e = h[4], f = h[5], g = h[6], hh = h[7];
      for (t = 0; t < 64; t++) {
        var S1 = ror(e, 6) ^ ror(e, 11) ^ ror(e, 25), ch = (e & f) ^ (~e & g), t1 = (hh + S1 + ch + K[t] + w[t]) | 0;
        var S0 = ror(a, 2) ^ ror(a, 13) ^ ror(a, 22), mj = (a & b) ^ (a & c) ^ (b & c), t2 = (S0 + mj) | 0;
        hh = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
      }
      h[0] = (h[0] + a) | 0; h[1] = (h[1] + b) | 0; h[2] = (h[2] + c) | 0; h[3] = (h[3] + d) | 0; h[4] = (h[4] + e) | 0; h[5] = (h[5] + f) | 0; h[6] = (h[6] + g) | 0; h[7] = (h[7] + hh) | 0;
    }
    var out = []; h.forEach(function (x) { out.push((x >>> 24) & 0xff, (x >>> 16) & 0xff, (x >>> 8) & 0xff, x & 0xff); });
    return out;
  }
  function ror(x, n) { return (x >>> n) | (x << (32 - n)); }
  function hmac(key, msg) {
    if (key.length > 64) key = sha256(key);
    var k = key.slice(); while (k.length < 64) k.push(0);
    var ip = k.map(function (b) { return b ^ 0x36; }), op = k.map(function (b) { return b ^ 0x5c; });
    return sha256(op.concat(sha256(ip.concat(msg))));
  }
  function utf8(s) { s = String(s); var out = []; var e = unescape(encodeURIComponent(s)); for (var i = 0; i < e.length; i++) out.push(e.charCodeAt(i)); return out; }
  function deUtf8(b) { var s = ''; for (var i = 0; i < b.length; i++) s += String.fromCharCode(b[i] & 0xff); try { return decodeURIComponent(escape(s)); } catch (e) { return s; } }
  function bytesOf(x) { return Array.isArray(x) ? x.map(function (b) { return b & 0xff; }) : utf8(x); }
  function signed(arr) { return arr.map(function (b) { return (b << 24) >> 24; }); }
  var B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  function b64enc(bytes) {
    bytes = bytes.map(function (b) { return b & 0xff; }); var s = '', i;
    for (i = 0; i + 2 < bytes.length; i += 3) { var n = (bytes[i] << 16) | (bytes[i + 1] << 8) | bytes[i + 2]; s += B64[n >> 18 & 63] + B64[n >> 12 & 63] + B64[n >> 6 & 63] + B64[n & 63]; }
    var r = bytes.length - i;
    if (r === 1) { var n1 = bytes[i] << 16; s += B64[n1 >> 18 & 63] + B64[n1 >> 12 & 63] + '=='; }
    else if (r === 2) { var n2 = (bytes[i] << 16) | (bytes[i + 1] << 8); s += B64[n2 >> 18 & 63] + B64[n2 >> 12 & 63] + B64[n2 >> 6 & 63] + '='; }
    return s;
  }
  function b64dec(s) {
    s = String(s).replace(/-/g, '+').replace(/_/g, '/').replace(/[^A-Za-z0-9+/]/g, '');
    var out = [], buf = 0, bits = 0;
    for (var i = 0; i < s.length; i++) { buf = (buf << 6) | B64.indexOf(s[i]); bits += 6; if (bits >= 8) { bits -= 8; out.push((buf >> bits) & 0xff); } }
    return signed(out);
  }

  function buat(opsi) {
    opsi = opsi || {};
    var hitung = { baca: 0, tulis: 0, email: [], fetch: [] };
    var simpanan = opsi.simpanan || null; // {get(k), set(k,v)} untuk demo (localStorage)
    var sheetsDb = {}, props = {}, cache = {}, cacheExp = {}, drive = { folders: {}, files: {} }, uuidN = 0;

    function pad(n, l) { n = String(n); while (n.length < (l || 2)) n = '0' + n; return n; }
    function Range(sh, r, c, nr, nc) {
      this.getValues = function () { hitung.baca++; var out = []; for (var i = 0; i < nr; i++) { var row = sh.data[r - 1 + i] || []; var o = []; for (var j = 0; j < nc; j++) o.push(row[c - 1 + j] === undefined ? '' : row[c - 1 + j]); out.push(o); } return out; };
      this.setValues = function (v) {
        hitung.tulis++;
        if (v.length !== nr || (v[0] && v[0].length !== nc)) throw new Error('setValues: ukuran tidak cocok ' + v.length + 'x' + (v[0] || []).length + ' vs ' + nr + 'x' + nc);
        for (var i = 0; i < nr; i++) { sh.data[r - 1 + i] = sh.data[r - 1 + i] || []; for (var j = 0; j < nc; j++) { var x = v[i][j]; if (typeof x === 'string' && x[0] === "'") x = x.slice(1); sh.data[r - 1 + i][c - 1 + j] = x; } }
        if (simpanan) simpan();
        return this;
      };
      ['setNumberFormat', 'setFontWeight', 'setBackground'].forEach(function (f) { this[f] = function () { return this; }; }, this);
    }
    function Sheet(nama, data) {
      var sh = this; this.nama = nama; this.data = data || []; this.maxRows = 1000;
      this.getName = function () { return nama; };
      this.getLastRow = function () { for (var i = sh.data.length - 1; i >= 0; i--) if (sh.data[i] && sh.data[i].some(function (x) { return x !== '' && x != null; })) return i + 1; return 0; };
      this.getLastColumn = function () { var m = 0; sh.data.forEach(function (r) { if (r) for (var j = r.length - 1; j >= 0; j--) if (r[j] !== '' && r[j] != null) { m = Math.max(m, j + 1); break; } }); return m; };
      this.getRange = function (r, c, nr, nc) { return new Range(sh, r, c, nr || 1, nc || 1); };
      this.getMaxColumns = function () { return Math.max(26, this.getLastColumn()); };
      this.insertColumnsAfter = function () { return this; };
      this.getMaxRows = function () { return Math.max(sh.maxRows, sh.data.length); };
      this.insertRowsAfter = function (a, n) { sh.maxRows += n; };
      this.setFrozenRows = function () { };
    }
    var SS = {
      getId: function () { return 'SS-DEMO'; }, getUrl: function () { return 'https://docs.google.com/spreadsheets/d/SS-DEMO'; },
      getSheetByName: function (n) { return sheetsDb[n] || null; },
      insertSheet: function (n) { sheetsDb[n] = new Sheet(n); return sheetsDb[n]; },
      getSheets: function () { return Object.keys(sheetsDb).map(function (k) { return sheetsDb[k]; }); },
      deleteSheet: function (s) { delete sheetsDb[s.getName()]; }, setSpreadsheetTimeZone: function () { }
    };
    function simpan() { if (!simpanan) return; var o = {}; Object.keys(sheetsDb).forEach(function (k) { o[k] = sheetsDb[k].data; }); simpanan.set('db', o); simpanan.set('props', props); }
    if (simpanan) { var lama = simpanan.get('db'); if (lama) Object.keys(lama).forEach(function (k) { sheetsDb[k] = new Sheet(k, lama[k]); }); var lp = simpanan.get('props'); if (lp) props = lp; }

    function Blob(bytes, mime, name) {
      this.b = Array.isArray(bytes) ? bytes : utf8(bytes || ''); this.mime = mime || 'application/octet-stream'; this.name = name || '';
      this.getBytes = function () { return signed(this.b); }; this.getDataAsString = function () { return deUtf8(this.b); };
      this.getContentType = function () { return this.mime; }; this.setName = function (n) { this.name = n; return this; }; this.getName = function () { return this.name; };
    }
    function Folder(id, nama) {
      var f = this; this.id = id; this.nama = nama; drive.folders[id] = f;
      this.getId = function () { return id; }; this.getUrl = function () { return 'https://drive.google.com/drive/folders/' + id; };
      this.isTrashed = function () { return false; };
      this.createFolder = function (n) { var x = new Folder('FD-' + (++uuidN), n); x.induk = id; return x; };
      this.getFoldersByName = function (n) { var l = Object.keys(drive.folders).map(function (k) { return drive.folders[k]; }).filter(function (x) { return x.induk === id && x.nama === n; }); return { hasNext: function () { return l.length > 0; }, next: function () { return l.shift(); } }; };
      this.createFile = function (blob) { var fid = 'FL-' + (++uuidN); var file = { getId: function () { return fid; }, getName: function () { return blob.name; }, getBlob: function () { return blob; }, isTrashed: function () { return false; }, setTrashed: function () { }, moveTo: function () { }, getUrl: function () { return '#' + fid; } }; drive.files[fid] = file; return file; };
    }

    var tz = opsi.tz || 'Asia/Makassar';
    var g = {
      SpreadsheetApp: { flush: function () { }, openById: function () { hitung.buka = (hitung.buka || 0) + 1; return SS; }, create: function () { return SS; } },
      CacheService: { getScriptCache: function () { return {
        get: function (k) { if (cacheExp[k] && Date.now() > cacheExp[k]) { delete cache[k]; delete cacheExp[k]; } var e = cache[k]; return e === undefined ? null : e; },   /* TTL dihormati seperti GAS (bawaan 10 menit) */
        put: function (k, v, ttl) { if (String(v).length > 100000) throw new Error('Argument too large: value'); cache[k] = String(v); cacheExp[k] = Date.now() + (ttl || 600) * 1000; },
        getAll: function (ks) { var self = this, o = {}; ks.forEach(function (k) { var v = self.get(k); if (v !== null) o[k] = v; }); return o; },
        putAll: function (m, ttl) { Object.keys(m).forEach(function (k) { if (String(m[k]).length > 100000) throw new Error('Argument too large'); cache[k] = String(m[k]); cacheExp[k] = Date.now() + (ttl || 600) * 1000; }); },
        remove: function (k) { delete cache[k]; delete cacheExp[k]; }
      }; } },
      PropertiesService: { getScriptProperties: function () { return {
        getProperties: function () { return JSON.parse(JSON.stringify(props)); }, getProperty: function (k) { return props[k] === undefined ? null : props[k]; },
        setProperty: function (k, v) { props[k] = String(v); simpan(); }, setProperties: function (o) { Object.keys(o).forEach(function (k) { props[k] = String(o[k]); }); simpan(); },
        deleteProperty: function (k) { delete props[k]; simpan(); }
      }; } },
      LockService: { getScriptLock: function () { var dipegang = false; return { tryLock: function () { if (g.__kunci) return false; g.__kunci = true; dipegang = true; return true; }, releaseLock: function () { if (dipegang) { g.__kunci = false; dipegang = false; } } }; } },
      Utilities: {
        DigestAlgorithm: { SHA_256: 'SHA_256', MD5: 'MD5' },
        getUuid: function () { var s = ''; for (var i = 0; i < 32; i++) s += '0123456789abcdef'[Math.floor(Math.random() * 16)]; return s.slice(0, 8) + '-' + s.slice(8, 12) + '-4' + s.slice(13, 16) + '-a' + s.slice(17, 20) + '-' + s.slice(20); },
        computeDigest: function (alg, v) { return signed(sha256(bytesOf(v))); },
        computeHmacSha256Signature: function (v, k) { return signed(hmac(bytesOf(k), bytesOf(v))); },
        base64Encode: function (b) { return b64enc(bytesOf(b)); }, base64EncodeWebSafe: function (b) { return b64enc(bytesOf(b)).replace(/\+/g, '-').replace(/\//g, '_'); },
        base64Decode: b64dec, base64DecodeWebSafe: b64dec,
        newBlob: function (b, m, n) { return new Blob(b, m, n); },
        formatDate: function (d, z, p) {
          var map = { yyyy: d.getFullYear(), MM: pad(d.getMonth() + 1), dd: pad(d.getDate()), HH: pad(d.getHours()), mm: pad(d.getMinutes()), ss: pad(d.getSeconds()) };
          return p.replace(/yyyy|MM|dd|HH|mm|ss/g, function (x) { return map[x]; });
        },
        sleep: function () { }
      },
      Session: { getScriptTimeZone: function () { return tz; } },
      ContentService: { MimeType: { JSON: 'json' }, createTextOutput: function (s) { return { setMimeType: function () { return this; }, getContent: function () { return s; } }; } },
      HtmlService: { createHtmlOutput: function (s) { return { setTitle: function () { return this; }, addMetaTag: function () { return this; }, getContent: function () { return s; } }; } },
      MailApp: { sendEmail: function (o) { hitung.email.push(o); }, getRemainingDailyQuota: function () { return 100 - hitung.email.length; } },
      UrlFetchApp: { fetch: function (u, o) { hitung.fetch.push({ u: u, o: o }); return { getResponseCode: function () { return 200; }, getContentText: function () { return '{"status":true}'; }, getBlob: function () { return new Blob('docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'); } }; } },
      DriveApp: {
        createFolder: function (n) { return new Folder('FD-' + (++uuidN), n); },
        getFolderById: function (id) { return drive.folders[id] || new Folder(id, id); },
        getFileById: function (id) { if (id === 'SS-DEMO') return { moveTo: function () { }, getId: function () { return id; } }; if (!drive.files[id]) throw new Error('Berkas tidak ada'); return drive.files[id]; }
      },
      ScriptApp: { getProjectTriggers: function () { return []; }, deleteTrigger: function () { }, newTrigger: function () { var b = { timeBased: function () { return b; }, everyMinutes: function () { return b; }, everyDays: function () { return b; }, atHour: function () { return b; }, create: function () { return {}; } }; return b; }, getService: function () { return { getUrl: function () { return 'https://script.google.com/macros/s/DEMO/exec'; } }; }, getOAuthToken: function () { return 'x'; } },
      Logger: { log: function (s) { if (opsi.log) opsi.log(s); } }
    };
    g.__hitung = hitung; g.__drive = drive; g.__props = function () { return props; }; g.__cacheHapus = function () { cache = {}; cacheExp = {}; };
    return g;
  }
  return { buat: buat, sha256: sha256 };
}));
