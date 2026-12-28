/* Phase 2 integration-ready preview, clearly separated from live services. */
(() => {
  "use strict";

  const U = window.PalasaUI;
  const I = window.PalasaI18n;

  const MODULES = [
    { id: "branding", icon: "🎨", key: "phase2.command", status: "Preview" },
    { id: "telugu", icon: "అ", key: "phase2.command", status: "Preview" },
    { id: "command", icon: "📊", key: "phase2.command", status: "Preview" },
    { id: "identity", icon: "🪪", key: "phase2.identity", status: "Integration-ready" },
    { id: "discussion", icon: "💬", key: "phase2.discussion", status: "Preview" },
    { id: "ai", icon: "🤖", key: "phase2.ai", status: "Preview" },
    { id: "emergency", icon: "🚑", key: "phase2.emergency", status: "Integration-ready" },
    { id: "healthcare", icon: "🏥", key: "phase2.healthcare", status: "Integration-ready" },
    { id: "education", icon: "📚", key: "phase2.education", status: "Integration-ready" },
    { id: "admin", icon: "🏛️", key: "phase2.admin", status: "Integration-ready" },
    { id: "ratings", icon: "⭐", key: "phase2.ratings", status: "Preview" },
    { id: "volunteer", icon: "🤝", key: "phase2.volunteer", status: "Preview" },
    { id: "ai-admin", icon: "🧠", key: "phase2.ai", status: "Integration-ready" },
    { id: "performance", icon: "📈", key: "phase2.performance", status: "Preview" },
    { id: "assistant", icon: "🗂️", key: "phase2.admin", status: "Integration-ready" },
    { id: "legal", icon: "⚖️", key: "phase2.legal", status: "Draft" },
    { id: "offline", icon: "📶", key: "phase2.offline", status: "Preview" },
    { id: "themes", icon: "🌈", key: "phase2.command", status: "Preview" },
    { id: "qa", icon: "✅", key: "phase2.integrations", status: "Preview" },
    { id: "analytics", icon: "📉", key: "phase2.command", status: "Integration-ready" },
    { id: "audit", icon: "🔐", key: "phase2.admin", status: "Integration-ready" },
    { id: "deployment", icon: "🚀", key: "phase2.integrations", status: "Integration-ready" },
    { id: "data-protection", icon: "🛡️", key: "phase2.legal", status: "Draft" },
  ];

  let selected = "command";

  function renderVcc(main) {
    const heading = U.el("h2", { class: "vcc-heading" }, [I.t("phase2.title")]);
    heading.append(U.el("span", { class: "en", style: "display:block;" }, [I.tEn("phase2.title")]));
    main.append(heading);
    const notice = U.el("div", { class: "phase2-notice" }, [
      U.el("strong", {}, [I.t("phase2.notice")]),
      U.el("span", { class: "en", style: "display:block;" }, [I.tEn("phase2.notice")]),
    ]);
    const grid = U.el("div", { class: "vcc-grid" });
    for (const item of MODULES) {
      const button = U.el("button", {
        class: "vcc-module",
        type: "button",
        dataset: { module: item.id },
        "aria-pressed": String(item.id === selected),
      }, [
        U.el("span", { class: "phase2-icon" }, [item.icon]),
        U.el("strong", {}, [I.t(item.key)]),
        U.el("span", { class: "en" }, [I.tEn(item.key)]),
        U.el("small", {}, [item.status]),
      ]);
      button.addEventListener("click", () => {
        selected = item.id;
        U.render();
      });
      grid.append(button);
    }
    const detail = U.el("section", { class: "phase2-detail" });
    renderDetail(detail, selected);
    main.append(notice, grid, detail);
  }

  function render(main) {
    main.append(U.pageTitle(I.t("phase2.title"), I.tEn("phase2.title"), "home"));
    renderVcc(main);
  }

  function renderDetail(mount, id) {
    const item = MODULES.find((entry) => entry.id === id) || MODULES[0];
    mount.append(
      U.el("h2", {}, [I.t(item.key)]),
      U.el("p", { class: "en" }, [I.tEn(item.key)]),
      U.el("p", { class: "hint" }, [`Status: ${item.status}. This is a preview only; live credentials and backend approval are required.`]),
    );

    if (id === "identity" && window.PalasaVccForms) PalasaVccForms.render("resident_registration", mount);
    else if (id === "discussion" && window.PalasaVccForms) PalasaVccForms.render("discussion_thread", mount);
    else if (id === "ai") renderAI(mount);
    else if (id === "emergency" && window.PalasaVccForms) PalasaVccForms.render("emergency_request", mount);
    else if (id === "healthcare" && window.PalasaVccForms) PalasaVccForms.render("appointment", mount);
    else if (id === "education" && window.PalasaVccForms) PalasaVccForms.render("education_complaint", mount);
    else if (id === "ratings" && window.PalasaVccForms) PalasaVccForms.render("official_rating", mount);
    else if (id === "volunteer" && window.PalasaVccForms) PalasaVccForms.render("volunteer_assignment", mount);
    else if (id === "performance" && window.PalasaVccForms) PalasaVccForms.render("performance_record", mount);
    else if (id === "admin" || id === "assistant" || id === "audit") renderAdmin(mount);
    else if (id === "legal" || id === "data-protection") renderLegal(mount);
    else if (id === "offline") renderOffline(mount);
    else renderIntegrationReady(mount, id);
  }

  function resultBox(mount, text) {
    const box = U.el("p", { class: "phase2-result", role: "status" }, [text]);
    mount.append(box);
    return box;
  }

  function renderIdentity(mount) {
    const label = U.el("label", { class: "phase2-check" });
    const consent = U.el("input", { type: "checkbox" });
    label.append(consent, U.el("span", {}, [I.t("phase2.consent"), U.el("span", { class: "en", style: "display:block;" }, [I.tEn("phase2.consent")])]));
    const button = U.el("button", { class: "btn btn-primary", type: "button" }, [I.t("phase2.register")]);
    button.addEventListener("click", () => {
      if (!consent.checked) return U.toast("Consent required / సమ్మతి అవసరం");
      resultBox(mount, "Preview registration created locally. No Aadhaar, OTP, biometric or real account was created.");
    });
    mount.append(label, button);
  }

  function renderDiscussion(mount) {
    const input = U.el("textarea", { "aria-label": "Preview discussion", placeholder: "Village development suggestion…" });
    const button = U.el("button", { class: "btn btn-primary", type: "button" }, [I.t("phase2.post")]);
    button.addEventListener("click", () => {
      const text = input.value.trim();
      if (text.length < 4) return U.toast("Write a little more / మరికొంచెం రాయండి");
      resultBox(mount, `Preview thread posted anonymously: ${text}`);
    });
    mount.append(input, button);
  }

  function renderAI(mount) {
    const input = U.el("input", { type: "text", "aria-label": "Preview Telugu or English question", placeholder: "తెలుగులో లేదా Englishలో అడగండి" });
    const button = U.el("button", { class: "btn btn-primary", type: "button" }, [I.t("phase2.ask")]);
    button.addEventListener("click", () => {
      const text = input.value.trim();
      if (!text) return U.toast("Question required / ప్రశ్న అవసరం");
      const lower = text.toLowerCase();
      let response = "Preview assistant: I can guide you to token booking, village information, healthcare or emergency options.";
      if (lower.includes("token") || text.includes("టోకెన్")) response = "Preview assistant: Open Token Booking, select a representative and topic, then submit a short problem.";
      if (lower.includes("health") || text.includes("ఆరోగ్య")) response = "Preview assistant: Open Healthcare for a verified-centre directory or appointment preview.";
      resultBox(mount, response);
    });
    mount.append(input, button);
  }

  function renderEmergency(mount) {
    const consent = U.el("input", { type: "checkbox" });
    const label = U.el("label", { class: "phase2-check" }, [consent, U.el("span", {}, ["Consent to save a local preview request / స్థానిక ప్రివ్యూ అభ్యర్థనకు సమ్మతి"])]);
    const button = U.el("button", { class: "btn btn-red", type: "button" }, [I.t("phase2.save")]);
    button.addEventListener("click", async () => {
      if (!consent.checked) return U.toast("Consent required / సమ్మతి అవసరం");
      const queue = window.PalasaOfflineQueue;
      if (!queue) return U.toast("Offline queue unavailable");
      try {
        await queue.save({
          id: `preview-${Date.now()}`,
          type: "ambulance-preview",
          timestamp: new Date().toISOString(),
          consent: true,
          status: "pending-local",
        });
        resultBox(mount, "Saved locally in IndexedDB. No ambulance was contacted and no dispatch is claimed.");
      } catch {
        resultBox(mount, "IndexedDB unavailable. Use the official emergency calling option shown in the existing Ambulance screen.");
      }
    });
    mount.append(label, button);
  }

  function renderHealthcare(mount) {
    const center = U.el("select", {}, [
      U.el("option", { value: "verified-center" }, ["Verified centre — details pending"]),
      U.el("option", { value: "sample-center" }, ["Sample centre — preview only"]),
    ]);
    const date = U.el("input", { type: "date" });
    const time = U.el("input", { type: "time" });
    const button = U.el("button", { class: "btn btn-primary", type: "button" }, [I.t("phase2.book")]);
    button.addEventListener("click", () => {
      if (!date.value || !time.value) return U.toast("Date and time required");
      resultBox(mount, `Preview appointment reference: MH-${Date.now().toString().slice(-6)}. No real centre or payment is connected.`);
    });
    mount.append(center, date, time, button);
  }

  function renderEducation(mount) {
    const category = U.el("select", {}, [
      U.el("option", { value: "bullying" }, ["Bullying / బెదిరింపు"]),
      U.el("option", { value: "harassment" }, ["Harassment / హింస"]),
      U.el("option", { value: "school" }, ["School difficulty / పాఠశాల సమస్య"]),
    ]);
    const text = U.el("textarea", { placeholder: "Private preview complaint…" });
    const button = U.el("button", { class: "btn btn-primary", type: "button" }, [I.t("phase2.submit")]);
    button.addEventListener("click", () => {
      if (text.value.trim().length < 4) return U.toast("Complaint details required");
      resultBox(mount, `Preview safeguarding reference: EDU-${Date.now().toString().slice(-6)}. This is not a live child-protection case.`);
    });
    mount.append(category, text, button);
  }

  function renderRatings(mount) {
    const row = U.el("div", { class: "star-row" });
    let rating = 0;
    for (let star = 1; star <= 5; star++) {
      const button = U.el("button", { class: "star", type: "button", "aria-label": `${star} stars` }, ["★"]);
      button.addEventListener("click", () => {
        rating = star;
        for (const item of row.querySelectorAll(".star")) item.classList.toggle("active", Number(item.dataset.star) <= star);
      });
      button.dataset.star = String(star);
      row.append(button);
    }
    const save = U.el("button", { class: "btn btn-primary", type: "button" }, [I.t("phase2.rate")]);
    save.addEventListener("click", () => {
      if (!rating) return U.toast("Select a star rating");
      resultBox(mount, `Preview rating: ${rating}/5. Live verified transaction linkage is not connected.`);
    });
    mount.append(row, save);
  }

  function renderVolunteer(mount) {
    const select = U.el("select", {}, [
      U.el("option", { value: "healthcare" }, ["Healthcare"]),
      U.el("option", { value: "education" }, ["Education"]),
      U.el("option", { value: "agriculture" }, ["Agriculture"]),
      U.el("option", { value: "grievance" }, ["Public grievance"]),
    ]);
    const button = U.el("button", { class: "btn btn-primary", type: "button" }, [I.t("phase2.assign")]);
    button.addEventListener("click", () => {
      resultBox(mount, `Preview routing: ${select.value} → designated lead → authorized official. Live assignment requires server-side authorization.`);
    });
    mount.append(select, button);
  }

  function renderPerformance(mount) {
    const completed = U.el("input", { type: "number", min: "0", value: "49", "aria-label": "Completed eligible tasks" });
    const due = U.el("input", { type: "number", min: "1", value: "100", "aria-label": "Total eligible tasks" });
    const button = U.el("button", { class: "btn btn-primary", type: "button" }, [I.t("phase2.calculate")]);
    button.addEventListener("click", () => {
      const score = Math.round((Number(completed.value) / Number(due.value)) * 100);
      resultBox(mount, `Calculated score: ${score}%. Human review is required before any performance action.`);
    });
    mount.append(completed, due, button);
  }

  function renderAdmin(mount) {
    const roles = ["Mandal Assistant", "Village President", "Designated Official", "Volunteer Lead", "Healthcare Management", "Safeguarding Reviewer", "Citizen"];
    const list = U.el("ul", { class: "role-list" });
    for (const role of roles) list.append(U.el("li", {}, [role]));
    mount.append(U.el("p", {}, ["Least-privilege role separation is shown here. Sensitive actions require server-side authorization, MFA and audit logs."]), list);
  }

  function renderLegal(mount) {
    const policies = [
      "Terms and Conditions", "Privacy Policy", "Resident Consent", "Retention Policy",
      "Emergency Disclaimer", "Healthcare Appointment Policy", "Child Safeguarding",
      "Women's Safety Confidentiality", "Code of Conduct", "AI Disclosure",
      "Rating and Review Policy", "Complaint and Appeal", "Breach Response",
      "Third-Party Agreement", "Data Access and Authorization",
    ];
    const list = U.el("ul", { class: "policy-list" });
    for (const policy of policies) list.append(U.el("li", {}, [policy]));
    mount.append(U.el("p", { class: "hint" }, ["Draft-only list. Qualified Indian legal review is required before real sensitive data collection."]), list);
  }

  function renderOffline(mount) {
    const online = navigator.onLine;
    mount.append(
      U.el("p", {}, [`Current browser status: ${online ? "Online" : "Offline"}`]),
      U.el("p", { class: "hint" }, ["Service Worker, Web App Manifest, cached core assets, IndexedDB queue and background sync are integration-ready."]),
    );
  }

  function renderIntegrationReady(mount, id) {
    const descriptions = {
      branding: "Original local logo and village scene assets are previewed in the shared header and background.",
      telugu: "Centralized Telugu/English dictionary with Andhra Telugu review workflow.",
      command: "Demo statistics, milestone policy and weekly calendar are shown without real analytics.",
      themes: "Sector themes are defined through reusable CSS variables and module classes.",
      qa: "The original Phase 1 suites remain the regression gate; Phase 2 preview tests are added.",
      analytics: "Privacy-respecting backend analytics contract required.",
      deployment: "Static preview can run locally; production requires backend, HTTPS, secrets and legal review.",
    };
    mount.append(U.el("p", {}, [descriptions[id] || "Integration-ready module preview."]));
  }

  window.PalasaPhase2 = { render, renderVcc };
})();
