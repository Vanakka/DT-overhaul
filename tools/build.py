#!/usr/bin/env python3
"""build.py - build the mod pack, its list of needed game functions, and the loader block.

  needs   Work out which functions and variables of the game the pack depends on, and record the
          length and a checksum of each such function's text for one game build. Reads the game's
          script out of an original www/assets.dat. Only the recorded numbers go into the
          repository, never the game's text.
          The research page is watched as a whole: every function of the game's script between
          the two given pieces of text (the start and the end of its research-page code) is
          recorded, whether the pack names it or not. The settings page and the helpers of the
          game day are watched by the functions the pack names. The helpers also depend on the
          game's event sheets, which are data, not script: for those the version and the export
          time the game's data.json states are recorded, and compared when a game runs.
            python -I build.py needs --assets <original assets.dat> --game 1.7.0
                                     --research-from <text> --research-to <text>

  pack    Put the sources in src/pack together into one pack file, sign it, and write the update
          list. The version comes from the file VERSION.
            python -I build.py pack --key <private.pem> [--out-dir release]

  host    Fill in the loader (src/host.js): the pack that is built in, the address it looks for
          updates at, and the public key. The result is what tools/install.py adds to the game.
            python -I build.py host --pack <pack.json> --base <url ending in /> --repo <owner/name> [--out release/loader.js]

  starter Put the finished loader into src/starter.js. The result is the text file that lies beside
          the game's program, next to the DLL that hands it to the game's page (src/dll).
            python -I build.py starter [--loader release/loader.js] [--out release/game-folder/DToverhaul.js]

  dll     Compile src/dll, the small Windows file that hands the starter to the game's page. Needs
          Microsoft's C++ compiler: Visual Studio, or its free Build Tools, with the part "Desktop
          development with C++". The same compiler and Windows SDK make the same file again, byte for
          byte. Only needed after a change in src/dll: a new version of the mod needs a new starter, not
          a new DLL.
            python -I build.py dll [--vcvars <path of vcvars64.bat>] [--out release/game-folder/DToverhaul_x64.ext.dll]

Nothing here runs or changes the game.
"""
import argparse
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.dont_write_bytecode = True
import gamefile  # noqa: E402

ROOT = os.path.dirname(HERE)
PACK_DIR = os.path.join(ROOT, "src", "pack")
NEEDS_DIR = os.path.join(ROOT, "src", "needs")
PACK_ID = gamefile.MOD_ID
HOST_LEVEL = 1
# the folder with what a player copies beside the game's program, and the two files in it
GAME_FOLDER = os.path.join(ROOT, "release", "game-folder")
DLL_DIR = os.path.join(ROOT, "src", "dll")
DLL_NAME = "DToverhaul_x64.ext.dll"
STARTER_NAME = "DToverhaul.js"
STARTER_LEVEL = 1
STARTER_BEGIN, STARTER_END = "/*dtmod-starter:begin ", "/*dtmod-starter:end*/"
# the DLL hands over nothing larger (src/dll/DToverhaul.cpp, kMaxText)
STARTER_MAX = 8 << 20
# a name of the game; after a dot it is a property and does not count, after the three dots of a spread it does
IDENT = re.compile(r"(?<![\w$])(?:(?<!\.)|(?<=\.\.\.))(_[A-Za-z][\w$]*)")
# inside a comment of a pack source, more of the game to watch:  also-needs: name name ... */
ALSO = re.compile(r"also-needs:([^*]*)\*/")
OWN = ("_rcx", "_RCX")
VERSION = r"\d{1,5}(\.\d{1,5}){0,3}"


def read(path):
    with open(path, "r", encoding="utf-8", newline="") as f:
        return f.read().replace("\r\n", "\n")


def pack_files():
    names = sorted(n for n in os.listdir(PACK_DIR) if n.endswith(".js"))
    if not names:
        raise SystemExit("no sources in " + PACK_DIR)
    return names


GROUPS = ("research", "menu", "play")


def group_of(filename):
    """Sources whose name starts with 2 belong to the settings page, with 3 to the helpers of the
    game day, all others to the research page."""
    return "menu" if filename.startswith("2") else "play" if filename.startswith("3") else "research"


