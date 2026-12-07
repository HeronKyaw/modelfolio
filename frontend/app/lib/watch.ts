import type { WatchRuleDto } from "@/types/catalog";

export function matchesPattern(pattern: string, modelId: string): boolean {
  const p = pattern.trim().toLowerCase();
  if (!p) return false;
  const s = modelId.toLowerCase();
  if (!p.includes("*")) return s.includes(p);

  const escaped = p.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*");
  return new RegExp(`^${escaped}$`).test(s);
}

export function matchesWatchRule(
  rule: WatchRuleDto,
  modelId: string,
  gatewayId: string,
): boolean {
  if (rule.gateway_id && rule.gateway_id !== gatewayId) return false;
  return matchesPattern(rule.pattern, modelId);
}

export function matchingWatchRules(
  rules: WatchRuleDto[],
  modelId: string,
  gatewayId: string,
): WatchRuleDto[] {
  return rules.filter((r) => matchesWatchRule(r, modelId, gatewayId));
}
