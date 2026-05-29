from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session
from enum import Enum

from models.geographic import Geographic
from database import get_db


router = APIRouter()

class TrapType(str, Enum):
    BALL = "ball"
    GAS = "gas"
    PENDULUM = "pendulum"
    SNAKE = "snake"
    SPIKED_PIT = "spiked_pit"
    PIT = "pit"
    CAVE_IN = "cave_in"
    SPEAR = "spear"
    FIRE = "fire"
    CROSSFIRE = "crossfire"
    CAGE = "cage"  
    BARRELS = "barrels"
    SPIDERS_WEB = "spiders_web"
    MOSS = "moss"
    CHEST = "chest"
    LAVA = "lava"
    LOCKED_CHEST = "locked_chest"
    CROSS_BRIDGE = "cross_bridge"
    JUMP_PIT = "jump_pit"
    SWIM_RIVER = "swim_river"
    TRAPPED_CHEST = "trapped_chest"
    CRYPT = "crypt"
    CHASM = "chasm"
    CARVED_CIRCLE = "carved_circle"
    FOUNTAIN = "fountain"
    TREE = "tree"
    MUSHROOMS = "mushrooms"
    SHRINE = "shrine"
    STAIRS = "stairs"
    GRATE = "grate"
    TREAURE_TROVE = "treasure_trove"
    LEVER = "lever"
    PORTCULLIS = "portcullis"
    BOULDER = "boulder"
    FORGE = "forge"
    ALTAR = "altar"
    TREASURE_HUNTER = "treasure_hunter"

class TrapEffect(BaseModel):
    trap_type: TrapType = Field(..., description="Type of trap to check for.")
    description: Optional[str] = Field(None, description="Additional details about the trap.")
    check_required: Optional[str] = Field(None, description="The ability required to check the trap.")
    check_modifier: Optional[int] = Field(None, description="Modifier to apply to the trap check.")
    success_effect: Optional[str] = Field(None, description="Effect if the trap check is successful.")
    failure_effect: Optional[str] = Field(None, description="Effect if the trap check fails.")
    skills_affected: Optional[list[str]] = Field(None, description="List of skills that are affected by the trap.")

class DetailEffects(BaseModel):
    roll_table: Optional[str] = Field(None,description="Any potential table to roll against.")
    surprise: Optional[str] = Field(None,description="Does the Monster from the Encounter table have surprise.")
    traps: Optional[list[TrapEffect]] = Field(None,description="List of traps to check for in the room.")
    poison_tracks: Optional[int] = Field(None,description="Number of pips to shade on the Poison Tracks.")
    disease_tracks: Optional[int] = Field(None,description="Number of pips to shade on the Disease Tracks.")
    damage_tracks: Optional[int] = Field(None,description="Number of pips to shade against the Damage Tracks.")
    belt_check: Optional[int] = Field(None,description="Number of Belt Checks to make.")
    lever_track: Optional[int] = Field(None,description="Number to add to Lever Tracks.")
    modifier: Optional[int] = Field(None,description="Number to modify the d100 roll with.")

class GeographicResponse(BaseModel):
    id: int
    name: str
    d100_min: int
    d100_max: int
    details: str
    detail_effects: list[DetailEffects]

    class Config:
        from_attributes = True

@router.get("/roll/{roll_value}", response_model=GeographicResponse)
def get_geographic_by_roll(roll_value: int, db: Session = Depends(get_db)):
    """Return the geographic location whose d100_min <= roll_value <= d100_max."""
    geographic = db.query(Geographic).filter(
        Geographic.d100_min <= roll_value,
        Geographic.d100_max >= roll_value,
    ).first()
    if not geographic:
        raise HTTPException(status_code=404, detail=f"No geographic locations found for roll {roll_value}")
    return geographic

@router.get("/geographic", response_model=list[GeographicResponse])
def get_geographic_locations(db: Session = Depends(get_db)):
    """
    Retrieve a list of all geographic locations available in the game.
    """
    geographic_locations = db.query(Geographic).all()
    return geographic_locations

@router.get("/geographic/{geographic_id}", response_model=GeographicResponse)
def get_geographic_location(geographic_id: int, db: Session = Depends(get_db)):
    """
    Retrieve details of a specific geographic location by its ID.
    """
    geographic = db.query(Geographic).filter(Geographic.id == geographic_id).first()
    if not geographic:
        raise HTTPException(status_code=404, detail="Geographic location not found")
    return geographic
