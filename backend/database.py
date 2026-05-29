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


def _migrate(engine):
    """Apply additive schema migrations for columns added after initial creation."""
    from sqlalchemy import inspect, text
    inspector = inspect(engine)
    migrations = [
        ("combat_tracks", "reward_applied", "BOOLEAN NOT NULL DEFAULT 0"),
        ("adventurers", "time_track_position", "INTEGER NOT NULL DEFAULT 0"),
        ("adventurers", "time_track_modifier", "INTEGER NOT NULL DEFAULT 0"),
        ("adventurers", "oil_penalty_active", "BOOLEAN NOT NULL DEFAULT 0"),
        ("adventurers", "use_intro_quest", "BOOLEAN NOT NULL DEFAULT 0"),
        ("quest_log", "quest_progress", "TEXT NOT NULL DEFAULT '[]'"),
        ("map_areas", "find_ref", "VARCHAR"),
    ]
    for table, col, definition in migrations:
        if table in inspector.get_table_names():
            existing = [c["name"] for c in inspector.get_columns(table)]
            if col not in existing:
                with engine.connect() as conn:
                    conn.execute(text(f"ALTER TABLE {table} ADD COLUMN {col} {definition}"))
                    conn.commit()


def init_db():
    import models  # noqa: F401
    Base.metadata.create_all(bind=engine)
    _migrate(engine)
    
    # Seed initial data if tables are empty
    from data.seed_data.armor import seed_armor
    from data.seed_data.weapons import seed_weapons
    from data.seed_data.items import seed_items
    from data.seed_data.encounter import seed_encounters
    from data.seed_data.boosts import seed_boosts
    from data.seed_data.curses import seed_curses
    from data.seed_data.doors import seed_doors
    from data.seed_data.find import seed_finds
    from data.seed_data.needed import seed_needed
    from data.seed_data.map_tiles import seed_map_tiles
    from data.seed_data.quests import seed_quests
    from data.seed_data.treasure_a import seed_treasure_a
    from data.seed_data.treasure_b import seed_treasure_b
    from data.seed_data.treasure_c import seed_treasure_c
    from data.seed_data.parts_1 import seed_parts_1
    from data.seed_data.parts_2 import seed_parts_2
    from data.seed_data.parts_3 import seed_parts_3
    from data.seed_data.parts_4 import seed_parts_4
    from data.seed_data.legends import seed_legends
    from data.seed_data.geographic import seed_geographic

    seed_armor()
    seed_weapons()
    seed_items()
    seed_encounters()
    seed_boosts()
    seed_curses()
    seed_doors()
    seed_finds()
    seed_needed()
    seed_map_tiles()
    seed_quests()
    seed_treasure_a()
    seed_treasure_b()
    seed_treasure_c()
    seed_parts_1()
    seed_parts_2()
    seed_parts_3()
    seed_parts_4()
    seed_legends()
    seed_geographic()
