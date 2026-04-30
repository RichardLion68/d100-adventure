from sqlalchemy import Column, Integer, String, DateTime, func
from sqlalchemy.types import JSON
from database import Base


class Door(Base):
    __tablename__ = "doors"

    id = Column(Integer, primary_key=True, autoincrement=True)
    door_type = Column(String, nullable=False)
    description = Column(String, nullable=False)
    code = Column(String, nullable=False)
    d100_min = Column(Integer, nullable=False)
    d100_max = Column(Integer, nullable=False)
    check_details = Column(JSON, nullable=False, default=list)
    created_at = Column(DateTime(timezone=True), server_default=func.now())