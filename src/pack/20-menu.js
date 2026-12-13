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
    _RCX_GS_ICON = "M3 6h10v2H3V6zm14 0h4v2h-4V6zm-2-2h2v6h-2V4zM3 16h4v2H3v-2zm8 0h10v2H11v-2zm-2-2h2v6H9v-6z",
    /* the maker's places on the web, beside that title: what stands on the button, the address, the
       name of the window it opens in (the game gives its own links one too), the symbol in front */
    _RCX_GS_LINKS = [
        { name: "Discord", url: "https://discord.gg/UDVUxrD4cJ", tag: "DToverhaulDiscord",
          icon: "M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028 14.09 14.09 0 0 0 1.226-1.994.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" },
        /* not "X" alone: at the top right corner of a page that would read as "close" */
        { name: "@Vanakka", url: "https://x.com/Vanakka", tag: "DToverhaulX",
          icon: "M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932zM17.61 20.644h2.039L6.486 3.24H4.298z" }
    ];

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
#gs-root .rcx-gs-link { gap: calc(var(--gs, 1) * 9px); }
#gs-root .rcx-gs-link svg { display: block; width: calc(var(--gs, 1) * 20px); height: calc(var(--gs, 1) * 20px); fill: currentColor; }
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

/* The maker's links, at the right of the page's title: there the game's own pages have their button
   "Defaults", and it stays in sight when the page is scrolled. A click opens the address in the
   player's browser the same way the links in the game's main menu do: the page asks for a new window,
   and the game's program hands the address of any new window on to Windows. */
function _rcxMenuLinks(row) {
    const box = _el2("div", "gs-tools-acts", row);
    for (const l of _RCX_GS_LINKS) {
        const btn = _el2("div", "gs-btn gs-btn-ghost rcx-gs-link", box);
        btn.title = l.url;
        btn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + l.icon + '"/></svg>';
        _el2("span", "", btn).textContent = l.name;
        btn.addEventListener("click", () => { globalThis.tapMain?.(), window.open(l.url, l.tag); });
    }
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

/* Behind where the version that runs comes from: is there a newer one? */
function _rcxMenuUpdateText(u) {
    switch (u.state) {
        case "checking": return "Checking for updates...";
        case "current": return "This is the newest version";
        case "ready": return "Version " + u.version + " is downloaded. It is used the next time the game is started.";
        case "error": return "Could not check for updates: " + (u.message || "no answer");
        case "unavailable": return "Updates are not possible here: " + (u.message || "the game's browser lacks what is needed");
        default: return "Not checked for updates yet";
    }
}

function _rcxMenuPage(e) {
    const head = _container15.querySelector("#gs-main-head"), body = _container15.querySelector("#gs-main-body");
    if (!head || !body) return;
    _rcxMenuCSS();
    const keep = !(!e || !e.noAnim), top = keep ? body.scrollTop : 0, st = _rcxState(),
          run = _rcxHost.running() || {}, u = _rcxHost.update();
    head.innerHTML = "", body.innerHTML = "", body.scrollTop = top;
    const row = _el2("div", "gs-h-row", head), titles = _el2("div", "gs-h-titles", row);
    _el2("div", "gs-h1", titles).textContent = _RCX_GS_NAME;
    _el2("div", "gs-h-sub", titles).textContent = _RCX_GS_ABOUT;
    _rcxMenuLinks(row);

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
                    : pl.money ? "Expenses and income were taken out of the news box after an error (" + pl.money + "). Switch off and on again to retry."
                    : "News no longer stops the game with a window: it goes into a box at the bottom right of the office, with tabs for news, expenses and income. Reviews, awards, hints and anything with a choice still open their window.",
                    v => { _rcxSetQuiet(v), _rcxMenuSaved(); }, pl.box || pl.money ? "rcx-gs-warn" : "");
    _rcxMenuPlayRow(card3, pl, "compact", "Compact work counters",
                    "The round counters at the top right of the designers', programmers' and engineers' offices are drawn a fifth smaller, and BUGS sits beside PROGRAMMING instead of below it, clear of the news box.",
                    v => { _rcxSetCompact(v), _rcxMenuSaved(); });
    _rcxMenuPlayRow(card3, pl, "model", "Start from a past model",
                    "Adds a button where a new smartphone gets its name: it copies the parts, features, package and design of one of your past smartphones. A part no longer on offer is replaced by the nearest one, and you are told.",
                    v => { _rcxSetModel(v), _rcxMenuSaved(); });
    _rcxMenuPlayRow(card3, pl, "keep", "Keep the autosave setting",
                    "The game forgets what you choose under Autosave and saves every 90 days again. On: your choice stays, and so do the start years you have unlocked.",
                    v => { _rcxSetKeep(v), _rcxMenuSaved(); });

    /* Where it comes from, and newer versions: in two rows. With a third one the page would no longer
       fit on a screen of the usual shape. */
    const card2 = _card(body), busy = "checking" === u.state || "unavailable" === u.state;
    card2.classList.add("rcx-gs-next");
    const ver = _rcxMenuRow(card2, "Version", ("update" === run.source ? "Downloaded update" : "The version you installed") + " \u00b7 " + _rcxMenuUpdateText(u),
                            "ready" === u.state ? "rcx-gs-good" : "error" === u.state ? "rcx-gs-warn" : "");
    _el2("div", "rcx-gs-val", ver).textContent = _RCX_VERSION;
    const btn = _el2("div", "gs-btn gs-btn-ghost" + (busy ? " gs-btn-off" : ""), ver);
    btn.textContent = "Check now";
    btn.addEventListener("click", () => {
        if (btn.classList.contains("gs-btn-off")) return;
        globalThis.tapMain?.(), _rcxHost.check();
    });
    const auto = _rcxMenuRow(card2, "Look for updates when the game starts", "From github.com/" + _rcxHost.repo, "unavailable" === u.state ? "rcx-gs-dis" : "");
    _switch(auto, "unavailable" !== u.state && _rcxHost.auto(), v => { _rcxHost.auto(v), _rcxMenuSaved(); });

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
