/**
 * Potions, brews and elixirs: what drinking one does.
 * Effects are read from the item descriptions in the Items and Treasure tables.
 */
import { ref } from "./store";

export type TempKind = "stat_time" | "stat_roll" | "dmg" | "monster_def" | "table_roll";
export type StatName = "strength" | "dexterity" | "intelligence";

/** A lasting effect from a potion or brew, kept on the adventurer until it is used up. */
export interface ActiveEffect {
  id: string;
  kind: TempKind;
  stat?: StatName;
  value: number;
  name: string;
  /** Plain-language reminder of when it ends. */
  until: string;
}

export type Consumable =
  | { type: "heal" | "poison" | "disease" | "fate" | "life"; n: number }
  | { type: "primary"; stat: StatName | "health"; n: number }
  | { type: "effect"; kind: TempKind; stat?: StatName; value: number; until: string };

const STAT: Record<string, StatName> = { str: "strength", dex: "dexterity", int: "intelligence" };
const statOf = (s: string): StatName => STAT[s.slice(0, 3).toLowerCase()];

const norm = (s: string) => s.trim().toLowerCase();

/** Looks the item's description up in the Items and Treasure tables. */
export function describeItem(name: string): string | undefined {
  const n = norm(name);
  const it = ref("items").find((t) => norm(t.name) === n);
  if (it) return it.description;
  for (const t of ["treasure_a", "treasure_b", "treasure_c"] as const) {
    const row = ref(t).find((r) => norm(r.treasure_name) === n);
    if (row) return row.treasure_description;
  }
  const need = ref("needed").find((r) => norm(r.item_name) === n);
  if (need) return need.details;
  return undefined;
}

export function parseConsumable(desc: string | undefined): Consumable | null {
  if (!desc) return null;
  let m: RegExpMatchArray | null;
  if ((m = desc.match(/restore up to (\d+) lost HP/i))) return { type: "heal", n: +m[1] };
  if ((m = desc.match(/remove up to (\d+) shaded pips on the Poison/i))) return { type: "poison", n: +m[1] };
  if ((m = desc.match(/remove up to (\d+) shaded pips on the Disease/i))) return { type: "disease", n: +m[1] };
  if ((m = desc.match(/gain (\d+) Fate Points?/i))) return { type: "fate", n: +m[1] };
  if ((m = desc.match(/gain (\d+) Life points?/i))) return { type: "life", n: +m[1] };
  if ((m = desc.match(/gai\w* (\d+) points? of Primary (Str\w*|Dex\w*|Int\w*|HP)/i))) {
    const s = m[2].toLowerCase();
    return { type: "primary", stat: s === "hp" ? "health" : statOf(s), n: +m[1] };
  }
  if ((m = desc.match(/\+(\d+) (Str|Dex|Int) until you next (?:shade|mark)/i)))
    return { type: "effect", kind: "stat_time", stat: statOf(m[2]), value: +m[1], until: "until the Time Track advances" };
  if ((m = desc.match(/\+(\d+) (Str|Dex|Int) to your next d100/i)))
    return { type: "effect", kind: "stat_roll", stat: statOf(m[2]), value: +m[1], until: "your next d100 roll" };
  if ((m = desc.match(/\+(\d+) Dmg to your next damage roll/i)))
    return { type: "effect", kind: "dmg", value: +m[1], until: "your next damage roll" };
  if ((m = desc.match(/\+(\d+) Def on a Monsters next/i)))
    return { type: "effect", kind: "monster_def", value: +m[1], until: "a monster's next damage roll" };
  if ((m = desc.match(/add \+(\d+) to a result when rolling on the next table/i)))
    return { type: "effect", kind: "table_roll", value: +m[1], until: "your next table roll" };
  return null;
}

export const isConsumable = (name: string) => parseConsumable(describeItem(name)) !== null;

/** Str / Dex / Int added by potions and brews that are still active. */
export function effectCharBonuses(effects: ActiveEffect[] | undefined) {
  const total = { strength: 0, dexterity: 0, intelligence: 0 };
  for (const e of effects ?? []) {
    if ((e.kind === "stat_time" || e.kind === "stat_roll") && e.stat) total[e.stat] += e.value;
  }
  return total;
}
