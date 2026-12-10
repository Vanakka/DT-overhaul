/* Research page overhaul: how it is connected to the game.

   The game draws its research page with four functions of its own. None of them is rewritten here.
   Each is kept and still called; a function of the mod stands in its place, calls the game's own one
   and then adds to what that one drew:
     _renderShell        the page frame        + the bar (categories/devices, counters, sort, view) and the device list
     _renderContent      chips and card grid   + device view, sections, sorting, list view
     _buildCard3         one card              + "cannot afford" tone, unlock year, the list-view row
     _visibleActiveRows  what "This tab" buys  + the device that is shown, in the device view
   Switching the mod off puts the game's four functions back, unchanged. If anything of the mod fails
   while drawing, the same happens by itself and the page is drawn again the game's own way. */
var _rcxOrig = null, _rcxBroken = "";

/* ── the page frame ─────────────────────────────────────────────────────── */

function _rcxShell() {
    _rcxLoadPrefs(), _rcxInjectCSS();
    /* a fresh page: whatever an earlier visit left hidden is given back, the game's list is looked up again */
    _rcxSideRestore(), _rcxSideInsts = null, _rcxSideOn = !1;
    _rcxOrig.shell();
    try {
        const root = _container17.querySelector("#research-root"), bar = document.createElement("div"), side = document.createElement("div");
        bar.id = "rcx-bar";
        bar.innerHTML = `
        <div id="rcx-mode"><div class="rcx-pill" data-mode="cat"></div><div class="rcx-pill" data-mode="dev"></div></div>
        <div id="rcx-counts"></div>
        <div id="rcx-sort"><div class="rcx-pill" data-sort="smart"></div><div class="rcx-pill" data-sort="cost"></div><div class="rcx-pill" data-sort="name"></div></div>
        <div id="rcx-view">
            <div class="rcx-vbtn" data-view="cards"><svg viewBox="0 0 16 16" aria-hidden="true"><rect x="1" y="1" width="6" height="6" rx="1.5"/><rect x="9" y="1" width="6" height="6" rx="1.5"/><rect x="1" y="9" width="6" height="6" rx="1.5"/><rect x="9" y="9" width="6" height="6" rx="1.5"/></svg></div>
            <div class="rcx-vbtn" data-view="list"><svg viewBox="0 0 16 16" aria-hidden="true"><rect x="1" y="2" width="14" height="3" rx="1.5"/><rect x="1" y="6.5" width="14" height="3" rx="1.5"/><rect x="1" y="11" width="14" height="3" rx="1.5"/></svg></div>
        </div>`;
        /* the bar goes between the top bar and the cards; the device list is a second box beside the page */
        root.insertBefore(bar, root.querySelector("#research-scroll"));
        side.id = "rcx-side", side.innerHTML = '<div id="rcx-side-in"></div>', _container17.appendChild(side);
        /* A fresh page: the game is about to load its first category (twice, on layout start). */
        _rcxLastPage = 0, _rcxBootUntil = _now3() + 500;
        /* Picking a search result always shows the item inside its own category. Registered on the way
           down, so it runs before the game's own handlers pick the result up. */
        const sb = _container17.querySelector("#rc-search");
        sb.addEventListener("mousedown", ev => {
            "dev" === _rcxMode && ev.target && "function" == typeof ev.target.closest && ev.target.closest(".rc-sr") && _rcxSetMode("cat", !0);
        }, !0);
        sb.addEventListener("keydown", ev => {
            "dev" === _rcxMode && "Enter" === ev.key && _searchFound[_searchSel] && _rcxSetMode("cat", !0);
        }, !0);
        /* runs after the game's own click handler, which has opened the "Research all" window by then */
        _container17.querySelector("#research-all").addEventListener("click", () => {
            try { _rcxTagDialog(); } catch (err) { _rcxBreak(err); }
        });
        _rcxBindBar(root), _rcxBindSide(side);
    } catch (err) { _rcxBreak(err); }
}

/* ── what "Research all → This tab" buys ─────────────────────────────────── */

function _rcxActive() {
    const own = _rcxOrig.active;
    if ("dev" === _rcxMode) {
        /* in the device view: the device that is shown */
        try { return _rcxDeviceRows(_rcxDevice).filter(e => e.active); } catch (err) { _rcxBreak(err); }
    }
    return own();
}

/* ── one card ───────────────────────────────────────────────────────────── */

function _rcxCard(e) {
    const t = _rcxOrig.card(e);
    try { _rcxDress(t, e); } catch (err) { _rcxBreak(err); }
    return t;
}

