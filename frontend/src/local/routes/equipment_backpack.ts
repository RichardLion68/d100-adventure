/** Port of backend/api/routes/equipment_backpack.py */
import { HttpError } from "../http";
import { router } from "../router";
import { now, ref, table, uuid, type Row } from "../store";
import { modCosts, modDef, modDmg, modName, modText, readMods } from "../gearMods";

// --- Pydantic-style request validation ---------------------------------------

function isInt(v: unknown): v is number {
  return typeof v === "number" && Number.isInteger(v);
}

function reqInt(body: Row | undefined, field: string): number {
  const v = body?.[field];
  if (v === undefined) throw new HttpError(422, `body.${field}: field required`);
  if (!isInt(v)) throw new HttpError(422, `body.${field}: value is not a valid integer`);
  return v;
}

function optInt(body: Row | undefined, field: string): number | null {
  const v = body?.[field];
  if (v === undefined || v === null) return null;
  if (!isInt(v)) throw new HttpError(422, `body.${field}: value is not a valid integer`);
  return v;
}

function requireBody(body: unknown): Row {
  if (body === undefined || body === null || typeof body !== "object") {
    throw new HttpError(422, "body: field required");
  }
  return body as Row;
}

// --- Response builder ---------------------------------------------------------

function buildResponse(item: Row): Row {
  if (item.armor_template_id) {
    const t = ref("armor").get(item.armor_template_id);
    if (t) {
      const mods = readMods(item.mods);
      return {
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
      };
    }
  } else if (item.weapon_template_id) {
    const t = ref("weapons").get(item.weapon_template_id);
    if (t) {
      const mods = readMods(item.mods);
      return {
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
      };
    }
  }
  throw new HttpError(500, "Could not resolve backpack item template");
}

const items = () => table("equipment_backpack_items");
const findSlot = (adventurerId: string, slot: number) =>
  items().find((i) => i.adventurer_id === adventurerId && i.slot === slot);

const r = router("/adventurers");

r.get("{adventurer_id}/equipment-backpack", ({ params }) => {
  const id = params.adventurer_id as string;
  const rows = items()
    .filter((i) => i.adventurer_id === id)
    .sort((a, b) => a.slot - b.slot);
  const result: Row[] = [];
  for (const item of rows) {
    try {
      result.push(buildResponse(item));
    } catch (e) {
      if (!(e instanceof HttpError)) throw e;
    }
  }
  return result;
});

r.post("{adventurer_id}/equipment-backpack", ({ params, body }) => {
  const id = params.adventurer_id as string;
  const b = requireBody(body);
  const slot = reqInt(b, "slot");
  const armorId = optInt(b, "armor_template_id");
  const weaponId = optInt(b, "weapon_template_id");
  const damageTracks = b.damage_tracks === undefined ? 0 : reqInt(b, "damage_tracks");

  if (!table("adventurers").get(id)) throw new HttpError(404, "Adventurer not found");
  if (slot < 1 || slot > 10) throw new HttpError(400, "Slot must be between 1 and 10");
  if (armorId === null && weaponId === null) {
    throw new HttpError(400, "Must provide armor_template_id or weapon_template_id");
  }
  if (findSlot(id, slot)) throw new HttpError(400, `Slot ${slot} is already occupied`);

  const created = items().insert({
    id: uuid(),
    adventurer_id: id,
    slot,
    armor_template_id: armorId,
    weapon_template_id: weaponId,
    damage_tracks: damageTracks || 0,
    mods: b.mods && typeof b.mods === "object" ? b.mods : null,
    created_at: now(),
  });
  return buildResponse(created);
});

r.patch("{adventurer_id}/equipment-backpack/{slot:int}/damage-tracks", ({ params, body }) => {
  const b = requireBody(body);
  const damageTracks = reqInt(b, "damage_tracks");
  const item = findSlot(params.adventurer_id as string, params.slot as number);
  if (!item) throw new HttpError(404, "No item in that slot");
  item.damage_tracks = damageTracks;
  return buildResponse(item);
});

r.delete("{adventurer_id}/equipment-backpack/{slot:int}", ({ params }) => {
  const item = findSlot(params.adventurer_id as string, params.slot as number);
  if (!item) throw new HttpError(404, "No item in that slot");
  items().delete(item.id);
  return { message: "Equipment backpack item removed successfully" };
});

r.post("{adventurer_id}/equipment-backpack/reorder", ({ params, body }) => {
  const id = params.adventurer_id as string;
  const b = requireBody(body);
  const fromSlot = reqInt(b, "from_slot");
  const toSlot = reqInt(b, "to_slot");

  if (fromSlot === toSlot) return { message: "No change" };

  const fromItem = findSlot(id, fromSlot);
  if (!fromItem) throw new HttpError(404, "No item in source slot");
  const toItem = findSlot(id, toSlot);
  if (toItem) toItem.slot = fromSlot;
  fromItem.slot = toSlot;
  return { message: "Reordered successfully" };
});

r.post("{adventurer_id}/equipment-backpack/{slot:int}/sell", ({ params }) => {
  const id = params.adventurer_id as string;
  const adventurer = table("adventurers").get(id);
  if (!adventurer) throw new HttpError(404, "Adventurer not found");
  const item = findSlot(id, params.slot as number);
  if (!item) throw new HttpError(404, "No item in that slot");

  const damageTracks = item.damage_tracks || 0;
  let goldEarned = 0;
  if (item.armor_template_id) {
    const t = ref("armor").get(item.armor_template_id);
    if (t) {
      const c = modCosts(t, readMods(item.mods));
      goldEarned = Math.max(0, c.gold_cost - damageTracks * c.fix_cost);
    }
  } else if (item.weapon_template_id) {
    const t = ref("weapons").get(item.weapon_template_id);
    if (t) {
      const c = modCosts(t, readMods(item.mods));
      goldEarned = Math.max(0, c.gold_cost - damageTracks * c.fix_cost);
    }
  }

  items().delete(item.id);
  adventurer.gold = (adventurer.gold ?? 0) + goldEarned;
  return { gold_earned: goldEarned, new_gold: adventurer.gold };
});
