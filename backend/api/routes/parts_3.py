from __future__ import annotations

from typing import Optional, Union, List

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from models.parts_3 import Parts3

from database import get_db

router = APIRouter()

class Parts3Response(BaseModel):
    id: int
    part_name: str
    part_description: str
    d100_min: int
    d100_max: int
    gp_value: int
    special_effect: Optional[str]

    class Config:
        from_attributes: True

@router.get("/roll/{roll_value}", response_model=Parts3Response)
def get_parts_3_by_roll(roll_value: int, db: Session = Depends(get_db)):
    """Return the result from Parts 3 table whose d100_min <= roll_value <= d100_max."""
    parts_3 = db.query(Parts3).filter(
        Parts3.d100_min <= roll_value,
        Parts3.d100_max >= roll_value,
    ).first()
    if not parts_3:
        raise HTTPException(status_code=404, detail=f"No Parts 3 Results found for roll {roll_value}")
    return parts_3

@router.get("/parts_3", response_model=list[Parts3Response])
def get_parts_3(db: Session = Depends(get_db)):
    """
    Retrieve a list of all Parts 3 items available in the game.
    """
    parts_3 = db.query(Parts3).all()
    return parts_3

@router.get("/parts_3/{parts_3_id}", response_model=Parts3Response)
def get_parts_3(parts_3_id: int, db: Session = Depends(get_db)):
    """
    Retrieve details of a specific Parts 3 item by its ID.
    """
    parts_3 = db.query(Parts3).filter(parts_3.id == parts_3).first()
    if not parts_3:
        raise HTTPException(status_code=404, detail="Parts 3 item not found")
    return parts_3
