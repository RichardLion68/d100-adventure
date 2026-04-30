from __future__ import annotations

from typing import Optional, Union

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from models.boosts import Boost
from database import get_db


router = APIRouter()

class Effects(BaseModel):
    type: str = Field(..., description="Type of the boost to be applied.")
    stat: Optional[str] = Field(None, description="The stat to be modified.")
    value: Optional[Union[int, str]] = Field(None, description="The amount of the modifier to be applied")
    duration: Optional[str] = Field(None, description="The duration, if any, for the applied boost.")
    table: Optional[str] = Field(None, description="The table from which a roll must be made.")
    quantity: Optional[int] = Field(None, description="The number of items to roll on the table.")
    value_alt: Optional[int] = Field(None, description="The amount to boost a stat if it is a shaded stat.")

class BoostResponse(BaseModel):
    id: int 
    d100_min: int
    d100_max: int
    name: str 
    description: str 
    effects: list[Effects]

    class Config:
        from_attributes = True

@router.get("/roll/{roll_value}", response_model=BoostResponse)
def get_boost_by_roll(roll_value: int, db: Session = Depends(get_db)):
    """Return the boost whose d100_min <= roll_value <= d100_max."""
    boost = db.query(Boost).filter(
        Boost.d100_min <= roll_value,
        Boost.d100_max >= roll_value,
    ).first()
    if not boost:
        raise HTTPException(status_code=404, detail=f"No boosts found for roll {roll_value}")
    return boost

@router.get("/boosts", response_model=list[BoostResponse])
def get_boosts(db: Session = Depends(get_db)):
    """
    Retrieve a list of all boosts available in the game.
    """
    boosts = db.query(Boost).all()
    return boosts

@router.get("/boosts/{boost_id}", response_model=BoostResponse)
def get_boost(boost_id: int, db: Session = Depends(get_db)):
    """
    Retrieve details of a specific boost by its ID.
    """
    boost = db.query(Boost).filter(Boost.id == boost_id).first()
    if not boost:
        raise HTTPException(status_code=404, detail="Boost not found")
    return boost
