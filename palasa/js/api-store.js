/* API-first state store with bounded IndexedDB pending queue. */
(() => {
  "use strict";

  const DB_NAME = "mana-hakku-api-queue";
  const STORE = "pending";
  let mode = "server";

  function open() {
    return new Promise((resolve, reject) => {
      if (!("indexedDB" in window)) {
        reject(new Error("IndexedDB unavailable"));
        return;
      }
      const request = indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE)) {
          db.createObjectStore(STORE, { keyPath: "id" });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async function queue(data) {
    const db = await open();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).put({
        id: `state-${Date.now()}`,
        data,
        createdAt: new Date().toISOString(),
      });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async function getState() {
    try {
      const result = await window.PalasaApi.request("/api/mana-hakku/state");
      mode = "server";
      return { ok: true, data: result.data || {} };
    } catch (error) {
      mode = "offline";
      return { ok: false, error: error.message };
    }
  }

  async function putState(data) {
    try {
      await window.PalasaApi.request("/api/mana-hakku/state", {
        method: "PUT",
        body: JSON.stringify({ data }),
      });
      mode = "server";
      return { ok: true };
    } catch (error) {
      mode = "offline";
      try {
        await queue(data);
      } catch {
        /* The existing local store remains available. */
      }
      return { ok: false, error: error.message };
    }
  }

  async function syncPending() {
    let db;
    try {
      db = await open();
    } catch {
      return { ok: false, pending: 0 };
    }
    const records = await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, "readonly");
      const request = tx.objectStore(STORE).getAll();
      request.onsuccess = () => resolve(request.result || []);
      request.onerror = () => reject(request.error);
    });
    let synced = 0;
    for (const record of records) {
      const result = await putState(record.data);
      if (!result.ok) continue;
      await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, "readwrite");
        tx.objectStore(STORE).delete(record.id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      synced++;
    }
    return { ok: true, synced, pending: records.length - synced };
  }

  window.PalasaApiStore = {
    getState,
    putState,
    syncPending,
    get mode() {
      return mode;
    },
  };
})();
