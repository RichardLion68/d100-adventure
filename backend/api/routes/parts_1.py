from __future__ import annotations

from typing import Optional, Union, List

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from models.parts_1 import Parts1

from database import get_db

router = APIRouter()

class Parts1Response(BaseModel):
    id: int
    part_name: str
    part_description: str
    d100_min: int
    d100_max: int
    gp_value: int
    special_effect: Optional[str]

    class Config:
        from_attributes: True

@router.get("/roll/{roll_value}", response_model=Parts1Response)
def get_parts_1_by_roll(roll_value: int, db: Session = Depends(get_db)):
    """Return the result from Parts 1 table whose d100_min <= roll_value <= d100_max."""
    parts_1 = db.query(Parts1).filter(
        Parts1.d100_min <= roll_value,
        Parts1.d100_max >= roll_value,
    ).first()
    if not parts_1:
        raise HTTPException(status_code=404, detail=f"No Parts 1 Results found for roll {roll_value}")
    return parts_1

@router.get("/parts_1", response_model=list[Parts1Response])
def get_parts_1(db: Session = Depends(get_db)):
    """
    Retrieve a list of all Parts 1 items available in the game.
    """
    parts_1 = db.query(Parts1).all()
    return parts_1

@router.get("/parts_1/{parts_1_id}", response_model=Parts1Response)
def get_parts_1(parts_1_id: int, db: Session = Depends(get_db)):
    """
    Retrieve details of a specific Parts 1 item by its ID.
    """
    parts_1 = db.query(Parts1).filter(parts_1.id == parts_1).first()
    if not parts_1:
        raise HTTPException(status_code=404, detail="Parts 1 item not found")
    return parts_1
