/* Research page overhaul: what the page shows and how.
     - cards are grouped: can be researched now, not available yet, researched
     - sort order can be picked (default / cost / name) and is remembered
     - a compact list view next to the original cards view
     - cards locked by date say from which year they are available
     - cards you cannot afford right now are toned down
     - a "by device" view: everything one device uses, gathered from all categories
       (which item belongs to which device comes from 00-devices.gen.js)
     - in the device view the list on the left shows the devices: the game's own category
       list is hidden for as long as that view is open and comes back with the category view
   Prices, unlock rules and the purchase itself are untouched: a click still goes
   through the game's own _handleResearchClick.
   This file holds the mod's own pieces; 11-research-hooks.js connects them to the game. */
var _RCX_STORE_KEY = "dt.researchOverhaul.v1",
    _RCX_LANG_DEFAULT = 729, _RCX_LANG_COST = 10814, _RCX_LANG_NAME = 443,
    _RCX_LANG_FROM = 9755, _RCX_LANG_DONE = 11955, _RCX_LANG_RESEARCH = 10767,
    _RCX_LANG_CATS = 7970, _RCX_LANG_DEVS = 10071,
    _RCX_DEVICES = ["Smartphone", "Tablet", "Laptop", "Watches", "Headphones", "TV", "Scooter", "Keyboard", "Console", "Gamepad", "VR", "CPU", "GPU"],
    /* the last entry of the device list: everything that belongs to no device (the software items, mostly) */
    _RCX_OTHER = "Other",
    /* names for the device list: rows of the game's own language table */
    _RCX_DEV_LANG = { Smartphone: 10164, Tablet: 10165, Laptop: 10166, Watches: 10168, Headphones: 10169, TV: 10012, Scooter: 10171,
                      Keyboard: 10172, Console: 10173, Gamepad: 10174, VR: 10175, CPU: 10018, GPU: 10017, Other: 14007 },
    /* The game draws its category list on these two layers of the research screen: buttons and the
       orange highlight on the first, names and icons on the second. Each also holds a header plate and
       a fade at the bottom (the two object types below): those are not list items and stay. */
    _RCX_SIDE_LAYERS = ["RESEARCH UI (Back)", "RESEARCH UI (Top)"],
    _RCX_SIDE_KEEP = ["9patch4", "Sprite16"],
    /* two SENSORS items the game left out of its own _CATEGORY_ROWS table: page → [id, unlock day] */
    _RCX_EXTRA_ROWS = { 26: [[144, 2251], [96, 2551]] },
    /* COOLING items that stay locked until another item has a level: id → [other id, level].
       The event sheet checks this; the game's _CATEGORY_ROWS table does not. */
    _RCX_NEED = { 411: [409, 2], 412: [409, 3], 413: [409, 4] },
    _rcxSort = "smart", _rcxView = "cards", _rcxViewDev = "list", _rcxMode = "dev", _rcxDevice = "Smartphone",
    /* the two switches of the settings menu: the whole overhaul, and the device list on the left */
    _rcxOn = true, _rcxSideWanted = true,
    _rcxPrefsLoaded = false, _rcxSect = new Map,
    /* the order the cards were last drawn in (kept right after a purchase, so nothing jumps), and the
       game's own order map as it was then: the game starts a new one for every visit */
    _rcxCards = new Map, _rcxSeenOrder = null,
    _rcxLastPage = 0, _rcxBootUntil = 0, _rcxIndexCache = null, _rcxDefCache = null, _rcxCoveredCache = null,
    _rcxSideInsts = null, _rcxSideHidden = new Set, _rcxSideOn = false;

function _rcxLoadPrefs() {
    if (_rcxPrefsLoaded) return;
    _rcxPrefsLoaded = true;
    try {
        const raw = "undefined" != typeof localStorage ? localStorage.getItem(_RCX_STORE_KEY) : null;
        const p = raw ? JSON.parse(raw) : null;
        if (!p) return;
        if ("smart" === p.sort || "cost" === p.sort || "name" === p.sort) _rcxSort = p.sort;
        if ("cards" === p.view || "list" === p.view) _rcxView = p.view;
        if ("cards" === p.devView || "list" === p.devView) _rcxViewDev = p.devView;
        if ("cat" === p.mode || "dev" === p.mode) _rcxMode = p.mode;
        if (_RCX_DEVICES.includes(p.device) || _RCX_OTHER === p.device) _rcxDevice = p.device;
        if ("boolean" == typeof p.on) _rcxOn = p.on;
        if ("boolean" == typeof p.side) _rcxSideWanted = p.side;
        /* choices saved before the device list existed: open the device view once, so the list is seen */
        2 !== p.v && (_rcxMode = "dev", _rcxSavePrefs());
    } catch (e) {}
}

function _rcxSavePrefs() {
    try { localStorage.setItem(_RCX_STORE_KEY, JSON.stringify({ v: 2, sort: _rcxSort, view: _rcxView, devView: _rcxViewDev, mode: _rcxMode, device: _rcxDevice, on: _rcxOn, side: _rcxSideWanted })); } catch (e) {}
}

