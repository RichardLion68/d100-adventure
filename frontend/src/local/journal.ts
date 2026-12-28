/**
 * Character Journal: turns game events into short pieces of career prose.
 * Names and people come from the World Builder (Book 6) table N; everything
 * else is templated. Entries are plain rows the player can edit freely.
 */
import names from "./data/worldbuilder_names.json";
import townNames from "./data/town_names.json";
import fantasyNames from "./data/fantasy_names.json";
import { now, ref, table, type Row } from "./store";

const pick = <T>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)];
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
const article = (w: string) => (/^[aeiou]/i.test(w) ? "an" : "a");

// --- pronouns -----------------------------------------------------------------

export type Pronoun = "he" | "she";
const PRON: Record<Pronoun, Record<string, string>> = {
  he: { s: "he", o: "him", p: "his", r: "himself", was: "was" },
  she: { s: "she", o: "her", p: "her", r: "herself", was: "was" },
};

/** Fill {name} {s} {S} {o} {p} {P} {r} {was} plus any extra vars. */
function fill(
  tpl: string,
  adv: Row,
  extra: Record<string, string> = {},
): string {
  const pr = PRON[(adv.journal_pronoun as Pronoun) ?? "he"] ?? PRON.he;
  const vars: Record<string, string> = {
    name: adv.first_name,
    ...pr,
    ...extra,
  };
  return tpl.replace(/\{(\w+)\}/g, (_, k: string) => {
    if (k in vars) return vars[k];
    const lower = k.toLowerCase();
    if (k !== lower && lower in vars) return cap(vars[lower]);
    return `{${k}}`;
  });
}

// --- dates --------------------------------------------------------------------

const MONTHS = [
  "Thawmarch",
  "Greenspell",
  "Blossomereach",
  "Goldseed",
  "Sunwake",
  "Brightmere",
  "Kindlewane",
  "Ashlight",
  "Reapveil",
  "Embercall",
  "Frostmere",
  "Dusktide",
];
const DAYS_IN = [30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30];

