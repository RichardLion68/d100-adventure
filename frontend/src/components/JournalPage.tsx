import { useCallback, useEffect, useRef, useState } from "react";
import { del, get, post, put } from "@/api/client";

interface Entry {
  id: number;
  day: number;
  afternoon: boolean;
  date: string;
  kind: string;
  text: string;
  edited: boolean;
}

interface JournalData {
  pronoun: "he" | "she";
  town: string | null;
  entries: Entry[];
}

const card: React.CSSProperties = {
  background: "var(--surface)",
  border: "1px solid var(--border)",
  borderRadius: 8,
  padding: 16,
};

export function JournalPage({ adventurerId }: { adventurerId: string }) {
  const [data, setData] = useState<JournalData | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [draft, setDraft] = useState("");
  const [newText, setNewText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    setData(await get<JournalData>(`/adventurers/${adventurerId}/journal`));
  }, [adventurerId]);

  useEffect(() => {
    // The opening paragraph is written the first time the journal is opened.
    post(`/adventurers/${adventurerId}/journal/open`, {})
      .then(load)
      .catch(() => setError("Could not load the journal."));
  }, [adventurerId, load]);

  const run = async (fn: () => Promise<unknown>) => {
    setError(null);
    try {
      await fn();
      await load();
    } catch (e) {
      setError((e as { message?: string }).message ?? "Something went wrong.");
    }
  };

  const saveEdit = (id: number) =>
    run(async () => {
      await put(`/adventurers/${adventurerId}/journal/${id}`, { text: draft });
      setEditingId(null);
    });

  const addEntry = () =>
    run(async () => {
      if (!newText.trim()) return;
      await post(`/adventurers/${adventurerId}/journal/entries`, {
        text: newText,
      });
      setNewText("");
      setTimeout(
        () => endRef.current?.scrollIntoView({ behavior: "smooth" }),
        100,
      );
    });

  const settings = (body: Record<string, unknown>) =>
    run(() => put(`/adventurers/${adventurerId}/journal-settings`, body));

  if (!data) return <div style={card}>{error ?? "Opening the journal…"}</div>;

  // Group consecutive entries under their day heading.
  const groups: { date: string; day: number; entries: Entry[] }[] = [];
  for (const e of data.entries) {
    const last = groups[groups.length - 1];
    if (last && last.day === e.day) last.entries.push(e);
    else groups.push({ date: e.date, day: e.day, entries: [e] });
  }

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 16,
        maxWidth: 820,
      }}
    >
      <div
        style={{
          ...card,
          display: "flex",
          gap: 12,
          alignItems: "center",
          flexWrap: "wrap",
        }}
      >
        <h2 style={{ margin: 0, flex: 1 }}>📖 Character Journal</h2>
        <label style={{ fontSize: 13 }}>
          Home town:{" "}
          <input
            defaultValue={data.town ?? ""}
            key={data.town ?? ""}
            style={{ width: 130 }}
            onBlur={(e) =>
              e.target.value.trim() !== (data.town ?? "") &&
              settings({ town: e.target.value })
            }
          />
        </label>
        <button
          className="game-button"
          style={{ fontSize: 12, padding: "2px 8px" }}
          onClick={() => settings({ reroll_town: true })}
          title="Roll a new home town name"
        >
          🎲
        </button>
        <label style={{ fontSize: 13 }}>
          Pronouns:{" "}
          <select
            value={data.pronoun}
            onChange={(e) => settings({ pronoun: e.target.value })}
          >
            <option value="he">he / his</option>
            <option value="she">she / her</option>
          </select>
        </label>
      </div>

      {error && <div style={{ color: "#e66" }}>{error}</div>}

      {groups.map((g) => (
        <div key={g.day} style={card}>
          <h3 style={{ marginTop: 0, color: "var(--accent, #c9a14a)" }}>
            {g.date.charAt(0).toUpperCase() + g.date.slice(1)}
          </h3>
          {g.entries.map((e) => (
            <div
              key={e.id}
              style={{
                marginBottom: 12,
                paddingBottom: 12,
                borderBottom: "1px dashed var(--border)",
              }}
            >
              {editingId === e.id ? (
                <>
                  <textarea
                    value={draft}
                    onChange={(ev) => setDraft(ev.target.value)}
                    rows={Math.max(3, Math.ceil(draft.length / 90))}
                    style={{ width: "100%", boxSizing: "border-box" }}
                    autoFocus
                  />
                  <div style={{ display: "flex", gap: 8, marginTop: 6 }}>
                    <button
                      className="game-button"
                      onClick={() => saveEdit(e.id)}
                    >
                      Save
                    </button>
                    <button
                      className="game-button"
                      onClick={() => setEditingId(null)}
                    >
                      Cancel
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <p
                    style={{
                      margin: 0,
                      lineHeight: 1.6,
                      whiteSpace: "pre-wrap",
                    }}
                  >
                    {e.text}
                  </p>
                  <div
                    style={{
                      display: "flex",
                      gap: 10,
                      marginTop: 4,
                      fontSize: 12,
                      opacity: 0.7,
                    }}
                  >
                    <span>{e.afternoon ? "afternoon" : "morning"}</span>
                    {e.edited && <span>✎ edited</span>}
                    <button
                      className="game-button"
                      style={{ fontSize: 11, padding: "1px 8px" }}
                      onClick={() => {
                        setEditingId(e.id);
                        setDraft(e.text);
                      }}
                    >
                      Edit
                    </button>
                    <button
                      className="game-button"
                      style={{ fontSize: 11, padding: "1px 8px" }}
                      onClick={() => {
                        if (window.confirm("Delete this journal entry?"))
                          void run(() =>
                            del(`/adventurers/${adventurerId}/journal/${e.id}`),
                          );
                      }}
                    >
                      Delete
                    </button>
                  </div>
                </>
              )}
            </div>
          ))}
        </div>
      ))}

      <div style={card}>
        <h3 style={{ marginTop: 0 }}>Add your own entry</h3>
        <textarea
          value={newText}
          onChange={(e) => setNewText(e.target.value)}
          rows={3}
          placeholder="Write a note about your adventurer's story…"
          style={{ width: "100%", boxSizing: "border-box" }}
        />
        <button
          className="game-button"
          style={{ marginTop: 6 }}
          onClick={addEntry}
          disabled={!newText.trim()}
        >
          Add entry
        </button>
      </div>
      <div ref={endRef} />
    </div>
  );
}
