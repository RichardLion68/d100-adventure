from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base

DATABASE_URL = "sqlite:///./d100.db"

engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db():
    import models  # noqa: F401
    Base.metadata.create_all(bind=engine)
    
    # Seed initial data if tables are empty
    from data.seed_data.armor import seed_armor
    from data.seed_data.weapons import seed_weapons
    from data.seed_data.items import seed_items
    from data.seed_data.encounter import seed_encounters
    #from data.seed_data.boosts import seed_boosts

    seed_armor()
    seed_weapons()
    seed_items()
    seed_encounters()
    #seed_boosts()
