import { invoke } from "@tauri-apps/api/core";
import type {
  BackupExportResult,
  BackupImportResult,
  BootstrapState,
  ChangeEntryDto,
  ExportFormat,
  ExportModelItem,
  ExportResult,
  PingResultDto,
  SaveGatewayInput,
  SaveGatewayResult,
  Settings,
} from "@/types/catalog";

export function isTauriRuntime(): boolean {
  return (
    typeof window !== "undefined" &&
    ("__TAURI_INTERNALS__" in window || "__TAURI__" in window)
  );
}

export async function getBootstrapState(): Promise<BootstrapState> {
  return invoke<BootstrapState>("get_bootstrap_state");
}

export async function saveGateway(
  input: SaveGatewayInput,
): Promise<SaveGatewayResult> {
  return invoke<SaveGatewayResult>("save_gateway", { input });
}

export async function deleteGateway(gatewayId: string): Promise<void> {
  return invoke<void>("delete_gateway", { gatewayId });
}

export async function toggleGatewayEnabled(
  gatewayId: string,
  enabled: boolean,
): Promise<void> {
  return invoke<void>("toggle_gateway_enabled", { gatewayId, enabled });
}

export async function setGatewayTag(
  gatewayId: string,
  tagId: number,
  on: boolean,
): Promise<void> {
  return invoke<void>("set_gateway_tag", { gatewayId, tagId, on });
}

export async function refreshGateways(
  gatewayId: string | null,
): Promise<string[]> {
  return invoke<string[]>("refresh_gateways", { gatewayId });
}

export async function setModelFavorite(
  modelPk: number,
  on: boolean,
): Promise<void> {
  return invoke<void>("set_model_favorite", { modelPk, on });
}

export async function setModelHidden(
  modelPk: number,
  on: boolean,
): Promise<void> {
  return invoke<void>("set_model_hidden", { modelPk, on });
}

export async function setModelTag(
  modelPk: number,
  tagId: number,
  on: boolean,
): Promise<void> {
  return invoke<void>("set_model_tag", { modelPk, tagId, on });
}

export async function setModelAnnotation(
  modelPk: number,
  alias: string | null,
  note: string | null,
): Promise<void> {
  return invoke<void>("set_model_annotation", { modelPk, alias, note });
}

export async function pingModel(modelPk: number): Promise<PingResultDto> {
  return invoke<PingResultDto>("ping_model", { modelPk });
}

export async function createTag(name: string): Promise<number> {
  return invoke<number>("create_tag", { name });
}

export async function renameTag(
  tagId: number,
  newName: string,
): Promise<void> {
  return invoke<void>("rename_tag", { tagId, newName });
}

export async function deleteTag(tagId: number): Promise<void> {
  return invoke<void>("delete_tag", { tagId });
}

export async function createWatchRule(
  pattern: string,
  gatewayId: string | null = null,
  notify = true,
): Promise<number> {
  return invoke<number>("create_watch_rule", { pattern, gatewayId, notify });
}

export async function deleteWatchRule(id: number): Promise<void> {
  return invoke<void>("delete_watch_rule", { id });
}

export async function toggleWatchRule(
  id: number,
  notify: boolean,
): Promise<void> {
  return invoke<void>("toggle_watch_rule", { id, notify });
}

export async function getChangelog(
  limit = 200,
  beforeId: number | null = null,
): Promise<ChangeEntryDto[]> {
  return invoke<ChangeEntryDto[]>("get_changelog", { limit, beforeId });
}

export async function ackAllChangelog(): Promise<void> {
  return invoke<void>("ack_all_changelog");
}

export async function ackChangelogEntries(ids: number[]): Promise<void> {
  return invoke<void>("ack_changelog_entries", { ids });
}

export async function updateSettings(settings: Settings): Promise<Settings> {
  return invoke<Settings>("update_settings", { settings });
}

export async function openDataDir(): Promise<void> {
  return invoke<void>("open_data_dir");
}

export async function exportBackup(
  destPath: string | null = null,
): Promise<BackupExportResult> {
  return invoke<BackupExportResult>("export_backup", { destPath });
}

export async function importBackup(
  sourcePath: string,
  replace = false,
): Promise<BackupImportResult> {
  return invoke<BackupImportResult>("import_backup", { sourcePath, replace });
}

export async function exportModels(
  items: ExportModelItem[],
  format: ExportFormat,
  destPath: string | null = null,
): Promise<ExportResult> {
  return invoke<ExportResult>("export_models", { items, format, destPath });
}
