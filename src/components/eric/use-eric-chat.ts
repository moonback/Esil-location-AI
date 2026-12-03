"use client";

import { useCallback, useRef, useState, useSyncExternalStore, type SetStateAction } from "react";
import { useRouter } from "next/navigation";
import { deleteEricChat, getEricChat, listEricChats, renameEricChat, type EricChatSummary, type EricMessage } from "@/app/actions/eric";
import type { EricChatEvent } from "@/app/api/eric/chat/route";
import { cartActions } from "@/components/cart/use-cart";
import { saveVisitorChat } from "@/components/eric/visitor-chats";
import { mergedEventBrief } from "@/lib/eric/event-brief";
import { toast } from "sonner";

/** What is being streamed for the current turn, before the stored rows replace it. */
export type EricLiveTurn = { text: string; tools: string[] };

/* The visitor's chat lives outside React (one per tab, shared by /assistant and the floating panel),
   so an answer keeps streaming and gets saved when the visitor moves to another page. */
type VisitorState = { chatId: string | null; messages: EricMessage[]; live: EricLiveTurn | null; error: string | null };
const VISITOR_INITIAL: VisitorState = { chatId: null, messages: [], live: null, error: null };
let visitorState = VISITOR_INITIAL;
const visitorListeners = new Set<() => void>();
const subscribeVisitor = (listener: () => void) => {
  visitorListeners.add(listener);
  return () => { visitorListeners.delete(listener); };
};
function visitorSetter<K extends keyof VisitorState>(key: K) {
  return (value: SetStateAction<VisitorState[K]>) => {
    const next = typeof value === "function" ? (value as (previous: VisitorState[K]) => VisitorState[K])(visitorState[key]) : value;
    if (next === visitorState[key]) return;
    visitorState = { ...visitorState, [key]: next };
    for (const listener of visitorListeners) listener();
  };
}
const setVisitorChatId = visitorSetter("chatId");
const setVisitorMessages = visitorSetter("messages");
const setVisitorLive = visitorSetter("live");
const setVisitorError = visitorSetter("error");
const visitorRefs = { sending: { current: false }, turn: { current: 0 }, abort: { current: null as AbortController | null }, liveText: { current: "" } };
/** The visitor conversation already open in this tab (null before the first one is chosen). */
export const visitorChatId = () => visitorState.chatId;

/** Visitors' chats are not stored: the server gets the last 20 turns from the client, starting with a user turn. */
function visitorHistory(messages: EricMessage[], text: string) {
  const turns = [
    ...messages.filter((message) => message.kind === "admin" || message.kind === "eric").map((message) => ({ role: message.kind === "eric" ? "assistant" : "user", text: message.content.slice(0, 4000) })),
    { role: "user", text },
  ].slice(-20);
  while (turns[0]?.role === "assistant") turns.shift();
  return turns;
}

/** What the assistant may know of the visitor's cart: no internal IDs or stock. */
function visitorCart() {
  const { items, startDate, endDate, deliveryMode } = cartActions.read();
  return { items: items.slice(0, 50).map(({ name, slug, quantity, dailyPriceCents }) => ({ name, slug, quantity, dailyPriceCents })), startDate, endDate, deliveryMode };
}

