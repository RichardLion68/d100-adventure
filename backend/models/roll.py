from sqlalchemy import Column, Integer, String, Boolean, DateTime
from sqlalchemy.sql import func
from database import Base


class Roll(Base):
    __tablename__ = "rolls"

    id = Column(Integer, primary_key=True, index=True)
    label = Column(String, nullable=False, default="Generic Roll")
    roll = Column(Integer, nullable=False)
    target = Column(Integer, nullable=True)
    success = Column(Boolean, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
