from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from database import get_db

router = APIRouter()


class ItemBackpackSlotResponse(BaseModel):
    id: str
    slot: int
    item_template_id: int
    item_name: str
    quantity: int
    gold_value: int

    class Config:
        from_attributes = True


class ItemBackpackAddRequest(BaseModel):
    item_template_id: int
    quantity: int = 1


class ItemBackpackSetQuantityRequest(BaseModel):
    quantity: int


def build_response(slot_obj, db: Session) -> ItemBackpackSlotResponse:
    from models.items import Items

    t = db.query(Items).filter(Items.id == slot_obj.item_template_id).first()
    if not t:
        raise HTTPException(status_code=500, detail="Could not resolve item template")
    return ItemBackpackSlotResponse(
        id=slot_obj.id,
        slot=slot_obj.slot,
        item_template_id=t.id,
        item_name=t.name,
        quantity=slot_obj.quantity,
        gold_value=t.gold_value,
    )


@router.get("/{adventurer_id}/item-backpack", response_model=list[ItemBackpackSlotResponse])
def get_item_backpack(adventurer_id: str, db: Session = Depends(get_db)):
    """List all item backpack slots for an adventurer."""
    from models.item_backpack import ItemBackpackSlot

    slots = db.query(ItemBackpackSlot).filter(
        ItemBackpackSlot.adventurer_id == adventurer_id
    ).order_by(ItemBackpackSlot.slot).all()

    result = []
    for s in slots:
        try:
            result.append(build_response(s, db))
        except HTTPException:
            pass
    return result


@router.post("/{adventurer_id}/item-backpack", response_model=ItemBackpackSlotResponse)
def add_item_backpack_slot(
    adventurer_id: str,
    body: ItemBackpackAddRequest,
    db: Session = Depends(get_db),
):
    """Add an item to the item backpack. Increments quantity if item already present."""
    from models.item_backpack import ItemBackpackSlot
    from models.adventurer import Adventurer

    adventurer = db.query(Adventurer).filter(Adventurer.id == adventurer_id).first()
    if not adventurer:
        raise HTTPException(status_code=404, detail="Adventurer not found")

    # Check if this item type already exists in the backpack
    existing = db.query(ItemBackpackSlot).filter(
        ItemBackpackSlot.adventurer_id == adventurer_id,
        ItemBackpackSlot.item_template_id == body.item_template_id,
    ).first()

    if existing:
        existing.quantity += body.quantity
        db.commit()
        db.refresh(existing)
        return build_response(existing, db)

    # New item type – find lowest unused slot
    used_slots = {
        s.slot for s in db.query(ItemBackpackSlot).filter(
            ItemBackpackSlot.adventurer_id == adventurer_id
        ).all()
    }
    new_slot = None
    for i in range(1, 16):
        if i not in used_slots:
            new_slot = i
            break

    if new_slot is None:
        raise HTTPException(status_code=400, detail="All 15 item backpack slots are full")

    new_entry = ItemBackpackSlot(
        adventurer_id=adventurer_id,
        slot=new_slot,
        item_template_id=body.item_template_id,
        quantity=body.quantity,
    )
    db.add(new_entry)
    db.commit()
    db.refresh(new_entry)

    return build_response(new_entry, db)


@router.put("/{adventurer_id}/item-backpack/{slot}", response_model=ItemBackpackSlotResponse)
def set_item_backpack_quantity(
    adventurer_id: str,
    slot: int,
    body: ItemBackpackSetQuantityRequest,
    db: Session = Depends(get_db),
):
    """Set the quantity for a specific item backpack slot."""
    from models.item_backpack import ItemBackpackSlot

    if body.quantity < 1:
        raise HTTPException(status_code=400, detail="Quantity must be at least 1")

    slot_obj = db.query(ItemBackpackSlot).filter(
        ItemBackpackSlot.adventurer_id == adventurer_id,
        ItemBackpackSlot.slot == slot,
    ).first()
    if not slot_obj:
        raise HTTPException(status_code=404, detail="No item in that slot")

    slot_obj.quantity = body.quantity
    db.commit()
    db.refresh(slot_obj)

    return build_response(slot_obj, db)


@router.delete("/{adventurer_id}/item-backpack/{slot}")
def delete_item_backpack_slot(
    adventurer_id: str,
    slot: int,
    db: Session = Depends(get_db),
):
    """Remove an item slot from the item backpack."""
    from models.item_backpack import ItemBackpackSlot

    slot_obj = db.query(ItemBackpackSlot).filter(
        ItemBackpackSlot.adventurer_id == adventurer_id,
        ItemBackpackSlot.slot == slot,
    ).first()
    if not slot_obj:
        raise HTTPException(status_code=404, detail="No item in that slot")

    db.delete(slot_obj)
    db.commit()

    return {"message": "Item backpack slot removed successfully"}
