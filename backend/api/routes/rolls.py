import random
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from database import get_db
from models.roll import Roll
from schemas.roll import RollRequest, RollResult

router = APIRouter()


@router.post("", response_model=RollResult)
def roll_d100(payload: RollRequest, db: Session = Depends(get_db)):
    result = random.randint(1, 100)
    success = None
    if payload.target is not None:
        success = result <= payload.target

    roll = Roll(
        label=payload.label,
        roll=result,
        target=payload.target,
        success=success,
    )
    db.add(roll)
    db.commit()
    db.refresh(roll)

    return RollResult(
        label=roll.label,
        roll=roll.roll,
        target=roll.target,
        success=roll.success,
    )


@router.get("", response_model=list[RollResult])
def get_roll_history(limit: int = 20, db: Session = Depends(get_db)):
    rolls = db.query(Roll).order_by(Roll.id.desc()).limit(limit).all()
    return rolls
