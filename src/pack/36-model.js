/* Start from a past model: a new smartphone begins with everything one of the past ones had.

   On the screen where a new smartphone gets its name the game offers to copy the design of a past
   model: its shape, its colours, its logo. The parts begin at the bottom every time. With this
   switched on there is a second button below the game's own one. It takes over the parts, the
   features, the package and the design; the name and the price stay the player's to choose.

   What a phone was made of is kept by the game in the array of the company's smartphones: one value
   per part, and for most parts that is the number the part has in the game's full list. The editor
   does not work with these numbers. It works with positions in lists of what is on offer today (the
   steps of research long passed are left out), and whenever one of its pages is opened it works the
   numbers out again from the positions. So each part of the past phone is looked for in today's
   lists, and its position there is what the editor gets.

   The lists are made by the game: its own function that puts the editor back to the lowest parts is
   called (resetSmartphoneEditor), and the wanted positions are put in right after its first step,
   the one that writes the defaults. Everything after that step follows from the positions, by the
   game's own code: the lists, the numbers, the texts, the licence of the operating system. It takes
   three rounds: the first gives the lists, the second the chips of the chosen makers and the
   versions of the chosen system, the third the state the player goes on with.

   A part that is no longer on offer is replaced by the nearest one that is, and the player is told
   which. At the end every value is compared with what it should be. If one is not, or if anything
   goes wrong on the way, the editor gets back what it had before, and this switches itself off.

   Functions and lists of the game that these sources use, or whose results they rely on:
   also-needs: resetSmartphoneEditor WINDOWED CPU_VENDORS2 GPU_VENDORS2 DAC_VENDORS2 _rebuildWindowed
   _rebuildVendorSeries _rebuildOperationSystem _applyTexts _resetDesignPositions applyFreeOsLicenses
   buildMyCpuListSmartphone buildMyCpuList applyMyCpuSpecsSmartphone applyMyCpuSpecs
   _renderName _lookSourceAt _designCells _applyLookDesign _recalcPrice */
