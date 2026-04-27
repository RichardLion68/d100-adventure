from __future__ import annotations
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session
from models.encounter import Encounter

from database import get_db

router = APIRouter()


class KillOption(BaseModel):
    table: str = Field(..., description="Table key, e.g. 'I', 'A', 'W', 'TA', 'P2'")
    modifier: int = Field(..., description="Amount added to the roll before looking up the table")


class EncounterResponse(BaseModel):
    id: int
    d100_min: int
    d100_max: int
    monster_name: str
    attack_value: str
    defense_value: int
    damage_value: int
    health_points: str
    kill_options: list[KillOption]
    abilities: str
    created_at: datetime

    class Config:
        from_attributes = True


@router.get("/roll/{roll_value}", response_model=EncounterResponse)
def get_encounter_by_roll(roll_value: int, db: Session = Depends(get_db)):
    """Return the encounter whose d100_min <= roll_value <= d100_max."""
    encounter = db.query(Encounter).filter(
        Encounter.d100_min <= roll_value,
        Encounter.d100_max >= roll_value,
    ).first()
    if not encounter:
        raise HTTPException(status_code=404, detail=f"No encounter found for roll {roll_value}")
    return encounter


@router.get("/", response_model=list[EncounterResponse])
def get_all_encounters(db: Session = Depends(get_db)):
    encounters = db.query(Encounter).all()
    if not encounters:
        raise HTTPException(status_code=404, detail="No encounters found")
    return encounters


@router.get("/{encounter_id}", response_model=EncounterResponse)
def get_encounter(encounter_id: int, db: Session = Depends(get_db)):
    encounter = db.query(Encounter).filter(Encounter.id == encounter_id).first()
    if not encounter:
        raise HTTPException(status_code=404, detail="Encounter not found")
    return encounter
