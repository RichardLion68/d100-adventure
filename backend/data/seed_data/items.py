from database import SessionLocal
from models.items import Items

items_table = [
    {
        "name": "Pestle and Mortar",
        "description": "Well used, but still functional",
        "d100_min": 1,
        "d100_max": 2,
        "gold_value": 2,
        "modifier_number": 0
    },
    {
        "name": "Spices",
        "description": "A small tin contains some aromatic spices for cooking.",
        "d100_min": 3,
        "d100_max": 4,
        "gold_value": 3,
        "modifier_number": 0
    },
    {
        "name": "Leather Bag",
        "description": "With a clean and good leather polish this should sell for a fwe gold.",
        "d100_min": 5,
        "d100_max": 6,
        "gold_value": 4,
        "modifier_number": 0
    },
    {
        "name": "A Tiny Whistle",
        "description": "Very well made with some tiny intials etched into it.",
        "d100_min": 7,
        "d100_max": 8,
        "gold_value": 6,
        "modifier_number": 0
    },
    {
        "name": "Wooden Abacus",
        "description": "A little damaged in places but usable.",
        "d100_min": 9,
        "d100_max": 10,
        "gold_value": 7,
        "modifier_number": 0
    },
    {
        "name": "Worn Key",
        "description": "A small worn key, shade in 1 pip on the Key Track and ad the key to the Adventure Sheet.",
        "d100_min": 11,
        "d100_max": 12,
        "gold_value": 8,
        "modifier_number": 1
    },
    {
        "name": "Food",
        "description": "A sealed pouch containing some dry rations, add 1 Food to the4 Supply.",
        "d100_min": 13,
        "d100_max": 14,
        "gold_value": 10,
        "modifier_number": 1
    },
    {
        "name": "Tinderbox",
        "description": "A nice compact tinder box that still works.",
        "d100_min": 15,
        "d100_max": 16,
        "gold_value": 12,
        "modifier_number": 0
    },
    {
        "name": "Lantern Oil",
        "description": "A glass vial filled with oil, add 1 Oil to the Supply.",
        "d100_min": 17,
        "d100_max": 18,
        "gold_value": 15,
        "modifier_number": 1
    },
    {
        "name": "Lock Picks",
        "description": "Held together by some yarn are some lock picks, add 3 Picks to the4 Supply.",
        "d100_min": 19,
        "d100_max": 20,
        "gold_value": 15,
        "modifier_number": 3
    },
    {
        "name": "Rusty Key",
        "description": "A rusty key, shade in 1 pip on the Key Track and add the key to the Adventure Sheet.",
        "d100_min": 21,
        "d100_max": 22,
        "gold_value": 20,
        "modifier_number": 1
    },
    {
        "name": "Food",
        "description": "A small leather bag containing some dry rations, add 2 Food to the Supply.",
        "d100_min": 23,
        "d100_max": 24,
        "gold_value": 20,
        "modifier_number": 2
    },
    {
        "name": "Rope",
        "description": "Around 20 feet of good climbing rope.",
        "d100_min": 25,
        "d100_max": 26,
        "gold_value": 21,
        "modifier_number": 0
    },
    {
        "name": "Book of Ancient History",
        "description": "A dusty tome probably very valuable if sold to a scholar.",
        "d100_min": 27,
        "d100_max": 28,
        "gold_value": 23,
        "modifier_number": 0
    },
    {
        "name": "Silver Walking Stick",
        "description": "The walking stick is badly damaged and probably not worth much.",
        "d100_min": 29,
        "d100_max": 30,
        "gold_value": 29,
        "modifier_number": 0
    },
    {
        "name": "Iron Key",
        "description": "A delicate iron key, shade in 1 pip on the Key Track and add the key to the Adventure Sheet.",
        "d100_min": 31,
        "d100_max": 32,
        "gold_value": 30,
        "modifier_number": 1
    },
    {
        "name": "Lantern Oil",
        "description": "A small leather flask filled with oil, add 2 Oil to the Supply",
        "d100_min": 33,
        "d100_max": 34,
        "gold_value": 30,
        "modifier_number": 2
    },
    {
        "name": "Silver Pipe",
        "description": "In excellent condition, it looks like it has hardly been used..",
        "d100_min": 35,
        "d100_max": 36,
        "gold_value": 34,
        "modifier_number": 0
    },
    {
        "name": "Money Pouch",
        "description": "The pouch contains some gold coins.",
        "d100_min": 37,
        "d100_max": 38,
        "gold_value": 35,
        "modifier_number": 0
    },
    {
        "name": "Brew of Lesser Dmg",
        "description": "Drink to gain +1 Dmg to your next damage roll.",
        "d100_min": 39,
        "d100_max": 40,
        "gold_value": 35,
        "modifier_number": 1
    },
    {
        "name": "Silver Plate",
        "description": "Finely crafted plate that looks valuable.",
        "d100_min": 41,
        "d100_max": 42,
        "gold_value": 38,
        "modifier_number": 0
    },
    {
        "name": "Lock Picks",
        "description": "A pouch that contains a selection of Lock Picks, add 8 Picks to the Supply.",
        "d100_min": 43,
        "d100_max": 44,
        "gold_value": 40,
        "modifier_number": 8
    },
    {
        "name": "Bone Key",
        "description": "It's carved in bone, shade in 1 pip on the Key Track and add the key to the Adventure Sheet.",
        "d100_min": 45,
        "d100_max": 46,
        "gold_value": 42,
        "modifier_number": 1
    },
    {
        "name": "Lantern Oil",
        "description": "Secured in a small barrel is some oil, add 3 Oil to the Supply.",
        "d100_min": 47,
        "d100_max": 48,
        "gold_value": 45,
        "modifier_number": 3
    },
    {
        "name": "Brew of Lesser Strength",
        "description": "Drink to gain +3 Str to your next d100 dice roll.",
        "d100_min": 49,
        "d100_max": 50,
        "gold_value": 45,
        "modifier_number": 3
    },
    {
        "name": "Brew of Lesser Dexterity",
        "description": "Drink to gain +3 Dex to your next d100 dice roll.",
        "d100_min": 51,
        "d100_max": 52,
        "gold_value": 45,
        "modifier_number": 3
    },
    {
        "name": "Brew of Lesser Intelligence",
        "description": "Drink to gain +3 Int to your next d100 dice roll.",
        "d100_min": 53,
        "d100_max": 54,
        "gold_value": 45,
        "modifier_number": 3
    },
    {
        "name": "Silver Candlestick",
        "description": "After a good clean it will fetch a decent amount of gold.",
        "d100_min": 55,
        "d100_max": 56,
        "gold_value": 49,
        "modifier_number": 0
    },
    {
        "name": "Silver Key",
        "description": "A solid silver key, shade in 1 pip o the Key Track and add the key to the Adventure Sheet.",
        "d100_min": 57,
        "d100_max": 58,
        "gold_value": 50,
        "modifier_number": 1
    },
    {
        "name": "Lock Picks",
        "description": "A tiny tin contains some lock picks, add 10 picks to the Supply.",
        "d100_min": 59,
        "d100_max": 60,
        "gold_value": 50,
        "modifier_number": 10
    },
    {
        "name": "Brew of Lesser Defense",
        "description": "Drink to gain +1 Def on a Monsters next damage roll.",
        "d100_min": 61,
        "d100_max": 62,
        "gold_value": 50,
        "modifier_number": 1
    },
    {
        "name": "Writing Set",
        "description": "A boxed writing set with paper, ink and several quills intact..",
        "d100_min": 64,
        "d100_max": 64,
        "gold_value": 52,
        "modifier_number": 0
    },
    {
        "name": "Food",
        "description": "In a small basket is some dried meat, add 3 Food to te4h Supply.",
        "d100_min": 65,
        "d100_max": 66,
        "gold_value": 60,
        "modifier_number": 3
    },
    {
        "name": "Money Pouch",
        "description": "The pouch contains some gold coins.",
        "d100_min": 67,
        "d100_max": 68,
        "gold_value": 70,
        "modifier_number": 0
    },
    {
        "name": "Silver Mirror",
        "description": "The silver frame is heavily tarnished but the mirror is still intact.",
        "d100_min": 69,
        "d100_max": 70,
        "gold_value": 78,
        "modifier_number": 0
    },
    {
        "name": "Keys",
        "description": "A Hoop holding 3 keys, shade in 3 pip on the Key Track and add the keys to the Adventure Sheet.",
        "d100_min": 71,
        "d100_max": 72,
        "gold_value": 80,
        "modifier_number": 3
    },
    {
        "name": "Food",
        "description": "A sack of dried food, add 4 Food to the Supply.",
        "d100_min": 73,
        "d100_max": 74,
        "gold_value": 80,
        "modifier_number": 4
    },
    {
        "name": "Potion of Lesser Remove Poison",
        "description": "Drink to remove up to 2 shaded pips on the Poison Track.",
        "d100_min": 75,
        "d100_max": 76,
        "gold_value": 80,
        "modifier_number": -2
    },
    {
        "name": "Potion of Lesser Healing",
        "description": "Drink to restore up to 4 lost HP.",
        "d100_min": 77,
        "d100_max": 78,
        "gold_value": 80,
        "modifier_number": 4
    },
    {
        "name": "Silver Crucifix",
        "description": "The cross is very well made and will be worth a fair price.",
        "d100_min": 79,
        "d100_max": 80,
        "gold_value": 88,
        "modifier_number": 0
    },
    {
        "name": "Potion of Lesser Strength",
        "description": "Drink to gain +3 Str until you next shade a mark on the Time Track.",
        "d100_min": 81,
        "d100_max": 82,
        "gold_value": 90,
        "modifier_number": 3
    },
    {
        "name": "Potion of Lesser Dexterity",
        "description": "Drink to gain +3 Dex until you next shade a mark on the Time Track.",
        "d100_min": 83,
        "d100_max": 84,
        "gold_value": 90,
        "modifier_number": 3
    },
    {
        "name": "Potion of Lesser Intelligence",
        "description": "Drink to gain +3 Int until you next shade a mark on the Time Track.",
        "d100_min": 85,
        "d100_max": 86,
        "gold_value": 90,
        "modifier_number": 3
    },
    {
        "name": "Book of Skill",
        "description": "Roll 1d10 and gain +5 Skill Bonus to the skill rolled (maximum +20).",
        "d100_min": 87,
        "d100_max": 88,
        "gold_value": 0,
        "modifier_number": 5
    },
    {
        "name": "Golden Key",
        "description": "A solid gold key, shade in 1 pip on the Key Track and add the key to the Adventure Sheet.",
        "d100_min": 89,
        "d100_max": 90,
        "gold_value": 110,
        "modifier_number": 1
    },
    {
        "name": "Potion of Lesser Cure Disease",
        "description": "Drink to remove up to 2 shaded pips on the Disease Track.",
        "d100_min": 91,
        "d100_max": 92,
        "gold_value": 130,
        "modifier_number": 2
    },
    {
        "name": "Money Pouch",
        "description": "The pouch contains some gold coins.",
        "d100_min": 93,
        "d100_max": 94,
        "gold_value": 140,
        "modifier_number": 0
    },
    {
        "name": "Bag of Gems",
        "description": "Several precious gems are found in a leather pouch.",
        "d100_min": 95,
        "d100_max": 96,
        "gold_value": 290,
        "modifier_number": 0
    },
    {
        "name": "Skeleton Key",
        "description": "Add Skeleton Key 197 to the adventure sheet, whilst the Adventuer has the key and they wish to open a door or chest that is locked, the skeleton key may be used by rolling 1d10 on the Skeleton Key table.",
        "d100_min": 97,
        "d100_max": 97,
        "gold_value": 300,
        "modifier_number": 0
    },
    {
        "name": "Potion of Lesser Fate",
        "description": "Drink to add +20 to a result when rolling on the next table.",
        "d100_min": 98,
        "d100_max": 98,
        "gold_value": 400,
        "modifier_number": 20
    },
    {
        "name": "Treasure",
        "description": "A Treasure is found, roll on Table TA - Treasure A.",
        "d100_min": 99,
        "d100_max": 100,
        "gold_value": 0,
        "modifier_number": 0
    }
]