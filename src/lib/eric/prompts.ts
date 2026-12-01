import "server-only";

import { readFileSync } from "node:fs";
import { join } from "node:path";

const PROMPT_FILES = [
  "00-identity.md",
  "10-business-scope.md",
  "20-response-style.md",
  "30-tool-usage.md",
  "40-confirmation-policy.md",
  "50-security-and-trust.md",
  "60-uncertainty-and-errors.md",
] as const;

let cachedPrompt: string | undefined;

/**
 * Loads the fixed, version-controlled prompt files on the server.
 * Never accepts paths or filenames from users, tools, or model output.
 * A missing or empty policy file is a fatal configuration error.
 */
export function loadEricMarkdownPrompt(): string {
  if (cachedPrompt) return cachedPrompt;

  const sections = PROMPT_FILES.map((filename) => {
    let content: string;
    try {
      content = readFileSync(join(process.cwd(), "prompts", "eric", filename), "utf8").trim();
    } catch (error) {
      throw new Error(`Impossible de charger le prompt obligatoire d'Eric (${filename}). La session est bloquée.`, { cause: error });
    }

    if (!content) {
      throw new Error(`Le fichier de prompt obligatoire d'Eric est vide (${filename}). La session est bloquée.`);
    }

    return content;
  });

  cachedPrompt = sections.join("\n\n");
  return cachedPrompt;
}
