/* The news box: where quiet news shows what happens while an office is on screen. It has three tabs:
   the news, what the company has spent, and what it has earned.

   Up to version 1.5.0 quiet news showed every news item as one of the game's notes. A note stays
   for seven seconds and up to seven are shown at once, so at a fast game speed the notes pile up
   over the lower right part of the office. The box takes the place of that pile: one small card
   where the lowest note would be, always of the same size, with the newest item (the game's news
   texts are 60 to 200 letters long, so it gets two lines), and below it the three tabs. The tab of
   the news says how many items have come in since the player last looked; the other two say what
   this month has cost and brought so far.

   A click on a tab opens its list above the tabs; the game keeps running. Another tab changes the
   list; the same tab, the arrow, a click elsewhere or Esc closes it. The tabs stay where they are,
   open or closed. Every list has the newest on top. Marked are the news items that have come in since
   the last look, and in the other two lists the kinds a note has told of since then.

   Nothing is kept twice. The news are the game's own news list (the array ArrayNews, which the game
   cuts to its last 50 items and shows on its news page), each item with the kind of device that page
   files it under. Expenses and income are the game's own record of its finances: that part is in
   38-money.js. A link below the list leads to the game's page with all of it: the news page, or the
   finances on the page with the company's statistics.

   The game's notes are a stack on the page itself, placed by the game's function _applyNotifScale.
   The box is an element of its own, placed by that same function, and while it is on screen the
   game's stack sits above it instead of in its place. What is neither news nor one of the notes about
   money ("Game saved", not enough money for research investing) stays a note.

   The box is only the way quiet news shows things. It is on screen wherever the game's days pass: in
   the offices, while no window of the game is open and no device is being put together. Should
   anything come in at another moment, or after the box has failed, it is a note, as in 1.5.0. */
var _RCX_NB_KEEP = 50,
    /* the game's offices: the screens on which its days pass */
    _RCX_NB_OFFICE = /^(?:BOSS OFFICE|(?:DESIGNER|PROGRAMMER|ENGINEER) OFFICE \d+)$/,
    _RCX_NB_DATE = /^\s*\d{1,2}\.\d{1,2}\.\d{3,4}\s*$/,
    /* the tabs, from the left: the news, expenses, income */
    _RCX_NB_TABS = ["news", "exp", "inc"],
    /* a note about money stands on the closed card for 5 seconds (the game's own note for 3, or for 6 or 7
       if another note has set that before); but only for half of that if something else waits for its place */
    _RCX_NB_SAY_MS = 5e3, _RCX_NB_SAY_LEAST_MS = 2.5e3,
    /* the game's languages in its own order */
    _RCX_NB_LANGS = ["en", "ru", "de", "fr", "it", "es", "hi", "tr", "pt", "uk", "id", "pl", "zh", "ko", "ja"],
    _rcxNbEl = null, _rcxNbShown = false, _rcxNbBroken = "",
    /* the tab whose list is open; "" while the box is closed */
    _rcxNbOpen = "",
    /* the item that was the newest when the player last looked (null: not looked yet), how many
       have come in since, and the game day on which the box was last on screen; and the moment it left */
    _rcxNbSeen = null, _rcxNbUnread = 0, _rcxNbDay = NaN, _rcxNbLeft = 0,
    /* the news list as last read, its newest item (null: there is none; undefined: not looked yet since the
       box came on screen), the window's size, and a count of the game's frames */
    _rcxNbMark = null, _rcxNbTop, _rcxNbSize = "", _rcxNbBeat = 0,
    /* the notes about money that stand on the closed card right now, the newest last, two at most; those that
       wait for a place there, the oldest first; and whether a news item waits behind them all */
    _rcxNbSays = [], _rcxNbNext = [], _rcxNbWaits = false,
    /* the kinds of expenses and income a note has told of since the player last looked at that tab */
    _rcxNbNew = { exp: new Set(), inc: new Set() },
    /* while a list is open: the rows that were new when it was opened or have come in since, and what
       its rows stand for, in their order (null: not drawn yet) */
    _rcxNbFresh = null, _rcxNbKeys = null,
    /* the game's own sorting of news by kind of device, for as long as it works */
    _rcxNbKinds = true;

