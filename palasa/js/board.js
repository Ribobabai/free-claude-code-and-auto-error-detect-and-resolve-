/* Public problem board — every complaint visible with live status and "me too".
 *
 * The board shows no phone numbers and no names. That is deliberate: it is the
 * pressure that makes a mandal office honest, without ever exposing the person
 * who raised it. */
(() => {
  "use strict";

  const S = window.PalasaStore;
  const U = window.PalasaUI;
  const I = window.PalasaI18n;

  let filter = "all";
  // Tracks taps from this browser so a villager is told "once is enough"; the
  // count everyone sees is the stored one.
  const meTooMarks = new Set();

  function meTooLabel(t) {
    const count = (t.meToo || []).length;
    const mine = meTooMarks.has(t.id) ? " · ✔" : "";
    return `${count} ${I.t("board.metoo")}${mine}`;
  }

  function render(main) {
    main.append(U.pageTitle(I.t("board.title"), I.tEn("board.title"), "home"));
    main.append(filters(), list());
  }

  function filters() {
    const row = U.el("div", { class: "board-filters" });
    const opts = [
      ["all", I.t("board.filter.all")],
      ["open", I.t("board.filter.open")],
      ["work", I.t("board.filter.work")],
      ["done", I.t("board.filter.done")],
    ];
    for (const [id, label] of opts) {
      const b = U.el("button", { class: "chip", type: "button", "aria-pressed": String(filter === id) }, [label]);
      b.addEventListener("click", () => {
        filter = id;
        U.render();
      });
      row.append(b);
    }
    return row;
  }

  function list() {
    const state = S.get();
    const items = state.tickets.filter((t) => (filter === "all" ? true : t.status === filter));
    const wrap = U.el("div", { class: "stack", id: "board-list" });
    if (!items.length) {
      wrap.append(U.el("div", { class: "empty-state" }, [I.t("board.empty"), " / ", I.tEn("board.empty")]));
      return wrap;
    }
    for (const t of items) wrap.append(item(t, state));
    return wrap;
  }

  function item(t, state) {
    const topic = state.topics.find((x) => x.id === t.topicId) || {};
    const desk = S.deskOf(state, t.topicId);
    const card = U.el("div", { class: "card board-item" });

    const top = U.el("div", { class: "board-item-top" });
    top.append(
      U.el("span", { class: "pill " + pillClass(t.status) }, [statusText(t.status)]),
      t.crime ? U.el("span", { class: "pill pill-crime" }, ["నేరం / CRIME"]) : null,
      U.el("span", { class: "meta" }, [`${t.tokenNo} · ${t.village}`]),
    );

    const h3 = U.el("h3", {}, [`${topic.te || ""} — ${topic.en || ""}`.replace(/^ — /, "")]);
    const body = U.el("p", { style: "white-space:pre-wrap;margin:6px 0;" });
    body.textContent = t.text;      // user text: textContent only

    const meta = U.el("div");
    meta.append(
      U.el("p", { class: "meta" }, [`${I.t("board.desk")} / Desk: ${desk.label.te} — ${desk.label.en}`]),
      U.el("p", { class: "meta" }, [
        `${I.t("board.desk")} / ${S.fmtDate(t.slotAt)}  ·  ${S.timeAgo(t.createdAt)}`,
      ]),
    );

    const meTooBtn = U.el("button", { class: "me-too-btn", type: "button" }, [
      meTooMarks.has(t.id) ? "✔ " : "＋ ",
      `${meTooLabel(t)}`,
    ]);
    meTooBtn.addEventListener("click", () => {
      if (meTooMarks.has(t.id)) {
        U.toast("ఒకసారి మాత్రమే / once is enough");
        return;
      }
      meTooMarks.add(t.id);
      S.mutate((st) => {
        const hit = st.tickets.find((x) => x.id === t.id);
        if (hit) hit.meToo.push(Date.now() % 100000);
      });
      U.toast("మీ ఆహ్వానం నమోదైంది / your voice is added");
      U.render();
    });

    const history = U.el("ul", { class: "history" });
    for (const h of t.history || []) {
      history.append(U.el("li", {}, [`${S.fmtDate(h.at)} — ${h.te} (${h.en})`]));
    }

    card.append(top, h3, body, meta, meTooBtn, history);
    return card;
  }

  function pillClass(status) {
    if (status === "done") return "pill-done";
    if (status === "work") return "pill-work";
    return "pill-open";
  }

  function statusText(status) {
    if (status === "done") return `${I.t("board.filter.done")}`;
    if (status === "work") return `${I.t("board.filter.work")}`;
    return `${I.t("board.filter.open")}`;
  }

  window.PalasaBoard = { render };
})();