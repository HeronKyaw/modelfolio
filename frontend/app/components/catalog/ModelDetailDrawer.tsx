import * as React from "react";
import {
  Activity,
  AlertCircle,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Eye,
  EyeOff,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  Star,
  StickyNote,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import {
  formatBytes,
  formatContextLength,
  formatPricingPair,
  formatTimestamp,
  timeAgo,
} from "@/lib/format";
import { HighlightedCode } from "@/lib/highlight";
import { buildCodeSnippet, type SnippetLang } from "@/lib/snippets";
import { cn, deterministicColor, initialsFor } from "@/lib/utils";
import { useCatalogStore } from "@/stores/useCatalogStore";
import { useUiStore } from "@/stores/useUiStore";

export function ModelDetailDrawer() {
  const detailPk = useUiStore((s) => s.detailPk);
  const setDetailPk = useUiStore((s) => s.setDetailPk);
  const openNewTag = useUiStore((s) => s.openNewTag);

  const models = useCatalogStore((s) => s.models);
  const gateways = useCatalogStore((s) => s.gateways);
  const tags = useCatalogStore((s) => s.tags);
  const setModelFavoriteAction = useCatalogStore((s) => s.setModelFavoriteAction);
  const setModelHiddenAction = useCatalogStore((s) => s.setModelHiddenAction);
  const setModelTagAction = useCatalogStore((s) => s.setModelTagAction);
  const setModelAnnotationAction = useCatalogStore(
    (s) => s.setModelAnnotationAction,
  );
  const pingModelAction = useCatalogStore((s) => s.pingModelAction);
  const refreshGatewaysAction = useCatalogStore((s) => s.refreshGatewaysAction);
  const fetchingIds = useCatalogStore((s) => s.fetchingIds);

  const model = React.useMemo(
    () => (detailPk === null ? null : models.find((m) => m.pk === detailPk) ?? null),
    [detailPk, models],
  );

  const [aliasDraft, setAliasDraft] = React.useState("");
  const [noteDraft, setNoteDraft] = React.useState("");
  const [savingNote, setSavingNote] = React.useState(false);
  const [pinging, setPinging] = React.useState(false);
  const [snippetLang, setSnippetLang] = React.useState<SnippetLang>("curl");

  React.useEffect(() => {
    if (!model) return;
    setAliasDraft(model.alias ?? "");
    setNoteDraft(model.note ?? "");
  }, [model?.pk, model?.alias, model?.note]);

  if (!model) return null;

  const gateway = gateways.find((g) => g.id === model.gateway_id);
  const userTags = tags.filter((t) => !t.builtin);

  const copyId = () => {
    void navigator.clipboard?.writeText(model.model_id);
    toast.success("Copied model ID", model.model_id);
  };

  const annotationDirty =
    aliasDraft.trim() !== (model.alias ?? "") ||
    noteDraft.trim() !== (model.note ?? "");

  const saveAnnotation = async () => {
    setSavingNote(true);
    try {
      await setModelAnnotationAction(
        model.pk,
        aliasDraft.trim() || null,
        noteDraft.trim() || null,
      );
    } finally {
      setSavingNote(false);
    }
  };

  const ctxLabel = formatContextLength(model.context_length);
  const priceLabel = formatPricingPair(
    model.pricing_prompt,
    model.pricing_completion,
  );
  const diskLabel = formatBytes(model.disk_size);
  const hasSpecs = Boolean(
    ctxLabel || priceLabel || model.param_size || model.quantization || diskLabel,
  );

  const snippet = gateway
    ? buildCodeSnippet(snippetLang, {
        kind: gateway.kind,
        baseUrl: gateway.base_url,
        modelId: model.model_id,
        hasKey: gateway.has_key,
      })
    : null;

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end bg-black/45 backdrop-blur-[2px]"
      onClick={() => setDetailPk(null)}
    >
      <aside
        onClick={(e) => e.stopPropagation()}
        className="drawer-enter flex h-full w-full max-w-[440px] flex-col border-l border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-3.5">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Model Details
          </span>
          <button
            type="button"
            onClick={() => setDetailPk(null)}
            aria-label="Close details"
            className="inline-flex h-6 w-6 items-center justify-center rounded-md text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5">
          {/* Identity */}
          <div className="flex items-start gap-3">
            <span
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-semibold text-white"
              style={{ backgroundColor: deterministicColor(model.gateway_name) }}
            >
              {initialsFor(model.gateway_name)}
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="break-all font-mono text-sm font-semibold text-[var(--text-primary)]">
                {model.model_id}
              </h2>
              <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-[var(--text-muted)]">
                {model.owner && <span>by {model.owner}</span>}
                {model.alias && (
                  <span className="rounded-md bg-[var(--accent-primary)]/14 px-1.5 py-0.5 text-[10px] font-medium text-[var(--accent-primary)]">
                    {model.alias}
                  </span>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                void setModelFavoriteAction(model.pk, !model.favorite)
              }
              title={model.favorite ? "Unfavorite" : "Favorite"}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] cursor-pointer"
            >
              <Star
                className={cn(
                  "h-4 w-4",
                  model.favorite
                    ? "fill-[var(--star-gold)] text-[var(--star-gold)]"
                    : "text-[var(--text-muted)]",
                )}
              />
            </button>
          </div>

          {/* Copy ID card */}
          <button
            type="button"
            onClick={copyId}
            className="flex w-full items-center justify-between gap-2 rounded-xl border border-[var(--accent-primary)]/30 bg-[var(--accent-primary)]/10 px-3.5 py-2.5 text-left transition-colors hover:bg-[var(--accent-primary)]/15 cursor-pointer"
          >
            <span className="truncate font-mono text-xs text-[var(--text-primary)]">
              {model.model_id}
            </span>
            <Copy className="h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]" />
          </button>

          {/* Quick Ping / Health Check */}
          {model.removed_at === null && (
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/35 p-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-medium text-[var(--text-primary)]">
                  <Activity className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                  <span>Quick Ping</span>
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={pinging}
                  onClick={async () => {
                    setPinging(true);
                    try {
                      await pingModelAction(model.pk);
                    } finally {
                      setPinging(false);
                    }
                  }}
                >
                  {pinging ? (
                    <>
                      <Loader2 className="h-3 w-3 animate-spin" />
                      Testing…
                    </>
                  ) : (
                    "Test model"
                  )}
                </Button>
              </div>
              {model.last_ping_at !== null && (
                <div className="mt-2 flex items-center gap-1.5 text-[11px]">
                  {model.last_ping_ok ? (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[var(--status-ok)]" />
                      <span className="font-mono font-medium text-[var(--status-ok)]">
                        {model.last_ping_ms !== null
                          ? `${model.last_ping_ms} ms`
                          : "OK"}
                      </span>
                      <span className="text-[var(--text-muted)]">
                        · tested {timeAgo(model.last_ping_at)}
                      </span>
                    </>
                  ) : (
                    <>
                      <AlertCircle className="h-3.5 w-3.5 shrink-0 text-[var(--status-error)]" />
                      <span className="truncate text-[var(--status-error)]">
                        {model.last_ping_error ?? "Ping failed"}
                      </span>
                      <span className="shrink-0 text-[var(--text-muted)]">
                        · {timeAgo(model.last_ping_at)}
                      </span>
                    </>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Metadata & Specifications */}
          <div>
            <div className="flex items-center justify-between">
              <h3 className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Metadata
              </h3>
              {!hasSpecs && gateway && (
                <button
                  type="button"
                  disabled={fetchingIds.includes(gateway.id)}
                  onClick={() => void refreshGatewaysAction(gateway.id)}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--accent-primary)] hover:underline disabled:opacity-50 cursor-pointer"
                >
                  <RefreshCw
                    className={cn(
                      "h-3 w-3",
                      fetchingIds.includes(gateway.id) && "animate-spin",
                    )}
                  />
                  Sync specs
                </button>
              )}
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <SpecTile
                label="Provider"
                value={model.owner ?? "Not reported"}
              />
              <SpecTile
                label="Gateway Type"
                value={gateway?.kind === "ollama" ? "Ollama" : "OpenAI-compat"}
              />
              {ctxLabel && (
                <SpecTile label="Context Window" value={ctxLabel} />
              )}
              {priceLabel && <SpecTile label="Pricing" value={priceLabel} />}
              {model.param_size && (
                <SpecTile label="Parameters" value={model.param_size} />
              )}
              {model.quantization && (
                <SpecTile label="Quantization" value={model.quantization} />
              )}
              {diskLabel && <SpecTile label="Disk Size" value={diskLabel} />}
              {model.api_created && (
                <SpecTile
                  label="Published"
                  value={new Date(model.api_created * 1000).toLocaleDateString()}
                />
              )}
            </div>
            {!hasSpecs && (
              <p className="mt-2 text-[11px] text-[var(--text-muted)]">
                Context length, pricing, or Ollama specs appear here when
                reported by the gateway on sync.
              </p>
            )}
          </div>

          {/* Availability */}
          <div>
            <h3 className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Availability
            </h3>
            <p className="mt-1.5 text-xs font-medium text-[var(--text-primary)]">
              {model.gw_count >= 2
                ? `Available on ${model.gw_count} gateways`
                : `Only on ${model.gateway_name}`}
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {model.shared_gateways.map((name) => (
                <span
                  key={name}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1 text-[11px] text-[var(--text-secondary)]"
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: deterministicColor(name) }}
                  />
                  {name}
                </span>
              ))}
            </div>
            <p className="mt-2 text-[11px] text-[var(--text-muted)]">
              Last checked {timeAgo(model.last_seen)}
            </p>
          </div>

          <div className="h-px bg-[var(--border-subtle)]" />

          {/* Alias & Local Notes */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                <StickyNote className="h-3 w-3" />
                Alias & Local Notes
              </h3>
              {annotationDirty && (
                <Button
                  size="sm"
                  variant="soft"
                  disabled={savingNote}
                  onClick={() => void saveAnnotation()}
                >
                  <Save className="h-3 w-3" />
                  {savingNote ? "Saving…" : "Save"}
                </Button>
              )}
            </div>
            <input
              type="text"
              value={aliasDraft}
              onChange={(e) => setAliasDraft(e.target.value)}
              placeholder="Short alias (e.g. Fast JSON, Local Coder)…"
              className="h-8 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
            <textarea
              rows={3}
              value={noteDraft}
              onChange={(e) => setNoteDraft(e.target.value)}
              placeholder="Private local notes (searchable from catalog & Ctrl+K)…"
              className="w-full resize-none rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
          </div>

          <div className="h-px bg-[var(--border-subtle)]" />

          {/* Tags */}
          <div>
            <div className="flex items-center justify-between">
              <h3 className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Tags
              </h3>
              <button
                type="button"
                onClick={openNewTag}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--accent-primary)] hover:underline cursor-pointer"
              >
                <Plus className="h-3 w-3" />
                New tag
              </button>
            </div>

            {userTags.length === 0 ? (
              <p className="mt-2 text-xs text-[var(--text-muted)]">
                No custom tags yet.
              </p>
            ) : (
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {userTags.map((t) => {
                  const active = model.tag_ids.includes(t.id);
                  const color = deterministicColor(t.name);
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => void setModelTagAction(model.pk, t.id, !active)}
                      style={
                        active ? { ["--pill-color" as string]: color } : undefined
                      }
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] transition-colors cursor-pointer",
                        active
                          ? "tag-pill font-medium"
                          : "border-[var(--border-subtle)] bg-[var(--bg-elevated)]/50 text-[var(--text-secondary)] hover:border-[var(--border-strong)]",
                      )}
                    >
                      {active ? (
                        <Check className="h-3 w-3" />
                      ) : (
                        <span
                          className="h-1.5 w-1.5 rounded-full"
                          style={{ backgroundColor: color }}
                        />
                      )}
                      {t.name}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Code Snippets */}
          {snippet && (
            <>
              <div className="h-px bg-[var(--border-subtle)]" />
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    <Code2 className="h-3 w-3" />
                    Code Snippet
                  </h3>
                  <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-0.5">
                    {(["curl", "python", "typescript"] as SnippetLang[]).map(
                      (lang) => (
                        <button
                          key={lang}
                          type="button"
                          onClick={() => setSnippetLang(lang)}
                          className={cn(
                            "rounded-md px-2 py-0.5 text-[10px] font-medium transition-colors cursor-pointer",
                            snippetLang === lang
                              ? "bg-[var(--bg-elevated)] text-[var(--text-primary)]"
                              : "text-[var(--text-muted)] hover:text-[var(--text-primary)]",
                          )}
                        >
                          {lang === "curl"
                            ? "cURL"
                            : lang === "python"
                              ? "Python"
                              : "TS"}
                        </button>
                      ),
                    )}
                  </div>
                </div>

                <div className="relative">
                  <pre className="max-h-48 overflow-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 pr-10 font-mono text-[11px] leading-relaxed text-[var(--text-primary)]">
                    <HighlightedCode code={snippet} lang={snippetLang} />
                  </pre>
                  <button
                    type="button"
                    title="Copy snippet"
                    onClick={() => {
                      void navigator.clipboard?.writeText(snippet);
                      toast.success("Snippet copied", snippetLang.toUpperCase());
                    }}
                    className="absolute right-2 top-2 inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </>
          )}

          <div className="h-px bg-[var(--border-subtle)]" />

          {/* History timeline */}
          <div>
            <h3 className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              History
            </h3>
            <ol className="mt-3 space-y-3 border-l-2 border-[var(--border-strong)] pl-4">
              {model.removed_at && (
                <li className="relative">
                  <span className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full border-2 border-[var(--status-error)] bg-[var(--bg-surface)]" />
                  <div className="text-xs font-medium text-[var(--status-error)]">
                    Removed from gateway
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)]">
                    {formatTimestamp(model.removed_at)}
                  </div>
                </li>
              )}
              <li className="relative">
                <span className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full border-2 border-[var(--accent-primary)] bg-[var(--bg-surface)]" />
                <div className="text-xs font-medium text-[var(--text-primary)]">
                  Last seen
                </div>
                <div className="text-[11px] text-[var(--text-muted)]">
                  {formatTimestamp(model.last_seen)}
                </div>
              </li>
              <li className="relative">
                <span className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full border-2 border-[var(--border-strong)] bg-[var(--bg-surface)]" />
                <div className="text-xs font-medium text-[var(--text-primary)]">
                  First discovered
                </div>
                <div className="text-[11px] text-[var(--text-muted)]">
                  {formatTimestamp(model.first_seen)}
                </div>
              </li>
            </ol>
          </div>
        </div>

        {/* Footer */}
        <div className="border-t border-[var(--border-subtle)] px-5 py-3">
          <Button
            variant="secondary"
            className="w-full"
            onClick={() => void setModelHiddenAction(model.pk, !model.hidden)}
          >
            {model.hidden ? (
              <>
                <Eye className="h-3.5 w-3.5" />
                Unhide model
              </>
            ) : (
              <>
                <EyeOff className="h-3.5 w-3.5" />
                Hide model from catalog
              </>
            )}
          </Button>
        </div>
      </aside>
    </div>
  );
}

function SpecTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 px-3 py-2">
      <div className="text-[10px] font-medium text-[var(--text-muted)]">
        {label}
      </div>
      <div className="mt-0.5 truncate font-mono text-xs font-semibold text-[var(--text-primary)]">
        {value}
      </div>
    </div>
  );
}
