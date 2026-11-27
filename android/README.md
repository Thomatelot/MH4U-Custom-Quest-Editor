# MH4U Quest Notebook (Android)

A companion app for the MH4U Custom Quest Editor: **create custom quests on your phone**, then bring them
into the editor on the PC, which sends them to the game.

**Install:** copy [`MH4U-Quest-Notebook.apk`](MH4U-Quest-Notebook.apk) to the phone and open it
(Android 5.0 or newer; Android asks once to allow installing apps from Files, Drive or your browser).
No permission is needed and the app never goes online.

## What it does

It is the editor's own quest pages, so everything works as on the PC: the library and its collections,
every tab of the editor (monsters, Supply Box, rewards, texts...), the auto-fill buttons, the quest check
and the guide. What needs Citra or the PC is left out: sending to the game, *In-game quests*, *Base game
quests*, palicos, settings and updates. The quests are kept in the app's own storage.

* **Export for the PC (.cmib):** all the quests in one file, saved where you choose (Google Drive,
  Downloads for a USB cable...). A collection or a single quest (`.mib`, plain or encrypted) can be
  exported too.
* **Import:** `.mib` and `.cmib` files, for example a library or a collection exported by the PC editor.
* **On the PC:** library > **Import** > the `.cmib` file. Its quests are added to the library (with their
  collections); nothing is replaced. Leave the quest IDs at **0 (Auto)**: the PC editor picks a free ID of
  your game when you send the quest.

## How it is made

* `web/shim.js` stands in for NW.js (node's `fs`, `Buffer`, `crypto`, `zlib`): the editor's code from
  `../source` runs unchanged in the phone's WebView. The library is in `localStorage`, as on the PC.
  Its Blowfish, SHA-1 and zlib give exactly the bytes of the PC editor (`tests/test_notebook_shim.js`).
* `web/bridge.js` turns the editor's open / save dialogs into Android's file pickers (`MainActivity.java`
  answers through `window.MH4UBridgeResult`), shows the guide over the editor, and handles the back
  button. `web/mobile.css` fits the pages to a phone (the library as cards, menus that scroll sideways).
* `src/.../MainActivity.java` is the whole Android part: a WebView on `assets/www/index.html` and the
  file pickers (`ACTION_OPEN_DOCUMENT`, `ACTION_CREATE_DOCUMENT`, `ACTION_OPEN_DOCUMENT_TREE`).
* The pages that need Citra are hidden with the `desktop-only` / `mobile-only` classes of
  `source/css/citra.css` and a route guard in `source/app/app.js` (`window.MH4U_MOBILE`).

## Build

No Android Studio. On Debian / Ubuntu (or WSL):

    sudo apt install aapt apksigner zipalign dalvik-exchange android-sdk-platform-23 default-jdk python3-pil
    python3 tools/build_apk.py --keystore <your key .jks / .p12> --storepass <its password>

It copies `source/` into the app (with every template put in Angular's cache, so nothing is loaded with
XMLHttpRequest), builds the resources (`aapt2`, target SDK 34, minimum 21), compiles `MainActivity.java`
against Android 6's `android.jar`, makes `classes.dex` (`dx`), aligns and signs (v1, v2, v3) the APK as
`android/MH4U-Quest-Notebook.apk`. The version is the editor's (`source/package.json`).

**The signing key:** Android installs an update only if it is signed with the same key as the installed
app. Keep the key and its password **outside the repository** (`.gitignore` refuses `*.jks`, `*.p12`).
`--new-key <path> --storepass <password>` creates one.

`python3 tools/build_apk.py --web-only build/notebook-web` builds only the pages;
`python3 tests/ui/test_mobile_ui.py build/notebook-web/www` tests them in Chrome at a phone's size.

## Tested, not tested

The pages were tested in Chrome at a phone's size, loaded from `file://` as the app does, with a fake
Android side; the files the phone makes were checked byte for byte against the PC editor's; the APK was
checked (signatures, manifest, code). **It was not yet tried on a real phone**: please report how it
behaves (installation, file pickers, back button, storage after closing the app).
