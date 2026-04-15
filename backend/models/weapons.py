from sqlalchemy import Column, Integer, String, ForeignKey, DateTime, func, Boolean
from sqlalchemy import Enum as SAEnum
from database import Base

class Weapon(Base):
    __tablename__ = "weapons"

    id = Column(Integer, primary_key=True, autoincrement=True)
    name = Column(String, nullable=False)
    description = Column(String, nullable=False)
    d100_min = Column(Integer, nullable=False)
    d100_max = Column(Integer, nullable=False)
    combat_type = Column(String, nullable=False)  # "melee" or "ranged"
    one_handed = Column(Boolean, nullable=False)  # Is this a one-handed weapon (vs. two-handed)?
    damage_modifier = Column(Integer, nullable=False)  # The damage modifier provided by this weapon (e.g., +1, +2, etc.)
    gold_cost = Column(Integer, nullable=False)
    fix_cost = Column(Integer, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())