var /* the game's own function that draws its "copy the design" row, while the mod's stands in its place */
    _rcxMdOrig = null,
    /* the last copy: { name, y: which version of the line-up it was (0 to 2), box: the naming screen it
       was made on, undo: what to go back to (null once the player has been in the editor): { kept: all
       there was before, names: the values to put back, last: what stood here then } } */
    _rcxMdLast = null,
    /* the array of the company's smartphones and how many values it keeps for one */
    _RCX_MD_PHONES = "ArraySmartphones", _RCX_MD_DEPTH = 118,
    /* values kept with a phone that are not copied, or (the two texts) follow from what is */
    _RCX_MD_SKIP = ["DeviceCostPrice", "DevicePrice", "DeviceName", "CPU_USAGE", "OperationSystem_Text", "OperationSystemVersion_Text"],
    /* settings of the cameras that the game keeps with the design but leaves out when it copies one:
       how many cameras, their arrangement and place; the front camera's kind, place and portrait mode */
    _RCX_MD_CAMERA = [46, 47, 48, 65, 66, 67],
    /* styles, sizes and counts that begin at one: a 0 there is none (a phone from before the game had
       that setting) */
    _RCX_MD_FROM_ONE = ["StylusStyle", "DynamicsCount", "PackageTextFont", "PackageLogoStyle", "PackageMaterial", "PackageChargerLevel", "PackageWarrantyLevel"],
    /* The chips: first a maker is chosen, then one of its chips of the last two years. sel: the
       position in the editor; id: the number; temp: the list on offer; makers: the game's tables of
       each maker's chips; year: the column of the chip's year; its own list: col, the column of the
       number; specs: the columns that say how strong a chip is (the larger the list, the better the
       nearest one is found); used: whether the phone has such a chip of its own. */
    _RCX_MD_CHIPS = [
        { label: "CPU", sel: "Processor", id: "ProcessorID", temp: "ArrayProcessors_Temp", makers: () => CPU_VENDORS2, year: 11,
          chip: "ProcessorSeries", num: "ProcessorSeriesID", list: "ArrayProcessorsSeries_Temp", col: 12, specs: [2, 3, 4, 5, 18],
          text: r => ("" === String(r[0]) ? "" : r[0] + " ") + r[1], used: () => !0 },
        { label: "GPU", sel: "GraphicProcessor", id: "GraphicProcessorID", temp: "ArrayGPU_Temp", makers: () => GPU_VENDORS2, year: 2,
          chip: "GraphicProcessorSeries", num: "GraphicProcessorSeriesID", list: "ArrayGPUSeries_Temp", col: 3, specs: [1, 4, 5, 6],
          text: r => String(r[0]), used: want => 1 === want.GraphicProcessorType },
        { label: "Speakers chip", sel: "Dynamics", id: "DynamicsID", temp: "ArrayDynamics_Temp", makers: () => DAC_VENDORS2, year: 5,
          chip: "DynamicsSeries", num: "DynamicsSeriesID", list: "ArrayDynamicsSeries_Temp", col: 6, specs: [1, 2, 3, 4],
          text: r => String(r[0]), used: () => !0 }
    ],
    /* How a replaced part is written for the player. The variable of its number -> what it is called
       (the words that stand over it on the game's own pages of the editor, so that it can be found
       there), what stands before its value, what behind it (several units: one for each step of a
       thousand); and if it only counts when another value of the phone is set a certain way: that
       value's name and setting. */
    _RCX_MD_NAMES = {
        ScreenResolutionID: ["Display resolution"],
        ScreenTechnologyID: ["Display technology"],
        ScreenRefreshRateID: ["Display refresh rate", "", " Hz"],
        ScreenProtectionID: ["Screen protection"],
        ScreenBrightnessID: ["Display brightness", "", " nit"],
        ScreenHDR_ID: ["HDR display"],
        ScreenDensityID: ["Pixel density", "", " ppi"],
        CameraPhotoResolutionID: ["Photo resolution"],
        CameraZoomID: ["Camera zoom", "", "X"],
        CameraVideoResolutionID: ["Video resolution"],
        CameraVideoFPS_ID: ["Video FPS"],
        CameraSlowMotion_FPS_ID: ["Slow motion FPS", "", "", "CameraSlowMotion", "ON"],
        CameraSlowMotion_ResolutionID: ["Slow motion resolution", "", "p", "CameraSlowMotion", "ON"],
        FrontalCameraResolutionID: ["Frontal camera", "", "p"],
        ProcessorRefreshRateID: ["CPU frequency", "", " MHz", "ProcessorType", 1],
        ProcessorCoresID: ["CPU cores", "", "", "ProcessorType", 1],
        ProcessorTechprocessID: ["CPU techprocess", "", " nm", "ProcessorType", 1],
        ProcessorCasheMemoryID: ["CPU cache memory", "", ["KB", "MB", "GB", "TB"], "ProcessorType", 1],
        GraphicProcessorRefreshRateID: ["GPU base clock", "", " MHz", "GraphicProcessorType", 1],
        GraphicProcessor_ProcessingPowerID: ["GPU processing power", "", ["GFLOPS", "TFLOPS", "PFLOPS", "EFLOPS"], "GraphicProcessorType", 1],
        GraphicProcessor_TextureFillRateID: ["GPU texture fillrate", "", ["MTexel/s", "GTexel/s", "TTexel/s", "PTexel/s"], "GraphicProcessorType", 1],
        GraphicProcessor_PixelFillrateID: ["GPU pixel fillrate", "", ["MPixel/s", "GPixel/s", "TPixel/s", "PPixel/s"], "GraphicProcessorType", 1],
        RAM_ID: ["RAM"],
        RAMTypeID: ["RAM type"],
        ROM_ID: ["ROM"],
        ROM_TypeID: ["ROM type"],
        MicroSD_SizeMaxID: ["Micro SD max", "", "", "MicroSD", "ON"],
        BatteryID: ["Battery", "", " mAh"],
        NetworkID: ["Network"],
        BluetoothID: ["Bluetooth"],
        WaterproofLevelID: ["Protection rating (IP)", "", "", "Waterproof", "ON"],
        SoundTechnologyID: ["Audio technology"]
    },
    /* the numbers the game takes from the player's own chip, if the phone has one: those of its
       processor and its graphics, clock, cores and all */
    _RCX_MD_OWN_CHIP = /^(Graphic)?Processor/;

/* The mod's function stands in for the game's only while this is switched on and able to work. */
function _rcxMdSync() {
    const want = _rcxPlayAble() && _rcxModel && !_rcxPlayBroken.model;
    want ? _rcxMdOrig || (_rcxMdOrig = _renderLookRow, _renderLookRow = _rcxMdRow)
         : _rcxMdOrig && (_renderLookRow = _rcxMdOrig, _rcxMdOrig = null, _rcxMdLast = null);
}

/* ---- the lists of the editor ---- */

/* Every part that is chosen from a list: the position in the editor, the number, the list on offer,
   the column of the number in it, the full list, and the line of research that says how far down the
   full list the company has got. */
function _rcxMdPicks() {
    const out = [];
    for (const w of WINDOWED) {
        const add = (sel, id, col) => out.push({ sel: sel, id: id, temp: w.temp, col: col, full: w.src, level: w.research, at: 0, got: 0 });
        if (w.idVar) { add(w.selVar, w.idVar, w.idCol); continue; }
        /* the two lists that all six cameras share */
        const cam = { ArrayCameraMPX_Temp: "CameraMPX", ArrayCameraDiafragm_Temp: "CameraDiafragm" }[w.temp];
        if (!cam) throw new Error("the game has a list of parts that is not known: " + w.temp);
        for (let k = 1; k <= 6; k++) add(cam + "_" + k, (cam + "_0_ID").replace("0", k), 1);
    }
    return out;
}

