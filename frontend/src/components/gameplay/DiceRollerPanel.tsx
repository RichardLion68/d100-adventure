import React, { useState, useEffect, useCallback, useRef } from "react";
import { put } from "../../api/client";

export type DieType = "d100" | "d10" | "d6";

export interface RollHistoryEntry {
  dieType: DieType;
  result: number;
  tensDigit?: number;
  onesDigit?: number;
  timestamp: number;
}

interface DiceRollerPanelProps {
  adventurerId: string;
  fate: number;
  onFateUpdated: () => void;
  onRollComplete?: (
    result: number,
    dieType: DieType,
    isFateReRoll?: boolean,
  ) => void;
  externalRollHistory?: RollHistoryEntry[];
  onEffectiveResultChange?: (effectiveResult: number) => void;
}

interface RollState {
  dieType: DieType;
  tensDigit: number | null;
  onesDigit: number | null;
  singleResult: number | null;
  isRolling: boolean;
  rollHistory: RollHistoryEntry[];
}

const ANIMATION_DURATION = 1500;
const FRAME_INTERVAL = 80;

function rollD10(): number {
  return Math.floor(Math.random() * 10); // 0-9
}

function rollD6(): number {
  return Math.floor(Math.random() * 6) + 1; // 1-6
}

function rollD10Standalone(): number {
  return Math.floor(Math.random() * 10) + 1; // 1-10
}

function computeD100(tens: number, ones: number): number {
  if (tens === 0 && ones === 0) return 100;
  return tens * 10 + ones;
}

