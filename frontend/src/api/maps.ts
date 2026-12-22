import { get, post, put, del } from "./client";
import type {
  MapTile,
  DungeonMap,
  MapArea,
  MapAreaDoor,
  CreateMapRequest,
  PlaceAreaRequest,
  UpdateAreaRequest,
  AddDoorRequest,
  UpdateDoorRequest,
} from "@/types/map";

export const mapTilesApi = {
  list: () => get<MapTile[]>("/maps/tiles"),
  get: (tileNumber: number) => get<MapTile>(`/maps/tiles/${tileNumber}`),
};

export const dungeonMapsApi = {
  create: (body: CreateMapRequest) => post<DungeonMap>("/maps/", body),
  get: (mapId: number) => get<DungeonMap>(`/maps/${mapId}`),
  listForAdventurer: (adventurerId: string) =>
    get<DungeonMap[]>(`/maps/adventurer/${adventurerId}`),
  setComplete: (mapId: number, isComplete: boolean) =>
    put<DungeonMap>(`/maps/${mapId}/complete`, { is_complete: isComplete }),
  delete: (mapId: number) => del<void>(`/maps/${mapId}`),
};

export const mapAreasApi = {
  place: (mapId: number, body: PlaceAreaRequest) =>
    post<MapArea>(`/maps/${mapId}/areas`, body),
  update: (mapId: number, areaId: number, body: UpdateAreaRequest) =>
    put<MapArea>(`/maps/${mapId}/areas/${areaId}`, body),
  remove: (mapId: number, areaId: number) =>
    del<void>(`/maps/${mapId}/areas/${areaId}`),
};

export const mapDoorsApi = {
  add: (mapId: number, areaId: number, body: AddDoorRequest) =>
    post<MapAreaDoor>(`/maps/${mapId}/areas/${areaId}/doors`, body),
  update: (mapId: number, areaId: number, doorId: number, body: UpdateDoorRequest) =>
    put<MapAreaDoor>(`/maps/${mapId}/areas/${areaId}/doors/${doorId}`, body),
  remove: (mapId: number, areaId: number, doorId: number) =>
    del<void>(`/maps/${mapId}/areas/${areaId}/doors/${doorId}`),
};
