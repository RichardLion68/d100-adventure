/** Port of backend/api/routes/combat_track.py (prefix /adventurers). */
import { HttpError } from "../http";
import { router } from "../router";
import { now, ref, table, type Row } from "../store";

const SKILLS = ["Agility", "Aware", "Bravery", "Dodge", "Escape", "Locks", "Lucky", "Magic", "Strong", "Traps"];

const REWARD_MAP: Record<number, string> = {
  1: "+100 gp",
  11: "+1 STR",
  16: "+1 DEX",
  21: "+1 INT",
  26: "+1 HP",
  28: "+1 Reputation",
  30: "+1 Fate",
  32: "+1 Life",
};

function formatKillOptions(killOptions: Row[]): string {
  const parts: string[] = [];
  for (const k of killOptions) {
    const tbl = k.table ?? "";
    const mod = k.modifier ?? 0;
    if (mod > 0) parts.push(`${tbl}+${mod}`);
    else if (mod < 0) parts.push(`${tbl}${mod}`);
    else parts.push(tbl);
  }
  return parts.length ? parts.join(" / ") : "—";
}

const isInt = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v);
const isObj = (v: unknown): v is Row => typeof v === "object" && v !== null && !Array.isArray(v);

const entryFor = (adventurerId: string, entryId: number) =>
  table("combat_tracks").find((e) => e.id === entryId && e.adventurer_id === adventurerId);

const r = router("/adventurers");

r.get("{adventurer_id}/combat-track", ({ params }) =>
  table("combat_tracks").filter((e) => e.adventurer_id === params.adventurer_id),
);

r.post("{adventurer_id}/combat-track", ({ params, body }) => {
  const adventurerId = params.adventurer_id as string;
  if (!isObj(body)) throw new HttpError(422, "Field required");
  const d100 = body.d100_roll ?? null;
  const encId = body.encounter_id ?? null;
  if (d100 !== null && (!isInt(d100) || d100 < 1 || d100 > 100))
    throw new HttpError(422, "d100_roll must be an integer between 1 and 100");
  if (encId !== null && !isInt(encId)) throw new HttpError(422, "encounter_id must be an integer");

  if (!table("adventurers").get(adventurerId)) throw new HttpError(404, "Adventurer not found");

  let encounter: Row | undefined;
  if (encId !== null) {
    encounter = ref("encounters").get(encId);
    if (!encounter) throw new HttpError(404, `No encounter found with id ${encId}`);
  } else if (d100 !== null) {
    encounter = ref("encounters").find((e) => e.d100_min <= d100 && e.d100_max >= d100);
    if (!encounter) throw new HttpError(404, `No encounter found for roll ${d100}`);
  } else {
    throw new HttpError(422, "Either d100_roll or encounter_id must be provided");
  }

  const killTable = formatKillOptions(encounter.kill_options || []);
  const newPosition = table("combat_tracks").filter((e) => e.adventurer_id === adventurerId).length + 1;
  const autoReward = REWARD_MAP[newPosition] ?? "";

  return table("combat_tracks").insert({
    adventurer_id: adventurerId,
    encounter_id: encounter.id,
    encounter_name: encounter.monster_name,
    attack_value: String(encounter.attack_value),
    defense_value: encounter.defense_value,
    damage_value: encounter.damage_value,
    health_points: String(encounter.health_points),
    kill_table: killTable,
    abilities: encounter.abilities || "",
    reward: autoReward,
    reward_applied: false,
    created_at: now(),
  });
});

r.patch("{adventurer_id}/combat-track/{entry_id:int}/reward", ({ params, body }) => {
  if (!isObj(body) || typeof body.reward !== "string") throw new HttpError(422, "Field required");
  const entry = entryFor(params.adventurer_id as string, params.entry_id as number);
  if (!entry) throw new HttpError(404, "Combat entry not found");
  entry.reward = body.reward;
  return entry;
});

r.post("{adventurer_id}/combat-track/{entry_id:int}/apply-reward", ({ params }) => {
  const adventurerId = params.adventurer_id as string;
  const entry = entryFor(adventurerId, params.entry_id as number);
  if (!entry) throw new HttpError(404, "Combat entry not found");
  if (!entry.reward) throw new HttpError(400, "No reward to apply");
  if (entry.reward_applied) throw new HttpError(400, "Reward already applied");

  const adventurer = table("adventurers").get(adventurerId);
  if (!adventurer) throw new HttpError(404, "Adventurer not found");

  const reward: string = entry.reward;
  if (reward === "+100 gp") {
    adventurer.gold = (adventurer.gold || 0) + 100;
  } else if (reward.startsWith("+5 ")) {
    const skillName = reward.slice(3);
    const rec = table("adventurer_skills").find((s) => s.adventurer_id === adventurerId && s.skill === skillName);
    if (rec) {
      rec.value = (rec.value || 0) + 5;
    } else {
      // Python: Skill(skill_name) raises ValueError (-> 500) for unknown skills
      if (!SKILLS.includes(skillName)) throw new HttpError(500, "Internal Server Error");
      table("adventurer_skills").insert({
        adventurer_id: adventurerId,
        skill: skillName,
        value: 5,
        experience_tracks: 0,
      });
    }
  } else if (reward === "+1 STR") {
    adventurer.strength += 1;
  } else if (reward === "+1 DEX") {
    adventurer.dexterity += 1;
  } else if (reward === "+1 INT") {
    adventurer.intelligence += 1;
  } else if (reward === "+1 HP") {
    adventurer.health_points += 1;
    adventurer.health_points_adjusted += 1;
  } else if (reward === "+1 Reputation") {
    adventurer.reputation = (adventurer.reputation || 0) + 1;
  } else if (reward === "+1 Fate") {
    adventurer.fate = (adventurer.fate || 0) + 1;
  } else if (reward === "+1 Life") {
    adventurer.life = (adventurer.life || 0) + 1;
  } else {
    throw new HttpError(400, `Unknown reward format: ${reward}`);
  }

  entry.reward_applied = true;
  return entry;
});

r.delete("{adventurer_id}/combat-track", ({ params }) => {
  table("combat_tracks").deleteWhere((e) => e.adventurer_id === params.adventurer_id);
  return { message: "Combat track cleared" };
});

r.delete("{adventurer_id}/combat-track/{entry_id:int}", ({ params }) => {
  const entry = entryFor(params.adventurer_id as string, params.entry_id as number);
  if (!entry) throw new HttpError(404, "Combat entry not found");
  table("combat_tracks").delete(entry.id);
  return { message: "Entry removed" };
});
