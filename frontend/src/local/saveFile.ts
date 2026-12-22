/**
 * Save files: export all player data to a downloadable .json file and
 * restore it later. This is the durable backup for the localStorage data.
 */
import { exportData, importData, loadFromStorage, resetData } from "./store";

const FORMAT = "d100-save";
const VERSION = 2;
/** Marks when a save file was last downloaded (kept out of the save file itself). */
const LAST_SAVED_KEY = "d100.lastFileSave";
const DB_KEY = "d100.db.v1";

interface SaveFile {
  format: typeof FORMAT;
  version: number;
  saved_at: string;
  data: Record<string, { rows: unknown[]; nextId: number }>;
  /** Everything else the app keeps in localStorage: dungeon maps state, action log, combat in progress… */
  local_storage?: Record<string, string>;
}

const extraKeys = (): string[] =>
  Object.keys(localStorage).filter((k) => k !== DB_KEY && k !== LAST_SAVED_KEY);

/** When the player last downloaded a save file (ISO string), if ever. */
export function lastSavedAt(): string | null {
  return localStorage.getItem(LAST_SAVED_KEY);
}

/** Build the save file contents from the current data. */
export function buildSave(): string {
  loadFromStorage();
  const save: SaveFile = {
    format: FORMAT,
    version: VERSION,
    saved_at: new Date().toISOString(),
    data: JSON.parse(exportData()),
    local_storage: Object.fromEntries(
      extraKeys().map((k) => [k, localStorage.getItem(k) ?? ""]),
    ),
  };
  return JSON.stringify(save, null, 2);
}

/** Download the current data as d100-save-YYYY-MM-DD.json. */
export function downloadSave(): void {
  const blob = new Blob([buildSave()], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `d100-save-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  localStorage.setItem(LAST_SAVED_KEY, new Date().toISOString());
}

/** Validate and load a save file's text, replacing all current data. Throws on bad input. */
export function loadSave(text: string): { adventurers: number } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error("That file is not valid JSON.");
  }
  const obj = parsed as Partial<SaveFile>;
  // Also accept the raw format from window.d100.exportData() / export_local_data.py
  const data =
    obj && obj.format === FORMAT && obj.data
      ? obj.data
      : (parsed as SaveFile["data"]);
  if (!data || typeof data !== "object" || !Array.isArray(data.adventurers?.rows)) {
    throw new Error("That file is not a D100 save file.");
  }
  loadFromStorage();
  importData(JSON.stringify(data));
  // Restore the rest of the saved game (dungeon state, action log, combat in progress).
  // Older (version 1) files have none, so those keys simply start fresh.
  extraKeys().forEach((k) => localStorage.removeItem(k));
  const extras = obj && obj.format === FORMAT ? obj.local_storage : undefined;
  if (extras && typeof extras === "object") {
    for (const [k, v] of Object.entries(extras)) {
      if (typeof v === "string" && k !== DB_KEY && k !== LAST_SAVED_KEY) localStorage.setItem(k, v);
    }
  }
  return { adventurers: data.adventurers.rows.length };
}

export function eraseAll(): void {
  resetData();
  extraKeys().forEach((k) => localStorage.removeItem(k));
}

/** Ask the browser not to evict our data under storage pressure. */
export function requestPersistentStorage(): void {
  void navigator.storage?.persist?.();
}
