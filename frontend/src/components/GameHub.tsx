import React, { useState, useEffect, useCallback } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CharacterDisplay } from "./CharacterDisplay";
import { GamePlayPage } from "./GamePlayPage";
import { get } from "../api/client";

interface Adventurer {
  id: string;
  first_name: string;
  last_name?: string;
  descriptor?: string;
  race: string;
  characteristics: {
    strength: number;
    dexterity: number;
    intelligence: number;
    primary_characteristic: "strength" | "dexterity" | "intelligence";
    health_points: number;
    health_points_adjusted: number;
    strength_experience_tracks: number;
    dexterity_experience_tracks: number;
    intelligence_experience_tracks: number;
    mighty_blow_enabled: boolean;
    perfect_aim_enabled: boolean;
    spell_caster_enabled: boolean;
  };
  hero_path: string;
  reputation: number;
  fate: number;
  life: number;
  lawless_points: number;
  guild: boolean;
  dual_wield: boolean;
  gold: number;
  strength: number;
  dexterity: number;
  intelligence: number;
  oil_count: number;
  food_count: number;
  picks_count: number;
  keys_count: number;
  levers_count: number;
  poison_count: number;
  disease_count: number;
  skills: any[];
  armor: any[];
  belt_items: any[];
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

  // Fetch fresh adventurer data when switching to the adventurer tab
  const { data: refreshedAdventurer } = useQuery({
    queryKey: ["adventurer", currentAdventurer.id, activeTab],
    queryFn: () => get<Adventurer>(`/adventurers/${currentAdventurer.id}`),
    enabled: activeTab === "adventurer",
    staleTime: 0, // Always refetch when enabled
  });

  // Update adventurer data when fresh data is fetched
  useEffect(() => {
    if (refreshedAdventurer && activeTab === "adventurer") {
      setCurrentAdventurer(refreshedAdventurer);
    }
  }, [refreshedAdventurer, activeTab]);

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
            adventurer={currentAdventurer}
            onAdventurerUpdate={refreshAdventurer}
          />
        )}

        {activeTab === "adventurer" && (
          <CharacterDisplay
            adventurer={currentAdventurer}
            onRefresh={async () => {
              await queryClient.invalidateQueries({
                queryKey: ["adventurer", currentAdventurer.id],
              });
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
