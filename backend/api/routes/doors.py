from __future__ import annotations

from typing import Optional, Union

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from models.doors import Door
from database import get_db

router = APIRouter()

class CheckDetails(BaseModel):
    test: str = Field(...,description="The ability to test against to open the door.")
    test_modifier: Optional[int] = Field(None, description="The amount to reduce the stat check by.")
    skills: Optional[str] = Field(None,description="Any skills that can be used to add ranks to the check.")
    success: Optional[str] = Field(None,description="What happens with a successful skill check")
    picks_lost: Optional[int] = Field(None,description="Number of picks lost with the failed attempt")
    time_tracks: Optional[int] = Field(None,description="Number of Time Tracks to shade for the failed attempt")
    health_lost: Optional[int] = Field(None,description="Number of health points lost from the attempt")

class DoorResponse(BaseModel):
    id: int
    door_type: str
    description: str
    code: str
    d100_min: int
    d100_max: int
    check_details: list[CheckDetails]

    class Config:
        from_attributes: True

@router.get("/roll/{roll_value}", response_model=DoorResponse)
def get_door_by_roll(roll_value: int, db: Session = Depends(get_db)):
    """Return the door whose d100_min <= roll_value <= d100_max."""
    door = db.query(Door).filter(
        Door.d100_min <= roll_value,
        Door.d100_max >= roll_value,
    ).first()
    if not door:
        raise HTTPException(status_code=404, detail=f"No Doors found for roll {roll_value}")
    return door

@router.get("/doors", response_model=list[DoorResponse])
def get_doors(db: Session = Depends(get_db)):
    """
    Retrieve a list of all doors available in the game.
    """
    doors = db.query(Door).all()
    return doors

@router.get("/doors/{door_id}", response_model=DoorResponse)
def get_door(door_id: int, db: Session = Depends(get_db)):
    """
    Retrieve details of a specific door by its ID.
    """
    door = db.query(Door).filter(door.id == door).first()
    if not door:
        raise HTTPException(status_code=404, detail="Curse not found")
    return door