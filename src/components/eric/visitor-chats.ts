import type { EricMessage } from "@/app/actions/eric";

/** A visitor's conversation, kept in their own browser only (the public chat stores nothing on the server). */
export type VisitorChat = { id: string; title: string; updatedAt: string; messages: EricMessage[] };

const KEY = "eric-public-chats";
const MAX_CHATS = 20;
const MAX_MESSAGES = 60;

export function readVisitorChats(): VisitorChat[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(parsed) ? (parsed as VisitorChat[]).filter((chat) => chat && typeof chat.id === "string" && Array.isArray(chat.messages)) : [];
  } catch {
    return []; // private mode, quota or corrupted value
  }
}

function write(chats: VisitorChat[]) {
  try { localStorage.setItem(KEY, JSON.stringify(chats)); } catch { /* private mode or quota: history is best-effort */ }
}

/** Title = first visitor message, mentions shown as plain names. */
const titleOf = (messages: EricMessage[]) =>
  (messages.find((message) => message.kind === "admin")?.content ?? "Conversation").replace(/@\[([^\]]+)\]\([^)]+\)/g, "@$1").slice(0, 80);

export function saveVisitorChat(id: string, messages: EricMessage[]) {
  const chat: VisitorChat = { id, title: titleOf(messages), updatedAt: new Date().toISOString(), messages: messages.slice(-MAX_MESSAGES) };
  write([chat, ...readVisitorChats().filter((other) => other.id !== id)].slice(0, MAX_CHATS));
}

/** Visitor's 👍/👎 on Eric's answers, by message id, kept in the browser like the chats. */
export type AnswerFeedback = "up" | "down";
const FEEDBACK_KEY = "eric-public-feedback";

export function readFeedback(): Record<string, AnswerFeedback> {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(FEEDBACK_KEY) ?? "{}");
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed as Record<string, AnswerFeedback> : {};
  } catch {
    return {};
  }
}

export function saveFeedback(id: string, value: AnswerFeedback | null): Record<string, AnswerFeedback> {
  const next = { ...readFeedback() };
  if (value) next[id] = value;
  else delete next[id];
  try { localStorage.setItem(FEEDBACK_KEY, JSON.stringify(next)); } catch { /* private mode or quota: best-effort */ }
  return next;
}

export function deleteVisitorChat(id: string): VisitorChat[] {
  const chats = readVisitorChats().filter((chat) => chat.id !== id);
  write(chats);
  return chats;
}
