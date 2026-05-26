import React from "react";

interface QuestReward {
  gold_change: number;
  reputation_change: number;
  strength_change: number;
  dexterity_change: number;
  intelligence_change: number;
  skill_change: number;
}

interface QuestCompletionModalProps {
  questName: string;
  status: "completed" | "failed";
  rewards: QuestReward;
  onClose: () => void;
}

function formatChange(
  value: number,
  suffix: string,
  isPercent?: boolean,
): string {
  if (value === 0) return "";
  const sign = value > 0 ? "+" : "";
  const display = isPercent
    ? `${Math.abs(value)}% ${suffix}`
    : `${Math.abs(value)} ${suffix}`;
  return `${sign}${display}`;
}

export const QuestCompletionModal: React.FC<QuestCompletionModalProps> = ({
  questName,
  status,
  rewards,
  onClose,
}) => {
  const rewardLines: { label: string; value: string; color: string }[] = [];

  if (rewards.gold_change !== 0) {
    rewardLines.push({
      label: "Gold",
      value: formatChange(rewards.gold_change, "gp"),
      color: rewards.gold_change > 0 ? "#ffd700" : "var(--health)",
    });
  }
  if (rewards.reputation_change !== 0) {
    rewardLines.push({
      label: "Reputation",
      value: formatChange(rewards.reputation_change, "rep"),
      color: rewards.reputation_change > 0 ? "#a78bfa" : "var(--health)",
    });
  }
  if (rewards.strength_change !== 0) {
    rewardLines.push({
      label: "Strength",
      value: formatChange(rewards.strength_change, "STR"),
      color: rewards.strength_change > 0 ? "var(--str-color)" : "var(--health)",
    });
  }
  if (rewards.dexterity_change !== 0) {
    rewardLines.push({
      label: "Dexterity",
      value: formatChange(rewards.dexterity_change, "DEX"),
      color:
        rewards.dexterity_change > 0 ? "var(--dex-color)" : "var(--health)",
    });
  }
  if (rewards.intelligence_change !== 0) {
    rewardLines.push({
      label: "Intelligence",
      value: formatChange(rewards.intelligence_change, "INT"),
      color:
        rewards.intelligence_change > 0 ? "var(--int-color)" : "var(--health)",
    });
  }
  if (rewards.skill_change !== 0) {
    rewardLines.push({
      label: "Skill Tracks",
      value: formatChange(rewards.skill_change, "exp"),
      color: rewards.skill_change > 0 ? "var(--accent)" : "var(--health)",
    });
  }

  const isSuccess = status === "completed";

  return (
    <div
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        background: "rgba(0,0,0,0.6)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 1000,
      }}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: "var(--surface)",
          borderRadius: "16px",
          border: `2px solid ${isSuccess ? "rgba(46,125,50,0.4)" : "rgba(196,30,58,0.4)"}`,
          padding: "32px",
          maxWidth: "420px",
          width: "90%",
          boxShadow: "0 12px 40px rgba(0,0,0,0.4)",
          color: "var(--text)",
        }}
      >
        {/* Header */}
        <div style={{ textAlign: "center", marginBottom: "24px" }}>
          <div style={{ fontSize: "2.5rem", marginBottom: "8px" }}>
            {isSuccess ? "✅" : "❌"}
          </div>
          <h2
            style={{
              margin: 0,
              fontSize: "1.2rem",
              color: isSuccess ? "#2e7d32" : "var(--health)",
              fontWeight: 700,
            }}
          >
            {isSuccess ? "Quest Completed!" : "Quest Failed"}
          </h2>
          <p
            style={{
              margin: "6px 0 0",
              fontSize: "0.9rem",
              color: "var(--text-h)",
              fontWeight: 600,
            }}
          >
            {questName}
          </p>
          <p
            style={{
              margin: "4px 0 0",
              fontSize: "0.8rem",
              color: "var(--text-secondary)",
            }}
          >
            {isSuccess
              ? "Rewards have been applied to your adventurer."
              : "Penalties have been applied to your adventurer."}
          </p>
        </div>

        {/* Rewards / Penalties List */}
        {rewardLines.length > 0 && (
          <div
            style={{
              background: "var(--surface-raised)",
              borderRadius: "10px",
              padding: "16px",
              marginBottom: "24px",
            }}
          >
            <div
              style={{
                fontSize: "0.75rem",
                fontWeight: 700,
                textTransform: "uppercase",
                letterSpacing: "0.5px",
                color: "var(--text-secondary)",
                marginBottom: "12px",
              }}
            >
              {isSuccess ? "Rewards Applied" : "Penalties Applied"}
            </div>
            {rewardLines.map((line, i) => (
              <div
                key={i}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  padding: "6px 0",
                  borderBottom:
                    i < rewardLines.length - 1
                      ? "1px solid var(--border-light)"
                      : "none",
                }}
              >
                <span
                  style={{
                    fontSize: "0.85rem",
                    color: "var(--text-secondary)",
                    fontWeight: 600,
                  }}
                >
                  {line.label}
                </span>
                <span
                  style={{
                    fontSize: "0.9rem",
                    fontWeight: 700,
                    fontFamily: "var(--mono)",
                    color: line.color,
                  }}
                >
                  {line.value}
                </span>
              </div>
            ))}
          </div>
        )}

        {/* Close Button */}
        <button
          onClick={onClose}
          style={{
            width: "100%",
            padding: "12px",
            borderRadius: "10px",
            border: "none",
            background: isSuccess ? "#2e7d32" : "var(--health)",
            color: "white",
            fontWeight: 700,
            fontSize: "0.9rem",
            cursor: "pointer",
            transition: "opacity 0.15s",
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.opacity = "0.85";
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.opacity = "1";
          }}
        >
          {isSuccess ? "Claim Rewards" : "Accept Penalties"}
        </button>
      </div>
    </div>
  );
};
