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
    quest_progress: List[int]
    status: str
    created_at: datetime

    class Config:
        from_attributes = True


class AddQuestRequest(BaseModel):
    d100_roll: int = Field(..., ge=1, le=100, description="d100 roll used to look up the quest")


class QuestReward(BaseModel):
    gold_change: int = 0
    reputation_change: int = 0
    strength_change: int = 0
    dexterity_change: int = 0
    intelligence_change: int = 0
    skill_change: int = 0


class StatusUpdateResponse(QuestLogResponse):
    rewards_applied: Optional[QuestReward] = None


class UpdateStatusRequest(BaseModel):
    status: str = Field(..., description="Quest status: active, completed, or failed")


class UpdateProgressRequest(BaseModel):
    progress: List[int] = Field(..., description="Per-objective progress counts")


def _calculate_rewards(entry: QuestLog) -> QuestReward:
    """Calculate the total gold, reputation, and stat changes from quest_details."""
    gold = 0
    rep = 0
    str_chg = 0
    dex_chg = 0
    int_chg = 0
    skill_chg = 0

    for detail in entry.quest_details:
        if not isinstance(detail, dict):
            continue
        if entry.status == "completed":
            gold += detail.get("success_gold", 0)
            rep += detail.get("success_rep", 0)
            # Apply failure penalties if present (quest was completed despite them)
            str_chg += detail.get("failure_str", 0) if detail.get("failure_str", 0) < 0 else 0
            dex_chg += detail.get("failure_dex", 0) if detail.get("failure_dex", 0) < 0 else 0
            int_chg += detail.get("failure_int", 0) if detail.get("failure_int", 0) < 0 else 0
            skill_chg += detail.get("failure_skill", 0) if detail.get("failure_skill", 0) < 0 else 0
        elif entry.status == "failed":
            # Apply failure penalties
            gold += detail.get("failure_gold", 0) if isinstance(detail.get("failure_gold"), int) else 0
            rep += detail.get("failure_rep", 0)
            str_chg += detail.get("failure_str", 0)
            dex_chg += detail.get("failure_dex", 0)
            int_chg += detail.get("failure_int", 0)
            skill_chg += detail.get("failure_skill", 0)

    return QuestReward(
        gold_change=gold,
        reputation_change=rep,
        strength_change=str_chg,
        dexterity_change=dex_chg,
        intelligence_change=int_chg,
        skill_change=skill_chg,
    )


