from __future__ import annotations

from typing import Optional, Union, List

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from models.treasure_b import TreasureB

from database import get_db

router = APIRouter()

class TreasureBResponse(BaseModel):
    id: int
    treasure_name: str
    treasure_description: str
    d100_min: int
    d100_max: int
    gp_value: int
    modifier: Optional[float]
    apply_to: Optional[str]
    duration: Optional[str]
    item_type: Optional[str]
    table: Optional[str]


    class Config:
        from_attributes: True

@router.get("/roll/{roll_value}", response_model=TreasureBResponse)
def get_treasure_b_by_roll(roll_value: int, db: Session = Depends(get_db)):
    """Return the result from Treasure B whose d100_min <= roll_value <= d100_max."""
    treasure_b = db.query(TreasureB).filter(
        TreasureB.d100_min <= roll_value,
        TreasureB.d100_max >= roll_value,
    ).first()
    if not treasure_b:
        raise HTTPException(status_code=404, detail=f"No Treasure B Results found for roll {roll_value}")
    return treasure_b

@router.get("/treasure_b", response_model=list[TreasureBResponse])
def get_treasure_b(db: Session = Depends(get_db)):
    """
    Retrieve a list of all Treasure B items available in the game.
    """
    treasure_b = db.query(TreasureB).all()
    return treasure_b

@router.get("/treasure_b/{treasure_b_id}", response_model=TreasureBResponse)
def get_treasure_b(treasure_b_id: int, db: Session = Depends(get_db)):
    """
    Retrieve details of a specific Treasure B item by its ID.
    """
    treasure_b = db.query(TreasureB).filter(treasure_b.id == treasure_b).first()
    if not treasure_b:
        raise HTTPException(status_code=404, detail="Treasure B item not found")
    return treasure_b
