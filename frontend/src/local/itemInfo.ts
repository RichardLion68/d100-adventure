import { ref } from "./store";
import { describeItem, parseConsumable, type Consumable } from "./consumables";

export interface ItemInfoData {
  /** Short heading lines, e.g. "Weapon · Melee · One-handed". */
  kind?: string;
  /** Flavour / rules description. */
  description?: string;
  /** What the item does for the adventurer (benefits, effects). */
  benefits: string[];
  /** Other facts (value, repair cost). */
  facts: string[];
}

const STAT_LABEL: Record<string, string> = {
  strength: "Strength",
  dexterity: "Dexterity",
  intelligence: "Intelligence",
  health: "Health Points",
  health_points: "Health Points",
  damage: "Dmg",
  defense: "Def",
};
const stat = (s: string) => STAT_LABEL[s] ?? s;
const norm = (s: string) => s.trim().toLowerCase();
const titleCase = (s: string) => s.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
const PREFIX_BONUS: Record<string, number> = { Finer: 1, Greater: 2, Superior: 3 };
const PREFIX_DEF: Record<string, number> = { Finer: 0.2, Greater: 0.4, Superior: 0.6 };

function effectText(c: Consumable): string {
  switch (c.type) {
    case "heal":
      return `Restores up to ${c.n} lost HP.`;
    case "poison":
      return `Removes up to ${c.n} shaded pips from the Poison Track.`;
    case "disease":
      return `Removes up to ${c.n} shaded pips from the Disease Track.`;
    case "fate":
      return `Grants ${c.n} Fate Point${c.n === 1 ? "" : "s"}.`;
    case "life":
      return `Grants ${c.n} Life point${c.n === 1 ? "" : "s"}.`;
    case "primary":
      return `Permanently raises your Primary ${stat(c.stat)} by ${c.n}.`;
    case "effect":
      switch (c.kind) {
        case "stat_time":
          return `+${c.value} ${stat(c.stat ?? "")} until the Time Track next advances.`;
        case "stat_roll":
          return `+${c.value} ${stat(c.stat ?? "")} on your next d100 roll.`;
        case "dmg":
          return `+${c.value} Dmg on your next damage roll.`;
        case "monster_def":
          return `+${c.value} Def against a monster's next damage roll.`;
        case "table_roll":
          return `+${c.value} to your next roll on a table.`;
      }
  }
  return "";
}

function legendText(l: Record<string, unknown>) {
  if (l.special_effect === "spell_imbue") return "Imbued with a spell.";
  return `+${l.adjustment_number} ${stat(String(l.adjustment_value))} while equipped.`;
}

function gearInfo(raw: string): ItemInfoData | null {
  let name = raw.trim();
  let prefix: string | undefined;
  const pm = name.match(/^(Finer|Greater|Superior)\s+(.*)$/);
  if (pm) {
    prefix = pm[1];
    name = pm[2];
  }
  const cands = [
    ...ref("weapons").all().map((t) => ({ w: true, t, base: String(t.name).trim() })),
    ...ref("armor").all().map((t) => ({ w: false, t, base: String(t.name).trim() })),
  ].sort((a, b) => b.base.length - a.base.length);
  const hit = cands.find((c) => name === c.base || name.startsWith(`${c.base} of `));
  if (!hit) return null;

  const info: ItemInfoData = { description: hit.t.description, benefits: [], facts: [] };
  if (hit.w) {
    const dmg = hit.t.damage_modifier as number;
    info.kind = `Weapon · ${titleCase(String(hit.t.combat_type))} · ${hit.t.one_handed ? "One-handed" : "Two-handed"}`;
    info.benefits.push(`Dmg modifier ${dmg >= 0 ? "+" : ""}${dmg} on your damage rolls.`);
    if (prefix) info.benefits.push(`${prefix}: +${PREFIX_BONUS[prefix]} Dmg.`);
  } else {
    const shield = hit.t.as_type === "shield";
    info.kind = `${shield ? "Shield" : "Armor"} · ${hit.t.slot}`;
    info.benefits.push(
      `${shield ? "Shield value" : "Defense"} ${hit.t.as_value}: reduces damage taken at that location.`,
    );
    if (prefix) info.benefits.push(`${prefix}: +${PREFIX_DEF[prefix]} Def.`);
  }
  let gold = hit.t.gold_cost as number;
  let fix = hit.t.fix_cost as number;

  const rest = name.slice(hit.base.length).trim();
  if (rest) {
    const legend = ref("legends").find((l) => String(l.legends_name).replace(/^LEGEND/, "").trim() === rest);
    if (legend) {
      info.benefits.push(`${String(legend.legends_name).replace(/^LEGEND/, "Legend")}: ${legendText(legend)}`);
      gold = legend.gp_value;
      fix = legend.fix_cost;
    } else if (rest.startsWith("of ")) {
      info.benefits.push(`Imbued with the spell ${rest.slice(3)}.`);
    }
  }
  info.facts.push(`Value ${gold} gp · Repair ${fix} gp per damage track`);
  return info;
}