function _rcxNbCSS() {
    if (document.getElementById("rcx-nb-css")) return;
    const s = document.createElement("style");
    s.id = "rcx-nb-css";
    s.textContent = `
#rcx-nb { position: fixed; right: var(--office-notif-right, 24px); bottom: var(--office-notif-bottom, 180px);
    width: calc(320px * var(--office-notif-scale, 1)); max-width: 90vw; z-index: 9998; display: none; --s: var(--office-notif-scale, 1);
    --rcx-nb-yellow: 255, 214, 0; --rcx-nb-green: 174, 240, 33; --rcx-nb-red: 255, 124, 144;
    font-family: "SofiaSansExtraCondensed-Medium", "Oswald", "Segoe UI", sans-serif; font-size: calc(15px * var(--s)); line-height: 1.4;
    letter-spacing: 0.3px; color: rgba(255, 255, 255, 0.95); user-select: none; -webkit-user-select: none; }
@keyframes rcx-nb-in { from { opacity: 0; } to { opacity: 1; } }
#rcx-nb.rcx-nb-shown { display: block; animation: rcx-nb-in 0.25s ease; }
#rcx-nb .rcx-nb-card { box-sizing: border-box; overflow: hidden; background: rgba(0, 0, 0, 0.65);
    backdrop-filter: blur(16px) saturate(1.5); -webkit-backdrop-filter: blur(16px) saturate(1.5);
    border: 1px solid rgba(255, 255, 255, 0.10); border-radius: calc(14px * var(--s));
    box-shadow: 0 6px 18px rgba(0, 0, 0, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.10); }
#rcx-nb .rcx-nb-list { position: relative; display: none; max-height: calc(400px * var(--s)); overflow-y: auto; overscroll-behavior: contain;
    scrollbar-width: thin; scrollbar-color: rgba(255, 255, 255, 0.3) transparent; }
#rcx-nb.rcx-nb-open .rcx-nb-list { display: block; }
@keyframes rcx-nb-up { from { opacity: 0; transform: translateY(calc(12px * var(--s))); } to { opacity: 1; transform: none; } }
#rcx-nb.rcx-nb-open .rcx-nb-list, #rcx-nb.rcx-nb-open .rcx-nb-foot { animation: rcx-nb-up 0.2s ease-out; }
#rcx-nb .rcx-nb-item { padding: calc(9px * var(--s)) calc(16px * var(--s)); border-bottom: 1px solid rgba(255, 255, 255, 0.08); }
#rcx-nb .rcx-nb-meta { display: flex; align-items: center; gap: calc(6px * var(--s)); margin-bottom: calc(1px * var(--s));
    min-height: 1.4em; font-size: calc(12px * var(--s)); letter-spacing: 0.6px; color: rgba(255, 255, 255, 0.55); }
#rcx-nb .rcx-nb-meta img { height: calc(13px * var(--s)); width: auto; opacity: 0.75; }
#rcx-nb .rcx-nb-new .rcx-nb-meta::before, #rcx-nb .rcx-nb-line.rcx-nb-new::before, #rcx-nb .rcx-nb-some .rcx-nb-name::before { content: "";
    flex: 0 0 auto; width: calc(6px * var(--s)); height: calc(6px * var(--s)); border-radius: 50%; background: rgb(var(--rcx-nb-yellow)); }
#rcx-nb .rcx-nb-text { overflow-wrap: break-word; }
#rcx-nb .rcx-nb-empty { padding: calc(12px * var(--s)) calc(16px * var(--s)); color: rgba(255, 255, 255, 0.55); }
#rcx-nb .rcx-nb-month { display: flex; justify-content: space-between; gap: calc(10px * var(--s)); padding: calc(9px * var(--s)) calc(16px * var(--s)) calc(2px * var(--s));
    font-size: calc(13px * var(--s)); letter-spacing: 0.8px; text-transform: uppercase; color: rgba(255, 255, 255, 0.6); }
#rcx-nb .rcx-nb-line + .rcx-nb-month, #rcx-nb .rcx-nb-month + .rcx-nb-month { margin-top: calc(9px * var(--s)); border-top: 1px solid rgba(255, 255, 255, 0.08); }
#rcx-nb .rcx-nb-line { display: flex; align-items: center; gap: calc(8px * var(--s)); padding: calc(1px * var(--s)) calc(16px * var(--s)) calc(2px * var(--s)); }
#rcx-nb .rcx-nb-line:last-child { padding-bottom: calc(9px * var(--s)); }
#rcx-nb .rcx-nb-line.rcx-nb-new::before { order: 1; }
#rcx-nb .rcx-nb-dot { flex: 0 0 auto; width: calc(8px * var(--s)); height: calc(8px * var(--s)); border-radius: calc(2px * var(--s)); }
#rcx-nb .rcx-nb-what { min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
#rcx-nb .rcx-nb-more { order: 2; flex: 0 0 auto; font-size: calc(12px * var(--s)); letter-spacing: 0.6px; color: rgba(255, 255, 255, 0.5); }
#rcx-nb .rcx-nb-sum { order: 3; flex: 0 0 auto; margin-left: auto; white-space: nowrap; color: rgb(var(--rcx-nb-green)); }
#rcx-nb.rcx-nb-on-exp .rcx-nb-sum { color: rgb(var(--rcx-nb-red)); }
#rcx-nb .rcx-nb-nil .rcx-nb-sum { color: rgba(255, 255, 255, 0.5); }
#rcx-nb .rcx-nb-owed .rcx-nb-dot, #rcx-nb .rcx-nb-owed .rcx-nb-sum { color: rgb(255, 176, 32); }
#rcx-nb .rcx-nb-month .rcx-nb-sum { font-size: calc(15px * var(--s)); line-height: calc(18px * var(--s)); letter-spacing: 0.3px; }
#rcx-nb .rcx-nb-foot { display: none; justify-content: space-between; align-items: center; padding: calc(6px * var(--s)) calc(16px * var(--s));
    border-top: 1px solid rgba(255, 255, 255, 0.08); font-size: calc(12px * var(--s)); letter-spacing: 0.6px; color: rgba(255, 255, 255, 0.45); }
#rcx-nb.rcx-nb-open .rcx-nb-foot { display: flex; }
#rcx-nb .rcx-nb-all { cursor: pointer; color: rgb(var(--rcx-nb-yellow)); }
#rcx-nb .rcx-nb-all:hover { text-decoration: underline; }
#rcx-nb.rcx-nb-noall .rcx-nb-all { visibility: hidden; }
#rcx-nb .rcx-nb-bar { padding: calc(8px * var(--s)) calc(16px * var(--s)) calc(9px * var(--s)); cursor: pointer; }
#rcx-nb .rcx-nb-bar:hover { background-color: rgba(255, 255, 255, 0.06); }
#rcx-nb.rcx-nb-open .rcx-nb-bar { display: none; }
#rcx-nb .rcx-nb-head { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; overflow-wrap: break-word; min-height: 2.8em; }
#rcx-nb .rcx-nb-say { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
#rcx-nb.rcx-nb-none .rcx-nb-head { color: rgba(255, 255, 255, 0.55); }
#rcx-nb .rcx-nb-tabs { display: flex; height: calc(38px * var(--s)); border-top: 1px solid rgba(255, 255, 255, 0.10); }
#rcx-nb .rcx-nb-tab { flex: 1 1 0; min-width: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; cursor: pointer;
    padding: 0 calc(4px * var(--s)); border-right: 1px solid rgba(255, 255, 255, 0.08); }
#rcx-nb .rcx-nb-tab:hover, #rcx-nb .rcx-nb-chev:hover { background-color: rgba(255, 255, 255, 0.06); }
#rcx-nb .rcx-nb-tab.rcx-nb-sel { background-color: rgba(255, 255, 255, 0.12); box-shadow: inset 0 calc(-2px * var(--s)) 0 rgb(var(--rcx-nb-yellow)); }
#rcx-nb .rcx-nb-name { display: flex; align-items: center; gap: calc(5px * var(--s)); max-width: 100%; white-space: nowrap; overflow: hidden;
    font-size: calc(13px * var(--s)); line-height: calc(16px * var(--s)); letter-spacing: 1.2px; text-transform: uppercase; color: rgba(255, 255, 255, 0.8); }
#rcx-nb .rcx-nb-val { max-width: 100%; white-space: nowrap; overflow: hidden; font-size: calc(13px * var(--s)); line-height: calc(15px * var(--s)); color: rgba(255, 255, 255, 0.5); }
#rcx-nb .rcx-nb-val:empty { display: none; }
#rcx-nb .rcx-nb-tab-news .rcx-nb-val { color: rgb(var(--rcx-nb-yellow)); }
#rcx-nb .rcx-nb-tab-exp.rcx-nb-much .rcx-nb-val { color: rgb(var(--rcx-nb-red)); }
#rcx-nb .rcx-nb-tab-inc.rcx-nb-much .rcx-nb-val { color: rgb(var(--rcx-nb-green)); }
#rcx-nb.rcx-nb-nomoney .rcx-nb-tab-exp, #rcx-nb.rcx-nb-nomoney .rcx-nb-tab-inc { display: none; }
#rcx-nb .rcx-nb-chev { flex: 0 0 auto; display: flex; align-items: center; justify-content: center; width: calc(28px * var(--s)); cursor: pointer; }
#rcx-nb .rcx-nb-chev svg { width: calc(14px * var(--s)); height: calc(14px * var(--s)); opacity: 0.75; fill: none; stroke: currentColor; stroke-width: 1.8;
    stroke-linecap: round; stroke-linejoin: round; transition: transform 0.28s ease; }
#rcx-nb.rcx-nb-open .rcx-nb-chev svg { transform: rotate(180deg); }
@keyframes rcx-nb-flash { from { background-color: rgba(var(--rcx-nb-lit), 0.3); } to { background-color: rgba(var(--rcx-nb-lit), 0); } }
#rcx-nb .rcx-nb-flash { animation: rcx-nb-flash 0.9s ease-out; }
html.rcx-nb-on #office-notifications { bottom: calc(var(--office-notif-bottom, 180px) + var(--rcx-nb-lift, 0px));
    transition: bottom 0.28s cubic-bezier(0.4, 0, 0.2, 1); }
`;
    document.head.appendChild(s);
}

