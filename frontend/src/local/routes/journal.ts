/** Character Journal routes (prefix /adventurers). */
import { HttpError } from "../http";
import { router } from "../router";
import { table, now, type Row } from "../store";
import { addEntry, dateLabel, ensureOpening, randomTown, record } from "../journal";

const r = router("/adventurers");

const findAdv = (id: unknown): Row => {
  const a = table("adventurers").get(id as string);
  if (!a) throw new HttpError(404, "Adventurer not found");
  return a;
};
const obj = (b: unknown): Row => (b && typeof b === "object" ? (b as Row) : {});
const entriesFor = (id: string) =>
  table("journal_entries")
    .filter((e) => e.adventurer_id === id)
    .sort((a, b) => a.id - b.id);

const view = (e: Row) => ({ ...e, date: dateLabel(e.day) });

r.get("{adventurer_id}/journal", ({ params }) => {
  const adv = findAdv(params.adventurer_id);
  return {
    pronoun: adv.journal_pronoun ?? "he",
    town: adv.journal_town ?? null,
    started: adv.journal_started === true,
    entries: entriesFor(adv.id).map(view),
  };
});

/** Idempotent: writes the opening paragraph the first time the journal is used. */
r.post("{adventurer_id}/journal/open", ({ params }) => {
  const adv = findAdv(params.adventurer_id);
  ensureOpening(adv);
  return { started: true };
});

r.post("{adventurer_id}/journal/entries", ({ params, body }) => {
  const adv = findAdv(params.adventurer_id);
  const text = obj(body).text;
  if (typeof text !== "string" || !text.trim()) throw new HttpError(422, "text is required");
  const e = addEntry(adv, "user", text.trim());
  e.edited = true;
  return view(e);
});

r.put("{adventurer_id}/journal/{entry_id:int}", ({ params, body }) => {
  const e = table("journal_entries").get(params.entry_id as number);
  if (!e || e.adventurer_id !== params.adventurer_id) throw new HttpError(404, "Entry not found");
  const text = obj(body).text;
  if (typeof text !== "string") throw new HttpError(422, "text is required");
  e.text = text;
  e.edited = true;
  e.updated_at = now();
  return view(e);
});

r.delete("{adventurer_id}/journal/{entry_id:int}", ({ params }) => {
  const e = table("journal_entries").get(params.entry_id as number);
  if (!e || e.adventurer_id !== params.adventurer_id) throw new HttpError(404, "Entry not found");
  table("journal_entries").delete(e.id);
  return { message: "Entry deleted" };
});

r.put("{adventurer_id}/journal-settings", ({ params, body }) => {
  const adv = findAdv(params.adventurer_id);
  const b = obj(body);
  if (b.pronoun !== undefined) {
    if (!["he", "she", "they"].includes(b.pronoun)) throw new HttpError(422, "pronoun must be he, she or they");
    adv.journal_pronoun = b.pronoun;
  }
  if (typeof b.town === "string" && b.town.trim()) adv.journal_town = b.town.trim();
  if (b.reroll_town === true) adv.journal_town = randomTown();
  return { pronoun: adv.journal_pronoun ?? "he", town: adv.journal_town ?? null };
});

/** The app reports something that happened; the journal decides how to word it. */
r.post("{adventurer_id}/journal/event", ({ params, body }) => {
  const adv = findAdv(params.adventurer_id);
  const b = obj(body);
  if (typeof b.type !== "string") throw new HttpError(422, "type is required");
  record(adv, b.type, obj(b.data));
  return { ok: true };
});
