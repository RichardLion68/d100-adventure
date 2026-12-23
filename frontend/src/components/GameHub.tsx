import React, { useState, useCallback } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CharacterDisplay } from "./CharacterDisplay";
import { GamePlayPage } from "./GamePlayPage";
import { CombatTrackPage } from "./CombatTrackPage";
import { DungeonMapPage } from "./dungeon/DungeonMapPage";
import { JournalPage } from "./JournalPage";
import { journalEvent } from "./journalEvent";
import { TownPage } from "./TownPage";
import { QuestTrackPage } from "./QuestTrackPage";
import { get } from "../api/client";
import { SettingsModal } from "./SettingsModal";
import type { Adventurer } from "./CharacterDisplay";
import "./dungeon/DungeonMap.css";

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
  encounter_marker?: string;
  objective_number?: number;
  objective_type?: string;
  roll_number?: number;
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

function buildObjectiveLabel(d: QuestDetail): string {
  const types = d.item_type ?? d.area_type ?? [];
  const formatted = types
    .map((t) => t.charAt(0).toUpperCase() + t.slice(1).replace(/_/g, " "))
    .join(", ");
  switch (d.quest_type) {
    case "loot":
      return `Loot ${formatted || "items"}`;
    case "collect":
      return `Collect ${formatted || "items"}`;
    case "explore":
      return `Explore ${formatted || "areas"}`;
    case "encounter":
      return `Encounter ${d.encounter_marker ?? formatted ?? "enemies"}`;
    default:
      return d.quest_type.charAt(0).toUpperCase() + d.quest_type.slice(1);
  }
}

interface QuestIndicatorProps {
  questLog: QuestLogEntry[] | undefined;
}

