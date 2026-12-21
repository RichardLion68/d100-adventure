/**
 * "Change Equipped Items" combat action (Book 1): by forfeiting their attack the adventurer may
 * put away ONE item from the Main/Off Hand or Belt into the backpack and equip ONE backpack item
 * to the Main/Off Hand or Belt.
 */
import { useEffect, useState } from "react";
import { get, post } from "../../api/client";

interface EquippedItem {
  name: string;
}
interface BeltItem {
  id: string;
  slot: number;
  item_name: string;
}
interface Props {
  adventurerId: string;
  mainHand?: EquippedItem;
  offHand?: EquippedItem;
  beltItems: BeltItem[];
  /** Called after a successful change with a one-line summary for the combat log. */
  onDone: (summary: string) => void;
  onCancel: () => void;
}
interface EqBackpackItem {
  slot: number;
  name: string;
  item_category: string;
}
interface ItemBackpackItem {
  slot: number;
  item_name: string;
  quantity: number;
}
type Unequip =
  | { type: "hand"; slot: "Main Hand" | "Off Hand"; label: string }
  | { type: "belt"; belt_item_id: string; slot: number; label: string }
  | null;
type Equip =
  | { type: "hand"; backpack_slot: number; slot: "Main Hand" | "Off Hand"; label: string }
  | { type: "belt"; item_backpack_slot: number; slot: number; label: string }
  | null;

const chip = (active: boolean): React.CSSProperties => ({
  fontSize: "0.78rem",
  outline: active ? "2px solid var(--accent)" : undefined,
});