function _rcxInjectCSS() {
    if (document.getElementById("research-overhaul-css")) return;
    const s = document.createElement("style");
    s.id = "research-overhaul-css";
    s.textContent = `
#rcx-bar {
    display: flex; align-items: center;
    gap: calc(var(--rs, 1) * 10px);
    flex: 0 0 auto;
    min-height: calc(var(--rs, 1) * 34px);
    margin-bottom: calc(var(--rs, 1) * 6px);
    padding: 0 calc(var(--rs, 1) * 12px) 0 calc(var(--rs, 1) * 4px);
}
#rcx-counts { display: flex; align-items: center; gap: calc(var(--rs, 1) * 8px); margin-right: auto; }
.rcx-count {
    display: flex; align-items: center;
    gap: calc(var(--rs, 1) * 6px);
    height: calc(var(--rs, 1) * 30px);
    padding: 0 calc(var(--rs, 1) * 12px);
    border-radius: 999px;
    background: rgba(255,255,255,0.10);
    box-shadow: inset 0 0 0 1px rgba(255,255,255,0.16);
    font-family: "SofiaSansExtraCondensed-Bold", "Oswald", sans-serif;
    font-size: calc(var(--rs, 1) * 20px);
    line-height: 1;
    cursor: pointer;
    transition: background 0.14s ease;
}
.rcx-count:hover { background: rgba(255,255,255,0.20); }
.rcx-count .rcr-ico { height: calc(var(--rs, 1) * 17px); vertical-align: 0; }
.rcx-count b { font-weight: normal; transform: translateY(1px); }
.rcx-count-1 { color: rgba(255,255,255,0.72); }
.rcx-count-2 { color: rgba(160,235,180,0.95); }
.rcx-count.rcx-zero { opacity: 0.45; cursor: default; }
.rcx-count.rcx-zero:hover { background: rgba(255,255,255,0.10); }
/* in the device view the counters only inform, there is no section to jump to */
#rcx-bar.rcx-dev .rcx-count { cursor: default; }
#rcx-bar.rcx-dev .rcx-count:hover { background: rgba(255,255,255,0.10); }

#rcx-mode, #rcx-sort, #rcx-view {
    display: flex; align-items: center;
    padding: calc(var(--rs, 1) * 3px);
    border-radius: 999px;
    background: rgba(0,0,0,0.22);
    box-shadow: inset 0 0 0 1px rgba(255,255,255,0.14);
}
.rcx-pill, .rcx-vbtn {
    height: calc(var(--rs, 1) * 28px);
    display: flex; align-items: center; justify-content: center;
    border-radius: 999px;
    cursor: pointer;
    color: rgba(255,255,255,0.70);
    transition: background 0.14s ease, color 0.14s ease;
}
.rcx-pill {
    padding: 0 calc(var(--rs, 1) * 14px);
    font-family: "SofiaSansExtraCondensed-Bold", "Oswald", sans-serif;
    font-size: calc(var(--rs, 1) * 17px);
    letter-spacing: calc(var(--rs, 1) * 0.8px);
    line-height: 1;
    white-space: nowrap;
}
.rcx-pill span { transform: translateY(1px); }
.rcx-vbtn { width: calc(var(--rs, 1) * 38px); }
.rcx-vbtn svg { width: calc(var(--rs, 1) * 16px); height: calc(var(--rs, 1) * 16px); fill: currentColor; }
.rcx-pill:hover, .rcx-vbtn:hover { color: #ffffff; }
.rcx-pill.rcx-on, .rcx-vbtn.rcx-on {
    color: #ffffff;
    background: linear-gradient(170deg, rgba(255,255,255,0.42), rgba(255,255,255,0.22));
    box-shadow: inset 0 0 0 1px rgba(255,255,255,0.55);
}

/* section dividers inside the grid */
.rcx-head {
    grid-column: 1 / -1;
    display: flex; align-items: center;
    gap: calc(var(--rs, 1) * 12px);
    margin-top: calc(var(--rs, 1) * 10px);
    padding: 0 calc(var(--rs, 1) * 4px);
    font-family: "SofiaSansExtraCondensed-Bold", "Oswald", sans-serif;
    font-size: calc(var(--rs, 1) * 19px);
    letter-spacing: calc(var(--rs, 1) * 1.4px);
    line-height: 1;
    color: rgba(255,255,255,0.72);
    animation: rc-in 0.4s cubic-bezier(0.22, 1, 0.36, 1) backwards;
    animation-delay: calc(var(--i, 0) * 0.04s);
}
.rcx-head:first-child { margin-top: 0; }
.rcx-head-2 { color: rgba(160,235,180,0.92); }
.rcx-head-line { flex: 1 1 auto; height: 1px; background: linear-gradient(90deg, rgba(255,255,255,0.38), rgba(255,255,255,0)); }
#research-grid.rc-no-anim .rcx-head { animation: none; }
#research-root.rc-out #rcx-bar,
#research-root.rc-out .rcx-head,
#research-root.rc-out .rcx-empty,
#research-root.rc-out #research-grid.rc-no-anim .rcx-head {
    animation: rc-out-top var(--rc-out-dur, 0.15s) ease forwards;
}

/* device view without the list on the left (only if the game's own list could not be taken out of
   the way): the chips pick the device; all of them stay on one row and shrink together if a
   language needs more room for the buttons beside them */
#research-root.rcx-devmode:not(.rcx-sidemode) #research-cats {
    flex: 1 1 0; min-width: 0; flex-wrap: nowrap;
    gap: calc(var(--rs, 1) * 6px);
}
#research-root.rcx-devmode:not(.rcx-sidemode) .rc-cat {
    flex: 0 1 calc(var(--rs, 1) * 46px); min-width: 0;
    height: auto; aspect-ratio: 1 / 1;
}
#research-root.rcx-devmode:not(.rcx-sidemode) .rc-cat img,
#research-root.rcx-devmode:not(.rcx-sidemode) .rc-cat svg { width: 58%; height: auto; }
#research-root.rcx-devmode:not(.rcx-sidemode) .rc-cat svg, svg.rcr-ico { fill: currentColor; }

/* ── device view: the device list on the left, where the game draws its category list ──
   The page element sits at 500,40 of the 1920×1080 screen and is 1380×1040; the game's list fills
   x 0–460 from y 110 down to the ESC button. The percentages below put this box on x 0–460,
   y 110–958 of that screen, and --u is one screen pixel of it, whatever the window size. */
#rcx-side {
    position: absolute;
    left: -36.2319%; top: 6.7308%; width: 33.3333%; height: 81.5385%;
    container-type: size;
    display: none;
    overflow: hidden;
    color: #ffffff;
    user-select: none;
    -webkit-user-select: none;
}
#rcx-side.rcx-side-on { display: block; }
#rcx-side-in {
    --u: calc(100cqw / 460);
    position: absolute; inset: 0;
    box-sizing: border-box;
    display: flex; flex-direction: column;
    gap: calc(var(--u) * 8);
    padding: calc(var(--u) * 7) calc(var(--u) * 25) calc(var(--u) * 8);
}
/* one device: the game's own button look (white at 15%, 35% under the mouse, 10px corners,
   icon centred 40px in, name 75px in), lower than the game's 86px so that all of them fit */
.rcx-sd {
    position: relative;
    flex: 1 1 0; min-height: 0;
    max-height: calc(var(--u) * 86);
    box-sizing: border-box;
    display: flex; align-items: center;
    gap: calc(var(--u) * 20);
    padding: 0 calc(var(--u) * 16) 0 calc(var(--u) * 24);
    border-radius: calc(var(--u) * 10);
    background: rgba(255,255,255,0.15);
    font-family: "SofiaSansExtraCondensed-Light", "Oswald", sans-serif;
    font-size: calc(var(--u) * 29);
    line-height: 1;
    white-space: nowrap;
    cursor: pointer;
    transition: background 0.15s ease;
    animation: rcx-sd-in 0.34s cubic-bezier(0.22, 1, 0.36, 1) backwards;
    animation-delay: calc(var(--i, 0) * 0.018s);
}
.rcx-sd:hover { background: rgba(255,255,255,0.35); }
/* the chosen device: the game's orange highlight (colours measured from its own image) */
.rcx-sd::before {
    content: "";
    position: absolute; inset: 0;
    border-radius: inherit;
    background: linear-gradient(175deg, #ffc500, #ff5f00);
    opacity: 0;
    transition: opacity 0.15s ease;
}
.rcx-sd.rcx-sd-on { font-family: "SofiaSansExtraCondensed-Bold", "Oswald", sans-serif; cursor: default; }
.rcx-sd.rcx-sd-on::before { opacity: 1; }
.rcx-sd-ico {
    position: relative; flex: 0 0 auto;
    width: calc(var(--u) * 32); height: calc(var(--u) * 32);
}
.rcx-sd-ico img, .rcx-sd-ico svg { display: block; width: 100%; height: 100%; object-fit: contain; fill: currentColor; }
.rcx-sd-t {
    position: relative; flex: 0 1 auto; min-width: 0;
    overflow: hidden; text-overflow: ellipsis;
    padding-top: calc(var(--u) * 2);
}
/* the game's red dot: something for this device is recommended */
.rcx-sd-dot {
    position: relative; flex: 0 0 auto;
    display: none;
    width: calc(var(--u) * 13); height: calc(var(--u) * 13);
    margin-left: calc(var(--u) * -9);
    border-radius: 50%;
    background: linear-gradient(180deg, #f36b67, #cf343d);
    box-shadow: 0 0 0 calc(var(--u) * 2) rgba(40,0,6,0.28);
}
.rcx-sd.rcx-sd-rec .rcx-sd-dot { display: block; }
@keyframes rcx-sd-in { from { opacity: 0; transform: translateX(calc(var(--u) * -16)); } }
/* leaving the screen: the list goes with the page */
#research-root.rc-out ~ #rcx-side { pointer-events: none; animation: rcx-side-out 0.15s ease forwards; }
#research-root.rc-gone ~ #rcx-side { opacity: 0 !important; visibility: hidden !important; pointer-events: none !important; }
@keyframes rcx-side-out { to { opacity: 0; } }

/* device view: one divider per original category, with its own small counters; a click opens that category */
.rcx-head-cat { color: rgba(255,255,255,0.90); cursor: pointer; transition: color 0.14s ease; }
.rcx-head-cat:hover { color: #ffffff; }
.rcx-head-cat:hover .rcx-head-line { background: linear-gradient(90deg, rgba(255,255,255,0.70), rgba(255,255,255,0)); }
.rcx-head-n {
    display: flex; align-items: center;
    gap: calc(var(--rs, 1) * 10px);
    font-size: calc(var(--rs, 1) * 16px);
    letter-spacing: 0;
    color: rgba(255,255,255,0.62);
}
.rcx-head-n > span { display: flex; align-items: center; gap: calc(var(--rs, 1) * 4px); }
.rcx-head-n .rcr-ico { height: calc(var(--rs, 1) * 13px); vertical-align: 0; }
.rcx-head-n b { font-weight: normal; transform: translateY(1px); }
.rcx-head-n .rcx-n0 { color: #ffffff; }
.rcx-head-n .rcx-n2 { color: rgba(160,235,180,0.92); }
.rcx-empty {
    grid-column: 1 / -1;
    padding: calc(var(--rs, 1) * 48px) 0;
    text-align: center;
    font-size: calc(var(--rs, 1) * 21px);
    color: rgba(255,255,255,0.60);
}

/* cannot be afforded right now */
.rc-card.rcx-poor .rc-btn { background: linear-gradient(0deg, #476b62 0%, #5f8273 55%, #7d9b86 100%); }
.rc-card.rcx-poor .rc-btn-inner { opacity: 0.80; }

/* compact list view */
#research-grid.rcx-list {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: calc(var(--rs, 1) * 7px) calc(var(--rs, 1) * 13px);
}
.rc-card.rcx-row {
    aspect-ratio: auto;
    height: calc(var(--rs, 1) * 54px);
    flex-direction: row; align-items: center;
    gap: calc(var(--rs, 1) * 10px);
    padding: calc(var(--rs, 1) * 6px) calc(var(--rs, 1) * 7px) calc(var(--rs, 1) * 6px) calc(var(--rs, 1) * 15px);
    border-radius: calc(var(--rs, 1) * 13px);
}
.rc-card.rcx-row.rc-active:hover { transform: translateY(calc(var(--rs, 1) * -1px)); }
.rc-card.rcx-row.rc-active:active { transform: scale(0.992); }
.rcx-row .rcx-name {
    flex: 1 1 auto; min-width: 0;
    display: flex; align-items: center;
    gap: calc(var(--rs, 1) * 9px);
    font-size: calc(var(--rs, 1) * 22px);
    letter-spacing: calc(var(--rs, 1) * 0.5px);
    line-height: 1.1;
}
.rcx-row .rcx-name-t { flex: 0 1 auto; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.rcx-row .rcx-dev { flex: 0 0 auto; display: flex; align-items: center; gap: calc(var(--rs, 1) * 4px); opacity: 0.70; font-size: calc(var(--rs, 1) * 17px); }
.rcx-row .rcx-dev .rcr-ico { vertical-align: 0; }
/* the small "(CPU Editor)" note gives way before the name does */
.rcx-row .rcx-note { flex: 0 1000 auto; min-width: 0; opacity: 0.60; font-size: calc(var(--rs, 1) * 17px); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.rcx-row .rcx-rec {
    flex: 0 0 auto;
    width: calc(var(--rs, 1) * 10px); height: calc(var(--rs, 1) * 10px);
    border-radius: 50%;
    background: linear-gradient(180deg, #f36b67, #cf343d);
    box-shadow: 0 0 0 calc(var(--rs, 1) * 2px) rgba(40,0,6,0.28);
}
.rcx-row .rc-btn {
    flex: 0 0 auto;
    height: calc(var(--rs, 1) * 40px);
    min-width: calc(var(--rs, 1) * 150px);
    max-width: 62%;
    font-size: calc(var(--rs, 1) * 20px);
    border-radius: calc(var(--rs, 1) * 10px);
}
.rcx-row .rc-btn-inner { max-width: 100%; overflow: hidden; text-overflow: ellipsis; }
.rc-card.rcx-row.rc-na .rcx-name { color: rgba(255,255,255,0.68); }
.rc-card.rcx-row.rc-done .rcx-name { color: rgba(255,255,255,0.78); }
`;
    document.head.appendChild(s);
}

