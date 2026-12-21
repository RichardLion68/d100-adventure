/**
 * AdventurersTable Component
 *
 * Purpose: Displays a complete list of all created adventurers
 * with their core stats and inventory resources in a tabular format.
 *
 * Features:
 * - Fetches and displays all adventurers from backend API
 * - Responsive table with horizontal scrolling
 * - Loading, error, and empty states
 * - Displays character attributes, gold, and inventory resources
 */
import { useQuery } from "@tanstack/react-query";
import { get } from "../api/client";
import type { HeroPath, Skill } from "../types";

/**
 * Adventurer Interface
 * Core data structure for adventurer listing view
 */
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

/**
 * AdventurersTable Main Component
 *
 * Table view for browsing all created characters. Uses React Query
 * for data fetching and caching. Shows all standard adventurer
 * attributes and consumable item counts.
 */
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
          <tr style={{ backgroundColor: "#16213e" }}>
            <th
              style={{
                padding: "0.75rem",
                border: "1px solid #3b4f6b",
                textAlign: "left",
              }}
            >
              Name
            </th>
            <th
              style={{
                padding: "0.75rem",
                border: "1px solid #3b4f6b",
                textAlign: "left",
              }}
            >
              Race
            </th>
            <th
              style={{
                padding: "0.75rem",
                border: "1px solid #3b4f6b",
                textAlign: "left",
              }}
            >
              Hero Path
            </th>
            <th
              style={{
                padding: "0.75rem",
                border: "1px solid #3b4f6b",
                textAlign: "center",
              }}
            >
              Gold
            </th>
            <th
              style={{
                padding: "0.75rem",
                border: "1px solid #3b4f6b",
                textAlign: "center",
              }}
            >
              Oil
            </th>
            <th
              style={{
                padding: "0.75rem",
                border: "1px solid #3b4f6b",
                textAlign: "center",
              }}
            >
              Food
            </th>
            <th
              style={{
                padding: "0.75rem",
                border: "1px solid #3b4f6b",
                textAlign: "center",
              }}
            >
              Picks
            </th>
            <th
              style={{
                padding: "0.75rem",
                border: "1px solid #3b4f6b",
                textAlign: "center",
              }}
            >
              Keys
            </th>
            <th
              style={{
                padding: "0.75rem",
                border: "1px solid #3b4f6b",
                textAlign: "center",
              }}
            >
              Levers
            </th>
            <th
              style={{
                padding: "0.75rem",
                border: "1px solid #3b4f6b",
                textAlign: "center",
              }}
            >
              Poison
            </th>
            <th
              style={{
                padding: "0.75rem",
                border: "1px solid #3b4f6b",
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
              <td style={{ padding: "0.75rem", border: "1px solid #3b4f6b" }}>
                {adventurer.first_name} {adventurer.last_name || ""}
              </td>
              <td style={{ padding: "0.75rem", border: "1px solid #3b4f6b" }}>
                {adventurer.race}
              </td>
              <td style={{ padding: "0.75rem", border: "1px solid #3b4f6b" }}>
                {adventurer.hero_path}
              </td>
              <td
                style={{
                  padding: "0.75rem",
                  border: "1px solid #3b4f6b",
                  textAlign: "center",
                }}
              >
                {adventurer.gold}
              </td>
              <td
                style={{
                  padding: "0.75rem",
                  border: "1px solid #3b4f6b",
                  textAlign: "center",
                }}
              >
                {adventurer.oil_count}
              </td>
              <td
                style={{
                  padding: "0.75rem",
                  border: "1px solid #3b4f6b",
                  textAlign: "center",
                }}
              >
                {adventurer.food_count}
              </td>
              <td
                style={{
                  padding: "0.75rem",
                  border: "1px solid #3b4f6b",
                  textAlign: "center",
                }}
              >
                {adventurer.picks_count}
              </td>
              <td
                style={{
                  padding: "0.75rem",
                  border: "1px solid #3b4f6b",
                  textAlign: "center",
                }}
              >
                {adventurer.keys_count}
              </td>
              <td
                style={{
                  padding: "0.75rem",
                  border: "1px solid #3b4f6b",
                  textAlign: "center",
                }}
              >
                {adventurer.levers_count}
              </td>
              <td
                style={{
                  padding: "0.75rem",
                  border: "1px solid #3b4f6b",
                  textAlign: "center",
                }}
              >
                {adventurer.poison_count}
              </td>
              <td
                style={{
                  padding: "0.75rem",
                  border: "1px solid #3b4f6b",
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