def _apply_rewards(adventurer, rewards: QuestReward, entry: QuestLog, db: Session) -> QuestReward:
    """Apply calculated rewards to an adventurer and return the final rewards applied."""
    # Gold - success rewards
    adventurer.gold = max(0, adventurer.gold + rewards.gold_change)

    # Handle lose_half_gold for failed quests
    if entry.status == "failed":
        for detail in entry.quest_details:
            if isinstance(detail, dict) and detail.get("failure_gold") == "lose_half_gold":
                half_loss = -(adventurer.gold // 2)
                adventurer.gold = adventurer.gold // 2
                rewards.gold_change = half_loss

    # Reputation
    adventurer.reputation = max(0, adventurer.reputation + rewards.reputation_change)

    # Characteristic penalties
    if rewards.strength_change != 0:
        adventurer.strength = max(1, adventurer.strength + rewards.strength_change)
    if rewards.dexterity_change != 0:
        adventurer.dexterity = max(1, adventurer.dexterity + rewards.dexterity_change)
    if rewards.intelligence_change != 0:
        adventurer.intelligence = max(1, adventurer.intelligence + rewards.intelligence_change)

    # Skill track penalty - applied to all skill experience tracks
    if rewards.skill_change != 0 and hasattr(adventurer, 'skills') and adventurer.skills:
        for skill in adventurer.skills:
            if hasattr(skill, 'experience_tracks'):
                skill.experience_tracks = max(0, skill.experience_tracks + rewards.skill_change)

    db.flush()
    return rewards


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

    details = quest.quest_details or []
    entry = QuestLog(
        adventurer_id=adventurer_id,
        quest_id=quest.id,
        quest_name=quest.quest_name,
        quest_description=quest.quest_description,
        encounter_modifier=quest.encounter_modifier,
        quest_details=details,
        quest_progress=[0] * len(details),
        status="active",
    )
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return entry


@router.patch("/{adventurer_id}/quest-log/{entry_id}/status", response_model=StatusUpdateResponse)
def update_quest_status(adventurer_id: str, entry_id: int, body: UpdateStatusRequest, db: Session = Depends(get_db)):
    """Update the status of a quest log entry. When marked 'completed' or 'failed',
    rewards/penalties are calculated and applied to the adventurer."""
    if body.status not in ("active", "completed", "failed"):
        raise HTTPException(status_code=422, detail="Status must be active, completed, or failed")

    entry = db.query(QuestLog).filter(
        QuestLog.id == entry_id,
        QuestLog.adventurer_id == adventurer_id,
    ).first()
    if not entry:
        raise HTTPException(status_code=404, detail="Quest log entry not found")

    # Only calculate/apply rewards when transitioning away from "active"
    was_active = entry.status == "active"
    is_terminal = body.status in ("completed", "failed")
    rewards_applied = None

    if was_active and is_terminal:
        from models.adventurer import Adventurer

        adventurer = db.query(Adventurer).filter(Adventurer.id == adventurer_id).first()
        if not adventurer:
            raise HTTPException(status_code=404, detail="Adventurer not found")

        # Save original status for calculation
        entry.status = body.status
        rewards = _calculate_rewards(entry)
        rewards_applied = _apply_rewards(adventurer, rewards, entry, db)

    entry.status = body.status

    # Auto-advance introductory quest chain when a quest is marked completed
    if body.status == "completed":
        from models.adventurer import Adventurer
        from models.quests import Quests

        adventurer = db.query(Adventurer).filter(Adventurer.id == adventurer_id).first()
        if adventurer and adventurer.use_intro_quest:
            next_quest_name = None
            next_roll = None
            if entry.quest_name == "Dungeon Training 1":
                next_quest_name = "Dungeon Training 2"
                next_roll = 3
            elif entry.quest_name == "Dungeon Training 2":
                next_quest_name = "Dungeon Training 3"
                next_roll = 5

            if next_quest_name is not None and next_roll is not None:
                existing_next = db.query(QuestLog).filter(
                    QuestLog.adventurer_id == adventurer_id,
                    QuestLog.quest_name == next_quest_name,
                ).first()

                if not existing_next:
                    next_quest = db.query(Quests).filter(
                        Quests.d100_min <= next_roll,
                        Quests.d100_max >= next_roll,
                    ).first()

                    if next_quest:
                        details = next_quest.quest_details or []
                        new_entry = QuestLog(
                            adventurer_id=adventurer_id,
                            quest_id=next_quest.id,
                            quest_name=next_quest.quest_name,
                            quest_description=next_quest.quest_description,
                            encounter_modifier=next_quest.encounter_modifier,
                            quest_details=details,
                            quest_progress=[0] * len(details),
                            status="active",
                        )
                        db.add(new_entry)

    db.commit()
    db.refresh(entry)

    # Build the response
    response = StatusUpdateResponse(
        id=entry.id,
        adventurer_id=entry.adventurer_id,
        quest_id=entry.quest_id,
        quest_name=entry.quest_name,
        quest_description=entry.quest_description,
        encounter_modifier=entry.encounter_modifier,
        quest_details=entry.quest_details,
        quest_progress=entry.quest_progress,
        status=entry.status,
        created_at=entry.created_at,
        rewards_applied=rewards_applied,
    )
    return response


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


@router.patch("/{adventurer_id}/quest-log/{entry_id}/progress", response_model=QuestLogResponse)
def update_quest_progress(adventurer_id: str, entry_id: int, body: UpdateProgressRequest, db: Session = Depends(get_db)):
    """Update the per-objective progress counts for a quest log entry."""
    entry = db.query(QuestLog).filter(
        QuestLog.id == entry_id,
        QuestLog.adventurer_id == adventurer_id,
    ).first()
    if not entry:
        raise HTTPException(status_code=404, detail="Quest log entry not found")

    entry.quest_progress = body.progress
    from sqlalchemy.orm.attributes import flag_modified
    flag_modified(entry, "quest_progress")
    db.commit()
    db.refresh(entry)
    return entry


@router.delete("/{adventurer_id}/quest-log")
def clear_quest_log(adventurer_id: str, db: Session = Depends(get_db)):
    """Remove all quest log entries for an adventurer."""
    db.query(QuestLog).filter(QuestLog.adventurer_id == adventurer_id).delete()
    db.commit()
    return {"message": "Quest log cleared"}