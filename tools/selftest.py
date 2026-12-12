#!/usr/bin/env python3
"""selftest.py - try the installer on a small made-up game file, and look at the two files for the
game's folder. Needs neither the game nor Node nor a C++ compiler.

  python -I selftest.py

It builds a container in the game's format in a temporary folder, with a handful of members, and
runs install.py against it the way a person would: status, install, install again, a newer loader,
uninstall, and the cases that must be refused. After every step it looks at the bytes.

Then it compares release/game-folder with the sources: a new version of the mod needs a new text file
there, and what the DLL expects of that file is written down in two places.
"""
import contextlib
import hashlib
import io
import os
import struct
import subprocess
import sys
import tempfile
from unittest import mock

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.dont_write_bytecode = True
import build  # noqa: E402
import gamefile  # noqa: E402
import install  # noqa: E402

INSTALL = os.path.join(HERE, "install.py")
SCRIPT = ('"use strict";var _state=null;function _renderShell(){return "<div id=\\"x\\">é中\U0001F600</div>"}\n'
          'function _other(a,b){return a/b/2}var re=/[/]\\//g;\n//# last line of the game\'s script').encode("utf-8")
MEMBERS = [("index.html", b"<html></html>"), ("scripts/c3main.js", SCRIPT), ("data.json", b'{"a":1}' * 300),
           ("images/a.png", bytes(range(256)) * 40), ("empty.txt", b"")]


def container(members, stored=None, header=b"c3ab" + bytes(range(1, 13))):
    """A file in the game's container format. `stored` is the order the members' bytes are kept in
    (names); the list itself keeps the order of `members`."""
    stored = stored or [n for n, _ in members]
    data = dict(members)
    offs, cur = {}, 0
    for n in stored:
        offs[n] = cur
        cur += len(data[n])
    d = struct.pack(">I", len(members))
    for n, b in members:
        raw = n.encode("utf-8")
        d += struct.pack(">QQQQ", 0, offs[n], len(b), len(b)) + b"\0\0\0\0" + bytes([len(raw)]) + raw
    blob = b"".join(data[n] for n in stored)
    return header + b"fdir" + struct.pack(">Q", len(d)) + d + b"blob" + struct.pack(">Q", len(blob)) + blob


def loader(version, mod_id=gamefile.MOD_ID):
    return ('%s1 %s %s*/\nvar __dtmodEval__ = function (c) { return eval(c); };\n'
            '(function () { var BASE = "https://example.invalid/release/"; })();\n%s\n'
            % (gamefile.BEGIN, mod_id, version, gamefile.END)).encode("ascii")


class Run:
    def __init__(self):
        self.checks = 0
        self.failed = []

    def check(self, what, ok, detail=""):
        self.checks += 1
        if not ok:
            self.failed.append(what + (": " + str(detail)[:400] if detail != "" else ""))
            print("FAIL ", what, str(detail)[:400])

    def tool(self, *args):
        r = subprocess.run([sys.executable, "-I", INSTALL] + list(args), capture_output=True, text=True)
        return r.returncode, r.stdout + r.stderr

    def tool_here(self, *args):
        """The same in this process, for what can only be tried with a stand-in for something."""
        out = io.StringIO()
        try:
            with mock.patch.object(sys, "argv", ["install.py"] + list(args)), contextlib.redirect_stdout(out):
                install.main()
        except SystemExit as e:
            return 1, out.getvalue() + str(e)
        return 0, out.getvalue()


def put(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "wb") as f:
        f.write(data)


def get(path):
    with open(path, "rb") as f:
        return f.read()


def members_of(path):
    with gamefile.Bundle(path) as b:
        return [(e["name"], b.read(e)) for e in b.entries]


