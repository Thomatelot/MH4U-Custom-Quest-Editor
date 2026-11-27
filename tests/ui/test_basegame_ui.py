"""
Interface test of the Base game quests page, the editor's base / file modes, Settings > Previous versions and
Settings > Maintenance (Clean Citra, complete cleaner).

    python tests/ui/serve.py <folder with quest1..quest5 and otomo1> --romfs <romfs folder>   (first console)
    python tests/ui/test_basegame_ui.py [--chrome <path>]                                     (second console)

Everything happens in the in-memory file system of shim.js: Citra's folder is /appdata/Citra, the game's
romfs is found in Citra's dump folder, the editor is /editor/MH4U Quest Editor.exe (the version of
source/package.json, with a fake 1.0.0 kept in "Previous versions").
"""
import asyncio
import json
import os
import sys

from playwright.async_api import async_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
BASE = "http://localhost:8765/index.html"
CHROME = sys.argv[sys.argv.index("--chrome") + 1] if "--chrome" in sys.argv else None
EXE = "/editor/MH4U Quest Editor.exe"
MODS = "/appdata/Citra/load/mods/0004000000126100"
with open(os.path.join(HERE, "..", "..", "source", "package.json"), encoding="utf-8") as _f:
    CUR = json.load(_f)["version"]            # the version the page runs (the fake exe has the same)

SETUP = """
(function () {
  function get(url) {
    var x = new XMLHttpRequest(); x.open('GET', url, false); x.overrideMimeType('text/plain; charset=x-user-defined'); x.send();
    var s = x.responseText, u = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) u[i] = s.charCodeAt(i) & 0xff; return u;
  }
  window.__FS['%(exe)s'] = get('/update-test/%(cur)s/MH4U%%20Quest%%20Editor.exe');
  window.__FS['/editor/Previous versions/MH4U Quest Editor 1.0.0.exe'] = get('/update-test/1.0.0/MH4U%%20Quest%%20Editor.exe');
  window.__DIRS['/editor/Previous versions'] = true;
  window.__DIRS['/home/user/Desktop'] = true;
  window.process.execPath = '%(exe)s';
})();
""" % {"exe": EXE, "cur": CUR}


