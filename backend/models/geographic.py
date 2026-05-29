from sqlalchemy import Column, Integer, String, DateTime, func
from sqlalchemy.types import JSON
from database import Base


class Geographic(Base):
    __tablename__ = "geographic"

    id = Column(Integer, primary_key=True, autoincrement=True)
    name = Column(String, nullable=False)
    d100_min = Column(Integer, nullable=False)
    d100_max = Column(Integer, nullable=False)
    details = Column(String, nullable=False)
    detail_effects = Column(JSON, nullable=False, default=list)
    created_at = Column(DateTime(timezone=True), server_default=func.now())