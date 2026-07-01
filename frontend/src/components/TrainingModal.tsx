import React, { useState } from "react";
import type { Adventurer, AdventurerSkill } from "./CharacterDisplay";
import "./TrainingModal.css";

// ── Cost constants ────────────────────────────────────────────────────────────

const SKILL_PIP_COST = 200;
const CHAR_PIP_COST = 2000;
const HP_PIP_COST = 20000;
const MAX_TRACKS = 10;

// ── Props ─────────────────────────────────────────────────────────────────────

interface TrainingModalProps {
  adventurer: Adventurer;
  onConfirm: (
    skillEntries: { skill: string; pips: number }[],
    charEntries: { characteristic: string; pips: number }[],
    hpPips: number,
    totalCost: number,
  ) => Promise<void>;
  onCancel: () => void;
}

// ── Component ─────────────────────────────────────────────────────────────────

export const TrainingModal: React.FC<TrainingModalProps> = ({
  adventurer,
  onConfirm,
  onCancel,
}) => {
  const reputation = adventurer.reputation ?? 0;

  // skillPips: keyed by skill name
  const [skillPips, setSkillPips] = useState<Record<string, number>>({});
  // charPips: keyed by "strength" | "dexterity" | "intelligence"
  const [charPips, setCharPips] = useState<Record<string, number>>({});
  const [hpPips, setHpPips] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  // ── Totals ──────────────────────────────────────────────────────────────────

  const totalSkillPips = Object.values(skillPips).reduce((s, v) => s + v, 0);
  const totalCharPips = Object.values(charPips).reduce((s, v) => s + v, 0);
  const totalPips = totalSkillPips + totalCharPips + hpPips;
  const remainingPips = reputation - totalPips;

  const totalCost =
    totalSkillPips * SKILL_PIP_COST +
    totalCharPips * CHAR_PIP_COST +
    hpPips * HP_PIP_COST;

  const overRep = totalPips > reputation;
  const cantAfford = totalCost > adventurer.gold;
  const nothingSelected = totalPips === 0;
  const confirmDisabled = nothingSelected || overRep || cantAfford || submitting;

  // ── Helpers ─────────────────────────────────────────────────────────────────

  const getSkillPip = (name: string) => skillPips[name] ?? 0;
  const getCharPip = (key: string) => charPips[key] ?? 0;

  const setSkillPip = (name: string, val: number) =>
    setSkillPips((prev) => ({ ...prev, [name]: Math.max(0, val) }));

  const setCharPip = (key: string, val: number) =>
    setCharPips((prev) => ({ ...prev, [key]: Math.max(0, val) }));

  // Available capacity per track (cap to not exceed max)
  const skillCap = (s: AdventurerSkill) =>
    MAX_TRACKS - (s.experience_tracks ?? 0);

  const charCap = (key: "strength_experience_tracks" | "dexterity_experience_tracks" | "intelligence_experience_tracks") =>
    MAX_TRACKS - (adventurer.characteristics[key] ?? 0);

  // ── Confirm ──────────────────────────────────────────────────────────────────

  const handleConfirm = async () => {
    if (confirmDisabled) return;
    setSubmitting(true);
    try {
      const skillEntries = Object.entries(skillPips)
        .filter(([, p]) => p > 0)
        .map(([skill, pips]) => ({ skill, pips }));
      const charEntries = Object.entries(charPips)
        .filter(([, p]) => p > 0)
        .map(([characteristic, pips]) => ({ characteristic, pips }));
      await onConfirm(skillEntries, charEntries, hpPips, totalCost);
    } finally {
      setSubmitting(false);
    }
  };

  // ── Pip row renderer ─────────────────────────────────────────────────────────

  const PipRow = ({
    label,
    current,
    cap,
    pips,
    cost,
    onDec,
    onInc,
  }: {
    label: string;
    current: number;
    cap: number;
    pips: number;
    cost: number;
    onDec: () => void;
    onInc: () => void;
  }) => {
    const filled = current + pips;
    const canInc = pips < cap && remainingPips > 0;
    const canDec = pips > 0;

    return (
      <div className={`training-row ${pips > 0 ? "active" : ""}`}>
        <div className="training-row-info">
          <span className="training-row-label">{label}</span>
          <span className="training-row-cost">{cost.toLocaleString()}gp / pip</span>
        </div>
        <div className="training-row-tracks">
          {Array.from({ length: MAX_TRACKS }).map((_, i) => {
            const isCurrentlyFilled = i < current;
            const isNewPip = i >= current && i < filled;
            return (
              <span
                key={i}
                className={`training-pip ${isCurrentlyFilled ? "filled" : ""} ${isNewPip ? "new" : ""}`}
              />
            );
          })}
          <span className="training-pip-label">{filled}/{MAX_TRACKS}</span>
        </div>
        <div className="training-row-controls">
          <button className="training-qty-btn" onClick={onDec} disabled={!canDec}>−</button>
          <span className="training-qty">{pips}</span>
          <button className="training-qty-btn" onClick={onInc} disabled={!canInc}>+</button>
          {pips > 0 && (
            <span className="training-subtotal">{(pips * cost).toLocaleString()}gp</span>
          )}
        </div>
      </div>
    );
  };

  // ── Render ───────────────────────────────────────────────────────────────────

  return (
    <div className="training-overlay" onClick={onCancel}>
      <div className="training-modal" onClick={(e) => e.stopPropagation()}>
        <button className="training-close" onClick={onCancel}>×</button>

        <h3 className="training-title">Training Hall</h3>
        <p className="training-subtitle">
          Your REP of <strong>{reputation}</strong> sets the maximum pips you can shade this
          session. Split them across any Skills or Characteristics as you see fit.
        </p>

        {/* ── Stats bar ── */}
        <div className="training-stats-bar">
          <div className="training-stat">
            <span className="training-stat-label">Gold</span>
            <span className={`training-stat-value ${cantAfford ? "over" : ""}`}>
              {adventurer.gold.toLocaleString()}gp
            </span>
          </div>
          <div className="training-stat">
            <span className="training-stat-label">Pips Used</span>
            <span className={`training-stat-value ${overRep ? "over" : ""}`}>
              {totalPips} / {reputation}
            </span>
          </div>
          <div className="training-stat">
            <span className="training-stat-label">Session Cost</span>
            <span className={`training-stat-value ${cantAfford ? "over" : ""}`}>
              {totalCost.toLocaleString()}gp
            </span>
          </div>
        </div>

        {reputation === 0 && (
          <p className="training-empty">
            Your REP is 0 — increase your reputation before seeking a trainer.
          </p>
        )}

        {reputation > 0 && (
          <>
            {/* ── Skills ── */}
            <div className="training-section">
              <h4 className="training-section-title">
                Skills <span className="training-section-cost">200gp / pip</span>
              </h4>
              <div className="training-rows">
                {adventurer.skills.map((s) => {
                  const cap = skillCap(s);
                  return (
                    <PipRow
                      key={s.skill}
                      label={s.skill}
                      current={s.experience_tracks ?? 0}
                      cap={cap}
                      pips={getSkillPip(s.skill)}
                      cost={SKILL_PIP_COST}
                      onDec={() => setSkillPip(s.skill, getSkillPip(s.skill) - 1)}
                      onInc={() => setSkillPip(s.skill, getSkillPip(s.skill) + 1)}
                    />
                  );
                })}
              </div>
            </div>

            {/* ── Characteristics ── */}
            <div className="training-section">
              <h4 className="training-section-title">
                Characteristics <span className="training-section-cost">2,000gp / pip</span>
              </h4>
              <div className="training-rows">
                {(
                  [
                    { key: "strength", label: "Strength", trackKey: "strength_experience_tracks" as const },
                    { key: "dexterity", label: "Dexterity", trackKey: "dexterity_experience_tracks" as const },
                    { key: "intelligence", label: "Intelligence", trackKey: "intelligence_experience_tracks" as const },
                  ] as const
                ).map(({ key, label, trackKey }) => {
                  const cap = charCap(trackKey);
                  return (
                    <PipRow
                      key={key}
                      label={label}
                      current={adventurer.characteristics[trackKey] ?? 0}
                      cap={cap}
                      pips={getCharPip(key)}
                      cost={CHAR_PIP_COST}
                      onDec={() => setCharPip(key, getCharPip(key) - 1)}
                      onInc={() => setCharPip(key, getCharPip(key) + 1)}
                    />
                  );
                })}
              </div>
            </div>

            {/* ── Primary HP ── */}
            <div className="training-section">
              <h4 className="training-section-title">
                Primary HP <span className="training-section-cost">20,000gp / pip</span>
              </h4>
              <div className="training-rows">
                <PipRow
                  label="Health Points"
                  current={adventurer.characteristics.health_points}
                  cap={remainingPips + hpPips} // not capped by a track limit
                  pips={hpPips}
                  cost={HP_PIP_COST}
                  onDec={() => setHpPips(Math.max(0, hpPips - 1))}
                  onInc={() => setHpPips(hpPips + 1)}
                />
              </div>
              <p className="training-hp-note">
                Current HP: {adventurer.characteristics.health_points_adjusted} / {adventurer.characteristics.health_points + hpPips}
              </p>
            </div>
          </>
        )}

        {cantAfford && (
          <p className="training-error">Not enough gold for the selected training.</p>
        )}
        {overRep && (
          <p className="training-error">
            Selection exceeds your REP ({reputation}). Remove {totalPips - reputation} pip
            {totalPips - reputation !== 1 ? "s" : ""}.
          </p>
        )}

        <div className="training-actions">
          <button className="confirm-action-cancel" onClick={onCancel}>
            Cancel
          </button>
          <button
            className="confirm-action-confirm"
            onClick={handleConfirm}
            disabled={confirmDisabled}
          >
            {submitting ? "Training…" : "Train"}
          </button>
        </div>
      </div>
    </div>
  );
};
