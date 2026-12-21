/** Port of POST /doors/{door_id}/check from backend/api/routes/doors.py. */
import { HttpError } from "../http";
import { router } from "../router";
import { ref, table, type Row } from "../store";

const isInt = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v);

router("/doors").post("{door_id:int}/check", ({ params, body }) => {
  if (typeof body !== "object" || body === null || Array.isArray(body)) throw new HttpError(422, "Field required");
  if (typeof body.adventurer_id !== "string") throw new HttpError(422, "adventurer_id is required");
  if (!isInt(body.d100_roll) || body.d100_roll < 1 || body.d100_roll > 100)
    throw new HttpError(422, "d100_roll must be an integer between 1 and 100");
  const d100Roll: number = body.d100_roll;

  const door = ref("doors").get(params.door_id as number);
  if (!door) throw new HttpError(404, "Door not found");

  const adventurer = table("adventurers").get(body.adventurer_id);
  if (!adventurer) throw new HttpError(404, "Adventurer not found");

  let checkDetail: Row | undefined;
  for (const cd of (door.check_details as Row[]) || []) {
    const t = cd.test ?? "none";
    if (t !== "none" && t !== "special") {
      checkDetail = cd;
      break;
    }
  }
  if (!checkDetail) {
    throw new HttpError(400, `Door ${door.code} (${door.door_type}) does not require a check`);
  }

  const test: string = checkDetail.test ?? "none";
  const testModifier: number = checkDetail.test_modifier || 0;
  const skillsStr: string = checkDetail.skills ?? "";
  const healthLost: number = checkDetail.health_lost || 0;
  const picksLost: number = checkDetail.picks_lost || 0;
  const timeTracks: number = checkDetail.time_tracks || 0;

  const characteristicMap: Record<string, number> = {
    strength: adventurer.strength,
    dexterity: adventurer.dexterity,
    intelligence: adventurer.intelligence,
  };
  const characteristicValue = characteristicMap[test.toLowerCase()] ?? 0;

  const skillReductions: { skill: string; ranks: number }[] = [];
  let totalSkillRankReduction = 0;

  if (skillsStr) {
    const skillNames = skillsStr.split(",").map((s) => s.trim().toLowerCase());
    const skillLookup: Record<string, number> = {};
    for (const s of table("adventurer_skills").filter((x) => x.adventurer_id === body.adventurer_id)) {
      skillLookup[String(s.skill).toLowerCase()] = s.value;
    }
    for (const name of skillNames) {
      if (name in skillLookup) {
        const ranks = skillLookup[name];
        if (ranks > 0) {
          skillReductions.push({ skill: name, ranks });
          totalSkillRankReduction += ranks;
        }
      }
    }
  }

  const adjustedRoll = d100Roll + testModifier - totalSkillRankReduction;
  const success = adjustedRoll <= characteristicValue;

  let message: string;
  if (success) {
    message = `Door check passed! Rolled ${d100Roll} + modifier ${testModifier}`;
    if (totalSkillRankReduction > 0) message += ` - skill ranks ${totalSkillRankReduction}`;
    message += ` = ${adjustedRoll} vs ${test} ${characteristicValue}. Door opens!`;
  } else {
    message = `Door check failed! Rolled ${d100Roll} + modifier ${testModifier}`;
    if (totalSkillRankReduction > 0) message += ` - skill ranks ${totalSkillRankReduction}`;
    message += ` = ${adjustedRoll} vs ${test} ${characteristicValue}. `;

    const consequences: string[] = [];
    if (healthLost > 0) {
      adventurer.health_points_adjusted = Math.max(0, adventurer.health_points_adjusted - healthLost);
      consequences.push(`lost ${healthLost} HP`);
    }
    if (picksLost > 0) {
      adventurer.picks_count = Math.max(0, (adventurer.picks_count || 0) - picksLost);
      consequences.push(`lost ${picksLost} pick(s)`);
    }
    if (timeTracks > 0) {
      adventurer.time_track_position = (adventurer.time_track_position || 0) + timeTracks;
      if (adventurer.time_track_position >= 12) adventurer.time_track_position = adventurer.time_track_position % 12;
      consequences.push(`added ${timeTracks} time track(s)`);
    }
    message += consequences.length ? "Consequences: " + consequences.join(", ") + "." : "No additional consequences.";
  }

  const targetValue = characteristicValue - testModifier + totalSkillRankReduction;

  return {
    success,
    door_code: door.code,
    door_type: door.door_type,
    characteristic_tested: test,
    characteristic_value: characteristicValue,
    test_modifier: testModifier,
    d100_roll: d100Roll,
    adjusted_roll: adjustedRoll,
    target_value: targetValue,
    skill_reductions: skillReductions,
    health_lost: !success ? healthLost : 0,
    picks_lost: !success ? picksLost : 0,
    time_tracks: !success ? timeTracks : 0,
    message,
  };
});
