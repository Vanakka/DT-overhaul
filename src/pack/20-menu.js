/* The mod's page in the game's settings.

   The settings screen (in the main menu, and the same screen inside the pause menu) is built by the
   game from a few small functions: one draws the list on the left, one the page on the right, others
   make a card, a row, a switch. The mod adds a group "Mods" with one entry to the list and draws its
   own page with the game's own card, row and switch functions, so it looks like the rest.
   As on the research page, the game's two drawing functions are kept and still called. */
/* Functions of the settings screen the mod does not call itself, but relies on for the frame its page
   is drawn into, the entry's icon and the "saved" note. Naming them here puts them on the list that
   is checked before the page is connected (see 90-main.js):
   also-needs: initGameSettingsPage _renderAll2 _maskIcon _syncFooter */
var _RCX_GS_PAGE = "rcx-research", _rcxMenuOrig = null,
    /* the mod's name in the game: its entry in the list and the title of its page */
    _RCX_GS_NAME = "Device Tycoon Overhaul",
    /* the line under that title: what the mod is, in general, and that it will grow */
    _RCX_GS_ABOUT = "Improvements for the game, starting with the research screen. More changes will follow in future versions.",
    /* two sliders: the entry's icon in the list */
    _RCX_GS_ICON = "M3 6h10v2H3V6zm14 0h4v2h-4V6zm-2-2h2v6h-2V4zM3 16h4v2H3v-2zm8 0h10v2H11v-2zm-2-2h2v6H9v-6z";

function _rcxMenuCSS() {
    if (document.getElementById("rcx-gs-css")) return;
    const s = document.createElement("style");
    s.id = "rcx-gs-css";
    s.textContent = `
#gs-root .rcx-gs-next { margin-top: calc(var(--gs, 1) * 14px); }
#gs-root .rcx-gs-val { font-size: calc(var(--gs, 1) * 23px); color: #ffffff; white-space: nowrap; }
#gs-root .rcx-gs-dis { opacity: 0.38; }
#gs-root .rcx-gs-lock .gs-row-ctl { opacity: 0.38; }
#gs-root .rcx-gs-dis .gs-row-ctl, #gs-root .rcx-gs-lock .gs-row-ctl { pointer-events: none; }
#gs-root .rcx-gs-warn .gs-row-hint { color: rgba(var(--warn), 1); }
#gs-root .rcx-gs-good .gs-row-hint { color: rgba(var(--good), 1); }
`;
    document.head.appendChild(s);
}

/* the list on the left: the game's own entries, then the mod's */
function _rcxNav() {
    const own = _rcxMenuOrig.nav;
    let top = 0;
    try { top = _container15.querySelector("#gs-nav").scrollTop; } catch (e) {}
    own();
    try {
        const nav = _container15.querySelector("#gs-nav");
        if (!nav || nav.querySelector('[data-page="' + _RCX_GS_PAGE + '"]')) return;
        _el2("div", "gs-nav-group", nav).textContent = "Mods";
        _navItem(nav, _RCX_GS_PAGE, _RCX_GS_NAME, { svg: _RCX_GS_ICON }, null);
        nav.scrollTop = top;
    } catch (err) { _rcxMenuBreak(err); }
}

/* the page on the right: the mod's own when its entry is chosen, the game's otherwise */
function _rcxMain(e) {
    const own = _rcxMenuOrig.main;
    if (_page !== _RCX_GS_PAGE) return own(e);
    try { _rcxMenuPage(e); } catch (err) { _rcxMenuBreak(err), _renderNav(), _renderMain(); }
}

/* One row of the mod's page: the game's own row, with a mark for "cannot be changed right now". */
function _rcxMenuRow(card, name, hint, mark) {
    const ctl = _row14(card, name, hint);
    mark && ctl.parentNode.classList.add(mark);
    return ctl;
}

/* One helper of the game day: its row and switch, or why it cannot be used. */
function _rcxMenuPlayRow(card, pl, key, name, hint, set, mark) {
    mark = mark || "";
    pl.fits || (hint = "Not available: this game version is not the one it was made for. An update of the mod brings it back.", mark = "rcx-gs-warn");
    pl.fits && pl.broken[key] && (hint = "Switched itself off after an error (" + pl.broken[key] + "). Switch it on again to retry.", mark = "rcx-gs-warn");
    const ctl = _rcxMenuRow(card, name, hint, mark);
    pl.fits || ctl.parentNode.classList.add("rcx-gs-lock");
    _switch(ctl, pl.fits && pl[key] && !pl.broken[key], set);
}

function _rcxMenuUpdateText(u) {
    switch (u.state) {
        case "checking": return "Checking...";
        case "current": return "This is the newest version";
        case "ready": return "Version " + u.version + " is downloaded. It is used the next time the game is started.";
        case "error": return "Could not check: " + (u.message || "no answer");
        case "unavailable": return "Not possible here: " + (u.message || "the game's browser lacks what is needed");
        default: return "Not checked yet";
    }
}

