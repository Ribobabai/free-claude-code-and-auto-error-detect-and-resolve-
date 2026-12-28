/* Agriculture support and seasonal advisory fallback. */
(() => {
  "use strict";
  const U = window.PalasaUI;
  const I = window.PalasaI18n;

  function render(main) {
    main.append(U.pageTitle(I.t("agriculture.title"), I.tEn("agriculture.title"), "home"));
    const items = [
      ["రైతు సహాయం", "Farmer support", "Local office and contact details require verification."],
      ["పంట సలహాలు", "Seasonal advisory", "Use official agricultural advisories for current crop decisions."],
      ["పథకాలు", "Agriculture schemes", "Eligibility and deadlines require official verification."],
      ["అవసరమైన వనరులు", "Useful resources", "Official links are intentionally not fabricated in this demo."],
    ];
    for (const [te, en, note] of items) {
      const card = U.el("section", { class: "card" });
      card.append(U.el("h3", {}, [U.bi(te, en)]), U.el("p", {}, [note]), U.el("p", { class: "hint" }, ["Demo content — official source pending."]));
      main.append(card);
    }
  }

  window.PalasaAgriculture = { render };
})();
