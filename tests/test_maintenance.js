// Settings > Maintenance: "Clean Citra" and the complete cleaner, on a temporary copy of the game's quest files.
// usage: node test_maintenance.js <folder holding quest1..quest5 and otomo1> [romfs folder]
var fs = require('fs'), path = require('path'), os = require('os'), assert = require('assert');
var core = require('../source/app/utils/citra_core.js'), arc = require('../source/app/utils/arc_core.js');
var load = require('./load_angular_module.js');
var src = process.argv[2], romfsSrc = process.argv[3];
if (!src) { console.log('skipped: give a folder with quest1..quest5'); process.exit(0); }

function rmrf(p) { if (!fs.existsSync(p)) { return; } if (fs.statSync(p).isDirectory()) { fs.readdirSync(p).forEach(function (f) { rmrf(path.join(p, f)); }); fs.rmdirSync(p); } else { fs.unlinkSync(p); } }
function mkdirp(p) { fs.mkdirSync(p, { recursive: true }); }
function fac(file, name, deps) { var f = load(file, deps)[name]; return Array.isArray(f) ? f[f.length - 1] : f; }
var tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mh4uqe-maint-'));
var citraDir = path.join(tmp, 'Citra'), user = path.join(citraDir, 'sdmc', 'Nintendo 3DS', 'a', 'b', 'extdata', '00000000', '00001261', 'user');
var prog = path.join(tmp, 'Editor'), desk = path.join(tmp, 'Desktop');
mkdirp(user); mkdirp(path.join(citraDir, 'config')); mkdirp(prog); mkdirp(desk);
var FILES = ['quest1', 'quest2', 'quest3', 'quest4', 'quest5', 'otomo1'];
FILES.forEach(function (f) { if (fs.existsSync(path.join(src, f))) { fs.copyFileSync(path.join(src, f), path.join(user, f)); } });
var originals = {}; FILES.forEach(function (f) { if (fs.existsSync(path.join(user, f))) { originals[f] = fs.readFileSync(path.join(user, f)); } });

// a localStorage that the editor's services share
var ls = { _d: {}, getItem: function (k) { return k in this._d ? this._d[k] : null; }, setItem: function (k, v) { this._d[k] = String(v); }, removeItem: function (k) { delete this._d[k]; }, clear: function () { this._d = {}; } };
var settings = { get: function (k) { var v = ls.getItem(k); return v === null ? null : JSON.parse(v); }, set: function (k, v) { ls.setItem(k, JSON.stringify(v)); } };
settings.set('citra_user_dir', citraDir);
settings.set('citra_backup_dir', path.join(prog, 'Backups'));
var $config = { versionString: 'v-test', userSettings: settings };
var $mib = fac(__dirname + '/../source/app/utils/mib.js', '$mib')();
var $otb = fac(__dirname + '/../source/app/utils/otb.js', '$otb')();
var win = { MH4UCitraCore: core, MH4UArcCore: arc };
var $citra = fac(__dirname + '/../source/app/utils/citra.js', '$citra', { window: win, localStorage: ls })($config, $mib, $otb, { has: function () { return false; } });
var $basegame = fac(__dirname + '/../source/app/utils/basegame.js', '$basegame', { window: win })($config, $mib, $citra);
var libQuests = [];
var $library = { list: function () { return libQuests; }, list_otb: function () { return []; }, backup: function () { return 'cmib-test'; }, get: function (u) { return libQuests.filter(function (q) { return q.uuid === u; })[0]; } };
var $maint = fac(__dirname + '/../source/app/utils/maintenance.js', '$maintenance', { window: win, localStorage: ls })($config, $citra, $library, $basegame);
var n = 0;
function ok(c, m) { assert.ok(c, m); n++; }

try {
  var st = $citra.reload();
  ok(st.ok && st.userPath === user, 'fake Citra found');
  // the editor changes the game: first backup = the files as found, then a quest is removed
  var slot = $citra.allSlots().filter(function (s) { return !s.empty; })[0];
  ok(!!slot, 'a quest to change');
  $citra.clearSlot(slot.pack, slot.index, false);
  ok(!fs.readFileSync(path.join(user, slot.pack)).equals(originals[slot.pack]), 'game file changed');
  $citra.backup('manual', true);                    // a later backup: not the one "Clean Citra" uses

  // a base game mod installed in Citra
  if (romfsSrc) {
    var romfs = path.join(tmp, 'romfs'); mkdirp(path.join(romfs, 'loc', 'data'));
    ['quest00.arc', 'quest01.arc'].forEach(function (f) { fs.copyFileSync(path.join(romfsSrc, 'loc', 'data', f), path.join(romfs, 'loc', 'data', f)); });
    settings.set('romfs_dir', romfs);
    $basegame.reload();
    var j = $mib.parse($basegame.original(10101)); j.fee = 99; $basegame.saveEdit(10101, $mib['export'](j));
    $basegame.install();
    ok($basegame.installedAnywhere(), 'mod installed');
  }

  var info = $maint.cleanInfo();
  ok(info.oldest && /auto|clear/.test(info.oldest.name), 'oldest backup is the one made before the first change: ' + info.oldest.name);
  var r = $maint.cleanCitra();
  ok(r.restored === info.oldest.name && !!r.safety, 'restored, with a safety backup');
  Object.keys(originals).forEach(function (f) { ok(fs.readFileSync(path.join(user, f)).equals(originals[f]), f + ' as found before the editor'); });
  if (romfsSrc) { ok(!$basegame.installedAnywhere() && !fs.existsSync(path.join(citraDir, 'load', 'mods', '0004000000126100')), 'mod files removed'); }

  // complete cleaner
  libQuests = [{ uuid: 'u1', json: { quest_id: 60001, text: [['My: quest?']] }, mib: 'MIBDATA' }];
  ls.setItem('index', '[{"uuid":"u1"}]');
  $citra.clearSlot(slot.pack, slot.index, false);    // something to save as "in-game, before cleaning"
  var c = $maint.completeClean(desk);
  ok(fs.existsSync(path.join(c.dest, 'Library', 'library.cmib')) && fs.readFileSync(path.join(c.dest, 'Library', 'library.cmib'), 'binary') === 'cmib-test', 'library kept');
  ok(fs.readdirSync(path.join(c.dest, 'Library', 'quests'))[0] === 'My_ quest_ (60001).mib', 'library quests as files');
  ok(fs.existsSync(path.join(c.dest, 'In-game quests (before cleaning)', 'quest1')) && c.ingame.quests > 0, 'in-game files and quests kept: ' + c.ingame.quests);
  ok(!fs.existsSync(path.join(prog, 'Backups')) && fs.readdirSync(path.join(c.dest, 'Backups')).length >= 3, 'backups moved to the kept folder');
  if (romfsSrc) { ok(fs.existsSync(path.join(c.dest, 'Base_Game_Mod', 'edits', 'm10101.mib')) && !fs.existsSync(path.join(prog, 'Base_Game_Mod')), 'base game edits kept'); }
  Object.keys(originals).forEach(function (f) { ok(fs.readFileSync(path.join(user, f)).equals(originals[f]), f + ' clean again'); });
  ok(Object.keys(ls._d).sort().join() === 'index,index_otb' && ls._d.index === '[]', 'editor storage cleared (empty library)');
  ok(fs.existsSync(path.join(c.dest, 'README.txt')), 'readme');
  console.log('maintenance tests passed: ' + n);
} finally {
  rmrf(tmp);
}
