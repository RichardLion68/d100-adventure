from __future__ import annotations

from typing import Optional, Union, List

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from models.parts_4 import Parts4

from database import get_db

router = APIRouter()

class Parts4Response(BaseModel):
    id: int
    part_name: str
    part_description: str
    d100_min: int
    d100_max: int
    gp_value: int
    special_effect: Optional[str]

    class Config:
        from_attributes: True

@router.get("/roll/{roll_value}", response_model=Parts4Response)
def get_parts_4_by_roll(roll_value: int, db: Session = Depends(get_db)):
    """Return the result from Parts 4 table whose d100_min <= roll_value <= d100_max."""
    parts_4 = db.query(Parts4).filter(
        Parts4.d100_min <= roll_value,
        Parts4.d100_max >= roll_value,
    ).first()
    if not parts_4:
        raise HTTPException(status_code=404, detail=f"No Parts 4 Results found for roll {roll_value}")
    return parts_4

@router.get("/parts_4", response_model=list[Parts4Response])
def get_parts_4(db: Session = Depends(get_db)):
    """
    Retrieve a list of all Parts 4 items available in the game.
    """
    parts_4 = db.query(Parts4).all()
    return parts_4

@router.get("/parts_4/{parts_4_id}", response_model=Parts4Response)
def get_parts_4(parts_4_id: int, db: Session = Depends(get_db)):
    """
    Retrieve details of a specific Parts 4 item by its ID.
    """
    parts_4 = db.query(Parts4).filter(parts_4.id == parts_4).first()
    if not parts_4:
        raise HTTPException(status_code=404, detail="Parts 3 item not found")
    return parts_4
