/* Draft Terms and Conditions page — qualified Indian legal review required. */
(() => {
  "use strict";

  const U = window.PalasaUI;

  function render(main) {
    main.append(U.pageTitle("నిబంధనలు & షరతులు", "Terms and Conditions", "home"));
    const card = U.el("section", { class: "card" });
    card.append(
      U.el("p", { class: "hint" }, ["Draft only — qualified Indian legal review is required before real sensitive data collection or production launch."]),
      U.el("h3", {}, ["1. Preview and demo status"]),
      U.el("p", {}, ["Mana Hakku preview features may use local demo data. No real Aadhaar, OTP, biometric, ambulance dispatch, police, hospital, WhatsApp, government or AI integration is claimed unless explicitly verified."]),
      U.el("h3", {}, ["2. Privacy and consent"]),
      U.el("p", {}, ["Sensitive resident, healthcare, child-protection, women's safety and emergency records require explicit consent, server-side authorization, retention controls and legal review."]),
      U.el("h3", {}, ["3. Emergency disclaimer"]),
      U.el("p", {}, ["The application does not guarantee emergency dispatch. In a real emergency, use the officially verified emergency calling option available in your area."]),
      U.el("h3", {}, ["4. User responsibility"]),
      U.el("p", {}, ["Do not submit another person's sensitive information without lawful authority and consent. Do not misuse public discussion, ratings or administrative functions."]),
      U.el("h3", {}, ["5. Data correction and deletion"]),
      U.el("p", {}, ["Production data correction, deletion, appeal and retention workflows require an authorized backend and documented policy."]),
    );
    main.append(card);
  }

  window.PalasaTerms = { render };
})();
