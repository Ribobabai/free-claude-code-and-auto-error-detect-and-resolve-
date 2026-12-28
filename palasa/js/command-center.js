/* Phase 2 village command-centre preview for the homepage. */
(() => {
  "use strict";

  const U = window.PalasaUI;
  const I = window.PalasaI18n;

  const STATS = [
    ["command.visits", "12,480"],
    ["command.unique", "4,860"],
    ["command.residents", "1,248"],
    ["command.active", "312"],
    ["command.month", "47"],
    ["command.completed", "389"],
  ];

  let events = [
    { day: 0, titleTe: "గ్రామ సభ", titleEn: "Village meeting", time: "10:00–12:00", place: "పంచాయతీ భవనం" },
    { day: 1, titleTe: "ఆరోగ్య శిబిరం", titleEn: "Health camp", time: "09:00–13:00", place: "ప్రాథమిక ఆరోగ్య కేంద్రం" },
    { day: 2, titleTe: "రైతు సమావేశం", titleEn: "Farmer meeting", time: "16:00–18:00", place: "గ్రామ చౌక" },
    { day: 3, titleTe: "పాఠశాల భద్రతా సమీక్ష", titleEn: "School safety review", time: "11:00–12:30", place: "పాఠశాల" },
    { day: 4, titleTe: "మండల కార్యాలయ ప్రాప్యత", titleEn: "Mandal office availability", time: "10:00–14:00", place: "పలాస మండల కార్యాలయం" },
    { day: 5, titleTe: "ప్రజా సమస్యల సమీక్ష", titleEn: "Public grievance review", time: "15:00–17:00", place: "గ్రామ సభా మందిరం" },
    { day: 6, titleTe: "సామాజిక అభివృద్ధి పనులు", titleEn: "Community development work", time: "07:00–10:00", place: "గ్రామ మార్గం" },
  ];

  function render(main) {
    const stats = U.el("section", { class: "command-section" });
    stats.append(
      U.el("h2", {}, [U.bi(I.t("command.stats"), I.tEn("command.stats"))]),
      U.el("p", { class: "hint" }, [I.t("command.demo"), U.el("span", { class: "en", style: "display:block;" }, [I.tEn("command.demo")])]),
    );
    const grid = U.el("div", { class: "command-grid" });
    for (const [key, value] of STATS) {
      grid.append(U.el("div", { class: "command-stat", dataset: { stat: key } }, [
        U.el("strong", {}, [value]),
        U.el("span", {}, [I.t(key)]),
        U.el("span", { class: "en" }, [I.tEn(key)]),
      ]));
    }
    grid.append(U.el("div", { class: "command-stat milestone" }, [
      U.el("strong", {}, ["100"]),
      U.el("span", {}, [I.t("command.milestone")]),
      U.el("span", { class: "en" }, [I.tEn("command.milestone")]),
      U.el("small", {}, [I.t("command.milestone.note")]),
    ]));
    stats.append(grid);

    const apiStatus = U.el("p", { class: "vcc-api-status", role: "status" }, ["API status: checking…"]);
    const integrationList = U.el("div", { class: "vcc-integration-list" });
    stats.append(apiStatus, integrationList);

    const calendar = U.el("section", { class: "command-section" });
    calendar.append(
      U.el("h2", {}, [U.bi(I.t("command.calendar"), I.tEn("command.calendar"))]),
      U.el("p", { class: "hint" }, [I.t("command.calendar.note"), U.el("span", { class: "en", style: "display:block;" }, [I.tEn("command.calendar.note")])]),
    );
    const days = U.el("div", { class: "week-tabs" });
    const detail = U.el("div", { class: "week-detail" });
    const names = [
      ["ఆది", "Sun"], ["సోమ", "Mon"], ["మంగళ", "Tue"], ["బుధ", "Wed"],
      ["గురు", "Thu"], ["శుక్ర", "Fri"], ["శని", "Sat"],
    ];
    function show(day) {
      detail.textContent = "";
      const event = events.find((item) => item.day === day) || events[0];
      detail.append(
        U.el("strong", {}, [event.titleTe]),
        U.el("span", { class: "en", style: "display:block;" }, [event.titleEn]),
        U.el("p", {}, [`${event.time} · ${event.place}`]),
      );
      for (const button of days.querySelectorAll(".week-tab")) {
        button.setAttribute("aria-pressed", String(Number(button.dataset.day) === day));
      }
    }
    for (let day = 0; day < 7; day++) {
      const button = U.el("button", {
        class: "week-tab",
        type: "button",
        dataset: { day: String(day) },
        "aria-pressed": "false",
      }, [`${names[day][0]} / ${names[day][1]}`]);
      button.addEventListener("click", () => show(day));
      days.append(button);
    }
    calendar.append(days, detail);
    show(new Date().getDay());
    main.append(stats, calendar);
    refreshApi(stats, calendar, apiStatus, integrationList);
  }

  async function refreshApi(stats, calendar, statusNode, integrationList) {
    if (!window.PalasaApi) {
      statusNode.textContent = "API status: unavailable — local static preview";
      return;
    }
    try {
      const [overview, calendarData, integrationData] = await Promise.all([
        window.PalasaApi.request("/api/mana-hakku/vcc/overview"),
        window.PalasaApi.request("/api/mana-hakku/vcc/calendar"),
        window.PalasaApi.request("/api/mana-hakku/vcc/integrations"),
      ]);
      statusNode.textContent = "API status: server connected";
      const values = overview.statistics || {};
      const map = {
        "command.visits": values.website_visits,
        "command.unique": values.unique_verified_accounts,
        "command.residents": values.registered_residents,
        "command.active": values.active_users,
        "command.month": values.registrations_this_month,
        "command.completed": values.completed_requests,
      };
      for (const [key, value] of Object.entries(map)) {
        const stat = stats.querySelector(`[data-stat="${key}"] strong`);
        if (stat && value !== null && value !== undefined) stat.textContent = String(value);
      }
      events = (calendarData.events || []).map((event) => ({
        day: event.day_index,
        titleTe: event.title_te,
        titleEn: event.title_en,
        time: `${event.start_time}–${event.end_time}`,
        place: event.location,
      }));
      const dayButtons = calendar.querySelectorAll(".week-tab");
      if (dayButtons.length) {
        const selected = Number(dayButtons[0].getAttribute("aria-pressed") === "true" ? 0 : new Date().getDay());
        const detail = calendar.querySelector(".week-detail");
        if (detail) {
          detail.textContent = "";
          const event = events.find((item) => item.day === selected) || events[0];
          if (event) {
            detail.append(
              U.el("strong", {}, [event.titleTe]),
              U.el("span", { class: "en", style: "display:block;" }, [event.titleEn]),
              U.el("p", {}, [`${event.time} · ${event.place}`]),
            );
          }
        }
      }
      integrationList.textContent = "";
      for (const record of integrationData.integrations || []) {
        const item = U.el("div", { class: "vcc-integration" }, [
          U.el("strong", {}, [record.provider_name]),
          U.el("span", {}, [`${record.status} — ${record.purpose}`]),
          U.el("small", {}, [record.verification_note]),
        ]);
        integrationList.append(item);
      }
    } catch (error) {
      statusNode.textContent = `API status: server unavailable — ${error.message}`;
      integrationList.textContent = "";
      integrationList.append(U.el("p", { class: "hint" }, ["Integration status requires the live FastAPI server."]));
    }
  }

  window.PalasaCommandCenter = { render };
})();
