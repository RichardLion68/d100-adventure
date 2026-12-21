/**
 * Read-only reference tables (armor, weapons, encounters, treasure, ...).
 * Replaces the simple GET-only FastAPI routers whose data was seeded into SQLite.
 */
import { HttpError } from "../http";
import { router } from "../router";
import { heroPaths, ref, type ReferenceTableName, type Row } from "../store";

const inRange = (r: Row, roll: number) => r.d100_min <= roll && r.d100_max >= roll;

function addReferenceRoutes(opts: {
  prefix: string;
  table: ReferenceTableName;
  /** Path of the "list all" route relative to the prefix ("" for the root route). */
  list: string;
  /** Prefix of the "get by id" route, e.g. "boosts" -> /boosts/{id} (default: none). */
  byId: string;
  label: string;
}) {
  const r = router(opts.prefix);
  const t = ref(opts.table);
  r.get("roll/{roll_value:int}", ({ params }) => {
    const roll = params.roll_value as number;
    const row = t.find((x) => inRange(x, roll));
    if (!row) throw new HttpError(404, `No ${opts.label} found for roll ${roll}`);
    return row;
  });
  r.get(opts.list, () => t.all());
  r.get(`${opts.byId}/{item_id:int}`.replace(/^\//, ""), ({ params }) => {
    const row = t.get(params.item_id as number);
    if (!row) throw new HttpError(404, `${opts.label} not found`);
    return row;
  });
}

// Routers where the list/by-id live at "" and "/{id}"
addReferenceRoutes({ prefix: "/armor", table: "armor", list: "", byId: "", label: "armor" });
addReferenceRoutes({ prefix: "/weapons", table: "weapons", list: "", byId: "", label: "weapon" });
addReferenceRoutes({ prefix: "/items", table: "items", list: "", byId: "", label: "item" });
addReferenceRoutes({ prefix: "/encounters", table: "encounters", list: "", byId: "", label: "encounter" });

// Routers where the list/by-id live at "/<name>" and "/<name>/{id}"
const named: [string, ReferenceTableName, string][] = [
  ["boosts", "boosts", "boosts"],
  ["curses", "curses", "curses"],
  ["doors", "doors", "doors"],
  ["find", "find", "finds"],
  ["needed", "needed", "needed"],
  ["quests", "quests", "quests"],
  ["treasure_a", "treasure_a", "treasure_a"],
  ["treasure_b", "treasure_b", "treasure_b"],
  ["treasure_c", "treasure_c", "treasure_c"],
  ["parts_1", "parts_1", "parts_1"],
  ["parts_2", "parts_2", "parts_2"],
  ["parts_3", "parts_3", "parts_3"],
  ["parts_4", "parts_4", "parts_4"],
  ["legends", "legends", "legends"],
  ["spells", "spells", "spells"],
  ["geographic", "geographic", "geographic"],
];
for (const [prefix, table, segment] of named) {
  addReferenceRoutes({ prefix: `/${prefix}`, table, list: segment, byId: segment, label: table });
}

// Doors by code (e.g. 'T2', 'L1', 'TL3')
router("/doors").get("code/{door_code}", ({ params }) => {
  const door = ref("doors").find((d) => d.code === params.door_code);
  if (!door) throw new HttpError(404, `No Door found with code ${params.door_code}`);
  return door;
});

// Armor: FastAPI validated 1..100 on the roll route
router("/armor").get("roll/{roll:int}", ({ params }) => {
  const roll = params.roll as number;
  if (roll < 1 || roll > 100) throw new HttpError(400, "Roll must be between 1 and 100");
  const armor = ref("armor").find((a) => inRange(a, roll));
  if (!armor) throw new HttpError(404, "No armor found for that roll");
  return armor;
});

// Map tiles
const maps = router("/maps");
maps.get("tiles", () => [...ref("map_tiles").all()].sort((a, b) => a.tile_number - b.tile_number));
maps.get("tiles/{tile_number:int}", ({ params }) => {
  const tile = ref("map_tiles").find((t) => t.tile_number === params.tile_number);
  if (!tile) throw new HttpError(404, `Tile ${params.tile_number} not found`);
  return tile;
});

// Hero paths
const hp = router("/hero-paths");
hp.get("", () => heroPaths);
hp.get("{path_name}", ({ params }) => {
  const path = heroPaths[params.path_name as string];
  if (!path) throw new HttpError(404, "HeroPath not found");
  return path;
});
