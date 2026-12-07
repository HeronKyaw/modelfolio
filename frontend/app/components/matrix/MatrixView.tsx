import * as React from "react";
import { Check, Grid3x3, Search, Star, X } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { formatContextLength, formatPricePerM } from "@/lib/format";
import { cn, deterministicColor, initialsFor } from "@/lib/utils";
import { useCatalogStore } from "@/stores/useCatalogStore";
import { useUiStore } from "@/stores/useUiStore";
import type { ModelDto } from "@/types/catalog";

type MatrixFilter = "all" | "shared" | "exclusive" | "favorites";

interface MatrixRow {
  modelId: string;
  byGateway: Map<string, ModelDto>;
  gwCount: number;
  hasFavorite: boolean;
  owner: string | null;
}

export function MatrixView() {
  const setDetailPk = useUiStore((s) => s.setDetailPk);

  const gateways = useCatalogStore((s) => s.gateways);
  const models = useCatalogStore((s) => s.models);

  const [filter, setFilter] = React.useState<MatrixFilter>("all");
  const [query, setQuery] = React.useState("");

  const activeGateways = React.useMemo(
    () => gateways.filter((g) => g.enabled),
    [gateways],
  );

  const rows = React.useMemo(() => {
    const map = new Map<string, MatrixRow>();
    const activeGwIds = new Set(activeGateways.map((g) => g.id));

    for (const m of models) {
      if (m.hidden || m.removed_at !== null) continue;
      if (!activeGwIds.has(m.gateway_id)) continue;

      let row = map.get(m.model_id);
      if (!row) {
        row = {
          modelId: m.model_id,
          byGateway: new Map(),
          gwCount: 0,
          hasFavorite: false,
          owner: m.owner,
        };
        map.set(m.model_id, row);
      }
      row.byGateway.set(m.gateway_id, m);
      row.gwCount = row.byGateway.size;
      if (m.favorite) row.hasFavorite = true;
      if (!row.owner && m.owner) row.owner = m.owner;
    }

    const q = query.trim().toLowerCase();
    return Array.from(map.values())
      .filter((row) => {
        if (filter === "shared" && row.gwCount < 2) return false;
        if (filter === "exclusive" && row.gwCount !== 1) return false;
        if (filter === "favorites" && !row.hasFavorite) return false;
        if (q) {
          const matchId = row.modelId.toLowerCase().includes(q);
          const matchOwner = (row.owner ?? "").toLowerCase().includes(q);
          if (!matchId && !matchOwner) return false;
        }
        return true;
      })
      .sort(
        (a, b) =>
          b.gwCount - a.gwCount ||
          a.modelId.localeCompare(b.modelId, undefined, { sensitivity: "base" }),
      );
  }, [models, activeGateways, filter, query]);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-hidden px-6 py-5">
      <PageHeader
        title="Gateway Matrix"
        subtitle="Compare model availability, pricing, and specs side-by-side across enabled gateways."
      />

      {/* Filter toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5">
        <div className="flex items-center gap-1">
          {(
            [
              ["all", "All"],
              ["shared", "Shared (2+)"],
              ["exclusive", "Exclusive"],
              ["favorites", "Favorites"],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setFilter(k)}
              className={cn(
                "rounded-lg px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer",
                filter === k
                  ? "bg-[var(--accent-primary)]/16 text-[var(--accent-primary)]"
                  : "text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]",
              )}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="relative w-56">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter models…"
            className="h-7 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] pl-8 pr-7 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
          />
          {query && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => setQuery("")}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>

      {activeGateways.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-12 text-center">
          <Grid3x3 className="h-6 w-6 text-[var(--text-muted)]" />
          <p className="mt-2.5 text-xs font-medium text-[var(--text-primary)]">
            No enabled gateways to compare
          </p>
          <p className="mt-1 text-[11px] text-[var(--text-muted)]">
            Add or enable at least one gateway to populate the matrix.
          </p>
        </div>
      ) : rows.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-12 text-center">
          <Grid3x3 className="h-6 w-6 text-[var(--text-muted)]" />
          <p className="mt-2.5 text-xs font-medium text-[var(--text-primary)]">
            No models match this matrix filter
          </p>
        </div>
      ) : (
        <div className="min-h-0 flex-1 overflow-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="sticky top-0 z-20 bg-[var(--bg-elevated)]/95 backdrop-blur-xs">
              <tr className="border-b border-[var(--border-subtle)]">
                <th className="sticky left-0 z-30 min-w-[260px] bg-[var(--bg-elevated)] px-4 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Model ({rows.length})
                </th>
                {activeGateways.map((gw) => (
                  <th
                    key={gw.id}
                    className="min-w-[130px] border-l border-[var(--border-subtle)] px-3 py-2.5 text-center"
                  >
                    <div className="inline-flex items-center gap-1.5">
                      <span
                        className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[9px] font-bold text-white"
                        style={{
                          backgroundColor: deterministicColor(gw.name),
                        }}
                      >
                        {initialsFor(gw.name)}
                      </span>
                      <span className="max-w-[100px] truncate text-[11px] font-semibold text-[var(--text-primary)]">
                        {gw.name}
                      </span>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]/70">
              {rows.slice(0, 400).map((row) => (
                <tr
                  key={row.modelId}
                  className="transition-colors hover:bg-[var(--bg-elevated)]/35"
                >
                  <td className="sticky left-0 z-10 bg-[var(--bg-surface)] px-4 py-2.5">
                    <div className="flex items-center gap-1.5">
                      {row.hasFavorite && (
                        <Star className="h-3 w-3 shrink-0 fill-[var(--star-gold)] text-[var(--star-gold)]" />
                      )}
                      <span className="max-w-[240px] truncate font-mono text-[12px] font-medium text-[var(--text-primary)]">
                        {row.modelId}
                      </span>
                    </div>
                    {row.owner && (
                      <div className="truncate text-[10px] text-[var(--text-muted)]">
                        {row.owner}
                      </div>
                    )}
                  </td>
                  {activeGateways.map((gw) => {
                    const cell = row.byGateway.get(gw.id);
                    if (!cell) {
                      return (
                        <td
                          key={gw.id}
                          className="border-l border-[var(--border-subtle)]/60 px-3 py-2.5 text-center text-[var(--text-muted)]/35"
                        >
                          —
                        </td>
                      );
                    }
                    const hint =
                      formatPricePerM(cell.pricing_prompt) ??
                      cell.param_size ??
                      formatContextLength(cell.context_length);
                    return (
                      <td
                        key={gw.id}
                        className="border-l border-[var(--border-subtle)]/60 px-2 py-2 text-center"
                      >
                        <button
                          type="button"
                          onClick={() => setDetailPk(cell.pk)}
                          title={`Inspect ${cell.model_id} on ${gw.name}`}
                          className="inline-flex flex-col items-center justify-center gap-0.5 rounded-lg px-2 py-1 transition-colors hover:bg-[var(--accent-primary)]/12 cursor-pointer"
                        >
                          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[var(--status-ok)]/16 text-[var(--status-ok)]">
                            <Check className="h-3 w-3" />
                          </span>
                          {hint && (
                            <span className="font-mono text-[9.5px] text-[var(--text-muted)]">
                              {hint}
                            </span>
                          )}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length > 400 && (
            <div className="border-t border-[var(--border-subtle)] px-4 py-2.5 text-center text-[11px] text-[var(--text-muted)]">
              Showing first 400 of {rows.length} models — use search to narrow
              results.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
