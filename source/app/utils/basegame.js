/*
 * $basegame - the game's own quests (Village / Gathering Hall / Arena...), edited as a Citra mod.
 *
 * The quests are read from the user's extracted romfs (loc/data/quest00.arc and quest01.arc), which is
 * never modified. An edited quest is kept as a plain .mib file in "Base_Game_Mod/edits" (next to the
 * Backups folder); "Install in Citra" rebuilds the archive(s) holding edited quests into
 * "Base_Game_Mod/romfs/loc/data" and copies them to Citra's mod folder:
 *     <Citra>/load/mods/<title id>/romfs/loc/data/quest00.arc, quest01.arc
 * A list of the installed files (with their SHA-1) is written next to them, so that "Remove from Citra"
 * deletes exactly those files. A file of another mod found in their place is kept aside and put back.
 *
 * Plain .mib files are what ARC tools extract from these archives (named m10101.1BBFD18E): they can be
 * imported into a base quest, exported from it, or edited directly (editor "file" mode).
 */
! function() {
  var mod = angular.module("editor.utils.basegame", ["editor.utils.config", "editor.utils.mib", "editor.utils.citra"]),
    fs = require("fs"),
    path = require("path"),
    crypto = require("crypto"),
    arcCore = window.MH4UArcCore;

  var ARCS = ["quest00", "quest01"];
  var TITLES = { "0004000000126100": "Europe", "0004000000126300": "USA" };
  var EXTDATA_TITLE = { "00001261": "0004000000126100", "00001263": "0004000000126300" };
  var MANIFEST = "mh4u_quest_editor_mod.json";

  function exists(p) { try { fs.statSync(p); return true; } catch (e) { return false; } }
  function isDir(p) { try { return fs.statSync(p).isDirectory(); } catch (e) { return false; } }
  function isFile(p) { try { return fs.statSync(p).isFile(); } catch (e) { return false; } }
  function listDir(p) { try { return fs.readdirSync(p); } catch (e) { return []; } }
  function mkdirp(p) { if (isDir(p)) { return; } mkdirp(path.dirname(p)); fs.mkdirSync(p); }
  function sha1(buf) { return crypto.createHash("sha1").update(buf).digest("hex"); }
  function pad5(n) { n = String(n); while (n.length < 5) { n = "0" + n; } return n; }
  function binary(buf) { return buf.toString("binary"); }
  function writeSafe(p, buf) {
    var tmp = p + ".tmp-mh4uqe";
    fs.writeFileSync(tmp, buf);
    try { if (exists(p)) { fs.unlinkSync(p); } fs.renameSync(tmp, p); } catch (e) { fs.writeFileSync(p, buf); try { fs.unlinkSync(tmp); } catch (e2) {} }
  }
  function removeEmptyDirs(dir, stop) {
    while (dir && stop && dir.length > stop.length && dir.indexOf(stop) === 0 && isDir(dir) && !listDir(dir).length) {
      try { fs.rmdirSync(dir); } catch (e) { return; }
      dir = path.dirname(dir);
    }
  }
  function strip(j) { var c = JSON.parse(JSON.stringify(j)); delete c.raw_header; delete c.raw_quest; return c; }

  /* a folder chosen by the user -> the romfs folder holding loc/data/quest00.arc and quest01.arc */
  function hasArcs(romfs) {
    return ARCS.every(function(a) { return isFile(path.join(romfs, "loc", "data", a + ".arc")); });
  }
  function findRomfs(dir) {
    var tries, i, kids;
    if (!dir || !isDir(dir)) { return null; }
    tries = [dir, path.join(dir, "romfs")];
    if (path.basename(dir).toLowerCase() === "data" && path.basename(path.dirname(dir)).toLowerCase() === "loc") { tries.push(path.dirname(path.dirname(dir))); }
    if (path.basename(dir).toLowerCase() === "loc") { tries.push(path.dirname(dir)); }
    kids = listDir(dir).map(function(k) { return path.join(dir, k); }).filter(isDir);   // e.g. Citra's dump/romfs/<title id>
    kids.forEach(function(k) { tries.push(k); tries.push(path.join(k, "romfs")); });
    for (i = 0; i < tries.length; i++) { if (hasArcs(tries[i])) { return path.normalize(tries[i]); } }
    return null;
  }
  // a mod folder (Citra's load/mods, a Luma folder, this editor's own output) is not the game's original files
  function isModFolder(romfs) {
    var p = romfs.replace(/\\/g, "/").toLowerCase();
    return /\/load\/mods\//.test(p) || /\/luma\/titles\//.test(p) || /base_game_mod\/romfs$/.test(p);
  }
  function titleFromExheader(romfs) {
    var cands = ["exheader.bin", "ExHeader.bin", "EXHEADER.BIN"].map(function(n) { return path.join(path.dirname(romfs), n); }), i, b, lo, hi;
    for (i = 0; i < cands.length; i++) {
      try {
        b = fs.readFileSync(cands[i]);
        if (b.length < 0x208) { continue; }
        lo = b.readUInt32LE(0x200); hi = b.readUInt32LE(0x204);
        return ("00000000" + hi.toString(16)).slice(-8).toUpperCase() + ("00000000" + lo.toString(16)).slice(-8).toUpperCase();
      } catch (e) {}
    }
    return null;
  }

  mod.factory("$basegame", ["$config", "$mib", "$citra", function($config, $mib, $citra) {
    var settings = $config.userSettings, cache = null;

    function workDir() { return settings.get("base_mod_dir") || path.join(path.dirname($citra.backupsRoot()), "Base_Game_Mod"); }
    function editsDir() { return path.join(workDir(), "edits"); }
    function editPath(id) { return path.join(editsDir(), "m" + pad5(id) + ".mib"); }
    function outDir() { return path.join(workDir(), "romfs", "loc", "data"); }

    /* ------------------------------------------------------------ where the game files are */
    function candidates() {
      var out = [], u = null;
      try { u = $citra.citraUserDir(); } catch (e) {}
      if (u) { out.push(path.join(u, "dump", "romfs")); out.push(path.join(u, "dump")); }
      out.push(path.join(path.dirname(process.execPath), "romfs"));
      return out;
    }
    function romfsInfo() {
      var chosen = settings.get("romfs_dir"), r = null, i, c;
      if (chosen) {
        r = findRomfs(chosen);
        if (!r) { return { ok: false, error: "BASE_ERR_NO_ARC", chosen: chosen }; }
      } else {
        c = candidates();
        for (i = 0; i < c.length && !r; i++) { r = findRomfs(c[i]); }
        if (!r) { return { ok: false, error: "BASE_ERR_NO_ROMFS" }; }
      }
      if (isModFolder(r)) { return { ok: false, error: "BASE_ERR_MOD_FOLDER", chosen: chosen, romfs: r }; }
      return { ok: true, romfs: r, auto: !chosen };
    }
    // { id, region, source: "settings" | "exheader" | "path" | "save" | "default" }
    function titleId(romfs) {
      var t = settings.get("base_title_id"), m, st;
      if (t && TITLES[t]) { return { id: t, region: TITLES[t], source: "settings" }; }
      if (romfs) {
        t = titleFromExheader(romfs);
        if (t && TITLES[t]) { return { id: t, region: TITLES[t], source: "exheader" }; }
        m = /0004000000126[13]00/i.exec(romfs);            // Citra's dump/romfs/<title id>
        if (m) { t = m[0].toUpperCase(); return { id: t, region: TITLES[t], source: "path" }; }
      }
      try { st = $citra.state(); } catch (e) { st = null; }
      if (st && st.ok && st.game && EXTDATA_TITLE[st.game.extdataId]) { t = EXTDATA_TITLE[st.game.extdataId]; return { id: t, region: TITLES[t], source: "save" }; }
      return { id: "0004000000126100", region: TITLES["0004000000126100"], source: "default" };
    }

    /* ------------------------------------------------------------ reading the game's quests */
    function load() {
      var info = romfsInfo(), arcs = {}, quests = {}, list = [];
      cache = { info: info, arcs: arcs, quests: quests, list: list, errors: [] };
      if (!info.ok) { return cache; }
      ARCS.forEach(function(a) {
        var p = path.join(info.romfs, "loc", "data", a + ".arc"), parsed;
        try {
          parsed = arcCore.parse(fs.readFileSync(p));
        } catch (e) {
          cache.errors.push(a + ".arc: " + e.message);
          return;
        }
        arcs[a] = parsed;
        parsed.entries.forEach(function(e) {
          var id = arcCore.questIdOf(e), q;
          if (id === null) { return; }
          q = quests[id];
          if (q) { q.arcs.push(a); q.entries[a] = e.name; return; }
          q = quests[id] = { id: id, arcs: [a], entries: {}, mib: null };
          q.entries[a] = e.name;
          q.mib = binary(arcCore.data(e));
          list.push(q);
        });
      });
      list.sort(function(x, y) { return x.id - y.id; });
      list.forEach(function(q) { q.json = describe(q.mib); });
      if (!list.length && !cache.errors.length) { cache.errors.push("no quest found in quest00.arc / quest01.arc"); }
      cache.info.ok = cache.info.ok && list.length > 0;
      return cache;
    }
    function describe(mibStr) { try { return $mib.parse(mibStr); } catch (e) { return null; } }
    function ensure() { return cache || load(); }
    function quest(id) { return ensure().quests[id] || null; }

    /* ------------------------------------------------------------ edits */
    function isEdited(id) { return isFile(editPath(id)); }
    function editedIds() {
      return listDir(editsDir()).map(function(f) { var m = /^m(\d{5})\.mib$/.exec(f); return m ? parseInt(m[1], 10) : null; })
        .filter(function(id) { return id !== null; }).sort(function(a, b) { return a - b; });
    }
    function original(id) { var q = quest(id); return q ? q.mib : null; }
    function current(id) {
      if (isEdited(id)) { try { return binary(fs.readFileSync(editPath(id))); } catch (e) {} }
      return original(id);
    }
    function sameQuest(a, b) {
      var x = describe(a), y = describe(b);
      return !!(x && y && JSON.stringify(strip(x)) === JSON.stringify(strip(y)));
    }
    // returns "saved" or "original" (the quest is back to the game's own version: the edit is removed)
    function saveEdit(id, mibStr) {
      var orig = original(id);
      if (orig === null) { throw new Error("quest " + id + " is not a quest of the game"); }
      if (orig === mibStr || sameQuest(orig, mibStr)) { revert(id); return "original"; }
      mkdirp(editsDir());
      writeSafe(editPath(id), new Buffer(mibStr, "binary"));
      return "saved";
    }
    function revert(id) { try { fs.unlinkSync(editPath(id)); } catch (e) {} }

    /* .mib / .1BBFD18E files */
    function readMibFile(p) {
      var data = binary(fs.readFileSync(p)), plain = data.substring(4, 8) === "v005", mib = plain ? data : $mib.decrypt(data);
      if (!mib) { throw new Error("not a quest file (.mib / .1BBFD18E)"); }
      return { mib: mib, plain: plain, json: describe(mib) };
    }
    // puts a quest file in place of a base quest; the quest keeps the ID of the base quest
    function importInto(id, p) {
      var f = readMibFile(p), mib = f.mib, other = f.json ? f.json.quest_id : null;
      if (!f.json) { throw new Error("the quest file could not be read"); }
      if (other !== id) { mib = $citra.core.setMibQuestId(mib, id); }
      return { result: saveEdit(id, mib), fromId: other };
    }
    function exportTo(id, p) { fs.writeFileSync(p, new Buffer(current(id), "binary")); }

    /* ------------------------------------------------------------ the mod */
    function editsSignature() {
      var h = crypto.createHash("sha1"), ids = editedIds();
      ids.forEach(function(id) { h.update(id + ":" + sha1(fs.readFileSync(editPath(id))) + ";"); });
      return ids.length ? h.digest("hex") : "";
    }
    // rebuilds the archives holding edited quests into Base_Game_Mod/romfs/loc/data
    function build() {
      var c = ensure(), ids = editedIds(), files = [], skipped = [];
      if (!c.info.ok) { throw new Error("the game's files (romfs) were not found"); }
      ARCS.forEach(function(a) {
        var arc = c.arcs[a], reps = {}, n = 0, out = path.join(outDir(), a + ".arc"), buf;
        if (!arc) { return; }
        ids.forEach(function(id) {
          var q = c.quests[id];
          if (!q) { if (skipped.indexOf(id) < 0) { skipped.push(id); } return; }
          if (q.entries[a]) { reps[q.entries[a]] = fs.readFileSync(editPath(id)); n++; }
        });
        if (!n) { try { fs.unlinkSync(out); } catch (e) {} return; }
        buf = arcCore.build(arc, reps);
        mkdirp(outDir());
        writeSafe(out, buf);
        files.push({ arc: a, path: out, rel: "romfs/loc/data/" + a + ".arc", size: buf.length, sha1: sha1(buf), edits: n });
      });
      removeEmptyDirs(outDir(), workDir());
      return { files: files, edited: ids.length, skipped: skipped, signature: editsSignature() };
    }

    function citraModDir(tid) {
      var u = $citra.citraUserDir();
      return u ? path.join(u, "load", "mods", tid || titleId(ensure().info.romfs).id) : null;
    }
    function readManifest(dir) {
      try { return JSON.parse(fs.readFileSync(path.join(dir, MANIFEST), "utf8")); } catch (e) { return null; }
    }
    function replacedDir(tid) { return path.join(workDir(), "replaced", tid); }

    // { citra: bool, dir, installed: bool, upToDate: bool, files, changed: [files modified since] }
    function installState() {
      var c = ensure(), tid = titleId(c.info.romfs).id, dir = citraModDir(tid), m, sig = editsSignature(), changed = [];
      if (!dir) { return { citra: false, titleId: tid, edited: editedIds().length }; }
      m = readManifest(dir);
      if (m) {
        (m.files || []).forEach(function(f) {
          var p = path.join(dir, f.rel);
          if (!isFile(p) || sha1(fs.readFileSync(p)) !== f.sha1) { changed.push(f.rel); }
        });
      }
      return { citra: true, dir: dir, titleId: tid, installed: !!m, files: m ? m.files : [], changed: changed,
        upToDate: !!m && !changed.length && (m.signature || "") === sig, edited: editedIds().length, when: m && m.installed };
    }

    function install() {
      var c = ensure(), tid = titleId(c.info.romfs).id, dir = citraModDir(tid), b, m, keep = {}, out = [], aside = [];
      if (!dir) { throw new Error("Citra's folder was not found (Settings > Citra folder)"); }
      b = build();
      if (!b.files.length) { return uninstall(); }
      m = readManifest(dir) || { files: [] };
      (m.files || []).forEach(function(f) { keep[f.rel] = f; });
      b.files.forEach(function(f) {
        var target = path.join(dir, f.rel), mine = keep[f.rel], save = path.join(replacedDir(tid), f.rel);
        mkdirp(path.dirname(target));
        // another mod's file at this place: kept aside (once) and put back by "Remove from Citra"
        if (isFile(target) && !(mine && sha1(fs.readFileSync(target)) === mine.sha1) && !isFile(save)) {
          mkdirp(path.dirname(save));
          fs.writeFileSync(save, fs.readFileSync(target));
          aside.push(f.rel);
        }
        writeSafe(target, fs.readFileSync(f.path));
        out.push({ rel: f.rel, size: f.size, sha1: f.sha1, edits: f.edits });
        delete keep[f.rel];
      });
      // archives that hold no edited quest any more
      Object.keys(keep).forEach(function(rel) { removeInstalled(dir, tid, keep[rel]); });
      fs.writeFileSync(path.join(dir, MANIFEST), JSON.stringify({
        editor: "MH4U Quest Editor", note: "Files written by the editor (Base game quests). 'Remove from Citra' deletes them.",
        version: $config.versionString, installed: new Date().toString(), titleId: tid, signature: b.signature, files: out
      }, null, 2));
      return { installed: true, dir: dir, titleId: tid, files: out, aside: aside, skipped: b.skipped };
    }
    function removeInstalled(dir, tid, f) {
      var p = path.join(dir, f.rel), save = path.join(replacedDir(tid), f.rel), changed = false;
      if (isFile(p)) {
        changed = sha1(fs.readFileSync(p)) !== f.sha1;
        if (!changed) { fs.unlinkSync(p); }
      }
      if (!changed && isFile(save)) {          // the other mod's file goes back to its place
        mkdirp(path.dirname(p));
        fs.writeFileSync(p, fs.readFileSync(save));
        fs.unlinkSync(save);
        removeEmptyDirs(path.dirname(save), workDir());
      }
      removeEmptyDirs(path.dirname(p), path.dirname(path.dirname(dir)));
      return !changed;
    }
    // deletes what the editor installed (all regions); a file changed by someone else since is left alone
    function uninstall() {
      var u = $citra.citraUserDir(), removed = [], kept = [];
      if (!u) { return { installed: false, removed: removed, kept: kept }; }
      Object.keys(TITLES).forEach(function(tid) {
        var dir = path.join(u, "load", "mods", tid), m = readManifest(dir);
        if (!m) { return; }
        (m.files || []).forEach(function(f) { (removeInstalled(dir, tid, f) ? removed : kept).push(tid + "/" + f.rel); });
        try { fs.unlinkSync(path.join(dir, MANIFEST)); } catch (e) {}
        removeEmptyDirs(dir, path.join(u, "load", "mods"));
      });
      return { installed: false, removed: removed, kept: kept };
    }
    function installedAnywhere() {
      var u = null;
      try { u = $citra.citraUserDir(); } catch (e) {}
      return !!u && Object.keys(TITLES).some(function(tid) { return !!readManifest(path.join(u, "load", "mods", tid)); });
    }

    return {
      ARCS: ARCS,
      TITLES: TITLES,
      load: load,
      state: ensure,
      reload: load,
      findRomfs: findRomfs,
      romfsInfo: romfsInfo,
      titleId: titleId,
      workDir: workDir,
      editsDir: editsDir,
      quest: quest,
      original: original,
      current: current,
      isEdited: isEdited,
      editedIds: editedIds,
      saveEdit: saveEdit,
      revert: revert,
      readMibFile: readMibFile,
      importInto: importInto,
      exportTo: exportTo,
      build: build,
      citraModDir: citraModDir,
      installState: installState,
      install: install,
      uninstall: uninstall,
      installedAnywhere: installedAnywhere,
      describe: describe
    };
  }]);
}();
