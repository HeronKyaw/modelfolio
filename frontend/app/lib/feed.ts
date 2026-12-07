import type { ChangeEntryDto } from "@/types/catalog";

export interface FeedBatch {
  key: string;
  gateway_id: string;
  gateway_name: string;
  at: number;
  entries: ChangeEntryDto[];
  addedCount: number;
  removedCount: number;
  returnedCount: number;
  unreadIds: number[];
}

export interface FeedDayGroup {
  dayKey: string;
  label: string;
  batches: FeedBatch[];
}

export interface FeedWindowSummary {
  added: number;
  removed: number;
  returned: number;
}

function dayKeyFor(ts: number): string {
  const d = new Date(ts * 1000);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function formatDayLabel(dayKey: string, nowDate = new Date()): string {
  const today = dayKeyFor(Math.floor(nowDate.getTime() / 1000));
  const yesterdayDate = new Date(nowDate.getTime() - 86400 * 1000);
  const yesterday = dayKeyFor(Math.floor(yesterdayDate.getTime() / 1000));

  if (dayKey === today) return "Today";
  if (dayKey === yesterday) return "Yesterday";

  const [y, m, d] = dayKey.split("-").map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return dt.toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: dt.getFullYear() !== nowDate.getFullYear() ? "numeric" : undefined,
  });
}

/**
 * Group flat changelog entries (sorted newest-first) into Calendar Day -> Sync Batch
 * (same gateway_id + timestamp).
 */
export function groupFeedEntries(
  entries: ChangeEntryDto[],
  nowDate = new Date(),
): FeedDayGroup[] {
  const dayMap = new Map<string, Map<string, FeedBatch>>();

  for (const entry of entries) {
    const dk = dayKeyFor(entry.at);
    let batches = dayMap.get(dk);
    if (!batches) {
      batches = new Map();
      dayMap.set(dk, batches);
    }
    const bk = `${entry.gateway_id}::${entry.at}`;
    let batch = batches.get(bk);
    if (!batch) {
      batch = {
        key: bk,
        gateway_id: entry.gateway_id,
        gateway_name: entry.gateway_name,
        at: entry.at,
        entries: [],
        addedCount: 0,
        removedCount: 0,
        returnedCount: 0,
        unreadIds: [],
      };
      batches.set(bk, batch);
    }
    batch.entries.push(entry);
    if (entry.change === "added") batch.addedCount += 1;
    else if (entry.change === "removed") batch.removedCount += 1;
    else if (entry.change === "returned") batch.returnedCount += 1;
    if (!entry.ack) batch.unreadIds.push(entry.id);
  }

  const out: FeedDayGroup[] = [];
  for (const [dayKey, batchMap] of dayMap.entries()) {
    const batches = Array.from(batchMap.values()).sort((a, b) => b.at - a.at);
    out.push({
      dayKey,
      label: formatDayLabel(dayKey, nowDate),
      batches,
    });
  }
  return out;
}

export function summarizeWindow(
  entries: ChangeEntryDto[],
  windowDays = 7,
  nowSec = Math.floor(Date.now() / 1000),
): FeedWindowSummary {
  const cutoff = nowSec - windowDays * 86400;
  let added = 0;
  let removed = 0;
  let returned = 0;
  for (const e of entries) {
    if (e.at < cutoff) continue;
    if (e.change === "added") added += 1;
    else if (e.change === "removed") removed += 1;
    else if (e.change === "returned") returned += 1;
  }
  return { added, removed, returned };
}
