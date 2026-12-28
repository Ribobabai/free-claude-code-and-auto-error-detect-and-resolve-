/* Local, non-interactive Mana Hakku village scene. */
(() => {
  "use strict";

  const U = window.PalasaUI;

  function destroy() {
    const existing = document.querySelector(".ambient-scene");
    if (existing) existing.remove();
  }

  function mount(mountNode) {
    if (!mountNode) return;
    destroy();

    const scene = U.el("div", {
      class: "ambient-scene",
      "aria-hidden": "true",
      role: "presentation",
    });
    const sky = U.el("div", { class: "village-sky" }, ["☀️"]);
    const field = U.el("div", { class: "ambient-field" });
    const development = U.el("div", { class: "village-development" }, ["🏠", "🌾", "🏫", "🚜"]);
    const walker = U.el("div", { class: "ambient-walker" }, ["🧑‍🌾"]);
    const birds = [
      U.el("span", { class: "ambient-bird bird-one" }, ["🕊️"]),
      U.el("span", { class: "ambient-bird bird-two" }, ["🕊️"]),
      U.el("span", { class: "ambient-bird bird-three" }, ["🕊️"]),
    ];

    scene.append(sky, field, development, walker, ...birds);
    mountNode.append(scene);
  }

  window.PalasaAmbient = { mount, destroy };
})();
