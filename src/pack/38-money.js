/* Expenses and income: the two tabs of the news box (34-news-box.js) that are about money.

   The game keeps a record of every change of the budget: per month and per kind (device sales,
   salaries, research and so on), what came in and what went out, for the last 24 months, saved with
   the game. The page with the company's statistics shows it under "Finances". The two tabs read that
   record and keep nothing of their own, so they are right as soon as a saved game is loaded, and they
   say what that page says.

   One thing in the record is wrong in the game as it is. Four times a month the game's event sheet adds
   up what operating systems (day 16), software (21), investments (24) and stores (28) have earned, shows
   it as a note and changes the budget. The record only notices that the budget has changed, and is meant
   to find out what it was from four variables of that event sheet. Those exist only inside the sheet,
   no script can read them, and so all four are kept as "Other". While quiet news is on, the mod writes
   them down under their own kind at the moment the game shows the note, with the game's own function
   for that (financeRecord; the game uses it for device sales, marketing and more). The record then
   finds nothing left over. What was kept as "Other" before stays what it is.

   The game puts its record into what is saved once a day only, and that is before those four. So the mod
   has it do that once more after each of them (flushCompanyStats). Otherwise a game saved on such a day,
   by the player or by itself, would come back with the new budget and the old record, and "Other" again.

   The game's notes about money (those four, taxes, salaries, the fee for a production contract, a loan the
   bank takes back by force) go into the box like the news while it is on screen. Otherwise they are the
   notes they always were. To see them, two functions of the mod stand in for the two the game shows notes
   with, while quiet news is on: showOfficeNotification, and showOfficeSalesNotification, which puts a note
   below the office's list of devices on sale if there is one. Of these notes only the fee comes that way.
   Whatever is not one of them is passed on as it came.

   Functions of the game this calls, stands in for or relies on: what writes into the record and when, what
   puts the record into what is saved, what opens the page with the finances, and how the fee is announced.
   also-needs: _finAdd _finBucket _finProcess _finClassify _finCloseDay _finWatchTick tickCompanyStatsDay
     flushCompanyStats initStatsPage _renderBody2 showOfficeSalesNotification _showOfficeToast _chargeContractFee */

/* The notes: the row of the game's language table with the words they begin with, the kind the sum belongs
   to in the game's record, and whether the record has to be told. */
