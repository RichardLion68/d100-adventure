from __future__ import annotations
from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from database import get_db
from models.combat_track import CombatTrack

router = APIRouter()


class CombatTrackResponse(BaseModel):
    id: int
    adventurer_id: str
    encounter_id: int
    encounter_name: str
    attack_value: str
    defense_value: int
    damage_value: int
    health_points: str
    kill_table: str
    abilities: str
    reward: str
    reward_applied: bool
    created_at: datetime

    class Config:
        from_attributes = True


class AddEncounterRequest(BaseModel):
    d100_roll: Optional[int] = Field(None, ge=1, le=100, description="d100 roll used to look up the encounter")
    encounter_id: Optional[int] = Field(None, description="Direct encounter ID (alternative to d100_roll)")


class UpdateRewardRequest(BaseModel):
    reward: str = Field(..., description="Reward notes for this combat entry")


def format_kill_options(kill_options: list) -> str:
    parts = []
    for k in kill_options:
        table = k.get("table", "")
        mod = k.get("modifier", 0)
        if mod > 0:
            parts.append(f"{table}+{mod}")
        elif mod < 0:
            parts.append(f"{table}{mod}")
        else:
            parts.append(table)
    return " / ".join(parts) if parts else "—"


@router.get("/{adventurer_id}/combat-track", response_model=list[CombatTrackResponse])
def get_combat_track(adventurer_id: str, db: Session = Depends(get_db)):
    """Return all combat track entries for an adventurer, newest first."""
    entries = (
        db.query(CombatTrack)
        .filter(CombatTrack.adventurer_id == adventurer_id)
        .order_by(CombatTrack.created_at.asc())
        .all()
    )
    return entries


@router.post("/{adventurer_id}/combat-track", response_model=CombatTrackResponse)
def add_combat_entry(adventurer_id: str, body: AddEncounterRequest, db: Session = Depends(get_db)):
    """Look up an encounter by d100 roll and add it to the combat track."""
    from models.adventurer import Adventurer
    from models.encounter import Encounter

    adventurer = db.query(Adventurer).filter(Adventurer.id == adventurer_id).first()
    if not adventurer:
        raise HTTPException(status_code=404, detail="Adventurer not found")

    if body.encounter_id is not None:
        encounter = db.query(Encounter).filter(Encounter.id == body.encounter_id).first()
        if not encounter:
            raise HTTPException(status_code=404, detail=f"No encounter found with id {body.encounter_id}")
    elif body.d100_roll is not None:
        encounter = db.query(Encounter).filter(
            Encounter.d100_min <= body.d100_roll,
            Encounter.d100_max >= body.d100_roll,
        ).first()
        if not encounter:
            raise HTTPException(status_code=404, detail=f"No encounter found for roll {body.d100_roll}")
    else:
        raise HTTPException(status_code=422, detail="Either d100_roll or encounter_id must be provided")

    kill_table_str = format_kill_options(encounter.kill_options or [])

    # Determine milestone reward based on entry position (1-indexed)
    existing_count = (
        db.query(CombatTrack)
        .filter(CombatTrack.adventurer_id == adventurer_id)
        .count()
    )
    new_position = existing_count + 1

    REWARD_MAP: dict[int, str] = {
        1: "+100 gp",
        11: "+1 STR",
        16: "+1 DEX",
        21: "+1 INT",
        26: "+1 HP",
        28: "+1 Reputation",
        30: "+1 Fate",
        32: "+1 Life",
    }
    auto_reward = REWARD_MAP.get(new_position, "")

    entry = CombatTrack(
        adventurer_id=adventurer_id,
        encounter_id=encounter.id,
        encounter_name=encounter.monster_name,
        attack_value=str(encounter.attack_value),
        defense_value=encounter.defense_value,
        damage_value=encounter.damage_value,
        health_points=str(encounter.health_points),
        kill_table=kill_table_str,
        abilities=encounter.abilities or "",
        reward=auto_reward,
        reward_applied=False,
    )
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return entry