function spellInfo(spellName: string): string | null {
  const s = ref("spells").find((r) => norm(r.spell_name) === norm(spellName));
  return s ? `${titleCase(s.spell_name)} — ${s.spell_description} (Cost: ${s.cost_text})` : null;
}

/** Looks up everything the game knows about an item, by its displayed name. */
export function itemInfo(rawName: string): ItemInfoData {
  const name = rawName.trim();
  const n = norm(name);
  const done = (i: ItemInfoData) => i;

  // Weapons and armor (with Finer / Greater / Superior, Legends, spell imbues)
  const gear = gearInfo(name);
  if (gear) return done(gear);

  const info: ItemInfoData = { benefits: [], facts: [] };
  const desc = describeItem(name);
  const consumable = parseConsumable(desc);
  if (consumable) info.benefits.push(`When drunk: ${effectText(consumable)}`);

  let m: RegExpMatchArray | null;
  // Scrolls, torn pages and Spell Books
  if ((m = name.match(/^Scroll of (.+)$/i))) {
    info.kind = "Scroll · one use";
    const s = spellInfo(m[1]);
    if (s) info.description = s;
    info.benefits.push("Use once with a Cast Scroll test to cast this spell; the scroll is then used up.");
    return info;
  }
  if ((m = name.match(/^Spell: (.+)$/i))) {
    info.kind = "Spell";
    const s = spellInfo(m[1]);
    if (s) info.description = s;
    return info;
  }
  if ((m = name.match(/^Spell Book: (.+)$/i))) {
    info.kind = "Spell Book";
    info.description = m[1]
      .split(",")
      .map((x) => spellInfo(x.trim()) ?? x.trim())
      .join("\n");
    info.benefits.push("Teaches these spells to a spell caster.");
    return info;
  }

  // Legendary jewelry: "Ring of the Bear (+5 Str)" / "Necklace of FIRE BALL"
  if ((m = name.match(/^(Ring|Necklace) of (.+?)(?: \(([^)]*)\))?$/i))) {
    info.kind = `Legendary ${titleCase(m[1])}`;
    const legend = ref("legends").find(
      (l) => norm(String(l.legends_name).replace(/^LEGEND/, "")) === norm(`of ${m![2]}`),
    );
    if (legend) info.benefits.push(legendText(legend));
    else {
      const s = spellInfo(m[2]);
      if (s) info.benefits.push(`Imbued with ${s}`);
    }
    info.facts.push("Kept in the Item Backpack; its bonus is not applied automatically.");
    return info;
  }

  const item = ref("items").find((r) => norm(r.name) === n);
  if (item) {
    info.description = String(item.description).replace(/\bgaint\b/gi, "gain");
    info.facts.push(`Value ${item.gold_value} gp`);
    if (item.modifier_number && item.modified_area && !consumable)
      info.benefits.push(`+${item.modifier_number} ${stat(item.modified_area)}.`);
    return info;
  }
  const need = ref("needed").find((r) => norm(r.item_name) === n);
  if (need) {
    info.description = need.details;
    info.facts.push(`Value ${need.gold_value} gp`);
    return info;
  }
  for (const t of ["treasure_a", "treasure_b", "treasure_c"] as const) {
    const row = ref(t).find((r) => norm(r.treasure_name) === n);
    if (row) {
      info.description = String(row.treasure_description).replace(/\bgaint\b/gi, "gain");
      info.facts.push(`Value ${row.gp_value} gp`);
      return info;
    }
  }
  for (const t of ["parts_1", "parts_2", "parts_3", "parts_4"] as const) {
    const row = ref(t).find((r) => norm(r.part_name) === n);
    if (row) {
      info.kind = "Monster part";
      info.description = row.part_description;
      info.facts.push(`Value ${row.gp_value} gp`);
      return info;
    }
  }

  if (consumable) return info;
  info.description = "No further description is available for this item.";
  return info;
}
