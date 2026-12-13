/* Keep the autosave setting: the player's choice and the campaign progress side by side.

   The game's settings have a row "Autosave": off, or how many game days pass between two saves the
   game makes by itself. The game keeps that choice in the last cell of its settings, ArraySettings
   (0, 11). Into the very same cell the game writes the campaign progress, as a text: the latest year
   any company has reached, which opens the later start years for a new company, and the
   achievements. Only what was written last is left. With every progress that is recorded (a new
   latest year, a first achievement, a look at the screen for a new company with a saved game past
   2008) the choice is gone, and the game saves every 90 days again, also for a player who had
   switched it off. The other way round, "Apply" in the settings wipes the progress out; the game then
   works the year out anew from the saved games there are, and what those do not show is locked again.

   With this switched on the cell holds both. It stays the game's own text, with the choice as one more
   entry: {"maxYear":2014,"ach":["..."],"money":0,"autosave":"OFF"}. Of such a text the game takes only
   the entries it knows, so it reads its progress as ever, and it saves the cell together with its
   other settings, in its file Settings.dt. The mod keeps nothing of its own. With this switched off,
   or without the mod, the game finds its progress and goes by 90 days, as it always did, and the next
   time it writes the cell the entry is gone.

   Three functions of the game are kept and still called, with one of the mod in their place:
     _autoSaveAt        works out the choice from the cell, for the settings screen and for the day:
                        now from that entry as well
     _persistUnlocks    writes the progress into the cell: the choice that stands there goes along
     applyGameSettings  "Apply", writes the choice into the cell: the progress is read before that and
                        put back around the choice. The game writes its file only after that: it only
                        puts it in a queue, and the queue waits until the click is dealt with

   Functions and variables of the game these rely on besides the ones called below:
   also-needs: applyGameSettings readAutoSaveDays S_AUTOSAVE _readSettings _persistSettings
   saveArraysToFile _enqueue2 */
var /* the game's own three functions while the mod's stand in their place */
    _rcxAsOrig = null;

/* The mod's functions stand in for the game's only while this is switched on and able to work. */
function _rcxAsSync() {
    const want = _rcxPlayAble() && _rcxKeep && !_rcxPlayBroken.keep, o = _rcxAsOrig;
    if (want && !o) {
        _rcxAsOrig = { at: _autoSaveAt, persist: _persistUnlocks, apply: applyGameSettings };
        _autoSaveAt = _rcxAsAt, _persistUnlocks = _rcxAsPersist, applyGameSettings = _rcxAsApply;
    } else if (!want && o) {
        _autoSaveAt = o.at, _persistUnlocks = o.persist, applyGameSettings = o.apply, _rcxAsOrig = null;
    }
}

/* The settings screen reads the choice when it is opened, and keeps it twice: what holds, and what is
   chosen on the screen. "Apply" can be pressed while the two differ. The switch of this helper is on
   that same screen, so after a click on it what holds is read anew. Something chosen there and not
   applied yet stays chosen. */
function _rcxAsShow() {
    if (!_draft || !_saved) return;
    const chosen = _draft.autosave !== _saved.autosave;
    _saved.autosave = readAutoSaveDays(), chosen || (_draft.autosave = _saved.autosave);
}

/* Does one of the stand-ins have anything to do here? Not without the game's settings; and in another
   build of the game than the helpers were made for they step aside, for good. */
function _rcxAsHere(settings) {
    if (!settings) return !1;
    const fit = _rcxPlayDataFit();
    !1 === fit && _rcxPlaySync();
    return !0 === fit;
}

/* Is this a choice? The game's own function says which days it stands for; what it does not know it
   takes for 90. Returned the way the game writes it ("OFF", or the number of days); null: it is none. */
function _rcxAsChoice(own, v) {
    const days = own.at({ getAt: () => v });
    return 0 === days ? "OFF" : Number(v) === days ? days : null;
}

/* The choice that stands in the cell: alone, as the game's "Apply" leaves it there, or in the text of
   the progress. */
function _rcxAsKept(own, settings) {
    const v = settings.getAt(0, S_AUTOSAVE);
    if ("string" != typeof v || "{" !== v.trim()[0]) return _rcxAsChoice(own, v);
    let text = null;
    try { text = JSON.parse(v); } catch (e) { /* not readable for the game either */ }
    return text ? _rcxAsChoice(own, text.autosave) : null;
}

/* Stands in for the game's _autoSaveAt: after how many days it saves, 0 for never. */
function _rcxAsAt(settings) {
    const own = _rcxAsOrig;
    try {
        const kept = _rcxAsHere(settings) ? _rcxAsKept(own, settings) : null;
        if (null !== kept) return "OFF" === kept ? 0 : kept;
    } catch (err) { _rcxPlayBreak("keep", err); }
    return own.at(settings);
}

/* Stands in for the game's _persistUnlocks. The choice is on the game's own list of the progress only
   for as long as the game makes its text of it: what the game keeps in memory stays as it is. */
function _rcxAsPersist() {
    const own = _rcxAsOrig;
    let list = null;
    try {
        const settings = _getArray6("ArraySettings"), kept = _rcxAsHere(settings) ? _rcxAsKept(own, settings) : null;
        if (null !== kept && _unlocks) list = _unlocks, list.autosave = kept;
    } catch (err) { _rcxPlayBreak("keep", err); }
    try { return own.persist.apply(this, arguments); } finally { list && delete list.autosave; }
}

/* Stands in for the game's applyGameSettings. The progress has to be read while it is still there:
   the game reads it once and has it in memory from then on. */
function _rcxAsApply() {
    const own = _rcxAsOrig;
    let both = !1;
    try { both = _rcxAsHere(_getArray6("ArraySettings")) && !!_readUnlocks(); } catch (err) { _rcxPlayBreak("keep", err); }
    const done = own.apply.apply(this, arguments);
    try { both && done && _persistUnlocks(!1); } catch (err) { _rcxPlayBreak("keep", err); }
    return done;
}
