from __future__ import annotations
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from database import get_db
from models.combat_track import CombatTrack

router = APIRouter()

class CombatTrackResponse(BaseModel):
    id: int = Field(..., description="The unique identifier of the combat track entry")
    adventurer_id: int = Field(..., description="The ID of the adventurer associated with this combat track entry")
    encounter: str = Field(..., description="The name of the monster encountered")
    encounter_id: int = Field(..., description="The ID of the encounter from the encounter table")
    attack_value: int = Field(..., description="The attack value of the monsters during the encounter")
    defense_value: int = Field(..., description="The defense value of the monsters during the encounter")
    damage: int = Field(..., description="The damage dealt to the adventurer during the encounter")
    health_points: str = Field(..., description="The starting health points of the monsters during the encounter")
    kill_table: str = Field(..., description="The table used for determining treasure after defeating the monsters")
    abilities: str = Field(..., description="The abilities of the monsters during the encounter")
    created_at: datetime = Field(..., description="The timestamp when the combat track entry was created")

    class Config:
        from_attributes = True

    @router.get("/combat-track/{adventurer_id}", response_model=list[CombatTrackResponse])
    def get_combat_track_by_adventurer_id(adventurer_id: int, db: Session = Depends(get_db)):
        combat_tracks = db.query(CombatTrack).filter(CombatTrack.adventurer_id == adventurer_id).all()
        if not combat_tracks:
            raise HTTPException(status_code=404, detail="No combat track entries found for this adventurer")
        return combat_tracks
    
    @router.get("/combat-track/{adventurer_id}/{encounter_id}", response_model=CombatTrackResponse)
    def get_combat_track_by_adventurer_id_and_encounter_id(adventurer_id: int, encounter_id: int, db: Session = Depends(get_db)):
        combat_track = db.query(CombatTrack).filter(CombatTrack.adventurer_id == adventurer_id, CombatTrack.encounter == encounter_id).first()
        if not combat_track:
            raise HTTPException(status_code=404, detail="Combat track entry not found")
        return combat_track