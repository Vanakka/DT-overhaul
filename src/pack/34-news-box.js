/* The news box: where quiet news shows the news while an office is on screen.

   Up to version 1.5.0 quiet news showed every news item as one of the game's notes. A note stays
   for seven seconds and up to seven are shown at once, so at a fast game speed the notes pile up
   over the lower right part of the office. The box takes the place of that pile: one small card
   where the lowest note would be, always of the same size, with the newest item (the game's news
   texts are 60 to 200 letters long, so it gets two lines), what it is about, and how many items
   have come in since the player last looked. A click opens it into a list of the game's last news
   items, newest first, with the date and the game's own sorting by kind of device; the game keeps
   running. A second click, a click elsewhere or Esc closes it.

   Nothing is kept twice: the list is the game's own news list (the array ArrayNews, which the game
   cuts to its last 50 items and shows on its news page). "All news" leads to that page the way the
   newspaper in the office's bar of icons does.

   The game's notes are a stack on the page itself, placed by the game's function
   _applyNotifScale. The box is an element of its own, placed by that same function, and while it
   is on screen the game's stack sits above it instead of in its place: notes about money, "Game
   saved" and research investing stay notes.

   The box is only the way quiet news shows its news. Where it is not on screen (another screen than
   an office, a window of the game open) and after it has failed, news is a note, as in 1.5.0. */
var _RCX_NB_KEEP = 50,
    /* the game's offices: the screens on which its days pass */
    _RCX_NB_OFFICE = /^(?:BOSS OFFICE|(?:DESIGNER|PROGRAMMER|ENGINEER) OFFICE \d+)$/,
    _RCX_NB_DATE = /^\s*\d{1,2}\.\d{1,2}\.\d{3,4}\s*$/,
    _rcxNbEl = null, _rcxNbShown = false, _rcxNbOpen = false, _rcxNbBroken = "",
    /* the item that was the newest when the player last looked (null: not looked yet), how many
       have come in since, and the game day on which the box was last on screen */
    _rcxNbSeen = null, _rcxNbUnread = 0, _rcxNbDay = NaN,
    /* the news list as last read, what is drawn, the newest item drawn, the window's size, and a
       count of the game's frames */
    _rcxNbMark = null, _rcxNbSig = "", _rcxNbTop = null, _rcxNbSize = "", _rcxNbBeat = 0,
    /* while the list is open: the items that were new when it was opened or have come in since,
       and the items its rows stand for, in the order of the rows */
    _rcxNbFresh = null, _rcxNbKeys = [],
    /* the game's own sorting of news by kind of device, for as long as it works */
    _rcxNbKinds = true;

