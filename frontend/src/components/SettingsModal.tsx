import { useRef, useState } from "react";
import { downloadSave, eraseAll, lastSavedAt, loadSave } from "@/local/saveFile";

export function SettingsModal({ onClose, inGame = false }: { onClose: () => void; inGame?: boolean }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [savedAt, setSavedAt] = useState<string | null>(() => lastSavedAt());
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null);

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    if (!window.confirm("Loading a save file replaces ALL current adventurers and progress. Continue?")) {
      return;
    }
    try {
      const { adventurers } = loadSave(await file.text());
      setMessage({ text: `Loaded ${adventurers} adventurer(s). Reloading…` });
      setTimeout(() => window.location.reload(), 600);
    } catch (e) {
      setMessage({ text: e instanceof Error ? e.message : "Failed to load save file.", error: true });
    }
  };

  const onErase = () => {
    if (!window.confirm("Erase ALL adventurers and progress? Save a backup first — this cannot be undone.")) return;
    eraseAll();
    window.location.reload();
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Settings</h2>
          <button className="modal-close" onClick={onClose}>×</button>
        </div>
        <div className="modal-body" style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
          <p style={{ color: "var(--text)" }}>
            Your game is stored in this browser only. Save it to a file to back it up or move it to another browser.
            {inGame && " Save before you close the browser or clear its data — your progress is not kept anywhere else."}
          </p>
          <button
            className="game-button primary"
            onClick={() => {
              downloadSave();
              setSavedAt(lastSavedAt());
              setMessage({ text: "Save file downloaded." });
            }}
          >
            Save progress to file
          </button>
          <p style={{ color: "var(--text)", fontSize: "0.85rem", margin: 0 }}>
            {savedAt ? `Last saved to a file: ${new Date(savedAt).toLocaleString()}` : "Not saved to a file yet."}
          </p>
          <button className="game-button" onClick={() => fileRef.current?.click()}>
            Load from file
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            style={{ display: "none" }}
            onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = ""; }}
          />
          {!inGame && <button className="game-button" onClick={onErase}>Erase all data</button>}
          {message && (
            <p role="status" style={{ color: message.error ? "#e66" : "var(--text)" }}>{message.text}</p>
          )}
        </div>
      </div>
    </div>
  );
}
