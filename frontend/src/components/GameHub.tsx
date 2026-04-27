import React, { useState, useCallback } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CharacterDisplay } from "./CharacterDisplay";
import { GamePlayPage } from "./GamePlayPage";
import { get } from "../api/client";
import type { Adventurer } from "./CharacterDisplay";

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

  // Fetch fresh adventurer data when switching to the adventurer tab
  const { data: refreshedAdventurer } = useQuery({
    queryKey: ["adventurer", currentAdventurer.id, activeTab],
    queryFn: () => get<Adventurer>(`/adventurers/${currentAdventurer.id}`),
    enabled: activeTab === "adventurer",
    staleTime: 0,
  });

  // On the adventurer tab, prefer fresh query data; otherwise use tracked state
  const displayedAdventurer =
    activeTab === "adventurer" && refreshedAdventurer
      ? refreshedAdventurer
      : currentAdventurer;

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

      <div className="hub-content">
        {activeTab === "gameplay" && (
          <GamePlayPage
            adventurer={displayedAdventurer}
            onAdventurerUpdate={refreshAdventurer}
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
          <div className="tab-placeholder">
            <h2>Combat Track</h2>
            <p>Combat tracking and management coming soon.</p>
            <div className="placeholder-content">
              <div className="placeholder-card">
                <h3>Initiative Tracker</h3>
                <p>Track initiative rolls and combat order</p>
              </div>
              <div className="placeholder-card">
                <h3>Damage Log</h3>
                <p>Record and manage damage taken</p>
              </div>
              <div className="placeholder-card">
                <h3>Combat Actions</h3>
                <p>Log combat decisions and rolls</p>
              </div>
            </div>
          </div>
        )}

        {activeTab === "dungeon" && (
          <div className="tab-placeholder">
            <h2>Dungeon</h2>
            <p>Dungeon exploration and mapping coming soon.</p>
            <div className="placeholder-content">
              <div className="placeholder-card">
                <h3>Map</h3>
                <p>Visual dungeon map and layout</p>
              </div>
              <div className="placeholder-card">
                <h3>Encounters</h3>
                <p>Track discovered encounters and rooms</p>
              </div>
              <div className="placeholder-card">
                <h3>Loot Found</h3>
                <p>Record items and treasure discovered</p>
              </div>
            </div>
          </div>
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
          <div className="tab-placeholder">
            <h2>Quests</h2>
            <p>Quest tracking and management coming soon.</p>
            <div className="placeholder-content">
              <div className="placeholder-card">
                <h3>Active Quests</h3>
                <p>Track current objectives and goals</p>
              </div>
              <div className="placeholder-card">
                <h3>Completed Quests</h3>
                <p>View completed quests and rewards</p>
              </div>
              <div className="placeholder-card">
                <h3>Quest Log</h3>
                <p>Detailed quest history and notes</p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
