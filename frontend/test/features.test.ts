import { describe, expect, it } from "vitest";
import { groupFeedEntries, summarizeWindow } from "@/lib/feed";
import {
  formatBytes,
  formatContextLength,
  formatPricingPair,
} from "@/lib/format";
import { buildCodeSnippet } from "@/lib/snippets";
import { matchesPattern, matchingWatchRules } from "@/lib/watch";
import type { ChangeEntryDto, WatchRuleDto } from "@/types/catalog";

describe("feed grouping", () => {
  it("groups entries by calendar day and gateway sync batch", () => {
    const now = new Date("2026-12-07T12:00:00Z");
    const ts1 = Math.floor(new Date("2026-12-07T10:00:00Z").getTime() / 1000);
    const ts2 = Math.floor(new Date("2026-12-06T10:00:00Z").getTime() / 1000);

    const entries: ChangeEntryDto[] = [
      {
        id: 3,
        gateway_id: "gw1",
        gateway_name: "OpenRouter",
        model_id: "claude-4",
        model_pk: 10,
        owner: "anthropic",
        change: "added",
        at: ts1,
        ack: false,
      },
      {
        id: 2,
        gateway_id: "gw1",
        gateway_name: "OpenRouter",
        model_id: "old-model",
        model_pk: 11,
        owner: null,
        change: "removed",
        at: ts1,
        ack: false,
      },
      {
        id: 1,
        gateway_id: "gw2",
        gateway_name: "Groq",
        model_id: "llama-3.3",
        model_pk: 12,
        owner: "meta",
        change: "returned",
        at: ts2,
        ack: true,
      },
    ];

    const days = groupFeedEntries(entries, now);
    expect(days).toHaveLength(2);
    expect(days[0].batches).toHaveLength(1);
    expect(days[0].batches[0].addedCount).toBe(1);
    expect(days[0].batches[0].removedCount).toBe(1);
    expect(days[0].batches[0].unreadIds).toEqual([3, 2]);
    expect(days[1].batches[0].returnedCount).toBe(1);

    const summary = summarizeWindow(entries, 7, Math.floor(now.getTime() / 1000));
    expect(summary).toEqual({ added: 1, removed: 1, returned: 1 });
  });
});

describe("code snippet generator", () => {
  it("uses env var placeholders for OpenAI-compatible gateways", () => {
    const curl = buildCodeSnippet("curl", {
      kind: "openai_compat",
      baseUrl: "https://openrouter.ai/api",
      modelId: "anthropic/claude-3.5-sonnet",
      hasKey: true,
    });
    expect(curl).toContain("https://openrouter.ai/api/v1/chat/completions");
    expect(curl).toContain("$API_KEY");
    expect(curl).toContain("anthropic/claude-3.5-sonnet");

    const ts = buildCodeSnippet("typescript", {
      kind: "openai_compat",
      baseUrl: "https://api.groq.com/v1",
      modelId: "llama-3.3-70b",
      hasKey: true,
    });
    expect(ts).toContain("process.env.API_KEY");
    expect(ts).toContain('baseURL: "https://api.groq.com/v1"');
  });

  it("generates Ollama chat endpoint snippets without auth header", () => {
    const py = buildCodeSnippet("python", {
      kind: "ollama",
      baseUrl: "http://localhost:11434/",
      modelId: "llama3.2:latest",
      hasKey: false,
    });
    expect(py).toContain("http://localhost:11434/api/chat");
    expect(py).not.toContain("API_KEY");
  });
});

describe("watchlist matcher", () => {
  it("matches substrings and glob wildcards case-insensitively", () => {
    expect(matchesPattern("deepseek", "deepseek/deepseek-r1")).toBe(true);
    expect(matchesPattern("*:free", "meta-llama/llama-3.3:free")).toBe(true);
    expect(matchesPattern("*:free", "meta-llama/llama-3.3")).toBe(false);
    expect(matchesPattern("claude*", "claude-4-sonnet")).toBe(true);

    const rules: WatchRuleDto[] = [
      { id: 1, pattern: "claude*", gateway_id: "gw1", notify: true, created_at: 1 },
      { id: 2, pattern: "*:free", gateway_id: null, notify: true, created_at: 1 },
    ];
    expect(matchingWatchRules(rules, "claude-4", "gw1")).toHaveLength(1);
    expect(matchingWatchRules(rules, "claude-4", "gw2")).toHaveLength(0);
    expect(matchingWatchRules(rules, "foo:free", "gw2")).toHaveLength(1);
  });
});

describe("metadata formatters", () => {
  it("formats context length, pricing, and disk size", () => {
    expect(formatContextLength(128_000)).toBe("128k ctx");
    expect(formatContextLength(1_000_000)).toBe("1M ctx");
    expect(formatPricingPair(0, 0)).toBe("Free");
    expect(formatPricingPair(3, 15)).toBe("$3 / $15 per 1M");
    expect(formatBytes(4_700_000_000)).toBe("4.7 GB");
  });
});
