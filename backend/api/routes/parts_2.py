from __future__ import annotations

from typing import Optional, Union, List

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from models.parts_2 import Parts2

from database import get_db

router = APIRouter()

class Parts2Response(BaseModel):
    id: int
    part_name: str
    part_description: str
    d100_min: int
    d100_max: int
    gp_value: int
    special_effect: Optional[str]

    class Config:
        from_attributes: True

@router.get("/roll/{roll_value}", response_model=Parts2Response)
def get_parts_2_by_roll(roll_value: int, db: Session = Depends(get_db)):
    """Return the result from Parts 2 table whose d100_min <= roll_value <= d100_max."""
    parts_2 = db.query(Parts2).filter(
        Parts2.d100_min <= roll_value,
        Parts2.d100_max >= roll_value,
    ).first()
    if not parts_2:
        raise HTTPException(status_code=404, detail=f"No Parts 2 Results found for roll {roll_value}")
    return parts_2

@router.get("/parts_2", response_model=list[Parts2Response])
def get_parts_2(db: Session = Depends(get_db)):
    """
    Retrieve a list of all Parts 2 items available in the game.
    """
    parts_2 = db.query(Parts2).all()
    return parts_2

@router.get("/parts_2/{parts_2_id}", response_model=Parts2Response)
def get_parts_2(parts_2_id: int, db: Session = Depends(get_db)):
    """
    Retrieve details of a specific Parts 2 item by its ID.
    """
    parts_2 = db.query(Parts2).filter(parts_2.id == parts_2).first()
    if not parts_2:
        raise HTTPException(status_code=404, detail="Parts 2 item not found")
    return parts_2
