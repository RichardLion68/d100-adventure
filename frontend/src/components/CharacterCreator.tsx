import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { client } from "@/api/client";
import { HeroPath, Skill, PrimaryCharacteristic } from "@/types";

interface CharacteristicScores {
  strength: number;
  dexterity: number;
  intelligence: number;
  primary_characteristic?: PrimaryCharacteristic;
  health_points: number;
  health_points_adjusted: number;
  mana_points: number;
  mana_points_adjusted: number;
  strength_experience_tracks: number;
  dexterity_experience_tracks: number;
  intelligence_experience_tracks: number;
  mighty_blow_enabled: boolean;
  perfect_aim_enabled: boolean;
  spell_caster_enabled: boolean;
}

interface AdventurerCreate {
  first_name: string;
  last_name?: string;
  descriptor?: string;
  race: string;
  hero_path: HeroPath;
  characteristics: CharacteristicScores;
  skills?: Skill[];
  background?: string;
  oil_count: number;
  food_count: number;
  picks_count: number;
  keys_count: number;
  levers_count: number;
  poison_count: number;
  disease_count: number;
}

interface PathModifiers {
  characteristics: { [key: string]: number };
  skills: Skill[];
  starting_gold: number;
  starting_health_bonus: number;
  starting_mana_bonus: number;
  starting_fate: number;
  starting_reputation: number;
  abilities: { [key: string]: boolean };
  description: string;
}