/* One of the game's arrays as rows of values. */
function _rcxMdRows(rt, name) {
    const a = _rcxArr(rt, name), out = [];
    for (let x = 0; x < a.width; x++) {
        const r = [];
        for (let y = 0; y < a.height; y++) r.push(a.getAt(x, y, 0));
        out.push(r);
    }
    return out;
}

/* Where a number stands in a list, counted from 1 like in the editor. If it is not there: the nearest
   one the company has researched (the full lists run from the weakest part to the best). */
function _rcxMdPlace(rows, col, num, researched) {
    let at = 1, gap = Infinity;
    rows.forEach((r, i) => {
        const n = Number(r[col]), d = Math.abs(n - num);
        d < gap && (0 === d || 0 === i || n < researched) && (at = i + 1, gap = d);
    });
    return at;
}

/* The chips of one maker, as rows: all of them, and those that are on offer this year. */
function _rcxMdMaker(rt, kind, maker) {
    const name = kind.makers()[maker], rows = name ? _rcxMdRows(rt, name) : [], year = Number(rt.globalVars.Year);
    return { rows: rows, offers: rows.filter(r => Number(r[kind.year]) >= year - 2 && Number(r[kind.year]) <= year) };
}

/* The chip in a list that is the closest to the old one: where it stands, counted from 1, and how far
   it is. The lists go by year, and one year has the cheapest chips and the best ones, so the distance
   is taken from what the chips can do: how many times more or less, over all of it. Without an old
   one the first will do. */
function _rcxMdNearChip(kind, rows, old) {
    let at = 1, gap = Infinity;
    rows.forEach((r, i) => {
        const d = !old ? 0 : kind.specs.reduce((sum, c) => {
            const a = Number(old[c]), b = Number(r[c]);
            return sum + (a > 0 && b > 0 ? Math.abs(Math.log(b / a)) : 0);
        }, 0);
        d < gap && (at = i + 1, gap = d);
    });
    return { at: at, gap: gap };
}

/* ---- the copy ---- */

/* The game puts its editor back to the lowest parts, with our values in place of its defaults. */
function _rcxMdReset(rt, put) {
    const own = _applyScalars, g = rt.globalVars;
    let res;
    _applyScalars = function () {
        const r = own.apply(this, arguments);
        for (const n of Object.keys(put)) g[n] = put[n];
        return r;
    };
    try { res = resetSmartphoneEditor(rt); } finally { _applyScalars = own; }
    if (!res || !res.ok || res.missingArrays && res.missingArrays.length) throw new Error("the game could not put its editor back");
}

/* The player's own chip in the phone: where its series and the chip itself stand in the player's own
   lists (null: it is not there any more). */
function _rcxMdOwnChip(rt, want) {
    const series = _rcxMdRows(rt, "ArrayMyCPU_SmartphonesSeries").findIndex(r => Number(r[0]) === want.ProcessorID),
          chips = _rcxMdRows(rt, "ArrayMyCPU_Smartphones").filter(r => Number(r[1]) === want.ProcessorID),
          chip = chips.findIndex(r => Number(r[0]) === want.ProcessorSeriesID);
    return series < 0 || chip < 0 ? null : [series + 1, chip + 1];
}

/* Did the phone run the company's own operating system? The game keeps only the system's name and
   version with the phone, and the number of whatever bought system was chosen last. So the name
   decides: is it one of the company's own (the game keeps the last few), or that of the maker of the
   bought one, as it was at first or as it is today (the player can rename companies)? If it is both
   or neither, the version decides. */
function _rcxMdOwnSystem(rt, want, maker) {
    const name = String(want.OperationSystem_Text), names = _rcxArr(rt, "ArrayCompanyNames");
    if (!(Number(_rcxArr(rt, "ArrayMyOS_Smartphones").getAt(0, 0, 0)) > 0)) return !1;
    const mine = _rcxMdRows(rt, "ArrayMyOS_SmartphonesEarnings").some(r => String(r[0]) === name),
          bought = [0, 1].some(col => String(names.getAt(maker, col, 0)) === name);
    if (mine !== bought) return mine;
    return String(_rcxArr(rt, "ArrayOperationSystem_Smartphone").getAt(want.OperationSystemID, 1, 0)) !== String(want.OperationSystemVersion_Text);
}

/* The parts, the features and the package of a past phone become the editor's. Returns what had to
   be replaced, as [what it is, what it was, what it is now]. */
