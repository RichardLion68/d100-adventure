/** Port of backend/api/routes/quest_log.py (prefix /adventurers). */
import { HttpError } from "../http";
import { router } from "../router";
import { now, ref, table, type Row } from "../store";

interface QuestReward {
  gold_change: number;
  reputation_change: number;
  strength_change: number;
  dexterity_change: number;
  intelligence_change: number;
  skill_change: number;
}

const isInt = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v);
const isObj = (v: unknown): v is Row => typeof v === "object" && v !== null && !Array.isArray(v);
/** dict.get(key, 0) where the stored JSON omits null keys */
const num = (d: Row, k: string): number => d[k] ?? 0;

function calculateRewards(entry: Row): QuestReward {
  let gold = 0,
    rep = 0,
    str = 0,
    dex = 0,
    int = 0,
    skill = 0;
  for (const detail of entry.quest_details as unknown[]) {
    if (!isObj(detail)) continue;
    if (entry.status === "completed") {
      gold += num(detail, "success_gold");
      rep += num(detail, "success_rep");
      str += num(detail, "failure_str") < 0 ? num(detail, "failure_str") : 0;
      dex += num(detail, "failure_dex") < 0 ? num(detail, "failure_dex") : 0;
      int += num(detail, "failure_int") < 0 ? num(detail, "failure_int") : 0;
      skill += num(detail, "failure_skill") < 0 ? num(detail, "failure_skill") : 0;
    } else if (entry.status === "failed") {
      gold += Number.isInteger(detail.failure_gold) ? detail.failure_gold : 0;
      rep += num(detail, "failure_rep");
      str += num(detail, "failure_str");
      dex += num(detail, "failure_dex");
      int += num(detail, "failure_int");
      skill += num(detail, "failure_skill");
    }
  }
  return {
    gold_change: gold,
    reputation_change: rep,
    strength_change: str,
    dexterity_change: dex,
    intelligence_change: int,
    skill_change: skill,
  };
}

function applyRewards(adventurer: Row, rewards: QuestReward, entry: Row): QuestReward {
  adventurer.gold = Math.max(0, adventurer.gold + rewards.gold_change);

  if (entry.status === "failed") {
    for (const detail of entry.quest_details as unknown[]) {
      if (isObj(detail) && detail.failure_gold === "lose_half_gold") {
        const halfLoss = 0 - Math.floor(adventurer.gold / 2);
        adventurer.gold = Math.floor(adventurer.gold / 2);
        rewards.gold_change = halfLoss;
      }
    }
  }

  adventurer.reputation = Math.max(0, adventurer.reputation + rewards.reputation_change);

  if (rewards.strength_change !== 0) adventurer.strength = Math.max(1, adventurer.strength + rewards.strength_change);
  if (rewards.dexterity_change !== 0)
    adventurer.dexterity = Math.max(1, adventurer.dexterity + rewards.dexterity_change);
  if (rewards.intelligence_change !== 0)
    adventurer.intelligence = Math.max(1, adventurer.intelligence + rewards.intelligence_change);

  if (rewards.skill_change !== 0) {
    for (const s of table("adventurer_skills").filter((x) => x.adventurer_id === adventurer.id)) {
      s.experience_tracks = Math.max(0, s.experience_tracks + rewards.skill_change);
    }
  }
  return rewards;
}

/** The DB stored quest_details JSON without null-valued keys; reference data has them. */
const stripNulls = (details: Row[]): Row[] =>
  details.map((d) => (isObj(d) ? Object.fromEntries(Object.entries(d).filter(([, v]) => v !== null)) : d));

function newEntry(adventurerId: string, quest: Row): Row {
  const details = stripNulls(quest.quest_details || []);
  return table("quest_log").insert({
    adventurer_id: adventurerId,
    quest_id: quest.id,
    quest_name: quest.quest_name,
    quest_description: quest.quest_description,
    encounter_modifier: quest.encounter_modifier,
    quest_details: details,
    quest_progress: details.map(() => 0),
    status: "active",
    created_at: now(),
  });
}