function _rcxNbCSS() {
    if (document.getElementById("rcx-nb-css")) return;
    const s = document.createElement("style");
    s.id = "rcx-nb-css";
    s.textContent = `
#rcx-nb { position: fixed; right: var(--office-notif-right, 24px); bottom: var(--office-notif-bottom, 180px);
    width: calc(320px * var(--office-notif-scale, 1)); max-width: 90vw; z-index: 9998; display: none; --s: var(--office-notif-scale, 1);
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
    font-size: calc(12px * var(--s)); letter-spacing: 0.6px; color: rgba(255, 255, 255, 0.55); }
#rcx-nb .rcx-nb-meta img { height: calc(13px * var(--s)); width: auto; opacity: 0.75; }
#rcx-nb .rcx-nb-new .rcx-nb-meta::before { content: ""; flex: 0 0 auto; width: calc(6px * var(--s)); height: calc(6px * var(--s));
    border-radius: 50%; background: rgb(255, 214, 0); }
#rcx-nb .rcx-nb-text { overflow-wrap: break-word; }
#rcx-nb .rcx-nb-empty { padding: calc(12px * var(--s)) calc(16px * var(--s)); color: rgba(255, 255, 255, 0.55); }
#rcx-nb .rcx-nb-foot { display: none; justify-content: space-between; align-items: center; padding: calc(6px * var(--s)) calc(16px * var(--s));
    border-bottom: 1px solid rgba(255, 255, 255, 0.08); font-size: calc(12px * var(--s)); letter-spacing: 0.6px; color: rgba(255, 255, 255, 0.45); }
#rcx-nb.rcx-nb-open .rcx-nb-foot { display: flex; }
#rcx-nb .rcx-nb-all { cursor: pointer; color: rgb(255, 214, 0); }
#rcx-nb .rcx-nb-all:hover { text-decoration: underline; }
#rcx-nb.rcx-nb-noall .rcx-nb-all { display: none; }
#rcx-nb .rcx-nb-bar { padding: calc(10px * var(--s)) calc(14px * var(--s)); cursor: pointer; }
#rcx-nb .rcx-nb-bar:hover { background-color: rgba(255, 255, 255, 0.06); }
#rcx-nb .rcx-nb-top { display: flex; align-items: center; gap: calc(8px * var(--s)); height: calc(20px * var(--s)); }
#rcx-nb .rcx-nb-ico, #rcx-nb .rcx-nb-chev { flex: 0 0 auto; display: flex; width: calc(16px * var(--s)); height: calc(16px * var(--s)); opacity: 0.75; }
#rcx-nb .rcx-nb-chev { width: calc(14px * var(--s)); height: calc(14px * var(--s)); transition: transform 0.28s ease; }
#rcx-nb.rcx-nb-open .rcx-nb-chev { transform: rotate(180deg); }
#rcx-nb svg { width: 100%; height: 100%; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
#rcx-nb .rcx-nb-title { flex: 0 0 auto; font-size: calc(13px * var(--s)); letter-spacing: 1.2px; text-transform: uppercase; color: rgba(255, 255, 255, 0.8); }
#rcx-nb .rcx-nb-of { flex: 1 1 auto; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    font-size: calc(12px * var(--s)); letter-spacing: 0.6px; color: rgba(255, 255, 255, 0.5); }
#rcx-nb.rcx-nb-open .rcx-nb-of { visibility: hidden; }
#rcx-nb .rcx-nb-head { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; overflow-wrap: break-word;
    min-height: 2.8em; margin-bottom: calc(4px * var(--s)); }
#rcx-nb.rcx-nb-open .rcx-nb-head { display: none; }
#rcx-nb.rcx-nb-none .rcx-nb-head { color: rgba(255, 255, 255, 0.55); }
#rcx-nb .rcx-nb-count { flex: 0 0 auto; padding: 0 calc(8px * var(--s)); border-radius: calc(9px * var(--s)); background: rgb(255, 214, 0);
    color: rgb(38, 26, 0); font-size: calc(13px * var(--s)); line-height: calc(18px * var(--s)); white-space: nowrap; }
#rcx-nb .rcx-nb-count:empty { display: none; }
@keyframes rcx-nb-flash { from { background-color: rgba(255, 214, 0, 0.3); } to { background-color: rgba(255, 214, 0, 0); } }
#rcx-nb .rcx-nb-flash { animation: rcx-nb-flash 0.9s ease-out; }
html.rcx-nb-on #office-notifications { bottom: calc(var(--office-notif-bottom, 180px) + var(--rcx-nb-lift, 0px));
    transition: bottom 0.28s cubic-bezier(0.4, 0, 0.2, 1); }
`;
    document.head.appendChild(s);
}

