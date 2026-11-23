// Fake NW.js / node environment so the editor can be exercised in a normal browser.
(function () {
  var FS = window.__FS = {};          // path -> Uint8Array
  var DIRS = window.__DIRS = {};      // dir path -> true
  function norm(p) { p = String(p).replace(/\\/g, '/').replace(/\/+/g, '/'); if (p.length > 1) p = p.replace(/\/$/, ''); return p; }
  function addDir(p) { p = norm(p); while (p && p !== '/' && !DIRS[p]) { DIRS[p] = true; p = p.substring(0, p.lastIndexOf('/')) || '/'; } DIRS['/'] = true; }
  function load(url) { var x = new XMLHttpRequest(); x.open('GET', url, false); x.overrideMimeType('text/plain; charset=x-user-defined'); x.send(); var s = x.responseText, u = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) u[i] = s.charCodeAt(i) & 0xff; return u; }
  var listing = JSON.parse(new TextDecoder().decode(load('/fixture/listing.json')));
  listing.forEach(function (f) { FS[norm(f.path)] = load('/fixture/' + f.src); addDir(f.path.substring(0, f.path.lastIndexOf('/'))); });
  addDir('/editor');

  // a small stand-in for node's Buffer: a Uint8Array with the methods the editor uses
  var BufProto = Object.create(Uint8Array.prototype);
  function wrap(u) { Object.setPrototypeOf(u, BufProto); return u; }
  BufProto.__isBuf = true;
  BufProto.toString = function (e, start, end) {
    var a = this.subarray(start || 0, end === undefined ? this.length : end);
    if (e === 'binary' || e === 'latin1') { var s = '', i; for (i = 0; i < a.length; i++) s += String.fromCharCode(a[i]); return s; }
    if (e === 'hex') { var h = '', j; for (j = 0; j < a.length; j++) h += (a[j] < 16 ? '0' : '') + a[j].toString(16); return h; }
    return new TextDecoder().decode(a);
  };
  BufProto.slice = function (a, b) { return wrap(Uint8Array.prototype.subarray.call(this, a, b)); };
  BufProto.readUInt8 = function (o) { return this[o]; };
  BufProto.readUInt16LE = function (o) { return this[o] | (this[o + 1] << 8); };
  BufProto.readUInt32LE = function (o) { return (this[o] | (this[o + 1] << 8) | (this[o + 2] << 16)) + this[o + 3] * 0x1000000; };
  BufProto.writeUInt16LE = function (v, o) { this[o] = v & 0xff; this[o + 1] = (v >>> 8) & 0xff; return o + 2; };
  BufProto.writeUInt32LE = function (v, o) { this[o] = v & 0xff; this[o + 1] = (v >>> 8) & 0xff; this[o + 2] = (v >>> 16) & 0xff; this[o + 3] = (v >>> 24) & 0xff; return o + 4; };
  BufProto.write = function (str, o) { var i; o = o || 0; for (i = 0; i < str.length && o + i < this.length; i++) this[o + i] = str.charCodeAt(i) & 0xff; return i; };
  BufProto.equals = function (b) { if (!b || b.length !== this.length) return false; for (var i = 0; i < b.length; i++) if (b[i] !== this[i]) return false; return true; };
  function Buf(a, enc) {
    var u;
    if (typeof a === 'number') u = new Uint8Array(a);
    else if (typeof a === 'string') { u = new Uint8Array(a.length); for (var i = 0; i < a.length; i++) u[i] = a.charCodeAt(i) & 0xff; }
    else u = new Uint8Array(a);
    return wrap(u);
  }
  Buf.isBuffer = function (x) { return !!(x && x.__isBuf); };
  Buf.concat = function (list, total) {
    var n = 0, o = 0, out; list.forEach(function (b) { n += b.length; });
    out = Buf(total === undefined ? n : total);
    list.forEach(function (b) { out.set(b.subarray(0, Math.min(b.length, out.length - o)), o); o += b.length; });
    return out;
  };
  // sha1, for crypto.createHash('sha1')
  function sha1(bytes) {
    var H = [0x67452301, 0xEFCDAB89, 0x98BADCFE, 0x10325476, 0xC3D2E1F0], l = bytes.length, n = ((l + 8) >> 6) + 1, W = new Array(80), i, j, t, a, b, c, d, e;
    var m = new Uint8Array(n * 64); m.set(bytes); m[l] = 0x80; var bits = l * 8;
    m[n * 64 - 4] = (bits >>> 24) & 0xff; m[n * 64 - 3] = (bits >>> 16) & 0xff; m[n * 64 - 2] = (bits >>> 8) & 0xff; m[n * 64 - 1] = bits & 0xff;
    m[n * 64 - 5] = Math.floor(l / 0x20000000) & 0xff;
    function rol(x, k) { return (x << k) | (x >>> (32 - k)); }
    for (i = 0; i < n; i++) {
      for (j = 0; j < 16; j++) W[j] = (m[i * 64 + j * 4] << 24) | (m[i * 64 + j * 4 + 1] << 16) | (m[i * 64 + j * 4 + 2] << 8) | m[i * 64 + j * 4 + 3];
      for (j = 16; j < 80; j++) W[j] = rol(W[j - 3] ^ W[j - 8] ^ W[j - 14] ^ W[j - 16], 1);
      a = H[0]; b = H[1]; c = H[2]; d = H[3]; e = H[4];
      for (j = 0; j < 80; j++) {
        var f = j < 20 ? ((b & c) | (~b & d)) + 0x5A827999 : j < 40 ? (b ^ c ^ d) + 0x6ED9EBA1 : j < 60 ? ((b & c) | (b & d) | (c & d)) + 0x8F1BBCDC : (b ^ c ^ d) + 0xCA62C1D6;
        t = (rol(a, 5) + f + e + W[j]) | 0; e = d; d = c; c = rol(b, 30); b = a; a = t;
      }
      H[0] = (H[0] + a) | 0; H[1] = (H[1] + b) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0; H[4] = (H[4] + e) | 0;
    }
    return H.map(function (h) { return ('00000000' + (h >>> 0).toString(16)).slice(-8); }).join('');
  }
  window.__sha1 = sha1;
  window.Buffer = Buf;
  window.process = { platform: 'win32', arch: 'x64', execPath: '/editor/editor.exe', env: { APPDATA: '/appdata', USERPROFILE: '/home/user' } };
  function statOf(p) { p = norm(p); if (DIRS[p]) return { isDirectory: function () { return true; }, isFile: function () { return false; }, size: 0, mtime: new Date() }; if (FS[p]) return { isDirectory: function () { return false; }, isFile: function () { return true; }, size: FS[p].length, mtime: new Date() }; var e = new Error('ENOENT ' + p); e.code = 'ENOENT'; throw e; }
  var fs = {
    statSync: statOf,
    existsSync: function (p) { try { statOf(p); return true; } catch (e) { return false; } },
    readdirSync: function (p) { p = norm(p); if (!DIRS[p]) throw new Error('ENOENT ' + p); var out = {}; Object.keys(FS).concat(Object.keys(DIRS)).forEach(function (k) { if (k !== p && k.indexOf(p === '/' ? '/' : p + '/') === 0) { var rest = k.substring(p === '/' ? 1 : p.length + 1); out[rest.split('/')[0]] = 1; } }); return Object.keys(out); },
    readFileSync: function (p, o) { p = norm(p); if (!FS[p]) throw new Error('ENOENT ' + p); var enc = typeof o === 'string' ? o : o && o.encoding; var b = Buf(FS[p]); if (enc === 'binary') return b.toString('binary'); if (enc) return new TextDecoder().decode(FS[p]); return b; },
    writeFileSync: function (p, data, o) { p = norm(p); var enc = typeof o === 'string' ? o : o && o.encoding; var d = (typeof data === 'string') ? (enc === 'binary' ? Buf(data) : new TextEncoder().encode(data)) : new Uint8Array(data); FS[p] = d; addDir(p.substring(0, p.lastIndexOf('/'))); window.__writes = (window.__writes || []).concat([p]); },
    mkdirSync: function (p) { addDir(p); },
    renameSync: function (a, b) {
      a = norm(a); b = norm(b);
      if (DIRS[a]) {          // a folder: everything below it moves
        Object.keys(FS).forEach(function (k) { if (k.indexOf(a + '/') === 0) { FS[b + k.substring(a.length)] = FS[k]; delete FS[k]; } });
        Object.keys(DIRS).forEach(function (k) { if (k === a || k.indexOf(a + '/') === 0) { DIRS[b + k.substring(a.length)] = true; delete DIRS[k]; } });
        addDir(b);
        return;
      }
      if (!FS[a]) { var e = new Error('ENOENT ' + a); e.code = 'ENOENT'; throw e; }
      FS[b] = FS[a]; delete FS[a]; addDir(b.substring(0, b.lastIndexOf('/'))); window.__writes = (window.__writes || []).concat(['rename ' + b]);
    },
    unlinkSync: function (p) { p = norm(p); if (!FS[p]) { var e = new Error('ENOENT ' + p); e.code = 'ENOENT'; throw e; } delete FS[p]; },
    rmdirSync: function (p) { p = norm(p); if (fs.readdirSync(p).length) throw new Error('ENOTEMPTY ' + p); delete DIRS[p]; }
  };
  var path = {
    join: function () { return norm(Array.prototype.slice.call(arguments).join('/')); },
    dirname: function (p) { p = norm(p); var i = p.lastIndexOf('/'); return i <= 0 ? '/' : p.substring(0, i); },
    basename: function (p) { p = norm(p); return p.substring(p.lastIndexOf('/') + 1); },
    normalize: norm,
    resolve: norm
  };
  var gui = { App: { clearCache: function () {}, dataPath: '/localappdata/mh4u-quest-editor', quit: function () { window.__quit = true; } }, Window: { get: function () { return { on: function () {}, show: function () {}, focus: function () {}, menu: null }; } }, Shell: { openItem: function (p) { window.__opened = p; }, openExternal: function () {} }, Menu: function () {} };
  var mods = {
    fs: fs, path: path, 'nw.gui': gui, os: { networkInterfaces: function () { return {}; }, tmpdir: function () { return '/tmp'; } },
    crypto: { createCipheriv: function () { throw new Error('no crypto in harness'); }, createDecipheriv: function () { throw new Error('no crypto in harness'); }, createHash: function () {
      var parts = [];
      return { update: function (d) { parts.push(typeof d === 'string' ? Buf(unescape(encodeURIComponent(d))) : d); return this; }, digest: function () { return sha1(Buf.concat(parts)); } };
    } },
    zlib: { inflateSync: function (b) { if (!window.pako) throw new Error('no zlib'); return Buf(window.pako.inflate(b)); }, inflateRawSync: function (b) { if (!window.pako) throw new Error('no zlib'); return Buf(window.pako.inflateRaw(b)); }, deflateSync: function (b) { if (!window.pako) throw new Error('no zlib'); return Buf(window.pako.deflate(typeof b === 'string' ? new TextEncoder().encode(b) : b)); } },
    // spawn: recorded (restart / erase scripts)
    async: {}, child_process: { spawn: function (cmd, args) { (window.__spawned = window.__spawned || []).push([cmd].concat(args)); return { unref: function () {} }; }, exec: function (cmd, opt, cb) { setTimeout(function () { cb(null, window.__tasklist || '"explorer.exe","1"\r\n'); }, 10); } }
  };
  window.require = function (n) { if (!(n in mods)) throw new Error('harness: no module ' + n); return mods[n]; };
  window.onerror = function (m, s, l) { (window.__errors = window.__errors || []).push(m + ' @' + s + ':' + l); };
})();
