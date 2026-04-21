from sqlalchemy import Column, Integer, String, ForeignKey, DateTime, func
from sqlalchemy import Enum as SAEnum
from database import Base
from api.routes.enums import ArmorSlot

class Armor(Base):
    __tablename__ = "armors"

    id = Column(Integer, primary_key=True, autoincrement=True)
    name = Column(String, nullable=False)
    description = Column(String, nullable=False)
    d100_min = Column(Integer, nullable=False)
    d100_max = Column(Integer, nullable=False)
    slot = Column(SAEnum(ArmorSlot), nullable=False)
    as_type = Column(String, nullable=False)  # "armor" or "shield"
    as_value = Column(Integer, nullable=False)  # The armor/shield value provided by this piece of equipment
    gold_cost = Column(Integer, nullable=False)
    fix_cost = Column(Integer, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