def uses():
    """group -> sorted names of the game that the group's sources mention: anything starting with an
    underscore that is not one of the pack's own _rcx/_RCX names, and whatever an also-needs comment
    lists (functions the pack never calls itself but whose results it depends on)."""
    out = {g: set() for g in GROUPS}
    for name in pack_files():
        text = read(os.path.join(PACK_DIR, name))
        for ident in IDENT.findall(text):
            if not ident.startswith(OWN):
                out[group_of(name)].add(ident)
        for block in ALSO.findall(text):
            for word in re.split(r"[\s,]+", block.strip()):
                if word:
                    if not re.fullmatch(r"[A-Za-z_$][\w$]*", word):
                        raise SystemExit("%s: not a name in an also-needs comment: %r" % (name, word))
                    out[group_of(name)].add(word)
    return {g: sorted(v) for g, v in out.items()}


def game_script(args):
    """The game's own script as text, from an original assets.dat (or an extracted c3main.js)."""
    raw = gamefile.read_script(args.assets) if args.assets else open(args.game_js, "rb").read()
    js = raw.decode("utf-8")
    if js.encode("utf-8") != raw:
        raise SystemExit("the game's script is not valid UTF-8")
    js, block = gamefile.split_loader(js)
    if block:
        print("note: the loader block at the end of this script is left out")
    if gamefile.OLD_PATCH in js:
        raise SystemExit("this is not an original game file: an older version of the mod is patched into its script")
    return js


def game_data(args):
    """What the game's data.json says about itself: the project's version and the moment it was
    exported. The game engine hands both to scripts (runtime.projectVersion, runtime.exportDate),
    so the pack can tell at no cost whether the event sheets are the ones it was made for."""
    if args.assets:
        with gamefile.Bundle(args.assets) as b:
            raw = b.read(b.member("data.json"))
    elif args.data_json:
        with open(args.data_json, "rb") as f:
            raw = f.read()
    else:
        raise SystemExit("with --game-js, also give --data-json (the data.json of the same game build)")
    try:
        project = json.loads(raw.decode("utf-8"))["project"]
        version, exported = project[16], project[36]
    except (ValueError, KeyError, IndexError, TypeError) as e:
        raise SystemExit("data.json is not laid out the way it was: %s" % e)
    if not isinstance(version, str) or not re.fullmatch(VERSION, version):
        raise SystemExit("data.json: no project version where it was (found %r)" % (version,))
    if isinstance(exported, bool) or not isinstance(exported, int) or not 10 ** 12 < exported < 10 ** 13:
        raise SystemExit("data.json: no export time where it was (found %r)" % (exported,))
    if version != args.game:
        raise SystemExit("data.json says this is game version %s, not %s" % (version, args.game))
    return {"version": version, "exported": exported, "bytes": len(raw), "sha256": hashlib.sha256(raw).hexdigest()}


def cmd_needs(args):
    js = game_script(args)
    data = game_data(args)

    def once(text, what):
        i = js.find(text)
        if i < 0 or js.find(text, i + 1) >= 0:
            raise SystemExit("%s: the text is not in the game's script exactly once" % what)
        return i

    # the game's research-page code: everything declared between the two marks is watched
    a, b = once(args.research_from, "--research-from"), once(args.research_to, "--research-to")
    if not a < b:
        raise SystemExit("--research-from must come before --research-to in the game's script")
    whole = [name for name, _, _ in gamefile.functions_between(js, a, b)]
    if len(whole) < 20:
        raise SystemExit("only %d functions between the two marks: these are not the ends of the research-page code" % len(whole))
    if len(set(whole)) != len(whole):
        raise SystemExit("a function name occurs twice between the two marks")

    texts = {}

    def text_of(name):
        if name not in texts:
            texts[name] = gamefile.find_function(js, name)
        return texts[name]

    used = uses()
    raw = js.encode("utf-8")
    out = {"game": args.game, "uses": used, "research": {}, "menu": {}, "play": {}, "added": {},
           "whole": {"from": args.research_from, "to": args.research_to, "functions": len(whole)},
           # the event sheets the helpers of the game day were made for (see game_data)
           "data": data,
           # lets tools/install.py say "this is exactly the untouched script of that game build"
           "script": {"bytes": len(raw), "sha256": hashlib.sha256(raw).hexdigest()}}
    everything = None
    for group, names in used.items():
        fns, variables = (list(whole) if group == "research" else []), []
        for name in names:
            if text_of(name) is not None:
                fns.append(name)
            elif re.search(r"(?<![\w$.])function\s*\*?\s*" + re.escape(name) + r"\(", js):
                raise SystemExit("%s is declared more than once in the game's script" % name)
            elif gamefile.mentions(js, name):
                variables.append(name)
            else:
                raise SystemExit("%s (used by the %s sources) is not in the game's script at all" % (name, group))
        # every variable must be named in the text of some checked function, so that a renaming of
        # the variable shows up as a changed function
        for v in variables:
            if any(gamefile.mentions(text_of(f), v) for f in fns):
                continue
            if everything is None:
                span = js.find("self.InstanceType={")
                everything = gamefile.functions_between(js, max(span, 0), len(js))
            best = None
            for name, start, end in everything:
                if gamefile.mentions(js[start:end], v) and text_of(name) is not None and (best is None or end - start < best[1]):
                    best = (name, end - start)
            if best is None:
                raise SystemExit("no function of the game mentions %s; it cannot be watched" % v)
            fns.append(best[0])
            out["added"][v] = best[0]
        for name in sorted(set(fns)):
            t = text_of(name)
            if t is None:
                raise SystemExit("%s is not in the game's script as exactly one function" % name)
            out[group][name] = gamefile.fingerprint(t)
    top_level_check(js, sorted(set().union(*(used[g] for g in GROUPS), *(out[g] for g in GROUPS))))
    os.makedirs(NEEDS_DIR, exist_ok=True)
    path = os.path.join(NEEDS_DIR, args.game + ".json")
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        json.dump(out, f, indent=1, sort_keys=True)
        f.write("\n")
    print("wrote", path)
    for group in GROUPS:
        print("  %-8s %3d functions checked, %3d names used" % (group, len(out[group]), len(used[group])))
    print("  data.json: version %s, exported %d (%d bytes)" % (data["version"], data["exported"], data["bytes"]))
    outside = sorted(n for n in out["research"] if n not in set(whole))
    print("  research-page code: %d functions between the marks; named by the pack from elsewhere: %s"
          % (len(whole), ", ".join(outside) or "none"))
    for v, fn in sorted(out["added"].items()):
        print("  variable %-28s is watched through %s" % (v, fn))