export default function ChangeEquippedItemsCard({
  adventurerId,
  mainHand,
  offHand,
  beltItems,
  onDone,
  onCancel,
}: Props) {
  const [eqBackpack, setEqBackpack] = useState<EqBackpackItem[] | null>(null);
  const [itemBackpack, setItemBackpack] = useState<ItemBackpackItem[] | null>(null);
  const [unequip, setUnequip] = useState<Unequip>(null);
  const [equip, setEquip] = useState<Equip>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    get<EqBackpackItem[]>(`/adventurers/${adventurerId}/equipment-backpack`)
      .then((r) => live && setEqBackpack(r))
      .catch(() => live && setEqBackpack([]));
    get<ItemBackpackItem[]>(`/adventurers/${adventurerId}/item-backpack`)
      .then((r) => live && setItemBackpack(r))
      .catch(() => live && setItemBackpack([]));
    return () => {
      live = false;
    };
  }, [adventurerId]);

  const handFree = (slot: "Main Hand" | "Off Hand") => {
    const occupied = slot === "Main Hand" ? mainHand : offHand;
    return !occupied || (unequip?.type === "hand" && unequip.slot === slot);
  };
  const beltFree = (slot: number) =>
    !beltItems.some((b) => b.slot === slot) ||
    (unequip?.type === "belt" && unequip.slot === slot);

  const confirm = async () => {
    setBusy(true);
    setError(null);
    try {
      await post(`/adventurers/${adventurerId}/change-equipped-items`, {
        unequip: unequip
          ? unequip.type === "hand"
            ? { type: "hand", slot: unequip.slot }
            : { type: "belt", belt_item_id: unequip.belt_item_id }
          : null,
        equip: equip
          ? equip.type === "hand"
            ? { type: "hand", backpack_slot: equip.backpack_slot, slot: equip.slot }
            : { type: "belt", item_backpack_slot: equip.item_backpack_slot, slot: equip.slot }
          : null,
      });
      const parts: string[] = [];
      if (unequip) parts.push(`put away ${unequip.label}`);
      if (equip)
        parts.push(
          `equipped ${equip.label} to ${equip.type === "hand" ? equip.slot : `Belt slot ${equip.slot}`}`,
        );
      onDone(parts.join(" and "));
    } catch (e) {
      const err = e as { detail?: string; message?: string };
      setError(err.detail ?? err.message ?? "Could not change items.");
      setBusy(false);
    }
  };

  const hands = [
    { slot: "Main Hand" as const, item: mainHand },
    { slot: "Off Hand" as const, item: offHand },
  ];
  const weaponsAndShields = (eqBackpack ?? []).filter(
    (i) => i.item_category === "weapon" || i.item_category === "shield",
  );

  return (
    <>
      <div style={{ fontSize: "0.78rem", color: "var(--text-secondary)" }}>
        Forfeit your attack to put away one item (Main/Off Hand or Belt) and equip one item from
        your backpack (Main/Off Hand or Belt). Either is optional, but choose at least one.
      </div>

      <div style={{ fontSize: "0.8rem", fontWeight: 600 }}>Put away</div>
      <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap" }}>
        {hands.map(({ slot, item }) =>
          item ? (
            <button
              key={slot}
              className="game-button"
              style={chip(unequip?.type === "hand" && unequip.slot === slot)}
              onClick={() =>
                setUnequip(
                  unequip?.type === "hand" && unequip.slot === slot
                    ? null
                    : { type: "hand", slot, label: item.name },
                )
              }
            >
              {slot}: {item.name}
            </button>
          ) : null,
        )}
        {beltItems.map((b) => (
          <button
            key={b.id}
            className="game-button"
            style={chip(unequip?.type === "belt" && unequip.belt_item_id === b.id)}
            onClick={() =>
              setUnequip(
                unequip?.type === "belt" && unequip.belt_item_id === b.id
                  ? null
                  : { type: "belt", belt_item_id: b.id, slot: b.slot, label: b.item_name },
              )
            }
          >
            🎒 Belt {b.slot}: {b.item_name}
          </button>
        ))}
        {!mainHand && !offHand && beltItems.length === 0 && (
          <span style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>
            Nothing equipped to put away.
          </span>
        )}
      </div>

      <div style={{ fontSize: "0.8rem", fontWeight: 600 }}>Equip from backpack</div>
      {eqBackpack === null || itemBackpack === null ? (
        <span style={{ fontSize: "0.75rem" }}>Loading backpack…</span>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "0.4rem" }}>
          {weaponsAndShields.map((i) => {
            const targets = (
              i.item_category === "shield" ? ["Off Hand"] : ["Main Hand", "Off Hand"]
            ) as ("Main Hand" | "Off Hand")[];
            return (
              <div key={`eq${i.slot}`} style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap", alignItems: "center" }}>
                <span style={{ fontSize: "0.78rem", minWidth: "9rem" }}>
                  {i.name} ({i.item_category})
                </span>
                {targets.map((t) => (
                  <button
                    key={t}
                    className="game-button"
                    disabled={!handFree(t)}
                    title={handFree(t) ? undefined : `${t} is occupied — put that item away first`}
                    style={chip(
                      equip?.type === "hand" && equip.backpack_slot === i.slot && equip.slot === t,
                    )}
                    onClick={() =>
                      setEquip(
                        equip?.type === "hand" && equip.backpack_slot === i.slot && equip.slot === t
                          ? null
                          : { type: "hand", backpack_slot: i.slot, slot: t, label: i.name },
                      )
                    }
                  >
                    → {t}
                  </button>
                ))}
              </div>
            );
          })}
          {itemBackpack.map((i) => (
            <div key={`it${i.slot}`} style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap", alignItems: "center" }}>
              <span style={{ fontSize: "0.78rem", minWidth: "9rem" }}>
                {i.item_name}
                {i.quantity > 1 ? ` ×${i.quantity}` : ""}
              </span>
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  className="game-button"
                  disabled={!beltFree(n)}
                  title={beltFree(n) ? undefined : `Belt slot ${n} is occupied`}
                  style={chip(
                    equip?.type === "belt" && equip.item_backpack_slot === i.slot && equip.slot === n,
                  )}
                  onClick={() =>
                    setEquip(
                      equip?.type === "belt" && equip.item_backpack_slot === i.slot && equip.slot === n
                        ? null
                        : { type: "belt", item_backpack_slot: i.slot, slot: n, label: i.item_name },
                    )
                  }
                >
                  → Belt {n}
                </button>
              ))}
            </div>
          ))}
          {weaponsAndShields.length === 0 && itemBackpack.length === 0 && (
            <span style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>
              Your backpack has no weapons, shields or belt items.
            </span>
          )}
        </div>
      )}

      {error && (
        <div className="dice-error" style={{ fontSize: "0.8rem" }}>
          {error}
        </div>
      )}
      <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
        <button
          className="game-button primary"
          style={{ fontSize: "0.82rem" }}
          disabled={busy || (!unequip && !equip)}
          onClick={confirm}
        >
          🔄 Confirm Change (forfeits attack)
        </button>
        <button className="game-button" style={{ fontSize: "0.82rem" }} disabled={busy} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </>
  );
}