/* One element of the box, with its class and, if given, its place and its text. */
function _rcxNbMk(tag, cls, into, text) {
    const e = document.createElement(tag);
    return e.className = cls, into && into.appendChild(e), void 0 !== text && (e.textContent = text), e;
}

function _rcxNbPart(name) {
    return _rcxNbEl.querySelector(".rcx-nb-" + name);
}

function _rcxNbBuild() {
    _rcxNbCSS();
    const el = document.createElement("div"), card = _rcxNbMk("div", "rcx-nb-card", el);
    el.id = "rcx-nb";
    /* From the top: the list and its foot (only while open) or the newest item (only while closed);
       and at the lower edge, in the same place whether open or closed, the tabs and the arrow. */
    _rcxNbMk("div", "rcx-nb-list", card);
    const foot = _rcxNbMk("div", "rcx-nb-foot", card), bar = _rcxNbMk("div", "rcx-nb-bar", card), tabs = _rcxNbMk("div", "rcx-nb-tabs", card);
    _rcxNbMk("span", "rcx-nb-all", foot).addEventListener("click", _rcxNbAll);
    _rcxNbMk("span", "rcx-nb-order", foot, "Newest first");
    _rcxNbMk("div", "rcx-nb-meta", bar), _rcxNbMk("div", "rcx-nb-head", bar);
    bar.addEventListener("click", () => _rcxNbPick(_rcxNbFaceTab()));
    for (const name of _RCX_NB_TABS) {
        const tab = _rcxNbMk("div", "rcx-nb-tab rcx-nb-tab-" + name, tabs);
        _rcxNbMk("span", "rcx-nb-name", tab), _rcxNbMk("span", "rcx-nb-val", tab);
        tab.addEventListener("click", () => _rcxNbPick(name));
    }
    const chev = _rcxNbMk("div", "rcx-nb-chev", tabs);
    chev.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 15l6 -6l6 6"/></svg>';
    chev.addEventListener("click", () => _rcxNbPick(_rcxNbOpen || _rcxNbFaceTab()));
    /* what happens in the box is the box's alone: the game must not take it for a click on its canvas */
    for (const type of ["pointerdown", "pointerup", "mousedown", "mouseup", "click", "dblclick", "contextmenu", "touchstart", "touchend", "wheel"])
        el.addEventListener(type, e => e.stopPropagation(), { passive: !0 });
    "undefined" != typeof ResizeObserver && new ResizeObserver(_rcxNbLift).observe(card);
    document.body.appendChild(el);
    return el;
}

