import React, { useState, useRef, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { timeTrackApi } from "@/api/time_track";
import type { TimeTrackEvent } from "@/api/time_track";
import { get } from "@/api/client";

const CLOCK_FACES = [
  "🕐",
  "🕑",
  "🕒",
  "🕓",
  "🕔",
  "🕕",
  "🕖",
  "🕗",
  "🕘",
  "🕙",
  "🕚",
  "🕛",
];

// Slot event definitions mirrored from backend (for visual markers only)
const SLOT_EVENTS: Record<
  number,
  { type: "oil" | "monster" | "food"; d10Threshold?: number }
> = {
  1: { type: "oil" },
  3: { type: "monster", d10Threshold: 4 },
  5: { type: "oil" },
  7: { type: "monster", d10Threshold: 5 },
  9: { type: "oil" },
  11: { type: "monster", d10Threshold: 6 },
  12: { type: "food" },
};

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

interface Props {
  adventurerId: string;
  onAdventurerUpdate?: () => void;
  /** Encounter modifier from active quests (sum of all active quest encounter_modifier values) */
  encounterModifier?: number;
  /** Called when the user wants to start combat from the wandering monster encounter card */
  onStartCombat?: (encounter: EncounterResult, roll: number) => void;
  /** Increment to advance the track by 1 from outside the widget */
  advanceSignal?: number;
}

export const TimeTrackWidget: React.FC<Props> = ({
  adventurerId,
  onAdventurerUpdate,
  encounterModifier = 0,
  onStartCombat,
  advanceSignal = 0,
}) => {
  const queryClient = useQueryClient();
  const [pendingEvents, setPendingEvents] = useState<TimeTrackEvent[]>([]);
  const [showReset, setShowReset] = useState(false);
  const [monsterRoll, setMonsterRoll] = useState<number | null>(null);
  const [encounterRoll, setEncounterRoll] = useState<number | null>(null);
  const [encounterResult, setEncounterResult] =
    useState<EncounterResult | null>(null);
  const [isStartingCombat, setIsStartingCombat] = useState(false);
  const [combatStartError, setCombatStartError] = useState<string | null>(null);
  const [modifierInput, setModifierInput] = useState<string | null>(null);
  const modifierSaveTimeout = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );

  const { data: track, isLoading } = useQuery({
    queryKey: ["time-track", adventurerId],
    queryFn: () => timeTrackApi.getState(adventurerId),
  });

  const applyState = (data: typeof track) => {
    if (!data) return;
    queryClient.setQueryData(["time-track", adventurerId], data);
    onAdventurerUpdate?.();
  };

  const advanceMutation = useMutation({
    mutationFn: (amount: number) => timeTrackApi.advance(adventurerId, amount),
    onSuccess: (data) => {
      applyState(data);
      const events = data.events_triggered ?? [];
      const nonReset = events.filter((e) => e.type !== "reset");
      if (events.some((e) => e.type === "reset")) setShowReset(true);
      setPendingEvents(nonReset);
      setMonsterRoll(null);
      setEncounterRoll(null);
      setEncounterResult(null);
    },
  });

  const handledSignalRef = useRef(advanceSignal);
  useEffect(() => {
    if (advanceSignal === handledSignalRef.current) return;
    handledSignalRef.current = advanceSignal;
    advanceMutation.mutate(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [advanceSignal]);

  const oilSpentMutation = useMutation({
    mutationFn: () => timeTrackApi.oilSpent(adventurerId),
    onSuccess: applyState,
  });
  const oilPenaltyMutation = useMutation({
    mutationFn: () => timeTrackApi.oilPenalty(adventurerId),
    onSuccess: applyState,
  });
  const foodSpentMutation = useMutation({
    mutationFn: () => timeTrackApi.foodSpent(adventurerId),
    onSuccess: applyState,
  });
  const foodSkipMutation = useMutation({
    mutationFn: () => timeTrackApi.foodSkip(adventurerId),
    onSuccess: applyState,
  });
  const modMutation = useMutation({
    mutationFn: (mod: number) => timeTrackApi.setModifier(adventurerId, mod),
    onSuccess: applyState,
  });

  const currentEvent = pendingEvents[0] ?? null;
  const position = track?.position ?? 0;

  const dismissEvent = () => {
    setPendingEvents((p) => p.slice(1));
    setMonsterRoll(null);
    setEncounterRoll(null);
    setEncounterResult(null);
    if (pendingEvents.length <= 1) setShowReset(false);
  };

  const rollD10 = () => Math.floor(Math.random() * 10) + 1;
  const rollD100 = () => Math.floor(Math.random() * 100) + 1;

  const handleMonsterRoll = () => setMonsterRoll(rollD10());

  const handleEncounterRoll = async () => {
    const rawRoll = rollD100();
    // Apply the encounter modifier from active quests
    const adjustedRoll = Math.min(
      100,
      Math.max(1, rawRoll + encounterModifier),
    );
    setEncounterRoll(rawRoll);
    try {
      // Fetch full encounter data using the adjusted roll
      const encounter = await get<EncounterResult>(
        `/encounters/roll/${adjustedRoll}`,
      );
      setEncounterResult(encounter);
    } catch {
      // If lookup fails, just show the roll number
    }
  };

  const handleBeginCombat = async () => {
    if (!encounterResult || !onStartCombat) return;

    setIsStartingCombat(true);
    setCombatStartError(null);

    try {
      const rawRoll = encounterRoll ?? 0;
      // The Combat Track entry is added when the monster is defeated (see CombatPanel).
      // Notify GameHub to switch to gameplay tab with this encounter
      onStartCombat(encounterResult, rawRoll);
    } catch {
      setCombatStartError("Failed to start combat. Please try again.");
    } finally {
      setIsStartingCombat(false);
    }
  };

  const handleModifierChange = (val: string) => {
    setModifierInput(val);
    if (modifierSaveTimeout.current) clearTimeout(modifierSaveTimeout.current);
    const parsed = parseInt(val, 10);
    if (!isNaN(parsed)) {
      modifierSaveTimeout.current = setTimeout(() => {
        modMutation.mutate(parsed);
        setModifierInput(null);
      }, 600);
    }
  };

  const displayModifier =
    modifierInput !== null ? modifierInput : String(track?.modifier ?? 0);

  if (isLoading)
    return <div className="time-track-widget time-track-loading">Loading…</div>;

  return (
    <div className="time-track-widget">
      {/* Oil penalty indicator */}
      {track?.oil_penalty_active && (
        <div
          className="oil-penalty-badge"
          title="STR / DEX / INT −20 until you spend an oil flask"
        >
          🛢 Oil Penalty Active
        </div>
      )}

      <div className="time-track-body">
        {/* 12 clock cells */}
        <div className="time-track-cells">
          {Array.from({ length: 12 }, (_, i) => {
            const slot = i + 1;
            const shaded = position >= slot;
            const ev = SLOT_EVENTS[slot];
            return (
              <div key={slot} className="time-cell-wrap">
                <div
                  className={`time-cell${shaded ? " shaded" : ""}${slot === position ? " current" : ""}`}
                >
                  {CLOCK_FACES[slot - 1]}
                </div>
                <div
                  className={`time-cell-dot${ev ? ` dot-${ev.type}` : ""}`}
                />
              </div>
            );
          })}
        </div>

        {/* Controls */}
        <div className="time-track-controls">
          <button
            className="time-advance-btn"
            onClick={() => advanceMutation.mutate(1)}
            disabled={advanceMutation.isPending}
            title={`Advance clock by 1${(track?.modifier ?? 0) !== 0 ? ` + ${track?.modifier} (modifier) = ${1 + (track?.modifier ?? 0)}` : ""}`}
          >
            +1 ⏰
          </button>
          <label className="time-modifier-label">
            Mod
            <input
              type="number"
              className="time-modifier-input"
              value={displayModifier}
              onChange={(e) => handleModifierChange(e.target.value)}
              min={-5}
              max={5}
            />
          </label>
        </div>
      </div>

      {/* Event resolution overlay */}
      {(currentEvent || (showReset && pendingEvents.length === 0)) && (
        <div className="time-event-overlay">
          {showReset && pendingEvents.length === 0 ? (
            <ResetNotice onDismiss={() => setShowReset(false)} />
          ) : currentEvent?.type === "oil" && track?.glowing_flower ? (
            <div className="time-event-card event-oil">
              <div className="time-event-title">🌸 Glowing White Flower</div>
              <p className="time-event-desc">
                The flower lights the way, brighter than any lantern. No oil needed this time;
                it stops glowing when the current Quest ends.
              </p>
              <div className="time-event-actions">
                <button className="time-event-btn btn-spend" onClick={dismissEvent}>
                  Continue
                </button>
              </div>
            </div>
          ) : currentEvent?.type === "oil" ? (
            <OilEvent
              oilCount={undefined}
              isPending={
                oilSpentMutation.isPending || oilPenaltyMutation.isPending
              }
              onSpend={() =>
                oilSpentMutation.mutate(undefined, { onSuccess: dismissEvent })
              }
              onPenalty={() =>
                oilPenaltyMutation.mutate(undefined, {
                  onSuccess: dismissEvent,
                })
              }
              onDismiss={dismissEvent}
            />
          ) : currentEvent?.type === "food" ? (
            <FoodEvent
              isPending={
                foodSpentMutation.isPending || foodSkipMutation.isPending
              }
              onSpend={() =>
                foodSpentMutation.mutate(undefined, { onSuccess: dismissEvent })
              }
              onSkip={() =>
                foodSkipMutation.mutate(undefined, { onSuccess: dismissEvent })
              }
              onDismiss={dismissEvent}
            />
          ) : currentEvent?.type === "monster" ? (
            <MonsterEvent
              threshold={currentEvent.d10_threshold ?? 4}
              monsterRoll={monsterRoll}
              encounterRoll={encounterRoll}
              encounterResult={encounterResult}
              encounterModifier={encounterModifier}
              onStartCombat={onStartCombat}
              isStartingCombat={isStartingCombat}
              combatStartError={combatStartError}
              onRollD10={handleMonsterRoll}
              onRollEncounter={handleEncounterRoll}
              onBeginCombat={handleBeginCombat}
              onDismiss={dismissEvent}
            />
          ) : null}
        </div>
      )}
    </div>
  );
};

// ── Sub-components ──────────────────────────────────────────────────────────

const ResetNotice: React.FC<{ onDismiss: () => void }> = ({ onDismiss }) => (
  <div className="time-event-card event-reset">
    <div className="time-event-title">🔄 Track Reset</div>
    <p className="time-event-desc">
      12 hours have passed. The time track resets. Check for{" "}
      <strong>Poison</strong> and <strong>Disease</strong> now (see Monster
      Abilities).
    </p>
    <div className="time-event-actions">
      <button className="time-event-btn btn-confirm" onClick={onDismiss}>
        Acknowledged
      </button>
    </div>
  </div>
);

const OilEvent: React.FC<{
  oilCount: number | undefined;
  isPending: boolean;
  onSpend: () => void;
  onPenalty: () => void;
  onDismiss: () => void;
}> = ({ isPending, onSpend, onPenalty, onDismiss }) => (
  <div className="time-event-card event-oil">
    <div className="time-event-title">🛢 Oil Check</div>
    <p className="time-event-desc">
      Your lantern needs oil. Spend a flask to keep the light burning, or suffer{" "}
      <strong>−20 to STR, DEX & INT</strong> until you next spend oil (except
      during Combat).
    </p>
    <div className="time-event-actions">
      <button
        className="time-event-btn btn-spend"
        onClick={onSpend}
        disabled={isPending}
      >
        Spend Flask
      </button>
      <button
        className="time-event-btn btn-penalty"
        onClick={onPenalty}
        disabled={isPending}
      >
        Take Penalty (−20)
      </button>
    </div>
    <button className="time-event-skip" onClick={onDismiss}>
      Resolve later
    </button>
  </div>
);

const FoodEvent: React.FC<{
  isPending: boolean;
  onSpend: () => void;
  onSkip: () => void;
  onDismiss: () => void;
}> = ({ isPending, onSpend, onSkip, onDismiss }) => (
  <div className="time-event-card event-food">
    <div className="time-event-title">🍗 Food Check</div>
    <p className="time-event-desc">
      Time to eat. Spend a food ration or <strong>lose 5 HP permanently</strong>{" "}
      (eating later will not restore this loss).
    </p>
    <div className="time-event-actions">
      <button
        className="time-event-btn btn-spend"
        onClick={onSpend}
        disabled={isPending}
      >
        Eat Food
      </button>
      <button
        className="time-event-btn btn-penalty"
        onClick={onSkip}
        disabled={isPending}
      >
        Skip (−5 HP)
      </button>
    </div>
    <button className="time-event-skip" onClick={onDismiss}>
      Resolve later
    </button>
  </div>
);

const MonsterEvent: React.FC<{
  threshold: number;
  monsterRoll: number | null;
  encounterRoll: number | null;
  encounterResult: EncounterResult | null;
  encounterModifier: number;
  onStartCombat?: (encounter: EncounterResult, roll: number) => void;
  isStartingCombat: boolean;
  combatStartError: string | null;
  onRollD10: () => void;
  onRollEncounter: () => void;
  onBeginCombat: () => void;
  onDismiss: () => void;
}> = ({
  threshold,
  monsterRoll,
  encounterRoll,
  encounterResult,
  encounterModifier,
  onStartCombat,
  isStartingCombat,
  combatStartError,
  onRollD10,
  onRollEncounter,
  onBeginCombat,
  onDismiss,
}) => {
  const monsterAppears = monsterRoll !== null && monsterRoll <= threshold;

  return (
    <div className="time-event-card event-monster">
      <div className="time-event-title">🐉 Wandering Monster</div>
      <p className="time-event-desc">
        Roll d10 — on <strong>{threshold} or less</strong> a monster appears.
      </p>

      {monsterRoll === null ? (
        <div className="time-event-actions">
          <button className="time-event-btn btn-roll" onClick={onRollD10}>
            Roll d10
          </button>
        </div>
      ) : (
        <div className="monster-roll-result">
          <span className="monster-roll-number">{monsterRoll}</span>
          <span className="monster-roll-label">
            {monsterAppears ? "🐉 Monster appears!" : "✓ No encounter"}
          </span>
        </div>
      )}

      {monsterAppears && encounterRoll === null && (
        <div className="time-event-actions" style={{ marginTop: 8 }}>
          <button className="time-event-btn btn-roll" onClick={onRollEncounter}>
            Roll d100 → Table E
          </button>
        </div>
      )}

      {encounterRoll !== null && (
        <div className="encounter-result">
          <div className="encounter-roll-line">
            d100: <strong>{encounterRoll}</strong>
            {encounterModifier !== 0 && (
              <span className="encounter-mod-info">
                {" "}
                (Enc Mod {encounterModifier >= 0 ? "+" : ""}
                {encounterModifier} ={" "}
                {Math.min(100, Math.max(1, encounterRoll + encounterModifier))})
              </span>
            )}
          </div>
          {encounterResult && (
            <>
              <div className="encounter-name">
                {encounterResult.monster_name}
              </div>
              <div className="encounter-stats">
                ATK {encounterResult.attack_value} · DEF{" "}
                {encounterResult.defense_value} · DMG{" "}
                {encounterResult.damage_value} · HP{" "}
                {encounterResult.health_points}
              </div>
              {encounterResult.abilities && (
                <div className="encounter-abilities">
                  {encounterResult.abilities}
                </div>
              )}
              {/* Begin Combat button */}
              {onStartCombat && (
                <div className="encounter-combat-btn-row">
                  {combatStartError && (
                    <div className="combat-start-error">{combatStartError}</div>
                  )}
                  <button
                    className="game-button combat-start-btn"
                    onClick={onBeginCombat}
                    disabled={isStartingCombat}
                  >
                    {isStartingCombat ? "Starting..." : "⚔️ Begin Combat"}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}

      <button className="time-event-skip" onClick={onDismiss}>
        {monsterRoll === null ? "Resolve later" : "Done"}
      </button>
    </div>
  );
};
