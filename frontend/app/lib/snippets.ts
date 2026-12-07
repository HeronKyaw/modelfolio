import type { GatewayKind } from "@/types/catalog";

export type SnippetLang = "curl" | "python" | "typescript";

function normalizeOpenAiBase(baseUrl: string): string {
  const trimmed = baseUrl.replace(/\/+$/, "");
  return trimmed.endsWith("/v1") ? trimmed : `${trimmed}/v1`;
}

/**
 * Generate a ready-to-paste API call snippet for a model on a gateway.
 * SECURITY: Always uses a placeholder env var ($API_KEY) — never touches real secrets.
 */
export function buildCodeSnippet(
  lang: SnippetLang,
  opts: {
    kind: GatewayKind;
    baseUrl: string;
    modelId: string;
    hasKey: boolean;
  },
): string {
  const base = opts.baseUrl.replace(/\/+$/, "");
  const model = opts.modelId;

  if (opts.kind === "ollama") {
    if (lang === "curl") {
      return `curl ${base}/api/chat \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "${model}",
    "messages": [{"role": "user", "content": "Hello!"}],
    "stream": false
  }'`;
    }
    if (lang === "python") {
      return `import requests

resp = requests.post(
    "${base}/api/chat",
    json={
        "model": "${model}",
        "messages": [{"role": "user", "content": "Hello!"}],
        "stream": False,
    },
)
print(resp.json()["message"]["content"])`;
    }
    return `const resp = await fetch("${base}/api/chat", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    model: "${model}",
    messages: [{ role: "user", content: "Hello!" }],
    stream: false,
  }),
});
const data = await resp.json();
console.log(data.message.content);`;
  }

  const v1 = normalizeOpenAiBase(base);
  if (lang === "curl") {
    const authLine = opts.hasKey
      ? `  -H "Authorization: Bearer $API_KEY" \\\n`
      : "";
    return `curl ${v1}/chat/completions \\
  -H "Content-Type: application/json" \\
${authLine}  -d '{
    "model": "${model}",
    "messages": [{"role": "user", "content": "Hello!"}]
  }'`;
  }

  if (lang === "python") {
    const keyExpr = opts.hasKey ? 'os.environ["API_KEY"]' : '"unused"';
    const importOs = opts.hasKey ? "import os\n" : "";
    return `${importOs}from openai import OpenAI

client = OpenAI(
    base_url="${v1}",
    api_key=${keyExpr},
)

resp = client.chat.completions.create(
    model="${model}",
    messages=[{"role": "user", "content": "Hello!"}],
)
print(resp.choices[0].message.content)`;
  }

  const tsKey = opts.hasKey ? "process.env.API_KEY" : '"unused"';
  return `import OpenAI from "openai";

const client = new OpenAI({
  baseURL: "${v1}",
  apiKey: ${tsKey},
});

const resp = await client.chat.completions.create({
  model: "${model}",
  messages: [{ role: "user", content: "Hello!" }],
});
console.log(resp.choices[0].message.content);`;
}
