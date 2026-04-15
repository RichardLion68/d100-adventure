import { useQuery } from "@tanstack/react-query";
import { get } from "../api/client";
import type { HeroPath, Skill, PrimaryCharacteristic } from "../types";

interface CharacteristicScores {
  strength: number;
  dexterity: number;
  intelligence: number;
  primary_characteristic?: PrimaryCharacteristic;
  health_points: number;
  health_points_adjusted: number;
  strength_experience_tracks: number;
  dexterity_experience_tracks: number;
  intelligence_experience_tracks: number;
  mighty_blow_enabled: boolean;
  perfect_aim_enabled: boolean;
  spell_caster_enabled: boolean;
}

interface Adventurer {
  id: string;
  first_name: string;
  last_name?: string;
  descriptor?: string;
  race: string;
  hero_path: HeroPath;
  skills?: Skill[];
  reputation: number;
  fate: number;
  life: number;
  lawless_points: number;
  guild: boolean;
  dual_wield: boolean;
  gold: number;
  oil_count: number;
  food_count: number;
  picks_count: number;
  keys_count: number;
  levers_count: number;
  poison_count: number;
  disease_count: number;
  created_at: string;
}

export default function AdventurersTable() {
  const {
    data: adventurers,
    isLoading,
    error,
  } = useQuery({
    queryKey: ["adventurers"],
    queryFn: () => get<Adventurer[]>("/adventurers"),
  });

  if (isLoading) {
    return (
      <div style={{ padding: "2rem", textAlign: "center" }}>
        Loading adventurers...
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ padding: "2rem", textAlign: "center", color: "red" }}>
        Failed to load adventurers
      </div>
    );
  }

  if (!adventurers || adventurers.length === 0) {
    return (
      <div style={{ padding: "2rem", textAlign: "center" }}>
        No adventurers created yet
      </div>
    );
  }

  return (
    <div style={{ maxWidth: "100%", overflowX: "auto", marginTop: "2rem" }}>
      <h2 style={{ textAlign: "center", marginBottom: "1rem" }}>
        Created Adventurers
      </h2>
      <table
        style={{
          width: "100%",
          borderCollapse: "collapse",
          fontFamily: "system-ui, sans-serif",
        }}
      >
        <thead>
          <tr style={{ backgroundColor: "#f8f9fa" }}>
            <th
              style={{
                padding: "0.75rem",
                border: "1px solid #ddd",
                textAlign: "left",
              }}
            >
              Name
            </th>
            <th
              style={{
                padding: "0.75rem",
                border: "1px solid #ddd",
                textAlign: "left",
              }}
            >
              Race
            </th>
            <th
              style={{
                padding: "0.75rem",
                border: "1px solid #ddd",
                textAlign: "left",
              }}
            >
              Hero Path
            </th>
            <th
              style={{
                padding: "0.75rem",
                border: "1px solid #ddd",
                textAlign: "center",
              }}
            >
              Gold
            </th>
            <th
              style={{
                padding: "0.75rem",
                border: "1px solid #ddd",
                textAlign: "center",
              }}
            >
              Oil
            </th>
            <th
              style={{
                padding: "0.75rem",
                border: "1px solid #ddd",
                textAlign: "center",
              }}
            >
              Food
            </th>
            <th
              style={{
                padding: "0.75rem",
                border: "1px solid #ddd",
                textAlign: "center",
              }}
            >
              Picks
            </th>
            <th
              style={{
                padding: "0.75rem",
                border: "1px solid #ddd",
                textAlign: "center",
              }}
            >
              Keys
            </th>
            <th
              style={{
                padding: "0.75rem",
                border: "1px solid #ddd",
                textAlign: "center",
              }}
            >
              Levers
            </th>
            <th
              style={{
                padding: "0.75rem",
                border: "1px solid #ddd",
                textAlign: "center",
              }}
            >
              Poison
            </th>
            <th
              style={{
                padding: "0.75rem",
                border: "1px solid #ddd",
                textAlign: "center",
              }}
            >
              Disease
            </th>
          </tr>
        </thead>
        <tbody>
          {adventurers.map((adventurer) => (
            <tr key={adventurer.id}>
              <td style={{ padding: "0.75rem", border: "1px solid #ddd" }}>
                {adventurer.first_name} {adventurer.last_name || ""}
              </td>
              <td style={{ padding: "0.75rem", border: "1px solid #ddd" }}>
                {adventurer.race}
              </td>
              <td style={{ padding: "0.75rem", border: "1px solid #ddd" }}>
                {adventurer.hero_path}
              </td>
              <td
                style={{
                  padding: "0.75rem",
                  border: "1px solid #ddd",
                  textAlign: "center",
                }}
              >
                {adventurer.gold}
              </td>
              <td
                style={{
                  padding: "0.75rem",
                  border: "1px solid #ddd",
                  textAlign: "center",
                }}
              >
                {adventurer.oil_count}
              </td>
              <td
                style={{
                  padding: "0.75rem",
                  border: "1px solid #ddd",
                  textAlign: "center",
                }}
              >
                {adventurer.food_count}
              </td>
              <td
                style={{
                  padding: "0.75rem",
                  border: "1px solid #ddd",
                  textAlign: "center",
                }}
              >
                {adventurer.picks_count}
              </td>
              <td
                style={{
                  padding: "0.75rem",
                  border: "1px solid #ddd",
                  textAlign: "center",
                }}
              >
                {adventurer.keys_count}
              </td>
              <td
                style={{
                  padding: "0.75rem",
                  border: "1px solid #ddd",
                  textAlign: "center",
                }}
              >
                {adventurer.levers_count}
              </td>
              <td
                style={{
                  padding: "0.75rem",
                  border: "1px solid #ddd",
                  textAlign: "center",
                }}
              >
                {adventurer.poison_count}
              </td>
              <td
                style={{
                  padding: "0.75rem",
                  border: "1px solid #ddd",
                  textAlign: "center",
                }}
              >
                {adventurer.disease_count}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
