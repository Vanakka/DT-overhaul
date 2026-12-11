/* Compact work counters: the round counters of the three work offices drawn smaller, and in the
   programmers' office side by side.

   While a device is being made, the designers', the programmers' and the engineers' office show the
   work that is left as round counters at the upper right: DESIGN; PROGRAMMING and, below it, BUGS;
   CREATING A BATCH. Small orbs rise from the employees and fly into them. With quiet news on, the
   opened news box (34-news-box.js) covers most of the BUGS counter.

   With this switched on every counter is drawn a fifth smaller, and in the programmers' office
   PROGRAMMING and BUGS are drawn side by side, above the news box; the orbs fly to where their
   counter is drawn.

   Only the drawing changes. A counter is six of the game's objects (a blot, a ring, a black circle,
   a coloured disc, a number, a label), which the game's event sheet fades in, resizes and moves
   with tweens. A tween adds its step to whatever value an object has, so a value that was written
   over would be carried along and the game's own place would be lost. Nothing is therefore written
   over for longer than the drawing takes: in the engine's last step before it draws a frame (the
   script event "tick2") the place and size of each object are read and the wanted ones written, and
   as soon as the engine's frame function has returned, which is after the drawing, the game's
   values are put back. The game's own code runs before that step and so always finds its own
   values: its tweens, the unseen spot in a counter's centre where an orb ends, the counting.
   One thing stays changed while an office is on screen: the font size of a counter's two texts,
   which the game never sets there (set every frame, the engine would paint the text anew every
   frame). It is put back when this is switched off and when the office is left.

   An orb is drawn off its own path by a share of the way from the game's counter to the drawn one.
   The share grows from nothing, where the orb is first seen, to all of it where the orb's own
   flight ends: it leaves its employee as ever and arrives where its counter is drawn.

   The objects are found by the ids the game's data gives them. That is data, not script: like the
   other helpers this works only in the game build it was made for (see 30-game.js), and it looks at
   what it finds before it touches anything. */
var _RCX_CT_SCALE = 0.8,
    _RCX_CT_OFFICE = /^(DESIGNER|PROGRAMMER|ENGINEER) OFFICE \d+$/,
    /* The counters of each office. at: the centre the game gives the counter; to: the centre it is
       drawn at; parts: the ids of its objects, in this order: blot, ring, black circle, disc,
       number, label; orbs: the family of the orbs that fly to it; label: how far the label is
       moved before it is made smaller (the game has the label of BUGS 5 lower under its counter
       than the other three; side by side the two labels are on one line). */
    _RCX_CT_PLAN = {
        DESIGNER: [{ at: [1720, 280], to: [1720, 280], parts: [17934, 17936, 17935, 17937, 17938, 17939], orbs: "BubblesDesign" }],
        PROGRAMMER: [{ at: [1700, 240], to: [1666, 225], parts: [17940, 17941, 17944, 17952, 17948, 17949], orbs: "BubblesTechnology" },
                     { at: [1770, 450], to: [1806, 225], parts: [17942, 17943, 17946, 17945, 17951, 17950], orbs: "BubblesBugs", label: -5 }],
        ENGINEER: [{ at: [1720, 280], to: [1720, 280], parts: [17947, 17953, 17955, 17959, 17957, 17958], orbs: "BubblesEngineers" }]
    },
    /* the font sizes the game gives a counter's number and its label */
    _RCX_CT_PT = [36, 24],
    /* what is drawn differently at the moment: object -> its entry (null: nothing), and the screen
       that was looked at last */
    _rcxCtItems = null, _rcxCtFor = "",
    /* the texts made smaller: [object, the game's font size, the smaller one]; the orbs whose counter
       is drawn elsewhere: { type, at, dx, dy }; and one of the objects with its id, to notice a
       screen that was built anew */
    _rcxCtTexts = [], _rcxCtFlights = [], _rcxCtProbe = null,
    /* a count of the frames, whether a put-back is waiting, and how many values were found changed
       by someone else when they were to be put back (none are expected) */
    _rcxCtBeat = 0, _rcxCtQueued = false, _rcxCtOdd = 0;