export default function CharacterCreator() {
  const [formData, setFormData] = useState<AdventurerCreate>({
    first_name: "",
    race: "Human",
    hero_path: HeroPath.warrior,
    characteristics: {
      strength: 10,
      dexterity: 10,
      intelligence: 10,
      health_points: 20,
      health_points_adjusted: 20,
      mana_points: 0,
      mana_points_adjusted: 0,
      strength_experience_tracks: 0,
      dexterity_experience_tracks: 0,
      intelligence_experience_tracks: 0,
      mighty_blow_enabled: false,
      perfect_aim_enabled: false,
      spell_caster_enabled: false,
    },
    oil_count: 0,
    food_count: 0,
    picks_count: 0,
    keys_count: 0,
    levers_count: 0,
    poison_count: 0,
    disease_count: 0,
  });

  const [selectedPath, setSelectedPath] = useState<HeroPath>(HeroPath.warrior);

  // Fetch hero path modifiers
  const { data: pathModifiers, isLoading: loadingModifiers } = useQuery({
    queryKey: ["hero-paths"],
    queryFn: () => client.get<{ [key: string]: PathModifiers }>("/hero-paths"),
  });

  // Create adventurer mutation
  const queryClient = useQueryClient();
  const { mutate: createAdventurer, isPending: creating } = useMutation({
    mutationFn: (data: AdventurerCreate) => client.post("/adventurers", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["adventurers"] });
      alert("Character created successfully!");
    },
    onError: (error) => {
      console.error("Failed to create character:", error);
      alert(
        "Failed to create character. Please check the console for details.",
      );
    },
  });

  const currentPathModifiers = pathModifiers?.[selectedPath];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createAdventurer(formData);
  };

  const updateCharacteristics = (
    field: keyof CharacteristicScores,
    value: number,
  ) => {
    setFormData((prev) => ({
      ...prev,
      characteristics: {
        ...prev.characteristics,
        [field]: value,
      },
    }));
  };

  if (loadingModifiers) {
    return <div>Loading path modifiers...</div>;
  }

  return (
    <div
      style={{
        maxWidth: "800px",
        margin: "0 auto",
        padding: "2rem",
        fontFamily: "sans-serif",
      }}
    >
      <h1>Character Creation</h1>

      <form
        onSubmit={handleSubmit}
        style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "2rem" }}
      >
        {/* Basic Information */}
        <div>
          <h2>Basic Information</h2>

          <div style={{ marginBottom: "1rem" }}>
            <label>
              First Name:
              <input
                type="text"
                value={formData.first_name}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    first_name: e.target.value,
                  }))
                }
                required
                style={{
                  width: "100%",
                  padding: "0.5rem",
                  marginTop: "0.5rem",
                }}
              />
            </label>
          </div>

          <div style={{ marginBottom: "1rem" }}>
            <label>
              Last Name:
              <input
                type="text"
                value={formData.last_name || ""}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    last_name: e.target.value,
                  }))
                }
                style={{
                  width: "100%",
                  padding: "0.5rem",
                  marginTop: "0.5rem",
                }}
              />
            </label>
          </div>

          <div style={{ marginBottom: "1rem" }}>
            <label>
              Race:
              <select
                value={formData.race}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, race: e.target.value }))
                }
                style={{
                  width: "100%",
                  padding: "0.5rem",
                  marginTop: "0.5rem",
                }}
              >
                <option value="Human">Human</option>
                <option value="Elf">Elf</option>
                <option value="Dwarf">Dwarf</option>
                <option value="Orc">Orc</option>
              </select>
            </label>
          </div>

          <div style={{ marginBottom: "1rem" }}>
            <label>
              Hero Path:
              <select
                value={formData.hero_path}
                onChange={(e) => {
                  const path = e.target.value as HeroPath;
                  setFormData((prev) => ({ ...prev, hero_path: path }));
                  setSelectedPath(path);
                }}
                style={{
                  width: "100%",
                  padding: "0.5rem",
                  marginTop: "0.5rem",
                }}
              >
                {Object.values(HeroPath).map((path) => (
                  <option key={path} value={path}>
                    {path}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {currentPathModifiers && (
            <div
              style={{
                border: "1px solid #ccc",
                padding: "1rem",
                borderRadius: "4px",
                backgroundColor: "#f9f9f9",
              }}
            >
              <h3>{selectedPath} Bonuses:</h3>
              <p>
                <strong>Description:</strong> {currentPathModifiers.description}
              </p>

              <h4>Characteristic Bonuses:</h4>
              {Object.entries(currentPathModifiers.characteristics).map(
                ([stat, bonus]) => (
                  <p key={stat}>
                    {stat}: +{bonus}
                  </p>
                ),
              )}

              <h4>Starting Resources:</h4>
              <p>Gold: {currentPathModifiers.starting_gold}</p>
              <p>Health Bonus: +{currentPathModifiers.starting_health_bonus}</p>
              <p>Mana Bonus: +{currentPathModifiers.starting_mana_bonus}</p>
              <p>Fate: {currentPathModifiers.starting_fate}</p>
              <p>Reputation: {currentPathModifiers.starting_reputation}</p>

              <h4>Starting Skills:</h4>
              <ul>
                {currentPathModifiers.skills.map((skill) => (
                  <li key={skill}>{skill}</li>
                ))}
              </ul>

              <h4>Abilities:</h4>
              {Object.entries(currentPathModifiers.abilities).map(
                ([ability, enabled]) => (
                  <p key={ability}>
                    {ability}: {enabled ? "Enabled" : "Disabled"}
                  </p>
                ),
              )}
            </div>
          )}
        </div>

        {/* Characteristics */}
        <div>
          <h2>Characteristics</h2>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: "1rem",
            }}
          >
            <div>
              <label>
                Strength:
                <input
                  type="number"
                  min="1"
                  max="80"
                  value={formData.characteristics.strength}
                  onChange={(e) =>
                    updateCharacteristics("strength", parseInt(e.target.value))
                  }
                  style={{
                    width: "100%",
                    padding: "0.5rem",
                    marginTop: "0.5rem",
                  }}
                />
              </label>
            </div>

            <div>
              <label>
                Dexterity:
                <input
                  type="number"
                  min="1"
                  max="80"
                  value={formData.characteristics.dexterity}
                  onChange={(e) =>
                    updateCharacteristics("dexterity", parseInt(e.target.value))
                  }
                  style={{
                    width: "100%",
                    padding: "0.5rem",
                    marginTop: "0.5rem",
                  }}
                />
              </label>
            </div>

            <div>
              <label>
                Intelligence:
                <input
                  type="number"
                  min="1"
                  max="80"
                  value={formData.characteristics.intelligence}
                  onChange={(e) =>
                    updateCharacteristics(
                      "intelligence",
                      parseInt(e.target.value),
                    )
                  }
                  style={{
                    width: "100%",
                    padding: "0.5rem",
                    marginTop: "0.5rem",
                  }}
                />
              </label>
            </div>

            <div>
              <label>
                Health Points:
                <input
                  type="number"
                  min="1"
                  max="100"
                  value={formData.characteristics.health_points}
                  onChange={(e) =>
                    updateCharacteristics(
                      "health_points",
                      parseInt(e.target.value),
                    )
                  }
                  style={{
                    width: "100%",
                    padding: "0.5rem",
                    marginTop: "0.5rem",
                  }}
                />
              </label>
            </div>

            <div>
              <label>
                Mana Points:
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={formData.characteristics.mana_points}
                  onChange={(e) =>
                    updateCharacteristics(
                      "mana_points",
                      parseInt(e.target.value),
                    )
                  }
                  style={{
                    width: "100%",
                    padding: "0.5rem",
                    marginTop: "0.5rem",
                  }}
                />
              </label>
            </div>
          </div>

          <div style={{ marginTop: "2rem" }}>
            <h3>Starting Equipment</h3>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: "1rem",
              }}
            >
              <div>
                <label>
                  Oil Count:
                  <input
                    type="number"
                    min="0"
                    max="20"
                    value={formData.oil_count}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        oil_count: parseInt(e.target.value),
                      }))
                    }
                    style={{
                      width: "100%",
                      padding: "0.5rem",
                      marginTop: "0.5rem",
                    }}
                  />
                </label>
              </div>

              <div>
                <label>
                  Food Count:
                  <input
                    type="number"
                    min="0"
                    max="10"
                    value={formData.food_count}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        food_count: parseInt(e.target.value),
                      }))
                    }
                    style={{
                      width: "100%",
                      padding: "0.5rem",
                      marginTop: "0.5rem",
                    }}
                  />
                </label>
              </div>

              <div>
                <label>
                  Picks Count:
                  <input
                    type="number"
                    min="0"
                    max="20"
                    value={formData.picks_count}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        picks_count: parseInt(e.target.value),
                      }))
                    }
                    style={{
                      width: "100%",
                      padding: "0.5rem",
                      marginTop: "0.5rem",
                    }}
                  />
                </label>
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={creating}
            style={{
              marginTop: "2rem",
              padding: "1rem 2rem",
              fontSize: "1.2rem",
              backgroundColor: creating ? "#ccc" : "#007bff",
              color: "white",
              border: "none",
              borderRadius: "4px",
              cursor: creating ? "not-allowed" : "pointer",
            }}
          >
            {creating ? "Creating..." : "Create Character"}
          </button>
        </div>
      </form>
    </div>
  );
}
