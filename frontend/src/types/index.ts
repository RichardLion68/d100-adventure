export interface RollRequest {
  label?: string;
  target?: number;
}

export interface RollResult {
  label: string;
  roll: number;
  target: number | null;
  success: boolean | null;
}

export interface ApiError {
  status: number;
  message: string;
  detail?: string;
}

export type HeroPath =
  | "Warrior"
  | "Sorcerer"
  | "Rogue"
  | "Knight"
  | "Paladin"
  | "Assassin"
  | "Scoundrel"
  | "Warlock"
  | "Druid"
  | "Barbarian"
  | "Hunter"
  | "Arcane Wizard";

export type Skill =
  | "Agility"
  | "Aware"
  | "Bravery"
  | "Dodge"
  | "Escape"
  | "Locks"
  | "Lucky"
  | "Magic"
  | "Strong"
  | "Traps";

export type PrimaryCharacteristic = "strength" | "dexterity" | "intelligence";
