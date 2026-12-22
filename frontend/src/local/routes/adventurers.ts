/**
 * Port of backend/api/routes/adventurers.py (+ backend/engine/belt_check.py).
 * Router prefix: /adventurers
 */
import { HttpError, type Ctx } from "../http";
import { router } from "../router";
import { heroPaths, now, ref, table, uuid, type Row } from "../store";
import { record as journalRecord } from "../journal";
import { effectCharBonuses, describeItem, parseConsumable, type ActiveEffect } from "../consumables";
import { legendCharBonuses, modCosts, modDef, modDmg, modName, modText, readMods } from "../gearMods";

// --- Enums ------------------------------------------------------------------

const HERO_PATHS = [
  "Warrior",
  "Sorcerer",
  "Rogue",
  "Knight",
  "Paladin",
  "Assassin",
  "Scoundrel",
  "Warlock",
  "Druid",
  "Barbarian",
  "Hunter",
  "Arcane Wizard",
];
const SKILLS = [
  "Agility",
  "Aware",
  "Bravery",
  "Dodge",
  "Escape",
  "Locks",
  "Lucky",
  "Magic",
  "Strong",
  "Traps",
];
const PRIMARY_CHARS = ["strength", "dexterity", "intelligence"];
const ARMOR_SLOTS = [
  "Head",
  "Back",
  "Torso",
  "Arms",
  "Hands",
  "Main Hand",
  "Off Hand",
  "Waist",
  "Legs",
  "Feet",
];

const SLOT_FIELD: Record<string, string> = {
  Head: "armor_head_id",
  Back: "armor_back_id",
  Torso: "armor_torso_id",
  Arms: "armor_arms_id",
  Hands: "armor_hands_id",
  "Main Hand": "armor_main_hand_id",
  "Off Hand": "armor_off_hand_id",
  Waist: "armor_waist_id",
  Legs: "armor_legs_id",
  Feet: "armor_feet_id",
};

const D10_RANGES: Record<number, string> = { 1: "1-2", 2: "3-4", 3: "5-6", 4: "7-8", 5: "9-10" };

// --- Request validation helpers (mirror Pydantic -> 422) -----------------------

const bad = (msg: string): never => {
  throw new HttpError(422, msg);
};

interface NumOpts {
  min?: number;
  max?: number;
  optional?: boolean;
  default?: number;
}

function getInt(o: Row, key: string, opts: NumOpts = {}): number | null {
  const v = o[key];
  if (v === undefined) {
    if (opts.default !== undefined) return opts.default;
    if (opts.optional) return null;
    return bad(`${key}: Field required`);
  }
  if (v === null) {
    if (opts.optional) return null;
    return bad(`${key}: Input should be a valid integer`);
  }
  if (typeof v !== "number" || !Number.isInteger(v)) return bad(`${key}: Input should be a valid integer`);
  if (opts.min !== undefined && v < opts.min)
    return bad(`${key}: Input should be greater than or equal to ${opts.min}`);
  if (opts.max !== undefined && v > opts.max)
    return bad(`${key}: Input should be less than or equal to ${opts.max}`);
  return v;
}

function getBool(o: Row, key: string, opts: { optional?: boolean; default?: boolean } = {}): boolean | null {
  const v = o[key];
  if (v === undefined) {
    if (opts.default !== undefined) return opts.default;
    if (opts.optional) return null;
    return bad(`${key}: Field required`);
  }
  if (v === null) {
    if (opts.optional) return null;
    return bad(`${key}: Input should be a valid boolean`);
  }
  if (typeof v !== "boolean") return bad(`${key}: Input should be a valid boolean`);
  return v;
}

function getStr(o: Row, key: string, optional = false): string | null {
  const v = o[key];
  if (v === undefined || v === null) {
    if (optional) return null;
    return bad(`${key}: Field required`);
  }
  if (typeof v !== "string") return bad(`${key}: Input should be a valid string`);
  return v;
}

function getEnum(o: Row, key: string, allowed: string[], optional = false): string | null {
  const v = o[key];
  if (v === undefined || v === null) {
    if (optional) return null;
    return bad(`${key}: Field required`);
  }
  if (typeof v !== "string" || !allowed.includes(v))
    return bad(`${key}: Input should be one of ${allowed.join(", ")}`);
  return v;
}

function getObj(o: Row, key: string, optional = false): Row | null {
  const v = o[key];
  if (v === undefined || v === null) {
    if (optional) return null;
    return bad(`${key}: Field required`);
  }
  if (typeof v !== "object" || Array.isArray(v)) return bad(`${key}: Input should be a valid dictionary`);
  return v as Row;
}

function getList(o: Row, key: string, optional = false): unknown[] | null {
  const v = o[key];
  if (v === undefined || v === null) {
    if (optional) return null;
    return bad(`${key}: Field required`);
  }
  if (!Array.isArray(v)) return bad(`${key}: Input should be a valid list`);
  return v;
}

function bodyObj(body: unknown): Row {
  if (body === undefined || body === null || typeof body !== "object" || Array.isArray(body))
    return bad("body: Field required");
  return body as Row;
}

// --- CharacteristicScores -----------------------------------------------------

interface Chars {
  strength: number | null;
  dexterity: number | null;
  intelligence: number | null;
  primary_characteristic: string | null;
  health_points: number | null;
  health_points_adjusted: number | null;
  strength_experience_tracks: number;
  dexterity_experience_tracks: number;
  intelligence_experience_tracks: number;
  mighty_blow_enabled: boolean;
  perfect_aim_enabled: boolean;
  spell_caster_enabled: boolean;
}

/** The model_validator: pick the highest of the three scores (first wins ties). */
function setPrimaryCharacteristic(c: Chars): Chars {
  if (c.strength !== null && c.dexterity !== null && c.intelligence !== null) {
    let best = "strength";
    let bestVal = c.strength;
    if (c.dexterity > bestVal) {
      best = "dexterity";
      bestVal = c.dexterity;
    }
    if (c.intelligence > bestVal) {
      best = "intelligence";
    }
    c.primary_characteristic = best;
  }
  return c;
}

function parseChars(o: Row): Chars {
  const c: Chars = {
    strength: getInt(o, "strength", { min: 1, max: 80, optional: true }),
    dexterity: getInt(o, "dexterity", { min: 1, max: 80, optional: true }),
    intelligence: getInt(o, "intelligence", { min: 1, max: 80, optional: true }),
    primary_characteristic: getEnum(o, "primary_characteristic", PRIMARY_CHARS, true),
    health_points: getInt(o, "health_points", { min: 1, max: 100, optional: true }),
    health_points_adjusted: getInt(o, "health_points_adjusted", { min: 1, max: 100, optional: true }),
    strength_experience_tracks: getInt(o, "strength_experience_tracks", { min: 0, max: 10, default: 0 }) as number,
    dexterity_experience_tracks: getInt(o, "dexterity_experience_tracks", { min: 0, max: 10, default: 0 }) as number,
    intelligence_experience_tracks: getInt(o, "intelligence_experience_tracks", {
      min: 0,
      max: 10,
      default: 0,
    }) as number,
    mighty_blow_enabled: getBool(o, "mighty_blow_enabled", { default: false }) as boolean,
    perfect_aim_enabled: getBool(o, "perfect_aim_enabled", { default: false }) as boolean,
    spell_caster_enabled: getBool(o, "spell_caster_enabled", { default: false }) as boolean,
  };
  return setPrimaryCharacteristic(c);
}

// --- Response builders -------------------------------------------------------

function getBeltItemsResponse(adventurerId: string): Row[] {
  const items = table("belt_items")
    .filter((b) => b.adventurer_id === adventurerId)
    .sort((a, b) => a.slot - b.slot);
  return items.map((item) => ({
    id: item.id,
    slot: item.slot,
    item_name: item.item_name,
    d10_range: D10_RANGES[item.slot] ?? "",
  }));
}

