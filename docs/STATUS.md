# Status and known issues (version 1.2.0)

Development is **paused** after 1.2.0. This page says where things stand: what is confirmed, what still
needs a test in the game or on a device, the known issues, and how to pick the work up again.
Reports are welcome as GitHub *Issues* (see the README, *Share your experience*).

## Confirmed

* Custom quests written into the event slots of the save and **played in Citra** (European game).
* Reading and writing the game's quest files (`quest1`..`quest5`, `otomo1`): byte for byte (tests on a
  real save).
* Base game quests: the 500 quests of the romfs read and written back unchanged, archives rebuilt byte
  for byte (tests).
* The North American game has the same quest archives, the same romfs (apart from the system keyboard)
  and the same tables in its program as the European one (compared file by file).
* The phone app's encrypted `.mib` and `.cmib` files are byte for byte those of the PC editor (tests).

## To be tried (nobody has reported it yet)

| What | How to try it | If it fails |
|---|---|---|
| **Base game mod in Citra** | *Base game quests* > edit one Gathering Hall quest (change its fee) > *Install in Citra* > start the game, look at the quest. | Note the title ID shown and the files in `load/mods/<title id>`. |
| **Mods' `quesx` archives** with the real mod | Install the mod in Citra (or put its `quesx00.arc` / `quesx01.arc` in the romfs folder), open *Base game quests*: the archives line lists them, the mod's quests have a purple *mod* label. Edit one, *Install in Citra*, play it. | Say which mod, where its files are, and what the archives line shows. |
| **North American game** in the game itself | Same as the European one: send a custom quest, play it; install a base game edit. | |
| **Phone app** on a real phone | Install `android/MH4U-Quest-Notebook.apk`, create a quest, *Export for the PC*, *Import* it on the PC, send it to the game. Close and reopen the app: the quests must still be there. | Android version, phone, the step that failed. |
| **Update from 1.1.1 / 1.2.0** | *Settings > Check for updates* once a newer version is on GitHub: download, *Restart now*, then *Previous versions* lists the old one. | The message shown (it says what each download way answered). |
| **Complete cleaner** on Windows | It deletes the editor's storage folder after the editor closes. | Whether `%LOCALAPPDATA%\mh4u-quest-editor` is still there. |
| Real 3DS (Checkpoint, Luma3DS), Lime3DS / Azahar, online play | See the README. | |

## Known issues and limits

* **ID 60117** refused one quest (*"You cannot accept this Quest data"*) that ID 60024 accepted; the
  cause is not known. Workaround: another ID (picker, *Custom* view).
* **Monster stats:** the order of the 5 tolerance columns and the meaning of *Stamina* / *Status* in the
  game's table are not confirmed; values above 140 are not documented.
* **Experimental:** challenge IDs 61251-61280, palico slots after the first.
* **Versions 1.0.0 and 1.1.0** cannot download updates (their 2015 runtime refuses GitHub's
  certificates): replace the exe by hand once. 1.1.1 and later use Windows' `curl.exe` / PowerShell.
* **Base game quests:** a quest keeps its place in the game's lists; whether the game accepts every
  change (rank, quest type, map) of a base quest is not known.
* **Translations:** the texts added by the Citra edition exist in English and French only; in Spanish,
  German, Italian and Chinese they appear in English.
* **Phone app:** no palicos, no sending to the game (by design); quests travel through a file
  (*Export for the PC* / *Import*), not by a synchronisation. Built with Android 6's `android.jar`
  (target SDK 34): fine for the WebView and file pickers it uses.
* The Japanese *MH4G* was not studied.

## Picking the work up again

* **Sources:** `source/` (NW.js app: AngularJS 1.4, Semantic UI, ES5 only), `android/` (the phone app),
  `tools/` (exe, APK, release zip, game data), `tests/`. Notes on the game files: `docs/RESEARCH.md`.
* **Tests:** `node tests/run_all.js <folder with quest1..quest5 and otomo1> --romfs <romfs folder>`, and
  the interface tests of `tests/ui/` (see the top of each file; `serve.py` serves the app to Chrome with an
  in-memory copy of the game files).
* **Release:** raise the version in `source/package.json` and `source/app/utils/config.js`, add it to
  `CHANGELOG.md`, `python tools/build_exe.py`, `python3 tools/build_apk.py --keystore <key>` (same key as
  before), run the tests, commit and push. *Check for updates* reads `source/package.json` and
  `CHANGELOG.md` on GitHub and downloads `MH4U Quest Editor.exe` from the repository.
* **Package name:** keep `"name": "mh4u-quest-editor"` in `source/package.json`: the library and settings
  are stored under that name (and the original editor's library is found through it).
