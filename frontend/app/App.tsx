import * as React from "react";
import { CatalogView } from "@/components/catalog/CatalogView";
import { ModelDetailDrawer } from "@/components/catalog/ModelDetailDrawer";
import { DashboardView } from "@/components/dashboard/DashboardView";
import { FeedView } from "@/components/feed/FeedView";
import { MatrixView } from "@/components/matrix/MatrixView";
import {
  ConfirmDeleteGatewayDialog,
  GatewayModal,
} from "@/components/gateways/GatewayModal";
import { GatewaysView } from "@/components/gateways/GatewaysView";
import { AdaptiveTitlebar } from "@/components/layout/AdaptiveTitlebar";
import { CommandPalette } from "@/components/layout/CommandPalette";
import { Sidebar } from "@/components/layout/Sidebar";
import { StatusBar } from "@/components/layout/StatusBar";
import { SettingsModal } from "@/components/settings/SettingsModal";
import { TagModal } from "@/components/tags/TagModal";
import { ToastViewport } from "@/components/ui/toast";
import { applyThemeAndAccent } from "@/lib/theme";
import {
  subscribeBackendEvents,
  useCatalogStore,
} from "@/stores/useCatalogStore";
import { useUiStore } from "@/stores/useUiStore";

export function App() {
  const page = useUiStore((s) => s.page);
  const error = useCatalogStore((s) => s.error);
  const settings = useCatalogStore((s) => s.settings);
  const hydrate = useCatalogStore((s) => s.hydrate);

  React.useEffect(() => {
    void hydrate();
    const unlisten = subscribeBackendEvents();
    return unlisten;
  }, [hydrate]);

  // Listen for OS color scheme changes when theme === "system"
  React.useEffect(() => {
    if (settings.theme !== "system") return;
    const mq = window.matchMedia?.("(prefers-color-scheme: dark)");
    if (!mq) return;
    const onChange = () => applyThemeAndAccent("system", settings.accent);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [settings.theme, settings.accent]);

  // Global keyboard shortcuts
  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      const ui = useUiStore.getState();

      if (mod && e.key.toLowerCase() === "k") {
        e.preventDefault();
        ui.setCommandPaletteOpen(!ui.commandPaletteOpen);
      } else if (mod && e.key.toLowerCase() === "b") {
        e.preventDefault();
        ui.toggleSidebar();
      } else if (mod && e.key.toLowerCase() === "n") {
        e.preventDefault();
        ui.openAddGateway();
      } else if (mod && e.key.toLowerCase() === "r") {
        e.preventDefault();
        const target =
          ui.selectedGatewayIds.length === 1 ? ui.selectedGatewayIds[0] : null;
        void useCatalogStore.getState().refreshGatewaysAction(target);
      } else if (mod && e.key === ",") {
        e.preventDefault();
        ui.setSettingsOpen(!ui.settingsOpen);
      } else if (e.key === "Escape") {
        if (ui.commandPaletteOpen) ui.setCommandPaletteOpen(false);
        else if (ui.detailPk !== null) ui.setDetailPk(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <AdaptiveTitlebar />

      <div className="flex min-h-0 flex-1 overflow-hidden">
        <Sidebar />

        <main className="flex min-w-0 flex-1 flex-col overflow-hidden bg-[var(--bg-canvas)]">
          {error && (
            <div className="m-4 rounded-xl border border-[var(--status-error)]/40 bg-[var(--status-error)]/10 px-4 py-3 text-xs text-[var(--status-error)]">
              Backend error: {error}
            </div>
          )}

          {page === "dashboard" ? (
            <DashboardView />
          ) : page === "gateways" ? (
            <GatewaysView />
          ) : page === "feed" ? (
            <FeedView />
          ) : page === "matrix" ? (
            <MatrixView />
          ) : (
            <CatalogView />
          )}
        </main>
      </div>

      <StatusBar />

      <ModelDetailDrawer />
      <GatewayModal />
      <ConfirmDeleteGatewayDialog />
      <TagModal />
      <SettingsModal />
      <CommandPalette />
      <ToastViewport />
    </div>
  );
}

export default App;
