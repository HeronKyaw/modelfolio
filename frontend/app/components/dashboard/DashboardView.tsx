import * as React from "react";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Copy,
  Layers,
  Minus,
  Plus,
  RefreshCw,
  RotateCcw,
  Rss,
  Server,
  Sparkles,
  Star,
} from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { groupFeedEntries, summarizeWindow } from "@/lib/feed";
import { formatTimestamp, nowTs, timeAgo } from "@/lib/format";
import { cn, deterministicColor, initialsFor } from "@/lib/utils";
import { useCatalogStore } from "@/stores/useCatalogStore";
import { useUiStore } from "@/stores/useUiStore";

export function DashboardView() {
  const setPage = useUiStore((s) => s.setPage);
  const setView = useUiStore((s) => s.setView);
  const focusGatewayInCatalog = useUiStore((s) => s.focusGatewayInCatalog);
  const setDetailPk = useUiStore((s) => s.setDetailPk);
  const openAddGateway = useUiStore((s) => s.openAddGateway);

  const gateways = useCatalogStore((s) => s.gateways);
  const models = useCatalogStore((s) => s.models);
  const changelog = useCatalogStore((s) => s.changelog);
  const unackedCount = useCatalogStore((s) => s.unackedCount);
  const fetchingIds = useCatalogStore((s) => s.fetchingIds);
  const settings = useCatalogStore((s) => s.settings);
  const lastBgFetch = useCatalogStore((s) => s.lastBgFetch);
  const refreshGatewaysAction = useCatalogStore((s) => s.refreshGatewaysAction);

  const activeModels = React.useMemo(
    () => models.filter((m) => !m.hidden && m.removed_at === null),
    [models],
  );

  const newCutoff = nowTs() - settings.new_window_days * 86400;
  const newModelsCount = React.useMemo(
    () => activeModels.filter((m) => m.first_seen >= newCutoff).length,
    [activeModels, newCutoff],
  );

  const favoriteModels = React.useMemo(
    () => activeModels.filter((m) => m.favorite).slice(0, 8),
    [activeModels],
  );

  const totalFavorites = React.useMemo(
    () => activeModels.filter((m) => m.favorite).length,
    [activeModels],
  );

  const healthyGateways = gateways.filter(
    (g) =>
      g.enabled &&
      (g.status.last_success_at ?? 0) >= (g.status.last_error_at ?? 0) &&
      g.status.last_success_at !== null,
  ).length;
  const erroredGateways = gateways.filter(
    (g) => (g.status.last_error_at ?? 0) > (g.status.last_success_at ?? 0),
  ).length;

  const windowStats = React.useMemo(
    () => summarizeWindow(changelog, 7),
    [changelog],
  );

  const recentBatches = React.useMemo(() => {
    const days = groupFeedEntries(changelog);
    const out: ReturnType<typeof groupFeedEntries>[number]["batches"] = [];
    for (const d of days) {
      for (const b of d.batches) {
        out.push(b);
        if (out.length >= 5) return out;
      }
    }
    return out;
  }, [changelog]);

  const copyModelId = (e: React.MouseEvent, modelId: string) => {
    e.stopPropagation();
    void navigator.clipboard?.writeText(modelId);
    toast.success("Copied model ID", modelId);
  };

  if (gateways.length === 0) {
    return (
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center overflow-y-auto px-6 py-12">
        <div className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-7 text-center shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent-primary)]/14 text-[var(--accent-primary)]">
            <Server className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-lg font-semibold tracking-tight text-[var(--text-primary)]">
            Welcome to Modelfolio
          </h1>
          <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-muted)]">
            Connect your first OpenAI-compatible gateway (OpenRouter, Groq,
            Together, LiteLLM) or local Ollama instance to track models, updates,
            and pricing locally.
          </p>
          <div className="mt-5 flex items-center justify-center gap-2.5">
            <Button onClick={openAddGateway}>
              <Plus className="h-3.5 w-3.5" />
              Add your first gateway
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-6 py-5">
      <div className="w-full space-y-4">
        <PageHeader
          title="Overview"
          subtitle={
            lastBgFetch
              ? `Last background sync ${timeAgo(lastBgFetch)}`
              : "Local catalog snapshot across all connected gateways."
          }
        />

        {/* KPI Cards */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <KpiCard
            icon={Layers}
            label="Active Models"
            value={activeModels.length.toLocaleString()}
            sub={
              newModelsCount > 0
                ? `${newModelsCount} new in ${settings.new_window_days}d`
                : "Across all gateways"
            }
            accent="default"
            onClick={() => setView({ kind: "all" })}
          />
          <KpiCard
            icon={Server}
            label="Gateways"
            value={String(gateways.length)}
            sub={
              erroredGateways > 0
                ? `${erroredGateways} need attention`
                : `${healthyGateways} healthy`
            }
            accent={erroredGateways > 0 ? "error" : "ok"}
            onClick={() => setPage("gateways")}
          />
          <KpiCard
            icon={Rss}
            label="Unread Updates"
            value={String(unackedCount)}
            sub={`7d: +${windowStats.added} / -${windowStats.removed}`}
            accent={unackedCount > 0 ? "accent" : "default"}
            onClick={() => setPage("feed")}
          />
          <KpiCard
            icon={Star}
            label="Favorites"
            value={String(totalFavorites)}
            sub={
              totalFavorites > 0
                ? "Pinned for quick access"
                : "Star models to pin them here"
            }
            accent="gold"
            onClick={() => setView({ kind: "favorites" })}
          />
        </div>

        {/* Main 2-column grid: Recent Feed + Gateway Health */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
          {/* Recent Activity Feed */}
          <section className="flex flex-col overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] lg:col-span-3">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-3.5">
              <div className="flex items-center gap-2">
                <Rss className="h-4 w-4 text-[var(--accent-primary)]" />
                <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]">
                  Recent Updates
                </h2>
                {unackedCount > 0 && (
                  <span className="rounded-full bg-[var(--accent-primary)] px-2 py-0.5 font-mono text-[10px] font-semibold text-white">
                    {unackedCount}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setPage("feed")}
                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-primary)] hover:underline cursor-pointer"
              >
                Full feed
                <ArrowRight className="h-3 w-3" />
              </button>
            </div>

            {recentBatches.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center px-6 py-12 text-center">
                <Sparkles className="h-5 w-5 text-[var(--text-muted)]" />
                <p className="mt-2 text-xs font-medium text-[var(--text-secondary)]">
                  No catalog changes recorded yet
                </p>
                <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                  Additions, removals, and returning models will appear here
                  after your next sync.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[var(--border-subtle)]">
                {recentBatches.map((batch) => (
                  <div
                    key={batch.key}
                    className="px-5 py-3.5 transition-colors hover:bg-[var(--bg-elevated)]/30"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[10px] font-bold text-white"
                          style={{
                            backgroundColor: deterministicColor(
                              batch.gateway_name,
                            ),
                          }}
                        >
                          {initialsFor(batch.gateway_name)}
                        </span>
                        <span className="truncate text-xs font-semibold text-[var(--text-primary)]">
                          {batch.gateway_name}
                        </span>
                        {batch.unreadIds.length > 0 && (
                          <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-primary)]" />
                        )}
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        {batch.addedCount > 0 && (
                          <span className="rounded-md bg-[var(--status-ok)]/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--status-ok)]">
                            +{batch.addedCount}
                          </span>
                        )}
                        {batch.removedCount > 0 && (
                          <span className="rounded-md bg-[var(--status-error)]/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--status-error)]">
                            -{batch.removedCount}
                          </span>
                        )}
                        {batch.returnedCount > 0 && (
                          <span className="rounded-md bg-[var(--status-info)]/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--status-info)]">
                            ↺{batch.returnedCount}
                          </span>
                        )}
                        <span
                          title={formatTimestamp(batch.at)}
                          className="ml-1 font-mono text-[10px] text-[var(--text-muted)]"
                        >
                          {timeAgo(batch.at)}
                        </span>
                      </div>
                    </div>

                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {batch.entries.slice(0, 4).map((entry) => {
                        const isAdded = entry.change === "added";
                        const isRemoved = entry.change === "removed";
                        return (
                          <button
                            key={entry.id}
                            type="button"
                            onClick={() => {
                              if (entry.model_pk !== null) {
                                setDetailPk(entry.model_pk);
                              } else {
                                setPage("feed");
                              }
                            }}
                            className="inline-flex max-w-[220px] items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 px-2 py-0.5 text-[11px] transition-colors hover:border-[var(--border-strong)] cursor-pointer"
                          >
                            {isAdded ? (
                              <Plus className="h-3 w-3 shrink-0 text-[var(--status-ok)]" />
                            ) : isRemoved ? (
                              <Minus className="h-3 w-3 shrink-0 text-[var(--status-error)]" />
                            ) : (
                              <RotateCcw className="h-3 w-3 shrink-0 text-[var(--status-info)]" />
                            )}
                            <span className="truncate font-mono text-[var(--text-primary)]">
                              {entry.model_id}
                            </span>
                          </button>
                        );
                      })}
                      {batch.entries.length > 4 && (
                        <button
                          type="button"
                          onClick={() => setPage("feed")}
                          className="rounded-lg px-2 py-0.5 text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                        >
                          +{batch.entries.length - 4} more
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Gateway Health */}
          <section className="flex flex-col overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] lg:col-span-2">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-3.5">
              <div className="flex items-center gap-2">
                <Server className="h-4 w-4 text-[var(--text-muted)]" />
                <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]">
                  Gateway Health
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setPage("gateways")}
                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-primary)] hover:underline cursor-pointer"
              >
                Manage
                <ArrowRight className="h-3 w-3" />
              </button>
            </div>

            <div className="divide-y divide-[var(--border-subtle)]">
              {gateways.map((gw) => {
                const syncing = fetchingIds.includes(gw.id);
                const hasErr =
                  (gw.status.last_error_at ?? 0) >
                  (gw.status.last_success_at ?? 0);
                return (
                  <div
                    key={gw.id}
                    className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-[var(--bg-elevated)]/40"
                  >
                    <button
                      type="button"
                      onClick={() => focusGatewayInCatalog(gw.id)}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left cursor-pointer"
                    >
                      <span
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-bold text-white"
                        style={{
                          backgroundColor: deterministicColor(gw.name),
                        }}
                      >
                        {initialsFor(gw.name)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-xs font-semibold text-[var(--text-primary)]">
                            {gw.name}
                          </span>
                          {!gw.enabled && (
                            <span className="rounded bg-[var(--bg-elevated)] px-1.5 py-0.5 text-[9px] uppercase text-[var(--text-muted)]">
                              Paused
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
                          {hasErr ? (
                            <>
                              <AlertCircle className="h-3 w-3 shrink-0 text-[var(--status-error)]" />
                              <span className="truncate text-[var(--status-error)]">
                                {gw.status.last_error ?? "Sync error"}
                              </span>
                            </>
                          ) : gw.status.last_success_at ? (
                            <>
                              <CheckCircle2 className="h-3 w-3 shrink-0 text-[var(--status-ok)]" />
                              <span>
                                {gw.model_count} models ·{" "}
                                {timeAgo(gw.status.last_success_at)}
                              </span>
                            </>
                          ) : (
                            <span>{gw.model_count} models · never synced</span>
                          )}
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      disabled={syncing}
                      title={`Sync ${gw.name}`}
                      onClick={() => void refreshGatewaysAction(gw.id)}
                      className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] disabled:opacity-50 cursor-pointer"
                    >
                      <RefreshCw
                        className={cn("h-3.5 w-3.5", syncing && "animate-spin")}
                      />
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        {/* Pinned Favorites */}
        <section className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-3.5">
            <div className="flex items-center gap-2">
              <Star className="h-4 w-4 fill-[var(--star-gold)] text-[var(--star-gold)]" />
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]">
                Pinned Favorites
              </h2>
            </div>
            {totalFavorites > 0 && (
              <button
                type="button"
                onClick={() => setView({ kind: "favorites" })}
                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-primary)] hover:underline cursor-pointer"
              >
                View all ({totalFavorites})
                <ArrowRight className="h-3 w-3" />
              </button>
            )}
          </div>

          {favoriteModels.length === 0 ? (
            <div className="px-5 py-8 text-center text-xs text-[var(--text-muted)]">
              No favorite models yet. Star any model in the catalog or feed to
              pin it here for one-click access.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2.5 p-4 sm:grid-cols-2 lg:grid-cols-4">
              {favoriteModels.map((m) => (
                <div
                  key={m.pk}
                  onClick={() => setDetailPk(m.pk)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setDetailPk(m.pk);
                    }
                  }}
                  className="group flex flex-col justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 p-3 text-left transition-colors hover:border-[var(--accent-primary)]/40 hover:bg-[var(--bg-elevated)]/80 cursor-pointer"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="truncate font-mono text-xs font-semibold text-[var(--text-primary)]">
                      {m.model_id}
                    </span>
                    <button
                      type="button"
                      title="Copy model ID"
                      onClick={(e) => copyModelId(e, m.model_id)}
                      className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[var(--text-muted)] opacity-60 transition-opacity hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)] group-hover:opacity-100 cursor-pointer"
                    >
                      <Copy className="h-3 w-3" />
                    </button>
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
                    <span className="flex items-center gap-1.5 truncate">
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{
                          backgroundColor: deterministicColor(m.gateway_name),
                        }}
                      />
                      <span className="truncate">{m.gateway_name}</span>
                    </span>
                    {m.gw_count >= 2 && (
                      <span className="shrink-0 font-mono text-[10px] text-[var(--accent-primary)]">
                        {m.gw_count} gws
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function KpiCard({
  icon: Icon,
  label,
  value,
  sub,
  accent,
  onClick,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  sub: string;
  accent: "default" | "accent" | "ok" | "error" | "gold";
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex flex-col rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 text-left transition-all hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)]/40 cursor-pointer"
    >
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-medium text-[var(--text-muted)]">
          {label}
        </span>
        <span
          className={cn(
            "flex h-7 w-7 items-center justify-center rounded-lg",
            accent === "accent" &&
              "bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]",
            accent === "ok" &&
              "bg-[var(--status-ok)]/15 text-[var(--status-ok)]",
            accent === "error" &&
              "bg-[var(--status-error)]/15 text-[var(--status-error)]",
            accent === "gold" &&
              "bg-[var(--star-gold)]/15 text-[var(--star-gold)]",
            accent === "default" &&
              "bg-[var(--bg-elevated)] text-[var(--text-secondary)]",
          )}
        >
          <Icon className="h-3.5 w-3.5" />
        </span>
      </div>
      <div className="mt-2 font-mono text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
        {value}
      </div>
      <div className="mt-1 truncate text-[11px] text-[var(--text-muted)]">
        {sub}
      </div>
    </button>
  );
}