async def main():
    res = []
    async with async_playwright() as p:
        opts = {"args": ["--no-sandbox"]}
        if CHROME:
            opts["executable_path"] = CHROME
        browser = await p.chromium.launch(**opts)
        page = await browser.new_page(viewport={"width": 1320, "height": 900})
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        for f in ("pako.min.js", "shim.js"):
            with open(os.path.join(HERE, f), encoding="utf-8") as fh:
                await page.add_init_script(fh.read())
        await page.add_init_script(SETUP)

        async def ev(js):
            return await page.evaluate("() => { var inj = angular.element(document.body).injector(); " + js + " }")

        def ok(name, cond, info=""):
            res.append((name, bool(cond), info))

        await page.goto(BASE + "#/library")
        await page.wait_for_timeout(1500)
        await page.locator("a:has-text('Base game quests')").first.click()
        await page.wait_for_timeout(1500)
        txt = await page.locator("#basegame").inner_text()
        ok("base page: 500 quests found in Citra's dump folder", "500 quests" in txt, txt[:200])
        ok("mod made for the game of the save (Europe)", "Mod made for: Europe (0004000000126100)" in txt and "from the save found in Citra" in txt, txt[:600])
        ok("archives listed", "quest00.arc" in txt and "quest01.arc" in txt and "game files" in txt)
        ok("not installed", "not installed" in txt)
        rows = await page.locator("#basegame tbody tr").count()
        ok("list shows the first 120 rows", rows == 120, rows)
        await page.locator("#basegame .ui.button:has-text('Gathering Hall')").click()
        await page.locator("#basegame input[placeholder]").first.fill("10101")
        await page.wait_for_timeout(300)
        rows = await page.locator("#basegame tbody tr").count()
        ok("search in a group", rows == 1, rows)

        # edit a quest of the game
        await page.locator("#basegame tbody tr .button:has-text('Edit')").first.click()
        await page.wait_for_timeout(2500)
        gen = await page.locator("#general").inner_text()
        ok("editor: ID locked", "A quest of the game keeps its ID" in gen and "10101" in gen)
        ok("editor: back label", "Base game quests" in await page.locator(".top.fixed.menu").inner_text())
        await page.locator("#general input[ng-model='quest.fee']").fill("4321")
        await page.locator("div.ui.blue.button[ng-click='save()']").first.click()
        await page.wait_for_timeout(1500)
        ok("back on the base page after saving", "#/base" in page.url, page.url)
        ok("edit kept in Base_Game_Mod/edits", await page.evaluate("() => !!window.__FS['/editor/Base_Game_Mod/edits/m10101.mib']"))
        cur = await ev("var b = inj.get('$basegame'), m = inj.get('$mib'), j = m.parse(b.current(10101)); return [j.fee, j.quest_id];")
        ok("saved fee, ID unchanged", cur == [4321, 10101], cur)
        txt = await page.locator("#basegame").inner_text()
        ok("1 edit waiting", "1 edited quest(s) not installed yet" in txt)

        # install in Citra
        await page.locator("#basegame .button:has-text('Install in Citra')").click()
        await page.wait_for_timeout(800)
        txt = await page.locator("#basegame").inner_text()
        ok("installed message", "Installed in Citra" in txt and "romfs/loc/data/quest01.arc" in txt, txt[:600])
        ok("installed, up to date", "installed, up to date" in txt)
        inst = await page.evaluate("""() => {
          var f = window.__FS['%s/romfs/loc/data/quest01.arc'], a = window.MH4UArcCore.parse(window.Buffer(f)), e = a.entries.filter(function (x) { return x.name === 'loc\\\\quest\\\\m10101'; })[0];
          var m = angular.element(document.body).injector().get('$mib').parse(window.MH4UArcCore.data(e).toString('binary'));
          return [a.entries.length, m.fee, !!window.__FS['%s/mh4u_quest_editor_mod.json'], !window.__FS['%s/romfs/loc/data/quest00.arc']];
        }""" % (MODS, MODS, MODS))
        ok("mod archive holds the edit, manifest written, other archive untouched", inst == [301, 4321, True, True], inst)

        # restore the original: the installed mod is no longer up to date; installing again removes it
        await page.locator("#basegame input[type=checkbox]#editedonly").check()
        await page.locator("#basegame tbody tr .orange.icon.button").first.click()
        await page.locator("#basegame .warning.message .orange.button").click()
        await page.wait_for_timeout(500)
        txt = await page.locator("#basegame").inner_text()
        ok("original put back", "Original version put back: 10101" in txt and "not in Citra yet" in txt, txt[:500])
        await page.locator("#basegame .button:has-text('Install in Citra')").click()
        await page.wait_for_timeout(800)
        gone = await page.evaluate("() => !Object.keys(window.__FS).some(function (k) { return k.indexOf('/appdata/Citra/load') === 0; })")
        ok("nothing edited: mod files removed from Citra", gone)

        # a .1BBFD18E file edited where it is
        await ev("var b = inj.get('$basegame'); require('fs').writeFileSync('/home/user/m10102.1BBFD18E', b.original(10102), { encoding: 'binary' });")
        await page.goto(BASE + "#/editor/?file=%2Fhome%2Fuser%2Fm10102.1BBFD18E")
        await page.wait_for_timeout(2500)
        ok("file mode: editor opened", "The ID of the file is kept" in await page.locator("#general").inner_text())
        await page.locator("#general input[ng-model='quest.fee']").fill("777")
        await page.locator("div.ui.blue.button[ng-click='save()']").first.click()
        await page.wait_for_timeout(1200)
        fm = await ev("var m = inj.get('$mib'), fs = require('fs'); return [m.parse(fs.readFileSync('/home/user/m10102.1BBFD18E', 'binary')).fee, fs.existsSync('/home/user/m10102.1BBFD18E.orig')];")
        ok("file mode: saved in place, original kept as .orig", fm == [777, True], fm)

        # settings: romfs, previous versions
        await page.goto(BASE + "#/settings")
        await page.wait_for_timeout(1500)
        st = await page.locator("#romfs-setting").inner_text()
        ok("settings: romfs found automatically", await page.locator("#romfs-setting input[type=text]").input_value() != "" and "romfs" in st.lower())
        prev = await page.locator("#previous").inner_text()
        ok("previous version listed", "1.0.0" in prev and "Go back to" in prev, prev)
        await page.locator("#previous .button:has-text('Go back to 1.0.0')").first.click()
        await page.locator("#previous .warning.message .orange.button").click()
        await page.wait_for_timeout(500)
        prev = await page.locator("#previous").inner_text()
        sw = await page.evaluate("""() => [!!window.__FS['/editor/Previous versions/MH4U Quest Editor %s.exe'], !window.__FS['/editor/Previous versions/MH4U Quest Editor 1.0.0.exe'],
          angular.element(document.body).injector().get('$updater')._appInfo(window.Buffer(window.__FS['%s'])).version]""" % (CUR, EXE))
        ok("switched to 1.0.0, the running version kept", "Restart the editor to use version 1.0.0" in prev and sw == [True, True, "1.0.0"], [prev[-200:], sw])

        # maintenance: change the game, then Clean Citra
        await ev("var c = inj.get('$citra'), st = c.reload(); window.__orig = {}; "
                 "['quest1','quest2','quest3','quest4','quest5','otomo1'].forEach(function (f) { window.__orig[f] = require('fs').readFileSync(st.userPath + '/' + f).toString('binary'); }); "
                 "var mib = c.core.setMibQuestId(inj.get('$basegame').original(10101), 0), m = inj.get('$mib'), r = c.plan([{ mib: mib, json: m.parse(mib) }]); "
                 "c.apply(r, 'test'); window.__changed = r.some(function (x) { return x.ok; }); return true;")
        await page.goto(BASE + "#/library")
        await page.wait_for_timeout(800)
        await page.goto(BASE + "#/settings")
        await page.wait_for_timeout(1500)
        mt = await page.locator("#maintenance").inner_text()
        ok("oldest backup shown", "Oldest backup:" in mt, mt[:400])
        await page.locator("#maintenance .button:has-text('Clean Citra...')").click()
        await page.locator("#maintenance .warning.message .orange.button").click()
        await page.wait_for_timeout(1000)
        mt = await page.locator("#maintenance").inner_text()
        same = await ev("var st = inj.get('$citra').state(); return Object.keys(window.__orig).every(function (f) { return require('fs').readFileSync(st.userPath + '/' + f).toString('binary') === window.__orig[f]; }) && window.__changed;")
        ok("Clean Citra: files as found before the editor", "Citra cleaned" in mt and same, mt[-300:])

        # complete cleaner
        await ev("var l = inj.get('$library'), b = inj.get('$basegame'); l.insert(inj.get('$citra').core.setMibQuestId(b.original(10101), 0)); return true;")
        await page.locator("#maintenance .button:has-text('Complete cleaner (uninstall)...')").click()
        ok("keep folder = Desktop", await page.locator("#maintenance .warning.message input[type=text]").input_value() == "/home/user/Desktop")
        await page.locator("#maintenance .button:has-text('Save my files and clean everything')").click()
        await page.wait_for_timeout(1500)
        ov = await page.locator(".xt-ov").inner_text()
        ok("cleaner done", "Everything is cleaned" in ov and "/home/user/Desktop/MH4U Quest Editor - kept files" in ov, ov[:500])
        kept = await page.evaluate("""() => { var k = Object.keys(window.__FS), d = k.filter(function (x) { return x.indexOf('/home/user/Desktop/MH4U Quest Editor - kept files') === 0; });
          function has(s) { return d.some(function (x) { return x.indexOf(s) >= 0; }); }
          return [has('/Library/library.cmib'), has('/In-game quests (before cleaning)/quest1'), has('/Backups/'), has('/README.txt'),
                  !k.some(function (x) { return x.indexOf('/editor/Backups/') === 0; }), localStorage.getItem('index')]; }""")
        ok("library, in-game files and backups kept; storage cleared", kept == [True, True, True, True, True, "[]"], kept)
        await page.locator(".xt-ov .button:has-text('Close the editor')").click()
        await page.wait_for_timeout(300)
        q = await page.evaluate("() => [window.__quit === true, JSON.stringify(window.__spawned || []), (window.__FS['/tmp/mh4u-quest-editor-erase.js'] ? window.Buffer(window.__FS['/tmp/mh4u-quest-editor-erase.js']).toString('binary') : '')]")
        ok("editor closes, profile folder erased after", q[0] and "wscript" in q[1] and "/localappdata/mh4u-quest-editor" in q[2], q[2][:300])

        ok("no page error", not errors, errors[:3])
        await browser.close()
    bad = [r for r in res if not r[1]]
    for r in res:
        print(("OK  " if r[1] else "FAIL"), r[0], "" if r[1] else r[2])
    print("%d/%d checks passed" % (len(res) - len(bad), len(res)))
    sys.exit(1 if bad else 0)


asyncio.run(main())
