# Changelog

The Citra edition continues dasding's *MH4U Custom Quest Editor* (last version 2.1.5, 2016). Its own
version numbers start again at 1.0.0 with this first public release.

## 1.2.0

### North American version (USA)

* The North American game (`0004000000126300`, extra data `00001263`) is supported like the European one.
  Both extractions were compared: their quest archives (`quest00.arc`, `quest01.arc`) are byte for byte the
  same, the whole `romfs` differs only by the system keyboard, and the tables the editor takes from the
  game's program (DLC quest IDs and their monsters, monster stats) are identical. In-game quests already
  used the US save when found; this was now checked with a US save layout (test).
* **Base game quests for both games:** the mod is made for the games whose save is found in Citra
  (Europe, USA or both), else for the game of the romfs; *Settings* can choose Europe, USA or **both**.
  The same archives are installed in each game's mod folder. A game no longer chosen loses the mod.
* The romfs can be chosen as an extraction folder holding `EUomfs` and `USomfs`.

### Modded archives: quesx00.arc / quesx01.arc (tester feedback)

* Some mods ship their own version of the quest archives as `quesx00.arc` / `quesx01.arc` (same format,
  only the name changes). The *Base game quests* page now reads them with `quest00.arc` / `quest01.arc`,
  from the romfs folder or from another mod installed in Citra. Their version of a quest is the one shown
  and edited (purple *mod* label), and **Install in Citra** writes your edits into every archive that
  holds the quest, each under its own name. The other mod's file is kept aside and comes back with
  *Remove from Citra*; while the editor's file is installed, the kept copy is the one read.
* Another mod's `quest00.arc` / `quest01.arc` installed in Citra is also read in place of the romfs one
  (it is what the game loads), so your edits are added to it instead of replacing it. A broken one is
  skipped (the romfs one is read, and the page says why).
* The page lists the archives read and where they come from.

### MH4U Quest Notebook (Android app)

* A phone app to **create custom quests** away from the PC: the editor's own quest pages (library,
  collections, all the editor's tabs, auto-fill, quest check, guide) without the parts that need Citra.
  **Export for the PC** saves the library as a `.cmib` file (Google Drive, Downloads, USB...); on the PC,
  **Import** adds its quests to the library, ready to be sent to Citra. `.mib` / `.cmib` files from the PC
  can be imported on the phone too. Android 5.0 or newer, no permission, works offline.
* `android/MH4U-Quest-Notebook.apk`, built with `tools/build_apk.py` (Debian / Ubuntu packages, no
  Android Studio). Checked in a phone-sized browser and by tests (the phone's encrypted `.mib` and `.cmib`
  files are byte for byte those of the PC); **not yet tried on a real phone**.

### Fixes

* A quest without a title showed *undefined* in the library (and the base game list).

## 1.1.1

* **Check for updates** failed with *"certificate not trusted"*: the editor's runtime (Chromium and Node
  of 2015) does not know the certificate authorities GitHub uses today. The editor now also downloads
  through Windows' own tools (`curl.exe`, then PowerShell), which use the certificates of Windows, kept
  up to date by Windows Update. When every way fails, the message says what each one answered.
* Versions 1.0.0 and 1.1.0 cannot update themselves for this reason: replace `MH4U Quest Editor.exe` by
  hand once (see the README, *Updating*). Later updates work from the editor.

## 1.1.0

Ideas from the author and the testers.

### Base game quests (Citra mod)

* New page **Base game quests** (library > *Base game quests*): the game's own 500 quests (Village /
  Caravan, Gathering Hall, Arena), read from the `romfs` extracted from your copy of the game
  (`loc/data/quest00.arc`, `quest01.arc`). Found by itself in Citra's dump folder (*Dump RomFS*), or
  chosen in *Settings > Game files (romfs)*. Your extracted files are only read.
* **Edit** opens the usual editor (the ID stays fixed); your version is kept in `Base_Game_Mod/edits`.
  **Restore the original** puts back the game's version.
* **Install in Citra** rebuilds the archives holding edited quests (the other quests keep their exact
  bytes) and copies them to `load/mods/<title id>/romfs/loc/data` with a list of the installed files;
  **Remove from Citra** deletes exactly those files. A file of another mod found in their place is kept
  aside and put back. The page says when Citra is not up to date with your edits.
* Title ID read from `exheader.bin`, from the name of Citra's dump folder or from the save
  (`0004000000126100` Europe, `0004000000126300` North America), or chosen in *Settings*.
* **`.1BBFD18E` quest files** (quests extracted from the archives by ARC tools, plain `.mib`): import one
  into a base quest, export a base quest as one, or **edit such a file where it is** (its first version
  is kept as `.orig`). Imported into the library, it becomes a custom quest with an automatic ID.
* *Guide > Base game quests*: where these quests are and what to change.

### Going back

* **Previous versions:** an update now keeps the version it replaces in `Previous versions` (the 3
  newest); *Settings > Previous versions > Go back to...* swaps it with the running one. The
  `MH4U Quest Editor.exe.old` left by the updater of 1.0.0 is kept there too.
* **Clean Citra** (*Settings > Maintenance*): the game's quest files go back to the oldest backup (as the
  editor found them; a `before-clean` backup is made first) and the Base game mod files are removed.
