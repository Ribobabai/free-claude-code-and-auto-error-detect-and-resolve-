/* The leader's assistant console.
 *
 * This is the seat the president's helper sits in. From here they:
 *   • set the times the president will be in and around,
 *   • see requests land (with a phone buzz, exactly like a message arriving),
 *   • allot a token and a slot, or send a representative to the village,
 *   • push a complaint forward: open → in progress → done, which the villager and
 *     the whole village see on the board,
 *   • compose and print the POS token, and escalate crime to police + president.
 *
 * SOS requests never appear on the public board — they appear here and only on
 * the team's side.
 */
(() => {
  "use strict";

  const S = window.PalasaStore;
  const U = window.PalasaUI;
  const I = window.PalasaI18n;

  let tab = "requests";
  /* `seen` is mutable console state: it is replaced wholesale whenever the
     screen is drawn, and again on reset. */
  let seen = new Set();
  let availDays = { 0: true, 2: true, 4: true };
  let suppressing = false;

  function render(main) {
    const auth = window.PalasaAdminAuth;
    const location = window.PalasaLocation;
    if (auth && location && location.hasSelection() && !auth.isAuthorizedFor(location.get())) {
      main.append(U.pageTitle(I.t("asst.title"), I.tEn("asst.title"), "home"));
      const card = U.el("section", { class: "card" });
      card.append(
        U.el("h3", {}, ["Sign-in required / ప్రవేశం అవసరం"]),
        U.el("p", {}, ["This location-scoped assistant console requires the demo sign-in."]),
        U.el("button", { class: "btn btn-primary", type: "button", onclick: () => U.go("admin-signin") }, ["Go to sign-in / ప్రవేశానికి వెళ్లండి"]),
      );
      main.append(card);
      return;
    }
    main.append(U.pageTitle(I.t("asst.title"), I.tEn("asst.title"), "home"));
    main.append(badge(), tabsRender());

    // Mark everything currently on screen as seen so a new request is the only
    // thing that buzzes.
    const state = S.get();
    seen = new Set(state.tickets.map((t) => t.id));

    if (tab === "requests") main.append(requests());
    else if (tab === "availability") main.append(availability());
    else if (tab === "sos") main.append(sosList());
  }

  function badge() {
    const state = S.get();
    const unread = state.tickets.length - seen.size;
    const wrap = U.el("div", { style: "display:flex;align-items:center;gap:8px;margin-bottom:10px;flex-wrap:wrap;" });
    wrap.append(U.el("span", { class: "console-badge" }, [`🔐 ${I.t("asst.title")}`]));
    if (unread > 0) {
      wrap.append(U.el("span", { class: "pill pill-open" }, [`${unread} కొత్త / new`]));
    }
    const reset = U.el("button", { class: "btn btn-ghost", type: "button", style: "width:auto;min-height:40px;font-size:13px;padding:6px 12px;margin-left:auto;" }, [
      `♻️ ${I.t("common.reset")}`,
    ]);
    reset.addEventListener("click", () => {
      if (window.confirm("డెమో డేటాను మళ్లీ మొదలు పెట్టాలా? / Reset the demo data?")) {
        S.resetAll();
        seen = new Set();
        U.render();
      }
    });
    wrap.append(reset);
    return wrap;
  }

  function tabsRender() {
    const row = U.el("div", { class: "board-filters" });
    for (const [id, label] of [
      ["requests", `📥 ${I.t("asst.newreq")}`],
      ["availability", `🕘 ${I.t("asst.availability")}`],
      ["sos", "🆘 రహస్య అభ్యర్థనలు / private SOS"],
    ]) {
      row.append(tabBtn(id, label));
    }
    return row;
  }

  function tabBtn(id, label) {
    const b = U.el("button", { class: "chip", type: "button", "aria-pressed": String(tab === id) }, [label]);
    b.addEventListener("click", () => {
      tab = id;
      U.render();
    });
    return b;
  }

  /* ---------- requests ---------- */

  function requests() {
    const state = S.get();
    const wrap = U.el("div", { class: "stack" });
    const list = state.tickets.filter((t) => t.status !== "done");
    if (!list.length) {
      wrap.append(U.el("div", { class: "empty-state" }, [I.t("asst.empty"), " / ", I.tEn("asst.empty")]));
      return wrap;
    }
    for (const t of list) wrap.append(requestCard(t, state));
    return wrap;
  }

  function requestCard(t, state) {
    const person = state.people.find((p) => p.id === t.personId) || {};
    const topic = state.topics.find((x) => x.id === t.topicId) || {};
    const desk = S.deskOf(state, t.topicId);

    const card = U.el("div", { class: "card request-item buzz" });
    const head = U.el("div", { class: "board-item-top" });
    head.append(
      U.el("span", { class: "pill " + pillClass(t.status) }, [statusText(t.status)]),
      U.el("span", { class: "meta" }, [t.tokenNo]),
      t.crime ? U.el("span", { class: "pill pill-crime" }, ["నేరం / CRIME"]) : null,
      t.repVisit ? U.el("span", { class: "pill pill-work" }, ["గ్రామ ప్రతినిధి / village visit"]) : null,
      U.el("span", { class: "meta", style: "margin-left:auto;" }, [S.timeAgo(t.createdAt)]),
    );

    const detail = U.el("div");
    detail.append(
      U.el("p", { class: "meta" }, [`👤 ${person.nameTe} — ${person.nameEn}`]),
      U.el("p", { class: "meta" }, [`🏷 ${topic.te} — ${topic.en}  ·  🏢 ${desk.label.te} — ${desk.label.en}`]),
      U.el("p", { class: "meta" }, [`📍 ${t.village}  ·  📞 ${t.phone}`]),
      (() => {
        const p = U.el("p", { style: "white-space:pre-wrap;" });
        p.textContent = t.text;
        return p;
      })(),
      (() => {
        const v = U.el("p", { class: "meta" });
        v.textContent = `${t.voiceLabel ? "🎙️ " + t.voiceLabel : ""} · ${S.fmtDateTime(t.slotAt)}`;
        return v;
      })(),
    );

    const row = U.el("div", { class: "btn-row two" });
    row.append(
      actBtn(I.t("asst.allot"), "btn-green", () => allot(t)),
      actBtn(I.t("asst.rep"), "btn-blue", () => sendRep(t)),
    );
    const row2 = U.el("div", { class: "btn-row two" });
    row2.append(
      actBtn(I.t("asst.markwork"), "btn-ghost", () => advance(t, "work")),
      actBtn(I.t("asst.markdone"), "btn-primary", () => advance(t, "done")),
    );
    if (t.crime) {
      const crimeRow = U.el("div", { class: "btn-row" });
      const crimeBtn = U.el("button", { class: "btn btn-red", type: "button" }, [
        `⚖️ ${I.t("asst.mailcompose")}`,
      ]);
      crimeBtn.addEventListener("click", () => {
        if (window.PalasaCrime) window.PalasaCrime.compose(t);
      });
      crimeRow.append(crimeBtn);
      detail.append(crimeRow);
    }
    const printBtn = U.el("button", { class: "btn btn-ghost", type: "button", style: "margin-top:10px;" }, [
      `🖨️ ${I.t("token.print")}`,
    ]);
    printBtn.addEventListener("click", () => window.PalasaToken.showReceipt(t));

    card.append(head, detail, row, row2, printBtn);
    return card;
  }

  function actBtn(label, cls, fn) {
    const b = U.el("button", { class: "btn " + cls, type: "button", style: "font-size:15px;" }, [label]);
    b.addEventListener("click", fn);
    return b;
  }

  function allot(t) {
    advance(t, "work");
    U.toast(`టోకెన్ ${t.tokenNo}: ${S.fmtDateTime(t.slotAt)} · token allotted`);
  }

  function sendRep(t) {
    S.mutate((st) => {
      const hit = st.tickets.find((x) => x.id === t.id);
      if (!hit) return;
      hit.repVisit = true;
      hit.status = "work";
      hit.history.push({
        at: new Date().toISOString(),
        te: "గ్రామానికి ప్రతినిధి పంపబడ్డారు",
        en: "Representative sent to the village",
      });
    });
    U.toast("ప్రతినిధి గ్రామానికి పంపబడ్డారు / A representative is on the way");
    U.render();
  }

  function advance(t, status) {
    S.mutate((st) => {
      const hit = st.tickets.find((x) => x.id === t.id);
      if (!hit) return;
      hit.status = status;
      const word = status === "done" ? { te: "పూర్తైంది", en: "Done" } : { te: "పని మొదలైంది", en: "Work started" };
      hit.history.push({ at: new Date().toISOString(), te: word.te, en: word.en });
    });
    U.render();
  }

  /* ---------- availability ---------- */

  function availability() {
    const state = S.get();
    const wrap = U.el("div", { class: "stack" });
    const box = U.el("section", { class: "card" });
    box.append(
      U.el("h3", {}, [U.bi("అధ్యక్షుడు అందుబాటులో ఉన్న రోజులు", "Days the president is available")]),
      U.el("p", { class: "hint" }, [
        U.bi(
          "ఇవే రోజుల్లోనే టోకెన్‌లు ఇవ్వబడుతాయి.",
          "Tokens are only given for the days ticked here.",
        ),
      ]),
    );
    const row = U.el("div", { class: "chip-row" });
    for (const d of S.dayNames) {
      const on = Boolean(availDays[d.day]);
      const b = U.el("button", { class: "chip", type: "button", "aria-pressed": String(on), dataset: { day: d.day } }, [
        `${d.te} · ${d.en}`,
      ]);
      b.addEventListener("click", () => {
        availDays = { ...availDays, [d.day]: !availDays[d.day] };
        b.setAttribute("aria-pressed", String(Boolean(availDays[d.day])));
      });
      row.append(b);
    }
    box.append(row);
    wrap.append(box);

    const per = U.el("section", { class: "card" });
    per.append(U.el("h3", {}, [U.bi("ప్రతి వ్యక్తి అందుబాటు", "Each person's availability")]));
    for (const p of state.people) {
      per.append(U.el("p", { class: "meta", style: "font-weight:700;" }, [p.nameTe]));
      for (const a of p.availability || []) {
        const day = S.dayNames[a.day] || { te: "", en: "" };
        per.append(U.el("p", { class: "meta" }, [`   ${day.te} · ${day.en} — ${a.from}–${a.to} — ${a.place}`]));
      }
    }
    wrap.append(per);
    return wrap;
  }

  /* ---------- private SOS inbox ---------- */

  function sosList() {
    const state = S.get();
    const wrap = U.el("div", { class: "stack" });
    const box = U.el("section", { class: "card" });
    box.append(
      U.el("h3", {}, [U.bi("రహస్య సహాయ అభ్యర్థనలు", "Private help requests")]),
      U.el("p", { class: "hint" }, [
        U.bi(
          "ఇవి బహిరంగంగా కానీ లెక్కపెట్టబడవు. సభ్యులు మొబైల్‌లో సందేశం పొందుతారు.",
          "Never shown publicly. The team gets these on their phones.",
        ),
      ]),
    );
    if (!state.sos.length) {
      box.append(U.el("div", { class: "empty-state" }, ["ఇప్పటిదే ఏ అభ్యర్థన లేదు", "No requests yet"]));
    }
    for (const s of state.sos) {
      const item = U.el("div", { class: "request-item card" });
      const head = U.el("div", { class: "board-item-top" });
      head.append(
        U.el("span", { class: "pill pill-crime" }, ["🆘 " + (s.status || "new")]),
        U.el("span", { class: "meta" }, [S.timeAgo(s.createdAt)]),
      );
      const body = U.el("p", { style: "white-space:pre-wrap;" });
      body.textContent = s.text;
      const contact = U.el("p", { class: "meta" }, [
        `📍 ${s.village}${s.location ? " · " + s.location : ""}  ·  📞 ${s.phone}${s.name ? "  ·  " + s.name : ""}`,
      ]);
      const actions = U.el("div", { class: "btn-row two" });
      const call = U.el("a", { class: "btn btn-red", href: `tel:${s.phone.replace(/\s/g, "")}` }, [`📞 ${I.t("sos.call")}`]);
      const handled = actBtn("పరిష్కరించబడింది / handled", "btn-green", () => {
        S.mutate((st) => {
          const hit = st.sos.find((x) => x.id === s.id);
          if (hit) hit.status = "handled";
        });
        U.render();
      });
      actions.append(call, handled);
      item.append(head, body, contact, actions);
      box.append(item);
    }
    wrap.append(box);
    return wrap;
  }

  /* ---------- helpers ---------- */

  function pillClass(status) {
    if (status === "done") return "pill-done";
    if (status === "work") return "pill-work";
    return "pill-open";
  }
  function statusText(status) {
    if (status === "done") return I.t("board.filter.done");
    if (status === "work") return I.t("board.filter.work");
    return I.t("board.filter.open");
  }

  /* Phone buzz: when a request arrives in another tab, the villager's view stays
     quiet but the assistant view jolts, as if a message just landed. */
  let buzzing = false;
  S.onChange(() => {
    if (suppressing) return;                     // we caused this change; don't buzz
    const name = (window.location.hash || "").replace("#/", "");
    const state = S.get();
    const fresh = state.tickets.find((t) => !seen.has(t.id));
    if (fresh && name === "assistant" && !buzzing) {
      seen.add(fresh.id);
      buzzing = true;
      phonePop(fresh);
      window.setTimeout(() => {
        buzzing = false;
      }, 4000);
    } else if (fresh) {
      seen.add(fresh.id);
    }
    suppressing = true;
    U.render();
    suppressing = false;
  });

  function phonePop(ticket) {
    const pop = U.el("div", { class: "phone-pop buzz" });
    pop.append(
      U.el("div", {}, [
        U.el("span", { class: "glyph" }, ["📱"]),
        U.el("span", { class: "who" }, [I.t("asst.phonebuzz")]),
      ]),
      U.el("div", { class: "what" }, [`${ticket.tokenNo} · ${ticket.village} — ${I.t("asst.newreq")}`]),
    );
    document.body.append(pop);
    window.setTimeout(() => pop.remove(), 4000);
  }

  window.PalasaAssistant = { render };
})();