/* Cards or list: each of the two views remembers its own. The device view starts as a list,
   because it has many short groups and a card grid would be mostly empty rows. */
function _rcxViewNow() { return "dev" === _rcxMode ? _rcxViewDev : _rcxView; }

/* 0 = can be researched now, 1 = not available, 2 = researched */
function _rcxSection(row) { return row.active ? 0 : row.unavailable ? 1 : 2; }

/* The game's own description of each research row, by id: [id, unlockDay?, levelArray?, levelColumn?]. */
function _rcxDefs() {
    if (_rcxDefCache) return _rcxDefCache;
    const map = new Map;
    for (const table of [_CATEGORY_ROWS, _RCX_EXTRA_ROWS])
        for (const page of Object.keys(table)) for (const r of table[page]) map.has(r[0]) || map.set(r[0], r);
    return _rcxDefCache = map;
}

function _rcxGateDay(id) {
    const r = _rcxDefs().get(id);
    return r ? Number(r[1]) || 0 : 0;
}

/* Year from which a date-locked card is available, else 0. Day 1 = 1 Jan 2008, 365-day years. */
function _rcxUnlockYear(row) {
    if (!row.unavailable) return 0;
    const day = _rcxGateDay(row.id);
    return day > _getGlobalNumber3("DayTotal") ? 2008 + Math.floor((day - 1) / 365) : 0;
}