/* The game has built the card `t` for row `e`; add what the mod shows on it. */
function _rcxDress(t, e) {
    const list = "list" === _rcxViewNow(), inner = t.querySelector(".rc-btn-inner");
    if (e.active) {
        (_getGlobalNumber3("ResearchCoins") < e.costRP || _getGlobalNumber3("Budget") < e.costBudget) && t.classList.add("rcx-poor");
    } else if (e.unavailable && inner) {
        /* locked by date: the year it opens, in place of the game's "not available" */
        const y = _rcxUnlockYear(e);
        if (y) {
            const lock = inner.querySelector(".rc-lock"), from = document.createElement("span");
            from.className = "rcx-from", from.textContent = _rcxFromText(y, list);
            inner.textContent = "", lock && inner.appendChild(lock), inner.appendChild(from);
        }
    }
    if (!list) return;
    /* list view: one row, built from the card's own button and the first line of its title */
    const s = e.active ? _recommend.get(e.id) : null, lines = String(e.title).split(/\r\n|\r|\n/), n = inner ? inner.innerHTML : "";
    let note = "";
    for (let k = 1; k < lines.length; k++) {
        if (/\[icon=/i.test(lines[k])) continue;
        const x = lines[k].replace(/\[[^\]]*\]/g, "").trim();
        x && (note += (note ? " " : "") + x);
    }
    const dev = e.icons.map(x => _rcxDevIcon(x, "rcr-ico")).join("");
    t.classList.add("rcx-row");
    t.innerHTML = '<div class="rcx-name">' +
        (s ? `<span class="rcx-rec" title="${_escapeHTML2(_recommendLabel)}"></span>` : "") +
        `<span class="rcx-name-t">${_bbToHtml(lines[0])}</span>` +
        (dev ? `<span class="rcx-dev">${dev}</span>` : "") +
        (note ? `<span class="rcx-note">${_escapeHTML2(note)}</span>` : "") +
        `</div><div class="rc-btn"><div class="rc-btn-inner">${n}</div></div>`;
}

/* ── chips and card grid ────────────────────────────────────────────────── */

function _rcxContent(e) {
    const o = e || {}, own = _rcxOrig.content;
    let t = null, st = null;
    try {
        t = _container17.querySelector("#research-root");
        /* nothing is drawn in these two cases (the game's own function stops here as well) */
        if (!t || _outPlaying) return;
        st = _rcxBefore(t, o);
    } catch (err) { return _rcxBreak(err), own(e); }
    own(e);
    /* the mod can have stepped aside while the game drew (a card of the mod's failed): nothing to add then */
    if (!_rcxOrig) return;
    try { _rcxAfter(t, o, st); } catch (err) { _rcxBreak(err); }
}

/* Before the game draws: which view, which rows, which list on the left. */
function _rcxBefore(t, e) {
    /* a new visit to the page: the kept card order belongs to the last one */
    _cardOrder !== _rcxSeenOrder && (_rcxCards = new Map, _rcxSect = new Map);
    /* The game opening another category (a category title clicked in the device view, a search result)
       ends the device view and shows that category. While the game's own list is still on screen (the
       device list could not take its place), so does any refresh from the game with no purchase behind
       it: that is a click on the category that is already open. */
    if (_rows.length) {
        const page = _currentMiniPage();
        "dev" === _rcxMode && (_rcxLastPage && page !== _rcxLastPage || !_rcxSideOn && void 0 !== e.celebrateIds && !e.noEntry && _now3() > _rcxBootUntil) &&
            (_rcxMode = "cat", _rcxSavePrefs(), _refreshRecommendations());
        _rcxLastPage = page;
    }
    const dev = "dev" === _rcxMode;
    let rows = _rows;
    if (dev) {
        rows = _rcxDeviceRows(_rcxDevice);
        /* "recommended" marks for what is on screen, worked out by the game's own function */
        try { _recommend = _computeRecommendations(rows); } catch (err) { _recommend = new Map; }
    }
    /* the left side: the device list in the device view, the game's own category list otherwise */
    const side = _rcxSideSync(dev);
    t.classList.toggle("rcx-devmode", dev), t.classList.toggle("rcx-sidemode", side);
    return { dev: dev, rows: rows, side: side };
}

