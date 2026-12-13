/* Research investing that renews itself.

   In the research lab the player can invest 1 to 25 million for 30 days; every day of those 30 the
   research employees turn it into research points. When the 30 days are over the investment has to
   be bought again by hand, and until then nothing comes in.

   The game keeps the investment in the array ArrayMyResearch_Invest: research points waiting to be
   collected (row 0), days left (row 1), the amount that was invested (row 2). The amount stays
   there after the days have run out.

   With this helper switched on, the same amount is invested again on the first game day after the
   days ran out, before the game works out that day's research points, so no day is lost. It does
   what the game's own "invest" button does: the amount leaves the budget, the days go back to 30,
   and the game's cash sound, its post in the in-game social feed and its entry in the statistics
   follow. It only ever repeats: the first investment is the player's, and so is its amount.
   Without enough money nothing is bought; a note says so once, and the helper tries again each day. */
var _RCX_INVEST_DAYS = 30, _RCX_INVEST_MIN = 1e6, _RCX_INVEST_MAX = 25e6,
    /* the number the game gives its own social-feed post about a research investment */
    _RCX_INVEST_POST = 34,
    /* the colour the game writes money that is spent in */
    _RCX_INVEST_RED = "#FF7C90",
    /* "not enough money" has been said for the investment that is waiting */
    _rcxInvestShort = false;

function _rcxInvestStep(rt) {
    const inv = _rcxArr(rt, "ArrayMyResearch_Invest");
    if (inv.width < 1 || inv.height < 3) throw new Error("research investing is not kept the way it was");
    const days = Number(inv.getAt(0, 1)), amount = Number(inv.getAt(0, 2)), budget = Number(rt.globalVars.Budget);
    if (!Number.isFinite(days) || !Number.isFinite(amount) || !Number.isFinite(budget))
        throw new Error("research investing holds something that is not a number");
    /* still running, or nothing was ever invested */
    if (days > 0 || amount <= 0) return void (_rcxInvestShort = !1);
    /* not an amount the game's own window can make: not this helper's to repeat */
    if (amount < _RCX_INVEST_MIN || amount > _RCX_INVEST_MAX || amount !== Math.round(amount)) return;
    if (budget < amount) {
        _rcxInvestShort || (_rcxInvestShort = !0, showOfficeNotification("Research investing not renewed: [color=" + _RCX_INVEST_RED + "]" + _rcxMoney(amount) + "[/color] needed"));
        return;
    }
    rt.globalVars.Budget = budget - amount, inv.setAt(_RCX_INVEST_DAYS, 0, 1), _rcxInvestShort = !1;
    /* the rest of what the game's button does; none of it decides whether the investment runs */
    try { financeRecord("research", -amount); } catch (e) {}
    try { socialQueueThemeEvent(rt, _RCX_INVEST_POST); } catch (e) {}
    try { rt.callFunction("CashSound"); } catch (e) {}
    /* said in the news box if that is on screen (34-news-box.js), otherwise as a note */
    const said = "Research investing renewed: [color=" + _RCX_INVEST_RED + "]- " + _rcxMoney(amount) + "[/color]";
    _rcxNbSay(said, "exp", "research") || showOfficeNotification(said);
}