function _rcxMdParts(rt, cand) {
    const g = rt.globalVars, phones = _rcxArr(rt, _RCX_MD_PHONES), kept = _RESTORE_MAP.SMARTPHONE.gv,
          want = {}, put = {}, swaps = [], cells = cand.src.cells, picks = _rcxMdPicks(),
          chips = _RCX_MD_CHIPS.map(kind => ({ kind: kind, at: 1, old: null })), other = new Set(_RCX_MD_SKIP);
    for (const z of Object.keys(kept)) want[kept[z]] = phones.getAt(cand.x, cand.y, Number(z));

    /* what is a value of its own (a switch, a style, a colour, a count) is put in as it is; a value of
       another kind than the editor's is none */
    for (const p of picks) other.add(p.id);
    for (const c of chips) other.add(c.kind.id).add(c.kind.num);
    other.add("OperationSystemID");
    for (const n of Object.keys(want)) {
        if (other.has(n)) continue;
        if (!(n in g)) throw new Error("the game has no value called " + n);
        const v = want[n];
        ("number" == typeof g[n] ? "number" == typeof v && Number.isFinite(v) && (v >= 1 || !_RCX_MD_FROM_ONE.includes(n))
                                 : "ON" === v || "OFF" === v) && (put[n] = v);
    }
    /* No logo on its package: the one kept all the same is a leftover, mostly the company's logo of that
       time. The editor has today's ready for when the player puts one on. */
    "ON" === want.PackageLogo || delete put.PackageLogoStyle;

    /* The player's own chip: it decides about processor and graphics alike. If it is gone, bought ones
       take its place. */
    const mine = 2 === want.ProcessorType, own = mine ? _rcxMdOwnChip(rt, want) : null,
          bought = chips.filter(c => !(own && _RCX_MD_OWN_CHIP.test(c.kind.sel)));
    put.UseMyProcessor = own ? "ON" : "OFF";
    mine && (own ? put.GraphicProcessorType = 0 : put.ProcessorType = 0);

    /* The headphones in the package are kept without their position: for bought ones it is the number
       plus one (number 0 is also what "none" looks like), for own ones it is not known which they
       were, and the newest are taken. */
    const company = _rcxArr(rt, "ArrayHeadphones");
    if ("ON" === want.UseMyHeadphones) company.width > 0 ? put.PackageHeadphones = 0 : put.UseMyHeadphones = "OFF";
    else if (want.PackageHeadphonesID > 0) put.PackageHeadphones = want.PackageHeadphonesID + 1;

    /* round one: today's lists */
    _rcxMdReset(rt, put);
    const research = _rcxArr(rt, "ArrayMyResearch");
    for (const p of picks) {
        const rows = _rcxMdRows(rt, p.temp);
        /* an empty list: slow motion in the first years, which the phone did not have either, or the
           protection ratings before day 200, when the editor's default is the only one there is */
        if (!rows.length) continue;
        /* a number the full list does not have is none, and the first part on offer is as good as any.
           (The cameras nobody opened get the numbers of their apertures from the list of megapixels,
           see round three; from about 2061 on these lead past the end of the list of apertures.) */
        p.none = !(want[p.id] < _rcxArr(rt, p.full).width);
        p.at = put[p.sel] = p.none ? 1 : _rcxMdPlace(rows, p.col, want[p.id], Number(research.getAt(p.level, 0, 0)));
        p.got = Number(rows[p.at - 1][p.col]);
    }
    for (const c of bought) {
        const makers = _rcxMdRows(rt, c.kind.temp).map(r => Number(r[0])), id = want[c.kind.id], gone = mine && "Processor" === c.kind.sel,
              was = _rcxMdMaker(rt, c.kind, id);
        c.old = gone ? null : was.rows[want[c.kind.num]] || null;
        c.same = !gone && makers.includes(id) && was.offers.length > 0;
        if (c.same) c.maker = id;
        else {
            /* a maker that is gone, or has no chip on offer: the one that has the closest chip */
            let gap = Infinity;
            for (const m of makers) {
                const near = _rcxMdNearChip(c.kind, _rcxMdMaker(rt, c.kind, m).offers, c.old);
                near.gap < gap && (c.maker = m, gap = near.gap);
            }
        }
        if (void 0 === c.maker) throw new Error("no maker offers a chip: " + c.kind.sel);
        put[c.kind.sel] = makers.indexOf(c.maker) + 1;
    }
    const systems = _rcxArr(rt, "ArrayOperationSystem_Smartphone"), day = Number(g.DayTotal),
          maker = Number(systems.getAt(want.OperationSystemID, 0, 0)), ownSystem = _rcxMdOwnSystem(rt, want, maker);
    if (ownSystem) put.OperationSystem = 0;
    else {
        const makers = _rcxMdRows(rt, "ArrayOperationSystem_Temp").map(r => Number(r[0])),
              licences = _rcxMdRows(rt, "ArrayOperationSystem_License");
        if (!makers.length) throw new Error("no operating system is on offer");
        /* a system that is gone: the first one the company has a licence for, else the first one */
        let at = makers.indexOf(maker);
        at < 0 && (at = makers.findIndex(m => licences.some(l => Number(l[0]) === m && Number(l[1]) >= day)));
        put.OperationSystem = Math.max(at, 0) + 1;
    }

    /* round two: the chips of these makers, the versions of this system */
    _rcxMdReset(rt, put);
    for (const c of bought) {
        const rows = _rcxMdRows(rt, c.kind.list), at = c.same ? rows.findIndex(r => Number(r[c.kind.col]) === want[c.kind.num]) : -1;
        c.exact = at >= 0;
        c.at = put[c.kind.chip] = c.exact ? at + 1 : _rcxMdNearChip(c.kind, rows, c.old).at;
        c.row = rows[c.at - 1];
    }
    let version = NaN;
    if (!ownSystem) {
        const rows = _rcxMdRows(rt, "ArrayOperationSystemVersion_Temp");
        if (!rows.length) throw new Error("the operating system has no version on offer");
        version = Number(rows[(put.OperationSystemVersion = _rcxMdPlace(rows, 1, want.OperationSystemID, Infinity)) - 1][1]);
    }

    /* round three: what the player goes on with */
    _rcxMdReset(rt, put);
    /* the game takes the number of a camera's aperture out of the list of megapixels until that camera
       has been looked at on the camera page; they are written as that page would */
    for (const p of picks) p.at && p.id.startsWith("CameraDiafragm") && (g[p.id] = p.got);
    if (own) {
        /* the game's own steps for an own chip: the player's lists, then everything the chip decides */
        g.Processor = put.Processor = own[0], g.ProcessorSeries = put.ProcessorSeries = own[1];
        if (!buildMyCpuListSmartphone(rt) || !applyMyCpuSpecsSmartphone(rt)) throw new Error("the own processor could not be put in");
    }
    if (ownSystem) {
        const mySystem = _rcxArr(rt, "ArrayMyOS_SmartphonesEarnings");
        g.OperationSystem_Text = String(mySystem.getAt(0, 0, 0)), g.OperationSystemVersion_Text = String(mySystem.getAt(0, 1, 0));
        g.OperationSystemID = want.OperationSystemID;
    }
    /* the cameras' arrangement, which the game keeps with the design */
    const design = _DESIGN_MAP.SMARTPHONE, board = _rcxArr(rt, design.arr);
    for (const z of _RCX_MD_CAMERA) {
        const v = cells[z], to = design.gv[z], sw = (design.on || {})[z];
        if (void 0 === v || null === v) continue;
        board.setAt(v, 0, z);
        to ? _setGvTyped(to, v) : sw && void 0 !== sw[1][String(v)] && _setGvTyped(sw[0], sw[1][String(v)]);
    }

    /* is everything what it should be? */
    const wrong = [];
    for (const n of Object.keys(put)) Object.is(g[n], put[n]) || wrong.push(n);
    for (const p of picks) p.at && !(own && _RCX_MD_OWN_CHIP.test(p.id)) && Number(g[p.id]) !== p.got && wrong.push(p.id);
    for (const c of bought) (Number(g[c.kind.id]) !== c.maker || Number(g[c.kind.num]) !== Number(c.row[c.kind.col])) && wrong.push(c.kind.num);
    own && (g.ProcessorID !== want.ProcessorID || g.ProcessorSeriesID !== want.ProcessorSeriesID) && wrong.push("ProcessorID");
    ownSystem || Number(g.OperationSystemID) === version || wrong.push("OperationSystemID");
    if (wrong.length) throw new Error("these did not come out right: " + wrong.join(", "));

    /* what the player should know: the parts that are others now, as far as the phone uses them */
    const said = (what, was, is) => swaps.push([what, String(was), String(is)]);
    mine && !own && said(chips[0].kind.label, "your own chip", chips[0].kind.text(chips[0].row));
    for (const c of bought) {
        if (c.exact || !c.old || !c.kind.used(want)) continue;
        /* some names come twice in the game's tables, as another chip of a later year */
        const same = c.kind.text(c.old) === c.kind.text(c.row), text = r => c.kind.text(r) + (same ? " (" + r[c.kind.year] + ")" : "");
        said(c.kind.label, text(c.old), text(c.row));
    }
    const systemWas = want.OperationSystem_Text + " " + want.OperationSystemVersion_Text, systemIs = g.OperationSystem_Text + " " + g.OperationSystemVersion_Text;
    (ownSystem || version !== want.OperationSystemID) && systemWas !== systemIs && said("Operating system", systemWas, systemIs);
    const cameras = Number(cells[46]) || 1;
    for (const p of picks) {
        if (!p.at || p.none) continue;
        const cam = /^Camera(MPX|Diafragm)_(\d)_/.exec(p.id),
              say = cam ? ["Camera " + cam[2] + ("MPX" === cam[1] ? "" : " aperture"), "MPX" === cam[1] ? "" : "f/", "MPX" === cam[1] ? " MPX" : ""]
                        : _RCX_MD_NAMES[p.id] || [p.id];
        if (cam ? Number(cam[2]) > cameras : say[3] && want[say[3]] !== say[4]) continue;
        const was = _rcxMdText(rt, p, say, want), is = _rcxMdText(rt, p, say, g);
        was === is || said(say[0], was, is);
    }
    /* own headphones that came out after the phone cannot be the ones it had (the day of release) */
    const day7 = (a, x, y) => Number(a.getAt(x, y, 7));
    "ON" === put.UseMyHeadphones && day7(phones, cand.x, cand.y) > 0 && day7(company, 0, 0) > day7(phones, cand.x, cand.y)
        && said("Headphones", "an older pair of yours", company.getAt(0, 0, 8));
    return swaps;
}

