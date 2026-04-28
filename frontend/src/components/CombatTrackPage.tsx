/**
 * CombatTrackPage Component
 *
 * Purpose: Tracks and manages combat encounters for an adventurer.
 * Allows logging encounters by d100 roll, viewing monster stats,
 * applying rewards, and maintaining a full combat history log.
 *
 * Key Features:
 * - Add encounters by entering d100 roll values
 * - Track monster stats (ATK, DEF, DMG, HP, abilities, kill tables)
 * - Automatic milestone rewards at specific encounter positions
 * - Skill selection reward at 6th encounter position
 * - Apply rewards directly to adventurer stats
 * - Full CRUD operations for combat entries
 * - Persistent storage via backend API
 */
import React, { useState, useEffect, useCallback } from "react";
import { get, post, del, patch } from "../api/client";

/** Map of encounter positions to automatic rewards */
const REWARD_MAP: Record<number, string> = {
  1: "+100 gp",
  11: "+1 STR",
  16: "+1 DEX",
  21: "+1 INT",
  26: "+1 HP",
  28: "+1 Reputation",
  30: "+1 Fate",
  32: "+1 Life",
};

/** Position where skill reward is awarded (6th encounter) */
const SKILL_POSITION = 6;
/** Available skills that can be selected for the milestone reward */
const SKILL_OPTIONS = [
  "Agility",
  "Aware",
  "Bravery",
  "Dodge",
  "Escape",
  "Locks",
  "Lucky",
  "Magic",
  "Strong",
  "Traps",
];

/**
 * CombatEntry Interface
 * Represents a single logged combat encounter
 */
interface CombatEntry {
  id: number;
  encounter_id: number;
  encounter_name: string;
  attack_value: string;
  defense_value: number;
  damage_value: number;
  health_points: string;
  kill_table: string;
  abilities: string;
  reward: string;
  reward_applied: boolean;
  created_at: string;
}

/**
 * CombatTrackPage Props
 * @property adventurerId - Unique identifier for the adventurer
 * @property onAdventurerUpdate - Callback when adventurer stats change
 */
interface CombatTrackPageProps {
  adventurerId: string;
  onAdventurerUpdate?: () => Promise<void>;
}

/**
 * CombatTrackPage Main Component
 *
 * Main component implementation for combat encounter tracking.
 * Handles state management, API operations, and UI rendering.
 */
