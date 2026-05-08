/**
 * CombatPanel — Full step-by-step combat state machine.
 *
 * Each phase prompts the user to roll the correct die via DiceRollerPanel
 * (in the parent), then confirm with "Use Roll". Decision phases show buttons.
 *
 * Round structure:
 *  1. Monster reaction d10
 *  2. Escape sub-flow if triggered (monster or adventurer)
 *  3. Adventurer action: attack (d100 → d6 → d10) or use belt item
 *  4. Monster attack (unless blocked): d100 → d6 → d10
 *  5. Damage deflection decision
 *  6. Round end / next round
 */
import React, { useState, useCallback, useEffect, useRef } from "react";
import { patch, post, put } from "../../api/client";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type CombatPhase =
  | "reaction_pending"
  | "monster_escape_decision"
  | "monster_escape_kill_roll"
  | "monster_escape_block_roll"
  | "adventurer_escape_decision"
  | "adventurer_escape_roll"
  | "adventurer_action_choice"
  | "adventurer_attack_roll"
  | "adventurer_damage_roll"
  | "adventurer_mighty_blow_roll"
  | "adventurer_hit_location_roll"
  | "monster_attack_roll"
  | "monster_damage_roll"
  | "monster_hit_location_roll"
  | "damage_deflection"
  | "combat_over";

interface CombatLogEntry {
  id: string;
  round: number;
  message: string;
  type:
    | "system"
    | "reaction"
    | "escape"
    | "player_attack"
    | "monster_attack"
    | "damage"
    | "outcome";
}

interface DeflectOption {
  slot: string;
  fieldKey: string;
  name: string;
  currentTracks: number;
  maxTracks: number;
}

interface CombatState {
  phase: CombatPhase;
  round: number;
  monsterHpList: number[];
  monsterMaxHpList: number[];
  adventurerHp: number;
  monsterAttackBonus: number;
  monsterBlockedThisRound: boolean;
  damagedLastRound: boolean;
  pendingAdvDmgRoll: number | null;
  pendingMonDmgRoll: number | null;
  pendingMonFinalDmg: number | null;
  pendingMonHitLoc: string | null;
  outcome: "victory" | "defeat" | "escaped" | "monster_escaped" | null;
  log: CombatLogEntry[];
}

interface ArmorItem {
  name: string;
  as_type?: string;
  as_value?: number;
}

interface BeltItem {
  id: string;
  slot: number;
  item_name: string;
  d10_range: string;
}

interface Adventurer {
  id: string;
  characteristics: {
    primary_characteristic: "strength" | "dexterity" | "intelligence";
    health_points: number;
    health_points_adjusted: number;
    strength: number;
    dexterity: number;
    mighty_blow_enabled?: boolean;
  };
  armor_head?: ArmorItem;
  armor_back?: ArmorItem;
  armor_torso?: ArmorItem;
  armor_arms?: ArmorItem;
  armor_hands?: ArmorItem;
  armor_main_hand?: ArmorItem;
  armor_off_hand?: ArmorItem;
  armor_waist?: ArmorItem;
  armor_legs?: ArmorItem;
  armor_feet?: ArmorItem;
  armor_head_damage_tracks?: number;
  armor_back_damage_tracks?: number;
  armor_torso_damage_tracks?: number;
  armor_arms_damage_tracks?: number;
  armor_hands_damage_tracks?: number;
  armor_main_hand_damage_tracks?: number;
  armor_off_hand_damage_tracks?: number;
  armor_waist_damage_tracks?: number;
  armor_legs_damage_tracks?: number;
  armor_feet_damage_tracks?: number;
  belt_items: BeltItem[];
}

interface EncounterResult {
  id: number;
  monster_name: string;
  attack_value: string;
  defense_value: number;
  damage_value: number;
  health_points: string;
  abilities: string;
}

