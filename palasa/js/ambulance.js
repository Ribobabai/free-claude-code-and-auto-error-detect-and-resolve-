/* Location-aware ambulance fallback; no real dispatch integration is claimed. */
(() => {
  "use strict";
  const U = window.PalasaUI;
  const I = window.PalasaI18n;
  const L = window.PalasaLocation;

  function render(main) {
    const location = L.get();
    main.append(U.pageTitle(I.t("ambulance.title"), I.tEn("ambulance.title"), "home"));
    const card = U.el("section", { class: "card sos-jumbotron" });
    card.append(
      U.el("h3", {}, ["Brahmanatharla ambulance fallback / బ్రహ్మనర్తల అంబులెన్స్"]),
      U.el("p", {}, [`Selected location: ${location.village}, ${location.mandal}`]),
      U.el("p", { class: "hint" }, ["This demo does not connect to a real ambulance dispatch system. Verify a real number with the village administration before use."]),
      U.el("p", { class: "error-text" }, ["For a real emergency, call the official emergency service available in your area."]),
    );
    main.append(card);
  }

  window.PalasaAmbulance = { render };
})();
