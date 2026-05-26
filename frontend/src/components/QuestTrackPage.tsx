import React, { useState, useEffect, useCallback } from "react";
import { get, post, del, patch } from "../api/client";
import { QuestCompletionModal } from "./QuestCompletionModal";

interface QuestDetail {
  quest_type: string;
  item_type?: string[];
  quantity?: number;
  success_gold: number;
  success_rep?: number;
  failure_gold?: string;
  failure_dex?: number;
  failure_str?: number;
  failure_int?: number;
  area_type?: string[];
  table?: string;
  min_roll?: number;
  failure_rep?: number;
  failure_skill?: number;
  treasure_table?: string[];
  encounter_marker?: string;
  item_rarity?: string;
  monster_roll_min?: number;
  monster_roll_max?: number;
  special_rules?: string[];
  objective_number?: number;
  objective_type?: string;
  roll_number?: number;
}

interface QuestReward {
  gold_change: number;
  reputation_change: number;
  strength_change: number;
  dexterity_change: number;
  intelligence_change: number;
  skill_change: number;
}

interface QuestLogEntry {
  id: number;
  adventurer_id: string;
  quest_id: number;
  quest_name: string;
  quest_description: string;
  encounter_modifier: number;
  quest_details: QuestDetail[];
  quest_progress: number[];
  status: "active" | "completed" | "failed";
  created_at: string;
}

interface StatusUpdateResponse extends QuestLogEntry {
  rewards_applied?: QuestReward;
}

interface QuestTrackPageProps {
  adventurerId: string;
}

function buildSuccessSummary(details: QuestDetail[]): string {
  const parts: string[] = [];
  for (const d of details) {
    if (d.success_gold > 0) parts.push(`🪙 ${d.success_gold} gp`);
    if (d.success_rep) parts.push(`⭐ +${d.success_rep} rep`);
  }
  return parts.join(", ") || "—";
}

function buildFailureSummary(details: QuestDetail[]): string {
  const parts: string[] = [];
  for (const d of details) {
    if (d.failure_gold) parts.push(d.failure_gold);
    if (d.failure_str) parts.push(`-${d.failure_str} STR`);
    if (d.failure_dex) parts.push(`-${d.failure_dex} DEX`);
    if (d.failure_int) parts.push(`-${d.failure_int} INT`);
    if (d.failure_rep) parts.push(`-${d.failure_rep} rep`);
    if (d.failure_skill) parts.push(`-${d.failure_skill} skill`);
  }
  return parts.join(", ") || "—";
}

function buildSpecialRules(details: QuestDetail[]): string {
  const rules: string[] = [];
  for (const d of details) {
    if (d.special_rules && d.special_rules.length > 0) {
      rules.push(...d.special_rules);
    }
  }
  return rules.join("; ") || "—";
}

const STATUS_COLORS: Record<string, string> = {
  active: "var(--accent)",
  completed: "#2e7d32",
  failed: "var(--health)",
};

const STATUS_BG: Record<string, string> = {
  active: "rgba(99,102,241,0.08)",
  completed: "rgba(46,125,50,0.08)",
  failed: "rgba(196,30,58,0.08)",
};

