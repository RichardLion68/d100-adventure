from sqlalchemy import Column, Integer, String, DateTime, func
from sqlalchemy.types import JSON
from database import Base

class Legends(Base):
    __tablename__ = "legends"

    id = Column(Integer, primary_key=True, autoincrement=True)
    legends_name = Column(String, nullable=False)
    d100_min = Column(Integer, nullable=False)
    d100_max = Column(Integer, nullable=False)
    gp_value = Column(Integer, nullable=False)
    fix_cost = Column(Integer, nullable=False)
    adjustment_number = Column(Integer, nullable=False)
    adjustment_value = Column(Integer, nullable=False)
    special_effect = Column(String, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())