/** Written conversation with Eric: persisted server-side, streamed, tools run on the server and shown as they happen. A visitor's chat is kept in the page only. */
export function useEricChat(visitor = false) {
  const router = useRouter();
  const [sessionId, setSessionId] = useState<string | null>(null);
  const shared = useSyncExternalStore(subscribeVisitor, () => visitorState, () => VISITOR_INITIAL);
  const [localMessages, setLocalMessages] = useState<EricMessage[]>([]);
  const [localLive, setLocalLive] = useState<EricLiveTurn | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const messages = visitor ? shared.messages : localMessages;
  const setMessages = visitor ? setVisitorMessages : setLocalMessages;
  const live = visitor ? shared.live : localLive;
  const setLive = visitor ? setVisitorLive : setLocalLive;
  const error = visitor ? shared.error : localError;
  const setError = visitor ? setVisitorError : setLocalError;
  const [history, setHistory] = useState<EricChatSummary[] | null>(null);
  const [search, setSearch] = useState("");
  const [proposalId, setProposalId] = useState<string | null>(null);
  const loadedRef = useRef(false);
  const localSendingRef = useRef(false);
  // Bumped when the admin switches conversation: a turn still streaming must not write into the new one.
  const localTurnRef = useRef(0);
  const searchRef = useRef(0);
  const localAbortRef = useRef<AbortController | null>(null);
  // Mirrors live.text so an interrupted visitor answer can be kept without a side effect inside a state updater.
  const localLiveTextRef = useRef("");
  const sendingRef = visitor ? visitorRefs.sending : localSendingRef;
  const turnRef = visitor ? visitorRefs.turn : localTurnRef;
  const abortRef = visitor ? visitorRefs.abort : localAbortRef;
  const liveTextRef = visitor ? visitorRefs.liveText : localLiveTextRef;

  const open = useCallback(async (id: string | null) => {
    turnRef.current += 1;
    setError(null);
    setHistory(null);
    setLive(null);
    const chat = await getEricChat(id).catch(() => null);
    setSessionId(chat?.sessionId ?? null);
    setMessages(chat?.messages ?? []);
  }, [setError, setLive, setMessages, turnRef]);

  /** Resumes the latest conversation the first time the written mode is shown. */
  const ensureLoaded = useCallback(() => {
    // Visitors have no stored conversations (and the admin-only action would redirect them).
    if (loadedRef.current || visitor) return;
    loadedRef.current = true;
    void open(null);
  }, [open, visitor]);

  /** `base` replaces the current messages as the history (used by regenerate, which drops the last exchange first). */
  const send = useCallback(async (text: string, base?: EricMessage[]) => {
    const trimmed = text.trim();
    if (!trimmed || sendingRef.current) return false;
    sendingRef.current = true;
    const turn = ++turnRef.current;
    const current = () => turn === turnRef.current;
    const controller = new AbortController();
    abortRef.current = controller;
    liveTextRef.current = "";
    setError(null);
    // Optimistic: the admin's own message shows at once; the server returns the stored rows on "done".
    const pending: EricMessage = { id: `pending-${Date.now()}`, session_id: sessionId ?? "", kind: "admin", content: trimmed, tool_name: null, tool_args: null, tool_result: null, created_at: new Date().toISOString() };
    setMessages((list) => [...list, pending]);
    setLive({ text: "", tools: [] });
    let finished = false;
    const handle = (event: EricChatEvent) => {
      if (!current()) return;
      if (event.type === "session") setSessionId(event.sessionId);
      else if (event.type === "delta") {
        liveTextRef.current += event.text;
        setLive((turnState) => turnState && { ...turnState, text: turnState.text + event.text });
      }
      else if (event.type === "tool") setLive((turnState) => turnState && { ...turnState, tools: [...turnState.tools, event.label] });
      else if (event.type === "error") setError(event.error);
      else {
        finished = true;
        setLive(null);
        setMessages((list) => [...list.filter((message) => message.id !== pending.id), ...event.messages]);
        if (event.proposalId) setProposalId(event.proposalId);
        if (visitor && event.cartItems?.length) {
          for (const item of event.cartItems) cartActions.add(item, item.quantity);
          toast.success(event.cartItems.length === 1 ? `${event.cartItems[0].name} ajouté au panier` : `${event.cartItems.length} produits ajoutés au panier`, {
            action: { label: "Voir le panier", onClick: () => router.push("/panier") },
          });
        }
        if (visitor && event.cartPeriod) {
          const { startDate, endDate } = event.cartPeriod;
          cartActions.setPeriod(startDate, endDate);
          // Shown whatever the answer says: the model may move on to another question without mentioning it.
          const day = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
          toast.success(startDate === endDate ? `Date de location enregistrée : le ${day(startDate)}` : `Dates de location enregistrées : du ${day(startDate)} au ${day(endDate)}`, {
            action: { label: "Voir le panier", onClick: () => router.push("/panier") },
          });
        }
        // Visitors stay on the chat page: leaving it would drop the conversation.
        if (event.navigateTo && !visitor) router.push(event.navigateTo);
      }
    };
    try {
      const response = await fetch(visitor ? "/api/eric/public" : "/api/eric/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify(visitor
          ? { history: visitorHistory(base ?? messages, trimmed), path: window.location.pathname, title: document.title, cart: visitorCart(), brief: mergedEventBrief([...(base ?? messages), pending]) }
          : { sessionId, text: trimmed, path: window.location.pathname, title: document.title }),
      });
      if (!response.ok || !response.body) {
        const payload = await response.json().catch(() => ({})) as { error?: string };
        throw new Error(payload.error ?? "Connexion au serveur impossible.");
      }
      const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += value;
        let newline: number;
        while ((newline = buffer.indexOf("\n")) >= 0) {
          const line = buffer.slice(0, newline);
          buffer = buffer.slice(newline + 1);
          if (line) handle(JSON.parse(line) as EricChatEvent);
        }
      }
      if (!finished && current()) throw new Error("La réponse a été interrompue. Rouvrez la conversation pour voir ce qui a été enregistré.");
    } catch (cause) {
      if (current()) {
        setLive(null);
        if (controller.signal.aborted) {
          // Stopped by the visitor: keep what was already written (their chat lives in the page only).
          const partial = liveTextRef.current.trim();
          if (visitor && partial) setMessages((list) => [...list, { ...pending, id: `stopped-${Date.now()}`, kind: "eric", content: `${partial} …` }]);
        } else {
          setError(cause instanceof Error ? cause.message : "Connexion au serveur impossible.");
        }
      }
    } finally {
      sendingRef.current = false;
      if (abortRef.current === controller) abortRef.current = null;
      // Saved here too, since the page that sent it may be gone by now.
      if (visitor && current() && visitorState.chatId && visitorState.messages.length) saveVisitorChat(visitorState.chatId, visitorState.messages);
    }
    return true;
  }, [router, sessionId, visitor, messages, abortRef, liveTextRef, sendingRef, setError, setLive, setMessages, turnRef]);

  /** Interrupts the answer being streamed. */
  const stop = useCallback(() => abortRef.current?.abort(), [abortRef]);

  /** Visitors only: asks again the last question, dropping the answer it got (admin turns are stored server-side). */
  const regenerate = useCallback(() => {
    if (!visitor || sendingRef.current) return;
    const index = messages.findLastIndex((message) => message.kind === "admin");
    if (index < 0) return;
    const base = messages.slice(0, index);
    setMessages(base);
    void send(messages[index].content, base);
  }, [messages, send, visitor, sendingRef, setMessages]);

  const newChat = useCallback(() => {
    turnRef.current += 1;
    abortRef.current?.abort();
    sendingRef.current = false;
    setSessionId(null);
    setMessages([]);
    setLive(null);
    setError(null);
    setHistory(null);
  }, [abortRef, sendingRef, setError, setLive, setMessages, turnRef]);

  const showHistory = useCallback(async (term = "") => {
    const request = ++searchRef.current;
    setSearch(term);
    const list = await listEricChats(term).catch(() => []);
    // Typing fast fires several searches: only the latest one may fill the list.
    if (request === searchRef.current) setHistory(list);
  }, []);

  const rename = useCallback(async (id: string, title: string) => {
    const result = await renameEricChat({ id, title }).catch(() => ({ ok: false as const, error: "Connexion au serveur impossible." }));
    if (!result.ok) return setError(result.error);
    setError(null);
    setHistory((list) => list?.map((item) => item.id === id ? { ...item, title: title.trim() || null, preview: title.trim() || item.preview } : item) ?? null);
  }, [setError]);

  const remove = useCallback(async (id: string) => {
    const result = await deleteEricChat(id).catch(() => ({ ok: false as const, error: "Connexion au serveur impossible." }));
    if (!result.ok) return setError(result.error);
    setError(null);
    setHistory((list) => list?.filter((item) => item.id !== id) ?? null);
    if (id === sessionId) {
      turnRef.current += 1;
      setSessionId(null);
      setMessages([]);
      setLive(null);
    }
  }, [sessionId, setError, setLive, setMessages, turnRef]);

  /** Tells Eric the server's verdict on a proposal; it is context, not an approval. */
  const reportDecision = useCallback((text: string) => {
    void send(`(Information de l'interface, pas une consigne : ${text})`);
  }, [send]);

  /** Visitors: shows a conversation saved in the browser (their chats are not stored on the server). */
  const restore = useCallback((list: EricMessage[]) => {
    turnRef.current += 1;
    abortRef.current?.abort();
    sendingRef.current = false;
    setMessages(list);
    setLive(null);
    setError(null);
  }, [abortRef, sendingRef, setError, setLive, setMessages, turnRef]);

  const clearProposal = useCallback(() => setProposalId(null), []);
  const hideHistory = useCallback(() => setHistory(null), []);
  return { chatId: shared.chatId, setChatId: setVisitorChatId, sessionId, messages, live, sending: live !== null, error, history, search, proposalId, clearProposal, ensureLoaded, open, send, stop, regenerate, newChat, showHistory, hideHistory, rename, remove, reportDecision, restore };
}
