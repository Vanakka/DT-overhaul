#!/usr/bin/env python3
"""gamefile.py - what the tools need to know about the game's files. Used by build.py and install.py.

Devices Tycoon is a Construct 3 export. Its web content is in one container file, www/assets.dat.
Layout (all integers big-endian):

  0x00  'c3ab' and 12 more header bytes
  0x10  chunk 'fdir': u64 length, then u32 entry count and, per entry,
            u64 (0), u64 data offset, u64 size, u64 size again, 4 bytes (0), u8 name length, name
        chunk 'blob': u64 length, then every member's bytes back to back
  Members are stored as they are: no compression, no checksums.

The game's script is the member scripts/c3main.js: one JavaScript module, minified, in which the
names of the game's own top-level functions are kept.

Nothing in here runs any of the game's code.
"""
import hashlib
import os
import re
import struct

MAGIC = b"c3ab"
SCRIPT = "scripts/c3main.js"
ENTRY_FIXED = 37
CHUNK = 8 << 20

# this mod's id: in the name of its packs, in its loader's first line, in what it keeps in the game's local storage
MOD_ID = "dt-overhaul"
# what the mod was called before (version 1.3.0); install.py replaces such a loader with this one
EARLIER_IDS = ("research-overhaul",)
# the loader block that install.py adds to the end of the script (see src/host.js)
BEGIN = "/*dtmod-host:begin "
END = "/*dtmod-host:end*/"
# text that only the older, patched-in versions of the mod (1.0 to 1.2) put into the script
OLD_PATCH = "dt.researchOverhaul"


class GameFileError(Exception):
    pass


# ── the container ────────────────────────────────────────────────────────────

class Bundle:
    """An assets.dat opened for reading."""

    def __init__(self, path):
        self.path = path
        self.size = os.path.getsize(path)
        self.f = open(path, "rb")
        try:
            self._parse()
        except Exception:
            self.f.close()
            raise

    def _parse(self):
        f = self.f
        self.header = f.read(16)
        if self.header[:4] != MAGIC:
            raise GameFileError("%s is not a game container (it does not start with 'c3ab')" % self.path)
        tag = f.read(4)
        raw = f.read(8)
        if tag != b"fdir" or len(raw) != 8:
            raise GameFileError("the file list is not where it is expected")
        (plen,) = struct.unpack(">Q", raw)
        if plen > self.size:
            raise GameFileError("the file list is longer than the file")
        payload = f.read(plen)
        if len(payload) != plen or plen < 4:
            raise GameFileError("the file list is cut short")
        (count,) = struct.unpack_from(">I", payload, 0)
        pos = 4
        self.entries = []
        for i in range(count):
            if pos + ENTRY_FIXED > plen:
                raise GameFileError("the file list ends inside entry %d" % i)
            a, off, s1, s2 = struct.unpack_from(">QQQQ", payload, pos)
            b = payload[pos + 32:pos + 36]
            nlen = payload[pos + 36]
            pos += ENTRY_FIXED
            name_raw = payload[pos:pos + nlen]
            pos += nlen
            if len(name_raw) != nlen:
                raise GameFileError("the file list ends inside a name")
            self.entries.append({"index": i, "a": a, "offset": off, "size": s1, "size2": s2, "b": bytes(b),
                                 "name_raw": bytes(name_raw), "name": name_raw.decode("utf-8", "replace")})
        self.dir_tail = payload[pos:]
        tag = f.read(4)
        raw = f.read(8)
        if tag != b"blob" or len(raw) != 8:
            raise GameFileError("the data part is not where it is expected")
        (self.blob_len,) = struct.unpack(">Q", raw)
        self.data_start = 0x1C + plen + 12
        if self.data_start + self.blob_len != self.size:
            raise GameFileError("the file is %d bytes, its parts add up to %d" % (self.size, self.data_start + self.blob_len))
        # members in the order their bytes are stored; they must follow each other without gaps.
        # An empty member starts where the next one starts: it is put before that one.
        self.order = sorted(self.entries, key=lambda e: (e["offset"], e["size"] > 0, e["index"]))
        cur = 0
        for e in self.order:
            if e["offset"] != cur:
                raise GameFileError("member %s is not where the one before it ends" % e["name"])
            cur += e["size"]
        if cur != self.blob_len:
            raise GameFileError("the members add up to %d bytes, the data part is %d" % (cur, self.blob_len))
        names = [e["name_raw"] for e in self.entries]
        if len(set(names)) != len(names):
            raise GameFileError("a member name occurs twice")

    def member(self, name):
        for e in self.entries:
            if e["name"] == name:
                if e["a"] != 0 or e["b"] != b"\0\0\0\0" or e["size"] != e["size2"]:
                    raise GameFileError("member %s is not stored plain; this tool cannot handle that" % name)
                return e
        raise GameFileError("there is no %s in %s" % (name, self.path))

    def read(self, e):
        self.f.seek(self.data_start + e["offset"])
        data = self.f.read(e["size"])
        if len(data) != e["size"]:
            raise GameFileError("member %s is cut short" % e["name"])
        return data

    def chunks(self, e):
        self.f.seek(self.data_start + e["offset"])
        left = e["size"]
        while left:
            chunk = self.f.read(min(CHUNK, left))
            if not chunk:
                raise GameFileError("member %s is cut short" % e["name"])
            left -= len(chunk)
            yield chunk

    def close(self):
        self.f.close()

    def __enter__(self):
        return self

    def __exit__(self, *exc):
        self.close()


