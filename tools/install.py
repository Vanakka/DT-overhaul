#!/usr/bin/env python3
"""install.py - put the mod's loader into the game, take it out again, or say what is there.

  python -I install.py status    <game folder> [--hash]
  python -I install.py install   <game folder> [--original <untouched assets.dat>] [--loader <loader.js>]
  python -I install.py uninstall <game folder>

<game folder> is the folder with "Devices Tycoon.exe". The one file that is changed is
www/assets.dat in it. Close the game first.

install adds the loader (release/loader.js) to the end of the game's script, which is one of the
files packed into www/assets.dat. Nothing else in that file changes. The new file is written next
to the old one, read back and compared with it member by member, and only then put in its place.
uninstall takes exactly that block out again, which gives back the file as it was before.

--original: needed once if a version of this mod before 1.3 is in the file. Those were written
into the game's script itself and cannot be taken out again; the new file is then made from the
untouched assets.dat you give here (a copy you kept, or let Steam restore it with "Verify integrity
of game files" and install without --original).

Steam replaces www/assets.dat when the game is updated or its files are verified. The loader is
gone then: run install again.

Needs Python 3.8 or newer and nothing else. About 1.5 GB of free disk space is needed while it works.
"""
import argparse
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.dont_write_bytecode = True
import gamefile  # noqa: E402

ROOT = os.path.dirname(HERE)
NEEDS_DIR = os.path.join(ROOT, "src", "needs")
MOD_ID = gamefile.MOD_ID
TMP_SUFFIX = ".dtmod-new"


def exact_build(base_js):
    """The recorded game build whose untouched script is exactly `base_js`, or None."""
    digest = hashlib.sha256(base_js.encode("utf-8")).hexdigest()
    for b in builds():
        if b.get("script", {}).get("sha256") == digest:
            return b["game"]
    return None


def fail(message):
    raise SystemExit("error: " + message)


def locate(path):
    """The assets.dat meant by `path`: the game folder, its www folder, or the file itself."""
    path = os.path.abspath(path)
    for candidate in (os.path.join(path, "www", "assets.dat"), os.path.join(path, "assets.dat"), path):
        if os.path.isfile(candidate):
            return candidate
    fail("no www/assets.dat found at " + path)


def game_dir_of(assets):
    """The folder with the game's program, if `assets` lies in a game folder."""
    www = os.path.dirname(assets)
    if os.path.basename(www).lower() != "www":
        return None
    return os.path.dirname(www)


def running_programs(game_dir):
    """Names of programs from the game folder that are running right now (Windows only)."""
    if not game_dir or os.name != "nt":
        return []
    try:
        exes = {n.lower() for n in os.listdir(game_dir) if n.lower().endswith(".exe")}
        if not exes:
            return []
        r = subprocess.run(["tasklist", "/FO", "CSV", "/NH"], capture_output=True, text=True, timeout=30)
        names = {line.split('","')[0].strip('"').lower() for line in r.stdout.splitlines() if line.startswith('"')}
        return sorted(exes & names)
    except Exception:
        return []


def builds():
    """The game builds the mod was made for: [{game, script: {bytes, sha256}, research: {...}, menu: {...}}]."""
    out = []
    if os.path.isdir(NEEDS_DIR):
        for n in sorted(os.listdir(NEEDS_DIR)):
            if n.endswith(".json"):
                with open(os.path.join(NEEDS_DIR, n), "r", encoding="utf-8") as f:
                    out.append(json.load(f))
    return out


def progress(label):
    """A callback (done, total) that shows a percentage, on a terminal only."""
    if not sys.stdout.isatty():
        return None
    last = [-1]

    def show(done, total):
        pct = 100 if not total else int(done * 100 / total)
        if pct != last[0]:
            last[0] = pct
            sys.stdout.write("\r%-9s %3d%%" % (label, pct))
            sys.stdout.flush()
    return show


def end_progress(label, text):
    sys.stdout.write(("\r" if sys.stdout.isatty() else "") + "%-9s %s\n" % (label, text))
    sys.stdout.flush()


