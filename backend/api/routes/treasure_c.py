from __future__ import annotations

from typing import Optional, Union, List

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from models.treasure_c import TreasureC

from database import get_db

router = APIRouter()

class TreasureCResponse(BaseModel):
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
    roll_number: Optional[int]
    table: Optional[str]


    class Config:
        from_attributes: True

@router.get("/roll/{roll_value}", response_model=TreasureCResponse)
def get_treasure_c_by_roll(roll_value: int, db: Session = Depends(get_db)):
    """Return the result from Treasure C whose d100_min <= roll_value <= d100_max."""
    treasure_c = db.query(TreasureC).filter(
        TreasureC.d100_min <= roll_value,
        TreasureC.d100_max >= roll_value,
    ).first()
    if not treasure_c:
        raise HTTPException(status_code=404, detail=f"No Treasure C Results found for roll {roll_value}")
    return treasure_c

@router.get("/treasure_c", response_model=list[TreasureCResponse])
def get_treasure_c(db: Session = Depends(get_db)):
    """
    Retrieve a list of all Treasure C items available in the game.
    """
    treasure_c = db.query(TreasureC).all()
    return treasure_c

@router.get("/treasure_c/{treasure_c_id}", response_model=TreasureCResponse)
def get_treasure_c(treasure_c_id: int, db: Session = Depends(get_db)):
    """
    Retrieve details of a specific Treasure C item by its ID.
    """
    treasure_c = db.query(TreasureC).filter(treasure_c.id == treasure_c).first()
    if not treasure_c:
        raise HTTPException(status_code=404, detail="Treasure C item not found")
    return treasure_c
