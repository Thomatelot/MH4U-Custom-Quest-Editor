"""
Interface test of the Android app's pages (built by tools/build_apk.py --web-only), in Chrome at the size
of a phone, loaded from file:// as the app's WebView does. Android itself (MainActivity.java) is played
by a small fake window.MH4UAndroid: its file pickers return the files given by the test.

    python3 tools/build_apk.py --web-only build/notebook-web
    python3 tests/ui/test_mobile_ui.py build/notebook-web/www [--chrome <path>]
"""
import asyncio
import base64
import json
import os
import subprocess
import sys

from playwright.async_api import async_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, "..", ".."))
WWW = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 and not sys.argv[1].startswith("--") else os.path.join(ROOT, "build", "notebook-web", "www")
CHROME = sys.argv[sys.argv.index("--chrome") + 1] if "--chrome" in sys.argv else None
URL = "file://" + WWW + "/index.html"

FAKE_ANDROID = """
window.__saved = []; window.__toOpen = [];
window.MH4UAndroid = {
  openFiles: function (id, multiple, accept) { var f = window.__toOpen; window.__toOpen = []; setTimeout(function () { window.MH4UBridgeResult(id, JSON.stringify({ files: f })); }, 20); },
  saveFile: function (id, name, data) { window.__saved.push({ name: name, data: data }); setTimeout(function () { window.MH4UBridgeResult(id, JSON.stringify({ ok: true, name: name })); }, 20); },
  saveFiles: function (id, json) { var l = JSON.parse(json); l.forEach(function (f) { window.__saved.push(f); }); setTimeout(function () { window.MH4UBridgeResult(id, JSON.stringify({ ok: true, count: l.length })); }, 20); },
  openUrl: function (u) { window.__url = u; },
  platform: function () { return 'test'; }
};
"""

# decrypts an exported .mib with the PC editor's own code and node's Blowfish
NODE_CHECK = r"""
var load = require(process.argv[1] + '/tests/load_angular_module.js'), fs = require('fs');
var mib = load(process.argv[1] + '/source/app/utils/mib.js').$mib();
var data = fs.readFileSync(process.argv[2], 'binary'), plain = mib.decrypt(data);
console.log(JSON.stringify(plain ? mib.parse(plain).text[0][0] : null));
"""


