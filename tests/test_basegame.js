// Base game quests: romfs detection, edits, mod build, install in / removal from Citra, .1BBFD18E files.
// usage: node test_basegame.js <romfs folder of MH4U>   (works on temporary copies; the folder is only read)
var fs = require('fs'), path = require('path'), os = require('os'), assert = require('assert');
var arc = require('../source/app/utils/arc_core.js'), core = require('../source/app/utils/citra_core.js');
var load = require('./load_angular_module.js');
var romfsSrc = process.argv[2];
if (!romfsSrc) { console.log('skipped: give the romfs folder'); process.exit(0); }

function rmrf(p) { if (!fs.existsSync(p)) { return; } if (fs.statSync(p).isDirectory()) { fs.readdirSync(p).forEach(function (f) { rmrf(path.join(p, f)); }); fs.rmdirSync(p); } else { fs.unlinkSync(p); } }
function mkdirp(p) { fs.mkdirSync(p, { recursive: true }); }
var tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mh4uqe-base-'));
var game = path.join(tmp, 'MH4U_Extraction'), romfs = path.join(game, 'romfs'), citra = path.join(tmp, 'Citra'), prog = path.join(tmp, 'Editor');
mkdirp(path.join(romfs, 'loc', 'data')); mkdirp(path.join(citra, 'config')); mkdirp(path.join(prog, 'Backups'));
['quest00.arc', 'quest01.arc'].forEach(function (f) { fs.copyFileSync(path.join(romfsSrc, 'loc', 'data', f), path.join(romfs, 'loc', 'data', f)); });
var exh = Buffer.alloc(0x400); exh.write('redgiant'); exh.writeUInt32LE(0x00126100, 0x200); exh.writeUInt32LE(0x00040000, 0x204);
fs.writeFileSync(path.join(game, 'exheader.bin'), exh);

var store = {};
var $config = { versionString: 'v-test', userSettings: { get: function (k) { return k in store ? store[k] : null; }, set: function (k, v) { store[k] = v; } } };
var $mib = load(__dirname + '/../source/app/utils/mib.js').$mib();
var citraState = { ok: false };
var $citra = { core: core, backupsRoot: function () { return path.join(prog, 'Backups'); }, citraUserDir: function () { return citra; }, state: function () { return citraState; } };
var bgf = load(__dirname + '/../source/app/utils/basegame.js', { window: { MH4UArcCore: arc } }).$basegame;
var bg = bgf[bgf.length - 1]($config, $mib, $citra);
var checks = 0;
function ok(c, m) { assert.ok(c, m); checks++; }