/* Upper-case the way the current game language expects (language 7 is Turkish: i → İ). */
function _rcxUpper(s) {
    s = String(s);
    try { return 7 === _getGlobalNumber3("LanguageChoose") ? s.toLocaleUpperCase("tr") : s.toUpperCase(); } catch (e) { return s.toUpperCase(); }
}

/* Text for a card locked by date; `brief` (list view) drops to the bare year when the sentence is long. */
function _rcxFromText(year, brief) {
    const tpl = _readLangText(_RCX_LANG_FROM) || "Available from {year}";
    if (!tpl.includes("{year}")) return String(year);
    const full = tpl.replace("{year}", String(year));
    return brief && full.length > 22 ? String(year) : _rcxUpper(full);
}

function _rcxPlainName(row) {
    return String(row.title).split(/\r\n|\r|\n/)[0].replace(/\[[^\]]*\]/g, "").trim();
}

/* Order inside the grid. `byPage` (device view) keeps each original category together first. */
function _rcxOrder(rows, byPage) {
    const rec = r => (_recommend.has(r.id) ? _recommend.get(r.id).score : -1);
    const names = new Map, gates = new Map;
    for (const r of rows) names.set(r.id, _rcxPlainName(r)), gates.set(r.id, _rcxGateDay(r.id));
    return rows.slice().sort((a, b) => {
        if (byPage && a.page !== b.page) return a.page - b.page;
        const sa = _rcxSection(a), sb = _rcxSection(b);
        if (sa !== sb) return sa - sb;
        let d = 0;
        if ("name" === _rcxSort) d = names.get(a.id).localeCompare(names.get(b.id), void 0, { sensitivity: "base", numeric: !0 });
        else if (0 === sa) d = "cost" === _rcxSort ? a.costRP - b.costRP || a.costBudget - b.costBudget : rec(b) - rec(a);
        else if (1 === sa) d = gates.get(a.id) - gates.get(b.id);
        return d || a.idx - b.idx;
    });
}

