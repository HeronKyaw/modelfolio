import { create } from "zustand";
import { listen } from "@tauri-apps/api/event";
import {
  ackAllChangelog,
  ackChangelogEntries,
  createTag,
  createWatchRule,
  deleteGateway,
  deleteTag,
  deleteWatchRule,
  getBootstrapState,
  getChangelog,
  isTauriRuntime,
  pingModel,
  refreshGateways,
  renameTag,
  saveGateway,
  setGatewayTag,
  setModelFavorite,
  setModelHidden,
  setModelTag,
  setModelAnnotation,
  toggleGatewayEnabled,
  toggleWatchRule,
  updateSettings,
} from "@/ipc/client";
import { applyThemeAndAccent } from "@/lib/theme";
import type {
  BootstrapState,
  ChangeEntryDto,
  FetchFinishedEvent,
  GatewayDto,
  LocalPathsDto,
  ModelDto,
  PingResultDto,
  SaveGatewayInput,
  Settings,
  TagDto,
  WatchRuleDto,
} from "@/types/catalog";
import { toast } from "@/components/ui/toast";

const DEFAULT_SETTINGS: Settings = {
  background_interval_min: 60,
  background_toasts: true,
  toast_include_removed: false,
  new_window_days: 7,
  confirm_delete_gateway: true,
  minimize_to_tray: false,
  theme: "system",
  accent: "#6366f1",
};

interface CatalogState {
  loading: boolean;
  error: string | null;
  gateways: GatewayDto[];
  models: ModelDto[];
  tags: TagDto[];
  watchRules: WatchRuleDto[];
  changelog: ChangeEntryDto[];
  hasMoreChangelog: boolean;
  unackedCount: number;
  fetchingIds: string[];
  settings: Settings;
  lastBgFetch: number | null;
  nextBgFetch: number;
  platformOs: string;
  appVersion: string;
  paths: LocalPathsDto | null;
  manualNotice: string | null;

  hydrate: () => Promise<void>;
  loadChangelog: () => Promise<void>;
  loadMoreChangelog: () => Promise<void>;
  ackAllChanges: () => Promise<void>;
  ackChangeEntries: (ids: number[]) => Promise<void>;
  saveGatewayAction: (input: SaveGatewayInput) => Promise<void>;
  deleteGatewayAction: (gatewayId: string) => Promise<void>;
  toggleGatewayEnabledAction: (gatewayId: string, enabled: boolean) => Promise<void>;
  setGatewayTagAction: (gatewayId: string, tagId: number, on: boolean) => Promise<void>;
  refreshGatewaysAction: (gatewayId: string | null) => Promise<void>;
  setModelFavoriteAction: (modelPk: number, on: boolean) => Promise<void>;
  setModelHiddenAction: (modelPk: number, on: boolean) => Promise<void>;
  setModelTagAction: (modelPk: number, tagId: number, on: boolean) => Promise<void>;
  setModelAnnotationAction: (
    modelPk: number,
    alias: string | null,
    note: string | null,
  ) => Promise<void>;
  pingModelAction: (modelPk: number) => Promise<PingResultDto | null>;
  createTagAction: (name: string) => Promise<number>;
  renameTagAction: (tagId: number, newName: string) => Promise<void>;
  deleteTagAction: (tagId: number) => Promise<void>;
  createWatchRuleAction: (
    pattern: string,
    gatewayId: string | null,
    notify?: boolean,
  ) => Promise<number>;
  deleteWatchRuleAction: (id: number) => Promise<void>;
  toggleWatchRuleAction: (id: number, notify: boolean) => Promise<void>;
  updateSettingsAction: (patch: Partial<Settings>) => Promise<void>;
  dismissNotice: () => void;
}

function applyBootstrap(set: (partial: Partial<CatalogState>) => void, data: BootstrapState) {
  applyThemeAndAccent(data.settings.theme, data.settings.accent);
  set({
    gateways: data.gateways,
    models: data.models,
    tags: data.tags,
    watchRules: data.watch_rules ?? [],
    settings: data.settings,
    unackedCount: data.unacked_count,
    fetchingIds: data.fetching_ids,
    lastBgFetch: data.last_bg_fetch,
    nextBgFetch: data.next_bg_fetch,
    platformOs: data.platform_os,
    appVersion: data.app_version,
    paths: data.paths,
    loading: false,
    error: null,
  });
}