export const QuestTrackPage: React.FC<QuestTrackPageProps> = ({
  adventurerId,
}) => {
  const [entries, setEntries] = useState<QuestLogEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [rollInput, setRollInput] = useState("");
  const [isAdding, setIsAdding] = useState(false);
  const [notification, setNotification] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  // Completion modal state
  const [completionModal, setCompletionModal] = useState<{
    questName: string;
    status: "completed" | "failed";
    rewards: QuestReward;
  } | null>(null);

  const showNotif = (type: "success" | "error", message: string) => {
    setNotification({ type, message });
    setTimeout(() => setNotification(null), 4000);
  };

  const loadEntries = useCallback(async () => {
    try {
      const data = await get<QuestLogEntry[]>(
        `/adventurers/${adventurerId}/quest-log`,
      );
      setEntries(data);
    } catch {
      setEntries([]);
    } finally {
      setIsLoading(false);
    }
  }, [adventurerId]);

  useEffect(() => {
    loadEntries();
  }, [loadEntries]);

  const handleAdd = async () => {
    const roll = parseInt(rollInput, 10);
    if (isNaN(roll) || roll < 1 || roll > 100) {
      showNotif("error", "Enter a valid d100 roll (1–100).");
      return;
    }
    setIsAdding(true);
    try {
      const entry = await post<QuestLogEntry>(
        `/adventurers/${adventurerId}/quest-log`,
        { d100_roll: roll },
      );
      setEntries((prev) => [...prev, entry]);
      setRollInput("");
      showNotif("success", `Quest added: ${entry.quest_name}`);
    } catch (err: unknown) {
      const apiErr = err as { detail?: string; message?: string };
      showNotif(
        "error",
        apiErr.detail ?? apiErr.message ?? "No quest found for that roll.",
      );
    } finally {
      setIsAdding(false);
    }
  };

  const handleStatusChange = async (entryId: number, status: string) => {
    try {
      const updated = await patch<StatusUpdateResponse>(
        `/adventurers/${adventurerId}/quest-log/${entryId}/status`,
        { status },
      );
      // If rewards were applied (completed/failed transition), show the modal
      if (
        updated.rewards_applied &&
        (status === "completed" || status === "failed")
      ) {
        setCompletionModal({
          questName: updated.quest_name,
          status: status as "completed" | "failed",
          rewards: updated.rewards_applied,
        });
      }
      // Refresh the full quest list
      const allEntries = await get<QuestLogEntry[]>(
        `/adventurers/${adventurerId}/quest-log`,
      );
      setEntries(allEntries);
    } catch {
      showNotif("error", "Failed to update quest status.");
    }
  };

  const handleCloseModal = () => {
    setCompletionModal(null);
  };

  const handleDelete = async (entryId: number) => {
    try {
      await del(`/adventurers/${adventurerId}/quest-log/${entryId}`);
      setEntries((prev) => prev.filter((e) => e.id !== entryId));
    } catch {
      showNotif("error", "Failed to remove quest.");
    }
  };

  const handleProgressChange = async (
    entryId: number,
    objectiveIndex: number,
    delta: number,
  ) => {
    const entry = entries.find((e) => e.id === entryId);
    if (!entry) return;
    const newProgress = [...(entry.quest_progress ?? [])];
    while (newProgress.length < entry.quest_details.length) newProgress.push(0);
    const maxVal = entry.quest_details[objectiveIndex]?.quantity ?? 99;
    newProgress[objectiveIndex] = Math.max(
      0,
      Math.min(maxVal, (newProgress[objectiveIndex] ?? 0) + delta),
    );
    try {
      const updated = await patch<QuestLogEntry>(
        `/adventurers/${adventurerId}/quest-log/${entryId}/progress`,
        { progress: newProgress },
      );
      setEntries((prev) => prev.map((e) => (e.id === entryId ? updated : e)));
    } catch {
      showNotif("error", "Failed to update progress.");
    }
  };

  const handleClearAll = async () => {
    try {
      await del(`/adventurers/${adventurerId}/quest-log`);
      setEntries([]);
      setConfirmClear(false);
      showNotif("success", "Quest log cleared.");
    } catch {
      showNotif("error", "Failed to clear quest log.");
      setConfirmClear(false);
    }
  };

  return (
    <div
      style={{
        padding: "24px",
        maxWidth: "1400px",
        margin: "0 auto",
        color: "var(--text)",
      }}
    >
      {/* Page header */}
      <div
        style={{
          marginBottom: "24px",
          borderBottom: "1px solid var(--border-light)",
          paddingBottom: "16px",
        }}
      >
        <h2
          style={{
            margin: "0 0 4px",
            fontSize: "1.3rem",
            color: "var(--text-h)",
            fontWeight: 700,
          }}
        >
          📜 Quest Log
        </h2>
        <p
          style={{
            margin: 0,
            fontSize: "0.85rem",
            color: "var(--text-secondary)",
          }}
        >
          Log quests by d100 roll and track their outcome.
        </p>
      </div>

      {/* Notification */}
      {notification && (
        <div
          style={{
            marginBottom: "16px",
            padding: "10px 16px",
            borderRadius: "8px",
            background:
              notification.type === "success"
                ? "rgba(46,125,50,0.1)"
                : "rgba(196,30,58,0.1)",
            color:
              notification.type === "success" ? "#2e7d32" : "var(--health)",
            fontWeight: 600,
            fontSize: "0.85rem",
            border: `1px solid ${notification.type === "success" ? "rgba(46,125,50,0.3)" : "rgba(196,30,58,0.3)"}`,
          }}
        >
          {notification.message}
        </div>
      )}

      {/* Add quest form */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "10px",
          marginBottom: "20px",
          padding: "14px 18px",
          background: "var(--surface)",
          borderRadius: "10px",
          border: "1px solid var(--border-light)",
          boxShadow: "var(--shadow)",
        }}
      >
        <label
          style={{
            fontSize: "0.85rem",
            fontWeight: 600,
            color: "var(--text-secondary)",
            whiteSpace: "nowrap",
          }}
        >
          d100 Roll:
        </label>
        <input
          type="number"
          min={1}
          max={100}
          value={rollInput}
          onChange={(e) => setRollInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleAdd()}
          placeholder="1–100"
          style={{
            width: "90px",
            padding: "7px 10px",
            borderRadius: "6px",
            border: "1px solid var(--border)",
            background: "var(--surface-raised)",
            color: "var(--text)",
            fontSize: "0.9rem",
            fontFamily: "var(--mono)",
            fontWeight: 700,
          }}
        />
        <button
          onClick={handleAdd}
          disabled={isAdding || !rollInput}
          style={{
            padding: "7px 20px",
            borderRadius: "6px",
            border: "none",
            background:
              isAdding || !rollInput ? "var(--border)" : "var(--accent)",
            color: "white",
            fontWeight: 700,
            fontSize: "0.85rem",
            cursor: isAdding || !rollInput ? "not-allowed" : "pointer",
            transition: "background 0.15s",
          }}
        >
          {isAdding ? "Adding..." : "📜 Get Quest"}
        </button>

        {entries.length > 0 &&
          (confirmClear ? (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "8px",
                marginLeft: "auto",
              }}
            >
              <span
                style={{
                  fontSize: "0.8rem",
                  color: "var(--text-secondary)",
                  fontWeight: 600,
                }}
              >
                Clear all quests?
              </span>
              <button
                onClick={handleClearAll}
                style={{
                  padding: "6px 14px",
                  borderRadius: "6px",
                  border: "none",
                  background: "var(--health)",
                  color: "white",
                  fontWeight: 700,
                  fontSize: "0.8rem",
                  cursor: "pointer",
                }}
              >
                Yes, clear
              </button>
              <button
                onClick={() => setConfirmClear(false)}
                style={{
                  padding: "6px 14px",
                  borderRadius: "6px",
                  border: "1px solid var(--border)",
                  background: "transparent",
                  color: "var(--text-secondary)",
                  fontWeight: 700,
                  fontSize: "0.8rem",
                  cursor: "pointer",
                }}
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              onClick={() => setConfirmClear(true)}
              style={{
                marginLeft: "auto",
                padding: "7px 16px",
                borderRadius: "6px",
                border: "1px solid var(--border)",
                background: "transparent",
                color: "var(--text-secondary)",
                fontWeight: 700,
                fontSize: "0.8rem",
                cursor: "pointer",
                transition: "all 0.15s",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.color = "var(--health)";
                e.currentTarget.style.borderColor = "var(--health)";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.color = "var(--text-secondary)";
                e.currentTarget.style.borderColor = "var(--border)";
              }}
            >
              🗑 Clear Log
            </button>
          ))}
      </div>

      {/* Table */}
      <div
        style={{
          background: "var(--surface)",
          borderRadius: "12px",
          border: "1px solid var(--border-light)",
          boxShadow: "var(--shadow)",
          overflowX: "auto",
        }}
      >
        <table
          style={{
            width: "100%",
            borderCollapse: "collapse",
            fontSize: "0.82rem",
          }}
        >
          <thead>
            <tr
              style={{
                background: "var(--surface-raised)",
                borderBottom: "2px solid var(--border-light)",
                color: "var(--text-secondary)",
                textTransform: "uppercase",
                letterSpacing: "0.6px",
                fontSize: "0.68rem",
                fontWeight: 700,
              }}
            >
              {[
                { label: "#", width: "40px" },
                { label: "Quest Name", width: "160px" },
                { label: "Description", width: "auto" },
                { label: "Progress", width: "130px" },
                { label: "Success", width: "160px" },
                { label: "Failure", width: "160px" },
                { label: "Special Rules", width: "200px" },
                { label: "Status", width: "130px" },
                { label: "", width: "48px" },
              ].map((col) => (
                <th
                  key={col.label}
                  style={{
                    padding: "10px 12px",
                    textAlign: "left",
                    width: col.width,
                    whiteSpace: "nowrap",
                  }}
                >
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr>
                <td
                  colSpan={9}
                  style={{
                    padding: "32px",
                    textAlign: "center",
                    color: "var(--text-secondary)",
                    fontStyle: "italic",
                  }}
                >
                  Loading...
                </td>
              </tr>
            ) : entries.length === 0 ? (
              <tr>
                <td
                  colSpan={9}
                  style={{
                    padding: "40px",
                    textAlign: "center",
                    color: "var(--text-secondary)",
                  }}
                >
                  <div style={{ fontSize: "2rem", marginBottom: "8px" }}>
                    📜
                  </div>
                  <div style={{ fontWeight: 600, marginBottom: "4px" }}>
                    No quests logged yet
                  </div>
                  <div style={{ fontSize: "0.8rem", fontStyle: "italic" }}>
                    Enter a d100 roll above to add a quest to this log.
                  </div>
                </td>
              </tr>
            ) : (
              entries.map((entry, idx) => {
                const successSummary = buildSuccessSummary(entry.quest_details);
                const failureSummary = buildFailureSummary(entry.quest_details);
                const specialRules = buildSpecialRules(entry.quest_details);
                const statusColor =
                  STATUS_COLORS[entry.status] ?? "var(--text-secondary)";
                const statusBg = STATUS_BG[entry.status] ?? "transparent";

                return (
                  <tr
                    key={entry.id}
                    style={{
                      borderTop: "1px solid var(--border-light)",
                      background:
                        idx % 2 === 0 ? "transparent" : "var(--surface-raised)",
                      transition: "background 0.1s",
                      verticalAlign: "top",
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = "var(--accent-bg)";
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background =
                        idx % 2 === 0 ? "transparent" : "var(--surface-raised)";
                    }}
                  >
                    {/* Row number */}
                    <td
                      style={{
                        padding: "12px 12px",
                        color: "var(--text-secondary)",
                        fontFamily: "var(--mono)",
                        fontWeight: 700,
                        fontSize: "0.72rem",
                      }}
                    >
                      {idx + 1}
                    </td>

                    {/* Quest Name */}
                    <td
                      style={{
                        padding: "12px 12px",
                        fontWeight: 700,
                        color: "var(--text-h)",
                        maxWidth: "160px",
                      }}
                    >
                      <div>{entry.quest_name}</div>
                      {entry.encounter_modifier !== 0 && (
                        <div
                          style={{
                            marginTop: "4px",
                            fontSize: "0.72rem",
                            color: "var(--str-color)",
                            fontFamily: "var(--mono)",
                          }}
                        >
                          Enc {entry.encounter_modifier > 0 ? "+" : ""}
                          {entry.encounter_modifier}
                        </div>
                      )}
                    </td>

                    {/* Description */}
                    <td
                      style={{
                        padding: "12px 12px",
                        color: "var(--text-secondary)",
                        fontSize: "0.8rem",
                        lineHeight: "1.45",
                      }}
                    >
                      {entry.quest_description}
                    </td>

                    {/* Progress */}
                    <td style={{ padding: "10px 12px", verticalAlign: "top" }}>
                      {entry.quest_details.map((d, i) => {
                        const current = entry.quest_progress?.[i] ?? 0;
                        const needed = d.quantity ?? 1;
                        const done = current >= needed;
                        return (
                          <div
                            key={i}
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: "5px",
                              marginBottom:
                                i < entry.quest_details.length - 1 ? "6px" : 0,
                            }}
                          >
                            <button
                              onClick={() =>
                                handleProgressChange(entry.id, i, -1)
                              }
                              disabled={current === 0}
                              style={{
                                width: "20px",
                                height: "20px",
                                borderRadius: "4px",
                                border: "1px solid var(--border)",
                                background: "transparent",
                                color:
                                  current === 0
                                    ? "var(--border)"
                                    : "var(--text-secondary)",
                                cursor: current === 0 ? "default" : "pointer",
                                fontSize: "0.9rem",
                                lineHeight: 1,
                                padding: 0,
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                              }}
                            >
                              −
                            </button>
                            <span
                              style={{
                                fontFamily: "var(--mono)",
                                fontWeight: 700,
                                fontSize: "0.8rem",
                                color: done ? "#2e7d32" : "var(--text-h)",
                                minWidth: "36px",
                                textAlign: "center",
                              }}
                            >
                              {current}/{needed}
                            </span>
                            <button
                              onClick={() =>
                                handleProgressChange(entry.id, i, 1)
                              }
                              disabled={done}
                              style={{
                                width: "20px",
                                height: "20px",
                                borderRadius: "4px",
                                border: "1px solid var(--border)",
                                background: "transparent",
                                color: done
                                  ? "var(--border)"
                                  : "var(--text-secondary)",
                                cursor: done ? "default" : "pointer",
                                fontSize: "0.9rem",
                                lineHeight: 1,
                                padding: 0,
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                              }}
                            >
                              +
                            </button>
                          </div>
                        );
                      })}
                    </td>

                    {/* Success */}
                    <td
                      style={{
                        padding: "12px 12px",
                        fontSize: "0.8rem",
                      }}
                    >
                      {successSummary !== "—" ? (
                        <span style={{ color: "#2e7d32", fontWeight: 600 }}>
                          {successSummary}
                        </span>
                      ) : (
                        <span
                          style={{
                            color: "var(--text-secondary)",
                            fontStyle: "italic",
                          }}
                        >
                          —
                        </span>
                      )}
                    </td>

                    {/* Failure */}
                    <td
                      style={{
                        padding: "12px 12px",
                        fontSize: "0.8rem",
                      }}
                    >
                      {failureSummary !== "—" ? (
                        <span
                          style={{ color: "var(--health)", fontWeight: 600 }}
                        >
                          {failureSummary}
                        </span>
                      ) : (
                        <span
                          style={{
                            color: "var(--text-secondary)",
                            fontStyle: "italic",
                          }}
                        >
                          —
                        </span>
                      )}
                    </td>

                    {/* Special Rules */}
                    <td
                      style={{
                        padding: "12px 12px",
                        color: "var(--int-color)",
                        fontSize: "0.78rem",
                        lineHeight: "1.4",
                      }}
                    >
                      {specialRules !== "—" ? (
                        specialRules
                      ) : (
                        <span
                          style={{
                            color: "var(--text-secondary)",
                            fontStyle: "italic",
                          }}
                        >
                          —
                        </span>
                      )}
                    </td>

                    {/* Status */}
                    <td style={{ padding: "10px 12px" }}>
                      <select
                        value={entry.status}
                        onChange={(e) =>
                          handleStatusChange(entry.id, e.target.value)
                        }
                        style={{
                          padding: "5px 8px",
                          borderRadius: "6px",
                          border: `1px solid ${statusColor}`,
                          background: statusBg,
                          color: statusColor,
                          fontSize: "0.78rem",
                          fontWeight: 700,
                          outline: "none",
                          cursor: "pointer",
                          width: "110px",
                        }}
                      >
                        <option value="active">🟡 Active</option>
                        <option value="completed">✅ Completed</option>
                        <option value="failed">❌ Failed</option>
                      </select>
                    </td>

                    {/* Remove */}
                    <td style={{ padding: "10px 12px", textAlign: "center" }}>
                      <button
                        onClick={() => handleDelete(entry.id)}
                        title="Remove quest"
                        style={{
                          padding: "3px 8px",
                          borderRadius: "4px",
                          border: "1px solid var(--border)",
                          background: "transparent",
                          color: "var(--text-secondary)",
                          cursor: "pointer",
                          fontSize: "0.75rem",
                          fontWeight: 700,
                          transition: "all 0.15s",
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.color = "var(--health)";
                          e.currentTarget.style.borderColor = "var(--health)";
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.color = "var(--text-secondary)";
                          e.currentTarget.style.borderColor = "var(--border)";
                        }}
                      >
                        ✕
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>

        {entries.length > 0 && (
          <div
            style={{
              padding: "10px 16px",
              borderTop: "1px solid var(--border-light)",
              fontSize: "0.75rem",
              color: "var(--text-secondary)",
              fontStyle: "italic",
              display: "flex",
              gap: "16px",
            }}
          >
            <span>
              {entries.length} quest{entries.length !== 1 ? "s" : ""} logged
            </span>
            <span style={{ color: "#2e7d32" }}>
              {entries.filter((e) => e.status === "completed").length} completed
            </span>
            <span style={{ color: "var(--health)" }}>
              {entries.filter((e) => e.status === "failed").length} failed
            </span>
          </div>
        )}
      </div>

      {/* Quest Completion/Failure Modal */}
      {completionModal && (
        <QuestCompletionModal
          questName={completionModal.questName}
          status={completionModal.status}
          rewards={completionModal.rewards}
          onClose={handleCloseModal}
        />
      )}
    </div>
  );
};
