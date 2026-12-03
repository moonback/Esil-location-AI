import "server-only";

import { ApiError, FunctionCallingConfigMode, GoogleGenAI, type Content, type FunctionDeclaration, type Part } from "@google/genai";
import { ERIC_CHAT_FALLBACK_MODEL } from "@/lib/eric/config";

/** Written chat history as stored (admin/eric turns, tool results replayed as data). */
export type ChatTurn = { role: "user" | "assistant"; text: string };
export type ToolCall = { id: string; name: string; args: Record<string, unknown> };
export type StepResult = { calls: ToolCall[]; inputTokens: number; outputTokens: number };

/** Parse tool calls emitted as visible XML-like text by models that ignore OpenRouter native tool_calls. */
export function parseSerializedToolCalls(text: string, allowedNames: readonly string[]) {
  const calls: ToolCall[] = [];
  const cleanedText = text.replace(/<tool_call\b[^>]*>([\s\S]*?)<\/tool_call>/gi, (whole, body: string) => {
    const jsonMatch = body.trim().match(/^\{[\s\S]*\}$/);
    if (jsonMatch) {
      try {
        const parsed = JSON.parse(jsonMatch[0]) as { name?: unknown; arguments?: unknown; args?: unknown };
        if (typeof parsed.name === "string" && allowedNames.includes(parsed.name)) {
          const args = parsed.arguments ?? parsed.args ?? {};
          calls.push({ id: "text-call-" + calls.length, name: parsed.name, args: args && typeof args === "object" && !Array.isArray(args) ? args as Record<string, unknown> : {} });
          return "";
        }
      } catch { /* fall through to the tagged format */ }
    }
    const name = body.match(/<function\s*=\s*([^>\s]+)\s*>/i)?.[1];
    if (!name || !allowedNames.includes(name)) return whole;
    const args: Record<string, unknown> = {};
    const parameterPattern = /<parameter\s*=\s*([^>\s]+)\s*>([\s\S]*?)<\/parameter\s*>/gi;
    for (const match of body.matchAll(parameterPattern)) {
      const key = match[1];
      const value = match[2].trim();
      if (!key) continue;
      try { args[key] = JSON.parse(value); } catch { args[key] = value; }
    }
    calls.push({ id: "text-call-" + calls.length, name, args });
    return "";
  });
  return { calls, text: cleanedText.replace(/\n{3,}/g, "\n\n").trim() };
}

/** One provider behind the chat loop: stream a step (text through onText), then feed back the tool results. */
export type ChatEngine = {
  /** final: tools stay declared (the history holds their calls) but may not be called, so the model has to write its answer. */
  step(onText: (text: string) => void, options?: { final?: boolean }): Promise<StepResult>;
  addResults(results: { call: ToolCall; output: Record<string, unknown> }[]): void;
};

/** OpenRouter ids are "vendor/model"; native Gemini ids never contain a slash. */
export const isOpenRouterChatModel = (model: string) => model.includes("/");

export function createChatEngine(options: { model: string; system: string; history: ChatTurn[]; tools: FunctionDeclaration[] }): ChatEngine | { error: string } {
  if (isOpenRouterChatModel(options.model)) {
    const apiKey = process.env.OPENROUTER_API_KEY;
    return apiKey ? openRouterEngine(apiKey, options) : { error: "OPENROUTER_API_KEY n'est pas configurée sur le serveur." };
  }
  const apiKey = process.env.GEMINI_API_KEY;
  return apiKey ? geminiEngine(apiKey, options) : { error: "La clé GEMINI_API_KEY n'est pas configurée sur le serveur." };
}

function geminiEngine(apiKey: string, { model, system, history, tools }: { model: string; system: string; history: ChatTurn[]; tools: FunctionDeclaration[] }): ChatEngine {
  const ai = new GoogleGenAI({ apiKey });
  const contents: Content[] = history.map((turn) => ({ role: turn.role === "assistant" ? "model" : "user", parts: [{ text: turn.text }] }));
  const config = { systemInstruction: system, tools: tools.length ? [{ functionDeclarations: tools }] : undefined };

  const open = async (final: boolean) => {
    let lastError: unknown;
    const stepConfig = final && config.tools ? { ...config, toolConfig: { functionCallingConfig: { mode: FunctionCallingConfigMode.NONE } } } : config;
    for (const candidate of new Set([model, ERIC_CHAT_FALLBACK_MODEL])) {
      try {
        return await ai.models.generateContentStream({ model: candidate, contents, config: stepConfig });
      } catch (error) {
        lastError = error;
        // Overloaded, rate-limited or retired model: try the fallback; anything else is a real failure.
        if (!(error instanceof ApiError && [404, 429, 500, 503].includes(error.status))) throw error;
      }
    }
    throw lastError;
  };

  return {
    async step(onText, { final = false } = {}) {
      const parts: Part[] = [];
      let inputTokens = 0;
      let outputTokens = 0;
      for await (const chunk of await open(final)) {
        inputTokens = chunk.usageMetadata?.promptTokenCount ?? inputTokens;
        outputTokens = chunk.usageMetadata?.candidatesTokenCount ?? outputTokens;
        for (const part of chunk.candidates?.[0]?.content?.parts ?? []) {
          parts.push(part);
          if (part.text && !part.thought) onText(part.text);
        }
      }
      const calls = parts.flatMap((part, index) => part.functionCall ? [{ id: part.functionCall.id ?? `call-${index}`, name: part.functionCall.name ?? "", args: part.functionCall.args ?? {} }] : []);
      // Pushed verbatim: newer models need their thought signatures back.
      if (calls.length) contents.push({ role: "model", parts });
      return { calls, inputTokens, outputTokens };
    },
    addResults(results) {
      contents.push({ role: "user", parts: results.map(({ call, output }) => ({ functionResponse: { id: call.id, name: call.name, response: output } })) });
    },
  };
}