@router.patch("/{adventurer_id}/combat-track/{entry_id}/reward", response_model=CombatTrackResponse)
def update_reward(adventurer_id: str, entry_id: int, body: UpdateRewardRequest, db: Session = Depends(get_db)):
    """Update the reward field for a combat track entry."""
    entry = db.query(CombatTrack).filter(
        CombatTrack.id == entry_id,
        CombatTrack.adventurer_id == adventurer_id,
    ).first()
    if not entry:
        raise HTTPException(status_code=404, detail="Combat entry not found")

    entry.reward = body.reward
    db.commit()
    db.refresh(entry)
    return entry


@router.post("/{adventurer_id}/combat-track/{entry_id}/apply-reward", response_model=CombatTrackResponse)
def apply_reward(adventurer_id: str, entry_id: int, db: Session = Depends(get_db)):
    """Apply the stored reward for a combat entry to the adventurer's stats."""
    from models.adventurer import Adventurer
    from models.adventurer_skill import AdventurerSkill

    entry = db.query(CombatTrack).filter(
        CombatTrack.id == entry_id,
        CombatTrack.adventurer_id == adventurer_id,
    ).first()
    if not entry:
        raise HTTPException(status_code=404, detail="Combat entry not found")
    if not entry.reward:
        raise HTTPException(status_code=400, detail="No reward to apply")
    if entry.reward_applied:
        raise HTTPException(status_code=400, detail="Reward already applied")

    adventurer = db.query(Adventurer).filter(Adventurer.id == adventurer_id).first()
    if not adventurer:
        raise HTTPException(status_code=404, detail="Adventurer not found")

    reward = entry.reward

    if reward == "+100 gp":
        adventurer.gold = (adventurer.gold or 0) + 100
    elif reward.startswith("+5 "):
        skill_name = reward[3:]
        skill_record = db.query(AdventurerSkill).filter(
            AdventurerSkill.adventurer_id == adventurer_id,
            AdventurerSkill.skill == skill_name,
        ).first()
        if skill_record:
            skill_record.value = (skill_record.value or 0) + 5
        else:
            from api.routes.enums import Skill
            skill_record = AdventurerSkill(
                adventurer_id=adventurer_id,
                skill=Skill(skill_name),
                value=5,
                experience_tracks=0,
            )
            db.add(skill_record)
    elif reward == "+1 STR":
        adventurer.strength += 1
    elif reward == "+1 DEX":
        adventurer.dexterity += 1
    elif reward == "+1 INT":
        adventurer.intelligence += 1
    elif reward == "+1 HP":
        adventurer.health_points += 1
        adventurer.health_points_adjusted += 1
    elif reward == "+1 Reputation":
        adventurer.reputation = (adventurer.reputation or 0) + 1
    elif reward == "+1 Fate":
        adventurer.fate = (adventurer.fate or 0) + 1
    elif reward == "+1 Life":
        adventurer.life = (adventurer.life or 0) + 1
    else:
        raise HTTPException(status_code=400, detail=f"Unknown reward format: {reward}")

    entry.reward_applied = True
    db.add(adventurer)
    db.commit()
    db.refresh(entry)
    db.refresh(adventurer)
    return entry


@router.delete("/{adventurer_id}/combat-track")
def clear_combat_track(adventurer_id: str, db: Session = Depends(get_db)):
    """Remove all combat track entries for an adventurer."""
    db.query(CombatTrack).filter(CombatTrack.adventurer_id == adventurer_id).delete()
    db.commit()
    return {"message": "Combat track cleared"}


@router.delete("/{adventurer_id}/combat-track/{entry_id}")
def delete_combat_entry(adventurer_id: str, entry_id: int, db: Session = Depends(get_db)):
    """Remove a combat track entry."""
    entry = db.query(CombatTrack).filter(
        CombatTrack.id == entry_id,
        CombatTrack.adventurer_id == adventurer_id,
    ).first()
    if not entry:
        raise HTTPException(status_code=404, detail="Combat entry not found")

    db.delete(entry)
    db.commit()
    return {"message": "Entry removed"}
