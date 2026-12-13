/* Quiet news: news of the game's timeline no longer comes as a window that stops the game. It goes
   into the news box of the offices (34-news-box.js), or shows as a note if that is not on screen.

   How the game delivers its timeline news (new technologies, new kinds of device and so on): on
   the day a news item is due, its function TimelineChecking does up to three things with it.
     1. If the player has that item switched on in the game's own settings ("Assistant
        notifications"), it is put into the queue of windows, the array ArrayGameAssistant. At the
        end of the day the game opens a window for the first entry of that queue, and time stands
        still until OK is clicked.
     2. Its text is put into the queue of notes, ArrayGameMiniAssistant. The game shows one note
        from that queue the next time a news item is due, which can be many days later: the note
        on screen next to a news window belongs to the news before it.
     3. Its text and the date are added to the news list (ArrayNews).
   Clicking OK also makes the game look for another item due on the same day. Without a window
   nobody clicks OK, and a second item of the same day is never delivered at all.

   The function takes one item per call: the last entry of the game's timeline (DictionaryTimeline,
   534 names, each with the game day it is next due) whose day is today. For 523 of them it does
   all three things and moves the entry on to its next day. Four kinds of item it only moves on
   (ArrayOnlineFunctions and three more): no window, no note, and the news list gets whatever is
   first in the queue of notes, which is an entry without a text when that queue is empty. Six
   names it has no part for at all ("SmartTV (TV)", due on game day 259, is the first): such an
   entry is never moved on, stays due for the whole day, and is named again by every call, each
   time with one more entry in the news list.

   With this helper switched on, once per game day, before the game opens any window:
     - today's item is shown right away: by the news box if that is on screen, otherwise as a note
       with the game's own note function;
     - the game is asked for further items due today, as the OK button would do, until there are
       none, and those are shown too; it is not asked again after an item it has not moved on,
       which it would only name once more (up to 1.5.0 it was asked forty times on such a day, and
       the news list got forty entries without a text);
     - the timeline's items are taken out of the queue of windows.
   The news list is filled by the game as always. Only timeline news is touched: an entry of the
   window queue is taken out only if its name is one of the timeline's own (the keys of the game's
   DictionaryTimeline). Reviews, awards, hints, the bank, random events, the tutorial and everything
   else that asks for a decision or leads to another screen keep their windows.

   The game's own choices under "Assistant notifications" are not changed. Switched off, the helper
   leaves everything to the game again. */
var _RCX_NEWS_MS = 7e3, _RCX_NEWS_MAX = 7,
    /* more news items on one day than this are left to the game */
    _RCX_NEWS_CHAIN = 40,
    /* the game day of the helper's last step */
    _rcxNewsDay = NaN;

function _rcxNewsQueues(rt) {
    const notes = _rcxArr(rt, "ArrayGameMiniAssistant"), queue = _rcxArr(rt, "ArrayGameAssistant"), list = _rcxArr(rt, "ArrayNews");
    if (1 !== notes.depth || 1 !== queue.depth || notes.height < 1 || queue.height < 1 || list.height < 2)
        throw new Error("the game's news queues are not kept the way they were");
    return { notes: notes, queue: queue, list: list };
}

function _rcxNewsStep(rt, day) {
    const q = _rcxNewsQueues(rt), g = rt.globalVars, names = _rcxNewsTimeline(rt),
          /* the helper ran yesterday too: every note in the queue has come in since then */
          fresh = day === _rcxNewsDay + 1,
          /* Did the game name a timeline item, and has it moved that item on to its next day? Only
             then is there a point in asking it for another one. */
          moved = () => {
              const name = String(g.TimelineCheckingTheme);
              return "" !== name && names.has(name) && Number(names.get(name)) !== day;
          };
    _rcxNewsDay = day;
    /* did the game deliver a timeline item today? Then its name is still in the game's variable. */
    let more = null !== _rcxNewsToday(rt, q.list) && moved();
    _rcxNewsNotes(rt, q, fresh);
    for (let k = 0; more && k < _RCX_NEWS_CHAIN; k++) {
        rt.callFunction("TimelineChecking");
        (more = moved()) && _rcxNewsNotes(rt, q, !0);
    }
    _rcxNewsUnqueue(rt, q.queue);
}

