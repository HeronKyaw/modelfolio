import * as React from "react";
import {
  Grid3x3,
  LayoutDashboard,
  Layers,
  Monitor,
  Moon,
  Rss,
  Server,
  Settings,
  Sun,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useCatalogStore } from "@/stores/useCatalogStore";
import { useUiStore, type ActivePage } from "@/stores/useUiStore";
import type { ThemePref } from "@/types/catalog";

export function Sidebar() {
  const sidebarCollapsed = useUiStore((s) => s.sidebarCollapsed);
  const page = useUiStore((s) => s.page);
  const setPage = useUiStore((s) => s.setPage);
  const setSettingsOpen = useUiStore((s) => s.setSettingsOpen);

  const gateways = useCatalogStore((s) => s.gateways);
  const models = useCatalogStore((s) => s.models);
  const unackedCount = useCatalogStore((s) => s.unackedCount);
  const fetchingIds = useCatalogStore((s) => s.fetchingIds);
  const settings = useCatalogStore((s) => s.settings);
  const updateSettingsAction = useCatalogStore((s) => s.updateSettingsAction);

  const visibleCount = models.filter(
    (m) => !m.hidden && m.removed_at === null,
  ).length;
  const enabledGateways = gateways.filter((g) => g.enabled).length;
  const erroredGateways = gateways.filter(
    (g) => (g.status.last_error_at ?? 0) > (g.status.last_success_at ?? 0),
  ).length;
  const isSyncing = fetchingIds.length > 0;

  const cycleTheme = () => {
    const order: ThemePref[] = ["system", "dark", "light"];
    const next = order[(order.indexOf(settings.theme) + 1) % order.length];
    void updateSettingsAction({ theme: next });
  };

  const navItems: {
    id: ActivePage;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number | string;
    badgeTone?: "default" | "accent" | "error";
    dot?: "ok" | "error" | "sync";
  }[] = [
    {
      id: "dashboard",
      label: "Overview",
      icon: LayoutDashboard,
    },
    {
      id: "catalog",
      label: "Models",
      icon: Layers,
      badge: visibleCount > 0 ? visibleCount : undefined,
    },
    {
      id: "feed",
      label: "Feed",
      icon: Rss,
      badge: unackedCount > 0 ? unackedCount : undefined,
      badgeTone: unackedCount > 0 ? "accent" : "default",
    },
    {
      id: "matrix",
      label: "Matrix",
      icon: Grid3x3,
    },
    {
      id: "gateways",
      label: "Gateways",
      icon: Server,
      badge: gateways.length > 0 ? gateways.length : undefined,
      badgeTone: erroredGateways > 0 ? "error" : "default",
      dot: isSyncing
        ? "sync"
        : erroredGateways > 0
          ? "error"
          : enabledGateways > 0
            ? "ok"
            : undefined,
    },
  ];

  return (
    <aside
      aria-label="Primary navigation"
      className={cn(
        "flex h-full shrink-0 flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] select-none transition-[width] duration-150 ease-out",
        sidebarCollapsed ? "w-[58px]" : "w-[210px]",
      )}
    >
      {/* Top primary navigation */}
      <nav className="flex-1 space-y-1 p-2.5">
        {!sidebarCollapsed && (
          <div className="px-2.5 pt-1 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Workspace
          </div>
        )}

        {navItems.map((item) => {
          const Icon = item.icon;
          const active = page === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setPage(item.id)}
              aria-current={active ? "page" : undefined}
              title={sidebarCollapsed ? item.label : undefined}
              className={cn(
                "group relative flex w-full items-center rounded-xl text-[13px] transition-all cursor-pointer",
                sidebarCollapsed
                  ? "h-10 justify-center px-0"
                  : "gap-2.5 px-3 py-2",
                active
                  ? "bg-[var(--accent-primary)]/14 font-semibold text-[var(--text-primary)] shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--accent-primary)_26%,transparent)]"
                  : "font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]/80 hover:text-[var(--text-primary)]",
              )}
            >
              <span className="relative flex shrink-0 items-center justify-center">
                <Icon
                  className={cn(
                    "h-4 w-4 transition-colors",
                    active
                      ? "text-[var(--accent-primary)]"
                      : "text-[var(--text-muted)] group-hover:text-[var(--text-secondary)]",
                  )}
                />
                {item.dot && (
                  <span
                    className={cn(
                      "absolute -right-1 -top-1 h-2 w-2 rounded-full ring-2 ring-[var(--bg-surface)]",
                      item.dot === "sync" &&
                        "animate-pulse bg-[var(--accent-primary)]",
                      item.dot === "error" && "bg-[var(--status-error)]",
                      item.dot === "ok" && "bg-[var(--status-ok)]",
                    )}
                  />
                )}
              </span>

              {!sidebarCollapsed && (
                <>
                  <span className="min-w-0 flex-1 truncate text-left">
                    {item.label}
                  </span>
                  {item.badge !== undefined && (
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold leading-none",
                        item.badgeTone === "accent"
                          ? "bg-[var(--accent-primary)] text-white"
                          : item.badgeTone === "error"
                            ? "bg-[var(--status-error)]/18 text-[var(--status-error)]"
                            : active
                              ? "bg-[var(--accent-primary)]/18 text-[var(--accent-primary)]"
                              : "bg-[var(--bg-elevated)] text-[var(--text-muted)]",
                      )}
                    >
                      {item.badge}
                    </span>
                  )}
                </>
              )}
            </button>
          );
        })}
      </nav>

      {/* Bottom utility section */}
      <div className="border-t border-[var(--border-subtle)] p-2.5">
        <div
          className={cn(
            "flex items-center gap-1",
            sidebarCollapsed ? "flex-col" : "justify-between",
          )}
        >
          <button
            type="button"
            onClick={cycleTheme}
            title={`Theme: ${settings.theme} (click to cycle)`}
            className={cn(
              "inline-flex items-center justify-center gap-1.5 rounded-lg text-[11px] font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] cursor-pointer",
              sidebarCollapsed ? "h-8 w-8" : "h-8 flex-1 px-2.5",
            )}
          >
            {settings.theme === "dark" && <Moon className="h-3.5 w-3.5" />}
            {settings.theme === "light" && <Sun className="h-3.5 w-3.5" />}
            {settings.theme === "system" && <Monitor className="h-3.5 w-3.5" />}
            {!sidebarCollapsed && (
              <span className="capitalize">{settings.theme}</span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            title="Settings"
            className={cn(
              "inline-flex items-center justify-center gap-1.5 rounded-lg text-[11px] font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] cursor-pointer",
              sidebarCollapsed ? "h-8 w-8" : "h-8 flex-1 px-2.5",
            )}
          >
            <Settings className="h-3.5 w-3.5" />
            {!sidebarCollapsed && <span>Settings</span>}
          </button>
        </div>
      </div>
    </aside>
  );
}
