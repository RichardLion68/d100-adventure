"""
Combat Engine Module

Centralized combat logic implementation following D100 combat rules:
- Adventurer always attacks first each round
- Monster attacks even if killed in the same round
- Monster reaction checked at start of each round (escape decision point)
- Escape decision resolved before normal combat (monster first, then adventurer)
- Combat log for UI display

Escape Rules:
  Adventurer escape: DEX - 10 test. Success = monster removed + added to area.
                     Failure = -2HP, skip to step 5 (monster attacks).
  Monster escape (adventurer response options):
    Allow      = monster removed, combat ends
    Attempt Kill = d100 <= applicable characteristic (STR/DEX by weapon)
                   Hit: apply damage - monster.defense_value
                     - monster HP <= 0: monster killed
                     - monster HP > 0:  monster escapes
                   Miss: monster escapes automatically
    Block Escape = STR - 10 test.
                   Success = monster remains, combat continues from step 4
                   Failure = monster removed
"""

from dataclasses import dataclass, field
from typing import List, Dict, Optional, Any
from enum import Enum
import random
import math


# ---------------------------------------------------------------------------
# Hit location table  (d10 roll → name, damage modifier)
# ---------------------------------------------------------------------------

HIT_LOCATION_TABLE: Dict[int, tuple] = {
    1:  ("Head",       +3),
    2:  ("Neck",       +2),
    3:  ("Right Arm",  +1),
    4:  ("Left Arm",   +1),
    5:  ("Right Hand",  0),
    6:  ("Left Hand",   0),
    7:  ("Torso",       0),
    8:  ("Waist",       0),
    9:  ("Right Leg",  -1),
    10: ("Left Leg",   -1),
}


# ---------------------------------------------------------------------------
# Standalone helper functions
# ---------------------------------------------------------------------------

def evaluate_monster_reaction(
    raw_roll: int,
    damaged_last_round: bool = False,
    at_half_hp: bool = False,
) -> Dict[str, Any]:
    """
    Full d10 monster reaction table.
    Returns: {escapes: bool, bonus_attack: int, description: str}
    """
    if raw_roll == 10:
        return {"escapes": True, "bonus_attack": 0,
                "description": f"Rolled {raw_roll}: Monster will Escape!"}
    if raw_roll == 9:
        if damaged_last_round:
            return {"escapes": True, "bonus_attack": 0,
                    "description": f"Rolled {raw_roll}: Monster was damaged last round — Escape!"}
        return {"escapes": False, "bonus_attack": 0,
                "description": f"Rolled {raw_roll}: Monster attacks as normal"}
    if raw_roll == 8:
        if at_half_hp:
            return {"escapes": True, "bonus_attack": 0,
                    "description": f"Rolled {raw_roll}: Monster at half HP — Escape!"}
        return {"escapes": False, "bonus_attack": 0,
                "description": f"Rolled {raw_roll}: Monster attacks as normal"}
    if 3 <= raw_roll <= 7:
        return {"escapes": False, "bonus_attack": 0,
                "description": f"Rolled {raw_roll}: Monster attacks as normal"}
    if raw_roll == 2:
        if at_half_hp:
            return {"escapes": False, "bonus_attack": 5,
                    "description": f"Rolled {raw_roll}: Monster at half HP — gains +5 to Attack Value!"}
        return {"escapes": False, "bonus_attack": 0,
                "description": f"Rolled {raw_roll}: Monster attacks as normal"}
    # raw_roll == 1
    if at_half_hp:
        return {"escapes": False, "bonus_attack": 10,
                "description": f"Rolled {raw_roll}: Monster at half HP — gains +10 to Attack Value!"}
    return {"escapes": False, "bonus_attack": 0,
            "description": f"Rolled {raw_roll}: Monster attacks as normal"}


def apply_damage_to_pack(damage: int, hp_list: List[int]) -> Dict[str, Any]:
    """
    Apply damage to a Pack of monsters (highest HP first).
    Returns updated hp_list, per-target breakdown, and overflow.
    """
    order = sorted(range(len(hp_list)), key=lambda i: -hp_list[i])
    updated = list(hp_list)
    remaining = damage
    targets_hit = []

    for i in order:
        if remaining <= 0:
            break
        dealt = min(remaining, updated[i])
        updated[i] -= dealt
        remaining -= dealt
        targets_hit.append({"index": i, "damage": dealt, "hp_remaining": updated[i]})

    return {
        "updated_hp": updated,
        "targets_hit": targets_hit,
        "all_dead": all(hp <= 0 for hp in updated),
        "overflow": remaining,
    }


