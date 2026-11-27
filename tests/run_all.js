// Runs every test of this folder.
// usage: node tests/run_all.js [<folder holding quest1..quest5 and otomo1, e.g. one of your game backups>] [--romfs <romfs folder>]
// Tests that need the game files are skipped when no folder is given. Nothing is written to these folders.
var cp = require('child_process'), path = require('path'), fs = require('fs');
var argv = process.argv.slice(2), ri = argv.indexOf('--romfs'), romfs = ri >= 0 ? argv[ri + 1] : null;
if (ri >= 0) { argv.splice(ri, 2); }
var dir = argv[0];
var withFiles = !!dir && fs.existsSync(path.join(dir, 'quest1'));
var withRomfs = !!romfs && fs.existsSync(path.join(romfs, 'loc', 'data', 'quest00.arc'));
var tests = [
  ['test_library_collections.js', false],
  ['test_check.js', false],
  ['test_updater.js', false],
  ['test_arc.js', false, 'romfs-optional'],
  ['test_basegame.js', false, 'romfs'],
  ['test_core.js', true],
  ['test_mib_roundtrip.js', true],
  ['test_autoid.js', true],
  ['test_maintenance.js', true, 'romfs-optional'],
  ['test_notebook_shim.js', false]
];
var failed = 0;
tests.forEach(function (t) {
  if (t[1] && !withFiles) { console.log('-- skipped (no game files):', t[0]); return; }
  if (t[2] === 'romfs' && !withRomfs) { console.log('-- skipped (no romfs folder):', t[0]); return; }
  // Blowfish: test_core.js compares with OpenSSL, which needs the legacy provider on Node 17+
  var args = ['--openssl-legacy-provider', '--no-deprecation', path.join(__dirname, t[0])];
  if (t[1]) { args.push(dir); }
  if (t[2] && withRomfs) { args.push(romfs); }
  var r = cp.spawnSync(process.execPath, args, { encoding: 'utf8' });
  var out = (r.stdout || '') + (r.stderr || '');
  var last = out.trim().split(/\r?\n/).pop();
  if (r.status !== 0) { failed++; console.log('FAIL', t[0]); console.log(out); }
  else { console.log('ok  ', t[0], '-', last); }
});
if (!withFiles) { console.log('Give a folder with quest1..quest5 and otomo1 to run all the tests.'); }
if (!withRomfs) { console.log('Add --romfs <romfs folder> for the base game tests.'); }
console.log(failed ? failed + ' test(s) failed' : 'all tests passed');
process.exit(failed ? 1 : 0);
