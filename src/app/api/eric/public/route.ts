import { z } from "zod";
import type { EricMessage } from "@/app/actions/eric";
import type { EricChatEvent } from "@/app/api/eric/chat/route";
import { createChatEngine, type ChatTurn, type ToolCall } from "@/lib/eric/chat-engines";
import { ERIC_PUBLIC_TOOLS, ERIC_QUESTION_TOOL, ERIC_TOOLS, ericQuestionSchema, isEricToolName, type EricQuestion, type EricToolName } from "@/lib/eric/config";
import { ericPublicPromptVersion, logEricPublicEvents, type EricPublicEvent } from "@/lib/eric/analytics";
import { buildEricPublicInstructions, getEricSettings } from "@/lib/eric/server";
import { eventNotesSchema, type EventBrief } from "@/lib/eric/event-brief";
import { runEricTool } from "@/lib/eric/tools";
import { blockedVisitorReply, priceNotice, visitorToolOutput } from "@/lib/eric/public-output";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const maxDuration = 60;

const bodySchema = z.object({
  history: z.array(z.object({ role: z.enum(["user", "assistant"]), text: z.string().trim().min(1).max(4000, "4 000 caractères maximum.") })).min(1).max(20)
    .refine((turns) => turns.at(-1)?.role === "user", "Message vide."),
  path: z.string().trim().startsWith("/").max(300),
  title: z.string().trim().max(200).default(""),
  // Client state, shown to the model as data only; prices are re-read by the server on quote request.
  cart: z.object({
    items: z.array(z.object({ name: z.string().max(200), slug: z.string().max(200), quantity: z.number().int().min(1).max(9999), dailyPriceCents: z.number().int().min(0) })).max(50),
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
    endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
    deliveryMode: z.enum(["delivery", "pickup"]),
  }).optional(),
  // What the browser already knows about the event (its own reading plus earlier notes); client state, shown as data only.
  brief: eventNotesSchema.optional().catch(undefined),
});

const MAX_STEPS = 6;
const deny = (status: number, error: string) => Response.json({ error }, { status });

// shortcut: in-memory, per server instance (reset on cold start, not shared between instances); move to a shared store if the public chat gets abused.
const hits = new Map<string, number[]>();
function allowTurn(ip: string, max: number): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((at) => now - at < 10 * 60_000);
  if (recent.length >= max) return false;
  if (hits.size > 5000) hits.clear();
  hits.set(ip, [...recent, now]);
  return true;
}