def main():
    t = Run()
    order = ["images/a.png", "index.html", "empty.txt", "scripts/c3main.js", "data.json"]   # not the list's order
    original = container(MEMBERS, order)
    with tempfile.TemporaryDirectory() as tmp:
        game = os.path.join(tmp, "game")
        assets = os.path.join(game, "www", "assets.dat")
        l1, l2 = os.path.join(tmp, "loader1.js"), os.path.join(tmp, "loader2.js")
        put(l1, loader("1.3.0")), put(l2, loader("1.4.0"))
        put(assets, original)

        code, out = t.tool("status", game)
        t.check("status of an untouched file", code == 0 and "not installed" in out, out)

        code, out = t.tool("install", game, "--loader", l1)
        t.check("install", code == 0 and "the loader is in the game file" in out, out)
        installed = get(assets)
        want = [(n, (b + b"\n" + loader("1.3.0")) if n == gamefile.SCRIPT else b) for n, b in MEMBERS]
        t.check("after install: the script is the old one plus a line break plus the loader, all other members untouched",
                members_of(assets) == want)
        t.check("after install: exactly the container one would write by hand", installed == container(want, order))
        t.check("no temporary file is left", not os.path.exists(assets + ".dtmod-new"))
        code, out = t.tool("status", game, "--hash")
        t.check("status after install", code == 0 and "built-in pack 1.3.0" in out and hashlib.sha256(installed).hexdigest() in out, out)

        code, out = t.tool("install", game, "--loader", l1)
        t.check("install again: nothing to do, file untouched", code == 0 and "nothing to do" in out and get(assets) == installed, out)

        code, out = t.tool("install", game, "--loader", l2)
        want2 = [(n, (b + b"\n" + loader("1.4.0")) if n == gamefile.SCRIPT else b) for n, b in MEMBERS]
        t.check("a newer loader replaces the one that is there", code == 0 and get(assets) == container(want2, order), out)

        code, out = t.tool("uninstall", game)
        t.check("uninstall gives back the file byte for byte", code == 0 and get(assets) == original, out)
        code, out = t.tool("uninstall", game)
        t.check("uninstall again: nothing to do", code == 0 and "nothing to do" in out and get(assets) == original, out)

        # the loader this mod had under its earlier name is replaced, or taken out, like its own
        for earlier in gamefile.EARLIER_IDS:
            was = container([(n, (b + b"\n" + loader("1.3.0", earlier)) if n == gamefile.SCRIPT else b) for n, b in MEMBERS], order)
            put(assets, was)
            code, out = t.tool("status", game)
            t.check("status says it is the mod under its earlier name (%s)" % earlier,
                    code == 0 and "loader of " + earlier in out and "earlier name" in out and get(assets) == was, out)
            code, out = t.tool("install", game, "--loader", l1)
            t.check("install over the earlier name's loader: the same file as an install on the untouched one",
                    code == 0 and get(assets) == installed, out)
            put(assets, was)
            code, out = t.tool("uninstall", game)
            t.check("uninstall of the earlier name's loader gives back the file byte for byte", code == 0 and get(assets) == original, out)

        # a file left over from an interrupted run is not in the way
        put(assets + ".dtmod-new", b"left over")
        code, out = t.tool("install", game, "--loader", l1)
        t.check("install with a left-over temporary file", code == 0 and get(assets) == installed and not os.path.exists(assets + ".dtmod-new"), out)
        t.tool("uninstall", game)

        # a version before 1.3 is written into the script: only with the untouched file
        old = [(n, b.replace(b"var _state=null;", b'var _state=null;var K="dt.researchOverhaul.v1";') if n == gamefile.SCRIPT else b) for n, b in MEMBERS]
        patched = container(old, order)
        keep = os.path.join(tmp, "kept", "assets.original.dat")
        put(keep, original), put(assets, patched)
        code, out = t.tool("status", game)
        t.check("status with an old version in the script", code == 0 and "before 1.3" in out, out)
        code, out = t.tool("install", game, "--loader", l1)
        t.check("install over an old version without --original is refused", code != 0 and "--original" in out and get(assets) == patched, out)
        code, out = t.tool("uninstall", game)
        t.check("uninstall of an old version is refused", code != 0 and get(assets) == patched, out)
        code, out = t.tool("install", game, "--loader", l1, "--original", keep)
        t.check("install over an old version with --original: the same file as an install on the untouched one",
                code == 0 and get(assets) == installed and get(keep) == original, out)

        # --original must be the same game, untouched, and another file
        other = container([(n, (b + b"!") if n == "data.json" else b) for n, b in MEMBERS], order)
        put(keep, other), put(assets, patched)
        code, out = t.tool("install", game, "--loader", l1, "--original", keep)
        t.check("--original of another game version is refused", code != 0 and "not the untouched file of this game version" in out and get(assets) == patched, out)
        put(keep, installed)
        code, out = t.tool("install", game, "--loader", l1, "--original", keep)
        t.check("--original that carries a loader itself is refused", code != 0 and get(assets) == patched, out)
        code, out = t.tool("install", game, "--loader", l1, "--original", assets)
        t.check("--original that is the game file itself is refused", code != 0 and get(assets) == patched, out)

        # files that are not what they should be
        put(assets, b"PK\x03\x04" + original[4:])
        code, out = t.tool("install", game, "--loader", l1)
        t.check("a file that is not a game container is refused", code != 0 and "not a game container" in out, out)
        put(assets, original[:-7])
        code, out = t.tool("install", game, "--loader", l1)
        t.check("a file that is cut short is refused", code != 0 and get(assets) == original[:-7], out)
        gap = container(MEMBERS, order)
        cut = gap.replace(struct.pack(">QQQQ", 0, 0, len(MEMBERS[3][1]), len(MEMBERS[3][1])), struct.pack(">QQQQ", 0, 1, len(MEMBERS[3][1]), len(MEMBERS[3][1])))
        put(assets, cut)
        code, out = t.tool("status", game)
        t.check("members that do not follow each other are refused", cut != gap and code != 0, out)
        marks = [(n, b.replace(b"var _state=null;", b"var _state=null;/*dtmod-host:end*/") if n == gamefile.SCRIPT else b) for n, b in MEMBERS]
        put(assets, container(marks, order))
        code, out = t.tool("install", game, "--loader", l1)
        t.check("loader marks in the middle of the script are refused", code != 0 and "loader marks" in out, out)

        # loaders that are not loaders
        put(assets, original)
        bad = os.path.join(tmp, "bad.js")
        for what, data in (("a loader of another mod", loader("1.3.0").replace(gamefile.MOD_ID.encode("ascii"), b"something-else")),
                           ("a loader without its end mark", loader("1.3.0").replace(gamefile.END.encode(), b"")),
                           ("a loader with text before its begin mark", b"var a=1;\n" + loader("1.3.0")),
                           ("a loader that is not ASCII", loader("1.3.0").replace(b"var BASE", "var é, BASE".encode("utf-8")))):
            put(bad, data)
            code, out = t.tool("install", game, "--loader", bad)
            t.check(what + " is refused", code != 0 and get(assets) == original, out)
        code, out = t.tool("install", game, "--loader", os.path.join(tmp, "nothing-here.js"))
        t.check("a loader file that does not exist is refused", code != 0 and get(assets) == original, out)
        code, out = t.tool("status", os.path.join(tmp, "no-such-folder"))
        t.check("a folder without the game file is refused", code != 0 and "no www/assets.dat" in out, out)

        # the game keeps its file open while it runs, and that stops install and uninstall (Windows only:
        # that is where the game runs; elsewhere an open file can be replaced)
        if os.name == "nt":
            with open(assets, "rb"):
                code, out = t.tool("install", game, "--loader", l1)
                t.check("install while the game runs is refused", code != 0 and "is running" in out and get(assets) == original, out)
                code, out = t.tool("status", game)
                t.check("status works while the game runs", code == 0 and "not installed" in out, out)
            code, out = t.tool("install", game, "--loader", l1)
            t.check("and goes through once it is closed", code == 0 and get(assets) == installed, out)
            with open(assets, "rb"):
                code, out = t.tool("uninstall", game)
                t.check("uninstall while the game runs is refused", code != 0 and "is running" in out and get(assets) == installed, out)
            code, out = t.tool("uninstall", game)
            t.check("and goes through once it is closed", code == 0 and get(assets) == original, out)
            # a game that is started while the installer is at work: the last step does not go through
            with open(assets, "rb"), mock.patch.object(install, "in_use", lambda path: False):
                code, out = t.tool_here("install", game, "--loader", l1)
            t.check("a game started in the middle of an install stops it, and nothing is left behind",
                    code != 0 and "could not be replaced" in out and get(assets) == original and not os.path.exists(assets + ".dtmod-new"), out)

        # the www folder and the file itself are accepted in place of the game folder
        for where in (os.path.dirname(assets), assets):
            code, out = t.tool("status", where)
            t.check("status accepts " + os.path.relpath(where, tmp), code == 0 and "not installed" in out, out)

    # reading the script: functions are found whole, whatever is inside them
    js = SCRIPT.decode("utf-8")
    t.check("a function with a string full of brackets is found whole",
            gamefile.find_function(js, "_renderShell") == 'function _renderShell(){return "<div id=\\"x\\">é中\U0001F600</div>"}')
    t.check("a function with divisions is found whole", gamefile.find_function(js, "_other") == "function _other(a,b){return a/b/2}")
    t.check("functions at the top level are listed", [n for n, _, _ in gamefile.functions_between(js, 0, len(js))] == ["_renderShell", "_other"])
    t.check("length is counted as JavaScript counts it", gamefile.fingerprint("é中\U0001F600")[0] == 4)
    game, miss = gamefile.check_fit(js, [{"game": "x", "fns": {"_other": gamefile.fingerprint("function _other(a,b){return a/b/2}")}}])
    t.check("a script fits its own record", game == "x" and miss == [])
    game, miss = gamefile.check_fit(js.replace("a/b/2", "a/b/3"), [{"game": "x", "fns": {"_other": gamefile.fingerprint("function _other(a,b){return a/b/2}")}}])
    t.check("a changed function does not fit", game is None and miss == ["_other"])
    with mock.patch.object(install, "exact_build", lambda script: "9.9.9"):
        lines = list(install.fit_lines(js))
    t.check("in a script recorded as a whole no function is looked for", sum("fits game build 9.9.9" in line for line in lines) == 3, lines)

    # the two files for the game's folder
    text, dll = (get(os.path.join(build.GAME_FOLDER, n)) for n in (build.STARTER_NAME, build.DLL_NAME))
    t.check("release/game-folder: the text file is src/starter.js with release/loader.js in it (else: build.py starter)",
            text == build.starter(os.path.join(build.ROOT, "release", "loader.js"))[0])
    t.check("release/game-folder: the DLL is the version in src/dll/version.h (else: build.py dll)",
            b"WrapperExtInit\0" in dll and ("FileVersion\0\0%s\0" % build.dll_version()).encode("utf-16-le") in dll)
    cpp = build.read(os.path.join(build.DLL_DIR, "DToverhaul.cpp"))
    for what, line in (("name of the text file", 'kTextFile[] = L"%s"' % build.STARTER_NAME),
                       ("first words", 'kTextBegin[] = "%s"' % build.STARTER_BEGIN), ("last words", 'kTextEnd[] = "%s"' % build.STARTER_END),
                       ("level", "kLevel = %d;" % build.STARTER_LEVEL), ("largest size", "kMaxText = %du << 20;" % (build.STARTER_MAX >> 20))):
        t.check("the DLL's source and build.py agree on the text file: " + what, cpp.count(line) == 1, line)

    print("%d checks, %d failed" % (t.checks, len(t.failed)))
    sys.exit(1 if t.failed else 0)


if __name__ == "__main__":
    main()
