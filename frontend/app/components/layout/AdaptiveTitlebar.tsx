import * as React from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import {
  Command,
  Copy,
  Minus,
  PanelLeft,
  PanelLeftClose,
  RefreshCw,
  Square,
  X,
} from "lucide-react";
import { ModelfolioLogo } from "@/components/layout/ModelfolioLogo";
import { isTauriRuntime } from "@/ipc/client";
import { cn } from "@/lib/utils";
import { useCatalogStore } from "@/stores/useCatalogStore";
import { useUiStore } from "@/stores/useUiStore";

export function AdaptiveTitlebar() {
  const sidebarCollapsed = useUiStore((s) => s.sidebarCollapsed);
  const toggleSidebar = useUiStore((s) => s.toggleSidebar);
  const selectedGatewayIds = useUiStore((s) => s.selectedGatewayIds);
  const setCommandPaletteOpen = useUiStore((s) => s.setCommandPaletteOpen);

  const platformOs = useCatalogStore((s) => s.platformOs);
  const fetchingIds = useCatalogStore((s) => s.fetchingIds);
  const refreshGatewaysAction = useCatalogStore((s) => s.refreshGatewaysAction);

  const [isMaximized, setIsMaximized] = React.useState(false);

  const isMac = platformOs === "macos";
  const isBusy = fetchingIds.length > 0;
  const cmdKey = isMac ? "⌘" : "Ctrl+";
  const refreshTarget =
    selectedGatewayIds.length === 1 ? selectedGatewayIds[0] : null;

  React.useEffect(() => {
    if (!isTauriRuntime()) return;
    const win = getCurrentWindow();
    let unlisten: (() => void) | undefined;
    void win.isMaximized().then(setIsMaximized).catch(() => {});
    void win
      .onResized(() => {
        void win.isMaximized().then(setIsMaximized).catch(() => {});
      })
      .then((fn) => {
        unlisten = fn;
      })
      .catch(() => {});
    return () => unlisten?.();
  }, []);

  return (
    <header
      className={cn(
        "flex h-11 w-full shrink-0 select-none items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs",
        isMac && "pl-[74px]",
      )}
    >
      {/* Left: Sidebar toggle + brand */}
      <div className="flex h-full min-w-0 items-center">
        <button
          type="button"
          onClick={toggleSidebar}
          aria-label="Toggle Sidebar"
          title={`Toggle Sidebar (${cmdKey}B)`}
          className="ml-2.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] cursor-pointer"
        >
          {sidebarCollapsed ? (
            <PanelLeft className="h-4 w-4" />
          ) : (
            <PanelLeftClose className="h-4 w-4" />
          )}
        </button>

        <div
          data-tauri-drag-region
          className="flex h-full items-center gap-2 px-2.5"
        >
          <ModelfolioLogo size={18} />
          <span className="text-[13px] font-semibold tracking-tight text-[var(--text-primary)]">
            Modelfolio
          </span>
        </div>
      </div>

      {/* Center drag area */}
      <div data-tauri-drag-region className="h-full flex-1" />

      {/* Right: Quick utilities + Window controls */}
      <div className="flex h-full shrink-0 items-center">
        <div className="flex items-center gap-1.5 pr-2.5">
          <button
            type="button"
            onClick={() => setCommandPaletteOpen(true)}
            title={`Command palette (${cmdKey}K)`}
            className="inline-flex h-7 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-[11px] text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <Command className="h-3 w-3 text-[var(--text-muted)]" />
            <span className="hidden sm:inline">Quick jump</span>
            <kbd className="rounded bg-[var(--bg-elevated)] px-1 py-0.5 font-mono text-[10px] leading-none text-[var(--text-muted)]">
              {cmdKey}K
            </kbd>
          </button>

          <button
            type="button"
            onClick={() => void refreshGatewaysAction(refreshTarget)}
            disabled={isBusy}
            title={`Sync ${refreshTarget ? "selected gateway" : "all enabled gateways"} (${cmdKey}R)`}
            className="inline-flex h-7 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-[11px] font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] disabled:opacity-60 cursor-pointer"
          >
            <RefreshCw
              className={cn(
                "h-3 w-3",
                isBusy && "animate-spin text-[var(--accent-primary)]",
              )}
            />
            <span className="hidden sm:inline">
              {isBusy ? "Syncing…" : "Sync"}
            </span>
          </button>
        </div>

        {!isMac && (
          <div className="flex h-full items-center border-l border-[var(--border-subtle)]">
            <button
              type="button"
              onClick={() =>
                isTauriRuntime() && void getCurrentWindow().minimize()
              }
              aria-label="Minimize"
              className="inline-flex h-full w-10 items-center justify-center text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() =>
                isTauriRuntime() && void getCurrentWindow().toggleMaximize()
              }
              aria-label={isMaximized ? "Restore" : "Maximize"}
              className="inline-flex h-full w-10 items-center justify-center text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              {isMaximized ? (
                <Copy className="h-3 w-3" />
              ) : (
                <Square className="h-3 w-3" />
              )}
            </button>
            <button
              type="button"
              onClick={() =>
                isTauriRuntime() && void getCurrentWindow().close()
              }
              aria-label="Close"
              className="inline-flex h-full w-10 items-center justify-center text-[var(--text-secondary)] transition-colors hover:bg-[var(--status-error)] hover:text-white cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