/** Visitor chat: no conversation is stored (only anonymous counts, see analytics.ts), the client sends the short history, only public catalogue tools run, under the visitor's own RLS. */
export async function POST(request: Request) {
  // x-real-ip is set by the proxy; the first x-forwarded-for value can be forged by the client.
  const ip = request.headers.get("x-real-ip") || request.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() || "unknown";
  // Eric settings are admin-only under RLS: read them with the service role, and use nothing but the public fields below.
  const settings = await getEricSettings(createAdminClient() ?? await createClient());
  if (!settings?.enabled || !settings.show_on_site) return deny(403, "L'assistant n'est pas disponible sur le site.");
  if (!allowTurn(ip, settings.public_messages_per_10min ?? 20)) return deny(429, "Trop de messages. Réessayez dans quelques minutes.");
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return deny(400, parsed.error.issues[0]?.message ?? "Message invalide.");
  // The hard-coded allowlist always wins over stored settings. Cart addition is a narrowly scoped public action and must remain available even for settings rows created before migration 050.
  const enabledTools: readonly string[] = settings.public_allowed_tools ?? ERIC_PUBLIC_TOOLS;
  // infos_pratiques only reads public pages (FAQ, terms, contact): always on, like the cart, since stored allowlists predate it.
  const tools: EricToolName[] = ERIC_PUBLIC_TOOLS.filter((name) => enabledTools.includes(name) || name === "ajouter_au_panier" || name === "dates_du_panier" || name === "infos_pratiques" || name === "noter_evenement");
  // Consecutive same-role turns (a failed send leaves an unanswered message) are merged, as in the admin chat.
  const history: ChatTurn[] = [];
  for (const turn of parsed.data.history) {
    const last = history.at(-1);
    if (last?.role === turn.role) last.text += `\n\n${turn.text}`;
    else history.push({ ...turn });
  }
  const chat = createChatEngine({
    model: settings.public_chat_model || settings.chat_model,
    system: buildEricPublicInstructions(settings, { path: parsed.data.path, title: parsed.data.title }, parsed.data.cart, parsed.data.history.filter((turn) => turn.role === "user").map((turn) => turn.text), parsed.data.brief),
    history,
    // The prompt's "3 questions at most" is not always followed: after 3, the tool is simply withdrawn.
    // shortcut: a past question is recognised by its stored form (a lone bold line); upgrade if questions get stored with text before them.
    tools: [...tools.map((name) => ERIC_TOOLS[name].declaration), ...(history.filter((turn) => turn.role === "assistant" && /^\*\*[^*\n]+\*\*$/.test(turn.text.trim())).length < 3 ? [ERIC_QUESTION_TOOL] : [])],
  });
  if ("error" in chat) return deny(503, "L'assistant est momentanément indisponible.");
  const db = await createClient();
  const userText = parsed.data.history.at(-1)!.text;
  const promptVersion = ericPublicPromptVersion(settings);
  const events: EricPublicEvent[] = [];

  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      const emit = (event: EricChatEvent) => controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
      let reply = "";
      let failed = false;
      let navigateTo: string | null = null;
      let question: EricQuestion | null = null;
      let cartPeriod: { startDate: string; endDate: string } | null = null;
      const eventNotes: EventBrief = {};
      const cartItems: { productId: string; slug: string; name: string; imageUrl: string | null; dailyPriceCents: number; quantity: number; stock: number; degressive?: boolean }[] = [];
      // Obvious rule-bypass or off-topic requests get a fixed answer and never reach the model.
      const blocked = blockedVisitorReply(userText);
      if (blocked) {
        reply = blocked;
        emit({ type: "delta", text: blocked });
      }
      try {
        // Same bound as the admin chat: 4 steps often ended in tool calls with no answer.
        for (let step = 0; !blocked && step < MAX_STEPS; step++) {
          // Last step: no more tools, the model must answer with what it found (otherwise the turn could end with no text at all).
          const result = await chat.step((text) => {
            reply += text;
            emit({ type: "delta", text });
          }, { final: step === MAX_STEPS - 1 });
          if (!result.calls.length) break;
          // A valid clarifying question ends the turn: the visitor's answer is the next message (the engine is rebuilt from history each turn).
          const asked = result.calls.find((call) => call.name === ERIC_QUESTION_TOOL.name);
          const parsedQuestion = asked ? ericQuestionSchema.safeParse(asked.args) : null;
          if (parsedQuestion?.success) {
            question = parsedQuestion.data;
            break;
          }
          const outputs: { call: ToolCall; output: Record<string, unknown> }[] = [];
          for (const call of result.calls) {
            if (call === asked) {
              outputs.push({ call, output: { erreur: "Question invalide : une question courte et 2 à 6 réponses courtes." } });
              continue;
            }
            // Re-checked here: the model may name a tool it was never given.
            const name = isEricToolName(call.name) && tools.includes(call.name) ? call.name : null;
            if (name) emit({ type: "tool", name, label: ERIC_TOOLS[name].label });
            const output: Record<string, unknown> = name
              ? await runEricTool(db, name, call.args).catch(() => ({ erreur: "Outil indisponible." }))
              : { erreur: "Outil non disponible sur le site public." };
            if (name === "chercher_produit" && Array.isArray(output.resultats)) {
              // Best relevance in %: semantic results carry it; the keyword fallback only says whether anything matched.
              const scores = (output.resultats as { pertinence?: unknown }[]).map((result) => result.pertinence).filter((score): score is number => typeof score === "number");
              const query = (call.args as { requete?: unknown } | undefined)?.requete;
              events.push({ kind: "search", prompt_version: promptVersion, query: typeof query === "string" ? query : null, relevance: scores.length ? Math.min(100, Math.max(0, ...scores)) : output.resultats.length ? null : 0 });
            }
            if (typeof output.navigateTo === "string" && output.navigateTo.startsWith("/") && !output.navigateTo.startsWith("//") && !output.navigateTo.startsWith("/admin")) navigateTo = output.navigateTo;
            // Keep the cart payload out of the model context: stock and internal product IDs are client state, not answer content.
            const { cartItem, cartPeriod: period, evenement, ...modelOutput } = output;
            if (evenement && typeof evenement === "object") Object.assign(eventNotes, evenement);
            if (cartItem && typeof cartItem === "object" && "productId" in cartItem) cartItems.push(cartItem as (typeof cartItems)[number]);
            if (period && typeof period === "object" && "startDate" in period) cartPeriod = period as { startDate: string; endDate: string };
            outputs.push({ call, output: name ? visitorToolOutput(name, call.args, modelOutput) : modelOutput });
          }
          chat.addResults(outputs);
          if (reply && !reply.endsWith("\n")) reply += "\n\n";
        }
        // A quoted price must never read as a commitment, whatever the model wrote.
        const notice = priceNotice(reply);
        if (notice) {
          reply = `${reply.trimEnd()}${notice}`;
          emit({ type: "delta", text: notice });
        }
        // The question is part of the text so the history sent back to the model (and the transcript) stays readable.
        reply = question ? `${reply.trim()}\n\n**${question.question}**`.trim() : reply.trim() || "Je n'ai pas pu conclure. Pouvez-vous préciser votre demande ?";
      } catch (cause) {
        console.error("[eric] Public chat generation failed.", cause);
        failed = true;
      }
      const now = new Date().toISOString();
      const row = (kind: string, content: string): EricMessage => ({ id: crypto.randomUUID(), session_id: "", kind, content, tool_name: null, tool_args: null, tool_result: null, created_at: now });
      if (failed) emit({ type: "error", error: "L'assistant n'a pas répondu. Réessayez dans un instant." });
      const answer = reply.trim() ? { ...row("eric", reply.trim().slice(0, 8000)), ...(question && !failed ? { tool_name: ERIC_QUESTION_TOOL.name, tool_args: question } : {}), ...(Object.keys(eventNotes).length && !failed ? { tool_result: { evenement: eventNotes } } : {}) } : null;
      emit({ type: "done", messages: [row("admin", userText), ...(answer ? [answer] : [])], proposalId: null, navigateTo, ...(cartItems.length && !failed ? { cartItems } : {}), ...(cartPeriod && !failed ? { cartPeriod } : {}) });
      // After "done": the visitor already has the answer. Counts and the assistant's own queries only, never the visitor's text.
      await logEricPublicEvents(failed ? events : [{ kind: "turn", prompt_version: promptVersion }, ...events]);
      controller.close();
    },
  });
  return new Response(body, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store", "X-Accel-Buffering": "no" } });
}
