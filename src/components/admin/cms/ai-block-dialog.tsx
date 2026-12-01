"use client";

import { useState, useTransition } from "react";
import { Check, Loader2, RotateCcw, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { generateBlocksWithAi } from "@/app/actions/admin-cms-ai";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { AI_BLOCK_TYPES, BLOCK_LABELS, type Block } from "@/lib/cms/schema";
import { cn } from "@/lib/utils";

const EXAMPLES = [
  "Une section qui présente notre offre mariage, ton chaleureux, avec un bouton vers le devis",
  "Trois avantages de louer plutôt qu'acheter son matériel de réception",
  "Un appel à l'action pour les entreprises qui organisent un séminaire",
  "Les étapes pour réserver une tente de réception",
];

/** Short plain-text preview of what a generated block says. */
function excerpt(block: Block) {
  const b = block as Record<string, unknown>;
  const list = (b.items ?? b.packages) as { title?: string; name?: string }[] | undefined;
  const text = String(b.text ?? b.body ?? "").replace(/[#*\-[\]()]/g, "").trim();
  return list?.length ? list.map((i) => i.title ?? i.name).join(" · ") : text.slice(0, 160);
}

export function AiBlockDialog({ open, onOpenChange, pageTitle, onInsert }: { open: boolean; onOpenChange: (open: boolean) => void; pageTitle: string; onInsert: (blocks: Block[]) => void }) {
  const [pending, start] = useTransition();
  const [prompt, setPrompt] = useState("");
  const [type, setType] = useState("");
  const [count, setCount] = useState(1);
  const [results, setResults] = useState<Block[]>([]);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [error, setError] = useState("");

  const generate = () =>
    start(async () => {
      setError("");
      const result = await generateBlocksWithAi({ prompt, type: type || null, count, pageTitle });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setResults(result.data.blocks);
      setPicked(new Set(result.data.blocks.map((b) => b.id)));
      if (result.data.dropped > 0) toast.info(`${result.data.dropped} bloc(s) mal formé(s) ont été écartés.`);
      if (result.data.costUsd) toast.info(`Coût OpenRouter : ${result.data.costUsd.toFixed(4)} $`);
    });

  const close = (o: boolean) => {
    onOpenChange(o);
    if (!o) { setResults([]); setError(""); }
  };
  const chosen = results.filter((b) => picked.has(b.id));

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><Sparkles className="text-brass-deep size-5" aria-hidden /> Générer des blocs avec l&apos;IA</DialogTitle>
          <DialogDescription>Décrivez la section voulue. Les blocs proposés sont ajoutés au brouillon : relisez-les et ajoutez les images avant de publier.</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="ai-prompt">Votre demande</Label>
            <Textarea id="ai-prompt" rows={4} maxLength={1500} value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="Ex. une section sur nos formules anniversaire, 3 formules, ton festif…" />
            <div className="flex flex-wrap gap-1.5">
              {EXAMPLES.map((ex) => (
                <button key={ex} type="button" onClick={() => setPrompt(ex)} className="hover:border-brass/60 hover:text-foreground text-muted-foreground rounded-full border bg-white px-2.5 py-1 text-xs transition-colors">
                  {ex.length > 48 ? `${ex.slice(0, 46)}…` : ex}
                </button>
              ))}
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-[1fr_8rem]">
            <div className="space-y-1.5">
              <Label htmlFor="ai-type">Type de bloc</Label>
              <select id="ai-type" value={type} onChange={(e) => setType(e.target.value)} className="border-input h-9 w-full rounded-md border bg-white px-2 text-sm">
                <option value="">Laisser l&apos;IA choisir</option>
                {AI_BLOCK_TYPES.map((t) => <option key={t} value={t}>{BLOCK_LABELS[t]}</option>)}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ai-count">Nombre</Label>
              <select id="ai-count" value={count} onChange={(e) => setCount(Number(e.target.value))} className="border-input h-9 w-full rounded-md border bg-white px-2 text-sm">
                {[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n} bloc{n > 1 ? "s" : ""}</option>)}
              </select>
            </div>
          </div>
          {error && <p className="text-destructive bg-destructive/5 rounded-md px-3 py-2 text-sm" role="alert">{error}</p>}

          {results.length > 0 && (
            <fieldset className="space-y-2">
              <legend className="mb-2 text-sm font-medium">Propositions — décochez celles à ne pas garder</legend>
              <ul className="max-h-72 space-y-2 overflow-y-auto">
                {results.map((b) => {
                  const on = picked.has(b.id);
                  return (
                    <li key={b.id}>
                      <label className={cn("flex cursor-pointer items-start gap-3 rounded-xl border bg-white p-3 transition-colors", on ? "border-brass/60 bg-linen/40" : "opacity-60")}>
                        <input type="checkbox" className="accent-brass mt-1" checked={on} onChange={() => setPicked((s) => { const n = new Set(s); if (on) n.delete(b.id); else n.add(b.id); return n; })} />
                        <span className="min-w-0">
                          <span className="text-muted-foreground block text-xs">{BLOCK_LABELS[b.type]}</span>
                          <span className="block text-sm font-semibold">{"title" in b && b.title ? b.title.replace(/\*/g, "") : "Sans titre"}</span>
                          <span className="text-muted-foreground line-clamp-2 text-xs leading-5">{excerpt(b)}</span>
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            </fieldset>
          )}
        </div>

        <DialogFooter className="gap-2">
          {results.length > 0 ? (
            <>
              <Button type="button" variant="outline" disabled={pending} onClick={generate}>{pending ? <Loader2 className="animate-spin" /> : <RotateCcw />} Régénérer</Button>
              <Button type="button" disabled={pending || chosen.length === 0} onClick={() => { onInsert(chosen); close(false); }}><Check /> Insérer {chosen.length} bloc{chosen.length > 1 ? "s" : ""}</Button>
            </>
          ) : (
            <Button type="button" disabled={pending || prompt.trim().length < 10} onClick={generate}>
              {pending ? <><Loader2 className="animate-spin" /> Génération…</> : <><Sparkles /> Générer</>}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