def read_script(path):
    """The bytes of scripts/c3main.js inside the container at `path`."""
    with Bundle(path) as b:
        return b.read(b.member(SCRIPT))


def write_with_script(src, dst, data, progress=None):
    """Write a container to `dst` (which must not exist): `src` with scripts/c3main.js replaced by
    `data`. Header, member order, names and every other member's bytes are copied as they are; only
    offsets and the one size change. Returns the sha256 of the new file."""
    if os.path.exists(dst):
        raise GameFileError("%s is in the way" % dst)
    h = hashlib.sha256()
    with Bundle(src) as b:
        target = b.member(SCRIPT)
        offs, cur = {}, 0
        for e in b.order:
            offs[e["index"]] = cur
            cur += len(data) if e is target else e["size"]
        blob_len = cur
        parts = [struct.pack(">I", len(b.entries))]
        for e in b.entries:
            s1, s2 = (len(data), len(data)) if e is target else (e["size"], e["size2"])
            parts.append(struct.pack(">QQQQ", e["a"], offs[e["index"]], s1, s2) + e["b"] + bytes([len(e["name_raw"])]) + e["name_raw"])
        parts.append(b.dir_tail)
        directory = b"".join(parts)
        done, total = 0, 16 + 12 + len(directory) + 12 + blob_len
        with open(dst, "xb") as out:
            def put(chunk):
                nonlocal done
                out.write(chunk)
                h.update(chunk)
                done += len(chunk)
                if progress:
                    progress(done, total)
            put(b.header)
            put(b"fdir" + struct.pack(">Q", len(directory)))
            put(directory)
            put(b"blob" + struct.pack(">Q", blob_len))
            for e in b.order:
                if e is target:
                    put(data)
                else:
                    for chunk in b.chunks(e):
                        put(chunk)
            out.flush()
            os.fsync(out.fileno())
    return h.hexdigest()


def verify_against(src, dst, data, progress=None):
    """Read `dst` back and compare it with `src`: same header, same members in the same order, the
    script equal to `data`, every other member byte for byte the same. Raises GameFileError if not."""
    with Bundle(src) as a, Bundle(dst) as c:
        if a.header != c.header or a.dir_tail != c.dir_tail:
            raise GameFileError("the new file's header differs")
        if [e["name_raw"] for e in a.entries] != [e["name_raw"] for e in c.entries]:
            raise GameFileError("the new file lists other members")
        if [e["index"] for e in a.order] != [e["index"] for e in c.order]:
            raise GameFileError("the new file stores its members in another order")
        done, total = 0, c.blob_len
        for ea, ec in zip(a.entries, c.entries):
            if (ea["a"], ea["b"]) != (ec["a"], ec["b"]):
                raise GameFileError("member %s has other flags in the new file" % ea["name"])
            if ea["name"] == SCRIPT:
                if c.read(ec) != data:
                    raise GameFileError("the script in the new file is not the one that was written")
                done += ec["size"]
                continue
            if ea["size"] != ec["size"] or ea["size2"] != ec["size2"]:
                raise GameFileError("member %s has another size in the new file" % ea["name"])
            # two separate handles: each generator seeks its own file
            for x, y in zip(a.chunks(ea), c.chunks(ec)):
                if x != y:
                    raise GameFileError("member %s differs in the new file" % ea["name"])
                done += len(y)
                if progress:
                    progress(done, total)
    return True