class Script:
    """The game's script as it is in one assets.dat, taken apart: the game's own part, the loader
    block if there is one, and whether an older version of the mod is patched in."""

    def __init__(self, assets):
        self.assets = assets
        self.raw = gamefile.read_script(assets)
        try:
            self.js = self.raw.decode("utf-8")
        except UnicodeDecodeError:
            fail("the game's script in %s is not UTF-8 text" % assets)
        self.base, self.block = gamefile.split_loader(self.js)
        self.info = gamefile.loader_info(self.block) if self.block else None
        self.old = gamefile.OLD_PATCH in self.base

    def describe(self):
        if self.block:
            note = "" if self.info["id"] == MOD_ID else \
                   " - this mod under its earlier name; install replaces it" if self.info["id"] in gamefile.EARLIER_IDS else \
                   " - not this mod's"
            return "loader of %s (level %d), built-in pack %s%s" % (self.info["id"], self.info["level"], self.info["version"], note)
        if self.old:
            return "a version of the mod before 1.3 is written into the game's script"
        return "not installed"


def loader_from(path):
    try:
        with open(path, "rb") as f:
            block = f.read().decode("ascii")
    except FileNotFoundError:
        fail("there is no %s (build it with tools/build.py host, or give --loader)" % path)
    except UnicodeDecodeError:
        fail("%s is not plain ASCII text; this is not a loader built by tools/build.py" % path)
    block = block.replace("\r\n", "\n")
    if block.count(gamefile.BEGIN) != 1 or block.count(gamefile.END) != 1 or not block.startswith(gamefile.BEGIN) \
            or not block.rstrip("\n").endswith(gamefile.END):
        fail("%s is not a loader built by tools/build.py" % path)
    info = gamefile.loader_info(block)
    if info["id"] != MOD_ID:
        fail("%s is the loader of another mod (%s)" % (path, info["id"]))
    m = re.search(r'\bBASE = ("(?:[^"\\]|\\.)*")', block)
    return block.rstrip("\n") + "\n", info, (json.loads(m.group(1)) if m else "?")


def fit_lines(base_js):
    """What the mod will find when the game starts with this script."""
    known = builds()
    exact = exact_build(base_js)
    lines = ["game      the game's own script is exactly that of game build " + exact if exact
             else "game      the game's own script is not one that was recorded for the mod"]
    for group, what in (("research", "research page"), ("menu", "settings page"), ("play", "helpers while playing")):
        game, miss = gamefile.check_fit(base_js, [{"game": b["game"], "fns": b.get(group, {})} for b in known])
        if game:
            lines.append("          %s: fits game build %s" % (what, game))
        else:
            lines.append("          %s: NOT a game build the mod was made for (%d functions differ: %s%s)"
                         % (what, len(miss), ", ".join(miss[:6]), ", ..." if len(miss) > 6 else ""))
            lines.append("          -> the mod's page will not be in the game's settings" if group == "menu"
                         else "          -> the mod keeps this part switched off until a version for this game build is out")
    return lines


def cmd_status(args):
    assets = locate(args.game)
    s = Script(assets)
    print("file      %s  (%s bytes)" % (assets, format(os.path.getsize(assets), ",")))
    print("mod       " + s.describe())
    if s.old and not s.block:
        print("          it cannot be taken out by this tool; `install --original <untouched assets.dat>` replaces it")
    else:
        for line in fit_lines(s.base):
            print(line)
    if args.hash:
        p = progress("sha256")
        digest = gamefile.sha256_of(assets, p)
        end_progress("sha256", digest)
    left = assets + TMP_SUFFIX
    if os.path.exists(left):
        print("note      %s is left over from an interrupted run; the next install or uninstall removes it" % left)


