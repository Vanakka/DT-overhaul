/*dtmod-host:begin @@LEVEL@@ @@ID@@ @@VERSION@@*/
/* Loader for a mod package ("pack") of Devices Tycoon.

   It has to run inside the game's script (scripts/c3main.js inside www/assets.dat), after the game's own
   part. There are two ways to get it there: the text file DToverhaul.js beside the game's program holds
   this block and lets the game's engine run it in that place (src/starter.js; no file of the game is
   changed), or tools/install.py adds it once to the end of the script itself.

   By itself it changes nothing of the game. It starts the pack that is built into this block, or a
   newer one it downloaded earlier, and it looks for newer packs at one fixed address (BASE below). A
   downloaded pack is used only if it carries a signature made with the key whose public half is written
   below; the check is repeated every time the game starts. */
var __dtmodEval__ = function (__dtmodCode__) { return eval(__dtmodCode__); };
(function () {
    "use strict";
    var G = globalThis;
    if (G.__dtModHost) return;
    var HOST = @@LEVEL@@, ID = "@@ID@@", BASE = @@BASE@@, REPO = @@REPO@@, KEY = @@KEY@@, BUILTIN = @@BUILTIN@@,
        K = "dtmod." + ID, MAX = 2097152, GAP = 6e5;

    /* Remembered between runs of the game: the switch for looking for updates, a downloaded pack with
       its signature, and the version of a downloaded pack that failed here (it is not used again). */
    var store = null, state = {};
    try { store = G.localStorage, store.getItem(K); } catch (e) { store = null; }
    function get(k) { try { return store ? store.getItem(k) : null; } catch (e) { return null; } }
    function put(k, v) { try { return !!store && (null === v ? store.removeItem(k) : store.setItem(k, v), !0); } catch (e) { return !1; } }
    try { state = JSON.parse(get(K) || "{}"); } catch (e) { state = {}; }
    (!state || "object" != typeof state || Array.isArray(state)) && (state = {});
    function save() { put(K, JSON.stringify(state)); }

    var subtle = G.crypto && G.crypto.subtle || null,
        why = !store ? "nothing can be saved here" : !subtle ? "signatures cannot be checked here" : "function" != typeof G.fetch ? "nothing can be downloaded here" : "",
        running = null, handle = null, problem = "", key = null, busy = null, listeners = [],
        upd = { state: why ? "unavailable" : "idle", version: "", message: why };

    function tell() { for (var i = 0; i < listeners.length; i++) try { listeners[i](); } catch (e) {} }
    function set(s, v, m) { upd = { state: s, version: v || "", message: m || "" }, tell(); }

    /* "1.3.0" against "1.10": number by number */
    function cmp(a, b) {
        var x = String(a).split("."), y = String(b).split(".");
        for (var i = 0; i < Math.max(x.length, y.length); i++) {
            var d = (parseInt(x[i], 10) || 0) - (parseInt(y[i], 10) || 0);
            if (d) return d < 0 ? -1 : 1;
        }
        return 0;
    }

    /* A pack is a small JSON file: which mod, which version, which loader it needs, and its code. */
    function parse(text) {
        var p = null;
        try { p = JSON.parse(text); } catch (e) {}
        if (!p || p.id !== ID || "string" != typeof p.version || !/^\d{1,5}(\.\d{1,5}){0,3}$/.test(p.version) ||
            "string" != typeof p.code || !(p.host >= 1)) throw new Error("not a pack of this mod");
        if (p.host > HOST) throw new Error("it needs a newer loader: install the mod again");
        return p;
    }

    /* Packs are plain ASCII, so the text that is kept and the bytes that were signed are the same thing. */
    function bytesOf(text) {
        var b = new Uint8Array(text.length);
        for (var i = 0; i < text.length; i++) {
            var c = text.charCodeAt(i);
            if (c > 127) throw new Error("not plain text");
            b[i] = c;
        }
        return b;
    }
    function textOf(bytes) {
        var s = "";
        for (var i = 0; i < bytes.length; i += 4096) {
            var part = bytes.subarray(i, i + 4096);
            for (var j = 0; j < part.length; j++) if (part[j] > 127) throw new Error("not plain text");
            s += String.fromCharCode.apply(null, part);
        }
        return s;
    }
    function unb64(s) {
        var raw = atob(s), b = new Uint8Array(raw.length);
        for (var i = 0; i < raw.length; i++) b[i] = raw.charCodeAt(i);
        return b;
    }

    /* true when `sig` is this mod's signature of `bytes` (ECDSA P-256 with SHA-256) */
    function signed(bytes, sig) {
        key = key || subtle.importKey("jwk", KEY, { name: "ECDSA", namedCurve: "P-256" }, !1, ["verify"]);
        return key.then(function (k) { return subtle.verify({ name: "ECDSA", hash: "SHA-256" }, k, unb64(sig), bytes); });
    }

    function download(name) {
        var ac = "function" == typeof AbortController ? new AbortController : null,
            timer = setTimeout(function () { ac && ac.abort(); }, 15e3);
        return G.fetch(BASE + name, { cache: "no-store", credentials: "omit", mode: "cors", redirect: "follow", referrerPolicy: "no-referrer", signal: ac ? ac.signal : void 0 })
            .then(function (r) {
                if (!r.ok) throw new Error("the server answered " + r.status);
                return r.arrayBuffer();
            })
            .then(function (b) {
                clearTimeout(timer);
                if (b.byteLength > MAX) throw new Error("the file is too large");
                return new Uint8Array(b);
            }, function (e) {
                clearTimeout(timer);
                throw e && "AbortError" === e.name ? new Error("no answer in time") : e instanceof TypeError ? new Error("no connection") : e;
            });
    }

    /* Run a pack: its code is one function, evaluated where the game's own script is, so that it can
       reach the game's functions; it gets the small interface `api` below and nothing else. */
    function start(p, source) {
        running = { version: p.version, source: source };
        try {
            var make = __dtmodEval__("(" + p.code + "\n)");
            if ("function" != typeof make) throw new Error("the pack has no code");
            return handle = make(api), !0;
        } catch (e) {
            console.warn("[dtmod] the " + source + " pack " + p.version + " did not start", e);
            return problem = String(e && e.message || e), running = null, handle = null, !1;
        }
    }

    /* Look for a newer pack. If there is one it is downloaded, checked and kept; it is used from the
       next start of the game on. Never throws: the outcome is in update(). */
    function check() {
        if (why) return Promise.resolve(api.update());
        if (busy) return busy;
        set("checking");
        var now = running ? running.version : "0";
        return busy = download("latest.json").then(function (b) {
            var m = null;
            try { m = JSON.parse(textOf(b)); } catch (e) {}
            if (!m || m.id !== ID || "string" != typeof m.version || !/^\d{1,5}(\.\d{1,5}){0,3}$/.test(m.version) || "string" != typeof m.sig ||
                "string" != typeof m.file || !/^[A-Za-z0-9][A-Za-z0-9._-]{0,80}\.json$/.test(m.file))
                throw new Error("the answer is not this mod's update list");
            if (cmp(m.version, now) <= 0) return set("current");
            if (state.bad === m.version) return set("error", "", "version " + m.version + " did not work here; waiting for the next one");
            if (state.have === m.version && get(K + ".pack")) return set("ready", m.version);
            return download(m.file).then(function (bytes) {
                return signed(bytes, m.sig).then(function (ok) {
                    if (!ok) throw new Error("the downloaded file is not signed with this mod's key");
                    var text = textOf(bytes), p = parse(text);
                    if (p.version !== m.version || cmp(p.version, now) <= 0) throw new Error("the downloaded file is not the version that was announced");
                    if (!put(K + ".pack", text) || !put(K + ".sig", m.sig)) throw new Error("the update could not be saved");
                    state.have = p.version, set("ready", p.version);
                });
            });
        }).catch(function (e) {
            set("error", "", String(e && e.message || e).slice(0, 160));
        }).then(function () {
            return busy = null, state.last = Date.now(), save(), api.update();
        });
    }

    /* everything a pack can ask of the loader */
    var api = {
        host: HOST, id: ID, repo: REPO,
        running: function () { return running ? { version: running.version, source: running.source } : null; },
        update: function () { return { state: upd.state, version: upd.version, message: upd.message }; },
        check: check,
        auto: function (v) { return arguments.length && (state.auto = !!v, save()), !1 !== state.auto; },
        onChange: function (fn) { "function" == typeof fn && listeners.push(fn); },
        /* a part of the running pack gave up: if the pack was a downloaded one it is not used again */
        report: function (what, message) {
            problem = String(what) + ": " + String(message);
            running && "update" === running.source && (state.bad = running.version, save());
        }
    };
    G.__dtModHost = {
        host: HOST, id: ID, check: check,
        info: function () { return { running: api.running(), update: api.update(), problem: problem, state: handle && "function" == typeof handle.state ? handle.state() : null }; }
    };

    var builtin = null, text = get(K + ".pack"), sig = get(K + ".sig");
    function drop() { put(K + ".pack", null), put(K + ".sig", null), delete state.have, save(); }
    function begin() {
        try {
            running || start(builtin, "built-in");
            /* a little after the game has started, and not more often than every ten minutes. (A last time
               far ahead of now was written while the PC's clock was wrong: it does not hold anything up.) */
            !why && !1 !== state.auto && !(Math.abs(Date.now() - (state.last || 0)) < GAP) && setTimeout(check, 8e3);
        } catch (e) { console.warn("[dtmod] the loader stopped", e); }
    }
    /* nothing that goes wrong in here may reach the game's own script */
    try {
        builtin = parse(BUILTIN);
        if (text && sig && subtle) {
            /* a pack downloaded earlier: signature again, newer than the built-in one, not known to fail */
            Promise.resolve().then(function () { return signed(bytesOf(text), sig); }).then(function (ok) {
                var p = ok ? parse(text) : null;
                if (!p || cmp(p.version, builtin.version) <= 0 || state.bad === p.version) return drop();
                start(p, "update") || (state.bad = p.version, drop());
            }).catch(function (e) {
                console.warn("[dtmod] the downloaded pack was not used", e), drop();
            }).then(begin);
        } else begin();
    } catch (e) { console.warn("[dtmod] the loader did not start", e); }
})();
/*dtmod-host:end*/
