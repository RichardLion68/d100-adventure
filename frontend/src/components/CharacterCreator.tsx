import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { get, post } from "../api/client";
import type { HeroPath, Skill, PrimaryCharacteristic } from "../types";
import { SKILL_DESCRIPTIONS } from "./skillDescriptions";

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
  free_skills?: Skill[];
  oil_count: number;
  food_count: number;
  picks_count: number;
  keys_count: number;
  levers_count: number;
  poison_count: number;
  disease_count: number;
  use_intro_quest: boolean;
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

interface QuestDetail {
  quest_type: string;
  item_type?: string[];
  quantity?: number;
  success_gold: number;
  success_rep?: number;
  failure_gold?: string;
  failure_dex?: number;
  failure_str?: number;
  failure_int?: number;
  area_type?: string[];
  table?: string;
  min_roll?: number;
  failure_rep?: number;
  failure_skill?: number;
  treasure_table?: string[];
  encounter_marker?: string;
  item_rarity?: string;
  monster_roll_min?: number;
  monster_roll_max?: number;
  special_rules?: string[];
  objective_number?: number;
  objective_type?: string;
  roll_number?: number;
}

interface QuestResponse {
  id: number;
  quest_name: string;
  quest_description: string;
  d100_min: number;
  d100_max: number;
  encounter_modifier: number;
  quest_details: QuestDetail[];
}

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
    use_intro_quest: false,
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
  const [step, setStep] = useState(1);

  // Free skill selection state (2 skills with rank 0 that get +5 each)
  const [selectedFreeSkill1, setSelectedFreeSkill1] = useState<Skill | null>(
    null,
  );
  const [selectedFreeSkill2, setSelectedFreeSkill2] = useState<Skill | null>(
    null,
  );
  const [freeSkillsConfirmed, setFreeSkillsConfirmed] = useState(false);

  // All available skills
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

  // Introductory quest state
  const [useIntroQuest, setUseIntroQuest] = useState<boolean | null>(null);
  const [introQuest, setIntroQuest] = useState<QuestResponse | null>(null);
  const [questConfirmed, setQuestConfirmed] = useState(false);
  const [questLoading, setQuestLoading] = useState(false);
  const [questError, setQuestError] = useState<string | null>(null);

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
    onSuccess: async (createdAdventurer) => {
      queryClient.invalidateQueries({ queryKey: ["adventurers"] });

      // If user chose introductory quest and confirmed, add it to quest log
      if (useIntroQuest && questConfirmed && introQuest) {
        try {
          await post(`/adventurers/${createdAdventurer.id}/quest-log`, {
            d100_roll: 1,
          });
        } catch (err) {
          console.error("Failed to add introductory quest:", err);
          // Character was created successfully, so we still proceed
        }
      }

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

  // Path skills (assigned from hero path) - used to determine which skills start at rank 0
  const pathSkillsForPath = currentPathModifiers?.skills
    ? (Object.keys(currentPathModifiers.skills) as Skill[])
    : [];

  // Skills currently at rank 0 (not assigned by path) - available for free skill bonus
  const zeroRankSkills = allSkills.filter(
    (skill) => !pathSkillsForPath.includes(skill),
  );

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

  const handleFetchIntroQuest = async () => {
    setQuestLoading(true);
    setQuestError(null);
    try {
      const quest = await get<QuestResponse>("/quests/roll/1");
      setIntroQuest(quest);
    } catch (err) {
      console.error("Failed to fetch introductory quest:", err);
      setQuestError("Failed to load the introductory quest. Please try again.");
    } finally {
      setQuestLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // Build free_skills array from selections if confirmed
    const freeSkillsList: Skill[] = [];
    if (freeSkillsConfirmed && selectedFreeSkill1 && selectedFreeSkill2) {
      freeSkillsList.push(selectedFreeSkill1, selectedFreeSkill2);
    }
    // Sync the intro quest choice and free skills to formData before submitting
    const updatedFormData = {
      ...formData,
      use_intro_quest: useIntroQuest === true,
      free_skills: freeSkillsList,
    };
    createAdventurer(updatedFormData);
  };

  if (loadingModifiers) {
    return (
      <div style={{ padding: "2rem", textAlign: "center" }}>
        Loading character creation system...
      </div>
    );
  }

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
          borderBottom: "2px solid #64748b",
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
        {[1, 2, 3, 4].map((s) => (
          <div
            key={s}
            style={{
              padding: "0.5rem 1rem",
              borderRadius: "20px",
              backgroundColor: step >= s ? "#007bff" : "#334155",
              color: step >= s ? "white" : "#e2e8f0",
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
              background: "#16213e",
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
                    border: "1px solid #3b4f6b",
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
                    border: "1px solid #3b4f6b",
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
                  border: "1px solid #3b4f6b",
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
                    border: "1px solid #3b4f6b",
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
                    border: "1px solid #3b4f6b",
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
                  background: "#0f3460",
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
                  : "#475569",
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
              background: "#16213e",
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
                              : "#3b4f6b",
                        borderRadius: "8px",
                        background:
                          isPrimary || isSecondary || isTertiary
                            ? "#0f3460"
                            : "#1e293b",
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
                          color: "#a8b3c7",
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
                        : "#475569",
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

        {/* Step 3: Review / Additional Setup */}
        {step === 3 && (
          <div
            style={{
              background: "#16213e",
              padding: "2rem",
              borderRadius: "8px",
              marginBottom: "2rem",
            }}
          >
            <h2>Step 3: Review Character</h2>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: "1rem",
                marginTop: "1rem",
                background: "#0f3460",
                padding: "1.5rem",
                borderRadius: "8px",
                border: "1px solid #3b4f6b",
              }}
            >
              <div>
                <strong>Name:</strong>{" "}
                {formData.first_name +
                  (formData.last_name ? ` ${formData.last_name}` : "")}
              </div>
              <div>
                <strong>Race:</strong> {formData.race}
              </div>
              <div>
                <strong>Hero Path:</strong> {formData.hero_path}
              </div>
              {formData.descriptor && (
                <div>
                  <strong>Background:</strong> {formData.descriptor}
                </div>
              )}
              <div>
                <strong>Primary:</strong>{" "}
                {primaryCharacteristic
                  ? `${primaryCharacteristic.charAt(0).toUpperCase() + primaryCharacteristic.slice(1)} (50)`
                  : "—"}
              </div>
              <div>
                <strong>Secondary:</strong>{" "}
                {secondaryCharacteristic
                  ? `${secondaryCharacteristic.charAt(0).toUpperCase() + secondaryCharacteristic.slice(1)} (40)`
                  : "—"}
              </div>
              <div>
                <strong>Tertiary:</strong>{" "}
                {tertiaryCharacteristic
                  ? `${tertiaryCharacteristic.charAt(0).toUpperCase() + tertiaryCharacteristic.slice(1)} (30)`
                  : "—"}
              </div>
            </div>

            {/* Free Skill Bonus Section */}
            {currentPathModifiers && (
              <div
                style={{
                  marginTop: "2rem",
                  padding: "1.5rem",
                  background: "#0f3460",
                  borderRadius: "8px",
                  border: "2px solid #17a2b8",
                }}
              >
                <h3 style={{ margin: "0 0 0.75rem 0", color: "#17a2b8" }}>
                  ⚡ Free Skill Bonus
                </h3>
                <p
                  style={{
                    fontSize: "0.95rem",
                    color: "#cbd5e1",
                    marginBottom: "1rem",
                  }}
                >
                  Select <strong>2 skills</strong> that currently have no ranks
                  assigned. Each selected skill will receive a{" "}
                  <strong>+5</strong> bonus.
                </p>
                <p
                  style={{
                    fontSize: "0.85rem",
                    color: "#94a3b8",
                    marginBottom: "1rem",
                  }}
                >
                  Path skills for {selectedPath}:{" "}
                  {currentPathModifiers.skills
                    ? (
                        Object.keys(currentPathModifiers.skills) as Skill[]
                      ).join(", ")
                    : "None"}
                </p>

                {!freeSkillsConfirmed ? (
                  <>
                    <div
                      style={{
                        display: "flex",
                        gap: "1rem",
                        flexWrap: "wrap",
                        marginBottom: "0.75rem",
                      }}
                    >
                      <div style={{ flex: 1, minWidth: "200px" }}>
                        <label
                          style={{
                            fontWeight: "bold",
                            display: "block",
                            marginBottom: "0.5rem",
                          }}
                        >
                          Skill 1
                        </label>
                        <select
                          value={selectedFreeSkill1 || ""}
                          onChange={(e) =>
                            setSelectedFreeSkill1(
                              (e.target.value || null) as Skill | null,
                            )
                          }
                          style={{
                            width: "100%",
                            padding: "0.75rem",
                            border: "1px solid #3b4f6b",
                            borderRadius: "4px",
                          }}
                        >
                          <option value="">-- Select Skill --</option>
                          {zeroRankSkills.map((skill) => (
                            <option
                              key={skill}
                              value={skill}
                              disabled={skill === selectedFreeSkill2}
                              title={SKILL_DESCRIPTIONS[skill]}
                            >
                              {skill}{" "}
                              {skill === selectedFreeSkill2
                                ? "(already selected)"
                                : ""}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div style={{ flex: 1, minWidth: "200px" }}>
                        <label
                          style={{
                            fontWeight: "bold",
                            display: "block",
                            marginBottom: "0.5rem",
                          }}
                        >
                          Skill 2
                        </label>
                        <select
                          value={selectedFreeSkill2 || ""}
                          onChange={(e) =>
                            setSelectedFreeSkill2(
                              (e.target.value || null) as Skill | null,
                            )
                          }
                          style={{
                            width: "100%",
                            padding: "0.75rem",
                            border: "1px solid #3b4f6b",
                            borderRadius: "4px",
                          }}
                        >
                          <option value="">-- Select Skill --</option>
                          {zeroRankSkills.map((skill) => (
                            <option
                              key={skill}
                              value={skill}
                              disabled={skill === selectedFreeSkill1}
                              title={SKILL_DESCRIPTIONS[skill]}
                            >
                              {skill}{" "}
                              {skill === selectedFreeSkill1
                                ? "(already selected)"
                                : ""}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <div
                      style={{
                        margin: "0 0 1rem",
                        padding: "0.75rem 1rem",
                        background: "rgba(15, 23, 42, 0.5)",
                        border: "1px solid #3b4f6b",
                        borderRadius: "6px",
                        fontSize: "0.85rem",
                        lineHeight: 1.5,
                      }}
                    >
                      <div
                        style={{
                          fontWeight: "bold",
                          marginBottom: "0.4rem",
                          color: "#94a3b8",
                        }}
                      >
                        What each skill does
                      </div>
                      {zeroRankSkills.map((skill) => {
                        const picked =
                          skill === selectedFreeSkill1 ||
                          skill === selectedFreeSkill2;
                        return (
                          <div
                            key={skill}
                            style={{
                              padding: "2px 6px",
                              borderRadius: "4px",
                              background: picked
                                ? "rgba(23, 162, 184, 0.25)"
                                : "transparent",
                            }}
                          >
                            <strong>{skill}</strong> —{" "}
                            {SKILL_DESCRIPTIONS[skill]}
                          </div>
                        );
                      })}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (
                          selectedFreeSkill1 &&
                          selectedFreeSkill2 &&
                          selectedFreeSkill1 !== selectedFreeSkill2
                        ) {
                          setFreeSkillsConfirmed(true);
                        } else {
                          alert("Please select two different skills.");
                        }
                      }}
                      disabled={
                        !selectedFreeSkill1 ||
                        !selectedFreeSkill2 ||
                        selectedFreeSkill1 === selectedFreeSkill2
                      }
                      style={{
                        padding: "0.5rem 1.5rem",
                        backgroundColor:
                          selectedFreeSkill1 &&
                          selectedFreeSkill2 &&
                          selectedFreeSkill1 !== selectedFreeSkill2
                            ? "#17a2b8"
                            : "#475569",
                        color: "white",
                        border: "none",
                        borderRadius: "4px",
                        cursor:
                          selectedFreeSkill1 &&
                          selectedFreeSkill2 &&
                          selectedFreeSkill1 !== selectedFreeSkill2
                            ? "pointer"
                            : "not-allowed",
                      }}
                    >
                      Confirm Skill Selection
                    </button>
                  </>
                ) : (
                  <div
                    style={{
                      padding: "1rem",
                      background: "rgba(23, 162, 184, 0.2)",
                      borderRadius: "6px",
                      color: "#9be7f3",
                      fontWeight: "bold",
                    }}
                  >
                    ✅ Skills confirmed: <strong>{selectedFreeSkill1}</strong>{" "}
                    and <strong>{selectedFreeSkill2}</strong> will each receive
                    +5 bonus.
                    <button
                      type="button"
                      onClick={() => {
                        setFreeSkillsConfirmed(false);
                        setSelectedFreeSkill1(null);
                        setSelectedFreeSkill2(null);
                      }}
                      style={{
                        marginLeft: "1rem",
                        padding: "0.25rem 0.75rem",
                        backgroundColor: "#dc3545",
                        color: "white",
                        border: "none",
                        borderRadius: "4px",
                        cursor: "pointer",
                        fontSize: "0.85rem",
                      }}
                    >
                      Reset
                    </button>
                  </div>
                )}
              </div>
            )}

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
                onClick={() => setStep(2)}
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
                onClick={() => setStep(4)}
                // The free skill bonus is only applied once the selection is confirmed.
                disabled={Boolean(currentPathModifiers) && !freeSkillsConfirmed}
                title={
                  currentPathModifiers && !freeSkillsConfirmed
                    ? "Select two skills and click Confirm Skill Selection first"
                    : undefined
                }
                style={{
                  padding: "0.75rem 1.5rem",
                  backgroundColor:
                    currentPathModifiers && !freeSkillsConfirmed
                      ? "#475569"
                      : "#007bff",
                  color: "white",
                  border: "none",
                  borderRadius: "4px",
                  cursor:
                    currentPathModifiers && !freeSkillsConfirmed
                      ? "not-allowed"
                      : "pointer",
                }}
              >
                Continue to Final Step →
              </button>
            </div>
          </div>
        )}

        {/* Step 4: Final Step - Introductory Quest */}
        {step === 4 && (
          <div
            style={{
              background: "#16213e",
              padding: "2rem",
              borderRadius: "8px",
              marginBottom: "2rem",
            }}
          >
            <h2>Step 4: Introductory Training Quest</h2>
            <p>
              Would you like to begin with the Introductory Quests for training?
            </p>

            {useIntroQuest === null && (
              <div
                style={{
                  display: "flex",
                  gap: "1rem",
                  justifyContent: "center",
                  marginTop: "1.5rem",
                }}
              >
                <button
                  type="button"
                  onClick={() => {
                    setUseIntroQuest(true);
                    handleFetchIntroQuest();
                  }}
                  style={{
                    padding: "0.75rem 2rem",
                    backgroundColor: "#28a745",
                    color: "white",
                    border: "none",
                    borderRadius: "4px",
                    cursor: "pointer",
                    fontWeight: "bold",
                    fontSize: "1rem",
                  }}
                >
                  Yes, give me an Introductory Quest
                </button>
                <button
                  type="button"
                  onClick={() => setUseIntroQuest(false)}
                  style={{
                    padding: "0.75rem 2rem",
                    backgroundColor: "#6c757d",
                    color: "white",
                    border: "none",
                    borderRadius: "4px",
                    cursor: "pointer",
                    fontWeight: "bold",
                    fontSize: "1rem",
                  }}
                >
                  No, I'll roll for my quest later
                </button>
              </div>
            )}

            {/* Loading state */}
            {questLoading && (
              <div
                style={{
                  textAlign: "center",
                  padding: "2rem",
                  color: "#a8b3c7",
                }}
              >
                Loading introductory quest...
              </div>
            )}

            {/* Error state */}
            {questError && (
              <div
                style={{
                  textAlign: "center",
                  padding: "2rem",
                  color: "#dc3545",
                }}
              >
                <p>{questError}</p>
                <button
                  type="button"
                  onClick={handleFetchIntroQuest}
                  style={{
                    padding: "0.5rem 1.5rem",
                    backgroundColor: "#dc3545",
                    color: "white",
                    border: "none",
                    borderRadius: "4px",
                    cursor: "pointer",
                    marginTop: "0.5rem",
                  }}
                >
                  Retry
                </button>
              </div>
            )}

            {/* Quest info display */}
            {introQuest && !questLoading && !questError && (
              <div
                style={{
                  marginTop: "1.5rem",
                  padding: "1.5rem",
                  background: "#0f3460",
                  borderRadius: "8px",
                  border: "2px solid #28a745",
                }}
              >
                <h3 style={{ margin: "0 0 0.5rem 0", color: "#28a745" }}>
                  🎯 {introQuest.quest_name}
                </h3>
                <p style={{ color: "#cbd5e1", lineHeight: "1.5" }}>
                  {introQuest.quest_description}
                </p>

                {introQuest.encounter_modifier !== 0 && (
                  <p style={{ fontSize: "0.9rem", color: "#a8b3c7" }}>
                    <strong>Encounter Modifier:</strong>{" "}
                    {introQuest.encounter_modifier > 0 ? "+" : ""}
                    {introQuest.encounter_modifier}
                  </p>
                )}

                {introQuest.quest_details.length > 0 && (
                  <div
                    style={{
                      marginTop: "1rem",
                      padding: "1rem",
                      background: "#16213e",
                      borderRadius: "6px",
                    }}
                  >
                    <h4 style={{ margin: "0 0 0.5rem 0", fontSize: "0.95rem" }}>
                      Quest Details
                    </h4>
                    {introQuest.quest_details.map((detail, idx) => (
                      <div
                        key={idx}
                        style={{ fontSize: "0.9rem", color: "#cbd5e1" }}
                      >
                        <strong>Type:</strong> {detail.quest_type}
                        {detail.quantity && (
                          <span>
                            {" "}
                            | <strong>Quantity:</strong> {detail.quantity}
                          </span>
                        )}
                        {detail.item_type && detail.item_type.length > 0 && (
                          <span>
                            {" "}
                            | <strong>Items:</strong>{" "}
                            {detail.item_type.join(", ")}
                          </span>
                        )}
                        <div style={{ marginTop: "0.25rem" }}>
                          <strong>Success Reward:</strong> 🪙{" "}
                          {detail.success_gold} gp
                          {detail.success_rep
                            ? `, ⭐ +${detail.success_rep} rep`
                            : ""}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div
                  style={{
                    marginTop: "1.5rem",
                    textAlign: "center",
                  }}
                >
                  {!questConfirmed ? (
                    <div>
                      <p
                        style={{ fontWeight: "bold", marginBottom: "0.75rem" }}
                      >
                        Do you accept this quest?
                      </p>
                      <div
                        style={{
                          display: "flex",
                          gap: "1rem",
                          justifyContent: "center",
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setQuestConfirmed(true);
                            // Reset useIntroQuest to keep the flow clean
                          }}
                          style={{
                            padding: "0.75rem 2rem",
                            backgroundColor: "#28a745",
                            color: "white",
                            border: "none",
                            borderRadius: "4px",
                            cursor: "pointer",
                            fontWeight: "bold",
                          }}
                        >
                          ✓ Accept Quest
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setUseIntroQuest(false);
                            setIntroQuest(null);
                            setQuestConfirmed(false);
                          }}
                          style={{
                            padding: "0.75rem 2rem",
                            backgroundColor: "#dc3545",
                            color: "white",
                            border: "none",
                            borderRadius: "4px",
                            cursor: "pointer",
                            fontWeight: "bold",
                          }}
                        >
                          ✕ Decline
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div
                      style={{
                        padding: "1rem",
                        background: "rgba(40, 167, 69, 0.2)",
                        borderRadius: "6px",
                        color: "#9ae6b4",
                        fontWeight: "bold",
                      }}
                    >
                      ✅ Quest accepted! It will be added to your Quest Log.
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* No intro quest message */}
            {useIntroQuest === false && !introQuest && (
              <div
                style={{
                  marginTop: "1.5rem",
                  padding: "1.5rem",
                  background: "#0f3460",
                  borderRadius: "8px",
                  border: "1px solid #ffc107",
                  textAlign: "center",
                }}
              >
                <p style={{ fontSize: "1.1rem", color: "#ffd866" }}>
                  You will need to roll your quest from the{" "}
                  <strong>Game Play</strong> screen when you are ready to begin
                  adventuring.
                </p>
              </div>
            )}

            {/* Navigation / Submit buttons */}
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
                onClick={() => setStep(3)}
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

              {/* Show submit button only if the intro quest flow is resolved:
                  - User said no to intro quest, OR
                  - User said yes and has confirmed the quest
              */}
              {(useIntroQuest === false ||
                (useIntroQuest === true && questConfirmed)) && (
                <button
                  type="submit"
                  disabled={creating}
                  style={{
                    padding: "0.75rem 2rem",
                    backgroundColor: creating ? "#475569" : "#28a745",
                    color: "white",
                    border: "none",
                    borderRadius: "4px",
                    cursor: creating ? "not-allowed" : "pointer",
                    fontWeight: "bold",
                    fontSize: "1rem",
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
