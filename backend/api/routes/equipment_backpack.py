from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from database import get_db

router = APIRouter()


class EquipmentBackpackItemResponse(BaseModel):
    id: str
    slot: int
    name: str
    item_category: str  # "armor", "shield", or "weapon"
    armor_template_id: Optional[int]
    weapon_template_id: Optional[int]
    damage_modifier: int = 0    # weapon DMG
    as_value: int = 0           # armor/shield DEF
    gold_cost: int
    fix_cost: int
    damage_tracks: int
    armor_slot: Optional[str] = None

    class Config:
        from_attributes = True


class EquipmentBackpackAddRequest(BaseModel):
    slot: int
    armor_template_id: Optional[int] = None
    weapon_template_id: Optional[int] = None
    damage_tracks: int = 0


class EquipmentBackpackDamageTracksRequest(BaseModel):
    damage_tracks: int


def build_response(item, db: Session) -> EquipmentBackpackItemResponse:
    from models.armor import Armor
    from models.weapons import Weapon

    if item.armor_template_id:
        t = db.query(Armor).filter(Armor.id == item.armor_template_id).first()
        if t:
            return EquipmentBackpackItemResponse(
                id=item.id,
                slot=item.slot,
                name=t.name,
                item_category=t.as_type,
                armor_template_id=t.id,
                weapon_template_id=None,
                as_value=t.as_value,
                gold_cost=t.gold_cost,
                fix_cost=t.fix_cost,
                damage_tracks=item.damage_tracks or 0,
                armor_slot=t.slot.value if hasattr(t, 'slot') else None,
            )
    elif item.weapon_template_id:
        t = db.query(Weapon).filter(Weapon.id == item.weapon_template_id).first()
        if t:
            return EquipmentBackpackItemResponse(
                id=item.id,
                slot=item.slot,
                name=t.name,
                item_category="weapon",
                armor_template_id=None,
                weapon_template_id=t.id,
                damage_modifier=t.damage_modifier,
                gold_cost=t.gold_cost,
                fix_cost=t.fix_cost,
                damage_tracks=item.damage_tracks or 0,
                armor_slot="Weapon",
            )
    raise HTTPException(status_code=500, detail="Could not resolve backpack item template")


@router.get("/{adventurer_id}/equipment-backpack", response_model=list[EquipmentBackpackItemResponse])
def get_equipment_backpack(adventurer_id: str, db: Session = Depends(get_db)):
    """List all equipment backpack items for an adventurer."""
    from models.equipment_backpack import EquipmentBackpackItem

    items = db.query(EquipmentBackpackItem).filter(
        EquipmentBackpackItem.adventurer_id == adventurer_id
    ).order_by(EquipmentBackpackItem.slot).all()

    result = []
    for item in items:
        try:
            result.append(build_response(item, db))
        except HTTPException:
            pass
    return result


@router.post("/{adventurer_id}/equipment-backpack", response_model=EquipmentBackpackItemResponse)
def add_equipment_backpack_item(
    adventurer_id: str,
    body: EquipmentBackpackAddRequest,
    db: Session = Depends(get_db),
):
    """Add an item to a slot in the equipment backpack."""
    from models.equipment_backpack import EquipmentBackpackItem
    from models.adventurer import Adventurer

    adventurer = db.query(Adventurer).filter(Adventurer.id == adventurer_id).first()
    if not adventurer:
        raise HTTPException(status_code=404, detail="Adventurer not found")

    if body.slot < 1 or body.slot > 10:
        raise HTTPException(status_code=400, detail="Slot must be between 1 and 10")

    if body.armor_template_id is None and body.weapon_template_id is None:
        raise HTTPException(status_code=400, detail="Must provide armor_template_id or weapon_template_id")

    existing = db.query(EquipmentBackpackItem).filter(
        EquipmentBackpackItem.adventurer_id == adventurer_id,
        EquipmentBackpackItem.slot == body.slot,
    ).first()
    if existing:
        raise HTTPException(status_code=400, detail=f"Slot {body.slot} is already occupied")

    new_item = EquipmentBackpackItem(
        adventurer_id=adventurer_id,
        slot=body.slot,
        armor_template_id=body.armor_template_id,
        weapon_template_id=body.weapon_template_id,
        damage_tracks=body.damage_tracks or 0,
    )
    db.add(new_item)
    db.commit()
    db.refresh(new_item)

    return build_response(new_item, db)