function getEquipmentBackpackResponse(adventurerId: string): Row[] {
  const items = table("equipment_backpack_items")
    .filter((i) => i.adventurer_id === adventurerId)
    .sort((a, b) => a.slot - b.slot);
  const result: Row[] = [];
  for (const item of items) {
    if (item.armor_template_id) {
      const t = ref("armor").get(item.armor_template_id);
      if (t) {
        const mods = readMods(item.mods);
        result.push({
          id: item.id,
          slot: item.slot,
          name: modName(t.name, mods),
          item_category: t.as_type,
          armor_template_id: t.id,
          weapon_template_id: null,
          damage_modifier: 0,
          as_value: modDef(t.as_value, mods),
          ...modCosts(t, mods),
          mods: mods ?? null,
          mods_text: modText(mods),
          damage_tracks: item.damage_tracks || 0,
          armor_slot: t.slot ?? null,
        });
      }
    } else if (item.weapon_template_id) {
      const t = ref("weapons").get(item.weapon_template_id);
      if (t) {
        const mods = readMods(item.mods);
        result.push({
          id: item.id,
          slot: item.slot,
          name: modName(t.name, mods),
          item_category: "weapon",
          armor_template_id: null,
          weapon_template_id: t.id,
          damage_modifier: modDmg(t.damage_modifier, mods),
          as_value: 0,
          ...modCosts(t, mods),
          mods: mods ?? null,
          mods_text: modText(mods),
          damage_tracks: item.damage_tracks || 0,
          armor_slot: "Weapon",
        });
      }
    }
  }
  return result;
}

function getItemBackpackResponse(adventurerId: string): Row[] {
  const slots = table("item_backpack_slots")
    .filter((s) => s.adventurer_id === adventurerId)
    .sort((a, b) => a.slot - b.slot);
  const result: Row[] = [];
  for (const s of slots) {
    const t = ref("items").get(s.item_template_id);
    if (t) {
      result.push({
        id: s.id,
        slot: s.slot,
        item_template_id: t.id,
        item_name: t.name,
        quantity: s.quantity,
        gold_value: t.gold_value,
      });
    }
  }
  const customSlots = table("custom_item_slots")
    .filter((s) => s.adventurer_id === adventurerId)
    .sort((a, b) => a.slot - b.slot);
  for (const s of customSlots) {
    result.push({
      id: s.id,
      slot: s.slot,
      item_template_id: 0,
      item_name: s.item_name,
      quantity: s.quantity,
      gold_value: s.gp_value,
    });
  }
  // Stable sort by slot (Python's list.sort is stable too)
  result.sort((a, b) => a.slot - b.slot);
  return result;
}

function getEquippedItemResponse(equippedItemId: string | null | undefined): Row | null {
  if (!equippedItemId) return null;
  const equipped = table("equipped_items").get(equippedItemId);
  if (!equipped) return null;

  if (equipped.armor_template_id) {
    const armor = ref("armor").get(equipped.armor_template_id);
    if (armor) {
      const mods = readMods(equipped.mods);
      return {
        id: armor.id,
        name: modName(armor.name, mods),
        description: armor.description,
        slot: armor.slot,
        as_type: armor.as_type,
        as_value: modDef(armor.as_value, mods),
        ...modCosts(armor, mods),
        mods: mods ?? null,
        mods_text: modText(mods),
        damage_tracks: equipped.damage_tracks ?? null,
      };
    }
  }
  if (equipped.weapon_template_id) {
    const weapon = ref("weapons").get(equipped.weapon_template_id);
    if (weapon) {
      const mods = readMods(equipped.mods);
      return {
        id: weapon.id,
        name: modName(weapon.name, mods),
        description: weapon.description,
        slot: "Main Hand",
        as_type: "weapon",
        as_value: modDmg(weapon.damage_modifier, mods),
        combat_type: weapon.combat_type ?? null,
        ...modCosts(weapon, mods),
        mods: mods ?? null,
        mods_text: modText(mods),
        damage_tracks: equipped.damage_tracks ?? null,
      };
    }
  }
  return null;
}

function getSkillList(adventurerId: string): Row[] {
  return table("adventurer_skills")
    .filter((s) => s.adventurer_id === adventurerId)
    .map((s) => ({ skill: s.skill, rank: s.value, experience_tracks: s.experience_tracks }));
}

function charsFromRow(a: Row): Chars {
  const c = setPrimaryCharacteristic({
    strength: a.strength,
    dexterity: a.dexterity,
    intelligence: a.intelligence,
    primary_characteristic: a.primary_characteristic,
    health_points: a.health_points,
    health_points_adjusted: a.health_points_adjusted,
    strength_experience_tracks: a.strength_experience_tracks,
    dexterity_experience_tracks: a.dexterity_experience_tracks,
    intelligence_experience_tracks: a.intelligence_experience_tracks,
    mighty_blow_enabled: a.mighty_blow_enabled,
    perfect_aim_enabled: a.perfect_aim_enabled,
    spell_caster_enabled: a.spell_caster_enabled,
  });
  // The primary characteristic's star ability (Mighty Blow / Perfect Aim / Spell Caster) must be on.
  // Some characters were saved with every flag off; fall back to the primary so it is never lost.
  if (!c.mighty_blow_enabled && !c.perfect_aim_enabled && !c.spell_caster_enabled) {
    c.mighty_blow_enabled = c.primary_characteristic === "strength";
    c.perfect_aim_enabled = c.primary_characteristic === "dexterity";
    c.spell_caster_enabled = c.primary_characteristic === "intelligence";
  }
  return c;
}

/** The AdventurerResponse that every one of the Python endpoints builds by hand. */
function buildAdventurerResponse(a: Row, characteristics?: Chars): Row {
  const equippedBySlot = new Map<string, Row>();
  for (const ei of table("equipped_items").filter((e) => e.adventurer_id === a.id)) {
    equippedBySlot.set(ei.slot, ei);
  }
  const dt = (slot: string): number => equippedBySlot.get(slot)?.damage_tracks || 0;
  // Legends on equipped gear raise Str / Dex / Int / HP while worn. The stored values stay the
  // base ones; the bonus is added here and taken off again when the sheet is saved.
  const legend = legendCharBonuses([...equippedBySlot.values()]);
  const temp = effectCharBonuses(a.active_effects);
  const gear = {
    strength: legend.strength + temp.strength,
    dexterity: legend.dexterity + temp.dexterity,
    intelligence: legend.intelligence + temp.intelligence,
    health_points: legend.health_points,
  };
  const baseChars = characteristics ?? charsFromRow(a);
  const effectiveChars: Chars = {
    ...baseChars,
    strength: baseChars.strength === null ? null : baseChars.strength + gear.strength,
    dexterity: baseChars.dexterity === null ? null : baseChars.dexterity + gear.dexterity,
    intelligence: baseChars.intelligence === null ? null : baseChars.intelligence + gear.intelligence,
    health_points: baseChars.health_points === null ? null : baseChars.health_points + gear.health_points,
    health_points_adjusted:
      baseChars.health_points_adjusted === null ? null : baseChars.health_points_adjusted + gear.health_points,
  };

  return {
    id: a.id,
    first_name: a.first_name,
    last_name: a.last_name ?? null,
    descriptor: a.descriptor ?? null,
    race: a.race,
    hero_path: a.hero_path,
    characteristics: effectiveChars,
    gear_bonuses: gear,
    active_effects: (a.active_effects as ActiveEffect[] | undefined) ?? [],
    skills: getSkillList(a.id),
    reputation: a.reputation,
    fate: a.fate,
    life: a.life,
    lawless_points: a.lawless_points,
    guild: a.guild,
    dual_wield: a.dual_wield,
    gold: a.gold,
    oil_count: a.oil_count,
    food_count: a.food_count,
    picks_count: a.picks_count,
    keys_count: a.keys_count,
    levers_count: a.levers_count,
    poison_count: a.poison_count,
    disease_count: a.disease_count,
    armor_head: getEquippedItemResponse(a.armor_head_id),
    armor_back: getEquippedItemResponse(a.armor_back_id),
    armor_torso: getEquippedItemResponse(a.armor_torso_id),
    armor_arms: getEquippedItemResponse(a.armor_arms_id),
    armor_hands: getEquippedItemResponse(a.armor_hands_id),
    armor_main_hand: getEquippedItemResponse(a.armor_main_hand_id),
    armor_off_hand: getEquippedItemResponse(a.armor_off_hand_id),
    armor_waist: getEquippedItemResponse(a.armor_waist_id),
    armor_legs: getEquippedItemResponse(a.armor_legs_id),
    armor_feet: getEquippedItemResponse(a.armor_feet_id),
    armor_head_damage_tracks: dt("Head"),
    armor_back_damage_tracks: dt("Back"),
    armor_torso_damage_tracks: dt("Torso"),
    armor_arms_damage_tracks: dt("Arms"),
    armor_hands_damage_tracks: dt("Hands"),
    armor_main_hand_damage_tracks: dt("Main Hand"),
    armor_off_hand_damage_tracks: dt("Off Hand"),
    armor_waist_damage_tracks: dt("Waist"),
    armor_legs_damage_tracks: dt("Legs"),
    armor_feet_damage_tracks: dt("Feet"),
    belt_items: getBeltItemsResponse(a.id),
    equipment_backpack: getEquipmentBackpackResponse(a.id),
    item_backpack: getItemBackpackResponse(a.id),
    created_at: a.created_at,
  };
}

