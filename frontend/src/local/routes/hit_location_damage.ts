/**
 * Port of backend/api/routes/hit_location_damage.py + backend/engine/hit_location_damage.py
 * Router prefix: /adventurers
 */
import { HttpError } from "../http";
import { router } from "../router";
import { ref, table, type Row } from "../store";
import { modName, readMods } from "../gearMods";

const HIT_LOCATION_SLOT_MAP: Record<number, string> = {
  6: "Main Hand",
  7: "Off Hand",
};
const MAX_DAMAGE_TRACKS = 6;

const SLOT_FIELD: Record<string, string> = {
  "Main Hand": "armor_main_hand_id",
  "Off Hand": "armor_off_hand_id",
};

function result(fields: Row): Row {
  return {
    d10_roll: 0,
    slot_name: "",
    item_name: null,
    previous_damage_tracks: 0,
    added_damage_tracks: 0,
    new_damage_tracks: 0,
    slot_was_empty: false,
    item_destroyed: false,
    message: "",
    ...fields,
  };
}

function applyHitLocationDamage(adventurerId: string, d10Roll: number, damageAmount: number): Row {
  if (!(d10Roll in HIT_LOCATION_SLOT_MAP)) {
    return result({
      d10_roll: d10Roll,
      slot_name: "Unknown",
      slot_was_empty: true,
      message: `Hit location roll ${d10Roll} does not target an equipment slot. No item damage applied.`,
    });
  }

  const slotName = HIT_LOCATION_SLOT_MAP[d10Roll];

  const adventurer = table("adventurers").get(adventurerId);
  if (!adventurer) {
    return result({
      d10_roll: d10Roll,
      slot_name: slotName,
      slot_was_empty: true,
      message: "Adventurer not found. No item damage applied.",
    });
  }

  const equippedItemId = adventurer[SLOT_FIELD[slotName]];
  if (!equippedItemId) {
    return result({
      d10_roll: d10Roll,
      slot_name: slotName,
      slot_was_empty: true,
      message: `Hit location roll ${d10Roll} → ${slotName}: No item equipped in this slot.`,
    });
  }

  const equippedItem = table("equipped_items").get(equippedItemId);
  if (!equippedItem) {
    return result({
      d10_roll: d10Roll,
      slot_name: slotName,
      slot_was_empty: true,
      message: `Hit location roll ${d10Roll} → ${slotName}: Equipped item record not found.`,
    });
  }

  let itemName: string = equippedItem.custom_name || "Unknown Item";
  if (!itemName || itemName === "Unknown Item") {
    if (equippedItem.weapon_template_id) {
      const weapon = ref("weapons").get(equippedItem.weapon_template_id);
      if (weapon) itemName = modName(weapon.name, readMods(equippedItem.mods));
    } else if (equippedItem.armor_template_id) {
      const armor = ref("armor").get(equippedItem.armor_template_id);
      if (armor) itemName = modName(armor.name, readMods(equippedItem.mods));
    }
  }

  const previousTracks: number = equippedItem.damage_tracks || 0;
  const addedTracks = Math.min(damageAmount, MAX_DAMAGE_TRACKS - previousTracks);
  const newTracks = previousTracks + addedTracks;
  const itemDestroyed = newTracks >= MAX_DAMAGE_TRACKS;

  equippedItem.damage_tracks = newTracks;

  let message: string;
  if (addedTracks <= 0) {
    message =
      `Hit location roll ${d10Roll} → ${slotName}: ` +
      `'${itemName}' already has maximum damage tracks (${previousTracks}/${MAX_DAMAGE_TRACKS}). No further damage.`;
  } else if (itemDestroyed) {
    message =
      `Hit location roll ${d10Roll} → ${slotName}: ` +
      `'${itemName}' took ${addedTracks} damage track(s) ` +
      `(${previousTracks} → ${newTracks}/${MAX_DAMAGE_TRACKS}) — ` +
      "ITEM DESTROYED! Remove from equipment!";
  } else {
    message =
      `Hit location roll ${d10Roll} → ${slotName}: ` +
      `'${itemName}' took ${addedTracks} damage track(s) ` +
      `(${previousTracks} → ${newTracks}/${MAX_DAMAGE_TRACKS}).`;
  }

  return result({
    d10_roll: d10Roll,
    slot_name: slotName,
    item_name: itemName,
    previous_damage_tracks: previousTracks,
    added_damage_tracks: addedTracks,
    new_damage_tracks: newTracks,
    slot_was_empty: false,
    item_destroyed: itemDestroyed,
    message,
  });
}

const isInt = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v);

router("/adventurers").post("{adventurer_id}/hit-location-damage", ({ params, body }) => {
  if (body === null || typeof body !== "object" || Array.isArray(body))
    throw new HttpError(422, "body: Field required");
  const d10Roll = (body as Row).d10_roll;
  const damageAmount = (body as Row).damage_amount;
  if (!isInt(d10Roll)) throw new HttpError(422, "d10_roll: Input should be a valid integer");
  if (d10Roll < 1) throw new HttpError(422, "d10_roll: Input should be greater than or equal to 1");
  if (d10Roll > 10) throw new HttpError(422, "d10_roll: Input should be less than or equal to 10");
  if (!isInt(damageAmount)) throw new HttpError(422, "damage_amount: Input should be a valid integer");
  if (damageAmount < 1) throw new HttpError(422, "damage_amount: Input should be greater than or equal to 1");
  return applyHitLocationDamage(params.adventurer_id as string, d10Roll, damageAmount);
});
