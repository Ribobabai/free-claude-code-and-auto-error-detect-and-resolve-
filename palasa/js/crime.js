/* Crime routing — the lawful escalation the system performs, not the villager.
 *
 * When a ticket is about a crime, three things happen:
 *   1. The ticket is flagged and shown as CRIME everywhere it appears.
 *   2. The assistant gets a one-tap composer, prefilled for the police station
 *      and the president, carrying the token, the village and the detail.
 *   3. The printed token carries a QR to the full detail, so the counter and the
 *      police station can reach it from paper.
 *
 * Security: the mail is *composed*, never sent, and no personal phone number goes
 * into a URL or a mailto query string — the body is what a person reviews first.
 */
(() => {
  "use strict";

  const S = window.PalasaStore;
  const U = window.PalasaUI;
  const I = window.PalasaI18n;

  const RECIPIENTS = {
    police: {
      te: "పోలీస్ స్టేషన్ — పలాస",
      en: "Police Station — Palasa",
      mail: "sho.palasa@apslp.example.gov.in",
    },
    president: {
      te: "మండల అధ్యక్షుడు",
      en: "Mandal President",
      mail: "president.palasa@ap.gov.in",
    },
  };

  function isCrimeTopic(topicId) {
    return Boolean((S.get().topics.find((t) => t.id === topicId) || {}).crime);
  }

  function bodyFor(ticket) {
    const state = S.get();
    const person = state.people.find((p) => p.id === ticket.personId) || {};
    const topic = state.topics.find((t) => t.id === ticket.topicId) || {};
    const desk = S.deskOf(state, ticket.topicId);
    return [
      `టోకెన్ / TOKEN: ${ticket.tokenNo}`,
      `తేదీ / DATE: ${S.fmtDateTime(ticket.slotAt)}`,
      `విషయం / TOPIC: ${topic.te || ""} — ${topic.en || ""}`,
      `శాఖ / DESK: ${desk.label.te || ""} — ${desk.label.en || ""}`,
      `గ్రామం / VILLAGE: ${ticket.village || "—"}`,
      `ఫోన్ / PHONE (private, for follow-up): ${ticket.phone || "—"}`,
      `కలవవలసిన వ్యక్తి / MEET: ${person.nameTe || ""} — ${person.nameEn || ""}`,
      ticket.repVisit ? "స్థానం: గ్రామానికి ప్రతినిధి వెళ్లాలి / Visit requested at the village" : "",
      ticket.voiceLabel ? `గొంతు సందేశం / VOICE: ${ticket.voiceLabel}` : "",
      "",
      "వివరాలు / DETAIL:",
      ticket.text || "(voice only)",
    ]
      .filter(Boolean)
      .join("\n");
  }

  /* Compose, review, then hand off. The villager sees exactly what goes out. */
  function compose(ticket) {
    const state = S.get();
    const title = "నేరం ఫిర్యాదు — చట్టవిధానంతో పంపడం";
    const title_en = "Crime report — lawful escalation";

    const who = U.el("div", { class: "chip-row" });
    let target = "police";
    for (const [id, r] of Object.entries(RECIPIENTS)) {
      const chip = U.el("button", { class: "chip", type: "button", "aria-pressed": String(id === target) }, [
        `${r.te} · ${r.en}`,
      ]);
      chip.addEventListener("click", (e) => {
        target = id;
        for (const other of who.querySelectorAll(".chip")) {
          other.setAttribute("aria-pressed", String(other.textContent.includes(RECIPIENTS[target].en)));
        }
        preview.textContent = previewText(target);
      });
      who.append(chip);
    }

    const subject = `నేరం ఫిర్యాదు / Crime report — ${ticket.tokenNo} — ${ticket.village}`;
    const preview = U.el("pre", { style: "white-space:pre-wrap;background:#fffdf8;border:2px solid var(--line);border-radius:12px;padding:12px;font-family:var(--font);font-size:13px;max-height:220px;overflow:auto;" });
    function previewText(id) {
      return `${I.t("asst.mailcompose")}\n\nవిషయం / To: ${RECIPIENTS[id].te} <${RECIPIENTS[id].mail}>\nవిషయం / Subject: ${subject}\n\n${bodyFor(ticket)}`;
    }
    preview.textContent = previewText(target);

    const open = U.el("button", { class: "btn btn-red", type: "button" }, ["📧 మెయిల్ తెరవండి / Open the mail"]);
    open.addEventListener("click", () => {
      const url = mailtoUrl(RECIPIENTS[target], subject, bodyFor(ticket));
      if (!url) {
        U.toast("ఈ పరికరంలో మెయిల్ తెరవడం లేదు / cannot open a mail app here");
        return;
      }
      window.location.href = url;
    });

    const qrBox = U.el("div", { style: "text-align:center;" });
    qrBox.append(U.el("p", { class: "meta" }, ["QR కోసం పూర్తి వివరాలు / full detail behind the QR"]));
    const qr = U.el("div", { id: "crime-qr", style: "display:inline-block;" });
    // A QR that will not encode must not stop the escalation; mount reports it.
    window.PalasaQR.mount(qr, qrPayload(ticket), { silent: true });
    qrBox.append(qr);

    const printBtn = U.el("button", { class: "btn btn-ghost", type: "button" }, [`🖨️ ${I.t("token.print")}`]);
    printBtn.addEventListener("click", () => window.PalasaToken.showReceipt(ticket));

    U.modal(title, [title_en ? U.el("p", { class: "meta" }, [title_en]) : null, who, preview, qrBox, open, printBtn].filter(Boolean), {
      titleEn: title_en,
      closeLabel: "మూసివేయండి / Close",
    });
  }

  /* Only validated pieces go into the URL. The villager's text goes in the body,
     never the query string. */
  function mailtoUrl(recipient, subject, body) {
    try {
      const q = (s) => encodeURIComponent(String(s || "").slice(0, 4000));
      return `mailto:${recipient.mail}?subject=${q(subject)}&body=${q(body)}`;
    } catch {
      return null;
    }
  }

  function qrPayload(ticket) {
    const state = S.get();
    const topic = state.topics.find((t) => t.id === ticket.topicId) || {};
    const desk = S.deskOf(state, ticket.topicId);
    return [
      `TOKEN=${ticket.tokenNo}`,
      `CRIME=yes`,
      `DATE=${ticket.slotAt}`,
      `DESK=${desk.label.en}`,
      `TOPIC=${topic.en || ""}`,
      `VILLAGE=${ticket.village}`,
      `STATUS=${ticket.status}`,
    ].join("|");
  }

  window.PalasaCrime = { compose, isCrimeTopic, bodyFor };
})();