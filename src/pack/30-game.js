/* While a game is played: what the mod does once per game day, and what it draws differently.

   Two helpers of the game day live here: research investing that renews itself (31-invest.js) and
   news that comes without a window (32-news.js, with its news box in 34-news-box.js and that box's
   tabs for expenses and income in 38-money.js). Three more have nothing to do with the day: compact
   work counters (35-counters.js) changes how the offices' work counters are drawn, a new smartphone
   can start from a past model (36-model.js), and the autosave setting is kept (37-autosave.js). That
   last one mends a fault of the game and is on from the start; the other four are off until the
   player switches them on.

   The game counts its days in an event sheet. Every day that sheet calls a row of the game's own
   script functions, one after the other; the last of them is tickSoftwareEarnings. As on the
   research page, that function is not rewritten: it is kept and still called. A function of the
   mod stands in its place, calls the game's own one and then lets the helpers do their part. While
   neither of the day's helpers is switched on, the game's function is in its place, untouched.

   What the helpers rely on is mostly not script but event sheets: the order of the day's steps,
   what the rows of an array mean. That cannot be compared function by function. Instead the game's
   own record of when it was exported is compared with that of the game build the helpers were made
   for (tools/build.py reads it out of the game's data and puts it into _RCX_NEEDS). Another export
   is another game: the helpers stay off and the settings page says so.

   Functions of the game that these sources call or stand in for:
   also-needs: tickSoftwareEarnings showOfficeNotification financeRecord socialQueueThemeEvent */
var _RCX_PLAY_STORE = "dt.overhaul.game.v1",
    /* the five switches */
    _rcxAuto = false, _rcxQuiet = false, _rcxCompact = false, _rcxModel = false, _rcxKeep = true, _rcxPlayPrefsLoaded = false,
    /* the game's own function while the mod's stands in its place */
    _rcxDayOrig = null,
    /* the game builds whose script functions are the ones in this game; whether the game that is
       running is one of those builds (null: no game is running yet, so not known) */
    _rcxPlaySets = [], _rcxPlayData = null,
    /* a helper that failed stays off for the rest of this run of the game: helper -> what went wrong */
    _rcxPlayBroken = { auto: "", quiet: "", compact: "", model: "", keep: "" },
    /* what a helper is called when the console is told that it failed */
    _RCX_PLAY_NAMES = { auto: "auto-renew of research investing", quiet: "quiet news", compact: "compact work counters",
                        model: "starting from a past model", keep: "keeping the autosave setting" },
    /* the running game, once the mod listens to it */
    _rcxPlayWired = null;

function _rcxPlayLoadPrefs() {
    if (_rcxPlayPrefsLoaded) return;
    _rcxPlayPrefsLoaded = true;
    try {
        const raw = "undefined" != typeof localStorage ? localStorage.getItem(_RCX_PLAY_STORE) : null,
              p = raw ? JSON.parse(raw) : null;
        if (!p) return;
        "boolean" == typeof p.auto && (_rcxAuto = p.auto);
        "boolean" == typeof p.quiet && (_rcxQuiet = p.quiet);
        "boolean" == typeof p.compact && (_rcxCompact = p.compact);
        "boolean" == typeof p.model && (_rcxModel = p.model);
        "boolean" == typeof p.keep && (_rcxKeep = p.keep);
    } catch (e) {}
}

function _rcxPlaySavePrefs() {
    try {
        localStorage.setItem(_RCX_PLAY_STORE, JSON.stringify({ v: 1, auto: _rcxAuto, quiet: _rcxQuiet, compact: _rcxCompact, model: _rcxModel, keep: _rcxKeep }));
    } catch (e) {}
}

/* Called once at the start: which of the game builds the mod knows have exactly this game's script
   functions. The answer of _rcxCheck is for the settings page (it names what differs). */
function _rcxPlayCheck(sets) {
    _rcxPlaySets = (sets || []).filter(s => _rcxCheck([s]).ok);
    return _rcxCheck(sets);
}