* **Complete cleaner (uninstall)**: saves the library (`.cmib`, plus every quest and palico as a file),
  the game's current quest files and their quests, and the `Backups`, `Library_Backups` and
  `Base_Game_Mod` folders into one folder (the Desktop by default); then cleans Citra, erases the
  editor's library and settings, and deletes its storage folder when it closes.

### Tests

* `test_arc.js`, `test_basegame.js`, `test_maintenance.js`, previous versions in `test_updater.js`,
  `tests/ui/test_basegame_ui.py`. `run_all.js` takes `--romfs <folder>`.

## 1.0.0

First public release. Everything below is new or fixed compared with dasding's editor 2.1.5.

### Quests straight into the game

* The quests are written into the game's own quest files (`quest1`..`quest5`, `otomo1`) in Citra's save
  folder, found by itself (Citra, Lime3DS, Azahar, a portable Citra, or a folder chosen in *Settings*).
  This replaces the proxy of the original editor, which stopped working with the 3DS online services.
  No ROM hack: the game is not changed.
* **In-game quests** page: every slot of the event, challenge and episodic quests and of the DLC
  palicos; copy to the library, put a quest in a slot, replace or clear your own quests, export `.mib`.
  An emptied slot keeps showing the ID it had.
* **Automatic IDs:** leave the ID at 0 (Auto). A free ID that works with any monster (or with the
  quest's monsters) is used first, then the ID of one of your own quests, then a free ID that asks for
  other monsters. The chosen ID is saved in the library. An **ID picker** lists your own slots and the
  free IDs (views *Custom*, *Free IDs with conditions*, *All IDs*).
* **Official quests are locked** (78 event, 24 challenge and 18 episodic quests, from the MH4U wikis):
  never replaced or deleted, but they can be copied to the library.
* **Before writing**, a window shows where each quest goes and what the quest check found.
* **Backups:** the six game files before every write (`Backups`), a manual backup, restore in one click
  (the current state is backed up first). The **original quests** of the game are found in the backups:
  a slot that lost its official quest offers to put it back, and a backup can be the source of *Put a
  quest here*. Each backup gets a small `index.json` so the page stays fast with many backups.
* Writes go through a temporary file; if a write fails, the list is reloaded from the files. A warning
  appears when the emulator is running.

### Help in the editor

* **Quest check:** a ⚠ badge lists what the game may refuse (*"You cannot accept this Quest data"*): a
  refill that points to a supply box that does not exist, a hunt / slay / capture / break objective
  without a monster, an ID used with monsters it does not list, rewards that do not add up to 100 %.
  Simple cases are fixed in one click. Removing a supply box renumbers the refills.
* **Auto-fill** from the official quests of the same map, rank and monsters: rewards (tables A, B and
  subquest, with the rare items of the monsters), Supply Box (map items, standard kit, refills, box by
  box), small monsters (the most common layout of each area, or the layout of one official quest).
* Common values of the official quests (fees, Zenny, HRP) behind a **?**; proposals for the main
  objectives, subquest and requirements; official spawn positions of each area; real HP, damage dealt
  and damage taken of a large monster; standard values (low, high, G rank, highest in the game).
* Browsers for monsters (type, species, estimated difficulty, base HP), maps (pictures), items (category,
  monster) and preview icons. Adding a monster or an item opens the browser; nothing is added before a
  choice.
* *Special*: every value used by an official quest can be chosen; Everwood rules with a button.
* **Guide** (button of the library): monster stats with a calculator and the full table of the game,
  monsters, the *Special* field, quest IDs, maps, hidden parameters (with the research on relics).
* **Ctrl+F** in every page; the interface text can be selected and copied.
* Texts of this edition in English and French.

### Library

* **Collections:** your own groups of quests (name, colour), filter buttons, grouped view, move quests,
  export one collection (importing it creates the collection again).
* **Library backups:** *Backup library* copies the whole library (with its collections) to
  `Library_Backups`; a copy is also made every 12 hours, before *Delete All* and before a restore (30
  kept). *Restore library* lists them, or restores a `.cmib` file.
* *In game* column: where each quest is in the game.

### Updates

* *Settings > Check for updates* compares the version with the one on GitHub, shows what changed and
  replaces the program in one click (the library, backups and settings are not touched). The editor
  only goes online when this button is pressed.

### Fixed (from the original editor)

* An exported quest could be bigger than **8192 bytes**, the size of a slot of the game. The new exporter
  is compact, lossless and deterministic: the 139 quests of a real save are read back identically, 5712
  bytes at most.
* The unknown bytes of the header and quest block of official quests were lost on export: they are kept,
  as are the rare small-monster flag values (3, 4, 6) and the quest types 0 and 16 and objective 2048 of
  official quests.
* Small monsters: one stat byte was read at the wrong place and another one cleared on export.
* The *JP encrypted* export used the US/EU key.
* A new quest with an ID outside 60000-62999 silently disappeared when saved: an error is shown.
* Importing invalid files showed nothing; importing a library backup (`.cmib`) gave an error after
  importing: both fixed.
* The original list of the monsters allowed on each DLC ID had 16 differences with the game; it is now read
  from the game.
* Decryption of encrypted `.mib` files made more robust; small fixes (palico dialogue choice, `NaN` in the
  old exporter).

### Removed

* The proxy, puush uploads, the old update check and the statistics of the original editor (their
  servers are gone), and its dead contact links.
