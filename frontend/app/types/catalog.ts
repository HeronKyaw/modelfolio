export type ThemePref = "system" | "dark" | "light";
export type GatewayKind = "openai_compat" | "ollama";
export type TriggerKind = "manual" | "background";

export interface Settings {
  background_interval_min: number;
  background_toasts: boolean;
  toast_include_removed: boolean;
  new_window_days: number;
  confirm_delete_gateway: boolean;
  minimize_to_tray: boolean;
  theme: ThemePref;
  accent: string;
}

export interface GatewayStatus {
  last_success_at: number | null;
  last_error_at: number | null;
  last_error: string | null;
}

export interface GatewayDto {
  id: string;
  name: string;
  base_url: string;
  kind: GatewayKind;
  enabled: boolean;
  notes: string;
  has_key: boolean;
  tag_ids: number[];
  model_count: number;
  status: GatewayStatus;
}

export interface ModelDto {
  pk: number;
  gateway_id: string;
  gateway_name: string;
  model_id: string;
  owner: string | null;
  api_created: number | null;
  first_seen: number;
  last_seen: number;
  removed_at: number | null;
  context_length: number | null;
  pricing_prompt: number | null;
  pricing_completion: number | null;
  param_size: string | null;
  quantization: string | null;
  disk_size: number | null;
  alias: string | null;
  note: string | null;
  last_ping_at: number | null;
  last_ping_ms: number | null;
  last_ping_ok: boolean | null;
  last_ping_error: string | null;
  favorite: boolean;
  hidden: boolean;
  tags: string[];
  tag_ids: number[];
  gw_count: number;
  shared_gateways: string[];
}

export interface TagDto {
  id: number;
  name: string;
  builtin: boolean;
  model_count: number;
}

export interface WatchRuleDto {
  id: number;
  pattern: string;
  gateway_id: string | null;
  notify: boolean;
  created_at: number;
}

export interface ChangeEntryDto {
  id: number;
  gateway_id: string;
  gateway_name: string;
  model_id: string;
  model_pk: number | null;
  owner: string | null;
  change: "added" | "removed" | "returned" | string;
  at: number;
  ack: boolean;
}

export interface LocalPathsDto {
  data_dir: string;
  config_path: string;
  cache_path: string;
  exports_dir: string;
  keyring_backend: string;
}

export interface BootstrapState {
  gateways: GatewayDto[];
  models: ModelDto[];
  tags: TagDto[];
  watch_rules: WatchRuleDto[];
  settings: Settings;
  unacked_count: number;
  fetching_ids: string[];
  last_bg_fetch: number | null;
  next_bg_fetch: number;
  platform_os: string;
  app_version: string;
  paths: LocalPathsDto;
}

export interface DiffSummary {
  imported: boolean;
  added: string[];
  removed: string[];
  returned: string[];
  total: number;
}

export interface FetchFinishedEvent {
  gateway_id: string;
  gateway_name: string;
  trigger: TriggerKind;
  ok: boolean;
  summary: DiffSummary | null;
  error: string | null;
}

export interface SaveGatewayInput {
  id: string | null;
  name: string;
  base_url: string;
  kind: GatewayKind;
  enabled: boolean;
  notes: string;
  api_key: string | null;
  remove_key: boolean;
  tag_ids: number[];
}

export interface SaveGatewayResult {
  id: string;
  created: boolean;
}

export interface ExportModelItem {
  gateway: string;
  model_id: string;
  owned_by: string | null;
  first_seen: number;
  last_seen: number;
  tags: string[];
}

export interface ExportResult {
  path: string;
  count: number;
}

export interface PingResultDto {
  ok: boolean;
  latency_ms: number | null;
  http_status: number | null;
  error: string | null;
  checked_at: number;
}

export interface BackupExportResult {
  path: string;
  gateways: number;
  watch_rules: number;
  annotations: number;
}

export interface BackupImportResult {
  gateways_added: number;
  tags_created: number;
  watch_rules_added: number;
  annotations_applied: number;
}

export type CatalogView =
  | { kind: "all" }
  | { kind: "favorites" }
  | { kind: "new" }
  | { kind: "removed" }
  | { kind: "hidden" }
  | { kind: "tag"; tagId: number };

export type CompareMode = "any" | "multi" | "only_selected";
export type SortCol =
  | "model"
  | "gateway"
  | "owner"
  | "first_seen"
  | "last_seen"
  | "context_length"
  | "pricing_prompt";
export type ExportFormat = "json" | "csv";
