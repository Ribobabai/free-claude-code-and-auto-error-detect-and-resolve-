/* Brahmanatharla village information and map fallback. */
(() => {
  "use strict";

  const U = window.PalasaUI;
  const I = window.PalasaI18n;

  function section(titleTe, titleEn, lines) {
    const card = U.el("section", { class: "card" });
    card.append(U.el("h3", {}, [U.bi(titleTe, titleEn)]));
    for (const line of lines) card.append(U.el("p", {}, [line]));
    return card;
  }

  function render(main) {
    main.append(U.pageTitle(I.t("village.title"), I.tEn("village.title"), "home"));
    main.append(
      section("బ్రహ్మనర్తల — మన గ్రామం", "Brahmanatharla — our village", [
        "బ్రహ్మనర్తల, పలాస మండలం, శ్రీకాకుళం జిల్లా, ఆంధ్రప్రదేశ్.",
        "Village identity and history are editable sample content until verified by the village administration.",
      ]),
      section("గ్రామ పంచాయతీ", "Gram Panchayat", [
        "పంచాయతీ కార్యాలయం, ప్రజా సమావేశాలు మరియు సేవలు — అధికారిక వివరాలు అవసరమైతే గ్రామ కార్యాలయం ద్వారా ధృవీకరించాలి.",
        "No real representative names or phone numbers are invented in this demo.",
      ]),
      section("ప్రధాన ప్రదేశాలు", "Important locations", [
        "గ్రామ పంచాయతీ కార్యాలయం · పాఠశాల · ఆరోగ్య కేంద్రం · తాగునీటి కేంద్రం · ప్రధాన కూడలి",
        "These locations are sample placeholders and must be verified before public use.",
      ]),
    );
  }

  function renderMap(main) {
    main.append(U.pageTitle(I.t("map.title"), I.tEn("map.title"), "home"));
    const card = U.el("section", { class: "card map-card" });
    card.append(
      U.el("div", { class: "map-placeholder" }, ["🗺️"]),
      U.el("h3", {}, ["Brahmanatharla village map / బ్రహ్మనర్తల గ్రామ పటం"]),
      U.el("p", {}, ["A replaceable local map or verified open map link will appear here."]),
      U.el("p", { class: "hint" }, ["No unverified coordinates or routes are shown in this demo."]),
    );
    main.append(card);
  }

  window.PalasaVillage = { render, renderMap };
})();