const QuestIndicator: React.FC<QuestIndicatorProps> = ({ questLog }) => {
  const [hovered, setHovered] = useState(false);

  const activeQuests = questLog?.filter((q) => q.status === "active") ?? [];
  const completedQuests =
    questLog?.filter((q) => q.status === "completed") ?? [];

  // Determine indicator state
  const indicatorState =
    activeQuests.length > 0
      ? "active"
      : completedQuests.length > 0
        ? "completed"
        : "none";

  // Quests to show in tooltip: active ones first, fallback to most recent completed
  const tooltipQuests =
    activeQuests.length > 0 ? activeQuests : completedQuests.slice(-1);

  const dotColor =
    indicatorState === "active"
      ? "var(--quest-active)"
      : indicatorState === "completed"
        ? "var(--quest-complete)"
        : "var(--quest-none)";

  const label =
    indicatorState === "active"
      ? "Quest Active"
      : indicatorState === "completed"
        ? "Quest Complete"
        : "No Quest";

  return (
    <div
      className="quest-indicator-wrapper"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <span className="modifier-badge quest-indicator-badge">
        <span
          className={`quest-dot${indicatorState === "active" ? " quest-dot--active" : ""}`}
          style={{ background: dotColor }}
        />
        {label}
      </span>

      {hovered && tooltipQuests.length > 0 && (
        <div className="quest-tooltip">
          {tooltipQuests.map((q) => (
            <div key={q.id} className="quest-tooltip-entry">
              <div className="quest-tooltip-header">
                <span className="quest-tooltip-name">{q.quest_name}</span>
                <span className="quest-tooltip-status" data-status={q.status}>
                  {q.status.toUpperCase()}
                </span>
              </div>
              <p className="quest-tooltip-desc">{q.quest_description}</p>
              {q.encounter_modifier !== 0 && (
                <div className="quest-tooltip-mod">
                  Encounter Mod:{" "}
                  <strong>
                    {q.encounter_modifier > 0 ? "+" : ""}
                    {q.encounter_modifier}
                  </strong>
                </div>
              )}
              {q.quest_details.length > 0 && (
                <div className="quest-tooltip-objectives">
                  {q.quest_details.map((d, i) => {
                    const current = q.quest_progress?.[i] ?? 0;
                    const needed = d.quantity ?? 1;
                    return (
                      <div key={i} className="quest-tooltip-objective">
                        <span>{buildObjectiveLabel(d)}:</span>
                        <span
                          className={`quest-tooltip-progress${current >= needed ? " complete" : ""}`}
                        >
                          {current}/{needed}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
              {q.quest_details[0] && (
                <div className="quest-tooltip-rewards">
                  {q.quest_details[0].success_gold > 0 && (
                    <span>✓ {q.quest_details[0].success_gold} gp</span>
                  )}
                  {q.quest_details[0].failure_gold && (
                    <span>
                      ✗ {q.quest_details[0].failure_gold.replace(/_/g, " ")}
                    </span>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

interface GameHubProps {
  adventurer: Adventurer;
}

type TabType =
  | "gameplay"
  | "adventurer"
  | "combat"
  | "dungeon"
  | "journal"
  | "calendar"
  | "quests"
  | "town";

export const GameHub: React.FC<GameHubProps> = ({
  adventurer: initialAdventurer,
}) => {
  const [activeTab, setActiveTab] = useState<TabType>("gameplay");
  const [showSettings, setShowSettings] = useState(false);
  const [currentAdventurer, setCurrentAdventurer] =
    useState<Adventurer>(initialAdventurer);
  const queryClient = useQueryClient();

  // Pending combat encounter from the Dungeon tab
  const [pendingCombatFromDungeon, setPendingCombatFromDungeon] = useState<{
    encounter: {
      id: number;
      d100_min: number;
      d100_max: number;
      monster_name: string;
      attack_value: string;
      defense_value: number;
      damage_value: number;
      health_points: string;
      kill_options: Array<{ table: string; modifier: number }>;
      abilities: string;
    };
    roll: number;
  } | null>(null);

  // When pendingCombatFromDungeon is set, switch to gameplay tab
  React.useEffect(() => {
    if (pendingCombatFromDungeon) {
      setActiveTab("gameplay");
    }
  }, [pendingCombatFromDungeon]);

  // Fetch fresh adventurer data when switching to the adventurer tab OR gameplay tab
  const { data: refreshedAdventurer } = useQuery({
    queryKey: ["adventurer", currentAdventurer.id, activeTab],
    queryFn: () => get<Adventurer>(`/adventurers/${currentAdventurer.id}`),
    enabled: activeTab === "adventurer" || activeTab === "gameplay",
    staleTime: 0,
  });

  // Fetch quest log to get the encounter modifier from active quests
  const { data: questLog } = useQuery({
    queryKey: ["adventurer-quest-log", currentAdventurer.id],
    queryFn: () =>
      get<QuestLogEntry[]>(`/adventurers/${currentAdventurer.id}/quest-log`),
    staleTime: 0,
  });

  // Compute encounter modifier from active quests (sum of all active quest modifiers)
  const encounterModifier = questLog
    ? questLog
        .filter((q) => q.status === "active")
        .reduce((sum, q) => sum + q.encounter_modifier, 0)
    : 0;

  // Update tracked state whenever fresh data is available so all tabs get updates
  React.useEffect(() => {
    if (refreshedAdventurer) {
      setCurrentAdventurer(refreshedAdventurer);
    }
  }, [refreshedAdventurer]);

  // Always use the most up to date adventurer data for all tabs
  const displayedAdventurer = currentAdventurer;

  const refreshAdventurer = useCallback(async () => {
    const refreshed = await get<Adventurer>(
      `/adventurers/${currentAdventurer.id}`,
    );
    setCurrentAdventurer(refreshed);
    // Sync the React Query cache so switching tabs doesn't briefly restore stale data
    queryClient.setQueryData(
      ["adventurer", currentAdventurer.id, "adventurer"],
      refreshed,
    );
    queryClient.setQueryData(
      ["adventurer", currentAdventurer.id, "gameplay"],
      refreshed,
    );
  }, [currentAdventurer.id, queryClient]);

  const tabs: { id: TabType; label: string }[] = [
    { id: "gameplay", label: "Game Play" },
    { id: "adventurer", label: "Adventurer" },
    { id: "combat", label: "Combat Track" },
    { id: "dungeon", label: "Dungeon" },
    { id: "calendar", label: "Calendar" },
    { id: "quests", label: "Quests" },
    { id: "journal", label: "Journal" },
    { id: "town", label: "Town" },
  ];

  return (
    <div className="game-hub">
      {showSettings && <SettingsModal inGame onClose={() => setShowSettings(false)} />}
      <div className="hub-header">
        <div className="hub-tabs">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              className={`hub-tab ${activeTab === tab.id ? "active" : ""}`}
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <div className="hub-encounter-modifier">
          <button
            className="hub-tab"
            onClick={() => setShowSettings(true)}
            title="Save your progress to a file"
          >
            ⚙ Settings
          </button>
          <QuestIndicator questLog={questLog} />
          <span className="modifier-badge">
            Encounter Mod:{" "}
            <strong className={encounterModifier !== 0 ? "active-mod" : ""}>
              {encounterModifier > 0 ? "+" : ""}
              {encounterModifier}
            </strong>
          </span>
        </div>
      </div>

      <div className="hub-content">
        {activeTab === "gameplay" && (
          <GamePlayPage
            adventurer={displayedAdventurer}
            onAdventurerUpdate={refreshAdventurer}
            encounterModifier={encounterModifier}
            pendingCombatFromDungeon={pendingCombatFromDungeon}
            onCombatFinished={() => setActiveTab("dungeon")}
            onClearPendingCombatFromDungeon={() => {
              setPendingCombatFromDungeon(null);
            }}
          />
        )}

        {activeTab === "adventurer" && (
          <CharacterDisplay
            adventurer={displayedAdventurer}
            onRefresh={async () => {
              await queryClient.invalidateQueries({
                queryKey: ["adventurer", currentAdventurer.id],
              });
              await refreshAdventurer();
            }}
          />
        )}

        {activeTab === "combat" && (
          <CombatTrackPage
            adventurerId={currentAdventurer.id}
            onAdventurerUpdate={refreshAdventurer}
          />
        )}

        {activeTab === "dungeon" && (
          <DungeonMapPage
            adventurerId={currentAdventurer.id}
            adventurer={currentAdventurer}
            onAdventurerUpdate={refreshAdventurer}
            encounterModifier={encounterModifier}
            onReturnToSurface={() => {
              journalEvent(currentAdventurer.id, "surface");
              setActiveTab("town");
            }}
            onOpenCombatTrack={() => setActiveTab("combat")}
            onStartCombat={(encounter, roll) => {
              setPendingCombatFromDungeon({ encounter, roll });
            }}
          />
        )}

        {activeTab === "calendar" && (
          <div className="tab-placeholder">
            <h2>Calendar</h2>
            <p>Game calendar and timeline coming soon.</p>
            <div className="placeholder-content">
              <div className="placeholder-card">
                <h3>Current Date</h3>
                <p>Track game date and time</p>
              </div>
              <div className="placeholder-card">
                <h3>Events</h3>
                <p>Log important game events and milestones</p>
              </div>
              <div className="placeholder-card">
                <h3>Schedule</h3>
                <p>Plan upcoming adventures</p>
              </div>
            </div>
          </div>
        )}

        {activeTab === "journal" && (
          <JournalPage adventurerId={currentAdventurer.id} />
        )}

        {activeTab === "quests" && (
          <QuestTrackPage adventurerId={currentAdventurer.id} />
        )}

        {activeTab === "town" && (
          <TownPage
            adventurer={displayedAdventurer}
            onAdventurerUpdate={refreshAdventurer}
          />
        )}
      </div>
    </div>
  );
};