@router.patch("/{adventurer_id}/equipment-backpack/{slot}/damage-tracks", response_model=EquipmentBackpackItemResponse)
def update_equipment_backpack_damage_tracks(
    adventurer_id: str,
    slot: int,
    body: EquipmentBackpackDamageTracksRequest,
    db: Session = Depends(get_db),
):
    """Update damage tracks for an equipment backpack item."""
    from models.equipment_backpack import EquipmentBackpackItem

    item = db.query(EquipmentBackpackItem).filter(
        EquipmentBackpackItem.adventurer_id == adventurer_id,
        EquipmentBackpackItem.slot == slot,
    ).first()
    if not item:
        raise HTTPException(status_code=404, detail="No item in that slot")

    item.damage_tracks = body.damage_tracks
    db.commit()
    db.refresh(item)

    return build_response(item, db)


@router.delete("/{adventurer_id}/equipment-backpack/{slot}")
def remove_equipment_backpack_item(
    adventurer_id: str,
    slot: int,
    db: Session = Depends(get_db),
):
    """Remove an item from an equipment backpack slot."""
    from models.equipment_backpack import EquipmentBackpackItem

    item = db.query(EquipmentBackpackItem).filter(
        EquipmentBackpackItem.adventurer_id == adventurer_id,
        EquipmentBackpackItem.slot == slot,
    ).first()
    if not item:
        raise HTTPException(status_code=404, detail="No item in that slot")

    db.delete(item)
    db.commit()

    return {"message": "Equipment backpack item removed successfully"}


class ReorderBackpackRequest(BaseModel):
    from_slot: int
    to_slot: int


@router.post("/{adventurer_id}/equipment-backpack/reorder")
def reorder_equipment_backpack(
    adventurer_id: str,
    body: ReorderBackpackRequest,
    db: Session = Depends(get_db),
):
    """Move a backpack item to a different slot, swapping if the target is occupied."""
    from models.equipment_backpack import EquipmentBackpackItem

    if body.from_slot == body.to_slot:
        return {"message": "No change"}

    from_item = db.query(EquipmentBackpackItem).filter(
        EquipmentBackpackItem.adventurer_id == adventurer_id,
        EquipmentBackpackItem.slot == body.from_slot,
    ).first()
    if not from_item:
        raise HTTPException(status_code=404, detail="No item in source slot")

    to_item = db.query(EquipmentBackpackItem).filter(
        EquipmentBackpackItem.adventurer_id == adventurer_id,
        EquipmentBackpackItem.slot == body.to_slot,
    ).first()

    if to_item:
        # Swap: use a temp slot value to avoid any transient collision
        to_item.slot = -1
        db.flush()
        to_item.slot = body.from_slot

    from_item.slot = body.to_slot
    db.commit()
    return {"message": "Reordered successfully"}


class SellBackpackItemResponse(BaseModel):
    gold_earned: int
    new_gold: int


@router.post("/{adventurer_id}/equipment-backpack/{slot}/sell", response_model=SellBackpackItemResponse)
def sell_equipment_backpack_item(
    adventurer_id: str,
    slot: int,
    db: Session = Depends(get_db),
):
    """Sell an item from the equipment backpack, crediting its gold value to the adventurer."""
    from models.equipment_backpack import EquipmentBackpackItem
    from models.armor import Armor
    from models.weapons import Weapon
    from models.adventurer import Adventurer

    adventurer = db.query(Adventurer).filter(Adventurer.id == adventurer_id).first()
    if not adventurer:
        raise HTTPException(status_code=404, detail="Adventurer not found")

    item = db.query(EquipmentBackpackItem).filter(
        EquipmentBackpackItem.adventurer_id == adventurer_id,
        EquipmentBackpackItem.slot == slot,
    ).first()
    if not item:
        raise HTTPException(status_code=404, detail="No item in that slot")

    damage_tracks = item.damage_tracks or 0
    gold_earned = 0
    if item.armor_template_id:
        t = db.query(Armor).filter(Armor.id == item.armor_template_id).first()
        if t:
            gold_earned = max(0, t.gold_cost - damage_tracks * t.fix_cost)
    elif item.weapon_template_id:
        t = db.query(Weapon).filter(Weapon.id == item.weapon_template_id).first()
        if t:
            gold_earned = max(0, t.gold_cost - damage_tracks * t.fix_cost)

    db.delete(item)
    adventurer.gold += gold_earned
    db.commit()

    return SellBackpackItemResponse(gold_earned=gold_earned, new_gold=adventurer.gold)