function _rcxCtNum(v) {
    return "number" == typeof v && Number.isFinite(v);
}

/* A screen has come up, or this was switched on: find the counters' objects, if it is a work office.
   Nothing is touched before everything was found to be what the game build this was made for has. */
function _rcxCtSetup(rt, name) {
    _rcxCtFor = name;
    const m = _RCX_CT_OFFICE.exec(name), plan = m ? _RCX_CT_PLAN[m[1]] : null;
    if (!plan) return;
    const wrong = () => new Error("the game's work counters are not built the way they were");
    if ("function" != typeof rt.getInstanceByUid || "function" != typeof queueMicrotask) throw wrong();
    const f = _RCX_CT_SCALE, items = new Map(), texts = [], flights = [];
    let probe = null;
    for (const c of plan) {
        const parts = c.parts.map((uid, i) => {
            const inst = rt.getInstanceByUid(uid);
            if (!inst || !(_rcxCtNum(inst.x) && _rcxCtNum(inst.y) && _rcxCtNum(inst.width) && _rcxCtNum(inst.height)) || items.has(inst)) throw wrong();
            /* cx, cy: the game's centre (for the label of BUGS: 5 lower); tx, ty: the drawn one. The
               rest is filled in frame by frame: the game's values (x, y, w, h), the drawn ones (mx,
               my, mw, mh), and whether the drawn ones are on the object right now. */
            items.set(inst, { fl: null, cx: c.at[0], cy: c.at[1] - (5 === i && c.label || 0), tx: c.to[0], ty: c.to[1],
                              x: 0, y: 0, w: 0, h: 0, mx: 0, my: 0, mw: 0, mh: 0, on: !1 });
            return inst;
        });
        /* the ring sits on the counter's centre; number and label have the game's font sizes */
        if (Math.abs(parts[1].x - c.at[0]) > 0.5 || Math.abs(parts[1].y - c.at[1]) > 0.5) throw wrong();
        for (let i = 0; i < 2; i++) {
            if (parts[4 + i].sizePt !== _RCX_CT_PT[i]) throw wrong();
            texts.push([parts[4 + i], _RCX_CT_PT[i], _RCX_CT_PT[i] * f]);
        }
        probe = probe || [c.parts[1], parts[1]];
        if (c.to[0] !== c.at[0] || c.to[1] !== c.at[1]) {
            const type = rt.objects[c.orbs];
            if (!type || "function" != typeof type.getAllInstances) throw wrong();
            flights.push({ type: type, at: c.at, dx: c.to[0] - c.at[0], dy: c.to[1] - c.at[1] });
        }
    }
    _rcxCtItems = items, _rcxCtTexts = texts, _rcxCtFlights = flights, _rcxCtProbe = probe;
    for (const t of texts) t[0].sizePt = t[2];
}