const ordinal = (n: number) => {
  const v = n % 100;
  const suf =
    v >= 11 && v <= 13
      ? "th"
      : (({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[n % 10] ??
        "th");
  return `${n}${suf}`;
};

/** Day 1 is the 1st of Thawmarch. */
export function dateLabel(day: number): string {
  let d = (((day - 1) % 360) + 360) % 360;
  let m = 0;
  while (d >= DAYS_IN[m]) {
    d -= DAYS_IN[m];
    m++;
  }
  return `${ordinal(d + 1)} day of ${MONTHS[m]}`;
}

/** Two Time Track cycles (12 hours each) make a day. */
export const dayOf = (adv: Row): number =>
  1 + Math.floor((adv.journal_cycles ?? 0) / 2);
const isAfternoon = (adv: Row): boolean => (adv.journal_cycles ?? 0) % 2 === 1;

// --- names --------------------------------------------------------------------

const towns = townNames as string[];
const persons = names.persons as { role: string; cents: number }[];

export const randomTown = (): string => pick(towns);
export const randomPerson = (): string => pick(persons).role;
const maleNames = fantasyNames.male as string[];
const femaleNames = fantasyNames.female as string[];
/** Pick male or female at random, then a random name from that list. */
export const randomPersonName = (): string => pick(Math.random() < 0.5 ? maleNames : femaleNames);

/**
 * How a quest giver is written up. The role and name are chosen once and stored
 * on the quest so every entry about it agrees. `full` is "a Scout, Ilarion";
 * `short` is just "Ilarion" for later mentions.
 */
function giverOf(quest: Row): { full: string; short: string } {
  quest.giver ??= randomPerson();
  quest.giver_name ??= randomPersonName();
  return {
    full: `${article(quest.giver)} ${quest.giver}, ${quest.giver_name}`,
    short: quest.giver_name,
  };
}
/** Name of the weapon in the adventurer's Main Hand (lower-cased for mid-sentence use), or null. */
function mainHandWeapon(adv: Row): { name: string; kind: "melee" | "ranged" } | null {
  const eq = adv.armor_main_hand_id
    ? table("equipped_items").get(adv.armor_main_hand_id)
    : null;
  const w = eq?.weapon_template_id ? ref("weapons").get(eq.weapon_template_id) : null;
  if (!eq || !w) return null;
  return {
    name: eq.custom_name ? String(eq.custom_name) : String(w.name).toLowerCase(),
    kind: w.combat_type === "ranged" ? "ranged" : "melee",
  };
}
const SETTLEMENT = ["village", "town", "city"];

// --- storage ------------------------------------------------------------------

const entries = () => table("journal_entries");

export function addEntry(adv: Row, kind: string, text: string): Row {
  return entries().insert({
    adventurer_id: adv.id,
    day: dayOf(adv),
    afternoon: isAfternoon(adv),
    kind,
    text,
    edited: false,
    created_at: now(),
  });
}

export function hasEntries(adventurerId: string): boolean {
  return entries().rows.some((e) => e.adventurer_id === adventurerId);
}

/** The "begins" paragraph; made once per adventurer from their first quest. */
export function ensureOpening(adv: Row, quest?: Row): void {
  if (adv.journal_started) return;
  adv.journal_started = true;
  adv.journal_pronoun ??= "he";
  adv.journal_town ??= randomTown();
  adv.journal_cycles ??= 0;
  const q =
    quest ??
    table("quest_log")
      .filter((e) => e.adventurer_id === adv.id)
      .sort((a, b) => a.id - b.id)[0];
  const giver = q ? giverOf(q).full : null;
  const kind = pick(SETTLEMENT);
  let text = fill(
    `Here begins the adventuring career of {name}, ${article(adv.race)} ${adv.race} ${adv.hero_path}, departing from the ${kind} of ${adv.journal_town} on the ${dateLabel(dayOf(adv))}.`,
    adv,
  );
  if (q) {
    text += fill(
      ` {P} career begins with a quest from ${giver}: "${q.quest_name}". ${q.quest_description}`,
      adv,
    );
  }
  text += fill(
    ` With a full pack, a flask of oil and a head full of stories, {s} set out for the dungeon.`,
    adv,
  );
  addEntry(adv, "opening", text);
}

/** Book text speaks of "the Adventurer" in the present tense; a journal looks back. */
const PAST: Record<string, string> = {
  moves: "moved",
  finds: "found",
  sees: "saw",
  discovers: "discovered",
  notices: "noticed",
  spots: "spotted",
  opens: "opened",
  hears: "heard",
  takes: "took",
  feels: "felt",
  has: "had",
  is: "was",
  are: "were",
  must: "had to",
  can: "could",
  may: "might",
  gains: "gained",
  loses: "lost",
  enters: "entered",
  steps: "stepped",
  pulls: "pulled",
  searches: "searched",
  digs: "dug",
  picks: "picked",
  comes: "came",
  gets: "got",
  trips: "tripped",
  falls: "fell",
  stumbles: "stumbled",
  looks: "looked",
  reaches: "reached",
};
function lookBack(adv: Row, text: string): string {
  const named = text.replace(/\b[Tt]he Adventurer\b/g, "{name}");
  const past = named.replace(/\b([a-z]+)\b/g, (w) => PAST[w] ?? w);
  const out = fill(past, adv);
  return out.startsWith(String(adv.first_name)) ? out : lowerFirst(out);
}

function pickFor(lines: Line[], monster: string, extra: Trait[] = []): string {
  const t = traitsOf(monster);
  for (const e of extra) t.add(e);
  const ok = lines.filter(
    (l) =>
      (!l.needs || l.needs.some((n) => t.has(n))) &&
      !(l.not && l.not.some((n) => t.has(n))),
  );
  return pick(ok.length ? ok : lines.filter((l) => !l.needs)).text;
}

// "melee" / "ranged" describe the adventurer's weapon, not the monster; they are
// passed to pickFor separately and never matched by TRAIT_WORDS.
type Trait =
  | "beast"
  | "humanoid"
  | "demon"
  | "undead"
  | "armed"
  | "melee"
  | "ranged";

const TRAIT_WORDS: Record<Exclude<Trait, "melee" | "ranged">, RegExp> = {
  beast:
    /\b(rats?|bats?|ants?)\b|spider|bear|boar|lizard|hound|worm|scorpion|dragon|troll|minotaur|wyrm|ghoul|gargoyle/i,
  humanoid: /ogre|\bgiants?$\b|warlock|cultist|necromancer/i,
  demon: /\bdemon\b|devil|\bimps?\b|tricksters?/i,
  undead:
    /zombie|skeleton|ghoul|wight|wraith|ghost|mummy|lich|vampire|werewolf/i,
  armed:
    /goblinoids|goblin|archer|ratmen|ratman|goatman(?! priest)|orc|kobold|\bknights?\b|\bguards?\b|bandit/i,
};

const traitsOf = (monster: string): Set<Trait> =>
  new Set(
    (Object.keys(TRAIT_WORDS) as (keyof typeof TRAIT_WORDS)[]).filter((t) =>
      TRAIT_WORDS[t].test(monster),
    ),
  );

// --- event prose --------------------------------------------------------------

type Ev = Record<string, unknown>;
const str = (v: unknown, d = "") => (typeof v === "string" ? v : d);

const FIND_LEAD = [
  "Searching the chamber, {name} turned up something: ",
  "Rummaging through the dust and bones, {s} found ",
  "{S} spent a while searching and was rewarded: ",
];
const COLOR_ROOM: Record<string, string[]> = {
  yellow: [
    "{name} pressed deeper and entered a quiet, empty chamber where only dust and silence kept {o} company.",
    "A bare, unremarkable room opened up ahead. {S} lingered a moment before moving on.",
    "The passage led to an empty chamber; nothing stirred, and {s} breathed a little easier.",
  ],
  red: [
    "The air turned foul as {name} crept into a chamber that reeked of danger. Something lived here.",
    "{S} sensed trouble before entering the next room; the hair on {p} neck stood on end.",
    "Scratch marks lined the walls of the next chamber. {name} drew {p} weapon and stepped inside.",
  ],
  green: [
    "A strange feature of the dungeon came into view, and {name} stopped to take it in.",
    "The tunnel opened onto something unusual, and {s} proceeded carefully.",
    "{name} came upon a curious part of the dungeon unlike the rooms before it.",
  ],
  blue: [
    "{name}'s heart quickened: this chamber held the object of {p} quest.",
    "At last {s} reached a place that mattered. The goal of {p} errand lay somewhere close.",
    "The mapping told {o} what the whispers hadn't: this was an objective area, and the quest drew near its end.",
  ],
};

const TRAP_AVOIDED = [
  "{name} sensed the {trap} just in time and slipped clear of it.",
  "A faint click gave the {trap} away, and {name} stepped aside before it could spring.",
  "The {trap} sprang, but {name} was quicker and came through untouched.",
];
const CHEST_OPENED = [
  "{name} worked the lock on the {chest} until the lid swung open, trap undisturbed.",
  "After a careful moment with the latch, the {chest} gave way and {name} claimed what lay inside.",
  "A held breath, a steady hand, and the {chest} opened without a sound.",
];
const CHEST_FAILED = [
  "The {chest}'s trap went off as {name} fiddled with the lock.",
  "{name} slipped, and the {chest} bit back.",
  "The lock on the {chest} fought {name}, and the trap won the round.",
];
const FLOWER_LINES: Record<string, string[]> = {
  "Withered Flower": [
    "{name} plucked a white flower from the great tree. Its branch browned and died, then the next, until the whole tree stood withered. {S} felt {p} luck fade with it.",
  ],
  "Burning Flower": [
    "{name} reached for a flower on the great tree and snatched {p} hand back: it burned to the touch.",
  ],
  "Black Flower": [
    "The flower {name} picked from the great tree turned black in {p} hand. {S} tucked it away regardless.",
  ],
  "Glowing White Flower": [
    "The flower {name} picked from the great tree blazed brighter than any lantern. {S} would not need the oil for this quest.",
  ],
  "Crystal Flower": [
    "As {name} plucked a flower from the great tree, its petals fell away and the bud turned to crystal. {S} had found a wizard's tree.",
  ],
};
const TRAP_SPRUNG = [
  "The {trap} caught {name} off guard.",
  "{name} never saw the {trap} until it was too late.",
  "The {trap} went off just as {s} crossed the chamber.",
];

const LEVER_LINES = [
  "{name} found a lever and threw it. Somewhere in the stone a mechanism groaned, and the {code} door ground open.",
  "With a grunt, {s} hauled on a lever, and the {code} door swung wide.",
  "{name} put a lever to use, and the stubborn {code} door gave way without a fight.",
];

const DOOR_LINES = [
  "{name} tested the door ({kind}). {desc}",
  "A door barred the way ({kind}). {desc}",
];

type Line = { text: string; needs?: Trait[]; not?: Trait[] };

const VICTORY: Line[] = [
  {
    text: "{S} met the {monster} in the gloom with {p} {weapon} in hand and, after a bitter struggle, stood alone among the fallen.",
  },
  {
    text: "Claw and fang met {name}'s {weapon} as {s} fought the {monster}. When the dust cleared, {s} {was} still standing.",
    needs: ["beast"],
    not: ["undead", "ranged"],
  },
  {
    text: "{name}'s {weapon} rang against steel as {s} traded blows with the {monster}. When the dust cleared, {s} {was} victorious.",
    needs: ["armed"],
    not: ["ranged"],
  },
  {
    text: "The {monster} came out of the dark, but {name} and {p} {weapon} had not come this far to turn back. The fight was hard and the victory was {p}.",
  },
  {
    text: "{name} cut down the {monster} and wiped {p} {weapon} clean, listening for more.",
    not: ["ranged"],
  },
  {
    text: "{name} loosed {p} {weapon} from the shadows, and the {monster} fell before it could close the distance.",
    needs: ["ranged"],
  },
  {
    text: "Shot after shot from {p} {weapon} found the {monster}, until nothing in the dark moved but {name}.",
    needs: ["ranged"],
  },
];
const WOUNDED = [
  " The victory came at a price; {s} {was} barely on {p} feet.",
  " {S} bled from a dozen wounds, but kept {p} grip.",
];
const DEFEAT = [
  "The {monster} proved too much. {name} went down fighting, and the dungeon grew quiet.",
  "Darkness closed in as the {monster} bore {o} down. {P} journey ended in the cold, deep places.",
];
const ESCAPED = [
  "Seeing {s} {was} outmatched, {name} turned and fled the {monster}, heart pounding all the way.",
  "{name} escaped the {monster} with nothing but {p} life and a story to tell.",
];
const MONSTER_FLED = [
  "The {monster} lost its nerve and slunk away into the dark. {name} let it go.",
  "{name} drove off the {monster}, which scattered into the passages beyond.",
];

function personal(adv: Row, tpl: string, extra: Record<string, string> = {}) {
  return fill(tpl, adv, extra);
}

/** Build prose for an app-driven event; returns null when nothing should be written. */
export function proseFor(adv: Row, type: string, d: Ev): string | null {
  const hpMax = adv.health_points ?? 0;
  const hpNow = adv.health_points_adjusted ?? hpMax;
  const hurt = hpMax > 0 && hpNow / hpMax <= 0.35;

  switch (type) {
    case "combat": {
      const monster = str(d.monster, "creature");
      const outcome = str(d.outcome);
      if (outcome === "defeat") return personal(adv, pick(DEFEAT), { monster });
      if (outcome === "escaped")
        return personal(adv, pick(ESCAPED), { monster });
      if (outcome === "monster_escaped")
        return personal(adv, pick(MONSTER_FLED), { monster });
      const wpn = mainHandWeapon(adv);
      let t = personal(
        adv,
        pickFor(VICTORY, monster, wpn ? [wpn.kind] : []),
        { weapon: wpn?.name ?? "weapon" },
      );
      const dk = d.deathKill as { location?: string } | undefined;
      if (dk?.location)
        t += personal(
          adv,
          ` A single devastating strike to the ${dk.location.toLowerCase()} ended it at once.`,
        );
      else if (hurt) t += personal(adv, pick(WOUNDED));
      return t;
    }
    case "area": {
      const c = str(d.color, "yellow");
      return personal(adv, pick(COLOR_ROOM[c] ?? COLOR_ROOM.yellow));
    }
    case "lever":
      return personal(adv, pick(LEVER_LINES), { code: str(d.code, "lever") });
    case "trap": {
      const trap = str(d.name, "trap");
      if (d.success)
        return personal(adv, pick(TRAP_AVOIDED), { trap });
      const hp = Number(d.hp_lost) || 0;
      return personal(adv, pick(TRAP_SPRUNG), { trap }) + (hp ? personal(adv, ` {S} lost ${hp} health.`) : "");
    }
    case "flower": {
      const lines = FLOWER_LINES[str(d.name)];
      if (!lines) return null;
      let t = personal(adv, pick(lines));
      const hp = Number(d.hp_lost) || 0;
      if (hp) t += personal(adv, ` {S} lost ${hp} health.`);
      return t;
    }
    case "chest": {
      const chest = str(d.name, "chest").toLowerCase();
      if (d.success) return personal(adv, pick(CHEST_OPENED), { chest });
      const hp = Number(d.hp_lost) || 0;
      return personal(adv, pick(CHEST_FAILED), { chest }) + (hp ? personal(adv, ` {S} lost ${hp} health.`) : "");
    }
    case "door":
      return personal(adv, pick(DOOR_LINES), {
        kind: str(d.door_type, "door").toLowerCase(),
        desc: str(d.description),
      });
    case "find": {
      const det = str(d.details);
      return det ? personal(adv, pick(FIND_LEAD)) + lookBack(adv, det) : null;
    }
    case "item": {
      const n = str(d.name);
      return n ? personal(adv, "{S} came away with " + n + ".") : null;
    }
    case "geographic": {
      const n = str(d.name);
      return n
        ? personal(adv, `Ahead lay ${article(n)} ${n}. `) +
            cap(lookBack(adv, str(d.details)))
        : null;
    }
    case "table": {
      const t = str(d.title);
      return t
        ? personal(adv, `{name} found ${t}. `) +
            cap(lookBack(adv, str(d.detail)))
        : null;
    }
    case "potion":
      return personal(
        adv,
        pick([
          "{S} uncorked a vial and drank deep. {detail}",
          "Needing every advantage, {name} downed a draught. {detail}",
        ]),
        { detail: str(d.message) },
      );
    case "sell": {
      const item = str(d.item);
      const gold = Number(d.gold) || 0;
      return personal(
        adv,
        pick([
          `{name} haggled with a merchant in ${adv.journal_town ?? "town"} and sold ${item} for ${gold} gold.`,
          `In the market, {s} parted with ${item}, and the coin purse grew ${gold} gold heavier.`,
        ]),
      );
    }
    case "heal":
      return personal(
        adv,
        pick([
          "{name} visited the healer to tend {p} wounds, and left feeling more like {r}.",
          "A day in the healer's care patched {o} up and set {o} right again.",
        ]),
      );
    case "train": {
      const what = str(d.what);
      return personal(
        adv,
        what
          ? `{name} spent time in the training hall working on ${what}.`
          : "{name} trained hard under a master's eye.",
      );
    }
    case "buy":
      return personal(
        adv,
        pick([
          "{name} restocked in the market, spending good coin on supplies.",
          "With gold in {p} pocket, {s} bought what a dungeon delver needs.",
        ]),
      );
    case "refresh":
      return personal(
        adv,
        "{name} rested and put {p} gear in order, ready to face the dungeon fresh.",
      );
    case "surface":
      return personal(
        adv,
        pick([
          "{name} climbed the long stair to the surface, blinking in daylight, and returned to town.",
          "The dungeon behind {o}, {s} made {p} way back up to the surface and home to {town}.",
        ]),
        { town: adv.journal_town ?? "town" },
      );
    case "dungeon_complete":
      return personal(
        adv,
        `{name} closed the book on "${str(d.name, "the dungeon")}". There was nothing more to take from it, and {s} turned to new horizons.`,
      );
    case "day":
      return personal(
        adv,
        pick([
          "Another night passed in the dark, and {name} woke stiff but rested.",
          "A new day dawned, and {name} {was} on the move again.",
          "Morning came, whether the dungeon cared or not.",
        ]),
      );
    default:
      return null;
  }
}

export function questStarted(adv: Row, quest: Row): void {
  if (!adv.journal_started) {
    ensureOpening(adv, quest);
    return;
  }
  const giver = giverOf(quest).full;
  addEntry(
    adv,
    "quest",
    fill(
      `A new commission came {name}'s way from ${giver}: "${quest.quest_name}". ${quest.quest_description}`,
      adv,
    ),
  );
}

export function questFinished(adv: Row, quest: Row, status: string): void {
  if (!adv.journal_started) ensureOpening(adv, quest);
  const giver = giverOf(quest).short;
  const text =
    status === "completed"
      ? fill(
          pick([
            `The quest "${quest.quest_name}" was done. {name} returned to ${giver} and was paid for the work, and the road home felt shorter than the road out.`,
            `"${quest.quest_name}" was complete. ${giver} was grateful, and word of {name}'s deed began to spread.`,
          ]),
          adv,
        )
      : fill(
          `{name} failed "${quest.quest_name}". ${giver} had little to say, and {s} {was} left to nurse a wounded pride.`,
          adv,
        );
  addEntry(adv, "quest", text);
}

/** Convenience used by routes: write prose for an event if any. */
export function record(adv: Row, type: string, d: Ev = {}): void {
  if (!adv.journal_started) ensureOpening(adv);
  const text = proseFor(adv, type, d);
  if (text) addEntry(adv, type, text);
}

/** A full Time Track cycle (12 hours) has passed; every second cycle is a new day. */
export function cycleElapsed(adv: Row): void {
  adv.journal_cycles = (adv.journal_cycles ?? 0) + 1;
  if (adv.journal_started && adv.journal_cycles % 2 === 0) record(adv, "day");
}
