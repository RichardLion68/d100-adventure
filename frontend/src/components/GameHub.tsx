import React, { useState, useCallback } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CharacterDisplay } from "./CharacterDisplay";
import { GamePlayPage } from "./GamePlayPage";
import { CombatTrackPage } from "./CombatTrackPage";
import { DungeonMapPage } from "./dungeon/DungeonMapPage";
import { QuestTrackPage } from "./QuestTrackPage";
import { get } from "../api/client";
import type { Adventurer } from "./CharacterDisplay";
import "./dungeon/DungeonMap.css";

interface QuestLogEntry {
  id: number;
  adventurer_id: string;
  quest_id: number;
  quest_name: string;
  quest_description: string;
  encounter_modifier: number;
  status: "active" | "completed" | "failed";
  created_at: string;
}

interface GameHubProps {
  adventurer: Adventurer;
}

type TabType =
  | "gameplay"
  | "adventurer"
  | "combat"
  | "dungeon"
  | "calendar"
  | "quests";

export const GameHub: React.FC<GameHubProps> = ({
  adventurer: initialAdventurer,
}) => {
  const [activeTab, setActiveTab] = useState<TabType>("gameplay");
  const [currentAdventurer, setCurrentAdventurer] =
    useState<Adventurer>(initialAdventurer);
  const queryClient = useQueryClient();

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
  }, [currentAdventurer.id]);

  const tabs: { id: TabType; label: string }[] = [
    { id: "gameplay", label: "Game Play" },
    { id: "adventurer", label: "Adventurer" },
    { id: "combat", label: "Combat Track" },
    { id: "dungeon", label: "Dungeon" },
    { id: "calendar", label: "Calendar" },
    { id: "quests", label: "Quests" },
  ];

  return (
    <div className="game-hub">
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

        {activeTab === "quests" && (
          <QuestTrackPage adventurerId={currentAdventurer.id} />
        )}
      </div>
    </div>
  );
};
