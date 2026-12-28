/* Government schemes — verified links only; otherwise clearly marked placeholders. */
(() => {
  "use strict";

  const U = window.PalasaUI;
  const I = window.PalasaI18n;

  function render(main) {
    main.append(U.pageTitle(I.t("schemes.title"), I.tEn("schemes.title"), "home"));
    const groups = [
      ["కేంద్ర పథకాలు", "Central Government schemes", "Eligibility and documents must be checked on the official portal."],
      ["ఆంధ్రప్రదేశ్ పథకాలు", "Andhra Pradesh schemes", "Current state rules and application links require official verification."],
      ["రైతు ప్రయోజనాలు", "Farmer benefits", "Seasonal and crop-specific benefits are not invented here."],
      ["మహిళా welfare", "Women's welfare", "Use verified government sources before applying."],
      ["విద్యార్థి Scholarships", "Student scholarships", "Application deadlines and documents are not assumed."],
      ["ఉద్యోగ & పింఛన్", "Employment & senior citizen benefits", "Eligibility and local office details must be confirmed."],
    ];
    for (const [te, en, note] of groups) {
      const card = U.el("section", { class: "card" });
      card.append(U.el("h3", {}, [U.bi(te, en)]), U.el("p", {}, [note]), U.el("p", { class: "hint" }, ["Demo content — official link pending verification."]));
      main.append(card);
    }
  }

  window.PalasaSchemes = { render };
})();
