from __future__ import annotations
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session
from models.encounter import Encounter

from database import get_db

router = APIRouter()

class EncounterResponse(BaseModel):
    id: int = Field(..., description="The unique identifier of the encounter")
    d100_min: int = Field(..., description="The minimum d100 value for the encounter")
    d100_max: int = Field(..., description="The maximum d100 value for the encounter")
    monster_name: str = Field(..., description="The name of the monster in the encounter")
    attack_value: str = Field(..., description="The d100 value to determine whether the attack hits the adventurer or misses")
    defense_value: int = Field(..., description="The defense value of the monster in the encounter")
    damage_value: int = Field(..., description="The damage value of the monster in the encounter")
    health_points: str = Field(..., description="The starting health points of the monsters during the encounter, which also determines number of combatants, for example '3/2/2' means 3 monsters, 1 with 3 HP, 1 with 2 HP, and 1 with 2 HP")
    kill_table: str = Field(..., description="The table used for determining treasure after defeating the monsters, for example 'Table P2' means that if the adventurer defeats all monsters to roll on Table P2 for potential treasure")
    abilities: str = Field(..., description="The abilities of the monsters during the encounter, for example 'Flying, Poisonous' means that the monsters have the Flying and Poisonous abilities")
    created_at: datetime = Field(..., description="The timestamp when the encounter was created")

    class Config:
        from_attributes = True

    @router.get("/encounters", response_model=list[EncounterResponse])
    def get_all_encounters(db: Session = Depends(get_db)):
        encounters = db.query(Encounter).all()
        if not encounters:
            raise HTTPException(status_code=404, detail="No encounters found")
        return encounters
    
    @router.get("/encounters/{encounter_id}", response_model=EncounterResponse)
    def get_encounter(encounter_id: int, db: Session = Depends(get_db)):
        encounter = db.query(Encounter).filter(Encounter.id == encounter_id).first()
        if not encounter:
            raise HTTPException(status_code=404, detail="Encounter not found")
        return encounter
    
    