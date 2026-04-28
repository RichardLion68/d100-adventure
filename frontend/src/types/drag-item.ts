import type { Armor } from "../components/EquipmentSection";

export interface DragItem extends Armor {
  itemType: "armor" | "weapon";
  _backpackSlot?: number;
}
