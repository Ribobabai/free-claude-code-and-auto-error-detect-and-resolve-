/* Home — seven big tiles, one per thing a villager came to do.
 * This is the only screen a first-time visitor sees, so every tile carries both
 * languages, a picture-emoji and a plain sentence, and every tile is at least
 * 118px tall so it works with the biggest thumb on the smallest phone. */
(() => {
  "use strict";

  const U = window.PalasaUI;
  const I = window.PalasaI18n;

  const TILES = [
    { to: "token", glyph: "🎫", cls: "t-token", t: "tile.token.t", h: "tile.token.h" },
    { to: "chat", glyph: "💬", cls: "t-chat", t: "tile.chat.t", h: "tile.chat.h" },
    { to: "board", glyph: "📋", cls: "t-board", t: "tile.board.t", h: "tile.board.h" },
    { to: "sos", glyph: "🆘", cls: "t-sos", t: "tile.sos.t", h: "tile.sos.h" },
    { to: "business", glyph: "🏪", cls: "t-biz", t: "tile.biz.t", h: "tile.biz.h" },
    { to: "agent", glyph: "📞", cls: "t-agent", t: "tile.agent.t", h: "tile.agent.h" },
    { to: "village", glyph: "🏡", cls: "t-chat", t: "village.title", h: "village.sub" },
    { to: "schemes", glyph: "🏛️", cls: "t-board", t: "schemes.title", h: "schemes.sub" },
    { to: "development", glyph: "🛣️", cls: "t-token", t: "development.title", h: "development.sub" },
    { to: "announcements", glyph: "📢", cls: "t-board", t: "announcements.title", h: "announcements.sub" },
    { to: "village-map", glyph: "🗺️", cls: "t-agent", t: "map.title", h: "map.sub" },
    { to: "services", glyph: "🏥", cls: "t-chat", t: "services.title", h: "services.sub" },
    { to: "agriculture", glyph: "🌾", cls: "t-biz", t: "agriculture.title", h: "agriculture.sub" },
    { to: "ambulance", glyph: "🚑", cls: "t-sos", t: "ambulance.title", h: "ambulance.sub" },
    { to: "admin-signin", glyph: "🗂️", cls: "t-assistant", t: "asst.title", h: "asst.newreq", wide: true },
    { to: "games", glyph: "🕹️", cls: "t-game", t: "tile.game.t", h: "tile.game.h", wide: true },
  ];

  function render(main) {
    main.append(
      U.el("h1", { style: "margin:4px 0 2px;" }, [I.t("home.title")]),
      U.el("p", { class: "en", style: "margin-top:0;font-weight:700;" }, [I.tEn("home.title")]),
      U.el("p", { class: "hint" }, [I.t("app.tagline"), U.el("span", { class: "en", style: "display:block;" }, [I.tEn("app.tagline")])]),
    );
    if (window.PalasaCommandCenter) window.PalasaCommandCenter.render(main);
    if (window.PalasaPhase2) window.PalasaPhase2.renderVcc(main);

    const intro = U.el("div", { class: "card", style: "background:var(--brand-soft);border-color:var(--brand);" });
    intro.append(
      U.el("p", { style: "margin:0;font-weight:800;" }, [
        U.bi(
          "మన బ్రహ్మనర్తల కోసం ఒకే డిజిటల్ వేదిక — హక్కులు, సేవలు, సమస్యలు మరియు భవిష్యత్తు.",
          "One digital home for Brahmanatharla — rights, services, problems and future.",
        ),
      ]),
    );

    const grid = U.el("div", { class: "tiles" });
    for (const t of TILES) {
      const btn = U.el("button", { class: "tile " + t.cls + (t.wide ? " tile-wide" : ""), type: "button" }, [
        U.el("span", { class: "glyph" }, [t.glyph]),
        U.bi(I.t(t.t), I.tEn(t.t)),
        (() => {
          const p = U.el("p", { class: "note" }, [I.tEn(t.h)]);
          p.append(U.el("span", { style: "display:block;" }, [I.t(t.h)]));
          return p;
        })(),
      ]);
      btn.addEventListener("click", () => U.go(t.to));
      grid.append(btn);
    }

    main.append(intro, grid);
  }

  U.route("home", render);
  U.route("token", window.PalasaToken.render);
  U.route("chat", window.PalasaChat.render);
  U.route("board", window.PalasaBoard.render);
  U.route("sos", window.PalasaSOS.render);
  U.route("business", window.PalasaBusiness.render);
  U.route("agent", window.PalasaAgent.render);
  U.route("assistant", window.PalasaAssistant.render);
  if (window.PalasaVillage) {
    U.route("village", window.PalasaVillage.render);
    U.route("village-map", window.PalasaVillage.renderMap);
  }
  if (window.PalasaSchemes) U.route("schemes", window.PalasaSchemes.render);
  if (window.PalasaDevelopment) U.route("development", window.PalasaDevelopment.render);
  if (window.PalasaAnnouncements) U.route("announcements", window.PalasaAnnouncements.render);
  if (window.PalasaServices) U.route("services", window.PalasaServices.render);
  if (window.PalasaAgriculture) U.route("agriculture", window.PalasaAgriculture.render);
  if (window.PalasaAdminAuth) U.route("admin-signin", window.PalasaAdminAuth.render);
  if (window.PalasaAmbulance) U.route("ambulance", window.PalasaAmbulance.render);
  if (window.PalasaTerms) U.route("terms", window.PalasaTerms.render);
  U.route("games", gamesRoute);

  function gamesRoute(main) {
    main.append(U.pageTitle(I.t("game.title"), I.tEn("game.title"), "home"));
    main.append(
      U.el("p", { class: "hint" }, [U.bi(I.t("game.sub"), I.tEn("game.sub"))]),
    );
    const list = U.el("div", { class: "tiles" });
    const games = window.PalasaGames || [];
    for (const g of games) {
      const a = U.el("a", { class: "tile t-game" + (g.wide ? " tile-wide" : ""), href: g.href }, [
        U.el("span", { class: "glyph" }, [g.glyph]),
        U.bi(g.titleTe, g.titleEn),
        (() => {
          const p = U.el("p", { class: "note" }, [g.noteEn]);
          p.append(U.el("span", { style: "display:block;" }, [g.noteTe]));
          return p;
        })(),
      ]);
      list.append(a);
    }
    main.append(list);
  }

  /* ---------- boot ---------- */

  function boot() {
    U.renderHeader(document.getElementById("masthead"));
    U.renderFooter(document.body);
    if (window.PalasaAmbient) window.PalasaAmbient.mount(document.body);
    if (window.PalasaStore && window.PalasaStore.refresh) {
      window.PalasaStore.refresh();
    }
    window.addEventListener("hashchange", () => U.render());
    if (!window.location.hash) {
      const location = window.PalasaLocation;
      window.location.hash = location && location.hasSelection() ? "#/home" : "#/welcome";
    }
    U.render();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();