def sha256_of(path, progress=None):
    h = hashlib.sha256()
    size, done = os.path.getsize(path), 0
    with open(path, "rb") as f:
        while True:
            chunk = f.read(CHUNK)
            if not chunk:
                break
            h.update(chunk)
            done += len(chunk)
            if progress:
                progress(done, size)
    return h.hexdigest()


# ── the loader block at the end of the script ────────────────────────────────

def split_loader(js):
    """(the game's own script, the loader block or None). The block is whatever install.py added:
    one line break and then everything from the begin mark to the end of the file."""
    i = js.rfind("\n" + BEGIN)
    if i < 0:
        if BEGIN in js or END in js:
            raise GameFileError("there are loader marks in the script, but not as a block at its end")
        return js, None
    block = js[i + 1:]
    if not block.rstrip("\n").endswith(END) or block.count(BEGIN) != 1 or block.count(END) != 1 or BEGIN in js[:i] or END in js[:i]:
        raise GameFileError("the loader block at the end of the script is not complete")
    return js[:i], block


def loader_info(block):
    """What the block's first line says: {level, id, version}."""
    m = re.match(re.escape(BEGIN) + r"(\d+) ([a-z0-9-]+) (\d+(?:\.\d+){0,3})\*/", block)
    if not m:
        raise GameFileError("the loader block does not start with a readable mark")
    return {"level": int(m.group(1)), "id": m.group(2), "version": m.group(3)}


def with_loader(game_js, block):
    if BEGIN in game_js or END in game_js:
        raise GameFileError("the script already has loader marks")
    if not (block.startswith(BEGIN) and block.rstrip("\n").endswith(END)):
        raise GameFileError("not a loader block")
    return game_js + "\n" + block


# ── reading the minified script ──────────────────────────────────────────────

_REGEX_PREV = set("(,=:[!&|?{};+-*%<>~^")
_REGEX_KW = {"return", "typeof", "case", "in", "of", "delete", "void", "throw", "new", "do", "else", "yield", "await"}
_SIG = re.compile(r"[\"'`/(){}\[\]]")
_HEAD = re.compile(r"(?:async\s+)?function\s*\*?\s*([\w$]+)\s*$")


def _skip_string(src, i):
    q = src[i]
    i += 1
    n = len(src)
    while i < n:
        c = src[i]
        if c == "\\":
            i += 2
            continue
        if q == "`" and c == "$" and i + 1 < n and src[i + 1] == "{":
            i = _skip_balanced(src, i + 1)
            continue
        if c == q:
            return i + 1
        i += 1
    return n


def _skip_regex(src, i):
    i += 1
    n = len(src)
    in_class = False
    while i < n:
        c = src[i]
        if c == "\\":
            i += 2
            continue
        if c == "[":
            in_class = True
        elif c == "]":
            in_class = False
        elif c == "/" and not in_class:
            i += 1
            while i < n and (src[i].isalnum() or src[i] == "_"):
                i += 1
            return i
        elif c == "\n":
            return i
        i += 1
    return n


def _is_regex_start(src, j):
    k = j - 1
    while k >= 0 and src[k].isspace():
        k -= 1
    if k < 0:
        return True
    p = src[k]
    if p in _REGEX_PREV:
        return True
    if p.isalnum() or p in "_$":
        e = k + 1
        while k >= 0 and (src[k].isalnum() or src[k] in "_$"):
            k -= 1
        return src[k + 1:e] in _REGEX_KW
    return False


