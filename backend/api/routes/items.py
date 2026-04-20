from __future__ import annotations
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from api.routes.enums import DamagedBackpackSlot
from database import get_db
from models.items import Items

router = APIRouter()

class ItemsResponse(BaseModel):
    id: int = Field(..., description="The unique identifier of the Item")
    name: str = Field(..., description="The name of the item.")
    description: str = Field(..., description="The description of the item.")
    d100_min: int = Field(..., description="The minimum d100 roll required to obtain this item")
    d100_max: int = Field(..., description="The d100 max roll obtain to obtain this item.")
    slot: DamagedBackpackSlot = Field(..., description="The slot of the item in the backpack.")
    gold_value: int = Field(..., description="The gold value of the item.")
    modifier_number: int = Field(..., description="Any potential modifier gained from the item.")
    modified_area: str = Field(..., description="Description of the area that is modified by the use of the item or area increased.")
    damage_tracks: int = Field(..., description="Number of already damaged tracks for the item.")

    class Config:
        from_attribures = True

# --- Routes ---
@router.get("/{item_id}", response_model=ItemsResponse)
def get_item(item_id: int, db: Session = Depends(get_db)) -> ItemsResponse:
    item = db.query(Items).filter(Items.id == item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")
    return ItemsResponse.from_orm(item)

@router.get("/", response_model=list[ItemsResponse])
def get_all_items(db: Session = Depends(get_db)) -> list[ItemsResponse]:
    """"Get all Items entries from the db"""
    all_items = db.query(Items).all()
    return [ItemsResponse.from_orm(item) for item in all_items]