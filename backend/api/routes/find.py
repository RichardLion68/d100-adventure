from __future__ import annotations

from typing import Optional, Union

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from models.find import Find
from database import get_db


router = APIRouter()

class DetailEffects(BaseModel):
    roll_table: Optional[str] = Field(None,description="Any potential table to roll against.")
    surprise: Optional[str] = Field(None,description="Does the Monster from the Encounter table have surprise.")
    poison_tracks: Optional[int] = Field(None,description="Number of pips to shade on the Poison Tracks.")
    disease_tracks: Optional[int] = Field(None,description="Number of pips to shade on the Disease Tracks.")
    damage_tracks: Optional[int] = Field(None,description="Number of pips to shade against the Damage Tracks.")
    belt_check: Optional[int] = Field(None,description="Number of Belt Checks to make.")
    tomb_check: Optional[str] = Field(None,description="Indicator to make a Tomb Check.")
    magic_scroll: Optional[int] = Field(None,description="Amount of gold cost for the scroll if user wants to sell.")
    lever_track: Optional[int] = Field(None,description="Number to add to Lever Tracks.")
    secret_tunnel: Optional[int] = Field(None,description="Number of secret tunnels available to open in room.")
    count: Optional[int] = Field(None,description="Number of spells to roll on Spell Table.")
    modifier: Optional[int] = Field(None,description="Number to modify the d100 roll with.")

class FindResponse(BaseModel):
    id: int
    time_modifier: int
    d100_min: int
    d100_max: int
    details: str
    detail_effects: list[DetailEffects]

    class Config:
        from_attributes = True

@router.get("/roll/{roll_value}", response_model=FindResponse)
def get_find_by_roll(roll_value: int, db: Session = Depends(get_db)):
    """Return the find whose d100_min <= roll_value <= d100_max."""
    find = db.query(Find).filter(
        Find.d100_min <= roll_value,
        Find.d100_max >= roll_value,
    ).first()
    if not find:
        raise HTTPException(status_code=404, detail=f"No finds found for roll {roll_value}")
    return find

@router.get("/finds", response_model=list[FindResponse])
def get_finds(db: Session = Depends(get_db)):
    """
    Retrieve a list of all finds available in the game.
    """
    finds = db.query(Find).all()
    return finds

@router.get("/finds/{find_id}", response_model=FindResponse)
def get_find(find_id: int, db: Session = Depends(get_db)):
    """
    Retrieve details of a specific find by its ID.
    """
    find = db.query(Find).filter(Find.id == find_id).first()
    if not find:
        raise HTTPException(status_code=404, detail="Find not found")
    return find
