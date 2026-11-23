// ARC archives (romfs loc/data/quest00.arc, quest01.arc): read, rebuild, replace an entry.
// usage: node test_arc.js [romfs folder]   (without a folder: synthetic archive only)
var arc = require('../source/app/utils/arc_core.js'), fs = require('fs'), path = require('path'), assert = require('assert');
var n = 0;

// synthetic archive
var fake = { version: 0x13, dataStart: 0, entries: [] };
['loc\\quest\\m10101', 'loc\\quest\\m10102', 'loc\\other\\x'].forEach(function (name, i) {
  var d = new Buffer('quest data ' + i + ' ' + new Array(50 + i).join('ab'), 'binary');
  fake.entries.push({ name: name, type: i < 2 ? arc.TYPE_MIB : 0x1234, size: d.length, flags: 0x20000000, raw: require('zlib').deflateSync(d) });
});
var b1 = arc.build(fake), p1 = arc.parse(b1);
assert.strictEqual(p1.entries.length, 3);
assert.strictEqual(arc.questIdOf(p1.entries[1]), 10102);
assert.strictEqual(arc.questIdOf(p1.entries[2]), null);
assert.strictEqual(p1.dataStart % 0x20, 0);
assert.ok(arc.build(p1).equals(b1), 'rebuild of an unchanged archive is identical');
var b2 = arc.build(p1, { 'loc\\quest\\m10102': new Buffer('changed', 'binary') }), p2 = arc.parse(b2);
assert.strictEqual(arc.data(p2.entries[1]).toString(), 'changed');
assert.strictEqual(p2.entries[1].flags, 0x20000000);
assert.ok(arc.data(p2.entries[0]).equals(arc.data(p1.entries[0])));
assert.ok(p2.entries[2].raw.equals(p1.entries[2].raw), 'other entries keep their bytes');
assert.throws(function () { arc.parse(new Buffer('nope nope nope')); });
n += 8;

// the game's archives
var romfs = process.argv[2];
if (romfs) {
  ['quest00.arc', 'quest01.arc'].forEach(function (f) {
    var p = path.join(romfs, 'loc', 'data', f), orig = fs.readFileSync(p), a = arc.parse(orig), quests = 0, mib = null, name = null;
    assert.ok(arc.build(a).equals(orig), f + ': rebuild is byte-identical');
    a.entries.forEach(function (e) {
      var d = arc.data(e);
      assert.strictEqual(d.length, e.size, f + ' ' + e.name + ' size');
      if (arc.questIdOf(e)) { quests++; if (!mib) { mib = d; name = e.name; } }
      assert.strictEqual(d.toString('binary', 4, 8), 'v005', 'mib version');
    });
    // replace one quest by a modified copy and read it back
    var mod = new Buffer(mib); mod[mod.length - 1] ^= 0xff;
    var reps = {}; reps[name] = mod;
    var b = arc.build(a, reps), a2 = arc.parse(b);
    assert.ok(arc.data(a2.entries.filter(function (e) { return e.name === name; })[0]).equals(mod));
    a2.entries.forEach(function (e, i) { if (e.name !== name) { assert.ok(arc.data(e).equals(arc.data(a.entries[i]))); } });
    console.log(f + ': ' + a.entries.length + ' entries, ' + quests + ' quests, rebuilt identical, replacement ok');
    n += 3;
  });
}
console.log('arc tests passed: ' + n + (romfs ? '' : ' (synthetic only: give the romfs folder for the game archives)'));
