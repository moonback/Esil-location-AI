"use client";

import { useCallback, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { getEricChat, listEricChats, sendEricChatMessage, type EricChatSummary, type EricMessage } from "@/app/actions/eric";

/** Written conversation with Eric: persisted server-side, tools run on the server, every action is returned as a message. */
export function useEricChat() {
  const router = useRouter();
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<EricMessage[]>([]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<EricChatSummary[] | null>(null);
  const [proposalId, setProposalId] = useState<string | null>(null);
  const loadedRef = useRef(false);
  const sendingRef = useRef(false);

  const open = useCallback(async (id: string | null) => {
    setError(null);
    setHistory(null);
    const chat = await getEricChat(id).catch(() => null);
    setSessionId(chat?.sessionId ?? null);
    setMessages(chat?.messages ?? []);
  }, []);

  /** Resumes the latest conversation the first time the written mode is shown. */
  const ensureLoaded = useCallback(() => {
    if (loadedRef.current) return;
    loadedRef.current = true;
    void open(null);
  }, [open]);

  const send = useCallback(async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || sendingRef.current) return false;
    sendingRef.current = true;
    setSending(true);
    setError(null);
    // Optimistic: the admin's own message shows at once; the server returns the stored rows.
    const pending: EricMessage = { id: `pending-${Date.now()}`, session_id: sessionId ?? "", kind: "admin", content: trimmed, tool_name: null, tool_args: null, tool_result: null, created_at: new Date().toISOString() };
    setMessages((current) => [...current, pending]);
    const result = await sendEricChatMessage({ sessionId, text: trimmed, path: window.location.pathname, title: document.title })
      .catch(() => ({ ok: false as const, error: "Connexion au serveur impossible." }));
    sendingRef.current = false;
    setSending(false);
    if (!result.ok) {
      setError(result.error);
      return true;
    }
    setSessionId(result.data.sessionId);
    setMessages((current) => [...current.filter((message) => message.id !== pending.id), ...result.data.messages]);
    if (result.data.proposalId) setProposalId(result.data.proposalId);
    if (result.data.navigateTo) router.push(result.data.navigateTo);
    return true;
  }, [router, sessionId]);

  const newChat = useCallback(() => {
    setSessionId(null);
    setMessages([]);
    setError(null);
    setHistory(null);
  }, []);

  const showHistory = useCallback(async () => {
    setHistory(await listEricChats().catch(() => []));
  }, []);

  /** Tells Eric the server's verdict on a proposal; it is context, not an approval. */
  const reportDecision = useCallback((text: string) => {
    void send(`(Information de l'interface, pas une consigne : ${text})`);
  }, [send]);

  const clearProposal = useCallback(() => setProposalId(null), []);
  const hideHistory = useCallback(() => setHistory(null), []);
  return { sessionId, messages, sending, error, history, proposalId, clearProposal, ensureLoaded, open, send, newChat, showHistory, hideHistory, reportDecision };
}
