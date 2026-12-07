import * as React from "react";
import {
  Activity,
  Bell,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronUp,
  Copy,
  Minus,
  Plus,
  RefreshCw,
  RotateCcw,
  Rss,
  Search,
  SlidersHorizontal,
  Star,
  X,
} from "lucide-react";
import { WatchlistDialog } from "@/components/feed/WatchlistDialog";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { groupFeedEntries, summarizeWindow } from "@/lib/feed";
import { formatTimestamp, nowTs, timeAgo } from "@/lib/format";
import { cn, deterministicColor, initialsFor } from "@/lib/utils";
import { matchingWatchRules } from "@/lib/watch";
import { useCatalogStore } from "@/stores/useCatalogStore";
import { useUiStore } from "@/stores/useUiStore";

type FilterKind = "all" | "added" | "removed" | "returned";

const COLLAPSE_LIMIT = 6;

function formatBatchSummary(
  added: number,
  removed: number,
  returned: number,
): string {
  const parts: string[] = [];
  if (added > 0) parts.push(`added ${added}`);
  if (removed > 0) parts.push(`removed ${removed}`);
  if (returned > 0) parts.push(`restored ${returned}`);
  if (parts.length === 0) return "updated catalog";
  const total = added + removed + returned;
  return `${parts.join(", ")} model${total === 1 ? "" : "s"}`;
}