function findAdventurer(id: unknown): Row {
  const a = table("adventurers").get(id as string);
  if (!a) throw new HttpError(404, "Adventurer not found");
  return a;
}

function newEquippedItem(fields: Row): Row {
  return table("equipped_items").insert({
    id: uuid(),
    armor_template_id: null,
    weapon_template_id: null,
    damage_tracks: 0,
    is_enchanted: 0,
    custom_name: null,
    created_at: now(),
    ...fields,
  });
}

// --- Belt check (engine/belt_check.py) --------------------------------------------

const SLOT_RANGES: Record<number, [number, string]> = {
  1: [1, "1-2"],
  2: [1, "1-2"],
  3: [2, "3-4"],
  4: [2, "3-4"],
  5: [3, "5-6"],
  6: [3, "5-6"],
  7: [4, "7-8"],
  8: [4, "7-8"],
  9: [5, "9-10"],
  10: [5, "9-10"],
};

function executeBeltCheck(adventurerId: string, rollOverride: number | null): Row {
  const d10 = rollOverride === null ? Math.floor(Math.random() * 10) + 1 : rollOverride;
  const [slotNum, slotRange] = SLOT_RANGES[d10];
  const belt = table("belt_items");
  const beltItem = belt.find((b) => b.adventurer_id === adventurerId && b.slot === slotNum);

  if (!beltItem) {
    return {
      d10_roll: d10,
      slot_hit: slotNum,
      slot_range: slotRange,
      item_destroyed: null,
      slot_was_empty: true,
      message:
        `Belt Check: rolled ${d10} (Slot ${slotNum}, range ${slotRange}) — ` +
        "the slot was empty. Nothing was destroyed.",
    };
  }

  const destroyedName = beltItem.item_name;
  belt.delete(beltItem.id);
  return {
    d10_roll: d10,
    slot_hit: slotNum,
    slot_range: slotRange,
    item_destroyed: destroyedName,
    slot_was_empty: false,
    message:
      `Belt Check: rolled ${d10} (Slot ${slotNum}, range ${slotRange}) — ` +
      `'${destroyedName}' was destroyed and removed from your belt!`,
  };
}

// --- Routes ------------------------------------------------------------------

const r = router("/adventurers");

// POST "" -> create
r.post("", ({ body }: Ctx) => {
  const o = bodyObj(body);
  const firstName = getStr(o, "first_name") as string;
  const lastName = getStr(o, "last_name", true);
  const descriptor = getStr(o, "descriptor", true);
  const race = getStr(o, "race") as string;
  const heroPath = getEnum(o, "hero_path", HERO_PATHS) as string;
  const characteristics = parseChars(getObj(o, "characteristics") as Row);

  const rawSkills = getList(o, "skills", true);
  const skills: string[] = [];
  for (const s of rawSkills ?? []) {
    if (typeof s !== "string" || !SKILLS.includes(s)) bad(`skills: Input should be one of ${SKILLS.join(", ")}`);
    skills.push(s as string);
  }
  const rawFree = getList(o, "free_skills", true);
  const freeSkills: string[] = [];
  for (const s of rawFree ?? []) {
    if (typeof s !== "string" || !SKILLS.includes(s))
      bad(`free_skills: Input should be one of ${SKILLS.join(", ")}`);
    freeSkills.push(s as string);
  }
  const oilCount = getInt(o, "oil_count", { min: 0, max: 20, default: 0 }) as number;
  const foodCount = getInt(o, "food_count", { min: 0, max: 10, default: 0 }) as number;
  const picksCount = getInt(o, "picks_count", { min: 0, max: 20, default: 0 }) as number;
  const keysCount = getInt(o, "keys_count", { min: 0, max: 10, default: 0 }) as number;
  const leversCount = getInt(o, "levers_count", { min: 0, max: 10, default: 0 }) as number;
  const poisonCount = getInt(o, "poison_count", { min: 0, max: 10, default: 0 }) as number;
  const diseaseCount = getInt(o, "disease_count", { min: 0, max: 10, default: 0 }) as number;
  const useIntroQuest = getBool(o, "use_intro_quest", { default: false }) as boolean;

  // apply_hero_path_modifiers
  const pathModifiers = heroPaths[heroPath];
  const primaryAtRequest = characteristics.primary_characteristic;
  characteristics.strength = (characteristics.strength || 0) + (pathModifiers.characteristics?.strength ?? 0);
  characteristics.dexterity = (characteristics.dexterity || 0) + (pathModifiers.characteristics?.dexterity ?? 0);
  characteristics.intelligence =
    (characteristics.intelligence || 0) + (pathModifiers.characteristics?.intelligence ?? 0);
  characteristics.health_points = pathModifiers.starting_health ?? 20;
  characteristics.health_points_adjusted = pathModifiers.starting_health ?? 20;

  // primary_characteristic is NOT NULL in the DB
  if (primaryAtRequest === null) throw new HttpError(500, "Internal Server Error");

  const adventurers = table("adventurers");
  const adventurer = adventurers.insert({
    id: uuid(),
    first_name: firstName,
    last_name: lastName,
    descriptor,
    race,
    hero_path: heroPath,
    reputation: pathModifiers.starting_reputation ?? 1,
    fate: pathModifiers.starting_fate ?? 3,
    life: pathModifiers.starting_life ?? 3,
    lawless_points: 0,
    guild: false,
    dual_wield: false,
    gold: pathModifiers.starting_gold ?? 30,
    rolls: [],
    created_at: now(),
    use_intro_quest: useIntroQuest,
    time_track_position: 0,
    time_track_modifier: 0,
    oil_penalty_active: false,
    oil_count: oilCount,
    food_count: foodCount,
    picks_count: picksCount,
    keys_count: keysCount,
    levers_count: leversCount,
    poison_count: poisonCount,
    disease_count: diseaseCount,
    strength: characteristics.strength,
    dexterity: characteristics.dexterity,
    intelligence: characteristics.intelligence,
    primary_characteristic: primaryAtRequest,
    health_points: characteristics.health_points,
    health_points_adjusted: characteristics.health_points_adjusted,
    strength_experience_tracks: characteristics.strength_experience_tracks,
    dexterity_experience_tracks: characteristics.dexterity_experience_tracks,
    intelligence_experience_tracks: characteristics.intelligence_experience_tracks,
    mighty_blow_enabled: characteristics.mighty_blow_enabled,
    perfect_aim_enabled: characteristics.perfect_aim_enabled,
    spell_caster_enabled: characteristics.spell_caster_enabled,
    armor_head_id: null,
    armor_back_id: null,
    armor_torso_id: null,
    armor_arms_id: null,
    armor_hands_id: null,
    armor_main_hand_id: null,
    armor_off_hand_id: null,
    armor_waist_id: null,
    armor_legs_id: null,
    armor_feet_id: null,
  });

  // Starting weapon -> main hand
  if ("starting_weapon" in pathModifiers) {
    const weapon = ref("weapons").find((w) => w.name === pathModifiers.starting_weapon);
    if (weapon) {
      const equipped = newEquippedItem({
        adventurer_id: adventurer.id,
        weapon_template_id: weapon.id,
        slot: "Main Hand",
        damage_tracks: 0,
      });
      adventurer.armor_main_hand_id = equipped.id;
    }
  }

  // Starting armor
  if ("starting_armor" in pathModifiers) {
    for (const armorName of pathModifiers.starting_armor as string[]) {
      const armorItem = ref("armor").find((a) => a.name === armorName);
      if (armorItem) {
        if (ARMOR_SLOTS.includes(armorItem.slot)) {
          const equipped = newEquippedItem({
            adventurer_id: adventurer.id,
            armor_template_id: armorItem.id,
            slot: armorItem.slot,
            damage_tracks: 0,
          });
          adventurer[SLOT_FIELD[armorItem.slot]] = equipped.id;
        }
      }
    }
  }

  // Starting belt items
  if ("starting_belt_items" in pathModifiers) {
    let beltSlot = 1;
    for (const itemName of pathModifiers.starting_belt_items as string[]) {
      if (beltSlot <= 5) {
        table("belt_items").insert({
          id: uuid(),
          adventurer_id: adventurer.id,
          slot: beltSlot,
          item_name: itemName,
          created_at: now(),
        });
        beltSlot += 1;
      }
    }
  }

  // Skills
  const skillValues = new Map<string, number>();
  for (const [skill, value] of Object.entries(pathModifiers.skills as Record<string, number>)) {
    skillValues.set(skill, value);
    if (!skills.includes(skill)) skills.push(skill);
  }
  for (const skill of skills) {
    if (!skillValues.has(skill)) skillValues.set(skill, 0);
  }
  for (const freeSkill of freeSkills) {
    if (skillValues.has(freeSkill) && skillValues.get(freeSkill) === 0) {
      skillValues.set(freeSkill, (skillValues.get(freeSkill) as number) + 5);
    } else if (!skillValues.has(freeSkill)) {
      skillValues.set(freeSkill, 5);
    }
  }
  for (const [skill, value] of skillValues) {
    table("adventurer_skills").insert({
      adventurer_id: adventurer.id,
      skill,
      value,
      experience_tracks: 0,
    });
  }

  // FastAPI re-validates the response model, which re-runs the primary-characteristic validator
  return buildAdventurerResponse(adventurer, setPrimaryCharacteristic({ ...characteristics }));
});

