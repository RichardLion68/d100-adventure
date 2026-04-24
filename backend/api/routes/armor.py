from __future__ import annotations
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from api.routes.enums import ArmorSlot
from database import get_db
from models.armor import Armor

router = APIRouter()

# --- Response Schemas ---
class ArmorResponse(BaseModel):
    id: int = Field(..., description="The unique identifier of the armor")
    name: str = Field(..., description="The name of the armor")
    description: str = Field(..., description="A detailed description of the armor's appearance and properties")
    d100_min: int = Field(..., description="The minimum d100 roll required to obtain this armor")
    d100_max: int = Field(..., description="The maximum d100 roll required to obtain this armor")
    slot: ArmorSlot = Field(..., description="The armor slot this piece of armor occupies (e.g., 'Head', 'Torso', 'Legs')")
    as_type: str = Field(..., description="Is this armor or shield?")
    as_value: int = Field(..., description="The armor/shield value provided by this piece of equipment")
    gold_cost: int = Field(..., description="The gold cost of the armor if it were to be purchased from a merchant")
    fix_cost: int = Field(..., description="The gold cost to fix the armor if it were damaged")
    created_at: datetime = Field(..., description="The timestamp when the armor was created")

    class Config:
        from_attributes = True

# --- Routes ---
@router.get("/roll/{roll}", response_model=ArmorResponse)
def get_armor_by_roll(roll: int, db: Session = Depends(get_db)) -> ArmorResponse:
    """Get armor by d100 roll. Returns the armor where d100_min <= roll <= d100_max."""
    if roll < 1 or roll > 100:
        raise HTTPException(status_code=400, detail="Roll must be between 1 and 100")
    
    armor = db.query(Armor).filter(Armor.d100_min <= roll, Armor.d100_max >= roll).first()
    if not armor:
        raise HTTPException(status_code=404, detail="No armor found for that roll")
    return ArmorResponse.from_orm(armor)

@router.get("/{armor_id}", response_model=ArmorResponse)
def get_armor(armor_id: int, db: Session = Depends(get_db)) -> ArmorResponse:
    armor = db.query(Armor).filter(Armor.id == armor_id).first()
    if not armor:
        raise HTTPException(status_code=404, detail="Armor not found")
    return ArmorResponse.from_orm(armor)    

@router.get("/", response_model=list[ArmorResponse])
def get_all_armor(db: Session = Depends(get_db)) -> list[ArmorResponse]:
    """Get all armor entries from the database"""
    all_armor = db.query(Armor).all()
    return [ArmorResponse.from_orm(armor) for armor in all_armor]

