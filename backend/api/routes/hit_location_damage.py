"""
Hit Location Damage API Route
===============================
API endpoint for applying damage tracks to equipped items when a monster
hit location roll of 6 (Main Hand) or 7 (Off Hand) occurs.

Called from the frontend CombatPanel after monster hit location is resolved.
"""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from database import get_db
from engine.hit_location_damage import apply_hit_location_damage, HitLocationDamageResult

router = APIRouter()


class HitLocationDamageRequest(BaseModel):
    d10_roll: int = Field(..., ge=1, le=10, description="The d10 hit location roll")
    damage_amount: int = Field(..., ge=1, description="Amount of damage to apply as damage tracks (1-to-1)")


@router.post("/{adventurer_id}/hit-location-damage", response_model=HitLocationDamageResult)
def handle_hit_location_damage(
    adventurer_id: str,
    body: HitLocationDamageRequest,
    db: Session = Depends(get_db),
):
    """
    Apply damage tracks to the item equipped in the slot corresponding to
    the d10 hit location roll.

    Hit location rolls:
    - 6 → Main Hand (weapon/shield in main hand)
    - 7 → Off Hand (weapon/shield in off hand)

    Damage is applied 1-to-1 as damage tracks. If tracks reach 6, the
    item is destroyed.
    """
    return apply_hit_location_damage(
        adventurer_id=adventurer_id,
        d10_roll=body.d10_roll,
        damage_amount=body.damage_amount,
        db=db,
    )