export const DiceRollerPanel: React.FC<DiceRollerPanelProps> = ({
  adventurerId,
  fate,
  onFateUpdated,
  onRollComplete,
  externalRollHistory,
  onEffectiveResultChange,
}) => {
  const [selectedDie, setSelectedDie] = useState<DieType>("d100");
  const [modifier, setModifier] = useState<number>(0);
  const [rollState, setRollState] = useState<RollState>({
    dieType: "d100",
    tensDigit: null,
    onesDigit: null,
    singleResult: null,
    isRolling: false,
    rollHistory: externalRollHistory ?? [],
  });
  const [displayTens, setDisplayTens] = useState<number | null>(null);
  const [displayOnes, setDisplayOnes] = useState<number | null>(null);
  const [displaySingle, setDisplaySingle] = useState<number | null>(null);
  const [reRollingDigit, setReRollingDigit] = useState<"tens" | "ones" | null>(
    null,
  );
  const [reRollingSingle, setReRollingSingle] = useState<"d10" | "d6" | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Sync external roll history into internal state when it changes from outside
  useEffect(() => {
    if (externalRollHistory && externalRollHistory.length > 0) {
      setRollState((prev) => ({
        ...prev,
        rollHistory: externalRollHistory,
      }));
    }
  }, [externalRollHistory]);

  const clearAnimation = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => clearAnimation();
  }, [clearAnimation]);

  const animateD100 = useCallback(
    (
      finalTens: number,
      finalOnes: number,
      isReRoll = false,
      reRollDigit: "tens" | "ones" | null = null,
    ) => {
      clearAnimation();
      setError(null);

      if (!isReRoll) {
        setRollState((prev) => ({ ...prev, isRolling: true }));
        setDisplayTens(null);
        setDisplayOnes(null);
      } else {
        setReRollingDigit(reRollDigit);
      }

      intervalRef.current = setInterval(() => {
        if (!isReRoll || reRollDigit === "tens") {
          setDisplayTens(Math.floor(Math.random() * 10));
        }
        if (!isReRoll || reRollDigit === "ones") {
          setDisplayOnes(Math.floor(Math.random() * 10));
        }
      }, FRAME_INTERVAL);

      timeoutRef.current = setTimeout(() => {
        clearAnimation();
        setDisplayTens(finalTens);
        setDisplayOnes(finalOnes);
        setReRollingDigit(null);

        if (!isReRoll) {
          const result = computeD100(finalTens, finalOnes);
          const historyEntry: RollHistoryEntry = {
            dieType: "d100",
            result,
            tensDigit: finalTens,
            onesDigit: finalOnes,
            timestamp: Date.now(),
          };
          setRollState((prev) => ({
            ...prev,
            tensDigit: finalTens,
            onesDigit: finalOnes,
            singleResult: null,
            isRolling: false,
            rollHistory: [historyEntry, ...prev.rollHistory].slice(0, 10),
          }));
          onRollComplete?.(result, "d100", false);
        } else {
          setRollState((prev) => {
            const result = computeD100(
              reRollDigit === "tens" ? finalTens : (prev.tensDigit ?? 0),
              reRollDigit === "ones" ? finalOnes : (prev.onesDigit ?? 0),
            );
            const historyEntry: RollHistoryEntry = {
              dieType: "d100",
              result,
              tensDigit:
                reRollDigit === "tens" ? finalTens : (prev.tensDigit ?? 0),
              onesDigit:
                reRollDigit === "ones" ? finalOnes : (prev.onesDigit ?? 0),
              timestamp: Date.now(),
            };
            onRollComplete?.(result, "d100", true);
            return {
              ...prev,
              tensDigit: reRollDigit === "tens" ? finalTens : prev.tensDigit,
              onesDigit: reRollDigit === "ones" ? finalOnes : prev.onesDigit,
              isRolling: false,
              rollHistory: [historyEntry, ...prev.rollHistory].slice(0, 10),
            };
          });
        }
      }, ANIMATION_DURATION);
    },
    [clearAnimation, onRollComplete],
  );

  const animateSingle = useCallback(
    (finalResult: number, dieType: "d10" | "d6", isReRoll = false) => {
      clearAnimation();
      setError(null);

      if (!isReRoll) {
        setRollState((prev) => ({ ...prev, isRolling: true }));
        setDisplaySingle(null);
      } else {
        setReRollingSingle(dieType);
      }

      intervalRef.current = setInterval(() => {
        if (dieType === "d10") {
          setDisplaySingle(Math.floor(Math.random() * 10) + 1);
        } else {
          setDisplaySingle(Math.floor(Math.random() * 6) + 1);
        }
      }, FRAME_INTERVAL);

      timeoutRef.current = setTimeout(() => {
        clearAnimation();
        setDisplaySingle(finalResult);
        setReRollingSingle(null);

        setRollState((prev) => ({
          ...prev,
          tensDigit: null,
          onesDigit: null,
          singleResult: finalResult,
          isRolling: false,
          rollHistory: [
            {
              dieType,
              result: finalResult,
              timestamp: Date.now(),
            },
            ...prev.rollHistory,
          ].slice(0, 10),
        }));
        onRollComplete?.(finalResult, dieType, isReRoll);
      }, ANIMATION_DURATION);
    },
    [clearAnimation, onRollComplete],
  );

  const handleRoll = useCallback(() => {
    if (rollState.isRolling || reRollingDigit || reRollingSingle) return;

    if (selectedDie === "d100") {
      const tens = rollD10();
      const ones = rollD10();
      animateD100(tens, ones);
    } else if (selectedDie === "d10") {
      const result = rollD10Standalone();
      animateSingle(result, "d10");
    } else {
      const result = rollD6();
      animateSingle(result, "d6");
    }
  }, [
    selectedDie,
    rollState.isRolling,
    reRollingDigit,
    reRollingSingle,
    animateD100,
    animateSingle,
  ]);

  const handleReRoll = useCallback(
    async (digit: "tens" | "ones") => {
      if (fate < 1) {
        setError("Not enough Fate points to re-roll.");
        return;
      }
      if (rollState.isRolling || reRollingDigit || reRollingSingle) return;
      if (rollState.tensDigit === null || rollState.onesDigit === null) return;

      setError(null);
      setReRollingDigit(digit);

      try {
        // Deduct 1 fate point via API
        await put(`/adventurers/${adventurerId}`, { fate: fate - 1 });
        onFateUpdated();

        // Perform the re-roll animation
        const newDigit = rollD10();
        animateD100(
          digit === "tens" ? newDigit : rollState.tensDigit,
          digit === "ones" ? newDigit : rollState.onesDigit,
          true,
          digit,
        );
      } catch {
        setError("Failed to deduct Fate point. Please try again.");
        setReRollingDigit(null);
      }
    },
    [
      fate,
      rollState,
      reRollingDigit,
      reRollingSingle,
      adventurerId,
      onFateUpdated,
      animateD100,
    ],
  );

  const handleSingleReRoll = useCallback(async () => {
    if (fate < 1) {
      setError("Not enough Fate points to re-roll.");
      return;
    }
    if (rollState.isRolling || reRollingDigit || reRollingSingle) return;
    if (rollState.singleResult === null) return;

    const dieType = selectedDie === "d10" ? "d10" : "d6";

    setError(null);
    setReRollingSingle(dieType);

    try {
      // Deduct 1 fate point via API
      await put(`/adventurers/${adventurerId}`, { fate: fate - 1 });
      onFateUpdated();

      // Perform the re-roll
      const newResult = dieType === "d10" ? rollD10Standalone() : rollD6();
      animateSingle(newResult, dieType, true);
    } catch {
      setError("Failed to deduct Fate point. Please try again.");
      setReRollingSingle(null);
    }
  }, [
    fate,
    selectedDie,
    rollState,
    reRollingDigit,
    reRollingSingle,
    adventurerId,
    onFateUpdated,
    animateSingle,
  ]);

  const switchDie = (die: DieType) => {
    if (rollState.isRolling || reRollingDigit || reRollingSingle) return;
    setSelectedDie(die);
    setError(null);
    setRollState((prev) => ({
      ...prev,
      dieType: die,
      tensDigit: null,
      onesDigit: null,
      singleResult: null,
    }));
    setDisplayTens(null);
    setDisplayOnes(null);
    setDisplaySingle(null);
  };

  const currentResult =
    selectedDie === "d100" &&
    rollState.tensDigit !== null &&
    rollState.onesDigit !== null
      ? computeD100(rollState.tensDigit, rollState.onesDigit)
      : rollState.singleResult;

  const effectiveResult =
    currentResult !== null ? Math.max(1, currentResult + modifier) : null;

  // Notify parent about effective result changes (for d100 lookups)
  const prevEffectiveRef = useRef<number | null>(null);
  useEffect(() => {
    if (
      onEffectiveResultChange &&
      effectiveResult !== null &&
      effectiveResult !== prevEffectiveRef.current
    ) {
      prevEffectiveRef.current = effectiveResult;
      onEffectiveResultChange(effectiveResult);
    }
  }, [effectiveResult, onEffectiveResultChange]);

  const canReRoll =
    fate >= 1 && !rollState.isRolling && !reRollingDigit && !reRollingSingle;

  // Use external roll history if provided, otherwise use internal
  const displayedHistory = externalRollHistory ?? rollState.rollHistory;

  const handleModifierDecrease = () => {
    setModifier((prev) => prev - 1);
  };

  const handleModifierIncrease = () => {
    setModifier((prev) => prev + 1);
  };

  const handleModifierReset = () => {
    setModifier(0);
  };

  const handleModifierInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseInt(e.target.value, 10);
    if (!isNaN(val)) {
      setModifier(val);
    } else if (e.target.value === "" || e.target.value === "-") {
      setModifier(0);
    }
  };

  return (
    <div className="dice-roller-panel">
      {/* Die type selector */}
      <div className="dice-selector">
        {(["d100", "d10", "d6"] as DieType[]).map((die) => (
          <button
            key={die}
            className={`dice-tab ${selectedDie === die ? "active" : ""}`}
            onClick={() => switchDie(die)}
            disabled={
              rollState.isRolling || !!reRollingDigit || !!reRollingSingle
            }
          >
            {die.toUpperCase()}
          </button>
        ))}
      </div>

      {/* Dice display area */}
      <div className="dice-display">
        {selectedDie === "d100" ? (
          <div className="d100-display">
            {/* Tens digit die */}
            <div
              className={`die-face ${canReRoll && rollState.tensDigit !== null ? "re-rollable" : ""} ${reRollingDigit === "tens" ? "re-rolling" : ""}`}
              onClick={() => canReRoll && handleReRoll("tens")}
              title={
                canReRoll && rollState.tensDigit !== null
                  ? "Re-roll tens digit (costs 1 Fate)"
                  : ""
              }
            >
              <span className="die-label">Tens</span>
              <span
                className={`die-number ${rollState.isRolling || reRollingDigit === "tens" ? "spinning" : ""}`}
              >
                {displayTens !== null ? displayTens : "—"}
              </span>
              {canReRoll && rollState.tensDigit !== null && (
                <span className="re-roll-hint">↻</span>
              )}
            </div>

            {/* Ones digit die */}
            <div
              className={`die-face ${canReRoll && rollState.onesDigit !== null ? "re-rollable" : ""} ${reRollingDigit === "ones" ? "re-rolling" : ""}`}
              onClick={() => canReRoll && handleReRoll("ones")}
              title={
                canReRoll && rollState.onesDigit !== null
                  ? "Re-roll ones digit (costs 1 Fate)"
                  : ""
              }
            >
              <span className="die-label">Ones</span>
              <span
                className={`die-number ${rollState.isRolling || reRollingDigit === "ones" ? "spinning" : ""}`}
              >
                {displayOnes !== null ? displayOnes : "—"}
              </span>
              {canReRoll && rollState.onesDigit !== null && (
                <span className="re-roll-hint">↻</span>
              )}
            </div>

            {/* Result summary */}
            {currentResult !== null &&
              !rollState.isRolling &&
              !reRollingDigit && (
                <div className="d100-result">
                  <span className="result-number">
                    {effectiveResult !== null ? effectiveResult : currentResult}
                  </span>
                  <span className="result-label">
                    {modifier !== 0
                      ? `Result (${currentResult}${
                          modifier > 0 ? "+" : ""
                        }${modifier})`
                      : "Result"}
                  </span>
                </div>
              )}
          </div>
        ) : (
          <div className="single-die-display">
            <div
              className={`die-face large ${canReRoll && rollState.singleResult !== null ? "re-rollable" : ""} ${reRollingSingle !== null ? "re-rolling" : ""}`}
              onClick={() =>
                canReRoll &&
                rollState.singleResult !== null &&
                handleSingleReRoll()
              }
              title={
                canReRoll && rollState.singleResult !== null
                  ? `Re-roll ${selectedDie.toUpperCase()} (costs 1 Fate)`
                  : ""
              }
            >
              <span className="die-label">{selectedDie.toUpperCase()}</span>
              <span
                className={`die-number ${rollState.isRolling || reRollingSingle !== null ? "spinning" : ""}`}
              >
                {displaySingle !== null ? displaySingle : "—"}
              </span>
              {canReRoll && rollState.singleResult !== null && (
                <span className="re-roll-hint">↻</span>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Modifier controls (d100 only, after a roll) */}
      {selectedDie === "d100" && currentResult !== null && (
        <div className="modifier-controls">
          <span className="modifier-label">Modifier</span>
          <div className="modifier-input-group">
            <button
              className="modifier-btn"
              onClick={handleModifierDecrease}
              disabled={rollState.isRolling || !!reRollingDigit}
              title="Decrease modifier by 1"
            >
              −
            </button>
            <input
              type="number"
              className="modifier-input"
              value={modifier}
              onChange={handleModifierInput}
              disabled={rollState.isRolling || !!reRollingDigit}
            />
            <button
              className="modifier-btn"
              onClick={handleModifierIncrease}
              disabled={rollState.isRolling || !!reRollingDigit}
              title="Increase modifier by 1"
            >
              +
            </button>
            <button
              className="modifier-reset-btn"
              onClick={handleModifierReset}
              disabled={
                rollState.isRolling || !!reRollingDigit || modifier === 0
              }
              title="Reset modifier to 0"
            >
              ↺
            </button>
          </div>
        </div>
      )}

      {/* Fate info */}
      <div className="fate-info">
        <span className="fate-badge">✨ Fate: {fate}</span>
        {selectedDie === "d100" ? (
          <span className="re-roll-info">
            {fate >= 1
              ? "Click a digit die to re-roll it (costs 1 Fate)"
              : "Need at least 1 Fate to re-roll a digit"}
          </span>
        ) : (
          <span className="re-roll-info">
            {fate >= 1
              ? `Click the die to re-roll it (costs 1 Fate)`
              : "Need at least 1 Fate to re-roll"}
          </span>
        )}
      </div>

      {error && <div className="dice-error">{error}</div>}

      {/* Roll button */}
      <button
        className="roll-button"
        onClick={handleRoll}
        disabled={rollState.isRolling || !!reRollingDigit || !!reRollingSingle}
      >
        {rollState.isRolling || reRollingDigit || reRollingSingle
          ? reRollingDigit
            ? `Re-rolling ${reRollingDigit}...`
            : reRollingSingle
              ? `Re-rolling ${reRollingSingle.toUpperCase()}...`
              : "Rolling..."
          : `Roll ${selectedDie.toUpperCase()}`}
      </button>

      {/* Roll history */}
      {displayedHistory.length > 0 && (
        <div className="roll-history">
          <h4>Recent Rolls</h4>
          <div className="history-list">
            {displayedHistory.map((roll, idx) => (
              <div key={idx} className="history-item">
                <span className="history-die">
                  {roll.dieType.toUpperCase()}
                </span>
                <span className="history-result">
                  {roll.dieType === "d100" &&
                  roll.tensDigit !== undefined &&
                  roll.onesDigit !== undefined
                    ? `${roll.tensDigit}${roll.onesDigit} = ${roll.result}`
                    : roll.result}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
