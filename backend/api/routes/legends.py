from __future__ import annotations

from typing import Optional, Union, List

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from models.legends import Legends

from database import get_db

router = APIRouter()

class LegendsResponse(BaseModel):
    id: int
    legends_name: str
    d100_min: int
    d100_max: int
    gp_value: int
    fix_cost: int
    adjustment_number: int
    adjustment_value: int
    special_effect: Optional[str]

    class Config:
        from_attributes: True

@router.get("/roll/{roll_value}", response_model=LegendsResponse)
def get_legends_by_roll(roll_value: int, db: Session = Depends(get_db)):
    """Return the result from Legends table whose d100_min <= roll_value <= d100_max."""
    legends = db.query(Legends).filter(
        Legends.d100_min <= roll_value,
        Legends.d100_max >= roll_value,
    ).first()
    if not legends:
        raise HTTPException(status_code=404, detail=f"No Legends Results found for roll {roll_value}")
    return legends

@router.get("/legends", response_model=list[LegendsResponse])
def get_legends(db: Session = Depends(get_db)):
    """
    Retrieve a list of all Legends available in the game.
    """
    legends = db.query(Legends).all()
    return legends

@router.get("/legends/{legends_id}", response_model=LegendsResponse)
def get_legends(legends_id: int, db: Session = Depends(get_db)):
    """
    Retrieve details of a specific Legends item by its ID.
    """
    legends = db.query(Legends).filter(legends.id == legends).first()
    if not legends:
        raise HTTPException(status_code=404, detail="Legends item not found")
    return legends