/* After the game has drawn its top bar, its chips and its cards: the mod's chips, bar and grid. */
function _rcxAfter(t, e, st) {
    _rcxSeenOrder = _cardOrder;
    const dev = st.dev, rows = st.rows, s = t.querySelector("#research-cats");
    if (st.side) {
        /* device view: the list on the left picks the device, so there are no chips up here */
        t.classList.add("rc-no-cats"), s.innerHTML = "";
    } else if (dev) {
        /* device view without that list: the chips pick the device */
        t.classList.remove("rc-no-cats"), s.innerHTML = "";
        for (const d of _rcxSideList()) {
            const chip = document.createElement("div");
            chip.className = "rc-cat" + (d === _rcxDevice ? " rc-cat-active" : ""),
            chip.innerHTML = _rcxDevIcon(d),
            chip.addEventListener("click", () => {
                d !== _rcxDevice && (globalThis.tapMain?.(), _rcxDevice = d, _rcxSavePrefs(), _renderContent(), _resetScroll());
            }), s.appendChild(chip);
        }
    }
    /* category view: the game's own device filter chips stay as it drew them */

    _rcxRenderBar(t, rows, dev);

    /* the grid again, grouped and sorted; the cards themselves still come from the game (_buildCard3) */
    const c = t.querySelector("#research-grid");
    c.classList.toggle("rcx-list", "list" === _rcxViewNow()), c.innerHTML = "";
    const d = e.celebrateIds || [], p = [];
    let g;
    if (e.keepOrder && _rcxCards.size) {
        /* right after a purchase nothing moves: same order, same sections */
        const pos = r => (_rcxCards.has(r.id) ? _rcxCards.get(r.id) : 1e9);
        g = rows.slice().sort((x, y) => pos(x) - pos(y) || x.idx - y.idx);
    } else {
        g = _rcxOrder(rows, dev);
        _rcxCards = new Map(g.map((r, k) => [r.id, k]));
        _rcxSect = new Map(g.map(r => [r.id, _rcxSection(r)]));
    }
    const heads = ["", _readLangText(_LANG_NOT_AVAILABLE_IDX) || "Not available", _readLangText(_RCX_LANG_DONE) || "Researched"],
          per = new Map;
    if (dev) for (const row of rows) per.has(row.page) || per.set(row.page, [0, 0, 0]), per.get(row.page)[_rcxSection(row)]++;
    let u = 0, last = -1;
    for (const row of g) {
        if (!dev && _activeCategory && row.icons.length && !row.icons.includes(_activeCategory)) continue;
        if (_hideUnavailable && !row.active) continue;
        /* a divider wherever the section changes: the original category (device view) or the state */
        const sec = dev ? row.page : _rcxSect.has(row.id) ? _rcxSect.get(row.id) : _rcxSection(row);
        sec !== last && (last = sec, dev ? c.appendChild(_rcxBuildCatHead(sec, per.get(sec), u)) : heads[sec] && c.appendChild(_rcxBuildHead(sec, heads[sec], u)));
        const card = _buildCard3(row);
        card.style.setProperty("--i", String(Math.min(u, 14))), u++, c.appendChild(card),
        _pending5.has(row.id) && card.classList.add("rc-busy"), d.includes(row.id) && p.push(card);
    }
    if (dev && !u) {
        const none = document.createElement("div");
        none.className = "rcx-empty", none.textContent = _readLangText(_LANG_NOTHING_IDX) || "Nothing found", c.appendChild(none);
    }
    /* the game has played its sound for what was just bought; the flash goes on the cards drawn here */
    for (const card of p) card.classList.add("rc-celebrate"), setTimeout(() => card.classList.remove("rc-celebrate"), 550);
}

/* ── on, off, and the way back when something fails ─────────────────────── */

function _rcxInstall() {
    if (_rcxOrig) return;
    _rcxOrig = { shell: _renderShell, content: _renderContent, card: _buildCard3, active: _visibleActiveRows };
    _renderShell = _rcxShell, _renderContent = _rcxContent, _buildCard3 = _rcxCard, _visibleActiveRows = _rcxActive;
}

function _rcxUninstall() {
    if (!_rcxOrig) return;
    const o = _rcxOrig;
    _rcxOrig = null;
    _renderShell = o.shell, _renderContent = o.content, _buildCard3 = o.card, _visibleActiveRows = o.active;
    /* the left side goes back to the game, and so do its "recommended" marks */
    try { _rcxSideRestore(); } catch (e) {}
    _rcxSideOn = !1;
    try { _rows.length && _refreshRecommendations(); } catch (e) {}
}

/* Draw the page again if it is on screen right now (after switching the mod on or off). */
function _rcxRedraw() {
    try {
        _container17 && _container17.isConnected && _container17.querySelector("#research-root") && (_renderShell(), _renderContent());
    } catch (e) { console.warn("[DT overhaul] the research page could not be drawn again", e); }
}

/* Something of the mod failed: step aside for the rest of this run of the game. The game's own
   functions are back at once; the page is drawn again a moment later, outside whatever was running. */
function _rcxBreak(err) {
    if (_rcxBroken || !_rcxOrig) return;
    _rcxBroken = String(err && err.message || err).slice(0, 200) || "error";
    console.warn("[DT overhaul] research page overhaul switched off after an error", err);
    _rcxUninstall();
    try { _rcxHost && _rcxHost.report && _rcxHost.report("research", _rcxBroken); } catch (e) {}
    try { _rcxChanged(); } catch (e) {}
    setTimeout(_rcxRedraw, 0);
}
