// node tests/test_updater.js : version comparison, release notes and the check of a downloaded exe (no network)
var load = require('./load_angular_module.js'), assert = require('assert'), zlib = require('zlib'), fs = require('fs'), path = require('path');
var f = load(__dirname + '/../source/app/utils/updater.js', { window: {} });
var fac = f.$updater, up = fac[fac.length - 1]({ versionString: 'v1.0.0' });

// versions
assert.strictEqual(up._cmpVersions('1.0.1', '1.0.0'), 1);
assert.strictEqual(up._cmpVersions('1.0.0', '1.0.0'), 0);
assert.strictEqual(up._cmpVersions('0.9.9', '1.0.0'), -1);
assert.strictEqual(up._cmpVersions('1.10.0', '1.9.3'), 1);
assert.strictEqual(up._cmpVersions('v2.0.0', '1.9.9'), 1);
assert.strictEqual(up.current(), '1.0.0');

// release notes: only the sections newer than the running version
var log = '# Changelog\n\nintro\n\n## 1.2.0\n\n* two\n\n## 1.1.0\n\n* one\n\n## 1.0.0\n\n* first\n';
var notes = up._newerNotes(log, '1.0.0');
assert.strictEqual(JSON.stringify(notes.map(function (n) { return n.version; })), '["1.2.0","1.1.0"]');
assert.strictEqual(notes[0].text, '* two');
assert.strictEqual(up._newerNotes(log, '1.2.0').length, 0);

// an exe = runtime + appended zip: the editor's package.json is found (stored or deflated)
function zipWith(name, data, deflate) {
  var body = deflate ? zlib.deflateRawSync(data) : data, n = Buffer.from(name);
  var lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(deflate ? 8 : 0, 8);
  lh.writeUInt32LE(body.length, 18); lh.writeUInt32LE(data.length, 22); lh.writeUInt16LE(n.length, 26);
  var cd = Buffer.alloc(46); cd.writeUInt32LE(0x02014b50, 0); cd.writeUInt16LE(deflate ? 8 : 0, 10);
  cd.writeUInt32LE(body.length, 20); cd.writeUInt32LE(data.length, 24); cd.writeUInt16LE(n.length, 28); cd.writeUInt32LE(0, 42);
  var local = Buffer.concat([lh, n, body]), central = Buffer.concat([cd, n]);
  var eocd = Buffer.alloc(22); eocd.writeUInt32LE(0x06054b50, 0); eocd.writeUInt16LE(1, 8); eocd.writeUInt16LE(1, 10);
  eocd.writeUInt32LE(central.length, 12); eocd.writeUInt32LE(local.length, 16);
  return Buffer.concat([local, central, eocd]);
}
var stub = Buffer.concat([Buffer.from('MZ'), Buffer.alloc(5000, 7)]);
var pkg = Buffer.from(JSON.stringify({ name: 'mh4u-quest-editor', version: '1.2.0' }));
[false, true].forEach(function (d) {
  var info = up._appInfo(Buffer.concat([stub, zipWith('package.json', pkg, d)]));
  assert.strictEqual(JSON.stringify(info), JSON.stringify({ name: 'mh4u-quest-editor', version: '1.2.0' }));
});
assert.strictEqual(up._appInfo(Buffer.concat([stub, zipWith('index.html', pkg, true)])), null);
assert.strictEqual(up._appInfo(stub), null);

