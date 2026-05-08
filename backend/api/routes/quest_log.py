from __future__ import annotations

from datetime import datetime
from typing import Any, List, Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from database import get_db
from models.quest_log import QuestLog

router = APIRouter()


class QuestLogResponse(BaseModel):
    id: int
    adventurer_id: str
    quest_id: int
    quest_name: str
    quest_description: str
    encounter_modifier: int
    quest_details: List[Any]
    status: str
    created_at: datetime

    class Config:
        from_attributes = True


class AddQuestRequest(BaseModel):
    d100_roll: int = Field(..., ge=1, le=100, description="d100 roll used to look up the quest")


class UpdateStatusRequest(BaseModel):
    status: str = Field(..., description="Quest status: active, completed, or failed")


@router.get("/{adventurer_id}/quest-log", response_model=List[QuestLogResponse])
def get_quest_log(adventurer_id: str, db: Session = Depends(get_db)):
    """Return all quest log entries for an adventurer, oldest first."""
    entries = (
        db.query(QuestLog)
        .filter(QuestLog.adventurer_id == adventurer_id)
        .order_by(QuestLog.created_at.asc())
        .all()
    )
    return entries


@router.post("/{adventurer_id}/quest-log", response_model=QuestLogResponse)
def add_quest_entry(adventurer_id: str, body: AddQuestRequest, db: Session = Depends(get_db)):
    """Look up a quest by d100 roll and add it to the quest log."""
    from models.adventurer import Adventurer
    from models.quests import Quests

    adventurer = db.query(Adventurer).filter(Adventurer.id == adventurer_id).first()
    if not adventurer:
        raise HTTPException(status_code=404, detail="Adventurer not found")

    quest = db.query(Quests).filter(
        Quests.d100_min <= body.d100_roll,
        Quests.d100_max >= body.d100_roll,
    ).first()
    if not quest:
        raise HTTPException(status_code=404, detail=f"No quest found for roll {body.d100_roll}")

    entry = QuestLog(
        adventurer_id=adventurer_id,
        quest_id=quest.id,
        quest_name=quest.quest_name,
        quest_description=quest.quest_description,
        encounter_modifier=quest.encounter_modifier,
        quest_details=quest.quest_details or [],
        status="active",
    )
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return entry


@router.patch("/{adventurer_id}/quest-log/{entry_id}/status", response_model=QuestLogResponse)
def update_quest_status(adventurer_id: str, entry_id: int, body: UpdateStatusRequest, db: Session = Depends(get_db)):
    """Update the status of a quest log entry."""
    if body.status not in ("active", "completed", "failed"):
        raise HTTPException(status_code=422, detail="Status must be active, completed, or failed")

    entry = db.query(QuestLog).filter(
        QuestLog.id == entry_id,
        QuestLog.adventurer_id == adventurer_id,
    ).first()
    if not entry:
        raise HTTPException(status_code=404, detail="Quest log entry not found")

    entry.status = body.status
    db.commit()
    db.refresh(entry)
    return entry


@router.delete("/{adventurer_id}/quest-log/{entry_id}")
def delete_quest_entry(adventurer_id: str, entry_id: int, db: Session = Depends(get_db)):
    """Remove a quest log entry."""
    entry = db.query(QuestLog).filter(
        QuestLog.id == entry_id,
        QuestLog.adventurer_id == adventurer_id,
    ).first()
    if not entry:
        raise HTTPException(status_code=404, detail="Quest log entry not found")

    db.delete(entry)
    db.commit()
    return {"message": "Entry removed"}


@router.delete("/{adventurer_id}/quest-log")
def clear_quest_log(adventurer_id: str, db: Session = Depends(get_db)):
    """Remove all quest log entries for an adventurer."""
    db.query(QuestLog).filter(QuestLog.adventurer_id == adventurer_id).delete()
    db.commit()
    return {"message": "Quest log cleared"}
