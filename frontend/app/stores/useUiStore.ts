import { create } from "zustand";
import type {
  CatalogView,
  CompareMode,
  ExportFormat,
  GatewayDto,
  SortCol,
} from "@/types/catalog";

export type ActivePage = "dashboard" | "catalog" | "feed" | "matrix" | "gateways";

interface UiState {
  page: ActivePage;
  view: CatalogView;
  selectedGatewayIds: string[];
  selectedTagIds: number[];
  searchText: string;
  compare: CompareMode;
  sortCol: SortCol;
  sortDesc: boolean;
  selectedPks: number[];
  exportFormat: ExportFormat;

  sidebarCollapsed: boolean;
  detailPk: number | null;
  settingsOpen: boolean;
  commandPaletteOpen: boolean;
  gatewayModal: { open: boolean; editing: GatewayDto | null };
  tagModal: { open: boolean; editing: { id: number; name: string } | null };
  confirmDeleteGatewayId: string | null;

  setPage: (page: ActivePage) => void;
  setView: (view: CatalogView) => void;
  toggleGatewayFilter: (id: string) => void;
  setGatewayFilter: (ids: string[]) => void;
  focusGatewayInCatalog: (id: string | null) => void;
  removeGatewayFromFilter: (id: string) => void;
  toggleTagFilter: (tagId: number) => void;
  setTagFilter: (tagIds: number[]) => void;
  removeTagFromFilter: (tagId: number) => void;
  setSearchText: (text: string) => void;
  setCompare: (compare: CompareMode) => void;
  resetFilters: () => void;
  toggleSort: (col: SortCol) => void;
  setSort: (col: SortCol, desc: boolean) => void;
  toggleSelectPk: (pk: number) => void;
  setSelectedPks: (pks: number[]) => void;
  clearSelection: () => void;
  setExportFormat: (fmt: ExportFormat) => void;

  toggleSidebar: () => void;
  setDetailPk: (pk: number | null) => void;
  setSettingsOpen: (open: boolean) => void;
  setCommandPaletteOpen: (open: boolean) => void;
  openAddGateway: () => void;
  openEditGateway: (gw: GatewayDto) => void;
  closeGatewayModal: () => void;
  openNewTag: () => void;
  openRenameTag: (id: number, name: string) => void;
  closeTagModal: () => void;
  setConfirmDeleteGatewayId: (id: string | null) => void;
}

export const useUiStore = create<UiState>((set) => ({
  page: "dashboard",
  view: { kind: "all" },
  selectedGatewayIds: [],
  selectedTagIds: [],
  searchText: "",
  compare: "any",
  sortCol: "model",
  sortDesc: false,
  selectedPks: [],
  exportFormat: "json",

  sidebarCollapsed: false,
  detailPk: null,
  settingsOpen: false,
  commandPaletteOpen: false,
  gatewayModal: { open: false, editing: null },
  tagModal: { open: false, editing: null },
  confirmDeleteGatewayId: null,

  setPage: (page) => set({ page }),
  setView: (view) =>
    set({
      view,
      page: "catalog",
      selectedPks: [],
    }),
  toggleGatewayFilter: (id) =>
    set((s) => {
      const next = s.selectedGatewayIds.includes(id)
        ? s.selectedGatewayIds.filter((x) => x !== id)
        : [...s.selectedGatewayIds, id];
      return {
        selectedGatewayIds: next,
        selectedPks: [],
        compare:
          next.length !== 1 && s.compare === "only_selected"
            ? "any"
            : s.compare,
      };
    }),
  setGatewayFilter: (ids) =>
    set((s) => ({
      selectedGatewayIds: ids,
      selectedPks: [],
      compare:
        ids.length !== 1 && s.compare === "only_selected" ? "any" : s.compare,
    })),
  focusGatewayInCatalog: (id) =>
    set((s) => ({
      page: "catalog",
      selectedGatewayIds: id ? [id] : [],
      selectedPks: [],
      compare: !id && s.compare === "only_selected" ? "any" : s.compare,
    })),
  removeGatewayFromFilter: (id) =>
    set((s) => {
      const next = s.selectedGatewayIds.filter((x) => x !== id);
      return {
        selectedGatewayIds: next,
        compare:
          next.length !== 1 && s.compare === "only_selected"
            ? "any"
            : s.compare,
      };
    }),
  toggleTagFilter: (tagId) =>
    set((s) => ({
      selectedTagIds: s.selectedTagIds.includes(tagId)
        ? s.selectedTagIds.filter((x) => x !== tagId)
        : [...s.selectedTagIds, tagId],
      page: "catalog",
      selectedPks: [],
    })),
  setTagFilter: (tagIds) =>
    set({
      selectedTagIds: tagIds,
      page: "catalog",
      selectedPks: [],
    }),
  removeTagFromFilter: (tagId) =>
    set((s) => ({
      selectedTagIds: s.selectedTagIds.filter((x) => x !== tagId),
    })),
  setSearchText: (searchText) => set({ searchText, selectedPks: [] }),
  setCompare: (compare) => set({ compare, selectedPks: [] }),
  resetFilters: () =>
    set({
      view: { kind: "all" },
      selectedGatewayIds: [],
      selectedTagIds: [],
      searchText: "",
      compare: "any",
      selectedPks: [],
    }),
  toggleSort: (col) =>
    set((s) =>
      s.sortCol === col
        ? { sortDesc: !s.sortDesc }
        : { sortCol: col, sortDesc: false },
    ),
  setSort: (sortCol, sortDesc) => set({ sortCol, sortDesc }),
  toggleSelectPk: (pk) =>
    set((s) => ({
      selectedPks: s.selectedPks.includes(pk)
        ? s.selectedPks.filter((id) => id !== pk)
        : [...s.selectedPks, pk],
    })),
  setSelectedPks: (selectedPks) => set({ selectedPks }),
  clearSelection: () => set({ selectedPks: [] }),
  setExportFormat: (exportFormat) => set({ exportFormat }),

  toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
  setDetailPk: (detailPk) => set({ detailPk }),
  setSettingsOpen: (settingsOpen) => set({ settingsOpen }),
  setCommandPaletteOpen: (commandPaletteOpen) => set({ commandPaletteOpen }),
  openAddGateway: () => set({ gatewayModal: { open: true, editing: null } }),
  openEditGateway: (gw) => set({ gatewayModal: { open: true, editing: gw } }),
  closeGatewayModal: () => set({ gatewayModal: { open: false, editing: null } }),
  openNewTag: () => set({ tagModal: { open: true, editing: null } }),
  openRenameTag: (id, name) =>
    set({ tagModal: { open: true, editing: { id, name } } }),
  closeTagModal: () => set({ tagModal: { open: false, editing: null } }),
  setConfirmDeleteGatewayId: (confirmDeleteGatewayId) =>
    set({ confirmDeleteGatewayId }),
}));
