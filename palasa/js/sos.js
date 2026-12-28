/* Women's safety — a secret SOS plus an open, visible team.
 *
 * Two doors, on purpose:
 *   • Secret SOS. Never on the public board, never in the chat, never in the URL.
 *     It goes to the team's inbox with the phone number attached, because the
 *     team must be able to call back — but the village sees nothing.
 *   • Open team. Names and numbers any woman can call to ask for a visit.
 * Nothing here renders into the board/chat path, and the number is only ever
 * written to the store's `sos` array and the assistant console.
 */
(() => {
  "use strict";

  const S = window.PalasaStore;
  const U = window.PalasaUI;
  const I = window.PalasaI18n;

  /* Live field reads — the page may re-render while a woman is mid-message, and
     a scare at the worst moment is the one thing this screen must never do. */
  function fieldValue(id) {
    const node = document.getElementById(id);
    return node && typeof node.value === "string" ? node.value : "";
  }

  function render(main) {
    main.append(U.pageTitle(I.t("sos.title"), I.tEn("sos.title"), "home"));
    main.append(jumbotron(), form(), team());
  }

  function jumbotron() {
    const box = U.el("div", { class: "sos-jumbotron" });
    const big = U.el("div", { class: "big" });
    big.append(U.el("span", { style: "display:block;" }, [I.t("sos.head")]));
    big.append(U.el("span", { style: "display:block;font-size:0.7em;opacity:0.9;" }, [I.tEn("sos.head")]));

    const btn = U.el("button", { class: "btn", type: "button" }, [`🆘 ${I.t("sos.btn")}`]);
    btn.addEventListener("click", () => {
      const form = document.getElementById("sos-form");
      if (form) {
        form.scrollIntoView({ behavior: "smooth", block: "center" });
        const ta = document.getElementById("sos-what");
        if (ta) ta.focus();
      }
    });

    const note = U.el("p", { style: "margin:10px 0 0;font-size:13px;opacity:0.95;" });
    note.append(U.el("span", { style: "display:block;" }, [I.t("sos.note")]));
    note.append(U.el("span", { style: "display:block;opacity:0.85;" }, [I.tEn("sos.note")]));

    box.append(big, btn, note);
    return box;
  }

  function form() {
    const box = U.el("section", { class: "card", id: "sos-form" });
    box.append(U.el("h3", {}, [U.bi("రహస్య సహాయ ఫారం", "Private help form")]));

    const name = U.el("input", { id: "sos-name", "aria-label": I.tEn("sos.name"), placeholder: I.tEn("sos.name") });
    const phone = U.el("input", { id: "sos-phone", type: "tel", inputmode: "numeric", "aria-label": I.tEn("chat.phone"), placeholder: "ఫోన్ నంబర్ / phone (so they can call you back)" });
    const villageSel = U.el("select", { id: "sos-village", "aria-label": I.tEn("chat.village") });
    villageSel.append(U.el("option", { value: "" }, ["— గ్రామం / village —"]));
    for (const v of S.get().villages) villageSel.append(U.el("option", { value: v }, [v]));
    const loc = U.el("input", { id: "sos-loc", "aria-label": I.tEn("sos.loc"), placeholder: I.tEn("sos.loc") });
    const what = U.el("textarea", { id: "sos-what", "aria-label": I.tEn("sos.what"), placeholder: I.tEn("sos.what") });

    const err = U.el("p", { class: "error-text hidden", id: "sos-error" }, []);

    const submit = U.el("button", { class: "btn btn-red", type: "button" }, [`🆘 ${I.t("sos.submit")}`]);
    submit.addEventListener("click", () => {
      const whatText = (fieldValue("sos-what") || what.value || "").trim();
      const village = fieldValue("sos-village") || villageSel.value || "";
      const phoneText = (fieldValue("sos-phone") || phone.value || "").trim();
      if (whatText.length < 4) return sosError("దయచేసి ఏం జరిగిందో రాయండి / Please write what happened");
      if (!village) return sosError(I.t("token.needvill"));
      if (phoneText.length < 10) return sosError("ఫోన్ నంబర్ అవసరం / a phone number is needed so they can call you");

      S.mutate((st) => {
        st.sos.unshift({
          id: `sos-${Date.now()}`,
          cardId: `card-${phoneText}`,
          name: fieldValue("sos-name") || name.value.trim(),
          phone: phoneText,
          village,
          location: fieldValue("sos-loc") || loc.value.trim(),
          text: whatText,
          createdAt: new Date().toISOString(),
          status: "new",
        });
      });
      const sent = U.el("div", { class: "card", style: "background:var(--red-soft);border-color:var(--red);" });
      sent.append(
        U.el("h3", {}, [U.bi("సహాయం వస్తోంది", "Help is coming")]),
        U.el("p", {}, [U.bi(I.t("sos.sent"), I.tEn("sos.sent"))]),
      );
      box.replaceWith(sent);
      U.toast(I.t("sos.sent"));
    });

    box.append(name, phone, villageSel, loc, what, err, submit);
    return box;
  }

  function sosError(msg) {
    const err = document.getElementById("sos-error");
    if (err) {
      err.textContent = msg;
      err.classList.remove("hidden");
    } else {
      U.toast(msg);
    }
  }

  function team() {
    const state = S.get();
    const wrap = U.el("section", { class: "card" });
    wrap.append(
      U.el("h3", {}, [U.bi(I.t("sos.team"), I.tEn("sos.team"))]),
      U.el("p", { class: "hint" }, [
        "ఇక్కడ ఎవరైనా కాల్ చేయచ్చు. ఈ సంఖ్యలు బహిరంగం. / Anyone can call these numbers. They are public.",
      ]),
    );
    const grid = U.el("div", { class: "team-grid" });
    for (const m of state.team) {
      const card = U.el("div", { class: "card team-card" });
      const av = U.el("div", { class: "avatar" }, [(m.nameTe || "?").charAt(0)]);
      const info = U.el("div");
      const h = U.el("h3", { style: "margin:0;" }, [m.nameTe]);
      h.append(U.el("span", { class: "en", style: "display:block;font-size:0.75em;color:var(--ink-soft);" }, [m.nameEn]));
      const role = U.el("p", { class: "meta" }, [m.roleTe]);
      role.append(U.el("span", { class: "en", style: "display:block;" }, [m.roleEn]));
      const call = U.el("a", { href: `tel:${m.phone.replace(/\s/g, "")}`, style: "display:inline-block;margin-top:6px;font-weight:800;" }, [
        `📞 ${m.phone} — ${I.t("sos.call")}`,
      ]);
      info.append(h, role, call);
      card.append(av, info);
      grid.append(card);
    }
    wrap.append(grid);
    return wrap;
  }

  window.PalasaSOS = { render };
})();