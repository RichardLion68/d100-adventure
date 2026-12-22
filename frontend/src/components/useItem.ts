import { post } from "../api/client";

/** Drinks a potion/brew/elixir from the belt or the Item Backpack; resolves with what happened. */
export async function drinkItem(
  adventurerId: string,
  target: { source: "belt"; belt_item_id: string } | { source: "backpack"; slot: number },
): Promise<string> {
  const res = await post<{ message: string }>(`/adventurers/${adventurerId}/use-item`, target);
  return res.message;
}

export const errorText = (err: unknown, fallback: string): string =>
  (err as { detail?: string })?.detail ?? fallback;