// GET "" -> list
r.get("", () => table("adventurers").all().map((a) => buildAdventurerResponse(a)));

// GET {adventurer_id}
r.get("{adventurer_id}", ({ params }) => buildAdventurerResponse(findAdventurer(params.adventurer_id)));

// DELETE {adventurer_id}
r.delete("{adventurer_id}", ({ params }) => {
  const adventurer = findAdventurer(params.adventurer_id);
  const id = adventurer.id;
  table("adventurer_skills").deleteWhere((x) => x.adventurer_id === id);
  table("belt_items").deleteWhere((x) => x.adventurer_id === id);
  table("equipped_items").deleteWhere((x) => x.adventurer_id === id);
  table("equipment_backpack_items").deleteWhere((x) => x.adventurer_id === id);
  table("item_backpack_slots").deleteWhere((x) => x.adventurer_id === id);
  table("custom_item_slots").deleteWhere((x) => x.adventurer_id === id);
  table("journal_entries").deleteWhere((x) => x.adventurer_id === id);
  table("adventurers").delete(id);
  return { message: "Adventurer deleted successfully" };
});

// PUT {adventurer_id} -> update
r.put("{adventurer_id}", ({ params, body }) => {
  const o = bodyObj(body);
  // Validate request (before the adventurer lookup, like FastAPI)
  const charsObj = getObj(o, "characteristics", true);
  const chars = charsObj ? parseChars(charsObj) : null;
  const intFields = [
    "reputation",
    "fate",
    "life",
    "lawless_points",
    "gold",
    "oil_count",
    "food_count",
    "picks_count",
    "keys_count",
    "levers_count",
    "poison_count",
    "disease_count",
  ];
  const updates: Row = {};
  for (const f of intFields) updates[f] = getInt(o, f, { optional: true });
  for (const f of ["guild", "dual_wield"]) updates[f] = getBool(o, f, { optional: true });
  const damageUpdates: [string, number | null][] = ARMOR_SLOTS.map((slot) => {
    const key = `armor_${slot.toLowerCase().replace(" ", "_")}_damage_tracks`;
    return [slot, getInt(o, key, { min: 0, max: 6, optional: true })];
  });
  const skillUpdates = getList(o, "skills", true);
  if (skillUpdates) for (const s of skillUpdates) if (typeof s !== "object" || s === null || Array.isArray(s)) bad("skills: Input should be a valid dictionary");

  const adventurer = findAdventurer(params.adventurer_id);

  if (chars) {
    // The sheet shows base + gear (Legend) bonuses; store only the base part.
    const legend = legendCharBonuses(table("equipped_items").filter((e) => e.adventurer_id === adventurer.id));
    const temp = effectCharBonuses(adventurer.active_effects);
    const gear = {
      strength: legend.strength + temp.strength,
      dexterity: legend.dexterity + temp.dexterity,
      intelligence: legend.intelligence + temp.intelligence,
      health_points: legend.health_points,
    };
    const base = (v: number | null, bonus: number) => (v === null ? null : Math.max(1, v - bonus));
    if (chars.strength !== null) adventurer.strength = base(chars.strength, gear.strength);
    if (chars.dexterity !== null) adventurer.dexterity = base(chars.dexterity, gear.dexterity);
    if (chars.intelligence !== null) adventurer.intelligence = base(chars.intelligence, gear.intelligence);
    if (chars.health_points !== null) adventurer.health_points = base(chars.health_points, gear.health_points);
    if (chars.health_points_adjusted !== null)
      adventurer.health_points_adjusted = base(chars.health_points_adjusted, gear.health_points);
    if (chars.primary_characteristic !== null) {
      // Recompute from the stored (base) scores so gear never changes the primary characteristic.
      adventurer.primary_characteristic = setPrimaryCharacteristic({
        ...chars,
        strength: adventurer.strength,
        dexterity: adventurer.dexterity,
        intelligence: adventurer.intelligence,
      }).primary_characteristic;
    }
    // Partial updates (e.g. combat adding one XP pip) must not reset the fields they leave out.
    const sent = (k: string) => charsObj !== null && charsObj[k] !== undefined;
    for (const k of [
      "strength_experience_tracks",
      "dexterity_experience_tracks",
      "intelligence_experience_tracks",
      "mighty_blow_enabled",
      "perfect_aim_enabled",
      "spell_caster_enabled",
    ] as const) {
      if (sent(k)) adventurer[k] = chars[k];
    }
  }

  for (const [k, v] of Object.entries(updates)) {
    if (v !== null) adventurer[k] = v;
  }

  for (const [slot, damageTracks] of damageUpdates) {
    if (damageTracks !== null) {
      const equipped = table("equipped_items").find((e) => e.adventurer_id === adventurer.id && e.slot === slot);
      if (equipped) equipped.damage_tracks = damageTracks;
    }
  }

  if (skillUpdates) {
    for (const rawUpdate of skillUpdates) {
      const su = rawUpdate as Row;
      const skillName = su.skill;
      const experienceTracks: number | undefined = su.experience_tracks;
      const newRank = su.rank === undefined ? null : su.rank;
      if (skillName) {
        const adventurerSkill = table("adventurer_skills").find(
          (s) => s.adventurer_id === adventurer.id && s.skill === skillName,
        );
        if (adventurerSkill) {
          if (newRank !== null) adventurerSkill.value = newRank;
          if (experienceTracks !== undefined) adventurerSkill.experience_tracks = experienceTracks;
        } else if (SKILLS.includes(skillName)) {
          table("adventurer_skills").insert({
            adventurer_id: adventurer.id,
            skill: skillName,
            value: newRank !== null ? newRank : 0,
            experience_tracks: experienceTracks ?? 0,
          });
        }
      }
    }
  }

  return buildAdventurerResponse(adventurer);
});

