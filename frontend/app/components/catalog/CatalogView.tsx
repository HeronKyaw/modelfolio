import * as React from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { save as saveDialog } from "@tauri-apps/plugin-dialog";
import {
  Archive,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Check,
  ChevronDown,
  Copy,
  Download,
  Eye,
  EyeOff,
  GitCompare,
  Layers,
  MoreHorizontal,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Server,
  ShieldCheck,
  Sparkles,
  Star,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { exportModels, isTauriRuntime } from "@/ipc/client";
import {
  formatContextLength,
  formatPricingPair,
  nowTs,
  timeAgo,
  truncate,
} from "@/lib/format";
import { filterAndSortModels } from "@/lib/search";
import { cn, deterministicColor, initialsFor } from "@/lib/utils";
import { useCatalogStore } from "@/stores/useCatalogStore";
import { useUiStore } from "@/stores/useUiStore";
import type { ExportFormat, ModelDto, SortCol } from "@/types/catalog";

const ROW_HEIGHT = 52;

type OpenPopover = "gateways" | "tags" | "sort" | null;

const SORT_PRESETS: { label: string; col: SortCol; desc: boolean }[] = [
  { label: "Model (A–Z)", col: "model", desc: false },
  { label: "Model (Z–A)", col: "model", desc: true },
  { label: "Recently seen", col: "last_seen", desc: true },
  { label: "Newest added", col: "first_seen", desc: true },
  { label: "Largest context", col: "context_length", desc: true },
  { label: "Lowest price", col: "pricing_prompt", desc: false },
  { label: "Gateway (A–Z)", col: "gateway", desc: false },
  { label: "Owner (A–Z)", col: "owner", desc: false },
];

export function CatalogView() {
  const view = useUiStore((s) => s.view);
  const setView = useUiStore((s) => s.setView);
  const selectedGatewayIds = useUiStore((s) => s.selectedGatewayIds);
  const toggleGatewayFilter = useUiStore((s) => s.toggleGatewayFilter);
  const setGatewayFilter = useUiStore((s) => s.setGatewayFilter);
  const selectedTagIds = useUiStore((s) => s.selectedTagIds);
  const toggleTagFilter = useUiStore((s) => s.toggleTagFilter);
  const setTagFilter = useUiStore((s) => s.setTagFilter);
  const removeTagFromFilter = useUiStore((s) => s.removeTagFromFilter);
  const searchText = useUiStore((s) => s.searchText);
  const setSearchText = useUiStore((s) => s.setSearchText);
  const compare = useUiStore((s) => s.compare);
  const setCompare = useUiStore((s) => s.setCompare);
  const resetFilters = useUiStore((s) => s.resetFilters);
  const sortCol = useUiStore((s) => s.sortCol);
  const sortDesc = useUiStore((s) => s.sortDesc);
  const toggleSort = useUiStore((s) => s.toggleSort);
  const setSort = useUiStore((s) => s.setSort);
  const selectedPks = useUiStore((s) => s.selectedPks);
  const toggleSelectPk = useUiStore((s) => s.toggleSelectPk);
  const setSelectedPks = useUiStore((s) => s.setSelectedPks);
  const clearSelection = useUiStore((s) => s.clearSelection);
  const exportFormat = useUiStore((s) => s.exportFormat);
  const setExportFormat = useUiStore((s) => s.setExportFormat);
  const setDetailPk = useUiStore((s) => s.setDetailPk);
  const detailPk = useUiStore((s) => s.detailPk);
  const openAddGateway = useUiStore((s) => s.openAddGateway);
  const openNewTag = useUiStore((s) => s.openNewTag);
  const openRenameTag = useUiStore((s) => s.openRenameTag);

  const gateways = useCatalogStore((s) => s.gateways);
  const models = useCatalogStore((s) => s.models);
  const tags = useCatalogStore((s) => s.tags);
  const settings = useCatalogStore((s) => s.settings);
  const manualNotice = useCatalogStore((s) => s.manualNotice);
  const dismissNotice = useCatalogStore((s) => s.dismissNotice);
  const setModelFavoriteAction = useCatalogStore((s) => s.setModelFavoriteAction);
  const setModelHiddenAction = useCatalogStore((s) => s.setModelHiddenAction);
  const setModelTagAction = useCatalogStore((s) => s.setModelTagAction);
  const deleteTagAction = useCatalogStore((s) => s.deleteTagAction);

  const searchInputRef = React.useRef<HTMLInputElement | null>(null);
  const listParentRef = React.useRef<HTMLDivElement | null>(null);
  const [menuPk, setMenuPk] = React.useState<number | null>(null);
  const [openPopover, setOpenPopover] = React.useState<OpenPopover>(null);

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        e.key === "/" &&
        document.activeElement?.tagName !== "INPUT" &&
        document.activeElement?.tagName !== "TEXTAREA"
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === "Escape") {
        setOpenPopover(null);
        setMenuPk(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  React.useEffect(() => {
    if (menuPk === null && openPopover === null) return;
    const close = () => {
      setMenuPk(null);
      setOpenPopover(null);
    };
    window.addEventListener("click", close);
    return () => window.removeEventListener("click", close);
  }, [menuPk, openPopover]);

  const rows = React.useMemo(
    () =>
      filterAndSortModels(models, {
        view,
        selectedGatewayIds,
        selectedTagIds,
        searchText,
        compare,
        sortCol,
        sortDesc,
        newWindowDays: settings.new_window_days,
      }),
    [
      models,
      view,
      selectedGatewayIds,
      selectedTagIds,
      searchText,
      compare,
      sortCol,
      sortDesc,
      settings.new_window_days,
    ],
  );

  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => listParentRef.current,
    estimateSize: () => ROW_HEIGHT,
    overscan: 12,
  });

  if (gateways.length === 0) {
    return (
      <div className="flex flex-1 items-center justify-center p-8">
        <div className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center shadow-lg">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent-primary)]/14 text-[var(--accent-primary)]">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <h1 className="text-lg font-semibold text-[var(--text-primary)]">
            Welcome to Modelfolio
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
            Connect an OpenAI-compatible gateway or local Ollama instance. API
            keys stay strictly inside your OS keyring — never written to disk,
            never sent to any cloud.
          </p>
          <div className="mt-6 flex justify-center">
            <Button variant="primary" onClick={openAddGateway}>
              <Plus className="h-3.5 w-3.5" />
              Add your first gateway
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const newCutoff = nowTs() - Math.max(1, settings.new_window_days) * 86400;
  const userTags = tags.filter((t) => !t.builtin);

  // Scope models by currently selected gateways so tab counts stay accurate
  const gwScopedModels =
    selectedGatewayIds.length > 0
      ? models.filter((m) => selectedGatewayIds.includes(m.gateway_id))
      : models;

  const allCount = gwScopedModels.filter(
    (m) => !m.hidden && m.removed_at === null,
  ).length;
  const favCount = gwScopedModels.filter(
    (m) => !m.hidden && m.removed_at === null && m.favorite,
  ).length;
  const newCount = gwScopedModels.filter(
    (m) => !m.hidden && m.removed_at === null && m.first_seen >= newCutoff,
  ).length;
  const removedCount = gwScopedModels.filter(
    (m) => !m.hidden && m.removed_at !== null,
  ).length;
  const hiddenCount = gwScopedModels.filter((m) => m.hidden).length;

  const hasActiveFilters =
    selectedGatewayIds.length > 0 ||
    selectedTagIds.length > 0 ||
    compare !== "any" ||
    searchText.trim().length > 0 ||
    view.kind !== "all";

  const activeSortLabel =
    SORT_PRESETS.find((p) => p.col === sortCol && p.desc === sortDesc)?.label ??
    "Sort";

  const allVisibleSelected =
    rows.length > 0 && rows.every((r) => selectedPks.includes(r.pk));

  const copyModelId = (id: string) => {
    void navigator.clipboard?.writeText(id);
    toast.success("Copied to clipboard", truncate(id, 56));
  };

  const handleExport = async () => {
    const chosen =
      selectedPks.length > 0
        ? rows.filter((r) => selectedPks.includes(r.pk))
        : rows;
    if (chosen.length === 0) {
      toast.info("Nothing to export");
      return;
    }

    const payload = chosen.map((r) => ({
      gateway: r.gateway_name,
      model_id: r.model_id,
      owned_by: r.owner,
      first_seen: r.first_seen,
      last_seen: r.last_seen,
      tags: r.tags.filter((t) => t !== "favorite" && t !== "ignore"),
    }));

    try {
      let destPath: string | null = null;
      if (isTauriRuntime()) {
        const ext = exportFormat === "json" ? "json" : "csv";
        const picked = await saveDialog({
          defaultPath: `modelfolio-models.${ext}`,
          filters: [
            {
              name: exportFormat === "json" ? "JSON File" : "CSV File",
              extensions: [ext],
            },
          ],
        });
        if (!picked) return;
        destPath = picked;
      }
      const res = await exportModels(payload, exportFormat, destPath);
      toast.success(`Exported ${res.count} models`, res.path);
      clearSelection();
    } catch (err) {
      toast.error("Export failed", String(err));
    }
  };

  const handleBulkFavorite = async () => {
    const targets = rows.filter((r) => selectedPks.includes(r.pk));
    const shouldFav = targets.some((r) => !r.favorite);
    await Promise.all(
      targets.map((r) => setModelFavoriteAction(r.pk, shouldFav)),
    );
    toast.success(
      shouldFav
        ? `Starred ${targets.length} models`
        : `Unstarred ${targets.length} models`,
    );
    clearSelection();
  };

  const handleBulkHide = async () => {
    const targets = rows.filter((r) => selectedPks.includes(r.pk));
    const shouldHide = targets.some((r) => !r.hidden);
    await Promise.all(
      targets.map((r) => setModelHiddenAction(r.pk, shouldHide)),
    );
    toast.success(
      shouldHide
        ? `Hidden ${targets.length} models`
        : `Unhidden ${targets.length} models`,
    );
    clearSelection();
  };

  const tabs: {
    kind: "all" | "favorites" | "new" | "removed" | "hidden";
    label: string;
    count: number;
    icon: React.ComponentType<{ className?: string }>;
    show: boolean;
  }[] = [
    { kind: "all", label: "All", count: allCount, icon: Layers, show: true },
    {
      kind: "favorites",
      label: "Favorites",
      count: favCount,
      icon: Star,
      show: true,
    },
    {
      kind: "new",
      label: "New",
      count: newCount,
      icon: Sparkles,
      show: true,
    },
    {
      kind: "removed",
      label: "Removed",
      count: removedCount,
      icon: Archive,
      show: removedCount > 0 || view.kind === "removed",
    },
    {
      kind: "hidden",
      label: "Hidden",
      count: hiddenCount,
      icon: EyeOff,
      show: hiddenCount > 0 || view.kind === "hidden",
    },
  ];

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      {/* Manual refresh notice banner */}
      {manualNotice && (
        <div className="mx-6 mt-4 flex items-center justify-between gap-3 rounded-xl border border-[var(--accent-primary)]/30 bg-[var(--accent-primary)]/10 px-4 py-2.5 text-xs">
          <div className="flex items-center gap-2 font-medium text-[var(--text-primary)]">
            <Sparkles className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
            <span>{manualNotice}</span>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="soft"
              size="sm"
              onClick={() => {
                setView({ kind: "new" });
                dismissNotice();
              }}
            >
              View new
            </Button>
            <button
              type="button"
              onClick={dismissNotice}
              aria-label="Dismiss notice"
              className="text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Top header + tabs + unified filter bar */}
      <div className="shrink-0 space-y-3.5 px-6 pt-5 pb-3.5">
        <PageHeader
          title="Models"
          subtitle={
            rows.length === allCount
              ? `${rows.length} active model${rows.length === 1 ? "" : "s"} across your connected gateways.`
              : `Showing ${rows.length} of ${allCount} active models.`
          }
        />

        {/* Row 1: Segmented view tabs + Sort + Export */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Model status views"
            className="inline-flex items-center gap-0.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1"
          >
            {tabs
              .filter((t) => t.show)
              .map((t) => {
                const Icon = t.icon;
                const active = view.kind === t.kind;
                return (
                  <button
                    key={t.kind}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setView({ kind: t.kind })}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-all cursor-pointer",
                      active
                        ? "bg-[var(--bg-elevated)] text-[var(--text-primary)] shadow-xs"
                        : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]",
                    )}
                  >
                    <Icon
                      className={cn(
                        "h-3.5 w-3.5",
                        active
                          ? "text-[var(--accent-primary)]"
                          : "text-[var(--text-muted)]",
                      )}
                    />
                    <span>{t.label}</span>
                    <span
                      className={cn(
                        "rounded-full px-1.5 py-0.5 font-mono text-[10px] leading-none",
                        active
                          ? "bg-[var(--accent-primary)]/16 text-[var(--accent-primary)]"
                          : "text-[var(--text-muted)]",
                      )}
                    >
                      {t.count}
                    </span>
                  </button>
                );
              })}
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden font-mono text-[11px] text-[var(--text-muted)] md:inline">
              {rows.length === allCount
                ? `${rows.length} models`
                : `${rows.length} of ${allCount}`}
            </span>

            {/* Sort popover */}
            <div className="relative">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setOpenPopover((p) => (p === "sort" ? null : "sort"));
                }}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <ArrowUpDown className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                <span className="hidden sm:inline">{activeSortLabel}</span>
                <ChevronDown className="h-3 w-3 text-[var(--text-muted)]" />
              </button>

              {openPopover === "sort" && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="absolute right-0 top-9 z-30 w-44 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-1.5 shadow-2xl"
                >
                  {SORT_PRESETS.map((preset) => {
                    const active =
                      preset.col === sortCol && preset.desc === sortDesc;
                    return (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => {
                          setSort(preset.col, preset.desc);
                          setOpenPopover(null);
                        }}
                        className={cn(
                          "flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors cursor-pointer",
                          active
                            ? "bg-[var(--accent-primary)]/14 font-medium text-[var(--text-primary)]"
                            : "text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]",
                        )}
                      >
                        <span>{preset.label}</span>
                        {active && (
                          <Check className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Export group */}
            <div className="flex items-center overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
              <select
                aria-label="Export format"
                value={exportFormat}
                onChange={(e) => setExportFormat(e.target.value as ExportFormat)}
                className="h-8 border-r border-[var(--border-subtle)] bg-transparent px-2 text-xs text-[var(--text-secondary)] focus:outline-none cursor-pointer"
              >
                <option value="json">JSON</option>
                <option value="csv">CSV</option>
              </select>
              <button
                type="button"
                onClick={() => void handleExport()}
                title={
                  selectedPks.length > 0
                    ? `Export ${selectedPks.length} selected models`
                    : "Export current view"
                }
                className="inline-flex h-8 items-center gap-1.5 px-2.5 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-elevated)] cursor-pointer"
              >
                <Download className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
                <span>
                  Export
                  {selectedPks.length > 0 ? ` (${selectedPks.length})` : ""}
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Row 2: Search + Visual Filter Popovers */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Search box */}
          <div className="relative flex min-w-[240px] flex-1 items-center">
            <Search className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[var(--text-muted)]" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Search models by name, owner, or gateway…"
              className="h-9 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] pl-9 pr-9 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] transition-colors focus:border-[var(--accent-primary)] focus:outline-none"
            />
            {searchText ? (
              <button
                type="button"
                onClick={() => setSearchText("")}
                aria-label="Clear search"
                className="absolute right-2.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            ) : (
              <kbd className="pointer-events-none absolute right-2.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-muted)]">
                /
              </kbd>
            )}
          </div>

          {/* Gateways multi-select popover */}
          <div className="relative">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setOpenPopover((p) => (p === "gateways" ? null : "gateways"));
              }}
              className={cn(
                "inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition-colors cursor-pointer",
                selectedGatewayIds.length > 0
                  ? "border-[var(--accent-primary)]/50 bg-[var(--accent-primary)]/12 text-[var(--text-primary)]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]",
              )}
            >
              <Server
                className={cn(
                  "h-3.5 w-3.5",
                  selectedGatewayIds.length > 0
                    ? "text-[var(--accent-primary)]"
                    : "text-[var(--text-muted)]",
                )}
              />
              <span>Gateways</span>
              {selectedGatewayIds.length > 0 && (
                <span className="rounded-full bg-[var(--accent-primary)] px-1.5 py-0.5 font-mono text-[10px] font-semibold leading-none text-white">
                  {selectedGatewayIds.length}
                </span>
              )}
              <ChevronDown className="h-3 w-3 text-[var(--text-muted)]" />
            </button>

            {openPopover === "gateways" && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="absolute right-0 top-10 z-30 w-64 max-w-[calc(100vw-2rem)] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-1.5 shadow-2xl"
              >
                <div className="flex items-center justify-between px-2.5 py-1.5">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    Filter by gateway
                  </span>
                  {selectedGatewayIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setGatewayFilter([])}
                      className="text-[11px] font-medium text-[var(--accent-primary)] hover:underline cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>

                <div className="max-h-60 space-y-0.5 overflow-y-auto">
                  {gateways.map((gw) => {
                    const checked = selectedGatewayIds.includes(gw.id);
                    const errored =
                      (gw.status.last_error_at ?? 0) >
                      (gw.status.last_success_at ?? 0);
                    return (
                      <button
                        key={gw.id}
                        type="button"
                        onClick={() => toggleGatewayFilter(gw.id)}
                        className={cn(
                          "flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors cursor-pointer",
                          checked
                            ? "bg-[var(--accent-primary)]/12 text-[var(--text-primary)]"
                            : "text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]",
                        )}
                      >
                        <span
                          className={cn(
                            "flex h-4 w-4 shrink-0 items-center justify-center rounded border",
                            checked
                              ? "border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white"
                              : "border-[var(--border-strong)]",
                          )}
                        >
                          {checked && <Check className="h-2.5 w-2.5" />}
                        </span>
                        <span
                          className="relative flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[9px] font-bold text-white"
                          style={{
                            backgroundColor: deterministicColor(gw.name),
                          }}
                        >
                          {initialsFor(gw.name)}
                          {errored && (
                            <span className="absolute -right-0.5 -bottom-0.5 h-2 w-2 rounded-full bg-[var(--status-error)] ring-2 ring-[var(--bg-surface)]" />
                          )}
                        </span>
                        <span className="min-w-0 flex-1 truncate font-medium">
                          {gw.name}
                        </span>
                        <span className="font-mono text-[10px] text-[var(--text-muted)]">
                          {gw.model_count}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {selectedGatewayIds.length === 1 && (
                  <>
                    <div className="my-1.5 h-px bg-[var(--border-subtle)]" />
                    <button
                      type="button"
                      onClick={() =>
                        setCompare(
                          compare === "only_selected" ? "any" : "only_selected",
                        )
                      }
                      className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      <span>Exclusive to this gateway</span>
                      {compare === "only_selected" && (
                        <Check className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                      )}
                    </button>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Tags multi-select + management popover */}
          <div className="relative">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setOpenPopover((p) => (p === "tags" ? null : "tags"));
              }}
              className={cn(
                "inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition-colors cursor-pointer",
                selectedTagIds.length > 0
                  ? "border-[var(--accent-primary)]/50 bg-[var(--accent-primary)]/12 text-[var(--text-primary)]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]",
              )}
            >
              <Tag
                className={cn(
                  "h-3.5 w-3.5",
                  selectedTagIds.length > 0
                    ? "text-[var(--accent-primary)]"
                    : "text-[var(--text-muted)]",
                )}
              />
              <span>Tags</span>
              {selectedTagIds.length > 0 && (
                <span className="rounded-full bg-[var(--accent-primary)] px-1.5 py-0.5 font-mono text-[10px] font-semibold leading-none text-white">
                  {selectedTagIds.length}
                </span>
              )}
              <ChevronDown className="h-3 w-3 text-[var(--text-muted)]" />
            </button>

            {openPopover === "tags" && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="absolute right-0 top-10 z-30 w-64 max-w-[calc(100vw-2rem)] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-1.5 shadow-2xl"
              >
                <div className="flex items-center justify-between px-2.5 py-1.5">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    Filter by tags
                  </span>
                  {selectedTagIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setTagFilter([])}
                      className="text-[11px] font-medium text-[var(--accent-primary)] hover:underline cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>

                {userTags.length === 0 ? (
                  <div className="px-2.5 py-4 text-center text-[11px] text-[var(--text-muted)]">
                    No custom tags yet.
                  </div>
                ) : (
                  <div className="max-h-56 space-y-0.5 overflow-y-auto">
                    {userTags.map((t) => {
                      const checked = selectedTagIds.includes(t.id);
                      const color = deterministicColor(t.name);
                      return (
                        <div
                          key={t.id}
                          className={cn(
                            "group flex items-center gap-1 rounded-lg px-2 py-1 text-xs transition-colors",
                            checked
                              ? "bg-[var(--accent-primary)]/12 text-[var(--text-primary)]"
                              : "text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]",
                          )}
                        >
                          <button
                            type="button"
                            onClick={() => toggleTagFilter(t.id)}
                            className="flex min-w-0 flex-1 items-center gap-2 py-0.5 text-left cursor-pointer"
                          >
                            <span
                              className={cn(
                                "flex h-4 w-4 shrink-0 items-center justify-center rounded border",
                                checked
                                  ? "border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white"
                                  : "border-[var(--border-strong)]",
                              )}
                            >
                              {checked && <Check className="h-2.5 w-2.5" />}
                            </span>
                            <span
                              className="h-2 w-2 shrink-0 rounded-full"
                              style={{ backgroundColor: color }}
                            />
                            <span className="min-w-0 flex-1 truncate font-medium">
                              {t.name}
                            </span>
                            <span className="font-mono text-[10px] text-[var(--text-muted)] group-hover:hidden">
                              {t.model_count}
                            </span>
                          </button>

                          <div className="hidden items-center gap-0.5 group-hover:flex">
                            <button
                              type="button"
                              title="Rename tag"
                              aria-label={`Rename ${t.name}`}
                              onClick={() => {
                                setOpenPopover(null);
                                openRenameTag(t.id, t.name);
                              }}
                              className="inline-flex h-6 w-6 items-center justify-center rounded text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] cursor-pointer"
                            >
                              <Pencil className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              title="Delete tag"
                              aria-label={`Delete ${t.name}`}
                              onClick={() => {
                                removeTagFromFilter(t.id);
                                void deleteTagAction(t.id);
                              }}
                              className="inline-flex h-6 w-6 items-center justify-center rounded text-[var(--text-muted)] hover:bg-[var(--status-error)]/14 hover:text-[var(--status-error)] cursor-pointer"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="mt-1.5 border-t border-[var(--border-subtle)] pt-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setOpenPopover(null);
                      openNewTag();
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[var(--accent-primary)] transition-colors hover:bg-[var(--accent-primary)]/10 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>New tag</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Shared across multiple gateways quick pill */}
          {gateways.length >= 2 && (
            <button
              type="button"
              onClick={() =>
                setCompare(compare === "multi" ? "any" : "multi")
              }
              title="Show only models available on 2 or more gateways"
              className={cn(
                "inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition-colors cursor-pointer",
                compare === "multi"
                  ? "border-[var(--accent-primary)]/50 bg-[var(--accent-primary)]/12 text-[var(--text-primary)]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]",
              )}
            >
              <GitCompare
                className={cn(
                  "h-3.5 w-3.5",
                  compare === "multi"
                    ? "text-[var(--accent-primary)]"
                    : "text-[var(--text-muted)]",
                )}
              />
              <span>Shared (2+)</span>
            </button>
          )}
        </div>

        {/* Row 3: Active filter chips (only shown when filters are applied) */}
        {hasActiveFilters && (
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5 text-[11px]">
            <span className="mr-1 text-[var(--text-muted)]">Active:</span>

            {view.kind !== "all" && (
              <FilterChip
                label={`View: ${view.kind === "tag" ? "Tag" : view.kind}`}
                onRemove={() => setView({ kind: "all" })}
              />
            )}

            {selectedGatewayIds.map((gwId) => {
              const gw = gateways.find((g) => g.id === gwId);
              if (!gw) return null;
              return (
                <FilterChip
                  key={gwId}
                  dotColor={deterministicColor(gw.name)}
                  label={gw.name}
                  onRemove={() => toggleGatewayFilter(gwId)}
                />
              );
            })}

            {selectedTagIds.map((tagId) => {
              const tag = tags.find((t) => t.id === tagId);
              if (!tag) return null;
              return (
                <FilterChip
                  key={tagId}
                  dotColor={deterministicColor(tag.name)}
                  label={`#${tag.name}`}
                  onRemove={() => toggleTagFilter(tagId)}
                />
              );
            })}

            {compare === "multi" && (
              <FilterChip
                label="Shared on 2+ gateways"
                onRemove={() => setCompare("any")}
              />
            )}

            {compare === "only_selected" && (
              <FilterChip
                label="Exclusive to selected gateway"
                onRemove={() => setCompare("any")}
              />
            )}

            {searchText.trim() && (
              <FilterChip
                label={`“${truncate(searchText.trim(), 24)}”`}
                onRemove={() => setSearchText("")}
              />
            )}

            <button
              type="button"
              onClick={resetFilters}
              className="ml-1 inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" />
              Reset all
            </button>
          </div>
        )}
      </div>

      {/* Bulk selection bar */}
      {selectedPks.length > 0 && (
        <div className="mx-6 mb-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--accent-primary)]/30 bg-[var(--accent-primary)]/10 px-4 py-2 text-xs">
          <div className="flex items-center gap-3">
            <span className="font-semibold text-[var(--text-primary)]">
              {selectedPks.length} selected
            </span>
            <button
              type="button"
              onClick={() =>
                setSelectedPks(
                  allVisibleSelected ? [] : rows.map((r) => r.pk),
                )
              }
              className="text-[11px] font-medium text-[var(--accent-primary)] hover:underline cursor-pointer"
            >
              {allVisibleSelected
                ? "Deselect all"
                : `Select all ${rows.length}`}
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void handleBulkFavorite()}
            >
              <Star className="h-3 w-3" />
              Star
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void handleBulkHide()}
            >
              <EyeOff className="h-3 w-3" />
              Hide
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => void handleExport()}
            >
              <Download className="h-3 w-3" />
              Export
            </Button>
            <button
              type="button"
              onClick={clearSelection}
              aria-label="Clear selection"
              className="ml-1 inline-flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Catalog table card */}
      <div className="mx-6 mb-5 flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        {/* Column headers */}
        <div className="grid shrink-0 grid-cols-[28px_28px_minmax(220px,1fr)_minmax(110px,190px)_minmax(120px,170px)_76px_68px] items-center gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]/45 px-4 py-2 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
        <button
          type="button"
          aria-label={allVisibleSelected ? "Deselect all" : "Select all"}
          onClick={() =>
            setSelectedPks(allVisibleSelected ? [] : rows.map((r) => r.pk))
          }
          className={cn(
            "flex h-4 w-4 items-center justify-center rounded border transition-colors cursor-pointer",
            allVisibleSelected
              ? "border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white"
              : "border-[var(--border-strong)] bg-transparent hover:border-[var(--text-secondary)]",
          )}
        >
          {allVisibleSelected && <Check className="h-2.5 w-2.5" />}
        </button>
        <span />
        <SortBtn
          label="Model"
          col="model"
          activeCol={sortCol}
          desc={sortDesc}
          onClick={toggleSort}
        />
        <span>Tags</span>
        <SortBtn
          label="Gateway"
          col="gateway"
          activeCol={sortCol}
          desc={sortDesc}
          onClick={toggleSort}
        />
        <SortBtn
          label="Seen"
          col="last_seen"
          activeCol={sortCol}
          desc={sortDesc}
          onClick={toggleSort}
          alignRight
        />
        <span className="text-right">Actions</span>
      </div>

      {/* Virtualized rows */}
      {rows.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
          <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--bg-elevated)] text-[var(--text-muted)]">
            <Search className="h-5 w-5" />
          </div>
          <p className="text-sm font-medium text-[var(--text-primary)]">
            No models match your filters
          </p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Try adjusting or clearing your active filters to see more models.
          </p>
          {hasActiveFilters && (
            <Button
              variant="secondary"
              size="sm"
              className="mt-4"
              onClick={resetFilters}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset all filters
            </Button>
          )}
        </div>
      ) : (
        <div ref={listParentRef} className="min-h-0 flex-1 overflow-y-auto">
          <div
            style={{
              height: `${virtualizer.getTotalSize()}px`,
              position: "relative",
              width: "100%",
            }}
          >
            {virtualizer.getVirtualItems().map((vRow) => {
              const r = rows[vRow.index];
              const isNew = r.removed_at === null && r.first_seen >= newCutoff;
              const isRemoved = r.removed_at !== null;
              const isSelected = selectedPks.includes(r.pk);
              const isInspecting = detailPk === r.pk;
              const visibleTagObjs = userTags
                .filter((t) => r.tag_ids.includes(t.id))
                .slice(0, 2);

              return (
                <div
                  key={r.pk}
                  style={{
                    position: "absolute",
                    top: 0,
                    left: 0,
                    width: "100%",
                    height: `${vRow.size}px`,
                    transform: `translateY(${vRow.start}px)`,
                  }}
                  className={cn(
                    "group grid grid-cols-[28px_28px_minmax(220px,1fr)_minmax(110px,190px)_minmax(120px,170px)_76px_68px] items-center gap-2 border-b border-[var(--border-subtle)]/70 px-4 text-xs transition-colors",
                    isInspecting
                      ? "bg-[var(--accent-primary)]/10"
                      : isSelected
                        ? "bg-[var(--bg-elevated)]/80"
                        : "hover:bg-[var(--bg-elevated)]/40",
                  )}
                >
                  {/* Checkbox */}
                  <button
                    type="button"
                    aria-label={`Select ${r.model_id}`}
                    onClick={() => toggleSelectPk(r.pk)}
                    className={cn(
                      "flex h-4 w-4 items-center justify-center rounded border transition-colors cursor-pointer",
                      isSelected
                        ? "border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white"
                        : "border-[var(--border-strong)] bg-transparent opacity-35 group-hover:opacity-100",
                    )}
                  >
                    {isSelected && <Check className="h-2.5 w-2.5" />}
                  </button>

                  {/* Favorite star */}
                  <button
                    type="button"
                    aria-label={r.favorite ? "Unfavorite" : "Favorite"}
                    onClick={() => void setModelFavoriteAction(r.pk, !r.favorite)}
                    className="inline-flex h-6 w-6 items-center justify-center rounded-md text-[var(--text-muted)] transition-colors hover:text-[var(--star-gold)] cursor-pointer"
                  >
                    <Star
                      className={cn(
                        "h-3.5 w-3.5",
                        r.favorite &&
                          "fill-[var(--star-gold)] text-[var(--star-gold)]",
                      )}
                    />
                  </button>

                  {/* Model ID + owner + status */}
                  <button
                    type="button"
                    onClick={() => setDetailPk(r.pk)}
                    className="flex min-w-0 items-center gap-2 text-left cursor-pointer"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span
                          className={cn(
                            "truncate font-mono text-[12.5px] font-medium",
                            isRemoved
                              ? "text-[var(--text-muted)] line-through"
                              : "text-[var(--text-primary)]",
                          )}
                        >
                          {r.model_id}
                        </span>
                        {r.alias && (
                          <span className="shrink-0 rounded-md bg-[var(--accent-primary)]/14 px-1.5 py-0.5 text-[10px] font-medium text-[var(--accent-primary)]">
                            {r.alias}
                          </span>
                        )}
                        {isRemoved && (
                          <span className="shrink-0 rounded-md bg-[var(--status-error)]/15 px-1.5 py-0.5 text-[9.5px] font-semibold text-[var(--status-error)]">
                            REMOVED
                          </span>
                        )}
                        {isNew && (
                          <span className="shrink-0 rounded-md bg-[var(--status-ok)]/15 px-1.5 py-0.5 text-[9.5px] font-semibold text-[var(--status-ok)]">
                            NEW
                          </span>
                        )}
                      </div>
                      {(() => {
                        const metaParts: string[] = [];
                        if (r.owner) metaParts.push(r.owner);
                        const ctx = formatContextLength(r.context_length);
                        if (ctx) metaParts.push(ctx);
                        const price = formatPricingPair(
                          r.pricing_prompt,
                          r.pricing_completion,
                        );
                        if (price) metaParts.push(price);
                        if (r.param_size) {
                          metaParts.push(
                            r.quantization
                              ? `${r.param_size} · ${r.quantization}`
                              : r.param_size,
                          );
                        }
                        if (r.note) metaParts.push("has note");
                        if (metaParts.length === 0) return null;
                        return (
                          <div className="truncate text-[10.5px] text-[var(--text-muted)]">
                            {metaParts.join(" · ")}
                          </div>
                        );
                      })()}
                    </div>
                  </button>

                  {/* Tags (clickable to filter visually) */}
                  <div className="flex min-w-0 items-center gap-1 overflow-hidden">
                    {visibleTagObjs.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => toggleTagFilter(t.id)}
                        title={`Filter by #${t.name}`}
                        style={{
                          ["--pill-color" as string]: deterministicColor(t.name),
                        }}
                        className="tag-pill truncate rounded-md px-1.5 py-0.5 text-[10px] font-medium transition-opacity hover:opacity-80 cursor-pointer"
                      >
                        {t.name}
                      </button>
                    ))}
                  </div>

                  {/* Gateway (clickable to filter visually) */}
                  <button
                    type="button"
                    onClick={() => toggleGatewayFilter(r.gateway_id)}
                    title={`Filter by ${r.gateway_name}`}
                    className="flex min-w-0 items-center gap-1.5 rounded-lg px-1.5 py-1 text-left transition-colors hover:bg-[var(--bg-elevated)] cursor-pointer"
                  >
                    <span
                      className="flex h-4 w-4 shrink-0 items-center justify-center rounded text-[9px] font-bold text-white"
                      style={{
                        backgroundColor: deterministicColor(r.gateway_name),
                      }}
                    >
                      {initialsFor(r.gateway_name)}
                    </span>
                    <span className="truncate text-[11.5px] text-[var(--text-secondary)]">
                      {r.gateway_name}
                    </span>
                    {r.gw_count >= 2 && (
                      <span className="shrink-0 rounded bg-[var(--bg-elevated)] px-1 py-0.5 font-mono text-[9.5px] text-[var(--text-muted)]">
                        +{r.gw_count - 1}
                      </span>
                    )}
                  </button>

                  {/* Last seen */}
                  <span className="text-right font-mono text-[11px] text-[var(--text-muted)]">
                    {timeAgo(r.last_seen)}
                  </span>

                  {/* Actions */}
                  <div className="relative flex items-center justify-end gap-0.5">
                    <button
                      type="button"
                      onClick={() => copyModelId(r.model_id)}
                      title="Copy model ID"
                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>

                    <button
                      type="button"
                      aria-label="More actions"
                      onClick={(e) => {
                        e.stopPropagation();
                        setOpenPopover(null);
                        setMenuPk((cur) => (cur === r.pk ? null : r.pk));
                      }}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      <MoreHorizontal className="h-3.5 w-3.5" />
                    </button>

                    {menuPk === r.pk && (
                      <RowOverflowMenu
                        row={r}
                        userTags={userTags}
                        onClose={() => setMenuPk(null)}
                        onCopy={() => copyModelId(r.model_id)}
                        onToggleFav={() =>
                          void setModelFavoriteAction(r.pk, !r.favorite)
                        }
                        onToggleHide={() =>
                          void setModelHiddenAction(r.pk, !r.hidden)
                        }
                        onToggleTag={(tagId, on) =>
                          void setModelTagAction(r.pk, tagId, on)
                        }
                      />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
      </div>
    </div>
  );
}

function FilterChip({
  label,
  dotColor,
  onRemove,
}: {
  label: string;
  dotColor?: string;
  onRemove: () => void;
}) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--accent-primary)]/35 bg-[var(--accent-primary)]/10 pl-2.5 pr-1.5 py-0.5 text-[11px] font-medium text-[var(--text-primary)]">
      {dotColor && (
        <span
          className="h-1.5 w-1.5 rounded-full"
          style={{ backgroundColor: dotColor }}
        />
      )}
      <span>{label}</span>
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Remove ${label} filter`}
        className="inline-flex h-4 w-4 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-[var(--accent-primary)]/20 hover:text-[var(--text-primary)] cursor-pointer"
      >
        <X className="h-2.5 w-2.5" />
      </button>
    </span>
  );
}

function SortBtn({
  label,
  col,
  activeCol,
  desc,
  onClick,
  alignRight,
}: {
  label: string;
  col: SortCol;
  activeCol: SortCol;
  desc: boolean;
  onClick: (col: SortCol) => void;
  alignRight?: boolean;
}) {
  const active = activeCol === col;
  return (
    <button
      type="button"
      onClick={() => onClick(col)}
      className={cn(
        "inline-flex items-center gap-1 uppercase transition-colors hover:text-[var(--text-primary)] cursor-pointer",
        alignRight && "justify-end",
        active && "text-[var(--text-primary)]",
      )}
    >
      <span>{label}</span>
      {active &&
        (desc ? (
          <ArrowDown className="h-3 w-3 text-[var(--accent-primary)]" />
        ) : (
          <ArrowUp className="h-3 w-3 text-[var(--accent-primary)]" />
        ))}
    </button>
  );
}

function RowOverflowMenu({
  row,
  userTags,
  onClose,
  onCopy,
  onToggleFav,
  onToggleHide,
  onToggleTag,
}: {
  row: ModelDto;
  userTags: { id: number; name: string }[];
  onClose: () => void;
  onCopy: () => void;
  onToggleFav: () => void;
  onToggleHide: () => void;
  onToggleTag: (tagId: number, on: boolean) => void;
}) {
  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="absolute right-0 top-8 z-40 w-48 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-1.5 shadow-2xl"
    >
      <button
        type="button"
        onClick={() => {
          onCopy();
          onClose();
        }}
        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
      >
        <Copy className="h-3.5 w-3.5 text-[var(--text-muted)]" />
        Copy model ID
      </button>
      <button
        type="button"
        onClick={() => {
          onToggleFav();
          onClose();
        }}
        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
      >
        <Star className="h-3.5 w-3.5 text-[var(--text-muted)]" />
        {row.favorite ? "Remove favorite" : "Add favorite"}
      </button>
      <button
        type="button"
        onClick={() => {
          onToggleHide();
          onClose();
        }}
        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
      >
        {row.hidden ? (
          <Eye className="h-3.5 w-3.5 text-[var(--text-muted)]" />
        ) : (
          <EyeOff className="h-3.5 w-3.5 text-[var(--text-muted)]" />
        )}
        {row.hidden ? "Unhide model" : "Hide (ignore)"}
      </button>

      {userTags.length > 0 && (
        <>
          <div className="my-1.5 h-px bg-[var(--border-subtle)]" />
          <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Tags
          </div>
          <div className="max-h-36 space-y-0.5 overflow-y-auto">
            {userTags.map((t) => {
              const checked = row.tag_ids.includes(t.id);
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onToggleTag(t.id, !checked)}
                  className="flex w-full items-center justify-between rounded-lg px-2.5 py-1 text-left text-xs text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
                >
                  <span className="truncate">{t.name}</span>
                  {checked && (
                    <Check className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                  )}
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
