import { open as openDialog, save as saveDialog } from "@tauri-apps/plugin-dialog";
import { Check, Download, FolderOpen, ShieldCheck, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/components/ui/toast";
import {
  exportBackup,
  importBackup,
  isTauriRuntime,
  openDataDir,
} from "@/ipc/client";
import { ACCENT_PRESETS } from "@/lib/theme";
import { cn } from "@/lib/utils";
import { useCatalogStore } from "@/stores/useCatalogStore";
import { useUiStore } from "@/stores/useUiStore";
import type { ThemePref } from "@/types/catalog";

const INTERVAL_OPTIONS = [
  { value: 15, label: "15 minutes" },
  { value: 30, label: "30 minutes" },
  { value: 60, label: "1 hour" },
  { value: 120, label: "2 hours" },
  { value: 360, label: "6 hours" },
  { value: 720, label: "12 hours" },
];

const NEW_WINDOW_OPTIONS = [
  { value: 3, label: "3 days" },
  { value: 7, label: "7 days" },
  { value: 14, label: "14 days" },
  { value: 30, label: "30 days" },
];

export function SettingsModal() {
  const open = useUiStore((s) => s.settingsOpen);
  const setOpen = useUiStore((s) => s.setSettingsOpen);

  const settings = useCatalogStore((s) => s.settings);
  const paths = useCatalogStore((s) => s.paths);
  const appVersion = useCatalogStore((s) => s.appVersion);
  const updateSettingsAction = useCatalogStore((s) => s.updateSettingsAction);
  const hydrate = useCatalogStore((s) => s.hydrate);

  const handleExportBackup = async () => {
    try {
      let destPath: string | null = null;
      if (isTauriRuntime()) {
        const picked = await saveDialog({
          defaultPath: "modelfolio-backup.json",
          filters: [{ name: "JSON Backup", extensions: ["json"] }],
        });
        if (!picked) return;
        destPath = picked;
      }
      const res = await exportBackup(destPath);
      toast.success(
        "Backup exported (no secrets)",
        `${res.gateways} gateways, ${res.watch_rules} watch rules · ${res.path}`,
      );
    } catch (err) {
      toast.error("Backup export failed", String(err));
    }
  };

  const handleImportBackup = async () => {
    try {
      if (!isTauriRuntime()) return;
      const picked = await openDialog({
        multiple: false,
        filters: [{ name: "JSON Backup", extensions: ["json"] }],
      });
      if (!picked || Array.isArray(picked)) return;
      const res = await importBackup(picked, false);
      await hydrate();
      toast.success(
        "Backup imported",
        `+${res.gateways_added} gateways, +${res.watch_rules_added} watch rules, ${res.annotations_applied} notes`,
      );
    } catch (err) {
      toast.error("Backup import failed", String(err));
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={setOpen}
      title="Settings"
      description={`Modelfolio v${appVersion} · Local-only, zero telemetry`}
    >
      <div className="max-h-[72vh] overflow-y-auto divide-y divide-[var(--border-subtle)] text-xs">
        {/* Background updates */}
        <section className="space-y-3 px-5 py-4">
          <h3 className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Background Updates
          </h3>

          <div className="flex items-center justify-between gap-4">
            <span className="text-[var(--text-primary)]">Fetch interval</span>
            <select
              value={settings.background_interval_min}
              onChange={(e) =>
                void updateSettingsAction({
                  background_interval_min: Number(e.target.value),
                })
              }
              className="h-8 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs text-[var(--text-primary)] cursor-pointer"
            >
              {INTERVAL_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-[var(--text-primary)]">
                System notifications (background only)
              </div>
              <div className="text-[11px] text-[var(--text-muted)]">
                Manual refreshes never fire OS notifications
              </div>
            </div>
            <Switch
              checked={settings.background_toasts}
              onCheckedChange={(v) =>
                void updateSettingsAction({ background_toasts: v })
              }
              ariaLabel="System notifications"
            />
          </div>

          {settings.background_toasts && (
            <div className="flex items-center justify-between gap-4 pl-3">
              <span className="text-[var(--text-secondary)]">
                Include removed models in notifications
              </span>
              <Switch
                checked={settings.toast_include_removed}
                onCheckedChange={(v) =>
                  void updateSettingsAction({ toast_include_removed: v })
                }
                ariaLabel="Include removed models"
              />
            </div>
          )}

          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-[var(--text-primary)]">
                Minimize to system tray on close
              </div>
              <div className="text-[11px] text-[var(--text-muted)]">
                Keep background sync running quietly when closing the window
              </div>
            </div>
            <Switch
              checked={settings.minimize_to_tray}
              onCheckedChange={(v) =>
                void updateSettingsAction({ minimize_to_tray: v })
              }
              ariaLabel="Minimize to system tray"
            />
          </div>
        </section>

        {/* Catalog */}
        <section className="space-y-3 px-5 py-4">
          <h3 className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Catalog
          </h3>

          <div className="flex items-center justify-between gap-4">
            <span className="text-[var(--text-primary)]">
              Keep &ldquo;NEW&rdquo; badge for
            </span>
            <select
              value={settings.new_window_days}
              onChange={(e) =>
                void updateSettingsAction({
                  new_window_days: Number(e.target.value),
                })
              }
              className="h-8 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs text-[var(--text-primary)] cursor-pointer"
            >
              {NEW_WINDOW_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-between gap-4">
            <span className="text-[var(--text-primary)]">
              Confirm before deleting a gateway
            </span>
            <Switch
              checked={settings.confirm_delete_gateway}
              onCheckedChange={(v) =>
                void updateSettingsAction({ confirm_delete_gateway: v })
              }
              ariaLabel="Confirm before deleting gateway"
            />
          </div>
        </section>

        {/* Appearance */}
        <section className="space-y-3 px-5 py-4">
          <h3 className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Appearance
          </h3>

          <div className="flex items-center justify-between gap-4">
            <span className="text-[var(--text-primary)]">Theme</span>
            <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-0.5">
              {(["system", "dark", "light"] as ThemePref[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => void updateSettingsAction({ theme: t })}
                  className={cn(
                    "rounded-md px-2.5 py-1 text-xs capitalize transition-colors cursor-pointer",
                    settings.theme === t
                      ? "bg-[var(--bg-elevated)] font-medium text-[var(--text-primary)]"
                      : "text-[var(--text-muted)] hover:text-[var(--text-primary)]",
                  )}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-4">
            <span className="text-[var(--text-primary)]">Accent color</span>
            <div className="flex items-center gap-1.5">
              {ACCENT_PRESETS.map((preset) => {
                const selected =
                  settings.accent.toLowerCase() === preset.hex.toLowerCase();
                return (
                  <button
                    key={preset.hex}
                    type="button"
                    title={preset.name}
                    aria-label={preset.name}
                    onClick={() =>
                      void updateSettingsAction({ accent: preset.hex })
                    }
                    style={{ backgroundColor: preset.hex }}
                    className={cn(
                      "flex h-6 w-6 items-center justify-center rounded-full text-white transition-transform hover:scale-110 cursor-pointer",
                      selected &&
                        "ring-2 ring-[var(--text-primary)] ring-offset-2 ring-offset-[var(--bg-surface)]",
                    )}
                  >
                    {selected && <Check className="h-3.5 w-3.5" />}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Local Data */}
        <section className="space-y-2.5 px-5 py-4">
          <div className="flex items-center justify-between">
            <h3 className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Local Data
            </h3>
            <Button
              variant="ghost"
              size="sm"
              onClick={() =>
                void openDataDir().catch((err) =>
                  toast.error("Could not open folder", String(err)),
                )
              }
            >
              <FolderOpen className="h-3.5 w-3.5" />
              Open folder
            </Button>
          </div>

          <DataRow label="Config" value={paths?.config_path ?? "config.json"} />
          <DataRow label="Cache" value={paths?.cache_path ?? "cache.sqlite"} />
          <div className="flex items-center justify-between gap-3 py-0.5">
            <span className="w-16 shrink-0 text-[var(--text-muted)]">
              API keys
            </span>
            <span className="min-w-0 flex-1 truncate font-mono text-[11px] text-[var(--text-secondary)]">
              {paths?.keyring_backend ?? "OS key store"}
            </span>
            <span className="inline-flex items-center gap-1 rounded-md bg-[var(--status-ok)]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[var(--status-ok)]">
              <ShieldCheck className="h-3 w-3" />
              Secure
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 pt-2">
            <div>
              <div className="text-[var(--text-primary)]">
                Portable backup (no secrets)
              </div>
              <div className="text-[11px] text-[var(--text-muted)]">
                Exports gateways, tags, watch rules, and notes — never API keys
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void handleExportBackup()}
              >
                <Download className="h-3 w-3" />
                Export
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void handleImportBackup()}
              >
                <Upload className="h-3 w-3" />
                Import
              </Button>
            </div>
          </div>
        </section>
      </div>
    </Dialog>
  );
}

function DataRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center gap-3 py-0.5">
      <span className="w-16 shrink-0 text-[var(--text-muted)]">{label}</span>
      <span
        title={value}
        className="min-w-0 flex-1 truncate font-mono text-[11px] text-[var(--text-secondary)]"
      >
        {value}
      </span>
    </div>
  );
}
