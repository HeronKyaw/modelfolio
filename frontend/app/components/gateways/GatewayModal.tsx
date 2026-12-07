import * as React from "react";
import { Eye, EyeOff, Plus, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { useCatalogStore } from "@/stores/useCatalogStore";
import { useUiStore } from "@/stores/useUiStore";
import type { GatewayKind } from "@/types/catalog";

export function GatewayModal() {
  const { open, editing } = useUiStore((s) => s.gatewayModal);
  const closeGatewayModal = useUiStore((s) => s.closeGatewayModal);
  const openNewTag = useUiStore((s) => s.openNewTag);

  const tags = useCatalogStore((s) => s.tags);
  const paths = useCatalogStore((s) => s.paths);
  const saveGatewayAction = useCatalogStore((s) => s.saveGatewayAction);

  const [kind, setKind] = React.useState<GatewayKind>("openai_compat");
  const [name, setName] = React.useState("");
  const [baseUrl, setBaseUrl] = React.useState("");
  const [apiKey, setApiKey] = React.useState("");
  const [showKey, setShowKey] = React.useState(false);
  const [hasKey, setHasKey] = React.useState(false);
  const [removeKey, setRemoveKey] = React.useState(false);
  const [enabled, setEnabled] = React.useState(true);
  const [notes, setNotes] = React.useState("");
  const [selectedTags, setSelectedTags] = React.useState<number[]>([]);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open) return;
    if (editing) {
      setKind(editing.kind);
      setName(editing.name);
      setBaseUrl(editing.base_url);
      setApiKey("");
      setShowKey(false);
      setHasKey(editing.has_key);
      setRemoveKey(false);
      setEnabled(editing.enabled);
      setNotes(editing.notes);
      setSelectedTags(editing.tag_ids);
    } else {
      setKind("openai_compat");
      setName("");
      setBaseUrl("");
      setApiKey("");
      setShowKey(false);
      setHasKey(false);
      setRemoveKey(false);
      setEnabled(true);
      setNotes("");
      setSelectedTags([]);
    }
    setError(null);
  }, [open, editing]);

  const userTags = tags.filter((t) => !t.builtin);

  const toggleTag = (id: number) => {
    setSelectedTags((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await saveGatewayAction({
        id: editing?.id ?? null,
        name,
        base_url: baseUrl,
        kind,
        enabled,
        notes,
        api_key: kind === "openai_compat" && apiKey.trim() ? apiKey.trim() : null,
        remove_key: removeKey,
        tag_ids: selectedTags,
      });
      closeGatewayModal();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => !v && closeGatewayModal()}
      title={editing ? "Edit gateway" : "Add gateway"}
      description="Connect an OpenAI-compatible API or local Ollama endpoint."
    >
      <form onSubmit={(e) => void handleSubmit(e)}>
        <div className="space-y-4 px-5 py-4 text-xs">
          {/* Adapter cards */}
          <div>
            <label className="mb-1.5 block font-medium text-[var(--text-primary)]">
              Gateway type
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <AdapterCard
                active={kind === "openai_compat"}
                title="OpenAI-compatible"
                subtitle="/v1/models · Bearer token"
                onClick={() => setKind("openai_compat")}
              />
              <AdapterCard
                active={kind === "ollama"}
                title="Ollama"
                subtitle="/api/tags · Local, no key"
                onClick={() => {
                  setKind("ollama");
                  if (!baseUrl) setBaseUrl("http://localhost:11434");
                }}
              />
            </div>
          </div>

          {/* Name & URL */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[2fr_3fr]">
            <div>
              <label className="mb-1 block font-medium text-[var(--text-primary)]">
                Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. OpenRouter"
                required
                className="h-9 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block font-medium text-[var(--text-primary)]">
                Base URL
              </label>
              <input
                type="text"
                value={baseUrl}
                onChange={(e) => setBaseUrl(e.target.value)}
                placeholder={
                  kind === "ollama"
                    ? "http://localhost:11434"
                    : "https://openrouter.ai/api"
                }
                required
                className="h-9 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 font-mono text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
            </div>
          </div>

          {/* API Key */}
          {kind === "openai_compat" && (
            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="font-medium text-[var(--text-primary)]">
                  API key
                </label>
                {hasKey && (
                  <button
                    type="button"
                    onClick={() => {
                      setHasKey(false);
                      setRemoveKey(true);
                    }}
                    className="text-[11px] text-[var(--status-error)] hover:underline cursor-pointer"
                  >
                    Remove stored key
                  </button>
                )}
              </div>
              <div className="relative flex items-center">
                <input
                  type={showKey ? "text" : "password"}
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder={
                    hasKey
                      ? "•••••••• stored — enter new key to replace"
                      : "Enter key once (optional for public endpoints)"
                  }
                  className="h-9 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] pl-3 pr-9 font-mono text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowKey((s) => !s)}
                  aria-label={showKey ? "Hide key" : "Show key"}
                  className="absolute right-2.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  {showKey ? (
                    <EyeOff className="h-3.5 w-3.5" />
                  ) : (
                    <Eye className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
              <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[var(--status-ok)]" />
                Stored directly in {paths?.keyring_backend ?? "your OS key store"} — never written to disk.
              </p>
            </div>
          )}

          {/* Tags */}
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <span className="font-medium text-[var(--text-primary)]">Tags</span>
              <button
                type="button"
                onClick={openNewTag}
                className="inline-flex items-center gap-1 text-[11px] text-[var(--accent-primary)] hover:underline cursor-pointer"
              >
                <Plus className="h-3 w-3" />
                New tag
              </button>
            </div>
            {userTags.length === 0 ? (
              <p className="text-[11px] text-[var(--text-muted)]">
                No custom tags yet.
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {userTags.map((t) => {
                  const on = selectedTags.includes(t.id);
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => toggleTag(t.id)}
                      className={cn(
                        "rounded-full border px-2.5 py-1 text-[11px] transition-colors cursor-pointer",
                        on
                          ? "border-[var(--accent-primary)] bg-[var(--accent-primary)]/16 font-medium text-[var(--text-primary)]"
                          : "border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 text-[var(--text-secondary)]",
                      )}
                    >
                      {t.name}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Enabled toggle */}
          <div className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5">
            <div>
              <div className="font-medium text-[var(--text-primary)]">
                Automatic background refresh
              </div>
              <div className="text-[11px] text-[var(--text-muted)]">
                Include this gateway in scheduled catalog checks
              </div>
            </div>
            <Switch
              checked={enabled}
              onCheckedChange={setEnabled}
              ariaLabel="Enable automatic background refresh"
            />
          </div>

          {error && (
            <div className="rounded-lg border border-[var(--status-error)]/40 bg-[var(--status-error)]/10 px-3 py-2 text-xs text-[var(--status-error)]">
              {error}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)]/60 px-5 py-3.5">
          <Button variant="ghost" onClick={closeGatewayModal}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" disabled={saving}>
            {saving
              ? "Saving…"
              : editing
                ? "Save changes"
                : "Save & fetch models"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

function AdapterCard({
  active,
  title,
  subtitle,
  onClick,
}: {
  active: boolean;
  title: string;
  subtitle: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "rounded-xl border px-3.5 py-2.5 text-left transition-all cursor-pointer",
        active
          ? "border-[var(--accent-primary)] bg-[var(--accent-primary)]/12"
          : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:border-[var(--border-strong)]",
      )}
    >
      <div className="font-medium text-[var(--text-primary)]">{title}</div>
      <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">
        {subtitle}
      </div>
    </button>
  );
}

export function ConfirmDeleteGatewayDialog() {
  const gatewayId = useUiStore((s) => s.confirmDeleteGatewayId);
  const setConfirmDeleteGatewayId = useUiStore((s) => s.setConfirmDeleteGatewayId);
  const removeGatewayFromFilter = useUiStore((s) => s.removeGatewayFromFilter);

  const gateways = useCatalogStore((s) => s.gateways);
  const deleteGatewayAction = useCatalogStore((s) => s.deleteGatewayAction);

  const gw = gateways.find((g) => g.id === gatewayId);

  return (
    <Dialog
      open={Boolean(gatewayId)}
      onOpenChange={(v) => !v && setConfirmDeleteGatewayId(null)}
      title="Delete gateway?"
    >
      <div className="px-5 py-4 text-xs leading-relaxed text-[var(--text-secondary)]">
        Delete <strong className="text-[var(--text-primary)]">{gw?.name ?? "this gateway"}</strong>{" "}
        and its cached catalog? The stored API key will also be removed from your
        OS keyring.
      </div>
      <div className="flex justify-end gap-2 border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)]/60 px-5 py-3">
        <Button
          variant="ghost"
          onClick={() => setConfirmDeleteGatewayId(null)}
        >
          Cancel
        </Button>
        <Button
          variant="danger"
          onClick={() => {
            if (!gatewayId) return;
            void deleteGatewayAction(gatewayId);
            removeGatewayFromFilter(gatewayId);
            setConfirmDeleteGatewayId(null);
          }}
        >
          Delete
        </Button>
      </div>
    </Dialog>
  );
}
