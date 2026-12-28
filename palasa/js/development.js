/* Village development proposals and public infrastructure status. */
(() => {
  "use strict";
  const U = window.PalasaUI;
  const I = window.PalasaI18n;

  function render(main) {
    main.append(U.pageTitle(I.t("development.title"), I.tEn("development.title"), "home"));
    const items = [
      ["రోడ్లు & సౌకర్యాలు", "Roads & public facilities"],
      ["తాగునీరు", "Drinking water"],
      ["డ్రైనేజ్ & పారిశుద్ధ్యం", "Drainage & sanitation"],
      ["విద్యుత్", "Electricity"],
      ["సామాజిక భవనాలు", "Public buildings"],
      ["అభివృద్ధి ప్రతిపాదనలు", "Development proposals"],
    ];
    for (const [te, en] of items) {
      const card = U.el("section", { class: "card" });
      card.append(U.el("h3", {}, [U.bi(te, en)]), U.el("p", {}, ["Status is editable by the Gram Panchayat or an authorized administrator."]));
      main.append(card);
    }
  }

  window.PalasaDevelopment = { render };
})();
