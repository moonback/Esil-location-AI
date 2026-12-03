"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Pencil, Search, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { useEricChat } from "@/components/eric/use-eric-chat";

/** Past written conversations: search (titles and messages), open, rename inline, delete after an inline confirmation. */
export function EricChatHistory({ chat }: { chat: ReturnType<typeof useEricChat> }) {
  const [term, setTerm] = useState(chat.search);
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [confirming, setConfirming] = useState<string | null>(null);
  const editRef = useRef<HTMLInputElement>(null);
  const { showHistory } = chat;

  // Debounced so each keystroke does not query the server.
  useEffect(() => {
    if (term === chat.search) return;
    const timer = window.setTimeout(() => void showHistory(term), 250);
    return () => window.clearTimeout(timer);
  }, [term, chat.search, showHistory]);

  useEffect(() => { if (editing) editRef.current?.select(); }, [editing]);

  const save = async (id: string) => {
    await chat.rename(id, draft);
    setEditing(null);
  };
  const date = (iso: string) => new Date(iso).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" });
  const items = chat.history ?? [];

  return (
    <div className="space-y-3">
      <div className="relative">
        <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2" aria-hidden />
        <Input type="search" value={term} onChange={(event) => setTerm(event.target.value)} placeholder="Rechercher dans les conversations…" aria-label="Rechercher dans les conversations" className="pl-8 text-base sm:text-sm" maxLength={100} />
      </div>
      {items.length ? (
        <ul className="space-y-1" aria-label="Conversations précédentes">
          {items.map((item) => (
            <li key={item.id} className={cn("group flex items-center gap-1 rounded-lg pr-1 transition-colors duration-150 [@media(hover:hover)]:hover:bg-muted", item.id === chat.sessionId && "bg-muted")}>
              {editing === item.id ? (
                <form className="flex flex-1 items-center gap-1 py-1 pl-1" onSubmit={(event) => { event.preventDefault(); void save(item.id); }}>
                  <Input
                    ref={editRef}
                    value={draft}
                    onChange={(event) => setDraft(event.target.value)}
                    onKeyDown={(event) => {
                      // Escape cancels the rename without minimising the panel.
                      if (event.key === "Escape") { event.stopPropagation(); setEditing(null); }
                    }}
                    maxLength={120}
                    aria-label="Nouveau titre (vide = premier message)"
                    className="h-8 text-base sm:text-sm"
                  />
                  <Button type="submit" variant="ghost" size="icon" className="size-8" aria-label="Enregistrer le titre"><Check /></Button>
                  <Button type="button" variant="ghost" size="icon" className="size-8" aria-label="Annuler" onClick={() => setEditing(null)}><X /></Button>
                </form>
              ) : confirming === item.id ? (
                <div className="flex flex-1 items-center gap-2 py-1.5 pl-3 text-sm" role="alert">
                  <span className="min-w-0 flex-1 truncate">Supprimer « {item.preview} » ?</span>
                  <Button type="button" variant="destructive" size="sm" onClick={() => { setConfirming(null); void chat.remove(item.id); }}>Supprimer</Button>
                  <Button type="button" variant="ghost" size="sm" onClick={() => setConfirming(null)}>Annuler</Button>
                </div>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => void chat.open(item.id)}
                    aria-current={item.id === chat.sessionId ? "true" : undefined}
                    className="focus-visible:ring-brass min-w-0 flex-1 rounded-lg px-3 py-2 text-left text-sm focus-visible:ring-2 focus-visible:outline-none"
                  >
                    <span className={cn("block truncate", item.title && "font-medium")}>{item.preview}</span>
                    <span className="text-muted-foreground text-xs">{date(item.started_at)}</span>
                  </button>
                  <Button type="button" variant="ghost" size="icon" className="size-8 shrink-0" aria-label={`Renommer « ${item.preview} »`} onClick={() => { setDraft(item.title ?? ""); setEditing(item.id); }}><Pencil /></Button>
                  <Button type="button" variant="ghost" size="icon" className="size-8 shrink-0 text-red-700" aria-label={`Supprimer « ${item.preview} »`} onClick={() => setConfirming(item.id)}><Trash2 /></Button>
                </>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-muted-foreground text-sm">{chat.search ? `Aucune conversation ne contient « ${chat.search} ».` : "Aucune conversation écrite pour l'instant."}</p>
      )}
    </div>
  );
}