const findEntry = (adventurerId: string, entryId: number) =>
  table("quest_log").find((e) => e.id === entryId && e.adventurer_id === adventurerId);

const r = router("/adventurers");

r.get("{adventurer_id}/quest-log", ({ params }) =>
  table("quest_log").filter((e) => e.adventurer_id === params.adventurer_id),
);

r.post("{adventurer_id}/quest-log", ({ params, body }) => {
  const adventurerId = params.adventurer_id as string;
  if (!isObj(body) || !isInt(body.d100_roll) || body.d100_roll < 1 || body.d100_roll > 100)
    throw new HttpError(422, "d100_roll must be an integer between 1 and 100");
  const roll: number = body.d100_roll;

  if (!table("adventurers").get(adventurerId)) throw new HttpError(404, "Adventurer not found");
  const quest = ref("quests").find((q) => q.d100_min <= roll && q.d100_max >= roll);
  if (!quest) throw new HttpError(404, `No quest found for roll ${roll}`);
  return newEntry(adventurerId, quest);
});

r.patch("{adventurer_id}/quest-log/{entry_id:int}/status", ({ params, body }) => {
  const adventurerId = params.adventurer_id as string;
  if (!isObj(body) || typeof body.status !== "string") throw new HttpError(422, "Field required");
  const status: string = body.status;
  if (!["active", "completed", "failed"].includes(status))
    throw new HttpError(422, "Status must be active, completed, or failed");

  const entry = findEntry(adventurerId, params.entry_id as number);
  if (!entry) throw new HttpError(404, "Quest log entry not found");

  const wasActive = entry.status === "active";
  const isTerminal = status === "completed" || status === "failed";
  let rewardsApplied: QuestReward | null = null;

  if (wasActive && isTerminal) {
    const adventurer = table("adventurers").get(adventurerId);
    if (!adventurer) throw new HttpError(404, "Adventurer not found");
    entry.status = status;
    rewardsApplied = applyRewards(adventurer, calculateRewards(entry), entry);
  }

  entry.status = status;

  if (status === "completed") {
    const adventurer = table("adventurers").get(adventurerId);
    if (adventurer && adventurer.use_intro_quest) {
      let nextName: string | null = null;
      let nextRoll: number | null = null;
      if (entry.quest_name === "Dungeon Training 1") {
        nextName = "Dungeon Training 2";
        nextRoll = 3;
      } else if (entry.quest_name === "Dungeon Training 2") {
        nextName = "Dungeon Training 3";
        nextRoll = 5;
      }
      if (nextName !== null && nextRoll !== null) {
        const existing = table("quest_log").find(
          (e) => e.adventurer_id === adventurerId && e.quest_name === nextName,
        );
        if (!existing) {
          const roll = nextRoll;
          const nextQuest = ref("quests").find((q) => q.d100_min <= roll && q.d100_max >= roll);
          if (nextQuest) newEntry(adventurerId, nextQuest);
        }
      }
    }
  }

  return { ...entry, rewards_applied: rewardsApplied };
});

r.delete("{adventurer_id}/quest-log/{entry_id:int}", ({ params }) => {
  const entry = findEntry(params.adventurer_id as string, params.entry_id as number);
  if (!entry) throw new HttpError(404, "Quest log entry not found");
  table("quest_log").delete(entry.id);
  return { message: "Entry removed" };
});

r.patch("{adventurer_id}/quest-log/{entry_id:int}/progress", ({ params, body }) => {
  if (!isObj(body) || !Array.isArray(body.progress) || !body.progress.every(isInt))
    throw new HttpError(422, "progress must be a list of integers");
  const entry = findEntry(params.adventurer_id as string, params.entry_id as number);
  if (!entry) throw new HttpError(404, "Quest log entry not found");
  entry.quest_progress = body.progress;
  return entry;
});

r.delete("{adventurer_id}/quest-log", ({ params }) => {
  table("quest_log").deleteWhere((e) => e.adventurer_id === params.adventurer_id);
  return { message: "Quest log cleared" };
});