/* ── by-device view ─────────────────────────────────────────────────────── */

/* Every research item once, in the game's category order: id → { id, page, pos, parts, icons }.
   Built from the table the game's own search uses, so it follows whatever the game ships. */
function _rcxIndex() {
    if (_rcxIndexCache) return _rcxIndexCache;
    const map = new Map;
    let pos = 0;
    for (const page of Object.keys(_SEARCH_INDEX).map(Number).sort((a, b) => a - b))
        for (const [id, parts] of _SEARCH_INDEX[page])
            map.has(id) || map.set(id, { id: id, page: page, pos: pos++, parts: parts,
                icons: _extractIcons(parts.filter(p => "string" == typeof p).join("")) });
    return _rcxIndexCache = map;
}

function _rcxTitle(item) {
    return item.parts.map(p => ("number" == typeof p ? _readLangText(p) : p)).join("");
}

/* Ids of the items that belong to at least one device. What is left over is the "Other" entry. */
function _rcxCovered() {
    if (_rcxCoveredCache) return _rcxCoveredCache;
    const set = new Set;
    if ("undefined" != typeof _RCX_USE) for (const d of _RCX_DEVICES) for (const id of _RCX_USE[d] || []) set.add(id);
    for (const it of _rcxIndex().values()) it.icons.some(ic => _RCX_DEVICES.includes(ic)) && set.add(it.id);
    return _rcxCoveredCache = set;
}

/* Rows for everything one device uses, from all categories. An item belongs to a device when the
   game puts that device's icon on it, or when that device's editor reads it (_RCX_USE).
   The category that is open is taken from the game's own rows; the rest is worked out the way the
   game's "Research all → All tabs" does it, plus the rules its table leaves out. */
