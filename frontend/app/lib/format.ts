export function nowTs(): number {
  return Math.floor(Date.now() / 1000);
}

export function timeAgo(ts: number): string {
  const d = nowTs() - ts;
  if (d < 60) return "just now";
  if (d < 3600) return `${Math.floor(d / 60)}m ago`;
  if (d < 86400) return `${Math.floor(d / 3600)}h ago`;
  return `${Math.floor(d / 86400)}d ago`;
}

export function formatTimestamp(ts: number): string {
  const date = new Date(ts * 1000);
  return date.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function truncate(str: string, max: number): string {
  if (str.length <= max) return str;
  return `${str.slice(0, max)}…`;
}

export function formatContextLength(tokens: number | null | undefined): string | null {
  if (!tokens || tokens <= 0) return null;
  if (tokens >= 1_000_000) {
    const m = tokens / 1_000_000;
    return `${Number.isInteger(m) ? m : m.toFixed(1)}M ctx`;
  }
  if (tokens >= 1_000) {
    return `${Math.round(tokens / 1_000)}k ctx`;
  }
  return `${tokens} ctx`;
}

export function formatPricePerM(val: number | null | undefined): string | null {
  if (val === null || val === undefined || !Number.isFinite(val)) return null;
  if (val === 0) return "Free";
  if (val < 0.01) return `$${val.toFixed(4)}`;
  if (val < 1) return `$${val.toFixed(2)}`;
  return `$${Number(val.toFixed(2))}`;
}

export function formatPricingPair(
  prompt: number | null | undefined,
  completion: number | null | undefined,
): string | null {
  const p = formatPricePerM(prompt);
  const c = formatPricePerM(completion);
  if (!p && !c) return null;
  if (p === "Free" && (!c || c === "Free")) return "Free";
  if (p && c) return `${p} / ${c} per 1M`;
  return `${p ?? c} per 1M`;
}

export function formatBytes(bytes: number | null | undefined): string | null {
  if (!bytes || bytes <= 0) return null;
  const gb = bytes / 1_000_000_000;
  if (gb >= 1) return `${gb.toFixed(1)} GB`;
  const mb = bytes / 1_000_000;
  return `${Math.round(mb)} MB`;
}
