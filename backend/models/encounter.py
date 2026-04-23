from sqlalchemy import Column, Integer, String, ForeignKey, DateTime, func
from sqlalchemy import Enum as SAEnum
from database import Base

class Encounter(Base):
    __tablename__ = "encounters"

    id = Column(Integer, primary_key=True, autoincrement=True)
    d100_min = Column(Integer, nullable=False)
    d100_max = Column(Integer, nullable=False)
    monster_name = Column(String, nullable=False)
    attack_value = Column(String, nullable=False)  # d100 value to determine whether attack hits the adventurer or misses.
    defense_value = Column(Integer, nullable=False)
    damage_value = Column(Integer, nullable=False)
    health_points = Column(String, nullable=False)  # The starting health points of the monsters during the encounter, which also determines number of compatants, for example '3/2/2' means 3 monsters, 1 with 3 HP, 1 with 2 HP, and 1 with 2 HP.
    kill_table = Column(String, nullable=False)  # The table used for determining treasure after defeating the monsters, for example 'Table P2' means that if the adventurer defeats all monsters to roll on Table P2 for potential treasure.
    abilities = Column(String, nullable=False)  # The abilities of the monsters during the encounter, for example 'Flying, Poisonous' means that the monsters have the Flying and Poisonous abilities
    created_at = Column(DateTime(timezone=True), server_default=func.now())