/* The running game: the engine's own interface for scripts, which the game puts there itself. */
function _rcxRuntime() {
    const rt = globalThis.runtime;
    return rt && rt.globalVars && rt.objects && "function" == typeof rt.callFunction ? rt : null;
}

/* Is the game that is running one of the builds the helpers were made for? null while no game runs. */
function _rcxPlayDataFit() {
    if (null !== _rcxPlayData) return _rcxPlayData;
    const rt = _rcxRuntime();
    if (!rt) return null;
    let version = "", exported = NaN;
    try { version = String(rt.projectVersion), exported = rt.exportDate.getTime(); } catch (e) {}
    return _rcxPlayData = _rcxPlaySets.some(s => !!s.data && s.data.version === version && s.data.exported === exported);
}

/* Can the helpers work in this game? Not known (null) counts as yes until a game runs. */
function _rcxPlayAble() {
    return !!(_rcxFit && _rcxFit.play.ok) && !1 !== _rcxPlayDataFit();
}

/* What the settings page shows of the helpers. */
function _rcxPlayState() {
    return {
        fits: _rcxPlayAble(), auto: _rcxAuto, quiet: _rcxQuiet, compact: _rcxCompact, model: _rcxModel, keep: _rcxKeep, hooked: !!_rcxDayOrig,
        broken: { auto: _rcxPlayBroken.auto, quiet: _rcxPlayBroken.quiet, compact: _rcxPlayBroken.compact, model: _rcxPlayBroken.model, keep: _rcxPlayBroken.keep },
        /* the news box of quiet news and its tabs for expenses and income: what went wrong, if they were
           taken out; and whether the mod's note function stands in for the game's */
        box: _rcxNbBroken, money: _rcxMnBroken, notes: !!_rcxMnOrig,
        /* compact work counters: how many objects are drawn differently right now, and how many
           values someone else had changed before they could be put back (none are expected) */
        redrawn: _rcxCtItems ? _rcxCtItems.size : 0, odd: _rcxCtOdd,
        /* starting from a past model, and keeping the autosave setting: whether the mod's functions
           stand in for the game's */
        row: !!_rcxMdOrig, keeping: !!_rcxAsOrig
    };
}

/* The five switches. Switching one on again after it failed is how the player retries. */
function _rcxSetAuto(v) {
    _rcxPlayLoadPrefs(), _rcxAuto = !!v, _rcxPlaySavePrefs(), _rcxPlayBroken.auto = "", _rcxInvestShort = !1, _rcxPlaySync();
}

function _rcxSetQuiet(v) {
    _rcxPlayLoadPrefs(), _rcxQuiet = !!v, _rcxPlaySavePrefs(), _rcxPlayBroken.quiet = "", _rcxNewsDay = NaN, _rcxNbReset(), _rcxPlaySync();
}

/* Takes effect with the next frame the game draws; switched off, the counters are the game's at once. */
function _rcxSetCompact(v) {
    _rcxPlayLoadPrefs(), _rcxCompact = !!v, _rcxPlaySavePrefs(), _rcxPlayBroken.compact = "", _rcxCtDrop();
}

/* Takes effect when the game draws the screen where a new device gets its name. */
function _rcxSetModel(v) {
    _rcxPlayLoadPrefs(), _rcxModel = !!v, _rcxPlaySavePrefs(), _rcxPlayBroken.model = "", _rcxMdSync();
}

/* Takes effect at once, also on the settings screen that is open. */
function _rcxSetKeep(v) {
    _rcxPlayLoadPrefs(), _rcxKeep = !!v, _rcxPlaySavePrefs(), _rcxPlayBroken.keep = "", _rcxAsSync(), _rcxAsShow();
}

