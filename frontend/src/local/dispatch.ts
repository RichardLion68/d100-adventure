import { HttpError } from "./http";
import { matchRoute } from "./router";
import { exportData, importData, loadFromStorage, resetData, restore, saveToStorage, snapshot } from "./store";
import "./routes"; // registers every route module

let loaded = false;

/**
 * Handle a request "to the API" entirely in the browser.
 * `url` is relative to /api, e.g. "/adventurers/123/equip?x=1".
 * Writes are transactional: if a handler throws, all table changes it made
 * are rolled back; on success they are persisted to localStorage.
 */
export function dispatch(method: string, url: string, body?: unknown): unknown {
  if (!loaded) {
    loadFromStorage();
    loaded = true;
  }
  const u = new URL(url, "http://local");
  const m = matchRoute(method.toUpperCase(), u.pathname);
  if (!m) throw new HttpError(404, "Not Found");

  const isWrite = method.toUpperCase() !== "GET";
  const snap = isWrite ? snapshot() : null;
  try {
    // Hand handlers their own copy of the body so they can't mutate the caller's object.
    const result = m.handler({
      params: m.params,
      query: u.searchParams,
      body: body === undefined ? undefined : structuredClone(body),
    });
    if (isWrite) saveToStorage();
    // Return a deep copy so UI code can never mutate stored rows by reference.
    return result === undefined ? undefined : structuredClone(result);
  } catch (e) {
    if (snap) restore(snap);
    throw e;
  }
}

// Backup/restore helpers, usable from the browser console:
//   copy(d100.exportData())   /   d100.importData(jsonString) then reload   /   d100.resetData()
declare global {
  interface Window {
    d100: { exportData: () => string; importData: (json: string) => void; resetData: () => void };
  }
}
if (typeof window !== "undefined") {
  window.d100 = {
    exportData,
    importData: (json) => {
      loadFromStorage();
      importData(json);
    },
    resetData,
  };
}
