/**
 * Table K – Death Kill (D100 Dungeon: The Adventurer's Companion, Book 2, p.24-25).
 *
 * When an attack kills a monster and the excess damage (beyond what was needed to reduce it to
 * 0 HP) is 10 or more, it is a Death Kill: a narrative description (written for Bipeds) and a
 * bonus (+5 / +10 / +15) added to any table rolled on for the loot reward.
 */

export interface DeathKill {
  location: string;
  excess: number;
  bonus: number;
  description: string;
}

/** Hit location d10 → Table K location row. (Hands covers 5, 6 and 7.) */
const LOCATION_KEY: Record<number, string> = {
  1: "Head",
  2: "Back",
  3: "Torso",
  4: "Arms",
  5: "Hands",
  6: "Hands",
  7: "Hands",
  8: "Waist",
  9: "Legs",
  10: "Feet",
};

/** Descriptions for excess damage 10, 11, 12, 13, 14 and 15+, in that order. */
const DESCRIPTIONS: Record<string, [string, string, string, string, string, string]> = {
  Head: [
    "The impact ruptures blood vessels in the brain, the monster slumps forward and is easily defeated.",
    "One side of the monsters head caves in, causing blood to spray in all directions.",
    "Connecting with the neck, and destroying the vertebrae, the monster falls lifelessly to the ground.",
    "The monsters jaw is torn away and flaps as it turns its head, spraying blood in all direction.",
    "The monsters skull is shattered and its brain oozes out from the impact, death is instantaneous.",
    "The attack decimates the neck, tearing flesh and causing the head to fly off from its body.",
  ],
  Back: [
    "With its back exposed the impact impales and shatters its spine, bringing the monster to its knees.",
    "Shattering its scapula, the monster is flung forward and is easily dealt with in a follow up attack.",
    "Tearing through flesh, the attack penetrates a kidney and the monster falls in deadly pain.",
    "Fragments of spine splinter and impale a major artery, ending the monster in a heap on the floor.",
    "The attack tears open the back severing its spine, and it slumps forward, twitching in pain.",
    "Impacting its back, the attack ploughs through its body, and a shower of blood erupts from its chest.",
  ],
  Torso: [
    "A direct hit to its chest sends the monster sprawling backwards onto the floor and it is quickly killed.",
    "Crunching into the monsters collar-bone, the devastating impact sends the monster to the ground.",
    "Smashing into the ribcage, causing a rib to penetrate a vital organ, the monster drops dead and lays still.",
    "The devastating attack ruptures internal organs sending the monster squealing to its death.",
    "The impact shatters the ribcage and a splintered bone pierces the monsters heart.",
    "The force of the impact caves in the chest, rupturing organs and showering blood in every direction.",
  ],
  Arms: [
    "Ripping through the flesh of the upper arm opens a severe wound, and the monster dies from blood loss.",
    "The elbow takes the full force of the impact and is shattered into pieces, in its agony, it is easily defeated.",
    "Devastating power crushes the arm and bursts an artery, and the monster dies just moments later.",
    "The impact rips away flesh and muscle to the upper arm, crushing the arm bone to dust.",
    "The attack smashes through skin and bone severing the arm from the body and leaving behind a stump.",
    "Destroying the shoulder, the arm hangs limply, before it falls severed to the ground.",
  ],
  Hands: [
    "Shattering the wrist, the thumb is dislocated and the monster falters enabling it to be killed.",
    "Smashing the monsters hand into tiny fragments, it screams out in pain, clutching it to its chest.",
    "Mangled and shredded the hand hangs limp and broken at the wrist, and the monster squeals out in pain.",
    "The attack severs flesh and bone and four tiny sprinklers spray blood from where fingers should be.",
    "The wrist takes the brunt of the impact severing flesh, and the monster holds up its newly created stump.",
    "Raised in defence, both hands tumble to the floor, leaving stumps flailing blood in all directions.",
  ],
  Waist: [
    "Impacting the groin, the monster drops wincing in pain and is easily dispatched while it lays defenceless.",
    "The abdomen is dealt a powerful attack, and the monster folds over in pain, twitching momentarily before dying.",
    "The hip bone is shattered and sends the monster sprawling. Unable to rise, it is easily dispatched.",
    "Shattering the pelvis, the monster screams, dropping its defences and is easily dispatched.",
    "Ripping though the abdomen, the monsters entrails spill out across the dungeon floor, and death is instantaneous.",
    "Decimating the abdomen the monster falls to the ground in two separate pieces.",
  ],
  Legs: [
    "Dislocating the leg from its hip the monster stumbles and falls on its back and is easy prey.",
    "The impact crushes the thigh, severing an artery, and the monster drops, twitches momentarily and dies.",
    "The hip and pelvis shatter on impact, sending fragments of bone into an artery.",
    "The top part of the leg explodes in a blood shower, sending the monster sprawling to the floor.",
    "The impact crushes bones, and flesh is torn wrenching the lower leg from the knee socket.",
    "Flesh is torn from the hip joint and bone splinters, severing the leg and sending it across the floor.",
  ],
  Feet: [
    "Shattering the metatarsal bones across the foot, the monster falters enough for it to be dispatched.",
    "Smashing the monster’s foot into tiny fragments, it squeals out in pain and attempts to limp away.",
    "The attack impacts the ankle with great force and precision, and remarkably the monster drops down dead.",
    "Severing toes on both feet and after a few bloody footsteps, the monster collapses to the floor in pain.",
    "Smashing into the top of the foot, the impact splinters bone and mangles flesh creating a cloud of blood.",
    "Pinning the foot to the ground, the monster attempts to pull it free, but instead rips it away from its leg.",
  ],
};

/** Table bonus for 10–11 / 12–13 / 14+ excess damage. */
export function deathKillBonus(excess: number): number {
  if (excess >= 14) return 15;
  if (excess >= 12) return 10;
  if (excess >= 10) return 5;
  return 0;
}

/** Looks up a Death Kill; returns null when the excess damage is under 10. */
export function lookupDeathKill(hitLocationRoll: number, excess: number): DeathKill | null {
  if (excess < 10) return null;
  const location = LOCATION_KEY[hitLocationRoll];
  if (!location) return null;
  const idx = Math.min(excess, 15) - 10;
  return {
    location,
    excess,
    bonus: deathKillBonus(excess),
    description: DESCRIPTIONS[location][idx],
  };
}
