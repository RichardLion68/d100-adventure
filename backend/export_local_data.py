"""One-off: export player data from d100.db into the JSON format the
client-side app imports (window.d100.importData(json) in the browser console).

Usage: python export_local_data.py [d100.db] > d100-local-data.json
"""
import json, sqlite3, sys

TABLES = ["adventurers", "adventurer_skills", "belt_items", "equipped_items",
          "equipment_backpack_items", "item_backpack_slots", "custom_item_slots",
          "combat_tracks", "quest_log", "dungeon_maps", "map_areas", "map_area_doors", "rolls"]
# SQLAlchemy stored enum NAMES; the local app stores enum VALUES.
sys.path.insert(0, ".")
from api.routes.enums import HeroPath, Skill, ArmorSlot, PrimaryCharacteristic
ENUMS = {("adventurers", "hero_path"): HeroPath, ("adventurers", "primary_characteristic"): PrimaryCharacteristic,
         ("adventurer_skills", "skill"): Skill, ("equipped_items", "slot"): ArmorSlot}

con = sqlite3.connect(sys.argv[1] if len(sys.argv) > 1 else "d100.db")
con.row_factory = sqlite3.Row
out = {}
for t in TABLES:
    info = {r["name"]: (r["type"] or "").upper() for r in con.execute(f"pragma table_info({t})")}
    rows = []
    for r in con.execute(f"select * from {t}"):
        d = dict(r)
        for c, v in list(d.items()):
            if v is None: continue
            if info[c].startswith("BOOL"): d[c] = bool(v)
            elif info[c] == "JSON" and isinstance(v, str): d[c] = json.loads(v)
            elif (t, c) in ENUMS: d[c] = ENUMS[(t, c)][v].value
        rows.append(d)
    ids = [r["id"] for r in rows if isinstance(r["id"], int)]
    out[t] = {"rows": rows, "nextId": (max(ids) + 1) if ids else 1}
json.dump(out, sys.stdout)
