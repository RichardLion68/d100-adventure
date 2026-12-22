/** Port of backend/api/routes/item_backpack.py */
import { HttpError } from "../http";
import { router } from "../router";
import { now, ref, table, uuid, type Row } from "../store";
import type { GearMods } from "../gearMods";
import { record as journalRecord } from "../journal";

function isInt(v: unknown): v is number {
  return typeof v === "number" && Number.isInteger(v);
}

function reqInt(body: Row, field: string): number {
  const v = body[field];
  if (v === undefined) throw new HttpError(422, `body.${field}: field required`);
  if (!isInt(v)) throw new HttpError(422, `body.${field}: value is not a valid integer`);
  return v;
}

function intWithDefault(body: Row, field: string, dflt: number): number {
  const v = body[field];
  if (v === undefined) return dflt;
  if (!isInt(v)) throw new HttpError(422, `body.${field}: value is not a valid integer`);
  return v;
}

function optInt(body: Row, field: string): number | null {
  const v = body[field];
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

const slots = () => table("item_backpack_slots");
const customSlots = () => table("custom_item_slots");

function buildResponse(s: Row): Row {
  const t = ref("items").get(s.item_template_id);
  if (!t) throw new HttpError(500, "Could not resolve item template");
  return {
    id: s.id,
    slot: s.slot,
    item_template_id: t.id,
    item_name: t.name,
    quantity: s.quantity,
    gold_value: t.gold_value,
  };
}

function customResponse(s: Row): Row {
  return {
    id: s.id,
    slot: s.slot,
    item_template_id: 0,
    item_name: s.item_name,
    quantity: s.quantity,
    gold_value: s.gp_value,
  };
}

const findSlot = (adventurerId: string, slot: number) =>
  slots().find((s) => s.adventurer_id === adventurerId && s.slot === slot);

const r = router("/adventurers");

r.get("{adventurer_id}/item-backpack", ({ params }) => {
  const id = params.adventurer_id as string;
  const rows = slots()
    .filter((s) => s.adventurer_id === id)
    .sort((a, b) => a.slot - b.slot);
  const result: Row[] = [];
  for (const s of rows) {
    try {
      result.push(buildResponse(s));
    } catch (e) {
      if (!(e instanceof HttpError)) throw e;
    }
  }
  // Items found in play (parts, scrolls, treasure…) live in the custom slots
  for (const c of customSlots().filter((x) => x.adventurer_id === id)) {
    result.push(customResponse(c));
  }
  return result.sort((a, b) => a.slot - b.slot);
});

const SUPPLY_CAPS: Record<string, number> = { keys_count: 10, picks_count: 20 };

/** A found Key / Lock Picks item also raises the Keys / Picks counter on the Adventure Sheet. */
function addFoundSupplies(adventurerId: string, itemTemplateId: number, quantity: number) {
  const tmpl = ref("items").get(itemTemplateId);
  if (!tmpl) return;
  const desc = String(tmpl.description ?? "");
  let field: string | null = null;
  let amount = 0;
  let m: RegExpMatchArray | null;
  if ((m = desc.match(/shade in (\d+) pips? (?:on|to) the Key Track/i))) {
    field = "keys_count";
    amount = +m[1];
  } else if ((m = desc.match(/add (\d+) picks? to the Supply/i))) {
    field = "picks_count";
    amount = +m[1];
  }
  if (!field) return;
  const adv = table("adventurers").get(adventurerId);
  if (!adv) return;
  adv[field] = Math.min(SUPPLY_CAPS[field], (adv[field] ?? 0) + amount * quantity);
}

r.post("{adventurer_id}/item-backpack", ({ params, body }) => {
  const id = params.adventurer_id as string;
  const b = requireBody(body);
  const itemTemplateId = reqInt(b, "item_template_id");
  const quantity = intWithDefault(b, "quantity", 1);

  if (!table("adventurers").get(id)) throw new HttpError(404, "Adventurer not found");

  // Keys and Lock Picks also add to the Supplies counters on the Adventurer page.
  addFoundSupplies(id, itemTemplateId, quantity);

  const existing = slots().find(
    (s) => s.adventurer_id === id && s.item_template_id === itemTemplateId,
  );
  if (existing) {
    existing.quantity += quantity;
    return buildResponse(existing);
  }

  const used = new Set(slots().filter((s) => s.adventurer_id === id).map((s) => s.slot));
  let newSlot: number | null = null;
  for (let i = 1; i < 16; i++) {
    if (!used.has(i)) {
      newSlot = i;
      break;
    }
  }
  if (newSlot === null) throw new HttpError(400, "All 15 item backpack slots are full");

  const created = slots().insert({
    id: uuid(),
    adventurer_id: id,
    slot: newSlot,
    item_template_id: itemTemplateId,
    quantity,
    created_at: now(),
  });
  return buildResponse(created);
});

// Registered before the "{slot:int}" routes' siblings; "custom" is a literal so no clash.
r.post("{adventurer_id}/item-backpack/custom", ({ params, body }) => {
  const id = params.adventurer_id as string;
  const b = requireBody(body);
  if (b.name === undefined) throw new HttpError(422, "body.name: field required");
  if (typeof b.name !== "string") throw new HttpError(422, "body.name: str type expected");
  const name: string = b.name;
  const goldValue = intWithDefault(b, "gold_value", 0);
  const quantity = intWithDefault(b, "quantity", 1);
  if (b.source_table !== undefined && typeof b.source_table !== "string") {
    throw new HttpError(422, "body.source_table: str type expected");
  }
  const sourceTable: string = b.source_table ?? "";

  if (!table("adventurers").get(id)) throw new HttpError(404, "Adventurer not found");

  const existing = customSlots().find((s) => s.adventurer_id === id && s.item_name === name);
  if (existing) {
    existing.quantity += quantity;
    return customResponse(existing);
  }

  const used = new Set<number>([
    ...slots().filter((s) => s.adventurer_id === id).map((s) => s.slot as number),
    ...customSlots().filter((s) => s.adventurer_id === id).map((s) => s.slot as number),
  ]);
  let slot: number | null = null;
  for (let i = 1; i < 16; i++) {
    if (!used.has(i)) {
      slot = i;
      break;
    }
  }
  if (slot === null) throw new HttpError(400, "All 15 item backpack slots are full");

  const created = customSlots().insert({
    id: uuid(),
    adventurer_id: id,
    slot,
    item_name: name,
    source_table: sourceTable,
    gp_value: goldValue,
    quantity,
    created_at: now(),
  });
  return customResponse(created);
});

r.put("{adventurer_id}/item-backpack/{slot:int}", ({ params, body }) => {
  const b = requireBody(body);
  const quantity = reqInt(b, "quantity");
  if (quantity < 1) throw new HttpError(400, "Quantity must be at least 1");
  const id = params.adventurer_id as string;
  const s = findSlot(id, params.slot as number);
  if (!s) {
    // Items found in play (potions, rings, scrolls…) live in the custom slots
    const c = customSlots().find((x) => x.adventurer_id === id && x.slot === params.slot);
    if (!c) throw new HttpError(404, "No item in that slot");
    c.quantity = quantity;
    return customResponse(c);
  }
  s.quantity = quantity;
  return buildResponse(s);
});

r.delete("{adventurer_id}/item-backpack/{slot:int}", ({ params }) => {
  const id = params.adventurer_id as string;
  const s = findSlot(id, params.slot as number);
  if (!s) {
    const c = customSlots().find((x) => x.adventurer_id === id && x.slot === params.slot);
    if (!c) throw new HttpError(404, "No item in that slot");
    customSlots().delete(c.id);
    return { message: "Item backpack slot removed successfully" };
  }
  slots().delete(s.id);
  return { message: "Item backpack slot removed successfully" };
});

// POST {adventurer_id}/item-backpack/{slot}/sell -> sell some or all of a stack for its gold value
r.post("{adventurer_id}/item-backpack/{slot:int}/sell", ({ params, body }) => {
  const id = params.adventurer_id as string;
  const b = body === undefined || body === null ? {} : requireBody(body);
  const adv = table("adventurers").get(id);
  if (!adv) throw new HttpError(404, "Adventurer not found");

  const std = findSlot(id, params.slot as number);
  const custom = std
    ? undefined
    : customSlots().find((x) => x.adventurer_id === id && x.slot === params.slot);
  const s = std ?? custom;
  if (!s) throw new HttpError(404, "No item in that slot");

  const quantity = intWithDefault(b, "quantity", s.quantity);
  if (quantity < 1 || quantity > s.quantity)
    throw new HttpError(400, `Quantity must be between 1 and ${s.quantity}`);

  const resp = std ? buildResponse(std) : customResponse(custom as Row);
  const unit = Number(resp.gold_value) || 0;
  const earned = unit * quantity;

  if (quantity >= s.quantity) {
    (std ? slots() : customSlots()).delete(s.id);
  } else {
    s.quantity -= quantity;
  }
  adv.gold = (adv.gold ?? 0) + earned;
  journalRecord(adv, "sell", {
    item: `${quantity > 1 ? `${quantity} × ` : ""}${resp.item_name}`,
    gold: earned,
  });
  return { item_name: resp.item_name, quantity, gold_earned: earned, gold: adv.gold };
});

r.patch("{adventurer_id}/consumables", ({ params, body }) => {
  const b = requireBody(body);
  const picks = optInt(b, "picks");
  const food = optInt(b, "food");
  const oil = optInt(b, "oil");

  const adv = table("adventurers").get(params.adventurer_id as string);
  if (!adv) throw new HttpError(404, "Adventurer not found");

  if (picks !== null) adv.picks_count = Math.max(0, Math.min(20, adv.picks_count + picks));
  if (food !== null) adv.food_count = Math.max(0, Math.min(10, adv.food_count + food));
  if (oil !== null) adv.oil_count = Math.max(0, Math.min(20, adv.oil_count + oil));

  return {
    picks_count: adv.picks_count,
    food_count: adv.food_count,
    oil_count: adv.oil_count,
  };
});

// --- Move an Item Backpack entry to the Equipment Backpack ------------------------

const PREFIX_BONUS: Record<string, number> = { Finer: 1, Greater: 2, Superior: 3 };
const PREFIX_DEF: Record<string, number> = { Finer: 0.2, Greater: 0.4, Superior: 0.6 };

/** Works out which weapon/armor (and Finer/Greater/Superior or Legend bonuses) an item's name describes. */
function resolveGear(rawName: string): { kind: "weapon" | "armor"; id: number; mods: GearMods | null } | null {
  let name = rawName.trim();
  let prefix: string | undefined;
  const pm = name.match(/^(Finer|Greater|Superior)\s+(.*)$/);
  if (pm) {
    prefix = pm[1];
    name = pm[2];
  }
  // Longest base-item name that the remaining text starts with
  const candidates: { kind: "weapon" | "armor"; id: number; base: string }[] = [
    ...ref("weapons").all().map((t) => ({ kind: "weapon" as const, id: t.id, base: String(t.name).trim() })),
    ...ref("armor").all().map((t) => ({ kind: "armor" as const, id: t.id, base: String(t.name).trim() })),
  ].sort((a, b) => b.base.length - a.base.length);
  const hit = candidates.find((c) => name === c.base || name.startsWith(`${c.base} of `));
  if (!hit) return null;

  const mods: GearMods = {};
  if (prefix) {
    if (hit.kind === "weapon") mods.dmg = PREFIX_BONUS[prefix];
    else mods.def = PREFIX_DEF[prefix];
    mods.prefix = prefix;
  }
  const rest = name.slice(hit.base.length).trim(); // "" | "of the Crab" | "of Fire Ball"
  if (rest) {
    const legend = ref("legends").find(
      (l) => String(l.legends_name).replace(/^LEGEND/, "").trim() === rest,
    );
    if (legend) {
      mods.legend = {
        name: `${hit.base}${String(legend.legends_name).replace(/^LEGEND/, "")}`,
        adjustment_number: legend.adjustment_number,
        adjustment_value: legend.adjustment_value,
        gp_value: legend.gp_value,
        fix_cost: legend.fix_cost,
      };
    } else if (rest.startsWith("of ")) {
      // Spell-imbued legend item, e.g. "Great Sword of Fire Ball"
      mods.suffix = rest.slice(3);
    }
  }
  return { kind: hit.kind, id: hit.id, mods: Object.keys(mods).length ? mods : null };
}

r.post("{adventurer_id}/item-backpack/{slot:int}/to-equipment", ({ params, body }) => {
  const id = params.adventurer_id as string;
  const b = (body && typeof body === "object" ? body : {}) as Row;
  const fromSlot = params.slot as number;
  const wanted = optInt(b, "equipment_slot");

  const tmplRow = findSlot(id, fromSlot);
  const customRow = tmplRow ? undefined : customSlots().find((c) => c.adventurer_id === id && c.slot === fromSlot);
  if (!tmplRow && !customRow) throw new HttpError(404, "No item in that slot");
  const itemName: string = tmplRow ? ref("items").get(tmplRow.item_template_id)?.name : customRow!.item_name;

  const gear = resolveGear(itemName ?? "");
  if (!gear) {
    throw new HttpError(
      400,
      `${itemName} is not a specific weapon or armor, so it can't go in the Equipment Backpack.`,
    );
  }

  const eq = table("equipment_backpack_items");
  const used = new Set(eq.filter((e) => e.adventurer_id === id).map((e) => e.slot));
  let target = wanted;
  if (target !== null && (target < 1 || target > 10)) throw new HttpError(400, "Slot must be between 1 and 10");
  if (target !== null && used.has(target)) throw new HttpError(400, `Equipment slot ${target} is already occupied`);
  if (target === null) {
    target = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].find((n) => !used.has(n)) ?? null;
  }
  if (target === null) throw new HttpError(400, "Your equipment backpack is full");

  eq.insert({
    id: uuid(),
    adventurer_id: id,
    slot: target,
    armor_template_id: gear.kind === "armor" ? gear.id : null,
    weapon_template_id: gear.kind === "weapon" ? gear.id : null,
    damage_tracks: 0,
    mods: gear.mods,
    created_at: now(),
  });

  // Take one off the Item Backpack stack
  const row = (tmplRow ?? customRow)!;
  if ((row.quantity ?? 1) > 1) row.quantity -= 1;
  else if (tmplRow) slots().delete(tmplRow.id);
  else customSlots().delete(customRow!.id);

  return { message: `${itemName} moved to the Equipment Backpack`, equipment_slot: target };
});

