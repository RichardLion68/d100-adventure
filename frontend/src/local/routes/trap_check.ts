/**
 * Geographic trap tests (Fire Trap, Pit Trap, Spear Trap, ...): "Test <Trap> the first time the
 * Adventurer enters the Area". The rules live in the geographic table's detail_effects.traps:
 * roll d100 against the characteristic plus the check modifier plus the BEST single skill rank among
 * the listed skills. Success avoids the trap; failure applies its effects.
 */
import { HttpError } from "../http";
import { router } from "../router";
import { ref, table, type Row } from "../store";
import { record } from "../journal";

const isInt = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v);

/** The first trap on a result that is a plain "test it, success avoids it" hazard. */
export function testableTrap(geo: Row): Row | undefined {
  for (const eff of (geo.detail_effects as Row[]) ?? []) {
    for (const t of (eff.traps as Row[]) ?? []) {
      if (t.check_required && t.success_effect === "avoid") return t;
    }
  }
  return undefined;
}

/** The trap on a Trapped Chest result (optional to open; success pays out a table roll). */
export function testableChest(geo: Row): Row | undefined {
  for (const eff of (geo.detail_effects as Row[]) ?? []) {
    for (const t of (eff.traps as Row[]) ?? []) {
      if (t.trap_type === "trapped_chest" && t.check_required) return t;
    }
  }
  return undefined;
}

const CHEST_TABLES: Record<string, string> = {
  ta: "treasure_a",
  tb: "treasure_b",
  tc: "treasure_c",
  w: "weapon",
};
const TABLE_NAMES: Record<string, string> = {
  treasure_a: "Treasure A",
  treasure_b: "Treasure B",
  treasure_c: "Treasure C",
  weapon: "Weapons",
};

/** "treasure_ta_10" -> roll on Treasure A with +10; "treasure_w" -> Weapons with no modifier. */
function chestReward(effect: unknown): { table: string; label: string; modifier: number } | null {
  const m = /^treasure_(ta|tb|tc|w)(?:_(\d+))?$/.exec(String(effect ?? ""));
  if (!m) return null;
  const table = CHEST_TABLES[m[1]];
  return { table, label: TABLE_NAMES[table], modifier: m[2] ? Number(m[2]) : 0 };
}

const EFFECT_LABELS: Record<string, string> = {
  belt_check: "Belt Check",
  time_track: "Advance the Time Track +1",
  spikes: "Spikes",
  trapped: "You are trapped",
  lift_cage: "Lift the cage to escape",
  falls: "You fall",
  death: "Death",
  lose_all_hp: "Lose all health points",
};

const label = (effect: string): string => {
  const enc = /^encounter_table_roll_(\d+)$/.exec(effect);
  if (enc) return `Roll on the Encounter table (${enc[1]})`;
  return EFFECT_LABELS[effect] ?? effect.replace(/_/g, " ");
};

const geoRouter = router("/geographic");
for (const kind of ["trap", "chest"] as const) {
  geoRouter.post(`{geo_id:int}/${kind}-check`, ({ params, body }) => {
  if (typeof body !== "object" || body === null || Array.isArray(body)) throw new HttpError(422, "Field required");
  if (typeof body.adventurer_id !== "string") throw new HttpError(422, "adventurer_id is required");
  if (!isInt(body.d100_roll) || body.d100_roll < 1 || body.d100_roll > 100)
    throw new HttpError(422, "d100_roll must be an integer between 1 and 100");
  const roll: number = body.d100_roll;

  const geo = ref("geographic").get(params.geo_id as number);
  if (!geo) throw new HttpError(404, "Geographic result not found");
  const trap = kind === "chest" ? testableChest(geo) : testableTrap(geo);
  if (!trap) throw new HttpError(400, `${geo.name} does not have a ${kind === "chest" ? "chest" : "trap"} test`);

  const adv = table("adventurers").get(body.adventurer_id);
  if (!adv) throw new HttpError(404, "Adventurer not found");

  const characteristic = String(trap.check_required).toLowerCase();
  const characteristicValue: number = adv[characteristic] ?? 0;
  const modifier: number = trap.check_modifier || 0;

  // Best single skill among those the trap lists (Traps / Aware / Lucky): not a sum.
  const listed = ((trap.skills_affected as string[]) ?? []).map((s) => s.toLowerCase());
  let skillUsed: string | null = null;
  let skillBonus = 0;
  for (const s of table("adventurer_skills").filter((x) => x.adventurer_id === adv.id)) {
    if (listed.includes(String(s.skill).toLowerCase()) && s.value > skillBonus) {
      skillBonus = s.value;
      skillUsed = String(s.skill);
    }
  }

  const target = characteristicValue + modifier + skillBonus;
  const success = roll <= target;

  let hpLost = 0;
  const otherEffects: string[] = [];
  if (!success) {
    for (const eff of String(trap.failure_effect ?? "").split(",").map((e) => e.trim()).filter(Boolean)) {
      const hp = /^hp_loss_(\d+)$/.exec(eff);
      if (hp) hpLost += Number(hp[1]);
      else if (kind === "chest" && eff === "time_track") continue; // the Dungeon page advances the clock itself
      else otherEffects.push(label(eff));
    }
    if (hpLost > 0) adv.health_points_adjusted = Math.max(0, (adv.health_points_adjusted ?? 0) - hpLost);
  }

  const reward = success && kind === "chest" ? chestReward(trap.success_effect) : null;
  record(adv, kind, { name: geo.name, success, hp_lost: hpLost });

  const abbr = characteristic.slice(0, 3).toUpperCase();
  let message = `${geo.name} test: rolled ${roll} vs ${abbr} ${characteristicValue}`;
  if (modifier) message += ` ${modifier > 0 ? "+" : "−"}${Math.abs(modifier)}`;
  if (skillBonus > 0) message += ` +${skillBonus} ${skillUsed}`;
  message += ` = ${target}. ${
    success ? (kind === "chest" ? "The chest is open!" : "Avoided!") : `Failed${hpLost ? `: −${hpLost} HP` : ""}.`
  }`;

  return {
    success,
    name: geo.name,
    characteristic,
    characteristic_value: characteristicValue,
    modifier,
    skill_used: skillUsed,
    skill_bonus: skillBonus,
    target_value: target,
    d100_roll: roll,
    hp_lost: hpLost,
    other_effects: otherEffects,
    reward,
    message,
  };
  });
}
