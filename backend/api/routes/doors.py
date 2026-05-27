from __future__ import annotations

from typing import Optional, Union

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from models.doors import Door
from models.adventurer import Adventurer
from models.adventurer_skill import AdventurerSkill
from database import get_db

router = APIRouter()


class CheckDetails(BaseModel):
    test: str = Field(...,description="The ability to test against to open the door.")
    test_modifier: Optional[int] = Field(None, description="The amount to reduce the stat check by.")
    skills: Optional[str] = Field(None,description="Any skills that can be used to add ranks to the check.")
    success: Optional[str] = Field(None,description="What happens with a successful skill check")
    picks_lost: Optional[int] = Field(None,description="Number of picks lost with the failed attempt")
    time_tracks: Optional[int] = Field(None,description="Number of Time Tracks to shade for the failed attempt")
    health_lost: Optional[int] = Field(None,description="Number of health points lost from the attempt")


class DoorResponse(BaseModel):
    id: int
    door_type: str
    description: str
    code: str
    d100_min: int
    d100_max: int
    check_details: list[CheckDetails]

    class Config:
        from_attributes: True


class DoorCheckRequest(BaseModel):
    adventurer_id: str = Field(..., description="The ID of the adventurer performing the check")
    d100_roll: int = Field(..., ge=1, le=100, description="The d100 roll value to check against")


class SkillReduction(BaseModel):
    skill: str = Field(..., description="The skill name")
    ranks: int = Field(..., description="The number of ranks reducing the roll")


class DoorCheckResponse(BaseModel):
    success: bool = Field(..., description="Whether the door check succeeded")
    door_code: str = Field(..., description="The door code")
    door_type: str = Field(..., description="The door type")
    characteristic_tested: str = Field(..., description="The characteristic tested")
    characteristic_value: int = Field(..., description="The adventurer's characteristic value")
    test_modifier: int = Field(..., description="The modifier applied to the roll")
    d100_roll: int = Field(..., description="The raw d100 roll")
    adjusted_roll: int = Field(..., description="The adjusted roll after modifier and skill reductions")
    target_value: int = Field(0, description="The maximum raw d100 roll needed for success (characteristic - modifier + skill reductions)")
    skill_reductions: list[SkillReduction] = Field(default_factory=list, description="Skill reductions applied")
    health_lost: int = Field(0, description="Health lost from failed attempt")
    picks_lost: int = Field(0, description="Picks lost from failed attempt")
    time_tracks: int = Field(0, description="Time tracks to shade from failed attempt")
    message: str = Field(..., description="Human-readable result message")


@router.get("/roll/{roll_value}", response_model=DoorResponse)
def get_door_by_roll(roll_value: int, db: Session = Depends(get_db)):
    """Return the door whose d100_min <= roll_value <= d100_max."""
    door = db.query(Door).filter(
        Door.d100_min <= roll_value,
        Door.d100_max >= roll_value,
    ).first()
    if not door:
        raise HTTPException(status_code=404, detail=f"No Doors found for roll {roll_value}")
    return door


@router.get("/doors", response_model=list[DoorResponse])
def get_doors(db: Session = Depends(get_db)):
    """
    Retrieve a list of all doors available in the game.
    """
    doors = db.query(Door).all()
    return doors


@router.get("/doors/{door_id}", response_model=DoorResponse)
def get_door(door_id: int, db: Session = Depends(get_db)):
    """
    Retrieve details of a specific door by its ID.
    """
    door = db.query(Door).filter(Door.id == door_id).first()
    if not door:
        raise HTTPException(status_code=404, detail="Door not found")
    return door


@router.get("/code/{door_code}", response_model=DoorResponse)
def get_door_by_code(door_code: str, db: Session = Depends(get_db)):
    """
    Retrieve a door by its code (e.g., 'T2', 'L1', 'TL3').
    Returns the first matching door for the given code.
    """
    door = db.query(Door).filter(Door.code == door_code).first()
    if not door:
        raise HTTPException(status_code=404, detail=f"No Door found with code {door_code}")
    return door


