from __future__ import annotations

from typing import Optional, Union

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from models.needed import Needed
from database import get_db


router = APIRouter()

class DetailsEffects(BaseModel):
    picks: Optional[int] = Field(None,description="Number of picks to be added to the Picks.")
    food: Optional[int]= Field(None,description="Number of Food added to the food count.")
    oil: Optional[int] = Field(None,description="Amount of oil to add to adventure sheet.")
    modifier: Optional[str] = Field(None,description="The particular modifier to be adjusted.")
    amount: Optional[int] = Field(None,description="The amount of modification.")
    duration: Optional[str] = Field(None,description="The duration of the modifier.")
    poison_tracks: Optional[int] = Field(None,description="The amount of pips to modify on the Poison Tracks.")
    health_points: Optional[int] = Field(None,description="The amount of health points to be modified.")
    disease_tracks: Optional[int] = Field(None,description="The amount of pips to modify on the Disease Tracks.")
    cast_scroll: Optional[str] = Field(None,description="Name of the spell to be cast.")
    next_table: Optional[int] = Field(None,description="The amount of modifier to be applied to the next table roll.")

class NeededResponse(BaseModel):
    id: int
    item_name: str
    details: str
    d100_min: int
    d100_max: int
    gold_value: int
    details_effects: list[DetailsEffects]

    class Config:
        from_attributes = True

@router.get("/roll/{roll_value}", response_model=NeededResponse)
def get_needed_by_roll(roll_value: int, db: Session = Depends(get_db)):
    """Return the needed item whose d100_min <= roll_value <= d100_max."""
    needed = db.query(Needed).filter(
        Needed.d100_min <= roll_value,
        Needed.d100_max >= roll_value,
    ).first()
    if not needed:
        raise HTTPException(status_code=404, detail=f"No needed items found for roll {roll_value}")
    return needed

@router.get("/needed", response_model=list[NeededResponse])
def get_needed(db: Session = Depends(get_db)):
    """
    Retrieve a list of all needed items available in the game.
    """
    neededs = db.query(Needed).all()
    return neededs

@router.get("/needed/{needed_id}", response_model=NeededResponse)
def get_needed(needed_id: int, db: Session = Depends(get_db)):
    """
    Retrieve details of a specific needed item by its ID.
    """
    needed = db.query(Needed).filter(Needed.id == needed_id).first()
    if not needed:
        raise HTTPException(status_code=404, detail="Needed item not found")
    return needed