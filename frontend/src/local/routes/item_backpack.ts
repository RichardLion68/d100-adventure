/** Port of backend/api/routes/item_backpack.py */
import { HttpError } from "../http";
import { router } from "../router";
import { now, ref, table, uuid, type Row } from "../store";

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
  return result;
});

r.post("{adventurer_id}/item-backpack", ({ params, body }) => {
  const id = params.adventurer_id as string;
  const b = requireBody(body);
  const itemTemplateId = reqInt(b, "item_template_id");
  const quantity = intWithDefault(b, "quantity", 1);

  if (!table("adventurers").get(id)) throw new HttpError(404, "Adventurer not found");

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
  const s = findSlot(params.adventurer_id as string, params.slot as number);
  if (!s) throw new HttpError(404, "No item in that slot");
  s.quantity = quantity;
  return buildResponse(s);
});

r.delete("{adventurer_id}/item-backpack/{slot:int}", ({ params }) => {
  const s = findSlot(params.adventurer_id as string, params.slot as number);
  if (!s) throw new HttpError(404, "No item in that slot");
  slots().delete(s.id);
  return { message: "Item backpack slot removed successfully" };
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