/* The game's timeline: the names of its items, each with the game day it is next due. */
function _rcxNewsTimeline(rt) {
    const type = rt.objects.DictionaryTimeline, dict = type && "function" == typeof type.getFirstInstance ? type.getFirstInstance() : null,
          names = dict && "function" == typeof dict.getDataMap ? dict.getDataMap() : null;
    if (!names || "function" != typeof names.has || "function" != typeof names.get) throw new Error("the game's timeline is not kept the way it was");
    return names;
}

/* today, the way the game writes a date into its news list: 02.03.2010 */
function _rcxNewsDate(rt) {
    const g = rt.globalVars, two = n => String(n).padStart(2, "0");
    return two(g.Day) + "." + two(g.Month) + "." + g.Year;
}

/* The text of the newest entry of the news list, if the game made it today; null otherwise. */
function _rcxNewsToday(rt, list) {
    return list.width > 0 && String(list.getAt(0, 1)) === _rcxNewsDate(rt) ? String(list.getAt(0, 0)) : null;
}

/* Show what waits in the game's queue of notes, oldest first, and empty that queue.
   `all`: everything in it has come in since the helper last looked, so all of it is shown. Otherwise
   (the first day with the helper, or after another game was loaded) only today's news item is:
   the rest is of unknown age, and the game has its texts in the news list already. */
function _rcxNewsNotes(rt, q, all) {
    const notes = q.notes, w = notes.width | 0;
    if (w < 1) return;
    const today = _rcxNewsToday(rt, q.list);
    let saved = [];
    try { saved = _saveToastTexts(); } catch (e) {}
    for (let x = w - 1; x >= 0; x--) {
        const v = notes.getAt(x, 0);
        /* not a text: an entry that was never filled. "Game saved": the game has shown that itself. */
        if ("string" != typeof v || !v || saved.includes(v)) continue;
        /* the news box shows it (34-news-box.js); without the box, and if it is not news, it is a note
           (and a note about money finds its way into the box by itself, 38-money.js) */
        (all || v === today) && (_rcxNbTakes(q.list, v) || showOfficeNotification(v, _RCX_NEWS_MS, _RCX_NEWS_MAX));
    }
    notes.setSize(0, notes.height, 1);
}

/* Take the timeline's items out of the queue of windows; everything else keeps its place and order. */
function _rcxNewsUnqueue(rt, queue) {
    const w = queue.width | 0, h = queue.height | 0;
    if (w < 1) return 0;
    const names = _rcxNewsTimeline(rt), keep = [];
    for (let x = 0; x < w; x++) {
        const name = queue.getAt(x, 0);
        if ("string" == typeof name && names.has(name)) continue;
        const col = [];
        for (let y = 0; y < h; y++) col.push(queue.getAt(x, y));
        keep.push(col);
    }
    if (keep.length === w) return 0;
    queue.setSize(keep.length, h, 1);
    for (let x = 0; x < keep.length; x++) for (let y = 0; y < h; y++) queue.setAt(keep[x][y], x, y);
    return w - keep.length;
}

/* The game is about to show another screen. The office opens a window at once if the queue of
   windows is not empty, without waiting for the day to end: a game that was just loaded, or one in
   which the helper was just switched on, may still have timeline news waiting there. */
function _rcxNewsOnLayout() {
    if (!_rcxQuiet || _rcxPlayBroken.quiet || !_rcxDayOrig) return;
    try {
        const rt = _rcxRuntime();
        rt && _rcxPlayDataFit() && _rcxNewsUnqueue(rt, _rcxNewsQueues(rt).queue);
    } catch (err) { _rcxPlayBreak("quiet", err); }
}