function _rcxNbBuild() {
    _rcxNbCSS();
    const mk = (tag, cls, into) => { const e = document.createElement(tag); return e.className = cls, into.appendChild(e), e; },
          svg = d => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"/></svg>',
          el = document.createElement("div");
    el.id = "rcx-nb";
    /* From the top: the list and its foot (only while open); the newest item (only while closed);
       and at the lower edge, in the same place whether open or closed, the line that opens and
       closes: the title, what the newest item is about, the count and the arrow. */
    const card = mk("div", "rcx-nb-card", el), list = mk("div", "rcx-nb-list", card), foot = mk("div", "rcx-nb-foot", card),
          bar = mk("div", "rcx-nb-bar", card), all = mk("span", "rcx-nb-all", foot);
    all.textContent = "All news";
    mk("span", "rcx-nb-order", foot).textContent = "Newest first";
    mk("div", "rcx-nb-head", bar);
    const top = mk("div", "rcx-nb-top", bar);
    /* a newspaper, like the icon for the news page in the office's bar of icons */
    mk("span", "rcx-nb-ico", top).innerHTML = svg("M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2v-12a2 2 0 0 1 2 -2zM7 8.5h10M7 12h4v4h-4zM14 12h3M14 16h3");
    mk("span", "rcx-nb-title", top).textContent = "News", mk("span", "rcx-nb-of", top), mk("span", "rcx-nb-count", top);
    mk("span", "rcx-nb-chev", top).innerHTML = svg("M6 15l6 -6l6 6");
    /* what happens in the box is the box's alone: the game must not take it for a click on its canvas */
    for (const type of ["pointerdown", "pointerup", "mousedown", "mouseup", "click", "dblclick", "contextmenu", "touchstart", "touchend", "wheel"])
        el.addEventListener(type, e => e.stopPropagation(), { passive: !0 });
    bar.addEventListener("click", _rcxNbToggle), all.addEventListener("click", _rcxNbAll);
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

/* Does the news box show this text? It does while it is on screen, if the text is in the news list. */
function _rcxNbTakes(list, text) {
    if (!_rcxNbShown || _rcxNbBroken) return !1;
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

/* Read the list again and work out how much of it is new. */
function _rcxNbRefresh(list) {
    const items = _rcxNbRead(list), top = items.length ? items[0].key : "";
    /* the first look: what is there is not new */
    null === _rcxNbSeen && (_rcxNbSeen = top);
    let n = items.findIndex(it => it.key === _rcxNbSeen);
    n < 0 && (n = items.length);
    if (_rcxNbOpen) {
        /* the list is open: the player is looking */
        for (let i = 0; i < n; i++) _rcxNbFresh.add(items[i].key);
        _rcxNbSeen = top, n = 0;
    }
    _rcxNbUnread = n;
    _rcxNbDraw(items);
}

function _rcxNbDraw(items) {
    const el = _rcxNbEl, top = items.length ? items[0].key : "", n = _rcxNbUnread,
          sig = items.length + "\n" + n + "\n" + (_rcxNbOpen ? _rcxNbFresh.size : -1) + "\n" + top;
    if (sig === _rcxNbSig) return;
    _rcxNbSig = sig;
    const head = el.querySelector(".rcx-nb-head"), bar = el.querySelector(".rcx-nb-bar"), kind = items.length ? _rcxNbKind(items[0].text) : null;
    items.length ? head.innerHTML = _rcxNbHtml(items[0].text, !0) : head.textContent = "No news yet";
    /* beside the title: the kind of device the newest item is about, and its date */
    el.querySelector(".rcx-nb-of").textContent = items.length ? [kind && kind.name, items[0].date].filter(Boolean).join(" · ") : "";
    el.classList.toggle("rcx-nb-none", !items.length);
    el.querySelector(".rcx-nb-count").textContent = n > 0 ? (n >= _RCX_NB_KEEP ? _RCX_NB_KEEP + "+" : n) + " new" : "";
    /* a new item while the box is closed: the card lights up for a moment */
    null !== _rcxNbTop && top !== _rcxNbTop && !_rcxNbOpen && (bar.classList.remove("rcx-nb-flash"), bar.offsetWidth, bar.classList.add("rcx-nb-flash"));
    _rcxNbTop = top;
    _rcxNbOpen && _rcxNbRows(items);
    _rcxNbLift();
}

/* The open list. It is drawn again when an item comes in. What the player has scrolled to stays
   where it is: the row at the upper edge is looked up again afterwards and put back in its place. */
function _rcxNbRows(items) {
    const list = _rcxNbEl.querySelector(".rcx-nb-list"), at = list.scrollTop, old = list.children,
          mk = (tag, cls, into) => { const e = document.createElement(tag); return e.className = cls, into.appendChild(e), e; };
    let hold = null, off = 0;
    if (at > 0) for (let i = 0; i < old.length && i < _rcxNbKeys.length; i++) {
        if (old[i].offsetTop + old[i].offsetHeight <= at) continue;
        hold = _rcxNbKeys[i], off = at - old[i].offsetTop;
        break;
    }
    list.textContent = "", _rcxNbKeys = items.map(it => it.key);
    for (const it of items) {
        const fresh = _rcxNbFresh.has(it.key), row = mk("div", "rcx-nb-item" + (fresh ? " rcx-nb-new" : ""), list),
              meta = mk("div", "rcx-nb-meta", row), kind = _rcxNbKind(it.text);
        it.date && (mk("span", "rcx-nb-date", meta).textContent = it.date);
        if (kind && kind.name) {
            kind.icon && meta.appendChild(_iconImg(kind.icon));
            mk("span", "rcx-nb-kind", meta).textContent = kind.name;
        }
        fresh || meta.childNodes.length || meta.remove();
        mk("div", "rcx-nb-text", row).innerHTML = _rcxNbHtml(it.text, !1);
    }
    items.length || (mk("div", "rcx-nb-empty", list).textContent = "No news yet");
    const i = null === hold ? -1 : _rcxNbKeys.indexOf(hold);
    i >= 0 && (list.scrollTop = list.children[i].offsetTop + off);
}

function _rcxNbSetOpen(open) {
    const el = _rcxNbEl;
    if (!el || open === _rcxNbOpen) return;
    _rcxNbOpen = open, _rcxNbSig = "";
    if (open) {
        _rcxNbFresh = new Set();
        document.addEventListener("pointerdown", _rcxNbOutside, !0), window.addEventListener("keydown", _rcxNbKey, !0);
        _rcxNbRefresh(_rcxNbArr(_rcxPlayWired));
        el.querySelector(".rcx-nb-list").scrollTop = 0;
    } else {
        _rcxNbFresh = null;
        document.removeEventListener("pointerdown", _rcxNbOutside, !0), window.removeEventListener("keydown", _rcxNbKey, !0);
    }
    el.classList.toggle("rcx-nb-open", open);
    _rcxNbLift();
}

function _rcxNbToggle() {
    try { globalThis.tapMain?.(); } catch (err) {}
    try { _rcxNbSetOpen(!_rcxNbOpen); } catch (err) { _rcxNbBreak(err); }
}

/* a click anywhere else closes the list; the click itself still does what it does in the game */
function _rcxNbOutside(e) {
    try { _rcxNbEl && _rcxNbEl.contains(e.target) || _rcxNbSetOpen(!1); } catch (err) { _rcxNbBreak(err); }
}

/* Esc closes the list and does nothing else: the game, for which Esc in an office is one of its two
   keys for holding time, does not get this key press. */
function _rcxNbKey(e) {
    if ("Escape" !== e.key) return;
    e.stopImmediatePropagation(), e.preventDefault();
    try { _rcxNbSetOpen(!1); } catch (err) { _rcxNbBreak(err); }
}

/* Can the game's news page be opened from here? Only with what the game's own icon uses for it. */
function _rcxNbCanAll(rt) {
    const g = rt.globalVars;
    return "function" == typeof rt.goToLayout && "string" == typeof g.NewsType && "string" == typeof g.LastClass;
}

/* "All news": the game's own news page, opened as the newspaper in the office's bar of icons opens it:
   under the same three conditions and with the same three variables set, so that its Back button
   leads to the office again. Only the fade to black before it is left out; the page fades in itself. */
function _rcxNbAll() {
    try {
        const rt = _rcxPlayWired, g = rt && rt.globalVars;
        if (!g || !_rcxNbShown || !_rcxNbCanAll(rt) || "GAMEPLAY" !== g.class || "OFF" !== g.CreateDevicesUI || "OFF" !== g.Assistant) return;
        try { globalThis.tapMain?.(); } catch (err) {}
        const was = [g.NewsType, g.LastClass, g.class];
        try {
            g.NewsType = "DEFAULT", g.LastClass = "GAMEPLAY", g.class = "NEWS";
            rt.goToLayout("NEWS");
        } catch (err) {
            /* the game stays where it was */
            g.NewsType = was[0], g.LastClass = was[1], g.class = was[2];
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

function _rcxNbShow(rt, day) {
    const el = _rcxNbEl || (_rcxNbEl = _rcxNbBuild());
    /* days have passed since the box was last on screen, or it is another game: what has come in
       since was shown as notes or is not known, so it is not counted as new */
    day === _rcxNbDay || day === _rcxNbDay + 1 || (_rcxNbSeen = null);
    _rcxNbShown = !0, _rcxNbMark = null, _rcxNbSig = "", _rcxNbTop = null, _rcxNbSize = "";
    el.classList.toggle("rcx-nb-noall", !_rcxNbCanAll(rt));
    el.classList.add("rcx-nb-shown"), document.documentElement.classList.add("rcx-nb-on");
}

function _rcxNbHide() {
    if (!_rcxNbShown) return;
    try { _rcxNbSetOpen(!1); } catch (err) {}
    _rcxNbShown = !1;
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
        if (_rcxPlayBroken.quiet || !_rcxDayOrig || "GAMEPLAY" !== g.class || "OFF" !== g.CreateDevicesUI || "OFF" !== g.Assistant ||
            !_RCX_NB_OFFICE.test(String(rt.layout && rt.layout.name))) return void (_rcxNbShown && _rcxNbHide());
        const day = Number(g.DayTotal), list = _rcxNbArr(rt);
        _rcxNbShown || _rcxNbShow(rt, day);
        _rcxNbDay = day;
        /* anything new in the list? Its length and its newest entry tell. */
        const w = list.width | 0, mark = w + "|" + (w ? list.getAt(0, 0) + "|" + list.getAt(0, 1) : "");
        mark !== _rcxNbMark && (_rcxNbMark = mark, _rcxNbRefresh(list));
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
    _rcxNbShown = !1, _rcxNbOpen = !1, _rcxNbFresh = null;
    try {
        _rcxNbEl && (_rcxNbEl.className = "");
        document.documentElement.classList.remove("rcx-nb-on"), document.documentElement.style.removeProperty("--rcx-nb-lift");
        document.removeEventListener("pointerdown", _rcxNbOutside, !0), window.removeEventListener("keydown", _rcxNbKey, !0);
    } catch (e) {}
    try { _rcxChanged(); } catch (e) {}
}

/* Quiet news was switched: the box starts afresh, also after it had failed. */
function _rcxNbReset() {
    _rcxNbBroken = "", _rcxNbSeen = null, _rcxNbDay = NaN, _rcxNbUnread = 0, _rcxNbKinds = !0;
}
