/* Public announcements board with demo-only notice content. */
(() => {
  "use strict";
  const U = window.PalasaUI;
  const I = window.PalasaI18n;

  function render(main) {
    main.append(U.pageTitle(I.t("announcements.title"), I.tEn("announcements.title"), "home"));
    const notices = [
      ["గ్రామ సభ", "Village meeting", "Date, venue and agenda require official confirmation."],
      ["ఆరోగ్య శిబిరం", "Health camp", "No medical schedule is assumed."],
      ["విద్యా ప్రకటన", "Education notice", "School-specific details require verification."],
      ["ఉద్యోగ అవకాశాలు", "Employment opportunities", "Opening dates and contacts require verification."],
    ];
    for (const [te, en, note] of notices) {
      const card = U.el("section", { class: "card" });
      card.append(U.el("h3", {}, [U.bi(te, en)]), U.el("p", {}, [note]), U.el("p", { class: "hint" }, ["Sample notice — not an official announcement."]));
      main.append(card);
    }
  }

  window.PalasaAnnouncements = { render };
})();