def calculate_deflection_tracks(deflected_damage: int) -> int:
    """Half of deflected damage rounded up = damage tracks added to armor."""
    return math.ceil(deflected_damage / 2)


def get_hit_location(d10_roll: int) -> Dict[str, Any]:
    """Return hit location name and damage modifier for a d10 roll."""
    name, modifier = HIT_LOCATION_TABLE.get(d10_roll, ("Unknown", 0))
    return {"name": name, "modifier": modifier, "roll": d10_roll}


# ---------------------------------------------------------------------------
# Enums
# ---------------------------------------------------------------------------

class CombatStatus(str, Enum):
    ACTIVE = "active"
    VICTORY = "victory"
    DEFEAT = "defeat"
    ESCAPED = "escaped"           # adventurer successfully escaped
    MONSTER_ESCAPED = "monster_escaped"  # monster got away


class EscapePhase(str, Enum):
    """
    Tracks where in the escape sub-flow we currently are.
    None / absent means no escape in progress.
    """
    MONSTER_ESCAPING = "monster_escaping"        # awaiting adventurer decision
    KILL_ATTEMPT_PENDING = "kill_attempt_pending" # adventurer chose kill, needs roll
    BLOCK_ESCAPE_PENDING = "block_escape_pending" # adventurer chose block, needs roll
    ADVENTURER_ESCAPING = "adventurer_escaping"   # adventurer's turn to try escape


class AdventurerEscapeDecision(str, Enum):
    ALLOW = "allow"
    KILL = "kill"
    BLOCK = "block"


class CombatLogType(str, Enum):
    SYSTEM = "system"
    REACTION = "reaction"
    ESCAPE = "escape"
    PLAYER_ATTACK = "player_attack"
    MONSTER_ATTACK = "monster_attack"
    DAMAGE = "damage"
    OUTCOME = "outcome"


# ---------------------------------------------------------------------------
# Data classes
# ---------------------------------------------------------------------------

@dataclass
class CombatLogEntry:
    type: CombatLogType
    message: str
    data: Dict[str, Any] = field(default_factory=dict)
    round: int = 0


@dataclass
class Combatant:
    id: str
    name: str
    health: int
    max_health: int
    attack: int          # adventurer: STR or DEX value; monster: attack_value
    defense: int         # adventurer: derived total; monster: defense_value
    damage: str          # monster: damage_value; adventurer: weapon damage modifier
    abilities: List[str] = field(default_factory=list)


@dataclass
class MonsterReactionResult:
    """
    Returned by the monster reaction check at the start of each round.
    """
    escapes_attempted: bool
    raw: int             # the raw d10 roll
    description: str     # human-readable text for the action log
    bonus_attack: int = 0  # +5 or +10 added to monster ATK when at half HP


@dataclass
class EscapeState:
    """
    Tracks all in-progress escape sub-flow state for a single round.
    Reset to None at the start of each new round.
    """
    phase: EscapePhase
    adventurer_decision: Optional[AdventurerEscapeDecision] = None
    roll_result: Optional[int] = None      # the d100 roll made in this phase
    threshold: Optional[int] = None        # the target the roll was checked against
    pending_hp_loss: int = 0               # accumulated HP to persist at round end


@dataclass
class CombatState:
    id: str
    round: int = 1
    status: CombatStatus = CombatStatus.ACTIVE
    adventurer: Combatant = None
    monster: Combatant = None
    log: List[CombatLogEntry] = field(default_factory=list)
    escape: Optional[EscapeState] = None   # None = no escape in progress this round
    last_d100_roll: Optional[int] = None

    # Weapon type governs which stat is used for kill-attempt hit check
    # Set at combat creation from equipped weapon; defaults to "melee" -> STR
    weapon_type: str = "melee"             # "melee" | "ranged"

    # Raw adventurer characteristics — needed for escape threshold calculations
    adventurer_strength: int = 0
    adventurer_dexterity: int = 0

    def add_log(self, entry: CombatLogEntry) -> None:
        entry.round = self.round
        self.log.append(entry)

    @property
    def escape_in_progress(self) -> bool:
        return self.escape is not None

    @property
    def kill_attempt_stat(self) -> int:
        """Stat used for the hit check when adventurer attempts to kill an escaping monster."""
        return (
            self.adventurer_dexterity
            if self.weapon_type == "ranged"
            else self.adventurer_strength
        )


