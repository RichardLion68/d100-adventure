/**
 * Local replacement for the SQLite database.
 *
 * - Reference tables (armor, weapons, encounters, ...) are read-only and come
 *   from the bundled JSON in ./data/reference.json (what used to be seeded
 *   into the DB).
 * - Mutable tables (adventurers, quest_log, ...) mirror the old SQLAlchemy
 *   tables row-for-row (same column names, same foreign keys) and are
 *   persisted to localStorage after every successful write request.
 */
import referenceData from "./data/reference.json";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Row = Record<string, any>;

export class Table<T extends Row = Row> {
  rows: T[] = [];
  nextId = 1;
  readonly name: string;
  readonly autoId: boolean;
  constructor(name: string, autoId: boolean) {
    this.name = name;
    this.autoId = autoId;
  }

  all(): T[] {
    return this.rows;
  }
  get(id: string | number): T | undefined {
    return this.rows.find((r) => r.id === id);
  }
  find(pred: (r: T) => boolean): T | undefined {
    return this.rows.find(pred);
  }
  filter(pred: (r: T) => boolean): T[] {
    return this.rows.filter(pred);
  }
  /** Insert a row. Integer-keyed tables get an autoincrement `id` if missing. */
  insert(row: Partial<T> & Row): T {
    const r = row as T;
    if (this.autoId && r.id == null) (r as Row).id = this.nextId;
    if (this.autoId && typeof r.id === "number" && r.id >= this.nextId) this.nextId = r.id + 1;
    this.rows.push(r);
    return r;
  }
  /** Shallow-merge `patch` into the row with this id (mutates and returns it). */
  update(id: string | number, patch: Partial<T> & Row): T | undefined {
    const r = this.get(id);
    if (r) Object.assign(r, patch);
    return r;
  }
  delete(id: string | number): boolean {
    const i = this.rows.findIndex((r) => r.id === id);
    if (i < 0) return false;
    this.rows.splice(i, 1);
    return true;
  }
  /** Delete all rows matching pred; returns the number deleted. */
  deleteWhere(pred: (r: T) => boolean): number {
    const before = this.rows.length;
    this.rows = this.rows.filter((r) => !pred(r));
    return before - this.rows.length;
  }
}

/** Mutable tables: name -> whether the primary key is an autoincrement int. */
const MUTABLE_TABLES = {
  adventurers: false, // string uuid ids
  adventurer_skills: true,
  belt_items: false,
  equipped_items: false,
  equipment_backpack_items: false,
  item_backpack_slots: false,
  custom_item_slots: false,
  combat_tracks: true,
  quest_log: true,
  dungeon_maps: true,
  map_areas: true,
  map_area_doors: true,
  rolls: true,
  journal_entries: true,
} as const;

export type MutableTableName = keyof typeof MUTABLE_TABLES;

const STORAGE_KEY = "d100.db.v1";

const tables = {} as Record<MutableTableName, Table>;
for (const [name, autoId] of Object.entries(MUTABLE_TABLES)) {
  tables[name as MutableTableName] = new Table(name, autoId);
}

/** Get a mutable (persisted) table. */
export function table<T extends Row = Row>(name: MutableTableName): Table<T> {
  return tables[name] as unknown as Table<T>;
}

// --- Reference (read-only) data -------------------------------------------

type ReferenceData = typeof referenceData;
export type ReferenceTableName = Exclude<keyof ReferenceData, "hero_paths">;

const refTables = new Map<string, Table>();

/** Get a read-only reference table (what used to be seeded into SQLite). */
export function ref<T extends Row = Row>(name: ReferenceTableName): Table<T> {
  let t = refTables.get(name);
  if (!t) {
    t = new Table(name, true);
    t.rows = structuredClone(referenceData[name]) as Row[];
    t.nextId = t.rows.reduce((m, r) => Math.max(m, Number(r.id) || 0), 0) + 1;
    refTables.set(name, t);
  }
  return t as unknown as Table<T>;
}

/** The hero path config (what GET /hero-paths returned): { "Warrior": {...}, ... } */
export const heroPaths = referenceData.hero_paths as Record<string, Row>;

// --- Persistence ------------------------------------------------------------

function serialize(): string {
  const out: Record<string, { rows: Row[]; nextId: number }> = {};
  for (const [name, t] of Object.entries(tables)) out[name] = { rows: t.rows, nextId: t.nextId };
  return JSON.stringify(out);
}

function hydrate(json: string): void {
  const data = JSON.parse(json) as Record<string, { rows: Row[]; nextId: number }>;
  for (const name of Object.keys(MUTABLE_TABLES)) {
    const t = tables[name as MutableTableName];
    const d = data[name];
    t.rows = d?.rows ?? [];
    // Never trust a saved counter that has fallen behind the rows (would hand out duplicate ids).
    const maxId = t.rows.reduce((m, r) => Math.max(m, typeof r.id === "number" ? r.id : 0), 0);
    t.nextId = Math.max(d?.nextId ?? 1, maxId + 1);
  }
}

export function loadFromStorage(): void {
  try {
    const json = localStorage.getItem(STORAGE_KEY);
    if (json) hydrate(json);
  } catch (e) {
    console.error("Failed to load local data", e);
  }
}

export function saveToStorage(): void {
  try {
    localStorage.setItem(STORAGE_KEY, serialize());
  } catch (e) {
    console.error("Failed to save local data", e);
  }
}

/** In-memory snapshot used to roll back a failed request (like a DB transaction). */
export function snapshot(): string {
  return serialize();
}
export function restore(snap: string): void {
  hydrate(snap);
}

/** Export / import all player data (backup & restore). */
export function exportData(): string {
  return serialize();
}
export function importData(json: string): void {
  hydrate(json);
  saveToStorage();
}
export function resetData(): void {
  hydrate("{}");
  saveToStorage();
}

// --- Small helpers shared by route modules ----------------------------------

export const uuid = (): string => crypto.randomUUID();
/** ISO timestamp for created_at columns. */
export const now = (): string => new Date().toISOString();
