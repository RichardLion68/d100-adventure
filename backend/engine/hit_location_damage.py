"""
Hit Location Item Damage Engine
================================
Reusable utility for applying damage tracks to items equipped in the
Main Hand or Off Hand based on monster hit location rolls.

D100 Hit Location rules (for monster attacks against the adventurer):
  d10 roll 6 → "Left Hand" (hits the Main Hand weapon/shield)
  d10 roll 7 → "Torso" but in the D100 armor slot system:
    - Roll 6 = Main Hand (ArmorSlot.main_hand)
    - Roll 7 = Off Hand (ArmorSlot.off_hand)

When a hit location roll of 6 or 7 is made during a monster attack,
any item equipped in the corresponding slot takes damage tracks equal
to the damage dealt (1-to-1: each point of damage = 1 damage track).
"""

from __future__ import annotations

from typing import Optional
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session


# ---------------------------------------------------------------------------
# Data models
# ---------------------------------------------------------------------------

class HitLocationDamageResult(BaseModel):
    """The result of applying damage to an equipped item via hit location."""

    d10_roll: int = Field(..., description="The d10 hit location roll (6 or 7)")
    slot_name: str = Field(..., description="The equipment slot that was hit ('Main Hand' or 'Off Hand')")
    item_name: Optional[str] = Field(None, description="Name of the item that was damaged, if any")
    previous_damage_tracks: int = Field(0, description="Damage tracks before the hit")
    added_damage_tracks: int = Field(0, description="How many damage tracks were added")
    new_damage_tracks: int = Field(0, description="Damage tracks after the hit")
    slot_was_empty: bool = Field(False, description="True if the hit slot had no item equipped")
    item_destroyed: bool = Field(False, description="True if the item reached max damage tracks (6) and was destroyed")
    message: str = Field(..., description="Human-readable result")


# d10 hit location roll to slot mapping
HIT_LOCATION_SLOT_MAP = {
    6: "Main Hand",   # Left Hand hit location → Main Hand equipment
    7: "Off Hand",    # Torso → but in D100, roll 7 maps to Off Hand
}

# Maximum damage tracks before an item is destroyed
MAX_DAMAGE_TRACKS = 6


# ---------------------------------------------------------------------------
# Core function
# ---------------------------------------------------------------------------

def apply_hit_location_damage(
    adventurer_id: str,
    d10_roll: int,
    damage_amount: int,
    db: Session,
) -> HitLocationDamageResult:
    """
    Apply damage tracks to the item equipped in the slot corresponding to
    the given d10 hit location roll.

    Parameters
    ----------
    adventurer_id : str
        The UUID of the adventurer whose equipment is being damaged.
    d10_roll : int
        The d10 hit location roll (6 = Main Hand, 7 = Off Hand).
    damage_amount : int
        Amount of damage to apply as damage tracks (1-to-1).
    db : Session
        SQLAlchemy database session.

    Returns
    -------
    HitLocationDamageResult
        Structured result containing the slot hit, item details,
        damage track changes, and a human-readable message.
    """
    from models.adventurer import Adventurer
    from models.equipped_item import EquippedItem
    from api.routes.enums import ArmorSlot

    # Validate the roll
    if d10_roll not in HIT_LOCATION_SLOT_MAP:
        return HitLocationDamageResult(
            d10_roll=d10_roll,
            slot_name="Unknown",
            slot_was_empty=True,
            message=f"Hit location roll {d10_roll} does not target an equipment slot. No item damage applied.",
        )

    slot_name = HIT_LOCATION_SLOT_MAP[d10_roll]
    armor_slot = ArmorSlot(slot_name)

    # Look up the adventurer
    adventurer = db.query(Adventurer).filter(Adventurer.id == adventurer_id).first()
    if not adventurer:
        return HitLocationDamageResult(
            d10_roll=d10_roll,
            slot_name=slot_name,
            slot_was_empty=True,
            message=f"Adventurer not found. No item damage applied.",
        )

    # Map slot to the adventurer's equipped item ID field
    slot_field_mapping = {
        ArmorSlot.main_hand: "armor_main_hand_id",
        ArmorSlot.off_hand: "armor_off_hand_id",
    }
    slot_field = slot_field_mapping.get(armor_slot)
    equipped_item_id = getattr(adventurer, slot_field, None) if slot_field else None

    if not equipped_item_id:
        return HitLocationDamageResult(
            d10_roll=d10_roll,
            slot_name=slot_name,
            slot_was_empty=True,
            message=(
                f"Hit location roll {d10_roll} → {slot_name}: "
                "No item equipped in this slot."
            ),
        )

    # Find the EquippedItem record
    equipped_item = db.query(EquippedItem).filter(EquippedItem.id == equipped_item_id).first()
    if not equipped_item:
        return HitLocationDamageResult(
            d10_roll=d10_roll,
            slot_name=slot_name,
            slot_was_empty=True,
            message=(
                f"Hit location roll {d10_roll} → {slot_name}: "
                "Equipped item record not found."
            ),
        )

    # Determine item name for display
    item_name = equipped_item.custom_name or "Unknown Item"
    if not item_name or item_name == "Unknown Item":
        if equipped_item.weapon_template_id:
            from models.weapons import Weapon
            weapon = db.query(Weapon).filter(Weapon.id == equipped_item.weapon_template_id).first()
            if weapon:
                item_name = weapon.name
        elif equipped_item.armor_template_id:
            from models.armor import Armor
            armor = db.query(Armor).filter(Armor.id == equipped_item.armor_template_id).first()
            if armor:
                item_name = armor.name

    previous_tracks = equipped_item.damage_tracks or 0
    added_tracks = min(damage_amount, MAX_DAMAGE_TRACKS - previous_tracks)
    new_tracks = previous_tracks + added_tracks
    item_destroyed = new_tracks >= MAX_DAMAGE_TRACKS

    # Apply the damage tracks
    equipped_item.damage_tracks = new_tracks
    db.commit()

    # Build human-readable message
    if added_tracks <= 0:
        message = (
            f"Hit location roll {d10_roll} → {slot_name}: "
            f"'{item_name}' already has maximum damage tracks ({previous_tracks}/{MAX_DAMAGE_TRACKS}). No further damage."
        )
    elif item_destroyed:
        message = (
            f"Hit location roll {d10_roll} → {slot_name}: "
            f"'{item_name}' took {added_tracks} damage track(s) "
            f"({previous_tracks} → {new_tracks}/{MAX_DAMAGE_TRACKS}) — "
            "ITEM DESTROYED! Remove from equipment!"
        )
    else:
        message = (
            f"Hit location roll {d10_roll} → {slot_name}: "
            f"'{item_name}' took {added_tracks} damage track(s) "
            f"({previous_tracks} → {new_tracks}/{MAX_DAMAGE_TRACKS})."
        )

    return HitLocationDamageResult(
        d10_roll=d10_roll,
        slot_name=slot_name,
        item_name=item_name,
        previous_damage_tracks=previous_tracks,
        added_damage_tracks=added_tracks,
        new_damage_tracks=new_tracks,
        slot_was_empty=False,
        item_destroyed=item_destroyed,
        message=message,
    )