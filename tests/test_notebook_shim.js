// The phone notebook (android/web/shim.js) stands in for node: its Blowfish ("bf-ecb"), SHA-1 and zlib
// must give exactly what node gives the PC editor, or the .mib / .cmib files would not travel between them.
// usage: node --openssl-legacy-provider tests/test_notebook_shim.js   (run_all.js does it)
var vm = require('vm'), fs = require('fs'), path = require('path'), crypto = require('crypto'), zlib = require('zlib'), assert = require('assert');
var root = path.join(__dirname, '..');
var win = { atob: function (s) { return Buffer.from(s, 'base64').toString('binary'); }, btoa: function (s) { return Buffer.from(s, 'binary').toString('base64'); } };
var ctx = { window: win, TextEncoder: TextEncoder, TextDecoder: TextDecoder, Uint8Array: Uint8Array, Object: Object, String: String, Math: Math, Date: Date, Error: Error,
  JSON: JSON, Array: Array, setTimeout: setTimeout, atob: win.atob, btoa: win.btoa, unescape: unescape, encodeURIComponent: encodeURIComponent };
ctx.self = win;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(root, 'android/web/pako.min.js'), 'utf8'), ctx);
win.pako = ctx.pako || win.pako;
vm.runInContext(fs.readFileSync(path.join(root, 'android/web/shim.js'), 'utf8'), ctx);
win.MH4UCitraCore = require(path.join(root, 'source/app/utils/citra_core.js'));
var req = win.require, B = win.Buffer, checks = 0;
function same(a, b, m) { assert.strictEqual(Buffer.from(a).toString('hex'), Buffer.from(b).toString('hex'), m); checks++; }

// SHA-1
['', 'abc', 'x'.repeat(1000), crypto.randomBytes(777).toString('binary')].forEach(function (s) {
  same(req('crypto').createHash('sha1').update(s, 'binary').digest(), crypto.createHash('sha1').update(Buffer.from(s, 'binary')).digest(), 'sha1');
});
// Blowfish ECB with the editor's keys, as mib.js uses it (write / read, update / final)
['AgK2DYheaCjyHGPB', 'AgK2DYheaCjyHGP8', 'AgK2DYheaOjyHGP8', 'Capcom123 '].forEach(function (key) {
  var data = crypto.randomBytes(8 * 37);
  var c = crypto.createCipheriv('bf-ecb', Buffer.from(key, 'binary'), ''); c.setAutoPadding(false);
  var ref = Buffer.concat([c.update(data), c.final()]);
  var m = req('crypto').createCipheriv('bf-ecb', key, ''); m.write(data.toString('binary'), 'binary');
  same(m.read(), ref, 'encrypt ' + key);
  var d = req('crypto').createDecipheriv('bf-ecb', B(key, 'binary'), ''); d.setAutoPadding(false);
  same(B(d.update(ref.toString('binary'), 'binary', 'binary') + d['final']('binary'), 'binary'), data, 'decrypt ' + key);
});
// zlib, for .cmib files
var text = JSON.stringify({ a: 'quest'.repeat(300) });
same(zlib.inflateSync(Buffer.from(req('zlib').deflateSync(text))), Buffer.from(text), 'deflate read by node');
same(req('zlib').inflateSync(zlib.deflateSync(text).toString('binary')), Buffer.from(text), 'node deflate read');
// the mib.js of the editor, with the shim's crypto: a quest encrypted on the phone is read by node's mib.js
var load = require('./load_angular_module.js');
var mobileMib = (function () {
  var c2 = { angular: { module: function () { return { factory: function (n, f) { c2.f = f; } }; } }, require: req, Buffer: B, console: console, JSON: JSON, String: String, Math: Math, window: win };
  vm.createContext(c2);
  vm.runInContext(fs.readFileSync(path.join(root, 'source/app/utils/mib.js'), 'utf8'), c2);
  return c2.f();
})();
var nodeMib = load(path.join(root, 'source/app/utils/mib.js')).$mib();
var plain = 'xxxxv005' + crypto.randomBytes(400).toString('binary');
['us', 'jp', 'kr', 'tw'].forEach(function (k) {
  assert.strictEqual(mobileMib.encrypt(k, plain), nodeMib.encrypt(k, plain), 'same encrypted file ' + k); checks++;
  assert.strictEqual(mobileMib.decrypt(nodeMib.encrypt(k, plain)), plain, 'phone reads the PC file ' + k); checks++;
});
console.log('notebook shim tests passed: ' + checks);
