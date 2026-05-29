from __future__ import annotations

from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from models.map_tile import MapTile
from models.dungeon_map import DungeonMap
from models.map_area import MapArea
from models.map_area_door import MapAreaDoor
from database import get_db

router = APIRouter()

# ---------------------------------------------------------------------------
# Pydantic schemas
# ---------------------------------------------------------------------------

class MapTileResponse(BaseModel):
    tile_number: int
    color_type: str

    class Config:
        from_attributes = True


class MapAreaDoorResponse(BaseModel):
    id: int
    area_id: int
    direction: str
    door_ref: Optional[str]
    is_opened: bool

    class Config:
        from_attributes = True


class MapAreaResponse(BaseModel):
    id: int
    map_id: int
    grid_x: int
    grid_y: int
    tile_number: int
    color_type: str
    rotation: int
    exit_north: str
    exit_south: str
    exit_east: str
    exit_west: str
    is_current_location: bool
    is_searched: bool
    encounter_ref: Optional[str]
    encounter_escaped: Optional[bool]
    feature_ref: Optional[str]
    feature_used: Optional[bool]
    find_ref: Optional[str]
    notes: Optional[str]
    doors: list[MapAreaDoorResponse] = []

    class Config:
        from_attributes = True


class DungeonMapResponse(BaseModel):
    id: int
    adventurer_id: str
    name: str
    areas: list[MapAreaResponse] = []

    class Config:
        from_attributes = True


class CreateMapRequest(BaseModel):
    adventurer_id: str
    name: str = "Dungeon Map"


class PlaceAreaRequest(BaseModel):
    grid_x: int
    grid_y: int
    tile_number: int
    rotation: int = 0


class UpdateAreaRequest(BaseModel):
    rotation: Optional[int] = None
    exit_north: Optional[str] = None
    exit_south: Optional[str] = None
    exit_east: Optional[str] = None
    exit_west: Optional[str] = None
    is_current_location: Optional[bool] = None
    is_searched: Optional[bool] = None
    encounter_ref: Optional[str] = None
    encounter_escaped: Optional[bool] = None
    feature_ref: Optional[str] = None
    feature_used: Optional[bool] = None
    find_ref: Optional[str] = None
    notes: Optional[str] = None


class AddDoorRequest(BaseModel):
    direction: str
    door_ref: Optional[str] = None


class UpdateDoorRequest(BaseModel):
    is_opened: Optional[bool] = None
    door_ref: Optional[str] = None


# ---------------------------------------------------------------------------
# Map tile reference routes
# ---------------------------------------------------------------------------

@router.get("/tiles", response_model=list[MapTileResponse])
def list_map_tiles(db: Session = Depends(get_db)):
    return db.query(MapTile).order_by(MapTile.tile_number).all()


@router.get("/tiles/{tile_number}", response_model=MapTileResponse)
def get_map_tile(tile_number: int, db: Session = Depends(get_db)):
    tile = db.query(MapTile).filter(MapTile.tile_number == tile_number).first()
    if not tile:
        raise HTTPException(status_code=404, detail=f"Tile {tile_number} not found")
    return tile


# ---------------------------------------------------------------------------
# Dungeon map CRUD
# ---------------------------------------------------------------------------

@router.post("/", response_model=DungeonMapResponse)
def create_dungeon_map(body: CreateMapRequest, db: Session = Depends(get_db)):
    dungeon_map = DungeonMap(adventurer_id=body.adventurer_id, name=body.name)
    db.add(dungeon_map)
    db.commit()
    db.refresh(dungeon_map)
    return dungeon_map


@router.get("/adventurer/{adventurer_id}", response_model=list[DungeonMapResponse])
def list_maps_for_adventurer(adventurer_id: str, db: Session = Depends(get_db)):
    return db.query(DungeonMap).filter(DungeonMap.adventurer_id == adventurer_id).all()


@router.get("/{map_id}", response_model=DungeonMapResponse)
def get_dungeon_map(map_id: int, db: Session = Depends(get_db)):
    dungeon_map = db.query(DungeonMap).filter(DungeonMap.id == map_id).first()
    if not dungeon_map:
        raise HTTPException(status_code=404, detail="Map not found")
    return dungeon_map


@router.delete("/{map_id}", status_code=204)
def delete_dungeon_map(map_id: int, db: Session = Depends(get_db)):
    dungeon_map = db.query(DungeonMap).filter(DungeonMap.id == map_id).first()
    if not dungeon_map:
        raise HTTPException(status_code=404, detail="Map not found")
    db.delete(dungeon_map)
    db.commit()


