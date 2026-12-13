/* Start-up: does this game build fit, what is switched on, and what the settings page can ask for.

   The mod calls functions and reads variables of the game by their names inside the game's script.
   Those names can change with any game update, and a name that still exists can then mean something
   else. So before anything is connected, the text of every game function the mod relies on is compared
   with what it was in the game build the mod was made for (length and a checksum, in _RCX_NEEDS; the
   list is worked out by tools/build.py). One difference and that part of the mod stays off: the game
   then runs exactly as it would without the mod. */
var _rcxHost = host, _RCX_VERSION = "__PACK_VERSION__", _rcxFit = null,
    _RCX_NEEDS = __PACK_NEEDS__;

/* 53-bit checksum of a text (cyrb53), as 14 hex digits; tools/build.py computes the same. */
function _rcxHash(str) {
    let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
    for (let i = 0; i < str.length; i++) {
        const ch = str.charCodeAt(i);
        h1 = Math.imul(h1 ^ ch, 2654435761), h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).padStart(14, "0");
}

/* A function of the game, by name (looked up where the game's own script would find it). */
function _rcxGame(name) {
    return /^[A-Za-z_$][\w$]*$/.test(name) ? eval(name) : void 0;
}

/* `sets`: one entry per game build the mod knows: { game, fns: { name: [length, checksum] } }. */
function _rcxCheck(sets) {
    let miss = ["(no game build listed)"];
    for (const set of sets || []) {
        miss = [];
        for (const name of Object.keys(set.fns)) {
            let f;
            try { f = _rcxGame(name); } catch (e) { f = void 0; }
            const want = set.fns[name], text = "function" == typeof f ? Function.prototype.toString.call(f) : "";
            (text.length !== want[0] || _rcxHash(text) !== want[1]) && miss.push(name);
        }
        if (!miss.length) return { ok: !0, game: set.game, miss: miss };
    }
    return { ok: !1, game: "", miss: miss };
}

/* What the settings page shows. */
function _rcxState() {
    return {
        version: _RCX_VERSION,
        fits: !!(_rcxFit && _rcxFit.research.ok), game: _rcxFit && _rcxFit.research.game || "",
        on: _rcxOn, active: !!_rcxOrig, broken: _rcxBroken, side: _rcxSideWanted, menu: !!_rcxMenuOrig,
        /* the helpers while a game is played (30-game.js) */
        play: _rcxPlayState(),
        miss: _rcxFit ? { research: _rcxFit.research.miss, menu: _rcxFit.menu.miss, play: _rcxFit.play.miss } : null
    };
}

/* The main switch. Takes effect at once, also while the research screen is open. */
function _rcxSetOn(v) {
    _rcxLoadPrefs(), _rcxOn = !!v, _rcxSavePrefs();
    _rcxOn ? (_rcxBroken = "", _rcxFit.research.ok && _rcxInstall()) : _rcxUninstall();
    _rcxRedraw();
}

/* Device list on the left, or the small device buttons above the cards. */
function _rcxSetSide(v) {
    _rcxLoadPrefs(), _rcxSideWanted = !!v, _rcxSavePrefs();
    _rcxOrig && _rcxRedraw();
}

function _rcxBoot() {
    _rcxLoadPrefs();
    _rcxPlayLoadPrefs();
    _rcxFit = { research: _rcxCheck(_RCX_NEEDS.research), menu: _rcxCheck(_RCX_NEEDS.menu), play: _rcxPlayCheck(_RCX_NEEDS.play) };
    _rcxFit.research.ok || console.warn("[DT overhaul] research page not switched on: these game functions are not the ones it was made for:", _rcxFit.research.miss.join(", "));
    _rcxFit.menu.ok || console.warn("[DT overhaul] no settings page: these game functions are not the ones it was made for:", _rcxFit.menu.miss.join(", "));
    _rcxFit.play.ok || console.warn("[DT overhaul] no helpers while playing: these game functions are not the ones they were made for:", _rcxFit.play.miss.join(", "));
    try {
        _rcxFit.research.ok && _rcxOn && _rcxInstall();
        _rcxFit.menu.ok && _rcxMenuInstall();
    } catch (err) {
        /* half-connected is worse than not connected: everything back, and say so */
        _rcxUninstall(), _rcxMenuBreak(err);
        throw err;
    }
    /* the helpers while playing are an extra: whatever goes wrong with them, the rest of the mod runs */
    try { _rcxPlaySync(), _rcxPlayWire(); } catch (err) { console.warn("[DT overhaul] the helpers while playing could not be connected", err); }
    /* should the research screen be open already, it is drawn again with the mod */
    _rcxOrig && _rcxRedraw();
    try { _rcxHost.onChange(_rcxChanged); } catch (e) {}
    return { id: "__PACK_ID__", version: _RCX_VERSION, state: _rcxState, setOn: _rcxSetOn, setSide: _rcxSetSide,
             setAuto: _rcxSetAuto, setQuiet: _rcxSetQuiet, setCompact: _rcxSetCompact, setModel: _rcxSetModel, setKeep: _rcxSetKeep };
}
