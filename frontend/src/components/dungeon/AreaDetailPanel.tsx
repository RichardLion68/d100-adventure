import React, { useState, useEffect, useRef } from "react";
import InfoTooltip from "../InfoTooltip";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { mapAreasApi, mapDoorsApi } from "@/api/maps";
import { get, post, put } from "@/api/client";
import { MapTileSprite } from "./MapTileSprite";
import { TilePreviewModal } from "./TilePreviewModal";
import type { MapArea, ExitState, ColorType, MapAreaDoor } from "@/types/map";

type Direction = "north" | "south" | "east" | "west";

const EXIT_CYCLE: ExitState[] = ["open", "wall", "door"];
const EXIT_LABELS: Record<ExitState, string> = {
  open: "Open",
  wall: "Wall",
  door: "Door",
};
const EXIT_ICONS: Record<ExitState, string> = {
  open: "↔",
  wall: "█",
  door: "🚪",
};
const DIRECTIONS: Direction[] = ["north", "south", "east", "west"];
const DIR_ARROWS: Record<Direction, string> = {
  north: "↑",
  south: "↓",
  east: "→",
  west: "←",
};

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

interface DoorCheckResponse {
  success: boolean;
  door_code: string;
  door_type: string;
  characteristic_tested: string;
  characteristic_value: number;
  test_modifier: number;
  d100_roll: number;
  adjusted_roll: number;
  target_value: number;
  skill_reductions: Array<{ skill: string; ranks: number }>;
  health_lost: number;
  picks_lost: number;
  time_tracks: number;
  message: string;
}

interface AdventurerCharacteristics {
  strength: number | null;
  dexterity: number | null;
  intelligence: number | null;
}

interface AdventurerResponse {
  id: string;
  characteristics: AdventurerCharacteristics;
  skills?: Array<{ skill: string; rank: number }>;
  levers_count?: number;
}

const MAGIC_DOOR_TOOLTIP =
  "This magic door cannot be opened normally. You must cast an 'Open Magic' spell or use a 'Scroll of Open Magic' to open it.";

function generateD100(): number {
  return Math.floor(Math.random() * 100) + 1;
}

function getTestCharacteristic(
  test: string,
  characteristics: AdventurerCharacteristics,
): number | null {
  switch (test.toLowerCase()) {
    case "strength":
      return characteristics.strength;
    case "dexterity":
      return characteristics.dexterity;
    case "intelligence":
      return characteristics.intelligence;
    default:
      return null;
  }
}

/**
 * A list of text entries stored in one string column, one entry per line.
 * Rolls append new entries; each can be edited or removed here.
 */
const RefList: React.FC<{
  value: string | null;
  placeholder: string;
  onSave: (value: string | null) => void;
}> = ({ value, placeholder, onSave }) => {
  const toEntries = (v: string | null) => {
    const lines = (v ?? "").split("\n").filter((l) => l.trim() !== "");
    return lines.length > 0 ? lines : [""];
  };
  const [entries, setEntries] = useState<string[]>(() => toEntries(value));

  // Pick up entries added by a roll (or saved elsewhere).
  const [prevValue, setPrevValue] = useState(value);
  if (value !== prevValue) {
    setPrevValue(value);
    setEntries(toEntries(value));
  }

  const save = (next: string[]) => {
    const kept = next.map((e) => e.trim()).filter((e) => e !== "");
    onSave(kept.length > 0 ? kept.join("\n") : null);
  };

  return (
    <>
      {entries.map((entry, i) => (
        <div className="area-input-row" key={i} style={i > 0 ? { marginTop: 4 } : undefined}>
          <input
            type="text"
            placeholder={placeholder}
            value={entry}
            onChange={(e) =>
              setEntries(entries.map((x, j) => (j === i ? e.target.value : x)))
            }
          />
          <button onClick={() => save(entries)}>Save</button>
          {entries.length > 1 && (
            <button
              title="Remove this entry"
              onClick={() => save(entries.filter((_, j) => j !== i))}
            >
              ×
            </button>
          )}
        </div>
      ))}
      {entries[entries.length - 1].trim() !== "" && (
        <button
          className="area-add-entry"
          onClick={() => setEntries([...entries, ""])}
        >
          + Add another
        </button>
      )}
    </>
  );
};

