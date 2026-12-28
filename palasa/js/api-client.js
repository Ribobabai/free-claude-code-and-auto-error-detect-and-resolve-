/* Mana Hakku API client — credentials, explicit errors, no secrets in frontend. */
(() => {
  "use strict";

  async function request(path, options) {
    if (window.location && window.location.protocol === "file:") {
      const error = new Error("API unavailable in file preview");
      error.status = 0;
      throw error;
    }
    const opts = options || {};
    const headers = Object.assign({ Accept: "application/json" }, opts.headers || {});
    if (opts.body && !headers["Content-Type"]) headers["Content-Type"] = "application/json";
    const response = await fetch(path, {
      method: opts.method || "GET",
      credentials: "include",
      headers,
      body: opts.body,
      signal: opts.signal,
    });
    const text = await response.text();
    let data = {};
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        data = { detail: "Invalid server response" };
      }
    }
    if (!response.ok) {
      const error = new Error(data.detail || `Server error ${response.status}`);
      error.status = response.status;
      error.data = data;
      throw error;
    }
    return data;
  }

  window.PalasaApi = { request };
})();