def replace_script(assets, source, data):
    """Make a new assets.dat from the container `source` with the script `data`, check it, and put it
    in the place of `assets`. Returns the new file's sha256."""
    game_dir = game_dir_of(assets)
    up = running_programs(game_dir)
    if up:
        fail("the game is running (%s). Close it and try again." % ", ".join(up))
    tmp = assets + TMP_SUFFIX
    if os.path.exists(tmp):
        os.remove(tmp)
    need = os.path.getsize(source) + len(data) + (64 << 20)
    free = shutil.disk_usage(os.path.dirname(assets)).free
    if free < need:
        fail("not enough free disk space next to the game file: %s MB are needed while this works, %s MB are free"
             % (format(need >> 20, ","), format(free >> 20, ",")))
    try:
        digest = gamefile.write_with_script(source, tmp, data, progress("writing"))
        end_progress("writing", "done")
        gamefile.verify_against(source, tmp, data, progress("checking"))
        end_progress("checking", "the new file is the old one with only the script changed")
        try:
            os.replace(tmp, assets)
        except PermissionError:
            fail("the game file could not be replaced: something has it open. Is the game still running?")
    finally:
        if os.path.exists(tmp):
            try:
                os.remove(tmp)
            except OSError:
                pass
    return digest


def cmd_install(args):
    assets = locate(args.game)
    now = Script(assets)
    block, info, base_url = loader_from(args.loader)
    print("file      %s" % assets)
    print("now       " + now.describe())
    source, base = assets, now.base
    if args.original:
        original = os.path.abspath(args.original)
        if os.path.normcase(original) == os.path.normcase(assets):
            fail("--original is the game file itself")
        o = Script(original)
        if o.block or o.old:
            fail("%s is not an untouched game file (%s)" % (original, o.describe()))
        # it must be the same game: everything but the script has to be identical
        try:
            gamefile.verify_against(original, assets, now.raw, progress("comparing"))
        except gamefile.GameFileError as e:
            end_progress("comparing", "differs")
            fail("%s is not the untouched file of this game version: %s" % (original, e))
        end_progress("comparing", "--original and the game file differ in the script only")
        source, base = original, o.base
    elif now.old:
        fail("a version of the mod before 1.3 is written into this file's script and cannot be taken out again.\n"
             "       Give the untouched file with --original, or let Steam restore it (Verify integrity of game files)\n"
             "       and run install again.")
    if now.block == block and not args.original:
        print("done      this loader is already in the game file; nothing to do")
        return
    print("loader    %s: built-in pack %s, looks for updates at %s" % (os.path.abspath(args.loader), info["version"], base_url))
    for line in fit_lines(base):
        print(line)
    data = gamefile.with_loader(base, block).encode("utf-8")
    digest = replace_script(assets, source, data)
    print("done      the loader is in the game file  (sha256 %s)" % digest)
    print("          Start the game: Settings -> Mods -> Device Tycoon Overhaul.")


def cmd_uninstall(args):
    assets = locate(args.game)
    now = Script(assets)
    print("file      %s" % assets)
    print("now       " + now.describe())
    if not now.block:
        if now.old:
            fail("a version of the mod before 1.3 is written into this file's script; this tool cannot take it out.\n"
                 "       Let Steam restore the file (Verify integrity of game files), or put back a copy you kept.")
        print("done      there is no loader in this file; nothing to do")
        return
    if now.old:
        fail("besides the loader, a version of the mod before 1.3 is in this file's script. Let Steam restore the file.")
    digest = replace_script(assets, assets, now.base.encode("utf-8"))
    exact = exact_build(now.base)
    print("done      the loader is out of the game file  (sha256 %s)" % digest)
    if exact:
        print("          its script is exactly that of game build %s again" % exact)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    p = sub.add_parser("status", help="say what is in the game file")
    p.add_argument("game", help="the game folder")
    p.add_argument("--hash", action="store_true", help="also print the file's sha256")
    p.set_defaults(fn=cmd_status)
    p = sub.add_parser("install", help="add the loader to the game file (or replace the one that is there)")
    p.add_argument("game", help="the game folder")
    p.add_argument("--original", help="an untouched assets.dat of the same game version, to build the new file from")
    p.add_argument("--loader", default=os.path.join(ROOT, "release", "loader.js"))
    p.set_defaults(fn=cmd_install)
    p = sub.add_parser("uninstall", help="take the loader out of the game file again")
    p.add_argument("game", help="the game folder")
    p.set_defaults(fn=cmd_uninstall)
    args = ap.parse_args()
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="backslashreplace")
    except Exception:
        pass
    try:
        args.fn(args)
    except gamefile.GameFileError as e:
        fail(str(e))


if __name__ == "__main__":
    main()