# ---------------------------------------------------------------------------
# Combat Engine
# ---------------------------------------------------------------------------

class CombatEngine:
    """
    Core Combat Engine implementing D100 combat rules.

    Round structure
    ───────────────
    1. Monster reaction check  → may trigger escape sub-flow (monster first)
       a. Monster escaping?    → adventurer decides: allow / kill / block
       b. Resolution of that decision (may need a roll)
    2. Adventurer escape check → if monster did NOT escape, offer adventurer escape
       a. Adventurer decides:  continue / escape
       b. If escape: DEX-10 roll → success or -2HP + step 5
    3. Normal attack resolution (if no escape ended the round)
    4. Monster counter-attack  (ALWAYS fires, even if monster is at 0 HP)
    5. End-of-round HP persistence + end-condition check
    """

    def __init__(self, state: CombatState):
        self.state = state

    # ------------------------------------------------------------------
    # Dice
    # ------------------------------------------------------------------

    def roll_d100(self) -> int:
        roll = random.randint(1, 100)
        self.state.last_d100_roll = roll
        return roll

    # ------------------------------------------------------------------
    # Round start
    # ------------------------------------------------------------------

    def start_new_round(self) -> None:
        """
        Increment round counter, clear previous escape state, log round start.
        Call check_monster_reaction() immediately after.
        """
        self.state.round += 1
        self.state.escape = None

        self.state.add_log(CombatLogEntry(
            type=CombatLogType.SYSTEM,
            message=f"⚔️ Round {self.state.round} begins",
            data={"round": self.state.round}
        ))

    # ------------------------------------------------------------------
    # Step 1 — Monster reaction
    # ------------------------------------------------------------------

    def check_monster_reaction(self, reaction: MonsterReactionResult) -> None:
        """
        Consume the MonsterReactionResult from the d10 reaction check.
        Uses full reaction table including bonus_attack cases.
        If the monster attempts to escape, open the escape sub-flow.
        If not, offer the adventurer an escape decision.
        """
        self.state.add_log(CombatLogEntry(
            type=CombatLogType.REACTION,
            message=reaction.description,
            data={
                "raw": reaction.raw,
                "escapes_attempted": reaction.escapes_attempted,
                "bonus_attack": reaction.bonus_attack,
            }
        ))

        if reaction.escapes_attempted:
            self.state.escape = EscapeState(phase=EscapePhase.MONSTER_ESCAPING)
            self.state.add_log(CombatLogEntry(
                type=CombatLogType.ESCAPE,
                message=f"⚠️ {self.state.monster.name} is attempting to escape! "
                        f"Choose your response.",
                data={"phase": EscapePhase.MONSTER_ESCAPING}
            ))
        else:
            if reaction.bonus_attack > 0:
                self.state.add_log(CombatLogEntry(
                    type=CombatLogType.REACTION,
                    message=f"⚡ {self.state.monster.name} gains +{reaction.bonus_attack} to its Attack Value this round!",
                    data={"bonus_attack": reaction.bonus_attack}
                ))
            self.open_adventurer_escape_decision()

    # ------------------------------------------------------------------
    # Step 1a — Adventurer responds to monster escape attempt
    # ------------------------------------------------------------------

    def resolve_adventurer_response_to_monster_escape(
        self,
        decision: AdventurerEscapeDecision,
        d100_roll: Optional[int] = None,
    ) -> None:
        """
        Handle the adventurer's decision when the monster tries to escape.

        ALLOW  — no roll needed; monster is removed immediately.
        KILL   — requires a d100 roll (pass d100_roll).
                 Hit check: roll <= kill_attempt_stat (STR or DEX by weapon)
                 If hit: apply (monster.damage - monster.defense) damage to monster
                   monster HP <= 0 → VICTORY
                   monster HP >  0 → MONSTER_ESCAPED
                 If miss: MONSTER_ESCAPED
        BLOCK  — requires a d100 roll (pass d100_roll).
                 Threshold: STR - 10
                 Success → monster stays, combat continues from step 4
                 Failure → MONSTER_ESCAPED
        """
        if not self.state.escape or self.state.escape.phase != EscapePhase.MONSTER_ESCAPING:
            raise ValueError("No monster escape in progress.")

        self.state.escape.adventurer_decision = decision

        if decision == AdventurerEscapeDecision.ALLOW:
            self._monster_escapes("You allowed the monster to escape.")
            return

        if d100_roll is None:
            raise ValueError(f"d100_roll is required for decision '{decision}'.")

        self.state.escape.roll_result = d100_roll

        if decision == AdventurerEscapeDecision.KILL:
            self._resolve_kill_attempt(d100_roll)

        elif decision == AdventurerEscapeDecision.BLOCK:
            self._resolve_block_escape(d100_roll)

    def _resolve_kill_attempt(self, roll: int) -> None:
        stat = self.state.kill_attempt_stat
        stat_label = "DEX" if self.state.weapon_type == "ranged" else "STR"
        self.state.escape.threshold = stat

        is_hit = roll <= stat

        self.state.add_log(CombatLogEntry(
            type=CombatLogType.ESCAPE,
            message=(
                f"Kill attempt: rolled {roll} vs {stat_label} {stat} — "
                f"{'✓ HIT' if is_hit else '✗ MISS'}"
            ),
            data={"roll": roll, "threshold": stat, "hit": is_hit}
        ))

        if not is_hit:
            self._monster_escapes(f"Your attack missed — {self.state.monster.name} escapes.")
            return

        # Apply damage: raw monster damage minus monster's own defense value
        raw_damage = self._parse_damage(self.state.monster.damage)
        actual_damage = max(0, raw_damage - self.state.monster.defense)
        self.state.monster.health -= actual_damage

        self.state.add_log(CombatLogEntry(
            type=CombatLogType.DAMAGE,
            message=(
                f"You deal {actual_damage} damage to {self.state.monster.name} "
                f"({self.state.monster.health}/{self.state.monster.max_health} HP remaining)"
            ),
            data={"damage": actual_damage, "monster_health": self.state.monster.health}
        ))

        if self.state.monster.health <= 0:
            self.state.status = CombatStatus.VICTORY
            self.state.escape = None
            self.state.add_log(CombatLogEntry(
                type=CombatLogType.OUTCOME,
                message=f"🎉 Victory! You slew {self.state.monster.name} before it could escape!",
                data={"outcome": "victory"}
            ))
        else:
            self._monster_escapes(
                f"Your blow wasn't enough — {self.state.monster.name} escapes wounded."
            )

    def _resolve_block_escape(self, roll: int) -> None:
        threshold = self.state.adventurer_strength - 10
        self.state.escape.threshold = threshold

        success = roll <= threshold

        self.state.add_log(CombatLogEntry(
            type=CombatLogType.ESCAPE,
            message=(
                f"Block escape: rolled {roll} vs STR-10 ({threshold}) — "
                f"{'✓ BLOCKED' if success else '✗ FAILED'}"
            ),
            data={"roll": roll, "threshold": threshold, "success": success}
        ))

        if success:
            # Monster stays — clear escape state, continue from step 4 (monster attacks)
            self.state.escape = None
            self.state.add_log(CombatLogEntry(
                type=CombatLogType.ESCAPE,
                message=f"You blocked the escape! {self.state.monster.name} must continue fighting.",
                data={"phase": "blocked"}
            ))
        else:
            self._monster_escapes("Your block failed — the monster slips away.")

    def _monster_escapes(self, reason: str) -> None:
        self.state.status = CombatStatus.MONSTER_ESCAPED
        self.state.escape = None
        self.state.add_log(CombatLogEntry(
            type=CombatLogType.ESCAPE,
            message=f"🏃 {reason}",
            data={"outcome": "monster_escaped"}
        ))

    # ------------------------------------------------------------------
    # Step 2 — Adventurer escape attempt
    # Called only if monster did NOT escape this round
    # ------------------------------------------------------------------

    def open_adventurer_escape_decision(self) -> None:
        """
        Signal to the frontend that the adventurer can now choose to escape
        or continue fighting. Sets phase so the UI can render the decision card.
        """
        if self.state.escape_in_progress:
            return  # monster escape took priority; adventurer can't also escape

        self.state.escape = EscapeState(phase=EscapePhase.ADVENTURER_ESCAPING)
        self.state.add_log(CombatLogEntry(
            type=CombatLogType.ESCAPE,
            message="Do you wish to attempt escape or continue fighting?",
            data={"phase": EscapePhase.ADVENTURER_ESCAPING}
        ))

    def resolve_adventurer_escape(self, d100_roll: int) -> None:
        """
        Resolve the adventurer's escape attempt.
        Threshold: DEX - 10
        Success → combat ends (ESCAPED)
        Failure → -2 HP queued, round continues to step 5 (monster attacks)
        """
        if not self.state.escape or self.state.escape.phase != EscapePhase.ADVENTURER_ESCAPING:
            raise ValueError("No adventurer escape in progress.")

        threshold = self.state.adventurer_dexterity - 10
        self.state.escape.threshold = threshold
        self.state.escape.roll_result = d100_roll
        success = d100_roll <= threshold

        self.state.add_log(CombatLogEntry(
            type=CombatLogType.ESCAPE,
            message=(
                f"Escape attempt: rolled {d100_roll} vs DEX-10 ({threshold}) — "
                f"{'✓ ESCAPED' if success else '✗ FAILED (-2 HP, monster attacks)'}"
            ),
            data={"roll": d100_roll, "threshold": threshold, "success": success}
        ))

        if success:
            self.state.status = CombatStatus.ESCAPED
            self.state.escape = None
            self.state.add_log(CombatLogEntry(
                type=CombatLogType.OUTCOME,
                message="🏃 You successfully escaped! The monster is returned to the area.",
                data={"outcome": "escaped"}
            ))
        else:
            # Queue -2HP; persist via PATCH /adventurers/{id}/hp at round end
            self.state.escape.pending_hp_loss = 2
            self.state.adventurer.health -= 2
            self.state.escape = None   # escape sub-flow done; proceed to step 5
            self.state.add_log(CombatLogEntry(
                type=CombatLogType.ESCAPE,
                message="Escape failed! You lose 2 HP and the monster attacks.",
                data={"hp_lost": 2, "adventurer_health": self.state.adventurer.health}
            ))

    # ------------------------------------------------------------------
    # Step 3 & 4 — Normal combat resolution
    # ------------------------------------------------------------------

    def execute_combat_round(self, adventurer_roll: int, monster_roll: int) -> None:
        """
        Execute a full normal combat round (no escape in progress).
        Adventurer attacks first; monster ALWAYS counter-attacks even if killed.
        """
        adventurer_result = self._resolve_attack(
            self.state.adventurer,
            self.state.monster,
            adventurer_roll
        )

        self.state.add_log(CombatLogEntry(
            type=CombatLogType.PLAYER_ATTACK,
            message=(
                f"You roll {adventurer_roll} — "
                f"{'✓ HIT' if adventurer_result['hit'] else '✗ MISS'} "
                f"for {adventurer_result['damage_dealt']} damage"
            ),
            data=adventurer_result
        ))

        # Monster counter-attacks ALWAYS, even if already at 0 HP
        monster_result = self._resolve_attack(
            self.state.monster,
            self.state.adventurer,
            monster_roll
        )

        self.state.add_log(CombatLogEntry(
            type=CombatLogType.MONSTER_ATTACK,
            message=(
                f"{self.state.monster.name} rolls {monster_roll} — "
                f"{'✓ HIT' if monster_result['hit'] else '✗ MISS'} "
                f"for {monster_result['damage_dealt']} damage"
            ),
            data=monster_result
        ))

        self._check_combat_end()

    def execute_monster_counter_attack(self, monster_roll: int) -> None:
        """
        Step 5 — Monster-only attack after a failed adventurer escape attempt.
        The adventurer already took -2 HP; now the monster gets its normal attack.
        """
        monster_result = self._resolve_attack(
            self.state.monster,
            self.state.adventurer,
            monster_roll
        )

        self.state.add_log(CombatLogEntry(
            type=CombatLogType.MONSTER_ATTACK,
            message=(
                f"{self.state.monster.name} counter-attacks: rolled {monster_roll} — "
                f"{'✓ HIT' if monster_result['hit'] else '✗ MISS'} "
                f"for {monster_result['damage_dealt']} damage"
            ),
            data=monster_result
        ))

        self._check_combat_end()

    # ------------------------------------------------------------------
    # Internal helpers
    # ------------------------------------------------------------------

    def _resolve_attack(
        self, attacker: Combatant, defender: Combatant, attack_roll: int
    ) -> Dict[str, Any]:
        """
        Hit check: roll <= attacker.attack (characteristic value).
        Damage:    parsed from attacker.damage string, reduced by defender.defense.
        """
        is_hit = attack_roll <= attacker.attack

        result = {
            "attacker": attacker.name,
            "defender": defender.name,
            "roll": attack_roll,
            "attack_value": attacker.attack,
            "defense_value": defender.defense,
            "hit": is_hit,
            "damage_dealt": 0,
        }

        if is_hit:
            raw = self._parse_damage(attacker.damage)
            dealt = max(0, raw - defender.defense)
            result["damage_dealt"] = dealt
            defender.health -= dealt

        return result

    def _check_combat_end(self) -> None:
        adventurer_dead = self.state.adventurer.health <= 0
        monster_dead = self.state.monster.health <= 0

        if adventurer_dead and monster_dead:
            self.state.status = CombatStatus.DEFEAT
            self.state.add_log(CombatLogEntry(
                type=CombatLogType.OUTCOME,
                message="☠️ Both combatants have fallen. You have been defeated.",
                data={"outcome": "mutual_destruction"}
            ))
        elif adventurer_dead:
            self.state.status = CombatStatus.DEFEAT
            self.state.add_log(CombatLogEntry(
                type=CombatLogType.OUTCOME,
                message="☠️ You have been defeated.",
                data={"outcome": "defeat"}
            ))
        elif monster_dead:
            self.state.status = CombatStatus.VICTORY
            self.state.add_log(CombatLogEntry(
                type=CombatLogType.OUTCOME,
                message=f"🎉 Victory! You have defeated the {self.state.monster.name}!",
                data={"outcome": "victory"}
            ))

    @staticmethod
    def _parse_damage(damage_str: str) -> int:
        """
        Parse a damage value from a string.
        Handles plain integers ("5") and rolls a die for "dN" expressions.
        Extend here as more damage formats are added.
        """
        damage_str = damage_str.strip().lower()
        if damage_str.isdigit():
            return int(damage_str)
        if damage_str.startswith("d") and damage_str[1:].isdigit():
            return random.randint(1, int(damage_str[1:]))
        # Fallback: attempt int cast, default 0
        try:
            return int(damage_str)
        except ValueError:
            return 0


