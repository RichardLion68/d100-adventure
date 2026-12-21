/**
 * Modifiers on a piece of found gear (Finer / Greater / Superior prefixes and Legends).
 * They are stored as an optional `mods` object on equipment-backpack and equipped rows, so the
 * base armor/weapon template stays untouched and old saves keep working.
 */
export interface GearLegend {
  /** Legend name with the item filled in, e.g. "Broadsword of the Spider". Empty for a spell imbue. */
  name: string;
  adjustment_number: number;
  adjustment_value: string;
  gp_value: number;
  fix_cost: number;
}

export interface GearMods {
  /** "Finer" | "Greater" | "Superior" */
  prefix?: string;
  /** Spell suffix for a spell-imbued item, e.g. "Fire Ball" -> "Great Sword of Fire Ball" */
  suffix?: string;
  /** Extra weapon Dmg */
  dmg?: number;
  /** Extra armor Def */
  def?: number;
  legend?: GearLegend;
}

type Costed = { gold_cost?: unknown; fix_cost?: unknown };

const round1 = (n: number) => Math.round(n * 10) / 10;

export function readMods(v: unknown): GearMods | null {
  if (!v || typeof v !== "object") return null;
  return v as GearMods;
}

export function modName(base: string, mods: GearMods | null | undefined): string {
  base = base.trim();
  if (!mods) return base;
  let name = base;
  if (mods.legend?.name) name = mods.legend.name;
  if (mods.prefix) name = `${mods.prefix} ${name}`;
  if (mods.suffix) name = `${name} of ${mods.suffix}`;
  return name;
}

const legendIs = (mods: GearMods | null | undefined, kind: string) =>
  mods?.legend && mods.legend.adjustment_value === kind ? mods.legend.adjustment_number : 0;

/** Weapon Dmg modifier including the item's bonuses. */
export function modDmg(base: number, mods: GearMods | null | undefined): number {
  return base + (mods?.dmg ?? 0) + legendIs(mods, "damage");
}

/** Armor / shield Def value including the item's bonuses. */
export function modDef(base: number, mods: GearMods | null | undefined): number {
  return round1(base + (mods?.def ?? 0) + legendIs(mods, "defense"));
}

const SHORT: Record<string, string> = {
  damage: "Dmg",
  defense: "Def",
  strength: "Str",
  dexterity: "Dex",
  intelligence: "Int",
  health_points: "HP",
};

/** Human-readable bonus list, e.g. "+2 Dmg", "+5 Dex". Empty when there is nothing to show. */
export function modText(mods: GearMods | null | undefined): string {
  if (!mods) return "";
  const parts: string[] = [];
  if (mods.dmg) parts.push(`+${mods.dmg} Dmg`);
  if (mods.def) parts.push(`+${mods.def} Def`);
  const l = mods.legend;
  if (l && l.adjustment_number && SHORT[l.adjustment_value]) {
    parts.push(`+${l.adjustment_number} ${SHORT[l.adjustment_value]}`);
  }
  if (mods.suffix) parts.push(`Spell: ${mods.suffix}`);
  return parts.join(", ");
}

/** Gold value and repair cost; a Legend's value replaces the base item's. */
export function modCosts(t: Costed, mods: GearMods | null | undefined) {
  if (mods?.legend) return { gold_cost: mods.legend.gp_value, fix_cost: mods.legend.fix_cost };
  return { gold_cost: t.gold_cost as number, fix_cost: t.fix_cost as number };
}

export interface CharBonuses {
  strength: number;
  dexterity: number;
  intelligence: number;
  health_points: number;
}

const CHAR_KEY: Record<string, keyof CharBonuses> = {
  strength: "strength",
  dexterity: "dexterity",
  intelligence: "intelligence",
  health_points: "health_points",
};

/** Str / Dex / Int / HP bonuses from the Legends on equipped gear. */
export function legendCharBonuses(equippedRows: { mods?: unknown }[]): CharBonuses {
  const total: CharBonuses = { strength: 0, dexterity: 0, intelligence: 0, health_points: 0 };
  for (const row of equippedRows) {
    const l = readMods(row.mods)?.legend;
    const key = l ? CHAR_KEY[l.adjustment_value] : undefined;
    if (l && key) total[key] += l.adjustment_number;
  }
  return total;
}
