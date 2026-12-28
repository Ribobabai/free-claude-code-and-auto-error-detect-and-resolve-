/* Mana Hakku welcome, animated fallback explainer, and location selector. */
(() => {
  "use strict";

  const U = window.PalasaUI;
  const I = window.PalasaI18n;
  const L = window.PalasaLocation;

  function render(main) {
    const hero = U.el("section", { class: "welcome-hero" });
    hero.append(
      U.el("div", { class: "welcome-mark" }, ["మన హక్కు – మన ఊరు"]),
      U.el("h1", {}, ["Mana Hakku – Mana Ooru"]),
      U.el("p", { class: "welcome-tag" }, [I.t("app.tagline")]),
      U.el("p", { class: "welcome-en" }, [I.tEn("app.tagline")]),
      U.el("p", { class: "welcome-message" }, [
        "స్వాగతం! మన బ్రహ్మనర్తల గ్రామ డిజిటల్ వేదికకు స్వాగతం.",
        U.el("span", { class: "en", style: "display:block;" }, ["Welcome to Mana Hakku – your village, your rights, your voice."]),
      ]),
    );

    const intro = U.el("div", { class: "ai-intro" });
    intro.append(
      U.el("div", { class: "ai-character", "aria-hidden": "true" }, ["🤖"]),
      U.el("div", {}, [
        U.el("strong", {}, ["Mana Hakku AI guide / మన హక్కు మార్గదర్శి"]),
        U.el("p", {}, ["Select your location, explore village services, book appointments, report problems, and find help."]),
        U.el("p", { class: "meta" }, ["Animated local fallback — replaceable with a Telugu video later."]),
      ]),
    );

    const actions = U.el("div", { class: "btn-row two" });
    const start = U.el("button", { class: "btn btn-primary", type: "button" }, ["Get Started / ప్రారంభించండి"]);
    start.addEventListener("click", () => U.go("location"));
    const skip = U.el("button", { class: "btn btn-ghost", type: "button" }, ["Skip Introduction / పరిచయాన్ని దాటవేయి"]);
    skip.addEventListener("click", () => U.go("location"));
    actions.append(start, skip);
    main.append(hero, intro, actions);
  }

  function renderLocation(main) {
    const current = L.get();
    const card = U.el("section", { class: "card location-card" });
    card.append(
      U.el("h1", {}, ["మీ ప్రాంతాన్ని ఎంచుకోండి"]),
      U.el("p", { class: "en" }, ["Please select your location to continue."]),
      U.el("p", { class: "hint" }, ["Brahmanatharla is currently the first fully supported village."]),
    );

    const fields = {};
    const levels = [
      ["state", "State / రాష్ట్రం"],
      ["district", "District / జిల్లా"],
      ["city", "City / Town / పట్టణం"],
      ["mandal", "Mandal / మండలం"],
      ["village", "Village / గ్రామం"],
    ];
    for (const [level, label] of levels) {
      const wrap = U.el("label", { class: "field" });
      wrap.append(U.el("span", {}, [label]));
      const select = U.el("select", { "aria-label": label });
      fields[level] = select;
      wrap.append(select);
      card.append(wrap);
    }

    function fill(level) {
      const select = fields[level];
      select.textContent = "";
      for (const option of L.optionsFor(level, current)) {
        select.append(U.el("option", { value: option.value }, [`${option.labelTe} / ${option.labelEn}`]));
      }
      select.value = current[level];
      select.addEventListener("change", () => {
        current[level] = select.value;
        if (level === "state") {
          current.district = L.optionsFor("district", current)[0]?.value || "";
        }
        if (level === "district") current.city = L.optionsFor("city", current)[0]?.value || "";
        if (level === "city") current.mandal = L.optionsFor("mandal", current)[0]?.value || "";
        if (level === "mandal") current.village = L.optionsFor("village", current)[0]?.value || "";
        for (const child of ["district", "city", "mandal", "village"]) {
          if (levels.findIndex((x) => x[0] === level) < levels.findIndex((x) => x[0] === child)) fill(child);
        }
      });
    }
    for (const [level] of levels) fill(level);

    const message = U.el("p", { class: "hint hidden", role: "status" });
    card.append(message);
    const continueBtn = U.el("button", { class: "btn btn-primary", type: "button" }, ["Continue to My Village / నా గ్రామానికి కొనసాగండి"]);
    continueBtn.addEventListener("click", () => {
      if (current.village === "Other village") {
        message.textContent = "This village portal is coming soon. Currently, Mana Hakku is available for Brahmanatharla.";
        message.classList.remove("hidden");
        return;
      }
      const result = L.set(current);
      if (!result.ok || !L.isSupported(current)) {
        message.textContent = "This village portal is coming soon. Currently, Mana Hakku is available for Brahmanatharla.";
        message.classList.remove("hidden");
        return;
      }
      U.go("home");
    });
    card.append(continueBtn);
    main.append(card);
  }

  U.route("welcome", render);
  U.route("location", renderLocation);
  window.PalasaWelcome = { render, renderLocation };
})();