function _rcxDeviceRows(dev) {
    const other = _RCX_OTHER === dev, covered = other ? _rcxCovered() : null,
          use = new Set(!other && "undefined" != typeof _RCX_USE && _RCX_USE[dev] || []),
          live = new Map(_rows.map(r => [r.id, r])), defs = _rcxDefs(),
          res = _getArray7("ArrayResearch"), mine = _getArray7("ArrayMyResearch"),
          day = _getGlobalNumber3("DayTotal"),
          naText = _readLangText(_LANG_NOT_AVAILABLE_IDX) || "NOT AVAILABLE",
          doneText = _readLangText(_RCX_LANG_DONE) || "RESEARCHED",
          have = id => mine && Number(mine.getAt(id, 0)) || 0, out = [];
    for (const it of _rcxIndex().values()) {
        if (other ? covered.has(it.id) : !it.icons.includes(dev) && !use.has(it.id)) continue;
        const shown = live.get(it.id);
        if (shown) { out.push(Object.assign({}, shown, { idx: it.pos, page: it.page })); continue; }
        const def = defs.get(it.id);
        if (!def) continue;
        const title = _rcxTitle(it), level = have(it.id), max = _categoryMaxLevel(def, res, day), need = _RCX_NEED[it.id],
              locked = day < (Number(def[1]) || 0) || !!need && have(need[0]) < need[1],
              done = !locked && level >= max;
        out.push({
            idx: it.pos, id: it.id, title: title, level: level, maxLevel: max,
            status: locked ? naText : done ? doneText : "", icons: _extractIcons(title),
            costRP: res && Number(res.getAt(it.id, 1)) || 0, costBudget: res && Number(res.getAt(it.id, 2)) || 0,
            active: !locked && !done, unavailable: locked, page: it.page
        });
    }
    return out;
}

function _rcxSetMode(mode, soft) {
    if (mode === _rcxMode) return;
    _rcxMode = mode, _rcxSavePrefs();
    /* the game works out its "recommended" marks per category: put them back when leaving the device view */
    "cat" === mode && _refreshRecommendations();
    _renderContent(soft ? { noEntry: !0 } : void 0), _resetScroll();
}

/* Open a category in the normal view, the way the game's own search does it. */
function _rcxOpenCategory(page) {
    globalThis.tapMain?.();
    if (page === _currentMiniPage()) return void _rcxSetMode("cat");
    const rt = _rt33();
    try {
        rt.globalVars.MiniPage = page, "WheelScrollRate" in rt.globalVars && (rt.globalVars.WheelScrollRate = 0),
        rt.callFunction("Research_ButtonsOpacity"), rt.callFunction("ResearchPage");
    } catch (e) { console.warn("[Research] open category failed", e); }
}

/* In the device view the dialog's "This tab" covers the device that is shown: mark it with the device's icon. */
function _rcxTagDialog() {
    if ("dev" !== _rcxMode) return;
    const opt = _container17.querySelector('#rc-ra-overlay .rc-ra-scope-opt[data-scope="tab"]');
    opt && !opt.querySelector(".rcx-tag") && opt.insertAdjacentHTML("beforeend", "&nbsp;" + _rcxDevIcon(_rcxDevice, "rcr-ico rcx-tag"));
}

/* ── the device list on the left ────────────────────────────────────────── */

/* The devices in list order, then the entry for everything that belongs to none of them. */
function _rcxSideList() { return _RCX_DEVICES.concat(_RCX_OTHER); }

/* A device's name from the game's language table, in capitals like the game's own list. */
function _rcxDevLabel(dev) {
    return _rcxUpper(String(_readLangText(_RCX_DEV_LANG[dev]) || dev).trim());
}

/* A device's icon: the game's own picture for it; three dots for "Other", which has none. */
function _rcxDevIcon(dev, cls) {
    const c = cls ? ` class="${cls}"` : "";
    return _RCX_OTHER === dev
        ? `<svg${c} viewBox="0 0 24 24" aria-hidden="true"><circle cx="4.5" cy="12" r="2.6"/><circle cx="12" cy="12" r="2.6"/><circle cx="19.5" cy="12" r="2.6"/></svg>`
        : `<img${c} src="${_ICON_DIR4}${dev}.png" draggable="false" alt="">`;
}

/* The pieces of the game's own category list (buttons, highlight, names, icons), looked up once per
   visit: every object on the two list layers except the header plates and the bottom fades. */
function _rcxSideFind() {
    if (_rcxSideInsts) return _rcxSideInsts;
    const found = new Set, keep = new Set;
    try {
        const onList = inst => {
            let layer = null;
            try { layer = inst.layer; } catch (e) {}
            return !!layer && _RCX_SIDE_LAYERS.includes(layer.name);
        };
        const all = Object.values(_rt33().objects).filter(cls => cls && "function" == typeof cls.instances);
        /* the plates and fades first, one by one: an object group (family) lists the same objects again
           under another name, and they must stay out whichever name they are met under */
        for (const cls of all) if (_RCX_SIDE_KEEP.includes(cls.name)) for (const inst of cls.instances()) onList(inst) && keep.add(inst);
        for (const cls of all) for (const inst of cls.instances()) !keep.has(inst) && onList(inst) && found.add(inst);
        /* no plate or fade where they are expected: this is not the screen this was written for */
        keep.size || found.clear();
    } catch (e) { console.warn("[Research] the game's list was not found", e), found.clear(); }
    return _rcxSideInsts = [...found];
}

