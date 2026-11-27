/* Base game quests view: the game's own quests, edited as a Citra mod (romfs loc/data/quest00.arc, quest01.arc) */
! function() {
  var mod = angular.module("editor.views.basegame", ["ngRoute", "editor.utils.basegame", "editor.utils.citra", "editor.utils.library", "editor.utils.config"]),
    fs = require("fs"),
    path = require("path");

  mod.config(["$routeProvider", function($routeProvider) {
    $routeProvider.when("/base", {
      controller: "BaseGameController",
      templateUrl: "app/views/basegame/basegame.html"
    });
  }]);

  var GROUPS = [
    { key: "all" },
    { key: "village", test: function(id) { return id < 10000; } },
    { key: "hall", test: function(id) { return id >= 10000 && id < 20000; } },
    { key: "arena", test: function(id) { return id >= 20000 && id < 30000; } },
    { key: "other", test: function(id) { return id >= 30000; } }
  ];

  mod.controller("BaseGameController", ["$scope", "$timeout", "$location", "$basegame", "$citra", "$library", "$config", "$i18n", "$mib",
    function(s, $timeout, $location, $basegame, $citra, $library, $config, $i18n, $mib) {
    var us = $config.userSettings;
    s._ = $i18n.get;
    s.groups = GROUPS;
    s.f = { group: us.get("base_group") || "all", search: "", edited: false, limit: 120 };
    switch ($i18n.current_locale()) {
      case "fr": s.text_idx = 1; break;
      case "es": s.text_idx = 2; break;
      case "de": s.text_idx = 3; break;
      case "it": s.text_idx = 4; break;
      default: s.text_idx = 0;
    }

    function flash(kind, text) {
      s.flash = { kind: kind, text: text };
      $timeout(function() { if (s.flash && s.flash.text === text) { s.flash = null; } }, 10000);
    }
    s.refresh = function(reload) {
      var st;
      try { st = reload ? $basegame.reload() : $basegame.state(); } catch (e) { st = { info: { ok: false, error: e.message }, list: [], errors: [] }; }
      s.st = st;
      s.edited = {};
      try { $basegame.editedIds().forEach(function(id) { s.edited[id] = true; }); } catch (e) {}
      s.n_edited = Object.keys(s.edited).length;
      s.title = st.info.ok ? $basegame.titleId(st.info.romfs) : null;
      s.targets = st.info.ok ? $basegame.targets(st.info.romfs) : [];
      s.arcs = arcList(st);
      try { s.inst = st.info.ok ? $basegame.installState() : null; } catch (e) { s.inst = { error: e.message }; }
      s.work_dir = $basegame.workDir();
    };
    s.refresh(false);

    s.set_group = function(g) { s.f.group = g; s.f.limit = 120; us.set("base_group", g); };
    s.count = function(g) {
      var gr = GROUPS.filter(function(x) { return x.key === g; })[0];
      return (s.st.list || []).filter(function(q) { return !gr.test || gr.test(q.id); }).length;
    };
    s.title_of = function(q) {
      var j = s.edited[q.id] ? editedJson(q.id) : q.json;
      return j && j.text && j.text[s.text_idx] ? j.text[s.text_idx][0] : "";
    };
    s.sub_of = function(q) {
      var j = s.edited[q.id] ? editedJson(q.id) : q.json;
      return j && j.text && j.text[s.text_idx] ? j.text[s.text_idx][1] : "";
    };
    s.json_of = function(q) { return s.edited[q.id] ? editedJson(q.id) : q.json; };
    var ejCache = {};
    function editedJson(id) {
      if (!ejCache[id]) { ejCache[id] = $basegame.describe($basegame.current(id)); }
      return ejCache[id];
    }
    s.rows = function() {
      var gr = GROUPS.filter(function(x) { return x.key === s.f.group; })[0] || GROUPS[0], q = (s.f.search || "").toLowerCase();
      return (s.st.list || []).filter(function(x) {
        if (gr.test && !gr.test(x.id)) { return false; }
        if (s.f.edited && !s.edited[x.id]) { return false; }
        if (q && (x.id + " " + s.title_of(x) + " " + s.sub_of(x)).toLowerCase().indexOf(q) < 0) { return false; }
        return true;
      });
    };
    s.stars = function(q) { var j = s.json_of(q); return j ? j.quest_rank : ""; };

    /* ---------------------------------------------------------------- game files */
    $("#romfsDirDialog").change(function() {
      var p = $(this).val();
      if ("" !== p && null !== p) {
        $(this).val("");
        us.set("romfs_dir", p);
        s.refresh(true);
        s.$digest();
      }
    });
    s.choose_romfs = function() { $("#romfsDirDialog").trigger("click"); };

    /* ---------------------------------------------------------------- quest actions */
    s.edit = function(q) { $location.path("/editor/").search({ base: q.id }); };
    s.ask_revert = function(q) { s.confirm = { kind: "revert", q: q }; };
    s.revert = function(q) {
      $basegame.revert(q.id);
      delete ejCache[q.id];
      s.confirm = null;
      s.refresh(false);
      flash("green", s._("BASE_REVERTED") + " " + q.id);
    };
    s.to_library = function(q) {
      var mib = $citra.core.setMibQuestId($basegame.current(q.id), 0), r = $library.insert(mib);
      if (r === 1) { flash("green", s._("BASE_COPIED") + " (" + q.id + ")"); } else { flash("red", s._("INVALID_FILE")); }
    };

    $("#baseExportDialog").change(function() {
      var p = $(this).val();
      if ("" !== p && null !== p && s.io_quest) {
        $(this).val("");
        try { $basegame.exportTo(s.io_quest.id, p); flash("green", s._("BASE_EXPORTED") + " " + p); } catch (e) { flash("red", e.message); }
        s.$digest();
      }
    });
    s.export_file = function(q) {
      s.io_quest = q;
      s.export_name = "m" + ("0000" + q.id).slice(-5) + ".1BBFD18E";
      $timeout(function() { $("#baseExportDialog").trigger("click"); }, 0);
    };
    $("#baseImportDialog").change(function() {
      var p = $(this).val(), r;
      if ("" !== p && null !== p && s.io_quest) {
        $(this).val("");
        try {
          r = $basegame.importInto(s.io_quest.id, p);
          delete ejCache[s.io_quest.id];
          s.refresh(false);
          flash("green", (r.result === "original" ? s._("BASE_IMPORT_SAME") : s._("BASE_IMPORTED")) + " " + s.io_quest.id +
            (r.fromId !== s.io_quest.id ? " (" + s._("BASE_IMPORT_ID") + " " + r.fromId + " → " + s.io_quest.id + ")" : ""));
        } catch (e) { flash("red", e.message); }
        s.$digest();
      }
    });
    s.import_file = function(q) { s.io_quest = q; $timeout(function() { $("#baseImportDialog").trigger("click"); }, 0); };

    // a .mib / .1BBFD18E file edited where it is (for quests extracted with an ARC tool)
    $("#openMibDialog").change(function() {
      var p = $(this).val(), f;
      if ("" !== p && null !== p) {
        $(this).val("");
        try { f = $basegame.readMibFile(p); } catch (e) { flash("red", e.message); s.$digest(); return; }
        if (!f.plain) { flash("red", s._("BASE_FILE_ENCRYPTED")); s.$digest(); return; }
        s.$apply(function() { $location.path("/editor/").search({ file: p }); });
      }
    });
    s.open_file = function() { $("#openMibDialog").trigger("click"); };

    /* ---------------------------------------------------------------- the mod */
    s.install = function() {
      $citra.emulatorRunning(function(running) {
        s.$evalAsync(function() {
          var r;
          try { r = $basegame.install(); } catch (e) { flash("red", s._("BASE_INSTALL_FAILED") + " " + e.message); return; }
          s.refresh(false);
          if (!r.installed) { flash("green", s._("BASE_NOTHING_TO_INSTALL")); return; }
          s.result = { files: r.files, dir: r.dir, targets: r.targets, aside: r.aside, running: running };
        });
      });
    };
    s.ask_uninstall = function() { s.confirm = { kind: "uninstall" }; };
    s.uninstall = function() {
      var r;
      s.confirm = null;
      try { r = $basegame.uninstall(); } catch (e) { flash("red", e.message); return; }
      s.refresh(false);
      flash(r.kept.length ? "red" : "green", s._("BASE_REMOVED") + " " + r.removed.length + (r.kept.length ? " — " + s._("BASE_KEPT_CHANGED") + " " + r.kept.join(", ") : ""));
    };
    s.open_folder = function(p) { $citra.openFolder(p); };
    s.open_mod_folder = function() { s.open_folder(s.inst && s.inst.dir); };
    s.title_source = function() { return s.title ? s._("BASE_TID_" + s.title.source.toUpperCase()) : ""; };
    s.target_source = function() { return s.targets && s.targets.length ? s._("BASE_TID_" + s.targets[0].source.toUpperCase()) : ""; };
    // the archives read, with where they come from (computed by refresh)
    function arcList(st) {
      var src = (st && st.sources) || {};
      return $basegame.ARCS.filter(function(a) { return src[a]; }).map(function(a) {
        return { name: a, origin: src[a].origin, path: src[a].path, mod: src[a].origin === "mod" || /^quesx/.test(a) };
      });
    }
    s.arc_list = function() { return s.arcs || []; };
    s.has_mod_arcs = function() { return (s.arcs || []).some(function(a) { return a.mod; }); };

    s.$on("$destroy", function() {
      ["#romfsDirDialog", "#baseExportDialog", "#baseImportDialog", "#openMibDialog"].forEach(function(id) { $(id).remove(); });
    });
  }]);
}();
