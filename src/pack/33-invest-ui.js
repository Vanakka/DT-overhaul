/* The switch for auto-renew, where the investing is: in the research lab.

   The lab is drawn by the game engine on its canvas, not as a web page. So the switch is a small
   element of its own laid over the canvas, the way the game does it for some of its own controls.
   It shows in two places: above the bar of research points in the lab (always reachable, also
   while an investment is running and the game does not open its investing window), and inside the
   "Investing in research" window. Every frame the mod looks whether one of the two is on screen,
   and where and how large the game has drawn it; the element follows. */
var _RCX_AR_LAYOUT = "RESEARCH MENU", _RCX_AR_LAYER = "UI (Top)",
    /* in the lab's own coordinates (the game lays its screens out on 1920 x 1080): the right end
       and middle of the switch in the lab view, and its middle in the investing window, between
       the amount buttons and the button that invests. In the lab it sits in the band between the
       game's notes (their lowest edge is at 900) and the line of research points (from 960). */
    _RCX_AR_LAB = [1880, 930], _RCX_AR_WIN = [1190, 664],
    _rcxArEl = null, _rcxArMode = "", _rcxArPlace = "", _rcxArIn = false, _rcxArOn = null;

function _rcxArCSS() {
    if (document.getElementById("rcx-ar-css")) return;
    const s = document.createElement("style");
    s.id = "rcx-ar-css";
    s.textContent = `
#rcx-ar { position: fixed; left: 0; top: 0; width: 0; height: 0; z-index: 30; transform-origin: 0 0; display: none;
    font-family: "SofiaSansExtraCondensed-Bold", "Oswald", sans-serif; color: #fff;
    user-select: none; -webkit-user-select: none; }
#rcx-ar .rcx-ar-box { position: absolute; left: 0; top: 0; display: flex; flex-direction: column; align-items: center; gap: 6px;
    white-space: nowrap; cursor: pointer; opacity: 0; transition: opacity 0.25s ease; }
#rcx-ar.rcx-ar-in .rcx-ar-box { opacity: 1; }
#rcx-ar.rcx-ar-lab .rcx-ar-box { transform: translate(-100%, -50%); }
#rcx-ar.rcx-ar-win .rcx-ar-box { transform: translate(-50%, -50%); }
#rcx-ar .rcx-ar-row { display: flex; align-items: center; gap: 14px; }
#rcx-ar.rcx-ar-lab .rcx-ar-row { padding: 5px 6px 5px 18px; border-radius: 20px; background: rgba(6, 14, 12, 0.35); }
#rcx-ar .rcx-ar-name { font-size: 26px; line-height: 30px; letter-spacing: 0.5px; text-transform: uppercase; opacity: 0.9;
    text-shadow: 0 1px 2px rgba(0, 0, 0, 0.45); }
#rcx-ar .rcx-ar-sw { position: relative; flex: 0 0 auto; box-sizing: border-box; width: 56px; height: 30px; border-radius: 15px;
    background: rgba(255, 255, 255, 0.14); border: 1px solid rgba(255, 255, 255, 0.3);
    transition: background 0.2s ease, border-color 0.2s ease; }
#rcx-ar .rcx-ar-sw::after { content: ""; position: absolute; top: 3px; left: 3px; width: 22px; height: 22px; border-radius: 50%;
    background: #fff; box-shadow: 0 2px 5px rgba(0, 0, 0, 0.4);
    transition: transform 0.22s cubic-bezier(0.34, 1.56, 0.64, 1), background 0.2s ease; }
#rcx-ar .rcx-ar-box:hover .rcx-ar-sw { border-color: rgba(255, 255, 255, 0.7); }
#rcx-ar.rcx-ar-on .rcx-ar-sw { background: rgb(255, 214, 0); border-color: rgb(255, 214, 0); }
#rcx-ar.rcx-ar-on .rcx-ar-sw::after { transform: translateX(26px); background: rgb(38, 26, 0); }
#rcx-ar .rcx-ar-hint { display: none; font-family: "SofiaSansExtraCondensed-Light", "Oswald", sans-serif;
    font-size: 21px; line-height: 24px; opacity: 0.75; }
#rcx-ar.rcx-ar-win .rcx-ar-hint { display: block; }
`;
    document.head.appendChild(s);
}

