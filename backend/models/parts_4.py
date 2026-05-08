from sqlalchemy import Column, Integer, String, DateTime, func
from sqlalchemy.types import JSON
from database import Base

class Parts4(Base):
    __tablename__ = "parts_4"

    id = Column(Integer, primary_key=True, autoincrement=True)
    part_name = Column(String, nullable=False)
    part_description = Column(String, nullable=False)
    d100_min = Column(Integer, nullable=False)
    d100_max = Column(Integer, nullable=False)
    gp_value = Column(Integer, nullable=True)
    special_effect = Column(String, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