export function FeedView() {
  const focusGatewayInCatalog = useUiStore((s) => s.focusGatewayInCatalog);
  const setView = useUiStore((s) => s.setView);
  const setDetailPk = useUiStore((s) => s.setDetailPk);

  const changelog = useCatalogStore((s) => s.changelog);
  const hasMoreChangelog = useCatalogStore((s) => s.hasMoreChangelog);
  const unackedCount = useCatalogStore((s) => s.unackedCount);
  const gateways = useCatalogStore((s) => s.gateways);
  const models = useCatalogStore((s) => s.models);
  const watchRules = useCatalogStore((s) => s.watchRules);
  const fetchingIds = useCatalogStore((s) => s.fetchingIds);
  const loadChangelog = useCatalogStore((s) => s.loadChangelog);
  const loadMoreChangelog = useCatalogStore((s) => s.loadMoreChangelog);
  const ackAllChanges = useCatalogStore((s) => s.ackAllChanges);
  const ackChangeEntries = useCatalogStore((s) => s.ackChangeEntries);
  const refreshGatewaysAction = useCatalogStore((s) => s.refreshGatewaysAction);
  const setModelFavoriteAction = useCatalogStore((s) => s.setModelFavoriteAction);

  const [filter, setFilter] = React.useState<FilterKind>("all");
  const [gatewayFilter, setGatewayFilter] = React.useState<string>("all");
  const [unreadOnly, setUnreadOnly] = React.useState(false);
  const [watchedOnly, setWatchedOnly] = React.useState(false);
  const [watchlistOpen, setWatchlistOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [expandedBatches, setExpandedBatches] = React.useState<
    Record<string, boolean>
  >({});
  const [loadingMore, setLoadingMore] = React.useState(false);

  React.useEffect(() => {
    void loadChangelog();
  }, [loadChangelog]);

  const modelByPk = React.useMemo(() => {
    const map = new Map<number, (typeof models)[number]>();
    for (const m of models) map.set(m.pk, m);
    return map;
  }, [models]);

  const windowStats = React.useMemo(
    () => summarizeWindow(changelog, 7),
    [changelog],
  );
  const windowTotal =
    windowStats.added + windowStats.removed + windowStats.returned;

  const gatewayActivity7d = React.useMemo(() => {
    const cutoff = nowTs() - 7 * 86400;
    const map = new Map<
      string,
      { id: string; name: string; count: number; added: number; removed: number }
    >();
    for (const e of changelog) {
      if (e.at < cutoff) continue;
      let rec = map.get(e.gateway_id);
      if (!rec) {
        rec = {
          id: e.gateway_id,
          name: e.gateway_name,
          count: 0,
          added: 0,
          removed: 0,
        };
        map.set(e.gateway_id, rec);
      }
      rec.count += 1;
      if (e.change === "added") rec.added += 1;
      else if (e.change === "removed") rec.removed += 1;
    }
    return Array.from(map.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);
  }, [changelog]);

  const maxGwActivity = gatewayActivity7d[0]?.count ?? 1;

  const typeCounts = React.useMemo(() => {
    const counts = { all: 0, added: 0, removed: 0, returned: 0 };
    for (const e of changelog) {
      if (gatewayFilter !== "all" && e.gateway_id !== gatewayFilter) continue;
      if (unreadOnly && e.ack) continue;
      if (
        watchedOnly &&
        matchingWatchRules(watchRules, e.model_id, e.gateway_id).length === 0
      ) {
        continue;
      }
      counts.all += 1;
      if (e.change === "added") counts.added += 1;
      else if (e.change === "removed") counts.removed += 1;
      else if (e.change === "returned") counts.returned += 1;
    }
    return counts;
  }, [changelog, gatewayFilter, unreadOnly, watchedOnly, watchRules]);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return changelog.filter((e) => {
      if (filter !== "all" && e.change !== filter) return false;
      if (gatewayFilter !== "all" && e.gateway_id !== gatewayFilter) return false;
      if (unreadOnly && e.ack) return false;
      if (
        watchedOnly &&
        matchingWatchRules(watchRules, e.model_id, e.gateway_id).length === 0
      ) {
        return false;
      }
      if (q) {
        const matchModel = e.model_id.toLowerCase().includes(q);
        const matchGw = e.gateway_name.toLowerCase().includes(q);
        const matchOwner = (e.owner ?? "").toLowerCase().includes(q);
        if (!matchModel && !matchGw && !matchOwner) return false;
      }
      return true;
    });
  }, [changelog, filter, gatewayFilter, unreadOnly, watchedOnly, watchRules, query]);

  const dayGroups = React.useMemo(() => groupFeedEntries(filtered), [filtered]);

  const isSyncing = fetchingIds.length > 0;
  const hasActiveFilter =
    filter !== "all" ||
    gatewayFilter !== "all" ||
    unreadOnly ||
    watchedOnly ||
    query.trim().length > 0;

  const resetFilters = () => {
    setFilter("all");
    setGatewayFilter("all");
    setUnreadOnly(false);
    setWatchedOnly(false);
    setQuery("");
  };

  const handleLoadMore = async () => {
    setLoadingMore(true);
    try {
      await loadMoreChangelog();
    } finally {
      setLoadingMore(false);
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-6 py-5">
      <div className="w-full space-y-4">
        <PageHeader
          title="Updates Feed"
          subtitle={
            unackedCount > 0
              ? `${unackedCount} unread update${unackedCount === 1 ? "" : "s"} · ${windowTotal} changes in the last 7 days`
              : windowTotal > 0
                ? `All caught up · ${windowTotal} changes in the last 7 days`
                : "Timeline of models added, removed, or returned across your gateways."
          }
          actions={
            unackedCount > 0 ? (
              <Button
                variant="soft"
                size="sm"
                onClick={() => void ackAllChanges()}
              >
                <CheckCheck className="h-3.5 w-3.5" />
                Mark all read ({unackedCount})
              </Button>
            ) : undefined
          }
        />

        {/* Single unified filter bar */}
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5">
          <div className="flex items-center gap-1">
            {(["all", "added", "removed", "returned"] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setFilter(k)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium capitalize transition-colors cursor-pointer",
                  filter === k
                    ? "bg-[var(--accent-primary)]/16 text-[var(--accent-primary)]"
                    : "text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]",
                )}
              >
                <span>{k}</span>
                <span className="font-mono text-[10px] opacity-75">
                  {typeCounts[k]}
                </span>
              </button>
            ))}
          </div>

          <div className="h-4 w-px bg-[var(--border-subtle)]" />

          <select
            aria-label="Filter by gateway"
            value={gatewayFilter}
            onChange={(e) => setGatewayFilter(e.target.value)}
            className="h-7 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 text-xs text-[var(--text-primary)] cursor-pointer"
          >
            <option value="all">All gateways</option>
            {gateways.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setUnreadOnly((v) => !v)}
            className={cn(
              "inline-flex h-7 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors cursor-pointer",
              unreadOnly
                ? "border-[var(--accent-primary)]/50 bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]"
                : "border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]",
            )}
          >
            <span
              className={cn(
                "h-1.5 w-1.5 rounded-full",
                unreadOnly
                  ? "bg-[var(--accent-primary)]"
                  : "bg-[var(--text-muted)]",
              )}
            />
            Unread
          </button>

          {watchRules.length > 0 && (
            <button
              type="button"
              onClick={() => setWatchedOnly((v) => !v)}
              className={cn(
                "inline-flex h-7 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors cursor-pointer",
                watchedOnly
                  ? "border-[var(--accent-primary)]/50 bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]"
                  : "border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]",
              )}
            >
              <Bell className="h-3 w-3" />
              Watched
            </button>
          )}

          {hasActiveFilter && (
            <button
              type="button"
              onClick={resetFilters}
              className="text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              Reset
            </button>
          )}

          <div className="relative ml-auto min-w-[160px] flex-1 sm:max-w-[240px]">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search feed…"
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

        {/* 2-Column Layout: Timeline Stream + Sticky Insights Rail */}
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_290px]">
          {/* Left: Vertical Timeline Stream */}
          <div className="min-w-0">
            {dayGroups.length === 0 ? (
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6 py-16 text-center">
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--bg-elevated)] text-[var(--text-muted)]">
                  <Rss className="h-5 w-5" />
                </div>
                <p className="mt-3 text-xs font-semibold text-[var(--text-primary)]">
                  {hasActiveFilter
                    ? "No updates match your filters"
                    : "Your feed is quiet so far"}
                </p>
                <p className="mx-auto mt-1 max-w-sm text-[11px] leading-relaxed text-[var(--text-muted)]">
                  {hasActiveFilter
                    ? "Try clearing your filters or searching for a different model."
                    : "When any connected gateway adds, removes, or restores models on sync, updates will stream into this timeline."}
                </p>
                <div className="mt-4 flex justify-center gap-2">
                  {hasActiveFilter ? (
                    <Button variant="secondary" size="sm" onClick={resetFilters}>
                      Reset filters
                    </Button>
                  ) : (
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={isSyncing}
                      onClick={() => void refreshGatewaysAction(null)}
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      Sync gateways now
                    </Button>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-6">
                {dayGroups.map((day) => {
                  const dayEventCount = day.batches.reduce(
                    (acc, b) => acc + b.entries.length,
                    0,
                  );

                  return (
                    <section key={day.dayKey} className="space-y-3">
                      {/* Date header pill */}
                      <div className="flex items-center gap-2.5">
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1 text-[11px] font-semibold text-[var(--text-primary)]">
                          <span>{day.label}</span>
                          <span className="font-mono text-[10px] font-normal text-[var(--text-muted)]">
                            {dayEventCount}
                          </span>
                        </span>
                        <div className="h-px flex-1 bg-[var(--border-subtle)]/80" />
                      </div>

                      {/* Vertical timeline rail */}
                      <div className="relative ml-3 space-y-3.5 border-l-2 border-[var(--border-subtle)] pl-5">
                        {day.batches.map((batch) => {
                          const isExpanded = Boolean(expandedBatches[batch.key]);
                          const visibleEntries = isExpanded
                            ? batch.entries
                            : batch.entries.slice(0, COLLAPSE_LIMIT);
                          const hiddenCount =
                            batch.entries.length - visibleEntries.length;
                          const hasUnread = batch.unreadIds.length > 0;
                          const nodeTone =
                            batch.addedCount >= batch.removedCount &&
                            batch.addedCount > 0
                              ? "ok"
                              : batch.removedCount > 0
                                ? "error"
                                : "info";

                          return (
                            <article
                              key={batch.key}
                              className={cn(
                                "relative overflow-hidden rounded-2xl border bg-[var(--bg-surface)] transition-colors",
                                hasUnread
                                  ? "border-[var(--accent-primary)]/35"
                                  : "border-[var(--border-subtle)]",
                              )}
                            >
                              {/* Timeline node dot on the rail */}
                              <span
                                className={cn(
                                  "absolute -left-[27px] top-4 h-2.5 w-2.5 rounded-full ring-4 ring-[var(--bg-canvas)]",
                                  hasUnread
                                    ? "bg-[var(--accent-primary)]"
                                    : nodeTone === "ok"
                                      ? "bg-[var(--status-ok)]"
                                      : nodeTone === "error"
                                        ? "bg-[var(--status-error)]"
                                        : "bg-[var(--status-info)]",
                                )}
                              />

                              {/* Batch header */}
                              <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                                <div className="flex min-w-0 items-center gap-2.5">
                                  <span
                                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-[10px] font-bold text-white"
                                    style={{
                                      backgroundColor: deterministicColor(
                                        batch.gateway_name,
                                      ),
                                    }}
                                  >
                                    {initialsFor(batch.gateway_name)}
                                  </span>
                                  <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                                      <span className="font-semibold text-[var(--text-primary)]">
                                        {batch.gateway_name}
                                      </span>
                                      <span className="text-[var(--text-muted)]">
                                        {formatBatchSummary(
                                          batch.addedCount,
                                          batch.removedCount,
                                          batch.returnedCount,
                                        )}
                                      </span>
                                    </div>
                                  </div>
                                </div>

                                <div className="flex shrink-0 items-center gap-2">
                                  <span
                                    title={formatTimestamp(batch.at)}
                                    className="font-mono text-[11px] text-[var(--text-muted)]"
                                  >
                                    {timeAgo(batch.at)}
                                  </span>
                                  {hasUnread && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        void ackChangeEntries(batch.unreadIds)
                                      }
                                      className="inline-flex items-center gap-1 rounded-lg bg-[var(--accent-primary)]/12 px-2 py-0.5 text-[11px] font-medium text-[var(--accent-primary)] transition-colors hover:bg-[var(--accent-primary)]/20 cursor-pointer"
                                    >
                                      <Check className="h-3 w-3" />
                                      Read
                                    </button>
                                  )}
                                </div>
                              </div>

                              {/* Compact model rows */}
                              <div className="border-t border-[var(--border-subtle)]/70 divide-y divide-[var(--border-subtle)]/50">
                                {visibleEntries.map((entry) => {
                                  const isAdded = entry.change === "added";
                                  const isRemoved = entry.change === "removed";
                                  const isReturned =
                                    entry.change === "returned";
                                  const liveModel =
                                    entry.model_pk !== null
                                      ? modelByPk.get(entry.model_pk)
                                      : undefined;
                                  const isWatched =
                                    matchingWatchRules(
                                      watchRules,
                                      entry.model_id,
                                      entry.gateway_id,
                                    ).length > 0;

                                  return (
                                    <div
                                      key={entry.id}
                                      onClick={() => {
                                        if (entry.model_pk !== null) {
                                          setDetailPk(entry.model_pk);
                                        } else {
                                          focusGatewayInCatalog(
                                            entry.gateway_id,
                                          );
                                          setView(
                                            isRemoved
                                              ? { kind: "removed" }
                                              : { kind: "new" },
                                          );
                                        }
                                      }}
                                      role="button"
                                      tabIndex={0}
                                      onKeyDown={(e) => {
                                        if (
                                          e.key === "Enter" ||
                                          e.key === " "
                                        ) {
                                          e.preventDefault();
                                          if (entry.model_pk !== null) {
                                            setDetailPk(entry.model_pk);
                                          }
                                        }
                                      }}
                                      className="group flex items-center gap-3 px-4 py-2 transition-colors hover:bg-[var(--bg-elevated)]/45 cursor-pointer"
                                    >
                                      <span
                                        className={cn(
                                          "flex h-5 w-5 shrink-0 items-center justify-center rounded-md",
                                          isAdded &&
                                            "bg-[var(--status-ok)]/14 text-[var(--status-ok)]",
                                          isRemoved &&
                                            "bg-[var(--status-error)]/14 text-[var(--status-error)]",
                                          isReturned &&
                                            "bg-[var(--status-info)]/14 text-[var(--status-info)]",
                                        )}
                                      >
                                        {isAdded && (
                                          <Plus className="h-3 w-3" />
                                        )}
                                        {isRemoved && (
                                          <Minus className="h-3 w-3" />
                                        )}
                                        {isReturned && (
                                          <RotateCcw className="h-3 w-3" />
                                        )}
                                      </span>

                                      <div className="flex min-w-0 flex-1 items-center gap-2">
                                        <span
                                          className={cn(
                                            "truncate font-mono text-[12px] font-medium",
                                            isRemoved
                                              ? "text-[var(--text-muted)] line-through"
                                              : "text-[var(--text-primary)]",
                                          )}
                                        >
                                          {entry.model_id}
                                        </span>
                                        {entry.owner && (
                                          <span className="hidden truncate text-[11px] text-[var(--text-muted)] sm:inline">
                                            · {entry.owner}
                                          </span>
                                        )}
                                        {isWatched && (
                                          <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-[var(--accent-primary)]/16 px-1.5 py-0.5 text-[9.5px] font-semibold text-[var(--accent-primary)]">
                                            <Bell className="h-2.5 w-2.5" />
                                            WATCHED
                                          </span>
                                        )}
                                        {!entry.ack && (
                                          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent-primary)]" />
                                        )}
                                      </div>

                                      <div className="flex shrink-0 items-center gap-1">
                                        <button
                                          type="button"
                                          title="Copy model ID"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            void navigator.clipboard?.writeText(
                                              entry.model_id,
                                            );
                                            toast.success(
                                              "Copied model ID",
                                              entry.model_id,
                                            );
                                          }}
                                          className="inline-flex h-6 w-6 items-center justify-center rounded-md text-[var(--text-muted)] opacity-0 transition-opacity hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] group-hover:opacity-100 cursor-pointer"
                                        >
                                          <Copy className="h-3 w-3" />
                                        </button>

                                        {liveModel && !isRemoved && (
                                          <button
                                            type="button"
                                            title={
                                              liveModel.favorite
                                                ? "Unfavorite"
                                                : "Favorite"
                                            }
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              void setModelFavoriteAction(
                                                liveModel.pk,
                                                !liveModel.favorite,
                                              );
                                            }}
                                            className={cn(
                                              "inline-flex h-6 w-6 items-center justify-center rounded-md transition-opacity hover:bg-[var(--bg-elevated)] cursor-pointer",
                                              liveModel.favorite
                                                ? "opacity-100"
                                                : "opacity-0 group-hover:opacity-100",
                                            )}
                                          >
                                            <Star
                                              className={cn(
                                                "h-3 w-3",
                                                liveModel.favorite
                                                  ? "fill-[var(--star-gold)] text-[var(--star-gold)]"
                                                  : "text-[var(--text-muted)]",
                                              )}
                                            />
                                          </button>
                                        )}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>

                              {/* Expand / collapse footer */}
                              {batch.entries.length > COLLAPSE_LIMIT && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedBatches((s) => ({
                                      ...s,
                                      [batch.key]: !s[batch.key],
                                    }))
                                  }
                                  className="flex w-full items-center justify-center gap-1.5 border-t border-[var(--border-subtle)]/70 bg-[var(--bg-elevated)]/20 py-1.5 text-[11px] font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-elevated)]/50 hover:text-[var(--text-primary)] cursor-pointer"
                                >
                                  {isExpanded ? (
                                    <>
                                      <ChevronUp className="h-3.5 w-3.5" />
                                      Show fewer
                                    </>
                                  ) : (
                                    <>
                                      <ChevronDown className="h-3.5 w-3.5" />
                                      Show {hiddenCount} more model
                                      {hiddenCount === 1 ? "" : "s"}
                                    </>
                                  )}
                                </button>
                              )}
                            </article>
                          );
                        })}
                      </div>
                    </section>
                  );
                })}

                {hasMoreChangelog && (
                  <div className="flex justify-center pt-1">
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={loadingMore}
                      onClick={() => void handleLoadMore()}
                    >
                      {loadingMore ? "Loading…" : "Load older updates"}
                    </Button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right: Sticky Insights & Watchlist Rail */}
          <aside className="space-y-4 lg:sticky lg:top-0">
            {/* 7-Day Activity Pulse */}
            <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]">
                  <Activity className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                  7-Day Pulse
                </h2>
                <span className="font-mono text-xs font-semibold text-[var(--text-primary)]">
                  {windowTotal}
                </span>
              </div>

              {/* Stacked proportion bar */}
              <div className="mt-3 flex h-2 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]">
                {windowTotal > 0 && (
                  <>
                    {windowStats.added > 0 && (
                      <div
                        style={{
                          width: `${(windowStats.added / windowTotal) * 100}%`,
                        }}
                        className="bg-[var(--status-ok)]"
                      />
                    )}
                    {windowStats.removed > 0 && (
                      <div
                        style={{
                          width: `${(windowStats.removed / windowTotal) * 100}%`,
                        }}
                        className="bg-[var(--status-error)]"
                      />
                    )}
                    {windowStats.returned > 0 && (
                      <div
                        style={{
                          width: `${(windowStats.returned / windowTotal) * 100}%`,
                        }}
                        className="bg-[var(--status-info)]"
                      />
                    )}
                  </>
                )}
              </div>

              <div className="mt-3 space-y-1">
                <PulseRow
                  label="Added"
                  count={windowStats.added}
                  tone="ok"
                  active={filter === "added"}
                  onClick={() =>
                    setFilter(filter === "added" ? "all" : "added")
                  }
                />
                <PulseRow
                  label="Removed"
                  count={windowStats.removed}
                  tone="error"
                  active={filter === "removed"}
                  onClick={() =>
                    setFilter(filter === "removed" ? "all" : "removed")
                  }
                />
                <PulseRow
                  label="Returned"
                  count={windowStats.returned}
                  tone="info"
                  active={filter === "returned"}
                  onClick={() =>
                    setFilter(filter === "returned" ? "all" : "returned")
                  }
                />
              </div>
            </section>

            {/* Most Active Gateways (7d) */}
            <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]">
                  Active Gateways
                </h2>
                <span className="text-[10px] text-[var(--text-muted)]">
                  7 days
                </span>
              </div>

              {gatewayActivity7d.length === 0 ? (
                <p className="mt-2.5 text-[11px] text-[var(--text-muted)]">
                  No gateway activity in the last 7 days.
                </p>
              ) : (
                <div className="mt-3 space-y-2.5">
                  {gatewayActivity7d.map((gw) => {
                    const active = gatewayFilter === gw.id;
                    return (
                      <button
                        key={gw.id}
                        type="button"
                        onClick={() =>
                          setGatewayFilter(active ? "all" : gw.id)
                        }
                        className={cn(
                          "w-full rounded-xl px-2 py-1.5 text-left transition-colors cursor-pointer",
                          active
                            ? "bg-[var(--accent-primary)]/12"
                            : "hover:bg-[var(--bg-elevated)]/60",
                        )}
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="flex min-w-0 items-center gap-2">
                            <span
                              className="h-2 w-2 shrink-0 rounded-full"
                              style={{
                                backgroundColor: deterministicColor(gw.name),
                              }}
                            />
                            <span className="truncate font-medium text-[var(--text-primary)]">
                              {gw.name}
                            </span>
                          </span>
                          <span className="shrink-0 font-mono text-[11px] text-[var(--text-muted)]">
                            {gw.count}
                          </span>
                        </div>
                        <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${Math.max(8, (gw.count / maxGwActivity) * 100)}%`,
                              backgroundColor: deterministicColor(gw.name),
                            }}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Watchlist Quick Panel */}
            <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]">
                  <Bell className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                  Watchlist
                </h2>
                <button
                  type="button"
                  onClick={() => setWatchlistOpen(true)}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--accent-primary)] hover:underline cursor-pointer"
                >
                  <SlidersHorizontal className="h-3 w-3" />
                  Manage
                </button>
              </div>

              {watchRules.length === 0 ? (
                <div className="mt-2.5 space-y-2.5">
                  <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">
                    Track patterns like{" "}
                    <code className="rounded bg-[var(--bg-elevated)] px-1 py-0.5 font-mono text-[10px] text-[var(--text-secondary)]">
                      claude*
                    </code>{" "}
                    or{" "}
                    <code className="rounded bg-[var(--bg-elevated)] px-1 py-0.5 font-mono text-[10px] text-[var(--text-secondary)]">
                      *:free
                    </code>{" "}
                    for instant Feed highlights & OS alerts.
                  </p>
                  <Button
                    variant="secondary"
                    size="sm"
                    className="w-full"
                    onClick={() => setWatchlistOpen(true)}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add watch rule
                  </Button>
                </div>
              ) : (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {watchRules.map((rule) => (
                    <button
                      key={rule.id}
                      type="button"
                      onClick={() => setWatchedOnly((v) => !v)}
                      title={
                        rule.notify
                          ? "Alerts enabled (click to filter watched)"
                          : "Alerts muted"
                      }
                      className={cn(
                        "inline-flex items-center gap-1 rounded-lg border px-2 py-1 font-mono text-[11px] transition-colors cursor-pointer",
                        watchedOnly
                          ? "border-[var(--accent-primary)]/45 bg-[var(--accent-primary)]/14 text-[var(--accent-primary)]"
                          : "border-[var(--border-subtle)] bg-[var(--bg-elevated)]/50 text-[var(--text-secondary)] hover:border-[var(--border-strong)]",
                      )}
                    >
                      <span
                        className={cn(
                          "h-1.5 w-1.5 rounded-full",
                          rule.notify
                            ? "bg-[var(--accent-primary)]"
                            : "bg-[var(--text-muted)]",
                        )}
                      />
                      {rule.pattern}
                    </button>
                  ))}
                </div>
              )}
            </section>
          </aside>
        </div>
      </div>

      <WatchlistDialog open={watchlistOpen} onOpenChange={setWatchlistOpen} />
    </div>
  );
}

function PulseRow({
  label,
  count,
  tone,
  active,
  onClick,
}: {
  label: string;
  count: number;
  tone: "ok" | "error" | "info";
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-xs transition-colors cursor-pointer",
        active
          ? "bg-[var(--accent-primary)]/12 font-medium text-[var(--text-primary)]"
          : "text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]/60",
      )}
    >
      <span className="flex items-center gap-2">
        <span
          className={cn(
            "h-2 w-2 rounded-full",
            tone === "ok" && "bg-[var(--status-ok)]",
            tone === "error" && "bg-[var(--status-error)]",
            tone === "info" && "bg-[var(--status-info)]",
          )}
        />
        <span>{label}</span>
      </span>
      <span
        className={cn(
          "font-mono text-xs font-semibold",
          tone === "ok" && "text-[var(--status-ok)]",
          tone === "error" && "text-[var(--status-error)]",
          tone === "info" && "text-[var(--status-info)]",
        )}
      >
        {tone === "ok" ? "+" : tone === "error" ? "-" : "↺"}
        {count}
      </span>
    </button>
  );
}