try {
  // the folder can be the extraction folder, romfs or loc/data
  ok(bg.findRomfs(game) === romfs && bg.findRomfs(path.join(romfs, 'loc', 'data')) === romfs && bg.findRomfs(tmp) === romfs, 'romfs found from several folders');
  ok(bg.romfsInfo().ok === false, 'nothing found automatically');
  store.romfs_dir = game;
  var st = bg.reload();
  ok(st.info.ok && st.list.length === 500, 'quests read: ' + st.list.length);
  ok(bg.titleId(st.info.romfs).id === '0004000000126100' && bg.titleId(st.info.romfs).source === 'exheader', 'title id from exheader.bin');
  var PTR = {}; [0,1,2,3,8,9,10,11].concat([28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44,45,46,47,48,49,50,51]).forEach(function (i) { PTR[i] = 1; });
  function strip(x) { var c = JSON.parse(JSON.stringify(x)); delete c.raw_header; delete c.raw_quest; return c; }
  var bad = 0;
  st.list.forEach(function (q) {
    var a = $mib.parse(q.mib), out = $mib['export'](a), c = $mib.parse(out);
    if (JSON.stringify(strip(a)) !== JSON.stringify(strip(c)) || out.length > q.mib.length ||
        !a.raw_header.every(function (v, i) { return PTR[i] || v === c.raw_header[i]; }) ||
        !a.raw_quest.every(function (v, i) { return (i >= 28 && i < 32) || v === c.raw_quest[i]; })) { bad++; }
  });
  ok(bad === 0, 'every base quest is read and written back unchanged (' + bad + ' differences)');
  ok(bg.quest(10101).arcs.join() === 'quest01' && bg.quest(10709).arcs.length === 2, 'quests found in their archives');

  // saving an unchanged quest keeps no edit
  var orig = bg.original(10101), j = $mib.parse(orig);
  ok(bg.saveEdit(10101, $mib['export'](j)) === 'original' && !bg.isEdited(10101), 'unchanged quest is not an edit');
  j.text[0][0] = 'Changed title'; j.fee = 1234;
  var edited = $mib['export'](j);
  ok(bg.saveEdit(10101, edited) === 'saved' && bg.isEdited(10101) && bg.current(10101) === edited, 'edit saved');
  ok(fs.existsSync(path.join(prog, 'Base_Game_Mod', 'edits', 'm10101.mib')), 'edit kept next to the Backups folder');

  // build
  var b = bg.build();
  ok(b.files.length === 1 && b.files[0].arc === 'quest01', 'only the archive holding the edit is built');
  var built = arc.parse(fs.readFileSync(b.files[0].path)), e = built.entries.filter(function (x) { return x.name === 'loc\\quest\\m10101'; })[0];
  ok(arc.data(e).toString('binary') === edited, 'edited quest inside the rebuilt archive');
  ok($mib.parse(arc.data(e).toString('binary')).text[0][0] === 'Changed title', 'readable');

  // install, with another mod's file in the way
  var target = path.join(citra, 'load', 'mods', '0004000000126100', 'romfs', 'loc', 'data');
  mkdirp(target); fs.writeFileSync(path.join(target, 'quest01.arc'), 'other mod');
  ok(bg.installState().installed === false, 'not installed yet');
  var r = bg.install();
  ok(r.aside.length === 1 && fs.readFileSync(path.join(prog, 'Base_Game_Mod', 'replaced', '0004000000126100', 'romfs', 'loc', 'data', 'quest01.arc'), 'utf8') === 'other mod', 'other mod kept aside');
  ok(fs.readFileSync(path.join(target, 'quest01.arc')).equals(fs.readFileSync(b.files[0].path)), 'archive installed in Citra');
  var is = bg.installState();
  ok(is.installed && is.upToDate && is.changed.length === 0, 'installed and up to date');

  // a second edit in the other archive: Citra is no longer up to date until installed again
  var j2 = $mib.parse(bg.original(101)); j2.time = 33;
  bg.saveEdit(101, $mib['export'](j2));
  ok(!bg.installState().upToDate, 'new edit not installed yet');
  r = bg.install();
  ok(r.files.length === 2 && fs.existsSync(path.join(target, 'quest00.arc')) && bg.installState().upToDate, 'both archives installed');
  ok(r.aside.length === 0, 'own files are not kept aside');

  // .1BBFD18E files: export, import into another quest (it keeps the ID of that quest)
  var f = path.join(tmp, 'm10101.1BBFD18E');
  bg.exportTo(10101, f);
  ok(fs.readFileSync(f, 'binary') === edited, 'exported as a plain .mib');
  var imp = bg.importInto(10102, f);
  ok(imp.result === 'saved' && imp.fromId === 10101 && $mib.parse(bg.current(10102)).quest_id === 10102 && $mib.parse(bg.current(10102)).text[0][0] === 'Changed title', 'imported into another quest');
  ok(bg.readMibFile(f).plain === true, 'plain file recognised');

  // revert everything: install removes the mod, the other mod comes back
  bg.revert(10101); bg.revert(10102); bg.revert(101);
  r = bg.install();
  ok(r.installed === false && fs.readFileSync(path.join(target, 'quest01.arc'), 'utf8') === 'other mod', 'other mod put back');
  ok(!fs.existsSync(path.join(target, 'quest00.arc')) && !fs.existsSync(path.join(citra, 'load', 'mods', '0004000000126100', 'mh4u_quest_editor_mod.json')), 'own files removed');

  // uninstall leaves a file changed by someone else
  var j3 = $mib.parse(bg.original(10103)); j3.fee = 5;
  bg.saveEdit(10103, $mib['export'](j3));
  rmrf(path.join(target, 'quest01.arc'));
  bg.install();
  fs.appendFileSync(path.join(target, 'quest01.arc'), 'x');
  ok(bg.installState().changed.length === 1, 'changed file noticed');
  r = bg.uninstall();
  ok(r.kept.length === 1 && fs.existsSync(path.join(target, 'quest01.arc')), 'changed file kept');
  rmrf(path.join(target, 'quest01.arc'));
  ok(!bg.installedAnywhere(), 'nothing installed any more');

  // a mod folder is refused as source
  store.romfs_dir = path.join(citra, 'load', 'mods', '0004000000126100');
  mkdirp(path.join(store.romfs_dir, 'romfs', 'loc', 'data'));
  ['quest00.arc', 'quest01.arc'].forEach(function (x) { fs.copyFileSync(path.join(romfs, 'loc', 'data', x), path.join(store.romfs_dir, 'romfs', 'loc', 'data', x)); });
  ok(bg.romfsInfo().error === 'BASE_ERR_MOD_FOLDER', 'mod folder refused');
  console.log('basegame tests passed: ' + checks);
} finally {
  rmrf(tmp);
}
