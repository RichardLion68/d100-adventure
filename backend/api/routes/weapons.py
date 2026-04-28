from __future__ import annotations
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field, field_serializer
from sqlalchemy.orm import Session

from models.weapons import Weapon
from database import get_db


router = APIRouter()

class WeaponResponse(BaseModel):
    id: int = Field(..., description="The unique identifier of the weapon")
    name: str = Field(..., description="The name of the weapon")
    description: str = Field(..., description="A detailed description of the weapon's appearance and properties")
    d100_min: int = Field(..., description="The minimum d100 roll required to obtain this weapon")
    d100_max: int = Field(..., description="The maximum d100 roll required to obtain this weapon")
    combat_type: str = Field(..., description="The combat type of the weapon (e.g., 'melee' or 'ranged')")
    one_handed: bool = Field(..., description="Whether the weapon is one-handed (true) or two-handed (false)")
    damage_modifier: int = Field(..., description="The damage modifier provided by this weapon (e.g., +1, +2, etc.)")
    gold_cost: int = Field(..., description="The gold cost of the weapon if it were to be purchased from a merchant")
    fix_cost: int = Field(..., description="The cost in gold to fix the weapon if it were damaged") 
    created_at: datetime = Field(..., description="The timestamp when the weapon was created")
    
    @field_serializer('created_at')
    def serialize_created_at(self, value):
        return value.isoformat() if value else None

    class Config:
        from_attributes = True

@router.get("/", response_model=list[WeaponResponse])
def get_weapons(db: Session = Depends(get_db)):
    """
    Retrieve a list of all weapons available in the game.
    """
    weapons = db.query(Weapon).all()
    return weapons

@router.get("/{weapon_id}", response_model=WeaponResponse)
def get_weapon(weapon_id: int, db: Session = Depends(get_db)):
    """
    Retrieve details of a specific weapon by its ID.
    """
    weapon = db.query(Weapon).filter(Weapon.id == weapon_id).first()
    if not weapon:
        raise HTTPException(status_code=404, detail="Weapon not found")
    return weapon


@router.get("/roll/{roll_value}", response_model=WeaponResponse)
def get_weapon_by_roll(roll_value: int, db: Session = Depends(get_db)):
    """
    Retrieve a weapon based on a d100 roll value.
    """
    weapon = db.query(Weapon).filter(
        Weapon.d100_min <= roll_value,
        Weapon.d100_max >= roll_value
    ).first()
    
    if not weapon:
        raise HTTPException(status_code=404, detail=f"No weapon found for roll value {roll_value}")
    
    return weapon