/* A text of the game as HTML. Its marks for colour, bold, italic and underline are kept, as on the
   game's news page; everything else is plain text. `line`: without its line breaks. */
function _rcxNbHtml(text, line) {
    return String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")
        .replace(/\[(\/?)([biu])\]/gi, (m, end, tag) => "<" + end + tag.toLowerCase() + ">")
        .replace(/\[color=([#a-zA-Z0-9(),.%\s]+)\]/gi, (m, c) => '<span style="color:' + c.trim() + '">').replace(/\[\/color\]/gi, "</span>")
        .replace(/\s*\r?\n\s*/g, line ? " " : "<br>");
}

/* The game's news list: one entry per column, the newest first, the text in row 0 and its date in row 1. */
function _rcxNbArr(rt) {
    const list = _rcxArr(rt, "ArrayNews");
    if (list.height < 2) throw new Error("the game's news list is not kept the way it was");
    return list;
}

function _rcxNbNone(v) {
    return null == v || 0 === v || "" === (v = String(v).trim()) || "0" === v;
}

/* The news list as { text, date, key }: its first 50 entries that have a text. The game also makes
   entries without one (for the few kinds of timeline item it has no news text for), and its news
   page passes over them as this does. It also knows entries with the date and the text the other
   way round and turns them over when its news page is opened; here they are only read. */
function _rcxNbRead(list) {
    const w = list.width | 0, isDate = v => !_rcxNbNone(v) && _RCX_NB_DATE.test(String(v)), out = [];
    for (let x = 0; x < w && out.length < _RCX_NB_KEEP; x++) {
        let text = list.getAt(x, 0), date = list.getAt(x, 1);
        isDate(text) && !_rcxNbNone(date) && !isDate(date) && ([text, date] = [date, text]);
        if (_rcxNbNone(text)) continue;
        text = String(text), date = _rcxNbNone(date) ? "" : String(date).trim();
        out.push({ text: text, date: date, key: date + "|" + text });
    }
    return out;
}

/* Is the box on screen, for something that has just come in? After a look at another screen the first day
   passes in the very frame in which the office can be used again, before the box has had its turn in that
   frame. So it has it now; otherwise what that day brings would stand beside the box as a note. */
function _rcxNbReady() {
    _rcxNbShown || !_rcxPlayWired || _rcxNbTick();
    return _rcxNbShown && !_rcxNbBroken;
}

/* Does the news box show this text? It does while it is on screen, if the text is in the news list. */
function _rcxNbTakes(list, text) {
    if (!_rcxNbReady()) return !1;
    try {
        const n = Math.min(list.width | 0, _RCX_NB_KEEP);
        for (let x = 0; x < n; x++) if (list.getAt(x, 0) === text || list.getAt(x, 1) === text) return !0;
    } catch (err) {}
    return !1;
}

/* The kind of device a news item is about, as the game's own news page sorts and names it. */
function _rcxNbKind(text) {
    if (!_rcxNbKinds) return null;
    try {
        const fam = _newsFamily(text);
        return fam ? { name: String(_famLabel(fam) || ""), icon: String(_famIcon(fam) || "") } : null;
    } catch (err) {
        return _rcxNbKinds = !1, console.warn("[DT overhaul] the news box goes on without the kinds of device", err), null;
    }
}

/* Read the news list again, work out how much of it is new, and draw it. */
function _rcxNbRefresh(list) {
    const items = _rcxNbRead(list), top = items.length ? items[0] : null, key = top ? top.key : "", was = _rcxNbTop;
    /* the first look: what is there is not new */
    null === _rcxNbSeen && (_rcxNbSeen = key);
    let n = items.findIndex(it => it.key === _rcxNbSeen);
    n < 0 && (n = items.length);
    if ("news" === _rcxNbOpen) {
        /* the list is open: the player is looking */
        for (let i = 0; i < n; i++) _rcxNbFresh.add(items[i].key);
        _rcxNbSeen = key, n = 0;
        _rcxNbFill(_rcxNbNewsRows(items), _rcxNbNoNews());
    }
    _rcxNbUnread = n, _rcxNbTop = top;
    _rcxNbPart("tab-news").lastChild.textContent = n > 0 ? (n >= _RCX_NB_KEEP ? _RCX_NB_KEEP + "+" : n) + " new" : "";
    /* A new item lights the box up for a moment (but not when the box has just come on screen). A note about
       money that stands on the card is given the time to be read; then it makes room. */
    const news = "" !== key && void 0 !== was && key !== (was ? was.key : "");
    news && _rcxNbSays.length && (_rcxNbWaits = !0);
    _rcxNbFace();
    news && _rcxNbFlash("news");
}

function _rcxNbNoNews() {
    return _entryText({ idx: 13953, en: "No news yet" });
}

/* The line above the text of an item: its date, and the kind of device with the game's icon for it. */
function _rcxNbMeta(meta, date, kind) {
    meta.textContent = "";
    date && _rcxNbMk("span", "rcx-nb-date", meta, date);
    if (kind && kind.name) {
        kind.icon && meta.appendChild(_iconImg(kind.icon));
        _rcxNbMk("span", "rcx-nb-kind", meta, kind.name);
    }
}

/* The closed card: the newest news item the way it stands in the list, and for a few seconds in its place
   what was just paid or earned. */
function _rcxNbFace() {
    const meta = _rcxNbPart("bar").firstChild, head = _rcxNbPart("head"), says = _rcxNbSays, top = _rcxNbTop;
    head.textContent = "";
    if (says.length) {
        /* the tab they belong to stands where an item has its kind of device */
        const last = says[says.length - 1], one = says.every(s => s.side === last.side);
        _rcxNbMeta(meta, last.date, one ? { name: _rcxNbPart("tab-" + last.side).firstChild.textContent } : null);
        for (const s of says) _rcxNbMk("div", "rcx-nb-say", head).innerHTML = _rcxNbHtml(s.text, !0);
    } else if (top) _rcxNbMeta(meta, top.date, _rcxNbKind(top.text)), head.innerHTML = _rcxNbHtml(top.text, !0);
    else _rcxNbMeta(meta, "", null), head.textContent = _rcxNbNoNews();
    _rcxNbEl.classList.toggle("rcx-nb-none", !says.length && !top);
}

/* the tab that what stands on the closed card belongs to */
function _rcxNbFaceTab() {
    return _rcxNbSays.length ? _rcxNbSays[_rcxNbSays.length - 1].side : "news";
}

/* Something has come in: its tab lights up for a moment, and the closed card with it if that shows it. */
function _rcxNbFlash(tab) {
    const lit = "var(--rcx-nb-" + ("exp" === tab ? "red" : "inc" === tab ? "green" : "yellow") + ")";
    for (const e of [_rcxNbPart("tab-" + tab)].concat(tab === _rcxNbFaceTab() ? _rcxNbPart("bar") : []))
        e.classList.remove("rcx-nb-flash"), e.style.setProperty("--rcx-nb-lit", lit), e.offsetWidth, e.classList.add("rcx-nb-flash");
}

/* A note about money (38-money.js, 31-invest.js), for the box to show: its text as the game writes it, the
   side it belongs to ("exp" or "inc") and its kind in the game's record. It has its place on the closed card
   at once, or as soon as one is free. False if the box is not on screen: then it is for the caller to show it
   as a note. */
function _rcxNbSay(text, side, kind) {
    if (!_rcxNbReady() || _rcxMnBroken) return !1;
    try {
        (_rcxNbOpen === side ? _rcxNbFresh : _rcxNbNew[side]).add(_finYm() + "|" + kind);
        _rcxNbNext.push({ text: text, side: side, date: _rcxNewsDate(_rcxPlayWired), since: 0 }), _rcxNbSaid();
        return !0;
    } catch (err) { return _rcxMnBreak(err), !1; }
}

/* Which notes about money stand on the card now: two at most, in the order in which they came in. One has 5
   seconds, and half of that if a news item waits for the card or another note for its place: at the turn of a
   month there can be three within two days. After the last of them the newest news item has the card again. */
function _rcxNbSaid() {
    if (!_rcxNbSays.length && !_rcxNbNext.length) return;
    const now = performance.now(), stood = (s, ms) => now - s.since >= ms,
          says = _rcxNbSays.filter(s => !stood(s, _rcxNbWaits ? _RCX_NB_SAY_LEAST_MS : _RCX_NB_SAY_MS)), come = [];
    while (_rcxNbNext.length && (says.length < 2 || stood(says[0], _RCX_NB_SAY_LEAST_MS))) {
        const s = _rcxNbNext.shift();
        s.since = now, says.length > 1 && says.shift(), says.push(s), come.push(s);
    }
    if (says.length === _rcxNbSays.length && !come.length) return;
    _rcxNbSays = says, _rcxNbFace();
    for (const s of come) _rcxNbFlash(s.side);
    !says.length && _rcxNbWaits && (_rcxNbWaits = !1, _rcxNbFlash("news"));
}

/* the rows of the news list, as [key, element] pairs */
function _rcxNbNewsRows(items) {
    return items.map(it => {
        const fresh = _rcxNbFresh.has(it.key), row = _rcxNbMk("div", "rcx-nb-item" + (fresh ? " rcx-nb-new" : "")), meta = _rcxNbMk("div", "rcx-nb-meta", row);
        _rcxNbMeta(meta, it.date, _rcxNbKind(it.text));
        fresh || meta.childNodes.length || meta.remove();
        _rcxNbMk("div", "rcx-nb-text", row).innerHTML = _rcxNbHtml(it.text, !1);
        return [it.key, row];
    });
}

/* Put the rows into the open list. While they stand for the same things in the same order, only those that
   read differently are exchanged, and a scroll that is under way goes on (the sums of this month change
   every day). Otherwise the list is made anew, and what the player has scrolled to stays where it is: the
   row at the upper edge is looked up again afterwards and put back in its place. */
function _rcxNbFill(rows, none) {
    const list = _rcxNbPart("list"), at = list.scrollTop, old = list.children, keys = _rcxNbKeys || [];
    if (_rcxNbKeys && rows.length && rows.length === keys.length && rows.every((r, i) => r[0] === keys[i]))
        return void rows.forEach((r, i) => old[i].isEqualNode(r[1]) || old[i].replaceWith(r[1]));
    let hold = null, off = 0;
    if (at > 0) for (let i = 0; i < old.length && i < keys.length; i++) {
        if (old[i].offsetTop + old[i].offsetHeight <= at) continue;
        hold = keys[i], off = at - old[i].offsetTop;
        break;
    }
    list.textContent = "", _rcxNbKeys = rows.map(r => r[0]);
    rows.length ? list.append(...rows.map(r => r[1])) : _rcxNbMk("div", "rcx-nb-empty", list, none);
    const i = null === hold ? -1 : _rcxNbKeys.indexOf(hold);
    i >= 0 && (list.scrollTop = list.children[i].offsetTop + off);
    _rcxNbLift();
}

/* Open the list of a tab, change to it, or close the box (""). */
function _rcxNbSetOpen(tab) {
    const el = _rcxNbEl, was = _rcxNbOpen, money = "" !== tab && "news" !== tab;
    if (!el || tab === was) return;
    _rcxNbOpen = tab, _rcxNbKeys = null;
    _rcxNbFresh = money ? _rcxNbNew[tab] : new Set();
    money && (_rcxNbNew[tab] = new Set());
    if (tab && !was) document.addEventListener("pointerdown", _rcxNbOutside, !0), window.addEventListener("keydown", _rcxNbKey, !0);
    else if (!tab) document.removeEventListener("pointerdown", _rcxNbOutside, !0), window.removeEventListener("keydown", _rcxNbKey, !0);
    el.classList.toggle("rcx-nb-open", !!tab);
    for (const name of _RCX_NB_TABS) el.classList.toggle("rcx-nb-on-" + name, name === tab), _rcxNbPart("tab-" + name).classList.toggle("rcx-nb-sel", name === tab);
    if (tab) {
        _rcxNbPart("all").textContent = money ? _t28("tabFinance") : "All news";
        money ? _rcxMnTick(_rcxPlayWired) : _rcxNbRefresh(_rcxNbArr(_rcxPlayWired));
        _rcxNbPart("list").scrollTop = 0;
    }
    _rcxNbLift();
}

/* A tab, the arrow or the newest item was clicked. */
function _rcxNbPick(tab) {
    try { globalThis.tapMain?.(); } catch (err) {}
    try { _rcxNbSetOpen(tab === _rcxNbOpen ? "" : tab); } catch (err) { _rcxNbBreak(err); }
}

/* a click anywhere else closes the list; the click itself still does what it does in the game */
function _rcxNbOutside(e) {
    try { _rcxNbEl && _rcxNbEl.contains(e.target) || _rcxNbSetOpen(""); } catch (err) { _rcxNbBreak(err); }
}

/* Esc closes the list and does nothing else: the game, for which Esc in an office is one of its two
   keys for holding time, does not get this key press. */
function _rcxNbKey(e) {
    if ("Escape" !== e.key) return;
    e.stopImmediatePropagation(), e.preventDefault();
    try { _rcxNbSetOpen(""); } catch (err) { _rcxNbBreak(err); }
}

/* Can the game's pages be opened from here? Only with what the game's own icons use for it. */
function _rcxNbCanAll(rt) {
    const g = rt.globalVars;
    return "function" == typeof rt.goToLayout && "string" == typeof g.NewsType && "string" == typeof g.LastClass;
}

/* The link below the list: "All news" is the game's news page, "Finances" the page with the company's
   statistics, at its finances. The same three conditions hold and the same variables are set as for the icons
   in the office's bar, so the page's way back leads to the office again. Two things differ: the fade to black
   before it is left out, as the page fades in itself; and the icon for the statistics opens the page with the
   perks first, from where a second click leads to the statistics, while the link goes straight there. */
function _rcxNbAll() {
    try {
        const rt = _rcxPlayWired, g = rt && rt.globalVars, page = "news" === _rcxNbOpen ? "NEWS" : "STATS";
        if (!g || !_rcxNbShown || !_rcxNbOpen || !_rcxNbCanAll(rt) || "GAMEPLAY" !== g.class || "OFF" !== g.CreateDevicesUI || "OFF" !== g.Assistant) return;
        try { globalThis.tapMain?.(); } catch (err) {}
        const was = [g.NewsType, g.LastClass, g.class, _tab];
        try {
            "NEWS" === page ? g.NewsType = "DEFAULT" : _tab = "finance";
            g.LastClass = "GAMEPLAY", g.class = page;
            rt.goToLayout(page);
        } catch (err) {
            /* the game stays where it was */
            g.NewsType = was[0], g.LastClass = was[1], g.class = was[2], _tab = was[3];
            throw err;
        }
        _rcxNbHide();
    } catch (err) { _rcxNbBreak(err); }
}

/* Where the box is and how large: the game's own function for its notes works that out and writes
   it onto the element it is given. */
function _rcxNbPlace() {
    _applyNotifScale(_rcxNbEl), _rcxNbLift();
}

/* The game's notes sit above the box: higher by the height of the box and the gap between notes.
   The box has its full height the moment it opens or closes (what moves on opening is only how the
   list comes into view), so this is right at once; it is looked at again when the box changes its
   size for another reason, and a few times a second in any case. */
function _rcxNbLift() {
    const el = _rcxNbEl;
    if (!el || !_rcxNbShown) return;
    const s = parseFloat(el.style.getPropertyValue("--office-notif-scale")) || 1, px = (el.offsetHeight + 8 * s).toFixed(1) + "px",
          root = document.documentElement;
    root.style.getPropertyValue("--rcx-nb-lift") !== px && root.style.setProperty("--rcx-nb-lift", px);
}

/* the language that is being played, as the page knows it: "en" */
function _rcxNbLang(rt) {
    return _RCX_NB_LANGS[Number(rt.globalVars.LanguageChoose)] || "en";
}

function _rcxNbShow(rt, day) {
    const el = _rcxNbEl || (_rcxNbEl = _rcxNbBuild());
    if (day === _rcxNbDay || day === _rcxNbDay + 1) {
        /* back after a window of the game or a look at another screen: a note about money that stood on the
           card has the rest of its time */
        const away = performance.now() - _rcxNbLeft;
        for (const s of _rcxNbSays) s.since += away;
    } else {
        /* days have passed since the box was last on screen, or it is another game: what has come in
           since was shown as notes or is not known, so it is not counted as new */
        _rcxNbSeen = null, _rcxNbNew = { exp: new Set(), inc: new Set() }, _rcxNbSays = [], _rcxNbNext = [], _rcxNbWaits = !1;
    }
    _rcxNbShown = !0, _rcxNbMark = null, _rcxNbTop = void 0, _rcxNbSize = "", _rcxMnMark = null;
    /* the tabs have the game's words, in the language that is being played */
    el.lang = _rcxNbLang(rt);
    _rcxNbPart("tab-news").firstChild.textContent = _entryText({ idx: 7173, en: "News" });
    _rcxNbPart("tab-exp").firstChild.textContent = _t28("expenses"), _rcxNbPart("tab-inc").firstChild.textContent = _t28("finIncome");
    el.classList.toggle("rcx-nb-noall", !_rcxNbCanAll(rt)), el.classList.toggle("rcx-nb-nomoney", !!_rcxMnBroken);
    el.classList.add("rcx-nb-shown"), document.documentElement.classList.add("rcx-nb-on");
}

function _rcxNbHide() {
    if (!_rcxNbShown) return;
    try { _rcxNbSetOpen(""); } catch (err) {}
    _rcxNbShown = !1, _rcxNbLeft = performance.now();
    _rcxNbEl && _rcxNbEl.classList.remove("rcx-nb-shown");
    document.documentElement.classList.remove("rcx-nb-on"), document.documentElement.style.removeProperty("--rcx-nb-lift");
}

/* Every frame of the game. While quiet news is off this is one comparison. The box is on screen
   where the office's bar of icons can be used: in an office, with no window of the game open and
   no device being put together. */
function _rcxNbTick() {
    if (!_rcxQuiet || _rcxNbBroken) return void (_rcxNbShown && _rcxNbHide());
    try {
        const rt = _rcxPlayWired, g = rt.globalVars;
        /* a game is being loaded or begun: what was new in the one before means nothing in it */
        "LOADING GAME" === g.class && (_rcxNbDay = NaN);
        if (_rcxPlayBroken.quiet || !_rcxDayOrig || "GAMEPLAY" !== g.class || "OFF" !== g.CreateDevicesUI || "OFF" !== g.Assistant ||
            !_RCX_NB_OFFICE.test(String(rt.layout && rt.layout.name))) return void (_rcxNbShown && _rcxNbHide());
        const day = Number(g.DayTotal), list = _rcxNbArr(rt);
        _rcxNbShown || _rcxNbShow(rt, day);
        _rcxNbDay = day;
        /* anything new in the list? Its length and its newest entry tell. */
        const w = list.width | 0, mark = w + "|" + (w ? list.getAt(0, 0) + "|" + list.getAt(0, 1) : "");
        mark !== _rcxNbMark && (_rcxNbMark = mark, _rcxNbRefresh(list));
        _rcxMnTick(rt), _rcxNbSaid();
        const size = window.innerWidth + "x" + window.innerHeight;
        size !== _rcxNbSize ? (_rcxNbSize = size, _rcxNbPlace()) : ++_rcxNbBeat % 20 || _rcxNbLift();
    } catch (err) { _rcxNbBreak(err); }
}

/* The box failed: it is gone until quiet news is switched again or the game is started again.
   Quiet news itself goes on, with notes. */
function _rcxNbBreak(err) {
    _rcxNbBroken = String(err && err.message || err).slice(0, 200) || "error";
    console.warn("[DT overhaul] the news box was taken out after an error; news shows as notes again", err);
    try { _rcxNbHide(); } catch (e) {}
    _rcxNbShown = !1, _rcxNbOpen = "", _rcxNbFresh = null, _rcxNbSays = [], _rcxNbNext = [];
    try {
        _rcxNbEl && (_rcxNbEl.remove(), _rcxNbEl = null);
        document.documentElement.classList.remove("rcx-nb-on"), document.documentElement.style.removeProperty("--rcx-nb-lift");
        document.removeEventListener("pointerdown", _rcxNbOutside, !0), window.removeEventListener("keydown", _rcxNbKey, !0);
    } catch (e) {}
    try { _rcxChanged(); } catch (e) {}
}

/* Quiet news was switched: the box starts afresh with the next frame, also after it or its tabs about money
   had failed. */
function _rcxNbReset() {
    _rcxNbHide(), _rcxNbBroken = _rcxMnBroken = "", _rcxNbSeen = null, _rcxNbDay = NaN, _rcxNbUnread = 0, _rcxNbKinds = !0;
}
