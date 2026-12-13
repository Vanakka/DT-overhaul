# DT overhaul

A mod for [Devices Tycoon](https://store.steampowered.com/app/2085660/) (Steam, game version 1.7.0). It overhauls the research screen, adds four helpers for playing, and makes the game keep your autosave setting. More changes will follow in future versions.

Questions, ideas or a problem with the mod? **[Join the Discord](https://discord.gg/UDVUxrD4cJ)**. The mod's maker is also on X: **[@Vanakka](https://x.com/Vanakka)**.

Jump to: [what each switch does, in pictures](#what-each-switch-does) · [install](#install) · [the helpers in detail](#the-helpers-while-playing) · [updates](#updates)

The research screen:

- **Device view**: pick a device (Smartphone, Laptop, Console, ...) in the list on the left and see every research item that device uses, from all categories at once, grouped by category.
- **Sections and counters**: available, not yet available and researched items are kept apart, with a count of each in the top bar.
- **Sorting**: the game's order, by cost, or by name.
- **Compact list**: short rows in place of the game's cards; one click switches between the two.

Helpers while playing; the first four are off until you switch them on, the last one is on from the start:

- **Auto-renew of research investing**: when a research investment has run out, the same amount is invested again for 30 days, if the money is there. The switch is in the research lab (bottom right, and in the investing window) and on the mod's settings page.
- **Quiet news**: news no longer stops the game with a window. It goes into a small box at the bottom right of the office, with three tabs: the news, what the company has spent, and what it has earned. A click on a tab opens its list. Reviews, awards, hints and anything with a choice still open their window.
- **Compact work counters**: the round counters at the top right of the designers', programmers' and engineers' offices are drawn a fifth smaller, and BUGS sits beside PROGRAMMING instead of below it, where the opened news list no longer covers it.
- **Start from a past model**: on the screen where a new smartphone gets its name, a second button copies the parts, features, package and design of one of your past smartphones. A part no longer on offer is replaced by the nearest one, and you are told which.
- **Keep the autosave setting**: the game forgets what you choose under Autosave and saves every 90 days again. With this your choice stays, and so do the start years you have unlocked.

The mod itself:

- **A page in the game's settings** (Settings → Mods → Device Tycoon Overhaul) to switch each part on and off, see the version, and look for updates. Two buttons at its top right open the Discord and the X account in your browser.
- **Updates from this repository**: the mod looks here for a newer version and uses it from the next start of the game.

On the research screen, prices, unlock rules and the purchase itself are the game's own; the mod only changes how the page is laid out. In the device view the game's "Research all → This tab" therefore covers everything listed for that device, from all categories; its window shows the number of levels and the cost before you confirm. The helpers are described [further down](#the-helpers-while-playing).

This is an unofficial mod. It is not made or supported by the game's developer. This repository contains none of the game's files; a few small functions of the mod are modelled on the game's own, so that what they draw fits in. The pictures below are screenshots of game version 1.7.0 with versions 1.8.0 to 1.10.0 of the mod; the company in them is made up. The game's artwork in them belongs to the game's developer and is not covered by the licence of this repository.

## What each switch does

Every part of the mod has its own switch on the mod's page in the game's settings (Settings → Mods → Device Tycoon Overhaul). This is how they are set after installing: the two for the research screen are on, and so is "Keep the autosave setting", which mends a fault of the game. The other four helpers are off. The switch in the last box, which looks for updates when the game starts, is on as well ([more on that](#updates)).

![The mod's page in the game's settings. Research page overhaul, Device list on the left and Keep the autosave setting are switched on; Auto-renew research investing, Quiet news, Compact work counters and Start from a past model are switched off. At the top right are the buttons Discord and @Vanakka.](docs/pictures/settings.jpg)

Each pair below shows the same place in the game with the switch off and on. Click a picture to see it in full size.

**Research page overhaul.** The research screen as it opens. Off: the game's page, one category at a time. On: everything one device uses on one page (here the smartphone), in short rows grouped by category, with a count of what is available, not yet available and researched. The game's categories and cards stay one click away.

| Off | On |
| --- | --- |
| ![Off: the game's research page, showing the items of the category General as cards](docs/pictures/research-page-overhaul-off.jpg) | ![On: the research page with a list of devices on the left and all research items for smartphones, grouped by category](docs/pictures/research-page-overhaul-on.jpg) |

**Device list on the left.** A part of the research page overhaul: while that is off, this switch does nothing. Here the overhauled page with consoles chosen. Off: the game's categories stay on the left, and small buttons above the items choose the device. On: the list on the left is the list of devices, as in the picture above.

| Off | On |
| --- | --- |
| ![Off: the game's categories on the left and a row of small device buttons above the items](docs/pictures/device-list-off.jpg) | ![On: the devices in the list on the left, with Consoles chosen](docs/pictures/device-list-on.jpg) |

**Auto-renew research investing.** The research lab on the day after an investment of $1,000,000 ran out. Off: the lab makes no more research points until you invest again by hand. On: the same amount was invested again by itself, a note says so, and the lab goes on (85 points instead of 82).

| Off | On |
| --- | --- |
| ![Off: the corner of the research lab with the switch for auto-renew off and 82 research points waiting](docs/pictures/auto-renew-off.jpg) | ![On: the same corner with the switch on, 85 research points waiting and the note that the investment was renewed for 1,000,000 dollars](docs/pictures/auto-renew-on.jpg) |

**Quiet news.** The day a piece of news comes in. Off: the game stops and shows it in a window until you press OK; which news does that is up to the game's own settings (Assistant notifications). On: the game keeps running, and the news is in the box at the bottom right.

| Off | On |
| --- | --- |
| ![Off: the office behind a news window with an OK button](docs/pictures/quiet-news-off.jpg) | ![On: the same office with nothing in front of it and the same news in a small box at the bottom right](docs/pictures/quiet-news-on.jpg) |

The box has three tabs. Each opens its list with a click:

| News | Expenses | Income |
| --- | --- | --- |
| ![The tab News opened: a list of news items, newest first, each with its date and the kind of device it is about](docs/pictures/quiet-news-opened.jpg) | ![The tab Expenses opened: a bank loan with the days left on top, below it what each month has cost, by kind](docs/pictures/quiet-news-expenses.jpg) | ![The tab Income opened: what each month has brought, by kind](docs/pictures/quiet-news-income.jpg) |

**Compact work counters.** The programmers' office with the list of quiet news open. Off: the list covers the counter BUGS. On: both counters are drawn a fifth smaller and stand side by side above it.

| Off | On |
| --- | --- |
| ![Off: the counter PROGRAMMING above the opened news list, which covers the counter BUGS](docs/pictures/compact-counters-off.jpg) | ![On: PROGRAMMING and BUGS side by side above the opened news list](docs/pictures/compact-counters-on.jpg) |

**Start from a past model.** The screen where a new smartphone gets its name, and below it what the new phone starts with in the editor. Off: the game's own button copies only the design of a past phone; every part starts again at the first entry of its list. On: a second button copies the parts as well, here the past phone's display resolution.

| Off | On |
| --- | --- |
| ![Off: the naming screen with the game's own button for past models, Copy the design of a past model](docs/pictures/past-model-off.jpg) | ![On: the same screen with a second button below it, Start from a past model: parts and design](docs/pictures/past-model-on.jpg) |
| ![Off: the editor with the first and lowest display resolution chosen; the phone costs 79 dollars to make](docs/pictures/past-model-editor-off.jpg) | ![On: the editor with the past phone's display resolution chosen; the phone costs 165 dollars to make](docs/pictures/past-model-editor-on.jpg) |

**Keep the autosave setting.** In both pictures 365 had been chosen under Autosave and applied, and then a company reached 2014, a later year than any company before it. Off: the game has forgotten the choice and saves every 90 days again. On: the choice is still there.

| Off | On |
| --- | --- |
| ![Off: the game's settings, showing 90 under Autosave](docs/pictures/keep-autosave-off.jpg) | ![On: the same page, showing 365 under Autosave](docs/pictures/keep-autosave-on.jpg) |

## Install

You need Windows and the game. There are two ways. Both run the same mod, and with both it gets its updates inside the game.

### Copy two files

Nothing else has to be installed, no file of the game is changed, and neither a game update nor Steam's "Verify integrity of game files" takes the mod away.

1. Download this repository (Code → Download ZIP) and unpack it anywhere.
2. Close the game.
3. Copy the two files in the folder `release\game-folder` into the game's folder, next to `Devices Tycoon.exe`. They are `DToverhaul_x64.ext.dll` and `DToverhaul.js`. To get to the game's folder: in Steam, right-click the game → Manage → Browse local files.
4. Start the game. The mod's page is under Settings → Mods → Device Tycoon Overhaul.

`DToverhaul.js` is the mod, as text. The DLL is a small program file that hands this text to the game's page each time the game starts; [further down](#how-it-works) it says how.

**If the mod does not show up**, look into `DToverhaul.log` in the game's folder. The DLL writes it anew at every start, and it says how far it came. If all went well it has a line that begins with "the mod runs", a few seconds after the start. If there is no such file at all, the DLL was not loaded: it is not in the right folder, or Windows or a virus scanner stopped it. It carries no paid signature, so a scanner may be wary of it, and "Smart App Control", on PCs where that is switched on, usually does not let such files run. The second way does without a DLL.

**To uninstall**, close the game and delete `DToverhaul_x64.ext.dll`, `DToverhaul.js` and `DToverhaul.log` from the game's folder.

### Or use the installer

This way writes the mod into the game's own file. It needs [Python](https://www.python.org/downloads/) 3.8 or newer; nothing else is installed, and all that is added to the game is text. It has to be repeated after every game update.

1. Download this repository (Code → Download ZIP) and unpack it anywhere.
2. Close the game.
3. In a terminal in the unpacked folder:

```powershell
python -I tools\install.py install "C:\Program Files (x86)\Steam\steamapps\common\Devices Tycoon"
```

Use your own game folder: in Steam, right-click the game → Manage → Browse local files. If Windows does not know the command `python`, type `py` instead.

This takes a few seconds on a fast drive and longer on a slow one. If the mod does not know the game's script yet, after a game update for example, the installer first looks for the functions the mod relies on. That can take a minute or two, and a line says so.

4. Start the game. The mod's page is under Settings → Mods → Device Tycoon Overhaul.

To see what is in the game file without changing anything:

```powershell
python -I tools\install.py status "C:\Program Files (x86)\Steam\steamapps\common\Devices Tycoon"
```

**What the installer does.** The game keeps its web content in one file, `www\assets.dat`. One of the files packed into it is the game's script. The installer adds one block of text, the loader (`release/loader.js`), to the end of that script. Nothing else changes. It writes the new `assets.dat` next to the old one, reads it back, compares it with the old one member by member, and only then puts it in place. It needs about 1.5 GB of free disk space while it works, and refuses to run while the game is open.

**After a game update.** When Steam updates the game or verifies its files, it replaces `www\assets.dat` and the loader is gone. Run the install command again.

**To uninstall:**

```powershell
python -I tools\install.py uninstall "C:\Program Files (x86)\Steam\steamapps\common\Devices Tycoon"
```

This takes the loader out again and gives back `assets.dat` exactly as it was. Steam's "Verify integrity of game files" does the same.

### Good to know, for both ways

**Both at once.** If the loader is already in the game's file, you can copy the two files as well and need not uninstall anything first. The mod does not start twice: the files in the game's folder are used, and the loader in the game's file stays silent. Delete the two files, and it takes over again; if it is an older one, it first fetches the newest version again, which then runs from the next start on.

**When the game itself changes.** If a game update changed the game's research screen, the mod notices at the start of the game and stays switched off rather than guess; the page in the settings says so. It comes back with a version of the mod made for the new game version. The helpers are stricter: they work only with the exact game build they were made for, so after any game update they stay off until a version of the mod for that build is out.

**What stays after uninstalling.** What the mod keeps in the game's local storage stays there (keys starting with `dtmod.`, `dt.researchOverhaul` and `dt.overhaul.game`): your choices, a few hundred bytes, and the last package it downloaded, if it has ever updated itself, about 210 KB. In the game's own settings file your autosave choice stays as one more entry beside the campaign progress ([why there](#keep-the-autosave-setting)); the game passes over it and drops it the next time it writes that progress. None of this does anything without the mod.

**Other mods.** [BetterDT](https://github.com/JelenXP/BetterDT) is installed the same way, with a DLL of its own. The two DLLs do not get in each other's way in tests with a stand-in for BetterDT's. How the two mods get along inside the game has not been tried.

### Coming from an earlier version

**1.3.0 and later**: install this version either way; nothing has to be taken out first. The installer replaces the old loader with the new one. This also goes for 1.3.0, when the mod was called "Research page overhaul". That version cannot update itself to this one, because the mod's name and address changed.

**1.0 to 1.2**: those versions were written into the game's script itself and cannot be taken out by a tool. Let Steam restore the file first ("Verify integrity of game files") and then install, either way. The installer can also build from an untouched copy of the file, if you have one:

```powershell
python -I tools\install.py install "<game folder>" --original "<untouched assets.dat>"
```

## The helpers while playing

The first four are switched off until you switch them on. The last one, which mends a fault of the game, is on from the start. Each can be switched on and off at any time. They work with game build 1.7.0 only; with any other build they are not available and the mod's settings page says so.

### Auto-renew of research investing

In the research lab you can invest 1 to 25 million for 30 days, and the game makes you buy it again by hand every time it runs out. With auto-renew on:

- On the first day after an investment has run out, the same amount is invested again for 30 days. No day is lost in between.
- It does what the game's own invest button does: the amount leaves your budget, and the game's cash sound, its post in the social feed and its entry under research in the finance statistics follow. A note at the bottom right says "Research investing renewed"; with quiet news on, the news box says it.
- Without enough money nothing is bought. One note says so, and the mod tries again every day until the money is there.
- It only repeats. The first investment and its amount are yours.
- To change the amount, switch auto-renew off, let the running investment end, invest the new amount, and switch it on again. The game does not open its investing window while an investment is running.

The switch is at the bottom right of the research lab, in the investing window under the amounts, and on the mod's settings page. All three are the same switch.

### Quiet news

The game announces many pieces of news (a new technology, a new connector, ...) in a window that stops time until you press OK. At high game speed that is a window every few seconds. With quiet news on:

- News arrives on the day it happens, and the game keeps running. Several items due on the same day all arrive.
- In an office it goes into the **news box**: one small card at the bottom right, where the game's notes are. It shows the newest item, what kind of device it is about and its date. It is always the same size, so news never piles up over the office, at any game speed.
- Below the item are three tabs. **News** says how many items have come in since you last looked; **Expenses** and **Income** say what this month has cost and brought so far.
- A click on a tab opens its list, the newest first. The game keeps running while a list is open. Another tab changes the list; the same tab, a click anywhere else or Esc closes it. A yellow dot marks the news that has come in since you last looked, and in the other two lists the kinds the box has told you of since then.
  - News: the game's last 50 news items, each with its date and kind of device. "All news" below the list leads to the game's own news page.
  - Expenses and Income: what the company has spent and earned, month by month for up to two years and by kind (salaries, taxes, research, device sales, operating systems and so on). A bank loan that is still open stands on top of the expenses, with the days left to pay it back. "Finances" below the list leads to the game's own page with the company's finances.
- What the game tells you about money goes into the box too: the monthly earnings from operating systems, software, investments and stores, taxes, salaries, the fee for a production contract, a loan the bank takes back, and research investing that renews itself. It stands on the card for a few seconds (two at a time, a third one waits), its tab lights up, and the sum is in that tab's list.
- All other notes stay notes. "Game saved", say, or that there is not enough money to renew an investment, sits above the box; a new batch of a device is announced where the game always does that, below its list of the devices on sale.
- The box is there in the offices, where the game's days pass. While a window of the game is open or a device is being put together, the days stand still and the box is out of the way.
- The box keeps nothing of its own. The news is the game's own news list, and the sums are the game's own record of its finances. So the lists are there as soon as a save is loaded, also for the time before the mod was installed.
- One thing in that record is put right along the way. The game writes the four monthly earnings from operating systems, software, investments and stores down as "Other". While quiet news is on they are written down as what they are, so the box and the game's Finances page both name them. What was written down as "Other" before stays that way.
- Windows that are not news are left alone: reviews, awards, events with a choice, the bank, tutorial hints.
- Fixed in 1.6.0: on up to six days of a game (the first is 16.09.2008 of a game begun in 2008) the game's timeline has an entry the game itself does nothing with. Version 1.5.0 kept asking the game about it and so put forty empty entries into the game's news list on such a day; the game's news page hides empty entries, but they pushed real news out of its list of fifty. 1.6.0 asks once. A save that went through such a day with 1.5.0 needs nothing done: the empty entries leave the list by themselves as news comes in, and the news box passes over them.

The game's own Settings → Assistant notifications can also switch news windows off, item by item. Quiet news does not change those switches. While it is on, news whose window is switched off there arrives the same way on its day too.

If the news box runs into an error it takes itself out, and news shows as notes again. If the error has to do with money, only the tabs Expenses and Income go. The mod's settings page says so, and switching quiet news off and on again retries.

### Compact work counters

In the designers', programmers' and engineers' offices the work that is left stands in round counters at the top right: DESIGN, PROGRAMMING and BUGS, CREATING A BATCH. In the programmers' office BUGS sits below PROGRAMMING, and the opened news list of quiet news covers it. With compact work counters on:

- Every counter is drawn a fifth smaller, its number and its label included.
- In the programmers' office BUGS sits beside PROGRAMMING instead of below it, both a little higher. The opened news list covers neither.
- The orbs that fly to PROGRAMMING and BUGS end where those counters are drawn now. How many there are, how big they are and how fast they fly stays the game's.
- Only the picture changes. The mod sets its places and sizes just before each picture is drawn and puts the game's back right after it, so the game's own animations, its counting and a saved game never see them.
- Switching it off gives the game's counters back at once.

It works in all eight levels of the three offices and in all of the game's languages; the two labels of the programmers' office stay apart in each. The switch is on the mod's settings page. If the counters are not built the way the mod knows them, it does not touch them and switches itself off, and the settings page says so.

### Start from a past model

When you begin a new smartphone, the game offers to copy the design of a past one: its shape, its colours, its logo. The parts begin at the first entry of their lists every time. With this switched on there is a second button below the game's own one, on the screen where the phone gets its name: "Start from a past model: parts and design". It appears once there is a past smartphone to start from; until then the game's own row says "No past models yet".

- It opens a list of your past smartphones, the newest first, with every version of a line-up by itself. The one you pick becomes the start of the new phone.
- What is copied: the parts, the features that are on or off, the operating system, the package and the design. Name and price stay yours to choose, the game works out anew what the phone costs to make, and everything can still be changed in the editor.
- A part that is no longer on offer is replaced by the nearest one you could choose yourself today. For a chip that is the one with the closest figures: from the same maker if it still has any on offer, otherwise from any of them. A window then lists each replaced part, with what it was and what it is now.
- The operating system is the same version, or the nearest one of the same system that is still offered. If the whole system is gone it is another one, if possible one you have a licence for. Without a valid licence the game will not create the phone, so the window tells you if there is none.
- A processor of your own comes back as it was. Of your own operating system the newest version is taken, as everywhere in the editor. Of your own headphones the newest are taken too: the game does not keep which ones a phone had. If they came out after that phone, the window says so. Bought headphones are the same ones, except for the first pair on the list (Nokya WH-205): the game keeps that one exactly as it keeps "none", so you have to put it in again.
- "Change" takes another phone, "Undo" brings back what was there before the first copy on this screen. Once you have been in the editor there is no "Undo" for that copy any more, only "Change".

So far it is there for smartphones only. In a line-up of several versions the button belongs to the first one; the others go on from the version before, as they always do. The switch is on the mod's settings page.

After a copy the mod compares every part with what it should be. If something did not come out right, the phone is put back as it was before, the screen says so, and this helper switches itself off; the settings page gives the reason.

### Keep the autosave setting

Under Settings → General → Autosave you choose after how many game days the game saves by itself, or that it never does. The game keeps this choice in the same place as your campaign progress: the latest year any of your companies has reached, which unlocks the later start years for a new company, and your achievements. There is room for one of the two, so each wipes out the other:

- The choice is gone and the game saves every 90 days again when a company reaches a later year than any before it, when you earn an achievement for the first time, and when you open the screen for a new company while there is a saved game past 2008. This is not as rare as it sounds. Pressing Apply has wiped out the progress, so the game counts from 2008 again, after its next start at the latest, and then the first day of any company past 2008 is a later year than any before it. With achievements earned on Steam, beginning or loading any game is usually enough.
- The progress is gone from the game's settings file when you press Apply in the settings, whatever you changed there. The game then works the year out again from your saved games. If the company that had got furthest is no longer among them, start years that were unlocked are locked again.

With this switched on, both stay. The mod puts your choice into the text of the progress as one more entry. The game keeps that text in its settings file, as it always did, and passes over the entry it does not know. The mod keeps no copy of either.

- What the game had already forgotten before the mod was there cannot be brought back: set Autosave once more after installing.
- Nothing else about the settings or about saving changes.
- Switched off, or without the mod, the game does what it always did: it finds its progress and saves every 90 days.

It is the one helper that is on from the start, because it only mends a fault, and whoever is hit by that fault would hardly know to look for a switch. The switch is on the mod's settings page. Should this helper run into an error, it switches itself off, the game's own way is back, and the settings page gives the reason.

## Updates

A few seconds after the game has started, and at most once every ten minutes, the loader fetches

`https://raw.githubusercontent.com/Vanakka/DT-overhaul/main/release/latest.json`

If that names a newer version, it downloads the package (`release/dt-overhaul-<version>.json`, about 210 KB), checks it, and keeps it in the game's local storage. The new version is used from the next start of the game. "Check now" on the mod's settings page does the same on request, and the switch below it turns the automatic check off.

What is sent: two plain downloads from GitHub. Nothing about you, your save or your game is sent. GitHub sees your IP address, as with any download.

What is accepted: only a package signed with this mod's key. The public half of the key is in the loader (`src/public-key.json`); the signature is checked when the package is downloaded and again every time the game starts. A package that is not signed, was changed, is older than what is running, or is too large is thrown away. A downloaded package that fails to start is marked and never used again, and the version built into the loader runs instead. The same goes for one whose research page fails while you play, from the next start of the game on. A helper that fails only switches itself off.

Updates cover the mod's package only. A change to the loader itself has to be installed: copy `DToverhaul.js` again, or run the installer again.

## How it works

- **Loader** (`src/host.js`, built into `release/loader.js`): a small block that runs at the end of the game's script. Either the installer puts it there, or the DLL and the starter see to it at each start. It starts the package built into it or a newer downloaded one, and looks for updates. By itself it changes nothing of the game.
- **DLL** (`src/dll/`, built into `release/game-folder/DToverhaul_x64.ext.dll`): the game is made with Construct 3, whose program loads every file next to it that ends in `.ext.dll`; the game's Steam connection is one of those. The page of the game is shown by WebView2, Microsoft's browser window for programs, and WebView2 can be given a script that runs before the page's own. Construct gives its extensions no access to WebView2, so the DLL takes the place of one function the program looks up while it starts, and then of the WebView2 functions that make the page, for a fraction of a second each, and puts the originals back. It gives WebView2 the text of `DToverhaul.js`, and later asks the page once or a few times how the mod is, for the log. It changes no file, writes only `DToverhaul.log`, and sends nothing. If `DToverhaul.js` is missing or damaged, the game starts without the mod. This way in was learned from [BetterDT](https://github.com/JelenXP/BetterDT) by JelenXP (MIT License); the code is this mod's own.
- **Starter** (`src/starter.js`, built with the loader in it into `release/game-folder/DToverhaul.js`): waits until the game's script has been loaded, and then lets the game's engine run the loader with the action it has for that (Browser: Execute JavaScript). The loader then sees the game's functions as if it stood at the end of the game's script.
- **Package** (`src/pack/`, built into `release/dt-overhaul-<version>.json`): the mod. It does not replace the game's functions. It puts its own in front of six of them (four of the research page, two of the settings screen), calls the originals and rearranges what they drew. Switching the mod off puts the originals back.
- **Auto-renew and quiet news** hang on one more function, one the game calls once per game day. The mod's function calls the game's first and then does the day's work of whichever of the two is on. It is only there while one of them is switched on; with both off the game's function is back in its place. The switch in the research lab is an element of the mod's own, laid over the game's picture and moved with it. So is the news box: it is placed by the function the game places its own notes with, it reads the game's news list and the game's record of its finances and keeps neither of its own, and its links "All news" and "Finances" set the same values the icons in the office's bar set. "Finances" goes straight to the page with the statistics, which the icon reaches by way of the page with the perks.
- **Money in the news box**: while quiet news is on, two functions of the mod also stand in front of the two the game shows its notes with (the second one puts them below the list of the devices on sale). A note about money goes into the box, every other note to the game's function as it came. For the four monthly earnings the mod calls the function with which the game itself writes into the record of its finances: the game means to find those four out by itself, but looks for them in variables that only its event sheets can see. It then has the game put that record where a save takes it from, which the game does only once a day, before those four.
- **Compact work counters** hang on no function of the game. They listen to two events the game's engine offers to scripts: the last step of a frame before its picture is drawn, and the end of a screen. In the first the mod writes the drawn place and size of the counters' parts, and the drawn place of each orb on its way to a counter that was moved, and it writes the game's values back as soon as the picture is drawn. A value somebody else changed in the meantime is left as they set it. The font sizes of a counter's two texts are set once per screen and put back when the screen ends or the switch goes off. The counters' parts are found by the ids they have in the game's data file, and their places and font sizes are compared with what the mod expects before anything is drawn differently.
- **Start from a past model** puts the mod's function in front of the one that draws the game's "Copy the design of a past model" button, while it is switched on. The parts are not written into the phone one by one. The mod calls the function with which the game itself puts its editor back to the start, and hands it the past phone's parts in place of the defaults; the editor's lists, the names of the parts, the licence and the costs then follow by the game's own code. The design is copied by the game's own function for that.
- **Keep the autosave setting** puts the mod's functions in front of three of the game's while it is switched on: the one that reads the choice, the one that writes the progress down, and the one behind Apply. All three still do their own work. The first is asked what a choice stands for, so only what the game itself knows as one counts; around the other two the mod adds the choice to the text of the progress, before the game writes its settings file.
- **Check before connecting**: when the game starts, the package compares the text of every function of the game's research page (73 in game version 1.7.0) and of the twelve settings functions it relies on with what was recorded for the game versions it was made for (`src/needs/`). If anything differs, that part of the mod is not connected. For the helpers it compares 72 more functions, and also the game's version and export date: they read and write game data (the game's settings, the budget, the record of the finances, the bank loans, the investment, the news list, the queues of news and windows, the parts of the offices' counters, the company's smartphones and the lists of the editor) whose layout is not part of the script, so they are only connected to the exact game build they were tried with.
- **If something goes wrong while playing**: an error inside the mod puts the game's own functions back at once and the page is drawn again by the game alone. The settings page says what happened; switching the mod on again retries. A helper that runs into an error switches itself off the same way, without touching the other helpers or the game's day. The news box is one step smaller still: an error in it takes only the box out, and quiet news goes on with notes; an error in its tabs about money takes only those two out.

## For whoever maintains this

Needs Python 3.8+ and Node 18+, and for the DLL Microsoft's C++ compiler.

```
VERSION                     version of the package
docs/pictures/              the screenshots in this README
src/pack/*.js               the package's sources, put together in file-name order
src/host.js                 the loader (a template; build.py fills it in)
src/starter.js              the starter (a template; build.py puts the loader into it)
src/dll/                    the DLL: its source, its version, what Windows shows under Properties
src/needs/<game>.json       per game version: names, lengths and checksums of the game's functions the mod depends on,
                            and the version, export date and checksum of the game's data file
src/public-key.json         public half of the signing key
release/                    what players and the loader fetch: loader.js, latest.json, the packages
release/game-folder/        the two files a player copies into the game's folder
tools/build.py              needs | pack | host | starter | dll
tools/install.py            status | install | uninstall
tools/gamefile.py           the game's container format and the mod's id, shared by both
tools/sign.mjs              keygen | sign | verify
tools/selftest.py           tries the installer on a small made-up game file, and compares release/game-folder with the sources
```

**A new version of the mod.** Change `src/pack`, raise `VERSION`, then:

```powershell
python -I tools\build.py pack --key <your private key .pem>
python -I tools\build.py host --pack release\dt-overhaul-<version>.json --base https://raw.githubusercontent.com/Vanakka/DT-overhaul/main/release/ --repo Vanakka/DT-overhaul
python -I tools\build.py starter
```

Commit `release/` and push to `main`. Players get the package at their next check; new installs get it built into the loader. The DLL stays as it is. A package that was published is never changed afterwards: raise the version instead.

**A new version of the game.** Take the untouched `www\assets.dat` of the new version and record it:

```powershell
python -I tools\build.py needs --assets <untouched assets.dat> --game <game version> --research-from "var _container17=null,_onResearch=null" --research-to "var CFG3="
```

The two texts mark the start and the end of the research-page code in the game's script. The game's script is a bundle, and the numbers at the end of names such as `_container17` or `_buildCard3` can shift from one game version to the next; if they did, the command says which names it cannot find, and the names in `src/pack` (and the two marks) have to be brought in line before a new package is built. The command also reads the version and export date out of the game's data file, which the helpers check before they connect. Only names, lengths, checksums and those two values are stored, never the game's text.

**The DLL.** It only hands over a text, so a new version of the mod needs no new DLL. After a change in `src/dll`, raise the version in `src/dll/version.h` and run

```powershell
python -I tools\build.py dll
```

It needs the part "Desktop development with C++" of Visual Studio or of its free Build Tools. The same compiler and Windows SDK make the same file again, byte for byte, so anyone can check that the DLL in `release/game-folder` comes from this source: it was built with compiler 14.50.35717 and SDK 10.0.26100.0, the command prints both, and its SHA-256 for comparison.

**The key.** `tools/sign.mjs keygen` makes a key pair. The private half must never be in this repository. Whoever has it can publish code that runs in every player's game, and without it no update can be published: the only way on is a new key, a new loader, and everybody installing again.

**Tests.** `python -I tools\selftest.py` checks the installer against a made-up game file, and that the two files in `release/game-folder` belong to the current sources. Changes to the package, the starter and the DLL are checked against the game's own research and settings code in a local test bench, which uses the game's files and is therefore not part of this repository.
