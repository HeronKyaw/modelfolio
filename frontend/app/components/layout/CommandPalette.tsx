import * as React from "react";
import { Command } from "cmdk";
import {
  Copy,
  Grid3x3,
  LayoutDashboard,
  Layers,
  Plus,
  RefreshCw,
  Rss,
  Search,
  Server,
  Settings,
  Sparkles,
  Star,
  Tag,
} from "lucide-react";
import { toast } from "@/components/ui/toast";
import { useCatalogStore } from "@/stores/useCatalogStore";
import { useUiStore } from "@/stores/useUiStore";

export function CommandPalette() {
  const open = useUiStore((s) => s.commandPaletteOpen);
  const setOpen = useUiStore((s) => s.setCommandPaletteOpen);
  const setPage = useUiStore((s) => s.setPage);
  const setView = useUiStore((s) => s.setView);
  const focusGatewayInCatalog = useUiStore((s) => s.focusGatewayInCatalog);
  const setTagFilter = useUiStore((s) => s.setTagFilter);
  const setDetailPk = useUiStore((s) => s.setDetailPk);
  const openAddGateway = useUiStore((s) => s.openAddGateway);
  const openNewTag = useUiStore((s) => s.openNewTag);
  const setSettingsOpen = useUiStore((s) => s.setSettingsOpen);

  const models = useCatalogStore((s) => s.models);
  const gateways = useCatalogStore((s) => s.gateways);
  const tags = useCatalogStore((s) => s.tags);
  const refreshGatewaysAction = useCatalogStore((s) => s.refreshGatewaysAction);

  const visibleModels = React.useMemo(
    () => models.filter((m) => !m.hidden && m.removed_at === null).slice(0, 60),
    [models],
  );
  const userTags = React.useMemo(() => tags.filter((t) => !t.builtin), [tags]);

  if (!open) return null;

  const run = (fn: () => void) => {
    setOpen(false);
    fn();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 pt-[14vh] backdrop-blur-xs"
      onClick={() => setOpen(false)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-2xl"
      >
        <Command label="Command Palette" className="flex flex-col">
          <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] px-4 py-3">
            <Search className="h-4 w-4 text-[var(--text-muted)]" />
            <Command.Input
              autoFocus
              placeholder="Search models, gateways, tags, or commands…"
              className="w-full bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
            />
            <kbd className="rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-muted)]">
              ESC
            </kbd>
          </div>

          <Command.List className="max-h-80 overflow-y-auto p-2 text-xs">
            <Command.Empty className="py-8 text-center text-[var(--text-muted)]">
              No matching commands or models.
            </Command.Empty>

            <Command.Group heading="Actions" className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              <PaletteItem
                icon={Plus}
                label="Add new gateway"
                onSelect={() => run(openAddGateway)}
              />
              <PaletteItem
                icon={RefreshCw}
                label="Refresh all enabled gateways"
                onSelect={() => run(() => void refreshGatewaysAction(null))}
              />
              <PaletteItem
                icon={Tag}
                label="Create new tag"
                onSelect={() => run(openNewTag)}
              />
              <PaletteItem
                icon={LayoutDashboard}
                label="Open Overview dashboard"
                onSelect={() => run(() => setPage("dashboard"))}
              />
              <PaletteItem
                icon={Server}
                label="Manage gateways"
                onSelect={() => run(() => setPage("gateways"))}
              />
              <PaletteItem
                icon={Rss}
                label="Open Updates Feed"
                onSelect={() => run(() => setPage("feed"))}
              />
              <PaletteItem
                icon={Grid3x3}
                label="Open Gateway Matrix"
                onSelect={() => run(() => setPage("matrix"))}
              />
              <PaletteItem
                icon={Settings}
                label="Open Settings"
                onSelect={() => run(() => setSettingsOpen(true))}
              />
            </Command.Group>

            <Command.Group heading="Views" className="mt-2 px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              <PaletteItem
                icon={Layers}
                label="All models"
                onSelect={() => run(() => setView({ kind: "all" }))}
              />
              <PaletteItem
                icon={Star}
                label="Favorites"
                onSelect={() => run(() => setView({ kind: "favorites" }))}
              />
              <PaletteItem
                icon={Sparkles}
                label="New models"
                onSelect={() => run(() => setView({ kind: "new" }))}
              />
            </Command.Group>

            {gateways.length > 0 && (
              <Command.Group heading="Gateways" className="mt-2 px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                {gateways.map((gw) => (
                  <PaletteItem
                    key={gw.id}
                    icon={Server}
                    label={gw.name}
                    hint={`${gw.model_count} models`}
                    onSelect={() => run(() => focusGatewayInCatalog(gw.id))}
                  />
                ))}
              </Command.Group>
            )}

            {userTags.length > 0 && (
              <Command.Group heading="Tags" className="mt-2 px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                {userTags.map((t) => (
                  <PaletteItem
                    key={t.id}
                    icon={Tag}
                    label={`#${t.name}`}
                    hint={`${t.model_count} models`}
                    onSelect={() => run(() => setTagFilter([t.id]))}
                  />
                ))}
              </Command.Group>
            )}

            {visibleModels.length > 0 && (
              <Command.Group heading="Models" className="mt-2 px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                {visibleModels.map((m) => (
                  <PaletteItem
                    key={m.pk}
                    icon={Copy}
                    label={m.alias ? `${m.model_id} (${m.alias})` : m.model_id}
                    hint={m.gateway_name}
                    onSelect={() =>
                      run(() => {
                        setPage("catalog");
                        setDetailPk(m.pk);
                        void navigator.clipboard?.writeText(m.model_id);
                        toast.success("Copied model ID", m.model_id);
                      })
                    }
                  />
                ))}
              </Command.Group>
            )}
          </Command.List>
        </Command>
      </div>
    </div>
  );
}

function PaletteItem({
  icon: Icon,
  label,
  hint,
  onSelect,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  hint?: string;
  onSelect: () => void;
}) {
  return (
    <Command.Item
      onSelect={onSelect}
      className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-normal normal-case tracking-normal text-[var(--text-primary)] aria-selected:bg-[var(--accent-primary)]/16 aria-selected:text-[var(--text-primary)] cursor-pointer"
    >
      <Icon className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {hint && (
        <span className="shrink-0 font-mono text-[10px] text-[var(--text-muted)]">
          {hint}
        </span>
      )}
    </Command.Item>
  );
}
