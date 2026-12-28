import React, { useState, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { dungeonMapsApi, mapAreasApi, mapDoorsApi } from "@/api/maps";
import { get, post, put } from "@/api/client";
import { journalEvent } from "../journalEvent";
import { DungeonGrid } from "./DungeonGrid";
import { TileRoller } from "./TileRoller";
import { AreaDetailPanel } from "./AreaDetailPanel";
import { DiceRollerPanel } from "../gameplay/DiceRollerPanel";
import { TimeTrackWidget } from "./TimeTrackWidget";
import InfoTooltip from "../InfoTooltip";
import type { MapArea, MapTile, DungeonMap } from "@/types/map";
import type { DieType, RollHistoryEntry } from "../gameplay/DiceRollerPanel";

interface ActionLogEntry {
  id: string;
  timestamp: Date;
  message: string;
  type: "equip" | "roll" | "error" | "info";
}

interface Adventurer {
  id: string;
  fate: number;
}

interface DoorResult {
  id: number;
  /** Set once this roll's code has been applied to a door on the map. */
  applied_door_id?: number;
  /** The tile this door was rolled for; the rolled-door card only shows there. */
  rolled_area_id?: number;
  door_type: string;
  description: string;
  code: string;
  d100_min: number;
  d100_max: number;
  check_details: Array<{
    test: string;
    test_modifier?: number;
    skills?: string;
    success?: string;
    picks_lost?: number;
    time_tracks?: number;
    health_lost?: number;
  }>;
}

/** Progress through a Treasure Trove geographic result (rolls 98–100). */
interface TroveState {
  /** Geographic table row id this progress belongs to. */
  resultId: number;
  d100: number | null;
  gold: number | null;
  /** Chosen option, e.g. "C:1" (table letter : number of rolls). */
  option: string | null;
  used: number;
}

/** Reads "multiply by N" and the "Table TC once, or Table TB twice…" options from the entry text. */
const parseTrove = (details: string) => {
  const mult = parseInt(details.match(/by\s+(\d+)\s+to\s+discover/i)?.[1] ?? "", 10);
  const words: Record<string, number> = { once: 1, twice: 2, "three times": 3 };
  const options = [...details.matchAll(/Table\s+T?([ABC])\s+(once|twice|three times)/gi)].map(
    (m) => ({
      letter: m[1].toUpperCase(),
      count: words[m[2].toLowerCase()],
    }),
  );
  return { mult: isNaN(mult) ? null : mult, options };
};

/** Outcome of a trap test (POST /geographic/{id}/trap-check), kept on the result card. */
interface TrapTestResult {
  success: boolean;
  name: string;
  d100_roll: number;
  target_value: number;
  hp_lost: number;
  other_effects: string[];
  /** Trapped Chest only: the table to roll on when the chest opens. */
  reward?: { table: string; label: string; modifier: number } | null;
  message: string;
}

/** Outcome of picking a flower from a Tree (POST /geographic/{id}/tree-flower). */
interface FlowerResult {
  d10_roll: number;
  name: string;
  text: string;
  hp_lost: number;
  fate_lost: number;
  item: { name: string; gold_value: number } | null;
  glows: boolean;
  message: string;
}

interface GeographicResult {
  id: number;
  name: string;
  d100_min: number;
  d100_max: number;
  details: string;
  trap_result?: TrapTestResult;
  /** Trapped Chest: every attempt so far, and whether the chest has been opened. */
  chest_attempts?: TrapTestResult[];
  chest_opened?: boolean;
  /** Tree: the single flower picked, if any. */
  flower_result?: FlowerResult;
  detail_effects: Array<{
    traps?: Array<{
      trap_type: string;
      check_required?: string;
      check_modifier?: number;
      success_effect?: string;
      failure_effect?: string;
      skills_affected?: string[];
    }>;
  }>;
}

interface FindResult {
  id: number;
  time_modifier?: number;
  details: string;
  d100_min: number;
  d100_max: number;
  detail_effects: Array<{
    roll_table?: string;
    surprise?: string;
    poison_tracks?: number;
    disease_tracks?: number;
    damage_tracks?: number;
    belt_check?: number;
    tomb_check?: string;
    magic_scroll?: number;
    level_track?: number;
    secret_tunnel?: number;
    count?: number;
    modifier?: number;
  }>;
}

interface ItemsResult {
  id: number;
  name: string;
  description: string;
  d100_min: number;
  d100_max: number;
  gold_value?: number;
  modifier_number?: number;
  modified_area?: string;
  damage_tracks?: number;
}

interface KillOption {
  table: string;
  modifier: number;
}

interface EncounterResult {
  id: number;
  d100_min: number;
  d100_max: number;
  monster_name: string;
  attack_value: string;
  defense_value: number;
  damage_value: number;
  health_points: string;
  kill_options: KillOption[];
  abilities: string;
}

interface DungeonMapPageProps {
  adventurerId: string;
  adventurer?: Adventurer;
  onAdventurerUpdate?: () => void;
  /** Encounter modifier from active quests (sum of all active quest encounter_modifier values) */
  encounterModifier?: number;
  /** Called when the user wants to start combat from the dungeon encounter card */
  onStartCombat?: (encounter: EncounterResult, roll: number) => void;
  /** Called when the adventurer leaves the dungeon for the surface (Town) */
  onReturnToSurface?: () => void;
  /** Called when the user asks to open the Combat Track tab (e.g. to apply pending rewards) */
  onOpenCombatTrack?: () => void;
}

// ── localStorage helpers ────────────────────────────────────────────────────

/** Builds a namespaced localStorage key for this adventurer. */
function dungeonStorageKey(suffix: string, adventurerId: string): string {
  return `dungeon-${suffix}-${adventurerId}`;
}

/** Safely reads and JSON-parses a localStorage value, returning `fallback` on any error. */
function readLocalStorage<T>(key: string, fallback: T): T {
  try {
    const stored = localStorage.getItem(key);
    return stored ? (JSON.parse(stored) as T) : fallback;
  } catch {
    return fallback;
  }
}

/**
 * Returns a setter that updates React state AND keeps localStorage in sync.
 * Pass `null` to remove the key; any other value is JSON-serialised and stored.
 */
function makeLocalStorageSetter<T>(
  key: string,
  setState: React.Dispatch<React.SetStateAction<T | null>>,
) {
  return (value: T | null) => {
    setState(value);
    try {
      if (value !== null) {
        localStorage.setItem(key, JSON.stringify(value));
      } else {
        localStorage.removeItem(key);
      }
    } catch {
      // ignore storage errors
    }
  };
}

function addDungeonRollToActionLog(
  adventurerId: string,
  message: string,
  type: ActionLogEntry["type"] = "roll",
) {
  const key = `actionLog-${adventurerId}`;
  try {
    const stored = localStorage.getItem(key);
    let log: ActionLogEntry[] = stored ? JSON.parse(stored) : [];
    const entry: ActionLogEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      timestamp: new Date(),
      message,
      type,
    };
    log = [entry, ...log].slice(0, 50);
    localStorage.setItem(key, JSON.stringify(log));
  } catch {
    // ignore storage errors
  }
}

