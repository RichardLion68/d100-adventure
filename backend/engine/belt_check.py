"""
Belt Check Engine
=================
Reusable utility for processing "Belt Checks" as defined by D100 rules.

When a Belt Check is called:
  1. Roll 1d10
  2. Any item equipped in the belt slot matching the result is destroyed and
     removed from the Adventure Sheet.

Belt slot mappings (slots are 1–5, each covering 2 d10 values):
  Slot 1 → d10 1–2
  Slot 2 → d10 3–4
  Slot 3 → d10 5–6
  Slot 4 → d10 7–8
  Slot 5 → d10 9–10
"""

from __future__ import annotations

import random
from typing import Optional
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session


# ---------------------------------------------------------------------------
# Data models
# ---------------------------------------------------------------------------

class BeltCheckResult(BaseModel):
    """The result of a single belt check execution."""

    d10_roll: int = Field(..., description="The raw d10 roll (1-10)")
    slot_hit: int = Field(..., ge=1, le=5, description="Which belt slot was hit (1-5)")
    slot_range: str = Field(..., description="The d10 range for the hit slot (e.g. '1-2')")
    item_destroyed: Optional[str] = Field(
        None, description="Name of the item that was destroyed, if any"
    )
    slot_was_empty: bool = Field(
        False, description="True if the hit slot had no item equipped"
    )
    message: str = Field(..., description="Human-readable result of the belt check")


# d10 to belt slot mapping
SLOT_RANGES: dict[int, tuple[int, str]] = {
    1: (1, "1-2"),
    2: (1, "1-2"),
    3: (2, "3-4"),
    4: (2, "3-4"),
    5: (3, "5-6"),
    6: (3, "5-6"),
    7: (4, "7-8"),
    8: (4, "7-8"),
    9: (5, "9-10"),
    10: (5, "9-10"),
}


# ---------------------------------------------------------------------------
# Core belt check function
# ---------------------------------------------------------------------------

def execute_belt_check(
    adventurer_id: str,
    db: Session,
    *,
    roll_override: Optional[int] = None,
) -> BeltCheckResult:
    """
    Execute a complete belt check for the given adventurer.

    Parameters
    ----------
    adventurer_id : str
        The UUID of the adventurer whose belt is being checked.
    db : Session
        SQLAlchemy database session.
    roll_override : int, optional
        If provided, use this value instead of rolling randomly. Useful for
        testing or deterministic game logic.

    Returns
    -------
    BeltCheckResult
        Structured result containing the d10 roll, which slot was hit,
        whether an item was destroyed, and a human-readable message.
    """
    from models.belt_item import BeltItem

    # 1. Roll 1d10
    d10 = random.randint(1, 10) if roll_override is None else roll_override

    # 2. Determine which slot is hit
    slot_num, slot_range = SLOT_RANGES[d10]

    # 3. Look up the item in that belt slot (if any)
    belt_item: Optional[BeltItem] = (
        db.query(BeltItem)
        .filter(
            BeltItem.adventurer_id == adventurer_id,
            BeltItem.slot == slot_num,
        )
        .first()
    )

    # 4. Build result
    if belt_item is None:
        return BeltCheckResult(
            d10_roll=d10,
            slot_hit=slot_num,
            slot_range=slot_range,
            item_destroyed=None,
            slot_was_empty=True,
            message=(
                f"Belt Check: rolled {d10} (Slot {slot_num}, range {slot_range}) — "
                "the slot was empty. Nothing was destroyed."
            ),
        )

    # Destroy the item
    destroyed_name = belt_item.item_name
    db.delete(belt_item)
    db.commit()

    return BeltCheckResult(
        d10_roll=d10,
        slot_hit=slot_num,
        slot_range=slot_range,
        item_destroyed=destroyed_name,
        slot_was_empty=False,
        message=(
            f"Belt Check: rolled {d10} (Slot {slot_num}, range {slot_range}) — "
            f"'{destroyed_name}' was destroyed and removed from your belt!"
        ),
    )


def belt_slot_to_d10_range(slot: int) -> str:
    """Return the d10 range string for a given slot number (1-5)."""
    ranges = {1: "1-2", 2: "3-4", 3: "5-6", 4: "7-8", 5: "9-10"}
    return ranges.get(slot, "")