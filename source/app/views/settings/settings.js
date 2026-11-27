! function() {
  var gui = require("nw.gui"),
    mod = angular.module("editor.views.settings", ["ngRoute", "editor.utils.config", "editor.utils.eastereggs", "editor.utils.citra", "editor.utils.updater", "editor.utils.basegame", "editor.utils.maintenance"]);
  mod.config(["$routeProvider", function($routeProvider) {
    $routeProvider.when("/settings", {
      controller: "SettingsController",
      templateUrl: "app/views/settings/settings.html"
    });
  }]);
  mod.controller("SettingsController", ["$scope", "$location", "$config", "$i18n", "$eastereggs", "$citra", "$updater", "$basegame", "$maintenance", "$timeout", function(s, $location, $config, $i18n, $eastereggs, $citra, $updater, $basegame, $maintenance, $timeout) {
    var us = $config.userSettings;
    s._ = $i18n.get;
    s.config = $config;
    s.gui = gui;
    s.eastereggs = $eastereggs;
    s.settings = {
      citra_auto_backup: us.get("citra_auto_backup") !== false
    };
    s.custom_dir = us.get("citra_user_dir");
    s.refresh = function() {
      var st = $citra.reload();
      s.st = st;
      s.games = st.detection && st.detection.games ? st.detection.games : [];
      s.extdata_id = st.game ? st.game.extdataId : null;
      s.backups_root = $citra.backupsRoot();
    };
    s.refresh();
    $("#citraDirDialog").change(function() {
      var p = $(this).val();
      if ("" !== p && null !== p) {
        $(this).val("");
        us.set("citra_user_dir", p);
        s.custom_dir = p;
        s.refresh();
        s.$digest();
      }
    });
    s.browse = function() { $("#citraDirDialog").trigger("click"); };
    s.auto_detect = function() {
      localStorage.removeItem("citra_user_dir");
      s.custom_dir = null;
      s.refresh();
    };
    s.select_game = function(id) {
      us.set("citra_extdata_id", id);
      s.refresh();
    };
    s.open_folder = function(p) { $citra.openFolder(p); };

    /* the game's files (romfs), for the Base game quests page */
    s.refresh_romfs = function() {
      s.romfs = $basegame.romfsInfo();
      s.romfs_dir = us.get("romfs_dir");
      s.base_tid = us.get("base_title_id") || "";
      s.tid = $basegame.titleId(s.romfs.ok ? s.romfs.romfs : null);
      s.auto_targets = $basegame.targets(s.romfs.ok ? s.romfs.romfs : null, true).map(function(t) { return t.id + " \u2014 " + t.region; }).join(", ");
      s.tids = $basegame.TITLES;
      $basegame.reload();
    };
    s.refresh_romfs();
    $("#romfsDialog").change(function() {
      var p = $(this).val();
      if ("" !== p && null !== p) { $(this).val(""); us.set("romfs_dir", p); s.refresh_romfs(); s.$digest(); }
    });
    s.browse_romfs = function() { $("#romfsDialog").trigger("click"); };
    s.auto_romfs = function() { localStorage.removeItem("romfs_dir"); s.refresh_romfs(); };
    s.set_tid = function(t) { if (t) { us.set("base_title_id", t); } else { localStorage.removeItem("base_title_id"); } s.refresh_romfs(); };

    /* ---------------------------------------------------------------- updates (GitHub) */
    s.upd = { state: "idle" };          // idle, checking, latest, available, downloading, installed, error
    s.repo_page = $updater.REPO_PAGE;
    s.can_self_update = $updater.canSelfUpdate();
    s.open_repo = function() { gui.Shell.openExternal($updater.REPO_PAGE); };
    s.check_updates = function() {
      s.upd = { state: "checking" };
      $updater.check(function(err, r) {
        s.$evalAsync(function() {
          if (err) { s.upd = { state: "error", error: err.message }; return; }
          s.upd = { state: r.newer ? "available" : "latest", info: r };
        });
      });
    };
    s.install_update = function() {
      var info = s.upd.info;
      s.upd = { state: "downloading", info: info, done: 0, total: 0 };
      $updater.install(info.latest, function(n, total) {
        s.$evalAsync(function() { s.upd.done = n; s.upd.total = total; });
      }, function(err, r) {
        s.$evalAsync(function() {
          if (err) { s.upd = { state: "error", error: err.message, info: info }; return; }
          s.upd = { state: "installed", info: info, version: r.version };
          s.refresh_prev();
        });
      });
    };
    s.restart = function() { $updater.restart(); };

    /* previous versions of the editor (kept by the updates) */
    s.prev = { list: [], state: "idle" };
    s.refresh_prev = function() { try { s.prev.list = $updater.previousVersions(); } catch (e) { s.prev.list = []; } };
    s.refresh_prev();
    s.ask_switch = function(p) { s.prev.ask = p; s.prev.state = "idle"; s.prev.error = null; };
    s.switch_version = function(p) {
      s.prev.ask = null;
      try {
        var r = $updater.switchTo(p.file);
        s.prev.state = "done"; s.prev.version = r.version;
      } catch (e) { s.prev.state = "error"; s.prev.error = e.message; }
      s.refresh_prev();
    };
    s.fmt_date = function(d) { try { return d.toLocaleDateString(); } catch (e) { return ""; } };

    /* ---------------------------------------------------------------- maintenance */
    s.mt = { step: null };
    s.refresh_clean = function() { try { s.clean_info = $maintenance.cleanInfo(); } catch (e) { s.clean_info = { error: e.message }; } };
    s.refresh_clean();
    s.mt_ask = function(kind) {
      s.mt = { step: "ask", kind: kind, keep_dir: s.mt.keep_dir || $maintenance.defaultKeepDir() };
    };
    s.mt_cancel = function() { s.mt = { step: null, keep_dir: s.mt.keep_dir }; };
    s.mt_run_clean = function() {
      $citra.emulatorRunning(function(running) {
        s.$evalAsync(function() {
          if (running.length) { s.mt = { step: "error", kind: "clean", error: s._("CITRA_RUNNING") + " (" + running.join(", ") + ")" }; return; }
          try { s.mt = { step: "done", kind: "clean", r: $maintenance.cleanCitra() }; } catch (e) { s.mt = { step: "error", kind: "clean", error: e.message }; }
          s.refresh_clean();
          s.refresh();
        });
      });
    };
    $("#keepDirDialog").change(function() {
      var p = $(this).val();
      if ("" !== p && null !== p) { $(this).val(""); s.mt.keep_dir = p; s.$digest(); }
    });
    s.mt_browse = function() { $("#keepDirDialog").trigger("click"); };
    s.mt_run_uninstall = function() {
      var dir = s.mt.keep_dir;
      $citra.emulatorRunning(function(running) {
        s.$evalAsync(function() {
          if (running.length) { s.mt = { step: "error", kind: "uninstall", error: s._("CITRA_RUNNING") + " (" + running.join(", ") + ")", keep_dir: dir }; return; }
          try { s.mt = { step: "done", kind: "uninstall", r: $maintenance.completeClean(dir) }; } catch (e) { s.mt = { step: "error", kind: "uninstall", error: e.message, keep_dir: dir }; }
        });
      });
    };
    s.mt_quit = function() { $maintenance.quitAndErase(s.mt.r && s.mt.r.dest); };
    s.mb = function(n) { return (n / 1048576).toFixed(1); };
    s.gotoLibrary = function() {
      us.set("citra_auto_backup", !!s.settings.citra_auto_backup);
      $location.path("/library");
    };
    s.$on("$destroy", function() { $("#citraDirDialog").remove(); $("#romfsDialog").remove(); $("#keepDirDialog").remove(); });
  }]);
}();
