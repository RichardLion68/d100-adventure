import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { dungeonMapsApi, mapAreasApi } from "@/api/maps";
import { DungeonGrid } from "./DungeonGrid";
import { TileRoller } from "./TileRoller";
import { AreaDetailPanel } from "./AreaDetailPanel";
import type { MapArea, MapTile, DungeonMap } from "@/types/map";

interface DungeonMapPageProps {
  adventurerId: string;
}

export const DungeonMapPage: React.FC<DungeonMapPageProps> = ({ adventurerId }) => {
  const queryClient = useQueryClient();
  const [activeMapId, setActiveMapId] = useState<number | null>(null);
  const [pendingTile, setPendingTile] = useState<MapTile | null>(null);
  const [selectedArea, setSelectedArea] = useState<MapArea | null>(null);
  const [newMapName, setNewMapName] = useState("");
  const [showNewMapForm, setShowNewMapForm] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  const { data: maps = [], isLoading: mapsLoading } = useQuery({
    queryKey: ["dungeon-maps", adventurerId],
    queryFn: () => dungeonMapsApi.listForAdventurer(adventurerId),
  });

  React.useEffect(() => {
    if (!activeMapId && maps.length > 0) setActiveMapId(maps[0].id);
  }, [maps, activeMapId]);

  const { data: activeMap } = useQuery<DungeonMap>({
    queryKey: ["dungeon-map", activeMapId],
    queryFn: () => dungeonMapsApi.get(activeMapId!),
    enabled: activeMapId !== null,
  });

  const createMapMutation = useMutation({
    mutationFn: () =>
      dungeonMapsApi.create({ adventurer_id: adventurerId, name: newMapName.trim() || "Dungeon Map" }),
    onSuccess: (map) => {
      queryClient.invalidateQueries({ queryKey: ["dungeon-maps", adventurerId] });
      setActiveMapId(map.id);
      setNewMapName("");
      setShowNewMapForm(false);
    },
  });

  const deleteMapMutation = useMutation({
    mutationFn: (mapId: number) => dungeonMapsApi.delete(mapId),
    onSuccess: (_, mapId) => {
      queryClient.invalidateQueries({ queryKey: ["dungeon-maps", adventurerId] });
      if (activeMapId === mapId) {
        setActiveMapId(null);
        setSelectedArea(null);
        setPendingTile(null);
      }
      setConfirmDeleteId(null);
    },
  });

  const placeAreaMutation = useMutation({
    mutationFn: ({ x, y }: { x: number; y: number }) =>
      mapAreasApi.place(activeMapId!, { grid_x: x, grid_y: y, tile_number: pendingTile!.tile_number }),
    onSuccess: (newArea) => {
      queryClient.invalidateQueries({ queryKey: ["dungeon-map", activeMapId] });
      setPendingTile(null);
      setSelectedArea(newArea);
    },
  });

  const handleCellClick = (x: number, y: number) => {
    if (!pendingTile || !activeMapId) return;
    placeAreaMutation.mutate({ x, y });
  };

  const handleAreaClick = (area: MapArea) => {
    if (pendingTile) return;
    setSelectedArea(area);
  };

  // Keep selectedArea synced with fresh query data
  React.useEffect(() => {
    if (selectedArea && activeMap) {
      const fresh = activeMap.areas.find((a) => a.id === selectedArea.id);
      if (fresh) setSelectedArea(fresh);
    }
  }, [activeMap]);

  if (mapsLoading) return <div className="dungeon-loading">Loading maps…</div>;

  return (
    <div className="dungeon-map-page">
      {/* Sidebar */}
      <div className="dungeon-sidebar">
        <div className="map-selector">
          <div className="map-selector-header">
            <span className="map-selector-title">Maps</span>
            <button className="new-map-btn" onClick={() => setShowNewMapForm((v) => !v)}>
              + New
            </button>
          </div>

          {showNewMapForm && (
            <div className="new-map-form">
              <input
                type="text"
                placeholder="Map name…"
                value={newMapName}
                onChange={(e) => setNewMapName(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && createMapMutation.mutate()}
              />
              <button onClick={() => createMapMutation.mutate()}>Create</button>
            </div>
          )}

          {maps.length === 0 && !showNewMapForm && (
            <p className="no-maps-hint">No maps yet. Create one to start exploring.</p>
          )}

          <ul className="map-list">
            {maps.map((m) => (
              <li
                key={m.id}
                className={`map-list-item ${m.id === activeMapId ? "active" : ""}`}
                onClick={() => { setActiveMapId(m.id); setSelectedArea(null); setPendingTile(null); setConfirmDeleteId(null); }}
              >
                <span className="map-list-name">{m.name}</span>
                <span className="map-area-count">{m.areas.length} areas</span>
                {confirmDeleteId === m.id ? (
                  <span className="map-delete-confirm" onClick={(e) => e.stopPropagation()}>
                    <span className="map-delete-confirm-label">Delete?</span>
                    <button
                      className="map-delete-yes"
                      onClick={(e) => { e.stopPropagation(); deleteMapMutation.mutate(m.id); }}
                    >Yes</button>
                    <button
                      className="map-delete-no"
                      onClick={(e) => { e.stopPropagation(); setConfirmDeleteId(null); }}
                    >No</button>
                  </span>
                ) : (
                  <button
                    className="map-delete-btn"
                    title="Delete map"
                    onClick={(e) => { e.stopPropagation(); setConfirmDeleteId(m.id); }}
                  >✕</button>
                )}
              </li>
            ))}
          </ul>
        </div>

        {activeMapId && <TileRoller onSelectTile={(tile) => { setPendingTile(tile); setSelectedArea(null); }} />}

        {selectedArea && activeMap && (
          <AreaDetailPanel area={selectedArea} mapId={activeMap.id} onClose={() => setSelectedArea(null)} />
        )}
      </div>

      {/* Main map */}
      <div className="dungeon-main">
        {pendingTile && (
          <div className="placement-banner">
            Placing Tile #{pendingTile.tile_number} ({pendingTile.color_type}) —
            click any empty cell to place, or{" "}
            <button className="cancel-link" onClick={() => setPendingTile(null)}>cancel</button>
          </div>
        )}

        {!activeMap ? (
          <div className="dungeon-empty-state">
            <h3>No map selected</h3>
            <p>Create a new map or select one from the sidebar.</p>
          </div>
        ) : (
          <>
            <div className="dungeon-map-header">
              <h2 className="dungeon-map-title">{activeMap.name}</h2>
              <div className="dungeon-legend">
                <span className="legend-dot yellow" /> Nothing
                <span className="legend-dot red" /> Encounter
                <span className="legend-dot green" /> Geographic
                <span className="legend-dot blue" /> Objective
              </div>
            </div>
            <DungeonGrid
              areas={activeMap.areas}
              pendingTileNumber={pendingTile?.tile_number ?? null}
              selectedAreaId={selectedArea?.id ?? null}
              onCellClick={handleCellClick}
              onAreaClick={handleAreaClick}
            />
          </>
        )}
      </div>
    </div>
  );
};
