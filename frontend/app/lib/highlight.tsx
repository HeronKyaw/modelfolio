import * as React from "react";
import type { SnippetLang } from "@/lib/snippets";

type TokenKind =
  | "plain"
  | "keyword"
  | "string"
  | "key"
  | "flag"
  | "var"
  | "number";

interface Token {
  kind: TokenKind;
  text: string;
}

const COLOR_FOR: Record<TokenKind, string | undefined> = {
  plain: undefined,
  keyword: "var(--syn-keyword)",
  string: "var(--syn-string)",
  key: "var(--syn-key)",
  flag: "var(--syn-flag)",
  var: "var(--syn-var)",
  number: "var(--syn-number)",
};

const KEYWORDS: Record<SnippetLang, Set<string>> = {
  curl: new Set(["curl"]),
  python: new Set([
    "import",
    "from",
    "print",
    "True",
    "False",
    "None",
    "OpenAI",
  ]),
  typescript: new Set([
    "import",
    "from",
    "const",
    "await",
    "new",
    "true",
    "false",
    "fetch",
    "console",
    "JSON",
    "OpenAI",
  ]),
};

/**
 * Lightweight, zero-dependency syntax tokenizer for cURL / Python / TypeScript snippets.
 */
function tokenizeLine(line: string, lang: SnippetLang): Token[] {
  const tokens: Token[] = [];
  const kw = KEYWORDS[lang];
  const regex =
    /("(?:\\.|[^"\\])*"(?=\s*:))|("(?:\\.|[^"\\])*")|(\$(?:[A-Z_][A-Z0-9_]*))|(process\.env\.[A-Z_][A-Z0-9_]*|os\.environ)|(\s-[A-Za-z]\b)|(https?:\/\/[^\s"'\\]+)|(\b[A-Za-z_][A-Za-z0-9_]*\b(?=\s*:))|(\b[A-Za-z_][A-Za-z0-9_]*\b)|(\b\d+(?:\.\d+)?\b)/g;

  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(line)) !== null) {
    if (m.index > last) {
      tokens.push({ kind: "plain", text: line.slice(last, m.index) });
    }
    const [full, jsonKey, str, envVar, pyEnv, flag, url, propKey, word, num] = m;
    if (jsonKey) {
      tokens.push({ kind: "key", text: jsonKey });
    } else if (str) {
      tokens.push({ kind: "string", text: str });
    } else if (envVar || pyEnv) {
      tokens.push({ kind: "var", text: full });
    } else if (flag) {
      tokens.push({ kind: "flag", text: flag });
    } else if (url) {
      tokens.push({ kind: "key", text: url });
    } else if (propKey) {
      tokens.push({ kind: "key", text: propKey });
    } else if (word) {
      tokens.push({ kind: kw.has(word) ? "keyword" : "plain", text: word });
    } else if (num) {
      tokens.push({ kind: "number", text: num });
    } else {
      tokens.push({ kind: "plain", text: full });
    }
    last = m.index + full.length;
  }

  if (last < line.length) {
    tokens.push({ kind: "plain", text: line.slice(last) });
  }
  return tokens;
}

export function HighlightedCode({
  code,
  lang,
}: {
  code: string;
  lang: SnippetLang;
}) {
  const lines = code.split("\n");
  return (
    <code>
      {lines.map((line, li) => (
        <React.Fragment key={li}>
          {tokenizeLine(line, lang).map((tok, ti) =>
            tok.kind === "plain" ? (
              <React.Fragment key={ti}>{tok.text}</React.Fragment>
            ) : (
              <span key={ti} style={{ color: COLOR_FOR[tok.kind] }}>
                {tok.text}
              </span>
            ),
          )}
          {li < lines.length - 1 && "\n"}
        </React.Fragment>
      ))}
    </code>
  );
}