def top_level_check(js, names):
    """The pack reaches the game's functions and variables by name, from the end of the game's own
    script. That works only for names declared at the top level of that script. To be sure of each
    one, the script is given a line that exports them all and is handed to Node for a syntax check:
    exporting a name that is not declared at the top level is a syntax error. Nothing is run."""
    line = "\nexport { " + ", ".join("%s as __dtmodProbe%d" % (n, i) for i, n in enumerate(names)) + " };\n"
    try:
        node_check((js + line).encode("utf-8"), "probe")
    except SystemExit as e:
        raise SystemExit("not every name the pack uses is declared at the top level of the game's script:\n"
                         + str(e).split("\n", 1)[-1][-1500:])
    print("  %d names are declared at the top level of the game's script (checked with Node)" % len(names))


def load_needs():
    used = uses()
    sets = {g: [] for g in GROUPS}
    files = sorted(n for n in os.listdir(NEEDS_DIR) if n.endswith(".json")) if os.path.isdir(NEEDS_DIR) else []
    if not files:
        raise SystemExit("no game build recorded yet: run `build.py needs` first")
    for n in files:
        with open(os.path.join(NEEDS_DIR, n), "r", encoding="utf-8") as f:
            d = json.load(f)
        if d.get("uses") != used:
            raise SystemExit("%s was made for other sources than the ones in src/pack now: run `build.py needs` again for game %s"
                             % (n, d.get("game")))
        if not d.get("whole"):
            raise SystemExit("%s does not watch the research page as a whole: run `build.py needs` again for game %s" % (n, d.get("game")))
        data = d.get("data") or {}
        if not isinstance(data.get("version"), str) or not isinstance(data.get("exported"), int):
            raise SystemExit("%s does not say which data.json it was made for: run `build.py needs` again for game %s" % (n, d.get("game")))
        for g in sets:
            sets[g].append({"game": d["game"], "fns": d[g]})
        # the helpers of the game day also compare what the running game says about its data
        sets["play"][-1]["data"] = {"version": data["version"], "exported": data["exported"]}
    return sets


def assemble(version):
    parts = ["/* %s %s - built from src/pack by tools/build.py */" % (PACK_ID, version)]
    for name in pack_files():
        parts.append("/* ---- %s ---- */\n%s" % (name, read(os.path.join(PACK_DIR, name)).rstrip("\n")))
    body = "\n\n".join(parts)
    for mark, value in (("__PACK_ID__", PACK_ID), ("__PACK_VERSION__", version),
                        ("__PACK_NEEDS__", json.dumps(load_needs(), sort_keys=True, separators=(",", ":")))):
        if body.count(mark) != 1:
            raise SystemExit("expected %s exactly once in the sources" % mark)
        body = body.replace(mark, value)
    return 'function(host){\n"use strict";\n' + body + "\nreturn _rcxBoot();\n}"