/* Give the left side back to the game: show what was hidden, let the buttons be clicked again. */
function _rcxSideRestore() {
    for (const inst of _rcxSideHidden) try { inst.isVisible = !0; } catch (e) {}
    _rcxSideHidden.clear();
    try {
        const layer = _rt33().layout.getLayer(_RCX_SIDE_LAYERS[0]);
        layer && !1 === layer.isInteractive && (layer.isInteractive = !0);
    } catch (e) {}
}

/* Take the game's own list out of the way: its pieces are hidden and its button layer stops reacting
   to the mouse (hidden buttons would still be clicked through the device list otherwise). Nothing is
   removed or changed for good; _rcxSideRestore undoes it. True when the device list can be shown. */
function _rcxSideTake() {
    try {
        if ("undefined" == typeof CSS || !CSS.supports || !CSS.supports("width", "1cqw")) return !1;
        const layer = _rt33().layout.getLayer(_RCX_SIDE_LAYERS[0]), list = _rcxSideFind();
        if (!layer || "boolean" != typeof layer.isInteractive || list.length < 30) return !1;
        for (const inst of list) !0 === inst.isVisible && (inst.isVisible = !1, _rcxSideHidden.add(inst));
        return layer.isInteractive = !1, !1 === layer.isInteractive;
    } catch (e) { return console.warn("[Research] the device list stays off", e), !1; }
}

/* Device view: the device list replaces the game's category list (unless that is switched off in the
   settings menu); any other time the game's list is back as it was. Returns whether the device list
   is showing. */
function _rcxSideSync(dev) {
    const el = _container17.querySelector("#rcx-side"), on = !!el && dev && _rcxSideWanted && _rcxSideTake();
    on || _rcxSideRestore();
    _rcxSideOn = on, el && el.classList.toggle("rcx-side-on", on);
    on && _rcxSideRender(el);
    return on;
}

/* Fill the device list (once per language) and mark the chosen device and the red dots. A dot means
   the same as on the game's category list: something there is recommended for what you are making. */
function _rcxSideRender(el) {
    const box = el.querySelector("#rcx-side-in"), list = _rcxSideList(),
          key = _getGlobalNumber3("LanguageChoose") + ":" + list.join(",");
    if (box.dataset.key !== key) {
        box.dataset.key = key, box.innerHTML = "";
        list.forEach((d, i) => {
            const b = document.createElement("div");
            b.className = "rcx-sd", b.dataset.dev = d, b.style.setProperty("--i", String(i)),
            b.innerHTML = `<span class="rcx-sd-ico">${_rcxDevIcon(d)}</span><span class="rcx-sd-t">${_escapeHTML2(_rcxDevLabel(d))}</span><span class="rcx-sd-dot"></span>`,
            box.appendChild(b);
        });
    }
    for (const b of box.children) {
        const d = b.dataset.dev;
        let rec = !1;
        try { rec = (d === _rcxDevice ? _recommend : _computeRecommendations(_rcxDeviceRows(d))).size > 0; } catch (e) {}
        b.classList.toggle("rcx-sd-on", d === _rcxDevice), b.classList.toggle("rcx-sd-rec", rec);
    }
}

function _rcxBindSide(side) {
    if (!side) return;
    /* The game does not look at what was clicked on the page: it takes every mouse event that reaches
       the window and tests the position against its own objects. Nothing that happens on the device
       list may get that far, or the hidden category button underneath would be pressed as well. */
    for (const type of ["pointerdown", "pointerup", "mousedown", "mouseup", "dblclick", "wheel"])
        side.addEventListener(type, ev => ev.stopPropagation());
    side.addEventListener("click", ev => {
        const b = ev.target && "function" == typeof ev.target.closest ? ev.target.closest(".rcx-sd") : null;
        if (!b || "dev" !== _rcxMode || b.dataset.dev === _rcxDevice || !_rcxSideList().includes(b.dataset.dev)) return;
        /* an open "Research all" window was worked out for the device shown until now: it closes, so its
           "This tab" can never stand for a device other than the one on screen */
        _closeResearchAllDialog();
        globalThis.tapMain?.(), _rcxDevice = b.dataset.dev, _rcxSavePrefs(), _renderContent(), _resetScroll();
    });
    globalThis.bindHoverSound?.(side, ".rcx-sd:not(.rcx-sd-on)");
}

/* ── shared pieces ──────────────────────────────────────────────────────── */

/* small symbol for a section: 0 research points, 1 lock, 2 tick */
function _rcxMark(sec) {
    return 2 === sec ? "<span>✓</span>" : `<img class="rcr-ico" src="${_ICON_DIR4}${sec ? "Lock" : "Research"}.png" draggable="false" alt="">`;
}

function _rcxBuildHead(sec, label, i) {
    const h = document.createElement("div");
    h.className = "rcx-head rcx-head-" + sec;
    h.style.setProperty("--i", String(Math.min(i, 14)));
    h.innerHTML = '<span class="rcx-head-t">' + _escapeHTML2(_rcxUpper(label)) + '</span><span class="rcx-head-line"></span>';
    return h;
}

