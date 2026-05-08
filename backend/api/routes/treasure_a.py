from __future__ import annotations

from typing import Optional, Union, List

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from models.treasure_a import TreasureA

from database import get_db

router = APIRouter()

class TreasureAResponse(BaseModel):
    id: int
    treasure_name: str
    treasure_description: str
    d100_min: int
    d100_max: int
    gp_value: int
    modifier: float
    apply_to: Optional[str]
    duration: Optional[str]
    item_type: Optional[str]
    table: Optional[str]


    class Config:
        from_attributes: True

@router.get("/roll/{roll_value}", response_model=TreasureAResponse)
def get_treasure_a_by_roll(roll_value: int, db: Session = Depends(get_db)):
    """Return the result from Treasure A whose d100_min <= roll_value <= d100_max."""
    treasure_a = db.query(TreasureA).filter(
        TreasureA.d100_min <= roll_value,
        TreasureA.d100_max >= roll_value,
    ).first()
    if not treasure_a:
        raise HTTPException(status_code=404, detail=f"No Treasure A Results found for roll {roll_value}")
    return treasure_a

@router.get("/treasure_a", response_model=list[TreasureAResponse])
def get_treasure_a(db: Session = Depends(get_db)):
    """
    Retrieve a list of all Treasure A items available in the game.
    """
    treasure_a = db.query(TreasureA).all()
    return treasure_a

@router.get("/treasure_a/{treasure_a_id}", response_model=TreasureAResponse)
def get_treasure_a(treasure_a_id: int, db: Session = Depends(get_db)):
    """
    Retrieve details of a specific Treasure A item by its ID.
    """
    treasure_a = db.query(TreasureA).filter(treasure_a.id == treasure_a).first()
    if not treasure_a:
        raise HTTPException(status_code=404, detail="Treasure A item not found")
    return treasure_a
