/** Parse tool calls emitted as visible XML-like text by models that ignore OpenRouter native tool_calls. */
export function parseSerializedToolCalls(text: string, allowedNames: readonly string[]): { calls: { id: string; name: string; args: Record<string, unknown> }[]; text: string } {
  const calls: { id: string; name: string; args: Record<string, unknown> }[] = [];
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

