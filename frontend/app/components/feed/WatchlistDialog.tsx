import * as React from "react";
import { Bell, BellOff, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { toast } from "@/components/ui/toast";
import { matchesPattern, matchesWatchRule } from "@/lib/watch";
import { useCatalogStore } from "@/stores/useCatalogStore";

export function WatchlistDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const gateways = useCatalogStore((s) => s.gateways);
  const models = useCatalogStore((s) => s.models);
  const watchRules = useCatalogStore((s) => s.watchRules);
  const createWatchRuleAction = useCatalogStore((s) => s.createWatchRuleAction);
  const deleteWatchRuleAction = useCatalogStore((s) => s.deleteWatchRuleAction);
  const toggleWatchRuleAction = useCatalogStore((s) => s.toggleWatchRuleAction);

  const [pattern, setPattern] = React.useState("");
  const [gatewayId, setGatewayId] = React.useState<string>("all");
  const [submitting, setSubmitting] = React.useState(false);

  const activeModels = React.useMemo(
    () => models.filter((m) => !m.hidden && m.removed_at === null),
    [models],
  );

  const previewMatchCount = React.useMemo(() => {
    const p = pattern.trim();
    if (!p) return 0;
    return activeModels.filter((m) => {
      if (gatewayId !== "all" && m.gateway_id !== gatewayId) return false;
      return matchesPattern(p, m.model_id);
    }).length;
  }, [pattern, gatewayId, activeModels]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = pattern.trim();
    if (!trimmed) return;
    setSubmitting(true);
    try {
      await createWatchRuleAction(
        trimmed,
        gatewayId === "all" ? null : gatewayId,
        true,
      );
      setPattern("");
      setGatewayId("all");
    } catch (err) {
      toast.error("Could not add rule", String(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Watchlist Rules"
      description="Highlight matching models in the Feed and receive priority OS alerts on background sync."
    >
      <div className="space-y-4 px-5 py-4 text-xs">
        <form onSubmit={handleAdd} className="space-y-2.5">
          <div className="flex gap-2">
            <input
              type="text"
              value={pattern}
              onChange={(e) => setPattern(e.target.value)}
              placeholder="e.g. claude*, *:free, deepseek, gemini-3*"
              className="h-8 min-w-0 flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 font-mono text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
            <select
              aria-label="Scope gateway"
              value={gatewayId}
              onChange={(e) => setGatewayId(e.target.value)}
              className="h-8 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 text-xs text-[var(--text-primary)] cursor-pointer"
            >
              <option value="all">Any gateway</option>
              {gateways.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
            <Button
              type="submit"
              size="sm"
              disabled={submitting || !pattern.trim()}
            >
              <Plus className="h-3.5 w-3.5" />
              Add
            </Button>
          </div>
          {pattern.trim() && (
            <p className="text-[11px] text-[var(--text-muted)]">
              Currently matches{" "}
              <span className="font-mono font-semibold text-[var(--text-primary)]">
                {previewMatchCount}
              </span>{" "}
              active model{previewMatchCount === 1 ? "" : "s"} in your catalog.
            </p>
          )}
        </form>

        <div className="max-h-64 overflow-y-auto rounded-xl border border-[var(--border-subtle)] divide-y divide-[var(--border-subtle)]">
          {watchRules.length === 0 ? (
            <div className="px-4 py-8 text-center text-[var(--text-muted)]">
              No watch rules yet. Add a keyword or wildcard pattern above.
            </div>
          ) : (
            watchRules.map((rule) => {
              const gwName = rule.gateway_id
                ? gateways.find((g) => g.id === rule.gateway_id)?.name ??
                  "Deleted gateway"
                : "All gateways";
              const hits = activeModels.filter((m) =>
                matchesWatchRule(rule, m.model_id, m.gateway_id),
              ).length;

              return (
                <div
                  key={rule.id}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-mono text-xs font-medium text-[var(--text-primary)]">
                      {rule.pattern}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)]">
                      {gwName} · {hits} current match{hits === 1 ? "" : "es"}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      title={
                        rule.notify
                          ? "Mute OS alerts for this rule"
                          : "Enable OS alerts for this rule"
                      }
                      onClick={() =>
                        void toggleWatchRuleAction(rule.id, !rule.notify)
                      }
                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      {rule.notify ? (
                        <Bell className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                      ) : (
                        <BellOff className="h-3.5 w-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      title="Delete rule"
                      onClick={() => void deleteWatchRuleAction(rule.id)}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--status-error)]/15 hover:text-[var(--status-error)] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </Dialog>
  );
}
