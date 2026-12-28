/* Mana Hakku location model — bounded, editable, and offline-first. */
(() => {
  "use strict";

  const KEY = "mana-hakku.location.v1";
  const INITIAL = {
    state: "Andhra Pradesh",
    district: "Srikakulam",
    city: "Palasa",
    mandal: "Palasa",
    village: "Brahmanatharla",
  };

  const DATA = {
    "Andhra Pradesh": {
      Srikakulam: {
        Palasa: {
          Palasa: ["Brahmanatharla"],
        },
      },
    },
  };

  function get() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const value = JSON.parse(raw);
        if (isValid(value)) return value;
      }
    } catch {
      /* localStorage is optional; the initial selection remains usable. */
    }
    return { ...INITIAL };
  }

  function hasSelection() {
    try {
      return Boolean(localStorage.getItem(KEY));
    } catch {
      return false;
    }
  }

  function set(selection) {
    if (!isValid(selection)) return { ok: false, reason: "invalid" };
    try {
      localStorage.setItem(KEY, JSON.stringify(selection));
    } catch {
      return { ok: false, reason: "storage" };
    }
    return { ok: true, selection: { ...selection } };
  }

  function isValid(value) {
    if (!value || typeof value !== "object") return false;
    const district = DATA[value.state];
    const city = district && district[value.district];
    const mandal = city && city[value.city];
    return Boolean(mandal && mandal[value.mandal] && mandal[value.mandal].includes(value.village));
  }

  function optionsFor(level, selection) {
    const current = selection || INITIAL;
    if (level === "state") return Object.keys(DATA).map((value) => ({ value, labelTe: "ఆంధ్రప్రదేశ్", labelEn: value }));
    if (level === "district") {
      return Object.keys(DATA[current.state] || {}).map((value) => ({ value, labelTe: "శ్రీకాకుళం", labelEn: value }));
    }
    if (level === "city") {
      return Object.keys((DATA[current.state] || {})[current.district] || {}).map((value) => ({ value, labelTe: "పలాస", labelEn: value }));
    }
    if (level === "mandal") {
      const city = (DATA[current.state] || {})[current.district] || {};
      return Object.keys(city[current.city] || {}).map((value) => ({ value, labelTe: "పలాస", labelEn: value }));
    }
    if (level === "village") {
      const city = (DATA[current.state] || {})[current.district] || {};
      const mandal = city[current.city] || {};
      return (mandal[current.mandal] || [])
        .map((value) => ({ value, labelTe: "బ్రహ్మనర్తల", labelEn: value }))
        .concat([{ value: "Other village", labelTe: "ఇతర గ్రామం", labelEn: "Other village (coming soon)" }]);
    }
    return [];
  }

  function isSupported(selection) {
    return isValid(selection) && selection.village === "Brahmanatharla";
  }

  function isBrahmanatharla(selection) {
    return Boolean(selection && selection.village === "Brahmanatharla");
  }

  window.PalasaLocation = { INITIAL, get, set, hasSelection, isValid, optionsFor, isSupported, isBrahmanatharla };
})();