/* The mod's functions stand in for the game's only while a helper is switched on and able to work. */
function _rcxPlaySync() {
    _rcxMdSync(), _rcxAsSync(), _rcxMnSync();
    const want = _rcxPlayAble() && (_rcxAuto && !_rcxPlayBroken.auto || _rcxQuiet && !_rcxPlayBroken.quiet);
    want ? _rcxDayOrig || (_rcxDayOrig = tickSoftwareEarnings, tickSoftwareEarnings = _rcxDay)
         : _rcxDayOrig && (tickSoftwareEarnings = _rcxDayOrig, _rcxDayOrig = null, _rcxNewsDay = NaN);
}

/* The mod listens to the running game for two things: every frame, to show its switch in the research
   lab (33-invest-ui.js) and its news box in the offices (34-news-box.js) and, as the frame's last
   step, to place the work counters (35-counters.js); and whenever the game changes its screen
   (32-news.js, 35-counters.js). There is no game to listen to yet when the mod starts, so this looks
   again every second until there is one. */
function _rcxPlayWire() {
    if (_rcxPlayWired || !_rcxFit || !_rcxFit.play.ok) return;
    const rt = _rcxRuntime();
    if (!rt || "function" != typeof rt.addEventListener) return void setTimeout(_rcxPlayWire, 1e3);
    /* another build of the game than the helpers were made for: nothing is connected */
    if (!_rcxPlayDataFit()) return void _rcxPlaySync();
    try {
        rt.addEventListener("tick", _rcxArTick);
        rt.addEventListener("tick", _rcxNbTick);
        rt.addEventListener("beforeanylayoutend", _rcxArHide);
        rt.addEventListener("beforeanylayoutstart", _rcxNewsOnLayout);
        rt.addEventListener("tick2", _rcxCtTick);
        rt.addEventListener("beforeanylayoutend", _rcxCtDrop);
        _rcxPlayWired = rt;
    } catch (err) { console.warn("[DT overhaul] could not listen to the game", err); }
}

/* Stands in for the game's tickSoftwareEarnings: the game's own function first, with whatever it
   was given and whatever it returns or throws; then the helpers, which never throw into the game. */
function _rcxDay() {
    const own = _rcxDayOrig, r = own ? own.apply(this, arguments) : void 0;
    try { _rcxDayStep(); } catch (err) { console.warn("[DT overhaul] the helpers of the game day failed", err); }
    return r;
}

function _rcxDayStep() {
    const rt = _rcxRuntime();
    if (!rt) return;
    /* another build of the game than the helpers were made for: step aside, for good */
    if (!_rcxPlayDataFit()) return void _rcxPlaySync();
    const day = Number(rt.globalVars.DayTotal);
    if (!Number.isFinite(day)) return;
    _rcxHelper("auto", _rcxAuto, () => _rcxInvestStep(rt));
    _rcxHelper("quiet", _rcxQuiet, () => _rcxNewsStep(rt, day));
}

function _rcxHelper(name, on, step) {
    if (!on || _rcxPlayBroken[name]) return;
    try { step(); } catch (err) { _rcxPlayBreak(name, err); }
}

/* A helper failed: it is off until the player switches it on again or the game is started again.
   The other one goes on; with none left the game's own function is back in its place. */
function _rcxPlayBreak(name, err) {
    _rcxPlayBroken[name] = String(err && err.message || err).slice(0, 200) || "error";
    console.warn("[DT overhaul] " + _RCX_PLAY_NAMES[name] + " switched off after an error", err);
    _rcxPlaySync();
    try { _rcxChanged(); } catch (e) {}
}

/* One of the game's arrays (they are objects of the game engine, one instance each). */
function _rcxArr(rt, name) {
    const type = rt.objects[name], inst = type && "function" == typeof type.getFirstInstance ? type.getFirstInstance() : null;
    if (!inst || "function" != typeof inst.getAt || "function" != typeof inst.setAt || "function" != typeof inst.setSize)
        throw new Error("the game has no array called " + name);
    return inst;
}

/* A sum of money the way the game writes it: $1 000 000. */
function _rcxMoney(n) {
    return "$" + String(Math.round(Math.abs(n))).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
}