/* device view: divider named after the original category, `n` = [available, not available, researched] */
function _rcxBuildCatHead(page, n, i) {
    const h = document.createElement("div");
    h.className = "rcx-head rcx-head-cat";
    h.dataset.page = String(page);
    h.style.setProperty("--i", String(Math.min(i, 14)));
    const name = String(_readLangText(_SEARCH_TAB_NAMES[page]) || "#" + page).trim();
    let counts = "";
    for (let k = 0; k < 3; k++) n && n[k] && (counts += `<span class="rcx-n${k}">${_rcxMark(k)}<b>${n[k]}</b></span>`);
    h.innerHTML = '<span class="rcx-head-t">' + _escapeHTML2(_rcxUpper(name)) + '</span><span class="rcx-head-n">' + counts + '</span><span class="rcx-head-line"></span>';
    h.addEventListener("click", () => _rcxOpenCategory(page));
    return h;
}

function _rcxRenderBar(root, rows, dev) {
    const bar = root.querySelector("#rcx-bar");
    if (!bar) return;
    bar.classList.toggle("rcx-dev", dev);
    const n = [0, 0, 0];
    for (const r of rows) {
        if (!dev && _activeCategory && r.icons.length && !r.icons.includes(_activeCategory)) continue;
        n[_rcxSection(r)]++;
    }
    const tips = [_readLangText(_RCX_LANG_RESEARCH) || "Research", _readLangText(_LANG_NOT_AVAILABLE_IDX) || "Not available", _readLangText(_RCX_LANG_DONE) || "Researched"];
    bar.querySelector("#rcx-counts").innerHTML = n.map((v, i) =>
        `<div class="rcx-count rcx-count-${i}${v && !(i && _hideUnavailable) ? "" : " rcx-zero"}" data-sec="${i}" title="${_escapeHTML2(tips[i])}">${_rcxMark(i)}<b>${v}</b></div>`).join("");
    const modes = { cat: _readLangText(_RCX_LANG_CATS) || "Categories", dev: _readLangText(_RCX_LANG_DEVS) || "Devices" };
    for (const el of bar.querySelectorAll("#rcx-mode .rcx-pill")) {
        el.classList.toggle("rcx-on", el.dataset.mode === _rcxMode);
        el.innerHTML = "<span>" + _escapeHTML2(_rcxUpper(modes[el.dataset.mode])) + "</span>";
    }
    const labels = { smart: _readLangText(_RCX_LANG_DEFAULT) || "Default", cost: _readLangText(_RCX_LANG_COST) || "Cost", name: _readLangText(_RCX_LANG_NAME) || "Name" };
    for (const el of bar.querySelectorAll("#rcx-sort .rcx-pill")) {
        el.classList.toggle("rcx-on", el.dataset.sort === _rcxSort);
        el.innerHTML = "<span>" + _escapeHTML2(_rcxUpper(labels[el.dataset.sort])) + "</span>";
    }
    for (const el of bar.querySelectorAll(".rcx-vbtn")) el.classList.toggle("rcx-on", el.dataset.view === _rcxViewNow());
}

function _rcxBindBar(root) {
    const bar = root.querySelector("#rcx-bar");
    if (!bar) return;
    bar.addEventListener("click", ev => {
        const t = ev.target && "function" == typeof ev.target.closest ? ev.target : null;
        if (!t) return;
        const mode = t.closest("#rcx-mode .rcx-pill"), pill = t.closest("#rcx-sort .rcx-pill"),
              vbtn = t.closest(".rcx-vbtn"), count = t.closest(".rcx-count");
        if (mode) {
            mode.dataset.mode !== _rcxMode && (globalThis.tapTurn?.(), _rcxSetMode(mode.dataset.mode));
        } else if (pill && pill.dataset.sort !== _rcxSort) {
            globalThis.tapTurn?.(), _rcxSort = pill.dataset.sort, _rcxSavePrefs(), _renderContent(), _resetScroll();
        } else if (vbtn && vbtn.dataset.view !== _rcxViewNow()) {
            globalThis.tapTurn?.(), "dev" === _rcxMode ? _rcxViewDev = vbtn.dataset.view : _rcxView = vbtn.dataset.view,
            _rcxSavePrefs(), _renderContent(), _resetScroll();
        } else if (count && !count.classList.contains("rcx-zero") && "dev" !== _rcxMode) {
            globalThis.tapMain?.();
            const sec = count.dataset.sec, sc = root.querySelector("#research-scroll"),
                  head = root.querySelector("#research-grid .rcx-head-" + sec);
            if (!sc || !head && "0" !== sec) return;
            let top = 0;
            if (head) {
                /* position inside the scroller, independent of any scaling of the page */
                const a = sc.getBoundingClientRect(), b = head.getBoundingClientRect(),
                      k = a.height > 0 ? sc.offsetHeight / a.height : 1;
                top = Math.max(0, sc.scrollTop + (b.top - a.top) * k);
            }
            sc.scrollTo({ top: top, behavior: "smooth" });
        }
    });
    globalThis.bindHoverSound?.(bar, ".rcx-pill, .rcx-vbtn, #rcx-bar:not(.rcx-dev) .rcx-count:not(.rcx-zero)");
}