/* The value of a part the way the editor's page writes it. of: the values its number is taken from,
   those of the past phone or the editor's. */
function _rcxMdText(rt, p, say, of) {
    const look = (list, id) => _rcxArr(rt, list).getAt(of[id], 0, 0), v = look(p.full, p.id);
    if (!Array.isArray(say[2])) return (say[1] || "") + v + (say[2] || "");
    /* the pixel rate is kept as a factor; the page shows what it makes of half the texture rate */
    const n = "GraphicProcessor_PixelFillrateID" === p.id ? Math.round(look("ArrayGPUTextureFillRate_Smartphone", "GraphicProcessor_TextureFillRateID") / 2 * v) : Number(v),
          step = Math.floor(Math.floor(Math.log10(Math.max(n, 1))) / 3);
    return Math.round(100 * (n / Math.pow(10, 3 * step))) / 100 + " " + say[2][step];
}

/* ---- before and after ---- */

/* Everything a copy can change: all values of the game (they are only read here) and the editor's
   lists and design. */
function _rcxMdKeep(rt) {
    const g = rt.globalVars, gv = {}, lists = [], names = new Set(WINDOWED.map(w => w.temp));
    for (const c of _RCX_MD_CHIPS) names.add(c.temp).add(c.list);
    names.add("ArrayOperationSystem_Temp").add("ArrayOperationSystemVersion_Temp").add(_DESIGN_MAP.SMARTPHONE.arr);
    for (const n of Object.keys(g)) gv[n] = g[n];
    if (!("ScreenResolutionID" in gv)) throw new Error("the game's values cannot be read");
    for (const n of names) lists.push([n, _arrayToJson2(_rcxArr(rt, n))]);
    return { gv: gv, lists: lists, source: _lookSource, backup: _lookBackup };
}

