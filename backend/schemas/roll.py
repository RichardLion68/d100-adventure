from pydantic import BaseModel, Field
from typing import Optional


class RollRequest(BaseModel):
    label: str = Field(default="Generic Roll")
    target: Optional[int] = Field(default=None, ge=1, le=100)


class RollResult(BaseModel):
    label: str
    roll: int
    target: Optional[int]
    success: Optional[bool]

    model_config = {"from_attributes": True}


class MonsterReactionResult(BaseModel):
    escapes_attempted: bool
    raw: int
    description: str
    bonus_attack: int = 0

    model_config = {"from_attributes": True}
