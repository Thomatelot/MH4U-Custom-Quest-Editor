/*
 * $maintenance - Settings > Maintenance
 *
 *  - Clean Citra: the game's quest files (quest1..quest5, otomo1) go back to the oldest backup, i.e. the
 *    state the editor found before its first change (a safety backup of the current files is made first),
 *    and the Base game mod files the editor installed in Citra are removed.
 *  - Complete cleaner (uninstall): everything the user made is first saved into one "kept files" folder
 *    (the library as .cmib and as .mib / .otb files, the current in-game quest files and their quests,
 *    the Backups, Library_Backups and Base_Game_Mod folders), then Citra is cleaned, the editor's own
 *    storage (library, settings) is cleared and its profile folder is deleted once the editor is closed.
 *    The program folder can then be deleted by hand.
 */
! function() {
  var mod = angular.module("editor.utils.maintenance", ["editor.utils.config", "editor.utils.citra", "editor.utils.library", "editor.utils.basegame"]),
    fs = require("fs"),
    path = require("path");

  var APP_NAME = "mh4u-quest-editor";

  function exists(p) { try { fs.statSync(p); return true; } catch (e) { return false; } }
  function isDir(p) { try { return fs.statSync(p).isDirectory(); } catch (e) { return false; } }
  function listDir(p) { try { return fs.readdirSync(p); } catch (e) { return []; } }
  function mkdirp(p) { if (isDir(p)) { return; } mkdirp(path.dirname(p)); fs.mkdirSync(p); }
  function pad2(n) { return (n < 10 ? "0" : "") + n; }
  function stamp(d) {
    d = d || new Date();
    return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate()) + "_" + pad2(d.getHours()) + "-" + pad2(d.getMinutes());
  }
  function safeName(n) { return String(n || "").replace(/[\\\/:*?"<>|\x00-\x1f]/g, "_").replace(/\s+/g, " ").trim().substring(0, 60) || "untitled"; }
  function copyDir(src, dst) {
    mkdirp(dst);
    listDir(src).forEach(function(f) {
      var a = path.join(src, f), b = path.join(dst, f);
      if (isDir(a)) { copyDir(a, b); } else { fs.writeFileSync(b, fs.readFileSync(a)); }
    });
  }
  function removeDir(p) {
    if (!exists(p)) { return; }
    if (isDir(p)) { listDir(p).forEach(function(f) { removeDir(path.join(p, f)); }); fs.rmdirSync(p); } else { fs.unlinkSync(p); }
  }
  // moves a folder (renamed when on the same drive, else copied then deleted)
  function moveDir(src, dst) {
    if (!isDir(src)) { return false; }
    mkdirp(path.dirname(dst));
    try { fs.renameSync(src, dst); return true; } catch (e) {}
    copyDir(src, dst);
    removeDir(src);
    return true;
  }
  function uniqueFile(dir, base, ext) {
    var p = path.join(dir, base + ext), i = 2;
    while (exists(p)) { p = path.join(dir, base + " (" + i + ")" + ext); i++; }
    return p;
  }

  mod.factory("$maintenance", ["$config", "$citra", "$library", "$basegame", function($config, $citra, $library, $basegame) {

    function oldestBackup() { var b = $citra.listBackups(); return b.length ? b[b.length - 1] : null; }

    function cleanInfo() {
      var st = $citra.state(), mods = false;
      try { mods = $basegame.installedAnywhere(); } catch (e) {}
      return { citraOk: !!st.ok, userPath: st.userPath, oldest: st.ok ? oldestBackup() : null, backups: $citra.listBackups().length, mods: mods,
        backupsRoot: $citra.backupsRoot() };
    }

    // Citra as it was before the editor: oldest backup put back, mod files removed
    function cleanCitra() {
      var st = $citra.reload(), out = { restored: null, safety: null, mods: null, tmp: 0 }, ob;
      if (st.ok) {
        ob = oldestBackup();
        if (ob) {
          out.safety = $citra.restore(ob.name, "before-clean");
          out.restored = ob.name;
        }
        // leftovers of an interrupted write
        listDir(st.userPath).forEach(function(f) {
          if (/\.tmp-mh4uqe$/.test(f)) { try { fs.unlinkSync(path.join(st.userPath, f)); out.tmp++; } catch (e) {} }
        });
      }
      try { out.mods = $basegame.uninstall(); } catch (e) { out.modsError = e.message; }
      return out;
    }

    function defaultKeepDir() {
      var home = process.env.USERPROFILE || process.env.HOME || "", desk = path.join(home, "Desktop");
      return isDir(desk) ? desk : path.dirname(process.execPath);
    }

    /* ---------------------------------------------------------------- complete cleaner */
    function saveLibrary(dest) {
      var list = $library.list(), pal = $library.list_otb(), dir = path.join(dest, "Library"), n = 0, m = 0;
      if (!list.length && !pal.length) { return { quests: 0, palicos: 0 }; }
      mkdirp(dir);
      if (list.length) {
        fs.writeFileSync(path.join(dir, "library.cmib"), $library.backup(), { encoding: "binary" });
        mkdirp(path.join(dir, "quests"));
        list.forEach(function(q) {
          var e = $library.get(q.uuid), t = q.json && q.json.text && q.json.text[0] ? q.json.text[0][0] : "";
          if (!e || !e.mib) { return; }
          fs.writeFileSync(uniqueFile(path.join(dir, "quests"), safeName(t) + " (" + (q.json.quest_id || "auto") + ")", ".mib"), e.mib, { encoding: "binary" });
          n++;
        });
      }
      if (pal.length) {
        mkdirp(path.join(dir, "palicos"));
        pal.forEach(function(p) {
          var e = $library.get(p.uuid);
          if (!e || !e.otb) { return; }
          fs.writeFileSync(uniqueFile(path.join(dir, "palicos"), safeName(p.json && p.json.name), ".otb"), e.otb, { encoding: "binary" });
          m++;
        });
      }
      return { quests: n, palicos: m };
    }
    function saveInGame(dest) {
      var st = $citra.reload(), dir = path.join(dest, "In-game quests (before cleaning)"), n = 0;
      if (!st.ok) { return { files: 0, quests: 0 }; }
      mkdirp(path.join(dir, "quests"));
      var files = $citra.GAME_FILES.filter(function(f) { return exists(path.join(st.userPath, f)); });
      files.forEach(function(f) { fs.writeFileSync(path.join(dir, f), fs.readFileSync(path.join(st.userPath, f))); });
      $citra.allSlots().forEach(function(sl) {
        if (sl.empty || !sl.mib) { return; }
        var t = sl.json && sl.json.text && sl.json.text[0] ? sl.json.text[0][0] : "";
        fs.writeFileSync(uniqueFile(path.join(dir, "quests"), sl.pack + "-" + pad2(sl.index + 1) + " " + sl.questId + " " + safeName(t), ".mib"), sl.mib, { encoding: "binary" });
        n++;
      });
      fs.writeFileSync(path.join(dir, "where.txt"), "These files come from:\r\n" + st.userPath + "\r\n");
      return { files: files.length, quests: n };
    }

    function profileDir() {
      var p = null, b;
      try { p = require("nw.gui").App.dataPath; } catch (e) {}
      while (p && /^(default|user data)$/i.test(path.basename(p))) { p = path.dirname(p); }
      b = p ? path.basename(p).toLowerCase() : "";
      return b === APP_NAME ? p : null;          // never anything else than the editor's own folder
    }

    // parent: folder that receives "MH4U Quest Editor - kept files <date>"
    function completeClean(parent) {
      var dest, r = { steps: [] }, root = path.dirname($citra.backupsRoot());
      if (!parent || !isDir(parent)) { throw new Error("folder not found: " + parent); }
      dest = path.join(parent, "MH4U Quest Editor - kept files " + stamp());
      if (exists(dest)) { dest += "-" + Date.now(); }
      mkdirp(dest);
      r.dest = dest;
      r.library = saveLibrary(dest);
      r.ingame = saveInGame(dest);
      r.clean = cleanCitra();
      r.moved = [];
      [[$citra.backupsRoot(), "Backups"], [path.join(root, "Library_Backups"), "Library_Backups"], [$basegame.workDir(), "Base_Game_Mod"]].forEach(function(x) {
        if (moveDir(x[0], path.join(dest, x[1]))) { r.moved.push(x[1]); }
      });
      fs.writeFileSync(path.join(dest, "README.txt"), [
        "MH4U Quest Editor - files kept by the complete cleaner (" + new Date().toString() + ")",
        "",
        "Library\\library.cmib            your quest library (with its collections): Import it in the editor to get it back.",
        "Library\\quests, Library\\palicos  the same quests / palicos as single .mib / .otb files.",
        "In-game quests (before cleaning)  the game's quest files (quest1..quest5, otomo1) as they were just before the",
        "                                  cleaning, and each quest they held as a .mib file.",
        "Backups                           every backup of the game's quest files made by the editor.",
        "Library_Backups                   the automatic snapshots of the library.",
        "Base_Game_Mod                     your edits of the game's own quests (edits\\*.mib) and the mod built from them.",
        "",
        "Citra: the quest files were put back as found by the editor before its first change" + (r.clean.restored ? " (backup " + r.clean.restored + ")" : " (no backup: left as they were)") + ",",
        "and the mod files installed by the editor were removed.",
        "",
        "The editor's settings and library were erased from this computer. The program folder can now be deleted."
      ].join("\r\n"));
      // the editor's own storage: library, collections, settings
      try { localStorage.clear(); localStorage.setItem("index", "[]"); localStorage.setItem("index_otb", "[]"); } catch (e) {}
      r.profile = profileDir();
      return r;
    }

    // closes the editor; its profile folder is deleted a few seconds later (Windows Script Host)
    function quitAndErase(openDir) {
      var gui = require("nw.gui"), prof = profileDir(), script, lines;
      try {
        script = path.join(require("os").tmpdir(), "mh4u-quest-editor-erase.js");
        lines = [
          "var fso = new ActiveXObject('Scripting.FileSystemObject'), sh = new ActiveXObject('WScript.Shell'), i;",
          "WScript.Sleep(2500);"
        ];
        if (prof) {
          lines.push("for (i = 0; i < 30; i++) { try { if (fso.FolderExists(" + JSON.stringify(prof) + ")) { fso.DeleteFolder(" + JSON.stringify(prof) + ", true); } break; } catch (e) { WScript.Sleep(1000); } }");
        }
        if (openDir) { lines.push("try { sh.Run('explorer.exe \"' + " + JSON.stringify(openDir) + " + '\"'); } catch (e) {}"); }
        lines.push("try { fso.DeleteFile(WScript.ScriptFullName); } catch (e) {}");
        fs.writeFileSync(script, lines.join("\r\n") + "\r\n");
        require("child_process").spawn("wscript.exe", ["//nologo", script], { detached: true, stdio: "ignore" }).unref();
      } catch (e) {}
      gui.App.quit();
    }

    return {
      cleanInfo: cleanInfo,
      cleanCitra: cleanCitra,
      defaultKeepDir: defaultKeepDir,
      completeClean: completeClean,
      quitAndErase: quitAndErase,
      profileDir: profileDir,
      // for the tests
      _moveDir: moveDir
    };
  }]);
}();
