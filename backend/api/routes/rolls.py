import random
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from database import get_db
from models.roll import Roll
from schemas.roll import RollRequest, RollResult, MonsterReactionResult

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


@router.post("/monster-reaction", response_model=MonsterReactionResult)
def roll_monster_reaction(db: Session = Depends(get_db)):
    """
    Roll d10 for monster reaction check.
    Returns MonsterReactionResult with escape attempt status, raw roll, and description.
    Roll 1-3 = monster attempts to escape
    Roll 4-10 = monster stays and fights
    """
    raw_roll = random.randint(1, 10)
    escapes_attempted = raw_roll <= 3
    
    if escapes_attempted:
        description = f"Monster rolls {raw_roll} on d10 reaction check and attempts to escape!"
    else:
        description = f"Monster rolls {raw_roll} on d10 reaction check and stands its ground."
    
    roll = Roll(
        label="Monster Reaction",
        roll=raw_roll,
        target=3,
        success=escapes_attempted,
    )
    db.add(roll)
    db.commit()
    
    return MonsterReactionResult(
        escapes_attempted=escapes_attempted,
        raw=raw_roll,
        description=description
    )