// Belt slot -> Equipment Backpack (the belt item is removed)
r.post("{adventurer_id}/belt-items/{item_id}/to-equipment", ({ params, body }) => {
  const id = params.adventurer_id as string;
  const b = (body && typeof body === "object" ? body : {}) as Row;
  const wanted = optInt(b, "equipment_slot");
  const belt = table("belt_items");
  const beltRow = belt.find((x) => x.id === params.item_id && x.adventurer_id === id);
  if (!beltRow) throw new HttpError(404, "Belt item not found");
  const itemName: string = beltRow.item_name;

  const gear = resolveGear(itemName ?? "");
  if (!gear) {
    throw new HttpError(
      400,
      `${itemName} is not a specific weapon or armor, so it can't go in the Equipment Backpack.`,
    );
  }
  const eq = table("equipment_backpack_items");
  const used = new Set(eq.filter((e) => e.adventurer_id === id).map((e) => e.slot));
  let target = wanted;
  if (target !== null && (target < 1 || target > 10)) throw new HttpError(400, "Slot must be between 1 and 10");
  if (target !== null && used.has(target)) throw new HttpError(400, `Equipment slot ${target} is already occupied`);
  if (target === null) target = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].find((n) => !used.has(n)) ?? null;
  if (target === null) throw new HttpError(400, "Your equipment backpack is full");

  eq.insert({
    id: uuid(),
    adventurer_id: id,
    slot: target,
    armor_template_id: gear.kind === "armor" ? gear.id : null,
    weapon_template_id: gear.kind === "weapon" ? gear.id : null,
    damage_tracks: 0,
    mods: gear.mods,
    created_at: now(),
  });
  belt.delete(beltRow.id);
  return { message: `${itemName} moved to the Equipment Backpack`, equipment_slot: target };
});

