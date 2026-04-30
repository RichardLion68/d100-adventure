import type { Armor } from "../components/EquipmentSection";

export interface DragItem extends Armor {
  itemType: "armor" | "weapon" | "item";
  _backpackSlot?: number;
  item_template_id?: number;
  quantity?: number;
  gold_value?: number;
}