// POST {adventurer_id}/equip
r.post("{adventurer_id}/equip", ({ params, body }) => {
  const o = bodyObj(body);
  const armorId = getInt(o, "armor_id", { optional: true });
  const weaponId = getInt(o, "weapon_id", { optional: true });
  const slot = getStr(o, "slot") as string;
  const damageTracksIn = getInt(o, "damage_tracks", { min: 0, max: 6, optional: true });
  const backpackSlot = getInt(o, "backpack_slot", { optional: true });

  const adventurer = findAdventurer(params.adventurer_id);
  const adventurerId = adventurer.id as string;
  // Bonuses (Greater / Legend...) travel with the item: from the backpack row, or from the request.
  const bpRow =
    backpackSlot !== null
      ? table("equipment_backpack_items").find(
          (b) => b.adventurer_id === adventurerId && b.slot === backpackSlot,
        )
      : undefined;
  const incomingMods =
    bpRow?.mods ?? (o.mods && typeof o.mods === "object" ? (o.mods as Row) : null);

  if (!ARMOR_SLOTS.includes(slot)) throw new HttpError(400, `Invalid slot: ${slot}`);
  const slotField = SLOT_FIELD[slot];

  const oldEquippedId = adventurer[slotField];
  if (oldEquippedId) {
    const oldItem = table("equipped_items").get(oldEquippedId);
    if (oldItem) table("equipped_items").delete(oldItem.id);
  }

  let equipped: Row;
  if (armorId !== null) {
    const armor = ref("armor").get(armorId);
    if (!armor) throw new HttpError(404, "Armor not found");
    if (armor.slot !== slot)
      throw new HttpError(400, `This armor belongs to the ${armor.slot} slot, not ${slot}`);
    if (armor.as_type === "shield" && slot !== "Off Hand")
      throw new HttpError(400, "Shields can only be equipped in the Off Hand slot");
    equipped = newEquippedItem({
      adventurer_id: adventurerId,
      armor_template_id: armor.id,
      slot,
      damage_tracks: damageTracksIn || 0,
      mods: incomingMods,
    });
  } else if (weaponId !== null) {
    const weapon = ref("weapons").get(weaponId);
    if (!weapon) throw new HttpError(404, "Weapon not found");
    if (slot !== "Main Hand" && slot !== "Off Hand")
      throw new HttpError(400, "Weapons can only be equipped in Main Hand or Off Hand");
    if (!weapon.one_handed) {
      if (slot !== "Main Hand")
        throw new HttpError(400, "Two-handed weapons can only be equipped in the Main Hand slot");
      if (adventurer.armor_off_hand_id)
        throw new HttpError(400, "Two-handed weapons require the Off Hand slot to be empty");
    }
    equipped = newEquippedItem({
      adventurer_id: adventurerId,
      weapon_template_id: weapon.id,
      slot,
      damage_tracks: damageTracksIn || 0,
      mods: incomingMods,
    });
  } else {
    throw new HttpError(400, "Must provide armor_id or weapon_id");
  }

  adventurer[slotField] = equipped.id;

  if (backpackSlot !== null) {
    const bp = table("equipment_backpack_items").find(
      (b) => b.adventurer_id === adventurerId && b.slot === backpackSlot,
    );
    if (bp) table("equipment_backpack_items").delete(bp.id);
  }

  return buildAdventurerResponse(adventurer);
});

// POST {adventurer_id}/change-equipped-items
// The "Change Equipped Items" combat action: unequip ONE item from the Main/Off Hand or Belt to
// the backpack and equip ONE backpack item to the Main/Off Hand or Belt. Atomic (the dispatcher
// rolls everything back if any step throws).
r.post("{adventurer_id}/change-equipped-items", ({ params, body }) => {
  const o = bodyObj(body);
  const adventurer = findAdventurer(params.adventurer_id);
  const aid = adventurer.id as string;
  const unequip = (o.unequip ?? null) as Row | null;
  const equip = (o.equip ?? null) as Row | null;
  if (!unequip && !equip) throw new HttpError(400, "Choose an item to unequip and/or equip");

  const eqBackpack = table("equipment_backpack_items");
  const itemBackpack = table("item_backpack_slots");
  const customBackpack = table("custom_item_slots");
  const belt = table("belt_items");
  const isHand = (v: unknown) => v === "Main Hand" || v === "Off Hand";

  // Take the incoming item out of its backpack slot first so a swap can reuse that slot.
  let incomingEq: Row | null = null;
  let incomingItemName: string | null = null;
  if (equip?.type === "hand") {
    incomingEq =
      eqBackpack.find((b) => b.adventurer_id === aid && b.slot === equip.backpack_slot) ?? null;
    if (!incomingEq) throw new HttpError(404, "That backpack item was not found");
    eqBackpack.delete(incomingEq.id);
  } else if (equip?.type === "belt") {
    const row = itemBackpack.find(
      (s) => s.adventurer_id === aid && s.slot === equip.item_backpack_slot,
    );
    if (!row) throw new HttpError(404, "That backpack item was not found");
    incomingItemName = ref("items").get(row.item_template_id)?.name ?? null;
    if (!incomingItemName) throw new HttpError(400, "Unknown item");
    if (row.quantity > 1) row.quantity -= 1;
    else itemBackpack.delete(row.id);
  }

  if (unequip?.type === "hand") {
    if (!isHand(unequip.slot)) throw new HttpError(400, "Only Main Hand or Off Hand items can be unequipped");
    const { slotField, equipped } = equippedForSlot(adventurer, unequip.slot as string);
    const used = new Set(eqBackpack.filter((b) => b.adventurer_id === aid).map((b) => b.slot));
    let free: number | null = null;
    for (let i = 1; i <= 10 && free === null; i++) if (!used.has(i)) free = i;
    if (free === null) throw new HttpError(400, "Your equipment backpack is full");
    eqBackpack.insert({
      id: uuid(),
      adventurer_id: aid,
      slot: free,
      armor_template_id: equipped.armor_template_id ?? null,
      weapon_template_id: equipped.weapon_template_id ?? null,
      damage_tracks: equipped.damage_tracks || 0,
      mods: equipped.mods ?? null,
      created_at: now(),
    });
    adventurer[slotField] = null;
    table("equipped_items").delete(equipped.id);
  } else if (unequip?.type === "belt") {
    const row = belt.find((b) => b.id === unequip.belt_item_id && b.adventurer_id === aid);
    if (!row) throw new HttpError(404, "Belt item not found");
    const tmpl = ref("items").find((t) => t.name === row.item_name);
    const existing = tmpl
      ? itemBackpack.find((s) => s.adventurer_id === aid && s.item_template_id === tmpl.id)
      : undefined;
    if (existing) existing.quantity += 1;
    else {
      const used = new Set([
        ...itemBackpack.filter((s) => s.adventurer_id === aid).map((s) => s.slot),
        ...customBackpack.filter((s) => s.adventurer_id === aid).map((s) => s.slot),
      ]);
      let free: number | null = null;
      for (let i = 1; i <= 15 && free === null; i++) if (!used.has(i)) free = i;
      if (free === null) throw new HttpError(400, "Your item backpack is full");
      if (tmpl) {
        itemBackpack.insert({
          id: uuid(),
          adventurer_id: aid,
          slot: free,
          item_template_id: tmpl.id,
          quantity: 1,
          created_at: now(),
        });
      } else {
        customBackpack.insert({
          id: uuid(),
          adventurer_id: aid,
          slot: free,
          item_name: row.item_name,
          quantity: 1,
          gp_value: 0,
          created_at: now(),
        });
      }
    }
    belt.delete(row.id);
  }

  if (equip?.type === "hand" && incomingEq) {
    const slot = equip.slot;
    if (!isHand(slot)) throw new HttpError(400, "Items can only be equipped to the Main Hand or Off Hand");
    const slotField = SLOT_FIELD[slot as string];
    if (adventurer[slotField]) throw new HttpError(400, `Your ${slot} slot is already occupied`);
    let equipped: Row;
    if (incomingEq.armor_template_id) {
      const armor = ref("armor").get(incomingEq.armor_template_id);
      if (!armor) throw new HttpError(404, "Armor not found");
      if (armor.as_type !== "shield" || slot !== "Off Hand")
        throw new HttpError(400, "Only weapons and shields can be equipped in combat");
      equipped = newEquippedItem({
        adventurer_id: aid,
        armor_template_id: armor.id,
        slot,
        damage_tracks: incomingEq.damage_tracks || 0,
        mods: incomingEq.mods ?? null,
      });
    } else {
      const weapon = ref("weapons").get(incomingEq.weapon_template_id);
      if (!weapon) throw new HttpError(404, "Weapon not found");
      if (!weapon.one_handed) {
        if (slot !== "Main Hand")
          throw new HttpError(400, "Two-handed weapons can only be equipped in the Main Hand slot");
        if (adventurer.armor_off_hand_id)
          throw new HttpError(400, "Two-handed weapons require the Off Hand slot to be empty");
      }
      equipped = newEquippedItem({
        adventurer_id: aid,
        weapon_template_id: weapon.id,
        slot,
        damage_tracks: incomingEq.damage_tracks || 0,
        mods: incomingEq.mods ?? null,
      });
    }
    adventurer[slotField] = equipped.id;
  } else if (equip?.type === "belt" && incomingItemName) {
    const slot = equip.slot as number;
    if (!Number.isInteger(slot) || slot < 1 || slot > 5) throw new HttpError(400, "Belt slot must be 1-5");
    if (belt.find((b) => b.adventurer_id === aid && b.slot === slot))
      throw new HttpError(400, `Belt slot ${slot} is already occupied`);
    belt.insert({
      id: uuid(),
      adventurer_id: aid,
      slot,
      item_name: incomingItemName,
      created_at: now(),
    });
  }

  return buildAdventurerResponse(adventurer);
});

