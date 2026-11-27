"""
Interface test with the North American game (USA): its save (extra data 00001263) and its romfs dump
(title 0004000000126300). The game data of both versions is the same (see docs/RESEARCH.md); this test
checks that the editor finds the US files, writes quests into the US save and installs the Base game
quests mod for the US title (or for both games).

    python tests/ui/serve.py <folder with quest1..quest5 and otomo1> 8766 --romfs <romfs folder> --region us
    python tests/ui/test_us_ui.py [--chrome <path>]
"""
import asyncio
import os
import sys

from playwright.async_api import async_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
BASE = "http://localhost:8766/index.html"
CHROME = sys.argv[sys.argv.index("--chrome") + 1] if "--chrome" in sys.argv else None
US_MODS = "/appdata/Citra/load/mods/0004000000126300"
EU_MODS = "/appdata/Citra/load/mods/0004000000126100"


async def main():
    res = []
    async with async_playwright() as p:
        opts = {"args": ["--no-sandbox"]}
        if CHROME:
            opts["executable_path"] = CHROME
        browser = await p.chromium.launch(**opts)
        page = await browser.new_page(viewport={"width": 1320, "height": 900})
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)[:300]))
        for f in ("pako.min.js", "shim.js"):
            with open(os.path.join(HERE, f), encoding="utf-8") as fh:
                await page.add_init_script(fh.read())

        async def ev(js):
            return await page.evaluate("() => { var inj = angular.element(document.body).injector(); " + js + " }")

        def ok(name, cond, info=""):
            res.append((name, bool(cond), info))

        await page.goto(BASE + "#/library")
        await page.wait_for_timeout(2000)
        lib = await page.locator(".citra-status").first.inner_text() if await page.locator(".citra-status").count() else ""
        ok("library: the US save is found", "Monster Hunter 4 Ultimate (USA)" in lib, lib[:400])
        st = await ev("var s = inj.get('$citra').state(); return [s.ok, s.game.extdataId, s.userPath.indexOf('/00001263/user') > 0, inj.get('$citra').allSlots().length];")
        ok("Citra state: extra data 00001263", st[0] and st[1] == "00001263" and st[2], st)

        # a quest of the library written into the US save, then read back
        r = await ev("var c = inj.get('$citra'), m = inj.get('$mib'), b = inj.get('$basegame'); b.reload();"
                     "var mib = c.core.setMibQuestId(b.original(10101), 0), j = m.parse(mib); j.text[0][0] = 'US test quest'; mib = m['export'](j);"
                     "var plan = c.plan([{ mib: mib, json: m.parse(mib) }]); c.apply(plan, 'test');"
                     "c.reload(); return [plan.filter(function (x) { return x.ok; }).length, c.allSlots().filter(function (q) { return q.json && q.json.text[0][0] === 'US test quest'; }).length];")
        ok("quest written into the US save and read back", r == [1, 1], r)
        await page.goto(BASE + "#/game")
        await page.wait_for_timeout(1500)
        ok("in-game quests page lists it", "US test quest" in await page.locator("body").inner_text())

        # base game quests: the mod is made for the US title
        await page.goto(BASE + "#/base")
        await page.wait_for_timeout(2500)
        txt = await page.locator("#basegame").inner_text()
        ok("base page: US romfs dump found", "500 quests" in txt and "0004000000126300" in txt, txt[:300])
        ok("mod made for USA (from the save)", "Mod made for: USA (0004000000126300)" in txt and "from the save found in Citra" in txt, txt[:500])
        await ev("var b = inj.get('$basegame'), m = inj.get('$mib'), j = m.parse(b.original(10101)); j.fee = 2468; b.saveEdit(10101, m['export'](j)); return true;")
        await page.goto(BASE + "#/library")
        await page.wait_for_timeout(500)
        await page.goto(BASE + "#/base")
        await page.wait_for_timeout(2000)
        await page.locator("#basegame .button:has-text('Install in Citra')").click()
        await page.wait_for_timeout(1000)
        txt = await page.locator("#basegame").inner_text()
        files = await page.evaluate("() => [!!window.__FS['%s/romfs/loc/data/quest01.arc'], !!window.__FS['%s/mh4u_quest_editor_mod.json'], !Object.keys(window.__FS).some(function (k) { return k.indexOf('%s') === 0; })]" % (US_MODS, US_MODS, EU_MODS))
        ok("installed in load/mods/0004000000126300 only", files == [True, True, True] and "installed, up to date" in txt, [files, txt[:400]])

        # Settings: both games
        await page.goto(BASE + "#/settings")
        await page.wait_for_timeout(1500)
        await page.select_option("select[ng-model='base_tid']", "both")
        await page.wait_for_timeout(300)
        await page.goto(BASE + "#/base")
        await page.wait_for_timeout(2000)
        txt = await page.locator("#basegame").inner_text()
        ok("both games chosen", "Mod made for: Europe (0004000000126100), USA (0004000000126300)" in txt and "same mod works for both" in txt, txt[:600])
        await page.locator("#basegame .button:has-text('Install in Citra')").click()
        await page.wait_for_timeout(1000)
        both = await page.evaluate("() => [!!window.__FS['%s/romfs/loc/data/quest01.arc'], !!window.__FS['%s/romfs/loc/data/quest01.arc']]" % (US_MODS, EU_MODS))
        txt = await page.locator("#basegame").inner_text()
        ok("installed for both games", both == [True, True] and "Europe: " + EU_MODS in txt and "USA: " + US_MODS in txt, [both, txt[txt.find("Installed in Citra"):][:500]])
        await page.locator("#basegame .button:has-text('Remove from Citra')").click()
        await page.locator("#basegame .warning.message .red.button").click()
        await page.wait_for_timeout(600)
        gone = await page.evaluate("() => !Object.keys(window.__FS).some(function (k) { return k.indexOf('/appdata/Citra/load') === 0; })")
        ok("removed from both games", gone)

        ok("no page error", not errors, errors[:3])
        await browser.close()
    bad = [r for r in res if not r[1]]
    for r in res:
        print(("OK  " if r[1] else "FAIL"), r[0], "" if r[1] else str(r[2])[:400])
    print("%d/%d checks passed" % (len(res) - len(bad), len(res)))
    sys.exit(1 if bad else 0)


asyncio.run(main())