/* The last step before the engine draws: every object gets the place and size it is drawn with. */
function _rcxCtDraw() {
    const items = _rcxCtItems, f = _RCX_CT_SCALE, beat = ++_rcxCtBeat;
    /* should the engine ever run two frames without a break between them: the game's values first */
    _rcxCtQueued && _rcxCtBack();
    /* the orbs in the air; one that is new starts where it is */
    for (const fl of _rcxCtFlights)
        for (const inst of fl.type.getAllInstances()) {
            let it = items.get(inst);
            if (!it) {
                const x = inst.x, y = inst.y;
                if (!_rcxCtNum(x) || !_rcxCtNum(y)) continue;
                /* far: how far from its counter the orb was when first seen */
                items.set(inst, it = { fl: fl, far: Math.hypot(x - fl.at[0], y - fl.at[1]) || 1, beat: 0, x: 0, y: 0, mx: 0, my: 0, on: !1 });
            }
            it.beat = beat;
        }
    for (const [inst, it] of items) {
        const fl = it.fl;
        /* an orb that has arrived is gone */
        if (fl && it.beat !== beat) { items.delete(inst); continue; }
        const x = inst.x, y = inst.y;
        if (!_rcxCtNum(x) || !_rcxCtNum(y)) continue;
        if (fl) {
            /* how much of its way to the counter the orb has behind it, eased at both ends */
            let s = 1 - Math.hypot(x - fl.at[0], y - fl.at[1]) / it.far;
            s = s < 0 ? 0 : s > 1 ? 1 : s, s = s * s * (3 - 2 * s);
            it.x = x, it.y = y, it.mx = x + fl.dx * s, it.my = y + fl.dy * s;
            inst.x = it.mx, inst.y = it.my;
        } else {
            const w = inst.width, h = inst.height;
            if (!_rcxCtNum(w) || !_rcxCtNum(h)) continue;
            it.x = x, it.y = y, it.w = w, it.h = h;
            it.mx = it.tx + (x - it.cx) * f, it.my = it.ty + (y - it.cy) * f, it.mw = w * f, it.mh = h * f;
            inst.x = it.mx, inst.y = it.my, inst.width = it.mw, inst.height = it.mh;
        }
        it.on = !0;
    }
    _rcxCtQueued || (_rcxCtQueued = !0, queueMicrotask(_rcxCtAfter));
}

/* The frame is drawn: the game's values are back before any of the game's code runs again. */
function _rcxCtAfter() {
    _rcxCtQueued = !1, _rcxCtBack();
}

/* A value that is no longer the one written here was set by someone else in between, and is theirs. */
function _rcxCtBack() {
    const items = _rcxCtItems;
    if (!items) return;
    for (const [inst, it] of items) {
        if (!it.on) continue;
        it.on = !1;
        try {
            inst.x === it.mx ? inst.x = it.x : _rcxCtOdd++;
            inst.y === it.my ? inst.y = it.y : _rcxCtOdd++;
            if (it.fl) continue;
            inst.width === it.mw ? inst.width = it.w : _rcxCtOdd++;
            inst.height === it.mh ? inst.height = it.h : _rcxCtOdd++;
        } catch (err) {}
    }
}

/* Everything is the game's again: the values of this frame and the texts' font sizes. Also called by
   the engine when a screen ends. */
function _rcxCtDrop() {
    if (_rcxCtItems) {
        _rcxCtBack();
        for (const t of _rcxCtTexts) try { t[0].sizePt === t[2] && (t[0].sizePt = t[1]); } catch (err) {}
    }
    _rcxCtItems = null, _rcxCtFor = "", _rcxCtTexts = [], _rcxCtFlights = [], _rcxCtProbe = null;
}

/* Every frame of the game, after the game's own work on it. While this is off it is one comparison;
   on a screen that is not a work office it is two. */
function _rcxCtTick() {
    if (!_rcxCompact || _rcxPlayBroken.compact) return void (_rcxCtItems && _rcxCtDrop());
    try {
        const rt = _rcxPlayWired, name = String(rt.layout && rt.layout.name);
        /* another screen than the one looked at last, or the same one built anew */
        (name !== _rcxCtFor || _rcxCtProbe && rt.getInstanceByUid(_rcxCtProbe[0]) !== _rcxCtProbe[1]) && (_rcxCtDrop(), _rcxCtSetup(rt, name));
        _rcxCtItems && _rcxCtDraw();
    } catch (err) { _rcxCtBreak(err); }
}

/* It failed: the counters are the game's again, and it stays off until it is switched on again or
   the game is started again. */
function _rcxCtBreak(err) {
    try { _rcxCtDrop(); } catch (e) {}
    _rcxPlayBreak("compact", err);
}
