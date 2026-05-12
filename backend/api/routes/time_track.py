from __future__ import annotations
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from database import get_db
from models.adventurer import Adventurer

router = APIRouter()

# Slot → event(s).  Reset at 12 is implicit (handled in advance logic).
TIME_TRACK_EVENTS: dict[int, list[dict]] = {
    1:  [{"type": "oil"}],
    3:  [{"type": "monster", "d10_threshold": 4}],
    5:  [{"type": "oil"}],
    7:  [{"type": "monster", "d10_threshold": 5}],
    9:  [{"type": "oil"}],
    11: [{"type": "monster", "d10_threshold": 6}],
    12: [{"type": "food"}],
}


class TimeTrackEvent(BaseModel):
    type: str                          # "oil" | "food" | "monster" | "reset"
    slot: int
    d10_threshold: Optional[int] = None


class TimeTrackState(BaseModel):
    position: int
    modifier: int
    oil_penalty_active: bool
    events_triggered: list[TimeTrackEvent] = []


class AdvanceRequest(BaseModel):
    amount: int = Field(1, ge=1, le=12)


class ModifierRequest(BaseModel):
    modifier: int = Field(..., ge=-5, le=5)


def _build_state(adv: Adventurer, events: list[TimeTrackEvent] | None = None) -> TimeTrackState:
    return TimeTrackState(
        position=adv.time_track_position or 0,
        modifier=adv.time_track_modifier or 0,
        oil_penalty_active=adv.oil_penalty_active or False,
        events_triggered=events or [],
    )


@router.get("/{adventurer_id}/time-track", response_model=TimeTrackState)
def get_time_track(adventurer_id: str, db: Session = Depends(get_db)):
    adv = db.query(Adventurer).filter(Adventurer.id == adventurer_id).first()
    if not adv:
        raise HTTPException(status_code=404, detail="Adventurer not found")
    return _build_state(adv)


@router.post("/{adventurer_id}/time-track/advance", response_model=TimeTrackState)
def advance_time_track(adventurer_id: str, body: AdvanceRequest, db: Session = Depends(get_db)):
    """Advance the time track by amount + current modifier, returning any triggered events."""
    adv = db.query(Adventurer).filter(Adventurer.id == adventurer_id).first()
    if not adv:
        raise HTTPException(status_code=404, detail="Adventurer not found")

    total = body.amount + (adv.time_track_modifier or 0)
    position = adv.time_track_position or 0
    events: list[TimeTrackEvent] = []

    for _ in range(max(total, 1)):
        position += 1

        if position == 12:
            events.append(TimeTrackEvent(type="food", slot=12))
            events.append(TimeTrackEvent(type="reset", slot=12))
            position = 0
        elif position in TIME_TRACK_EVENTS:
            for ev in TIME_TRACK_EVENTS[position]:
                events.append(TimeTrackEvent(
                    type=ev["type"],
                    slot=position,
                    d10_threshold=ev.get("d10_threshold"),
                ))

    adv.time_track_position = position
    db.commit()
    db.refresh(adv)
    return _build_state(adv, events)


@router.patch("/{adventurer_id}/time-track/modifier", response_model=TimeTrackState)
def set_modifier(adventurer_id: str, body: ModifierRequest, db: Session = Depends(get_db)):
    """Replace the time track modifier (new value overwrites old one per rules)."""
    adv = db.query(Adventurer).filter(Adventurer.id == adventurer_id).first()
    if not adv:
        raise HTTPException(status_code=404, detail="Adventurer not found")
    adv.time_track_modifier = body.modifier
    db.commit()
    db.refresh(adv)
    return _build_state(adv)


@router.post("/{adventurer_id}/time-track/oil-spent", response_model=TimeTrackState)
def oil_spent(adventurer_id: str, db: Session = Depends(get_db)):
    """Spend one oil flask and clear the oil penalty."""
    adv = db.query(Adventurer).filter(Adventurer.id == adventurer_id).first()
    if not adv:
        raise HTTPException(status_code=404, detail="Adventurer not found")
    if not adv.oil_count or adv.oil_count <= 0:
        raise HTTPException(status_code=400, detail="No oil flasks remaining")
    adv.oil_count -= 1
    adv.oil_penalty_active = False
    db.commit()
    db.refresh(adv)
    return _build_state(adv)


@router.post("/{adventurer_id}/time-track/oil-penalty", response_model=TimeTrackState)
def apply_oil_penalty(adventurer_id: str, db: Session = Depends(get_db)):
    """Mark oil penalty active (STR/DEX/INT -20 until oil is spent)."""
    adv = db.query(Adventurer).filter(Adventurer.id == adventurer_id).first()
    if not adv:
        raise HTTPException(status_code=404, detail="Adventurer not found")
    adv.oil_penalty_active = True
    db.commit()
    db.refresh(adv)
    return _build_state(adv)


@router.post("/{adventurer_id}/time-track/food-spent", response_model=TimeTrackState)
def food_spent(adventurer_id: str, db: Session = Depends(get_db)):
    """Spend one food ration (slot 12 food check resolution)."""
    adv = db.query(Adventurer).filter(Adventurer.id == adventurer_id).first()
    if not adv:
        raise HTTPException(status_code=404, detail="Adventurer not found")
    if not adv.food_count or adv.food_count <= 0:
        raise HTTPException(status_code=400, detail="No food remaining")
    adv.food_count -= 1
    db.commit()
    db.refresh(adv)
    return _build_state(adv)


@router.post("/{adventurer_id}/time-track/food-skip", response_model=TimeTrackState)
def food_skip(adventurer_id: str, db: Session = Depends(get_db)):
    """Skip eating — lose 5 HP permanently (cannot be restored)."""
    adv = db.query(Adventurer).filter(Adventurer.id == adventurer_id).first()
    if not adv:
        raise HTTPException(status_code=404, detail="Adventurer not found")
    adv.health_points_adjusted = max(0, (adv.health_points_adjusted or 0) - 5)
    db.commit()
    db.refresh(adv)
    return _build_state(adv)


@router.post("/{adventurer_id}/time-track/reset", response_model=TimeTrackState)
def reset_time_track(adventurer_id: str, db: Session = Depends(get_db)):
    """Manually reset the track to 0 (used when player applies the reset themselves)."""
    adv = db.query(Adventurer).filter(Adventurer.id == adventurer_id).first()
    if not adv:
        raise HTTPException(status_code=404, detail="Adventurer not found")
    adv.time_track_position = 0
    db.commit()
    db.refresh(adv)
    return _build_state(adv)