/* The values that are not what they were. */
function _rcxMdChanged(rt, kept) {
    const g = rt.globalVars;
    return Object.keys(kept.gv).filter(n => !Object.is(g[n], kept.gv[n]));
}

/* Puts back the given values, the editor's lists and what the game knows about a copied design. */
function _rcxMdPutBack(rt, kept, names) {
    const g = rt.globalVars;
    for (const n of names) g[n] = kept.gv[n];
    const bad = kept.lists.filter(l => !_loadArrayFromJson(l[0], l[1])).map(l => l[0]);
    _lookSource = kept.source, _lookBackup = kept.backup;
    if (bad.length) throw new Error("could not be put back: " + bad.join(", "));
}

/* One of the past phones becomes the start of the new one. It either goes through, or the editor is
   as it was and the error goes on to the caller. */
function _rcxMdCopy(rt, cand) {
    const kept = _rcxMdKeep(rt);
    let swaps;
    try {
        swaps = _rcxMdParts(rt, cand);
        /* the game's own copy of the design; it also works out what the phone costs to make. It keeps
           what was there before for an undo of its own, which would take back the design only. */
        _lookSource = null, _lookBackup = null;
        if (!_applyLook(cand)) throw new Error("the design could not be copied");
        _lookBackup = null;
    } catch (err) {
        _rcxMdPutBack(rt, kept, _rcxMdChanged(rt, kept));
        throw err;
    }
    /* Undo goes back to before the first copy made on this screen. It puts back what the copies
       changed, and the design as a whole with the cost, which the game's own button can change in
       between. What the row said then comes back too: after a visit to the editor it names the phone
       of the copy before. */
    const last = _rcxMdLast, first = last && last.undo || { kept: kept, names: new Set(), last: last };
    for (const n of _rcxMdChanged(rt, kept)) first.names.add(n);
    for (const n of _lookGlobals(_lookSpec()).concat("DeviceCostPrice")) n in kept.gv && first.names.add(n);
    _rcxMdLast = { name: cand.name, y: cand.y, box: _container103, undo: first };
    return swaps;
}

function _rcxMdUndo(rt) {
    const u = _rcxMdLast.undo;
    _rcxMdPutBack(rt, u.kept, u.names);
    _rcxMdLast = u.last;
}

/* ---- what the player sees ---- */

