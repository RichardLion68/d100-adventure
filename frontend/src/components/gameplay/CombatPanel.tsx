/**
 * CombatPanel — Full step-by-step combat state machine.
 *
 * Round structure:
 *  0. SURPRISE (round 1 only): Int-10 test; fail = monster free attack before round
 *  1. DARK MAGIC (if ability): d10 spell roll
 *  2. FEAR (if ability): Int-10 test; fail = forfeit attack this round
 *  3. Monster reaction d10
 *  4. Escape sub-flow if triggered
 *  5. Adventurer action: attack (d100 → d6 → d10) or belt item  [skipped if fear/web blocked]
 *     RESURRECTION check if monster killed
 *  6. Monster attack (unless blocked): d100 → d6 → d10
 *     LARGE: d6 1-2 → +2 dmg
 *     Nat-1 effects: FIRE (Avoid Fire), FREEZE (Avoid Freeze), DISEASE pip, POISON pip, REGENERATE
 *  7. STUN check if monster dealt damage: Str-15 test
 *  8. ATTACKS 2: repeat step 6-7 for second attack
 *  9. WEB check (if ability, monster alive): Dex+20 test; fail = forfeit next round attack
 * 10. Round end / next round
 */
import React, {
  useState,
  useCallback,
  useEffect,
  useRef,
  useMemo,
  useContext,
  createContext,
} from "react";
import { patch, post, put } from "../../api/client";
import ChangeEquippedItemsCard from "./ChangeEquippedItemsCard";
import ItemInfo from "../ItemInfo";
import { lookupDeathKill, type DeathKill } from "./deathKill";

/** d10 hit location rolls that target equipped items (damage tracks applied to the item) */

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type CombatPhase =
  | "surprise_test_roll"
  | "surprise_free_atk_roll"
  | "surprise_free_atk_dmg_roll"
  | "surprise_free_atk_loc_roll"
  | "dark_magic_roll"
  | "fear_test_roll"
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
  | "perfect_aim_choice"
  | "resurrection_check"
  | "monster_attack_roll"
  | "monster_damage_roll"
  | "monster_hit_location_roll"
  | "dazed_test_roll"
  | "avoid_fire_roll"
  | "avoid_freeze_roll"
  | "avoid_web_roll"
  | "damage_deflection"
  | "life_save"
  | "change_items"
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
    | "outcome"
    | "ability";
}

interface DeflectOption {
  slot: string;
  slotKey: string; // equipment slot key (head, torso, off_hand, ...)
  kind: "shield" | "item";
  points: number; // HP of damage this option can absorb right now
  pips: number; // damage tracks (pips) it would cost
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
  damagedPrevRound?: boolean; // monster was damaged during the previous round (read by the reaction roll)
  pendingAdvDmgRoll: number | null;
  pendingMonDmgRoll: number | null;
  pendingMonFinalDmg: number | null;
  pendingMonHitLoc: string | null;
  outcome: "victory" | "defeat" | "escaped" | "monster_escaped" | null;
  log: CombatLogEntry[];
  // Ability tracking
  diseasePips: number;
  poisonPips: number;
  darkMagicEffect:
    | "dark_strike"
    | "shadowy_cloak"
    | "evil_touch"
    | "drain_life"
    | null;
  fearFailed: boolean;
  webBlockNextRound: boolean; // set end-of-round on web fail; applied to next round
  webBlockedThisRound: boolean; // active this round (can't attack or escape)
  frozenDefPenalty: number; // -2 DEF from freeze last round (cleared at round start)
  surpriseDone: boolean;
  monsterAttacksRemaining: number;
  pendingNat1: boolean; // whether the last monster d6 roll was a nat 1
  pendingXP: PendingXP | null; // XP opportunity from a ≤10 natural roll
  xpSkillAlloc: Record<string, number>; // tokens allocated to each skill (for pick-and-click UI)
  deathKill?: DeathKill | null; // Table K result for the killing blow (bonus to the loot table)
  pendingDeathBlow: boolean; // monster reduced to 0 HP but gets one last attack before dying
  // Log slices used by the "Last round" recap card (indexes into `log`)
  roundLogStart?: number; // where the current round's entries begin
  prevRoundLogStart?: number; // the previous round's entries: [start, end)
  prevRoundLogEnd?: number;
  // Perfect Aim: stores the d10 rolls so the player can compare and choose
  perfectAimFirstLocRoll: number | null;
  perfectAimSecondLocRoll: number | null;
  // Hit-location / deflection bookkeeping (optional so older saved fights still load)
  pendingHitSlot?: SlotKey | null; // equipment slot struck by the pending hit
  deflectedSlots?: string[]; // items already used to deflect this hit
  dazedNextRound?: boolean; // failed the Stun test: next round's Attack/Attack Action/Escape are forfeited
  dazedThisRound?: boolean; // stun is active this round
}

interface ArmorItem {
  name: string;
  as_type?: string;
  as_value?: number;
  combat_type?: "melee" | "ranged" | null; // weapons only
}

interface BeltItem {
  id: string;
  slot: number;
  item_name: string;
  d10_range: string;
}