export interface CombatPanelProps {
  adventurer: Adventurer;
  encounter: EncounterResult;
  lastD100Roll: number | null;
  lastD10Roll: number | null;
  lastD6Roll: number | null;
  onCombatEnd: (outcome: string, monsterName: string) => void;
  onAdventurerUpdate: () => void;
  addToActionLog: (
    msg: string,
    type?: "equip" | "roll" | "error" | "info",
  ) => void;
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const HIT_LOCATIONS: Record<number, { name: string; modifier: number }> = {
  1: { name: "Head", modifier: 3 },
  2: { name: "Neck", modifier: 2 },
  3: { name: "Right Arm", modifier: 1 },
  4: { name: "Left Arm", modifier: 1 },
  5: { name: "Right Hand", modifier: 0 },
  6: { name: "Left Hand", modifier: 0 },
  7: { name: "Torso", modifier: 0 },
  8: { name: "Waist", modifier: 0 },
  9: { name: "Right Leg", modifier: -1 },
  10: { name: "Left Leg", modifier: -1 },
};

// ---------------------------------------------------------------------------
// Pure helpers
// ---------------------------------------------------------------------------

function parseMonsterHp(hp: string): number[] {
  return hp
    .split("/")
    .map((s) => parseInt(s.trim(), 10))
    .filter((n) => !isNaN(n) && n > 0);
}

function getAdventurerAttackStat(adv: Adventurer): number {
  return adv.characteristics.primary_characteristic === "dexterity"
    ? adv.characteristics.dexterity
    : adv.characteristics.strength;
}

function getWeaponDmgMod(adv: Adventurer): number {
  const mh = adv.armor_main_hand;
  if (mh && mh.as_type === "weapon") return mh.as_value ?? 0;
  return 0;
}

function getAdventurerTotalDef(adv: Adventurer): number {
  const pieces: (ArmorItem | undefined)[] = [
    adv.armor_head,
    adv.armor_back,
    adv.armor_torso,
    adv.armor_arms,
    adv.armor_hands,
    adv.armor_off_hand,
    adv.armor_waist,
    adv.armor_legs,
    adv.armor_feet,
  ];
  const total = pieces.reduce((sum, p) => {
    if (p && (p.as_type === "armor" || p.as_type === "shield")) {
      return sum + (p.as_value ?? 0);
    }
    return sum;
  }, 0);
  return Math.min(total, 5);
}

type TracksKey =
  | "armor_head_damage_tracks"
  | "armor_back_damage_tracks"
  | "armor_torso_damage_tracks"
  | "armor_arms_damage_tracks"
  | "armor_hands_damage_tracks"
  | "armor_off_hand_damage_tracks"
  | "armor_waist_damage_tracks"
  | "armor_legs_damage_tracks"
  | "armor_feet_damage_tracks";

function getDeflectOptions(adv: Adventurer): DeflectOption[] {
  const slotMap: Array<{
    slot: string;
    fieldKey: string;
    tracksKey: TracksKey;
    item: ArmorItem | undefined;
  }> = [
    {
      slot: "Off Hand",
      fieldKey: "armor_off_hand_damage_tracks",
      tracksKey: "armor_off_hand_damage_tracks",
      item: adv.armor_off_hand,
    },
    {
      slot: "Head",
      fieldKey: "armor_head_damage_tracks",
      tracksKey: "armor_head_damage_tracks",
      item: adv.armor_head,
    },
    {
      slot: "Torso",
      fieldKey: "armor_torso_damage_tracks",
      tracksKey: "armor_torso_damage_tracks",
      item: adv.armor_torso,
    },
    {
      slot: "Back",
      fieldKey: "armor_back_damage_tracks",
      tracksKey: "armor_back_damage_tracks",
      item: adv.armor_back,
    },
    {
      slot: "Arms",
      fieldKey: "armor_arms_damage_tracks",
      tracksKey: "armor_arms_damage_tracks",
      item: adv.armor_arms,
    },
    {
      slot: "Hands",
      fieldKey: "armor_hands_damage_tracks",
      tracksKey: "armor_hands_damage_tracks",
      item: adv.armor_hands,
    },
    {
      slot: "Waist",
      fieldKey: "armor_waist_damage_tracks",
      tracksKey: "armor_waist_damage_tracks",
      item: adv.armor_waist,
    },
    {
      slot: "Legs",
      fieldKey: "armor_legs_damage_tracks",
      tracksKey: "armor_legs_damage_tracks",
      item: adv.armor_legs,
    },
    {
      slot: "Feet",
      fieldKey: "armor_feet_damage_tracks",
      tracksKey: "armor_feet_damage_tracks",
      item: adv.armor_feet,
    },
  ];
  return slotMap
    .filter((s) => s.item && (s.item.as_value ?? 0) > 0)
    .map((s) => ({
      slot: s.slot,
      fieldKey: s.fieldKey,
      name: s.item!.name,
      currentTracks: adv[s.tracksKey] ?? 0,
      maxTracks: 6,
    }))
    .filter((o) => o.currentTracks < o.maxTracks);
}

function applyDmgToMonsters(
  damage: number,
  hpList: number[],
): { updatedHp: number[]; allDead: boolean; summary: string } {
  const order = [...hpList.keys()].sort((a, b) => hpList[b] - hpList[a]);
  const updated = [...hpList];
  let remaining = damage;
  for (const i of order) {
    if (remaining <= 0) break;
    const dealt = Math.min(remaining, updated[i]);
    updated[i] -= dealt;
    remaining -= dealt;
  }
  const allDead = updated.every((hp) => hp <= 0);
  return {
    updatedHp: updated,
    allDead,
    summary: updated.map((hp) => Math.max(0, hp)).join("/"),
  };
}

function makeId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function logEntry(
  round: number,
  message: string,
  type: CombatLogEntry["type"] = "system",
): CombatLogEntry {
  return { id: makeId(), round, message, type };
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export const CombatPanel: React.FC<CombatPanelProps> = ({
  adventurer,
  encounter,
  lastD100Roll,
  lastD10Roll,
  lastD6Roll,
  onCombatEnd,
  onAdventurerUpdate,
  addToActionLog,
}) => {
  const monsterHpInit = parseMonsterHp(encounter.health_points);
  const monsterAtkBase = parseInt(encounter.attack_value, 10) || 0;
  const logEndRef = useRef<HTMLDivElement>(null);
  const storageKey = `combat-state-${adventurer.id}-${encounter.id}`;

  const buildInitialState = (): CombatState => ({
    phase: "reaction_pending",
    round: 1,
    monsterHpList: monsterHpInit,
    monsterMaxHpList: [...monsterHpInit],
    adventurerHp: adventurer.characteristics.health_points_adjusted,
    monsterAttackBonus: 0,
    monsterBlockedThisRound: false,
    damagedLastRound: false,
    pendingAdvDmgRoll: null,
    pendingMonDmgRoll: null,
    pendingMonFinalDmg: null,
    pendingMonHitLoc: null,
    outcome: null,
    log: [
      logEntry(
        1,
        `⚔️ Round 1 — Combat started against ${encounter.monster_name}!`,
      ),
      logEntry(1, `Roll a d10 to check the monster's reaction.`),
    ],
  });

  const [cs, setCs] = useState<CombatState>(() => {
    try {
      const stored = localStorage.getItem(storageKey);
      if (stored) {
        return JSON.parse(stored) as CombatState;
      }
    } catch {
      // ignore parse errors
    }
    return buildInitialState();
  });

  // Persist combat state whenever it changes
  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(cs));
    } catch {
      // ignore storage errors
    }
  }, [cs, storageKey]);

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [cs.log.length]);

  // Derived stats from live adventurer prop
  const advAtk = getAdventurerAttackStat(adventurer);
  const advWpnDmg = getWeaponDmgMod(adventurer);
  const advDef = getAdventurerTotalDef(adventurer);

  // ---------------------------------------------------------------------------
  // Shared: advance to next round
  // ---------------------------------------------------------------------------
  const nextRound = useCallback(() => {
    setCs((prev) => {
      if (prev.phase === "combat_over") return prev;
      const r = prev.round + 1;
      return {
        ...prev,
        phase: "reaction_pending",
        round: r,
        monsterAttackBonus: 0,
        monsterBlockedThisRound: false,
        log: [
          ...prev.log,
          logEntry(r, `⚔️ Round ${r} begins.`),
          logEntry(
            r,
            `Roll a d10 to check ${encounter.monster_name}'s reaction.`,
          ),
        ],
      };
    });
  }, [encounter.monster_name]);

  // ---------------------------------------------------------------------------
  // 1. Monster reaction
  // ---------------------------------------------------------------------------
  const handleReactionRoll = useCallback(
    (roll: number) => {
      const totalHp = cs.monsterHpList.reduce((a, b) => a + b, 0);
      const maxHp = cs.monsterMaxHpList.reduce((a, b) => a + b, 0);
      const atHalf = totalHp <= maxHp / 2;

      let escapes = false;
      let bonusAtk = 0;
      let desc = "";

      if (roll === 10) {
        escapes = true;
        desc = `Rolled ${roll}: Monster will Escape!`;
      } else if (roll === 9) {
        escapes = cs.damagedLastRound;
        desc = escapes
          ? `Rolled ${roll}: Monster was damaged last round — Escape!`
          : `Rolled ${roll}: Monster attacks as normal`;
      } else if (roll === 8) {
        escapes = atHalf;
        desc = escapes
          ? `Rolled ${roll}: Monster is at half HP — Escape!`
          : `Rolled ${roll}: Monster attacks as normal`;
      } else if (roll >= 3 && roll <= 7) {
        desc = `Rolled ${roll}: Monster attacks as normal`;
      } else if (roll === 2) {
        bonusAtk = atHalf ? 5 : 0;
        desc = atHalf
          ? `Rolled ${roll}: Monster at half HP — +5 to Attack Value this round!`
          : `Rolled ${roll}: Monster attacks as normal`;
      } else {
        bonusAtk = atHalf ? 10 : 0;
        desc = atHalf
          ? `Rolled ${roll}: Monster at half HP — +10 to Attack Value this round!`
          : `Rolled ${roll}: Monster attacks as normal`;
      }

      setCs((prev) => {
        const base = [
          logEntry(prev.round, `🎲 d10 reaction: ${roll}`, "reaction"),
          logEntry(prev.round, desc, "reaction"),
        ];
        if (escapes) {
          return {
            ...prev,
            phase: "monster_escape_decision",
            monsterAttackBonus: 0,
            log: [
              ...prev.log,
              ...base,
              logEntry(
                prev.round,
                `⚠️ ${encounter.monster_name} attempts to escape! Choose your response.`,
                "escape",
              ),
            ],
          };
        }
        const extra: CombatLogEntry[] = [];
        if (bonusAtk > 0) {
          extra.push(
            logEntry(
              prev.round,
              `⚡ +${bonusAtk} to ${encounter.monster_name}'s Attack this round.`,
              "reaction",
            ),
          );
        }
        extra.push(
          logEntry(
            prev.round,
            `Do you want to escape, attack, or use a belt item?`,
            "system",
          ),
        );
        return {
          ...prev,
          phase: "adventurer_escape_decision",
          monsterAttackBonus: bonusAtk,
          log: [...prev.log, ...base, ...extra],
        };
      });
    },
    [
      cs.monsterHpList,
      cs.monsterMaxHpList,
      cs.damagedLastRound,
      encounter.monster_name,
    ],
  );

  // ---------------------------------------------------------------------------
  // 2. Monster escape decision
  // ---------------------------------------------------------------------------
  const handleEscapeAllow = useCallback(() => {
    setCs((prev) => ({
      ...prev,
      phase: "combat_over",
      outcome: "monster_escaped",
      log: [
        ...prev.log,
        logEntry(
          prev.round,
          `🏃 You allowed ${encounter.monster_name} to escape.`,
          "outcome",
        ),
      ],
    }));
    onCombatEnd("monster_escaped", encounter.monster_name);
  }, [encounter.monster_name, onCombatEnd]);

  const handleEscapeKillChoice = useCallback(() => {
    setCs((prev) => ({
      ...prev,
      phase: "monster_escape_kill_roll",
      log: [
        ...prev.log,
        logEntry(
          prev.round,
          `Roll d100 to kill ${encounter.monster_name} before it escapes. Target: ${advAtk}.`,
          "escape",
        ),
      ],
    }));
  }, [encounter.monster_name, advAtk]);

  const handleEscapeBlockChoice = useCallback(() => {
    const thr = adventurer.characteristics.strength - 10;
    setCs((prev) => ({
      ...prev,
      phase: "monster_escape_block_roll",
      log: [
        ...prev.log,
        logEntry(
          prev.round,
          `Roll d100 to block escape. Target: STR-10 = ${thr}.`,
          "escape",
        ),
      ],
    }));
  }, [adventurer.characteristics.strength]);

  // ---------------------------------------------------------------------------
  // 2a. Kill attempt roll
  // ---------------------------------------------------------------------------
  const handleKillRoll = useCallback(
    (roll: number) => {
      const hit = roll <= advAtk;
      const logs: CombatLogEntry[] = [
        logEntry(
          cs.round,
          `🎲 Kill attempt: ${roll} vs ${advAtk} — ${hit ? "✓ HIT" : "✗ MISS"}`,
          "escape",
        ),
      ];
      if (!hit) {
        logs.push(
          logEntry(
            cs.round,
            `Missed — ${encounter.monster_name} escapes.`,
            "outcome",
          ),
        );
        setCs((prev) => ({
          ...prev,
          phase: "combat_over",
          outcome: "monster_escaped",
          log: [...prev.log, ...logs],
        }));
        onCombatEnd("monster_escaped", encounter.monster_name);
        return;
      }
      const d6 = Math.floor(Math.random() * 6) + 1;
      const dmg = Math.max(0, d6 + advWpnDmg - encounter.defense_value);
      logs.push(
        logEntry(
          cs.round,
          `💥 d6(${d6}) + weapon(${advWpnDmg}) - DEF(${encounter.defense_value}) = ${dmg} damage`,
          "damage",
        ),
      );
      const { updatedHp, allDead, summary } = applyDmgToMonsters(
        dmg,
        cs.monsterHpList,
      );
      if (allDead) {
        logs.push(
          logEntry(
            cs.round,
            `🎉 Victory! Slew ${encounter.monster_name} before it escaped!`,
            "outcome",
          ),
        );
        setCs((prev) => ({
          ...prev,
          phase: "combat_over",
          outcome: "victory",
          monsterHpList: updatedHp,
          log: [...prev.log, ...logs],
        }));
        onCombatEnd("victory", encounter.monster_name);
      } else {
        logs.push(
          logEntry(
            cs.round,
            `Wounded but not dead (HP: ${summary}) — ${encounter.monster_name} escapes.`,
            "outcome",
          ),
        );
        setCs((prev) => ({
          ...prev,
          phase: "combat_over",
          outcome: "monster_escaped",
          monsterHpList: updatedHp,
          log: [...prev.log, ...logs],
        }));
        onCombatEnd("monster_escaped", encounter.monster_name);
      }
    },
    [cs.round, cs.monsterHpList, advAtk, advWpnDmg, encounter, onCombatEnd],
  );

  // ---------------------------------------------------------------------------
  // 2b. Block escape roll
  // ---------------------------------------------------------------------------
  const handleBlockRoll = useCallback(
    (roll: number) => {
      const thr = adventurer.characteristics.strength - 10;
      const ok = roll <= thr;
      const logs: CombatLogEntry[] = [
        logEntry(
          cs.round,
          `🎲 Block escape: ${roll} vs STR-10 (${thr}) — ${ok ? "✓ BLOCKED" : "✗ FAILED"}`,
          "escape",
        ),
      ];
      if (!ok) {
        logs.push(
          logEntry(
            cs.round,
            `Block failed — ${encounter.monster_name} escapes.`,
            "outcome",
          ),
        );
        setCs((prev) => ({
          ...prev,
          phase: "combat_over",
          outcome: "monster_escaped",
          log: [...prev.log, ...logs],
        }));
        onCombatEnd("monster_escaped", encounter.monster_name);
        return;
      }
      logs.push(
        logEntry(
          cs.round,
          `Blocked! ${encounter.monster_name} must keep fighting but gets no attack this round.`,
          "escape",
        ),
      );
      logs.push(logEntry(cs.round, `Choose your action.`, "system"));
      setCs((prev) => ({
        ...prev,
        phase: "adventurer_action_choice",
        monsterBlockedThisRound: true,
        log: [...prev.log, ...logs],
      }));
    },
    [
      cs.round,
      adventurer.characteristics.strength,
      encounter.monster_name,
      onCombatEnd,
    ],
  );

  // ---------------------------------------------------------------------------
  // 3. Adventurer escape decision
  // ---------------------------------------------------------------------------
  const handleAdvEscapeDecision = useCallback(
    (wantsEscape: boolean) => {
      if (!wantsEscape) {
        setCs((prev) => ({
          ...prev,
          phase: "adventurer_action_choice",
          log: [
            ...prev.log,
            logEntry(
              prev.round,
              `You choose to fight. Select your action.`,
              "system",
            ),
          ],
        }));
        return;
      }
      const thr = adventurer.characteristics.dexterity - 10;
      setCs((prev) => ({
        ...prev,
        phase: "adventurer_escape_roll",
        log: [
          ...prev.log,
          logEntry(
            prev.round,
            `Roll d100 to escape. Target: DEX-10 = ${thr}.`,
            "escape",
          ),
        ],
      }));
    },
    [adventurer.characteristics.dexterity],
  );

  const handleAdvEscapeRoll = useCallback(
    (roll: number) => {
      const thr = adventurer.characteristics.dexterity - 10;
      const ok = roll <= thr;
      const logs: CombatLogEntry[] = [
        logEntry(
          cs.round,
          `🎲 Escape: ${roll} vs DEX-10 (${thr}) — ${ok ? "✓ ESCAPED" : "✗ FAILED (-2 HP, monster attacks)"}`,
          "escape",
        ),
      ];
      if (ok) {
        logs.push(
          logEntry(
            cs.round,
            `🏃 You escaped! ${encounter.monster_name} returned to the area.`,
            "outcome",
          ),
        );
        setCs((prev) => ({
          ...prev,
          phase: "combat_over",
          outcome: "escaped",
          log: [...prev.log, ...logs],
        }));
        onCombatEnd("escaped", encounter.monster_name);
        return;
      }
      const newHp = cs.adventurerHp - 2;
      patch(`/adventurers/${adventurer.id}/hp`, { adjustment: -2 })
        .then(onAdventurerUpdate)
        .catch(() => {});
      setCs((prev) => ({
        ...prev,
        adventurerHp: newHp,
        phase: "monster_attack_roll",
        log: [
          ...prev.log,
          ...logs,
          logEntry(
            cs.round,
            `You lose 2 HP (now ${newHp}). ${encounter.monster_name} attacks.`,
            "escape",
          ),
          logEntry(
            cs.round,
            `Roll d100 for monster attack. Target: ${monsterAtkBase + cs.monsterAttackBonus}.`,
            "monster_attack",
          ),
        ],
      }));
    },
    [
      cs.round,
      cs.adventurerHp,
      cs.monsterAttackBonus,
      adventurer,
      encounter.monster_name,
      monsterAtkBase,
      onCombatEnd,
      onAdventurerUpdate,
    ],
  );

  // ---------------------------------------------------------------------------
  // 4. Adventurer action choice
  // ---------------------------------------------------------------------------
  const handleAttackAction = useCallback(() => {
    setCs((prev) => ({
      ...prev,
      phase: "adventurer_attack_roll",
      log: [
        ...prev.log,
        logEntry(
          prev.round,
          `Roll d100 to attack ${encounter.monster_name}. Target: ${advAtk}.`,
          "player_attack",
        ),
      ],
    }));
  }, [encounter.monster_name, advAtk]);

  const handleUseBeltItem = useCallback(
    (itemName: string) => {
      setCs((prev) => {
        const logs = [
          logEntry(
            prev.round,
            `🎒 Used: ${itemName}. Apply item effect manually.`,
            "player_attack",
          ),
        ];
        if (prev.monsterBlockedThisRound) {
          return {
            ...prev,
            log: [
              ...prev.log,
              ...logs,
              logEntry(
                prev.round,
                `${encounter.monster_name} was blocked — no attack this round.`,
                "system",
              ),
            ],
          };
        }
        const target = monsterAtkBase + prev.monsterAttackBonus;
        return {
          ...prev,
          phase: "monster_attack_roll",
          log: [
            ...prev.log,
            ...logs,
            logEntry(
              prev.round,
              `${encounter.monster_name} attacks. Roll d100. Target: ${target}.`,
              "monster_attack",
            ),
          ],
        };
      });
      if (cs.monsterBlockedThisRound) {
        setTimeout(nextRound, 0);
      }
    },
    [
      cs.monsterBlockedThisRound,
      encounter.monster_name,
      monsterAtkBase,
      nextRound,
    ],
  );

  // ---------------------------------------------------------------------------
  // 4a. Adventurer attack roll (d100)
  // ---------------------------------------------------------------------------
  const handleAdvAtkRoll = useCallback(
    (roll: number) => {
      const hit = roll <= advAtk;
      const logs = [
        logEntry(
          cs.round,
          `🎲 Attack: ${roll} vs ${advAtk} — ${hit ? "✓ HIT!" : "✗ MISS"}`,
          "player_attack",
        ),
      ];
      if (!hit) {
        logs.push(logEntry(cs.round, `Your attack missed.`, "player_attack"));
        if (!cs.monsterBlockedThisRound) {
          const target = monsterAtkBase + cs.monsterAttackBonus;
          setCs((prev) => ({
            ...prev,
            phase: "monster_attack_roll",
            log: [
              ...prev.log,
              ...logs,
              logEntry(
                prev.round,
                `${encounter.monster_name} attacks. Roll d100. Target: ${target}.`,
                "monster_attack",
              ),
            ],
          }));
        } else {
          setCs((prev) => ({ ...prev, log: [...prev.log, ...logs] }));
          setTimeout(nextRound, 0);
        }
        return;
      }
      setCs((prev) => ({
        ...prev,
        phase: "adventurer_damage_roll",
        log: [
          ...prev.log,
          ...logs,
          logEntry(prev.round, `Hit! Roll d6 for damage.`, "player_attack"),
        ],
      }));
    },
    [
      cs.round,
      cs.monsterBlockedThisRound,
      cs.monsterAttackBonus,
      advAtk,
      encounter.monster_name,
      monsterAtkBase,
      nextRound,
    ],
  );

  // ---------------------------------------------------------------------------
  // 4b. Adventurer damage d6
  // ---------------------------------------------------------------------------
  const hasMightyBlow = adventurer.characteristics.mighty_blow_enabled === true;

  const handleAdvDmgRoll = useCallback(
    (roll: number) => {
      if (roll === 6 && hasMightyBlow) {
        setCs((prev) => ({
          ...prev,
          phase: "adventurer_mighty_blow_roll",
          pendingAdvDmgRoll: roll,
          log: [
            ...prev.log,
            logEntry(
              prev.round,
              `🎲 Damage d6: ${roll} — Mighty Blow! Roll another d6 and add it.`,
              "player_attack",
            ),
          ],
        }));
      } else {
        setCs((prev) => ({
          ...prev,
          phase: "adventurer_hit_location_roll",
          pendingAdvDmgRoll: roll,
          log: [
            ...prev.log,
            logEntry(
              prev.round,
              `🎲 Damage d6: ${roll}. Roll d10 for hit location.`,
              "player_attack",
            ),
          ],
        }));
      }
    },
    [hasMightyBlow],
  );

  const handleMightyBlowRoll = useCallback((roll: number) => {
    setCs((prev) => {
      const total = (prev.pendingAdvDmgRoll ?? 0) + roll;
      return {
        ...prev,
        phase: "adventurer_hit_location_roll",
        pendingAdvDmgRoll: total,
        log: [
          ...prev.log,
          logEntry(
            prev.round,
            `🎲 Mighty Blow bonus d6: ${roll} → total damage roll: ${total}. Roll d10 for hit location.`,
            "player_attack",
          ),
        ],
      };
    });
  }, []);

  // ---------------------------------------------------------------------------
  // 4c. Adventurer hit location d10 → apply damage to monster
  // ---------------------------------------------------------------------------
  const handleAdvLocRoll = useCallback(
    (roll: number) => {
      const loc = HIT_LOCATIONS[roll] ?? { name: "Unknown", modifier: 0 };
      // Capture these from the closure for use in log strings and outside setCs
      const d6Snapshot = cs.pendingAdvDmgRoll ?? 1;
      const rawDmgSnapshot = d6Snapshot + advWpnDmg + loc.modifier;
      const finalDmgSnapshot = Math.max(
        0,
        rawDmgSnapshot - encounter.defense_value,
      );
      const blockedSnapshot = cs.monsterBlockedThisRound;
      const targetSnapshot = monsterAtkBase + cs.monsterAttackBonus;

      // All damage computation and state update happen inside setCs so that
      // prev.monsterHpList is always the freshest value at flush time.
      let didWin = false;
      setCs((prev) => {
        const { updatedHp, allDead, summary } = applyDmgToMonsters(
          finalDmgSnapshot,
          prev.monsterHpList,
        );
        const modStr = `d6(${d6Snapshot}) + wpn(${advWpnDmg}) + ${loc.name}(${loc.modifier >= 0 ? "+" : ""}${loc.modifier}) - DEF(${encounter.defense_value}) = ${finalDmgSnapshot}`;
        const logs: CombatLogEntry[] = [
          logEntry(
            prev.round,
            `🎲 Hit location d10: ${roll} → ${loc.name} (${loc.modifier >= 0 ? "+" : ""}${loc.modifier})`,
            "player_attack",
          ),
          logEntry(prev.round, `💥 ${modStr}`, "damage"),
          logEntry(
            prev.round,
            `${encounter.monster_name} HP: ${prev.monsterHpList.join("/")} → ${summary}`,
            "damage",
          ),
        ];

        if (allDead) {
          didWin = true;
          return {
            ...prev,
            phase: "combat_over",
            outcome: "victory",
            monsterHpList: updatedHp,
            pendingAdvDmgRoll: null,
            log: [
              ...prev.log,
              ...logs,
              logEntry(
                prev.round,
                `🎉 Victory! ${encounter.monster_name} defeated!`,
                "outcome",
              ),
            ],
          };
        }

        if (blockedSnapshot) {
          return {
            ...prev,
            monsterHpList: updatedHp,
            damagedLastRound: finalDmgSnapshot > 0,
            pendingAdvDmgRoll: null,
            log: [...prev.log, ...logs],
          };
        }

        return {
          ...prev,
          phase: "monster_attack_roll",
          monsterHpList: updatedHp,
          damagedLastRound: finalDmgSnapshot > 0,
          pendingAdvDmgRoll: null,
          log: [
            ...prev.log,
            ...logs,
            logEntry(
              prev.round,
              `${encounter.monster_name} attacks. Roll d100. Target: ${targetSnapshot}.`,
              "monster_attack",
            ),
          ],
        };
      });

      // Side effects outside setCs (must not depend on post-update state)
      if (didWin) {
        post(`/adventurers/${adventurer.id}/combat-track`, {
          encounter_id: encounter.id,
        }).catch(() => {});
        onCombatEnd("victory", encounter.monster_name);
        addToActionLog(`Victory! Defeated ${encounter.monster_name}.`, "info");
      } else if (blockedSnapshot) {
        setTimeout(nextRound, 0);
      }
    },
    [
      adventurer.id,
      cs.pendingAdvDmgRoll,
      cs.monsterBlockedThisRound,
      cs.monsterAttackBonus,
      advWpnDmg,
      encounter,
      monsterAtkBase,
      nextRound,
      onCombatEnd,
      addToActionLog,
    ],
  );

  // ---------------------------------------------------------------------------
  // 5. Monster attack roll (d100)
  // ---------------------------------------------------------------------------
  const handleMonAtkRoll = useCallback(
    (roll: number) => {
      const target = monsterAtkBase + cs.monsterAttackBonus;
      const hit = roll <= target;
      const logs = [
        logEntry(
          cs.round,
          `🎲 ${encounter.monster_name} attack: ${roll} vs ${target} — ${hit ? "✓ HIT!" : "✗ MISS"}`,
          "monster_attack",
        ),
      ];
      if (!hit) {
        logs.push(
          logEntry(
            cs.round,
            `${encounter.monster_name} missed!`,
            "monster_attack",
          ),
        );
        setCs((prev) => ({ ...prev, log: [...prev.log, ...logs] }));
        setTimeout(nextRound, 0);
        return;
      }
      setCs((prev) => ({
        ...prev,
        phase: "monster_damage_roll",
        log: [
          ...prev.log,
          ...logs,
          logEntry(
            prev.round,
            `You were hit! Roll d6 for monster damage.`,
            "monster_attack",
          ),
        ],
      }));
    },
    [
      cs.round,
      cs.monsterAttackBonus,
      encounter.monster_name,
      monsterAtkBase,
      nextRound,
    ],
  );

  // ---------------------------------------------------------------------------
  // 5a. Monster damage d6
  // ---------------------------------------------------------------------------
  const handleMonDmgRoll = useCallback(
    (roll: number) => {
      setCs((prev) => ({
        ...prev,
        phase: "monster_hit_location_roll",
        pendingMonDmgRoll: roll,
        log: [
          ...prev.log,
          logEntry(
            prev.round,
            `🎲 ${encounter.monster_name} damage d6: ${roll}. Roll d10 for hit location.`,
            "monster_attack",
          ),
        ],
      }));
    },
    [encounter.monster_name],
  );

  // ---------------------------------------------------------------------------
  // 5b. Monster hit location d10 → calculate damage, prompt deflection
  // ---------------------------------------------------------------------------
  const handleMonLocRoll = useCallback(
    (roll: number) => {
      const loc = HIT_LOCATIONS[roll] ?? { name: "Unknown", modifier: 0 };
      const d6 = cs.pendingMonDmgRoll ?? 1;
      const rawDmg = d6 + encounter.damage_value + loc.modifier;
      const afterDef = Math.max(0, rawDmg - advDef);
      const modStr = `d6(${d6}) + DMG(${encounter.damage_value}) + ${loc.name}(${loc.modifier >= 0 ? "+" : ""}${loc.modifier}) - Armor(${advDef}) = ${afterDef}`;

      const logs: CombatLogEntry[] = [
        logEntry(
          cs.round,
          `🎲 Hit location d10: ${roll} → ${loc.name} (${loc.modifier >= 0 ? "+" : ""}${loc.modifier})`,
          "monster_attack",
        ),
        logEntry(cs.round, `💥 ${modStr}`, "damage"),
      ];

      if (afterDef <= 0) {
        logs.push(
          logEntry(cs.round, `Your armor absorbed all damage!`, "damage"),
        );
        setCs((prev) => ({
          ...prev,
          pendingMonDmgRoll: null,
          log: [...prev.log, ...logs],
        }));
        setTimeout(nextRound, 0);
        return;
      }

      const opts = getDeflectOptions(adventurer);
      if (opts.length > 0) {
        logs.push(
          logEntry(
            cs.round,
            `You face ${afterDef} HP damage. Deflect to armor? Each point deflected → ½ damage track (rounded up).`,
            "damage",
          ),
        );
        setCs((prev) => ({
          ...prev,
          phase: "damage_deflection",
          pendingMonFinalDmg: afterDef,
          pendingMonHitLoc: loc.name,
          pendingMonDmgRoll: null,
          log: [...prev.log, ...logs],
        }));
      } else {
        logs.push(
          logEntry(
            cs.round,
            `No eligible armor to deflect to — taking ${afterDef} HP damage.`,
            "damage",
          ),
        );
        const newHp = cs.adventurerHp - afterDef;
        const isDefeated = newHp <= 0;
        setCs((prev) => ({
          ...prev,
          adventurerHp: Math.max(0, prev.adventurerHp - afterDef),
          pendingMonDmgRoll: null,
          phase: isDefeated ? "combat_over" : prev.phase,
          outcome: isDefeated ? "defeat" : prev.outcome,
          log: [
            ...prev.log,
            ...logs,
            ...(isDefeated
              ? [logEntry(prev.round, `☠️ You have been defeated!`, "outcome")]
              : []),
          ],
        }));
        patch(`/adventurers/${adventurer.id}/hp`, { adjustment: -afterDef })
          .then(onAdventurerUpdate)
          .catch(() => {});
        if (!isDefeated) setTimeout(nextRound, 0);
        else setTimeout(() => onCombatEnd("defeat", encounter.monster_name), 0);
      }
    },
    [
      cs.round,
      cs.pendingMonDmgRoll,
      cs.adventurerHp,
      adventurer,
      encounter,
      advDef,
      nextRound,
      onAdventurerUpdate,
      onCombatEnd,
    ],
  );

  // ---------------------------------------------------------------------------
  // 6. Damage deflection
  // ---------------------------------------------------------------------------
  const handleDeflect = useCallback(
    async (opt: DeflectOption) => {
      const damage = cs.pendingMonFinalDmg ?? 0;
      const tracksToAdd = Math.ceil(damage / 2);
      const newTracks = Math.min(
        opt.currentTracks + tracksToAdd,
        opt.maxTracks,
      );
      const destroyed = newTracks >= opt.maxTracks;

      const msg = `🛡️ Deflected ${damage} HP to ${opt.name}: +${newTracks - opt.currentTracks} damage tracks (${newTracks}/${opt.maxTracks})${destroyed ? " — ITEM DESTROYED, remove from equipment!" : ""}`;
      setCs((prev) => ({
        ...prev,
        phase: "reaction_pending", // placeholder; nextRound will set correctly
        pendingMonFinalDmg: null,
        pendingMonHitLoc: null,
        log: [...prev.log, logEntry(prev.round, msg, "escape")],
      }));

      try {
        await put(`/adventurers/${adventurer.id}`, {
          [opt.fieldKey]: newTracks,
        });
        onAdventurerUpdate();
      } catch {
        // non-critical
      }
      setTimeout(nextRound, 0);
    },
    [cs.pendingMonFinalDmg, adventurer.id, nextRound, onAdventurerUpdate],
  );

  const handleTakeDamage = useCallback(() => {
    const damage = cs.pendingMonFinalDmg ?? 0;
    const isDefeated = cs.adventurerHp - damage <= 0;
    setCs((prev) => {
      const newHp = prev.adventurerHp - damage;
      const defeated = newHp <= 0;
      return {
        ...prev,
        adventurerHp: Math.max(0, newHp),
        pendingMonFinalDmg: null,
        pendingMonHitLoc: null,
        phase: defeated ? "combat_over" : prev.phase,
        outcome: defeated ? "defeat" : prev.outcome,
        log: [
          ...prev.log,
          logEntry(
            prev.round,
            defeated
              ? `☠️ You have been defeated!`
              : `You take ${damage} HP damage.`,
            defeated ? "outcome" : "damage",
          ),
        ],
      };
    });
    patch(`/adventurers/${adventurer.id}/hp`, { adjustment: -damage })
      .then(onAdventurerUpdate)
      .catch(() => {});
    if (!isDefeated) setTimeout(nextRound, 0);
    else setTimeout(() => onCombatEnd("defeat", encounter.monster_name), 0);
  }, [
    cs.pendingMonFinalDmg,
    cs.adventurerHp,
    adventurer.id,
    onAdventurerUpdate,
    nextRound,
    onCombatEnd,
    encounter.monster_name,
  ]);

  // ---------------------------------------------------------------------------
  // Roll routing
  // ---------------------------------------------------------------------------
  const rollForPhase: Partial<Record<CombatPhase, number | null>> = {
    reaction_pending: lastD10Roll,
    monster_escape_kill_roll: lastD100Roll,
    monster_escape_block_roll: lastD100Roll,
    adventurer_escape_roll: lastD100Roll,
    adventurer_attack_roll: lastD100Roll,
    adventurer_damage_roll: lastD6Roll,
    adventurer_mighty_blow_roll: lastD6Roll,
    adventurer_hit_location_roll: lastD10Roll,
    monster_attack_roll: lastD100Roll,
    monster_damage_roll: lastD6Roll,
    monster_hit_location_roll: lastD10Roll,
  };

  const rollInstructionForPhase: Partial<Record<CombatPhase, string>> = {
    reaction_pending: "Roll d10 — monster reaction",
    monster_escape_kill_roll: "Roll d100 — kill attempt",
    monster_escape_block_roll: "Roll d100 — block escape",
    adventurer_escape_roll: "Roll d100 — escape attempt",
    adventurer_attack_roll: "Roll d100 — your attack",
    adventurer_damage_roll: "Roll d6 — damage",
    adventurer_mighty_blow_roll: "Mighty Blow! Roll d6 — bonus damage",
    adventurer_hit_location_roll: "Roll d10 — hit location",
    monster_attack_roll: "Roll d100 — monster attacks",
    monster_damage_roll: "Roll d6 — monster damage",
    monster_hit_location_roll: "Roll d10 — monster hit location",
  };

  const phaseHandlers: Partial<Record<CombatPhase, (r: number) => void>> = {
    reaction_pending: handleReactionRoll,
    monster_escape_kill_roll: handleKillRoll,
    monster_escape_block_roll: handleBlockRoll,
    adventurer_escape_roll: handleAdvEscapeRoll,
    adventurer_attack_roll: handleAdvAtkRoll,
    adventurer_damage_roll: handleAdvDmgRoll,
    adventurer_mighty_blow_roll: handleMightyBlowRoll,
    adventurer_hit_location_roll: handleAdvLocRoll,
    monster_attack_roll: handleMonAtkRoll,
    monster_damage_roll: handleMonDmgRoll,
    monster_hit_location_roll: handleMonLocRoll,
  };

  const currentRoll = rollForPhase[cs.phase] ?? null;
  const instruction = rollInstructionForPhase[cs.phase];
  const rollHandler = phaseHandlers[cs.phase];

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------
  const monHpDisplay = cs.monsterHpList.map((h) => Math.max(0, h)).join("/");
  const maxAdvHp = adventurer.characteristics.health_points;

  const logColors: Record<string, string> = {
    system: "var(--text-secondary)",
    reaction: "var(--accent)",
    escape: "var(--dex-color)",
    player_attack: "var(--str-color)",
    monster_attack: "var(--health)",
    damage: "var(--health)",
    outcome: "var(--text-h)",
  };

  return (
    <div
      style={{
        border: "2px solid var(--health)",
        borderRadius: "10px",
        overflow: "hidden",
        background: "rgba(196,30,58,0.03)",
        marginTop: "1rem",
      }}
    >
      {/* Header */}
      <div
        style={{
          background: "var(--health)",
          padding: "0.6rem 1rem",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "0.5rem",
        }}
      >
        <span style={{ color: "white", fontWeight: 700, fontSize: "1rem" }}>
          ⚔️ Combat — Round {cs.round}
        </span>
        <div style={{ display: "flex", gap: "1.5rem" }}>
          <span style={{ color: "rgba(255,255,255,0.9)", fontSize: "0.85rem" }}>
            You:{" "}
            <strong style={{ color: "white" }}>
              {Math.max(0, cs.adventurerHp)}/{maxAdvHp} HP
            </strong>
          </span>
          <span style={{ color: "rgba(255,255,255,0.9)", fontSize: "0.85rem" }}>
            {encounter.monster_name}:{" "}
            <strong style={{ color: "white" }}>{monHpDisplay} HP</strong>
          </span>
        </div>
      </div>

      {/* Log */}
      <div
        style={{
          maxHeight: "200px",
          overflowY: "auto",
          padding: "0.5rem 0.75rem",
          display: "flex",
          flexDirection: "column",
          gap: "3px",
          borderBottom: "1px solid var(--border-light)",
        }}
      >
        {cs.log.map((e) => (
          <div
            key={e.id}
            style={{
              fontSize: "0.8rem",
              padding: "3px 6px",
              borderRadius: "4px",
              borderLeft: `3px solid ${logColors[e.type] ?? "var(--border)"}`,
              background: "var(--surface-raised)",
              color: logColors[e.type] ?? "var(--text-h)",
            }}
          >
            <span
              style={{
                color: "var(--text-secondary)",
                fontSize: "0.7rem",
                marginRight: "6px",
              }}
            >
              R{e.round}
            </span>
            {e.message}
          </div>
        ))}
        <div ref={logEndRef} />
      </div>

      {/* Action area */}
      {cs.phase !== "combat_over" && (
        <div style={{ padding: "0.75rem 1rem" }}>
          {/* Roll prompt */}
          {instruction && (
            <div style={{ marginBottom: "0.5rem" }}>
              <div
                style={{
                  fontSize: "0.85rem",
                  fontWeight: 600,
                  color: "var(--text-h)",
                  marginBottom: "0.4rem",
                }}
              >
                {instruction}
              </div>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "0.75rem",
                }}
              >
                <span
                  style={{
                    fontSize: "0.85rem",
                    color:
                      currentRoll !== null
                        ? "var(--accent)"
                        : "var(--text-secondary)",
                    fontFamily: "var(--mono)",
                    fontWeight: 600,
                  }}
                >
                  {currentRoll !== null
                    ? `Last roll: ${currentRoll}`
                    : "No roll yet — use dice roller"}
                </span>
                <button
                  className="game-button primary"
                  style={{ fontSize: "0.8rem", padding: "4px 12px" }}
                  disabled={currentRoll === null}
                  onClick={() =>
                    rollHandler &&
                    currentRoll !== null &&
                    rollHandler(currentRoll)
                  }
                >
                  Use This Roll
                </button>
              </div>
            </div>
          )}

          {/* Monster escape decision */}
          {cs.phase === "monster_escape_decision" && (
            <div>
              <div
                style={{
                  fontSize: "0.85rem",
                  fontWeight: 600,
                  color: "var(--health)",
                  marginBottom: "0.5rem",
                }}
              >
                {encounter.monster_name} is attempting to escape!
              </div>
              <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                <button
                  className="game-button"
                  style={{ fontSize: "0.8rem" }}
                  onClick={handleEscapeAllow}
                >
                  Allow Escape
                </button>
                <button
                  className="game-button primary"
                  style={{ fontSize: "0.8rem" }}
                  onClick={handleEscapeKillChoice}
                >
                  Attempt Kill (d100)
                </button>
                <button
                  className="game-button primary"
                  style={{ fontSize: "0.8rem" }}
                  onClick={handleEscapeBlockChoice}
                >
                  Block Escape (d100)
                </button>
              </div>
            </div>
          )}

          {/* Adventurer escape decision */}
          {cs.phase === "adventurer_escape_decision" && (
            <div>
              <div
                style={{
                  fontSize: "0.85rem",
                  fontWeight: 600,
                  marginBottom: "0.5rem",
                }}
              >
                Do you want to escape or fight?
              </div>
              <div style={{ display: "flex", gap: "0.5rem" }}>
                <button
                  className="game-button"
                  style={{ fontSize: "0.8rem" }}
                  onClick={() => handleAdvEscapeDecision(false)}
                >
                  Continue Fighting
                </button>
                <button
                  className="game-button primary"
                  style={{ fontSize: "0.8rem" }}
                  onClick={() => handleAdvEscapeDecision(true)}
                >
                  Attempt Escape (d100)
                </button>
              </div>
            </div>
          )}

          {/* Action choice */}
          {cs.phase === "adventurer_action_choice" && (
            <div>
              <div
                style={{
                  fontSize: "0.85rem",
                  fontWeight: 600,
                  marginBottom: "0.5rem",
                }}
              >
                Choose your action:
              </div>
              <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                <button
                  className="game-button primary"
                  style={{ fontSize: "0.8rem" }}
                  onClick={handleAttackAction}
                >
                  ⚔️ Attack
                </button>
                {adventurer.belt_items.map((bi) => (
                  <button
                    key={bi.id}
                    className="game-button"
                    style={{ fontSize: "0.8rem" }}
                    onClick={() => handleUseBeltItem(bi.item_name)}
                  >
                    🎒 {bi.item_name} (d10 {bi.d10_range})
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Damage deflection */}
          {cs.phase === "damage_deflection" &&
            cs.pendingMonFinalDmg !== null && (
              <div>
                <div
                  style={{
                    fontSize: "0.85rem",
                    fontWeight: 600,
                    color: "var(--health)",
                    marginBottom: "0.4rem",
                  }}
                >
                  Incoming: {cs.pendingMonFinalDmg} HP damage
                  {cs.pendingMonHitLoc ? ` (${cs.pendingMonHitLoc})` : ""}
                </div>
                <div
                  style={{
                    fontSize: "0.78rem",
                    color: "var(--text-secondary)",
                    marginBottom: "0.5rem",
                  }}
                >
                  Deflect to armor? Deflected damage → ½ rounded up = damage
                  tracks on that piece.
                </div>
                <div
                  style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}
                >
                  <button
                    className="game-button"
                    style={{ fontSize: "0.8rem" }}
                    onClick={handleTakeDamage}
                  >
                    Take {cs.pendingMonFinalDmg} HP Damage
                  </button>
                  {getDeflectOptions(adventurer).map((opt) => {
                    const tracks = Math.ceil(cs.pendingMonFinalDmg! / 2);
                    const wouldDestroy =
                      opt.currentTracks + tracks >= opt.maxTracks;
                    return (
                      <button
                        key={opt.fieldKey}
                        className="game-button primary"
                        style={{ fontSize: "0.8rem" }}
                        onClick={() => handleDeflect(opt)}
                      >
                        🛡️ {opt.name} (+{tracks} tracks, {opt.currentTracks}/
                        {opt.maxTracks}){wouldDestroy ? " ⚠️" : ""}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
        </div>
      )}

      {/* Combat over */}
      {cs.phase === "combat_over" && cs.outcome && (
        <div
          style={{
            padding: "0.75rem 1rem",
            textAlign: "center",
            fontWeight: 700,
            fontSize: "1rem",
            color:
              cs.outcome === "victory"
                ? "var(--accent)"
                : cs.outcome === "defeat"
                  ? "var(--health)"
                  : "var(--text-secondary)",
          }}
        >
          {cs.outcome === "victory" && "🎉 Victory!"}
          {cs.outcome === "defeat" && "☠️ Defeated"}
          {cs.outcome === "escaped" && "🏃 You escaped!"}
          {cs.outcome === "monster_escaped" && "🏃 Monster escaped"}
        </div>
      )}
    </div>
  );
};