function equippedForSlot(adventurer: Row, slot: string): { slotField: string; equipped: Row } {
  if (!ARMOR_SLOTS.includes(slot)) throw new HttpError(400, `Invalid slot: ${slot}`);
  const slotField = SLOT_FIELD[slot];
  const equippedId = adventurer[slotField];
  if (!equippedId) throw new HttpError(404, "No item equipped in that slot");
  const equipped = table("equipped_items").get(equippedId);
  if (!equipped) throw new HttpError(404, "Equipped item not found");
  return { slotField, equipped };
}

// DELETE {adventurer_id}/equipment/{slot} -> sell
r.delete("{adventurer_id}/equipment/{slot}", ({ params }) => {
  const adventurer = findAdventurer(params.adventurer_id);
  const { slotField, equipped } = equippedForSlot(adventurer, params.slot as string);

  const damageTracks = equipped.damage_tracks || 0;
  let goldValue = 0;
  if (equipped.armor_template_id) {
    const armor = ref("armor").get(equipped.armor_template_id);
    if (armor) {
      const c = modCosts(armor, readMods(equipped.mods));
      goldValue = Math.max(0, c.gold_cost - damageTracks * c.fix_cost);
    }
  } else if (equipped.weapon_template_id) {
    const weapon = ref("weapons").get(equipped.weapon_template_id);
    if (weapon) {
      const c = modCosts(weapon, readMods(equipped.mods));
      goldValue = Math.max(0, c.gold_cost - damageTracks * c.fix_cost);
    }
  }

  adventurer[slotField] = null;
  table("equipped_items").delete(equipped.id);
  adventurer.gold += goldValue;
  journalRecord(adventurer, "sell", { item: "a piece of gear", gold: goldValue });
  return buildAdventurerResponse(adventurer);
});

// POST {adventurer_id}/equipment/{slot}/repair
r.post("{adventurer_id}/equipment/{slot}/repair", ({ params, body }) => {
  const o = bodyObj(body);
  const pips = getInt(o, "pips_to_remove", { min: 1 }) as number;

  const adventurer = findAdventurer(params.adventurer_id);
  const { equipped } = equippedForSlot(adventurer, params.slot as string);

  let fixCost = 0;
  if (equipped.armor_template_id) {
    const armor = ref("armor").get(equipped.armor_template_id);
    if (armor) fixCost = modCosts(armor, readMods(equipped.mods)).fix_cost;
  } else if (equipped.weapon_template_id) {
    const weapon = ref("weapons").get(equipped.weapon_template_id);
    if (weapon) fixCost = modCosts(weapon, readMods(equipped.mods)).fix_cost;
  }

  adventurer.gold -= fixCost * pips;
  const currentDamage = equipped.damage_tracks || 0;
  equipped.damage_tracks = Math.max(0, currentDamage - pips);
  return buildAdventurerResponse(adventurer);
});

// POST {adventurer_id}/train
r.post("{adventurer_id}/train", ({ params, body }) => {
  const o = bodyObj(body);
  const skillEntries = (getList(o, "skill_entries", true) ?? []).map((e) => {
    const eo = e as Row;
    if (typeof e !== "object" || e === null) bad("skill_entries: Input should be a valid dictionary");
    return { skill: getStr(eo, "skill") as string, pips: getInt(eo, "pips", { min: 1 }) as number };
  });
  const charEntries = (getList(o, "char_entries", true) ?? []).map((e) => {
    const eo = e as Row;
    if (typeof e !== "object" || e === null) bad("char_entries: Input should be a valid dictionary");
    return { characteristic: getStr(eo, "characteristic") as string, pips: getInt(eo, "pips", { min: 1 }) as number };
  });
  const hpPips = getInt(o, "hp_pips", { min: 0, default: 0 }) as number;

  const adventurer = findAdventurer(params.adventurer_id);

  const skillPips = skillEntries.reduce((s, e) => s + e.pips, 0);
  const charPips = charEntries.reduce((s, e) => s + e.pips, 0);
  const totalPips = skillPips + charPips + hpPips;
  if (totalPips === 0) throw new HttpError(400, "No training selected");
  if (totalPips > adventurer.reputation)
    throw new HttpError(400, `Total pips (${totalPips}) exceeds REP (${adventurer.reputation})`);

  const totalCost = skillPips * 200 + charPips * 2000 + hpPips * 20000;
  if (adventurer.gold < totalCost) throw new HttpError(400, "Not enough gold");

  for (const entry of skillEntries) {
    if (!SKILLS.includes(entry.skill)) throw new HttpError(400, `Unknown skill: ${entry.skill}`);
    const advSkill = table("adventurer_skills").find(
      (s) => s.adventurer_id === adventurer.id && s.skill === entry.skill,
    );
    if (!advSkill) throw new HttpError(404, `Skill ${entry.skill} not found on this adventurer`);
    advSkill.experience_tracks = Math.min(10, advSkill.experience_tracks + entry.pips);
  }

  for (const entry of charEntries) {
    if (entry.characteristic === "strength") {
      adventurer.strength_experience_tracks = Math.min(10, adventurer.strength_experience_tracks + entry.pips);
    } else if (entry.characteristic === "dexterity") {
      adventurer.dexterity_experience_tracks = Math.min(10, adventurer.dexterity_experience_tracks + entry.pips);
    } else if (entry.characteristic === "intelligence") {
      adventurer.intelligence_experience_tracks = Math.min(
        10,
        adventurer.intelligence_experience_tracks + entry.pips,
      );
    } else {
      throw new HttpError(400, `Unknown characteristic: ${entry.characteristic}`);
    }
  }

  if (hpPips > 0) {
    adventurer.health_points += hpPips;
    adventurer.health_points_adjusted += hpPips;
  }

  adventurer.gold -= totalCost;
  const trained = [
    ...skillEntries.map((e) => String(e.skill).toLowerCase()),
    ...charEntries.map((e) => String(e.characteristic)),
    ...(hpPips > 0 ? ["health"] : []),
  ];
  journalRecord(adventurer, "train", { what: trained.join(", ") });
  return buildAdventurerResponse(adventurer);
});