function _rcxMdCSS() {
    if (document.getElementById("rcx-md-css")) return;
    const s = document.createElement("style");
    s.id = "rcx-md-css";
    /* --dn is the naming screen's own measure: one of its 1000 x 560 steps */
    s.textContent = `
#dn-root .rcx-md-row { min-height: calc(var(--dn) * 36px); margin-top: calc(var(--dn) * -8px); }
#dn-root .rcx-md-row .dn-look-name { max-width: calc(var(--dn) * 150px); }
#dn-root .rcx-md-line { display: flex; align-items: baseline; gap: calc(var(--dn) * 12px); flex: 0 0 auto;
    padding: calc(var(--dn) * 7px) calc(var(--dn) * 14px); border-radius: calc(var(--dn) * 12px);
    background: rgba(255, 255, 255, 0.04); font-size: calc(var(--dn) * 17px); }
#dn-root .rcx-md-what { flex: 0 0 calc(var(--dn) * 170px); color: rgba(255, 255, 255, 0.5); }
#dn-root .rcx-md-was { color: rgba(255, 255, 255, 0.5); }
#dn-root .rcx-md-is { color: #fff; }
#dn-root .rcx-md-note { flex: 0 0 auto; font-size: calc(var(--dn) * 16px); line-height: 1.3; color: rgb(255, 205, 120); }
#dn-root .rcx-md-ok { align-self: center; flex: 0 0 auto; margin-top: calc(var(--dn) * 4px); }
`;
    document.head.appendChild(s);
}

/* Stands in for the game's function that draws its "copy the design" row: the game's own one first,
   then the second row below it. The game draws this row for the first version of a line-up only; the
   other versions go on from the one before. */
function _rcxMdRow(row, stage) {
    const own = _rcxMdOrig, r = own ? own.apply(this, arguments) : void 0;
    try { _rcxMdDraw(row, stage); } catch (err) { _rcxMdBreak(err, row, ""); }
    return r;
}

/* The second row, if it is there. */
function _rcxMdMine(row) {
    const el = row.nextElementSibling;
    return el && el.classList.contains("rcx-md-row") ? el : null;
}

function _rcxMdDraw(row, stage) {
    const rt = _rcxRuntime();
    if (!rt) return;
    /* another build of the game than the helpers were made for: step aside, for good */
    if (!_rcxPlayDataFit()) return void _rcxPlaySync();
    let mine = _rcxMdMine(row);
    const phone = "SMARTPHONE" === _deviceKey2(), last = _rcxMdLast;
    /* Another naming screen than the one the copy was made on. The player comes back from the editor or
       from the next version of the line-up: it is still the phone that was begun that way. Or it is
       another phone, which always begins with the number of versions. */
    last && last.box !== _container103 && (phone && "name" === _autoStep() ? (last.undo = null, last.box = _container103) : _rcxMdLast = null);
    /* nothing to start from: no past phone, or the list is from before the game kept all of this */
    const list = phone && _rcxArr(rt, _RCX_MD_PHONES).depth >= _RCX_MD_DEPTH ? _lookCandidates() : [];
    if (!list.length) return void (mine && mine.remove());
    _rcxMdCSS();
    mine ? mine.innerHTML = "" : (mine = _el8("div", "dn-look rcx-md-row"), row.after(mine));
    const button = (cls, text, click) => {
        const b = _el8("div", "dn-look-btn" + cls, mine);
        /* the second click of a double click: the first one was for something else that lay here */
        b.addEventListener("click", e => { e.detail > 1 || click(); });
        return text && (b.textContent = text), b;
    };
    if (!_rcxMdLast) {
        const b = button(" dn-look-main", "", () => { globalThis.tapMain?.(), _rcxMdOpen(row, stage); });
        _el8("div", "dn-look-icon", b), _el8("span", "", b).textContent = "Start from a past model: parts and design";
        return;
    }
    const chip = _el8("div", "dn-look-chip", mine), tier = _TIERS[_rcxMdLast.y];
    _el8("span", "dn-look-label", chip).textContent = "Started from:";
    _el8("span", "dn-look-name", chip).textContent = _rcxMdLast.name || _t29("lookUnnamed");
    tier && (_el8("span", "dn-look-tier", chip).textContent = _t29(tier.textKey));
    button("", _t29("lookChange"), () => { globalThis.tapMain?.(), _rcxMdOpen(row, stage); });
    _rcxMdLast.undo && button(" dn-look-undo", _t29("lookUndo"), () => {
        globalThis.tapBack?.();
        try { _rcxMdUndo(rt); } catch (err) { return void _rcxMdBreak(err, row, "The undo did not work. Please check the phone's parts."); }
        _renderLookRow(row, stage);
    });
}

/* The second click of a double click is not meant for what the first one brought up. In a window that
   has just opened it would take the phone that happens to lie there, or close the list of replaced
   parts unread; where a window has just closed it would press the button behind it, "Undo" or "Back".
   So for half a second it does nothing. What counts is when the mouse was pressed: while a phone is
   being copied the click waits, and that can take longer. */
function _rcxMdOneClick() {
    const since = performance.now(), stop = e => { e.detail > 1 && e.timeStamp - since < 500 && e.stopImmediatePropagation(); };
    window.addEventListener("click", stop, !0);
    setTimeout(() => window.removeEventListener("click", stop, !0), 5e3);
}