def node_check(data, what):
    """Syntax check with Node, as a module (the way the game loads its script)."""
    with tempfile.TemporaryDirectory() as tmp:
        path = os.path.join(tmp, "check.mjs")
        with open(path, "wb") as f:
            f.write(data)
        r = subprocess.run(["node", "--check", path], capture_output=True, text=True)
        if r.returncode != 0:
            raise SystemExit("%s does not parse:\n%s" % (what, r.stderr))


def script_check(data, what):
    """Syntax check with Node, as a classic script (the way the WebView2 page runs the starter)."""
    r = subprocess.run(["node", "-e", "new (require('vm').Script)(require('fs').readFileSync(0, 'utf8'))"],
                       input=data, capture_output=True)
    if r.returncode != 0:
        raise SystemExit("%s does not parse:\n%s" % (what, r.stderr.decode("utf-8", "replace")))


def cmd_pack(args):
    version = (args.version or read(os.path.join(ROOT, "VERSION"))).strip()
    if not re.fullmatch(VERSION, version):
        raise SystemExit("the version must look like 1.3.0")
    code = assemble(version)
    node_check(("export default (" + code + "\n);\n").encode("utf-8"), "the pack code")
    data = (json.dumps({"id": PACK_ID, "version": version, "host": HOST_LEVEL, "code": code},
                       ensure_ascii=True, separators=(",", ":")) + "\n").encode("ascii")
    out_dir = os.path.abspath(args.out_dir)
    os.makedirs(out_dir, exist_ok=True)
    name = "%s-%s.json" % (PACK_ID, version)
    path = os.path.join(out_dir, name)
    if os.path.exists(path) and open(path, "rb").read() != data and not args.replace:
        raise SystemExit("%s exists with other content. A published version is never changed: raise VERSION "
                         "(or pass --replace if it was never published)." % path)
    with open(path, "wb") as f:
        f.write(data)
    r = subprocess.run(["node", os.path.join(HERE, "sign.mjs"), "sign", args.key, path], capture_output=True, text=True)
    if r.returncode != 0:
        raise SystemExit("signing failed:\n" + r.stderr)
    sig = r.stdout.strip()
    with open(os.path.join(out_dir, "latest.json"), "wb") as f:
        f.write((json.dumps({"id": PACK_ID, "version": version, "file": name, "sig": sig}, indent=1) + "\n").encode("ascii"))
    print("pack   %s  (%d bytes, code %d chars)" % (path, len(data), len(code)))
    print("list   %s" % os.path.join(out_dir, "latest.json"))


def cmd_host(args):
    if not args.base.endswith("/") or not re.match(r"https?://", args.base):
        raise SystemExit("--base must be an http(s) address ending in /")
    pack = open(args.pack, "rb").read().decode("ascii")
    p = json.loads(pack)
    if p.get("id") != PACK_ID or not re.fullmatch(VERSION, str(p.get("version"))):
        raise SystemExit("not a pack of this mod: " + args.pack)
    with open(args.pubkey, "r", encoding="utf-8") as f:
        k = json.load(f)
    key = {"kty": k["kty"], "crv": k["crv"], "x": k["x"], "y": k["y"]}
    if not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9-]*/[A-Za-z0-9._-]+", args.repo):
        raise SystemExit("--repo must look like owner/name")
    template = read(os.path.join(ROOT, "src", "host.js"))
    values = {"LEVEL": str(HOST_LEVEL), "ID": PACK_ID, "VERSION": p["version"],
              "BASE": json.dumps(args.base), "REPO": json.dumps(args.repo),
              "KEY": json.dumps(key, separators=(",", ":")), "BUILTIN": json.dumps(pack, ensure_ascii=True)}
    marks = set(re.findall(r"@@([A-Z]+)@@", template))
    if marks != set(values):
        raise SystemExit("src/host.js and build.py disagree about the marks to fill in: %s"
                         % ", ".join(sorted(marks ^ set(values))))
    # one pass over the template, so that nothing inside a filled-in value is looked at again
    text = re.sub(r"@@([A-Z]+)@@", lambda m: values[m.group(1)], template)
    if not text.endswith("\n"):
        text += "\n"
    if text.count(gamefile.BEGIN) != 1 or text.count(gamefile.END) != 1:
        raise SystemExit("the loader must hold its begin and end mark exactly once each")
    info = gamefile.loader_info(text)
    if info != {"level": HOST_LEVEL, "id": PACK_ID, "version": p["version"]}:
        raise SystemExit("the loader's first line does not say what was built: %r" % info)
    gamefile.with_loader("", text)
    data = text.encode("ascii")
    node_check(data, "the loader")
    os.makedirs(os.path.dirname(os.path.abspath(args.out)), exist_ok=True)
    with open(args.out, "wb") as f:
        f.write(data)
    print("loader %s  (%d bytes; built-in pack %s; updates from %s)" % (args.out, len(data), p["version"], args.base))


