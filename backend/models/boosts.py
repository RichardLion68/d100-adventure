from sqlalchemy import Column, Integer, String, DateTime, func
from database import Base


class Boost(Base):
    __tablename__ = "boosts"

    id = Column(Integer, primary_key=True, autoincrement=True)
    name = Column(String, nullable=False)
    description = Column(String, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())