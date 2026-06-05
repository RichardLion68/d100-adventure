from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
from database import init_db
from api.routes import rolls, adventurers, armor, boosts, hero_path_config, weapons, items, encounter, equipment_backpack, item_backpack, combat_track, curses, doors, find, needed, maps, quests, quest_log, treasure_a, treasure_b, treasure_c, parts_1, parts_2, parts_3, parts_4, legends, time_track, geographic, hit_location_damage

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    init_db()
    yield
    # Shutdown (nothing needed here currently)

app = FastAPI(title="D100 API", version="0.1.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    allow_origin_regex="http://localhost:.*",
)




@app.get("/health")
def health():
    return {"status": "ok", "game": "D100"}


# Working verified routes only
app.include_router(rolls.router, prefix="/api/rolls", tags=["rolls"])
app.include_router(adventurers.router, prefix="/api/adventurers", tags=["adventurers"])
app.include_router(armor.router, prefix="/api/armor", tags=["armor"])
app.include_router(boosts.router, prefix="/api/boosts", tags=["boosts"])
app.include_router(curses.router, prefix="/api/curses", tags=["curses"])
app.include_router(weapons.router, prefix="/api/weapons", tags=["weapons"])
app.include_router(doors.router, prefix="/api/doors", tags=["doors"])
app.include_router(find.router, prefix="/api/find", tags=["find"])
app.include_router(items.router, prefix="/api/items", tags=["items"])
app.include_router(equipment_backpack.router, prefix="/api/adventurers", tags=["equipment-backpack"])
app.include_router(item_backpack.router, prefix="/api/adventurers", tags=["item-backpack"])
app.include_router(combat_track.router, prefix="/api/adventurers", tags=["combat-track"])
app.include_router(needed.router, prefix="/api/needed", tags=["needed"])
app.include_router(maps.router, prefix="/api/maps", tags=["maps"])
app.include_router(quests.router, prefix="/api/quests", tags=["quests"])
app.include_router(quest_log.router, prefix="/api/adventurers", tags=["quest-log"])
app.include_router(treasure_a.router, prefix="/api/treasure_a", tags=["treasure-a"])
app.include_router(treasure_b.router, prefix="/api/treasure_b", tags=["treasure-b"])
app.include_router(treasure_c.router, prefix="/api/treasure_c", tags=["treasure-c"])
app.include_router(parts_1.router, prefix="/api/parts_1", tags=["parts-1"])
app.include_router(parts_2.router, prefix="/api/parts_2", tags=["parts-2"])
app.include_router(parts_3.router, prefix="/api/parts_3", tags=["parts-3"])
app.include_router(parts_4.router, prefix="/api/parts_4", tags=["parts-4"])
app.include_router(legends.router, prefix="/api/legends", tags=["legends"])
app.include_router(time_track.router, prefix="/api/adventurers", tags=["time-track"])
app.include_router(geographic.router, prefix="/api/geographic", tags=["geographic"])
# Routes needed for character creation
app.include_router(hero_path_config.router, prefix="/api/hero-paths", tags=["hero-paths"])
app.include_router(encounter.router, prefix="/api/encounters", tags=["encounters"])
app.include_router(hit_location_damage.router, prefix="/api/adventurers", tags=["hit-location-damage"])

# Incomplete / non-working routes - will be implemented later
# app.include_router(enums.router, prefix="/api/enums", tags=["enums"])
# app.include_router(inventory.router, prefix="/api/inventory", tags=["inventory"])
# app.include_router(monster.router, prefix="/api/monster", tags=["monster"])
# app.include_router(party.router, prefix="/api/party", tags=["party"])

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
