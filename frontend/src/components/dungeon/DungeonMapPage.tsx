import React, { useState, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { dungeonMapsApi, mapAreasApi } from "@/api/maps";
import { get } from "@/api/client";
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

interface DungeonMapPageProps {
  adventurerId: string;
  adventurer?: Adventurer;
  onAdventurerUpdate?: () => void;
}

function getActionLogStorageKey(adventurerId: string): string {
  return `actionLog-${adventurerId}`;
}

function addDungeonRollToActionLog(
  adventurerId: string,
  message: string,
  type: ActionLogEntry["type"] = "roll",
) {
  const key = getActionLogStorageKey(adventurerId);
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

function getRollHistoryKey(adventurerId: string): string {
  return `dungeon-rollHistory-${adventurerId}`;
}

function getLastD100RollKey(adventurerId: string): string {
  return `dungeon-lastD100Roll-${adventurerId}`;
}

export const DungeonMapPage: React.FC<DungeonMapPageProps> = ({
  adventurerId,
  adventurer,
  onAdventurerUpdate,
}) => {
  const queryClient = useQueryClient();
  const [activeMapId, setActiveMapId] = useState<number | null>(null);
  const [pendingTile, setPendingTile] = useState<MapTile | null>(null);
  const [selectedArea, setSelectedArea] = useState<MapArea | null>(null);
  const [newMapName, setNewMapName] = useState("");
  const [showNewMapForm, setShowNewMapForm] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  // Persistent roll history — survives page navigation
  const [rollHistory, setRollHistory] = useState<RollHistoryEntry[]>(() => {
    try {
      const stored = localStorage.getItem(getRollHistoryKey(adventurerId));
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });

  // Persist roll history to localStorage whenever it changes
  const persistRollHistory = (history: RollHistoryEntry[]) => {
    setRollHistory(history);
    try {
      localStorage.setItem(
        getRollHistoryKey(adventurerId),
        JSON.stringify(history),
      );
    } catch {
      // ignore storage errors
    }
  };

  // Persistent last d100 roll — survives page navigation
  const [lastD100Roll, setLastD100Roll] = useState<number | null>(() => {
    try {
      const stored = localStorage.getItem(getLastD100RollKey(adventurerId));
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });

  // Track effective result (raw roll + modifier) for door lookups
  const [effectiveD100Roll, setEffectiveD100Roll] = useState<number | null>(
    () => lastD100Roll,
  );

  const persistLastD100Roll = (roll: number | null) => {
    setLastD100Roll(roll);
    try {
      if (roll !== null) {
        localStorage.setItem(
          getLastD100RollKey(adventurerId),
          JSON.stringify(roll),
        );
      } else {
        localStorage.removeItem(getLastD100RollKey(adventurerId));
      }
    } catch {
      // ignore storage errors
    }
  };

  const handleEffectiveResultChange = useCallback((effectiveResult: number) => {
    setEffectiveD100Roll(effectiveResult);
  }, []);

  // Door lookup result
  const [doorResult, setDoorResult] = useState<DoorResult | null>(null);
  const [isFetchingDoor, setIsFetchingDoor] = useState(false);
  const [doorError, setDoorError] = useState<string | null>(null);
  // Find lookup result
  const [findResult, setFindResult] = useState<FindResult | null>(null);
  const [isFetchingFind, setIsFetchingFind] = useState(false);
  const [findError, setFindError] = useState<string | null>(null);
  // Items lookup result
  const [itemsResult, setItemsResult] = useState<ItemsResult | null>(null);
  const [isFetchingItems, setIsFetchingItems] = useState(false);
  const [itemsError, setItemsError] = useState<string | null>(null);

  const { data: maps = [], isLoading: mapsLoading } = useQuery({
    queryKey: ["dungeon-maps", adventurerId],
    queryFn: () => dungeonMapsApi.listForAdventurer(adventurerId),
  });

  React.useEffect(() => {
    if (!activeMapId && maps.length > 0) setActiveMapId(maps[0].id);
  }, [maps, activeMapId]);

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
  });

  const handleCellClick = (x: number, y: number) => {
    if (!pendingTile || !activeMapId) return;
    placeAreaMutation.mutate({ x, y });
  };

  const handleAreaClick = (area: MapArea) => {
    if (pendingTile) return;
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

    // Track the last d100 roll
    if (dieType === "d100") {
      persistLastD100Roll(result);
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

  const handleGetDoor = async () => {
    const rollToUse = effectiveD100Roll ?? lastD100Roll;
    if (rollToUse === null) return;
    setIsFetchingDoor(true);
    setDoorError(null);
    setDoorResult(null);
    try {
      const door = await get<DoorResult>(`/doors/roll/${rollToUse}`);
      setDoorResult(door);
      addDungeonRollToActionLog(
        adventurerId,
        `Door: ${door.code} — ${door.description} (roll ${rollToUse})`,
        "info",
      );
    } catch (err: unknown) {
      const apiErr = err as { message?: string; detail?: string };
      const msg = apiErr.detail ?? apiErr.message ?? "Failed to fetch door";
      setDoorError(msg);
      addDungeonRollToActionLog(adventurerId, msg, "error");
    } finally {
      setIsFetchingDoor(false);
    }
  };

  const handleGetFind = async () => {
    const rollToUse = effectiveD100Roll ?? lastD100Roll;
    if (rollToUse === null) return;

    const modifiedRoll = Math.min(100, Math.max(1, rollToUse + findModifier));

    setIsFetchingFind(true);
    setFindError(null);
    setFindResult(null);
    try {
      const result = await get<FindResult>(`/find/roll/${modifiedRoll}`);
      setFindResult(result);
      addDungeonRollToActionLog(
        adventurerId,
        `Find: ${result.details} (roll ${rollToUse}${findModifier !== 0 ? ` + ${findModifier} = ${modifiedRoll}` : ""})`,
        "info",
      );
    } catch (err: unknown) {
      const apiErr = err as { message?: string; detail?: string };
      const msg =
        apiErr.detail ?? apiErr.message ?? "Failed to fetch find result";
      setFindError(msg);
      addDungeonRollToActionLog(adventurerId, msg, "error");
    } finally {
      setIsFetchingFind(false);
    }
  };

  const handleGetItems = async () => {
    const rollToUse = effectiveD100Roll ?? lastD100Roll;
    if (rollToUse === null) return;
    setIsFetchingItems(true);
    setItemsError(null);
    setItemsResult(null);
    try {
      const result = await get<ItemsResult>(`/items/roll/${rollToUse}`);
      setItemsResult(result);
      addDungeonRollToActionLog(
        adventurerId,
        `Items: ${result.name} — ${result.description} (roll ${rollToUse})`,
        "info",
      );
    } catch (err: unknown) {
      const apiErr = err as { message?: string; detail?: string };
      const msg =
        apiErr.detail ?? apiErr.message ?? "Failed to fetch items result";
      setItemsError(msg);
      addDungeonRollToActionLog(adventurerId, msg, "error");
    } finally {
      setIsFetchingItems(false);
    }
  };

  if (mapsLoading) return <div className="dungeon-loading">Loading maps…</div>;

  const hasRecentRoll = (effectiveD100Roll ?? lastD100Roll) !== null;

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
            {maps.map((m) => (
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
                <span className="map-list-name">{m.name}</span>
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

        {activeMapId && (
          <TileRoller
            onSelectTile={(tile) => {
              setPendingTile(tile);
              setSelectedArea(null);
            }}
          />
        )}

        {selectedArea && activeMap && (
          <AreaDetailPanel
            area={selectedArea}
            mapId={activeMap.id}
            onClose={() => setSelectedArea(null)}
            doorResult={doorResult}
            onDoorCodeApplied={() => setDoorResult(null)}
            adventurerId={adventurerId}
            onAdventurerUpdate={onAdventurerUpdate}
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
                <h2 className="dungeon-map-title">{activeMap.name}</h2>
                <div className="time-track-group">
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
                  />
                </div>
              </div>
              <div className="dungeon-legend">
                <span className="legend-dot yellow" /> Nothing
                <span className="legend-dot red" /> Encounter
                <span className="legend-dot green" /> Geographic
                <span className="legend-dot blue" /> Objective
              </div>
            </div>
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
          onEffectiveResultChange={handleEffectiveResultChange}
        />

        {/* Door lookup button, Find lookup button, Items lookup button & result */}
        {rollHistory.some((r) => r.dieType === "d100") && (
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
              </div>
            ) : (
              <div className="find-modifier-hint find-modifier-unset">
                No tile placed yet — Find table has no modifier
              </div>
            )}

            {doorError && <div className="door-error-msg">{doorError}</div>}
            {doorResult && (
              <div className="door-result-card">
                <div className="door-result-code">{doorResult.code}</div>
                <div className="door-result-type">{doorResult.door_type}</div>
                <div className="door-result-desc">{doorResult.description}</div>
              </div>
            )}

            {findError && <div className="door-error-msg">{findError}</div>}
            {findResult && (
              <div className="door-result-card">
                <div className="door-result-desc">{findResult.details}</div>
                <div className="door-result-desc">
                  Time Effect: {findResult.time_modifier ?? lastD100Roll}
                </div>
              </div>
            )}

            {itemsError && <div className="door-error-msg">{itemsError}</div>}
            {itemsResult && (
              <div className="door-result-card">
                <div className="door-result-desc">{itemsResult.name}</div>
                <div className="door-result-desc">
                  {itemsResult.description}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