# ---------------------------------------------------------------------------
# Map area (tile placement) routes
# ---------------------------------------------------------------------------

@router.post("/{map_id}/areas", response_model=MapAreaResponse)
def place_area(map_id: int, body: PlaceAreaRequest, db: Session = Depends(get_db)):
    dungeon_map = db.query(DungeonMap).filter(DungeonMap.id == map_id).first()
    if not dungeon_map:
        raise HTTPException(status_code=404, detail="Map not found")

    tile = db.query(MapTile).filter(MapTile.tile_number == body.tile_number).first()
    if not tile:
        raise HTTPException(status_code=404, detail=f"Tile {body.tile_number} not found")

    existing = db.query(MapArea).filter(
        MapArea.map_id == map_id,
        MapArea.grid_x == body.grid_x,
        MapArea.grid_y == body.grid_y,
    ).first()
    if existing:
        raise HTTPException(status_code=409, detail="A tile already exists at that position")

    area = MapArea(
        map_id=map_id,
        grid_x=body.grid_x,
        grid_y=body.grid_y,
        tile_number=body.tile_number,
        color_type=tile.color_type,
        rotation=body.rotation,
    )
    db.add(area)
    db.commit()
    db.refresh(area)
    return area


@router.put("/{map_id}/areas/{area_id}", response_model=MapAreaResponse)
def update_area(map_id: int, area_id: int, body: UpdateAreaRequest, db: Session = Depends(get_db)):
    area = db.query(MapArea).filter(MapArea.id == area_id, MapArea.map_id == map_id).first()
    if not area:
        raise HTTPException(status_code=404, detail="Area not found")

    # If marking as current location, clear all others in this map first
    if body.is_current_location is True:
        db.query(MapArea).filter(
            MapArea.map_id == map_id,
            MapArea.id != area_id,
        ).update({"is_current_location": False})

    update_data = body.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(area, field, value)

    db.commit()
    db.refresh(area)
    return area


@router.delete("/{map_id}/areas/{area_id}", status_code=204)
def remove_area(map_id: int, area_id: int, db: Session = Depends(get_db)):
    area = db.query(MapArea).filter(MapArea.id == area_id, MapArea.map_id == map_id).first()
    if not area:
        raise HTTPException(status_code=404, detail="Area not found")
    db.delete(area)
    db.commit()


# ---------------------------------------------------------------------------
# Door routes
# ---------------------------------------------------------------------------

@router.post("/{map_id}/areas/{area_id}/doors", response_model=MapAreaDoorResponse)
def add_door(map_id: int, area_id: int, body: AddDoorRequest, db: Session = Depends(get_db)):
    area = db.query(MapArea).filter(MapArea.id == area_id, MapArea.map_id == map_id).first()
    if not area:
        raise HTTPException(status_code=404, detail="Area not found")

    existing = db.query(MapAreaDoor).filter(
        MapAreaDoor.area_id == area_id,
        MapAreaDoor.direction == body.direction,
    ).first()
    if existing:
        raise HTTPException(status_code=409, detail=f"Door already exists on {body.direction} exit")

    door = MapAreaDoor(area_id=area_id, direction=body.direction, door_ref=body.door_ref)
    db.add(door)

    setattr(area, f"exit_{body.direction}", "door")
    db.commit()
    db.refresh(door)
    return door


@router.put("/{map_id}/areas/{area_id}/doors/{door_id}", response_model=MapAreaDoorResponse)
def update_door(map_id: int, area_id: int, door_id: int, body: UpdateDoorRequest, db: Session = Depends(get_db)):
    door = db.query(MapAreaDoor).filter(
        MapAreaDoor.id == door_id,
        MapAreaDoor.area_id == area_id,
    ).first()
    if not door:
        raise HTTPException(status_code=404, detail="Door not found")

    update_data = body.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(door, field, value)

    db.commit()
    db.refresh(door)
    return door


@router.delete("/{map_id}/areas/{area_id}/doors/{door_id}", status_code=204)
def remove_door(map_id: int, area_id: int, door_id: int, db: Session = Depends(get_db)):
    door = db.query(MapAreaDoor).filter(
        MapAreaDoor.id == door_id,
        MapAreaDoor.area_id == area_id,
    ).first()
    if not door:
        raise HTTPException(status_code=404, detail="Door not found")

    area = db.query(MapArea).filter(MapArea.id == area_id).first()
    if area:
        setattr(area, f"exit_{door.direction}", "open")

    db.delete(door)
    db.commit()
