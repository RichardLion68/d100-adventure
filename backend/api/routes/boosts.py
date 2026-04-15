from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from models.boosts import Boost
from database import get_db


router = APIRouter()

class BoostResponse(BaseModel):
    id: str = Field(..., description="The unique identifier of the boost")
    name: str = Field(..., description="The name of the boost")
    description: str = Field(..., description="A detailed description of the boost's effects")

    class Config:
        from_attributes = True

@router.get("/boosts", response_model=list[BoostResponse])
def get_boosts(db: Session = Depends(get_db)):
    """
    Retrieve a list of all boosts available in the game.
    """
    boosts = db.query(Boost).all()
    return boosts

@router.get("/boosts/{boost_id}", response_model=BoostResponse)
def get_boost(boost_id: int, db: Session = Depends(get_db)):
    """
    Retrieve details of a specific boost by its ID.
    """
    boost = db.query(Boost).filter(Boost.id == boost_id).first()
    if not boost:
        raise HTTPException(status_code=404, detail="Boost not found")
    return boost