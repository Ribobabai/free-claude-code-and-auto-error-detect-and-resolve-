/* Business directory, jobs, and the youth guidance desk.
 *
 * Ratings tell the village who is doing well and who is slipping — and tell the
 * business owner what to develop. Every job opening is posted by these
 * businesses, locals first and outsiders later. The guidance desk exists because
 * a job listing alone is useless to a young person who has never applied for
 * anything: they need a name to call and a place to ask.
 */
(() => {
  "use strict";

  const S = window.PalasaStore;
  const U = window.PalasaUI;
  const I = window.PalasaI18n;

  let tab = "biz";

  function render(main) {
    main.append(U.pageTitle(I.t("biz.title"), I.tEn("biz.title"), "home"));
    main.append(tabs(), tab === "biz" ? directory() : youthSection());
  }

  function tabs() {
    const row = U.el("div", { class: "board-filters" });
    for (const [id, label] of [
      ["biz", `${I.t("biz.title")}`],
      ["youth", "యువక ఉద్యోగాలు & మార్గదర్శకత్వం / Youth jobs & guidance"],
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

  function directory() {
    const state = S.get();
    const wrap = U.el("div", { class: "stack" });
    wrap.append(
      U.el("p", { class: "hint" }, [
        U.bi(
          "ఈ రేటింగ్‌లు గ్రామ సంఘం సభ్యుల అభిప్రాయంతో రావుతాయి.",
          "These ratings come with the gram sabha's view, so owners know what to improve.",
        ),
      ]),
    );
    for (const b of state.businesses) {
      wrap.append(bizCard(b));
    }
    return wrap;
  }

  function bizCard(b) {
    const card = U.el("div", { class: "card biz-item" });
    const h = U.el("h3", { style: "margin:0;" }, [b.nameTe]);
    h.append(U.el("span", { class: "en", style: "display:block;font-size:0.75em;color:var(--ink-soft);" }, [b.nameEn]));

    const rating = U.el("div", { class: "biz-rating" }, [
      `${ratingWord(b.rating)} ${ratingMark(b.rating)}`,
    ]);

    const improve = U.el("p", { style: "margin:6px 0;" });
    improve.textContent = b.improve;

    const type = U.el("p", { class: "meta" }, [b.type]);

    card.append(h, rating, type, improve);

    if (b.jobs && b.jobs.length) {
      const jobs = U.el("div");
      jobs.append(U.el("h3", {}, [U.bi(I.t("biz.jobs"), I.tEn("biz.jobs"))]));
      for (const j of b.jobs) {
        const jc = U.el("div", { class: "job-box" });
        const title = U.el("div", { style: "font-weight:800;" }, [j.title]);
        const pay = U.el("div", { class: "meta" }, [j.pay]);
        const badge = U.el("span", { class: j.localFirst ? "local-first" : "meta", style: j.localFirst ? "" : "color:var(--ink-soft);" });
        badge.textContent = j.localFirst
          ? `★ ${I.t("biz.localfirst")} — ${I.tEn("biz.localfirst")}`
          : "బయట ఉన్నవారికీ / outsiders later";
        const apply = U.el("button", { class: "btn btn-ghost", type: "button", style: "min-height:44px;font-size:15px;margin-top:8px;" }, [
          `✍️ ${I.t("biz.apply")}`,
        ]);
        apply.addEventListener("click", () => {
          S.mutate((st) => {
            st.applications = st.applications || [];
            st.applications.unshift({
              id: `app-${Date.now()}`,
              jobId: j.id,
              bizName: b.nameTe,
              title: j.title,
              at: new Date().toISOString(),
            });
          });
          U.toast(`${I.t("biz.applied")} — ${j.title}`);
        });
        jc.append(title, pay, badge, apply);
        jobs.append(jc);
      }
      card.append(jobs);
    } else {
      card.append(U.el("p", { class: "meta" }, [I.t("biz.nojobs")]));
    }

    return card;
  }

  function ratingWord(r) {
    if (r === "good") return I.t("biz.good");
    if (r === "slipping") return I.t("biz.slipping");
    return I.t("biz.ok");
  }
  function ratingMark(r) {
    if (r === "good") return " ★★★";
    if (r === "slipping") return " ★";
    return " ★★";
  }

  /* ---------- youth jobs + guidance ---------- */

  const COUNSELLORS = [
    {
      id: "g1",
      nameTe: "శ్రీ రవి కుమార్",
      nameEn: "Sri Ravi Kumar",
      roleTe: "యువ ఉపాధి మార్గదర్శకుడు",
      roleEn: "Youth employment guide",
      phone: "+91 90000 44444",
    },
    {
      id: "g2",
      nameTe: "శ్రీమతి పుష్పలత",
      nameEn: "Smt. Pushpalatha",
      roleTe: "కౌన్సెలర్ — మహిళల కోసం",
      roleEn: "Counsellor for women",
      phone: "+91 90000 55555",
    },
  ];

  const TRAINING = [
    { te: "ఎలక్ట్రిషియన్ పని", en: "Electrician training", where: "ITI పలాస" },
    { te: "వాహన చాలనం", en: "Driving", where: "మండల డ్రైవింగ్‌స్కూల్" },
    { te: "టైలరింగ్", en: "Tailoring", where: "మహిళా సంఘం కేంద్రం" },
    { te: "మొబైల్ రిపేర్", en: "Mobile repair", where: "యువక సంఘం కేంద్రం" },
    { te: "వెల్డింగ్", en: "Welding", where: "ITI పలాస" },
    { te: "కంప్యూటర్ బేసిక్స్", en: "Computer basics", where: "గ్రామ్‌లైబ్రరీ" },
  ];

  function youthSection() {
    const state = S.get();
    const wrap = U.el("div", { class: "stack", id: "youth-section" });

    // guidance desk — the human being to call
    const guide = U.el("section", { class: "card" });
    guide.append(
      U.el("h3", {}, [U.bi("ఉపాధి మార్గదర్శక డెస్క్", "Employment guidance desk")]),
      U.el("p", { class: "hint" }, [
        U.bi(
          "దరఖాస్తు ఎలా రాయాలో తెలియదా? ఏం తీసుకోవాలి? కాల్ చేయండి — సహాయం చేస్తారు.",
          "Don't know how to apply, or what to bring? Call and they will help you.",
        ),
      ]),
    );
    const grid = U.el("div", { class: "team-grid" });
    for (const c of COUNSELLORS) grid.append(counsellorCard(c));
    guide.append(grid);
    wrap.append(guide);

    // every job across businesses, locals first
    const allJobs = [];
    for (const b of state.businesses) {
      for (const j of b.jobs || []) allJobs.push({ biz: b, job: j });
    }
    allJobs.sort((a2, b2) => (a2.job.localFirst === b2.job.localFirst ? 0 : a2.job.localFirst ? -1 : 1));

    const jobsBox = U.el("section", { class: "card" });
    jobsBox.append(
      U.el("h3", {}, [U.bi("మండల యువకులకు ఉద్యోగాలు", "Jobs for the youth of this mandal")]),
      U.el("p", { class: "hint" }, [
        U.bi(
          "ముందు మన మండల వాళ్లకు (locals first), తర్వాత బయట ఉన్నవారికి.",
          "Locals of this mandal first, outsiders later.",
        ),
      ]),
    );
    if (!allJobs.length) {
      jobsBox.append(U.el("div", { class: "empty-state" }, [I.t("biz.nojobs")]));
    }
    for (const entry of allJobs) {
      const jc = U.el("div", { class: "job-box" });
      const title = U.el("div", { style: "font-weight:800;" }, [entry.job.title]);
      const where = U.el("div", { class: "meta" }, [`${entry.biz.nameTe} — ${entry.biz.nameEn}`]);
      const pay = U.el("div", { class: "meta" }, [entry.job.pay]);
      const badge = U.el("span", { class: entry.job.localFirst ? "local-first" : "meta", style: entry.job.localFirst ? "" : "color:var(--ink-soft);" });
      badge.textContent = entry.job.localFirst ? `★ ${I.t("biz.localfirst")}` : "బయట ఉన్నవారికీ / outsiders later";
      const apply = U.el("button", { class: "btn btn-primary", type: "button", style: "min-height:48px;font-size:16px;margin-top:8px;" }, [
        `✍️ ${I.t("biz.apply")}`,
      ]);
      apply.addEventListener("click", () => {
        S.mutate((st) => {
          st.applications = st.applications || [];
          st.applications.unshift({
            id: `app-${Date.now()}`,
            jobId: entry.job.id,
            bizName: entry.biz.nameTe,
            title: entry.job.title,
            at: new Date().toISOString(),
          });
        });
        U.toast(`${I.t("biz.applied")} — ${entry.job.title}`);
      });
      jc.append(title, where, pay, badge, apply);
      jobsBox.append(jc);
    }
    wrap.append(jobsBox);

    // training paths
    const train = U.el("section", { class: "card" });
    train.append(
      U.el("h3", {}, [U.bi("తరగతులు మరియు శిక్షణ", "Training and skills")]),
      U.el("p", { class: "hint" }, [
        U.bi(
          "పని కోసం పాటు పట్టుకోవాలంటే ఇక్కడ చూడండి.",
          "If you want to build a skill for work, look here.",
        ),
      ]),
    );
    for (const t of TRAINING) {
      train.append(U.el("p", { class: "meta", style: "font-weight:700;" }, [`${t.te} · ${t.en} — ${t.where}`]));
    }
    wrap.append(train);

    return wrap;
  }

  function counsellorCard(c) {
    const card = U.el("div", { class: "card team-card" });
    const av = U.el("div", { class: "avatar", style: "background:var(--blue);" }, [c.nameTe.charAt(0)]);
    const info = U.el("div");
    const h = U.el("h3", { style: "margin:0;" }, [c.nameTe]);
    h.append(U.el("span", { class: "en", style: "display:block;font-size:0.75em;color:var(--ink-soft);" }, [c.nameEn]));
    const role = U.el("p", { class: "meta" }, [c.roleTe]);
    role.append(U.el("span", { class: "en", style: "display:block;" }, [c.roleEn]));
    const call = U.el("a", { href: `tel:${c.phone.replace(/\s/g, "")}`, style: "display:inline-block;margin-top:6px;font-weight:800;color:var(--blue);" }, [
      `📞 ${c.phone}`,
    ]);
    info.append(h, role, call);
    card.append(av, info);
    return card;
  }

  window.PalasaBusiness = { render };
})();