async def main():
    res = []
    async with async_playwright() as p:
        opts = {"args": ["--no-sandbox", "--allow-file-access-from-files"]}
        if CHROME:
            opts["executable_path"] = CHROME
        browser = await p.chromium.launch(**opts)
        ctx = await browser.new_context(viewport={"width": 412, "height": 900}, device_scale_factor=2, is_mobile=True, has_touch=True)
        page = await ctx.new_page()
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)[:300]))
        await page.add_init_script(FAKE_ANDROID)

        async def ev(js):
            return await page.evaluate("() => { var inj = angular.element(document.body).injector(); " + js + " }")

        def ok(name, cond, info=""):
            res.append((name, bool(cond), info))

        await page.goto(URL + "#/library")
        await page.wait_for_timeout(2000)
        body = await page.locator("body").inner_text()
        ok("empty library: Android title, no Citra buttons", "MH4U Quest Notebook" in body and "In-game quests" not in body and "Base game quests" not in body, body[:300])
        ok("no horizontal scroll on the library", await page.evaluate("() => document.documentElement.scrollWidth <= window.innerWidth + 1"))

        # a new quest
        await page.locator("a:has-text('New Quest')").first.click()
        await page.wait_for_timeout(2500)
        ok("editor opened", "#/editor" in page.url)
        ok("ID picker hidden (Auto only)", not await page.locator("#general .button:has-text('Choose')").is_visible())
        await page.locator("#general input[ng-model='quest.fee']").fill("1500")
        await page.locator("a.item[data-tab='text']").first.click()
        await page.wait_for_timeout(400)
        await page.locator("input[ng-model='quest.text[text_lang][0]']").first.fill("Phone quest")
        await page.locator("div.ui.blue.button[ng-click='save()']").first.click()
        await page.wait_for_timeout(1500)
        body = await page.locator("body").inner_text()
        ok("back in the library with the quest", "#/library" in page.url and "Phone quest" in body, page.url)
        ok("library kept in localStorage", await page.evaluate("() => JSON.parse(localStorage.getItem('index')).length") == 1)
        ok("Citra panel hidden, export for the PC shown", "Export for the PC" in body and "Send selected" not in body and "Citra was not found" not in body, body[:500])

        # export for the PC (.cmib) through Android's save picker
        await page.locator("#mobilepanel .button:has-text('Export for the PC')").click()
        await page.wait_for_timeout(500)
        saved = await page.evaluate("() => window.__saved.map(function (f) { return [f.name, atob(f.data).substring(0, 4)]; })")
        ok("library saved as MH4U_phone_quests.cmib", saved == [["MH4U_phone_quests.cmib", "cmib"]], saved)
        toast = await page.locator(".mh4u-toast").first.inner_text() if await page.locator(".mh4u-toast").count() else ""
        ok("message after saving", "Saved: MH4U_phone_quests.cmib" in toast, toast)

        # import it back (Android's open picker)
        cmib = await page.evaluate("() => window.__saved[0].data")
        await page.evaluate("(d) => { window.__toOpen = [{ name: 'MH4U_phone_quests.cmib', data: d }]; }", cmib)
        await page.locator("#mobilepanel .button:has-text('Import')").click()
        await page.wait_for_timeout(800)
        n = await page.evaluate("() => JSON.parse(localStorage.getItem('index')).length")
        ok("a .cmib imported: its quests are added", n == 2, n)

        # one quest exported, encrypted for the US / EU games
        await page.evaluate("() => { window.__saved = []; }")
        await page.locator("tbody tr .teal.button").first.click()
        await page.wait_for_timeout(800)
        await page.locator("#exportmodal .dropdown").first.click()
        await page.locator("#exportmodal .item:has-text('US')").first.click()
        await page.locator("#exportmodal .blue.button").click()
        await page.wait_for_timeout(600)
        saved = await page.evaluate("() => window.__saved.map(function (f) { return [f.name, f.data]; })")
        ok("one quest exported as .mib", len(saved) == 1 and saved[0][0].endswith(".mib"), [s[0] for s in saved])
        if saved:
            fn = "/tmp/mh4u_mobile_export.mib"
            with open(fn, "wb") as fh:
                fh.write(base64.b64decode(saved[0][1]))
            out = subprocess.run(["node", "--openssl-legacy-provider", "-e", NODE_CHECK, ROOT, fn], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, universal_newlines=True).stdout.strip()
            ok("the PC editor (node's Blowfish) decrypts the phone's .mib", '"Phone quest"' in out, out[-300:])
            back = await ev("var m = inj.get('$mib'), d = m.decrypt(atob(window.__saved[0].data)); return d ? m.parse(d).text[0][0] : null;")
            ok("the phone decrypts it too", back == "Phone quest", back)

        # pages of the PC only are not reachable
        await page.goto(URL + "#/game")
        await page.wait_for_timeout(800)
        ok("In-game quests page not offered", "#/library" in page.url, page.url)
        await page.goto(URL + "#/settings")
        await page.wait_for_timeout(800)
        ok("Settings not offered", "#/library" in page.url, page.url)

        # the guide opens over the editor; Android's back button closes it
        await page.goto(URL + "#/library")
        await page.wait_for_timeout(800)
        await page.evaluate("() => window.MH4UOpenGuide('ids')")
        await page.wait_for_timeout(1500)
        ok("guide over the page", await page.locator(".mh4u-guide-overlay iframe").count() == 1)
        closed = await page.evaluate("() => window.MH4UBack()")
        ok("back button closes it", closed and await page.locator(".mh4u-guide-overlay").count() == 0)

        # the editor's tabs fit a phone
        await page.goto(URL + "#/editor/")
        await page.wait_for_timeout(2000)
        ok("editor: no horizontal scroll of the page", await page.evaluate("() => document.documentElement.scrollWidth <= window.innerWidth + 1"),
           await page.evaluate("() => [document.documentElement.scrollWidth, window.innerWidth]"))
        await page.screenshot(path="/tmp/mobile_editor.png")
        ok("no page error", not errors, errors[:3])
        await browser.close()
    bad = [r for r in res if not r[1]]
    for r in res:
        print(("OK  " if r[1] else "FAIL"), r[0], "" if r[1] else str(r[2])[:400])
    print("%d/%d checks passed" % (len(res) - len(bad), len(res)))
    sys.exit(1 if bad else 0)


asyncio.run(main())