# ---------------------------------------------------------------------------
# Factory
# ---------------------------------------------------------------------------

def create_combat(
    adventurer_data: Dict,
    monster_data: Dict,
    weapon_type: str = "melee",
) -> CombatState:
    """
    Factory method to create a new CombatState.

    adventurer_data must include:
      id, name, health_points, attack, defense, damage,
      strength, dexterity

    monster_data must include:
      id, monster_name, health_points, attack_value, defense_value,
      damage_value, abilities (optional)

    weapon_type: "melee" (default) | "ranged" — governs kill-attempt hit stat.
    """
    state = CombatState(
        id=f"combat_{random.randint(100000, 999999)}",
        weapon_type=weapon_type,
        adventurer_strength=int(adventurer_data.get("strength", 0)),
        adventurer_dexterity=int(adventurer_data.get("dexterity", 0)),
        adventurer=Combatant(
            id=str(adventurer_data["id"]),
            name=adventurer_data.get("name", "Adventurer"),
            health=int(adventurer_data.get("health_points", 10)),
            max_health=int(adventurer_data.get("health_points", 10)),
            attack=int(adventurer_data.get("attack", 50)),
            defense=int(adventurer_data.get("defense", 0)),
            damage=str(adventurer_data.get("damage", "1")),
        ),
        monster=Combatant(
            id=str(monster_data["id"]),
            name=monster_data.get("monster_name", "Unknown Monster"),
            health=int(monster_data.get("health_points", 5)),
            max_health=int(monster_data.get("health_points", 5)),
            attack=int(monster_data.get("attack_value", 40)),
            defense=int(monster_data.get("defense_value", 0)),
            damage=str(monster_data.get("damage_value", "1")),
            abilities=(
                monster_data.get("abilities", "").split(", ")
                if monster_data.get("abilities") else []
            ),
        ),
    )

    state.add_log(CombatLogEntry(
        type=CombatLogType.SYSTEM,
        message=f"⚔️ Combat started against {state.monster.name}!",
        data={"monster": state.monster.name}
    ))

    return state