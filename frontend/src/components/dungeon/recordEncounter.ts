import { dungeonMapsApi, mapAreasApi } from "@/api/maps";

const FLED_NOTE = " — fled";

/**
 * Makes sure a finished fight is listed under Encounter on the dungeon tile.
 *
 * The encounter is normally added when it is rolled on the Dungeon page; this
 * covers every other way a fight starts. If the monster is already listed, that
 * entry is reused (and given a "— fled" note when the creature fled); otherwise
 * a new entry is appended beneath the existing ones (one entry per line).
 *
 * The tile is the one that already lists the monster, else the current location.
 * Resolves to true when a tile was updated, false when there is no suitable tile.
 */
export async function recordEncounter(
  adventurerId: string,
  monsterName: string,
  creatureFled: boolean,
): Promise<boolean> {
  const maps = await dungeonMapsApi.listForAdventurer(adventurerId);
  const name = monsterName.toLowerCase();
  const entriesOf = (ref: string | null) =>
    (ref ?? "").split("\n").filter((l) => l.trim() !== "");
  const isOpenEntry = (l: string) =>
    l.toLowerCase().includes(name) && !l.includes(FLED_NOTE);

  for (const summary of maps) {
    const map = await dungeonMapsApi.get(summary.id);
    const current = map.areas.find((a) => a.is_current_location);
    const holder = map.areas.find((a) =>
      entriesOf(a.encounter_ref).some(isOpenEntry),
    );
    const area = holder ?? current;
    if (!area) continue;

    const lines = entriesOf(area.encounter_ref);
    let idx = -1;
    lines.forEach((l, i) => {
      if (isOpenEntry(l)) idx = i;
    });
    if (idx >= 0) {
      if (!creatureFled) return true; // already listed, nothing to change
      lines[idx] += FLED_NOTE;
    } else {
      lines.push(creatureFled ? `${monsterName}${FLED_NOTE}` : monsterName);
    }

    await mapAreasApi.update(map.id, area.id, {
      encounter_ref: lines.join("\n"),
    });
    return true;
  }
  return false;
}

/**
 * Writes kill-table loot (e.g. "P2-58 Ear") into the Search Results of the tile where the fight
 * happened: the tile that lists the monster under Encounter, else the current location.
 * Entries already on the tile are not repeated. Resolves to true when a tile was updated.
 */
export async function recordLoot(
  adventurerId: string,
  monsterName: string,
  entries: string[],
): Promise<boolean> {
  if (entries.length === 0) return false;
  const maps = await dungeonMapsApi.listForAdventurer(adventurerId);
  const name = monsterName.toLowerCase();
  const linesOf = (ref: string | null) =>
    (ref ?? "").split("\n").filter((l) => l.trim() !== "");

  for (const summary of maps) {
    const map = await dungeonMapsApi.get(summary.id);
    const area =
      map.areas.find((a) =>
        linesOf(a.encounter_ref).some((l) => l.toLowerCase().includes(name)),
      ) ?? map.areas.find((a) => a.is_current_location);
    if (!area) continue;

    const lines = linesOf(area.find_ref);
    const added = entries.filter((e) => !lines.includes(e));
    if (added.length === 0) return true;
    await mapAreasApi.update(map.id, area.id, {
      find_ref: [...lines, ...added].join("\n"),
    });
    return true;
  }
  return false;
}
