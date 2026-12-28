/** Port of the dungeon map CRUD part of backend/api/routes/maps.py (tiles live in reference.ts). */
import { HttpError } from "../http";
import { router } from "../router";
import { now, ref, table, type Row } from "../store";
import { record } from "../journal";

const maps = () => table("dungeon_maps");
const areas = () => table("map_areas");
const doors = () => table("map_area_doors");

// --- validation helpers -------------------------------------------------------

const isInt = (v: unknown): v is number =>
  typeof v === "number" && Number.isInteger(v);

function requireBody(body: unknown): Row {
  if (body === undefined || body === null || typeof body !== "object") {
    throw new HttpError(422, "body: field required");
  }
  return body as Row;
}

type Kind = "int" | "str" | "bool";
const KIND_MSG: Record<Kind, string> = {
  int: "value is not a valid integer",
  str: "str type expected",
  bool: "value could not be parsed to a boolean",
};
function check(v: unknown, kind: Kind): boolean {
  return kind === "int"
    ? isInt(v)
    : kind === "str"
      ? typeof v === "string"
      : typeof v === "boolean";
}

/** Required field. */
function req(b: Row, field: string, kind: Kind): unknown {
  const v = b[field];
  if (v === undefined || v === null)
    throw new HttpError(422, `body.${field}: field required`);
  if (!check(v, kind))
    throw new HttpError(422, `body.${field}: ${KIND_MSG[kind]}`);
  return v;
}

/** Optional (nullable) field; returns undefined when not provided (exclude_unset semantics). */
function opt(b: Row, field: string, kind: Kind): unknown {
  const v = b[field];
  if (v === undefined) return undefined;
  if (v !== null && !check(v, kind))
    throw new HttpError(422, `body.${field}: ${KIND_MSG[kind]}`);
  return v;
}

// --- response builders ---------------------------------------------------------

function doorResponse(d: Row): Row {
  return {
    id: d.id,
    area_id: d.area_id,
    direction: d.direction,
    door_ref: d.door_ref ?? null,
    is_opened: d.is_opened,
  };
}

function areaResponse(a: Row): Row {
  return {
    id: a.id,
    map_id: a.map_id,
    grid_x: a.grid_x,
    grid_y: a.grid_y,
    tile_number: a.tile_number,
    color_type: a.color_type,
    rotation: a.rotation,
    exit_north: a.exit_north,
    exit_south: a.exit_south,
    exit_east: a.exit_east,
    exit_west: a.exit_west,
    is_current_location: a.is_current_location,
    is_searched: a.is_searched,
    encounter_ref: a.encounter_ref ?? null,
    encounter_escaped: a.encounter_escaped ?? null,
    feature_ref: a.feature_ref ?? null,
    feature_used: a.feature_used ?? null,
    find_ref: a.find_ref ?? null,
    notes: a.notes ?? null,
    doors: doors()
      .filter((d) => d.area_id === a.id)
      .sort((x, y) => x.id - y.id)
      .map(doorResponse),
  };
}

function mapResponse(m: Row): Row {
  return {
    id: m.id,
    adventurer_id: m.adventurer_id,
    name: m.name,
    is_complete: m.is_complete === true,
    areas: areas()
      .filter((a) => a.map_id === m.id)
      .sort((x, y) => x.id - y.id)
      .map(areaResponse),
  };
}

const findArea = (mapId: number, areaId: number) =>
  areas().find((a) => a.id === areaId && a.map_id === mapId);
const findDoor = (areaId: number, doorId: number) =>
  doors().find((d) => d.id === doorId && d.area_id === areaId);

/** A completed dungeon is view-only: exploring it (tiles, doors, location) is refused. */
function assertOpen(mapId: number) {
  if (maps().get(mapId)?.is_complete === true)
    throw new HttpError(
      409,
      "This dungeon is complete. Move on to another dungeon.",
    );
}

const r = router("/maps");

