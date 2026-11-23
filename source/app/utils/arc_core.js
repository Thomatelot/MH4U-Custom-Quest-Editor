/*
 * MT Framework ARC archives of the 3DS (version 0x13), as used by MH4U's romfs (loc/data/quest00.arc ...).
 *
 *   0x00  "ARC\0"
 *   0x04  u16 version (0x13)   u16 number of entries
 *   0x08  u32 0
 *   0x0C  entries of 0x50 bytes: name (64 bytes, "\" separated, no extension), u32 type hash,
 *         u32 compressed size, u32 size | flags (0x20000000 in every quest archive), u32 offset
 *   then  the zlib streams of the entries, one after the other
 *
 * The quests are the entries of type 0x1BBFD18E (the ".mib" files: "loc\quest\m10101").
 * build() keeps the order, names, types and flags of the original archive; the entries that are not
 * replaced keep their original compressed bytes. ES5, Node Buffers (NW.js 0.12 and a recent Node).
 */
(function (root) {
  'use strict';
  var zlib = require('zlib');
  var MAGIC = 0x00435241, ENTRY = 0x50, TYPE_MIB = 0x1BBFD18E, SIZE_MASK = 0x1FFFFFFF;

  function newBuffer(n) { var b = new Buffer(n); b.fill(0); return b; }
  function toBuffer(x) { return Buffer.isBuffer(x) ? x : (typeof x === 'string' ? new Buffer(x, 'binary') : new Buffer(x)); }

  // { version, entries: [{ name, type, csize, size, flags, offset, raw }], dataStart }
  function parse(buf) {
    var b = toBuffer(buf), ver, n, head, i, e, out = [], dataStart = b.length;
    if (b.length < 12 || b.readUInt32LE(0) !== MAGIC) { throw new Error('not an ARC file'); }
    ver = b.readUInt16LE(4); n = b.readUInt16LE(6);
    if (ver !== 0x13) { throw new Error('ARC version 0x' + ver.toString(16) + ' is not supported (0x13 expected)'); }
    head = 0x0C;
    if (head + n * ENTRY > b.length) { throw new Error('ARC file cut short'); }
    for (i = 0; i < n; i++) {
      e = head + i * ENTRY;
      var name = b.toString('binary', e, e + 64), z = name.indexOf('\u0000'), size = b.readUInt32LE(e + 72),
        ent = { name: z >= 0 ? name.substring(0, z) : name, type: b.readUInt32LE(e + 64), csize: b.readUInt32LE(e + 68),
          size: size & SIZE_MASK, flags: (size - (size & SIZE_MASK)), offset: b.readUInt32LE(e + 76) };
      if (ent.offset + ent.csize > b.length) { throw new Error('ARC entry outside of the file: ' + ent.name); }
      ent.raw = b.slice(ent.offset, ent.offset + ent.csize);
      if (ent.offset < dataStart) { dataStart = ent.offset; }
      out.push(ent);
    }
    return { version: ver, entries: out, dataStart: n ? dataStart : head };
  }

  function data(entry) {
    if (entry.csize === entry.size && !(entry.raw[0] === 0x78)) { return entry.raw; }
    try { return zlib.inflateSync(entry.raw); } catch (e) { return entry.raw; }
  }

  // file name "loc\quest\m10101" -> 10101 (null for anything else)
  function questIdOf(entry) {
    var m = /(?:^|\\)m(\d{5})$/.exec(entry.name);
    return entry.type === TYPE_MIB && m ? parseInt(m[1], 10) : null;
  }

  function align(n, a) { return Math.ceil(n / a) * a; }

  // replacements: { "<entry name>": Buffer|binary string of the uncompressed data }
  function build(arc, replacements) {
    var n = arc.entries.length, head = 0x0C + n * ENTRY, start = Math.max(align(head, 0x20), arc.dataStart || 0),
      parts = [], pos = start, table = newBuffer(start), i;
    replacements = replacements || {};
    table.write('ARC\u0000', 0, 'binary');
    table.writeUInt16LE(arc.version || 0x13, 4);
    table.writeUInt16LE(n, 6);
    for (i = 0; i < n; i++) {
      var en = arc.entries[i], e = 0x0C + i * ENTRY, raw = en.raw, size = en.size, rep = replacements[en.name];
      if (rep !== undefined && rep !== null) {
        rep = toBuffer(rep);
        raw = zlib.deflateSync(rep);
        size = rep.length;
      }
      if (size > SIZE_MASK) { throw new Error('entry too big: ' + en.name); }
      table.write(en.name.substring(0, 63), e, 'binary');
      table.writeUInt32LE(en.type >>> 0, e + 64);
      table.writeUInt32LE(raw.length, e + 68);
      table.writeUInt32LE(((en.flags || 0) + size) >>> 0, e + 72);
      table.writeUInt32LE(pos, e + 76);
      parts.push(raw);
      pos += raw.length;
    }
    return Buffer.concat([table].concat(parts), pos);
  }

  var api = { parse: parse, data: data, build: build, questIdOf: questIdOf, TYPE_MIB: TYPE_MIB };
  if (typeof window !== 'undefined') { window.MH4UArcCore = api; }
  if (root) { root.MH4UArcCore = api; }
  if (typeof module !== 'undefined' && module && module.exports) { module.exports = api; }
})(this);
