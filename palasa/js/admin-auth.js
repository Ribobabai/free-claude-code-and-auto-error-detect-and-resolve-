/* Demo-only administrator sign-in, scoped to the selected location. */
(() => {
  "use strict";
  const U = window.PalasaUI;
  const L = window.PalasaLocation;
  const KEY = "mana-hakku.admin.v1";

  function signIn(credentials, location) {
    if (credentials !== "demo" || !L.isSupported(location)) return { ok: false, reason: "invalid" };
    try {
      sessionStorage.setItem(KEY, JSON.stringify(location));
    } catch {
      return { ok: false, reason: "storage" };
    }
    return { ok: true };
  }

  function isAuthorizedFor(location) {
    try {
      const saved = JSON.parse(sessionStorage.getItem(KEY) || "null");
      return Boolean(saved && saved.village === location.village && saved.mandal === location.mandal);
    } catch {
      return false;
    }
  }

  function signOut() {
    try { sessionStorage.removeItem(KEY); } catch { /* optional */ }
  }

  function render(main) {
    const location = L.get();
    main.append(U.pageTitle("మండల సహాయకుడు ప్రవేశం", "Mandal associate sign-in", "home"));
    const card = U.el("section", { class: "card" });
    card.append(
      U.el("h3", {}, ["Location scope / ప్రాంతం"]),
      U.el("p", {}, [`${location.state} · ${location.district} · ${location.mandal} · ${location.village}`]),
      U.el("p", { class: "hint" }, ["Demo-only sign-in. This is not real authentication and does not create a secure backend."]),
      U.el("label", { class: "field" }, [U.el("span", {}, ["Demo password / డెమో పాస్వర్డ్"]), U.el("input", { id: "admin-password", type: "password", value: "demo" })]),
    );
    const button = U.el("button", { class: "btn btn-primary", type: "button" }, ["Sign in to Assistant / అసిస్టెంట్‌లో ప్రవేశం"]);
    button.addEventListener("click", () => {
      const input = document.getElementById("admin-password");
      const result = signIn(input && input.value, location);
      if (!result.ok) U.toast("Demo sign-in failed / డెమో ప్రవేశం విఫలమైంది");
      else U.go("assistant");
    });
    card.append(button);
    main.append(card);
  }

  window.PalasaAdminAuth = { render, signIn, isAuthorizedFor, signOut };
})();
