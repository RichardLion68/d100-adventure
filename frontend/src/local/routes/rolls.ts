/** Port of backend/api/routes/rolls.py + schemas/roll.py (prefix /rolls). */
import { HttpError } from "../http";
import { router } from "../router";
import { now, table, type Row } from "../store";

const randint = (a: number, b: number) => Math.floor(Math.random() * (b - a + 1)) + a;
const isInt = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v);

const r = router("/rolls");

r.post("", ({ body }) => {
  // RollRequest: body is required by FastAPI; label defaults, target optional (1..100)
  if (typeof body !== "object" || body === null || Array.isArray(body)) throw new HttpError(422, "Field required");
  const label = body.label === undefined ? "Generic Roll" : body.label;
  if (typeof label !== "string") throw new HttpError(422, "label must be a string");
  const target = body.target ?? null;
  if (target !== null && (!isInt(target) || target < 1 || target > 100))
    throw new HttpError(422, "target must be an integer between 1 and 100");

  const result = randint(1, 100);
  const success = target !== null ? result <= target : null;
  const roll = table("rolls").insert({ label, roll: result, target, success, created_at: now() });
  return { label: roll.label, roll: roll.roll, target: roll.target, success: roll.success };
});

r.get("", ({ query }) => {
  const raw = query.get("limit");
  let limit = 20;
  if (raw !== null) {
    if (!/^[+-]?\d+$/.test(raw.trim())) throw new HttpError(422, "limit must be a valid integer");
    limit = parseInt(raw, 10);
  }
  const sorted = [...table("rolls").all()].sort((a, b) => b.id - a.id);
  // SQLite treats a negative LIMIT as "no limit"
  const rows = limit < 0 ? sorted : sorted.slice(0, limit);
  return rows.map((x: Row) => ({ label: x.label, roll: x.roll, target: x.target, success: x.success }));
});

r.post("monster-reaction", () => {
  const raw = randint(1, 10);
  const escapes = raw <= 3;
  const description = escapes
    ? `Monster rolls ${raw} on d10 reaction check and attempts to escape!`
    : `Monster rolls ${raw} on d10 reaction check and stands its ground.`;
  table("rolls").insert({ label: "Monster Reaction", roll: raw, target: 3, success: escapes, created_at: now() });
  return { escapes_attempted: escapes, raw, description, bonus_attack: 0 };
});
