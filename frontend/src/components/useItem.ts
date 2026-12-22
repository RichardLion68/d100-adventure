import { post } from "../api/client";

/** Drinks a potion/brew/elixir from the belt or the Item Backpack; resolves with what happened. */
export async function drinkItem(
  adventurerId: string,
  target: { source: "belt"; belt_item_id: string } | { source: "backpack"; slot: number },
): Promise<string> {
  const res = await post<{ message: string }>(`/adventurers/${adventurerId}/use-item`, target);
  logConsumed(adventurerId, res.message);
  return res.message;
}

export const errorText = (err: unknown, fallback: string): string =>
  (err as { detail?: string })?.detail ?? fallback;

/** Adds "Consumed <item>: <result>" to the adventurer's Action Log (same storage the Game Play tab reads). */
function logConsumed(adventurerId: string, message: string) {
  const key = `actionLog-${adventurerId}`;
  try {
    const stored = localStorage.getItem(key);
    const log: unknown[] = stored ? JSON.parse(stored) : [];
    const entry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      timestamp: new Date(),
      message: `🧪 Consumed ${message}`,
      type: "info",
    };
    localStorage.setItem(key, JSON.stringify([entry, ...log].slice(0, 50)));
  } catch {
    // ignore storage errors
  }
}
