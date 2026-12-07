import { Database, Lock, RefreshCw } from "lucide-react";
import { timeAgo } from "@/lib/format";
import { useCatalogStore } from "@/stores/useCatalogStore";

export function StatusBar() {
  const gateways = useCatalogStore((s) => s.gateways);
  const models = useCatalogStore((s) => s.models);
  const fetchingIds = useCatalogStore((s) => s.fetchingIds);
  const lastBgFetch = useCatalogStore((s) => s.lastBgFetch);
  const paths = useCatalogStore((s) => s.paths);

  const visibleModels = models.filter(
    (m) => !m.hidden && m.removed_at === null,
  ).length;
  const enabledCount = gateways.filter((g) => g.enabled).length;
  const erroredCount = gateways.filter(
    (g) => (g.status.last_error_at ?? 0) > (g.status.last_success_at ?? 0),
  ).length;

  return (
    <footer className="flex h-6 shrink-0 select-none items-center justify-between border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-[11px] text-[var(--text-muted)]">
      <div className="flex items-center gap-3 min-w-0">
        {fetchingIds.length > 0 ? (
          <span className="inline-flex items-center gap-1.5 text-[var(--accent-primary)]">
            <RefreshCw className="h-3 w-3 animate-spin" />
            Syncing {fetchingIds.length} gateway{fetchingIds.length > 1 ? "s" : ""}…
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5">
            <span
              className={
                erroredCount > 0
                  ? "h-1.5 w-1.5 rounded-full bg-[var(--status-error)]"
                  : "h-1.5 w-1.5 rounded-full bg-[var(--status-ok)]"
              }
            />
            <span>
              {enabledCount} gateway{enabledCount === 1 ? "" : "s"} active
              {erroredCount > 0 ? ` · ${erroredCount} error` : ""}
            </span>
          </span>
        )}

        {lastBgFetch && (
          <span className="hidden sm:inline">
            Last auto-sync {timeAgo(lastBgFetch)}
          </span>
        )}
      </div>

      <div className="flex items-center gap-3">
        <span className="hidden md:inline-flex items-center gap-1">
          <Database className="h-3 w-3" />
          Offline cache · {visibleModels} models
        </span>
        {paths?.keyring_backend && (
          <span className="inline-flex items-center gap-1 text-[var(--text-secondary)]">
            <Lock className="h-3 w-3 text-[var(--status-ok)]" />
            {paths.keyring_backend}
          </span>
        )}
      </div>
    </footer>
  );
}