interface Adventurer {
  id: string;
  life?: number;
  characteristics: {
    primary_characteristic: "strength" | "dexterity" | "intelligence";
    health_points: number;
    health_points_adjusted: number;
    strength: number;
    dexterity: number;
    intelligence: number;
    mighty_blow_enabled?: boolean;
    perfect_aim_enabled?: boolean;
    spell_caster_enabled?: boolean;
    strength_experience_tracks?: number;
    dexterity_experience_tracks?: number;
    intelligence_experience_tracks?: number;
  };
  skills?: Array<{ skill: string; rank: number; experience_tracks?: number }>;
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
  active_effects?: { id: string; kind: string; value: number; name: string }[];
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

// ---------------------------------------------------------------------------
// Experience XP types
// ---------------------------------------------------------------------------

/** One XP opportunity created when a d100 test rolls ≤ 10. */
interface PendingXP {
  /** Which characteristic was being tested */
  characteristic: "strength" | "dexterity" | "intelligence";
  /** Current pip count on that characteristic's track (0-10) */
  charTracks: number;
  /** True if this characteristic is the primary (mighty_blow/perfect_aim/spell_caster enabled)
   *  → pips are doubled for that characteristic */
  charStarShaded: boolean;
  /** Assisted skills available for this test */
  skills: Array<{
    name: string;
    tracks: number; // current pip count (0-10)
    starShaded: boolean; // rank > 0 → pips are doubled for this skill
  }>;
}

const XP_PIPS_PER_TRACK = 10;
const CHAR_MAX_VALUE = 80;
const SKILL_MAX_VALUE = 20;

// ---------------------------------------------------------------------------
// Sub-components — shared layout cards for the combat action area
// ---------------------------------------------------------------------------

/**
 * Card used for phases that require a single die roll.
 * Shows the roll context (target, modifiers) and one prominent "Roll" button.
 */
/** True while auto-resolve is on: roll cards show a compact "rolling" line instead of a button. */
const AutoRollContext = createContext(false);

const RollCard: React.FC<{
  icon: string;
  title: string;
  detail?: string;
  note?: string;
  accentColor?: string;
  onRoll: () => void;
  dieLabel: string;
}> = ({
  icon,
  title,
  detail,
  note,
  accentColor = "var(--accent)",
  onRoll,
  dieLabel,
}) => {
  const auto = useContext(AutoRollContext);
  if (auto)
    return (
      <div
        style={{
          border: `1px solid ${accentColor}`,
          borderRadius: "8px",
          padding: "0.4rem 0.75rem",
          fontSize: "0.85rem",
          fontWeight: 600,
          color: "var(--text-h)",
        }}
      >
        🎲 {icon} {title}…
      </div>
    );
  return (
  <div
    style={{
      border: `1px solid ${accentColor}`,
      borderRadius: "8px",
      overflow: "hidden",
    }}
  >
    <div style={{ background: accentColor, padding: "0.4rem 0.75rem" }}>
      <span style={{ color: "white", fontWeight: 700, fontSize: "0.9rem" }}>
        {icon} {title}
      </span>
    </div>
    <div
      style={{
        padding: "0.6rem 0.75rem",
        display: "flex",
        flexDirection: "column",
        gap: "0.3rem",
      }}
    >
      {detail && (
        <div
          style={{
            fontSize: "0.85rem",
            fontWeight: 600,
            color: "var(--text-h)",
          }}
        >
          {detail}
        </div>
      )}
      {note && (
        <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>
          {note}
        </div>
      )}
      <button
        className="game-button primary"
        style={{ marginTop: "0.25rem" }}
        onClick={onRoll}
      >
        🎲 {dieLabel}
      </button>
    </div>
  </div>
  );
};

/**
 * Card used for phases that require a player decision (multiple choice buttons).
 * No auto-roll — each button triggers a different code path.
 */
const DecisionCard: React.FC<{
  icon: string;
  title: string;
  accentColor?: string;
  children: React.ReactNode;
}> = ({ icon, title, accentColor = "var(--accent)", children }) => (
  <div
    style={{
      border: `1px solid ${accentColor}`,
      borderRadius: "8px",
      overflow: "hidden",
    }}
  >
    <div style={{ background: accentColor, padding: "0.4rem 0.75rem" }}>
      <span style={{ color: "white", fontWeight: 700, fontSize: "0.9rem" }}>
        {icon} {title}
      </span>
    </div>
    <div
      style={{
        padding: "0.6rem 0.75rem",
        display: "flex",
        flexDirection: "column",
        gap: "0.45rem",
      }}
    >
      {children}
    </div>
  </div>
);

/** Colour of each combat log line type. */
const LOG_COLORS: Record<string, string> = {
  system: "var(--text-secondary)",
  reaction: "var(--accent)",
  escape: "var(--dex-color)",
  player_attack: "var(--str-color)",
  monster_attack: "var(--health)",
  damage: "var(--health)",
  outcome: "var(--text-h)",
  ability: "#9b59b6",
};

/** The finished fight's log, kept on screen after the panel closes until the player dismisses it. */
export interface CombatLogSnapshot {
  monsterName: string;
  outcome: string;
  round: number;
  log: CombatLogEntry[];
}

const OUTCOME_LABEL: Record<string, string> = {
  victory: "🎉 Victory!",
  defeat: "☠️ Defeated",
  escaped: "🏃 You escaped",
  monster_escaped: "🏃 Monster escaped",
};

export const CombatLogCard: React.FC<{
  snapshot: CombatLogSnapshot;
  onDismiss: () => void;
}> = ({ snapshot, onDismiss }) => (
  <div
    style={{
      border: "2px solid var(--health)",
      borderRadius: "10px",
      overflow: "hidden",
      marginTop: "1rem",
    }}
  >
    <div
      style={{
        background: "var(--health)",
        padding: "0.6rem 1rem",
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        gap: "0.5rem",
        flexWrap: "wrap",
      }}
    >
      <span style={{ color: "white", fontWeight: 700 }}>
        ⚔️ Combat Log — {snapshot.monsterName} ·{" "}
        {OUTCOME_LABEL[snapshot.outcome] ?? snapshot.outcome} · {snapshot.round}{" "}
        {snapshot.round === 1 ? "round" : "rounds"}
      </span>
      <button
        className="game-button"
        style={{ fontSize: "0.78rem", padding: "2px 10px" }}
        onClick={onDismiss}
      >
        Dismiss
      </button>
    </div>
    <div
      style={{
        maxHeight: "320px",
        overflowY: "auto",
        padding: "0.5rem 0.75rem",
        display: "flex",
        flexDirection: "column",
        gap: "3px",
      }}
    >
      {snapshot.log.map((e) => (
        <div
          key={e.id}
          style={{
            fontSize: "0.8rem",
            padding: "3px 6px",
            borderRadius: "4px",
            borderLeft: `3px solid ${LOG_COLORS[e.type] ?? "var(--border)"}`,
            background: "var(--surface-raised)",
            color: LOG_COLORS[e.type] ?? "var(--text-h)",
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
    </div>
  </div>
);

export interface CombatPanelProps {
  adventurer: Adventurer;
  encounter: EncounterResult;
  onCombatEnd: (outcome: string, monsterName: string, deathKill?: DeathKill) => void;
  /** Called with the final log whenever the fight reaches its end, so it can outlive the panel. */
  onFinished?: (snapshot: CombatLogSnapshot) => void;
  onAdventurerUpdate: () => void;
  addToActionLog: (
    msg: string,
    type?: "equip" | "roll" | "error" | "info",
  ) => void;
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

type SlotKey =
  | "head"
  | "back"
  | "torso"
  | "arms"
  | "hands"
  | "main_hand"
  | "off_hand"
  | "waist"
  | "legs"
  | "feet";

// Hit Location table (Book 1): d10 → location, damage modifier, and the equipment slot struck.
const HIT_LOCATIONS: Record<
  number,
  { name: string; modifier: number; slot: SlotKey }
> = {
  1: { name: "Head", modifier: 3, slot: "head" },
  2: { name: "Back", modifier: 2, slot: "back" },
  3: { name: "Torso", modifier: 1, slot: "torso" },
  4: { name: "Arms", modifier: 0, slot: "arms" },
  5: { name: "Hands", modifier: 0, slot: "hands" },
  6: { name: "Main Weapon", modifier: 0, slot: "main_hand" },
  7: { name: "Off Weapon", modifier: 0, slot: "off_hand" },
  8: { name: "Waist (Belt Check)", modifier: 0, slot: "waist" },
  9: { name: "Legs", modifier: -1, slot: "legs" },
  10: { name: "Feet", modifier: -1, slot: "feet" },
};

const HIT_LOCATION_NOTE =
  "1 Head +3 · 2 Back +2 · 3 Torso +1 · 4 Arms · 5 Hands · 6 Main Weapon · 7 Off Weapon · 8 Waist (Belt Check) · 9 Legs −1 · 10 Feet −1";

const DARK_MAGIC_TABLE: Record<
  number,
  {
    effect:
      | "dark_strike"
      | "shadowy_cloak"
      | "evil_touch"
      | "drain_life"
      | null;
    desc: string;
  }
> = {
  1: {
    effect: "dark_strike",
    desc: "Dark Strike — Monster gains +20 AV this round!",
  },
  2: {
    effect: "dark_strike",
    desc: "Dark Strike — Monster gains +20 AV this round!",
  },
  3: {
    effect: "shadowy_cloak",
    desc: "Shadowy Cloak — Monster gains +4 DEF this round!",
  },
  4: {
    effect: "shadowy_cloak",
    desc: "Shadowy Cloak — Monster gains +4 DEF this round!",
  },
  5: {
    effect: "evil_touch",
    desc: "Evil Touch — Monster gains +2 DMG this round!",
  },
  6: {
    effect: "evil_touch",
    desc: "Evil Touch — Monster gains +2 DMG this round!",
  },
  7: {
    effect: "drain_life",
    desc: "Drain Life — Every HP you lose this round restores the Monster!",
  },
  8: {
    effect: "drain_life",
    desc: "Drain Life — Every HP you lose this round restores the Monster!",
  },
  9: { effect: null, desc: "Death Bolt — You lose 2 HP immediately!" },
  10: { effect: null, desc: "Death Bolt — You lose 2 HP immediately!" },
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

/**
 * Adventurer tests and attack rolls: a natural 01 always succeeds and a natural 100 always
 * fails, whatever the target is (Book 1, Automatic Failure and Success).
 */
function passesTest(roll: number, target: number): boolean {
  if (roll === 1) return true;
  if (roll === 100) return false;
  return roll <= target;
}

/** Rank of a named skill (0 if the adventurer doesn't have it). Added to the matching test targets. */
function skillRank(adv: Adventurer, name: string): number {
  return adv.skills?.find((s) => s.skill === name)?.rank ?? 0;
}

/** Which characteristic drives attacks: the equipped weapon decides (melee → Str, ranged → Dex). */
function getAttackChar(adv: Adventurer): "strength" | "dexterity" {
  const mh = adv.armor_main_hand;
  if (mh?.as_type === "weapon") {
    if (mh.combat_type === "ranged") return "dexterity";
    if (mh.combat_type === "melee") return "strength";
  }
  return adv.characteristics.primary_characteristic === "dexterity"
    ? "dexterity"
    : "strength";
}

function getAdventurerAttackStat(adv: Adventurer): number {
  return adv.characteristics[getAttackChar(adv)];
}

function getWeaponDmgMod(adv: Adventurer): number {
  const mh = adv.armor_main_hand;
  if (mh && mh.as_type === "weapon") return mh.as_value ?? 0;
  return 0;
}

/**
 * Armor (A) that applies to a hit: only the armour worn at the struck location.
 * Weapon/off-hand locations have no armour. Death Touch reduces armour to 0, and a Freeze
 * penalty lowers it further.
 */
function armorForHit(
  adv: Adventurer,
  slot: SlotKey | null,
  deathTouch: boolean,
  penalty: number,
): number {
  if (!slot || slot === "main_hand" || slot === "off_hand" || deathTouch)
    return 0;
  const item = adv[`armor_${slot}` as const] as ArmorItem | undefined;
  // Finer/Greater/Superior armour adds fractions of Def (+0.2 …): they count toward the DEF
  // total, but damage is reduced in whole points.
  const a = item && item.as_type === "armor" ? Math.floor(item.as_value ?? 0) : 0;
  return Math.max(0, a - penalty);
}

const SLOT_LABEL: Record<SlotKey, string> = {
  head: "Head",
  back: "Back",
  torso: "Torso",
  arms: "Arms",
  hands: "Hands",
  main_hand: "Main Hand",
  off_hand: "Off Hand",
  waist: "Waist",
  legs: "Legs",
  feet: "Feet",
};

/**
 * Deflection options for a pending hit (Book 1 rules):
 *  - A shield (off hand) can deflect up to its S value of damage from ANY location at ½ pip per point.
 *  - The armour/weapon at the struck location can deflect up to 2 points at 1 pip per point.
 *  - Each item can be used once per hit.
 */
function getDeflectOptions(
  adv: Adventurer,
  hitSlot: SlotKey | null | undefined,
  used: string[],
  remaining: number,
): DeflectOption[] {
  const out: DeflectOption[] = [];
  const add = (slot: SlotKey, kind: "shield" | "item", maxPoints: number) => {
    const item = adv[`armor_${slot}` as const] as ArmorItem | undefined;
    if (!item || used.includes(slot)) return;
    const currentTracks =
      (adv[`armor_${slot}_damage_tracks` as const] as number | undefined) ?? 0;
    const points = Math.min(maxPoints, remaining);
    if (points <= 0 || currentTracks >= 6) return;
    out.push({
      slot: SLOT_LABEL[slot],
      slotKey: slot,
      kind,
      points,
      pips: kind === "shield" ? Math.ceil(points / 2) : points,
      fieldKey: `armor_${slot}_damage_tracks`,
      name: item.name,
      currentTracks,
      maxTracks: 6,
    });
  };
  const shield = adv.armor_off_hand;
  const hasShield = shield?.as_type === "shield" && (shield.as_value ?? 0) > 0;
  if (hasShield) add("off_hand", "shield", shield!.as_value ?? 0);
  if (hitSlot && !(hitSlot === "off_hand" && hasShield)) add(hitSlot, "item", 2);
  return out;
}

/**
 * Distributes damage across a multi-monster group.
 * PACK ability uses left-to-right order (each creature absorbs damage before the next).
 * Without PACK, damage hits the highest-HP monster first so it is more likely to kill one outright.
 */
function applyDmgToMonsters(
  damage: number,
  hpList: number[],
  leftToRight = false,
): { updatedHp: number[]; allDead: boolean; summary: string } {
  const order = leftToRight
    ? [...hpList.keys()]
    : [...hpList.keys()].sort((a, b) => hpList[b] - hpList[a]);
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

function deathKillLog(round: number, dk: DeathKill): CombatLogEntry {
  return logEntry(
    round,
    `☠️ DEATH KILL! ${dk.location} — ${dk.excess} excess damage: ${dk.description} (+${dk.bonus} to the loot table roll)`,
    "outcome",
  );
}

function makeId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

// ---------------------------------------------------------------------------
// Inline die generators — combat buttons call these so no external roller is needed
// ---------------------------------------------------------------------------

/** Roll a d100 (1–100; double-zero treated as 100). */
function genD100(): number {
  const tens = Math.floor(Math.random() * 10);
  const ones = Math.floor(Math.random() * 10);
  return tens === 0 && ones === 0 ? 100 : tens * 10 + ones;
}
/** Roll a d10 (1–10). */
function genD10(): number {
  return Math.floor(Math.random() * 10) + 1;
}
/** Roll a d6 (1–6). */
function genD6(): number {
  return Math.floor(Math.random() * 6) + 1;
}

function logEntry(
  round: number,
  message: string,
  type: CombatLogEntry["type"] = "system",
): CombatLogEntry {
  return { id: makeId(), round, message, type };
}

// ---------------------------------------------------------------------------
// XP helpers
// ---------------------------------------------------------------------------

/** Map a characteristic to its "star shaded" flag (primary characteristic ability) */
function charStarShaded(
  char: "strength" | "dexterity" | "intelligence",
  adv: Adventurer,
): boolean {
  if (char === "strength")
    return adv.characteristics.mighty_blow_enabled ?? false;
  if (char === "dexterity")
    return adv.characteristics.perfect_aim_enabled ?? false;
  if (char === "intelligence")
    return adv.characteristics.spell_caster_enabled ?? false;
  return false;
}

/** Current experience track pips for a characteristic */
function charTracks(
  char: "strength" | "dexterity" | "intelligence",
  adv: Adventurer,
): number {
  if (char === "strength")
    return adv.characteristics.strength_experience_tracks ?? 0;
  if (char === "dexterity")
    return adv.characteristics.dexterity_experience_tracks ?? 0;
  if (char === "intelligence")
    return adv.characteristics.intelligence_experience_tracks ?? 0;
  return 0;
}

/** Current value of a characteristic */
function charValue(
  char: "strength" | "dexterity" | "intelligence",
  adv: Adventurer,
): number {
  return adv.characteristics[char] ?? 0;
}

/**
 * Build a PendingXP object if the natural roll ≤ 10.
 * Returns null if the roll doesn't qualify.
 */
function buildPendingXP(
  roll: number,
  characteristic: "strength" | "dexterity" | "intelligence",
  skillNames: string[],
  adv: Adventurer,
): PendingXP | null {
  if (roll > 10) return null;
  const skills = skillNames.map((name) => {
    const s = adv.skills?.find(
      (sk) => sk.skill.toLowerCase() === name.toLowerCase(),
    );
    // Skills not in adventurer's list are still shown but with 0 tracks/rank
    return {
      name,
      tracks: s?.experience_tracks ?? 0,
      starShaded: (s?.rank ?? 0) > 0,
    };
  });
  return {
    characteristic,
    charTracks: charTracks(characteristic, adv),
    charStarShaded: charStarShaded(characteristic, adv),
    skills,
  };
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export const CombatPanel: React.FC<CombatPanelProps> = ({
  adventurer,
  encounter,
  onCombatEnd: onCombatEndProp,
  onFinished,
  onAdventurerUpdate,
  addToActionLog,
}) => {
  const monsterHpInit = parseMonsterHp(encounter.health_points);
  const monsterAtkBase = parseInt(encounter.attack_value, 10) || 0;
  const logEndRef = useRef<HTMLDivElement>(null);
  const storageKey = `combat-state-${adventurer.id}-${encounter.id}`;

  // ---------------------------------------------------------------------------
  // Ability flags (derived from encounter.abilities string)
  // ---------------------------------------------------------------------------
  const abilities = useMemo(() => {
    if (!encounter.abilities || encounter.abilities === "None")
      return new Set<string>();
    return new Set(
      encounter.abilities.split(",").map((s) => s.trim().toLowerCase()),
    );
  }, [encounter.abilities]);

  const has = (a: string) => abilities.has(a.toLowerCase());
  const hasSurprise = has("surprise");
  const hasDarkMagic = has("dark magic");
  const hasFear = has("fear");
  const hasFly = has("fly");
  const hasPhase = has("phase");
  const hasLarge = has("large");
  const hasPack = has("pack");
  const hasDisease = has("disease");
  const hasPoison = has("poison");
  const hasFire = has("fire");
  const hasFreeze = has("freeze");
  const hasRegenerate = has("regenerate");
  const hasResurrection = has("resurrection");
  const hasStun = has("stun");
  const hasWeb = has("web");
  const hasDeathTouch = has("death touch");
  const hasEthereal = has("ethereal") || has("etheral");

  const attacksCount = useMemo(() => {
    const match = encounter.abilities.match(/Attacks\s+(\d+)/i);
    return match ? parseInt(match[1], 10) : 1;
  }, [encounter.abilities]);

  // ---------------------------------------------------------------------------
  // Initial phase helpers
  // ---------------------------------------------------------------------------

  const firstPhaseOfRound = useCallback(
    (round: number, surpriseDone: boolean): CombatPhase => {
      if (round === 1 && hasSurprise && !surpriseDone)
        return "surprise_test_roll";
      if (hasDarkMagic) return "dark_magic_roll";
      if (hasFear) return "fear_test_roll";
      return "reaction_pending";
    },
    [hasSurprise, hasDarkMagic, hasFear],
  );

  const phaseAfterDarkMagic = useCallback((): CombatPhase => {
    if (hasFear) return "fear_test_roll";
    return "reaction_pending";
  }, [hasFear]);

  function phaseAfterFear(): CombatPhase {
    return "reaction_pending";
  }

  const buildInitialState = (): CombatState => {
    const phase = firstPhaseOfRound(1, false);
    const initLog: CombatLogEntry[] = [
      logEntry(
        1,
        `⚔️ Round 1 — Combat started against ${encounter.monster_name}!`,
      ),
    ];
    if (phase === "surprise_test_roll") {
      const thr = adventurer.characteristics.intelligence - 10 + skillRank(adventurer, "Aware");
      initLog.push(
        logEntry(
          1,
          `⚠️ SURPRISE! Roll d100 vs INT-10 (${thr}) to avoid being caught off guard.`,
          "ability",
        ),
      );
    } else if (phase === "dark_magic_roll") {
      initLog.push(
        logEntry(
          1,
          `🔮 DARK MAGIC — Roll d10 for the monster's spell this round.`,
          "ability",
        ),
      );
    } else if (phase === "fear_test_roll") {
      const thr = adventurer.characteristics.intelligence - 10 + skillRank(adventurer, "Bravery");
      initLog.push(
        logEntry(
          1,
          `😨 FEAR — Roll d100 vs INT-10 (${thr}) to overcome your fear.`,
          "ability",
        ),
      );
    } else {
      initLog.push(logEntry(1, `Roll a d10 to check the monster's reaction.`));
    }
    return {
      phase,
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
      log: initLog,
      diseasePips: 0,
      poisonPips: 0,
      darkMagicEffect: null,
      fearFailed: false,
      webBlockNextRound: false,
      webBlockedThisRound: false,
      frozenDefPenalty: 0,
      surpriseDone: false,
      monsterAttacksRemaining: attacksCount,
      pendingNat1: false,
      pendingXP: null,
      xpSkillAlloc: {},
      pendingDeathBlow: false,
      deathKill: null,
      perfectAimFirstLocRoll: null,
      perfectAimSecondLocRoll: null,
    };
  };

  const [cs, setCs] = useState<CombatState>(() => {
    try {
      const stored = localStorage.getItem(storageKey);
      if (stored) return JSON.parse(stored) as CombatState;
    } catch {
      /* ignore */
    }
    return buildInitialState();
  });

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(cs));
    } catch {
      /* ignore */
    }
  }, [cs, storageKey]);

  // A defeat is intercepted while the adventurer still has Life points: they may spend one to
  // cheat death and the fight resumes (see handleSpendLife). Otherwise the defeat stands.
  // Table K result of the killing blow; set the moment the monster dies so it is available
  // when the (possibly delayed) victory is reported.
  const deathKillRef = useRef<DeathKill | null>(null);
  // A victory is reported once per fight. State updaters can run twice (React StrictMode), and
  // several victory paths can overlap, so guard both the Combat Track entry and the hand-off.
  const victoryReportedRef = useRef(false);
  const killRecordedRef = useRef(false);
  const recordKill = useCallback(() => {
    if (killRecordedRef.current) return;
    killRecordedRef.current = true;
    post(`/adventurers/${adventurer.id}/combat-track`, {
      encounter_id: encounter.id,
    }).catch(() => {});
  }, [adventurer.id, encounter.id]);
  const onCombatEnd = useCallback(
    (outcome: string, monsterName: string) => {
      if (outcome === "victory") {
        if (victoryReportedRef.current) return;
        victoryReportedRef.current = true;
      }
      if (outcome === "defeat" && (adventurer.life ?? 0) > 0) {
        setCs((prev) =>
          prev.phase === "combat_over" && prev.outcome === "defeat"
            ? {
                ...prev,
                phase: "life_save",
                outcome: null,
                log: [
                  ...prev.log,
                  logEntry(
                    prev.round,
                    `💀 You have fallen! Spend a Life point to cheat death?`,
                    "outcome",
                  ),
                ],
              }
            : prev,
        );
        return;
      }
      onCombatEndProp(
        outcome,
        monsterName,
        outcome === "victory" ? (deathKillRef.current ?? undefined) : undefined,
      );
    },
    [adventurer.life, onCombatEndProp],
  );

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [cs.log.length]);

  // Derived stats
  const advAtkBase = getAdventurerAttackStat(adventurer);
  const effectSum = (kind: string) =>
    (adventurer.active_effects ?? [])
      .filter((e) => e.kind === kind)
      .reduce((a, e) => a + e.value, 0);
  const effDmgBonus = effectSum("dmg");
  const effMonDef = effectSum("monster_def");
  const advWpnDmg = getWeaponDmgMod(adventurer) + effDmgBonus;
  // Spend one-shot potion effects (kept in a ref so roll handlers can call it).
  const spendEffectsRef = useRef<(kinds: string[]) => void>(() => {});
  useEffect(() => {
    spendEffectsRef.current = (kinds: string[]) => {
      const have = (adventurer.active_effects ?? []).some((e) =>
        kinds.includes(e.kind),
      );
      if (!have) return;
      post(`/adventurers/${adventurer.id}/effects/consume`, { kinds })
        .then(onAdventurerUpdate)
        .catch(() => {});
    };
  });

  // FLY/PHASE: each makes the monster harder to hit (-10 AV each, cumulative)
  // FLY only hampers melee (Str) attacks; ranged (Dex) attacks ignore it.
  // No unarmed combat in D100 Dungeon: with no weapon equipped the adventurer must flee.
  const isUnarmed =
    adventurer.armor_main_hand?.as_type !== "weapon" &&
    adventurer.armor_off_hand?.as_type !== "weapon";
  const flyApplies = hasFly && getAttackChar(adventurer) === "strength";
  const advAtk = advAtkBase - (flyApplies ? 10 : 0) - (hasPhase ? 10 : 0);

  // ---------------------------------------------------------------------------
  // nextRound helper
  // ---------------------------------------------------------------------------
  // Several handlers schedule nextRound from inside a setCs updater, which React StrictMode
  // (dev) runs twice - that would start two rounds back to back and skip a reaction roll.
  // Real round changes are always far apart, so ignore a repeat call in the same instant.
  const lastNextRoundAtRef = useRef(0);
  const nextRound = useCallback(() => {
    const t = Date.now();
    if (t - lastNextRoundAtRef.current < 80) return;
    lastNextRoundAtRef.current = t;
    setCs((prev) => {
      if (prev.phase === "combat_over") return prev;
      const r = prev.round + 1;
      const newSurpriseDone =
        prev.surpriseDone || (prev.round === 1 && hasSurprise);
      const phase = firstPhaseOfRound(r, newSurpriseDone);

      const logs: CombatLogEntry[] = [logEntry(r, `⚔️ Round ${r} begins.`)];
      if (prev.dazedNextRound) {
        logs.push(
          logEntry(
            r,
            `😵 You are stunned! You cannot attack or escape this round.`,
            "ability",
          ),
        );
      }
      if (prev.webBlockNextRound) {
        logs.push(
          logEntry(
            r,
            `🕸️ You are web-bound! Cannot attack, use items, or escape this round.`,
            "ability",
          ),
        );
      }
      if (phase === "dark_magic_roll") {
        logs.push(
          logEntry(
            r,
            `🔮 DARK MAGIC — Roll d10 for the monster's spell this round.`,
            "ability",
          ),
        );
      } else if (phase === "fear_test_roll") {
        const thr = adventurer.characteristics.intelligence - 10 + skillRank(adventurer, "Bravery");
        logs.push(
          logEntry(
            r,
            `😨 FEAR — Roll d100 vs INT-10 (${thr}) to overcome your fear.`,
            "ability",
          ),
        );
      } else {
        logs.push(
          logEntry(
            r,
            `Roll a d10 to check ${encounter.monster_name}'s reaction.`,
          ),
        );
      }

      return {
        ...prev,
        phase,
        round: r,
        monsterAttackBonus: 0,
        monsterBlockedThisRound: false,
        damagedPrevRound: prev.damagedLastRound,
        damagedLastRound: false,
        darkMagicEffect: null,
        fearFailed: false,
        frozenDefPenalty: 0,
        webBlockedThisRound: prev.webBlockNextRound,
        dazedThisRound: prev.dazedNextRound ?? false,
        dazedNextRound: false,
        webBlockNextRound: false,
        surpriseDone: newSurpriseDone,
        monsterAttacksRemaining: attacksCount,
        pendingNat1: false,
        perfectAimFirstLocRoll: null,
        perfectAimSecondLocRoll: null,
        prevRoundLogStart: prev.roundLogStart ?? 0,
        prevRoundLogEnd: prev.log.length,
        roundLogStart: prev.log.length,
        log: [...prev.log, ...logs],
      };
    });
  }, [
    encounter.monster_name,
    hasSurprise,
    adventurer,
    attacksCount,
    firstPhaseOfRound,
  ]);

  // ---------------------------------------------------------------------------
  // Life points: cheat death at 0 HP, restore all HP, clear Disease/Poison, keep fighting
  // ---------------------------------------------------------------------------
  const handleSpendLife = useCallback(async () => {
    const life = adventurer.life ?? 0;
    if (life <= 0) return;
    const maxHp = adventurer.characteristics.health_points;
    setCs((prev) => ({
      ...prev,
      phase: "reaction_pending",
      outcome: null,
      adventurerHp: maxHp,
      diseasePips: 0,
      poisonPips: 0,
      pendingMonFinalDmg: null,
      pendingMonHitLoc: null,
      pendingMonDmgRoll: null,
      monsterAttacksRemaining: 0,
      log: [
        ...prev.log,
        logEntry(
          prev.round,
          `❤️ You spend a Life point and cheat death! HP restored to ${maxHp}; Disease and Poison cleared. (${life - 1} Life left)`,
          "outcome",
        ),
      ],
    }));
    setTimeout(nextRound, 0);
    try {
      await put(`/adventurers/${adventurer.id}`, {
        life: life - 1,
        poison_count: 0,
        disease_count: 0,
      });
      await patch(`/adventurers/${adventurer.id}/hp`, { adjustment: maxHp });
      onAdventurerUpdate();
    } catch {
      /* non-critical */
    }
  }, [adventurer, nextRound, onAdventurerUpdate]);

  const handleAcceptDeath = useCallback(() => {
    setCs((prev) => ({
      ...prev,
      phase: "combat_over",
      outcome: "defeat",
      log: [
        ...prev.log,
        logEntry(prev.round, `☠️ You have been defeated!`, "outcome"),
      ],
    }));
    setTimeout(() => onCombatEndProp("defeat", encounter.monster_name), 0);
  }, [encounter.monster_name, onCombatEndProp]);

  // ---------------------------------------------------------------------------
  // Shared: start monster attack phase (sets remaining attacks count)
  // ---------------------------------------------------------------------------
  /**
   * Transitions combat state into the monster_attack_roll phase.
   * Computes the monster's full attack target including reaction bonus, Dark Strike, and PACK bonus
   * (PACK gives +5 AV per additional living monster in the group).
   */
  const startMonsterAttack = useCallback((
    prev: CombatState,
    extraLogs: CombatLogEntry[],
  ): CombatState => {
    const target =
      monsterAtkBase +
      prev.monsterAttackBonus +
      (prev.darkMagicEffect === "dark_strike" ? 20 : 0) +
      (hasPack
        ? Math.max(0, prev.monsterHpList.filter((hp) => hp > 0).length - 1) * 5
        : 0);
    return {
      ...prev,
      phase: "monster_attack_roll",
      monsterAttacksRemaining: attacksCount,
      log: [
        ...prev.log,
        ...extraLogs,
        logEntry(
          prev.round,
          `${encounter.monster_name} attacks. Roll d100. Target: ${target}.`,
          "monster_attack",
        ),
      ],
    };
  }, [monsterAtkBase, hasPack, encounter.monster_name, attacksCount]);

  // ---------------------------------------------------------------------------
  // 0. SURPRISE test (round 1 only)
  // ---------------------------------------------------------------------------
  const handleSurpriseRoll = useCallback(
    (roll: number) => {
      const thr = adventurer.characteristics.intelligence - 10 + skillRank(adventurer, "Aware");
      const ok = passesTest(roll, thr);
      spendEffectsRef.current(["stat_roll"]);
      const xp = buildPendingXP(roll, "intelligence", ["Aware"], adventurer);
      setCs((prev) => {
        const logs: CombatLogEntry[] = [
          logEntry(
            prev.round,
            `🎲 Surprise test: ${roll} vs INT-10 (${thr}) — ${ok ? "✓ AWARE" : "✗ SURPRISED!"}`,
            "ability",
          ),
          ...(xp
            ? [
                logEntry(
                  prev.round,
                  `✨ Natural ≤10! Experience available.`,
                  "ability",
                ),
              ]
            : []),
        ];
        if (ok) {
          const nextPhase = hasDarkMagic
            ? "dark_magic_roll"
            : hasFear
              ? "fear_test_roll"
              : "reaction_pending";
          if (nextPhase === "dark_magic_roll") {
            logs.push(
              logEntry(
                prev.round,
                `🔮 DARK MAGIC — Roll d10 for the monster's spell this round.`,
                "ability",
              ),
            );
          } else if (nextPhase === "fear_test_roll") {
            const fearThr = adventurer.characteristics.intelligence - 10 + skillRank(adventurer, "Bravery");
            logs.push(
              logEntry(
                prev.round,
                `😨 FEAR — Roll d100 vs INT-10 (${fearThr}) to overcome your fear.`,
                "ability",
              ),
            );
          } else {
            logs.push(
              logEntry(
                prev.round,
                `Roll a d10 to check ${encounter.monster_name}'s reaction.`,
              ),
            );
          }
          return {
            ...prev,
            surpriseDone: true,
            phase: nextPhase,
            pendingXP: xp,
            xpSkillAlloc: {},
            log: [...prev.log, ...logs],
          };
        }
        logs.push(
          logEntry(
            prev.round,
            `⚠️ ${encounter.monster_name} gets a free attack before the round begins!`,
            "ability",
          ),
        );
        const target =
          monsterAtkBase +
          (hasPack
            ? Math.max(
                0,
                prev.monsterHpList.filter((hp) => hp > 0).length - 1,
              ) * 5
            : 0);
        logs.push(
          logEntry(
            prev.round,
            `Roll d100 for monster's free surprise attack. Target: ${target}.`,
            "monster_attack",
          ),
        );
        return {
          ...prev,
          surpriseDone: true,
          phase: "surprise_free_atk_roll",
          pendingXP: xp,
          xpSkillAlloc: {},
          log: [...prev.log, ...logs],
        };
      });
    },
    [
      adventurer,
      hasDarkMagic,
      hasFear,
      encounter.monster_name,
      monsterAtkBase,
      hasPack,
    ],
  );

  const handleSurpriseFreeAtkRoll = useCallback(
    (roll: number) => {
      const target =
        monsterAtkBase +
        (hasPack
          ? Math.max(0, cs.monsterHpList.filter((hp) => hp > 0).length - 1) * 5
          : 0);
      const hit = roll <= target;
      const logs: CombatLogEntry[] = [
        logEntry(
          cs.round,
          `🎲 Surprise free attack: ${roll} vs ${target} — ${hit ? "✓ HIT!" : "✗ MISS"}`,
          "monster_attack",
        ),
      ];
      if (!hit) {
        const nextPhase = hasDarkMagic
          ? "dark_magic_roll"
          : hasFear
            ? "fear_test_roll"
            : "reaction_pending";
        if (nextPhase === "dark_magic_roll") {
          logs.push(
            logEntry(
              cs.round,
              `🔮 DARK MAGIC — Roll d10 for the monster's spell this round.`,
              "ability",
            ),
          );
        } else {
          logs.push(
            logEntry(
              cs.round,
              `Roll a d10 to check ${encounter.monster_name}'s reaction.`,
            ),
          );
        }
        setCs((prev) => ({
          ...prev,
          phase: nextPhase,
          log: [...prev.log, ...logs],
        }));
        return;
      }
      logs.push(
        logEntry(
          cs.round,
          `Hit! Roll d6 for surprise attack damage.`,
          "monster_attack",
        ),
      );
      setCs((prev) => ({
        ...prev,
        phase: "surprise_free_atk_dmg_roll",
        log: [...prev.log, ...logs],
      }));
    },
    [
      cs.round,
      cs.monsterHpList,
      monsterAtkBase,
      hasPack,
      hasDarkMagic,
      hasFear,
      encounter.monster_name,
    ],
  );

  const handleSurpriseFreeAtkDmgRoll = useCallback((roll: number) => {
    setCs((prev) => ({
      ...prev,
      phase: "surprise_free_atk_loc_roll",
      pendingMonDmgRoll: roll,
      log: [
        ...prev.log,
        logEntry(
          prev.round,
          `🎲 Surprise damage d6: ${roll}. Roll d10 for hit location.`,
          "monster_attack",
        ),
      ],
    }));
  }, []);

  const handleSurpriseFreeAtkLocRoll = useCallback(
    (roll: number) => {
      const loc = HIT_LOCATIONS[roll] ?? { name: "Unknown", modifier: 0 };
      const d6 = cs.pendingMonDmgRoll ?? 1;
      const dmgMod =
        encounter.damage_value + (cs.darkMagicEffect === "evil_touch" ? 2 : 0);
      const rawDmg = d6 + dmgMod + loc.modifier;
      const armor =
        armorForHit(
          adventurer,
          loc.slot,
          hasDeathTouch,
          cs.frozenDefPenalty,
        ) + effMonDef;
      spendEffectsRef.current(["monster_def"]);
      const afterDef = Math.max(0, rawDmg - armor);
      const modStr = `d6(${d6}) + DMG(${dmgMod}) + ${loc.name}(${loc.modifier >= 0 ? "+" : ""}${loc.modifier}) - Armor(${armor}) = ${afterDef}`;
      const logs: CombatLogEntry[] = [
        logEntry(
          cs.round,
          `🎲 Hit location: ${roll} → ${loc.name} (${loc.modifier >= 0 ? "+" : ""}${loc.modifier})`,
          "monster_attack",
        ),
        logEntry(cs.round, `💥 ${modStr}`, "damage"),
        ...(roll === 8
          ? [
              logEntry(
                cs.round,
                `🎒 Belt Check — the blow strikes your belt. Use the Belt Items button to check whether a belt item is damaged.`,
                "system",
              ),
            ]
          : []),
      ];
      if (afterDef <= 0) {
        logs.push(
          logEntry(
            cs.round,
            `Your armor absorbed the surprise attack!`,
            "damage",
          ),
        );
        const nextPhase = hasDarkMagic
          ? "dark_magic_roll"
          : hasFear
            ? "fear_test_roll"
            : "reaction_pending";
        if (nextPhase === "dark_magic_roll")
          logs.push(
            logEntry(
              cs.round,
              `🔮 DARK MAGIC — Roll d10 for the monster's spell this round.`,
              "ability",
            ),
          );
        else
          logs.push(
            logEntry(
              cs.round,
              `Roll a d10 to check ${encounter.monster_name}'s reaction.`,
            ),
          );
        setCs((prev) => ({
          ...prev,
          phase: nextPhase,
          pendingMonDmgRoll: null,
          log: [...prev.log, ...logs],
        }));
        return;
      }
      const opts = getDeflectOptions(adventurer, loc.slot, [], afterDef);
      if (opts.length > 0) {
        logs.push(
          logEntry(
            cs.round,
            `Surprise attack deals ${afterDef} HP damage. Deflect to armor?`,
            "damage",
          ),
        );
        setCs((prev) => ({
          ...prev,
          phase: "damage_deflection",
          pendingMonFinalDmg: afterDef,
          pendingMonHitLoc: loc.name,
          pendingHitSlot: loc.slot,
          deflectedSlots: [],
          pendingMonDmgRoll: null,
          log: [...prev.log, ...logs],
        }));
      } else {
        const newHp = cs.adventurerHp - afterDef;
        const defeated = newHp <= 0;
        const nextPhase = defeated
          ? "combat_over"
          : hasDarkMagic
            ? "dark_magic_roll"
            : hasFear
              ? "fear_test_roll"
              : "reaction_pending";
        if (!defeated && nextPhase === "dark_magic_roll")
          logs.push(
            logEntry(
              cs.round,
              `🔮 DARK MAGIC — Roll d10 for the monster's spell this round.`,
              "ability",
            ),
          );
        else if (!defeated)
          logs.push(
            logEntry(
              cs.round,
              `Roll a d10 to check ${encounter.monster_name}'s reaction.`,
            ),
          );
        if (defeated)
          logs.push(
            logEntry(
              cs.round,
              `☠️ You have been defeated by the surprise attack!`,
              "outcome",
            ),
          );
        setCs((prev) => ({
          ...prev,
          phase: nextPhase,
          adventurerHp: Math.max(0, newHp),
          pendingMonDmgRoll: null,
          outcome: defeated ? "defeat" : prev.outcome,
          log: [...prev.log, ...logs],
        }));
        patch(`/adventurers/${adventurer.id}/hp`, { adjustment: -afterDef })
          .then(onAdventurerUpdate)
          .catch(() => {});
        if (defeated)
          setTimeout(() => onCombatEnd("defeat", encounter.monster_name), 0);
      }
    },
    [
      effMonDef,
      cs.round,
      cs.pendingMonDmgRoll,
      cs.adventurerHp,
      cs.darkMagicEffect,
      adventurer,
      encounter,
      hasDeathTouch,
      cs.frozenDefPenalty,
      hasDarkMagic,
      hasFear,
      onAdventurerUpdate,
      onCombatEnd,
    ],
  );

  // ---------------------------------------------------------------------------
  // 1. DARK MAGIC roll
  // ---------------------------------------------------------------------------
  const handleDarkMagicRoll = useCallback(
    (roll: number) => {
      const entry = DARK_MAGIC_TABLE[roll] ?? {
        effect: null,
        desc: "Unknown spell",
      };
      const logs: CombatLogEntry[] = [
        logEntry(cs.round, `🎲 Dark Magic d10: ${roll}`, "ability"),
        logEntry(cs.round, `🔮 ${entry.desc}`, "ability"),
      ];

      if (roll === 9 || roll === 10) {
        // Death Bolt — immediate -2 HP
        const newHp = cs.adventurerHp - 2;
        const defeated = newHp <= 0;
        logs.push(
          logEntry(
            cs.round,
            defeated
              ? `☠️ Death Bolt kills you!`
              : `You lose 2 HP from Death Bolt (now ${newHp} HP).`,
            "damage",
          ),
        );
        const nextPhase: CombatPhase = defeated
          ? "combat_over"
          : phaseAfterDarkMagic();
        if (!defeated) {
          if (nextPhase === "fear_test_roll") {
            const thr = adventurer.characteristics.intelligence - 10 + skillRank(adventurer, "Bravery");
            logs.push(
              logEntry(
                cs.round,
                `😨 FEAR — Roll d100 vs INT-10 (${thr}) to overcome your fear.`,
                "ability",
              ),
            );
          } else {
            logs.push(
              logEntry(
                cs.round,
                `Roll a d10 to check ${encounter.monster_name}'s reaction.`,
              ),
            );
          }
        }
        setCs((prev) => ({
          ...prev,
          phase: nextPhase,
          adventurerHp: Math.max(0, newHp),
          darkMagicEffect: null,
          outcome: defeated ? "defeat" : prev.outcome,
          log: [...prev.log, ...logs],
        }));
        patch(`/adventurers/${adventurer.id}/hp`, { adjustment: -2 })
          .then(onAdventurerUpdate)
          .catch(() => {});
        if (defeated)
          setTimeout(() => onCombatEnd("defeat", encounter.monster_name), 0);
        return;
      }

      const nextPhase = phaseAfterDarkMagic();
      if (nextPhase === "fear_test_roll") {
        const thr = adventurer.characteristics.intelligence - 10 + skillRank(adventurer, "Bravery");
        logs.push(
          logEntry(
            cs.round,
            `😨 FEAR — Roll d100 vs INT-10 (${thr}) to overcome your fear.`,
            "ability",
          ),
        );
      } else {
        logs.push(
          logEntry(
            cs.round,
            `Roll a d10 to check ${encounter.monster_name}'s reaction.`,
          ),
        );
      }
      setCs((prev) => ({
        ...prev,
        phase: nextPhase,
        darkMagicEffect: entry.effect,
        log: [...prev.log, ...logs],
      }));
    },
    [
      cs.round,
      cs.adventurerHp,
      adventurer,
      encounter,
      onAdventurerUpdate,
      onCombatEnd,
      phaseAfterDarkMagic,
    ],
  );

  // ---------------------------------------------------------------------------
  // 2. FEAR test
  // ---------------------------------------------------------------------------
  const handleFearRoll = useCallback(
    (roll: number) => {
      const thr = adventurer.characteristics.intelligence - 10 + skillRank(adventurer, "Bravery");
      const ok = passesTest(roll, thr);
      spendEffectsRef.current(["stat_roll"]);
      const xp = buildPendingXP(roll, "intelligence", ["Bravery"], adventurer);
      const logs: CombatLogEntry[] = [
        logEntry(
          cs.round,
          `🎲 Fear test: ${roll} vs INT-10 (${thr}) — ${ok ? "✓ BRAVE" : "✗ FEARED!"}`,
          "ability",
        ),
        ...(xp
          ? [
              logEntry(
                cs.round,
                `✨ Natural ≤10! Experience available.`,
                "ability",
              ),
            ]
          : []),
      ];
      const nextPhase = phaseAfterFear();
      if (!ok) {
        logs.push(
          logEntry(
            cs.round,
            `😨 Fear grips you! Your attack is forfeited this round.`,
            "ability",
          ),
        );
      }
      logs.push(
        logEntry(
          cs.round,
          `Roll a d10 to check ${encounter.monster_name}'s reaction.`,
        ),
      );
      setCs((prev) => ({
        ...prev,
        phase: nextPhase,
        fearFailed: !ok,
        pendingXP: xp,
        xpSkillAlloc: {},
        log: [...prev.log, ...logs],
      }));
    },
    [cs.round, adventurer, encounter.monster_name],
  );

  // ---------------------------------------------------------------------------
  // 3. Monster reaction
  // ---------------------------------------------------------------------------
  const handleReactionRoll = useCallback(
    (roll: number) => {
      const totalHp = cs.monsterHpList.reduce((a, b) => a + b, 0);
      const maxHp = cs.monsterMaxHpList.reduce((a, b) => a + b, 0);
      const atHalf = totalHp < maxHp / 2;

      let escapes = false;
      let bonusAtk = 0;
      let desc = "";

      if (roll === 10) {
        escapes = true;
        desc = `Rolled ${roll}: Monster will Escape!`;
      } else if (roll === 9) {
        escapes = cs.damagedPrevRound ?? false;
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
        if (bonusAtk > 0)
          extra.push(
            logEntry(
              prev.round,
              `⚡ +${bonusAtk} to ${encounter.monster_name}'s Attack this round.`,
              "reaction",
            ),
          );

        if (prev.webBlockedThisRound || prev.dazedThisRound) {
          extra.push(
            logEntry(
              prev.round,
              prev.webBlockedThisRound
                ? `🕸️ Web binding — you cannot attack or escape this round. Monster attacks.`
                : `😵 Stunned — you cannot attack or escape this round. Monster attacks.`,
              "ability",
            ),
          );
          const target =
            monsterAtkBase +
            bonusAtk +
            (prev.darkMagicEffect === "dark_strike" ? 20 : 0) +
            (hasPack
              ? Math.max(
                  0,
                  prev.monsterHpList.filter((hp) => hp > 0).length - 1,
                ) * 5
              : 0);
          extra.push(
            logEntry(
              prev.round,
              `${encounter.monster_name} attacks. Roll d100. Target: ${target}.`,
              "monster_attack",
            ),
          );
          return {
            ...prev,
            phase: "monster_attack_roll",
            monsterAttackBonus: bonusAtk,
            monsterAttacksRemaining: attacksCount,
            log: [...prev.log, ...base, ...extra],
          };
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
      cs.damagedPrevRound,
      encounter.monster_name,
      monsterAtkBase,
      hasPack,
      attacksCount,
    ],
  );

  // ---------------------------------------------------------------------------
  // 4. Monster escape decision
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
    const thr = adventurer.characteristics.strength - 10 + skillRank(adventurer, "Escape");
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
  }, [adventurer]);

  // Mighty Blow (Str) / Perfect Aim (Dex) class abilities
  const hasMightyBlow = Boolean(adventurer.characteristics.mighty_blow_enabled);
  const hasPerfectAim = Boolean(adventurer.characteristics.perfect_aim_enabled);

  const handleKillRoll = useCallback(
    (roll: number) => {
      const hit = passesTest(roll, advAtk);
      spendEffectsRef.current(["stat_roll"]);
      const primaryChar = getAttackChar(adventurer);
      const xp = buildPendingXP(roll, primaryChar, [], adventurer);
      const logs: CombatLogEntry[] = [
        logEntry(
          cs.round,
          `🎲 Kill attempt: ${roll} vs ${advAtk} — ${hit ? "✓ HIT" : "✗ MISS"}`,
          "escape",
        ),
        ...(xp
          ? [
              logEntry(
                cs.round,
                `✨ Natural ≤10! Experience available.`,
                "ability",
              ),
            ]
          : []),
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
          pendingXP: xp,
          xpSkillAlloc: {},
          log: [...prev.log, ...logs],
        }));
        onCombatEnd("monster_escaped", encounter.monster_name);
        return;
      }
      // Same damage rules as a normal attack: Mighty Blow explodes on 6s, plus a hit location
      // (Perfect Aim rolls two locations and keeps the better one).
      let d6 = Math.floor(Math.random() * 6) + 1;
      if (hasMightyBlow) {
        let last = d6;
        while (last === 6) {
          last = Math.floor(Math.random() * 6) + 1;
          d6 += last;
        }
      }
      let locRoll = Math.floor(Math.random() * 10) + 1;
      if (hasPerfectAim) {
        const second = Math.floor(Math.random() * 10) + 1;
        if (HIT_LOCATIONS[second].modifier > HIT_LOCATIONS[locRoll].modifier)
          locRoll = second;
      }
      const loc = HIT_LOCATIONS[locRoll];
      const monDef =
        encounter.defense_value +
        (cs.darkMagicEffect === "shadowy_cloak" ? 4 : 0);
      const dmg = Math.max(0, d6 + advWpnDmg + loc.modifier - monDef);
      spendEffectsRef.current(["dmg"]);
      logs.push(
        logEntry(
          cs.round,
          `💥 d6(${d6}) + weapon(${advWpnDmg}) + ${loc.name}(${loc.modifier >= 0 ? "+" : ""}${loc.modifier}) - DEF(${monDef}) = ${dmg} damage`,
          "damage",
        ),
      );
      const { updatedHp, allDead, summary } = applyDmgToMonsters(
        dmg,
        cs.monsterHpList,
        hasPack,
      );
      if (allDead) {
        const dk = lookupDeathKill(
          locRoll,
          dmg - cs.monsterHpList.reduce((a, h) => a + Math.max(0, h), 0),
        );
        deathKillRef.current = dk;
        if (dk) logs.push(deathKillLog(cs.round, dk));
        logs.push(
          logEntry(
            cs.round,
            `🎉 Victory! Slew ${encounter.monster_name} before it escaped!`,
            "outcome",
          ),
        );
        setCs((prev) => ({
          ...prev,
          deathKill: dk,
          phase: "combat_over",
          outcome: "victory",
          monsterHpList: updatedHp,
          pendingXP: xp,
          xpSkillAlloc: {},
          log: [...prev.log, ...logs],
        }));
        recordKill();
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
          pendingXP: xp,
          xpSkillAlloc: {},
          log: [...prev.log, ...logs],
        }));
        onCombatEnd("monster_escaped", encounter.monster_name);
      }
    },
    [
      recordKill,
      cs.round,
      cs.monsterHpList,
      cs.darkMagicEffect,
      advAtk,
      advWpnDmg,
      encounter,
      hasPack,
      hasMightyBlow,
      hasPerfectAim,
      onCombatEnd,
      adventurer,
    ],
  );

  const handleBlockRoll = useCallback(
    (roll: number) => {
      const thr = adventurer.characteristics.strength - 10 + skillRank(adventurer, "Escape");
      const ok = passesTest(roll, thr);
      spendEffectsRef.current(["stat_roll"]);
      const xp = buildPendingXP(roll, "strength", [], adventurer);
      const logs: CombatLogEntry[] = [
        logEntry(
          cs.round,
          `🎲 Block escape: ${roll} vs STR-10 (${thr}) — ${ok ? "✓ BLOCKED" : "✗ FAILED"}`,
          "escape",
        ),
        ...(xp
          ? [
              logEntry(
                cs.round,
                `✨ Natural ≤10! Experience available.`,
                "ability",
              ),
            ]
          : []),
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
          `Blocked! You strike ${encounter.monster_name} automatically — roll damage. It gets no attack this round.`,
          "escape",
        ),
      );
      setCs((prev) => ({
        ...prev,
        phase: "adventurer_damage_roll",
        monsterBlockedThisRound: true,
        pendingXP: xp,
        xpSkillAlloc: {},
        log: [...prev.log, ...logs],
      }));
    },
    [cs.round, adventurer, encounter.monster_name, onCombatEnd],
  );

  // ---------------------------------------------------------------------------
  // 5. Adventurer escape decision
  // ---------------------------------------------------------------------------
  const handleAdvEscapeDecision = useCallback(
    (wantsEscape: boolean) => {
      if (!wantsEscape) {
        if (cs.fearFailed) {
          // Fear prevents attacking — go straight to monster attack
          setCs((prev) => {
            return startMonsterAttack(prev, [
              logEntry(
                prev.round,
                `😨 Fear prevents your attack! ${encounter.monster_name} attacks.`,
                "ability",
              ),
            ]);
          });
          return;
        }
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
      const thr = adventurer.characteristics.dexterity - 10 + skillRank(adventurer, "Escape");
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
    [
      cs.fearFailed,
      adventurer,
      encounter.monster_name,
      startMonsterAttack,
    ],
  );

  const handleAdvEscapeRoll = useCallback(
    (roll: number) => {
      const thr = adventurer.characteristics.dexterity - 10 + skillRank(adventurer, "Escape");
      const ok = passesTest(roll, thr);
      spendEffectsRef.current(["stat_roll"]);
      const xp = buildPendingXP(
        roll,
        "dexterity",
        ["Escape", "Dodge"],
        adventurer,
      );
      const logs: CombatLogEntry[] = [
        logEntry(
          cs.round,
          `🎲 Escape: ${roll} vs DEX-10 (${thr}) — ${ok ? "✓ ESCAPED" : "✗ FAILED (-2 HP, monster attacks)"}`,
          "escape",
        ),
        ...(xp
          ? [
              logEntry(
                cs.round,
                `✨ Natural ≤10! Experience available.`,
                "ability",
              ),
            ]
          : []),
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
          pendingXP: xp,
          xpSkillAlloc: {},
          log: [...prev.log, ...logs],
        }));
        onCombatEnd("escaped", encounter.monster_name);
        return;
      }
      const newHp = cs.adventurerHp - 2;
      patch(`/adventurers/${adventurer.id}/hp`, { adjustment: -2 })
        .then(onAdventurerUpdate)
        .catch(() => {});
      setCs((prev) => {
        return startMonsterAttack(
          { ...prev, adventurerHp: newHp, pendingXP: xp, xpSkillAlloc: {} },
          [
            ...logs,
            logEntry(
              prev.round,
              `You lose 2 HP (now ${newHp}). ${encounter.monster_name} attacks.`,
              "escape",
            ),
          ],
        );
      });
    },
    [
      cs.round,
      cs.adventurerHp,
      adventurer,
      encounter.monster_name,
      onCombatEnd,
      onAdventurerUpdate,
      startMonsterAttack,
    ],
  );

  // ---------------------------------------------------------------------------
  // 6. Adventurer action choice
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
    async (beltItemId: string, itemName: string) => {
      let resultMsg = `🎒 Used: ${itemName}.`;
      try {
        const res = await post<{
          message: string;
          adventurer?: { characteristics?: { health_points_adjusted?: number } };
        }>(`/adventurers/${adventurer.id}/use-item`, {
          source: "belt",
          belt_item_id: beltItemId,
        });
        resultMsg = `🧪 ${res.message}`;
        // The combat panel tracks HP itself, so carry the healed value into it.
        const healedHp = res.adventurer?.characteristics?.health_points_adjusted;
        if (typeof healedHp === "number") {
          setCs((prev) => ({ ...prev, adventurerHp: healedHp }));
        }
        addToActionLog(`🧪 Consumed ${res.message}`, "info");
        onAdventurerUpdate();
      } catch (err) {
        const detail = (err as { message?: string })?.message;
        resultMsg = `🎒 Used: ${itemName}. ${detail ?? "Apply item effect manually."}`;
      }
      setCs((prev) => {
        const logs = [logEntry(prev.round, resultMsg, "player_attack")];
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
        return startMonsterAttack(prev, logs);
      });
      if (cs.monsterBlockedThisRound) {
        setTimeout(nextRound, 0);
      }
    },
    [
      addToActionLog,
      adventurer.id,
      cs.monsterBlockedThisRound,
      encounter.monster_name,
      nextRound,
      onAdventurerUpdate,
      startMonsterAttack,
    ],
  );

  // ---------------------------------------------------------------------------
  // Combat action: Change Equipped Items (forfeits the attack)
  // ---------------------------------------------------------------------------
  const handleOpenChangeItems = useCallback(() => {
    setCs((prev) => ({ ...prev, phase: "change_items" }));
  }, []);

  const handleCancelChangeItems = useCallback(() => {
    setCs((prev) => ({ ...prev, phase: "adventurer_action_choice" }));
  }, []);

  const handleChangeItemsDone = useCallback(
    (summary: string) => {
      onAdventurerUpdate();
      setCs((prev) => {
        const logs = [
          logEntry(
            prev.round,
            `🔄 Changed equipped items: ${summary}. Attack forfeited this round.`,
            "player_attack",
          ),
        ];
        if (prev.monsterBlockedThisRound) {
          return {
            ...prev,
            phase: "adventurer_action_choice",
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
        return startMonsterAttack(prev, logs);
      });
      if (cs.monsterBlockedThisRound) {
        setTimeout(nextRound, 0);
      }
    },
    [
      cs.monsterBlockedThisRound,
      encounter.monster_name,
      nextRound,
      onAdventurerUpdate,
      startMonsterAttack,
    ],
  );

  // ---------------------------------------------------------------------------
  // 6a. Adventurer attack roll (d100)
  // ---------------------------------------------------------------------------
  const handleAdvAtkRoll = useCallback(
    (roll: number) => {
      const hit = passesTest(roll, advAtk);
      spendEffectsRef.current(["stat_roll"]);
      const primaryChar = getAttackChar(adventurer);
      const xp = buildPendingXP(roll, primaryChar, [], adventurer);
      const logs = [
        logEntry(
          cs.round,
          `🎲 Attack: ${roll} vs ${advAtk} — ${hit ? "✓ HIT!" : "✗ MISS"}`,
          "player_attack",
        ),
        ...(xp
          ? [
              logEntry(
                cs.round,
                `✨ Natural ≤10! Experience available.`,
                "ability",
              ),
            ]
          : []),
      ];
      if (!hit) {
        logs.push(logEntry(cs.round, `Your attack missed.`, "player_attack"));
        if (!cs.monsterBlockedThisRound) {
          setCs((prev) =>
            startMonsterAttack(
              { ...prev, pendingXP: xp, xpSkillAlloc: {} },
              logs,
            ),
          );
        } else {
          setCs((prev) => ({
            ...prev,
            pendingXP: xp,
            xpSkillAlloc: {},
            log: [...prev.log, ...logs],
          }));
          setTimeout(nextRound, 0);
        }
        return;
      }

      // ETHEREAL: prompt confirmation before damage
      if (hasEthereal) {
        logs.push(
          logEntry(
            cs.round,
            `👻 ETHEREAL: This monster can only be damaged by legendary weapons or scrolls!`,
            "ability",
          ),
        );
        setCs((prev) => ({
          ...prev,
          phase: "adventurer_damage_roll",
          pendingXP: xp,
          xpSkillAlloc: {},
          log: [
            ...prev.log,
            ...logs,
            logEntry(
              prev.round,
              `⚠️ Your weapon must be legendary to deal damage. Continue with damage roll or treat as no damage.`,
              "ability",
            ),
            logEntry(
              prev.round,
              `Hit! Roll d6 for damage (only counts if weapon is legendary).`,
              "player_attack",
            ),
          ],
        }));
      } else {
        setCs((prev) => ({
          ...prev,
          phase: "adventurer_damage_roll",
          pendingXP: xp,
          xpSkillAlloc: {},
          log: [
            ...prev.log,
            ...logs,
            logEntry(prev.round, `Hit! Roll d6 for damage.`, "player_attack"),
          ],
        }));
      }
    },
    [
      cs.round,
      cs.monsterBlockedThisRound,
      advAtk,
      adventurer,
      hasEthereal,
      nextRound,
      startMonsterAttack,
    ],
  );

  // ---------------------------------------------------------------------------
  // 6b. Adventurer damage d6
  // ---------------------------------------------------------------------------

  /** STR primary ability: a natural 6 on the damage d6 grants a second bonus d6.
   *  Using Boolean() rather than === true so the check works whether the API returns
   *  a JS boolean, an integer 1, or any other truthy value. */

  const handleAdvDmgRoll = useCallback(
    (roll: number) => {
      // Mighty Blow (STR primary): a natural 6 on the damage die earns a bonus d6.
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
      // Another 6 keeps the blow exploding.
      const again = roll === 6;
      return {
        ...prev,
        phase: again ? "adventurer_mighty_blow_roll" : "adventurer_hit_location_roll",
        pendingAdvDmgRoll: total,
        log: [
          ...prev.log,
          logEntry(
            prev.round,
            again
              ? `🎲 Mighty Blow bonus d6: 6 — roll again! Running total: ${total}.`
              : `🎲 Mighty Blow bonus d6: ${roll} → total damage roll: ${total}. Roll d10 for hit location.`,
            "player_attack",
          ),
        ],
      };
    });
  }, []);

  // ---------------------------------------------------------------------------
  // 6c. Adventurer hit location → apply damage to monster
  // ---------------------------------------------------------------------------

  /** DEX primary ability: after the initial hit-location roll the adventurer may roll a
   *  second location and choose which result to use.
   *  Boolean() cast for the same reason as hasMightyBlow above. */

  /**
   * Stores the second hit-location roll so the player can compare both results.
   * The phase stays `perfect_aim_choice`; the player then picks one to apply.
   */
  const handlePerfectAimSecondRoll = useCallback((roll: number) => {
    const loc = HIT_LOCATIONS[roll] ?? { name: "Unknown", modifier: 0 };
    setCs((prev) => ({
      ...prev,
      perfectAimSecondLocRoll: roll,
      log: [
        ...prev.log,
        logEntry(
          prev.round,
          `🎲 Perfect Aim — second location d10: ${roll} → ${loc.name} (${loc.modifier >= 0 ? "+" : ""}${loc.modifier}). Choose which result to use.`,
          "player_attack",
        ),
      ],
    }));
  }, []);

  const handleAdvLocRoll = useCallback(
    (roll: number) => {
      // Perfect Aim (DEX primary ability): on the FIRST call (from adventurer_hit_location_roll)
      // store the roll and let the player decide whether to keep it or roll again.
      // When the player picks a result and we call this function a second time, the phase
      // is `perfect_aim_choice` so the check is false and damage applies normally.
      if (hasPerfectAim && cs.phase === "adventurer_hit_location_roll") {
        const firstLoc = HIT_LOCATIONS[roll] ?? {
          name: "Unknown",
          modifier: 0,
        };
        setCs((prev) => ({
          ...prev,
          phase: "perfect_aim_choice",
          perfectAimFirstLocRoll: roll,
          perfectAimSecondLocRoll: null,
          log: [
            ...prev.log,
            logEntry(
              prev.round,
              `🎲 Hit location d10: ${roll} → ${firstLoc.name} (${firstLoc.modifier >= 0 ? "+" : ""}${firstLoc.modifier}). ✨ Perfect Aim: keep this or roll a second location.`,
              "player_attack",
            ),
          ],
        }));
        return;
      }

      // Normal path — apply this location's damage to the monster.
      const loc = HIT_LOCATIONS[roll] ?? { name: "Unknown", modifier: 0 };
      const d6Snapshot = cs.pendingAdvDmgRoll ?? 1;
      const monDef =
        encounter.defense_value +
        (cs.darkMagicEffect === "shadowy_cloak" ? 4 : 0);
      const rawDmgSnapshot = d6Snapshot + advWpnDmg + loc.modifier;
      const finalDmgSnapshot = Math.max(0, rawDmgSnapshot - monDef);
      spendEffectsRef.current(["dmg"]);
      const blockedSnapshot = cs.monsterBlockedThisRound;
      // Table K: excess damage of 10+ on the killing blow is a Death Kill.
      const killsNow = applyDmgToMonsters(finalDmgSnapshot, cs.monsterHpList, hasPack).allDead;
      const deathKillNow = killsNow
        ? lookupDeathKill(
            roll,
            finalDmgSnapshot - cs.monsterHpList.reduce((a, h) => a + Math.max(0, h), 0),
          )
        : null;
      deathKillRef.current = deathKillNow;

      // Decided up front (not inside the state updater, which React may run later):
      // a blocked monster that dies gets no last attack, so this is an immediate victory.
      const checkResurrection =
        hasResurrection &&
        applyDmgToMonsters(finalDmgSnapshot, cs.monsterHpList, hasPack).allDead;
      const didWin =
        !checkResurrection &&
        blockedSnapshot &&
        applyDmgToMonsters(finalDmgSnapshot, cs.monsterHpList, hasPack).allDead;

      setCs((prev) => {
        const { updatedHp, allDead, summary } = applyDmgToMonsters(
          finalDmgSnapshot,
          prev.monsterHpList,
          hasPack,
        );
        const modStr = `d6(${d6Snapshot}) + wpn(${advWpnDmg}) + ${loc.name}(${loc.modifier >= 0 ? "+" : ""}${loc.modifier}) - DEF(${monDef}) = ${finalDmgSnapshot}`;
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
          if (deathKillNow) logs.push(deathKillLog(prev.round, deathKillNow));
          if (hasResurrection) {
            const d10thr = `Roll d10 — if 1 the monster resurrects!`;
            return {
              ...prev,
              phase: "resurrection_check",
              deathKill: deathKillNow,
              monsterHpList: updatedHp,
              pendingAdvDmgRoll: null,
              damagedLastRound: finalDmgSnapshot > 0,
              log: [
                ...prev.log,
                ...logs,
                logEntry(
                  prev.round,
                  `💀 ${encounter.monster_name} falls... but has RESURRECTION ability! ${d10thr}`,
                  "ability",
                ),
              ],
            };
          }
          // Monster reduced to 0 HP — it gets one last attack before dying
          // (assuming it wasn't blocked this round and still has attacks remaining)
          if (!blockedSnapshot) {
            logs.push(
              logEntry(
                prev.round,
                `💀 ${encounter.monster_name} is defeated but gets one last attack before falling!`,
                "outcome",
              ),
            );
            return startMonsterAttack(
              {
                ...prev,
                monsterHpList: updatedHp,
                deathKill: deathKillNow,
                damagedLastRound: finalDmgSnapshot > 0,
                pendingAdvDmgRoll: null,
                pendingDeathBlow: true,
              },
              logs,
            );
          }
          return {
            ...prev,
            phase: "combat_over",
            outcome: "victory",
            deathKill: deathKillNow,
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

        return startMonsterAttack(
          {
            ...prev,
            monsterHpList: updatedHp,
            damagedLastRound: finalDmgSnapshot > 0,
            pendingAdvDmgRoll: null,
          },
          logs,
        );
      });

      if (didWin) {
        recordKill();
        onCombatEnd("victory", encounter.monster_name);
        addToActionLog(`Victory! Defeated ${encounter.monster_name}.`, "info");
      } else if (blockedSnapshot && !checkResurrection) {
        setTimeout(nextRound, 0);
      }
    },
    [
      recordKill,
      cs.pendingAdvDmgRoll,
      cs.monsterHpList,
      cs.monsterBlockedThisRound,
      cs.darkMagicEffect,
      cs.phase,
      advWpnDmg,
      encounter,
      hasPack,
      hasPerfectAim,
      hasResurrection,
      nextRound,
      onCombatEnd,
      addToActionLog,
      startMonsterAttack,
    ],
  );

  // ---------------------------------------------------------------------------
  // 6d. RESURRECTION check
  // ---------------------------------------------------------------------------
  const handleResurrectionCheck = useCallback(
    (roll: number) => {
      const logs: CombatLogEntry[] = [
        logEntry(cs.round, `🎲 Resurrection d10: ${roll}`, "ability"),
      ];
      if (roll === 1) {
        const fullHp = cs.monsterMaxHpList;
        logs.push(
          logEntry(
            cs.round,
            `💀 ${encounter.monster_name} RESURRECTS with full HP! (${fullHp.join("/")})`,
            "ability",
          ),
        );
        setCs((prev) => {
          deathKillRef.current = null;
          return startMonsterAttack(
            { ...prev, monsterHpList: [...fullHp], deathKill: null },
            logs,
          );
        });
      } else {
        logs.push(
          logEntry(
            cs.round,
            `${encounter.monster_name} stays dead. 🎉 Victory!`,
            "outcome",
          ),
        );
        setCs((prev) => ({
          ...prev,
          phase: "combat_over",
          outcome: "victory",
          log: [...prev.log, ...logs],
        }));
        recordKill();
        onCombatEnd("victory", encounter.monster_name);
        addToActionLog(`Victory! Defeated ${encounter.monster_name}.`, "info");
      }
    },
    [
      recordKill,
      cs.round,
      cs.monsterMaxHpList,
      encounter,
      onCombatEnd,
      addToActionLog,
      startMonsterAttack,
    ],
  );

  // ---------------------------------------------------------------------------
  // 7. Monster attack roll (d100)
  // ---------------------------------------------------------------------------
  const handleMonAtkRoll = useCallback(
    (roll: number) => {
      const target =
        monsterAtkBase +
        cs.monsterAttackBonus +
        (cs.darkMagicEffect === "dark_strike" ? 20 : 0) +
        (hasPack
          ? Math.max(0, cs.monsterHpList.filter((hp) => hp > 0).length - 1) * 5
          : 0);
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
        setCs((prev) => {
          // Check if more attacks remain
          const remaining = prev.monsterAttacksRemaining - 1;
          if (remaining > 0) {
            const nextTarget =
              monsterAtkBase +
              prev.monsterAttackBonus +
              (prev.darkMagicEffect === "dark_strike" ? 20 : 0) +
              (hasPack
                ? Math.max(
                    0,
                    prev.monsterHpList.filter((hp) => hp > 0).length - 1,
                  ) * 5
                : 0);
            return {
              ...prev,
              monsterAttacksRemaining: remaining,
              phase: "monster_attack_roll",
              log: [
                ...prev.log,
                ...logs,
                logEntry(
                  prev.round,
                  `⚔️ ${encounter.monster_name} attacks again! Roll d100. Target: ${nextTarget}.`,
                  "monster_attack",
                ),
              ],
            };
          }
          // Check WEB (skip if death blow — monster is already dead)
          if (
            hasWeb &&
            prev.monsterHpList.some((hp) => hp > 0) &&
            !prev.pendingDeathBlow
          ) {
            const webThr = adventurer.characteristics.dexterity + 20 + skillRank(adventurer, "Dodge");
            return {
              ...prev,
              monsterAttacksRemaining: 0,
              phase: "avoid_web_roll",
              log: [
                ...prev.log,
                ...logs,
                logEntry(
                  prev.round,
                  `🕸️ WEB — Roll d100 vs DEX+20 (${webThr}) or be caught in webs next round!`,
                  "ability",
                ),
              ],
            };
          }
          if (prev.pendingDeathBlow) {
            // Death blow miss — monster is defeated, go to victory
            recordKill();
            setTimeout(() => onCombatEnd("victory", encounter.monster_name), 0);
            return {
              ...prev,
              monsterAttacksRemaining: 0,
              phase: "combat_over",
              outcome: "victory",
              log: [
                ...prev.log,
                ...logs,
                logEntry(
                  prev.round,
                  `🎉 Victory! ${encounter.monster_name} finally falls!`,
                  "outcome",
                ),
              ],
            };
          }
          return {
            ...prev,
            monsterAttacksRemaining: 0,
            log: [...prev.log, ...logs],
          };
        });
        if (cs.monsterAttacksRemaining <= 1) {
          if (!hasWeb || !cs.monsterHpList.some((hp) => hp > 0)) {
            setTimeout(nextRound, 0);
          }
        }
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
      recordKill,
      cs.round,
      cs.monsterAttackBonus,
      cs.darkMagicEffect,
      cs.monsterHpList,
      cs.monsterAttacksRemaining,
      encounter.monster_name,
      monsterAtkBase,
      hasPack,
      hasWeb,
      adventurer,
      nextRound,
      onCombatEnd,
    ],
  );

  // ---------------------------------------------------------------------------
  // 7a. Monster damage d6
  // ---------------------------------------------------------------------------
  const handleMonDmgRoll = useCallback(
    (roll: number) => {
      // LARGE: d6 roll of 1 or 2 gets +2 bonus
      const effectiveRoll = hasLarge && roll <= 2 ? roll + 2 : roll;
      const largeBonusMsg =
        hasLarge && roll <= 2 ? ` (LARGE +2 → ${effectiveRoll})` : "";
      setCs((prev) => ({
        ...prev,
        phase: "monster_hit_location_roll",
        pendingMonDmgRoll: effectiveRoll,
        pendingNat1: roll === 1,
        log: [
          ...prev.log,
          logEntry(
            prev.round,
            `🎲 ${encounter.monster_name} damage d6: ${roll}${largeBonusMsg}. Roll d10 for hit location.`,
            "monster_attack",
          ),
        ],
      }));
    },
    [encounter.monster_name, hasLarge],
  );

  // ---------------------------------------------------------------------------
  // 7b. Monster hit location → calculate damage, apply nat-1 effects, check stun
  // ---------------------------------------------------------------------------

  // Helper to determine next phase after all monster-side effects for this attack
  const getPostDamagePhase = useCallback(
    (
      prev: CombatState,
      damageDealt: number,
      isNat1: boolean,
      skipStun: boolean,
      skipFire: boolean,
      skipFreeze: boolean,
    ): { phase: CombatPhase; logs: CombatLogEntry[] } => {
      const logs: CombatLogEntry[] = [];

      if (!skipStun && hasStun && damageDealt > 0) {
        const thr = adventurer.characteristics.strength - 15 + skillRank(adventurer, "Dodge");
        logs.push(
          logEntry(
            prev.round,
            `😵 STUN — Roll d100 vs STR-15 (${thr}) or lose next attack!`,
            "ability",
          ),
        );
        return { phase: "dazed_test_roll", logs };
      }

      if (!skipFire && hasFire && isNat1) {
        logs.push(
          logEntry(
            prev.round,
            `🔥 FIRE — Roll d100 vs DEX-5 (${adventurer.characteristics.dexterity - 5 + skillRank(adventurer, "Dodge")}) to avoid being set on fire!`,
            "ability",
          ),
        );
        return { phase: "avoid_fire_roll", logs };
      }

      if (!skipFreeze && hasFreeze && isNat1) {
        logs.push(
          logEntry(
            prev.round,
            `❄️ FREEZE — Roll d100 vs DEX (${adventurer.characteristics.dexterity + skillRank(adventurer, "Dodge")}) to avoid being frozen!`,
            "ability",
          ),
        );
        return { phase: "avoid_freeze_roll", logs };
      }

      // Check if more attacks remain
      const remaining = prev.monsterAttacksRemaining - 1;
      if (remaining > 0) {
        const target =
          monsterAtkBase +
          prev.monsterAttackBonus +
          (prev.darkMagicEffect === "dark_strike" ? 20 : 0) +
          (hasPack
            ? Math.max(
                0,
                prev.monsterHpList.filter((hp) => hp > 0).length - 1,
              ) * 5
            : 0);
        logs.push(
          logEntry(
            prev.round,
            `⚔️ ${encounter.monster_name} attacks again! Roll d100. Target: ${target}.`,
            "monster_attack",
          ),
        );
        return { phase: "monster_attack_roll", logs };
      }

      // WEB check at end of round (skip if death blow — monster is already dead)
      if (
        hasWeb &&
        prev.monsterHpList.some((hp) => hp > 0) &&
        !prev.pendingDeathBlow
      ) {
        const webThr = adventurer.characteristics.dexterity + 20 + skillRank(adventurer, "Dodge");
        logs.push(
          logEntry(
            prev.round,
            `🕸️ WEB — Roll d100 vs DEX+20 (${webThr}) or be caught in webs next round!`,
            "ability",
          ),
        );
        return { phase: "avoid_web_roll", logs };
      }

      if (prev.pendingDeathBlow) {
        // Death blow attack resolved — monster is defeated, go to victory
        logs.push(
          logEntry(
            prev.round,
            `🎉 Victory! ${encounter.monster_name} finally falls!`,
            "outcome",
          ),
        );
        return { phase: "combat_over", logs };
      }

      // "reaction_pending" is used as a sentinel here — caller must call nextRound()
      return { phase: "reaction_pending", logs };
    },
    [
      hasStun,
      hasFire,
      hasFreeze,
      hasWeb,
      hasPack,
      adventurer,
      encounter.monster_name,
      monsterAtkBase,
    ],
  );

  const handleMonLocRoll = useCallback(
    (roll: number) => {
      const loc = HIT_LOCATIONS[roll] ?? { name: "Unknown", modifier: 0 };
      const d6 = cs.pendingMonDmgRoll ?? 1;
      const isNat1 = cs.pendingNat1;
      const dmgMod =
        encounter.damage_value + (cs.darkMagicEffect === "evil_touch" ? 2 : 0);
      const rawDmg = d6 + dmgMod + loc.modifier;
      const armor =
        armorForHit(
          adventurer,
          loc.slot,
          hasDeathTouch,
          cs.frozenDefPenalty,
        ) + effMonDef;
      spendEffectsRef.current(["monster_def"]);
      const afterDef = Math.max(0, rawDmg - armor);
      const modStr = `d6(${d6}) + DMG(${dmgMod}) + ${loc.name}(${loc.modifier >= 0 ? "+" : ""}${loc.modifier}) - Armor(${armor}) = ${afterDef}`;

      const logs: CombatLogEntry[] = [
        logEntry(
          cs.round,
          `🎲 Hit location d10: ${roll} → ${loc.name} (${loc.modifier >= 0 ? "+" : ""}${loc.modifier})`,
          "monster_attack",
        ),
        logEntry(cs.round, `💥 ${modStr}`, "damage"),
        ...(roll === 8
          ? [
              logEntry(
                cs.round,
                `🎒 Belt Check — the blow strikes your belt. Use the Belt Items button to check whether a belt item is damaged.`,
                "system",
              ),
            ]
          : []),
      ];

      // REGENERATE: nat 1 → monster heals 2 HP
      let regenHpList: number[] | null = null;
      if (hasRegenerate && isNat1) {
        regenHpList = cs.monsterHpList.map((hp, i) => {
          const maxHp = cs.monsterMaxHpList[i] ?? hp;
          return Math.min(hp + 2, maxHp);
        });
        logs.push(
          logEntry(
            cs.round,
            `♻️ REGENERATE — ${encounter.monster_name} restores 2 HP! (${regenHpList.join("/")})`,
            "ability",
          ),
        );
      }

      // DISEASE/POISON auto-apply on nat 1
      let newDiseasePips = cs.diseasePips;
      let newPoisonPips = cs.poisonPips;
      if (isNat1) {
        if (hasDisease) {
          newDiseasePips++;
          logs.push(
            logEntry(
              cs.round,
              `☣️ DISEASE — You are infected! Shade 1 Disease pip on your Adventure Sheet. (Total: ${newDiseasePips})`,
              "ability",
            ),
          );
        }
        if (hasPoison) {
          newPoisonPips++;
          logs.push(
            logEntry(
              cs.round,
              `🐍 POISON — You are poisoned! Shade 1 Poison pip on your Adventure Sheet. (Total: ${newPoisonPips})`,
              "ability",
            ),
          );
        }
      }

      if (afterDef <= 0) {
        logs.push(
          logEntry(cs.round, `Your armor absorbed all damage!`, "damage"),
        );
        const { phase: nextPhase, logs: extraLogs } = getPostDamagePhase(
          {
            ...cs,
            monsterHpList: regenHpList ?? cs.monsterHpList,
            monsterAttacksRemaining: cs.monsterAttacksRemaining,
          },
          0,
          isNat1,
          false,
          false,
          false,
        );
        const newState: Partial<CombatState> = {
          pendingMonDmgRoll: null,
          pendingNat1: false,
          diseasePips: newDiseasePips,
          poisonPips: newPoisonPips,
          ...(regenHpList ? { monsterHpList: regenHpList } : {}),
          monsterAttacksRemaining:
            nextPhase === "monster_attack_roll"
              ? cs.monsterAttacksRemaining - 1
              : 0,
        };
        setCs((prev) => ({
          ...prev,
          ...newState,
          phase: nextPhase,
          outcome:
            nextPhase === "combat_over" && prev.pendingDeathBlow
              ? "victory"
              : prev.outcome,
          log: [...prev.log, ...logs, ...extraLogs],
        }));
        if (nextPhase === "combat_over" && cs.pendingDeathBlow) {
          recordKill();
          setTimeout(() => onCombatEnd("victory", encounter.monster_name), 0);
        }
        if (nextPhase === "reaction_pending") setTimeout(nextRound, 0);
        return;
      }

      const opts = getDeflectOptions(adventurer, loc.slot, [], afterDef);
      if (opts.length > 0) {
        logs.push(
          logEntry(
            cs.round,
            `You face ${afterDef} HP damage. Deflect to your gear? (shield: ½ pip per point; armor/weapon at the struck location: up to 2 points, 1 pip each)`,
            "damage",
          ),
        );
        setCs((prev) => ({
          ...prev,
          phase: "damage_deflection",
          pendingMonFinalDmg: afterDef,
          pendingMonHitLoc: loc.name,
          pendingHitSlot: loc.slot,
          deflectedSlots: [],
          pendingMonDmgRoll: null,
          pendingNat1: false,
          diseasePips: newDiseasePips,
          poisonPips: newPoisonPips,
          ...(regenHpList ? { monsterHpList: regenHpList } : {}),
          log: [...prev.log, ...logs],
        }));
        return;
      }

      // Apply HP damage directly
      const newHp = cs.adventurerHp - afterDef;
      const defeated = newHp <= 0;

      // Drain Life: monster restores HP equal to damage dealt
      let drainHpList = regenHpList ?? cs.monsterHpList;
      if (cs.darkMagicEffect === "drain_life" && afterDef > 0) {
        drainHpList = drainHpList.map((hp, i) => {
          const maxHp = cs.monsterMaxHpList[i] ?? hp;
          return Math.min(hp + afterDef, maxHp);
        });
        logs.push(
          logEntry(
            cs.round,
            `🩸 DRAIN LIFE — ${encounter.monster_name} restores ${afterDef} HP! (${drainHpList.join("/")})`,
            "ability",
          ),
        );
      }

      if (defeated) {
        logs.push(logEntry(cs.round, `☠️ You have been defeated!`, "outcome"));
        setCs((prev) => ({
          ...prev,
          adventurerHp: 0,
          phase: "combat_over",
          outcome: "defeat",
          pendingMonDmgRoll: null,
          pendingNat1: false,
          diseasePips: newDiseasePips,
          poisonPips: newPoisonPips,
          monsterHpList: drainHpList,
          log: [...prev.log, ...logs],
        }));
        patch(`/adventurers/${adventurer.id}/hp`, { adjustment: -afterDef })
          .then(onAdventurerUpdate)
          .catch(() => {});
        setTimeout(() => onCombatEnd("defeat", encounter.monster_name), 0);
        return;
      }

      const { phase: nextPhase, logs: extraLogs } = getPostDamagePhase(
        {
          ...cs,
          monsterHpList: drainHpList,
          monsterAttacksRemaining: cs.monsterAttacksRemaining,
        },
        afterDef,
        isNat1,
        false,
        false,
        false,
      );

      setCs((prev) => ({
        ...prev,
        adventurerHp: Math.max(0, newHp),
        phase: nextPhase,
        outcome:
          nextPhase === "combat_over" && prev.pendingDeathBlow
            ? "victory"
            : prev.outcome,
        pendingMonDmgRoll: null,
        pendingNat1: false,
        diseasePips: newDiseasePips,
        poisonPips: newPoisonPips,
        monsterHpList: drainHpList,
        monsterAttacksRemaining:
          nextPhase === "monster_attack_roll"
            ? cs.monsterAttacksRemaining - 1
            : 0,
        log: [...prev.log, ...logs, ...extraLogs],
      }));
      patch(`/adventurers/${adventurer.id}/hp`, { adjustment: -afterDef })
        .then(onAdventurerUpdate)
        .catch(() => {});
      if (nextPhase === "combat_over" && cs.pendingDeathBlow) {
        setTimeout(() => onCombatEnd("victory", encounter.monster_name), 0);
        recordKill();
      }
      if (nextPhase === "reaction_pending") setTimeout(nextRound, 0);
    },
    [
      recordKill,
      effMonDef,
      cs,
      hasDeathTouch,
      adventurer,
      encounter,
      hasRegenerate,
      hasDisease,
      hasPoison,
      getPostDamagePhase,
      nextRound,
      onAdventurerUpdate,
      onCombatEnd,
    ],
  );

  // ---------------------------------------------------------------------------
  // 8. Damage deflection (shared for all incoming damage phases)
  // ---------------------------------------------------------------------------
  const handleDeflect = useCallback(
    async (opt: DeflectOption) => {
      const damage = cs.pendingMonFinalDmg ?? 0;
      const remaining = Math.max(0, damage - opt.points);
      const newTracks = Math.min(opt.currentTracks + opt.pips, opt.maxTracks);
      const destroyed = newTracks >= opt.maxTracks;
      const msg = `🛡️ ${opt.name} deflects ${opt.points} HP: +${newTracks - opt.currentTracks} pip${newTracks - opt.currentTracks === 1 ? "" : "s"} (${newTracks}/${opt.maxTracks})${destroyed ? " — ITEM DESTROYED, remove from equipment!" : ""}${remaining > 0 ? ` — ${remaining} HP still incoming` : ""}`;

      if (remaining > 0) {
        // Damage left over: stay on this card so more items can deflect (or take the rest).
        setCs((prev) => ({
          ...prev,
          pendingMonFinalDmg: remaining,
          deflectedSlots: [...(prev.deflectedSlots ?? []), opt.slotKey],
          log: [...prev.log, logEntry(prev.round, msg, "escape")],
        }));
        try {
          await put(`/adventurers/${adventurer.id}`, {
            [opt.fieldKey]: newTracks,
          });
          onAdventurerUpdate();
        } catch {
          /* non-critical */
        }
        return;
      }

      // All damage deflected: if this was the monster's last attack, that is the victory.
      const wins =
        cs.pendingDeathBlow &&
        getPostDamagePhase(
          { ...cs },
          0,
          cs.pendingNat1 ?? false,
          false,
          false,
          false,
        ).phase === "combat_over";
      setCs((prev) => {
        const { phase: nextPhase, logs: extraLogs } = getPostDamagePhase(
          { ...prev, monsterAttacksRemaining: prev.monsterAttacksRemaining },
          0,
          prev.pendingNat1 ?? false,
          false,
          false,
          false,
        );
        return {
          ...prev,
          outcome:
            nextPhase === "combat_over" && prev.pendingDeathBlow
              ? "victory"
              : prev.outcome,
          phase:
            nextPhase === "reaction_pending" ? "reaction_pending" : nextPhase,
          pendingMonFinalDmg: null,
          pendingMonHitLoc: null,
          pendingHitSlot: null,
          deflectedSlots: [],
          monsterAttacksRemaining:
            nextPhase === "monster_attack_roll"
              ? prev.monsterAttacksRemaining - 1
              : 0,
          log: [...prev.log, logEntry(prev.round, msg, "escape"), ...extraLogs],
        };
      });
      if (wins) {
        recordKill();
        setTimeout(() => onCombatEnd("victory", encounter.monster_name), 0);
      }

      try {
        await put(`/adventurers/${adventurer.id}`, {
          [opt.fieldKey]: newTracks,
        });
        onAdventurerUpdate();
      } catch {
        /* non-critical */
      }

      // nextRound will be called if needed (check phase after setCs resolves)
      setTimeout(() => {
        setCs((current) => {
          if (current.phase === "reaction_pending") {
            setTimeout(nextRound, 0);
          }
          return current;
        });
      }, 0);
    },
    [
      recordKill,
      cs,
      adventurer.id,
      encounter,
      onCombatEnd,
      nextRound,
      onAdventurerUpdate,
      getPostDamagePhase,
    ],
  );

  const handleTakeDamage = useCallback(() => {
    const damage = cs.pendingMonFinalDmg ?? 0;
    const isDefeated = cs.adventurerHp - damage <= 0;

    // Drain Life
    let drainHpList = cs.monsterHpList;
    const drainLogs: CombatLogEntry[] = [];
    if (cs.darkMagicEffect === "drain_life" && damage > 0) {
      drainHpList = cs.monsterHpList.map((hp, i) => {
        const maxHp = cs.monsterMaxHpList[i] ?? hp;
        return Math.min(hp + damage, maxHp);
      });
      drainLogs.push(
        logEntry(
          cs.round,
          `🩸 DRAIN LIFE — ${encounter.monster_name} restores ${damage} HP! (${drainHpList.join("/")})`,
          "ability",
        ),
      );
    }

    if (isDefeated) {
      setCs((prev) => ({
        ...prev,
        adventurerHp: 0,
        pendingMonFinalDmg: null,
        pendingMonHitLoc: null,
        phase: "combat_over",
        outcome: "defeat",
        monsterHpList: drainHpList,
        log: [
          ...prev.log,
          ...drainLogs,
          logEntry(prev.round, `☠️ You have been defeated!`, "outcome"),
        ],
      }));
      patch(`/adventurers/${adventurer.id}/hp`, { adjustment: -damage })
        .then(onAdventurerUpdate)
        .catch(() => {});
      setTimeout(() => onCombatEnd("defeat", encounter.monster_name), 0);
      return;
    }

    const newHp = cs.adventurerHp - damage;
    // The monster's last attack has now resolved: that is the victory.
    const wins =
      cs.pendingDeathBlow &&
      getPostDamagePhase(
        { ...cs, monsterHpList: drainHpList },
        damage,
        cs.pendingNat1 ?? false,
        false,
        false,
        false,
      ).phase === "combat_over";
    setCs((prev) => {
      const { phase: nextPhase, logs: extraLogs } = getPostDamagePhase(
        {
          ...prev,
          monsterHpList: drainHpList,
          monsterAttacksRemaining: prev.monsterAttacksRemaining,
        },
        damage,
        prev.pendingNat1 ?? false,
        false,
        false,
        false,
      );
      return {
        ...prev,
        adventurerHp: Math.max(0, newHp),
        pendingMonFinalDmg: null,
        pendingMonHitLoc: null,
        phase: nextPhase,
        outcome:
          nextPhase === "combat_over" && prev.pendingDeathBlow
            ? "victory"
            : prev.outcome,
        monsterHpList: drainHpList,
        monsterAttacksRemaining:
          nextPhase === "monster_attack_roll"
            ? prev.monsterAttacksRemaining - 1
            : 0,
        log: [
          ...prev.log,
          logEntry(prev.round, `You take ${damage} HP damage.`, "damage"),
          ...drainLogs,
          ...extraLogs,
        ],
      };
    });
    patch(`/adventurers/${adventurer.id}/hp`, { adjustment: -damage })
      .then(onAdventurerUpdate)
      .catch(() => {});
    if (wins) {
      recordKill();
      setTimeout(() => onCombatEnd("victory", encounter.monster_name), 0);
    }
    setTimeout(() => {
      setCs((current) => {
        if (current.phase === "reaction_pending") setTimeout(nextRound, 0);
        return current;
      });
    }, 0);
  }, [
    recordKill,
    cs,
    adventurer.id,
    encounter.monster_name,
    nextRound,
    onAdventurerUpdate,
    onCombatEnd,
    getPostDamagePhase,
  ]);

  // ---------------------------------------------------------------------------
  // 9. STUN / FIRE / FREEZE / WEB tests
  // ---------------------------------------------------------------------------
  const handleDazedTestRoll = useCallback(
    (roll: number) => {
      const thr = adventurer.characteristics.strength - 15 + skillRank(adventurer, "Dodge");
      const ok = passesTest(roll, thr);
      spendEffectsRef.current(["stat_roll"]);
      const xp = buildPendingXP(roll, "strength", ["Dodge"], adventurer);
      const logs: CombatLogEntry[] = [
        logEntry(
          cs.round,
          `🎲 Dazed test: ${roll} vs STR-15 (${thr}) — ${ok ? "✓ SHRUGGED OFF" : "✗ STUNNED!"}`,
          "ability",
        ),
        ...(xp
          ? [
              logEntry(
                cs.round,
                `✨ Natural ≤10! Experience available.`,
                "ability",
              ),
            ]
          : []),
      ];
      if (!ok) {
        logs.push(
          logEntry(
            cs.round,
            `😵 You are stunned! Your next Attack, Attack Action and Escape are forfeited.`,
            "ability",
          ),
        );
      }

      setCs((prev) => {
        const { phase: nextPhase, logs: extraLogs } = getPostDamagePhase(
          prev,
          prev.pendingMonFinalDmg ?? 0,
          prev.pendingNat1 ?? false,
          true,
          false,
          false,
        );
        return {
          ...prev,
          phase: nextPhase,
          dazedNextRound: !ok || (prev.dazedNextRound ?? false), // stun forfeits next round's attack and escape
          pendingXP: xp,
          xpSkillAlloc: {},
          monsterAttacksRemaining:
            nextPhase === "monster_attack_roll"
              ? prev.monsterAttacksRemaining - 1
              : 0,
          log: [...prev.log, ...logs, ...extraLogs],
        };
      });
      setTimeout(() => {
        setCs((current) => {
          if (current.phase === "reaction_pending") setTimeout(nextRound, 0);
          return current;
        });
      }, 0);
    },
    [
      cs.round,
      adventurer,
      getPostDamagePhase,
      nextRound,
    ],
  );

  const handleAvoidFireRoll = useCallback(
    (roll: number) => {
      const thr = adventurer.characteristics.dexterity - 5 + skillRank(adventurer, "Dodge");
      const ok = passesTest(roll, thr);
      spendEffectsRef.current(["stat_roll"]);
      const xp = buildPendingXP(roll, "dexterity", ["Dodge"], adventurer);
      const logs: CombatLogEntry[] = [
        logEntry(
          cs.round,
          `🎲 Avoid Fire: ${roll} vs DEX-5 (${thr}) — ${ok ? "✓ DODGED" : "✗ ON FIRE! (-2 HP)"}`,
          "ability",
        ),
        ...(xp
          ? [
              logEntry(
                cs.round,
                `✨ Natural ≤10! Experience available.`,
                "ability",
              ),
            ]
          : []),
      ];
      let hpAdjust = 0;
      if (!ok) {
        hpAdjust = 2;
        const newHp = cs.adventurerHp - 2;
        const defeated = newHp <= 0;
        if (defeated) {
          logs.push(logEntry(cs.round, `☠️ The fire kills you!`, "outcome"));
          setCs((prev) => ({
            ...prev,
            adventurerHp: 0,
            phase: "combat_over",
            outcome: "defeat",
            log: [...prev.log, ...logs],
          }));
          patch(`/adventurers/${adventurer.id}/hp`, { adjustment: -2 })
            .then(onAdventurerUpdate)
            .catch(() => {});
          setTimeout(() => onCombatEnd("defeat", encounter.monster_name), 0);
          return;
        }
        logs.push(
          logEntry(
            cs.round,
            `🔥 You are on fire and lose 2 HP (now ${newHp}).`,
            "damage",
          ),
        );
      }

      setCs((prev) => {
        const updatedHp = ok ? prev.adventurerHp : prev.adventurerHp - 2;
        const { phase: nextPhase, logs: extraLogs } = getPostDamagePhase(
          prev,
          0,
          prev.pendingNat1 ?? false,
          true,
          true,
          false,
        );
        return {
          ...prev,
          adventurerHp: Math.max(0, updatedHp),
          phase: nextPhase,
          pendingXP: xp,
          xpSkillAlloc: {},
          monsterAttacksRemaining:
            nextPhase === "monster_attack_roll"
              ? prev.monsterAttacksRemaining - 1
              : 0,
          log: [...prev.log, ...logs, ...extraLogs],
        };
      });
      if (hpAdjust > 0)
        patch(`/adventurers/${adventurer.id}/hp`, { adjustment: -hpAdjust })
          .then(onAdventurerUpdate)
          .catch(() => {});
      setTimeout(() => {
        setCs((current) => {
          if (current.phase === "reaction_pending") setTimeout(nextRound, 0);
          return current;
        });
      }, 0);
    },
    [
      cs.round,
      cs.adventurerHp,
      adventurer,
      encounter.monster_name,
      getPostDamagePhase,
      nextRound,
      onAdventurerUpdate,
      onCombatEnd,
    ],
  );

  const handleAvoidFreezeRoll = useCallback(
    (roll: number) => {
      const thr = adventurer.characteristics.dexterity + skillRank(adventurer, "Dodge");
      const ok = passesTest(roll, thr);
      spendEffectsRef.current(["stat_roll"]);
      const xp = buildPendingXP(roll, "dexterity", ["Dodge"], adventurer);
      const logs: CombatLogEntry[] = [
        logEntry(
          cs.round,
          `🎲 Avoid Freeze: ${roll} vs DEX (${thr}) — ${ok ? "✓ DODGED" : "✗ FROZEN! (-1 HP, -2 DEF next round)"}`,
          "ability",
        ),
        ...(xp
          ? [
              logEntry(
                cs.round,
                `✨ Natural ≤10! Experience available.`,
                "ability",
              ),
            ]
          : []),
      ];
      let hpAdjust = 0;
      let freezePenalty = 0;
      if (!ok) {
        hpAdjust = 1;
        freezePenalty = 2;
        const newHp = cs.adventurerHp - 1;
        const defeated = newHp <= 0;
        if (defeated) {
          logs.push(logEntry(cs.round, `☠️ The freeze kills you!`, "outcome"));
          setCs((prev) => ({
            ...prev,
            adventurerHp: 0,
            phase: "combat_over",
            outcome: "defeat",
            log: [...prev.log, ...logs],
          }));
          patch(`/adventurers/${adventurer.id}/hp`, { adjustment: -1 })
            .then(onAdventurerUpdate)
            .catch(() => {});
          setTimeout(() => onCombatEnd("defeat", encounter.monster_name), 0);
          return;
        }
        logs.push(
          logEntry(
            cs.round,
            `❄️ You are frozen! Lose 1 HP and suffer -2 DEF next round (now ${newHp} HP).`,
            "damage",
          ),
        );
      }

      setCs((prev) => {
        const updatedHp = ok ? prev.adventurerHp : prev.adventurerHp - 1;
        const { phase: nextPhase, logs: extraLogs } = getPostDamagePhase(
          prev,
          0,
          prev.pendingNat1 ?? false,
          true,
          true,
          true,
        );
        return {
          ...prev,
          adventurerHp: Math.max(0, updatedHp),
          phase: nextPhase,
          webBlockNextRound: prev.webBlockNextRound,
          frozenDefPenalty: freezePenalty,
          pendingXP: xp,
          xpSkillAlloc: {},
          monsterAttacksRemaining:
            nextPhase === "monster_attack_roll"
              ? prev.monsterAttacksRemaining - 1
              : 0,
          log: [...prev.log, ...logs, ...extraLogs],
        };
      });
      if (hpAdjust > 0)
        patch(`/adventurers/${adventurer.id}/hp`, { adjustment: -hpAdjust })
          .then(onAdventurerUpdate)
          .catch(() => {});
      setTimeout(() => {
        setCs((current) => {
          if (current.phase === "reaction_pending") setTimeout(nextRound, 0);
          return current;
        });
      }, 0);
    },
    [
      cs.round,
      cs.adventurerHp,
      adventurer,
      encounter.monster_name,
      getPostDamagePhase,
      nextRound,
      onAdventurerUpdate,
      onCombatEnd,
    ],
  );

  const handleAvoidWebRoll = useCallback(
    (roll: number) => {
      const thr = adventurer.characteristics.dexterity + 20 + skillRank(adventurer, "Dodge");
      const ok = passesTest(roll, thr);
      spendEffectsRef.current(["stat_roll"]);
      const xp = buildPendingXP(roll, "dexterity", ["Dodge"], adventurer);
      const logs: CombatLogEntry[] = [
        logEntry(
          cs.round,
          `🎲 Avoid Web: ${roll} vs DEX+20 (${thr}) — ${ok ? "✓ FREE" : "✗ CAUGHT! (cannot attack/escape next round)"}`,
          "ability",
        ),
        ...(xp
          ? [
              logEntry(
                cs.round,
                `✨ Natural ≤10! Experience available.`,
                "ability",
              ),
            ]
          : []),
      ];
      if (!ok) {
        logs.push(
          logEntry(
            cs.round,
            `🕸️ You are caught in webs! Your attack and escape options are forfeited next round.`,
            "ability",
          ),
        );
      }
      setCs((prev) => ({
        ...prev,
        webBlockNextRound: !ok,
        phase: "reaction_pending", // signal nextRound
        pendingXP: xp,
        xpSkillAlloc: {},
        log: [...prev.log, ...logs],
      }));
      setTimeout(nextRound, 0);
    },
    [cs.round, adventurer, nextRound],
  );

  // ---------------------------------------------------------------------------
  // Experience track claim handlers
  // ---------------------------------------------------------------------------

  /**
   * Claim XP by adding a pip to the characteristic track.
   * If star is shaded → 2 pips instead of 1.
   * If the track completes (reaches 10) → +5 to characteristic, reset track.
   */
  // ---------------------------------------------------------------------------
  // Auto-resolve: when on, every pure dice-roll phase rolls itself a moment after it
  // appears, using the same handlers the Roll buttons call. The player is only stopped
  // for real decisions (action choice, fight/escape, Perfect Aim, damage deflection,
  // Life Save, Change Items, monster-escape choice), after which the round carries on.
  // ---------------------------------------------------------------------------
  const [autoResolve, setAutoResolve] = useState<boolean>(() => {
    try {
      return localStorage.getItem("combat-auto-resolve") !== "false";
    } catch {
      return true;
    }
  });
  const toggleAutoResolve = useCallback((on: boolean) => {
    setAutoResolve(on);
    try {
      localStorage.setItem("combat-auto-resolve", String(on));
    } catch {
      /* ignore */
    }
  }, []);

  const autoRollers: Partial<Record<CombatPhase, () => void>> = {
    surprise_test_roll: () => handleSurpriseRoll(genD100()),
    surprise_free_atk_roll: () => handleSurpriseFreeAtkRoll(genD100()),
    surprise_free_atk_dmg_roll: () => handleSurpriseFreeAtkDmgRoll(genD6()),
    surprise_free_atk_loc_roll: () => handleSurpriseFreeAtkLocRoll(genD10()),
    dark_magic_roll: () => handleDarkMagicRoll(genD10()),
    fear_test_roll: () => handleFearRoll(genD100()),
    reaction_pending: () => handleReactionRoll(genD10()),
    monster_escape_kill_roll: () => handleKillRoll(genD100()),
    monster_escape_block_roll: () => handleBlockRoll(genD100()),
    adventurer_escape_roll: () => handleAdvEscapeRoll(genD100()),
    adventurer_attack_roll: () => handleAdvAtkRoll(genD100()),
    adventurer_damage_roll: () => handleAdvDmgRoll(genD6()),
    adventurer_mighty_blow_roll: () => handleMightyBlowRoll(genD6()),
    adventurer_hit_location_roll: () => handleAdvLocRoll(genD10()),
    resurrection_check: () => handleResurrectionCheck(genD10()),
    monster_attack_roll: () => handleMonAtkRoll(genD100()),
    monster_damage_roll: () => handleMonDmgRoll(genD6()),
    monster_hit_location_roll: () => handleMonLocRoll(genD10()),
    dazed_test_roll: () => handleDazedTestRoll(genD100()),
    avoid_fire_roll: () => handleAvoidFireRoll(genD100()),
    avoid_freeze_roll: () => handleAvoidFreezeRoll(genD100()),
    avoid_web_roll: () => handleAvoidWebRoll(genD100()),
  };
  // Always call the handlers from the latest render (they close over current state).
  const autoRollersRef = useRef(autoRollers);
  useEffect(() => {
    autoRollersRef.current = autoRollers;
  });
  // Safety net: a stuck phase can never auto-roll forever.
  const autoStepsRef = useRef(0);
  useEffect(() => {
    if (!autoResolve) return;
    if (!autoRollersRef.current[cs.phase]) {
      autoStepsRef.current = 0; // stopped at a decision (or the fight ended)
      return;
    }
    if (autoStepsRef.current >= 60) return;
    const timer = setTimeout(() => {
      autoStepsRef.current += 1;
      autoRollersRef.current[cs.phase]?.();
    }, 120);
    return () => clearTimeout(timer);
  }, [autoResolve, cs.phase, cs.log.length]);

  // When the fight ends, hand the final log to the page. GamePlayPage closes this panel the
  // moment combat ends, but keeps the log on screen until the player dismisses it. (React flushes
  // this effect before the panel unmounts, so the snapshot is always the complete log.)
  const onFinishedRef = useRef(onFinished);
  useEffect(() => {
    onFinishedRef.current = onFinished;
  });
  useEffect(() => {
    if (cs.phase !== "combat_over" || !cs.outcome) return;
    onFinishedRef.current?.({
      monsterName: encounter.monster_name,
      outcome: cs.outcome,
      round: cs.round,
      log: cs.log,
    });
  }, [cs.phase, cs.outcome, cs.round, cs.log, encounter.monster_name]);

  const handleClaimCharXP = useCallback(async () => {
    if (!cs.pendingXP) return;
    const {
      characteristic,
      charTracks: currentTracks,
      charStarShaded: starShaded,
    } = cs.pendingXP;
    const pipsToAdd = starShaded ? 2 : 1;
    const newTracks = currentTracks + pipsToAdd;
    const completed = newTracks >= XP_PIPS_PER_TRACK;

    // Current characteristic value (cap check)
    const currentValue = charValue(characteristic, adventurer);
    const canLevel = currentValue < CHAR_MAX_VALUE;

    const finalTracks = completed ? newTracks - XP_PIPS_PER_TRACK : newTracks;
    const newValue = completed && canLevel ? currentValue + 5 : currentValue;

    const msg =
      completed && canLevel
        ? `✨ ${characteristic.toUpperCase()} track complete! +5 ${characteristic.toUpperCase()} (now ${newValue}). Track reset.`
        : completed
          ? `✨ ${characteristic.toUpperCase()} track filled but already at max (${CHAR_MAX_VALUE}). Track reset.`
          : `✨ +${pipsToAdd} pip${pipsToAdd > 1 ? "s" : ""}${starShaded ? " (★ doubled)" : ""} on ${characteristic.toUpperCase()} track (${finalTracks}/${XP_PIPS_PER_TRACK}).`;

    setCs((prev) => ({
      ...prev,
      pendingXP: null,
      xpSkillAlloc: {},
      log: [...prev.log, logEntry(prev.round, msg, "ability")],
    }));

    try {
      const charUpdate: Record<string, number> = {
        [`${characteristic}_experience_tracks`]: Math.min(
          finalTracks,
          XP_PIPS_PER_TRACK,
        ),
      };
      if (completed && canLevel) {
        charUpdate[characteristic] = newValue;
      }
      await put(`/adventurers/${adventurer.id}`, {
        characteristics: charUpdate,
      });
      onAdventurerUpdate();
    } catch {
      /* non-critical */
    }
  }, [cs.pendingXP, adventurer, onAdventurerUpdate]);

  /**
   * Allocate one XP token to a skill (interactive, before committing).
   * Player gets 2 tokens total; each token counts as 1 pip (2 if star shaded for that skill).
   */
  const handleAllocSkillToken = useCallback(
    (skillName: string) => {
      if (!cs.pendingXP) return;
      const tokensUsed = Object.values(cs.xpSkillAlloc).reduce(
        (a, b) => a + b,
        0,
      );
      if (tokensUsed >= 2) return; // all tokens used
      setCs((prev) => ({
        ...prev,
        xpSkillAlloc: {
          ...prev.xpSkillAlloc,
          [skillName]: (prev.xpSkillAlloc[skillName] ?? 0) + 1,
        },
      }));
    },
    [cs.pendingXP, cs.xpSkillAlloc],
  );

  const handleDeallocSkillToken = useCallback((skillName: string) => {
    setCs((prev) => {
      const current = prev.xpSkillAlloc[skillName] ?? 0;
      if (current <= 0) return prev;
      const next = { ...prev.xpSkillAlloc, [skillName]: current - 1 };
      if (next[skillName] === 0) delete next[skillName];
      return { ...prev, xpSkillAlloc: next };
    });
  }, []);

  /**
   * Commit the skill XP allocation — apply tokens to tracks, handle completions.
   */
  const handleCommitSkillXP = useCallback(async () => {
    if (!cs.pendingXP) return;
    const alloc = cs.xpSkillAlloc;
    const totalTokens = Object.values(alloc).reduce((a, b) => a + b, 0);
    if (totalTokens === 0) {
      // Dismiss without claiming
      setCs((prev) => ({ ...prev, pendingXP: null, xpSkillAlloc: {} }));
      return;
    }

    const skillUpdates: Array<{
      skill: string;
      experience_tracks: number;
      rank?: number;
    }> = [];
    const logMessages: string[] = [];

    for (const [skillName, tokens] of Object.entries(alloc)) {
      if (tokens === 0) continue;
      const skillInfo = cs.pendingXP!.skills.find((s) => s.name === skillName);
      const starShaded = skillInfo?.starShaded ?? false;
      const pipsToAdd = tokens * (starShaded ? 2 : 1);
      const currentTracks = skillInfo?.tracks ?? 0;
      const newTracks = currentTracks + pipsToAdd;
      const completed = newTracks >= XP_PIPS_PER_TRACK;

      // Look up current rank
      const currentRank =
        adventurer.skills?.find(
          (s) => s.skill.toLowerCase() === skillName.toLowerCase(),
        )?.rank ?? 0;
      const canLevel = currentRank < SKILL_MAX_VALUE;
      const finalTracks = completed ? newTracks - XP_PIPS_PER_TRACK : newTracks;
      const newRank = completed && canLevel ? currentRank + 5 : currentRank;

      skillUpdates.push({
        skill: skillName,
        experience_tracks: Math.min(finalTracks, XP_PIPS_PER_TRACK),
        rank: newRank,
      });

      if (completed && canLevel) {
        logMessages.push(
          `✨ ${skillName} track complete! +5 ${skillName} (now ${newRank}). Track reset.`,
        );
      } else if (completed) {
        logMessages.push(
          `✨ ${skillName} track filled but already at max (+${SKILL_MAX_VALUE}). Track reset.`,
        );
      } else {
        logMessages.push(
          `✨ +${pipsToAdd} pip${pipsToAdd > 1 ? "s" : ""}${starShaded ? " (★ doubled)" : ""} on ${skillName} track (${finalTracks}/${XP_PIPS_PER_TRACK}).`,
        );
      }
    }

    const newLogs = logMessages.map((m) => logEntry(cs.round, m, "ability"));
    setCs((prev) => ({
      ...prev,
      pendingXP: null,
      xpSkillAlloc: {},
      log: [...prev.log, ...newLogs],
    }));

    try {
      await put(`/adventurers/${adventurer.id}`, { skills: skillUpdates });
      onAdventurerUpdate();
    } catch {
      /* non-critical */
    }
  }, [cs.pendingXP, cs.xpSkillAlloc, cs.round, adventurer, onAdventurerUpdate]);

  /** Dismiss XP opportunity without claiming */
  const handleDismissXP = useCallback(() => {
    setCs((prev) => ({ ...prev, pendingXP: null, xpSkillAlloc: {} }));
  }, []);

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------
  const monHpDisplay = cs.monsterHpList.map((h) => Math.max(0, h)).join("/");
  const maxAdvHp = adventurer.characteristics.health_points;

  // Pre-computed modifier values shown on action buttons
  const surpriseThr = adventurer.characteristics.intelligence - 10 + skillRank(adventurer, "Aware");
  const fearThr = adventurer.characteristics.intelligence - 10 + skillRank(adventurer, "Bravery");
  const strMinus10 = adventurer.characteristics.strength - 10 + skillRank(adventurer, "Escape");
  const strMinus15 = adventurer.characteristics.strength - 15 + skillRank(adventurer, "Dodge");
  const dexMinus10 = adventurer.characteristics.dexterity - 10 + skillRank(adventurer, "Escape");
  const dexMinus5 = adventurer.characteristics.dexterity - 5 + skillRank(adventurer, "Dodge");
  const dexFreeze = adventurer.characteristics.dexterity + skillRank(adventurer, "Dodge");
  const dexPlus20 = adventurer.characteristics.dexterity + 20 + skillRank(adventurer, "Dodge");
  // Live monster count used for PACK bonus display
  const liveMonsters = cs.monsterHpList.filter((h) => h > 0).length;
  // Full monster attack target for the current state (includes all bonuses)
  const monsterAtkTarget =
    monsterAtkBase +
    cs.monsterAttackBonus +
    (cs.darkMagicEffect === "dark_strike" ? 20 : 0) +
    (hasPack ? Math.max(0, liveMonsters - 1) * 5 : 0);
  // Monster attack target for the surprise free-attack (no reaction bonus yet)
  const surpriseFreeAtkTarget =
    monsterAtkBase + (hasPack ? Math.max(0, liveMonsters - 1) * 5 : 0);
  // Perfect Aim: pre-resolve both location rolls for the choice card
  const perfectAimFirstLoc =
    cs.perfectAimFirstLocRoll !== null
      ? (HIT_LOCATIONS[cs.perfectAimFirstLocRoll] ?? {
          name: "Unknown",
          modifier: 0,
        })
      : null;
  const perfectAimSecondLoc =
    cs.perfectAimSecondLocRoll !== null
      ? (HIT_LOCATIONS[cs.perfectAimSecondLocRoll] ?? {
          name: "Unknown",
          modifier: 0,
        })
      : null;

  // Notes describing all active modifiers on the monster's attack
  const monsterAtkNotes: string[] = [
    `Base ATK: ${monsterAtkBase}`,
    ...(cs.monsterAttackBonus > 0
      ? [`+${cs.monsterAttackBonus} reaction bonus`]
      : []),
    ...(cs.darkMagicEffect === "dark_strike" ? ["+20 Dark Strike"] : []),
    ...(hasPack && liveMonsters > 1
      ? [`+${(liveMonsters - 1) * 5} PACK (${liveMonsters} alive)`]
      : []),
  ];

  const logColors = LOG_COLORS;

  // Active ability badges for current round
  const activeBadges: string[] = [];
  if (cs.darkMagicEffect === "dark_strike")
    activeBadges.push("⚔️ Dark Strike (+20 AV)");
  if (cs.darkMagicEffect === "shadowy_cloak")
    activeBadges.push("🌑 Shadowy Cloak (+4 DEF)");
  if (cs.darkMagicEffect === "evil_touch")
    activeBadges.push("💀 Evil Touch (+2 DMG)");
  if (cs.darkMagicEffect === "drain_life") activeBadges.push("🩸 Drain Life");
  if (cs.fearFailed) activeBadges.push("😨 Feared (no attack)");
  if (cs.webBlockedThisRound) activeBadges.push("🕸️ Web Bound");
  if (cs.dazedThisRound) activeBadges.push("😵 Stunned");
  if (cs.dazedNextRound) activeBadges.push("😵 Stunned next round");
  if (cs.frozenDefPenalty > 0)
    activeBadges.push(`❄️ Frozen (-${cs.frozenDefPenalty} DEF)`);
  if (flyApplies) activeBadges.push("🦅 Fly (-10 ATK)");
  if (hasPhase) activeBadges.push("👻 Phase (-10 ATK)");
  if (hasDeathTouch) activeBadges.push("💀 Death Touch (-2 DEF)");

  return (
    <AutoRollContext.Provider value={autoResolve}>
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
        <label
          style={{
            color: "rgba(255,255,255,0.9)",
            fontSize: "0.78rem",
            display: "inline-flex",
            alignItems: "center",
            gap: "0.3rem",
            cursor: "pointer",
          }}
          title="Roll attacks, damage, hit locations and tests automatically; only stop for real choices"
        >
          <input
            type="checkbox"
            checked={autoResolve}
            onChange={(e) => toggleAutoResolve(e.target.checked)}
          />
          Auto-resolve rounds
        </label>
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

      {/* Active ability badges */}
      {activeBadges.length > 0 && (
        <div
          style={{
            padding: "0.4rem 0.75rem",
            display: "flex",
            flexWrap: "wrap",
            gap: "0.4rem",
            borderBottom: "1px solid var(--border-light)",
            background: "rgba(155,89,182,0.05)",
          }}
        >
          {activeBadges.map((b) => (
            <span
              key={b}
              style={{
                fontSize: "0.72rem",
                padding: "2px 7px",
                borderRadius: "10px",
                background: "rgba(155,89,182,0.15)",
                color: "#9b59b6",
                fontWeight: 600,
              }}
            >
              {b}
            </span>
          ))}
        </div>
      )}

      {/* Status tracks */}
      {(cs.diseasePips > 0 || cs.poisonPips > 0) && (
        <div
          style={{
            padding: "0.3rem 0.75rem",
            display: "flex",
            gap: "1rem",
            borderBottom: "1px solid var(--border-light)",
            fontSize: "0.75rem",
          }}
        >
          {cs.diseasePips > 0 && (
            <span style={{ color: "#e67e22" }}>
              ☣️ Disease Pips: {cs.diseasePips} (shade on Adventure Sheet)
            </span>
          )}
          {cs.poisonPips > 0 && (
            <span style={{ color: "#27ae60" }}>
              🐍 Poison Pips: {cs.poisonPips} (shade on Adventure Sheet)
            </span>
          )}
        </div>
      )}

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

      {/* ── Last-round recap (auto-resolve): what the previous round did, at the next choice ── */}
      {autoResolve &&
        cs.prevRoundLogEnd !== undefined &&
        (cs.phase === "adventurer_action_choice" ||
          cs.phase === "adventurer_escape_decision" ||
          cs.phase === "monster_escape_decision") &&
        (() => {
          const lines = cs.log
            .slice(cs.prevRoundLogStart ?? 0, cs.prevRoundLogEnd)
            // Drop the prompts ("Roll d100…", "Do you want to…"); keep results.
            .filter(
              (e) =>
                !/^(Roll (a )?d\d+|Do you want to|You choose to fight|Hit! Roll d|.+ attacks\. Roll d\d+)/i.test(
                  e.message,
                ),
            );
          if (!lines.length) return null;
          return (
            <details
              open
              style={{
                margin: "0.5rem 1rem 0",
                border: "1px solid var(--border-light)",
                borderRadius: "8px",
                background: "var(--surface-raised)",
              }}
            >
              <summary
                style={{
                  cursor: "pointer",
                  padding: "0.35rem 0.75rem",
                  fontSize: "0.8rem",
                  fontWeight: 700,
                  color: "var(--text-h)",
                }}
              >
                📜 Last round (Round {cs.round - 1})
              </summary>
              <div
                style={{
                  maxHeight: "150px",
                  overflowY: "auto",
                  padding: "0 0.75rem 0.5rem",
                  display: "flex",
                  flexDirection: "column",
                  gap: "2px",
                }}
              >
                {lines.map((e) => (
                  <div
                    key={e.id}
                    style={{
                      fontSize: "0.78rem",
                      color: logColors[e.type] ?? "var(--text-h)",
                    }}
                  >
                    {e.message}
                  </div>
                ))}
              </div>
            </details>
          );
        })()}

      {/* ── Action area — each phase renders its own roll or decision card ── */}
      {cs.phase !== "combat_over" && (
        <div
          style={{
            padding: "0.75rem 1rem",
            display: "flex",
            flexDirection: "column",
            gap: "0.75rem",
          }}
        >
          {/* ── SURPRISE TEST ── */}
          {cs.phase === "surprise_test_roll" && (
            <RollCard
              icon="⚠️"
              title="Surprise Test"
              detail={`Roll d100 vs INT-10 (+Aware) — target ≤ ${surpriseThr}`}
              note="Pass: proceed normally. Fail: monster attacks before the round begins."
              accentColor="#e67e22"
              onRoll={() => handleSurpriseRoll(genD100())}
              dieLabel="Roll d100"
            />
          )}

          {/* ── SURPRISE FREE ATTACK SEQUENCE ── */}
          {cs.phase === "surprise_free_atk_roll" && (
            <RollCard
              icon="💥"
              title="Monster Surprise Attack"
              detail={`Roll d100 — Monster ATK target ≤ ${surpriseFreeAtkTarget}`}
              note={`Base: ${monsterAtkBase}${hasPack && liveMonsters > 1 ? ` +${(liveMonsters - 1) * 5} PACK` : ""}`}
              accentColor="var(--health)"
              onRoll={() => handleSurpriseFreeAtkRoll(genD100())}
              dieLabel="Roll d100 — Monster Attacks"
            />
          )}
          {cs.phase === "surprise_free_atk_dmg_roll" && (
            <RollCard
              icon="💥"
              title="Surprise Attack Damage"
              detail="Roll d6 — damage roll for the free surprise attack"
              accentColor="var(--health)"
              onRoll={() => handleSurpriseFreeAtkDmgRoll(genD6())}
              dieLabel="Roll d6 — Damage"
            />
          )}
          {cs.phase === "surprise_free_atk_loc_roll" && (
            <RollCard
              icon="🎯"
              title="Surprise Hit Location"
              detail="Roll d10 — where did the surprise attack land?"
              note={HIT_LOCATION_NOTE}
              accentColor="var(--health)"
              onRoll={() => handleSurpriseFreeAtkLocRoll(genD10())}
              dieLabel="Roll d10 — Hit Location"
            />
          )}

          {/* ── DARK MAGIC ── */}
          {cs.phase === "dark_magic_roll" && (
            <RollCard
              icon="🔮"
              title="Dark Magic"
              detail="Roll d10 — determines the monster's spell effect this round"
              note="1–2 Dark Strike (+20 ATK) · 3–4 Shadowy Cloak (+4 DEF) · 5–6 Evil Touch (+2 DMG) · 7–8 Drain Life · 9–10 Death Bolt (−2 HP)"
              accentColor="#9b59b6"
              onRoll={() => handleDarkMagicRoll(genD10())}
              dieLabel="Roll d10 — Dark Magic"
            />
          )}

          {/* ── FEAR TEST ── */}
          {cs.phase === "fear_test_roll" && (
            <RollCard
              icon="😨"
              title="Fear Test"
              detail={`Roll d100 vs INT-10 (+Bravery) — target ≤ ${fearThr}`}
              note="Pass: proceed normally. Fail: gripped by fear — your attack is forfeited this round."
              accentColor="#9b59b6"
              onRoll={() => handleFearRoll(genD100())}
              dieLabel="Roll d100 — Fear Test"
            />
          )}

          {/* ── MONSTER REACTION ── */}
          {cs.phase === "reaction_pending" && (
            <RollCard
              icon="👹"
              title={`${encounter.monster_name} — Reaction`}
              detail="Roll d10 to determine the monster's reaction this round"
              note="1 +10 ATK (if <½ HP) · 2 +5 ATK (if <½ HP) · 3–7 Normal attack · 8 Escape (if <½ HP) · 9 Escape (if damaged last round) · 10 Always escape"
              accentColor="var(--health)"
              onRoll={() => handleReactionRoll(genD10())}
              dieLabel="Roll d10 — Monster Reaction"
            />
          )}

          {/* ── MONSTER ESCAPE DECISION ── */}
          {cs.phase === "monster_escape_decision" && (
            <DecisionCard
              icon="🏃"
              title={`${encounter.monster_name} is Attempting to Escape!`}
              accentColor="var(--health)"
            >
              <div
                style={{ fontSize: "0.82rem", color: "var(--text-secondary)" }}
              >
                Choose your response — let it go, kill it before it flees, or
                physically block it.
              </div>
              <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                <button
                  className="game-button"
                  style={{ fontSize: "0.82rem" }}
                  onClick={handleEscapeAllow}
                >
                  ✓ Allow Escape
                </button>
                <button
                  className="game-button primary"
                  style={{ fontSize: "0.82rem" }}
                  onClick={() => {
                    handleEscapeKillChoice();
                  }}
                >
                  ⚔️ Attempt Kill — d100 vs ATK {advAtk}
                </button>
                <button
                  className="game-button primary"
                  style={{ fontSize: "0.82rem" }}
                  onClick={() => {
                    handleEscapeBlockChoice();
                  }}
                >
                  🛡️ Block Escape — d100 vs STR-10 = {strMinus10}
                </button>
              </div>
            </DecisionCard>
          )}

          {/* ── KILL ROLL (monster escape) ── */}
          {cs.phase === "monster_escape_kill_roll" && (
            <RollCard
              icon="⚔️"
              title="Kill Attempt"
              detail={`Roll d100 vs your ATK — target ≤ ${advAtk}`}
              note={`Hit: roll d6 for instant damage${advWpnDmg > 0 ? ` (+${advWpnDmg} weapon)` : ""}. Miss: monster escapes.`}
              accentColor="var(--accent)"
              onRoll={() => handleKillRoll(genD100())}
              dieLabel="Roll d100 — Kill Attempt"
            />
          )}

          {/* ── BLOCK ESCAPE ROLL ── */}
          {cs.phase === "monster_escape_block_roll" && (
            <RollCard
              icon="🛡️"
              title="Block Escape"
              detail={`Roll d100 vs STR-10 (+Escape) — target ≤ ${strMinus10}`}
              note="Pass: monster must keep fighting but skips its attack this round. Fail: it escapes."
              accentColor="var(--accent)"
              onRoll={() => handleBlockRoll(genD100())}
              dieLabel="Roll d100 — Block Escape"
            />
          )}

          {/* ── ADVENTURER ESCAPE DECISION ── */}
          {cs.phase === "adventurer_escape_decision" && (
            <DecisionCard
              icon="🧭"
              title="Your Turn — Fight or Flee?"
              accentColor="var(--accent)"
            >
              {cs.fearFailed && (
                <div style={{ fontSize: "0.8rem", color: "#9b59b6" }}>
                  😨 Fear grips you — if you stay and fight, your attack is
                  forfeited this round.
                </div>
              )}
              {isUnarmed && (
                <div style={{ fontSize: "0.8rem", color: "var(--health)" }}>
                  🗡️ You have no weapon equipped. There is no unarmed combat — you
                  must flee.
                </div>
              )}
              {cs.webBlockedThisRound && (
                <div style={{ fontSize: "0.8rem", color: "#9b59b6" }}>
                  🕸️ Web-bound — you cannot attack or attempt to escape this
                  round.
                </div>
              )}
              <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                {!cs.webBlockedThisRound && (
                  <button
                    className="game-button primary"
                    style={{ fontSize: "0.82rem" }}
                    onClick={() => handleAdvEscapeDecision(true)}
                  >
                    🏃 Attempt Escape — d100 vs DEX-10 = {dexMinus10}
                  </button>
                )}
                {!isUnarmed && (
                <button
                  className="game-button"
                  style={{ fontSize: "0.82rem" }}
                  onClick={() => handleAdvEscapeDecision(false)}
                >
                  {cs.fearFailed
                    ? "😨 Cower (skip attack)"
                    : "⚔️ Continue Fighting"}
                </button>
                )}
              </div>
            </DecisionCard>
          )}

          {/* ── ADVENTURER ESCAPE ROLL ── */}
          {cs.phase === "adventurer_escape_roll" && (
            <RollCard
              icon="🏃"
              title="Escape Attempt"
              detail={`Roll d100 vs DEX-10 — target ≤ ${dexMinus10}`}
              note="Pass: you escape — monster returns to the area. Fail: −2 HP and the monster attacks."
              accentColor="var(--dex-color)"
              onRoll={() => handleAdvEscapeRoll(genD100())}
              dieLabel="Roll d100 — Escape"
            />
          )}

          {/* ── ADVENTURER ACTION CHOICE ── */}
          {cs.phase === "adventurer_action_choice" && (
            <DecisionCard
              icon="⚔️"
              title="Your Action"
              accentColor="var(--accent)"
            >
              <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                {!cs.fearFailed && !cs.webBlockedThisRound && (
                  <button
                    className="game-button primary"
                    style={{ fontSize: "0.82rem" }}
                    onClick={handleAttackAction}
                  >
                    ⚔️ Attack — d100 vs ATK {advAtk}
                  </button>
                )}
                {!cs.fearFailed && !cs.webBlockedThisRound && (
                  <button
                    className="game-button"
                    style={{ fontSize: "0.82rem" }}
                    onClick={handleOpenChangeItems}
                  >
                    🔄 Change Equipped Items
                  </button>
                )}
                {adventurer.belt_items.map((bi) => (
                  <span
                    key={bi.id}
                    style={{ display: "inline-flex", alignItems: "center" }}
                  >
                    <button
                      className="game-button"
                      style={{ fontSize: "0.82rem" }}
                      onClick={() => handleUseBeltItem(bi.id, bi.item_name)}
                    >
                      🎒 {bi.item_name} (d10 {bi.d10_range})
                    </button>
                    <ItemInfo name={bi.item_name} />
                  </span>
                ))}
                {(cs.fearFailed || cs.webBlockedThisRound) && (
                  <span
                    style={{
                      fontSize: "0.82rem",
                      color: "#9b59b6",
                      alignSelf: "center",
                    }}
                  >
                    {cs.webBlockedThisRound
                      ? "🕸️ Web-bound — attack forfeited this round"
                      : "😨 Feared — attack forfeited this round"}
                  </span>
                )}
              </div>
            </DecisionCard>
          )}

          {/* ── ADVENTURER ATTACK ROLL ── */}
          {cs.phase === "adventurer_attack_roll" && (
            <RollCard
              icon="⚔️"
              title="Your Attack"
              detail={`Roll d100 vs your ATK — target ≤ ${advAtk}`}
              note={[
                `Base: ${advAtkBase}`,
                flyApplies ? "−10 FLY" : null,
                hasPhase ? "−10 PHASE" : null,
                advWpnDmg > 0 ? `weapon +${advWpnDmg} DMG on hit` : null,
              ]
                .filter(Boolean)
                .join(" · ")}
              accentColor="var(--accent)"
              onRoll={() => handleAdvAtkRoll(genD100())}
              dieLabel="Roll d100 — Attack"
            />
          )}

          {/* ── ADVENTURER DAMAGE ROLL ── */}
          {cs.phase === "adventurer_damage_roll" && (
            <RollCard
              icon="💥"
              title="Your Damage"
              detail={`Roll d6 for damage${advWpnDmg > 0 ? ` (+${advWpnDmg} weapon bonus)` : ""}`}
              note={
                hasMightyBlow
                  ? "Rolling a 6 triggers Mighty Blow — you'll roll another d6 and add it (and keep rolling on each 6)!"
                  : undefined
              }
              accentColor="var(--accent)"
              onRoll={() => handleAdvDmgRoll(genD6())}
              dieLabel="Roll d6 — Damage"
            />
          )}

          {/* ── MIGHTY BLOW BONUS d6 ── */}
          {cs.phase === "adventurer_mighty_blow_roll" && (
            <RollCard
              icon="💪"
              title="Mighty Blow!"
              detail={`Rolled a 6 — roll a bonus d6 and add it (first roll: ${cs.pendingAdvDmgRoll ?? 0})`}
              note="Mighty Blow (STR primary ability): a natural 6 on the damage die earns a second d6."
              accentColor="var(--accent)"
              onRoll={() => handleMightyBlowRoll(genD6())}
              dieLabel="Roll d6 — Mighty Blow Bonus"
            />
          )}

          {/* ── ADVENTURER HIT LOCATION ── */}
          {cs.phase === "adventurer_hit_location_roll" && (
            <RollCard
              icon="🎯"
              title="Hit Location"
              detail={`Roll d10 — where did you hit ${encounter.monster_name}?`}
              note={HIT_LOCATION_NOTE}
              accentColor="var(--accent)"
              onRoll={() => handleAdvLocRoll(genD10())}
              dieLabel="Roll d10 — Hit Location"
            />
          )}

          {/* ── PERFECT AIM — CHOOSE HIT LOCATION ── */}
          {cs.phase === "perfect_aim_choice" && perfectAimFirstLoc !== null && (
            <DecisionCard
              icon="✨"
              title="Perfect Aim — Choose Hit Location"
              accentColor="var(--dex-color)"
            >
              {perfectAimSecondLoc === null ? (
                // Only the first roll has been made — offer to keep it or roll again
                <>
                  <div
                    style={{
                      fontSize: "0.85rem",
                      fontWeight: 600,
                      color: "var(--text-h)",
                    }}
                  >
                    First roll: {cs.perfectAimFirstLocRoll} →{" "}
                    {perfectAimFirstLoc.name} (
                    {perfectAimFirstLoc.modifier >= 0 ? "+" : ""}
                    {perfectAimFirstLoc.modifier})
                  </div>
                  <div
                    style={{
                      fontSize: "0.78rem",
                      color: "var(--text-secondary)",
                    }}
                  >
                    Accept this location, or use your Perfect Aim ability to
                    roll a second location and choose between the two.
                  </div>
                  <div
                    style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}
                  >
                    <button
                      className="game-button primary"
                      style={{ fontSize: "0.82rem" }}
                      onClick={() =>
                        handleAdvLocRoll(cs.perfectAimFirstLocRoll!)
                      }
                    >
                      ✓ Use This: {perfectAimFirstLoc.name} (
                      {perfectAimFirstLoc.modifier >= 0 ? "+" : ""}
                      {perfectAimFirstLoc.modifier})
                    </button>
                    <button
                      className="game-button"
                      style={{ fontSize: "0.82rem" }}
                      onClick={() => handlePerfectAimSecondRoll(genD10())}
                    >
                      🎲 Roll Second Location (d10)
                    </button>
                  </div>
                </>
              ) : (
                // Both rolls available — player picks which location to apply
                <>
                  <div
                    style={{
                      fontSize: "0.78rem",
                      color: "var(--text-secondary)",
                    }}
                  >
                    Choose which hit location to use for your damage
                    calculation:
                  </div>
                  <div
                    style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}
                  >
                    <button
                      className="game-button primary"
                      style={{ fontSize: "0.82rem" }}
                      onClick={() =>
                        handleAdvLocRoll(cs.perfectAimFirstLocRoll!)
                      }
                    >
                      Use First: {cs.perfectAimFirstLocRoll} →{" "}
                      {perfectAimFirstLoc.name} (
                      {perfectAimFirstLoc.modifier >= 0 ? "+" : ""}
                      {perfectAimFirstLoc.modifier})
                    </button>
                    <button
                      className="game-button primary"
                      style={{ fontSize: "0.82rem" }}
                      onClick={() =>
                        handleAdvLocRoll(cs.perfectAimSecondLocRoll!)
                      }
                    >
                      Use Second: {cs.perfectAimSecondLocRoll} →{" "}
                      {perfectAimSecondLoc.name} (
                      {perfectAimSecondLoc.modifier >= 0 ? "+" : ""}
                      {perfectAimSecondLoc.modifier})
                    </button>
                  </div>
                </>
              )}
            </DecisionCard>
          )}

          {/* ── RESURRECTION CHECK ── */}
          {cs.phase === "resurrection_check" && (
            <RollCard
              icon="💀"
              title="Resurrection Check"
              detail={`${encounter.monster_name} has RESURRECTION! Roll d10 — a 1 means it revives with full HP.`}
              accentColor="#9b59b6"
              onRoll={() => handleResurrectionCheck(genD10())}
              dieLabel="Roll d10 — Resurrection"
            />
          )}

          {/* ── MONSTER ATTACK ROLL ── */}
          {cs.phase === "monster_attack_roll" && (
            <RollCard
              icon="👹"
              title={`${encounter.monster_name} Attacks`}
              detail={`Roll d100 — Monster ATK target ≤ ${monsterAtkTarget}`}
              note={monsterAtkNotes.join(" · ")}
              accentColor="var(--health)"
              onRoll={() => handleMonAtkRoll(genD100())}
              dieLabel="Roll d100 — Monster Attacks"
            />
          )}

          {/* ── MONSTER DAMAGE ROLL ── */}
          {cs.phase === "monster_damage_roll" && (
            <RollCard
              icon="💥"
              title="Monster Damage"
              detail={`Roll d6 — ${encounter.monster_name} damage${hasLarge ? " (LARGE: d6 1–2 gets +2)" : ""}`}
              note={[
                `+${encounter.damage_value} base DMG`,
                cs.darkMagicEffect === "evil_touch" ? "+2 Evil Touch" : null,
                "− armor worn at the struck location",
              ]
                .filter(Boolean)
                .join(" · ")}
              accentColor="var(--health)"
              onRoll={() => handleMonDmgRoll(genD6())}
              dieLabel="Roll d6 — Monster Damage"
            />
          )}

          {/* ── MONSTER HIT LOCATION ── */}
          {cs.phase === "monster_hit_location_roll" && (
            <RollCard
              icon="🎯"
              title="Monster Hit Location"
              detail="Roll d10 — where did the monster hit you?"
              note={HIT_LOCATION_NOTE}
              accentColor="var(--health)"
              onRoll={() => handleMonLocRoll(genD10())}
              dieLabel="Roll d10 — Hit Location"
            />
          )}

          {/* ── STUN TEST ── */}
          {cs.phase === "dazed_test_roll" && (
            <RollCard
              icon="😵"
              title="Stun Test"
              detail={`Roll d100 vs STR-15 (+Dodge) — target ≤ ${strMinus15}`}
              note="Pass: shrug off the blow. Fail: stunned — your next attack is forfeited."
              accentColor="#e67e22"
              onRoll={() => handleDazedTestRoll(genD100())}
              dieLabel="Roll d100 — Stun Test"
            />
          )}

          {/* ── AVOID FIRE ── */}
          {cs.phase === "avoid_fire_roll" && (
            <RollCard
              icon="🔥"
              title="Avoid Fire"
              detail={`Roll d100 vs DEX-5 (+Dodge) — target ≤ ${dexMinus5}`}
              note="Pass: dodge the flames. Fail: −2 HP from burning."
              accentColor="#e67e22"
              onRoll={() => handleAvoidFireRoll(genD100())}
              dieLabel="Roll d100 — Avoid Fire"
            />
          )}

          {/* ── AVOID FREEZE ── */}
          {cs.phase === "avoid_freeze_roll" && (
            <RollCard
              icon="❄️"
              title="Avoid Freeze"
              detail={`Roll d100 vs DEX (+Dodge) — target ≤ ${dexFreeze}`}
              note="Pass: shook it off. Fail: −1 HP and −2 DEF next round."
              accentColor="#3498db"
              onRoll={() => handleAvoidFreezeRoll(genD100())}
              dieLabel="Roll d100 — Avoid Freeze"
            />
          )}

          {/* ── AVOID WEB ── */}
          {cs.phase === "avoid_web_roll" && (
            <RollCard
              icon="🕸️"
              title="Avoid Web"
              detail={`Roll d100 vs DEX+20 (+Dodge) — target ≤ ${dexPlus20}`}
              note="Pass: you break free. Fail: web-bound next round — cannot attack or escape."
              accentColor="#8e44ad"
              onRoll={() => handleAvoidWebRoll(genD100())}
              dieLabel="Roll d100 — Avoid Web"
            />
          )}

          {/* ── CHANGE EQUIPPED ITEMS ── */}
          {cs.phase === "change_items" && (
            <DecisionCard
              icon="🔄"
              title="Change Equipped Items"
              accentColor="var(--accent)"
            >
              <ChangeEquippedItemsCard
                adventurerId={adventurer.id}
                mainHand={adventurer.armor_main_hand}
                offHand={adventurer.armor_off_hand}
                beltItems={adventurer.belt_items}
                onDone={handleChangeItemsDone}
                onCancel={handleCancelChangeItems}
              />
            </DecisionCard>
          )}

          {/* ── LIFE POINT: CHEAT DEATH ── */}
          {cs.phase === "life_save" && (
            <DecisionCard
              icon="❤️"
              title="You Have Fallen!"
              accentColor="var(--health)"
            >
              <div
                style={{ fontSize: "0.78rem", color: "var(--text-secondary)" }}
              >
                Spend a Life point to cheat death: all lost HP is restored and
                Disease/Poison pips are removed, and the fight continues.
                You have {adventurer.life ?? 0} Life.
              </div>
              <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                <button
                  className="game-button primary"
                  style={{ fontSize: "0.82rem" }}
                  onClick={handleSpendLife}
                >
                  ❤️ Spend a Life Point
                </button>
                <button
                  className="game-button"
                  style={{ fontSize: "0.82rem" }}
                  onClick={handleAcceptDeath}
                >
                  ☠️ Accept Defeat
                </button>
              </div>
            </DecisionCard>
          )}

          {/* ── DAMAGE DEFLECTION ── */}
          {cs.phase === "damage_deflection" &&
            cs.pendingMonFinalDmg !== null && (
              <DecisionCard
                icon="🛡️"
                title={`Incoming: ${cs.pendingMonFinalDmg} HP Damage${cs.pendingMonHitLoc ? ` (${cs.pendingMonHitLoc})` : ""}`}
                accentColor="var(--health)"
              >
                <div
                  style={{
                    fontSize: "0.78rem",
                    color: "var(--text-secondary)",
                  }}
                >
                  Deflect damage to your gear (each item once per hit): a
                  shield absorbs up to its S value from any hit at ½ pip per
                  point; armor or a weapon at the struck location absorbs up to
                  2 points at 1 pip per point.
                  {hasDeathTouch && (
                    <span style={{ color: "#9b59b6" }}>
                      {" "}
                      ⚠️ Death Touch: armor counts as A0 against this hit.
                    </span>
                  )}
                </div>
                <div
                  style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}
                >
                  <button
                    className="game-button"
                    style={{ fontSize: "0.82rem" }}
                    onClick={handleTakeDamage}
                  >
                    💔 Take {cs.pendingMonFinalDmg} HP Damage
                  </button>
                  {getDeflectOptions(
                    adventurer,
                    cs.pendingHitSlot,
                    cs.deflectedSlots ?? [],
                    cs.pendingMonFinalDmg,
                  ).map((opt) => {
                    const wouldDestroy =
                      opt.currentTracks + opt.pips >= opt.maxTracks;
                    return (
                      <button
                        key={opt.fieldKey}
                        className="game-button primary"
                        style={{ fontSize: "0.82rem" }}
                        onClick={() => handleDeflect(opt)}
                      >
                        🛡️ {opt.name} (absorb {opt.points} HP, +{opt.pips}{" "}
                        {opt.pips === 1 ? "pip" : "pips"} — {opt.currentTracks}/
                        {opt.maxTracks}
                        {wouldDestroy ? " ⚠️ DESTROYED" : ""})
                      </button>
                    );
                  })}
                </div>
              </DecisionCard>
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

      {/* ── Experience Gain Panel ──────────────────────────────────────────── */}
      {cs.pendingXP && (
        <div
          style={{
            margin: "0.5rem",
            padding: "0.75rem 1rem",
            border: "2px solid #f39c12",
            borderRadius: "8px",
            background: "rgba(243,156,18,0.06)",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: "0.5rem",
            }}
          >
            <span
              style={{ fontWeight: 700, fontSize: "0.9rem", color: "#f39c12" }}
            >
              ✨ Natural ≤10 — Claim Experience
            </span>
            <button
              className="game-button"
              style={{ fontSize: "0.72rem", padding: "2px 8px" }}
              onClick={handleDismissXP}
            >
              Skip
            </button>
          </div>

          {/* OPTION A — Characteristic pip */}
          <div style={{ marginBottom: "0.5rem" }}>
            <div
              style={{
                fontSize: "0.78rem",
                color: "var(--text-secondary)",
                marginBottom: "0.3rem",
              }}
            >
              Option A —{" "}
              {cs.pendingXP.charStarShaded ? "2 pips (★ doubled)" : "1 pip"} on{" "}
              <strong>{cs.pendingXP.characteristic.toUpperCase()}</strong> track
              ({cs.pendingXP.charTracks}/{XP_PIPS_PER_TRACK}
              {cs.pendingXP.charStarShaded ? " ★" : ""})
              {charValue(cs.pendingXP.characteristic, adventurer) >=
                CHAR_MAX_VALUE && (
                <span style={{ color: "var(--health)", marginLeft: "0.3rem" }}>
                  [at max {CHAR_MAX_VALUE}]
                </span>
              )}
            </div>
            <button
              className="game-button primary"
              style={{ fontSize: "0.8rem" }}
              onClick={handleClaimCharXP}
              disabled={
                charValue(cs.pendingXP.characteristic, adventurer) >=
                CHAR_MAX_VALUE
              }
            >
              +{cs.pendingXP.charStarShaded ? 2 : 1} pip
              {cs.pendingXP.charStarShaded ? "s" : ""} →{" "}
              {cs.pendingXP.characteristic.toUpperCase()}
            </button>
          </div>

          {/* OPTION B — Skill pips (only shown if there are skills) */}
          {cs.pendingXP.skills.length > 0 && (
            <div>
              <div
                style={{
                  fontSize: "0.78rem",
                  color: "var(--text-secondary)",
                  marginBottom: "0.3rem",
                }}
              >
                Option B — Distribute 2 tokens across skills
                {Object.keys(cs.xpSkillAlloc).length > 0 && (
                  <span style={{ color: "#f39c12", marginLeft: "0.4rem" }}>
                    ({Object.values(cs.xpSkillAlloc).reduce((a, b) => a + b, 0)}
                    /2 tokens placed)
                  </span>
                )}
              </div>
              <div
                style={{
                  display: "flex",
                  gap: "0.4rem",
                  flexWrap: "wrap",
                  marginBottom: "0.4rem",
                }}
              >
                {cs.pendingXP.skills.map((s) => {
                  const allocated = cs.xpSkillAlloc[s.name] ?? 0;
                  const tokensUsed = Object.values(cs.xpSkillAlloc).reduce(
                    (a, b) => a + b,
                    0,
                  );
                  const pipsIfAdded = s.starShaded ? 2 : 1;
                  const currentRankForSkill =
                    adventurer.skills?.find(
                      (sk) => sk.skill.toLowerCase() === s.name.toLowerCase(),
                    )?.rank ?? 0;
                  const atMax = currentRankForSkill >= SKILL_MAX_VALUE;
                  return (
                    <div
                      key={s.name}
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        gap: "2px",
                      }}
                    >
                      <div
                        style={{
                          fontSize: "0.7rem",
                          color: "var(--text-secondary)",
                        }}
                      >
                        {s.name}
                        {s.starShaded ? " ★" : ""}
                        <br />
                        <span style={{ color: "#f39c12" }}>
                          {s.tracks}/{XP_PIPS_PER_TRACK}
                        </span>
                        {atMax && (
                          <span style={{ color: "var(--health)" }}> max</span>
                        )}
                      </div>
                      <div style={{ display: "flex", gap: "3px" }}>
                        <button
                          className="game-button"
                          style={{ fontSize: "0.72rem", padding: "2px 6px" }}
                          disabled={tokensUsed >= 2 || atMax}
                          onClick={() => handleAllocSkillToken(s.name)}
                        >
                          +{pipsIfAdded}
                        </button>
                        {allocated > 0 && (
                          <button
                            className="game-button"
                            style={{ fontSize: "0.72rem", padding: "2px 6px" }}
                            onClick={() => handleDeallocSkillToken(s.name)}
                          >
                            ↩
                          </button>
                        )}
                      </div>
                      {allocated > 0 && (
                        <span style={{ fontSize: "0.68rem", color: "#f39c12" }}>
                          +{allocated * pipsIfAdded} pip
                          {allocated * pipsIfAdded > 1 ? "s" : ""}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
              {Object.values(cs.xpSkillAlloc).reduce((a, b) => a + b, 0) >
                0 && (
                <button
                  className="game-button primary"
                  style={{ fontSize: "0.8rem" }}
                  onClick={handleCommitSkillXP}
                >
                  Claim Skill XP
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
    </AutoRollContext.Provider>
  );
};
