/* Shared chrome for the games pages: the masthead, a scorebar, and the on-screen
 * buttons a child uses on a phone. Games are plain pages, so each one loads this
 * one file instead of repeating the header and the pad wiring. */
(() => {
  "use strict";

  function boot() {
    const mast = document.getElementById("masthead");
    if (mast && window.PalasaI18n) {
      const I = window.PalasaI18n;
      const U = window.PalasaUI;
      if (U && typeof U.renderHeader === "function") U.renderHeader(mast);
      else mast.textContent = I.t("app.name") + " — " + I.tEn("app.name");
    }
  }

  /* Arrow-key and on-screen controls, wired to the same three verbs, so a game
   * only implements onDir(dir), onAction() and onRestart(). */
  function controls(target, handlers) {
    const pad = document.getElementById(target);
    if (!pad) return;
    const spec = [
      { glyph: "◀", fn: () => handlers.onDir && handlers.onDir("left") },
      { glyph: "⬆", fn: () => handlers.onDir && handlers.onDir("up") },
      { glyph: "⬇", fn: () => handlers.onDir && handlers.onDir("down") },
      { glyph: "▶", fn: () => handlers.onDir && handlers.onDir("right") },
    ];
    for (const s of spec) {
      const b = document.createElement("button");
      b.className = "pad-btn";
      b.type = "button";
      b.textContent = s.glyph;
      b.addEventListener("click", s.fn);
      pad.append(b);
    }
    window.addEventListener("keydown", (e) => {
      if (e.key === "ArrowLeft") return handlers.onDir && handlers.onDir("left");
      if (e.key === "ArrowRight") return handlers.onDir && handlers.onDir("right");
      if (e.key === "ArrowUp") return handlers.onDir && handlers.onDir("up");
      if (e.key === "ArrowDown") return handlers.onDir && handlers.onDir("down");
      return undefined;
    });
  }

  function restartButton(id, fn) {
    const b = document.getElementById(id);
    if (b) b.addEventListener("click", fn);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }

  window.PalasaGameChrome = { controls, restartButton, boot };
})();