def _skip_balanced(src, i):
    """src[i] is an opening bracket; the index just past the bracket that closes it."""
    pairs = {"(": ")", "[": "]", "{": "}"}
    stack = [pairs[src[i]]]
    i += 1
    n = len(src)
    while i < n and stack:
        c = src[i]
        if c in "\"'`":
            i = _skip_string(src, i)
            continue
        if c == "/":
            nxt = src[i + 1] if i + 1 < n else ""
            if nxt == "/":
                j = src.find("\n", i)
                i = n if j < 0 else j
                continue
            if nxt == "*":
                j = src.find("*/", i + 2)
                i = n if j < 0 else j + 2
                continue
            if _is_regex_start(src, i):
                i = _skip_regex(src, i)
                continue
        if c in pairs:
            stack.append(pairs[c])
        elif c in ")]}" and stack and c == stack[-1]:
            stack.pop()
        i += 1
    return i


def functions_between(js, start, end):
    """(name, start, end) of every function declared at the top level of js[start:end]."""
    out = []
    pos, depth, pending, opened = start, 0, None, None
    while True:
        m = _SIG.search(js, pos, end)
        if not m:
            return out
        j = m.start()
        c = js[j]
        if c in "\"'`":
            pos = _skip_string(js, j)
            continue
        if c == "/":
            nxt = js[j + 1] if j + 1 < end else ""
            if nxt == "/":
                k = js.find("\n", j)
                pos = end if k < 0 else k
            elif nxt == "*":
                k = js.find("*/", j + 2)
                pos = end if k < 0 else k + 2
            elif _is_regex_start(js, j):
                pos = _skip_regex(js, j)
            else:
                pos = j + 1
            continue
        if c in "([{":
            if depth == 0:
                if c == "(":
                    hm = _HEAD.search(js, max(start, j - 120), j)
                    pending = (hm.group(1), hm.start()) if hm else None
                elif c == "{" and pending:
                    opened, pending = pending, None
            depth += 1
        else:
            depth = max(0, depth - 1)
            if depth == 0 and c == "}" and opened:
                out.append((opened[0], opened[1], j + 1))
                opened = None
        pos = j + 1


def find_function(js, name):
    """The text of the one `function name(...) {...}` in js, or None if there is not exactly one."""
    hits = [m.start() for m in re.finditer(r"(?<![\w$.])(?:async\s+)?function\s*\*?\s*" + re.escape(name) + r"\(", js)]
    if len(hits) != 1:
        return None
    start = hits[0]
    q = _skip_balanced(js, js.index("(", start))
    while q < len(js) and js[q].isspace():
        q += 1
    if q >= len(js) or js[q] != "{":
        return None
    return js[start:_skip_balanced(js, q)]


def mentions(js, name):
    return re.search(r"(?<![\w$.])" + re.escape(name) + r"(?![\w$])", js) is not None


# ── the checksum the pack uses to recognise a game build ─────────────────────

def units(text):
    """The text as JavaScript sees it: UTF-16 code units."""
    data = text.encode("utf-16-le")
    return [data[i] | (data[i + 1] << 8) for i in range(0, len(data), 2)]


def cyrb53(text):
    """The checksum the pack computes in the game (src/pack/90-main.js, _rcxHash)."""
    m = 0xFFFFFFFF
    h1, h2 = 0xDEADBEEF, 0x41C6CE57
    for ch in units(text):
        h1 = ((h1 ^ ch) * 2654435761) & m
        h2 = ((h2 ^ ch) * 1597334677) & m
    h1 = (((h1 ^ (h1 >> 16)) * 2246822507) & m) ^ (((h2 ^ (h2 >> 13)) * 3266489909) & m)
    h2 = (((h2 ^ (h2 >> 16)) * 2246822507) & m) ^ (((h1 ^ (h1 >> 13)) * 3266489909) & m)
    return "%014x" % (4294967296 * (2097151 & h2) + h1)


def fingerprint(text):
    return [len(units(text)), cyrb53(text)]


def check_fit(js, sets):
    """Does the game script `js` fit one of the recorded game builds? `sets` is a list of
    {"game": ..., "fns": {name: [length, checksum]}}. Returns (game or None, names that differ for
    the last set tried). The same test the pack runs when the game starts."""
    miss = ["(no game build recorded)"]
    for s in sets:
        miss = []
        for name, want in sorted(s["fns"].items()):
            text = find_function(js, name)
            if text is None or fingerprint(text) != list(want):
                miss.append(name)
        if not miss:
            return s["game"], []
    return None, miss