export const useCatalogStore = create<CatalogState>((set, get) => ({
  loading: true,
  error: null,
  gateways: [],
  models: [],
  tags: [],
  watchRules: [],
  changelog: [],
  hasMoreChangelog: false,
  unackedCount: 0,
  fetchingIds: [],
  settings: DEFAULT_SETTINGS,
  lastBgFetch: null,
  nextBgFetch: 0,
  platformOs: "windows",
  appVersion: "0.1.0",
  paths: null,
  manualNotice: null,

  hydrate: async () => {
    if (!isTauriRuntime()) {
      applyThemeAndAccent(DEFAULT_SETTINGS.theme, DEFAULT_SETTINGS.accent);
      set({ loading: false });
      return;
    }
    try {
      const data = await getBootstrapState();
      applyBootstrap(set, data);
      void get().loadChangelog();
    } catch (err) {
      set({
        loading: false,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  },

  loadChangelog: async () => {
    if (!isTauriRuntime()) return;
    try {
      const pageSize = 200;
      const entries = await getChangelog(pageSize, null);
      set({ changelog: entries, hasMoreChangelog: entries.length >= pageSize });
    } catch (err) {
      toast.error("Failed to load feed", String(err));
    }
  },

  loadMoreChangelog: async () => {
    if (!isTauriRuntime()) return;
    const current = get().changelog;
    const lastId = current.length > 0 ? current[current.length - 1].id : null;
    if (lastId === null) return;
    try {
      const pageSize = 200;
      const older = await getChangelog(pageSize, lastId);
      const seen = new Set(current.map((e) => e.id));
      const merged = [...current, ...older.filter((e) => !seen.has(e.id))];
      set({ changelog: merged, hasMoreChangelog: older.length >= pageSize });
    } catch (err) {
      toast.error("Failed to load older updates", String(err));
    }
  },

  ackAllChanges: async () => {
    if (!isTauriRuntime()) return;
    await ackAllChangelog();
    await Promise.all([get().hydrate(), get().loadChangelog()]);
    toast.success("All updates marked as read");
  },

  ackChangeEntries: async (ids) => {
    if (!isTauriRuntime() || ids.length === 0) return;
    await ackChangelogEntries(ids);
    const idSet = new Set(ids);
    set((s) => {
      let decremented = 0;
      const nextChangelog = s.changelog.map((e) => {
        if (idSet.has(e.id) && !e.ack) {
          decremented += 1;
          return { ...e, ack: true };
        }
        return e;
      });
      return {
        changelog: nextChangelog,
        unackedCount: Math.max(0, s.unackedCount - decremented),
      };
    });
  },

  saveGatewayAction: async (input) => {
    const res = await saveGateway(input);
    await get().hydrate();
    toast.success(
      res.created ? `Added ${input.name}` : `Updated ${input.name}`,
      res.created ? "Fetching available models…" : undefined,
    );
  },

  deleteGatewayAction: async (gatewayId) => {
    const gw = get().gateways.find((g) => g.id === gatewayId);
    await deleteGateway(gatewayId);
    await get().hydrate();
    toast.info(`Deleted ${gw?.name ?? "gateway"}`);
  },

  toggleGatewayEnabledAction: async (gatewayId, enabled) => {
    await toggleGatewayEnabled(gatewayId, enabled);
    await get().hydrate();
  },

  setGatewayTagAction: async (gatewayId, tagId, on) => {
    await setGatewayTag(gatewayId, tagId, on);
    await get().hydrate();
  },

  refreshGatewaysAction: async (gatewayId) => {
    try {
      await refreshGateways(gatewayId);
    } catch (err) {
      toast.error("Refresh skipped", String(err));
    }
  },

  setModelFavoriteAction: async (modelPk, on) => {
    await setModelFavorite(modelPk, on);
    await get().hydrate();
  },

  setModelHiddenAction: async (modelPk, on) => {
    await setModelHidden(modelPk, on);
    await get().hydrate();
  },

  setModelTagAction: async (modelPk, tagId, on) => {
    await setModelTag(modelPk, tagId, on);
    await get().hydrate();
  },

  setModelAnnotationAction: async (modelPk, alias, note) => {
    await setModelAnnotation(modelPk, alias, note);
    await get().hydrate();
    toast.success("Model notes saved");
  },

  pingModelAction: async (modelPk) => {
    if (!isTauriRuntime()) return null;
    try {
      const res = await pingModel(modelPk);
      await get().hydrate();
      if (res.ok) {
        toast.success(
          "Model responded",
          res.latency_ms !== null ? `${res.latency_ms} ms` : undefined,
        );
      } else {
        toast.error("Model ping failed", res.error ?? undefined);
      }
      return res;
    } catch (err) {
      toast.error("Ping error", String(err));
      return null;
    }
  },

  createTagAction: async (name) => {
    const id = await createTag(name);
    await get().hydrate();
    toast.success(`Tag #${name.trim().toLowerCase()} created`);
    return id;
  },

  renameTagAction: async (tagId, newName) => {
    await renameTag(tagId, newName);
    await get().hydrate();
    toast.success("Tag renamed");
  },

  deleteTagAction: async (tagId) => {
    await deleteTag(tagId);
    await get().hydrate();
    toast.info("Tag deleted (assignments removed)");
  },

  createWatchRuleAction: async (pattern, gatewayId, notify = true) => {
    const id = await createWatchRule(pattern, gatewayId, notify);
    await get().hydrate();
    toast.success(`Watching "${pattern.trim()}"`);
    return id;
  },

  deleteWatchRuleAction: async (id) => {
    await deleteWatchRule(id);
    await get().hydrate();
    toast.info("Watch rule removed");
  },

  toggleWatchRuleAction: async (id, notify) => {
    await toggleWatchRule(id, notify);
    await get().hydrate();
  },

  updateSettingsAction: async (patch) => {
    const next = { ...get().settings, ...patch };
    applyThemeAndAccent(next.theme, next.accent);
    set({ settings: next });
    if (isTauriRuntime()) {
      const saved = await updateSettings(next);
      set({ settings: saved });
    }
  },

  dismissNotice: () => set({ manualNotice: null }),
}));

export function subscribeBackendEvents(): () => void {
  if (!isTauriRuntime()) return () => {};
  let unlistenStart: (() => void) | undefined;
  let unlistenFinish: (() => void) | undefined;

  void listen<string>("modelfolio://fetch-started", (event) => {
    const gwId = event.payload;
    useCatalogStore.setState((s) => ({
      fetchingIds: s.fetchingIds.includes(gwId)
        ? s.fetchingIds
        : [...s.fetchingIds, gwId],
    }));
  }).then((fn) => {
    unlistenStart = fn;
  });

  void listen<FetchFinishedEvent>("modelfolio://fetch-finished", (event) => {
    const payload = event.payload;
    const store = useCatalogStore.getState();
    void store.hydrate();
    void store.loadChangelog();

    if (!payload.ok) {
      toast.error(`${payload.gateway_name} refresh failed`, payload.error ?? undefined);
      return;
    }

    const s = payload.summary;
    if (!s) return;

    if (payload.trigger === "manual") {
      if (s.imported) {
        toast.success(`Imported ${s.total} models`, payload.gateway_name);
      } else if (
        s.added.length === 0 &&
        s.removed.length === 0 &&
        s.returned.length === 0
      ) {
        toast.info("Catalog is up to date", `${payload.gateway_name} (${s.total} models)`);
      } else if (s.added.length > 0) {
        useCatalogStore.setState({
          manualNotice: `${s.added.length} new model${s.added.length === 1 ? "" : "s"} found on ${payload.gateway_name}`,
        });
      }
    } else if (!s.imported) {
      const addedN = s.added.length;
      const removedN = s.removed.length;
      const includeRemoved = store.settings.toast_include_removed;
      if (addedN > 0 || (removedN > 0 && includeRemoved)) {
        const parts: string[] = [];
        if (addedN > 0) parts.push(`${addedN} new`);
        if (removedN > 0 && includeRemoved) parts.push(`${removedN} removed`);
        toast.info("Model changes found", `${payload.gateway_name}: ${parts.join(", ")}`);
      }
    }
  }).then((fn) => {
    unlistenFinish = fn;
  });

  return () => {
    unlistenStart?.();
    unlistenFinish?.();
  };
}