export const CombatTrackPage: React.FC<CombatTrackPageProps> = ({
  adventurerId,
  onAdventurerUpdate,
}) => {
  const [entries, setEntries] = useState<CombatEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [rollInput, setRollInput] = useState("");
  const [isAdding, setIsAdding] = useState(false);
  const [notification, setNotification] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  /**
   * Displays temporary notification messages
   * @param type - Notification style (success/error)
   * @param message - Text content to display
   */
  const showNotif = (type: "success" | "error", message: string) => {
    setNotification({ type, message });
    setTimeout(() => setNotification(null), 4000);
  };

  /**
   * Loads all combat track entries from the API
   * Called on component mount and after modifications
   */
  const loadEntries = useCallback(async () => {
    try {
      const data = await get<CombatEntry[]>(
        `/adventurers/${adventurerId}/combat-track`,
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

  /**
   * Saves a selected reward for a specific encounter entry
   * @param entryId - ID of the combat entry
   * @param reward - Reward string to save
   */
  const saveReward = useCallback(
    async (entryId: number, reward: string) => {
      try {
        await patch(
          `/adventurers/${adventurerId}/combat-track/${entryId}/reward`,
          { reward },
        );
        setEntries((prev) =>
          prev.map((e) => (e.id === entryId ? { ...e, reward } : e)),
        );
      } catch {
        showNotif("error", "Failed to save reward.");
      }
    },
    [adventurerId],
  );

  /**
   * Adds a new combat encounter using a d100 roll value
   * Validates input, fetches encounter data, and automatically
   * applies milestone rewards when appropriate
   */
  const handleAdd = async () => {
    const roll = parseInt(rollInput, 10);
    if (isNaN(roll) || roll < 1 || roll > 100) {
      showNotif("error", "Enter a valid d100 roll (1–100).");
      return;
    }
    // Capture count before the state update
    const newPosition = entries.length + 1;
    setIsAdding(true);
    try {
      const entry = await post<CombatEntry>(
        `/adventurers/${adventurerId}/combat-track`,
        { d100_roll: roll },
      );
      setEntries((prev) => [...prev, entry]);
      setRollInput("");
      showNotif("success", `Added encounter: ${entry.encounter_name}`);

      if (REWARD_MAP[newPosition]) {
        await saveReward(entry.id, REWARD_MAP[newPosition]);
      }
    } catch (err: unknown) {
      const apiErr = err as { detail?: string; message?: string };
      showNotif(
        "error",
        apiErr.detail ?? apiErr.message ?? "No encounter found for that roll.",
      );
    } finally {
      setIsAdding(false);
    }
  };

  /**
   * Deletes a single combat entry from the track
   * @param entryId - ID of the entry to remove
   */
  const handleDelete = async (entryId: number) => {
    try {
      await del(`/adventurers/${adventurerId}/combat-track/${entryId}`);
      setEntries((prev) => prev.filter((e) => e.id !== entryId));
    } catch {
      showNotif("error", "Failed to remove entry.");
    }
  };

  /**
   * Applies a selected reward permanently to the adventurer
   * Updates backend and refreshes adventurer state
   * @param entryId - ID of the combat entry with reward to apply
   */
  const handleApplyReward = async (entryId: number) => {
    try {
      const updated = await post<CombatEntry>(
        `/adventurers/${adventurerId}/combat-track/${entryId}/apply-reward`,
      );
      setEntries((prev) => prev.map((e) => (e.id === entryId ? updated : e)));
      showNotif("success", `Reward applied: ${updated.reward}`);
      await onAdventurerUpdate?.();
    } catch (err: unknown) {
      const apiErr = err as { detail?: string; message?: string };
      showNotif(
        "error",
        apiErr.detail ?? apiErr.message ?? "Failed to apply reward.",
      );
    }
  };

  /**
   * Clears ALL combat entries for the current adventurer
   * Requires confirmation before execution
   */
  const handleClearAll = async () => {
    try {
      await del(`/adventurers/${adventurerId}/combat-track`);
      setEntries([]);
      setConfirmClear(false);
      showNotif("success", "Combat track cleared.");
    } catch {
      showNotif("error", "Failed to clear combat track.");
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
          ⚔️ Combat Track
        </h2>
        <p
          style={{
            margin: 0,
            fontSize: "0.85rem",
            color: "var(--text-secondary)",
          }}
        >
          Log encounters by d100 roll.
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

      {/* Add encounter form */}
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
              isAdding || !rollInput ? "var(--border)" : "var(--health)",
            color: "white",
            fontWeight: 700,
            fontSize: "0.85rem",
            cursor: isAdding || !rollInput ? "not-allowed" : "pointer",
            transition: "background 0.15s",
          }}
        >
          {isAdding ? "Adding..." : "⚔️ Add Encounter"}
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
                Clear all entries?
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
              🗑 Clear Table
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
                { label: "Encounter Name", width: "auto" },
                { label: "AV", width: "60px" },
                { label: "DEF", width: "55px" },
                { label: "DMG", width: "55px" },
                { label: "HP", width: "70px" },
                { label: "Kill Table", width: "120px" },
                { label: "Abilities", width: "auto" },
                { label: "Reward", width: "200px" },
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
                  colSpan={10}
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
                  colSpan={10}
                  style={{
                    padding: "40px",
                    textAlign: "center",
                    color: "var(--text-secondary)",
                  }}
                >
                  <div style={{ fontSize: "2rem", marginBottom: "8px" }}>
                    ⚔️
                  </div>
                  <div style={{ fontWeight: 600, marginBottom: "4px" }}>
                    No encounters logged yet
                  </div>
                  <div style={{ fontSize: "0.8rem", fontStyle: "italic" }}>
                    Enter a d100 roll above to add an encounter to this combat.
                  </div>
                </td>
              </tr>
            ) : (
              entries.map((entry, idx) => {
                const position = idx + 1;
                return (
                  <tr
                    key={entry.id}
                    style={{
                      borderTop: "1px solid var(--border-light)",
                      background:
                        idx % 2 === 0 ? "transparent" : "var(--surface-raised)",
                      transition: "background 0.1s",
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
                        padding: "10px 12px",
                        color: "var(--text-secondary)",
                        fontFamily: "var(--mono)",
                        fontWeight: 700,
                        fontSize: "0.72rem",
                      }}
                    >
                      {position}
                    </td>

                    {/* Encounter name */}
                    <td
                      style={{
                        padding: "10px 12px",
                        fontWeight: 700,
                        color: "var(--text-h)",
                      }}
                    >
                      {entry.encounter_name}
                    </td>

                    {/* AV */}
                    <td
                      style={{
                        padding: "10px 12px",
                        fontFamily: "var(--mono)",
                        fontWeight: 700,
                        color: "var(--str-color)",
                      }}
                    >
                      {entry.attack_value}
                    </td>

                    {/* DEF */}
                    <td
                      style={{
                        padding: "10px 12px",
                        fontFamily: "var(--mono)",
                        fontWeight: 700,
                        color: "var(--dex-color)",
                      }}
                    >
                      {entry.defense_value}
                    </td>

                    {/* DMG */}
                    <td
                      style={{
                        padding: "10px 12px",
                        fontFamily: "var(--mono)",
                        fontWeight: 700,
                        color: "var(--str-color)",
                      }}
                    >
                      {entry.damage_value}
                    </td>

                    {/* HP */}
                    <td
                      style={{
                        padding: "10px 12px",
                        fontFamily: "var(--mono)",
                        fontWeight: 700,
                        color: "var(--health)",
                      }}
                    >
                      {entry.health_points}
                    </td>

                    {/* Kill table */}
                    <td
                      style={{
                        padding: "10px 12px",
                        fontFamily: "var(--mono)",
                        fontSize: "0.78rem",
                        color: "var(--int-color)",
                      }}
                    >
                      {entry.kill_table || "—"}
                    </td>

                    {/* Abilities */}
                    <td
                      style={{
                        padding: "10px 12px",
                        color: "var(--text-secondary)",
                        fontSize: "0.8rem",
                        maxWidth: "240px",
                      }}
                    >
                      {entry.abilities && entry.abilities !== "None" ? (
                        entry.abilities
                      ) : (
                        <span style={{ fontStyle: "italic" }}>—</span>
                      )}
                    </td>

                    {/* Reward */}
                    <td style={{ padding: "6px 12px" }}>
                      {position === SKILL_POSITION ? (
                        <div
                          style={{
                            display: "flex",
                            flexDirection: "column",
                            gap: "4px",
                          }}
                        >
                          <span
                            style={{
                              fontSize: "0.72rem",
                              color: "var(--text-secondary)",
                              fontWeight: 600,
                            }}
                          >
                            +5 Skill — apply to:
                          </span>
                          {entry.reward_applied ? (
                            <span
                              style={{
                                fontWeight: 700,
                                color: "var(--gold)",
                                fontSize: "0.82rem",
                              }}
                            >
                              {entry.reward}{" "}
                              <span style={{ color: "#2e7d32" }}>✓</span>
                            </span>
                          ) : (
                            <div
                              style={{
                                display: "flex",
                                gap: "6px",
                                alignItems: "center",
                              }}
                            >
                              <select
                                value={entry.reward.replace("+5 ", "") || ""}
                                onChange={async (e) => {
                                  const skill = e.target.value;
                                  if (!skill) return;
                                  await saveReward(entry.id, `+5 ${skill}`);
                                }}
                                style={{
                                  flex: 1,
                                  padding: "5px 8px",
                                  borderRadius: "5px",
                                  border: "1px solid var(--border)",
                                  background: "var(--surface-raised)",
                                  color: "var(--gold)",
                                  fontSize: "0.8rem",
                                  fontWeight: 600,
                                  outline: "none",
                                  cursor: "pointer",
                                }}
                                onFocus={(e) => {
                                  e.currentTarget.style.borderColor =
                                    "var(--gold)";
                                }}
                                onBlur={(e) => {
                                  e.currentTarget.style.borderColor =
                                    "var(--border)";
                                }}
                              >
                                <option value="">— select skill —</option>
                                {SKILL_OPTIONS.map((s) => (
                                  <option key={s} value={s}>
                                    {s}
                                  </option>
                                ))}
                              </select>
                              {entry.reward && (
                                <button
                                  onClick={() => handleApplyReward(entry.id)}
                                  style={{
                                    padding: "4px 10px",
                                    borderRadius: "5px",
                                    border: "none",
                                    background: "var(--gold)",
                                    color: "#1a1a1a",
                                    fontWeight: 700,
                                    fontSize: "0.72rem",
                                    cursor: "pointer",
                                    whiteSpace: "nowrap",
                                  }}
                                >
                                  Apply
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      ) : entry.reward ? (
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "8px",
                          }}
                        >
                          <span
                            style={{
                              fontWeight: 700,
                              color: "var(--gold)",
                              fontSize: "0.82rem",
                            }}
                          >
                            {entry.reward}
                            {entry.reward_applied && (
                              <span
                                style={{ marginLeft: "6px", color: "#2e7d32" }}
                              >
                                ✓
                              </span>
                            )}
                          </span>
                          {!entry.reward_applied && (
                            <button
                              onClick={() => handleApplyReward(entry.id)}
                              style={{
                                padding: "4px 10px",
                                borderRadius: "5px",
                                border: "none",
                                background: "var(--gold)",
                                color: "#1a1a1a",
                                fontWeight: 700,
                                fontSize: "0.72rem",
                                cursor: "pointer",
                                whiteSpace: "nowrap",
                              }}
                            >
                              Apply Reward
                            </button>
                          )}
                        </div>
                      ) : (
                        <span
                          style={{
                            fontStyle: "italic",
                            color: "var(--text-secondary)",
                            fontSize: "0.8rem",
                          }}
                        >
                          No reward
                        </span>
                      )}
                    </td>

                    {/* Remove */}
                    <td style={{ padding: "10px 12px", textAlign: "center" }}>
                      <button
                        onClick={() => handleDelete(entry.id)}
                        title="Remove entry"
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
            }}
          >
            {entries.length} encounter{entries.length !== 1 ? "s" : ""} logged
          </div>
        )}
      </div>
    </div>
  );
};
