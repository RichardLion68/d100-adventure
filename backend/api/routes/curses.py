from __future__ import annotations

from typing import Optional, Union

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from models.curses import Curse
from database import get_db

router = APIRouter()
class Effects(BaseModel):
    type: str = Field(..., description="Type of the curse to be applied.")
    stat: Optional[str] = Field(None, description="The stat to be modified.")
    value: Optional[Union[int, str]] = Field(None, description="The amount of the modifier to be applied")
    duration: Optional[str] = Field(None, description="The duration, if any, for the applied boost.")
    table: Optional[str] = Field(None, description="The table from which a roll must be made.")
    quantity: Optional[int] = Field(None, description="The number of items to roll on the table.")
    value_alt: Optional[int] = Field(None, description="The amount to boost a stat if it is a shaded stat.")
    damage_tracks: Optional[str] = Field(None, description="The damage track to update.")

class CurseResponse(BaseModel):
    id: int
    d100_min: int
    d100_max: int
    name: str
    description: str
    effects: list[Effects]
    class Config:
        from_attributes = True


@router.get("/roll/{roll_value}", response_model=CurseResponse)
def get_curse_by_roll(roll_value: int, db: Session = Depends(get_db)):
    """Return the curse whose d100_min <= roll_value <= d100_max."""
    curse = db.query(Curse).filter(
        Curse.d100_min <= roll_value,
        Curse.d100_max >= roll_value,
    ).first()
    if not curse:
        raise HTTPException(status_code=404, detail=f"No curses found for roll {roll_value}")
    return curse

@router.get("/curses", response_model=list[CurseResponse])
def get_curses(db: Session = Depends(get_db)):
    """
    Retrieve a list of all curses available in the game.
    """
    curses = db.query(Curse).all()
    return curses

@router.get("/curses/{curse_id}", response_model=CurseResponse)
def get_curse(curse_id: int, db: Session = Depends(get_db)):
    """
    Retrieve details of a specific curse by its ID.
    """
    curse = db.query(Curse).filter(curse.id == curse).first()
    if not curse:
        raise HTTPException(status_code=404, detail="Curse not found")
    return curse
