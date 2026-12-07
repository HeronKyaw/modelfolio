import type {
  CatalogView,
  CompareMode,
  ModelDto,
  SortCol,
} from "@/types/catalog";
import { nowTs } from "@/lib/format";

export interface ParsedQuery {
  words: string[];
  tags: string[];
  gateways: string[];
  isNew: boolean;
  isFavorite: boolean;
  isRemoved: boolean;
  isHidden: boolean;
}

export function parseSearchQuery(input: string): ParsedQuery {
  const out: ParsedQuery = {
    words: [],
    tags: [],
    gateways: [],
    isNew: false,
    isFavorite: false,
    isRemoved: false,
    isHidden: false,
  };

  for (const tok of input.trim().split(/\s+/)) {
    if (!tok) continue;
    const t = tok.toLowerCase();
    if (t.startsWith("tag:")) {
      const rest = t.slice(4);
      if (rest) out.tags.push(rest);
    } else if (t.startsWith("gateway:")) {
      const rest = t.slice(8);
      if (rest) out.gateways.push(rest);
    } else if (t.startsWith("is:")) {
      const rest = t.slice(3);
      if (rest === "new") out.isNew = true;
      else if (rest === "favorite" || rest === "starred") out.isFavorite = true;
      else if (rest === "removed") out.isRemoved = true;
      else if (rest === "hidden" || rest === "ignore") out.isHidden = true;
      else out.words.push(t);
    } else {
      out.words.push(t);
    }
  }
  return out;
}

export function isQueryEmpty(q: ParsedQuery): boolean {
  return (
    q.words.length === 0 &&
    q.tags.length === 0 &&
    q.gateways.length === 0 &&
    !q.isNew &&
    !q.isFavorite &&
    !q.isRemoved &&
    !q.isHidden
  );
}

export function filterAndSortModels(
  models: ModelDto[],
  opts: {
    view: CatalogView;
    selectedGatewayId?: string | null;
    selectedGatewayIds?: string[];
    selectedTagIds?: number[];
    searchText: string;
    compare: CompareMode;
    sortCol: SortCol;
    sortDesc: boolean;
    newWindowDays: number;
  },
): ModelDto[] {
  const q = parseSearchQuery(opts.searchText);
  const queryActive = !isQueryEmpty(q);
  const cutoff = nowTs() - Math.max(1, opts.newWindowDays) * 86400;

  const gatewayIds =
    opts.selectedGatewayIds && opts.selectedGatewayIds.length > 0
      ? opts.selectedGatewayIds
      : opts.selectedGatewayId
        ? [opts.selectedGatewayId]
        : [];
  const tagIds = opts.selectedTagIds ?? [];
  const singleGatewayId = gatewayIds.length === 1 ? gatewayIds[0] : null;

  const filtered = models.filter((m) => {
    const removed = m.removed_at !== null;

    if (gatewayIds.length > 0 && !gatewayIds.includes(m.gateway_id)) {
      return false;
    }

    if (tagIds.length > 0 && !tagIds.every((id) => m.tag_ids.includes(id))) {
      return false;
    }

    switch (opts.view.kind) {
      case "all":
        if (m.hidden && !q.isHidden) return false;
        break;
      case "favorites":
        if (m.hidden || !m.favorite) return false;
        break;
      case "new":
        if (m.hidden || removed || m.first_seen < cutoff) return false;
        break;
      case "removed":
        if (m.hidden || !removed) return false;
        break;
      case "hidden":
        if (!m.hidden) return false;
        break;
      case "tag":
        if (m.hidden || !m.tag_ids.includes(opts.view.tagId)) return false;
        break;
    }

    if (m.hidden && opts.view.kind !== "hidden" && !q.isHidden) {
      return false;
    }
    if (removed && opts.view.kind !== "removed" && !q.isRemoved) {
      return false;
    }

    if (opts.compare === "multi" && m.gw_count < 2) {
      return false;
    }
    if (opts.compare === "only_selected") {
      if (
        !singleGatewayId ||
        m.gw_count !== 1 ||
        m.gateway_id !== singleGatewayId
      ) {
        return false;
      }
    }

    if (queryActive) {
      const hay =
        `${m.model_id} ${m.alias ?? ""} ${m.note ?? ""} ${m.owner ?? ""} ${m.gateway_name}`.toLowerCase();
      if (!q.words.every((w) => hay.includes(w))) return false;
      if (
        !q.tags.every((t) => m.tags.some((rt) => rt.toLowerCase() === t))
      ) {
        return false;
      }
      if (
        !q.gateways.every((g) => m.gateway_name.toLowerCase().includes(g))
      ) {
        return false;
      }
      if (q.isNew && !(m.first_seen >= cutoff && !removed)) return false;
      if (q.isFavorite && !m.favorite) return false;
      if (q.isRemoved && !removed) return false;
      if (q.isHidden && !m.hidden) return false;
    }

    return true;
  });

  const dir = opts.sortDesc ? -1 : 1;
  return filtered.sort((a, b) => {
    switch (opts.sortCol) {
      case "model":
        return (
          a.model_id.localeCompare(b.model_id, undefined, {
            sensitivity: "base",
          }) * dir
        );
      case "gateway":
        return (
          a.gateway_name.localeCompare(b.gateway_name, undefined, {
            sensitivity: "base",
          }) * dir
        );
      case "owner":
        return (
          (a.owner ?? "").localeCompare(b.owner ?? "", undefined, {
            sensitivity: "base",
          }) * dir ||
          a.model_id.localeCompare(b.model_id, undefined, {
            sensitivity: "base",
          })
        );
      case "first_seen":
        return (a.first_seen - b.first_seen) * dir;
      case "last_seen":
        return (a.last_seen - b.last_seen) * dir;
      case "context_length": {
        const av = a.context_length ?? -1;
        const bv = b.context_length ?? -1;
        if (av === bv) return a.model_id.localeCompare(b.model_id);
        return (av - bv) * dir;
      }
      case "pricing_prompt": {
        const av = a.pricing_prompt ?? Number.POSITIVE_INFINITY;
        const bv = b.pricing_prompt ?? Number.POSITIVE_INFINITY;
        if (av === bv) return a.model_id.localeCompare(b.model_id);
        return (av - bv) * dir;
      }
    }
  });
}