def starter(loader):
    """src/starter.js with the loader in it, as plain ASCII text; and the version that loader carries."""
    with open(loader, "rb") as f:
        block = f.read().decode("ascii").replace("\r\n", "\n")
    if not block.startswith(gamefile.BEGIN) or not block.rstrip("\n").endswith(gamefile.END) \
            or block.count(gamefile.BEGIN) != 1 or block.count(gamefile.END) != 1:
        raise SystemExit("%s is not a loader built by `build.py host`" % loader)
    info = gamefile.loader_info(block)
    if info["id"] != PACK_ID:
        raise SystemExit("%s is the loader of another mod (%s)" % (loader, info["id"]))
    template = read(os.path.join(ROOT, "src", "starter.js"))
    values = {"LEVEL": str(STARTER_LEVEL), "ID": PACK_ID, "VERSION": info["version"], "LOADER": block.rstrip("\n")}
    marks = re.findall(r"@@([A-Z]+)@@", template)
    if sorted(marks) != sorted(values):
        raise SystemExit("src/starter.js must hold each of these marks once: %s" % ", ".join(sorted(values)))
    # one pass over the template, so that nothing inside the loader is looked at again
    text = re.sub(r"@@([A-Z]+)@@", lambda m: values[m.group(1)], template).rstrip("\n") + "\n"
    if not text.startswith(STARTER_BEGIN) or not text.rstrip("\n").endswith(STARTER_END) \
            or text.count(STARTER_BEGIN) != 1 or text.count(STARTER_END) != 1:
        raise SystemExit("the starter must begin and end with its two marks")
    data = text.encode("ascii")
    if len(data) > STARTER_MAX:
        raise SystemExit("the starter is %d bytes; the DLL hands over at most %d" % (len(data), STARTER_MAX))
    return data, info["version"]


def cmd_starter(args):
    data, version = starter(args.loader)
    script_check(data, "the starter")
    os.makedirs(os.path.dirname(os.path.abspath(args.out)), exist_ok=True)
    with open(args.out, "wb") as f:
        f.write(data)
    print("starter %s  (%d bytes; loader with built-in pack %s)" % (args.out, len(data), version))


def find_vcvars():
    """vcvars64.bat of the newest Visual Studio or Build Tools on this PC that has the C++ compiler."""
    base = os.environ.get("ProgramFiles(x86)") or r"C:\Program Files (x86)"
    vswhere = os.path.join(base, "Microsoft Visual Studio", "Installer", "vswhere.exe")
    if os.path.isfile(vswhere):
        r = subprocess.run([vswhere, "-products", "*", "-latest", "-utf8", "-property", "installationPath",
                            "-requires", "Microsoft.VisualStudio.Component.VC.Tools.x86.x64"], capture_output=True)
        for line in r.stdout.decode("utf-8", "replace").splitlines():
            path = os.path.join(line.strip(), "VC", "Auxiliary", "Build", "vcvars64.bat")
            if line.strip() and os.path.isfile(path):
                return path
    raise SystemExit("no C++ compiler found: install the part \"Desktop development with C++\" of Visual Studio or of its "
                     "Build Tools, or name the compiler's vcvars64.bat with --vcvars")


def dll_version():
    return re.search(r'DTO_VERSION_TEXT "([^"]+)"', read(os.path.join(DLL_DIR, "version.h"))).group(1)


