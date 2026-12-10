# DT overhaul

A mod for [Devices Tycoon](https://store.steampowered.com/app/2085660/) (Steam, game version 1.7.0). So far it overhauls the research screen:

- **Device view**: pick a device (Smartphone, Laptop, Console, ...) in the list on the left and see every research item that device uses, from all categories at once, grouped by category.
- **Sections and counters**: available, not yet available and researched items are kept apart, with a count of each in the top bar.
- **Sorting**: the game's order, by cost, or by name.
- **Compact list** next to the game's cards.
- **A page in the game's settings** (Settings → Mods → Device Tycoon overhaul) to switch the research page overhaul or the device list on and off, see the version, and look for updates.
- **Updates from this repository**: the mod looks here for a newer version and uses it from the next start of the game.

Prices, unlock rules and the purchase itself are the game's own. The mod only changes how the page is laid out.

This is an unofficial mod. It is not made or supported by the game's developer, and this repository contains none of the game's code or assets.

## Install

You need Windows, the game, and [Python](https://www.python.org/downloads/) 3.8 or newer. Nothing else is installed.

1. Download this repository (Code → Download ZIP) and unpack it anywhere.
2. Close the game.
3. In a terminal in the unpacked folder:

```powershell
python -I tools\install.py install "C:\Program Files (x86)\Steam\steamapps\common\Devices Tycoon"
```

Use your own game folder: in Steam, right-click the game → Manage → Browse local files.

4. Start the game. The mod's page is under Settings → Mods → Device Tycoon overhaul.

To see what is in the game file without changing anything:

```powershell
python -I tools\install.py status "C:\Program Files (x86)\Steam\steamapps\common\Devices Tycoon"
```

### What the installer does

The game keeps its web content in one file, `www\assets.dat`. One of the files packed into it is the game's script. The installer adds one block of text, the loader (`release/loader.js`), to the end of that script. Nothing else changes.

It writes the new `assets.dat` next to the old one, reads it back, compares it with the old one member by member, and only then puts it in place. It needs about 1.5 GB of free disk space while it works, and refuses to run while the game is open.

### After a game update

When Steam updates the game or verifies its files, it replaces `www\assets.dat` and the loader is gone. Run the install command again.

If the update changed the game's research screen, the mod notices at the start of the game and stays switched off rather than guess; the page in the settings says so. It comes back with a version of the mod made for the new game version.

### Uninstall

```powershell
python -I tools\install.py uninstall "C:\Program Files (x86)\Steam\steamapps\common\Devices Tycoon"
```

This takes the loader out again and gives back `assets.dat` exactly as it was. Steam's "Verify integrity of game files" does the same.

The mod's choices stay in the game's local storage (keys starting with `dtmod.` and `dt.researchOverhaul`); they are a few hundred bytes and do nothing without the mod.

### Coming from an earlier version

**1.3.0** (when the mod was called "Research page overhaul"): run the install command of this version. It replaces the old loader with the new one. The old loader cannot update itself to this version, because the mod's name and address changed.

**1.0 to 1.2**: those versions were written into the game's script itself and cannot be taken out by a tool. Either let Steam restore the file first ("Verify integrity of game files") and then install, or give the installer an untouched copy of the file to build from:

```powershell
python -I tools\install.py install "<game folder>" --original "<untouched assets.dat>"
```

## Updates

A few seconds after the game has started, and at most once every ten minutes, the loader fetches

`https://raw.githubusercontent.com/Vanakka/DT-overhaul/main/release/latest.json`

If that names a newer version, it downloads the package (`release/dt-overhaul-<version>.json`, about 70 KB), checks it, and keeps it in the game's local storage. The new version is used from the next start of the game. "Check now" on the mod's settings page does the same on request, and the switch above it turns the automatic check off.

What is sent: two plain downloads from GitHub. Nothing about you, your save or your game is sent. GitHub sees your IP address, as with any download.

What is accepted: only a package signed with this mod's key. The public half of the key is in the loader (`src/public-key.json`); the signature is checked when the package is downloaded and again every time the game starts. A package that is not signed, was changed, is older than what is running, or is too large is thrown away. A downloaded package that fails to start, or fails later, is marked and never used again; the version built into the loader runs instead.

Updates cover the mod's package only. A change to the loader itself needs the installer again.

## How it works

- **Loader** (`src/host.js`, built into `release/loader.js`): a small block at the end of the game's script. It starts the package built into it or a newer downloaded one, and looks for updates. By itself it changes nothing of the game.
- **Package** (`src/pack/`, built into `release/dt-overhaul-<version>.json`): the mod. It does not replace the game's functions. It puts its own in front of six of them (four of the research page, two of the settings screen), calls the originals and rearranges what they drew. Switching the mod off puts the originals back.
- **Check before connecting**: when the game starts, the package compares the text of every function of the game's research page (73 in game version 1.7.0) and of the twelve settings functions it relies on with what was recorded for the game versions it was made for (`src/needs/`). If anything differs, that part of the mod is not connected.
- **If something goes wrong while playing**: an error inside the mod puts the game's own functions back at once and the page is drawn again by the game alone. The settings page says what happened; switching the mod on again retries.

## For whoever maintains this

Needs Python 3.8+ and Node 18+.

```
VERSION                     version of the package
src/pack/*.js               the package's sources, put together in file-name order
src/host.js                 the loader (a template; build.py fills it in)
src/needs/<game>.json       per game version: names, lengths and checksums of the game's functions the mod depends on
src/public-key.json         public half of the signing key
release/                    what players and the loader fetch: loader.js, latest.json, the packages
tools/build.py              needs | pack | host
tools/install.py            status | install | uninstall
tools/gamefile.py           the game's container format and the mod's id, shared by both
tools/sign.mjs              keygen | sign | verify
tools/selftest.py           tries the installer on a small made-up game file
```

**A new version of the mod.** Change `src/pack`, raise `VERSION`, then:

```powershell
python -I tools\build.py pack --key <your private key .pem>
python -I tools\build.py host --pack release\dt-overhaul-<version>.json --base https://raw.githubusercontent.com/Vanakka/DT-overhaul/main/release/ --repo Vanakka/DT-overhaul
```

Commit `release/` and push to `main`. Players get the package at their next check; new installs get it built into the loader. A package that was published is never changed afterwards: raise the version instead.

**A new version of the game.** Take the untouched `www\assets.dat` of the new version and record it:

```powershell
python -I tools\build.py needs --assets <untouched assets.dat> --game <game version> --research-from "var _container17=null,_onResearch=null" --research-to "var CFG3="
```

The two texts mark the start and the end of the research-page code in the game's script. The game's script is a bundle, and the numbers at the end of names such as `_container17` or `_buildCard3` can shift from one game version to the next; if they did, the command says which names it cannot find, and the names in `src/pack` (and the two marks) have to be brought in line before a new package is built. Only names, lengths and checksums are stored, never the game's text.

**The key.** `tools/sign.mjs keygen` makes a key pair. The private half must never be in this repository. Whoever has it can publish code that runs in every player's game, and without it no update can be published: the only way on is a new key, a new loader, and everybody installing again.

**Tests.** `python -I tools\selftest.py` checks the installer against a made-up game file. Changes to the package are checked against the game's own research and settings code in a local test bench, which uses the game's files and is therefore not part of this repository.
