/* PWA status and install prompt; no backend claims. */
(() => {
  "use strict";

  function statusNode() {
    const node = document.createElement("div");
    node.className = "pwa-status";
    node.setAttribute("role", "status");
    node.textContent = navigator.onLine ? "Online / ఆన్లైన్" : "Offline / ఆఫ్‌లైన్";
    window.addEventListener("online", () => {
      node.textContent = "Online / ఆన్లైన్";
    });
    window.addEventListener("offline", () => {
      node.textContent = "Offline / ఆఫ్‌లైన్";
    });
    document.body.append(node);
  }

  function register() {
    if ("serviceWorker" in navigator && (typeof location === "undefined" || location.protocol !== "file:")) {
      navigator.serviceWorker.register("sw.js").catch(() => {
        /* A local file preview can run without a service worker. */
      });
    }
  }

  statusNode();
  register();
})();
