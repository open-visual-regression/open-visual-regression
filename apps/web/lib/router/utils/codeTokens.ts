import path from "node:path";

import { createHighlighterCore, type HighlighterCore, type ThemeRegistration } from "shiki/core";
import { createJavaScriptRegexEngine } from "shiki/engine/javascript";

import {
  codeTokenToneSchema,
  type CodeTokenSchema,
  type CodeTokenTone,
} from "@ovr/api/contracts/snapshots";

const LANGUAGES: Record<string, string> = {
  ".ts": "typescript",
  ".mts": "typescript",
  ".cts": "typescript",
  ".tsx": "tsx",
  ".js": "javascript",
  ".mjs": "javascript",
  ".cjs": "javascript",
  ".jsx": "jsx",
  ".vue": "vue",
  ".svelte": "svelte",
};

const TONE_SCOPES: Record<Exclude<CodeTokenTone, "default">, string[]> = {
  comment: ["comment", "punctuation.definition.comment"],
  keyword: ["keyword", "storage", "variable.language"],
  string: ["string", "punctuation.definition.string"],
  function: [
    "entity.name.function",
    "support.function",
    "entity.name.tag",
    "support.class.component",
  ],
  constant: ["constant", "entity.name.type", "support.type.primitive"],
};

// Shiki keeps a foreground that isn't a hex color as it is, so each token's color is its tone.
const THEME: ThemeRegistration = {
  name: "tones",
  fg: "default",
  bg: "default",
  settings: Object.entries(TONE_SCOPES).map(([tone, scope]) => ({
    scope,
    settings: { foreground: tone },
  })),
};

let highlighter: Promise<HighlighterCore> | undefined;

const getHighlighter = (): Promise<HighlighterCore> => {
  highlighter ??= createHighlighterCore({
    themes: [THEME],
    langs: [
      import("shiki/langs/typescript.mjs"),
      import("shiki/langs/tsx.mjs"),
      import("shiki/langs/javascript.mjs"),
      import("shiki/langs/jsx.mjs"),
      import("shiki/langs/vue.mjs"),
      import("shiki/langs/svelte.mjs"),
    ],
    engine: createJavaScriptRegexEngine({ forgiving: true }),
  });
  return highlighter;
};

/** The tokens on each line, or null for a file type without syntax highlighting. */
export const getCodeTokens = async (
  file: string,
  content: string,
): Promise<CodeTokenSchema[][] | null> => {
  const lang = LANGUAGES[path.posix.extname(file).toLowerCase()];

  if (!lang) {
    return null;
  }

  const { tokens } = (await getHighlighter()).codeToTokens(content, { lang, theme: THEME.name! });

  return tokens.map((line) =>
    line.map((token) => ({
      content: token.content,
      tone: codeTokenToneSchema.catch("default").parse(token.color),
    })),
  );
};