// Belt slot -> Item Backpack (the belt item is removed)
r.post("{adventurer_id}/belt-items/{item_id}/to-item-backpack", ({ params }) => {
  const id = params.adventurer_id as string;
  const belt = table("belt_items");
  const beltRow = belt.find((x) => x.id === params.item_id && x.adventurer_id === id);
  if (!beltRow) throw new HttpError(404, "Belt item not found");
  const name: string = beltRow.item_name;

  const tmpl = ref("items").all().find((i: Row) => i.name === name);
  const used = new Set<number>([
    ...slots().filter((s) => s.adventurer_id === id).map((s) => s.slot as number),
    ...customSlots().filter((s) => s.adventurer_id === id).map((s) => s.slot as number),
  ]);
  const existing = tmpl
    ? slots().find((s) => s.adventurer_id === id && s.item_template_id === tmpl.id)
    : customSlots().find((s) => s.adventurer_id === id && s.item_name === name);
  if (existing) {
    existing.quantity += 1;
  } else {
    const slot = Array.from({ length: 15 }, (_, i) => i + 1).find((n) => !used.has(n));
    if (slot === undefined) throw new HttpError(400, "All 15 item backpack slots are full");
    if (tmpl) {
      slots().insert({ id: uuid(), adventurer_id: id, slot, item_template_id: tmpl.id, quantity: 1, created_at: now() });
    } else {
      customSlots().insert({
        id: uuid(), adventurer_id: id, slot, item_name: name, source_table: "belt",
        gp_value: 0, quantity: 1, created_at: now(),
      });
    }
  }
  belt.delete(beltRow.id);
  return { message: `${name} moved to the Item Backpack` };
});
