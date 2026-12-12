/*dtmod-starter:begin @@LEVEL@@ @@ID@@ @@VERSION@@*/
/* Starts the mod without changing any file of the game.

   This text lies beside the game's program, together with DToverhaul_x64.ext.dll. The game loads that
   DLL the way it loads its own extensions, and the DLL hands this text to the game's page, where it
   runs before the page's own scripts.

   The mod's loader (release/loader.js, further down exactly as it is) has to run inside the game's
   script: that script is a module, and the functions the mod puts its own in front of have their
   names only in there. The game's engine can run a piece of JavaScript in just that place, with the
   action "Execute JavaScript" of its Browser object. So this waits until the game's script has been
   loaded and then lets that action run the loader. Nothing is added to the game's script and nothing
   is fetched a second time.

   If anything here fails, the game goes on as it would without the mod. */
(function () {
    "use strict";
    var G = globalThis, page = G.document;
    /* only the game's own page, not a frame inside it, and only once */
    if (!page || G.top !== G || G.__dtModHost) return;

    /* A game file that still carries the loader (tools/install.py puts one there) would start the mod
       too. Every version of the loader steps aside when this name is taken, so it is taken until the
       loader below starts: what lies beside the program wins. */
    G.__dtModHost = { waiting: !0 };

    /* The loader. It is not called here: its text is what the engine's action gets. */
    var loader = function () {
@@LOADER@@
    };

    /* The engine's actions of its Browser object; not there before the game's script has run. */
    function actions() {
        try { return G.C3.Plugins.Browser.Acts; } catch (e) { return null; }
    }

    /* Called for everything the page loads. The script that brings the engine is the game's script:
       at this moment it has run, and the game itself has not been started yet. */
    function onLoad(ev) {
        var acts = ev.target && "SCRIPT" === ev.target.nodeName ? actions() : null;
        if (!acts || "function" != typeof acts.ExecJs) return;
        page.removeEventListener("load", onLoad, !0);
        delete G.__dtModHost;
        try { acts.ExecJs("(" + loader + ")()"); } catch (e) { console.warn("[dtmod] the loader could not be started", e); }
        G.__dtModHost || console.warn("[dtmod] the loader did not start");
    }
    page.addEventListener("load", onLoad, !0);
})();
/*dtmod-starter:end*/
