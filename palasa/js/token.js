/* Token flow — the heart of the portal.
 *
 * Pick a person → pick a topic → write it or record your voice → village card →
 * token number + date + slot, or a representative visit instead.
 * Renders the 58mm thermal receipt with the QR code.
 */
(() => {
  "use strict";

  const S = window.PalasaStore;
  const U = window.PalasaUI;
  const I = window.PalasaI18n;

  let draft = { personId: null, topicId: null, text: "", voiceLabel: null, repVisit: false };

  /* Field reads go through this, because the page can re-render (a token arriving
     in another tab, a "me too" tap) while someone is halfway through the form. */
  function fieldValue(id) {
    const node = document.getElementById(id);
    return node && typeof node.value === "string" ? node.value : "";
  }

  function render(main) {
    draft = { personId: null, topicId: null, text: "", voiceLabel: null, repVisit: false };
    main.append(U.pageTitle(I.t("token.title"), I.tEn("token.title"), "home"));
    main.append(stepPerson(), stepTopic(), stepProblem(), stepCard(), actions());
  }

  /* ---------- step 1: who ---------- */

  function stepPerson() {
    const state = S.get();
    const wrap = U.el("section", { class: "card" });
    wrap.append(U.el("h3", {}, [U.bi(I.t("token.step1"), I.tEn("token.step1"))]));
    const grid = U.el("div", { class: "person-grid" });
    for (const p of state.people) {
      const btn = U.el(
        "button",
        { class: "person-btn", type: "button", "aria-pressed": "false", dataset: { person: p.id } },
        [
          U.el("div", { class: "avatar", style: `background:${p.color || "#8a2b06"}` }, [monogram(p.nameTe)]),
          U.bi(p.nameTe, p.nameEn),
        ],
      );
      btn.addEventListener("click", () => {
        draft.personId = p.id;
        for (const other of grid.querySelectorAll(".person-btn")) {
          other.setAttribute("aria-pressed", String(other.dataset.person === p.id));
        }
      });
      grid.append(btn);
    }
    wrap.append(grid);
    return wrap;
  }

  /* ---------- step 2: what it is about ---------- */

  function stepTopic() {
    const state = S.get();
    const wrap = U.el("section", { class: "card" });
    wrap.append(U.el("h3", {}, [U.bi(I.t("token.step2"), I.tEn("token.step2"))]));
    const row = U.el("div", { class: "chip-row" });
    for (const t of state.topics) {
      const chip = U.el("button", { class: "chip", type: "button", "aria-pressed": "false", dataset: { topic: t.id } }, [
        `${t.te} · ${t.en}`,
      ]);
      chip.addEventListener("click", () => {
        draft.topicId = t.id;
        for (const other of row.querySelectorAll(".chip")) {
          other.setAttribute("aria-pressed", String(other.dataset.topic === t.id));
        }
      });
      row.append(chip);
    }
    const note = U.el("p", { class: "hint" }, []);
    row.append(note);
    wrap.append(row);
    // Keep the "this complaint goes to" line current as the person taps topics.
    wrap.addEventListener("click", () => {
      if (!draft.topicId) {
        note.textContent = "";
        return;
      }
      const desk = S.deskOf(S.get(), draft.topicId);
      note.textContent = `${I.t("token.deskGoes")}: ${desk.label.te} (${desk.label.en})`;
    });
    return wrap;
  }

  /* ---------- step 3: the problem ---------- */

  function stepProblem() {
    const wrap = U.el("section", { class: "card" });
    wrap.append(U.el("h3", {}, [U.bi(I.t("token.step3"), I.tEn("token.step3"))]));

    const textarea = U.el("textarea", {
      id: "token-text",
      "aria-label": I.tEn("token.write"),
      placeholder: `${I.tEn("token.write")} / ${I.t("token.write")}`,
    });
    textarea.addEventListener("input", () => {
      draft.text = textarea.value;
    });

    const recState = U.el("p", { class: "hint", id: "rec-state" }, []);
    const recBtn = U.el("button", { class: "btn btn-blue", type: "button", id: "token-record" }, [
      `🎙️ ${I.t("token.record")}`,
    ]);
    let rec = null;
    recBtn.addEventListener("click", () => {
      if (rec && rec.state === "recording") {
        rec.stop();
        return;
      }
      startRecording(recBtn, recState, (r) => {
        rec = r;
      });
    });

    const repBox = U.el("label", { class: "hint", style: "display:flex;gap:10px;align-items:flex-start;margin-top:12px;font-weight:600;" });
    const repInput = U.el("input", { type: "checkbox", style: "width:auto;min-width:24px;min-height:24px;" });
    repInput.addEventListener("change", () => {
      draft.repVisit = repInput.checked;
    });
    repBox.append(repInput, U.el("span", {}, [U.bi(I.t("token.cantcome"), I.tEn("token.cantcome"))]));

    wrap.append(textarea, recBtn, recState, repBox);
    return wrap;
  }

  function startRecording(btn, stateEl, onReady) {
    if (!navigator.mediaDevices || !window.MediaRecorder) {
      U.toast("ఈ ఫోన్‌లో రికార్డింగ్ లేదు / no recording on this phone");
      return;
    }
    navigator.mediaDevices
      .getUserMedia({ audio: true })
      .then((stream) => {
        const chunks = [];
        const recorder = new MediaRecorder(stream);
        recorder.ondataavailable = (e) => {
          if (e.data && e.data.size) chunks.push(e.data);
        };
        recorder.onstop = () => {
          stream.getTracks().forEach((t) => t.stop());
          const seconds = Math.max(1, Math.round(chunks.reduce((n, c) => n + c.size, 0) / 16000));
          draft.voiceLabel = `గొంతు సందేశం · ${seconds}s / voice note ${seconds}s`;
          stateEl.textContent = `${I.t("agent.recorded")} — ${draft.voiceLabel}`;
          btn.textContent = `🎙️ ${I.t("token.record")}`;
        };
        recorder.start();
        onReady(recorder);
        btn.textContent = `⏹️ ${I.t("token.stop")}`;
        stateEl.textContent = I.t("agent.recording");
      })
      .catch(() => {
        U.toast("మైక్ అనుమతి కావాలి / microphone permission needed");
      });
  }

  /* ---------- step 4: village card ---------- */

  function stepCard() {
    const state = S.get();
    const wrap = U.el("section", { class: "card" });
    wrap.append(U.el("h3", {}, [U.bi(I.t("token.step4"), I.tEn("token.step4"))]));

    const vill = U.el("select", { id: "token-village", "aria-label": I.tEn("chat.village") });
    vill.append(U.el("option", { value: "" }, ["— గ్రామం / village —"]));
    for (const v of state.villages) vill.append(U.el("option", { value: v }, [v]));

    const phone = U.el("input", { id: "token-phone", type: "tel", inputmode: "numeric", "aria-label": I.tEn("chat.phone"), placeholder: "ఫోన్ నంబర్ / phone number" });
    const lname = U.el("input", { id: "token-lname", "aria-label": "optional" });
    const err = U.el("p", { class: "error-text hidden", id: "token-error" }, []);

    wrap.append(vill, phone, lname, err);
    return wrap;
  }

  /* ---------- submit ---------- */

  function actions() {
    const row = U.el("div", { class: "btn-row" });
    const submit = U.el("button", { class: "btn btn-primary", type: "button", id: "token-submit" }, [
      `🎫 ${I.t("token.submit")}`,
    ]);
    submit.addEventListener("click", submitTicket);
    row.append(submit);
    return row;
  }

  function showError(msg) {
    const err = document.getElementById("token-error");
    if (err) {
      err.textContent = msg;
      err.classList.remove("hidden");
    } else {
      U.toast(msg);
    }
  }

  function submitTicket() {
    const state = S.get();
    const err = document.getElementById("token-error");
    if (err) err.classList.add("hidden");

    if (!draft.personId) return showError(I.t("token.needperson"));
    if (!draft.topicId) return showError(I.t("token.needtopic"));
    const text = (fieldValue("token-text") || draft.text || "").trim();
    if (text.length < 4 && !draft.voiceLabel) return showError(I.t("token.needtext"));

    const village = fieldValue("token-village") || "";
    const phone = fieldValue("token-phone").trim();
    const lname = fieldValue("token-lname").trim();
    if (!village) return showError(I.t("token.needvill"));
    if (phone.length < 10) return showError(I.t("token.needcard"));

    const person = state.people.find((p) => p.id === draft.personId) || state.people[0];
    const desk = S.deskOf(state, draft.topicId);

    S.mutate((st) => {
      const tokenNo = S.nextTokenNo(st);
      const slotAt = nextSlot(st, person);
      const ticket = {
        id: `tk-${tokenNo}`,
        tokenNo,
        personId: person.id,
        topicId: draft.topicId,
        text: text || "(" + (draft.voiceLabel || "voice note") + ")",
        voiceLabel: draft.voiceLabel,
        village,
        phone,
        lname,
        status: "open",
        meToo: [],
        createdAt: new Date().toISOString(),
        slotAt: slotAt.toISOString(),
        crime: Boolean((st.topics.find((t) => t.id === draft.topicId) || {}).crime),
        repVisit: draft.repVisit,
        channel: draft.voiceLabel ? "voice" : "text",
        history: [
          { at: new Date().toISOString(), te: "ఫిర్యాదు నమోదైంది", en: "Complaint registered" },
          { at: new Date().toISOString(), te: `${desk.label.te}కు అప్పగింపబడింది`, en: `Sent to ${desk.label.en}` },
        ],
      };
      st.tickets.unshift(ticket);
      return ticket;
    });

    const fresh = S.get();
    const ticket = fresh.tickets[0];
    showReceipt(ticket);
  }

  /* The next time the chosen person is available, matched against their days.
     If the chosen person has no slot for the next 14 days, fall back to the
     desk so the villager is never left without a date. */
  function nextSlot(state, person) {
    const now = new Date();
    const avail = (person.availability || []).slice().sort((a, b) => a.day - b.day);
    for (let i = 0; i < 21; i++) {
      const d = new Date(now.getTime() + i * 86400000);
      const match = avail.find((a) => a.day === d.getDay());
      if (!match) continue;
      const [fh, fm] = match.from.split(":").map(Number);
      const slot = new Date(d);
      slot.setHours(fh, fm, 0, 0);
      if (slot.getTime() > now.getTime()) return slot;
    }
    const fallback = new Date(now.getTime() + 2 * 86400000);
    fallback.setHours(11, 0, 0, 0);
    return fallback;
  }

  function monogram(name) {
    const first = (name || "").trim().charAt(0);
    return first || "?";
  }

  /* ---------- receipt ---------- */

  function showReceipt(ticket) {
    const state = S.get();
    const person = state.people.find((p) => p.id === ticket.personId) || {};
    const topic = state.topics.find((t) => t.id === ticket.topicId) || {};
    const desk = S.deskOf(state, ticket.topicId);

    const qrPayload = [
      `TOKEN=${ticket.tokenNo}`,
      `DATE=${ticket.slotAt}`,
      `DESK=${desk.label.en}`,
      `TOPIC=${topic.en || ""}`,
      `VILLAGE=${ticket.village}`,
      `STATUS=${ticket.status}`,
    ].join("|");

    const main = document.querySelector("main");
    if (main) {
      main.textContent = "";
      main.append(U.pageTitle(I.t("token.result"), I.tEn("token.result"), "home"));
      main.append(receiptNode(ticket, person, topic, desk, qrPayload));
    }
  }

  function receiptNode(ticket, person, topic, desk, qrPayload) {
    const box = U.el("div", { class: "receipt", id: "receipt" });

    const head = U.el("div", { class: "receipt-head" });
    head.append(
      U.el("div", { class: "org" }, [I.t("app.name")]),
      U.el("div", { class: "small" }, [I.tEn("app.name")]),
      U.el("div", { class: "small" }, ["శ్రీకాకుళం జిల్లా · Srikakulam District"]),
    );

    const tokenLabel = U.el("div", { class: "receipt-token-label" }, [I.t("board.token") + " / TOKEN"]);
    const tokenNo = U.el("div", { class: "receipt-token" }, [ticket.tokenNo]);

    const qr = U.el("div", { class: "receipt-qr", id: "receipt-qr" });
    // mount is the one innerHTML sink in the app: integers this module produced.
    if (!window.PalasaQR.mount(qr, qrPayload)) {
      qr.textContent = "QR failed — token number above is authoritative";
    }

    const lines = U.el("div");
    const line = (k, v) => U.el("div", { class: "receipt-line" }, [U.el("b", {}, [k]), U.el("span", {}, [v])]);
    lines.append(
      line(I.t("board.token") + " / Token", ticket.tokenNo),
      line(I.t("token.step1") + " / Meet", `${person.nameTe} — ${person.nameEn}`),
      line(I.t("token.step2") + " / Topic", `${topic.te} — ${topic.en}`),
      line(I.t("token.deskGoes") + " / Desk", `${desk.label.te} — ${desk.label.en}`),
      line("తేదీ / Date", S.fmtDateTime(ticket.slotAt)),
      line("గ్రామం / Village", ticket.village),
      line("స్థితి / Status", statusWord(ticket.status)),
    );

    const note = U.el("div", { class: "receipt-note" }, [
      ticket.repVisit
        ? "మీరు రాలేనప్పుడు మా ప్రతినిధి మీ గ్రామానికి వస్తారు. / If you cannot come, our representative will visit your village."
        : "దయచేసి ఈ టోకెన్‌ను తీసుకురండి. / Please carry this token.",
    ]);
    const foot = U.el("div", { class: "receipt-foot" }, [
      "QR స్కాన్ చేయండి పూర్తి వివరాల కోసం / Scan the QR for full details",
    ]);

    box.append(head, tokenLabel, tokenNo, qr, lines, note, foot);

    if (ticket.crime) {
      box.append(
        U.el("div", { class: "receipt-note", style: "color:var(--red);font-weight:800;" }, [
          "నేరం / CRIME — ఈ టోకెన్ పోలీస్‌కు మరియు అధ్యక్షుడికు పంపబడుతుంది.",
          "This token is escalated to the police and to the president.",
        ]),
      );
    }

    const row = U.el("div", { class: "btn-row two" }, [
      (() => {
        const b = U.el("button", { class: "btn btn-primary", type: "button" }, [`🖨️ ${I.t("token.print")}`]);
        b.addEventListener("click", () => window.print());
        return b;
      })(),
      (() => {
        const b = U.el("button", { class: "btn btn-ghost", type: "button" }, [`🏠 ${I.t("nav.home")} / Home`]);
        b.addEventListener("click", () => U.go("home"));
        return b;
      })(),
    ]);

    const wrap = U.el("div");
    wrap.append(box, U.el("p", { class: "hint" }, [
      "దీన్ని ఇప్పుడే అసిస్టెంట్ ఫోన్‌లో సందేశం వెళ్లింది. / The assistant's phone just got this request.",
    ]), row);
    return wrap;
  }

  function statusWord(status) {
    if (status === "done") return `${I.tEn("board.filter.done")} / ${I.t("board.filter.done")}`;
    if (status === "work") return `${I.tEn("board.filter.work")} / ${I.t("board.filter.work")}`;
    return `${I.tEn("board.filter.open")} / ${I.t("board.filter.open")}`;
  }

  window.PalasaToken = { render, showReceipt };
})();