// POST {adventurer_id}/buy-market-items
r.post("{adventurer_id}/buy-market-items", ({ params, body }) => {
  const o = bodyObj(body);
  const purchases = (getList(o, "purchases") as unknown[]).map((p) => {
    if (typeof p !== "object" || p === null || Array.isArray(p)) bad("purchases: Input should be a valid dictionary");
    const po = p as Row;
    return {
      table: getStr(po, "table") as string,
      item_id: getInt(po, "item_id") as number,
      gold_cost: getInt(po, "gold_cost", { min: 0 }) as number,
    };
  });

  const adventurer = findAdventurer(params.adventurer_id);
  const adventurerId = adventurer.id as string;

  const totalCost = purchases.reduce((s, p) => s + p.gold_cost, 0);
  if (adventurer.gold < totalCost) throw new HttpError(400, "Not enough gold");

  const occupiedBp = new Set<number>(
    table("equipment_backpack_items")
      .filter((i) => i.adventurer_id === adventurerId)
      .map((i) => i.slot),
  );
  const occupiedBelt = new Set<number>(
    table("belt_items")
      .filter((i) => i.adventurer_id === adventurerId)
      .map((i) => i.slot),
  );
  const firstFree = (occupied: Set<number>, max: number): number | null => {
    for (let s = 1; s <= max; s++) if (!occupied.has(s)) return s;
    return null;
  };

  for (const purchase of purchases) {
    if (purchase.table === "A") {
      const armor = ref("armor").get(purchase.item_id);
      if (!armor) throw new HttpError(404, `Armor ${purchase.item_id} not found`);
      const bpSlot = firstFree(occupiedBp, 10);
      if (bpSlot === null) throw new HttpError(400, `No free equipment backpack slot for ${armor.name}`);
      table("equipment_backpack_items").insert({
        id: uuid(),
        adventurer_id: adventurerId,
        slot: bpSlot,
        armor_template_id: armor.id,
        weapon_template_id: null,
        damage_tracks: 0,
        created_at: now(),
      });
      occupiedBp.add(bpSlot);
    } else if (purchase.table === "W") {
      const weapon = ref("weapons").get(purchase.item_id);
      if (!weapon) throw new HttpError(404, `Weapon ${purchase.item_id} not found`);
      const bpSlot = firstFree(occupiedBp, 10);
      if (bpSlot === null) throw new HttpError(400, `No free equipment backpack slot for ${weapon.name}`);
      table("equipment_backpack_items").insert({
        id: uuid(),
        adventurer_id: adventurerId,
        slot: bpSlot,
        armor_template_id: null,
        weapon_template_id: weapon.id,
        damage_tracks: 0,
        created_at: now(),
      });
      occupiedBp.add(bpSlot);
    } else if (purchase.table === "TA" || purchase.table === "TB" || purchase.table === "TC") {
      const refName = purchase.table === "TA" ? "treasure_a" : purchase.table === "TB" ? "treasure_b" : "treasure_c";
      const treasure = ref(refName).get(purchase.item_id);
      if (!treasure) throw new HttpError(404, `Treasure item ${purchase.item_id} not found`);
      const isConsumable = !!treasure.apply_to || !!(treasure.modifier && treasure.modifier !== 0);
      if (isConsumable) {
        const beltSlot = firstFree(occupiedBelt, 5);
        if (beltSlot === null) throw new HttpError(400, `No free belt slot for ${treasure.treasure_name}`);
        table("belt_items").insert({
          id: uuid(),
          adventurer_id: adventurerId,
          slot: beltSlot,
          item_name: treasure.treasure_name,
          created_at: now(),
        });
        occupiedBelt.add(beltSlot);
      }
    } else {
      throw new HttpError(400, `Unknown table: ${purchase.table}`);
    }
  }

  adventurer.gold -= totalCost;
  return buildAdventurerResponse(adventurer);
});

// POST {adventurer_id}/buy-needed
r.post("{adventurer_id}/buy-needed", ({ params, body }) => {
  const o = bodyObj(body);
  const purchases = (getList(o, "purchases") as unknown[]).map((p) => {
    if (typeof p !== "object" || p === null || Array.isArray(p)) bad("purchases: Input should be a valid dictionary");
    const po = p as Row;
    return {
      needed_id: getInt(po, "needed_id") as number,
      quantity: getInt(po, "quantity", { min: 1 }) as number,
    };
  });

  const adventurer = findAdventurer(params.adventurer_id);
  const adventurerId = adventurer.id as string;

  const totalQuantity = purchases.reduce((s, p) => s + p.quantity, 0);
  const maxAllowed = 20 + (adventurer.reputation || 0);
  if (totalQuantity > maxAllowed)
    throw new HttpError(400, `Total quantity ${totalQuantity} exceeds allowed limit of ${maxAllowed}`);

  const neededItems = new Map<number, Row>();
  for (const purchase of purchases) {
    const needed = ref("needed").get(purchase.needed_id);
    if (!needed) throw new HttpError(404, `Needed item ${purchase.needed_id} not found`);
    neededItems.set(purchase.needed_id, needed);
  }

  const totalCost = purchases.reduce(
    (s, p) => s + (neededItems.get(p.needed_id) as Row).gold_value * p.quantity,
    0,
  );
  if (adventurer.gold < totalCost) throw new HttpError(400, "Not enough gold");

  const occupied = new Set<number>(
    table("belt_items")
      .filter((b) => b.adventurer_id === adventurerId)
      .map((b) => b.slot),
  );

  for (const purchase of purchases) {
    const needed = neededItems.get(purchase.needed_id) as Row;
    const effects: Row[] = needed.details_effects || [];

    // NOTE: the reference JSON carries explicit nulls for absent keys, whereas the
    // DB rows only had the keys that applied, so "key in effect" == "value != null".
    let hasResource = false;
    for (const effect of effects) {
      if (effect.picks != null) {
        adventurer.picks_count = (adventurer.picks_count || 0) + purchase.quantity * effect.picks;
        hasResource = true;
      }
      if (effect.food != null) {
        adventurer.food_count = (adventurer.food_count || 0) + purchase.quantity * effect.food;
        hasResource = true;
      }
      if (effect.oil != null) {
        adventurer.oil_count = (adventurer.oil_count || 0) + purchase.quantity * effect.oil;
        hasResource = true;
      }
    }

    if (!hasResource) {
      for (let i = 0; i < purchase.quantity; i++) {
        let nextSlot: number | null = null;
        for (let slotNum = 1; slotNum <= 5; slotNum++) {
          if (!occupied.has(slotNum)) {
            nextSlot = slotNum;
            break;
          }
        }
        if (nextSlot === null) throw new HttpError(400, `No belt slots available for ${needed.item_name}`);
        table("belt_items").insert({
          id: uuid(),
          adventurer_id: adventurerId,
          slot: nextSlot,
          item_name: needed.item_name,
          created_at: now(),
        });
        occupied.add(nextSlot);
      }
    }
  }

  adventurer.gold -= totalCost;
  return buildAdventurerResponse(adventurer);
});