export const DungeonMapPage: React.FC<DungeonMapPageProps> = ({
  adventurerId,
  adventurer,
  onAdventurerUpdate,
  encounterModifier = 0,
  onStartCombat,
  onReturnToSurface,
  onOpenCombatTrack,
}) => {
  const queryClient = useQueryClient();
  const [activeMapId, setActiveMapId] = useState<number | null>(null);
  const [pendingTile, setPendingTile] = useState<MapTile | null>(null);
  const [selectedArea, setSelectedArea] = useState<MapArea | null>(null);
  const [newMapName, setNewMapName] = useState("");
  const [showNewMapForm, setShowNewMapForm] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  // ── Persisted state (survives page navigation) ───────────────────────────

  const rollHistoryKey = dungeonStorageKey("rollHistory", adventurerId);
  const lastD100Key = dungeonStorageKey("lastD100Roll", adventurerId);
  const doorResultKey = dungeonStorageKey("doorResult", adventurerId);
  const findResultKey = dungeonStorageKey("findResult", adventurerId);
  const itemsResultKey = dungeonStorageKey("itemsResult", adventurerId);
  const encounterResultKey = dungeonStorageKey("encounterResult", adventurerId);
  const geographicResultKey = dungeonStorageKey(
    "geographicResult",
    adventurerId,
  );

  const [rollHistory, setRollHistory] = useState<RollHistoryEntry[]>(() =>
    readLocalStorage(rollHistoryKey, []),
  );
  const [lastD100Roll, setLastD100Roll] = useState<number | null>(() =>
    readLocalStorage(lastD100Key, null),
  );
  const [doorResult, setDoorResult] = useState<DoorResult | null>(() =>
    readLocalStorage(doorResultKey, null),
  );
  const [findResult, setFindResult] = useState<FindResult | null>(() =>
    readLocalStorage(findResultKey, null),
  );
  const [itemsResult, setItemsResult] = useState<ItemsResult | null>(() =>
    readLocalStorage(itemsResultKey, null),
  );
  const [encounterResult, setEncounterResult] =
    useState<EncounterResult | null>(() =>
      readLocalStorage(encounterResultKey, null),
    );
  const [geographicResult, setGeographicResult] =
    useState<GeographicResult | null>(() =>
      readLocalStorage(geographicResultKey, null),
    );

  const troveKey = dungeonStorageKey("treasureTrove", adventurerId);
  const [trove, setTrove] = useState<TroveState | null>(() =>
    readLocalStorage(troveKey, null),
  );
  const persistTrove = makeLocalStorageSetter(troveKey, setTrove);

  // Setters that keep localStorage in sync
  const persistDoorResult = makeLocalStorageSetter(
    doorResultKey,
    setDoorResult,
  );
  const persistFindResult = makeLocalStorageSetter(
    findResultKey,
    setFindResult,
  );
  const persistItemsResult = makeLocalStorageSetter(
    itemsResultKey,
    setItemsResult,
  );
  const persistEncounterResult = makeLocalStorageSetter(
    encounterResultKey,
    setEncounterResult,
  );

  const persistGeographicResult = makeLocalStorageSetter(
    geographicResultKey,
    setGeographicResult,
  );

  const persistLastD100Roll = makeLocalStorageSetter(
    lastD100Key,
    setLastD100Roll,
  );

  const persistRollHistory = (history: RollHistoryEntry[]) => {
    setRollHistory(history);
    try {
      localStorage.setItem(rollHistoryKey, JSON.stringify(history));
    } catch {
      // ignore storage errors
    }
  };

  // Track effective result (raw roll + modifier) for door lookups
  const [effectiveD100Roll, setEffectiveD100Roll] = useState<number | null>(
    () => lastD100Roll,
  );

  const handleEffectiveResultChange = useCallback((effectiveResult: number) => {
    setEffectiveD100Roll(effectiveResult);
  }, []);

  // ── Fetch state for table lookup buttons ─────────────────────────────────

  const [isFetchingDoor, setIsFetchingDoor] = useState(false);
  const [doorError, setDoorError] = useState<string | null>(null);
  const [isFetchingFind, setIsFetchingFind] = useState(false);
  const [findError, setFindError] = useState<string | null>(null);
  const [isFetchingItems, setIsFetchingItems] = useState(false);
  // Follow-up table rolls from a Search (Weapons, Armor, Needed, Treasure A/B/C)
  const [isFetchingTable, setIsFetchingTable] = useState(false);
  const [tableModInput, setTableModInput] = useState("");
  const [tableResult, setTableResult] = useState<{
    title: string;
    detail: string;
    note?: string;
  } | null>(null);
  const showTableResult = (r: {
    title: string;
    detail: string;
    note?: string;
  }) => {
    setTableResult(r);
    journalEvent(adventurerId, "table", { title: r.title, detail: r.detail });
  };
  const [tableError, setTableError] = useState<string | null>(null);
  const [spellAsInput, setSpellAsInput] = useState<"" | "scroll" | "spell">("");
  // Parts rolls that said "roll again" build up a name/value until a final part is rolled
  const [partsChain, setPartsChain] = useState<{ names: string[]; gp: number } | null>(null);
  const [itemsError, setItemsError] = useState<string | null>(null);
  const [isFetchingEncounter, setIsFetchingEncounter] = useState(false);
  const [encounterError, setEncounterError] = useState<string | null>(null);
  const [isFetchingGeographic, setIsFetchingGeographic] = useState(false);
  const [geographicError, setGeographicError] = useState<string | null>(null);

  const { data: maps = [], isLoading: mapsLoading } = useQuery({
    queryKey: ["dungeon-maps", adventurerId],
    queryFn: () => dungeonMapsApi.listForAdventurer(adventurerId),
  });

  // Returning to the Dungeon tab (e.g. after combat) lands on the dungeon in
  // progress: the last one used if it is still open, otherwise the first open
  // one. A completed dungeon is only chosen when no open dungeon exists.
  const activeMapKey = dungeonStorageKey("activeMap", adventurerId);
  React.useEffect(() => {
    if (!activeMapId && maps.length > 0) {
      const stored = readLocalStorage<number | null>(activeMapKey, null);
      const pick =
        maps.find((m) => m.id === stored && !m.is_complete) ??
        maps.find((m) => !m.is_complete) ??
        maps[0];
      setActiveMapId(pick.id);
    }
  }, [maps, activeMapId, activeMapKey]);

  React.useEffect(() => {
    if (activeMapId === null) return;
    try {
      localStorage.setItem(activeMapKey, JSON.stringify(activeMapId));
    } catch {
      // ignore storage errors
    }
  }, [activeMapId, activeMapKey]);

  const { data: activeMap } = useQuery<DungeonMap>({
    queryKey: ["dungeon-map", activeMapId],
    queryFn: () => dungeonMapsApi.get(activeMapId!),
    enabled: activeMapId !== null,
  });

  const createMapMutation = useMutation({
    mutationFn: () =>
      dungeonMapsApi.create({
        adventurer_id: adventurerId,
        name: newMapName.trim() || "Dungeon Map",
      }),
    onSuccess: (map) => {
      queryClient.invalidateQueries({
        queryKey: ["dungeon-maps", adventurerId],
      });
      setActiveMapId(map.id);
      setNewMapName("");
      setShowNewMapForm(false);
    },
  });

  const isComplete = activeMap?.is_complete === true;
  const [confirmComplete, setConfirmComplete] = useState(false);

  const completeMapMutation = useMutation({
    mutationFn: ({ mapId, value }: { mapId: number; value: boolean }) =>
      dungeonMapsApi.setComplete(mapId, value),
    onSuccess: (map) => {
      queryClient.invalidateQueries({
        queryKey: ["dungeon-maps", adventurerId],
      });
      queryClient.setQueryData(["dungeon-map", map.id], map);
      setConfirmComplete(false);
      if (map.is_complete) {
        setSelectedArea(null);
        setPendingTile(null);
      }
    },
    // e.g. 409 "unapplied Combat Track rewards": collapse Yes/No and show the message below
    onError: () => setConfirmComplete(false),
  });

  const deleteMapMutation = useMutation({
    mutationFn: (mapId: number) => dungeonMapsApi.delete(mapId),
    onSuccess: (_, mapId) => {
      queryClient.invalidateQueries({
        queryKey: ["dungeon-maps", adventurerId],
      });
      if (activeMapId === mapId) {
        setActiveMapId(null);
        setSelectedArea(null);
        setPendingTile(null);
      }
      setConfirmDeleteId(null);
    },
  });

  const placeAreaMutation = useMutation({
    mutationFn: ({ x, y }: { x: number; y: number }) =>
      mapAreasApi.place(activeMapId!, {
        grid_x: x,
        grid_y: y,
        tile_number: pendingTile!.tile_number,
      }),
    onSuccess: (newArea) => {
      queryClient.invalidateQueries({ queryKey: ["dungeon-map", activeMapId] });
      setPendingTile(null);
      setSelectedArea(newArea);
    },
    // A refusal (e.g. the position is taken) may mean the view is out of date: refetch it
    onError: () =>
      queryClient.invalidateQueries({ queryKey: ["dungeon-map", activeMapId] }),
  });
  const placeError = placeAreaMutation.isError
    ? ((placeAreaMutation.error as { detail?: string; message?: string })
        ?.detail ??
      (placeAreaMutation.error as { message?: string })?.message ??
      "Could not place the tile.")
    : null;

  const handleCellClick = (x: number, y: number) => {
    if (!pendingTile || !activeMapId || activeMap?.is_complete) return;
    placeAreaMutation.mutate({ x, y });
  };

  const handleAreaClick = (area: MapArea) => {
    if (pendingTile || activeMap?.is_complete) return;
    setSelectedArea(area);
  };

  // Keep selectedArea synced with fresh query data
  React.useEffect(() => {
    if (selectedArea && activeMap) {
      const fresh = activeMap.areas.find((a) => a.id === selectedArea.id);
      if (fresh) setSelectedArea(fresh);
    }
  }, [activeMap, selectedArea]);
  // When a map is loaded and no area is selected, auto-select the "current location" area if one exists
  React.useEffect(() => {
    if (activeMap && !selectedArea) {
      const currentLoc = activeMap.areas.find((a) => a.is_current_location);
      if (currentLoc) setCurrentLocArea(currentLoc);
    }
  }, [activeMap, selectedArea]);

  const currentLocationArea =
    activeMap?.areas.find((a) => a.is_current_location) ?? null;

  const FIND_COLOR_MODIFIERS: Record<string, number> = {
    yellow: 0,
    red: 10,
    green: 5,
    blue: 20,
  };

  const findModifier = currentLocationArea
    ? (FIND_COLOR_MODIFIERS[currentLocationArea.color_type] ?? 0)
    : 0;

  const [timeAdvanceSignal, setTimeAdvanceSignal] = useState(0);
  const [showSurfacePrompt, setShowSurfacePrompt] = useState(false);

  // Arriving at the starting (surface) tile with the current quest completed
  // offers a trip back to the surface.
  const checkSurfaceReturn = async (areaId: number) => {
    const areas = activeMap?.areas ?? [];
    if (areas.length === 0 || areaId !== Math.min(...areas.map((a) => a.id)))
      return;
    try {
      const log = await get<{ id: number; status: string }[]>(
        `/adventurers/${adventurerId}/quest-log`,
      );
      const current = log.reduce<{ id: number; status: string } | null>(
        (best, e) => (!best || e.id > best.id ? e : best),
        null,
      );
      if (current?.status === "completed") setShowSurfacePrompt(true);
    } catch {
      // quest log unavailable — no prompt
    }
  };

  // Helper to set selected area with proper handling
  const setCurrentLocArea = (area: MapArea) => {
    setSelectedArea(area);
  };

  const handleRollComplete = (
    result: number,
    dieType: DieType,
    isFateReRoll?: boolean,
    tensDigit?: number,
    onesDigit?: number,
  ) => {
    const suffix = isFateReRoll ? " (Fate re-roll)" : "";
    addDungeonRollToActionLog(
      adventurerId,
      `Rolled ${dieType}: ${result}${suffix} (on Dungeon Map)`,
      "roll",
    );

    // Track the last d100 roll and clear previous card results
    if (dieType === "d100") {
      persistLastD100Roll(result);
      persistDoorResult(null);
      persistFindResult(null);
      persistItemsResult(null);
      persistEncounterResult(null);
    }

    // Build the history entry — use raw tens/ones digits passed from DiceRollerPanel
    const newEntry: RollHistoryEntry = {
      dieType,
      result,
      timestamp: Date.now(),
    };

    // For d100, use the raw digits from the callback; fallback to reconstructing from result
    if (
      dieType === "d100" &&
      tensDigit !== undefined &&
      onesDigit !== undefined
    ) {
      newEntry.tensDigit = tensDigit;
      newEntry.onesDigit = onesDigit;
    } else if (dieType === "d100") {
      if (result === 100) {
        newEntry.tensDigit = 0;
        newEntry.onesDigit = 0;
      } else {
        newEntry.tensDigit = Math.floor(result / 10);
        newEntry.onesDigit = result % 10;
      }
    }

    const updated = [newEntry, ...rollHistory].slice(0, 10);
    persistRollHistory(updated);
  };

  /**
   * Shared fetch flow for all four d100 table lookups.
   * Clears the previous result, hits the API, persists the new result, and
   * logs to the action log — all in one place.
   */
  async function handleTableLookup<T>(opts: {
    roll: number;
    endpoint: string;
    setFetching: (v: boolean) => void;
    setError: (v: string | null) => void;
    persist: (v: T | null) => void;
    logMessage: (result: T) => string;
    fallbackError: string;
    /** Runs after a successful lookup (e.g. to record the result on the tile). */
    onResult?: (result: T) => void;
  }) {
    const {
      endpoint,
      setFetching,
      setError,
      persist,
      logMessage,
      fallbackError,
      onResult,
    } = opts;
    setFetching(true);
    setError(null);
    persist(null);
    try {
      const result = await get<T>(endpoint);
      persist(result);
      addDungeonRollToActionLog(adventurerId, logMessage(result), "info");
      onResult?.(result);
    } catch (err: unknown) {
      const apiErr = err as { message?: string; detail?: string };
      const msg = apiErr.detail ?? apiErr.message ?? fallbackError;
      setError(msg);
      addDungeonRollToActionLog(adventurerId, msg, "error");
    } finally {
      setFetching(false);
    }
  }

  /** Short label for a Find result, used in the tile's Search Results field. */
  function findLabel(details: string): string {
    const d = details.toLowerCase();
    const rules: Array<[string, string]> = [
      ["trap is triggered", "Trap"],
      ["monster is hiding", "Monster (Surprise)"],
      ["poison track", "Poison"],
      ["disease track", "Disease"],
      ["damage track", "Damaged Item"],
      ["belt check", "Fall (Belt Check)"],
      ["nothing of any real value", "Nothing"],
      ["table i - items", "Item"],
      ["tomb", "Tomb"],
      ["magic scroll", "Scroll"],
      ["table n - needed", "Needed"],
      ["table w - weapons", "Weapon"],
      ["torn page", "Spell Page"],
      ["lever", "Lever"],
      ["table a - armor", "Armor"],
      ["secret tunnel", "Secret Tunnel"],
      ["spell book", "Spell Book"],
      ["treasure a", "Treasure A"],
      ["treasure b", "Treasure B"],
      ["treasure c", "Treasure C"],
    ];
    return rules.find(([k]) => d.includes(k))?.[1] ?? "Find";
  }

  /** Tile whose information is shown on the left (falls back to current location). */
  const targetArea = selectedArea ?? currentLocationArea;

  /** Writes a roll result into the Tile information of the targeted area. */
  const applyToArea = (body: Parameters<typeof mapAreasApi.update>[2]) => {
    if (!targetArea || !activeMapId) return;
    mapAreasApi
      .update(activeMapId, targetArea.id, body)
      .then(() =>
        queryClient.invalidateQueries({ queryKey: ["dungeon-map", activeMapId] }),
      )
      .catch(() => {});
  };

  /** Adds a roll result beneath any entries already on the tile (one entry per line). */
  const appendRef = (
    field: "encounter_ref" | "feature_ref" | "find_ref",
    entry: string,
    extra: Parameters<typeof mapAreasApi.update>[2] = {},
  ) => {
    const existing = targetArea?.[field];
    applyToArea({ ...extra, [field]: existing ? `${existing}\n${entry}` : entry });
  };

  /** Puts a rolled door code on the tile's door, when exactly one is still unassigned. */
  const applyDoorToArea = (rolled: DoorResult) => {
    if (!targetArea || !activeMapId) return;
    const open = targetArea.doors.filter((d) => !d.door_ref);
    if (open.length !== 1) return;
    mapDoorsApi
      .update(activeMapId, targetArea.id, open[0].id, { door_ref: rolled.code })
      .then(() => {
        queryClient.invalidateQueries({ queryKey: ["dungeon-map", activeMapId] });
        // Applied: keep the card (button disabled) until the door is opened.
        persistDoorResult({ ...rolled, applied_door_id: open[0].id });
      })
      .catch(() => {});
  };

  const handleGetDoor = () => {
    const roll = effectiveD100Roll ?? lastD100Roll;
    if (roll === null) return;
    handleTableLookup<DoorResult>({
      roll,
      endpoint: `/doors/roll/${roll}`,
      setFetching: setIsFetchingDoor,
      setError: setDoorError,
      persist: persistDoorResult,
      logMessage: (d) => `Door: ${d.code} — ${d.description} (roll ${roll})`,
      fallbackError: "Failed to fetch door",
      onResult: (d) => {
        // Remember which tile this roll belongs to so it doesn't show on others.
        journalEvent(adventurerId, "door", { door_type: d.door_type, description: d.description });
        const rolled = { ...d, rolled_area_id: targetArea?.id };
        persistDoorResult(rolled);
        applyDoorToArea(rolled);
      },
    });
  };

  const handleGetFind = () => {
    const roll = effectiveD100Roll ?? lastD100Roll;
    if (roll === null) return;
    const modifiedRoll = Math.min(100, Math.max(1, roll + findModifier));
    handleTableLookup<FindResult>({
      roll,
      endpoint: `/find/roll/${modifiedRoll}`,
      setFetching: setIsFetchingFind,
      setError: setFindError,
      persist: persistFindResult,
      logMessage: (r) =>
        `Find: ${r.details} (roll ${roll}${findModifier !== 0 ? ` + ${findModifier} = ${modifiedRoll}` : ""})`,
      fallbackError: "Failed to fetch find result",
      onResult: (r) => {
        journalEvent(adventurerId, "find", { details: r.details });
        appendRef("find_ref", `F${modifiedRoll} ${findLabel(r.details)}`);
        // "Shade 1 pip on the Lever Track": the lever goes onto the Adventure Sheet counter.
        if (/Lever Track/i.test(r.details)) {
          get<{ levers_count?: number }>(`/adventurers/${adventurerId}`)
            .then((adv) =>
              put(`/adventurers/${adventurerId}`, {
                levers_count: Math.min(10, (adv.levers_count ?? 0) + 1),
              }),
            )
            .then(() => {
              addDungeonRollToActionLog(adventurerId, "🔧 +1 lever added to your Adventure Sheet.", "info");
              onAdventurerUpdate?.();
            })
            .catch(() => {});
        }
      },
    });
  };

  const handleGetItems = () => {
    const roll = effectiveD100Roll ?? lastD100Roll;
    if (roll === null) return;
    handleTableLookup<ItemsResult>({
      roll,
      endpoint: `/items/roll/${roll}`,
      setFetching: setIsFetchingItems,
      setError: setItemsError,
      persist: persistItemsResult,
      logMessage: (r) => `Items: ${r.name} — ${r.description} (roll ${roll})`,
      fallbackError: "Failed to fetch items result",
      onResult: (r) => {
        // Record the item under the tile's Search Results, below the Find entry...
        journalEvent(adventurerId, "item", { name: r.name });
        appendRef("find_ref", `I${roll} ${r.name}`);
        // ...and add it to the adventurer's Item Backpack automatically.
        post(`/adventurers/${adventurerId}/item-backpack`, {
          item_template_id: r.id,
          quantity: 1,
        })
          .then(() => {
            addDungeonRollToActionLog(
              adventurerId,
              `🎒 ${r.name} added to your Item Backpack.`,
              "info",
            );
            onAdventurerUpdate?.();
          })
          .catch((err: unknown) => {
            const e = err as { detail?: string; message?: string };
            addDungeonRollToActionLog(
              adventurerId,
              `Could not add ${r.name} to your Item Backpack: ${e.detail ?? e.message ?? "unknown error"}`,
              "error",
            );
          });
      },
    });
  };

  const handleGetEncounter = () => {
    const roll = effectiveD100Roll ?? lastD100Roll;
    if (roll === null) return;
    // Apply the encounter modifier from active quests
    const adjustedRoll = Math.min(100, Math.max(1, roll + encounterModifier));
    handleTableLookup<EncounterResult>({
      roll,
      endpoint: `/encounters/roll/${adjustedRoll}`,
      setFetching: setIsFetchingEncounter,
      setError: setEncounterError,
      persist: persistEncounterResult,
      logMessage: (r) => {
        const modStr =
          encounterModifier !== 0
            ? ` ${encounterModifier >= 0 ? "+" : ""}${encounterModifier} = ${adjustedRoll}`
            : "";
        return `Encounter: ${r.monster_name} (roll ${roll}${modStr})`;
      },
      fallbackError: "Failed to fetch encounter",
      onResult: (r) =>
        appendRef("encounter_ref", `E${adjustedRoll} ${r.monster_name}`, {
          encounter_escaped: false,
        }),
    });
  };

  const handleGetGeographic = () => {
    const roll = effectiveD100Roll ?? lastD100Roll;
    if (roll === null) return;
    handleTableLookup<GeographicResult>({
      roll,
      endpoint: `/geographic/roll/${roll}`,
      setFetching: setIsFetchingGeographic,
      setError: setGeographicError,
      persist: persistGeographicResult,
      logMessage: (r) => `Geographic: ${r.name} (roll ${roll})`,
      fallbackError: "Failed to fetch geographic result",
      onResult: (r) => {
        persistTrove(null);
        journalEvent(adventurerId, "geographic", { name: r.name, details: r.details });
        appendRef("feature_ref", `G${roll} ${r.name}`, { feature_used: false });
      },
    });
  };

  // --- Trap test (Fire Trap, Pit Trap, ...): "Test <trap> the first time the Adventurer enters the Area" ---
  const trapTest = geographicResult
    ? geographicResult.detail_effects
        ?.flatMap((e) => e.traps ?? [])
        .find((t) => t.check_required && t.success_effect === "avoid")
    : undefined;
  // Trapped Chest: optional, repeatable until it opens
  const chestTrap = geographicResult
    ? geographicResult.detail_effects
        ?.flatMap((e) => e.traps ?? [])
        .find((t) => t.trap_type === "trapped_chest" && t.check_required)
    : undefined;
  const previewTrap = trapTest ?? chestTrap;
  const trapNeedsTest =
    (!!trapTest && !geographicResult?.trap_result) ||
    (!!chestTrap && !geographicResult?.chest_opened);
  const { data: trapAdv } = useQuery({
    queryKey: ["trap-test-adventurer", adventurerId, geographicResult?.id],
    queryFn: () =>
      get<{
        characteristics: Record<string, number | null>;
        skills?: Array<{ skill: string; rank: number }>;
      }>(`/adventurers/${adventurerId}`),
    enabled: trapNeedsTest,
  });
  // Preview of the target: characteristic + modifier + the best single listed skill.
  const trapPreview = (() => {
    if (!previewTrap || !trapAdv) return null;
    const stat = trapAdv.characteristics[previewTrap.check_required ?? ""] ?? 0;
    const listed = (previewTrap.skills_affected ?? []).map((x) => x.toLowerCase());
    let bonus = 0;
    let skill: string | null = null;
    for (const sk of trapAdv.skills ?? []) {
      if (listed.includes(sk.skill.toLowerCase()) && sk.rank > bonus) {
        bonus = sk.rank;
        skill = sk.skill;
      }
    }
    return {
      stat,
      bonus,
      skill,
      target: stat + (previewTrap.check_modifier ?? 0) + bonus,
    };
  })();
  const [isTestingTrap, setIsTestingTrap] = useState(false);
  const handleTrapTest = async () => {
    if (!geographicResult || !trapTest || isTestingTrap) return;
    setIsTestingTrap(true);
    setGeographicError(null);
    try {
      const res = await post<TrapTestResult>(
        `/geographic/${geographicResult.id}/trap-check`,
        {
          adventurer_id: adventurerId,
          d100_roll: Math.floor(Math.random() * 100) + 1,
        },
      );
      persistGeographicResult({ ...geographicResult, trap_result: res });
      addDungeonRollToActionLog(
        adventurerId,
        `${res.success ? "🛡️" : "🔥"} ${res.message}${
          res.other_effects.length ? ` Also: ${res.other_effects.join(", ")}.` : ""
        }`,
        res.success ? "roll" : "error",
      );
      onAdventurerUpdate?.();
    } catch (err) {
      const e = err as { detail?: string; message?: string };
      setGeographicError(e.detail ?? e.message ?? "Failed to test the trap");
    } finally {
      setIsTestingTrap(false);
    }
  };

  // Open a Trapped Chest: roll vs the characteristic; success pays out a table roll,
  // failure costs HP and a Time Track step, and the chest can be tried again.
  const handleChestTest = async () => {
    if (!geographicResult || !chestTrap || isTestingTrap || geographicResult.chest_opened) return;
    setIsTestingTrap(true);
    setGeographicError(null);
    try {
      const res = await post<TrapTestResult>(
        `/geographic/${geographicResult.id}/chest-check`,
        {
          adventurer_id: adventurerId,
          d100_roll: Math.floor(Math.random() * 100) + 1,
        },
      );
      const attempts = [...(geographicResult.chest_attempts ?? []), res];
      persistGeographicResult({
        ...geographicResult,
        chest_attempts: attempts,
        chest_opened: res.success,
      });
      addDungeonRollToActionLog(
        adventurerId,
        `${res.success ? "🗝️" : "🔥"} ${res.message}${
          res.other_effects.length ? ` Also: ${res.other_effects.join(", ")}.` : ""
        }`,
        res.success ? "roll" : "error",
      );
      if (!res.success) setTimeAdvanceSignal((n) => n + 1);
      if (res.success) {
        // Mark the Trapped Chest entry on the Dungeon Sheet with a check
        applyToArea({ feature_used: true });
        if (res.reward) {
          const roll = Math.floor(Math.random() * 100) + 1;
          const withMod = Math.min(100, roll + res.reward.modifier);
          addDungeonRollToActionLog(
            adventurerId,
            `🗝️ Chest treasure: ${res.reward.label} d100 ${roll}${
              res.reward.modifier ? ` +${res.reward.modifier} = ${withMod}` : ""
            }.`,
            "info",
          );
          await handleTableRoll(res.reward.table as TableKind, withMod);
        }
      }
      onAdventurerUpdate?.();
    } catch (err) {
      const e = err as { detail?: string; message?: string };
      setGeographicError(e.detail ?? e.message ?? "Failed to open the chest");
    } finally {
      setIsTestingTrap(false);
    }
  };

  // Tree (G70): optionally pick a single flower and roll d10 on its table, once.
  const isTree = !!geographicResult?.detail_effects
    ?.flatMap((e) => e.traps ?? [])
    .some((t) => t.trap_type === "tree");
  const [isPickingFlower, setIsPickingFlower] = useState(false);
  const handlePickFlower = async () => {
    if (!geographicResult || !isTree || geographicResult.flower_result || isPickingFlower) return;
    setIsPickingFlower(true);
    setGeographicError(null);
    try {
      const res = await post<FlowerResult>(`/geographic/${geographicResult.id}/tree-flower`, {
        adventurer_id: adventurerId,
        d10_roll: Math.floor(Math.random() * 10) + 1,
      });
      persistGeographicResult({ ...geographicResult, flower_result: res });
      const effects = [
        res.hp_lost ? `−${res.hp_lost} HP` : "",
        res.fate_lost ? `−${res.fate_lost} Fate` : "",
        res.glows ? "No oil needed for the rest of this Quest" : "",
      ].filter(Boolean);
      addDungeonRollToActionLog(
        adventurerId,
        `🌸 ${res.message}${effects.length ? ` ${effects.join(". ")}.` : ""}`,
        res.hp_lost || res.fate_lost ? "error" : "roll",
      );
      if (res.item) {
        await addCustomItem(res.item.name, res.item.gold_value, "Tree G70");
        addDungeonRollToActionLog(
          adventurerId,
          `🎒 ${res.item.name} (${res.item.gold_value} gp) added to your Item Backpack.`,
          "info",
        );
      }
      // Mark the Tree entry on the Dungeon Sheet with a check
      applyToArea({ feature_used: true });
      onAdventurerUpdate?.();
    } catch (err) {
      const e = err as { detail?: string; message?: string };
      setGeographicError(e.detail ?? e.message ?? "Failed to pick a flower");
    } finally {
      setIsPickingFlower(false);
    }
  };

  const troveInfo = geographicResult ? parseTrove(geographicResult.details) : null;
  const isTrove =
    !!geographicResult &&
    /treasure trove/i.test(geographicResult.name) &&
    !!troveInfo?.mult &&
    troveInfo.options.length > 0;
  const activeTrove = trove && geographicResult && trove.resultId === geographicResult.id ? trove : null;

  const handleTroveGold = async () => {
    if (!geographicResult || !troveInfo?.mult || activeTrove?.gold != null) return;
    const d100 = Math.floor(Math.random() * 100) + 1;
    const gold = d100 * troveInfo.mult;
    try {
      const adv = await get<{ gold: number }>(`/adventurers/${adventurerId}`);
      await put(`/adventurers/${adventurerId}`, { gold: (adv.gold ?? 0) + gold });
      addDungeonRollToActionLog(
        adventurerId,
        `💰 Treasure Trove: ${d100} × ${troveInfo.mult} = ${gold} gold added to your Adventure Sheet.`,
        "info",
      );
      persistTrove({ resultId: geographicResult.id, d100, gold, option: null, used: 0 });
      // Mark the Treasure Trove entry on the Dungeon Sheet with a check
      applyToArea({ feature_used: true });
      onAdventurerUpdate?.();
    } catch (err: unknown) {
      const e = err as { detail?: string; message?: string };
      setGeographicError(e.detail ?? e.message ?? "Failed to add the Treasure Trove gold");
    }
  };

  const handleTroveOption = (option: string) => {
    if (!activeTrove || activeTrove.option || activeTrove.gold == null) return;
    persistTrove({ ...activeTrove, option });
  };

  const handleTroveRoll = async () => {
    if (!activeTrove?.option) return;
    const [letter, count] = activeTrove.option.split(":");
    if (activeTrove.used >= Number(count)) return;
    const d100 = Math.floor(Math.random() * 100) + 1;
    persistTrove({ ...activeTrove, used: activeTrove.used + 1 });
    await handleTableRoll(`treasure_${letter.toLowerCase()}` as TableKind, d100);
  };


  // ── Follow-up table rolls (Weapons, Armor, Needed, Treasure A/B/C) ───────

  /** Modifier the latest Find result asks for (e.g. "roll on Table A - Armor + 15"). */
  const tableModHint = (() => {
    const m = findResult?.details.match(/([+-])\s*(\d+)\s*\.?\s*$/);
    return m ? (m[1] === "-" ? -1 : 1) * parseInt(m[2], 10) : 0;
  })();
  const tableMod =
    tableModInput.trim() === "" || isNaN(parseInt(tableModInput, 10))
      ? tableModHint
      : parseInt(tableModInput, 10);

  type TableKind =
    | "weapon"
    | "armor"
    | "needed"
    | "treasure_a"
    | "treasure_b"
    | "treasure_c"
    | "legends"
    | "spells"
    | "parts_1"
    | "parts_2"
    | "parts_3"
    | "parts_4";

  /** A Scroll (Find / Treasure) is a one-shot; a torn page or Spell Book teaches the spell. */
  const spellAsHint: "scroll" | "spell" = /scroll/i.test(findResult?.details ?? "")
    ? "scroll"
    : "spell";
  const spellAs = spellAsInput || spellAsHint;
  const titleCase = (t: string) =>
    t.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());

  const rnd100 = () => Math.floor(Math.random() * 100) + 1;
  const log = (msg: string, type: "info" | "error" = "info") =>
    addDungeonRollToActionLog(adventurerId, msg, type);
  // d6 ÷ 2 (rounded up) starting damage tracks for found gear, as on the Game Play page
  const startingTracks = () => Math.ceil((Math.floor(Math.random() * 6) + 1) / 2);

  interface TreasureRow {
    treasure_name: string;
    treasure_description: string;
    gp_value: number | null;
    table: string | null;
    item_type: string | null;
    apply_to: string | null;
    modifier: number | null;
  }
  interface LegendRow {
    legends_name: string;
    gp_value: number;
    fix_cost: number;
    adjustment_number: number;
    adjustment_value: string;
    special_effect: string | null;
  }
  const BONUS_LABEL: Record<string, string> = {
    damage: "Dmg",
    defense: "Def",
    strength: "Str",
    dexterity: "Dex",
    intelligence: "Int",
    health_points: "HP",
    none: "",
  };

  const rollSpellName = async () => {
    const sp = await get<{ spell_name: string; spell_description: string; cost_text: string }>(
      `/spells/roll/${rnd100()}`,
    );
    return { name: titleCase(sp.spell_name), desc: sp.spell_description, cost: sp.cost_text };
  };

  const addCustomItem = (name: string, gp: number, source: string) =>
    post(`/adventurers/${adventurerId}/item-backpack/custom`, {
      name,
      gold_value: gp,
      quantity: 1,
      source_table: source,
    });

  /** Rolls a base weapon/armor, applies the prefix bonus or Legend, and adds it to the Equipment Backpack. */
  const rollGear = async (
    gear: "weapon" | "armor",
    opts: { prefix?: string; bonus?: number; legendary?: boolean; source: string },
  ) => {
    const found = await get<{ id: number; name: string }>(
      `/${gear === "weapon" ? "weapons" : "armor"}/roll/${rnd100()}`,
    );
    const mods: Record<string, unknown> = {};
    if (opts.prefix) {
      mods.prefix = opts.prefix;
      if (gear === "weapon") mods.dmg = opts.bonus ?? 0;
      else mods.def = opts.bonus ?? 0;
    }
    let legendNote = "";
    if (opts.legendary) {
      const l = await get<LegendRow>(`/legends/${"roll"}/${rnd100()}`);
      if (l.special_effect === "spell_imbue") {
        const spell = await rollSpellName();
        mods.suffix = spell.name;
        mods.legend = {
          name: "",
          adjustment_number: 0,
          adjustment_value: "none",
          gp_value: l.gp_value,
          fix_cost: l.fix_cost,
        };
        legendNote = `imbued with ${spell.name}`;
      } else {
        mods.legend = {
          name: l.legends_name.replace(/^LEGEND/, found.name),
          adjustment_number: l.adjustment_number,
          adjustment_value: l.adjustment_value,
          gp_value: l.gp_value,
          fix_cost: l.fix_cost,
        };
        legendNote = `+${l.adjustment_number} ${BONUS_LABEL[l.adjustment_value] ?? l.adjustment_value}, worth ${l.gp_value} gp`;
      }
    }
    const tracks = startingTracks();
    const bp = await get<{ slot: number }[]>(`/adventurers/${adventurerId}/equipment-backpack`);
    const used = new Set(bp.map((b) => b.slot));
    const slot = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].find((n) => !used.has(n));
    if (!slot) {
      const name = [opts.prefix, found.name].filter(Boolean).join(" ");
      log(`Your Equipment Backpack is full — ${name} was not added.`, "error");
      return { name, text: "", added: false, legendNote, tracks };
    }
    const created = await post<{ name: string; mods_text: string }>(
      `/adventurers/${adventurerId}/equipment-backpack`,
      {
        slot,
        [gear === "weapon" ? "weapon_template_id" : "armor_template_id"]: found.id,
        damage_tracks: tracks,
        mods: Object.keys(mods).length ? mods : undefined,
      },
    );
    log(
      `🎒 ${created.name}${created.mods_text ? ` (${created.mods_text})` : ""} added to your Equipment Backpack (slot ${slot}) with ${tracks} damage tracks.`,
    );
    return { name: created.name, text: created.mods_text, added: true, legendNote, tracks };
  };

  /** Resolves one Treasure A/B/C result: awards it and reports any table to roll next. */
  const processTreasure = async (found: TreasureRow, letter: string) => {
    const none = { entries: [] as string[], note: "", next: undefined as TableKind | undefined };
    const gp = found.gp_value ?? 0;
    const card = (title: string, detail: string) => ({ title, detail: detail || found.treasure_description });

    if (found.table === "treasure_b" || found.table === "treasure_c") {
      return {
        ...none,
        ...card(found.treasure_name, ""),
        note: `Rolling on ${found.table === "treasure_b" ? "Treasure B" : "Treasure C"}…`,
        next: found.table as TableKind,
      };
    }

    if (found.table === "armor" || found.table === "weapon") {
      const legendary = found.apply_to === "legends";
      const prefix = legendary ? undefined : found.treasure_name.split(" ")[0];
      const g = await rollGear(found.table, {
        prefix,
        bonus: found.modifier ?? 0,
        legendary,
        source: `Treasure ${letter}`,
      });
      const detail = legendary ? g.legendNote : g.text;
      return {
        ...none,
        entries: [`↳ ${g.name}${g.text ? ` (${g.text})` : ""}`],
        ...card(g.name, detail),
        note: g.added ? "Added to your Equipment Backpack." : "Equipment Backpack is full.",
      };
    }

    if (found.table === "spells") {
      const twice = /twice/i.test(found.treasure_description);
      const spells = [await rollSpellName()];
      if (twice) spells.push(await rollSpellName());
      const isBook = /book/i.test(found.treasure_name);
      const itemName = isBook
        ? `Spell Book: ${spells.map((x) => x.name).join(", ")}`
        : `Scroll of ${spells[0].name}`;
      await addCustomItem(itemName, isBook ? 0 : 200, `Treasure ${letter}`);
      log(`🎒 ${itemName} added to your Item Backpack.`);
      return {
        ...none,
        entries: [`↳ ${itemName}`],
        ...card(itemName, spells.map((x) => `${x.name}: ${x.desc} (Cost: ${x.cost})`).join(" · ")),
        note: "Added to your Item Backpack.",
      };
    }

    if (found.item_type === "ring" || found.item_type === "necklace") {
      const base = found.item_type === "ring" ? "Ring" : "Necklace";
      const l = await get<LegendRow>(`/legends/roll/${rnd100()}`);
      let name: string;
      let detail: string;
      if (l.special_effect === "spell_imbue") {
        const spell = await rollSpellName();
        name = `${base} of ${spell.name}`;
        detail = `Imbued with ${spell.name}: ${spell.desc} (Cost: ${spell.cost})`;
      } else {
        const bonus = `+${l.adjustment_number} ${BONUS_LABEL[l.adjustment_value] ?? l.adjustment_value}`;
        name = `${l.legends_name.replace(/^LEGEND/, base)} (${bonus})`;
        detail = `${bonus} — worth ${l.gp_value} gp`;
      }
      await addCustomItem(name, l.gp_value, `Treasure ${letter}`);
      log(`🎒 ${name} added to your Item Backpack.`);
      return { ...none, entries: [`↳ ${name}`], ...card(name, detail), note: "Added to your Item Backpack." };
    }

    if (/pieces/i.test(found.treasure_name)) {
      const adv = await get<{ gold: number }>(`/adventurers/${adventurerId}`);
      await put(`/adventurers/${adventurerId}`, { gold: (adv.gold ?? 0) + gp });
      log(`💰 +${gp} gold added to your Adventure Sheet.`);
      return { ...none, ...card(found.treasure_name, ""), note: `+${gp} gold.` };
    }

    const objective = found.item_type === "objective";
    await addCustomItem(found.treasure_name, gp, `Treasure ${letter}`);
    log(`🎒 ${found.treasure_name} added to your Item Backpack.`);
    return {
      ...none,
      ...card(found.treasure_name, ""),
      note: objective
        ? `Added to your Item Backpack — check your Quest; if it isn't needed, sell it for ${gp} gp.`
        : "Added to your Item Backpack.",
    };
  };

  const handleTableRoll = async (kind: TableKind, rollOverride?: number) => {
    const roll = rollOverride ?? effectiveD100Roll ?? lastD100Roll;
    if (roll === null) return;
    // A Treasure Trove supplies its own rolls, so the Find modifier doesn't apply.
    let mod = rollOverride !== undefined ? 0 : tableMod;
    // A Fate potion's "+N to the next table roll" is spent on this roll.
    let boost = 0;
    if (rollOverride === undefined) {
      try {
        const a = await get<{ active_effects?: { kind: string; value: number }[] }>(
          `/adventurers/${adventurerId}`,
        );
        boost = (a.active_effects ?? [])
          .filter((e) => e.kind === "table_roll")
          .reduce((t, e) => t + e.value, 0);
      } catch {
        boost = 0;
      }
      if (boost > 0) {
        mod += boost;
        await post(`/adventurers/${adventurerId}/effects/consume`, { kinds: ["table_roll"] }).catch(() => {});
        queryClient.invalidateQueries({ queryKey: ["adventurers"] });
        log(`🧪 Fate boost: +${boost} to this table roll.`);
      }
    }
    const modified = Math.min(100, Math.max(1, roll + mod));
    const modStr = mod !== 0 ? ` ${mod > 0 ? "+" : ""}${mod} = ${modified}` : "";

    setIsFetchingTable(true);
    setTableError(null);
    try {
      if (kind === "weapon" || kind === "armor") {
        const isWeapon = kind === "weapon";
        const found = await get<{ id: number; name: string; slot?: string }>(
          `/${isWeapon ? "weapons" : "armor"}/roll/${modified}`,
        );
        const tracks = startingTracks();
        appendRef("find_ref", `${isWeapon ? "W" : "A"}${modified} ${found.name}`);
        const label = isWeapon ? "Weapon" : `Armor (${found.slot})`;
        log(`${label}: ${found.name} (roll ${roll}${modStr}) with ${tracks} damage tracks`);
        showTableResult({
          title: found.name,
          detail: `${label} — ${tracks} damage track${tracks === 1 ? "" : "s"}`,
        });
        // Add to the Equipment Backpack in the first free slot (1–10)
        const bp = await get<{ slot: number }[]>(`/adventurers/${adventurerId}/equipment-backpack`);
        const used = new Set(bp.map((b) => b.slot));
        const slot = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].find((n) => !used.has(n));
        if (!slot) {
          log(`Your Equipment Backpack is full — ${found.name} was not added.`, "error");
        } else {
          await post(`/adventurers/${adventurerId}/equipment-backpack`, {
            slot,
            [isWeapon ? "weapon_template_id" : "armor_template_id"]: found.id,
            damage_tracks: tracks,
          });
          log(`🎒 ${found.name} added to your Equipment Backpack (slot ${slot}).`);
        }
      } else if (kind === "needed") {
        const found = await get<{
          item_name: string;
          details: string;
          gold_value: number;
          details_effects: { picks?: number; food?: number; oil?: number }[];
        }>(`/needed/roll/${modified}`);
        appendRef("find_ref", `N${modified} ${found.item_name}`);
        log(`Needed: ${found.item_name} — ${found.details} (roll ${roll}${modStr})`);
        const eff = found.details_effects?.[0] ?? {};
        const counter = eff.picks
          ? (["picks_count", eff.picks] as const)
          : eff.food
            ? (["food_count", eff.food] as const)
            : eff.oil
              ? (["oil_count", eff.oil] as const)
              : null;
        if (counter) {
          // Picks / Food / Oil go straight onto the Adventure Sheet counters
          const adv = await get<Record<string, number>>(`/adventurers/${adventurerId}`);
          await put(`/adventurers/${adventurerId}`, {
            [counter[0]]: (adv[counter[0]] ?? 0) + counter[1],
          });
          log(`✔️ +${counter[1]} ${counter[0].replace("_count", "")} added to your Adventure Sheet.`);
          showTableResult({ title: found.item_name, detail: found.details, note: "Added to your counters." });
        } else {
          await post(`/adventurers/${adventurerId}/item-backpack/custom`, {
            name: found.item_name,
            gold_value: found.gold_value ?? 0,
            quantity: 1,
            source_table: "Needed",
          });
          log(`🎒 ${found.item_name} added to your Item Backpack.`);
          showTableResult({ title: found.item_name, detail: found.details, note: "Added to your Item Backpack." });
        }
      } else if (kind === "spells") {
        const found = await get<{
          spell_name: string;
          spell_description: string;
          cost_text: string;
        }>(`/spells/roll/${modified}`);
        const nice = titleCase(found.spell_name);
        const asScroll = spellAs === "scroll";
        const itemName = asScroll ? `Scroll of ${nice}` : `Spell: ${nice}`;
        appendRef("find_ref", `S${modified} ${itemName}`);
        log(`Spell: ${nice} — cost ${found.cost_text} (roll ${roll}${modStr})`);
        await post(`/adventurers/${adventurerId}/item-backpack/custom`, {
          name: itemName,
          gold_value: asScroll ? 200 : 0,
          quantity: 1,
          source_table: "Spells",
        });
        log(`🎒 ${itemName} added to your Item Backpack.`);
        showTableResult({
          title: itemName,
          detail: `${found.spell_description} (Cost: ${found.cost_text})`,
          note: "Added to your Item Backpack.",
        });
      } else if (kind === "legends") {
        const found = await get<{
          legends_name: string;
          gp_value: number;
          adjustment_number: number;
          adjustment_value: string;
          special_effect: string | null;
        }>(`/legends/roll/${modified}`);
        if (found.special_effect === "spell_imbue") {
          appendRef("find_ref", `L${modified} Spell-imbued item`);
          log(`Legends: imbued with a spell (roll ${roll}${modStr}) — roll on the Spells table`);
          showTableResult({
            title: "Spell-imbued Item",
            detail: found.legends_name,
            note: "Now roll on the Spells table and add the spell's name after the item as a suffix.",
          });
        } else {
          appendRef("find_ref", `L${modified} ${found.legends_name}`);
          log(`Legends: ${found.legends_name} (roll ${roll}${modStr})`);
          await post(`/adventurers/${adventurerId}/item-backpack/custom`, {
            name: found.legends_name,
            gold_value: found.gp_value ?? 0,
            quantity: 1,
            source_table: "Legends",
          });
          log(`🎒 ${found.legends_name} added to your Item Backpack.`);
          showTableResult({
            title: found.legends_name,
            detail: `+${found.adjustment_number} ${found.adjustment_value.replace("_", " ")} — worth ${found.gp_value} gp`,
            note: "Added to your Item Backpack.",
          });
        }
      } else if (kind.startsWith("parts_")) {
        const n = kind.slice(-1);
        const found = await get<{
          part_name: string;
          part_description: string | null;
          gp_value: number | null;
          special_effect: string | null;
        }>(`/${kind}/roll/${modified}`);
        const gp = found.gp_value ?? 0;
        if (found.special_effect === "roll_again") {
          const chain = partsChain ?? { names: [], gp: 0 };
          setPartsChain({ names: [...chain.names, found.part_name], gp: chain.gp + gp });
          log(`Parts ${n}: ${found.part_name} — roll again (roll ${roll}${modStr})`);
          showTableResult({
            title: [...chain.names, found.part_name].join(" "),
            detail: "Roll again on the same Parts table.",
            note: "Roll a d100 and press the same Parts button again to finish the part.",
          });
        } else {
          const name = [...(partsChain?.names ?? []), found.part_name].join(" ");
          const total = (partsChain?.gp ?? 0) + gp;
          setPartsChain(null);
          appendRef("find_ref", `P${n}-${modified} ${name}`);
          log(`Parts ${n}: ${name} — ${total} gp (roll ${roll}${modStr})`);
          await post(`/adventurers/${adventurerId}/item-backpack/custom`, {
            name,
            gold_value: total,
            quantity: 1,
            source_table: `Parts ${n}`,
          });
          log(`🎒 ${name} added to your Item Backpack.`);
          showTableResult({
            title: name,
            detail: `${found.part_description ?? "Monster part"} — worth ${total} gp`,
            note: "Added to your Item Backpack.",
          });
        }
      } else {
        // Treasure A / B / C — follow-up rolls (gear, spells, legends, next table) are made here
        // with their own d100s, so the whole chain lands in the tile's Search Results at once.
        const entries: string[] = [];
        const notes: string[] = [];
        let card = { title: "", detail: "", note: "" };
        let nextKind: TableKind = kind;
        let nextRoll = modified;
        let first = true;
        for (let hops = 0; hops < 4; hops++) {
          const letter = nextKind.slice(-1).toUpperCase();
          const found = await get<TreasureRow>(`/${nextKind}/roll/${nextRoll}`);
          entries.push(`T${letter}${nextRoll} ${found.treasure_name}`);
          log(`Treasure ${letter}: ${found.treasure_name} (roll ${first ? roll : nextRoll}${first ? modStr : ""})`);
          first = false;
          const res = await processTreasure(found, letter);
          entries.push(...res.entries);
          if (res.note) notes.push(res.note);
          card = { title: res.title, detail: res.detail, note: notes.join(" ") };
          if (!res.next) break;
          nextKind = res.next;
          nextRoll = rnd100();
        }
        appendRef("find_ref", entries.join("\n"));
        showTableResult({
          title: card.title,
          detail: card.detail,
          note: card.note || undefined,
        });
      }
      onAdventurerUpdate?.();
    } catch (err: unknown) {
      const e = err as { detail?: string; message?: string };
      const msg = e.detail ?? e.message ?? "Failed to roll on that table";
      setTableError(msg);
      log(msg, "error");
    } finally {
      setIsFetchingTable(false);
    }
  };

  // ── Combat button handler ────────────────────────────────────────────────

  const [isStartingCombat, setIsStartingCombat] = useState(false);
  const [combatStartError, setCombatStartError] = useState<string | null>(null);

  const handleStartCombat = async () => {
    const roll = effectiveD100Roll ?? lastD100Roll;
    if (roll === null || !encounterResult) return;

    setIsStartingCombat(true);
    setCombatStartError(null);

    try {
      // The Combat Track entry is added when the monster is defeated (see CombatPanel),
      // so fled/escaped monsters and restarted fights don't leave duplicates.
      // Notify GameHub to switch to gameplay tab with this encounter
      onStartCombat?.(encounterResult, roll);
    } catch {
      setCombatStartError("Failed to start combat. Please try again.");
    } finally {
      setIsStartingCombat(false);
    }
  };

  if (mapsLoading) return <div className="dungeon-loading">Loading maps…</div>;

  const hasRecentRoll = (effectiveD100Roll ?? lastD100Roll) !== null;

  // Once the door this roll was applied to has been opened (or removed), the
  // rolled door's description card is no longer needed; the code stays on the door.
  const appliedDoorId = doorResult?.applied_door_id;
  const appliedDoor =
    appliedDoorId !== undefined
      ? activeMap?.areas.flatMap((a) => a.doors).find((d) => d.id === appliedDoorId)
      : undefined;
  const visibleDoorResult =
    doorResult &&
    !(appliedDoorId !== undefined && activeMap && (!appliedDoor || appliedDoor.is_opened))
      ? doorResult
      : null;

  return (
    <div className="dungeon-map-page">
      {/* Sidebar */}
      <div className="dungeon-sidebar">
        <div className="map-selector">
          <div className="map-selector-header">
            <span className="map-selector-title">Maps</span>
            <button
              className="new-map-btn"
              onClick={() => setShowNewMapForm((v) => !v)}
            >
              + New
            </button>
          </div>

          {showNewMapForm && (
            <div className="new-map-form">
              <input
                type="text"
                placeholder="Map name…"
                value={newMapName}
                onChange={(e) => setNewMapName(e.target.value)}
                onKeyDown={(e) =>
                  e.key === "Enter" && createMapMutation.mutate()
                }
              />
              <button onClick={() => createMapMutation.mutate()}>Create</button>
            </div>
          )}

          {maps.length === 0 && !showNewMapForm && (
            <p className="no-maps-hint">
              No maps yet. Create one to start exploring.
            </p>
          )}

          <ul className="map-list">
            {[...maps]
              .sort((a, b) => Number(a.is_complete) - Number(b.is_complete))
              .map((m) => (
              <li
                key={m.id}
                className={`map-list-item ${m.id === activeMapId ? "active" : ""}`}
                onClick={() => {
                  setActiveMapId(m.id);
                  setSelectedArea(null);
                  setPendingTile(null);
                  setConfirmDeleteId(null);
                }}
              >
                <span className="map-list-name">
                  {m.is_complete ? "✔ " : ""}
                  {m.name}
                </span>
                <span className="map-area-count">{m.areas.length} areas</span>
                {confirmDeleteId === m.id ? (
                  <span
                    className="map-delete-confirm"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <span className="map-delete-confirm-label">Delete?</span>
                    <button
                      className="map-delete-yes"
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteMapMutation.mutate(m.id);
                      }}
                    >
                      Yes
                    </button>
                    <button
                      className="map-delete-no"
                      onClick={(e) => {
                        e.stopPropagation();
                        setConfirmDeleteId(null);
                      }}
                    >
                      No
                    </button>
                  </span>
                ) : (
                  <button
                    className="map-delete-btn"
                    title="Delete map"
                    onClick={(e) => {
                      e.stopPropagation();
                      setConfirmDeleteId(m.id);
                    }}
                  >
                    ✕
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>

        {activeMapId && !isComplete && (
          <TileRoller
            onSelectTile={(tile) => {
              setPendingTile(tile);
              setSelectedArea(null);
            }}
          />
        )}

        {selectedArea && activeMap && !isComplete && (
          <AreaDetailPanel
            area={selectedArea}
            mapId={activeMap.id}
            onClose={() => setSelectedArea(null)}
            onSetCurrent={() => {
              setTimeAdvanceSignal((n) => n + 1);
              void checkSurfaceReturn(selectedArea.id);
            }}
            doorResult={
              visibleDoorResult?.rolled_area_id === selectedArea.id
                ? visibleDoorResult
                : null
            }
            onDoorCodeApplied={(doorId) =>
              persistDoorResult(
                doorId !== undefined && doorResult
                  ? { ...doorResult, applied_door_id: doorId }
                  : null,
              )
            }
            adventurerId={adventurerId}
            onAdventurerUpdate={onAdventurerUpdate}
            onLeverUsed={({ code, remaining }) => {
              addDungeonRollToActionLog(
                adventurerId,
                `🔧 Used a Lever to open the ${code} door (${remaining} left).`,
                "info",
              );
              journalEvent(adventurerId, "lever", { code });
            }}
            onAreaUpdate={(updatedArea) => setSelectedArea(updatedArea)}
          />
        )}
      </div>

      {/* Main map */}
      <div className="dungeon-main">
        {pendingTile && (
          <div className="placement-banner">
            Placing Tile #{pendingTile.tile_number} ({pendingTile.color_type}) —
            click any empty cell to place, or{" "}
            <button
              className="cancel-link"
              onClick={() => setPendingTile(null)}
            >
              cancel
            </button>
            {placeError && (
              <div style={{ marginTop: 4, color: "#fecaca" }}>
                ⚠ Could not place the tile: {placeError}
              </div>
            )}
          </div>
        )}

        {!activeMap ? (
          <div className="dungeon-empty-state">
            <h3>No map selected</h3>
            <p>Create a new map or select one from the sidebar.</p>
          </div>
        ) : (
          <>
            <div className="dungeon-map-header">
              <div className="dungeon-map-header-row">
                <h2 className="dungeon-map-title">
                  {activeMap.name}
                  {isComplete && (
                    <span className="dungeon-complete-badge">✔ Complete</span>
                  )}
                </h2>
                <div className="dungeon-complete-controls">
                  {isComplete ? (
                    <button
                      className="cancel-link"
                      disabled={completeMapMutation.isPending}
                      onClick={() =>
                        completeMapMutation.mutate({
                          mapId: activeMap.id,
                          value: false,
                        })
                      }
                    >
                      Reopen
                    </button>
                  ) : confirmComplete ? (
                    <span
                      className="dungeon-complete-confirm"
                      title="Mark complete? A completed dungeon can't be explored again"
                    >
                      <button
                        className="map-delete-yes"
                        disabled={completeMapMutation.isPending}
                        onClick={() =>
                          completeMapMutation.mutate({
                            mapId: activeMap.id,
                            value: true,
                          })
                        }
                      >
                        Yes
                      </button>
                      <button
                        className="map-delete-no"
                        onClick={() => setConfirmComplete(false)}
                      >
                        No
                      </button>
                    </span>
                  ) : (
                    <button
                      className="dungeon-complete-btn"
                      title="Mark this dungeon as complete"
                      onClick={() => setConfirmComplete(true)}
                    >
                      ✔ Complete
                    </button>
                  )}
                </div>
                {!isComplete && <div className="time-track-group">
                  <InfoTooltip
                    title="Time Tracker Info"
                    info={
                      <div>
                        <p>
                          Time is important to track in the dungeon. As
                          Adventurers attempt to solve certain tasks, time ticks
                          away and there is a chance a wandering Monster may
                          surprise them, or their lantern may need refueling.
                          The time track covers a full twelve hours of time
                          (half a day) and when the rules instruct a player to
                          add time to the track, it will be done here by
                          selecting the +1 clock icon.
                        </p>
                        <p>
                          At various times the track will trigger an effect and
                          ask the player to spend a flask of oil, eat some food,
                          or roll to see if they encounter a wandering Monster.
                          When the last clock face is shaded on the track, the
                          player refreshes it by clicking the last tick which
                          will reset the timer and then checks for Poison and
                          Disease effects.
                        </p>
                      </div>
                    }
                    size="small"
                  />
                  <TimeTrackWidget
                    adventurerId={adventurerId}
                    onAdventurerUpdate={onAdventurerUpdate}
                    encounterModifier={encounterModifier}
                    onStartCombat={onStartCombat}
                    advanceSignal={timeAdvanceSignal}
                  />
                </div>}
              </div>
              {completeMapMutation.isError && (
                <div className="dungeon-complete-warning" role="alert">
                  <span>
                    {(completeMapMutation.error as { message?: string })
                      ?.message ?? "Could not complete this dungeon."}
                  </span>
                  {onOpenCombatTrack && (
                    <button
                      className="cancel-link"
                      onClick={() => {
                        completeMapMutation.reset();
                        onOpenCombatTrack();
                      }}
                    >
                      Open Combat Track
                    </button>
                  )}
                  <button
                    className="result-close-btn"
                    aria-label="Dismiss"
                    onClick={() => completeMapMutation.reset()}
                  >
                    ✕
                  </button>
                </div>
              )}
              <div className="dungeon-legend">
                <span className="legend-dot yellow" /> Nothing
                <span className="legend-dot red" /> Encounter
                <span className="legend-dot green" /> Geographic
                <span className="legend-dot blue" /> Objective
              </div>
            </div>
            {isComplete && (
              <div className="placement-banner">
                This dungeon is complete — view only. Create a new map to move
                on to another dungeon.
              </div>
            )}
            <DungeonGrid
              areas={activeMap.areas}
              pendingTileNumber={pendingTile?.tile_number ?? null}
              selectedAreaId={selectedArea?.id ?? null}
              onCellClick={handleCellClick}
              onAreaClick={handleAreaClick}
            />
          </>
        )}
      </div>

      {/* Dice Roller Panel (right side) */}
      <div className="dungeon-dice-panel">
        <DiceRollerPanel
          adventurerId={adventurerId}
          fate={adventurer?.fate ?? 0}
          onFateUpdated={() => {
            onAdventurerUpdate?.();
          }}
          onRollComplete={handleRollComplete}
          externalRollHistory={rollHistory}
          onClearHistory={() => persistRollHistory([])}
          onEffectiveResultChange={handleEffectiveResultChange}
        />

        {/* Door lookup button, Find lookup button, Items lookup button, Encounter lookup button, Geographic lookup button & result */}
        {!isComplete && rollHistory.some((r) => r.dieType === "d100") && (
          <div className="door-lookup-section">
            <div className="door-lookup-header">
              <span className="door-lookup-label">Table Lookups</span>
              <div className="table-lookup-buttons">
                <button
                  className="game-button door-lookup-btn"
                  onClick={handleGetDoor}
                  disabled={!hasRecentRoll || isFetchingDoor}
                  title={
                    hasRecentRoll
                      ? `Door for roll ${lastD100Roll}`
                      : "Roll d100 first"
                  }
                >
                  {isFetchingDoor ? "..." : "🚪 Door"}
                </button>
                <button
                  className="game-button door-lookup-btn"
                  onClick={handleGetFind}
                  disabled={!hasRecentRoll || isFetchingFind}
                  title={
                    hasRecentRoll
                      ? `Find for roll ${lastD100Roll}${findModifier !== 0 ? ` (modified by ${findModifier} for current area)` : ""}`
                      : "Roll d100 first"
                  }
                >
                  {isFetchingFind
                    ? "..."
                    : `🔍 Search${findModifier !== 0 ? ` (+${findModifier} for current area)` : ""}`}
                </button>

                <button
                  className="game-button door-lookup-btn"
                  onClick={handleGetItems}
                  disabled={!hasRecentRoll || isFetchingItems}
                  title={
                    hasRecentRoll
                      ? `Items for roll ${lastD100Roll}${findModifier !== 0 ? ` (modified by ${findModifier} for current area)` : ""}`
                      : "Roll d100 first"
                  }
                >
                  {isFetchingItems ? "..." : "📦 Items"}
                </button>

                <button
                  className="game-button door-lookup-btn"
                  onClick={() => handleTableRoll("weapon")}
                  disabled={!hasRecentRoll || isFetchingTable}
                  title={
                    hasRecentRoll
                      ? `Table W – Weapons for roll ${lastD100Roll}${tableMod !== 0 ? ` (${tableMod > 0 ? "+" : ""}${tableMod})` : ""}`
                      : "Roll d100 first"
                  }
                >
                  {isFetchingTable ? "..." : "🗡️ Weapon"}
                </button>

                <button
                  className="game-button door-lookup-btn"
                  onClick={() => handleTableRoll("armor")}
                  disabled={!hasRecentRoll || isFetchingTable}
                  title={
                    hasRecentRoll
                      ? `Table A – Armor for roll ${lastD100Roll}${tableMod !== 0 ? ` (${tableMod > 0 ? "+" : ""}${tableMod})` : ""}`
                      : "Roll d100 first"
                  }
                >
                  {isFetchingTable ? "..." : "🛡️ Armor"}
                </button>

                <button
                  className="game-button door-lookup-btn"
                  onClick={() => handleTableRoll("needed")}
                  disabled={!hasRecentRoll || isFetchingTable}
                  title={
                    hasRecentRoll
                      ? `Table N – Needed for roll ${lastD100Roll}${tableMod !== 0 ? ` (${tableMod > 0 ? "+" : ""}${tableMod})` : ""}`
                      : "Roll d100 first"
                  }
                >
                  {isFetchingTable ? "..." : "🧪 Needed"}
                </button>

                <button
                  className="game-button door-lookup-btn"
                  onClick={() => handleTableRoll("treasure_a")}
                  disabled={!hasRecentRoll || isFetchingTable}
                  title={
                    hasRecentRoll
                      ? `Table TA – Treasure A for roll ${lastD100Roll}${tableMod !== 0 ? ` (${tableMod > 0 ? "+" : ""}${tableMod})` : ""}`
                      : "Roll d100 first"
                  }
                >
                  {isFetchingTable ? "..." : "💰 TA"}
                </button>

                <button
                  className="game-button door-lookup-btn"
                  onClick={() => handleTableRoll("treasure_b")}
                  disabled={!hasRecentRoll || isFetchingTable}
                  title={
                    hasRecentRoll
                      ? `Table TB – Treasure B for roll ${lastD100Roll}${tableMod !== 0 ? ` (${tableMod > 0 ? "+" : ""}${tableMod})` : ""}`
                      : "Roll d100 first"
                  }
                >
                  {isFetchingTable ? "..." : "💰 TB"}
                </button>

                <button
                  className="game-button door-lookup-btn"
                  onClick={() => handleTableRoll("treasure_c")}
                  disabled={!hasRecentRoll || isFetchingTable}
                  title={
                    hasRecentRoll
                      ? `Table TC – Treasure C for roll ${lastD100Roll}${tableMod !== 0 ? ` (${tableMod > 0 ? "+" : ""}${tableMod})` : ""}`
                      : "Roll d100 first"
                  }
                >
                  {isFetchingTable ? "..." : "💰 TC"}
                </button>

                <button
                  className="game-button door-lookup-btn"
                  onClick={() => handleTableRoll("legends")}
                  disabled={!hasRecentRoll || isFetchingTable}
                  title={
                    hasRecentRoll
                      ? `Table L – Legends for roll ${lastD100Roll}${tableMod !== 0 ? ` (${tableMod > 0 ? "+" : ""}${tableMod})` : ""}`
                      : "Roll d100 first"
                  }
                >
                  {isFetchingTable ? "..." : "🏺 Legends"}
                </button>

                <button
                  className="game-button door-lookup-btn"
                  onClick={() => handleTableRoll("spells")}
                  disabled={!hasRecentRoll || isFetchingTable}
                  title={
                    hasRecentRoll
                      ? `Table S – Spells for roll ${lastD100Roll}${tableMod !== 0 ? ` (${tableMod > 0 ? "+" : ""}${tableMod})` : ""}`
                      : "Roll d100 first"
                  }
                >
                  {isFetchingTable ? "..." : "📜 Spells"}
                </button>

                <button
                  className="game-button door-lookup-btn"
                  onClick={() => handleTableRoll("parts_1")}
                  disabled={!hasRecentRoll || isFetchingTable}
                  title={
                    hasRecentRoll
                      ? `Table P1 – Parts I for roll ${lastD100Roll}${tableMod !== 0 ? ` (${tableMod > 0 ? "+" : ""}${tableMod})` : ""}`
                      : "Roll d100 first"
                  }
                >
                  {isFetchingTable ? "..." : "🦴 P1"}
                </button>

                <button
                  className="game-button door-lookup-btn"
                  onClick={() => handleTableRoll("parts_2")}
                  disabled={!hasRecentRoll || isFetchingTable}
                  title={
                    hasRecentRoll
                      ? `Table P2 – Parts II for roll ${lastD100Roll}${tableMod !== 0 ? ` (${tableMod > 0 ? "+" : ""}${tableMod})` : ""}`
                      : "Roll d100 first"
                  }
                >
                  {isFetchingTable ? "..." : "🦴 P2"}
                </button>

                <button
                  className="game-button door-lookup-btn"
                  onClick={() => handleTableRoll("parts_3")}
                  disabled={!hasRecentRoll || isFetchingTable}
                  title={
                    hasRecentRoll
                      ? `Table P3 – Parts III for roll ${lastD100Roll}${tableMod !== 0 ? ` (${tableMod > 0 ? "+" : ""}${tableMod})` : ""}`
                      : "Roll d100 first"
                  }
                >
                  {isFetchingTable ? "..." : "🦴 P3"}
                </button>

                <button
                  className="game-button door-lookup-btn"
                  onClick={() => handleTableRoll("parts_4")}
                  disabled={!hasRecentRoll || isFetchingTable}
                  title={
                    hasRecentRoll
                      ? `Table P4 – Parts IV for roll ${lastD100Roll}${tableMod !== 0 ? ` (${tableMod > 0 ? "+" : ""}${tableMod})` : ""}`
                      : "Roll d100 first"
                  }
                >
                  {isFetchingTable ? "..." : "🦴 P4"}
                </button>

                <label
                  className="door-lookup-btn"
                  style={{ display: "inline-flex", alignItems: "center", gap: "4px", fontSize: "0.75rem" }}
                  title="Whether a rolled spell is a one-shot Scroll or a learned Spell (auto-detected from the Find result)"
                >
                  Spell as
                  <select
                    value={spellAs}
                    onChange={(e) => setSpellAsInput(e.target.value as "scroll" | "spell")}
                  >
                    <option value="scroll">Scroll</option>
                    <option value="spell">Spell</option>
                  </select>
                </label>

                <label
                  className="door-lookup-btn"
                  style={{ display: "inline-flex", alignItems: "center", gap: "4px", fontSize: "0.75rem" }}
                  title="Modifier for Weapon / Armor / Needed / Treasure rolls (filled in from the Find result, e.g. Armor +15)"
                >
                  Tbl mod
                  <input
                    type="number"
                    value={tableModInput}
                    placeholder={String(tableModHint)}
                    onChange={(e) => setTableModInput(e.target.value)}
                    style={{ width: "3.5rem" }}
                  />
                </label>

                <button
                  className="game-button door-lookup-btn"
                  onClick={handleGetEncounter}
                  disabled={!hasRecentRoll || isFetchingEncounter}
                  title={
                    hasRecentRoll
                      ? `Encounter for roll ${lastD100Roll}${encounterModifier !== 0 ? ` (Enc Mod: ${encounterModifier >= 0 ? "+" : ""}${encounterModifier})` : ""}`
                      : "Roll d100 first"
                  }
                >
                  {isFetchingEncounter
                    ? "..."
                    : `⚔️ Encounter${encounterModifier !== 0 ? ` (${encounterModifier >= 0 ? "+" : ""}${encounterModifier})` : ""}`}
                </button>

                <button
                  className="game-button door-lookup-btn"
                  onClick={handleGetGeographic}
                  disabled={!hasRecentRoll || isFetchingGeographic}
                  title={
                    hasRecentRoll
                      ? `Geographic for roll ${lastD100Roll}`
                      : "Roll d100 first"
                  }
                >
                  {isFetchingGeographic ? "..." : "🗺️ Geographic"}
                </button>
              </div>
            </div>

            {currentLocationArea ? (
              <div className="find-modifier-hint">
                Current tile:{" "}
                <span
                  className={`tile-color-badge color-${currentLocationArea.color_type}`}
                >
                  {currentLocationArea.color_type}
                </span>
                {findModifier !== 0 ? (
                  <>
                    {" "}
                    Find <strong>+{findModifier}</strong>
                  </>
                ) : (
                  <>
                    {" "}
                    Find <strong>No modifier</strong>
                  </>
                )}
                {encounterModifier !== 0 && (
                  <>
                    {" "}
                    | Enc{" "}
                    <strong>
                      {encounterModifier >= 0 ? "+" : ""}
                      {encounterModifier}
                    </strong>
                  </>
                )}
              </div>
            ) : (
              <div className="find-modifier-hint find-modifier-unset">
                {encounterModifier !== 0 ? (
                  <>
                    Enc Mod:{" "}
                    <strong>
                      {encounterModifier >= 0 ? "+" : ""}
                      {encounterModifier}
                    </strong>{" "}
                    — No tile placed yet
                  </>
                ) : (
                  "No tile placed yet — Find table has no modifier"
                )}
              </div>
            )}

            {doorError && <div className="door-error-msg">{doorError}</div>}
            {visibleDoorResult && (
              <div className="door-result-card">
                <button
                  className="result-close-btn"
                  aria-label="Close door result"
                  title="Close"
                  onClick={() => persistDoorResult(null)}
                >
                  ×
                </button>
                <div className="door-result-code">{visibleDoorResult.code}</div>
                <div className="door-result-type">{visibleDoorResult.door_type}</div>
                <div className="door-result-desc">{visibleDoorResult.description}</div>
              </div>
            )}

            {findError && <div className="door-error-msg">{findError}</div>}
            {findResult && (
              <div className="door-result-card">
                <button
                  className="result-close-btn"
                  aria-label="Close find result"
                  title="Close"
                  onClick={() => persistFindResult(null)}
                >
                  ×
                </button>
                <div className="door-result-desc">{findResult.details}</div>
                <div className="door-result-desc">
                  Time Effect: {findResult.time_modifier ?? lastD100Roll}
                </div>
              </div>
            )}

            {itemsError && <div className="door-error-msg">{itemsError}</div>}
            {itemsResult && (
              <div className="door-result-card">
                <button
                  className="result-close-btn"
                  aria-label="Close item result"
                  title="Close"
                  onClick={() => persistItemsResult(null)}
                >
                  ×
                </button>
                <div className="door-result-desc">{itemsResult.name}</div>
                <div className="door-result-desc">
                  {itemsResult.description}
                </div>
              </div>
            )}

            {tableError && <div className="door-error-msg">{tableError}</div>}
            {tableResult && (
              <div className="door-result-card">
                <button
                  className="result-close-btn"
                  aria-label="Close table result"
                  title="Close"
                  onClick={() => setTableResult(null)}
                >
                  ×
                </button>
                <div className="door-result-code">{tableResult.title}</div>
                <div className="door-result-desc">{tableResult.detail}</div>
                {tableResult.note && (
                  <div className="door-result-desc">{tableResult.note}</div>
                )}
              </div>
            )}

            {geographicError && (
              <div className="door-error-msg">{geographicError}</div>
            )}
            {geographicResult && (
              <div className="door-result-card">
                <button
                  className="result-close-btn"
                  aria-label="Close geographic result"
                  title="Close"
                  onClick={() => persistGeographicResult(null)}
                >
                  ×
                </button>
                <div className="door-result-code">{geographicResult.name}</div>
                <div className="door-result-desc">
                  {geographicResult.details}
                </div>
                {trapTest && !geographicResult.trap_result && (
                  <>
                    <div className="door-result-desc">
                      {trapPreview
                        ? `Roll d100 — target ≤ ${trapPreview.target} (${(trapTest.check_required ?? "").slice(0, 3).toUpperCase()} ${trapPreview.stat}${
                            trapTest.check_modifier
                              ? ` ${trapTest.check_modifier > 0 ? "+" : "−"}${Math.abs(trapTest.check_modifier)}`
                              : ""
                          }${trapPreview.bonus > 0 ? ` +${trapPreview.bonus} ${trapPreview.skill}` : ""}). Best of ${(trapTest.skills_affected ?? []).join(" / ")} applies.`
                        : "Loading adventurer..."}
                    </div>
                    <button
                      className="game-button door-lookup-btn"
                      onClick={handleTrapTest}
                      disabled={isTestingTrap || !trapPreview}
                    >
                      {isTestingTrap ? "Testing..." : `🎲 Test ${geographicResult.name}`}
                    </button>
                  </>
                )}
                {isTree && (
                  <>
                    {geographicResult.flower_result ? (
                      <div className="door-result-desc" style={{ fontWeight: 600 }}>
                        🌸 {geographicResult.flower_result.name} (d10{" "}
                        {geographicResult.flower_result.d10_roll}):{" "}
                        <span style={{ fontWeight: 400 }}>{geographicResult.flower_result.text}</span>
                        {geographicResult.flower_result.item &&
                          ` Added “${geographicResult.flower_result.item.name}” (${geographicResult.flower_result.item.gold_value} gp) to your Item Backpack.`}
                      </div>
                    ) : (
                      <button
                        className="game-button door-lookup-btn"
                        onClick={handlePickFlower}
                        disabled={isPickingFlower}
                      >
                        {isPickingFlower ? "Picking..." : "🌸 Pick a flower (roll d10)"}
                      </button>
                    )}
                  </>
                )}
                {chestTrap && (
                  <>
                    {(geographicResult.chest_attempts ?? []).map((a, i) => (
                      <div
                        key={i}
                        className="door-result-desc"
                        style={{ fontWeight: 600, color: a.success ? "#68d391" : "#fc8181" }}
                      >
                        {a.success ? "✓ " : "✗ "}
                        {a.message}
                        {a.other_effects.length > 0 && ` Also resolve: ${a.other_effects.join(", ")}.`}
                      </div>
                    ))}
                    {!geographicResult.chest_opened && (
                      <>
                        <div className="door-result-desc">
                          {trapPreview
                            ? `Optional — roll d100, target ≤ ${trapPreview.target} (${(chestTrap.check_required ?? "").slice(0, 3).toUpperCase()} ${trapPreview.stat}${
                                chestTrap.check_modifier
                                  ? ` ${chestTrap.check_modifier > 0 ? "+" : "−"}${Math.abs(chestTrap.check_modifier)}`
                                  : ""
                              }${trapPreview.bonus > 0 ? ` +${trapPreview.bonus} ${trapPreview.skill}` : ""}). Best of ${(chestTrap.skills_affected ?? []).join(" / ")} applies. Failure costs HP and a Time Track step; you may try again.`
                            : "Loading adventurer..."}
                        </div>
                        <button
                          className="game-button door-lookup-btn"
                          onClick={handleChestTest}
                          disabled={isTestingTrap || !trapPreview}
                        >
                          {isTestingTrap
                            ? "Trying..."
                            : (geographicResult.chest_attempts ?? []).length
                              ? "🎲 Try the chest again"
                              : "🎲 Try to open the chest"}
                        </button>
                      </>
                    )}
                  </>
                )}
                {geographicResult.trap_result && (
                  <div
                    className="door-result-desc"
                    style={{
                      fontWeight: 600,
                      color: geographicResult.trap_result.success ? "#68d391" : "#fc8181",
                    }}
                  >
                    {geographicResult.trap_result.success ? "✓ " : "✗ "}
                    {geographicResult.trap_result.message}
                    {geographicResult.trap_result.other_effects.length > 0 &&
                      ` Also resolve: ${geographicResult.trap_result.other_effects.join(", ")}.`}
                  </div>
                )}
              </div>
            )}
            {isTrove && geographicResult && troveInfo?.mult && (
              <div className="door-result-card">
                <button
                  className="result-close-btn"
                  aria-label="Close treasure trove"
                  title="Close"
                  onClick={() => persistGeographicResult(null)}
                >
                  ×
                </button>
                <div className="door-result-code">💰 Treasure Trove</div>
                <button
                  className="game-button door-lookup-btn"
                  onClick={handleTroveGold}
                  disabled={activeTrove?.gold != null}
                >
                  {activeTrove?.gold != null
                    ? `Gold: ${activeTrove.d100} × ${troveInfo.mult} = ${activeTrove.gold} gp ✔`
                    : `Roll 1d100 × ${troveInfo.mult} for gold`}
                </button>
                {activeTrove?.gold != null && (
                  <>
                    <div className="door-result-desc">
                      {activeTrove.option
                        ? "Treasure chosen:"
                        : "Choose one treasure option:"}
                    </div>
                    {troveInfo.options.map((o) => {
                      const val = `${o.letter}:${o.count}`;
                      const label = `Table T${o.letter} × ${o.count}`;
                      return (
                        <button
                          key={val}
                          className="game-button door-lookup-btn"
                          onClick={() => handleTroveOption(val)}
                          disabled={!!activeTrove.option}
                          style={
                            activeTrove.option === val ? { outline: "2px solid #fbbf24" } : undefined
                          }
                        >
                          {label}
                        </button>
                      );
                    })}
                    {activeTrove.option && (
                      <>
                        <button
                          className="game-button door-lookup-btn"
                          onClick={handleTroveRoll}
                          disabled={
                            isFetchingTable ||
                            activeTrove.used >= Number(activeTrove.option.split(":")[1])
                          }
                        >
                          Roll Table T{activeTrove.option.split(":")[0]} (
                          {activeTrove.used} of {activeTrove.option.split(":")[1]} rolled)
                        </button>
                      </>
                    )}
                  </>
                )}
              </div>
            )}

            {encounterError && (
              <div className="door-error-msg">{encounterError}</div>
            )}
            {encounterResult && (
              <div className="encounter-card">
                <button
                  className="result-close-btn"
                  aria-label="Close encounter"
                  title="Close"
                  onClick={() => persistEncounterResult(null)}
                >
                  ×
                </button>
                <div className="encounter-card-header">
                  <span className="encounter-card-monster">
                    {encounterResult.monster_name}
                  </span>
                  <span className="encounter-card-abilities">
                    {encounterResult.abilities}
                  </span>
                </div>
                <div className="encounter-card-stats">
                  <div className="encounter-stat">
                    <span className="encounter-stat-label">ATK</span>
                    <span className="encounter-stat-value">
                      {encounterResult.attack_value}
                    </span>
                  </div>
                  <div className="encounter-stat">
                    <span className="encounter-stat-label">DEF</span>
                    <span className="encounter-stat-value">
                      {encounterResult.defense_value}
                    </span>
                  </div>
                  <div className="encounter-stat">
                    <span className="encounter-stat-label">DMG</span>
                    <span className="encounter-stat-value">
                      {encounterResult.damage_value}
                    </span>
                  </div>
                  <div className="encounter-stat">
                    <span className="encounter-stat-label">HP</span>
                    <span className="encounter-stat-value">
                      {encounterResult.health_points}
                    </span>
                  </div>
                </div>
                {encounterResult.kill_options.length > 0 && (
                  <div className="encounter-card-kill-options">
                    <span className="encounter-card-kill-label">
                      Kill Options:
                    </span>
                    <div className="encounter-card-kill-list">
                      {encounterResult.kill_options.map((ko, idx) => (
                        <span key={idx} className="encounter-kill-option">
                          {ko.table}
                          {ko.modifier !== 0
                            ? ` (${ko.modifier >= 0 ? "+" : ""}${ko.modifier})`
                            : ""}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                <div className="encounter-card-roll-line">
                  {(() => {
                    const roll = effectiveD100Roll ?? lastD100Roll ?? 0;
                    const adjustedRoll = Math.min(
                      100,
                      Math.max(1, roll + encounterModifier),
                    );
                    return `Roll ${roll}${encounterModifier !== 0 ? ` ${encounterModifier >= 0 ? "+" : ""}${encounterModifier} = ${adjustedRoll}` : ""} (range ${encounterResult.d100_min}-${encounterResult.d100_max})`;
                  })()}
                </div>

                {/* Combat button */}
                <div className="encounter-card-combat-btn-row">
                  {combatStartError && (
                    <div className="door-error-msg">{combatStartError}</div>
                  )}
                  <button
                    className="game-button combat-start-btn"
                    onClick={handleStartCombat}
                    disabled={isStartingCombat || !onStartCombat}
                    title={
                      onStartCombat
                        ? "Move to Game Play and start combat"
                        : "Combat not available"
                    }
                  >
                    {isStartingCombat ? "Starting Combat..." : "⚔️ Combat"}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
      {showSurfacePrompt && (
        <div className="surface-prompt-backdrop">
          <div className="surface-prompt-card" role="dialog" aria-modal="true">
            <div className="surface-prompt-title">⬆️ Quest Complete</div>
            <p className="surface-prompt-desc">
              You are back at the entrance and your quest is complete. Return
              to the surface?
            </p>
            <div className="surface-prompt-actions">
              <button
                className="game-button"
                onClick={() => {
                  setShowSurfacePrompt(false);
                  onReturnToSurface?.();
                }}
              >
                Return to Town
              </button>
              <button
                className="game-button secondary"
                onClick={() => setShowSurfacePrompt(false)}
              >
                Stay in Dungeon
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