type OpenRouterMessage =
  | { role: "system" | "user"; content: string }
  | { role: "assistant"; content: string | null; tool_calls?: { id: string; type: "function"; function: { name: string; arguments: string } }[] }
  | { role: "tool"; tool_call_id: string; content: string };
type OpenRouterChunk = {
  error?: { message?: string };
  usage?: { prompt_tokens?: number; completion_tokens?: number };
  choices?: { delta?: { content?: string | null; tool_calls?: { index: number; id?: string; function?: { name?: string; arguments?: string } }[] } }[];
};

function openRouterEngine(apiKey: string, { model, system, history, tools }: { model: string; system: string; history: ChatTurn[]; tools: FunctionDeclaration[] }): ChatEngine {
  const messages: OpenRouterMessage[] = [{ role: "system", content: system }, ...history.map((turn) => ({ role: turn.role, content: turn.text }))];
  const toolDefinitions = tools.map((tool) => ({ type: "function", function: { name: tool.name, description: tool.description, parameters: tool.parametersJsonSchema ?? { type: "object", properties: {} } } }));

  return {
    async step(onText, { final = false } = {}) {
      const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          "HTTP-Referer": process.env.NEXT_PUBLIC_SITE_URL ?? "https://esil-location.fr",
          "X-Title": "ESIL-LOCATION Assistant écrit",
        },
        body: JSON.stringify({
          model,
          messages,
          stream: true,
          tools: toolDefinitions.length ? toolDefinitions : undefined,
          tool_choice: final && toolDefinitions.length ? "none" : undefined,
          // Reasoning models keep their thinking out of the answer shown to the admin.
          reasoning: { exclude: true },
          usage: { include: true },
        }),
        signal: AbortSignal.timeout(90_000),
        cache: "no-store",
      });
      if (!response.ok || !response.body) {
        const payload = await response.json().catch(() => ({})) as OpenRouterChunk;
        throw new Error(`OpenRouter ${response.status} : ${payload.error?.message ?? "requête refusée"}`);
      }

      let text = "";
      let inputTokens = 0;
      let outputTokens = 0;
      const pending = new Map<number, { id: string; name: string; arguments: string }>();
      let buffer = "";
      const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += value;
        let newline: number;
        while ((newline = buffer.indexOf("\n")) >= 0) {
          const line = buffer.slice(0, newline).trim();
          buffer = buffer.slice(newline + 1);
          // SSE: ": OPENROUTER PROCESSING" keep-alives and the final [DONE] carry no data.
          if (!line.startsWith("data:")) continue;
          const data = line.slice(5).trim();
          if (data === "[DONE]") continue;
          const chunk = JSON.parse(data) as OpenRouterChunk;
          if (chunk.error) throw new Error(`OpenRouter : ${chunk.error.message ?? "erreur pendant la réponse"}`);
          if (chunk.usage) {
            inputTokens = chunk.usage.prompt_tokens ?? inputTokens;
            outputTokens = chunk.usage.completion_tokens ?? outputTokens;
          }
          const delta = chunk.choices?.[0]?.delta;
          if (delta?.content) text += delta.content;
          // Tool calls arrive in fragments keyed by index: name first, arguments piece by piece.
          for (const fragment of delta?.tool_calls ?? []) {
            const call = pending.get(fragment.index) ?? { id: "", name: "", arguments: "" };
            if (fragment.id) call.id = fragment.id;
            if (fragment.function?.name) call.name += fragment.function.name;
            if (fragment.function?.arguments) call.arguments += fragment.function.arguments;
            pending.set(fragment.index, call);
          }
        }
      }

      const nativeCalls = [...pending.values()].map((call, index) => ({ ...call, id: call.id || "call-" + index }));
      const parsedText = parseSerializedToolCalls(text, tools.map((tool) => tool.name ?? ""));
      const calls: ToolCall[] = [
        ...nativeCalls.map((call) => {
          let args: Record<string, unknown> = {};
          try { args = JSON.parse(call.arguments || "{}") as Record<string, unknown>; } catch { /* invalid JSON: the tool's own validation reports it */ }
          return { id: call.id, name: call.name, args };
        }),
        ...parsedText.calls,
      ];
      if (calls.length) messages.push({ role: "assistant", content: parsedText.text || null, tool_calls: calls.map((call) => ({ id: call.id, type: "function", function: { name: call.name, arguments: JSON.stringify(call.args) } })) });
      else if (parsedText.text) messages.push({ role: "assistant", content: parsedText.text });
      if (parsedText.text) onText(parsedText.text);
      return { calls, inputTokens, outputTokens };
    },
    addResults(results) {
      for (const { call, output } of results) messages.push({ role: "tool", tool_call_id: call.id, content: JSON.stringify(output) });
    },
  };
}
