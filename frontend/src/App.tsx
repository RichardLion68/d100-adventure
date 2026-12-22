import {
  QueryClient,
  QueryClientProvider,
  useQuery,
} from "@tanstack/react-query";
import { useState, useCallback, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import CharacterCreator from "./components/CharacterCreator";
import AdventurersTable from "./components/AdventurersTable";
import { GameHub } from "./components/GameHub";
import type { Adventurer } from "./components/CharacterDisplay";
import { get, del } from "./api/client";
import { SettingsModal } from "./components/SettingsModal";
import { requestPersistentStorage, loadSave } from "./local/saveFile";
import "./App.css";

const queryClient = new QueryClient();
requestPersistentStorage();

type Screen = "landing" | "characterCreator" | "characterDisplay";

// Load Game Modal Component (moved outside App to prevent recreation on render)
const DeleteConfirmModal = ({
  adventurer,
  onConfirm,
  onCancel,
  isDeleting,
}: {
  adventurer: Adventurer;
  onConfirm: () => void;
  onCancel: () => void;
  isDeleting: boolean;
}) => (
  <div className="modal-overlay" onClick={onCancel}>
    <div className="modal-content" onClick={(e) => e.stopPropagation()}>
      <div className="modal-header">
        <h2>Delete Adventurer</h2>
        <button
          className="modal-close"
          onClick={onCancel}
          disabled={isDeleting}
        >
          ×
        </button>
      </div>
      <div className="modal-body">
        <p style={{ marginBottom: "1rem", color: "var(--text)" }}>
          Are you sure you want to delete{" "}
          <strong>
            {adventurer.first_name} {adventurer.last_name || ""}
          </strong>
          ? This action cannot be undone.
        </p>
        <div className="delete-confirm-actions">
          <button
            className="game-button"
            onClick={onCancel}
            disabled={isDeleting}
          >
            Cancel
          </button>
          <button
            className="game-button delete-confirm"
            onClick={onConfirm}
            disabled={isDeleting}
          >
            {isDeleting ? "Deleting..." : "Delete"}
          </button>
        </div>
      </div>
    </div>
  </div>
);

const LoadGameModal = ({
  onSelect,
  onClose,
}: {
  onSelect: (adventurer: Adventurer) => void;
  onClose: () => void;
}) => {
  const queryClient = useQueryClient();
  const {
    data: adventurers,
    isLoading,
    error,
  } = useQuery({
    queryKey: ["adventurers"],
    queryFn: () => get<Adventurer[]>("/adventurers"),
  });

  const fileRef = useRef<HTMLInputElement>(null);
  const [fileMessage, setFileMessage] = useState<{
    text: string;
    error?: boolean;
  } | null>(null);

  const handleSaveFile = async (file: File | undefined) => {
    if (!file) return;
    if (
      adventurers &&
      adventurers.length > 0 &&
      !window.confirm(
        "Loading a save file replaces ALL adventurers currently stored in this browser. Continue?",
      )
    ) {
      return;
    }
    try {
      const { adventurers: count } = loadSave(await file.text());
      setFileMessage({ text: `Loaded ${count} adventurer(s). Reloading…` });
      setTimeout(() => window.location.reload(), 600);
    } catch (e) {
      setFileMessage({
        text: e instanceof Error ? e.message : "Failed to load save file.",
        error: true,
      });
    }
  };

  const [deleteTarget, setDeleteTarget] = useState<Adventurer | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleDeleteConfirm = useCallback(async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await del(`/adventurers/${deleteTarget.id}`);
      await queryClient.invalidateQueries({ queryKey: ["adventurers"] });
      setDeleteTarget(null);
    } catch (err) {
      console.error("Failed to delete adventurer:", err);
    } finally {
      setIsDeleting(false);
    }
  }, [deleteTarget, queryClient]);

  return (
    <>
      <div className="modal-overlay" onClick={onClose}>
        <div className="modal-content" onClick={(e) => e.stopPropagation()}>
          <div className="modal-header">
            <h2>Select Adventurer</h2>
            <button className="modal-close" onClick={onClose}>
              ×
            </button>
          </div>

          {isLoading && (
            <div className="modal-body">Loading adventurers...</div>
          )}

          {error && (
            <div className="modal-body error">Failed to load adventurers</div>
          )}

          {!adventurers || adventurers.length === 0 ? (
            <div className="modal-body">No adventurers created yet</div>
          ) : (
            <div className="modal-body">
              <ul className="adventurer-list">
                {adventurers.map((adventurer) => (
                  <li key={adventurer.id} className="adventurer-item">
                    <div
                      className="adventurer-item-main"
                      onClick={() => onSelect(adventurer)}
                    >
                      <div className="adventurer-name">
                        {adventurer.first_name} {adventurer.last_name || ""}
                      </div>
                      <div className="adventurer-details">
                        {adventurer.race} • {adventurer.hero_path} •{" "}
                        {adventurer.gold} Gold
                      </div>
                    </div>
                    <button
                      className="adventurer-delete-btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        setDeleteTarget(adventurer);
                      }}
                      title="Delete adventurer"
                    >
                      🗑
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="modal-body">
            <button
              className="game-button"
              onClick={() => fileRef.current?.click()}
            >
              📂 Load from file
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              style={{ display: "none" }}
              onChange={(e) => {
                void handleSaveFile(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            {fileMessage && (
              <p
                role="status"
                style={{ color: fileMessage.error ? "#e66" : "var(--text)" }}
              >
                {fileMessage.text}
              </p>
            )}
          </div>
        </div>
      </div>

      {deleteTarget && (
        <DeleteConfirmModal
          adventurer={deleteTarget}
          onConfirm={handleDeleteConfirm}
          onCancel={() => setDeleteTarget(null)}
          isDeleting={isDeleting}
        />
      )}
    </>
  );
};

function App() {
  const [currentScreen, setCurrentScreen] = useState<Screen>("landing");
  const [selectedAdventurer, setSelectedAdventurer] =
    useState<Adventurer | null>(null);
  const [showLoadModal, setShowLoadModal] = useState(false);
  const [showSettings, setShowSettings] = useState(false);

  const handleCharacterCreated = (adventurer: Adventurer) => {
    setSelectedAdventurer(adventurer);
    setCurrentScreen("characterDisplay");
  };

  const handleAdventurerSelected = async (adventurer: Adventurer) => {
    // Fetch full individual adventurer record from database
    try {
      const fullAdventurer = await get<Adventurer>(
        `/adventurers/${adventurer.id}`,
      );
      setSelectedAdventurer(fullAdventurer);
      setShowLoadModal(false);
      setCurrentScreen("characterDisplay");
    } catch (error) {
      console.error("Failed to load adventurer:", error);
    }
  };

  if (currentScreen === "characterCreator") {
    return (
      <QueryClientProvider client={queryClient}>
        <CharacterCreator onCharacterCreated={handleCharacterCreated} />
        <AdventurersTable />
      </QueryClientProvider>
    );
  }

  if (currentScreen === "characterDisplay" && selectedAdventurer) {
    return (
      <QueryClientProvider client={queryClient}>
        <GameHub adventurer={selectedAdventurer} />
      </QueryClientProvider>
    );
  }

  return (
    <QueryClientProvider client={queryClient}>
      <div className="landing-container">
        <h1 className="game-title">D100 Adventure</h1>
        <div className="button-group">
          <button
            className="game-button primary"
            onClick={() => setCurrentScreen("characterCreator")}
          >
            New Game
          </button>
          <button
            className="game-button"
            onClick={() => setShowLoadModal(true)}
          >
            Load Game
          </button>
          <button className="game-button" onClick={() => setShowSettings(true)}>
            Settings
          </button>
        </div>
      </div>

      {showSettings && <SettingsModal onClose={() => setShowSettings(false)} />}

      {showLoadModal && (
        <LoadGameModal
          onSelect={handleAdventurerSelected}
          onClose={() => setShowLoadModal(false)}
        />
      )}
    </QueryClientProvider>
  );
}

export default App;
