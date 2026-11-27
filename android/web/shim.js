/*
 * MH4U Quest Notebook (Android app): what NW.js gives the editor on the PC (node's require, Buffer, process),
 * made for an Android WebView. The editor's code runs unchanged on top of it.
 *
 * - fs: a small file system in memory. The library itself is kept in localStorage (as on the PC), so
 *   nothing of value lives in this file system: it only carries the files of the open / save dialogs
 *   between the editor and Android (see bridge.js).
 * - crypto: SHA-1 and Blowfish ECB (the .mib "DLC" encryption), zlib: pako (.cmib files).
 */
(function () {
  window.MH4U_MOBILE = true;
  var FS = window.__FS = {};          // path -> Uint8Array
  var DIRS = window.__DIRS = {};      // dir path -> true
  function norm(p) { p = String(p).replace(/\\/g, '/').replace(/\/+/g, '/'); if (p.length > 1) { p = p.replace(/\/$/, ''); } return p; }
  function addDir(p) { p = norm(p); while (p && p !== '/' && !DIRS[p]) { DIRS[p] = true; p = p.substring(0, p.lastIndexOf('/')) || '/'; } DIRS['/'] = true; }
  addDir('/editor'); addDir('/tmp'); addDir('/data');

  /* ---------------------------------------------------------------- Buffer (the methods the editor uses) */
  var BufProto = Object.create(Uint8Array.prototype);
  function wrap(u) { Object.setPrototypeOf(u, BufProto); return u; }
  BufProto.__isBuf = true;
  BufProto.toString = function (e, start, end) {
    var a = this.subarray(start || 0, end === undefined ? this.length : end), s = '', i, h;
    if (e === 'binary' || e === 'latin1') { for (i = 0; i < a.length; i += 8192) { s += String.fromCharCode.apply(null, a.subarray(i, i + 8192)); } return s; }
    if (e === 'hex') { h = ''; for (i = 0; i < a.length; i++) { h += (a[i] < 16 ? '0' : '') + a[i].toString(16); } return h; }
    if (e === 'base64') { return btoa(this.toString('binary', start, end)); }
    return new TextDecoder().decode(a);
  };
  BufProto.slice = function (a, b) { return wrap(Uint8Array.prototype.subarray.call(this, a, b)); };
  BufProto.readUInt8 = function (o) { return this[o]; };
  BufProto.readUInt16LE = function (o) { return this[o] | (this[o + 1] << 8); };
  BufProto.readUInt32LE = function (o) { return (this[o] | (this[o + 1] << 8) | (this[o + 2] << 16)) + this[o + 3] * 0x1000000; };
  BufProto.readUInt32BE = function (o) { return this[o] * 0x1000000 + ((this[o + 1] << 16) | (this[o + 2] << 8) | this[o + 3]); };
  BufProto.writeUInt8 = function (v, o) { this[o] = v & 0xff; return o + 1; };
  BufProto.writeUInt16LE = function (v, o) { this[o] = v & 0xff; this[o + 1] = (v >>> 8) & 0xff; return o + 2; };
  BufProto.writeUInt32LE = function (v, o) { this[o] = v & 0xff; this[o + 1] = (v >>> 8) & 0xff; this[o + 2] = (v >>> 16) & 0xff; this[o + 3] = (v >>> 24) & 0xff; return o + 4; };
  BufProto.writeUInt32BE = function (v, o) { this[o] = (v >>> 24) & 0xff; this[o + 1] = (v >>> 16) & 0xff; this[o + 2] = (v >>> 8) & 0xff; this[o + 3] = v & 0xff; return o + 4; };
  BufProto.write = function (str, o) { var i; o = o || 0; for (i = 0; i < str.length && o + i < this.length; i++) { this[o + i] = str.charCodeAt(i) & 0xff; } return i; };
  BufProto.copy = function (t, ts, ss, se) { var src = this.subarray(ss || 0, se === undefined ? this.length : se); t.set(src, ts || 0); return src.length; };
  BufProto.equals = function (b) { if (!b || b.length !== this.length) { return false; } for (var i = 0; i < b.length; i++) { if (b[i] !== this[i]) { return false; } } return true; };
  function Buf(a, enc) {
    var u, i, s;
    if (typeof a === 'number') { u = new Uint8Array(a); }
    else if (typeof a === 'string') {
      if (enc === 'base64') { a = atob(a); enc = 'binary'; }
      if (enc === 'binary' || enc === 'latin1' || enc === undefined) { u = new Uint8Array(a.length); for (i = 0; i < a.length; i++) { u[i] = a.charCodeAt(i) & 0xff; } }
      else { u = new TextEncoder().encode(a); }
    } else { u = new Uint8Array(a); }
    return wrap(u);
  }
  Buf.isBuffer = function (x) { return !!(x && x.__isBuf); };
  Buf.from = function (a, enc) { return Buf(a, enc); };
  Buf.alloc = function (n) { return Buf(n); };
  Buf.concat = function (list, total) {
    var n = 0, o = 0, out;
    list.forEach(function (b) { n += b.length; });
    out = Buf(total === undefined ? n : total);
    list.forEach(function (b) { out.set(b.subarray(0, Math.min(b.length, out.length - o)), o); o += b.length; });
    return out;
  };
  window.Buffer = Buf;

  /* ---------------------------------------------------------------- SHA-1 */
  function sha1(bytes) {
    var H = [0x67452301, 0xEFCDAB89, 0x98BADCFE, 0x10325476, 0xC3D2E1F0], l = bytes.length, n = ((l + 8) >> 6) + 1, W = new Array(80), i, j, t, a, b, c, d, e, f;
    var m = new Uint8Array(n * 64), bits = l * 8;
    m.set(bytes); m[l] = 0x80;
    m[n * 64 - 4] = (bits >>> 24) & 0xff; m[n * 64 - 3] = (bits >>> 16) & 0xff; m[n * 64 - 2] = (bits >>> 8) & 0xff; m[n * 64 - 1] = bits & 0xff;
    m[n * 64 - 5] = Math.floor(l / 0x20000000) & 0xff;
    function rol(x, k) { return (x << k) | (x >>> (32 - k)); }
    for (i = 0; i < n; i++) {
      for (j = 0; j < 16; j++) { W[j] = (m[i * 64 + j * 4] << 24) | (m[i * 64 + j * 4 + 1] << 16) | (m[i * 64 + j * 4 + 2] << 8) | m[i * 64 + j * 4 + 3]; }
      for (j = 16; j < 80; j++) { W[j] = rol(W[j - 3] ^ W[j - 8] ^ W[j - 14] ^ W[j - 16], 1); }
      a = H[0]; b = H[1]; c = H[2]; d = H[3]; e = H[4];
      for (j = 0; j < 80; j++) {
        f = j < 20 ? ((b & c) | (~b & d)) + 0x5A827999 : j < 40 ? (b ^ c ^ d) + 0x6ED9EBA1 : j < 60 ? ((b & c) | (b & d) | (c & d)) + 0x8F1BBCDC : (b ^ c ^ d) + 0xCA62C1D6;
        t = (rol(a, 5) + f + e + W[j]) | 0; e = d; d = c; c = rol(b, 30); b = a; a = t;
      }
      H[0] = (H[0] + a) | 0; H[1] = (H[1] + b) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0; H[4] = (H[4] + e) | 0;
    }
    var out = Buf(20);
    H.forEach(function (h, k) { out.writeUInt32BE(h >>> 0, k * 4); });
    return out;
  }

  /* ---------------------------------------------------------------- Blowfish ECB, standard (big-endian words), as node's "bf-ecb" */
  function toBytes(d, enc) { return typeof d === 'string' ? Buf(d, enc || 'binary') : Buf(d); }
  function cipher(key, decrypt) {
    var Core = window.MH4UCitraCore, bf = new Core.Blowfish(toBytes(key, 'binary')), pending = [], out = [];
    function run(u) {
      var r = Buf(u.length - (u.length % 8)), o, w = [0, 0];
      for (o = 0; o < r.length; o += 8) {
        w[0] = u.readUInt32BE(o); w[1] = u.readUInt32BE(o + 4);
        if (decrypt) { bf._dec(w); } else { bf._enc(w); }
        r.writeUInt32BE(w[0] >>> 0, o); r.writeUInt32BE(w[1] >>> 0, o + 4);
      }
      return r;
    }
    function feed(data, enc) {
      var all = Buf.concat(pending.concat([toBytes(data, enc)])), whole = all.length - (all.length % 8);
      pending = whole < all.length ? [all.slice(whole)] : [];
      return run(all.slice(0, whole));
    }
    return {
      setAutoPadding: function () { return this; },
      write: function (data, enc) { out.push(feed(data, enc)); return true; },
      read: function () { var r = Buf.concat(out); out = []; return r; },
      update: function (data, inEnc, outEnc) { var r = feed(data, inEnc); return outEnc ? r.toString(outEnc) : r; },
      'final': function (outEnc) { return outEnc ? '' : Buf(0); },
      end: function () {}
    };
  }

  /* ---------------------------------------------------------------- fs, path, os ... */
  function enoent(p) { var e = new Error('ENOENT ' + p); e.code = 'ENOENT'; return e; }
  function statOf(p) {
    p = norm(p);
    if (DIRS[p]) { return { isDirectory: function () { return true; }, isFile: function () { return false; }, size: 0, mtime: new Date() }; }
    if (FS[p]) { return { isDirectory: function () { return false; }, isFile: function () { return true; }, size: FS[p].length, mtime: new Date() }; }
    throw enoent(p);
  }
  var fs = {
    statSync: statOf,
    existsSync: function (p) { try { statOf(p); return true; } catch (e) { return false; } },
    readdirSync: function (p) {
      p = norm(p);
      if (!DIRS[p]) { throw enoent(p); }
      var out = {}, pre = p === '/' ? '/' : p + '/';
      Object.keys(FS).concat(Object.keys(DIRS)).forEach(function (k) { if (k !== p && k.indexOf(pre) === 0) { out[k.substring(pre.length).split('/')[0]] = 1; } });
      return Object.keys(out);
    },
    readFileSync: function (p, o) {
      p = norm(p);
      if (!FS[p]) { throw enoent(p); }
      var enc = typeof o === 'string' ? o : o && o.encoding, b = Buf(FS[p]);
      if (enc === 'binary' || enc === 'latin1') { return b.toString('binary'); }
      if (enc) { return new TextDecoder().decode(FS[p]); }
      return b;
    },
    writeFileSync: function (p, data, o) {
      p = norm(p);
      var enc = typeof o === 'string' ? o : o && o.encoding;
      FS[p] = (typeof data === 'string') ? (enc === 'binary' || enc === 'latin1' ? Buf(data, 'binary') : new TextEncoder().encode(data)) : new Uint8Array(data);
      addDir(p.substring(0, p.lastIndexOf('/')));
    },
    appendFileSync: function (p, data) { var old = FS[norm(p)] || new Uint8Array(0); fs.writeFileSync(p, Buf.concat([Buf(old), toBytes(data, 'utf8')])); },
    mkdirSync: function (p) { addDir(p); },
    renameSync: function (a, b) {
      a = norm(a); b = norm(b);
      if (!FS[a]) { throw enoent(a); }
      FS[b] = FS[a]; delete FS[a]; addDir(b.substring(0, b.lastIndexOf('/')));
    },
    unlinkSync: function (p) { p = norm(p); if (!FS[p]) { throw enoent(p); } delete FS[p]; },
    rmdirSync: function (p) { p = norm(p); if (fs.readdirSync(p).length) { throw new Error('ENOTEMPTY ' + p); } delete DIRS[p]; }
  };
  var path = {
    sep: '/',
    join: function () { return norm(Array.prototype.slice.call(arguments).join('/')); },
    dirname: function (p) { p = norm(p); var i = p.lastIndexOf('/'); return i <= 0 ? '/' : p.substring(0, i); },
    basename: function (p, ext) { p = norm(p); p = p.substring(p.lastIndexOf('/') + 1); return ext && p.slice(-ext.length) === ext ? p.slice(0, -ext.length) : p; },
    extname: function (p) { var b = path.basename(p), i = b.lastIndexOf('.'); return i > 0 ? b.substring(i) : ''; },
    normalize: norm,
    resolve: function (p) { return norm(p); }
  };
  window.process = { platform: 'android', arch: 'arm', execPath: '/editor/editor', env: { APPDATA: '/data', USERPROFILE: '/data', LOCALAPPDATA: '/data' }, versions: {} };
  var win = { on: function () {}, show: function () {}, focus: function () {}, menu: null, maximize: function () {}, close: function () {} };
  var gui = {
    App: { clearCache: function () {}, dataPath: '/data/mh4u-quest-editor', quit: function () {}, argv: [] },
    Window: { get: function () { return win; } },
    Shell: { openItem: function () {}, openExternal: function (u) { if (window.MH4UAndroid && window.MH4UAndroid.openUrl) { window.MH4UAndroid.openUrl(String(u)); } else { window.open(u, '_blank'); } } },
    Menu: function () { return { append: function () {}, createMacBuiltin: function () {} }; }, MenuItem: function () {}
  };
  var mods = {
    fs: fs, path: path, 'nw.gui': gui,
    os: { networkInterfaces: function () { return {}; }, tmpdir: function () { return '/tmp'; }, platform: function () { return 'android'; }, homedir: function () { return '/data'; } },
    crypto: {
      createCipheriv: function (alg, key) { return cipher(key, false); },
      createDecipheriv: function (alg, key) { return cipher(key, true); },
      createHash: function () {
        var parts = [];
        return {
          update: function (d, enc) { parts.push(typeof d === 'string' ? Buf(d, enc === 'binary' ? 'binary' : 'utf8') : Buf(d)); return this; },
          digest: function (enc) { var h = sha1(Buf.concat(parts)); return enc ? h.toString(enc) : h; }
        };
      }
    },
    zlib: {
      inflateSync: function (b) { return Buf(window.pako.inflate(toBytes(b, 'binary'))); },
      inflateRawSync: function (b) { return Buf(window.pako.inflateRaw(toBytes(b, 'binary'))); },
      deflateSync: function (b) { return Buf(window.pako.deflate(typeof b === 'string' ? new TextEncoder().encode(b) : b)); }
    },
    child_process: { spawn: function () { return { unref: function () {}, on: function () {} }; }, exec: function (cmd, opt, cb) { cb = typeof opt === 'function' ? opt : cb; setTimeout(function () { if (cb) { cb(null, ''); } }, 0); }, execFile: function (f, a, o, cb) { setTimeout(function () { if (cb) { cb(new Error('not on Android')); } }, 0); } }
  };
  window.require = function (n) { if (!(n in mods)) { throw new Error('not on Android: ' + n); } return mods[n]; };
})();