def cmd_dll(args):
    vcvars = args.vcvars or find_vcvars()
    r = subprocess.run('cmd /d /s /c ""%s" >nul && set"' % vcvars, capture_output=True, text=True)
    env = dict(line.split("=", 1) for line in r.stdout.splitlines() if "=" in line[1:])
    path = next((v for k, v in env.items() if k.upper() == "PATH"), "")
    cl, rc = shutil.which("cl.exe", path=path), shutil.which("rc.exe", path=path)
    if r.returncode != 0 or not cl or not rc:
        raise SystemExit("%s does not set up a C++ compiler" % vcvars)
    with tempfile.TemporaryDirectory() as tmp:
        # from a folder of its own and with plain file names, so that no path of this PC gets into the file
        for name in sorted(os.listdir(DLL_DIR)):
            with open(os.path.join(tmp, name), "w", encoding="ascii", newline="\n") as f:
                f.write(read(os.path.join(DLL_DIR, name)))
        for command in (
                [rc, "/nologo", "/fo", "DToverhaul.res", "DToverhaul.rc"],
                [cl, "/nologo", "/std:c++17", "/permissive-", "/utf-8", "/W4", "/WX", "/O2", "/MT", "/EHsc", "/GR-", "/guard:cf", "/Brepro",
                 "/DNDEBUG", "/LD", "DToverhaul.cpp", "DToverhaul.res", "/Fe:" + DLL_NAME, "/link", "/NOLOGO", "/Brepro", "/INCREMENTAL:NO",
                 "/OPT:REF", "/OPT:ICF", "/DYNAMICBASE", "/HIGHENTROPYVA", "/NXCOMPAT", "/GUARD:CF", "/CETCOMPAT", "user32.lib", "ole32.lib"]):
            r = subprocess.run(command, cwd=tmp, env=env, capture_output=True, text=True, errors="replace")
            if r.returncode != 0:
                raise SystemExit("%s failed:\n%s%s" % (os.path.basename(command[0]), r.stdout, r.stderr))
        with open(os.path.join(tmp, DLL_NAME), "rb") as f:
            data = f.read()
    for own in (ROOT, tmp, os.path.expanduser("~")):
        if any(own.lower().encode(code) in data.lower() for code in ("utf-8", "utf-16-le")):
            raise SystemExit("the DLL names a path of this PC (%s)" % own)
    os.makedirs(os.path.dirname(os.path.abspath(args.out)), exist_ok=True)
    with open(args.out, "wb") as f:
        f.write(data)
    print("dll %s  (version %s, %d bytes)\n  sha256 %s\n  compiler %s, Windows SDK %s"
          % (args.out, dll_version(), len(data), hashlib.sha256(data).hexdigest(),
             env.get("VCToolsVersion", "?"), env.get("WindowsSDKVersion", "?").rstrip("\\")))


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    p = sub.add_parser("needs")
    g = p.add_mutually_exclusive_group(required=True)
    g.add_argument("--assets", help="an original www/assets.dat of the game")
    g.add_argument("--game-js", help="scripts/c3main.js taken out of an original assets.dat")
    p.add_argument("--data-json", help="with --game-js: the data.json of the same game build")
    p.add_argument("--game", required=True, help="what to call this game build, e.g. 1.7.0")
    p.add_argument("--research-from", required=True, help="text at the start of the game's research-page code")
    p.add_argument("--research-to", required=True, help="text right after the end of that code")
    p.set_defaults(fn=cmd_needs)
    p = sub.add_parser("pack")
    p.add_argument("--key", required=True)
    p.add_argument("--out-dir", default=os.path.join(ROOT, "release"))
    p.add_argument("--replace", action="store_true")
    p.add_argument("--version", help="for test builds only; a release takes its version from the file VERSION")
    p.set_defaults(fn=cmd_pack)
    p = sub.add_parser("host")
    p.add_argument("--pack", required=True)
    p.add_argument("--base", required=True)
    p.add_argument("--repo", required=True)
    p.add_argument("--pubkey", default=os.path.join(ROOT, "src", "public-key.json"))
    p.add_argument("--out", default=os.path.join(ROOT, "release", "loader.js"))
    p.set_defaults(fn=cmd_host)
    p = sub.add_parser("starter")
    p.add_argument("--loader", default=os.path.join(ROOT, "release", "loader.js"))
    p.add_argument("--out", default=os.path.join(GAME_FOLDER, STARTER_NAME))
    p.set_defaults(fn=cmd_starter)
    p = sub.add_parser("dll")
    p.add_argument("--vcvars", help="vcvars64.bat of the C++ compiler to use; without it the newest one is looked up")
    p.add_argument("--out", default=os.path.join(GAME_FOLDER, DLL_NAME))
    p.set_defaults(fn=cmd_dll)
    args = ap.parse_args()
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="backslashreplace")
    except Exception:
        pass
    try:
        args.fn(args)
    except gamefile.GameFileError as e:
        raise SystemExit(str(e))


if __name__ == "__main__":
    main()