/* A window over the naming screen, built like the game's own list of designs. */
function _rcxMdBox(stage, title, text) {
    const ov = _el8("div", "dn-look-ov rcx-md-ov", stage), box = _el8("div", "dn-look-box", ov), head = _el8("div", "dn-look-head", box),
          close = held => {
              ov.classList.add("dn-look-out"), setTimeout(() => ov.remove(), 160), _rcxMdOneClick();
              !0 === held || window.removeEventListener("keydown", key, !0);
          },
          /* Escape closes the window and does no more. To the game the key means leaving this screen, and
             the new phone would be gone with it. While the key is held down it is reported again and
             again: the rest of that is kept from the game too, the next time it is pressed is not. */
          key = e => {
              if ("Escape" !== e.key) return;
              const open = ov.isConnected && !ov.classList.contains("dn-look-out");
              if (!open && !e.repeat) return void window.removeEventListener("keydown", key, !0);
              e.stopImmediatePropagation(), e.preventDefault();
              open && (globalThis.tapBack?.(), close(!0));
          };
    window.addEventListener("keydown", key, !0), _rcxMdOneClick();
    ov.dataset.tier = _TIERS[0].key;
    ov.addEventListener("click", e => { e.target === ov && (globalThis.tapBack?.(), close()); });
    _el8("div", "dn-look-title", head).textContent = title;
    _el8("div", "dn-look-x", head).addEventListener("click", () => { globalThis.tapBack?.(), close(); });
    _el8("div", "dn-look-sub", box).textContent = text;
    return { box: box, list: _el8("div", "dn-look-list", box), close: close };
}

/* The list of past phones, the newest first. */
function _rcxMdOpen(row, stage) {
    if (_busy2 || !stage || stage.querySelector(".dn-look-ov:not(.dn-look-out)")) return;
    const win = _rcxMdBox(stage, "Start from a past model", "Parts, features, package and design are taken over. Name and price stay yours to choose.");
    _lookCandidates().forEach((cand, i) => {
        const tier = _TIERS[cand.y] || _TIERS[0], item = _el8("div", "dn-look-item", win.list), medal = _el8("div", "dn-mini", item),
              text = _el8("div", "dn-look-text", item);
        item.style.setProperty("--i", String(Math.min(i, 12)));
        medal.dataset.tier = tier.key, _el8("span", "", medal).textContent = String(cand.y + 1);
        _el8("div", "dn-look-iname", text).textContent = cand.name || _t29("lookUnnamed");
        _el8("div", "dn-look-itier", text).textContent = _t29(tier.textKey);
        _swatches(item, cand.colors);
        item.addEventListener("click", () => { globalThis.tapMain?.(), win.close(), _rcxMdTake(cand, row, stage); });
    });
}

/* One of them was clicked. */
function _rcxMdTake(cand, row, stage) {
    const rt = _rcxRuntime();
    let swaps;
    try { swaps = _rcxMdCopy(rt, cand); } catch (err) { return void _rcxMdBreak(err, row, "That did not work. Nothing was changed."); }
    /* the game's function, which is the mod's now: both rows are drawn anew */
    _renderLookRow(row, stage);
    const licence = !rt.globalVars.OSLicenseOpened;
    if (!swaps.length && !licence) return;
    /* the words fit all that can stand in the list: a part that is gone or not to be had yet, another
       system, newer headphones although the older ones are still there */
    const win = _rcxMdBox(stage, swaps.length ? "Not everything could be taken over" : "One thing to see to",
                          swaps.length ? "This is what was taken instead. Everything else the game keeps about " + (cand.name || _t29("lookUnnamed")) + " was taken over." : "");
    for (const s of swaps) {
        const line = _el8("div", "rcx-md-line", win.list);
        _el8("span", "rcx-md-what", line).textContent = s[0];
        const value = _el8("span", "", line);
        _el8("span", "rcx-md-was", value).textContent = s[1] + " → ";
        _el8("span", "rcx-md-is", value).textContent = s[2];
    }
    licence && (_el8("div", "rcx-md-note", win.box).textContent =
        "There is no valid licence for " + rt.globalVars.OperationSystem_Text + ". The phone cannot be created before you buy one on the page of the operating system, or choose another system there.");
    const ok = _el8("div", "dn-look-btn rcx-md-ok", win.box);
    ok.textContent = "OK", ok.addEventListener("click", () => { globalThis.tapMain?.(), win.close(); });
}

/* It failed: the game's own function is back, and this stays off until it is switched on again or the
   game is started again. After a copy or an undo that failed the second row says so; if the row itself
   could not be drawn, it goes. */
function _rcxMdBreak(err, row, text) {
    _rcxPlayBreak("model", err);
    try {
        const mine = _rcxMdMine(row);
        mine && (text ? (mine.innerHTML = "", _el8("span", "dn-look-label", mine).textContent = text) : mine.remove());
    } catch (e) {}
}
