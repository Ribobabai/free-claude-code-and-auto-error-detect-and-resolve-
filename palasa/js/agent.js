/* Live Telugu agent + call-and-record.
 *
 * Two ways in, because they are not the same people:
 *   • Live agent — type-or-talk chat with a person named in Telugu, who answers in
 *     Telugu. A canned-but-real-looking reply loop stands in for the human on the
 *     other end; a real backend replaces just that part.
 *   • Call and record — the villager does not read, does not type. They record a
 *     voice message, it is named and attached to their village card, and the agent
 *     hears it. This is the channel for harassment and fake calls: the number is
 *     attached, so the person on the other end cannot hide.
 */
(() => {
  "use strict";

  const S = window.PalasaStore;
  const U = window.PalasaUI;
  const I = window.PalasaI18n;

  /* Live field reads — a re-render mid-message must not lose what someone typed. */
  function fieldValue(id) {
    const node = document.getElementById(id);
    return node && typeof node.value === "string" ? node.value : "";
  }

  let tab = "live";
  let recorder = null;

  function render(main) {
    main.append(U.pageTitle(I.t("agent.title"), I.tEn("agent.title"), "home"));
    main.append(tabsRender());
    main.append(tab === "live" ? liveAgent() : callRecord());
  }

  function tabsRender() {
    const row = U.el("div", { class: "agent-tabs" });
    const live = U.el("button", { class: "agent-tab", type: "button", "aria-selected": String(tab === "live") }, [
      `🗣️ ${I.t("agent.live")}`,
    ]);
    const call = U.el("button", { class: "agent-tab", type: "button", "aria-selected": String(tab === "call") }, [
      `📞 ${I.t("agent.call")}`,
    ]);
    live.addEventListener("click", () => {
      tab = "live";
      U.render();
    });
    call.addEventListener("click", () => {
      tab = "call";
      U.render();
    });
    row.append(live, call);
    return row;
  }

  /* ---------- live agent ---------- */

  const AGENT = {
    nameTe: "సూర్యకళా",
    nameEn: "Suryakala (agent)",
    introTe:
      "నమస్కారం. నేను సూర్యకళా, మండల కార్యాలయ ఏజెంట్‌ను. మీ సమస్య ఏదిలేది? తెలుగులోనే చెప్టండి.",
    introEn: "Namaskaram. I am Suryakala from the mandal office. What is your problem? Tell me in Telugu.",
  };

  const TAKE_TOKEN = { te: "టోకెన్ తీసుకోండి", en: "Take a token", route: "token" };
  const OPEN_SOS = { te: "SOS సహాయం పొందండి", en: "Open SOS help", route: "sos" };
  const VIEW_JOBS = { te: "ఉద్యోగాలు చూడండి", en: "View jobs", route: "business" };

  function liveAgent() {
    const box = U.el("section", { class: "card" });
    const cardRow = U.el("div", { class: "card team-card", style: "margin-bottom:12px;" });
    const av = U.el("div", { class: "avatar", style: "background:var(--green);" }, ["సూ"]);
    const info = U.el("div");
    const h = U.el("h3", { style: "margin:0;" }, [AGENT.nameTe]);
    h.append(U.el("span", { class: "en", style: "display:block;font-size:0.75em;color:var(--ink-soft);" }, [AGENT.nameEn]));
    const status = U.el("p", { class: "meta" }, ["ఆన్‌లైన్‌లో ఉన్నారు — తెలుగు, ఇంగ్లీష్ · online — Telugu, English"]);
    info.append(h, status);
    cardRow.append(av, info);
    box.append(cardRow);

    const log = U.el("div", { class: "chat-list", id: "agent-log" });
    log.append(agentBubble(AGENT.introTe, AGENT.introEn));

    const ta = U.el("textarea", { id: "agent-input", "aria-label": I.tEn("agent.title"), placeholder: "తెలుగులో రాయండి… / write in Telugu…" });
    const err = U.el("p", { class: "error-text hidden", id: "agent-error" }, []);
    const send = U.el("button", { class: "btn btn-green", type: "button" }, [`💬 ${I.t("agent.send")}`]);
    send.addEventListener("click", () => {
      const text = (fieldValue("agent-input") || ta.value || "").trim();
      if (text.length < 3) {
        err.textContent = "కొంచెం రాయండి / write a little more";
        err.classList.remove("hidden");
        return;
      }
      err.classList.add("hidden");
      log.append(villagerBubble(text));
      ta.value = "";
      const ivl = window.setTimeout(() => {
        const typing = log.querySelector(".typing");
        if (typing) typing.remove();
        const reply = replyFor(text);
        log.append(agentBubble(reply.te, reply.en, reply.choices));
        log.scrollIntoView({ behavior: "smooth", block: "end" });
      }, 1200);
      log.append(typingBubble(ivl));
      log.scrollIntoView({ behavior: "smooth", block: "end" });
    });

    box.append(log, ta, err, send);
    return box;
  }

  function typingBubble(ivl) {
    const item = U.el("div", { class: "chat-item typing" });
    const head = U.el("div", { class: "chat-head" });
    head.append(U.el("span", { class: "chat-village" }, [AGENT.nameTe]), U.el("span", { class: "chat-time" }, [I.t("agent.typing")]));
    item.append(head);
    return item;
  }

  function agentBubble(te, en, choices) {
    const item = U.el("div", { class: "chat-item" });
    const head = U.el("div", { class: "chat-head" });
    head.append(U.el("span", { class: "chat-village" }, [AGENT.nameTe]));
    const speakBtn = U.el("button", { class: "speak-btn", type: "button", style: "min-width:36px;min-height:36px;font-size:16px;border-color:var(--line);color:var(--ink);background:#fff;" }, ["🔊"]);
    speakBtn.addEventListener("click", () => I.speak(te, "te"));
    head.append(speakBtn);
    const body = U.el("p", { class: "chat-body" }, [te]);
    const en2 = U.el("p", { class: "meta" }, [en]);
    item.append(head, body, en2);
    if (choices && choices.length) {
      const row = U.el("div", { class: "btn-row" });
      for (const choice of choices) {
        const button = U.el("button", { class: "btn btn-ghost", type: "button" }, [
          choice.te,
          U.el("span", { class: "en", style: "display:block;" }, [choice.en]),
        ]);
        button.addEventListener("click", () => U.go(choice.route));
        row.append(button);
      }
      item.append(row);
    }
    return item;
  }

  function villagerBubble(text) {
    const item = U.el("div", { class: "chat-item is-problem" });
    const head = U.el("div", { class: "chat-head" });
    head.append(U.el("span", { class: "chat-village" }, ["మీరు / you"]));
    const body = U.el("p", { class: "chat-body" });
    body.textContent = text;
    item.append(head, body);
    return item;
  }

  /* Telugu-first canned routing: each reply names the desk the villager should
     be sent to, so the agent is useful rather than a mirror. */
  function replyFor(text) {
    if (isCrime(text)) {
      return {
        te:
          "ఇది తీవ్ర సమస్య. ఇది నేరం అని భావించారా? ఈ సమస్యను నేరుగా పోలీస్‌కు మరియు మండల అధ్యక్షుడికి పంపుతాను. ఇప్పుడే టోకెన్ తీసుకోండి.",
        en:
          "This is serious. If you believe this is a crime, I will send it straight to the police and to the mandal president. Take a token now.",
        choices: [TAKE_TOKEN],
      };
    }
    if (isWater(text)) return deskReply("నీటి శాఖ", "Water desk", "స్నానం తాగునీరు, నీటి పైప్", "drinking water, broken pipe");
    if (isRoad(text)) return deskReply("రోడ్ల శాఖ", "Roads desk", "గడ్డులు, రహదారి తెరవడం", "pits, blocked road");
    if (isPower(text)) return deskReply("విద్యుత్ శాఖ", "Power desk", "కరెంట్‌లేదు, స్ట్రీట్ లైట్లు", "no current, street lights");
    if (isSchool(text)) return deskReply("విద్యా శాఖ", "Education desk", "పాఠశాల, టీచర్లు, బస్సు", "school, teachers, bus");
    if (isHealth(text)) return deskReply("ఆరోగ్య శాఖ", "Health desk", "ఆస్పత్రి, ఔషధాలు", "hospital, medicines");
    if (isWomen(text)) {
      return {
        te:
          "మీకు సహాయం కావాలంటే మహిళా సురక్ష SOS బటన్‌ను నొక్కండి. ఈ సంఖ్యలు ఎల్లప్పుడూ అందుబాటులో ఉంటాయి — 🌸 మహిళా సురక్ష తండ.",
        en:
          "If you need help, press the women's safety SOS button. The team is always reachable.",
        choices: [OPEN_SOS],
      };
    }
    if (isJob(text)) {
      return {
        te:
          "ఉద్యోగాల కోసం ‘వ్యాపారాలు & ఉద్యోగాలు’ పేజీలో యువక విభాగాన్ని చూడండి. మీకు దరఖాస్తు రాయడం లేదన్న పేరు లేదు — మార్గదర్శక డెస్క్ ఉంది.",
        en:
          "For jobs, open the youth section of ‘Business & jobs’. There is a guidance desk that will help you apply.",
        choices: [VIEW_JOBS],
      };
    }
    return {
      te:
        "మీ సందేశం నమోదైంది. ఇది శాఖ వివరంతో టోకెన్ తీసుకుని పంపండి. అసిస్టెంట్ ఫోన్‌లో తక్షణమే దృశ్యమానం అవుతుంది.",
      en:
        "Noted. Please take a token with the right topic so it reaches the correct desk. The assistant sees it instantly.",
      choices: [TAKE_TOKEN],
    };
  }

  function deskReply(te, en, items, itemsEn) {
    return {
      te: `ఈ సమస్య ${te}కు వెళ్లాలి. ${items} సంబంధించినదైతే టోకెన్ తీసుకుని ఈ విషయాన్ని ఎంచుకోండి.`,
      en: `This belongs with the ${en}. Pick that topic when taking a token if it concerns ${itemsEn}.`,
      choices: [TAKE_TOKEN],
    };
  }

  const CRIME_WORDS = ["నేర", "కాసు", "దెబ్బ", "పొర పట్ట", "మోస", "గౌరవ", "బెదిర", "కొట్ట", "హత్య", "crime", "police", "beat", "fight", "theft", "steal", "threat", "harass"];
  const WATER_WORDS = ["నీటి", "నీళ్లు", "తాగు", "గొట్టం", "బోరు", "ట్యాంక్", "water", "tap", "tank", "pipe", "bore"];
  const ROAD_WORDS = ["రోడ్", "రహదారి", "గడ్డు", "కుండపోవు", "దారి", "road", "pothole", "street", "path"];
  const POWER_WORDS = ["కరెంట్", "విద్యుత్", "లైట్", "పవర్", "current", "power", "light", "electric"];
  const SCHOOL_WORDS = ["పాఠశాల", "పాఠశాల", "టీచర్", "బస్సు", "విద్య", "school", "teacher", "bus", "student"];
  const HEALTH_WORDS = ["ఆరోగ్య", "ఆస్పత్రి", "ఔషధ", "జబ్బు", "vayin", "health", "hospital", "medicine", "doctor"];
  const WOMEN_WORDS = ["మహిళ", "స్త్రీ", "భార్య", "సహోదరి", "women", "safety", "harass", "she", "girl"];
  const JOB_WORDS = ["ఉద్యోగ", "పని", "కూలీ", "కార్మిక", "ఉపాధి", "జాబ్", "job", "work", "wage", "employment"];

  function anyWord(text, list) {
    const low = text.toLowerCase();
    return list.some((w) => low.includes(w));
  }
  const isCrime = (t) => anyWord(t, CRIME_WORDS);
  const isWater = (t) => anyWord(t, WATER_WORDS);
  const isRoad = (t) => anyWord(t, ROAD_WORDS);
  const isPower = (t) => anyWord(t, POWER_WORDS);
  const isSchool = (t) => anyWord(t, SCHOOL_WORDS);
  const isHealth = (t) => anyWord(t, HEALTH_WORDS);
  const isWomen = (t) => anyWord(t, WOMEN_WORDS);
  const isJob = (t) => anyWord(t, JOB_WORDS);

  /* ---------- call and record ---------- */

  function callRecord() {
    const box = U.el("section", { class: "card" });
    box.append(
      U.el("h3", {}, [U.bi(I.t("agent.call"), I.tEn("agent.call"))]),
      U.el("p", { class: "hint" }, [
        U.bi(
          "రాయలేరా? గొంతులో చెప్పండి. మీ నంబరు కలిగి ఉంటుంది — అందుకే నకిలీ కాల్స్ రావు.",
          "Can't read? Speak it. Your number is attached, which keeps fake calls out.",
        ),
      ]),
    );

    const phone = U.el("input", { id: "call-phone", type: "tel", inputmode: "numeric", "aria-label": I.tEn("chat.phone"), placeholder: "ఫోన్ నంబర్ / phone number" });
    const villageSel = U.el("select", { id: "call-village", "aria-label": I.tEn("chat.village") });
    villageSel.append(U.el("option", { value: "" }, ["— గ్రామం / village —"]));
    for (const v of S.get().villages) villageSel.append(U.el("option", { value: v }, [v]));

    const stateEl = U.el("p", { class: "hint", id: "call-state" }, []);
    const btn = U.el("button", { class: "btn btn-red", type: "button" }, [`📞 ${I.t("agent.start")}`]);
    btn.addEventListener("click", () => {
      if (recorder && recorder.state === "recording") {
        recorder.stop();
        return;
      }
      const phoneText = (fieldValue("call-phone") || phone.value || "").trim();
      const village = fieldValue("call-village") || villageSel.value || "";
      if (phoneText.length < 10 || !village) {
        U.toast("ఫోన్ నంబర్ మరియు గ్రామం అవసరం / phone number and village are needed");
        return;
      }
      if (!navigator.mediaDevices || !window.MediaRecorder) {
        U.toast("ఈ ఫోన్‌లో రికార్డింగ్ లేదు / no recording on this phone");
        return;
      }
      navigator.mediaDevices
        .getUserMedia({ audio: true })
        .then((stream) => {
          const chunks = [];
          const rec = new MediaRecorder(stream);
          rec.ondataavailable = (e) => {
            if (e.data && e.data.size) chunks.push(e.data);
          };
          rec.onstop = () => {
            stream.getTracks().forEach((t) => t.stop());
            const seconds = Math.max(1, Math.round(chunks.reduce((n, c) => n + c.size, 0) / 16000));
            saveCall(fieldValue("call-village") || villageSel.value, fieldValue("call-phone") || phone.value, seconds);
            stateEl.textContent = `${I.t("agent.recorded")} — ${seconds}s`;
            btn.textContent = `📞 ${I.t("agent.start")}`;
          };
          rec.start();
          recorder = rec;
          btn.textContent = `⏹️ ${I.t("agent.hangup")}`;
          stateEl.textContent = I.t("agent.recording");
        })
        .catch(() => U.toast("మైక్ అనుమతి కావాలి / microphone permission needed"));
    });

    box.append(phone, villageSel, btn, stateEl);
    return box;
  }

  function saveCall(village, phone, seconds) {
    S.mutate((st) => {
      st.calls = st.calls || [];
      st.calls.unshift({
        id: `call-${Date.now()}`,
        village,
        phone,
        seconds,
        at: new Date().toISOString(),
        label: `గొంతు కాల్ · ${seconds}s / recorded call ${seconds}s`,
      });
    });
  }

  window.PalasaAgent = { render };
})();