function _rcxMenuPage(e) {
    const head = _container15.querySelector("#gs-main-head"), body = _container15.querySelector("#gs-main-body");
    if (!head || !body) return;
    _rcxMenuCSS();
    const keep = !(!e || !e.noAnim), top = keep ? body.scrollTop : 0, st = _rcxState(),
          run = _rcxHost.running() || {}, u = _rcxHost.update();
    head.innerHTML = "", body.innerHTML = "", body.scrollTop = top;
    const titles = _el2("div", "gs-h-titles", _el2("div", "gs-h-row", head));
    _el2("div", "gs-h1", titles).textContent = _RCX_GS_NAME;
    _el2("div", "gs-h-sub", titles).textContent = _RCX_GS_ABOUT;

    /* what the mod does */
    const card = _card(body);
    let hint = "Device view, sections, sorting and a compact list on the research screen", mark = "";
    st.fits || (hint = "Switched off: the research screen of this game version is not the one the mod was made for. An update of the mod brings it back.", mark = "rcx-gs-warn");
    st.fits && st.broken && (hint = "Switched itself off after an error (" + st.broken + "). Switch it on again to retry.", mark = "rcx-gs-warn");
    const main = _rcxMenuRow(card, "Research page overhaul", hint, mark);
    /* the reason stays readable; only the switch cannot be used */
    st.fits || main.parentNode.classList.add("rcx-gs-lock");
    _switch(main, st.fits && st.active, v => { _rcxSetOn(v), _rcxMenuSaved(); });
    const side = _rcxMenuRow(card, "Device list on the left", "In the device view the list on the left shows the devices. Off: small device buttons above the cards instead.",
                             st.active ? "" : "rcx-gs-dis");
    _switch(side, st.side, v => { _rcxSetSide(v), _rcxMenuSaved(); });

    /* the helpers while a game is played */
    const card3 = _card(body), pl = st.play;
    card3.classList.add("rcx-gs-next");
    _rcxMenuPlayRow(card3, pl, "auto", "Auto-renew research investing",
                    "When a research investment runs out, the same amount is invested again for 30 days, if the money is there. Also switchable in the research lab.",
                    v => { _rcxSetAuto(v), _rcxMenuSaved(); });
    _rcxMenuPlayRow(card3, pl, "quiet", "Quiet news",
                    pl.box ? "The news box was taken out after an error (" + pl.box + "): news shows as notes at the bottom right. Switch off and on again to retry."
                           : "News no longer stops the game with a window: it goes into a news box at the bottom right of the office, which opens with a click. Reviews, awards, hints and anything with a choice still open their window.",
                    v => { _rcxSetQuiet(v), _rcxMenuSaved(); }, pl.box ? "rcx-gs-warn" : "");
    _rcxMenuPlayRow(card3, pl, "compact", "Compact work counters",
                    "The round counters at the top right of the designers', programmers' and engineers' offices are drawn a fifth smaller, and BUGS sits beside PROGRAMMING instead of below it, clear of the news box.",
                    v => { _rcxSetCompact(v), _rcxMenuSaved(); });
    _rcxMenuPlayRow(card3, pl, "model", "Start from a past model",
                    "Adds a button where a new smartphone gets its name: it takes over the parts, features, package and design of one of your past smartphones. A part no longer on offer is replaced by the nearest one, and you are told.",
                    v => { _rcxSetModel(v), _rcxMenuSaved(); });

    /* where it comes from, and newer versions */
    const card2 = _card(body);
    card2.classList.add("rcx-gs-next");
    const ver = _rcxMenuRow(card2, "Version", "update" === run.source ? "Downloaded update" : "Built into the game files");
    _el2("div", "rcx-gs-val", ver).textContent = _RCX_VERSION;
    const auto = _rcxMenuRow(card2, "Look for updates when the game starts", "From github.com/" + _rcxHost.repo, "unavailable" === u.state ? "rcx-gs-dis" : "");
    _switch(auto, "unavailable" !== u.state && _rcxHost.auto(), v => { _rcxHost.auto(v), _rcxMenuSaved(); });
    const upd = _rcxMenuRow(card2, "Updates", _rcxMenuUpdateText(u), "ready" === u.state ? "rcx-gs-good" : "error" === u.state ? "rcx-gs-warn" : ""),
          busy = "checking" === u.state || "unavailable" === u.state,
          btn = _el2("div", "gs-btn gs-btn-ghost" + (busy ? " gs-btn-off" : ""), upd);
    btn.textContent = "Check now";
    btn.addEventListener("click", () => {
        if (btn.classList.contains("gs-btn-off")) return;
        globalThis.tapMain?.(), _rcxHost.check();
    });

    body.classList.remove("gs-anim"), keep || (body.offsetWidth, body.classList.add("gs-anim")), body.scrollTop = top;
}

/* the game's own "saved" note in the footer of the settings screen */
function _rcxMenuSaved() {
    try { _showToast("Saved"); } catch (e) {}
    _rcxChanged();
}

/* Something the page shows has changed: draw it again if it is the page on screen. */
function _rcxChanged() {
    try {
        _rcxMenuOrig && _container15 && _container15.isConnected && _page === _RCX_GS_PAGE &&
            _container15.querySelector("#gs-main-body") && _renderMain({ noAnim: !0 });
    } catch (e) {}
}

function _rcxMenuInstall() {
    if (_rcxMenuOrig) return;
    _rcxMenuOrig = { nav: _renderNav, main: _renderMain };
    _renderNav = _rcxNav, _renderMain = _rcxMain;
}

/* The mod's settings page failed: the game's two functions are back, the mod itself goes on. */
function _rcxMenuBreak(err) {
    if (!_rcxMenuOrig) return;
    console.warn("[DT overhaul] its settings page was taken out after an error", err);
    const o = _rcxMenuOrig;
    _rcxMenuOrig = null, _renderNav = o.nav, _renderMain = o.main;
    _page === _RCX_GS_PAGE && (_page = "general");
}
