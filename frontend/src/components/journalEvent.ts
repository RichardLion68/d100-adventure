import { post } from "@/api/client";

/** Tell the Character Journal that something happened; it words the entry. Never blocks play. */
export function journalEvent(
  adventurerId: string,
  type: string,
  data: Record<string, unknown> = {},
): void {
  post(`/adventurers/${adventurerId}/journal/event`, { type, data }).catch(() => {});
}