var _RCX_MN_NOTES = [
        [12960, "os", !0], [12961, "software", !0], [12962, "dividends", !0], [12963, "shops", !0],
        [136, "taxes", !1], [447, "salaries", !1], [13041, "production", !1], [10950, "loanRepay", !1]
    ],
    /* such a note as the game writes it: a colour, the words, a sum with its thousands apart */
    _RCX_MN_TEXT = /^\s*\[color=#[0-9a-f]{6}\]([^[\]:]+):\s*(-?)\$\s*(\d[\d\s]*(?:\.[\d\s]+)?)(?:\[\/color\])?\s*$/i,
    /* the names of the game's three banks, "YOUR DEBT" and "999 days left" in its language table */
    _RCX_MN_BANKS = [10960, 10961, 10962], _RCX_MN_DEBT = 10954, _RCX_MN_LEFT = 14118,
    /* the game's two note functions while the mod's stand in their place; what the tabs show (null: not
       drawn yet); and why they were taken out, if so */
    _rcxMnOrig = null, _rcxMnSaleOrig = null, _rcxMnMark = null, _rcxMnBroken = "";

/* The mod's note functions stand in for the game's while quiet news is switched on and works. The second one
   is a property of the page: the game looks it up there each time. */
function _rcxMnSync() {
    const want = _rcxPlayAble() && _rcxQuiet && !_rcxPlayBroken.quiet && !_rcxMnBroken;
    want ? _rcxMnOrig || (_rcxMnOrig = showOfficeNotification, showOfficeNotification = _rcxMnNote)
         : _rcxMnOrig && (showOfficeNotification = _rcxMnOrig, _rcxMnOrig = null);
    want ? _rcxMnSaleOrig || "function" != typeof globalThis.showOfficeSalesNotification ||
               (_rcxMnSaleOrig = globalThis.showOfficeSalesNotification, globalThis.showOfficeSalesNotification = _rcxMnSaleNote)
         : _rcxMnSaleOrig && (globalThis.showOfficeSalesNotification = _rcxMnSaleOrig, _rcxMnSaleOrig = null);
}

/* Something about money did not work: the two tabs are gone until quiet news is switched again or the
   game is started again, and the notes are notes. The news go on. */
function _rcxMnBreak(err) {
    _rcxMnBroken = String(err && err.message || err).slice(0, 200) || "error";
    console.warn("[DT overhaul] the news box goes on without expenses and income, after an error", err);
    _rcxMnSync(), _rcxNbSays = [], _rcxNbNext = [];
    try {
        _rcxNbEl && ("news" === _rcxNbOpen || _rcxNbSetOpen(""), _rcxNbEl.classList.add("rcx-nb-nomoney"), _rcxNbFace());
        _rcxChanged();
    } catch (e) {}
}

/* Stands in for the game's showOfficeNotification. */
function _rcxMnNote(text) {
    const own = _rcxMnOrig;
    let taken = !1;
    try {
        const n = _rcxMnRead(_rcxRuntime(), text);
        n && (n.tell && (financeRecord(n.kind, n.sum), flushCompanyStats()), taken = _rcxNbSay(text, n.sum < 0 ? "exp" : "inc", n.kind));
    } catch (err) { _rcxMnBreak(err); }
    return taken ? void 0 : own.apply(this, arguments);
}

/* Stands in for the game's showOfficeSalesNotification. What comes this way the game has written into its
   record itself. (Without a list of devices on sale the game's function hands the note on to the other one.) */
function _rcxMnSaleNote(text) {
    const own = _rcxMnSaleOrig;
    let taken = !1;
    try {
        const n = _rcxMnRead(_rcxRuntime(), text);
        taken = !!n && !n.tell && _rcxNbSay(text, n.sum < 0 ? "exp" : "inc", n.kind);
    } catch (err) { _rcxMnBreak(err); }
    return taken ? void 0 : own.apply(this, arguments);
}

/* One of the game's notes about money as { kind, sum, tell }; null for anything else. The words have to be
   exactly those of the game's table, in the language that is being played. */
function _rcxMnRead(rt, text) {
    const m = rt && "string" == typeof text ? _RCX_MN_TEXT.exec(text) : null;
    if (!m) return null;
    const words = m[1].trim(), table = _rcxArr(rt, "ArrayLanguage"), lang = Number(rt.globalVars.LanguageChoose) || 0,
          sum = Number(m[3].replace(/\s/g, "")) * (m[2] ? -1 : 1),
          note = _RCX_MN_NOTES.find(n => String(table.getAt(lang, n[0])).trim() === words);
    return note && Number.isFinite(sum) ? { kind: note[1], sum: sum, tell: note[2] } : null;
}

/* The game's record: one entry per month, the oldest first: { ym: months since year 0, i: what came in,
   e: what went out }, both as kind -> sum. Asked only while an office is on screen; by then the saved game
   is loaded, and the game reads its record the same way. */
function _rcxMnBooks() {
    const st = _loadState(), m = st && st.fin && st.fin.m;
    if (!Array.isArray(m)) throw new Error("the game's finances are not kept the way they were");
    return m;
}

/* One side of one month: the kinds with their sums, the largest first, and the total. */
function _rcxMnSide(month, side) {
    const of = month && month["exp" === side ? "e" : "i"] || {}, rows = [];
    let sum = 0;
    for (const key of Object.keys(of)) {
        const v = Math.round(Number(of[key]));
        v > 0 && (rows.push({ key: key, v: v }), sum += v);
    }
    return { rows: rows.sort((a, b) => b.v - a.v), sum: sum };
}

/* What the company owes its banks: [{ name, sum, days }]. A loan that is not paid back when its days are
   over is taken from the budget by the bank, with a quarter on top. */
function _rcxMnDebts(rt) {
    const bank = _rcxArr(rt, "ArrayBank"), out = [];
    for (let x = 0; x < _RCX_MN_BANKS.length && x < bank.width; x++) {
        const sum = Math.round(Number(bank.getAt(x, 3)));
        sum > 0 && out.push({ name: _entryText({ idx: _RCX_MN_BANKS[x], en: "Bank" }), sum: sum, days: Math.max(0, Math.round(Number(bank.getAt(x, 5)) || 0)) });
    }
    return out;
}

/* "March 2010", in the language that is being played */
function _rcxMnMonthName(ym, lang) {
    const y = Math.floor(ym / 12), mo = ym - 12 * y;
    try {
        const d = new Date(2000, mo, 1);
        d.setFullYear(y);
        return new Intl.DateTimeFormat(lang, { month: "long", year: "numeric" }).format(d);
    } catch (err) { return String(mo + 1).padStart(2, "0") + "." + y; }
}

/* Every frame while the box is on screen: has this month cost or brought anything more, or is there something
   new to mark? Then the two tabs are drawn again, and with them the list if it is one of theirs that is open. */
function _rcxMnTick(rt) {
    if (_rcxMnBroken) return;
    try {
        const books = _rcxMnBooks(), last = books[books.length - 1], ym = _finYm(), now = last && last.ym === ym ? last : null,
              sums = { exp: _rcxMnSide(now, "exp").sum, inc: _rcxMnSide(now, "inc").sum },
              open = "exp" === _rcxNbOpen || "inc" === _rcxNbOpen ? _rcxNbOpen : "",
              debts = "exp" === open ? _rcxMnDebts(rt) : [],
              mark = [ym, books.length, sums.exp, sums.inc, _rcxNbNew.exp.size, _rcxNbNew.inc.size, open, open && _rcxNbFresh.size,
                      debts.map(d => d.sum + "," + d.days).join(";")].join("|");
        if (mark === _rcxMnMark) return;
        _rcxMnMark = mark;
        for (const side of ["exp", "inc"]) {
            const tab = _rcxNbPart("tab-" + side), sum = sums[side], sign = _rcxMnSign(side);
            tab.classList.toggle("rcx-nb-much", sum > 0), tab.classList.toggle("rcx-nb-some", _rcxNbNew[side].size > 0);
            tab.lastChild.textContent = sum > 0 ? sign + _fmtMoney9(sum) : "$0";
            tab.title = _t28("finThisMonth") + ": " + (sum > 0 ? sign : "") + _rcxMoney(sum);
        }
        open && _rcxNbFill(_rcxMnRows(books, open, debts, _rcxNbLang(rt)), _t28("noData"));
    } catch (err) { _rcxMnBreak(err); }
}

/* what stands before a sum, as on the game's own page */
function _rcxMnSign(side) {
    return "exp" === side ? "−" : "+";
}

/* The rows of one of the two lists, as [key, element] pairs. On top of the expenses: loans that are open. Then
   month by month, the newest first, each with its total and its kinds, the largest first. The month that is
   running has its place on top from its first day, even with nothing in it yet: it is the one on the tab. */
function _rcxMnRows(books, side, debts, lang) {
    const out = [], sign = _rcxMnSign(side),
          head = (key, cls, name, sum) => {
              const e = _rcxNbMk("div", "rcx-nb-month" + cls);
              _rcxNbMk("span", "rcx-nb-what", e, name), _rcxNbMk("span", "rcx-nb-sum", e, sum), out.push([key, e]);
          },
          line = (key, cls, color, name, more, sum) => {
              const e = _rcxNbMk("div", "rcx-nb-line" + cls);
              _rcxNbMk("span", "rcx-nb-dot", e).style.background = color, _rcxNbMk("span", "rcx-nb-what", e, name);
              more && _rcxNbMk("span", "rcx-nb-more", e, more), _rcxNbMk("span", "rcx-nb-sum", e, sum), out.push([key, e]);
          };
    if (debts.length) {
        head("debt", " rcx-nb-owed", _entryText({ idx: _RCX_MN_DEBT, en: "Your debt" }), _rcxMoney(debts.reduce((a, d) => a + d.sum, 0)));
        debts.forEach((d, x) => line("debt|" + x, " rcx-nb-owed", "currentColor", d.name,
                                     _entryText({ idx: _RCX_MN_LEFT, en: "999 days left" }).replace("999", d.days), _rcxMoney(d.sum)));
    }
    const months = books.map(m => ({ ym: m.ym, side: _rcxMnSide(m, side) })).filter(m => m.side.rows.length), running = _finYm();
    months.length && months[months.length - 1].ym !== running && head("" + running, " rcx-nb-nil", _rcxMnMonthName(running, lang), "$0");
    for (const { ym, side: s } of months.reverse()) {
        head("" + ym, "", _rcxMnMonthName(ym, lang), sign + _rcxMoney(s.sum));
        for (const r of s.rows) {
            const key = ym + "|" + r.key;
            line(key, _rcxNbFresh.has(key) ? " rcx-nb-new" : "", (_FIN_BY_KEY[r.key] || _FIN_BY_KEY.other).color, _finCatName(r.key), "", sign + _rcxMoney(r.v));
        }
    }
    return out;
}
