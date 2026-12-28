/**
 * Tree (geographic G70): "The Adventurer may pick a single flower (optional), roll 1d10 on the Table
 * and mark the tree with a check." The flower table is printed in the book, not in the reference data.
 */
import { HttpError } from "../http";
import { router } from "../router";
import { table } from "../store";
import { record } from "../journal";

interface Flower {
  min: number;
  max: number;
  name: string;
  text: string;
  /** Item added to the Adventure Sheet (Item Backpack). */
  item?: { name: string; gold_value: number };
  hp_loss?: number;
  fate_loss?: number;
  /** For the rest of the current Quest the Time Track's oil checks cost nothing. */
  glows?: boolean;
}

export const FLOWERS: Flower[] = [
  {
    min: 1,
    max: 1,
    name: "Withered Flower",
    text: "When the flower is picked its branch turns brown and dies. Moments later the other branches die too, and it is not long before the entire tree has withered, leaving heaps of brown shredded leaves at its roots. Lose 1 Fate point.",
    fate_loss: 1,
  },
  {
    min: 2,
    max: 2,
    name: "Burning Flower",
    text: "The adventurer recoils in pain as the flower burns to the touch. Lose 3 HP.",
    hp_loss: 3,
  },
  {
    min: 3,
    max: 3,
    name: "Black Flower",
    text: "After the flower is picked it turns black.",
    item: { name: "Black Flower", gold_value: 5 },
  },
  {
    min: 4,
    max: 6,
    name: "Glowing White Flower",
    text: "The flower glows brightly and emits more light than the Adventurer's lantern. For the remainder of this Quest you do not need to spend oil when instructed to by the Time Track. After the current Quest has ended the flower stops glowing and is worth just 5gp.",
    item: { name: "Glowing White Flower", gold_value: 5 },
    glows: true,
  },
  {
    min: 7,
    max: 10,
    name: "Crystal Flower",
    text: "When the flower is taken from the tree its petals fall away and its bud turns to crystal. This is a \"Crystal Tree\", grown by powerful wizards to provide them with a magic source to power magical artifacts. The tree stores arcane energy, which is passed to a flower when it is picked. Every 30 days the tree harnesses enough energy to create a single crystal flower.",
    item: { name: "Crystal Flower", gold_value: 300 },
  },
];

router("/geographic").post("{geo_id:int}/tree-flower", ({ params, body }) => {
  if (typeof body !== "object" || body === null || Array.isArray(body)) throw new HttpError(422, "Field required");
  if (typeof body.adventurer_id !== "string") throw new HttpError(422, "adventurer_id is required");
  const roll = body.d10_roll;
  if (typeof roll !== "number" || !Number.isInteger(roll) || roll < 1 || roll > 10)
    throw new HttpError(422, "d10_roll must be an integer between 1 and 10");

  const adv = table("adventurers").get(body.adventurer_id);
  if (!adv) throw new HttpError(404, "Adventurer not found");
  const flower = FLOWERS.find((f) => roll >= f.min && roll <= f.max)!;
  void params;

  let hpLost = 0;
  let fateLost = 0;
  if (flower.hp_loss) {
    const before = adv.health_points_adjusted ?? 0;
    adv.health_points_adjusted = Math.max(0, before - flower.hp_loss);
    hpLost = before - adv.health_points_adjusted;
  }
  if (flower.fate_loss) {
    const before = adv.fate ?? 0;
    adv.fate = Math.max(0, before - flower.fate_loss);
    fateLost = before - adv.fate;
  }
  if (flower.glows) adv.glowing_flower = true;

  record(adv, "flower", { name: flower.name, roll, hp_lost: hpLost, fate_lost: fateLost });

  return {
    d10_roll: roll,
    name: flower.name,
    text: flower.text,
    hp_lost: hpLost,
    fate_lost: fateLost,
    item: flower.item ?? null,
    glows: !!flower.glows,
    message: `Tree flower (d10 ${roll}): ${flower.name}.`,
  };
});