// POST {adventurer_id}/belt-items
r.post("{adventurer_id}/belt-items", ({ params, body }) => {
  const o = bodyObj(body);
  const slot = getInt(o, "slot", { min: 1, max: 5 }) as number;
  const itemName = getStr(o, "item_name") as string;

  const adventurer = findAdventurer(params.adventurer_id);
  const beltItem = table("belt_items").insert({
    id: uuid(),
    adventurer_id: adventurer.id,
    slot,
    item_name: itemName,
    created_at: now(),
  });
  return {
    id: beltItem.id,
    slot: beltItem.slot,
    item_name: beltItem.item_name,
    d10_range: D10_RANGES[beltItem.slot] ?? "",
  };
});

// PUT {adventurer_id}/belt-items/{item_id}
r.put("{adventurer_id}/belt-items/{item_id}", ({ params, body }) => {
  const o = bodyObj(body);
  const slot = getInt(o, "slot", { min: 1, max: 5 }) as number;

  const beltItem = table("belt_items").find(
    (b) => b.id === params.item_id && b.adventurer_id === params.adventurer_id,
  );
  if (!beltItem) throw new HttpError(404, "Belt item not found");
  beltItem.slot = slot;
  return {
    id: beltItem.id,
    slot: beltItem.slot,
    item_name: beltItem.item_name,
    d10_range: D10_RANGES[beltItem.slot] ?? "",
  };
});

// DELETE {adventurer_id}/belt-items/{item_id}
r.delete("{adventurer_id}/belt-items/{item_id}", ({ params }) => {
  const beltItem = table("belt_items").find(
    (b) => b.id === params.item_id && b.adventurer_id === params.adventurer_id,
  );
  if (!beltItem) throw new HttpError(404, "Belt item not found");
  table("belt_items").delete(beltItem.id);
  return { message: "Belt item removed successfully" };
});

// POST {adventurer_id}/belt-check
r.post("{adventurer_id}/belt-check", ({ params, body }) => {
  // The body is optional (defaults to an empty BeltCheckRequest)
  const o: Row = body === undefined || body === null ? {} : bodyObj(body);
  const rollOverride = getInt(o, "roll_override", { min: 1, max: 10, optional: true });

  const adventurer = findAdventurer(params.adventurer_id);
  return executeBeltCheck(adventurer.id, rollOverride);
});

// PATCH {adventurer_id}/hp
r.patch("{adventurer_id}/hp", ({ params, body }) => {
  const o = bodyObj(body);
  const adjustment = getInt(o, "adjustment") as number;

  const adventurer = findAdventurer(params.adventurer_id);
  let newHp = adventurer.health_points_adjusted + adjustment;
  newHp = Math.max(0, Math.min(newHp, adventurer.health_points));
  adventurer.health_points_adjusted = newHp;
  return buildAdventurerResponse(adventurer);
});


// --- Drinking potions, brews and elixirs -----------------------------------------

/** Removes one of an item from the Item Backpack slot (standard or found-in-play). */
function takeFromItemBackpack(adventurerId: string, slot: number): string {
  const tmpl = table("item_backpack_slots").find((s) => s.adventurer_id === adventurerId && s.slot === slot);
  const custom = tmpl
    ? undefined
    : table("custom_item_slots").find((s) => s.adventurer_id === adventurerId && s.slot === slot);
  const row = tmpl ?? custom;
  if (!row) throw new HttpError(404, "No item in that slot");
  const name: string = tmpl ? ref("items").get(tmpl.item_template_id)?.name : custom!.item_name;
  if ((row.quantity ?? 1) > 1) row.quantity -= 1;
  else if (tmpl) table("item_backpack_slots").delete(tmpl.id);
  else table("custom_item_slots").delete(custom!.id);
  return name;
}

// POST {adventurer_id}/use-item   { source: "belt", belt_item_id } | { source: "backpack", slot }
r.post("{adventurer_id}/use-item", ({ params, body }) => {
  const o = bodyObj(body);
  const adv = findAdventurer(params.adventurer_id);
  const aid = adv.id as string;

  let name: string;
  if (o.source === "belt") {
    const belt = table("belt_items").find((b) => b.id === o.belt_item_id && b.adventurer_id === aid);
    if (!belt) throw new HttpError(404, "Belt item not found");
    name = belt.item_name;
  } else if (o.source === "backpack") {
    const slot = o.slot as number;
    const t = table("item_backpack_slots").find((s) => s.adventurer_id === aid && s.slot === slot);
    const c = t ? undefined : table("custom_item_slots").find((s) => s.adventurer_id === aid && s.slot === slot);
    if (!t && !c) throw new HttpError(404, "No item in that slot");
    name = t ? ref("items").get(t.item_template_id)?.name : c!.item_name;
  } else {
    throw new HttpError(400, "source must be 'belt' or 'backpack'");
  }

  const effect = parseConsumable(describeItem(name));
  if (!effect) throw new HttpError(400, `${name} can't be drunk or used.`);

  let message: string;
  switch (effect.type) {
    case "heal": {
      const cur = adv.health_points_adjusted ?? 0;
      const next = Math.min(adv.health_points ?? cur, cur + effect.n);
      adv.health_points_adjusted = next;
      message = next > cur ? `restored ${next - cur} HP` : "you had no HP to restore";
      break;
    }
    case "poison": {
      const cur = adv.poison_count ?? 0;
      adv.poison_count = Math.max(0, cur - effect.n);
      message = `removed ${cur - adv.poison_count} Poison pip(s)`;
      break;
    }
    case "disease": {
      const cur = adv.disease_count ?? 0;
      adv.disease_count = Math.max(0, cur - effect.n);
      message = `removed ${cur - adv.disease_count} Disease pip(s)`;
      break;
    }
    case "fate":
      adv.fate = (adv.fate ?? 0) + effect.n;
      message = `gained ${effect.n} Fate Point(s)`;
      break;
    case "life":
      adv.life = (adv.life ?? 0) + effect.n;
      message = `gained ${effect.n} Life point(s)`;
      break;
    case "primary":
      if (effect.stat === "health") {
        adv.health_points = (adv.health_points ?? 0) + effect.n;
        adv.health_points_adjusted = (adv.health_points_adjusted ?? 0) + effect.n;
        message = `Primary HP +${effect.n}`;
      } else {
        adv[effect.stat] = Math.min(80, (adv[effect.stat] ?? 0) + effect.n);
        adv.primary_characteristic = setPrimaryCharacteristic({
          strength: adv.strength,
          dexterity: adv.dexterity,
          intelligence: adv.intelligence,
          primary_characteristic: adv.primary_characteristic,
        } as Chars).primary_characteristic;
        message = `Primary ${effect.stat} +${effect.n}`;
      }
      break;
    case "effect": {
      const list: ActiveEffect[] = [...((adv.active_effects as ActiveEffect[] | undefined) ?? [])];
      list.push({ id: uuid(), kind: effect.kind, stat: effect.stat, value: effect.value, name, until: effect.until });
      adv.active_effects = list;
      message = `active ${effect.until}`;
      break;
    }
  }

  // Use it up
  if (o.source === "belt") table("belt_items").delete(o.belt_item_id as string);
  else takeFromItemBackpack(aid, o.slot as number);

  journalRecord(adv, "potion", { message: `${name}: ${message}.` });
  return { message: `${name}: ${message}.`, adventurer: buildAdventurerResponse(adv) };
});

// POST {adventurer_id}/effects/consume   { kinds?: string[], id?: string }
// Used up by play (a roll was made) or dismissed by hand.
r.post("{adventurer_id}/effects/consume", ({ params, body }) => {
  const o = bodyObj(body);
  const adv = findAdventurer(params.adventurer_id);
  const kinds = Array.isArray(o.kinds) ? (o.kinds as string[]) : [];
  const list = ((adv.active_effects as ActiveEffect[] | undefined) ?? []).filter(
    (e) => !(kinds.includes(e.kind) || e.id === o.id),
  );
  adv.active_effects = list;
  return buildAdventurerResponse(adv);
});
