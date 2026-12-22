export type ColorType = "yellow" | "red" | "green" | "blue";
export type ExitState = "open" | "wall" | "door";
export type Rotation = 0 | 90 | 180 | 270;

export interface MapTile {
  tile_number: number;
  color_type: ColorType;
}

export interface MapAreaDoor {
  id: number;
  area_id: number;
  direction: "north" | "south" | "east" | "west";
  door_ref: string | null;
  is_opened: boolean;
}

export interface MapArea {
  id: number;
  map_id: number;
  grid_x: number;
  grid_y: number;
  tile_number: number;
  color_type: ColorType;
  rotation: Rotation;
  exit_north: ExitState;
  exit_south: ExitState;
  exit_east: ExitState;
  exit_west: ExitState;
  is_current_location: boolean;
  is_searched: boolean;
  encounter_ref: string | null;
  encounter_escaped: boolean | null;
  feature_ref: string | null;
  feature_used: boolean | null;
  find_ref: string | null;
  notes: string | null;
  doors: MapAreaDoor[];
}

export interface DungeonMap {
  id: number;
  adventurer_id: string;
  name: string;
  is_complete: boolean;
  areas: MapArea[];
}

export interface CreateMapRequest {
  adventurer_id: string;
  name?: string;
}

export interface PlaceAreaRequest {
  grid_x: number;
  grid_y: number;
  tile_number: number;
  rotation?: Rotation;
}

export interface UpdateAreaRequest {
  rotation?: Rotation;
  exit_north?: ExitState;
  exit_south?: ExitState;
  exit_east?: ExitState;
  exit_west?: ExitState;
  is_current_location?: boolean;
  is_searched?: boolean;
  encounter_ref?: string | null;
  encounter_escaped?: boolean | null;
  feature_ref?: string | null;
  feature_used?: boolean | null;
  find_ref?: string | null;
  notes?: string | null;
}

export interface AddDoorRequest {
  direction: "north" | "south" | "east" | "west";
  door_ref?: string;
}

export interface UpdateDoorRequest {
  is_opened?: boolean;
  door_ref?: string;
}