// previous versions: an update keeps the running exe in "Previous versions", switchTo() swaps them back
var os = require('os'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mh4uqe-upd-'));
function fakeExe(v) { return Buffer.concat([stub, zipWith('package.json', Buffer.from(JSON.stringify({ name: 'mh4u-quest-editor', version: v })), true)]); }
function rmrf(p) { if (!fs.existsSync(p)) { return; } if (fs.statSync(p).isDirectory()) { fs.readdirSync(p).forEach(function (x) { rmrf(path.join(p, x)); }); fs.rmdirSync(p); } else { fs.unlinkSync(p); } }
try {
  var win = { MH4U_EXE_PATH: path.join(tmp, 'MH4U Quest Editor.exe') };
  var f2 = load(__dirname + '/../source/app/utils/updater.js', { window: win }).$updater;
  function upAt(v) { return f2[f2.length - 1]({ versionString: 'v' + v }); }
  // 1.0.0's updater left the old exe as <exe>.old: kept as a previous version at the next start
  fs.writeFileSync(win.MH4U_EXE_PATH, fakeExe('1.1.0'));
  fs.writeFileSync(win.MH4U_EXE_PATH + '.old', fakeExe('1.0.0'));
  fs.writeFileSync(win.MH4U_EXE_PATH + '.new', 'unfinished');
  var u11 = upAt('1.1.0');
  u11.cleanup();
  assert.ok(!fs.existsSync(win.MH4U_EXE_PATH + '.old') && !fs.existsSync(win.MH4U_EXE_PATH + '.new'));
  var prev = u11.previousVersions();
  assert.strictEqual(prev.length, 1); assert.strictEqual(prev[0].version, '1.0.0');
  // go back to 1.0.0: 1.1.0 goes to "Previous versions", 1.0.0 takes the name of the exe
  var r = u11.switchTo(prev[0].file);
  assert.strictEqual(r.version, '1.0.0');
  assert.strictEqual(up._appInfo(fs.readFileSync(win.MH4U_EXE_PATH)).version, '1.0.0');
  prev = upAt('1.0.0').previousVersions();
  assert.strictEqual(prev.map(function (p) { return p.version; }).join(), '1.1.0', 'only the other version is kept (moved, not copied)');
  // and forward again
  upAt('1.0.0').switchTo(prev[0].file);
  assert.strictEqual(up._appInfo(fs.readFileSync(win.MH4U_EXE_PATH)).version, '1.1.0');
  assert.throws(function () { upAt('1.1.0').switchTo(win.MH4U_EXE_PATH); }, /running now/);
  var bad = path.join(tmp, 'Previous versions', 'MH4U Quest Editor 0.5.0.exe'); fs.writeFileSync(bad, 'MZ not an editor');
  assert.throws(function () { upAt('1.1.0').switchTo(bad); }, /not the editor/);
  fs.unlinkSync(bad);
  // only the 3 newest previous versions are kept
  ['0.1.0', '0.2.0', '0.3.0'].forEach(function (v) { fs.writeFileSync(path.join(tmp, 'Previous versions', 'MH4U Quest Editor ' + v + '.exe'), fakeExe(v)); });
  fs.writeFileSync(win.MH4U_EXE_PATH + '.old', fakeExe('0.9.0'));
  upAt('1.1.0').cleanup();
  assert.strictEqual(upAt('1.1.0').previousVersions().map(function (p) { return p.version; }).join(), '1.0.0,0.9.0,0.3.0');
  console.log('previous versions: ok');
} finally { rmrf(tmp); }

// the exe of the repository, when it is there
var exe = path.join(__dirname, '..', 'MH4U Quest Editor.exe');
if (fs.existsSync(exe)) {
  var real = up._appInfo(fs.readFileSync(exe)), pj = require('../source/package.json');
  assert.strictEqual(real.name, 'mh4u-quest-editor');
  assert.strictEqual(real.version, pj.version, 'the exe at the root is built from source/ (run tools/build_exe.py)');
  console.log('exe of the repository: version', real.version);
}

// downloads: Chromium fails (as with the runtime's old certificates) -> Windows' downloader (curl here) ->
// Node; an answer of the server is final; when everything fails, each one's message is given
function downloads(done) {
  var http = require('http'), cp = require('child_process');
  if (!fs.existsSync('/usr/bin/curl') && process.platform !== 'win32') { console.log('downloads: skipped (no curl)'); return done(); }
  var srv = http.createServer(function (req, res) {
    if (req.url.indexOf('/pkg') === 0) { res.end('{"version":"9.9.9"}'); }
    else if (req.url.indexOf('/big') === 0) { res.end(Buffer.alloc(300000, 5)); }
    else { res.statusCode = 404; res.end('no'); }
  }).listen(0, '127.0.0.1', function () {
    var base = 'http://127.0.0.1:' + srv.address().port;
    function FailingXHR() {} FailingXHR.prototype.open = function () {};
    FailingXHR.prototype.send = function () { var x = this; setTimeout(function () { x.onerror(); }, 1); };
    var calls = [];
    var spyCp = { execFile: function (exe, args, opt, cb) { calls.push(exe); return cp.execFile(exe, args, opt, cb); } };
    function mk(win) {
      var g = load(__dirname + '/../source/app/utils/updater.js', { window: win, globals: { XMLHttpRequest: FailingXHR } }).$updater;
      return g[g.length - 1]({ versionString: 'v1.1.0' });
    }
    var w1 = { MH4U_CHILD_PROCESS: spyCp }, u1 = mk(w1);
    u1._get(base + '/pkg', false, null, function (err, txt) {
      assert.ifError(err); assert.strictEqual(JSON.parse(txt).version, '9.9.9');
      assert.strictEqual(calls.length, 1, 'got through curl');
      var seen = 0;
      u1._get(base + '/big', true, function (n) { seen = n; }, function (err2, buf) {
        assert.ifError(err2); assert.strictEqual(buf.length, 300000); assert.strictEqual(buf[0], 5); assert.strictEqual(seen, 300000);
        u1._get(base + '/missing', false, null, function (err3) {
          assert.strictEqual(err3 && err3.http, 404, 'a 404 is final: ' + (err3 && err3.message));
          // no Windows downloader works: Node is tried, then every message is given
          var u2 = mk({ MH4U_SYS_TOOLS: [{ kind: 'curl', exe: '/nonexistent/curl' }] });
          u2._get(base + '/pkg', false, null, function (err4, txt4) {
            assert.ifError(err4); assert.strictEqual(JSON.parse(txt4).version, '9.9.9', 'Node as the last resort');
            u2._get('http://127.0.0.1:1/x', false, null, function (err5) {
              assert.ok(/Chromium: network error/.test(err5.message) && /curl: /.test(err5.message) && /Node: /.test(err5.message), err5.message);
              srv.close(); console.log('downloads: ok'); done();
            });
          });
        });
      });
    });
  });
}
downloads(function () { console.log('updater: all assertions passed'); });
