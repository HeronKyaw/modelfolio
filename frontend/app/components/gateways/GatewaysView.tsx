import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  KeyRound,
  Pencil,
  Plus,
  RefreshCw,
  Server,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { timeAgo } from "@/lib/format";
import { cn, deterministicColor, initialsFor } from "@/lib/utils";
import { useCatalogStore } from "@/stores/useCatalogStore";
import { useUiStore } from "@/stores/useUiStore";
import type { GatewayDto } from "@/types/catalog";

export function GatewaysView() {
  const openAddGateway = useUiStore((s) => s.openAddGateway);
  const openEditGateway = useUiStore((s) => s.openEditGateway);
  const setConfirmDeleteGatewayId = useUiStore(
    (s) => s.setConfirmDeleteGatewayId,
  );
  const focusGatewayInCatalog = useUiStore((s) => s.focusGatewayInCatalog);
  const removeGatewayFromFilter = useUiStore((s) => s.removeGatewayFromFilter);

  const gateways = useCatalogStore((s) => s.gateways);
  const tags = useCatalogStore((s) => s.tags);
  const fetchingIds = useCatalogStore((s) => s.fetchingIds);
  const settings = useCatalogStore((s) => s.settings);
  const refreshGatewaysAction = useCatalogStore((s) => s.refreshGatewaysAction);
  const toggleGatewayEnabledAction = useCatalogStore(
    (s) => s.toggleGatewayEnabledAction,
  );
  const deleteGatewayAction = useCatalogStore((s) => s.deleteGatewayAction);

  const enabledCount = gateways.filter((g) => g.enabled).length;
  const totalModels = gateways.reduce((acc, g) => acc + g.model_count, 0);

  const handleDelete = (gw: GatewayDto) => {
    if (settings.confirm_delete_gateway) {
      setConfirmDeleteGatewayId(gw.id);
    } else {
      void deleteGatewayAction(gw.id);
      removeGatewayFromFilter(gw.id);
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-6 py-5">
      <div className="w-full space-y-4">
        <PageHeader
          title="Gateways"
          subtitle={
            gateways.length === 0
              ? "Connect OpenAI-compatible APIs or local Ollama instances."
              : `${enabledCount} of ${gateways.length} active · ${totalModels} cached models`
          }
          actions={
            <Button variant="primary" size="sm" onClick={openAddGateway}>
              <Plus className="h-3.5 w-3.5" />
              Add gateway
            </Button>
          }
        />

        {/* Empty state */}
        {gateways.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)]/70 px-6 py-16 text-center">
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent-primary)]/14 text-[var(--accent-primary)]">
              <Server className="h-6 w-6" />
            </div>
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              No gateways configured
            </h2>
            <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-[var(--text-secondary)]">
              Add an OpenAI-compatible provider (OpenRouter, Groq, Together,
              LiteLLM) or local Ollama endpoint to start tracking models.
            </p>
            <Button
              variant="primary"
              className="mt-5"
              onClick={openAddGateway}
            >
              <Plus className="h-3.5 w-3.5" />
              Add your first gateway
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
            {gateways.map((gw) => {
              const fetching = fetchingIds.includes(gw.id);
              const errored =
                (gw.status.last_error_at ?? 0) >
                (gw.status.last_success_at ?? 0);
              const avatarColor = deterministicColor(gw.name);
              const gwTags = tags.filter(
                (t) => !t.builtin && gw.tag_ids.includes(t.id),
              );

              return (
                <div
                  key={gw.id}
                  className={cn(
                    "flex flex-col justify-between rounded-2xl border bg-[var(--bg-surface)] p-4 transition-all",
                    errored
                      ? "border-[var(--status-error)]/40"
                      : "border-[var(--border-subtle)] hover:border-[var(--border-strong)]",
                    !gw.enabled && "opacity-75",
                  )}
                >
                  <div>
                    {/* Top row */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <span
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-bold text-white shadow-xs"
                          style={{ backgroundColor: avatarColor }}
                        >
                          {initialsFor(gw.name)}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <h2 className="truncate text-[13px] font-semibold text-[var(--text-primary)]">
                              {gw.name}
                            </h2>
                            <span className="shrink-0 rounded-md bg-[var(--bg-elevated)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--text-secondary)]">
                              {gw.kind === "ollama" ? "Ollama" : "OpenAI"}
                            </span>
                          </div>
                          <p
                            title={gw.base_url}
                            className="mt-0.5 truncate font-mono text-[11px] text-[var(--text-muted)]"
                          >
                            {gw.base_url}
                          </p>
                        </div>
                      </div>

                      <Switch
                        checked={gw.enabled}
                        onCheckedChange={(v) =>
                          void toggleGatewayEnabledAction(gw.id, v)
                        }
                        ariaLabel={`Toggle ${gw.name}`}
                      />
                    </div>

                    {/* Status & meta */}
                    <div className="mt-4 flex flex-wrap items-center gap-2 text-[11px]">
                      {fetching ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-primary)]/14 px-2.5 py-1 font-medium text-[var(--accent-primary)]">
                          <RefreshCw className="h-3 w-3 animate-spin" />
                          Syncing…
                        </span>
                      ) : errored ? (
                        <span
                          title={gw.status.last_error ?? "Sync error"}
                          className="inline-flex items-center gap-1.5 rounded-full bg-[var(--status-error)]/14 px-2.5 py-1 font-medium text-[var(--status-error)]"
                        >
                          <AlertCircle className="h-3 w-3" />
                          Sync failed
                        </span>
                      ) : !gw.enabled ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--bg-elevated)] px-2.5 py-1 text-[var(--text-muted)]">
                          Paused
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--status-ok)]/14 px-2.5 py-1 font-medium text-[var(--status-ok)]">
                          <CheckCircle2 className="h-3 w-3" />
                          {gw.status.last_success_at
                            ? `Synced ${timeAgo(gw.status.last_success_at)}`
                            : "Ready"}
                        </span>
                      )}

                      <span className="inline-flex items-center gap-1 rounded-full bg-[var(--bg-elevated)] px-2.5 py-1 font-mono text-[var(--text-secondary)]">
                        {gw.model_count} model{gw.model_count === 1 ? "" : "s"}
                      </span>

                      {gw.kind === "openai_compat" && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--bg-elevated)] px-2.5 py-1 text-[var(--text-muted)]">
                          {gw.has_key ? (
                            <>
                              <ShieldCheck className="h-3 w-3 text-[var(--status-ok)]" />
                              Key in keyring
                            </>
                          ) : (
                            <>
                              <KeyRound className="h-3 w-3" />
                              No key
                            </>
                          )}
                        </span>
                      )}
                    </div>

                    {errored && gw.status.last_error && (
                      <div className="mt-3 rounded-xl border border-[var(--status-error)]/30 bg-[var(--status-error)]/8 px-3 py-2 font-mono text-[11px] text-[var(--status-error)] line-clamp-2">
                        {gw.status.last_error}
                      </div>
                    )}

                    {gwTags.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {gwTags.map((t) => (
                          <span
                            key={t.id}
                            style={{
                              ["--pill-color" as string]: deterministicColor(
                                t.name,
                              ),
                            }}
                            className="tag-pill rounded-md px-2 py-0.5 text-[10px] font-medium"
                          >
                            {t.name}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Footer actions */}
                  <div className="mt-4 flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3">
                    <button
                      type="button"
                      onClick={() => focusGatewayInCatalog(gw.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium text-[var(--accent-primary)] transition-colors hover:bg-[var(--accent-primary)]/10 cursor-pointer"
                    >
                      <span>View models</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>

                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={fetching}
                        onClick={() => void refreshGatewaysAction(gw.id)}
                        title="Refresh gateway"
                      >
                        <RefreshCw
                          className={cn(
                            "h-3.5 w-3.5",
                            fetching && "animate-spin",
                          )}
                        />
                        Sync
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => openEditGateway(gw)}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Edit
                      </Button>
                      <button
                        type="button"
                        onClick={() => handleDelete(gw)}
                        aria-label={`Delete ${gw.name}`}
                        title="Delete gateway"
                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-muted)] transition-colors hover:bg-[var(--status-error)]/12 hover:text-[var(--status-error)] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