function _rcxArBuild() {
    _rcxArCSS();
    const el = document.createElement("div"), box = document.createElement("div"), row = document.createElement("div"),
          name = document.createElement("span"), sw = document.createElement("span"), hint = document.createElement("div");
    el.id = "rcx-ar", box.className = "rcx-ar-box", row.className = "rcx-ar-row", name.className = "rcx-ar-name",
    sw.className = "rcx-ar-sw", hint.className = "rcx-ar-hint";
    hint.textContent = "The same amount is invested again every 30 days";
    row.appendChild(name), row.appendChild(sw), box.appendChild(row), box.appendChild(hint), el.appendChild(box);
    /* a click here is this element's alone: the game must not take it for a click on its canvas */
    for (const type of ["pointerdown", "pointerup", "mousedown", "mouseup", "dblclick", "touchstart", "touchend"])
        box.addEventListener(type, e => e.stopPropagation());
    box.addEventListener("click", _rcxArClick);
    document.body.appendChild(el);
    return el;
}

function _rcxArClick(e) {
    e.stopPropagation();
    try { globalThis.tapMain?.(); } catch (err) {}
    _rcxSetAuto(!(_rcxAuto && !_rcxPlayBroken.auto));
    _rcxArSync();
    try { _rcxChanged(); } catch (err) {}
}

/* the switch shows what the helper is doing: on only if it is switched on and working */
function _rcxArSync() {
    const on = _rcxAuto && !_rcxPlayBroken.auto;
    _rcxArEl && on !== _rcxArOn && (_rcxArOn = on, _rcxArEl.classList.toggle("rcx-ar-on", on));
}

/* The layer of the lab the switch is placed by, if the lab is the screen that is showing. */
function _rcxArLayer(rt) {
    try {
        const layout = rt.layout;
        return layout && layout.name === _RCX_AR_LAYOUT ? layout.getLayer(_RCX_AR_LAYER) : null;
    } catch (e) { return null; }
}

/* Every frame of the game. Outside the research lab this is one comparison of two words. */
function _rcxArTick() {
    try {
        const rt = _rcxPlayWired, g = rt.globalVars, cls = g.class,
              mode = "RESEARCH INVEST" === cls ? "win" : "RESEARCH MENU" === cls && "ON" !== g.EditorNotification ? "lab" : "",
              layer = mode ? _rcxArLayer(rt) : null;
        if (!layer) return void (_rcxArMode && _rcxArHide());
        const at = "win" === mode ? _RCX_AR_WIN : _RCX_AR_LAB,
              p = layer.layerToCssPx(at[0], at[1]), p2 = layer.layerToCssPx(at[0] + 100, at[1]), k = (p2[0] - p[0]) / 100;
        if (!(k > 0) || !Number.isFinite(p[0]) || !Number.isFinite(p[1])) return void (_rcxArMode && _rcxArHide());
        const el = _rcxArEl || (_rcxArEl = _rcxArBuild()),
              place = p[0].toFixed(1) + "px," + p[1].toFixed(1) + "px) scale(" + k.toFixed(4);
        place !== _rcxArPlace && (_rcxArPlace = place, el.style.transform = "translate(" + place + ")");
        if (mode !== _rcxArMode) {
            /* it comes in softly, as the game's own window does */
            _rcxArMode = mode, _rcxArIn = !1, _rcxArOn = null;
            el.className = "rcx-ar-" + mode, el.style.display = "block";
            el.querySelector(".rcx-ar-name").textContent = "win" === mode ? "Auto-renew" : "Auto-renew investing";
        } else _rcxArIn || (_rcxArIn = !0, el.classList.add("rcx-ar-in"));
        _rcxArSync();
    } catch (err) { _rcxArHide(); }
}

function _rcxArHide() {
    _rcxArMode = "", _rcxArPlace = "", _rcxArIn = !1, _rcxArOn = null;
    _rcxArEl && (_rcxArEl.style.display = "none", _rcxArEl.className = "");
}