interface AreaDetailPanelProps {
  area: MapArea;
  mapId: number;
  onClose: () => void;
  doorResult?: DoorResult | null;
  /** Called when a rolled door code was used; doorId is the door it went on. */
  onDoorCodeApplied?: (doorId?: number) => void;
  adventurerId?: string;
  onAdventurerUpdate?: () => void;
  /** Called with the freshly-saved area after any successful update mutation. */
  onAreaUpdate?: (area: MapArea) => void;
  /** Called after the area is successfully set as the current location */
  onSetCurrent?: () => void;
  /** Called after a Lever was spent to open a door (for the Action Log / Journal). */
  onLeverUsed?: (info: { code: string; remaining: number }) => void;
}

export const AreaDetailPanel: React.FC<AreaDetailPanelProps> = ({
  area,
  mapId,
  onClose,
  doorResult,
  onDoorCodeApplied,
  adventurerId,
  onAdventurerUpdate,
  onAreaUpdate,
  onSetCurrent,
  onLeverUsed,
}) => {
  const queryClient = useQueryClient();

  // Always holds the current area.id, updated synchronously on every render.
  // Used in mutationFn so the correct tile is targeted even in the brief window
  // between a browser paint and React Query's useEffect flushing the new closure.
  const areaIdRef = useRef(area.id);
  areaIdRef.current = area.id;

  const [prevAreaId, setPrevAreaId] = useState(area.id);
  const [showTilePreview, setShowTilePreview] = useState(false);
  const [notes, setNotes] = useState(area.notes ?? "");
  const [doorRef, setDoorRef] = useState("");

  // Inline door check state
  const [activeDoorCheck, setActiveDoorCheck] = useState<{
    doorId: number;
    direction: Direction;
    doorRecord: MapAreaDoor | null;
    doorLookup: DoorResult | null;
  } | null>(null);
  const [checkRollInput, setCheckRollInput] = useState<string>("");
  const [isLookingUpDoor, setIsLookingUpDoor] = useState(false);
  const [isCheckingDoor, setIsCheckingDoor] = useState(false);
  const [checkResult, setCheckResult] = useState<DoorCheckResponse | null>(
    null,
  );
  const [checkError, setCheckError] = useState<string | null>(null);

  // Adventurer data for computing target values
  const [adventurerData, setAdventurerData] =
    useState<AdventurerResponse | null>(null);
  const [isFetchingAdventurer, setIsFetchingAdventurer] = useState(false);

  // Fetch adventurer data when the modal opens
  useEffect(() => {
    if (activeDoorCheck && adventurerId && !adventurerData) {
      setIsFetchingAdventurer(true);
      get<AdventurerResponse>(`/adventurers/${adventurerId}`)
        .then((data) => setAdventurerData(data))
        .catch(() => {
          // Silently fail — we'll just show the generic explanation
        })
        .finally(() => setIsFetchingAdventurer(false));
    }
  }, [activeDoorCheck, adventurerId, adventurerData]);

  // Reset adventurer data when door check modal closes
  useEffect(() => {
    if (!activeDoorCheck) {
      setAdventurerData(null);
      setLeverPromptDismissed(false);
    }
  }, [activeDoorCheck]);

  // LEVER doors: if the adventurer is carrying a Lever, offer to spend one instead of rolling.
  const [leverPromptDismissed, setLeverPromptDismissed] = useState(false);
  const [isUsingLever, setIsUsingLever] = useState(false);
  const leverCount = adventurerData?.levers_count ?? 0;
  const showLeverPrompt =
    activeDoorCheck?.doorLookup?.door_type === "LEVER" &&
    leverCount > 0 &&
    !leverPromptDismissed &&
    !checkResult;

  // Derive target value from adventurer characteristics and door check details
  const computedTargetValue = (() => {
    if (!activeDoorCheck?.doorLookup || !adventurerData) return null;
    const checkDetail = activeDoorCheck.doorLookup.check_details.find(
      (cd) => cd.test !== "none" && cd.test !== "special",
    );
    if (!checkDetail) return null;

    const charValue = getTestCharacteristic(
      checkDetail.test,
      adventurerData.characteristics,
    );
    if (charValue === null) return null;

    const modifier = checkDetail.test_modifier ?? 0;

    // Compute skill rank reductions from adventurer skills
    let totalSkillReduction = 0;
    if (checkDetail.skills) {
      const skillNames = checkDetail.skills
        .split(",")
        .map((s) => s.trim().toLowerCase());
      for (const skill of adventurerData.skills ?? []) {
        if (skillNames.includes(skill.skill.toLowerCase()) && skill.rank > 0) {
          totalSkillReduction += skill.rank;
        }
      }
    }

    // target = characteristic_value - test_modifier + total_skill_rank_reduction
    return charValue - modifier + totalSkillReduction;
  })();

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ["dungeon-map", mapId] });

  // Reset state when area changes
  if (area.id !== prevAreaId) {
    setPrevAreaId(area.id);
    setNotes(area.notes ?? "");
    setDoorRef(""); // a typed or rolled door code belongs to the tile it was entered on
    setActiveDoorCheck(null);
    setCheckResult(null);
    setCheckError(null);
    setCheckRollInput("");
  }

  // Pre-fill the door code when a new door is rolled while this tile is open.
  // Not on mount: a previously rolled code must not follow you onto other tiles.
  const lastDoorCodeRef = useRef(doorResult?.code);
  React.useEffect(() => {
    if (doorResult?.code && doorResult.code !== lastDoorCodeRef.current) {
      setDoorRef(doorResult.code);
    }
    lastDoorCodeRef.current = doorResult?.code;
  }, [doorResult]);

  const updateMutation = useMutation({
    mutationFn: (body: Parameters<typeof mapAreasApi.update>[2]) =>
      mapAreasApi.update(mapId, areaIdRef.current, body),
    onSuccess: (updatedArea) => {
      invalidate();
      onAreaUpdate?.(updatedArea);
    },
  });

  const removeMutation = useMutation({
    mutationFn: () => mapAreasApi.remove(mapId, areaIdRef.current),
    onSuccess: () => {
      invalidate();
      onClose();
    },
  });

  const addDoorMutation = useMutation({
    mutationFn: (direction: Direction) =>
      mapDoorsApi.add(mapId, areaIdRef.current, {
        direction,
        door_ref: doorRef || undefined,
      }),
    onSuccess: (newDoor) => {
      invalidate();
      // Only consume the rolled door when its code was actually used here.
      if (doorResult && doorRef === doorResult.code) {
        onDoorCodeApplied?.(newDoor.id);
      }
      setDoorRef(""); // the code has been used on this tile
    },
  });

  const toggleDoorMutation = useMutation({
    mutationFn: ({ doorId, isOpened }: { doorId: number; isOpened: boolean }) =>
      mapDoorsApi.update(mapId, areaIdRef.current, doorId, { is_opened: isOpened }),
    onSuccess: invalidate,
  });

  const removeDoorMutation = useMutation({
    mutationFn: (doorId: number) => mapDoorsApi.remove(mapId, areaIdRef.current, doorId),
    onSuccess: invalidate,
  });

  const cycleExit = (dir: Direction) => {
    const current = area[`exit_${dir}` as keyof MapArea] as ExitState;
    const next =
      EXIT_CYCLE[(EXIT_CYCLE.indexOf(current) + 1) % EXIT_CYCLE.length];
    const field = `exit_${dir}` as
      | "exit_north"
      | "exit_south"
      | "exit_east"
      | "exit_west";

    if (next === "door" && !area.doors.find((d) => d.direction === dir)) {
      addDoorMutation.mutate(dir);
    } else if (next !== "door") {
      const existingDoor = area.doors.find((d) => d.direction === dir);
      if (existingDoor) removeDoorMutation.mutate(existingDoor.id);
      updateMutation.mutate({ [field]: next });
    } else {
      updateMutation.mutate({ [field]: next });
    }
  };

  /// Handle clicking "Open" on a door - may trigger a door check
  const handleOpenDoor = async (
    doorRecord: MapAreaDoor,
    direction: Direction,
  ) => {
    const code = doorRecord.door_ref;

    if (!code || code === "O") {
      toggleDoorMutation.mutate({
        doorId: doorRecord.id,
        isOpened: true,
      });
      return;
    }

    // Magic doors cannot be opened normally
    if (code === "M") {
      return;
    }

    setActiveDoorCheck({
      doorId: doorRecord.id,
      direction,
      doorRecord,
      doorLookup: null,
    });
    setCheckError(null);
    setIsLookingUpDoor(true);

    try {
      const doorData = await get<DoorResult>(`/doors/code/${code}`);
      setActiveDoorCheck((prev) =>
        prev ? { ...prev, doorLookup: doorData } : null,
      );

      const requiresCheck = doorData.check_details?.some(
        (cd) => cd.test !== "none" && cd.test !== "special",
      );
      if (!requiresCheck) {
        toggleDoorMutation.mutate({
          doorId: doorRecord.id,
          isOpened: true,
        });
        setActiveDoorCheck(null);
      }
    } catch {
      setCheckError("Failed to look up door details");
    } finally {
      setIsLookingUpDoor(false);
    }
  };

  /// Execute the door check with a given roll (auto-generated or manual)
  const handleDoorCheckSubmit = async (rollOverride?: number) => {
    if (!activeDoorCheck?.doorLookup || !adventurerId) return;
    const rollValue = rollOverride ?? parseInt(checkRollInput, 10);
    if (isNaN(rollValue) || rollValue < 1 || rollValue > 100) return;

    setIsCheckingDoor(true);
    setCheckError(null);
    try {
      const result = await post<DoorCheckResponse>(
        `/doors/${activeDoorCheck.doorLookup.id}/check`,
        {
          adventurer_id: adventurerId,
          d100_roll: rollValue,
        },
      );
      setCheckResult(result);
      if (result.success) {
        toggleDoorMutation.mutate({
          doorId: activeDoorCheck.doorId,
          isOpened: true,
        });
      }
      if (onAdventurerUpdate) {
        onAdventurerUpdate();
      }
    } catch (err: unknown) {
      const apiErr = err as { message?: string; detail?: string };
      const msg =
        apiErr.detail ?? apiErr.message ?? "Failed to perform door check";
      setCheckError(msg);
    } finally {
      setIsCheckingDoor(false);
    }
  };

  /// Spend one Lever from the Adventure Sheet to open the LEVER door without a check.
  const handleUseLever = async () => {
    if (!activeDoorCheck || !adventurerId || isUsingLever) return;
    setIsUsingLever(true);
    setCheckError(null);
    try {
      await put(`/adventurers/${adventurerId}`, {
        levers_count: Math.max(0, leverCount - 1),
      });
      toggleDoorMutation.mutate({
        doorId: activeDoorCheck.doorId,
        isOpened: true,
      });
      const code = activeDoorCheck.doorLookup?.code ?? "lever";
      setActiveDoorCheck(null);
      setCheckResult(null);
      setCheckRollInput("");
      onAdventurerUpdate?.();
      onLeverUsed?.({ code, remaining: Math.max(0, leverCount - 1) });
    } catch (err: unknown) {
      const apiErr = err as { message?: string; detail?: string };
      setCheckError(apiErr.detail ?? apiErr.message ?? "Failed to use the lever");
    } finally {
      setIsUsingLever(false);
    }
  };

  /// Handle clicking "Roll Check" — auto-generates a d100 roll
  const handleRollCheck = () => {
    if (!activeDoorCheck?.doorLookup || !adventurerId) return;
    const roll = generateD100();
    setCheckRollInput(String(roll));
    handleDoorCheckSubmit(roll);
  };

  const rotations = [0, 90, 180, 270] as const;

  return (
    <>
      {showTilePreview && (
        <TilePreviewModal
          tileNumber={area.tile_number}
          colorType={area.color_type as ColorType}
          rotation={area.rotation}
          onClose={() => setShowTilePreview(false)}
        />
      )}

      {/* Inline door check modal */}
      {activeDoorCheck && (
        <div className="door-check-inline-overlay">
          <div className="door-check-inline-card">
            <div className="door-check-inline-header">
              {activeDoorCheck.doorLookup
                ? `Door Check: ${activeDoorCheck.doorLookup.code} (${activeDoorCheck.doorLookup.door_type})`
                : "Looking up door..."}
              <button
                className="door-check-inline-close"
                onClick={() => {
                  setActiveDoorCheck(null);
                  setCheckResult(null);
                  setCheckError(null);
                  setCheckRollInput("");
                }}
              >
                ×
              </button>
            </div>

            {isLookingUpDoor && (
              <div className="door-check-inline-loading">
                Looking up door details...
              </div>
            )}

            {activeDoorCheck.doorLookup && (
              <>
                <div className="door-check-inline-desc">
                  {activeDoorCheck.doorLookup.description}
                </div>

                <div className="door-check-inline-details">
                  {activeDoorCheck.doorLookup.check_details
                    .filter((cd) => cd.test !== "none" && cd.test !== "special")
                    .map((cd, idx) => {
                      return (
                        <div key={idx} className="door-check-inline-row">
                          <span>
                            Test: <strong>{cd.test}</strong>
                          </span>
                          {cd.test_modifier !== undefined && (
                            <span>
                              Modifier:{" "}
                              <strong>
                                {cd.test_modifier >= 0 ? "+" : ""}
                                {cd.test_modifier}
                              </strong>
                            </span>
                          )}
                          {cd.skills && (
                            <span>
                              Skills: <strong>{cd.skills}</strong>
                            </span>
                          )}
                          {cd.health_lost && (
                            <span className="penalty">
                              HP lost: {cd.health_lost}
                            </span>
                          )}
                          {cd.picks_lost && (
                            <span className="penalty">
                              Picks lost: {cd.picks_lost}
                            </span>
                          )}
                          {cd.time_tracks && (
                            <span className="penalty">
                              Time: +{cd.time_tracks}
                            </span>
                          )}
                        </div>
                      );
                    })}
                  {/* Show target calculation with actual numbers */}
                  <div className="door-check-inline-target-hint">
                    {isFetchingAdventurer ? (
                      <>Loading adventurer stats...</>
                    ) : computedTargetValue !== null ? (
                      <>
                        Target: Roll{" "}
                        <strong>at or below {computedTargetValue}</strong> on
                        d100
                      </>
                    ) : (
                      <>
                        Target: Roll <strong>at or below</strong> your{" "}
                        {activeDoorCheck.doorLookup.check_details
                          .filter(
                            (cd) => cd.test !== "none" && cd.test !== "special",
                          )
                          .map((cd) => cd.test)[0]
                          ?.toUpperCase()}{" "}
                        score (adjusted by modifier and skill ranks) on d100
                      </>
                    )}
                  </div>
                </div>

                {showLeverPrompt && (
                  <div className="door-lever-prompt">
                    <div className="door-lever-prompt-text">
                      🔧 You have {leverCount} Lever{leverCount === 1 ? "" : "s"}.
                      Use one to open this door?
                    </div>
                    <div className="door-check-inline-button-row">
                      <button
                        className="game-button primary door-check-btn"
                        onClick={handleUseLever}
                        disabled={isUsingLever}
                      >
                        {isUsingLever ? "Opening..." : "Use a Lever"}
                      </button>
                      <button
                        className="game-button door-check-btn"
                        onClick={() => setLeverPromptDismissed(true)}
                        disabled={isUsingLever}
                      >
                        No, roll the check
                      </button>
                    </div>
                  </div>
                )}

                {!checkResult && !showLeverPrompt && (
                  <div className="door-check-inline-form">
                    <div className="door-check-inline-button-row">
                      <button
                        className="game-button door-check-btn"
                        onClick={handleRollCheck}
                        disabled={isCheckingDoor || isLookingUpDoor}
                      >
                        {isCheckingDoor ? "Checking..." : "🎲 Roll d100"}
                      </button>
                    </div>
                    {checkRollInput && (
                      <div className="door-check-die-display">
                        <div className="door-check-die-face">
                          {checkRollInput}
                        </div>
                        <div className="door-check-die-label">d100</div>
                      </div>
                    )}
                  </div>
                )}

                {checkError && (
                  <div className="door-error-msg">{checkError}</div>
                )}

                {checkResult && (
                  <div
                    className={`door-check-inline-result ${checkResult.success ? "success" : "failure"}`}
                  >
                    <div className="door-check-outcome-header">
                      {checkResult.success ? "✓ SUCCESS" : "✗ FAILED"}
                    </div>
                    <div className="door-check-roll-vs-target">
                      <span className="door-check-roll-number">
                        {checkResult.d100_roll}
                      </span>
                      <span className="door-check-roll-vs">vs ≤</span>
                      <span className="door-check-target-number">
                        {checkResult.target_value}
                      </span>
                    </div>
                    <div className="door-check-result-msg">
                      {checkResult.message}
                    </div>
                    {!checkResult.success &&
                      (checkResult.health_lost > 0 ||
                        checkResult.picks_lost > 0 ||
                        checkResult.time_tracks > 0) && (
                        <div className="door-check-effects-section">
                          <div className="door-check-effects-label">
                            Effects Applied:
                          </div>
                          <div className="door-check-consequences">
                            {checkResult.health_lost > 0 && (
                              <span>HP −{checkResult.health_lost}</span>
                            )}
                            {checkResult.picks_lost > 0 && (
                              <span>Picks −{checkResult.picks_lost}</span>
                            )}
                            {checkResult.time_tracks > 0 && (
                              <span>Time +{checkResult.time_tracks}</span>
                            )}
                          </div>
                        </div>
                      )}
                    <button
                      className="door-check-dismiss"
                      onClick={() => {
                        setActiveDoorCheck(null);
                        setCheckResult(null);
                        setCheckError(null);
                        setCheckRollInput("");
                      }}
                    >
                      {checkResult.success ? "Done" : "Dismiss"}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      <div className="area-detail-panel">
        <div className="area-detail-header">
          <div className="area-detail-title">
            <MapTileSprite
              tileNumber={area.tile_number}
              colorType={area.color_type as ColorType}
              size={48}
              style={{ cursor: "pointer" }}
              onClick={() => setShowTilePreview(true)}
            />
            <div>
              <div className="area-tile-number">Tile #{area.tile_number}</div>
              <div className="area-position">
                ({area.grid_x}, {area.grid_y})
              </div>
            </div>
          </div>
          <button className="panel-close-btn" onClick={onClose}>
            ×
          </button>
        </div>

        <div className="area-quick-actions">
          <button
            className={`quick-toggle ${area.is_current_location ? "active" : ""}`}
            onClick={() =>
              updateMutation.mutate(
                { is_current_location: !area.is_current_location },
                {
                  onSuccess: () => {
                    if (!area.is_current_location) onSetCurrent?.();
                  },
                },
              )
            }
          >
            {area.is_current_location ? "★ Here" : "☆ Set as Current"}
          </button>
          <button
            className={`quick-toggle ${area.is_searched ? "active" : ""}`}
            onClick={() =>
              updateMutation.mutate({ is_searched: !area.is_searched })
            }
          >
            {area.is_searched ? "S Searched" : "Search Area"}
          </button>
        </div>

        <div className="area-section">
          <div className="area-section-label">
            Rotation
            <InfoTooltip
              title="Rotation Options"
              info={
                <>
                  <p>
                    "Click one of the degree options to change the orientation
                    of the tile selected."
                  </p>
                </>
              }
              size="small"
            />
          </div>
          <div className="rotation-options">
            {rotations.map((r) => (
              <button
                key={r}
                className={`rotation-btn ${area.rotation === r ? "active" : ""}`}
                onClick={() => updateMutation.mutate({ rotation: r })}
              >
                {r}°
              </button>
            ))}
          </div>
        </div>

        <div className="area-section">
          <div className="area-section-label">
            Exits — tap to cycle Open → Wall → Door
          </div>
          <div className="exits-grid">
            {DIRECTIONS.map((dir) => {
              const state = area[`exit_${dir}` as keyof MapArea] as ExitState;
              const doorRecord = area.doors.find((d) => d.direction === dir);
              return (
                <div key={dir} className="exit-row">
                  <button
                    className={`exit-btn exit-${state}`}
                    onClick={() => cycleExit(dir)}
                    title={`${dir}: ${EXIT_LABELS[state]} — click to cycle`}
                  >
                    <span className="exit-dir-arrow">{DIR_ARROWS[dir]}</span>
                    <span className="exit-icon">{EXIT_ICONS[state]}</span>
                    <span className="exit-label">{EXIT_LABELS[state]}</span>
                  </button>
                  {state === "door" && doorRecord && (
                    <div className="door-detail">
                      <span
                        className={`door-status ${doorRecord.is_opened ? "opened" : "closed"}`}
                      >
                        {doorRecord.is_opened ? "Opened" : "Closed"}
                      </span>
                      {doorRecord.door_ref === "M" && !doorRecord.is_opened ? (
                        <button
                          className="door-toggle-btn"
                          disabled
                          title={MAGIC_DOOR_TOOLTIP}
                        >
                          Open
                        </button>
                      ) : (
                        <button
                          className="door-toggle-btn"
                          onClick={() => handleOpenDoor(doorRecord, dir)}
                          disabled={
                            isCheckingDoor ||
                            (activeDoorCheck?.doorId === doorRecord.id &&
                              isLookingUpDoor)
                          }
                        >
                          {activeDoorCheck?.doorId === doorRecord.id &&
                          isLookingUpDoor
                            ? "..."
                            : doorRecord.is_opened
                              ? "Close"
                              : "Open"}
                        </button>
                      )}
                      {doorRecord.door_ref && (
                        <span
                          className={`door-ref ${doorRecord.door_ref === "M" ? "door-ref-magic" : ""}`}
                          title={
                            doorRecord.door_ref === "M"
                              ? `Door code: ${doorRecord.door_ref} — ${MAGIC_DOOR_TOOLTIP}`
                              : `Door code: ${doorRecord.door_ref}`
                          }
                        >
                          {doorRecord.door_ref}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          <div className="door-ref-input">
            <input
              type="text"
              placeholder="Door code (e.g. L1, TL1) — optional"
              value={doorRef}
              onChange={(e) => setDoorRef(e.target.value)}
            />
          </div>
          {doorResult && (
            <div className="door-result-banner">
              <span className="door-banner-code">
                🚪 {doorResult.code} — {doorResult.door_type}
              </span>
              <span className="door-banner-desc">{doorResult.description}</span>
              <button
                className="door-apply-btn"
                disabled={doorResult.applied_door_id !== undefined}
                title={
                  doorResult.applied_door_id !== undefined
                    ? "This door code has already been applied"
                    : undefined
                }
                onClick={() => {
                  const isDoorExit = (d: MapAreaDoor) => {
                    const exitField = `exit_${d.direction}` as keyof MapArea;
                    return area[exitField] === "door";
                  };
                  // Prefer a door that has no code yet so an existing code isn't overwritten.
                  const doorDir =
                    area.doors.find((d) => isDoorExit(d) && !d.door_ref) ??
                    area.doors.find(isDoorExit);
                  if (doorDir) {
                    mapDoorsApi
                      .update(mapId, areaIdRef.current, doorDir.id, {
                        door_ref: doorResult.code,
                      })
                      .then(() => {
                        invalidate();
                        setDoorRef("");
                        onDoorCodeApplied?.(doorDir.id);
                      })
                      .catch(() => {});
                  } else {
                    onDoorCodeApplied?.();
                  }
                }}
              >
                Apply Door Code
              </button>
            </div>
          )}
        </div>

        <div className="area-section">
          <div className="area-section-label">Encounter</div>
          <RefList
            key={area.id}
            value={area.encounter_ref}
            placeholder="e.g. E58 Imps"
            onSave={(v) => updateMutation.mutate({ encounter_ref: v })}
          />
          {area.encounter_ref && (
            <label className="area-checkbox">
              <input
                type="checkbox"
                checked={area.encounter_escaped ?? false}
                onChange={(e) =>
                  updateMutation.mutate({ encounter_escaped: e.target.checked })
                }
              />
              Escaped (E)
            </label>
          )}
        </div>

        <div className="area-section">
          <div className="area-section-label">Geographic Feature</div>
          <RefList
            key={area.id}
            value={area.feature_ref}
            placeholder="e.g. G78 Shrine"
            onSave={(v) => updateMutation.mutate({ feature_ref: v })}
          />
          {area.feature_ref && (
            <label className="area-checkbox">
              <input
                type="checkbox"
                checked={area.feature_used ?? false}
                onChange={(e) =>
                  updateMutation.mutate({ feature_used: e.target.checked })
                }
              />
              Used (✓)
            </label>
          )}
        </div>
        <div className="area-section">
          <div className="area-section-label">Search Results</div>
          <RefList
            key={area.id}
            value={area.find_ref}
            placeholder="e.g. F49 Scroll"
            onSave={(v) => updateMutation.mutate({ find_ref: v })}
          />
        </div>

        <div className="area-section">
          <div className="area-section-label">Notes</div>
          <textarea
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Free notes for this area…"
          />
          <button
            onClick={() => updateMutation.mutate({ notes: notes || null })}
          >
            Save Notes
          </button>
        </div>

        <div className="area-section area-danger">
          <button
            className="remove-tile-btn"
            onClick={() => {
              if (confirm("Remove this tile from the map?"))
                removeMutation.mutate();
            }}
          >
            Remove Tile
          </button>
          {removeMutation.isError && (
            <div style={{ marginTop: 6, color: "#fca5a5", fontSize: 13 }}>
              ⚠ Could not remove the tile:{" "}
              {(removeMutation.error as { detail?: string; message?: string })
                ?.detail ??
                (removeMutation.error as { message?: string })?.message ??
                "unknown error"}
            </div>
          )}
        </div>
      </div>
    </>
  );
};