@router.post("/doors/{door_id}/check", response_model=DoorCheckResponse)
def check_door(door_id: int, body: DoorCheckRequest, db: Session = Depends(get_db)):
    """
    Perform a door check for an adventurer against a specific door.
    
    The adventurer must roll d100 and have the result be at or below the
    relevant characteristic + modifier, adjusted by skill ranks.
    """
    # Look up the door
    door = db.query(Door).filter(Door.id == door_id).first()
    if not door:
        raise HTTPException(status_code=404, detail="Door not found")

    # Look up the adventurer
    adventurer = db.query(Adventurer).filter(Adventurer.id == body.adventurer_id).first()
    if not adventurer:
        raise HTTPException(status_code=404, detail="Adventurer not found")

    # Find the first check_details entry that has a real test (not "none" or "special")
    check_detail = None
    for cd in (door.check_details or []):
        test = cd.get("test", "none") if isinstance(cd, dict) else getattr(cd, "test", "none")
        if test not in ("none", "special"):
            check_detail = cd
            break

    if not check_detail:
        raise HTTPException(
            status_code=400,
            detail=f"Door {door.code} ({door.door_type}) does not require a check"
        )

    # Extract fields from check_detail (handles both dict and BaseModel)
    if isinstance(check_detail, dict):
        test = check_detail.get("test", "none")
        test_modifier = check_detail.get("test_modifier", 0) or 0
        skills_str = check_detail.get("skills", "")
        health_lost = check_detail.get("health_lost", 0) or 0
        picks_lost = check_detail.get("picks_lost", 0) or 0
        time_tracks = check_detail.get("time_tracks", 0) or 0
    else:
        test = getattr(check_detail, "test", "none")
        test_modifier = getattr(check_detail, "test_modifier", 0) or 0
        skills_str = getattr(check_detail, "skills", "") or ""
        health_lost = getattr(check_detail, "health_lost", 0) or 0
        picks_lost = getattr(check_detail, "picks_lost", 0) or 0
        time_tracks = getattr(check_detail, "time_tracks", 0) or 0

    # Map the test string to the adventurer's characteristic value
    characteristic_map = {
        "strength": adventurer.strength,
        "dexterity": adventurer.dexterity,
        "intelligence": adventurer.intelligence,
    }
    characteristic_value = characteristic_map.get(test.lower(), 0)

    # Determine skill reductions
    skill_reductions: list[SkillReduction] = []
    total_skill_rank_reduction = 0

    if skills_str:
        skill_names = [s.strip().lower() for s in skills_str.split(",")]
        # Get all adventurer skills
        adventurer_skills = db.query(AdventurerSkill).filter(
            AdventurerSkill.adventurer_id == body.adventurer_id
        ).all()

        # Build a lookup: skill name (lowercase) -> rank value
        skill_lookup = {}
        for s in adventurer_skills:
            skill_lookup[s.skill.value.lower()] = s.value

        for skill_name in skill_names:
            if skill_name in skill_lookup:
                ranks = skill_lookup[skill_name]
                if ranks > 0:
                    skill_reductions.append(SkillReduction(skill=skill_name, ranks=ranks))
                    total_skill_rank_reduction += ranks

    # Calculate the adjusted roll
    # adjusted_roll = d100_roll + test_modifier - total_skill_rank_reduction
    adjusted_roll = body.d100_roll + test_modifier - total_skill_rank_reduction

    # Success if adjusted_roll <= characteristic_value
    success = adjusted_roll <= characteristic_value

    # Build message
    if success:
        message = (
            f"Door check passed! Rolled {body.d100_roll} + modifier {test_modifier}"
        )
        if total_skill_rank_reduction > 0:
            message += f" - skill ranks {total_skill_rank_reduction}"
        message += f" = {adjusted_roll} vs {test} {characteristic_value}. Door opens!"
    else:
        message = (
            f"Door check failed! Rolled {body.d100_roll} + modifier {test_modifier}"
        )
        if total_skill_rank_reduction > 0:
            message += f" - skill ranks {total_skill_rank_reduction}"
        message += f" = {adjusted_roll} vs {test} {characteristic_value}. "

        # Apply consequences for failed check
        consequences = []
        if health_lost > 0:
            adventurer.health_points_adjusted = max(0, adventurer.health_points_adjusted - health_lost)
            consequences.append(f"lost {health_lost} HP")
        if picks_lost > 0:
            adventurer.picks_count = max(0, (adventurer.picks_count or 0) - picks_lost)
            consequences.append(f"lost {picks_lost} pick(s)")
        if time_tracks > 0:
            adventurer.time_track_position = (adventurer.time_track_position or 0) + time_tracks
            if adventurer.time_track_position >= 12:
                adventurer.time_track_position = adventurer.time_track_position % 12
            consequences.append(f"added {time_tracks} time track(s)")

        if consequences:
            message += "Consequences: " + ", ".join(consequences) + "."
        else:
            message += "No additional consequences."

        db.commit()

    # Calculate target value: the max raw d100 roll that results in success
    # success condition: d100_roll + test_modifier - total_skill_rank_reduction <= characteristic_value
    # => d100_roll <= characteristic_value - test_modifier + total_skill_rank_reduction
    target_value = characteristic_value - test_modifier + total_skill_rank_reduction

    return DoorCheckResponse(
        success=success,
        door_code=door.code,
        door_type=door.door_type,
        characteristic_tested=test,
        characteristic_value=characteristic_value,
        test_modifier=test_modifier,
        d100_roll=body.d100_roll,
        adjusted_roll=adjusted_roll,
        target_value=target_value,
        skill_reductions=skill_reductions,
        health_lost=health_lost if not success else 0,
        picks_lost=picks_lost if not success else 0,
        time_tracks=time_tracks if not success else 0,
        message=message,
    )
