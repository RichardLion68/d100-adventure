import React, { useState } from "react";
import "./HealerModal.css";

interface HealerModalProps {
  poisonPips: number;
  diseasePips: number;
  lostHP: number;
  currentGold: number;
  onConfirm: (poisonToRemove: number, diseaseToRemove: number, hpToRestore: number, totalCost: number) => void;
  onCancel: () => void;
}

const POISON_COST = 40;
const DISEASE_COST = 65;
const HP_COST = 20;

export const HealerModal: React.FC<HealerModalProps> = ({
  poisonPips,
  diseasePips,
  lostHP,
  currentGold,
  onConfirm,
  onCancel,
}) => {
  const [poisonToRemove, setPoisonToRemove] = useState(poisonPips);
  const [diseaseToRemove, setDiseaseToRemove] = useState(diseasePips);
  const [hpToRestore, setHpToRestore] = useState(lostHP);

  const totalCost =
    poisonToRemove * POISON_COST +
    diseaseToRemove * DISEASE_COST +
    hpToRestore * HP_COST;

  const nothingSelected = poisonToRemove === 0 && diseaseToRemove === 0 && hpToRestore === 0;
  const canAfford = totalCost <= currentGold;
  const confirmDisabled = nothingSelected || !canAfford;

  const clamp = (val: number, min: number, max: number) =>
    Math.max(min, Math.min(max, val));

  return (
    <div className="healer-overlay" onClick={onCancel}>
      <div className="healer-modal" onClick={(e) => e.stopPropagation()}>
        <button className="healer-close" onClick={onCancel}>×</button>
        <h3 className="healer-title">Visit the Healer</h3>
        <p className="healer-subtitle">
          Choose what you would like healed. Adjust the amounts to fit your
          budget.
        </p>

        <div className="healer-gold-bar">
          <span className="healer-gold-label">Your Gold</span>
          <span className="healer-gold-value">{currentGold}gp</span>
        </div>

        <div className="healer-items">
          {poisonPips > 0 && (
            <div className="healer-item">
              <div className="healer-item-info">
                <span className="healer-item-name">🟢 Poison Pips</span>
                <span className="healer-item-rate">{POISON_COST}gp / pip</span>
              </div>
              <div className="healer-item-controls">
                <button
                  className="healer-qty-btn"
                  onClick={() => setPoisonToRemove((v) => clamp(v - 1, 0, poisonPips))}
                  disabled={poisonToRemove === 0}
                >
                  −
                </button>
                <span className="healer-qty">{poisonToRemove} / {poisonPips}</span>
                <button
                  className="healer-qty-btn"
                  onClick={() => setPoisonToRemove((v) => clamp(v + 1, 0, poisonPips))}
                  disabled={poisonToRemove === poisonPips}
                >
                  +
                </button>
              </div>
              <span className="healer-item-cost">
                {poisonToRemove * POISON_COST}gp
              </span>
            </div>
          )}

          {diseasePips > 0 && (
            <div className="healer-item">
              <div className="healer-item-info">
                <span className="healer-item-name">🟤 Disease Pips</span>
                <span className="healer-item-rate">{DISEASE_COST}gp / pip</span>
              </div>
              <div className="healer-item-controls">
                <button
                  className="healer-qty-btn"
                  onClick={() => setDiseaseToRemove((v) => clamp(v - 1, 0, diseasePips))}
                  disabled={diseaseToRemove === 0}
                >
                  −
                </button>
                <span className="healer-qty">{diseaseToRemove} / {diseasePips}</span>
                <button
                  className="healer-qty-btn"
                  onClick={() => setDiseaseToRemove((v) => clamp(v + 1, 0, diseasePips))}
                  disabled={diseaseToRemove === diseasePips}
                >
                  +
                </button>
              </div>
              <span className="healer-item-cost">
                {diseaseToRemove * DISEASE_COST}gp
              </span>
            </div>
          )}

          {lostHP > 0 && (
            <div className="healer-item">
              <div className="healer-item-info">
                <span className="healer-item-name">❤️ Lost Health</span>
                <span className="healer-item-rate">{HP_COST}gp / HP</span>
              </div>
              <div className="healer-item-controls">
                <button
                  className="healer-qty-btn"
                  onClick={() => setHpToRestore((v) => clamp(v - 1, 0, lostHP))}
                  disabled={hpToRestore === 0}
                >
                  −
                </button>
                <span className="healer-qty">{hpToRestore} / {lostHP}</span>
                <button
                  className="healer-qty-btn"
                  onClick={() => setHpToRestore((v) => clamp(v + 1, 0, lostHP))}
                  disabled={hpToRestore === lostHP}
                >
                  +
                </button>
              </div>
              <span className="healer-item-cost">
                {hpToRestore * HP_COST}gp
              </span>
            </div>
          )}
        </div>

        <div className={`healer-total ${!canAfford ? "healer-total--over" : ""}`}>
          <span>Total Cost</span>
          <span className="healer-total-value">{totalCost}gp</span>
        </div>

        {!canAfford && (
          <p className="healer-error">
            Not enough gold. Reduce selections or come back with more coin.
          </p>
        )}

        <div className="healer-actions">
          <button className="confirm-action-cancel" onClick={onCancel}>
            Cancel
          </button>
          <button
            className="confirm-action-confirm"
            onClick={() => onConfirm(poisonToRemove, diseaseToRemove, hpToRestore, totalCost)}
            disabled={confirmDisabled}
          >
            Heal
          </button>
        </div>
      </div>
    </div>
  );
};
