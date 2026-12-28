/** Port of backend/api/routes/time_track.py */
import { cycleElapsed } from "../journal";
import { HttpError } from "../http";
import { router } from "../router";
import { table, type Row } from "../store";

// Slot -> event(s). Reset at 12 is implicit (handled in advance logic).
const TIME_TRACK_EVENTS: Record<number, { type: string; d10_threshold?: number }[]> = {
  1: [{ type: "oil" }],
  3: [{ type: "monster", d10_threshold: 4 }],
  5: [{ type: "oil" }],
  7: [{ type: "monster", d10_threshold: 5 }],
  9: [{ type: "oil" }],
  11: [{ type: "monster", d10_threshold: 6 }],
  12: [{ type: "food" }],
};

interface TimeTrackEvent {
  type: string;
  slot: number;
  d10_threshold: number | null;
}

function buildState(adv: Row, events: TimeTrackEvent[] = []) {
  return {
    position: adv.time_track_position || 0,
    modifier: adv.time_track_modifier || 0,
    oil_penalty_active: adv.oil_penalty_active || false,
    glowing_flower: adv.glowing_flower || false,
    events_triggered: events,
  };
}

function getAdv(params: Record<string, string | number>): Row {
  const adv = table("adventurers").get(params.adventurer_id as string);
  if (!adv) throw new HttpError(404, "Adventurer not found");
  return adv;
}

function boundedInt(body: unknown, field: string, dflt: number | null, lo: number, hi: number): number {
  const b = body && typeof body === "object" ? (body as Row) : null;
  if (!b) throw new HttpError(422, "body: field required");
  let v = b[field];
  if (v === undefined) {
    if (dflt === null) throw new HttpError(422, `body.${field}: field required`);
    v = dflt;
  }
  if (typeof v !== "number" || !Number.isInteger(v)) {
    throw new HttpError(422, `body.${field}: value is not a valid integer`);
  }
  if (v < lo) throw new HttpError(422, `body.${field}: ensure this value is greater than or equal to ${lo}`);
  if (v > hi) throw new HttpError(422, `body.${field}: ensure this value is less than or equal to ${hi}`);
  return v;
}

const r = router("/adventurers");

r.get("{adventurer_id}/time-track", ({ params }) => buildState(getAdv(params)));

r.post("{adventurer_id}/time-track/advance", ({ params, body }) => {
  const amount = boundedInt(body, "amount", 1, 1, 12);
  const adv = getAdv(params);

  const total = amount + (adv.time_track_modifier || 0);
  let position: number = adv.time_track_position || 0;
  const events: TimeTrackEvent[] = [];

  for (let n = 0; n < Math.max(total, 1); n++) {
    position += 1;
    if (position === 12) {
      events.push({ type: "food", slot: 12, d10_threshold: null });
      events.push({ type: "reset", slot: 12, d10_threshold: null });
      position = 0;
      cycleElapsed(adv);
    } else if (position in TIME_TRACK_EVENTS) {
      for (const ev of TIME_TRACK_EVENTS[position]) {
        events.push({ type: ev.type, slot: position, d10_threshold: ev.d10_threshold ?? null });
      }
    }
  }

  adv.time_track_position = position;
  // "Until you next shade a Time Track pip": those potions wear off
  adv.active_effects = ((adv.active_effects as { kind: string }[] | undefined) ?? []).filter(
    (e) => e.kind !== "stat_time",
  );
  return buildState(adv, events);
});

r.patch("{adventurer_id}/time-track/modifier", ({ params, body }) => {
  const modifier = boundedInt(body, "modifier", null, -5, 5);
  const adv = getAdv(params);
  adv.time_track_modifier = modifier;
  return buildState(adv);
});

r.post("{adventurer_id}/time-track/oil-spent", ({ params }) => {
  const adv = getAdv(params);
  if (!adv.oil_count || adv.oil_count <= 0) throw new HttpError(400, "No oil flasks remaining");
  adv.oil_count -= 1;
  adv.oil_penalty_active = false;
  return buildState(adv);
});

r.post("{adventurer_id}/time-track/oil-penalty", ({ params }) => {
  const adv = getAdv(params);
  adv.oil_penalty_active = true;
  return buildState(adv);
});

r.post("{adventurer_id}/time-track/food-spent", ({ params }) => {
  const adv = getAdv(params);
  if (!adv.food_count || adv.food_count <= 0) throw new HttpError(400, "No food remaining");
  adv.food_count -= 1;
  return buildState(adv);
});

r.post("{adventurer_id}/time-track/food-skip", ({ params }) => {
  const adv = getAdv(params);
  adv.health_points_adjusted = Math.max(0, (adv.health_points_adjusted || 0) - 5);
  return buildState(adv);
});

r.post("{adventurer_id}/time-track/reset", ({ params }) => {
  const adv = getAdv(params);
  adv.time_track_position = 0;
  return buildState(adv);
});