r.post("", ({ body }) => {
  const b = requireBody(body);
  const adventurerId = req(b, "adventurer_id", "str") as string;
  const name =
    b.name === undefined ? "Dungeon Map" : (req(b, "name", "str") as string);
  const created = maps().insert({
    adventurer_id: adventurerId,
    name,
    created_at: now(),
  });
  return mapResponse(created);
});

// Must be registered before "{map_id:int}" (kept for parity with FastAPI order).
r.get("adventurer/{adventurer_id}", ({ params }) =>
  maps()
    .filter((m) => m.adventurer_id === params.adventurer_id)
    .map(mapResponse),
);

r.get("{map_id:int}", ({ params }) => {
  const m = maps().get(params.map_id as number);
  if (!m) throw new HttpError(404, "Map not found");
  return mapResponse(m);
});

r.put("{map_id:int}/complete", ({ params, body }) => {
  const m = maps().get(params.map_id as number);
  if (!m) throw new HttpError(404, "Map not found");
  const b = requireBody(body);
  m.is_complete = req(b, "is_complete", "bool") as boolean;
  if (m.is_complete) {
    const pending = table("combat_tracks").filter(
      (ct) =>
        ct.adventurer_id === m.adventurer_id && ct.reward && !ct.reward_applied,
    );
    if (pending.length)
      throw new HttpError(
        409,
        pending.length === 1
          ? "You have 1 pending Combat Track reward that has not been applied. Apply it on the Combat Track tab first."
          : `You have ${pending.length} pending Combat Track rewards that have not been applied. Apply them on the Combat Track tab first.`,
      );
    table("combat_tracks").deleteWhere(
      (ct) =>
        ct.adventurer_id === m.adventurer_id && ct.reward_applied === true,
    );
  }
  const adv = table("adventurers").get(m.adventurer_id);
  if (adv && m.is_complete) record(adv, "dungeon_complete", { name: m.name });
  return mapResponse(m);
});

r.delete("{map_id:int}", ({ params }) => {
  const m = maps().get(params.map_id as number);
  if (!m) throw new HttpError(404, "Map not found");
  const areaIds = new Set(
    areas()
      .filter((a) => a.map_id === m.id)
      .map((a) => a.id),
  );
  doors().deleteWhere((d) => areaIds.has(d.area_id));
  areas().deleteWhere((a) => a.map_id === m.id);
  maps().delete(m.id);
  return undefined;
});

r.post("{map_id:int}/areas", ({ params, body }) => {
  const mapId = params.map_id as number;
  assertOpen(mapId);
  const b = requireBody(body);
  const gridX = req(b, "grid_x", "int") as number;
  const gridY = req(b, "grid_y", "int") as number;
  const tileNumber = req(b, "tile_number", "int") as number;
  const rotation =
    b.rotation === undefined ? 0 : (req(b, "rotation", "int") as number);

  if (!maps().get(mapId)) throw new HttpError(404, "Map not found");
  const tile = ref("map_tiles").find((t) => t.tile_number === tileNumber);
  if (!tile) throw new HttpError(404, `Tile ${tileNumber} not found`);

  const occupant = areas().find(
    (a) => a.map_id === mapId && a.grid_x === gridX && a.grid_y === gridY,
  );
  if (occupant) {
    throw new HttpError(
      409,
      `A tile already exists at that position (Tile #${occupant.tile_number} at ${gridX},${gridY})`,
    );
  }

  const area = areas().insert({
    map_id: mapId,
    grid_x: gridX,
    grid_y: gridY,
    tile_number: tileNumber,
    color_type: tile.color_type,
    rotation,
    exit_north: "open",
    exit_south: "open",
    exit_east: "open",
    exit_west: "open",
    is_current_location: false,
    is_searched: false,
    encounter_ref: null,
    encounter_escaped: null,
    feature_ref: null,
    feature_used: false,
    find_ref: null,
    notes: null,
    created_at: now(),
  });
  // The first tile is the way in; every later one is worth a line in the journal.
  const map = maps().get(mapId);
  const adv = map && table("adventurers").get(map.adventurer_id);
  if (adv && areas().filter((a) => a.map_id === mapId).length > 1) {
    record(adv, "area", { color: tile.color_type });
  }
  return areaResponse(area);
});

