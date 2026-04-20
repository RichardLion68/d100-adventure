import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { get, post } from "../api/client";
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
  starting_life_points: number;
  abilities: { [key: string]: boolean };
  description: string;
  equipment: string[];
}

import type { Adventurer } from "./CharacterDisplay";

interface CharacterCreatorProps {
  onCharacterCreated?: (adventurer: Adventurer) => void;
}

export default function CharacterCreator({
  onCharacterCreated,
}: CharacterCreatorProps) {
  const [formData, setFormData] = useState<AdventurerCreate>({
    first_name: "",
    last_name: "",
    descriptor: "",
    race: "Human",
    hero_path: "Warrior" as HeroPath,
    characteristics: {
      strength: 0,
      dexterity: 0,
      intelligence: 0,
      health_points: 20,
      health_points_adjusted: 20,
      strength_experience_tracks: 0,
      dexterity_experience_tracks: 0,
      intelligence_experience_tracks: 0,
      mighty_blow_enabled: false,
      perfect_aim_enabled: false,
      spell_caster_enabled: false,
    },
    skills: [],
    oil_count: 20,
    food_count: 10,
    picks_count: 15,
    keys_count: 0,
    levers_count: 0,
    poison_count: 0,
    disease_count: 0,
  });

  const [selectedPath, setSelectedPath] = useState<HeroPath>(
    "Warrior" as HeroPath,
  );
  const [primaryCharacteristic, setPrimaryCharacteristic] = useState<
    "strength" | "dexterity" | "intelligence" | null
  >(null);
  const [secondaryCharacteristic, setSecondaryCharacteristic] = useState<
    "strength" | "dexterity" | "intelligence" | null
  >(null);
  const [tertiaryCharacteristic, setTertiaryCharacteristic] = useState<
    "strength" | "dexterity" | "intelligence" | null
  >(null);
  const [selectedSkillBonuses, setSelectedSkillBonuses] = useState<string[]>(
    [],
  );
  const [step, setStep] = useState(1);

  // Fetch hero path modifiers
  const { data: pathModifiers, isLoading: loadingModifiers } = useQuery({
    queryKey: ["hero-paths"],
    queryFn: () => get<{ [key: string]: PathModifiers }>("/hero-paths"),
  });

  // Create adventurer mutation
  const queryClient = useQueryClient();
  const { mutate: createAdventurer, isPending: creating } = useMutation({
    mutationFn: (data: AdventurerCreate) =>
      post<Adventurer>("/adventurers", data),
    onSuccess: (createdAdventurer) => {
      queryClient.invalidateQueries({ queryKey: ["adventurers"] });
      alert("Character created successfully!");
      if (onCharacterCreated) {
        onCharacterCreated(createdAdventurer);
      }
    },
    onError: (error) => {
      console.error("Failed to create character:", error);
      alert(
        "Failed to create character. Please check the console for details.",
      );
    },
  });

  const currentPathModifiers = pathModifiers?.[selectedPath];

  const handleCharacteristicSelect = (
    stat: "strength" | "dexterity" | "intelligence",
  ) => {
    if (!primaryCharacteristic) {
      setPrimaryCharacteristic(stat);
      setFormData((prev) => ({
        ...prev,
        characteristics: {
          ...prev.characteristics,
          [stat]: 50,
          mighty_blow_enabled: stat === "strength",
          perfect_aim_enabled: stat === "dexterity",
          spell_caster_enabled: stat === "intelligence",
        },
      }));
    } else if (!secondaryCharacteristic && stat !== primaryCharacteristic) {
      setSecondaryCharacteristic(stat);
      setFormData((prev) => ({
        ...prev,
        characteristics: {
          ...prev.characteristics,
          [stat]: 40,
        },
      }));
    } else if (
      !tertiaryCharacteristic &&
      stat !== primaryCharacteristic &&
      stat !== secondaryCharacteristic
    ) {
      setTertiaryCharacteristic(stat);
      setFormData((prev) => ({
        ...prev,
        characteristics: {
          ...prev.characteristics,
          [stat]: 30,
        },
      }));
    }
  };

  const resetCharacteristics = () => {
    setPrimaryCharacteristic(null);
    setSecondaryCharacteristic(null);
    setTertiaryCharacteristic(null);
    setFormData((prev) => ({
      ...prev,
      characteristics: {
        ...prev.characteristics,
        strength: 0,
        dexterity: 0,
        intelligence: 0,
        mighty_blow_enabled: false,
        perfect_aim_enabled: false,
        spell_caster_enabled: false,
      },
    }));
  };

  const handleSkillBonusToggle = (skill: string) => {
    if (selectedSkillBonuses.includes(skill)) {
      setSelectedSkillBonuses((prev) => prev.filter((s) => s !== skill));
    } else if (selectedSkillBonuses.length < 2) {
      setSelectedSkillBonuses((prev) => [...prev, skill]);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createAdventurer(formData);
  };

  const getSpecialAbility = () => {
    if (formData.characteristics.mighty_blow_enabled) return "Mighty Blow";
    if (formData.characteristics.perfect_aim_enabled) return "Perfect Aim";
    if (formData.characteristics.spell_caster_enabled) return "Spell Caster";
    return "None";
  };

  const getHealthPoints = () => {
    let base = 20;
    if (currentPathModifiers)
      base += currentPathModifiers.starting_health_bonus;
    return base;
  };

  if (loadingModifiers) {
    return (
      <div style={{ padding: "2rem", textAlign: "center" }}>
        Loading character creation system...
      </div>
    );
  }

  const allSkills: Skill[] = [
    "Agility",
    "Aware",
    "Bravery",
    "Dodge",
    "Escape",
    "Locks",
    "Lucky",
    "Magic",
    "Strong",
    "Traps",
  ];
  const heroPathValues: HeroPath[] = [
    "Warrior",
    "Sorcerer",
    "Rogue",
    "Knight",
    "Paladin",
    "Assassin",
    "Scoundrel",
    "Warlock",
    "Druid",
    "Barbarian",
    "Hunter",
    "Arcane Wizard",
  ];

  return (
    <div
      style={{
        maxWidth: "1000px",
        margin: "0 auto",
        padding: "2rem",
        fontFamily: "system-ui, sans-serif",
        lineHeight: "1.6",
      }}
    >
      <h1
        style={{
          textAlign: "center",
          borderBottom: "2px solid #333",
          paddingBottom: "1rem",
        }}
      >
        Character Creation
      </h1>

      {/* Step Indicator */}
      <div
        style={{
          display: "flex",
          justifyContent: "center",
          gap: "1rem",
          marginBottom: "2rem",
          flexWrap: "wrap",
        }}
      >
        {[1, 2, 3, 4, 5].map((s) => (
          <div
            key={s}
            style={{
              padding: "0.5rem 1rem",
              borderRadius: "20px",
              backgroundColor: step >= s ? "#007bff" : "#e9ecef",
              color: step >= s ? "white" : "#333",
              fontWeight: "bold",
              minWidth: "80px",
              textAlign: "center",
            }}
          >
            Step {s}
          </div>
        ))}
      </div>

      <form onSubmit={handleSubmit}>
        {/* Step 1: Basic Information */}
        {step === 1 && (
          <div
            style={{
              background: "#f8f9fa",
              padding: "2rem",
              borderRadius: "8px",
              marginBottom: "2rem",
            }}
          >
            <h2>Step 1: Basic Information</h2>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: "1.5rem",
              }}
            >
              <div>
                <label
                  style={{
                    display: "block",
                    marginBottom: "0.5rem",
                    fontWeight: "bold",
                  }}
                >
                  First Name <span style={{ color: "red" }}>*</span>
                </label>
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
                    padding: "0.75rem",
                    border: "1px solid #ddd",
                    borderRadius: "4px",
                  }}
                />
              </div>

              <div>
                <label
                  style={{
                    display: "block",
                    marginBottom: "0.5rem",
                    fontWeight: "bold",
                  }}
                >
                  Last Name
                </label>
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
                    padding: "0.75rem",
                    border: "1px solid #ddd",
                    borderRadius: "4px",
                  }}
                />
              </div>
            </div>

            <div style={{ marginTop: "1.5rem" }}>
              <label
                style={{
                  display: "block",
                  marginBottom: "0.5rem",
                  fontWeight: "bold",
                }}
              >
                Descriptor / Background
              </label>
              <textarea
                value={formData.descriptor || ""}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    descriptor: e.target.value,
                  }))
                }
                rows={3}
                style={{
                  width: "100%",
                  padding: "0.75rem",
                  border: "1px solid #ddd",
                  borderRadius: "4px",
                }}
                placeholder="Describe your character..."
              />
            </div>

            <div
              style={{
                marginTop: "1.5rem",
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: "1.5rem",
              }}
            >
              <div>
                <label
                  style={{
                    display: "block",
                    marginBottom: "0.5rem",
                    fontWeight: "bold",
                  }}
                >
                  Race
                </label>
                <select
                  value={formData.race}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, race: e.target.value }))
                  }
                  style={{
                    width: "100%",
                    padding: "0.75rem",
                    border: "1px solid #ddd",
                    borderRadius: "4px",
                  }}
                >
                  <option value="Human">Human</option>
                  <option value="Elf">Elf</option>
                  <option value="Dwarf">Dwarf</option>
                  <option value="Orc">Orc</option>
                </select>
              </div>

              <div>
                <label
                  style={{
                    display: "block",
                    marginBottom: "0.5rem",
                    fontWeight: "bold",
                  }}
                >
                  Hero Path
                </label>
                <select
                  value={formData.hero_path}
                  onChange={(e) => {
                    const path = e.target.value as HeroPath;
                    setFormData((prev) => ({ ...prev, hero_path: path }));
                    setSelectedPath(path);
                  }}
                  style={{
                    width: "100%",
                    padding: "0.75rem",
                    border: "1px solid #ddd",
                    borderRadius: "4px",
                  }}
                >
                  {heroPathValues.map((path) => (
                    <option key={path} value={path}>
                      {path}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {currentPathModifiers && (
              <div
                style={{
                  marginTop: "1.5rem",
                  padding: "1rem",
                  border: "1px solid #007bff",
                  borderRadius: "4px",
                  background: "white",
                }}
              >
                <h3>{selectedPath} Information</h3>
                <p>{currentPathModifiers.description}</p>
              </div>
            )}

            <button
              type="button"
              onClick={() => setStep(2)}
              disabled={!formData.first_name.trim()}
              style={{
                marginTop: "2rem",
                padding: "0.75rem 2rem",
                backgroundColor: formData.first_name.trim()
                  ? "#007bff"
                  : "#ccc",
                color: "white",
                border: "none",
                borderRadius: "4px",
                cursor: formData.first_name.trim() ? "pointer" : "not-allowed",
                fontSize: "1rem",
              }}
            >
              Continue to Characteristics →
            </button>
          </div>
        )}

        {/* Step 2: Characteristics */}
        {step === 2 && (
          <div
            style={{
              background: "#f8f9fa",
              padding: "2rem",
              borderRadius: "8px",
              marginBottom: "2rem",
            }}
          >
            <h2>Step 2: Assign Characteristics</h2>
            <p>
              You have exactly 120 points to distribute. Assign{" "}
              <strong>50</strong> points to your primary characteristic,{" "}
              <strong>40</strong> to your secondary, and <strong>30</strong> to
              your tertiary.
            </p>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(3, 1fr)",
                gap: "1.5rem",
                marginTop: "1.5rem",
              }}
            >
              {(["strength", "dexterity", "intelligence"] as const).map(
                (stat) => {
                  const isPrimary = primaryCharacteristic === stat;
                  const isSecondary = secondaryCharacteristic === stat;
                  const isTertiary = tertiaryCharacteristic === stat;
                  const isDisabled =
                    primaryCharacteristic &&
                    secondaryCharacteristic &&
                    tertiaryCharacteristic &&
                    !isPrimary &&
                    !isSecondary &&
                    !isTertiary;

                  return (
                    <div
                      key={stat}
                      onClick={() =>
                        !isDisabled && handleCharacteristicSelect(stat)
                      }
                      style={{
                        padding: "1.5rem",
                        border: "2px solid",
                        borderColor: isPrimary
                          ? "#28a745"
                          : isSecondary
                            ? "#ffc107"
                            : isTertiary
                              ? "#fd7e14"
                              : "#ddd",
                        borderRadius: "8px",
                        background:
                          isPrimary || isSecondary || isTertiary
                            ? "white"
                            : "#f0f0f0",
                        cursor: isDisabled ? "not-allowed" : "pointer",
                        opacity: isDisabled ? 0.5 : 1,
                        textAlign: "center",
                      }}
                    >
                      <h3
                        style={{
                          margin: "0 0 0.5rem 0",
                          textTransform: "capitalize",
                        }}
                      >
                        {stat}
                      </h3>
                      <div style={{ fontSize: "2rem", fontWeight: "bold" }}>
                        {formData.characteristics[stat]}
                      </div>
                      <div
                        style={{
                          fontSize: "0.875rem",
                          color: "#666",
                          marginTop: "0.5rem",
                        }}
                      >
                        {isPrimary && "✓ Primary (50 points)"}
                        {isSecondary && "✓ Secondary (40 points)"}
                        {isTertiary && "✓ Tertiary (30 points)"}
                        {!isPrimary &&
                          !isSecondary &&
                          !isTertiary &&
                          "Click to assign"}
                      </div>
                    </div>
                  );
                },
              )}
            </div>

            <div
              style={{
                marginTop: "2rem",
                display: "flex",
                gap: "1rem",
                justifyContent: "space-between",
              }}
            >
              <button
                type="button"
                onClick={resetCharacteristics}
                style={{
                  padding: "0.75rem 1.5rem",
                  backgroundColor: "#dc3545",
                  color: "white",
                  border: "none",
                  borderRadius: "4px",
                  cursor: "pointer",
                }}
              >
                Reset Characteristics
              </button>

              <div style={{ display: "flex", gap: "1rem" }}>
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  style={{
                    padding: "0.75rem 1.5rem",
                    backgroundColor: "#6c757d",
                    color: "white",
                    border: "none",
                    borderRadius: "4px",
                    cursor: "pointer",
                  }}
                >
                  ← Back
                </button>
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  disabled={
                    !primaryCharacteristic ||
                    !secondaryCharacteristic ||
                    !tertiaryCharacteristic
                  }
                  style={{
                    padding: "0.75rem 1.5rem",
                    backgroundColor:
                      primaryCharacteristic &&
                      secondaryCharacteristic &&
                      tertiaryCharacteristic
                        ? "#007bff"
                        : "#ccc",
                    color: "white",
                    border: "none",
                    borderRadius: "4px",
                    cursor:
                      primaryCharacteristic &&
                      secondaryCharacteristic &&
                      tertiaryCharacteristic
                        ? "pointer"
                        : "not-allowed",
                  }}
                >
                  Continue →
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Placeholder for remaining steps */}
        {step > 2 && (
          <div
            style={{
              background: "#f8f9fa",
              padding: "2rem",
              borderRadius: "8px",
              marginBottom: "2rem",
              textAlign: "center",
            }}
          >
            <h2>Step {step}</h2>
            <p>Additional character creation steps will be implemented here.</p>

            <div
              style={{
                marginTop: "2rem",
                display: "flex",
                gap: "1rem",
                justifyContent: "center",
              }}
            >
              <button
                type="button"
                onClick={() => setStep(step - 1)}
                style={{
                  padding: "0.75rem 1.5rem",
                  backgroundColor: "#6c757d",
                  color: "white",
                  border: "none",
                  borderRadius: "4px",
                  cursor: "pointer",
                }}
              >
                ← Back
              </button>

              {step < 5 ? (
                <button
                  type="button"
                  onClick={() => setStep(step + 1)}
                  style={{
                    padding: "0.75rem 1.5rem",
                    backgroundColor: "#007bff",
                    color: "white",
                    border: "none",
                    borderRadius: "4px",
                    cursor: "pointer",
                  }}
                >
                  Continue →
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={creating}
                  style={{
                    padding: "0.75rem 2rem",
                    backgroundColor: creating ? "#ccc" : "#28a745",
                    color: "white",
                    border: "none",
                    borderRadius: "4px",
                    cursor: creating ? "not-allowed" : "pointer",
                    fontWeight: "bold",
                  }}
                >
                  {creating ? "Creating Character..." : "✓ Create Character"}
                </button>
              )}
            </div>
          </div>
        )}
      </form>
    </div>
  );
}
