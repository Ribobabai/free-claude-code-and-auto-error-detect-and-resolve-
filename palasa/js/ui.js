/* Shared UI shell: masthead with read-aloud, hash router, toast, modal, cards. */
(() => {
  "use strict";

  const i18n = window.PalasaI18n;

  /* ---------- masthead ---------- */

  function renderHeader(mount) {
    /* A missing mount must not take the whole page down with it. */
    if (!mount) return;
    mount.textContent = "";
    const row = el("div", { class: "masthead-row" });

    const path = window.location && window.location.pathname ? window.location.pathname : "";
    const logoSrc = path.includes("/games/") ? "../assets/mana-hakku-logo.svg" : "assets/mana-hakku-logo.svg";
    const seal = el("div", { class: "seal" }, [
      el("img", {
        class: "brand-logo",
        src: logoSrc,
        alt: "Mana Hakku — Mana Ooru",
      }),
    ]);

    const titleWrap = el("div");
    const h1 = el("h1", {}, [i18n.t("app.name"), el("span", { class: "en" }, [i18n.tEn("app.name")])]);
    const sub = el("p", { class: "sub" }, [
      i18n.t("app.sub"),
      el("span", { class: "en", style: "display:block;" }, [i18n.tEn("app.sub")]),
    ]);
    titleWrap.append(h1, sub);

    const spacer = el("div", { class: "spacer" });
    const speakBtn = el("button", { class: "speak-btn", type: "button", "aria-label": i18n.tEn("nav.speak"), title: i18n.t("nav.speak") }, ["🔊"]);
    speakBtn.addEventListener("click", () => i18n.speakPage());

    row.append(seal, titleWrap, spacer, speakBtn);
    mount.append(row);
  }

  function renderFooter(mount) {
    if (!mount) return;
    const existing = document.querySelector(".site-footer");
    if (existing) return;
    const footer = el("footer", { class: "site-footer" });
    const terms = el("a", { href: "#/terms", class: "footer-link" }, ["Terms and Conditions / నిబంధనలు & షరతులు"]);
    const credit = el("span", { class: "footer-credit" }, ["Designed by RIBOBabAI"]);
    footer.append(terms, credit);
    mount.append(footer);
  }

  /* ---------- small element helper ---------- */

  function el(tag, attrs, children) {
    const node = document.createElement(tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (k === "class") node.className = v;
        else if (k === "style") node.setAttribute("style", v);
        else if (k === "dataset") Object.assign(node.dataset, v);
        else if (k.startsWith("on") && typeof v === "function") node.addEventListener(k.slice(2), v);
        else if (v === true) node.setAttribute(k, "");
        else if (v === false || v === null || v === undefined) { /* skip */ }
        else node.setAttribute(k, String(v));
      }
    }
    for (const child of children || []) {
      if (child === null || child === undefined) continue;
      node.append(typeof child === "string" ? document.createTextNode(child) : child);
    }
    return node;
  }

  /* Page heading with a back button, so anyone who taps the wrong tile can undo. */
  function pageTitle(textTe, textEn, backTo) {
    const wrap = el("div", { class: "page-title" });
    const back = el("button", { class: "back-btn", type: "button", "aria-label": i18n.tEn("common.back"), title: i18n.t("common.back") }, ["←"]);
    back.addEventListener("click", () => go(backTo));
    const h2 = el("h2", {}, [textTe, el("span", { class: "en", style: "display:block;font-size:0.7em;color:var(--ink-soft);" }, [textEn])]);
    wrap.append(back, h2);
    return wrap;
  }

  /* ---------- router ---------- */

  const routes = {};
  let bound = false;

  /* Re-render when the store changes somewhere else. `PalasaUILive` is the one
     guard: a screen sets it false around work it is doing itself, so a receipt
     is never torn down under its own buttons. */
  function bindStore() {
    if (bound) return;
    bound = true;
    window.PalasaStore.onChange(() => {
      if (window.PalasaUILive === false) return;
      render();
    });
  }

  function route(name, renderFn) {
    routes[name] = renderFn;
  }

  function go(name) {
    if (window.location.hash !== `#/${name}`) window.location.hash = `#/${name}`;
    else render();
  }

  function render() {
    const name = (window.location.hash || "#/home").replace(/^#\//, "") || "home";
    const main = document.querySelector("main");
    if (!main) return;
    main.textContent = "";
    const fn = routes[name];
    if (!fn) {
      main.append(notFound());
      return;
    }
    try {
      fn(main);
    } catch (err) {
      console.error("render failed for", name, err);
      main.append(
        el("div", { class: "card" }, [
          el("h3", {}, ["ఏదో తప్పు జరిగింది", "Something went wrong"]),
          el("p", { class: "meta" }, [String(err && err.message ? err.message : err)]),
          el("button", { class: "btn btn-ghost", type: "button", onclick: () => go("home") }, [i18n.t("nav.home"), " / ", i18n.tEn("nav.home")]),
        ]),
      );
    }
    window.scrollTo({ top: 0 });
    bindStore();
  }

  function notFound() {
    return el("div", { class: "card" }, [
      el("h3", {}, ["పేజీ దొరకలేదు", "Page not found"]),
      el("button", { class: "btn btn-primary", type: "button", onclick: () => go("home") }, [i18n.t("nav.home"), " / ", i18n.tEn("nav.home")]),
    ]);
  }

  /* ---------- toast & modal ---------- */

  function toast(message, ms) {
    const existing = document.querySelector(".toast");
    if (existing) existing.remove();
    const node = el("div", { class: "toast", role: "status" }, [message]);
    document.body.append(node);
    window.setTimeout(() => node.remove(), ms || 4000);
  }

  function modal(titleTe, bodyNodes, options) {
    const opts = options || {};
    const back = el("div", { class: "modal-backdrop" });
    const box = el("div", { class: "modal", role: "dialog", "aria-modal": "true" });
    const h = el("h2", { style: "margin:0 0 10px;font-size:20px;" }, [
      titleTe,
      el("span", { class: "en", style: "display:block;font-size:0.75em;color:var(--ink-soft);" }, [opts.titleEn || ""]),
    ]);
    box.append(h);
    for (const n of bodyNodes) box.append(n);
    const close = el("div", { class: "btn-row" }, [
      el("button", { class: "btn " + (opts.primaryClass || "btn-primary"), type: "button", onclick: () => back.remove() }, [opts.closeLabel || "సరే / OK"]),
    ]);
    box.append(close);
    back.append(box);
    back.addEventListener("click", (e) => {
      if (e.target === back) back.remove();
    });
    document.body.append(back);
    return back;
  }

  /* Bilingual label block, e.g. bı("టోకెన్ తీసుకోండి", "Get a meeting token") */
  function bi(te, en) {
    return el("span", { class: "bi" }, [el("span", { class: "te" }, [te]), el("span", { class: "en" }, [en])]);
  }

  window.PalasaUI = { el, bi, route, go, render, renderHeader, renderFooter, pageTitle, toast, modal };
})();