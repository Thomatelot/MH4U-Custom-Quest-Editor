<p align="center"><img src="docs/images/icon.png" width="96" alt="MH4U Quest Editor icon"></p>

# MH4U Custom Quest Editor (Citra edition)

Create and edit your own quests for **Monster Hunter 4 Ultimate** (3DS) and play them on **Citra**
(or a real 3DS, untested). This is a continuation of **dasding's MH4U Custom Quest Editor v2.1.5**:
every editing feature of the original is kept, but the proxy it used to send quests to the game, which
stopped working when the 3DS online services closed, is replaced by **writing the quests straight into the
game's event quest files**, with automatic backups. There is no ROM hack: the game is never changed.
Optionally, the game's **own quests** (Village, Gathering Hall, Arena) can be edited too, as a **Citra
mod** that is added next to the game and removed in one click.
A Windows program, with an English or French interface, and a companion **Android app** to create
quests on your phone.

**To start:** green *Code* button > *Download ZIP*, unzip it, double-click **`MH4U Quest Editor.exe`**.
Nothing to install or build. Updates come later from *Settings > Check for updates*.

**New in 1.2.0:** the **North American** game (USA) is supported like the European one (the mod of
*Base game quests* can be made for Europe, USA or both); *Base game quests* also reads the **`quesx00.arc`
/ `quesx01.arc`** archives of mods; and the **MH4U Quest Notebook**, an Android app to create custom
quests on your phone and import them into the PC editor ([Phone notebook](#phone-notebook-android)).

**From 1.0.0 or 1.1.0:** these versions cannot download updates (*"certificate not trusted"*): replace
the exe by hand once, see [Updating](#updating).

**New in 1.1.0:** the **Base game quests** page (the game's own quests edited as a Citra mod, and
`.1BBFD18E` quest files extracted from the game), **Previous versions** (go back to the version you had
before an update), **Clean Citra** and a **complete cleaner** (uninstall) that keeps all your work in one
folder.

Version 1.0.0 was the first public release. Compared with the original editor it adds, among others,
**automatic quest IDs** and an **ID picker**, a **quest check** (a ⚠ badge lists what the game may refuse
with *"You cannot accept this Quest data"*, with one-click fixes), **auto-fill** of rewards, Supply Box and
small monsters from the official quests, the game's **original quests brought back from your
backups**, **collections** and **backups** of the library, a built-in **Guide**, **Ctrl+F**, and
**updates from GitHub**. See [CHANGELOG.md](CHANGELOG.md).

<p align="center"><img src="docs/images/home.png" alt="In-game quests: the quests stored in the game, slot by slot" width="820"></p>

---

## ⚠️ Legal notice - please read first

* This is an **unofficial fan-made tool**. It is **not affiliated with, endorsed by or supported by
  Capcom or Nintendo**. *Monster Hunter* is a trademark of Capcom Co., Ltd.
* **This repository contains no game**: no ROM, no save and no quest file of the game. To use the
  editor you must **own a legal copy of Monster Hunter 4 Ultimate**. It does include the small monster
  icons and map pictures the editor displays (from the original editor and the game); they are
  Capcom's artwork and stay Capcom's property (see [THIRD_PARTY.md](THIRD_PARTY.md)).
* **Never share** ROMs, extracted game files or your save files, and do not attach them to Issues or
  Discussions.
* **Use at your own risk.** Editing quest files can corrupt a save or crash the game. The code is
  provided "as is" under the MIT licence, without warranty. **Keep backups** (see
  [What the editor changes and what to back up](#what-the-editor-changes-and-what-to-back-up)).
* The *Base game quests* page works from the game files **you extracted from your own copy**. Do not
  share the `quest00.arc` / `quest01.arc` it builds: they hold the game's data.
* Please do not use modified quests to disturb other players online.

More in [SECURITY.md](SECURITY.md) and [THIRD_PARTY.md](THIRD_PARTY.md).

## Contents

1. [What it does](#what-it-does)
2. [Requirements](#requirements)
3. [Installation](#installation)
4. [Quick start: your first custom quest](#quick-start-your-first-custom-quest)
5. [What the editor changes and what to back up](#what-the-editor-changes-and-what-to-back-up)
6. [Quest IDs](#quest-ids)
7. [Base game quests (Citra mod)](#base-game-quests-citra-mod)
8. [Phone notebook (Android)](#phone-notebook-android)
9. [Previous versions, Clean Citra and uninstall](#previous-versions-clean-citra-and-uninstall)
10. [Real 3DS](#real-3ds)
11. [What was tested, and what was not](#what-was-tested-and-what-was-not)
12. [Advice](#advice)
13. [Share your experience](#share-your-experience)
14. [Troubleshooting](#troubleshooting)
15. [Command line, tests and tools](#command-line-tests-and-tools)
16. [Security, credits and licence](#security-credits-and-licence)
17. [Status and known issues](docs/STATUS.md)

## What it does

MH4U keeps the quests it once downloaded (event, challenge and episodic quests, DLC palicos) in files
of its extra data: `quest1`..`quest5` and `otomo1`. The editor reads them, shows them slot by slot,
and writes your quests into them, where the game lists them like its own event quests. You start from
a new quest or from a copy of an official one, change what you like, and send it to the game. Every
write is preceded by a backup of the six files.

| Page | What it is |
|---|---|
| **Quest Library** | Your quests, kept by the editor: edit, copy, export / import (`.mib`, `.cmib`), collections, *To game*, *Send selected to game*, *Backup library* / *Restore library*. The *Citra* box at the top says which save was found. |
| **In-game quests** | What is in the game: *Event quests* (`quest1`-`quest3`), *Challenge* (`quest4`), *Episodic* (`quest5`), *Palicos* (`otomo1`) and *Backups*. Copy to the library, put a quest in a slot, replace or clear your own quests, bring back an official quest from a backup, restore a backup. |
| **Base game quests** | The game's own quests (500, read from your extracted `romfs`): edit them in the same editor, install the result in Citra as a mod, remove it; import / export `.1BBFD18E` (`.mib`) quest files, or edit such a file where it is. |
| **Editor** | Tabs *General* (header, requirements and objectives, preview icons), *Monsters* (large, unstable, small), *Supply Box*, *Rewards*, *Text* (5 languages). |
| **Palico editor** | The DLC palicos (`.otb`), from the original editor. |
| **Guide** | What the numbers mean, measured from the game: monster stats with a calculator, monsters, the *Special* field, quest IDs, maps, hidden parameters. A copy is in [docs/GUIDE.md](docs/GUIDE.md). |
| **Settings** | Citra folder, game files (`romfs`), backups, updates and previous versions, *Maintenance* (*Clean Citra*, complete cleaner), credits. |

### Features

* **Straight into the game:** finds Citra's save by itself (Citra, Lime3DS, Azahar, a portable Citra, or
  a folder you choose), lists every slot, and writes quests where they belong: a quest whose ID is
  already in the game replaces it, otherwise it takes the first free slot of its category. A window
  shows where each quest goes before anything is written. A warning appears if the emulator is running.
* **Automatic IDs:** leave the quest ID at **0 (Auto)**; the editor picks a free ID of your game when
  you send the quest, and saves it in your library. The **ID picker** lists your own slots and the free
  IDs that work with any monster, and on demand the free IDs with conditions or all of them.
* **Official quests are locked:** the 78 event, 24 challenge and 18 episodic quests of the game (MH4U
  wiki lists) are never replaced or deleted. You can still copy them to the library as a base.
* **Quest check:** a ⚠ badge in the editor lists what the game may refuse: a refill that points to a
  supply box that does not exist, a hunt / slay / capture objective without a monster, an ID used with
  monsters it does not list, rewards that do not add up to 100 %. Simple cases are fixed in one click.
  The same checks appear before a quest is written into the game.
* **Auto-fill** from the official quests of the same map, rank and monsters: **rewards** (tables A, B and
  subquest, with the rare items of the monsters), **Supply Box** (map items, standard kit, refills, box by
  box), **small monsters** (the most common layout of each area, or the layout of one official quest).
* **Help to choose values:** a **?** next to fees, Zenny and HRP shows the values of the official quests
  of the same star rank; proposals for the main objectives, subquest and requirements; official spawn
  positions in each area; the real HP, damage dealt and damage taken of a large monster; standard values
  (low, high, G rank, highest in the game) for Health, Attack and Resistance.
* **Browsers:** monsters by type, species and an estimated difficulty, with their base HP; maps as pictures; items
  by category and by monster; preview icons.
* **Backups:** the game files before every write (`Backups`), a button for a manual backup, restore in
  one click (the current state is backed up first). The **original quests** of the game are found in
  your backups: a slot that lost its official quest offers to put it back, and an emptied slot keeps
  showing its ID.
* **Library:** collections (name and colour, grouped view, move, export one collection), and **library
  backups** (`Library_Backups`: every 12 hours, before *Delete all* and before a restore, or with the
  button; 30 kept), restored in one click or from a `.cmib` file.
* **Ctrl+F** in every page (guide, editor tabs...), and the interface text can be selected and copied.
* **Base game quests:** the Village, Gathering Hall and Arena quests of the game, edited like any quest
  and installed in Citra as a mod (`load\mods\<title id>`, for the European and / or North American
  game); your extracted game files are only read. The `quesx00.arc` / `quesx01.arc` archives of mods are
  read too. Quest files extracted with an ARC tool (`m10101.1BBFD18E`) can be imported, exported, or
  edited where they are.
* **Phone notebook:** the *MH4U Quest Notebook* Android app creates custom quests on your phone with the
  editor's own pages; *Import* brings them into the PC library.
* **Game versions:** European (`00001261`) and North American (`00001263`); the save found is used, or
  the one chosen in *Settings*.
* **Updates from GitHub** in one click (*Settings > Check for updates*), with the list of changes, and
  **previous versions** kept to go back.
* **Clean Citra** (the game's files as the editor found them) and a **complete cleaner** that saves all
  your work in one folder, then removes every trace of the editor.
* **English or French** for everything added by this edition; the original interface also exists in
  Spanish, German, Italian and Chinese.

<p align="center">
<img src="docs/images/library.png" width="400" alt="Quest library with collections">
<img src="docs/images/install.png" width="400" alt="Before writing: where each quest goes, with the ID chosen automatically">
</p>
<p align="center">
<img src="docs/images/editor-general.png" width="400" alt="Editor, General tab">
<img src="docs/images/id-picker.png" width="400" alt="ID picker: your own slots and the free IDs that work with any monster">
</p>
<p align="center">
<img src="docs/images/monster-stats.png" width="400" alt="Large monster: official positions, standard values, real HP and damage">
<img src="docs/images/supply-autofill.png" width="400" alt="Auto-fill of the Supply Box from the official quests">
</p>
<p align="center">
<img src="docs/images/rewards-autofill.png" width="400" alt="Auto-fill of the rewards from the official quests">
<img src="docs/images/quest-check.png" width="400" alt="Quest check: what the game may refuse, with a fix in one click">
</p>
<p align="center">
<img src="docs/images/original-quest.png" width="400" alt="An official quest brought back from a backup">
<img src="docs/images/library-restore.png" width="400" alt="Library backups and restore">
</p>
<p align="center">
<img src="docs/images/guide.png" width="400" alt="The built-in guide: monster stats and calculator">
<img src="docs/images/french.png" width="400" alt="The editor in French">
</p>
<p align="center">
<img src="docs/images/basegame.png" width="400" alt="Base game quests: the game's own quests, edited and installed as a Citra mod">
<img src="docs/images/maintenance.png" width="400" alt="Settings: Clean Citra and the complete cleaner">
</p>

## Requirements

| | |
|---|---|
| **Game** | Your own legal copy of *Monster Hunter 4 Ultimate*, **European** (extra data `00001261`) or **North American** (`00001263`). The European version was used for the tests in the game; the North American one has the same game data (compared file by file) and was checked with the tests. The Japanese *MH4G* was not studied. |
| **To play** | **Citra** (or a fork: Lime3DS, Azahar...), **or** a real 3DS with custom firmware and a save manager such as **Checkpoint** / JKSM (untested). Start the game **once** so that its quest files exist. |
| **Computer** | **Windows** (tested). Nothing to install: the program comes with its runtime (NW.js). |
| **Optional** | The game's **`romfs`** folder, extracted from your own copy (Citra: right-click the game > *Dump RomFS*), for the *Base game quests* page. |
| **Optional** | An **Android** phone (5.0 or newer) for the *MH4U Quest Notebook* app. |
| **Optional** | **Node.js**, to run the tests; **Python 3**, to rebuild the exe from the sources. |

No internet connection is needed. The editor only goes online when you press *Settings > Check for
updates* (or click one of the links of *Settings*).

## Installation

1. **Download:** on the GitHub page, green **Code** button > **Download ZIP** (or `git clone`).
2. **Unzip** it anywhere you can write (not inside *Program Files*): the editor writes its `Backups` and
   `Library_Backups` folders next to itself.
3. **Start `MH4U Quest Editor.exe`**, at the top of the folder. That is the whole program: the files next
   to it (`nw.pak`, `icudtl.dat` and three `.dll`) are its runtime and must stay with it; `source`,
   `docs`, `tests` and `tools` are only for reading or changing the code. Windows SmartScreen may warn
   about an unknown program the first time (*More info > Run anyway*).
4. **First start:** the *Citra* box of the library page shows the save that was found, with the number of
   quests and free slots. If it says *not found*, start MH4U once in Citra, quit it, and press the
   refresh button, or choose the folder yourself in *Settings > Citra folder > Browse* (Citra's user
   folder, its `sdmc` folder, or directly the folder that holds `quest1`..`quest5`).

The quest library of dasding's editor is found again automatically: the editor keeps the same storage.

### Updating

*Settings* (gear icon of the library) > **Check for updates**: the editor reads the version number and
the list of changes on GitHub and shows what is new. **Download and install** replaces
`MH4U Quest Editor.exe` (about 30 MB) and nothing else: your library, backups and settings stay as they
are. The program it replaces is kept in the **`Previous versions`** folder next to it (the 3 newest), and
*Settings > Previous versions > Go back to...* puts it back in one click if a new version does not suit
you (the version you leave is kept in its turn, so you can come back). **Restart now** starts the new
version. A copy made with `git clone` can also be updated with `git pull`.

**From 1.0.0 or 1.1.0:** these versions cannot download the update (*"certificate not trusted"*: their
runtime of 2015 does not know the certificates GitHub uses today). Replace the program by hand once:
download [`MH4U Quest Editor.exe`](https://github.com/Thomatelot/MH4U-Custom-Quest-Editor/raw/main/MH4U%20Quest%20Editor.exe)
(or the ZIP of the repository), close the editor and copy the new exe over yours. Your library, backups
and settings are kept. From 1.1.1 on, the editor downloads through Windows' own tools (`curl.exe`, then
PowerShell, which use the certificates of Windows) when its runtime cannot connect.

<p align="center"><img src="docs/images/update.png" width="560" alt="Settings: Check for updates"></p>

## Quick start: your first custom quest

1. **Quit the game** in Citra before writing quests (the editor warns if Citra is running).
2. Open **In-game quests > Event quests** and press **To library** on an official quest that is close
   to what you want: **same map**, similar monsters and rank. Or press **New Quest** in the library.
3. In the library, press **Edit**. Keep the **Quest ID at 0 (Auto)**. Change the tabs *General*,
   *Monsters*, *Supply Box*, *Rewards* and *Text*. The **?** icons and *what does it mean?* links explain
   the values; the auto-fill buttons give official-like supplies and rewards.
4. Look at the **⚠ badge** in the editor's top bar: fix what it lists, then **Save**.
5. In the library press **To game** (or tick several quests and **Send selected to game**). The window
   shows the ID that will be used and the slot it goes to. Confirm: a backup is made, then the quest is
   written.
6. Start MH4U: the quest is in the **event quests** of the Gathering Hall.

If the game freezes or refuses the quest, restore the backup (*In-game quests > Backups*) and read
[Troubleshooting](#troubleshooting).

## What the editor changes and what to back up

**Everything the editor can write, and where:**

| What | Where | When |
|---|---|---|
| **The game's quest files** `quest1`..`quest5` (event, challenge, episodic quests) and `otomo1` (palicos) | `C:\Users\<you>\AppData\Roaming\Citra\sdmc\Nintendo 3DS\<id0>\<id1>\extdata\00000000\00001261\user`, found automatically (or the folder chosen in *Settings*) | *To game*, *Send selected to game*, *Put a quest here*, *Replace*, *Clear*, *Original quest*, *Restore*, palico actions |
| **Game backups** | `Backups\<date>_<reason>\` next to the exe (or the folder chosen in *Settings*): the six files, `backup.json`, and an `index.json` that lists their quests | Before every write (skipped when nothing changed since the last one), and *Backup game quests* |
| **Library backups** | `Library_Backups\` next to the `Backups` folder: one `.cmib` file per backup, the 30 newest are kept | Every 12 hours when the library opens, before *Delete All*, before a restore, and *Backup library* |
| **Your library** | Inside the editor's NW.js profile (browser storage of the app named `mh4u-quest-editor`), like the original editor | Always |
| **Base game edits** (optional) | `Base_Game_Mod\edits\m<ID>.mib` next to the `Backups` folder; the mod built from them in `Base_Game_Mod\romfs\loc\data\` | *Save* in the editor opened from *Base game quests*; *Install in Citra* |
| **Base game mod in Citra** (optional) | `<Citra>\load\mods\<title id>\romfs\loc\data\quest00.arc` / `quest01.arc` and `mh4u_quest_editor_mod.json` (the list of these files). A file of another mod found there is kept in `Base_Game_Mod\replaced` and put back | *Install in Citra*; deleted by *Remove from Citra* and *Clean Citra* |
| **A `.1BBFD18E` / `.mib` file you open** | The file itself; its first version kept next to it as `.orig` | *Edit a .1BBFD18E / .mib file...* then *Save* |
| **Files you export** | Where you choose | *Export*, *Save a copy as a file...* |
| **The program itself** | `MH4U Quest Editor.exe`; the one it replaces kept in `Previous versions\` (3 newest) | *Download and install*, *Go back to...* |
| **The kept-files folder** of the complete cleaner | The folder you choose (the Desktop by default) | *Settings > Maintenance > Complete cleaner* |

Besides Citra's settings file (`config\qt-config.ini`, only read, to find a custom SD card folder) and
your extracted game files (`romfs`, only read), the editor reads and writes nothing else: not the ROM,
not your game save (`user1`), nothing else in Citra's folders. A file is always written to a temporary
file first, then renamed, so a crash never leaves half a file.

**What you should back up yourself, before your first write:**

1. The **`user` folder** above (it holds `quest1`..`quest5`, `otomo1` and your save `user1`): copy it
   somewhere safe. The editor's backups are next to the program; a copy you made yourself cannot be
   touched by a bug.
2. Your **library**: *Backup library* writes a copy in `Library_Backups`; *Restore library > Save a copy as
   a file...* gives you a `.cmib` to keep elsewhere.
3. Your whole save if you play on a real 3DS (Checkpoint / JKSM).

**The game backups** are never deleted by the editor. If the folder grows too big, delete old ones
yourself but keep the oldest one: it holds the game's original quests, which the editor uses for
*Original quest*.

## Quest IDs

The game only shows a downloaded quest if its ID is in the list of DLC IDs written in its program,
and it keeps each kind of quest in its own file:

| Kind | IDs | File | Slots |
|---|---|---|---|
| Event quests | 60001-60252 (121 IDs) | `quest1`, `quest2`, `quest3` | 3 × 40 |
| Challenge quests | 61001-61280 | `quest4` | 40 |
| Episodic quests | 62101-62212 (the game only knows the 18 official ones) | `quest5` | 40 |

* **0 = Auto** (recommended): when the quest is sent, the editor uses a **free ID** (an ID that no quest
  of your game uses) that works with any monster, or with the monsters of the quest. When none is left,
  it reuses the ID of **one of your own quests**, which is then replaced after a backup (the install
  window says which one), and only then a free ID that asks for other monsters. **Official quests are
  never used.**
* The **ID picker** (*Choose...* next to the ID) has three views: *Custom* (your own slots and the free
  IDs that work with any monster, the default), *Free IDs with conditions* and *All IDs*.
* The game's program also lists the **original monsters of many IDs**. Whether the game really refuses
  other monsters on them is not known, so the editor does not block anything: the picker shows them and
  the quest check warns. Prefer IDs that work with any monster.
* If the game answers ***"You cannot accept this Quest data"***: open the quest, read the ⚠ list (a refill
  pointing to a missing supply box and an objective without a monster are the usual causes), and if
  nothing is listed, try another ID.

The details, with the full list of IDs and their status in your game, are in *Guide > Quest IDs*.

## Base game quests (Citra mod)

The game's own quests are not in the save: they are in the game itself, in two archives of its `romfs`
(`loc\data\quest00.arc` and `quest01.arc`, 500 quests). The editor never changes your game: it builds
modified copies of these archives and gives them to Citra as a **mod** (Citra loads a file of
`load\mods\<title id>\romfs` instead of the game's own).

1. **Extract the `romfs`** of your own copy of the game: in Citra, right-click MH4U in the game list >
   **Dump RomFS** (the editor finds it there by itself), or with a 3DS tool. Elsewhere, choose it in
   *Settings > Game files (romfs)* (the `romfs` folder or the folder holding it).
2. Library > **Base game quests**: the quests by place (*Village*, *Gathering Hall*, *Arena*, *Other*),
   with a search. **Edit** opens the usual editor; **Save** keeps your version in `Base_Game_Mod\edits`.
   A quest keeps its **ID** and its place in the game's quest lists.
3. **Install in Citra**: the archives holding edited quests are rebuilt (the other quests keep their
   exact bytes) and copied into Citra's mod folder. **Start or restart the game.**
4. **Remove from Citra** deletes exactly the files the editor installed; your edits stay in the editor.
   **Restore the original** (orange button) puts back the game's version of one quest.

**Europe and USA.** The mod folder is named after the game's **title ID**: `0004000000126100` (Europe) or
`0004000000126300` (North America). The quest archives of both games are identical, so the same mod
works for both: it is made for the games whose save is found in Citra (one or both), else for the game of
the romfs (read from `exheader.bin` next to `romfs` or from the name of Citra's dump folder). *Settings*
can choose Europe, USA or **both**. The romfs may be any of the two (an extraction folder holding
`EU\romfs` and `US\romfs` can be chosen as it is).

**Mods' archives (`quesx00.arc`, `quesx01.arc`).** Some mods ship their own version of the quest archives
under these names (same format; the mod makes the game load them). The page reads them with the game's
own, from the romfs folder or from another mod installed in Citra (`load\mods\<title id>\romfs\loc\data`),
and lists every archive read. A quest found in them is shown and edited **as the mod has it** (purple
*mod* label), and *Install in Citra* writes your edits into every archive that holds the quest, each
under its own name. Another mod's file is kept aside and comes back with *Remove from Citra*. Likewise,
another mod's own `quest00.arc` / `quest01.arc` installed in Citra is the one read (it is what the game
loads), so your changes are added to that mod instead of replacing it.

**Quest files `.1BBFD18E`.** ARC tools extract the quests of these archives as `m10101.1BBFD18E` files
(plain `.mib`). The page can **import** one into a quest (it takes that quest's ID), **export** a quest
as such a file, or open one with **Edit a .1BBFD18E / .mib file...** to change it where it is (its first
version is kept next to it as `.orig`), for those who rebuild the archives with their own tools. Imported
into the library, such a file becomes a custom quest with an automatic ID.

**Multiplayer:** every player must have the same mod files; a player without them plays the game's own
version of the quest. **Real 3DS** (Luma3DS with game patching enabled; untested): copy the content of
`Base_Game_Mod\romfs` to `luma\titles\<title id>\romfs` on the SD card.

## Phone notebook (Android)

**MH4U Quest Notebook** is an Android app (5.0 or newer) to **create custom quests on your phone**: it is
the editor's own quest pages (library and collections, every tab of the editor, auto-fill, quest check,
guide), without what needs Citra or the PC (sending to the game, *In-game quests*, *Base game quests*,
palicos, updates). It works offline, needs **no permission**, and keeps the quests on the phone.

1. Copy [`android/MH4U-Quest-Notebook.apk`](android/MH4U-Quest-Notebook.apk) to the phone and open it
   (Android asks once to allow installing apps from Files, Drive or your browser).
2. Create quests (*New Quest*), or import `.mib` / `.cmib` files (for example a library or a collection
   exported by the PC editor).
3. **Export for the PC (.cmib)** saves all the quests in one file: choose where (Google Drive, Downloads
   for a USB cable...). Each quest can also be exported alone as a `.mib`.
4. On the PC: library > **Import**, pick the file. Its quests are **added** to the library (nothing is
   replaced), with their collections, ready to be sent to the game.

Leave the quest IDs at **0 (Auto)** on the phone: the PC editor chooses a free ID of your game when you
send the quest. How the app is built (no Android Studio needed): [android/README.md](android/README.md).

<p align="center"><img src="docs/images/notebook.png" width="620" alt="MH4U Quest Notebook on a phone: library and editor"></p>

## Previous versions, Clean Citra and uninstall

*Settings* has three tools for going back:

* **Previous versions:** the version replaced by an update is kept in `Previous versions\`;
  **Go back to...** swaps it with the running one (kept in its turn), then restart. Version 1.0.0 has no
  such list: from it, use *Check for updates* to come back.
* **Clean Citra:** the game's quest files go back to the **oldest backup** (the state found before the
  editor's first change; a `before-clean` backup of the current files is made first), and the Base game
  mod files the editor installed are deleted. Your library and backups stay. Quests added to the game's
  files after that backup are removed (they stay in the safety backup).
* **Complete cleaner (uninstall):** first saves everything you made in a new folder (the Desktop by
  default): the library (`library.cmib`, and every quest and palico as a file), the game's current quest
  files with each of their quests as a `.mib`, and the `Backups`, `Library_Backups` and `Base_Game_Mod`
  folders (moved). Then it cleans Citra, erases the editor's library and settings, and deletes its storage
  folder once you close it. You can then delete the program folder: nothing of the editor is left.

## Real 3DS

The quest files of a real console are the same as Citra's, so:

1. With **Checkpoint** (or JKSM), back up MH4U's **extra data** and copy it to your PC.
2. In the editor, *Settings > Citra folder > Browse* and choose the copied folder that holds
   `quest1`..`quest5`.
3. Write your quests, then restore the extra data to the 3DS with Checkpoint.

Edited base game quests are a romfs mod: see [Base game quests](#base-game-quests-citra-mod). The author
has **not** tried this on real hardware: please tell how it went.

## What was tested, and what was not

The author could test on **Citra (European version, Windows)** only; this table says honestly what
rests on a test in the game and what rests on reading the game's files.

| Topic | Status |
|---|---|
| Reading and writing `quest1`..`quest5` / `otomo1` (encryption, checksum) | ✅ Every file of a real save is decoded and written back byte for byte (tests) |
| Custom quests written into event slots, played in Citra | ✅ Tested in Citra |
| Quest export: 139 quests of a real save read, written and read again identically; none over the 8192-byte limit of a slot | ✅ Tests (the original exporter could exceed the limit) |
| One quest was refused (*"You cannot accept this Quest data"*) on ID 60117 and accepted on 60024 after the fixes of the quest check | ⚠️ The cause of the refusal on 60117 is not known: if a quest is refused, try another ID |
| Original monsters of the IDs (read from the game's program) | 🔎 Whether the game enforces them is not known; the editor only warns |
| Official quest detection (wiki lists, by ID and title) | 🔎 78 event, 24 challenge and 18 episodic quests |
| Auto-fill of rewards, Supply Box and small monsters; common values; proposals | 🔎 Computed from the official quests (data only, nothing new for the game) |
| Monster stats (HP, damage, tolerances): table of 141 rows read from the game's program | 🔎 The order of the 5 tolerance columns and the meaning of *Stamina* / *Status* are not confirmed; values above 140 are not documented |
| Original quests from the backups, backups as a source, library backups and restore | 🔎 Checked by the tests and in a browser with copies of real files |
| Challenge IDs 61251-61280, palico slots after the first | ⚠️ Experimental |
| *Check for updates* (version, changes, download, exe swapped, restart) | 🔎 Checked in a browser against a fake copy of the repository; download through `curl` checked against a local server; the first real update is from 1.1.1 to the next version |
| Base game quests: the 500 quests of the European game read and written back unchanged; `quest00.arc` / `quest01.arc` rebuilt **byte for byte** when nothing is edited; an edited quest read back from the rebuilt archive | ✅ Tests |
| Base game quests: the mod loaded by Citra and an edited quest played | ❔ **Not tried in the game yet** (Citra's mod folder is a standard feature; please report) |
| North American game (USA): same quest archives, same `romfs` apart from the system keyboard, same tables in the game's program as the European one | ✅ Compared file by file; 🔎 the editor with a US save and a US romfs checked by the tests and in a browser; not played by the author |
| `quesx00.arc` / `quesx01.arc` of mods, another mod's archives in Citra | 🔎 Tests with archives made from the game's (read, edited, installed under their own name, kept aside and put back); **not tried with a real mod**: please report |
| Phone notebook (Android app) | 🔎 The pages tested in a phone-sized browser loaded as the app loads them; the phone's `.mib` / `.cmib` files checked byte for byte against the PC editor's; the APK checked (signatures v1-v3, contents). **Not yet tried on a real phone**: please report |
| Install / remove of the mod, another mod's file kept aside, `.1BBFD18E` import / export / editing in place | 🔎 Tests and a browser with copies of the game files |
| *Previous versions*, *Clean Citra*, complete cleaner | 🔎 Tests on copies of real files and in a browser; the deletion of the editor's storage folder after it closes runs only on Windows (not tested on a real install) |
| Online play with other players | ❔ The game is not modified, so it should keep working when every player has the same quest (and the same mod files for base game quests); not tried |
| **Real 3DS**, the Japanese version (*MH4G*), Lime3DS / Azahar | ❔ Not tested by the author: please report |

Not possible without modifying the game (ROM hacking): new monsters, maps or items, or more than
3 × 40 event slots. Relic weapons and armor can be given as rewards, but what they turn into comes from
the save, not from the quest (see *Guide > Hidden parameters*).

## Advice

* **Back up first** (the `user` folder and your library), and again whenever you reach a quest you are
  proud of.
* **Quit the game before writing**, and restart it to see the change.
* **Start from an official quest on the same map** with similar monsters, then change a few things at
  a time and test in the game.
* Leave the **ID at 0 (Auto)**; use the picker's *Custom* view when you want to choose.
* Watch the **⚠ badge**: it warns about what can make the game refuse a quest.
* Use the **auto-fill** buttons and the **standard values** instead of typing raw numbers.
* Share quests as **`.mib`** files from the library (or `.cmib` for a collection), never the raw game files.
* For base game quests, change **one quest at a time** and test it before the next one; *Remove from
  Citra* brings the game back at once.

## Share your experience

This editor is maintained by one person who could not test everything. **Your feedback is what makes
it better.** Please:

* open an **Issue** for a bug, a crash or a quest that does not load (what you did, the editor version,
  Citra or 3DS, the ⚠ list of the quest), or for something unclear;
* start a **Discussion** to tell what you made, what you tested on real hardware, which settings behave
  differently from what the guide says, and which ideas you want;
* **share your quests** as `.mib` / `.cmib` files (only ones you created or changed: a quest copied
  unchanged from the game is Capcom's data).

**Please never attach game files** (ROM, `quest1`..`quest5`, `otomo1`, `user1`).

## Troubleshooting

| Problem | What to try |
|---|---|
| *Citra save not found* | Start MH4U once in Citra and quit it, then press the refresh button. Or *Settings > Citra folder > Browse*: Citra's user folder (portable Citra: the `user` folder next to it), its `sdmc` folder, or the folder that holds `quest1`..`quest5`. *Settings* lists the folders that were tried. |
| My quest is not in the game | Quit and restart the game after writing. Check *In-game quests*: is the quest in an event slot (`quest1`-`quest3`)? |
| *"You cannot accept this Quest data"* | Open the quest and fix what the ⚠ badge lists, write it again; if nothing is listed, give it another ID (picker, *Custom* view). |
| The game freezes when loading the quest | Restore the last backup (*In-game quests > Backups*), then start again from an official quest of the same map. |
| *No free slot* / no ID left | Clear one of your own quests in *In-game quests*, or replace it (*Replace*). Official quests stay locked. |
| An official quest is missing from the game | *In-game quests*: its slot shows *Original quest* when one of your backups still holds it. |
| My library is empty or wrong | *Restore library* (library page) lists the library backups; *Restore from a .cmib file...* for a file you kept. |
| *Check for updates* fails | *"certificate not trusted"* in 1.0.0 or 1.1.0: replace the exe by hand once (see [Updating](#updating)). Otherwise check the internet connection, or download the new version from the GitHub page (*Download ZIP*) and copy `MH4U Quest Editor.exe` over yours. The program's folder must be writable (not in *Program Files*). |
| The emulator-running warning stays | Close Citra / Lime3DS / Azahar completely (also from the system tray), then refresh. |
| A base game quest did not change | Press *Install in Citra* (the page says when Citra is not up to date), then restart the game. Check the title ID (*Settings*) against the title ID of your game in Citra (right-click > *Properties*). |
| The game crashes after a base game edit | *Base game quests > Remove from Citra* (or *Restore the original* for that quest, then *Install in Citra*). |
| *Base game quests* finds no game files | Dump the romfs from Citra (right-click the game > *Dump RomFS*), or choose the folder in *Settings > Game files (romfs)*; it must hold `loc\data\quest00.arc` and `quest01.arc` (or a mod's `quesx00.arc` / `quesx01.arc`). An extraction folder holding `EU\romfs` / `US\romfs` can be chosen as it is. |
| A mod's quests (`quesx`) are not shown | The page lists the archives it read. Put `quesx00.arc` / `quesx01.arc` in the romfs folder's `loc\data`, or install that mod in Citra first (`load\mods\<title id>\romfs\loc\data`), then refresh. |
| The phone app's file is not accepted on the PC | Use *Import* (library), not *Restore library*: *Import* adds the quests, *Restore* replaces the whole library. |
| A new version does not suit me | *Settings > Previous versions > Go back to...*, then restart. |
| I want everything back as it was | *Settings > Maintenance > Clean Citra* (oldest backup and mod files removed), or copy back your own copy of the `user` folder. To remove the editor itself: *Complete cleaner*. |

## Command line, tests and tools

The program is `MH4U Quest Editor.exe` with its runtime files, at the root. For developers, the
repository also holds the readable sources of the application (`source/`, an NW.js app: AngularJS 1.4,
Semantic UI, ES5 only, as the runtime is from 2016), the tests and the tools.

**Rebuild the exe** after a change in `source/` (Python 3, standard library only):

    python tools/build_exe.py

It keeps the NW.js runtime of `MH4U Quest Editor.exe` and replaces the application appended to it by the
content of `source/`. Raise the version in `source/package.json` and `source/app/utils/config.js` and add
it to `CHANGELOG.md` before you publish: *Check for updates* compares the version of `source/package.json`
on GitHub with the running one, shows the matching parts of the changelog, and downloads
`MH4U Quest Editor.exe` from the repository. `python tools/make_release.py` makes a zip of the program
alone (exe, runtime, documents) in `dist/`, for a GitHub release.

**Tests** (Node.js; the tests that read game files need a folder holding `quest1`..`quest5` and
`otomo1`, for example one of your game backups; nothing of the game is in the repository):

    node tests/run_all.js <folder with quest1..quest5 and otomo1> --romfs <romfs folder>

`test_core.js` (encryption and pack format, byte-for-byte rewrite), `test_mib_roundtrip.js` (every quest
read, exported and read again), `test_autoid.js` (automatic IDs against the real files),
`test_check.js` (quest check), `test_library_collections.js` (collections and library backups),
`test_updater.js` (versions, release notes, check of a downloaded exe, previous versions),
`test_arc.js` (ARC archives read and rebuilt byte for byte), `test_basegame.js` (base game quests: edits,
mod build, install / remove, Europe / USA / both, `quesx` archives, `.1BBFD18E` files),
`test_maintenance.js` (*Clean Citra*, complete cleaner), `test_notebook_shim.js` (the phone app's
encryption, SHA-1 and zlib against node's). Each part runs only with the files it needs.

**Interface tests and screenshots** (Python 3 with Playwright, Chrome): `tests/ui/serve.py` serves the
application to a browser with an in-memory copy of the game files (`tests/ui/shim.js` stands in for
NW.js), and `tests/ui/screenshots.py` walks through the main features and takes the pictures of
`docs/images/`; `tests/ui/test_update_ui.py` runs *Check for updates* against a fake repository and
`tests/ui/test_basegame_ui.py` the *Base game quests* page, *Previous versions* and *Maintenance*,
`tests/ui/test_us_ui.py` the North American game (save and romfs), and `tests/ui/test_mobile_ui.py` the
phone app's pages at a phone's size. See the top of each file.

**Android app:** `python3 tools/build_apk.py --keystore <your key>` builds
`android/MH4U-Quest-Notebook.apk` from `source/` and `android/` (see [android/README.md](android/README.md)).

**Game data:** `source/app/data/gamedata.js` holds the facts the editor needs (difficulty table, base
HP, DLC IDs and their monsters, official quest titles, statistics of the official quests). It was
computed from the author's copy of the game with the scripts of `tools/gamedata/` (see its README).

**Layout:** `app/utils/citra_core.js` (encryption and format of the game files), `citra.js` (finding
Citra, reading, planning and writing, backups), `mib.js` (quest format, import / export), `otb.js`
(palicos), `library.js` (library, collections, `.cmib`), `updater.js` (updates from GitHub, previous
versions), `arc_core.js` (ARC archives), `basegame.js` (base game quests and the Citra mod),
`maintenance.js` (*Clean Citra*, complete cleaner), `gamedata.js` + `data/gamedata.js` (game data,
auto-fill, quest check, IDs), `findbar.js` (Ctrl+F); `app/views/library/`, `editor/` (with
`editor_extras.js`), `game/` (*In-game quests*), `basegame/` (*Base game quests*), `guide/`,
`palico_editor/`, `settings/`;
`app/locales/citra_texts.js` (texts of this edition, English and French); `android/` (the phone app:
`web/shim.js` and `web/bridge.js` stand in for NW.js, `src/` is its small Android part). Technical notes on
the files and what was found in the game: [docs/RESEARCH.md](docs/RESEARCH.md). Status, known issues and
what is left to test: [docs/STATUS.md](docs/STATUS.md).

## Security, credits and licence

* **Security and legal:** [SECURITY.md](SECURITY.md). The editor is offline and only touches the folders
  listed above.
* **Credits:** the original **MH4U Custom Quest Editor** is by **dasding** (v2.1.5, MIT licence), with
  thanks from its author to Ina, MH-Slice, Knorr and Statyk, and translations by Hairo and Anthony
  (Spanish), Ina (French), lys1030 (Chinese), AxisXY (Italian) and dasding (German). Lists of the
  official quests from the [Monster Hunter Wiki](https://monsterhunterwiki.org/) and the
  [Monster Hunter Fandom wiki](https://monsterhunter.fandom.com/). Details in
  [THIRD_PARTY.md](THIRD_PARTY.md).
* **Licence:** MIT for the code and original files ([LICENSE](LICENSE)); the game and Capcom's artwork
  (the small pictures in `source/img/`) belong to Capcom and are not covered by it. Version history:
  [CHANGELOG.md](CHANGELOG.md).