const AREA_FIELDS: [string, Kind][] = [
  ["rotation", "int"],
  ["exit_north", "str"],
  ["exit_south", "str"],
  ["exit_east", "str"],
  ["exit_west", "str"],
  ["is_current_location", "bool"],
  ["is_searched", "bool"],
  ["encounter_ref", "str"],
  ["encounter_escaped", "bool"],
  ["feature_ref", "str"],
  ["feature_used", "bool"],
  ["find_ref", "str"],
  ["notes", "str"],
];

r.put("{map_id:int}/areas/{area_id:int}", ({ params, body }) => {
  const mapId = params.map_id as number;
  const areaId = params.area_id as number;
  assertOpen(mapId);
  const b = requireBody(body);
  const update: Row = {};
  for (const [field, kind] of AREA_FIELDS) {
    const v = opt(b, field, kind);
    if (v !== undefined) update[field] = v;
  }

  const area = findArea(mapId, areaId);
  if (!area) throw new HttpError(404, "Area not found");

  if (update.is_current_location === true) {
    for (const other of areas().all()) {
      if (other.map_id === mapId && other.id !== areaId)
        other.is_current_location = false;
    }
  }
  Object.assign(area, update);
  return areaResponse(area);
});

r.delete("{map_id:int}/areas/{area_id:int}", ({ params }) => {
  assertOpen(params.map_id as number);
  const area = findArea(params.map_id as number, params.area_id as number);
  if (!area) throw new HttpError(404, "Area not found");
  doors().deleteWhere((d) => d.area_id === area.id);
  areas().delete(area.id);
  return undefined;
});

r.post("{map_id:int}/areas/{area_id:int}/doors", ({ params, body }) => {
  assertOpen(params.map_id as number);
  const areaId = params.area_id as number;
  const b = requireBody(body);
  const direction = req(b, "direction", "str") as string;
  const doorRef = opt(b, "door_ref", "str") as string | null | undefined;

  const area = findArea(params.map_id as number, areaId);
  if (!area) throw new HttpError(404, "Area not found");
  if (doors().find((d) => d.area_id === areaId && d.direction === direction)) {
    throw new HttpError(409, `Door already exists on ${direction} exit`);
  }

  const door = doors().insert({
    area_id: areaId,
    direction,
    door_ref: doorRef ?? null,
    is_opened: false,
    created_at: now(),
  });
  // Python setattr on a non-column name is a silent no-op, so only real exits are stored.
  if (["north", "south", "east", "west"].includes(direction))
    area[`exit_${direction}`] = "door";
  return doorResponse(door);
});

r.put(
  "{map_id:int}/areas/{area_id:int}/doors/{door_id:int}",
  ({ params, body }) => {
    assertOpen(params.map_id as number);
    const b = requireBody(body);
    const isOpened = opt(b, "is_opened", "bool");
    const doorRef = opt(b, "door_ref", "str");
    const door = findDoor(params.area_id as number, params.door_id as number);
    if (!door) throw new HttpError(404, "Door not found");
    if (isOpened !== undefined) door.is_opened = isOpened;
    if (doorRef !== undefined) door.door_ref = doorRef;
    return doorResponse(door);
  },
);

r.delete(
  "{map_id:int}/areas/{area_id:int}/doors/{door_id:int}",
  ({ params }) => {
    assertOpen(params.map_id as number);
    const areaId = params.area_id as number;
    const door = findDoor(areaId, params.door_id as number);
    if (!door) throw new HttpError(404, "Door not found");
    const area = areas().get(areaId);
    if (area && ["north", "south", "east", "west"].includes(door.direction)) {
      area[`exit_${door.direction}`] = "open";
    }
    doors().delete(door.id);
    return undefined;
  },
);
