from __future__ import annotations

from typing import Optional, Union, List

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from models.quests import Quests
from database import get_db

router = APIRouter()

class QuestDetails(BaseModel):
    quest_type: str = Field(...,description="The type of quest.")
    item_type: Optional[List[str]] = Field(None,description="The item to be collected, if any.")
    quantity: Optional[int] = Field(None, description="The quantity to be looted or collected for items or parts or the number of objective areas to be explored, if any.")
    success_gold: int = Field(...,description="The amount of gold to be earned for completing all quest objectives.")
    success_rep: Optional[int] = Field(None,description="The reputation points to be gained for completing the quest.")
    failure_gold: Optional[str] = Field(None,description="The amount of gold to lose if the quest is not completed.")
    failure_dex: Optional[int] = Field(None,description="The amount of dexterity to lose if quest is not completed.")
    failure_str: Optional[int] = Field(None,description="The amount of strength to lose if the quest it not completed.")
    failure_int: Optional[int] = Field(None,description="The amount of intelligence to lose if the quest is not completed.")
    area_type: Optional[List[str]] = Field(None,description="The type of area where the quest can be completed.")
    table: Optional[str] = Field(None,description="The table to be rolled against in order to complete the quest.")
    min_roll: Optional[int] = Field(None,description="The minimum roll of monster that will count for completing the quest objective.")
    failure_rep: Optional[int] = Field(None,description="The reputation the user loses if the quest is not completed.")
    failure_skill: Optional[int] = Field(None,description="The amount to remove from a random skill if the quest is not completed.")
    treasure_table: Optional[List[str]] = Field(None,description="The options for tables of treasure to be rolled against in order to complete the quest.")
    encounter_marker: Optional[str] = Field(None,description="The type of marker from the encounter that will need to be defeated in order to complete the quest.")
    item_rarity: Optional[str] = Field(None,description="The rarity of item that must be found in order to complete the quest.")
    monster_roll_min: Optional[int] = Field(None,description="The minimum roll of the monster from encounter table to kill to complete the quest.")
    monster_roll_max: Optional[int] = Field(None,description="The maximum roll of the monster from the encounter table to kill in order to complete the quest.")
    special_rules: Optional[List[str]] = Field(None,description="Any special rules for combat with the monster in order to complete the quest.")
    objective_number: Optional[int] = Field(None,description="The number of objective areas that must be completed.")
    objective_type: Optional[str] = Field(None,description="The need to find something in an objective area as part of completing the quest.")
    roll_number: Optional[int] = Field(None,description="Number of objectives that must be overcome in order to complete the quest.")

class QuestResponse(BaseModel):
    id: int
    quest_name: str
    quest_description: str
    d100_min: int
    d100_max: int
    encounter_modifier: int
    quest_details: list[QuestDetails]

    class Config:
        from_attributes: True

@router.get("/roll/{roll_value}", response_model=QuestResponse)
def get_quest_by_roll(roll_value: int, db: Session = Depends(get_db)):
    """Return the quest whose d100_min <= roll_value <= d100_max."""
    quest = db.query(Quests).filter(
        Quests.d100_min <= roll_value,
        Quests.d100_max >= roll_value,
    ).first()
    if not quest:
        raise HTTPException(status_code=404, detail=f"No Quests found for roll {roll_value}")
    return quest

@router.get("/quests", response_model=list[QuestResponse])
def get_quests(db: Session = Depends(get_db)):
    """
    Retrieve a list of all quests available in the game.
    """
    quests = db.query(Quests).all()
    return quests

@router.get("/quests/{quest_id}", response_model=QuestResponse)
def get_quest(quest_id: int, db: Session = Depends(get_db)):
    """
    Retrieve details of a specific quest by its ID.
    """
    quest = db.query(Quests).filter(quest.id == quest).first()
    if not quest:
        raise HTTPException(status_code=404, detail="Quest not found")
    return quest

