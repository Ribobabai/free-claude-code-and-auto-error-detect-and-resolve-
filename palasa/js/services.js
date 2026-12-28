/* Education and healthcare directory with clearly marked sample data. */
(() => {
  "use strict";
  const U = window.PalasaUI;
  const I = window.PalasaI18n;

  function render(main) {
    main.append(U.pageTitle(I.t("services.title"), I.tEn("services.title"), "home"));
    const items = [
      ["పాఠశాలలు", "Schools", "Names, timings and admission details require village verification."],
      ["ఆరోగ్య కేంద్రం", "Healthcare", "Emergency and clinic details must be verified before use."],
      ["ఆంగన్‌వాడీ", "Anganwadi", "Contact and programme details require official confirmation."],
      ["ప్రజా సేవలు", "Public services", "Office hours and required documents require verification."],
    ];
    for (const [te, en, note] of items) {
      const card = U.el("section", { class: "card" });
      card.append(U.el("h3", {}, [U.bi(te, en)]), U.el("p", {}, [note]), U.el("p", { class: "hint" }, ["Sample information — verify before relying on it."]));
      main.append(card);
    }
  }

  window.PalasaServices = { render };
})();
