import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { filterAndSortModels, parseSearchQuery } from "@/lib/search";
import { App } from "@/App";
import type { ModelDto } from "@/types/catalog";

const SAMPLE_MODELS: ModelDto[] = [
  {
    pk: 1,
    gateway_id: "gw-or",
    gateway_name: "OpenRouter",
    model_id: "anthropic/claude-3.7-sonnet",
    owner: "anthropic",
    api_created: null,
    first_seen: Math.floor(Date.now() / 1000) - 3600,
    last_seen: Math.floor(Date.now() / 1000),
    removed_at: null,
    context_length: 200_000,
    pricing_prompt: 3,
    pricing_completion: 15,
    param_size: null,
    quantization: null,
    disk_size: null,
    alias: "Daily Driver",
    note: "Great for TypeScript",
    last_ping_at: null,
    last_ping_ms: null,
    last_ping_ok: null,
    last_ping_error: null,
    favorite: true,
    hidden: false,
    tags: ["favorite", "coding"],
    tag_ids: [1, 3],
    gw_count: 2,
    shared_gateways: ["OpenRouter", "LiteLLM"],
  },
  {
    pk: 2,
    gateway_id: "gw-ollama",
    gateway_name: "Ollama",
    model_id: "llama3.3:70b",
    owner: null,
    api_created: null,
    first_seen: Math.floor(Date.now() / 1000) - 86400 * 30,
    last_seen: Math.floor(Date.now() / 1000) - 120,
    removed_at: null,
    context_length: null,
    pricing_prompt: null,
    pricing_completion: null,
    param_size: "70B",
    quantization: "Q4_K_M",
    disk_size: 42_000_000_000,
    alias: null,
    note: null,
    last_ping_at: null,
    last_ping_ms: null,
    last_ping_ok: null,
    last_ping_error: null,
    favorite: false,
    hidden: false,
    tags: [],
    tag_ids: [],
    gw_count: 1,
    shared_gateways: ["Ollama"],
  },
];

describe("search parser and filtering", () => {
  it("parses search operators", () => {
    const q = parseSearchQuery("tag:coding gateway:openrouter is:new claude");
    expect(q.tags).toEqual(["coding"]);
    expect(q.gateways).toEqual(["openrouter"]);
    expect(q.isNew).toBe(true);
    expect(q.words).toEqual(["claude"]);
  });

  it("filters by compare mode and search query", () => {
    const multi = filterAndSortModels(SAMPLE_MODELS, {
      view: { kind: "all" },
      selectedGatewayId: null,
      searchText: "",
      compare: "multi",
      sortCol: "model",
      sortDesc: false,
      newWindowDays: 7,
    });
    expect(multi.map((m) => m.model_id)).toEqual(["anthropic/claude-3.7-sonnet"]);

    const byTag = filterAndSortModels(SAMPLE_MODELS, {
      view: { kind: "all" },
      selectedGatewayId: null,
      searchText: "tag:coding",
      compare: "any",
      sortCol: "model",
      sortDesc: false,
      newWindowDays: 7,
    });
    expect(byTag).toHaveLength(1);
    expect(byTag[0].pk).toBe(1);

    const byMultiGwAndTag = filterAndSortModels(SAMPLE_MODELS, {
      view: { kind: "favorites" },
      selectedGatewayIds: ["gw-or", "gw-ollama"],
      selectedTagIds: [3],
      searchText: "",
      compare: "any",
      sortCol: "model",
      sortDesc: false,
      newWindowDays: 7,
    });
    expect(byMultiGwAndTag.map((m) => m.pk)).toEqual([1]);
  });
});

describe("App shell", () => {
  it("renders welcome empty state and simplified navigation when no gateways are configured", () => {
    render(<App />);
    expect(screen.getByText("Welcome to Modelfolio")).toBeInTheDocument();
    expect(screen.getByText("Add your first gateway")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Overview$/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Models$/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Feed$/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Matrix$/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Gateways$/i })).toBeInTheDocument();
  });
});
