import React, { useState } from "react";
import { put, post } from "../api/client";
import type { Adventurer } from "./CharacterDisplay";
import { ConfirmActionModal } from "./ConfirmActionModal";
import "./TownPage.css";

interface TownPageProps {
  adventurer: Adventurer;
  onAdventurerUpdate: () => Promise<void>;
}

export const TownPage: React.FC<TownPageProps> = ({
  adventurer,
  onAdventurerUpdate,
}) => {
  const [refreshing, setRefreshing] = useState(false);
  const [showRefreshModal, setShowRefreshModal] = useState(false);

  const handleRefresh = async () => {
    if (refreshing) return;
    setRefreshing(true);
    try {
      // Reset keys and levers counts to 0
      await put(`/adventurers/${adventurer.id}`, {
        keys_count: 0,
        levers_count: 0,
      });
      // Reset the time track position to 0
      await post(`/adventurers/${adventurer.id}/time-track/reset`);
      // Refresh adventurer data in parent
      await onAdventurerUpdate();
    } catch (err) {
      console.error("Failed to refresh tracks:", err);
    } finally {
      setRefreshing(false);
    }
  };

  const handleConfirmRefresh = async () => {
    setShowRefreshModal(false);
    await handleRefresh();
  };

  return (
    <div className="town-page">
      <div className="town-header">
        <h2>Town</h2>
        <p className="town-subtitle">
          Welcome back, {adventurer.first_name}. What would you like to do?
        </p>
      </div>

      <div className="town-grid">
        <div className="town-card">
          <div className="town-card-icon">⚔️</div>
          <h3>Blacksmith</h3>
          <p>Purchase, sell, or repair weapons and armor.</p>
          <span className="town-card-badge coming-soon">Coming Soon</span>
        </div>

        <div className="town-card">
          <div className="town-card-icon">🧪</div>
          <h3>Alchemist</h3>
          <p>Buy potions, elixirs, and magical reagents.</p>
          <span className="town-card-badge coming-soon">Coming Soon</span>
        </div>

        <div className="town-card">
          <div className="town-card-icon">📚</div>
          <h3>Training Hall</h3>
          <p>Spend experience to improve skills and abilities.</p>
          <span className="town-card-badge coming-soon">Coming Soon</span>
        </div>

        <div className="town-card">
          <div className="town-card-icon">🏦</div>
          <h3>Bank</h3>
          <p>Deposit gold, take out loans, and manage wealth.</p>
          <span className="town-card-badge coming-soon">Coming Soon</span>
        </div>

        <div className="town-card">
          <div className="town-card-icon">🏥</div>
          <h3>Healer</h3>
          <p>Cure diseases, remove curses, and restore health.</p>
          <span className="town-card-badge coming-soon">Coming Soon</span>
        </div>

        <div className="town-card">
          <div className="town-card-icon">🍺</div>
          <h3>Tavern</h3>
          <p>Rest, gather rumors, and recruit companions.</p>
          <span className="town-card-badge coming-soon">Coming Soon</span>
        </div>

        <div className="town-card">
          <div className="town-card-icon">🔄</div>
          <h3>Refresh Tracks</h3>
          <p>Reset Keys and Levers tracks. Reset Time Track.</p>
          <button
            className="refresh-button"
            onClick={() => setShowRefreshModal(true)}
            disabled={refreshing}
          >
            {refreshing ? "Refreshing..." : "Refresh"}
          </button>
        </div>
      </div>

      {showRefreshModal && (
        <ConfirmActionModal
          title="Refresh Tracks"
          description="This will reset all Keys and Levers acquired from any previous dungeon back to 0, and reset the Time Track to the starting position. Are you sure you want to continue?"
          onConfirm={handleConfirmRefresh}
          onCancel={() => setShowRefreshModal(false)}
          confirmLabel={refreshing ? "Refreshing..." : "Refresh"}
          confirmDisabled={refreshing}
        />
      )}
    </div>
  );
};
