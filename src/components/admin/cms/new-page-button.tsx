"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Plus, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { createPage } from "@/app/actions/admin-cms";
import { generatePageWithAi } from "@/app/actions/admin-cms-ai";
import { Field } from "@/components/forms/field";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export function BlogCategoryForm({ action }: { action: (name: string) => Promise<{ ok: boolean; error?: string; message?: string }> }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [pending, start] = useTransition();
  return (
    <form
      className="flex gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const result = await action(name);
          if (!result.ok) return void toast.error(result.error);
          toast.success(result.message);
          setName("");
          router.refresh();
        });
      }}
    >
      <Input aria-label="Nouvelle catégorie" placeholder="Nouvelle catégorie" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
      <Button type="submit" variant="outline" disabled={pending || !name.trim()}><Plus /> Ajouter</Button>
    </form>
  );
}

const AI_TEXT = {
  page: {
    button: "Créer une page avec l'IA",
    intro: "Décrivez ce que vous voulez sur la page : l'IA compose les sections, leurs présentations et les animations. La page est enregistrée en brouillon, pour que vous la relisiez et ajoutiez vos images avant de publier.",
    prompt: "Ce que vous voulez sur cette page",
    hint: "Sujet, public, sections souhaitées, ton… Plus vous êtes précis, meilleur est le résultat.",
    placeholder: "Ex. une page Mariages avec une ouverture animée, nos services, le déroulement d'une location, nos avis clients et un appel à demander un devis.",
    title: "Titre de la page",
    titlePlaceholder: "Mariages",
    waiting: "Rédaction de la page… cela peut prendre jusqu'à une minute.",
    submit: "Générer la page",
    ideas: [
      "Une page Mariages : ambiance élégante, nos services clés (tables, chaises, vaisselle, décoration), le déroulement d'une location, les catégories du catalogue, les avis clients et un appel à demander un devis.",
      "Une page Séminaires d'entreprise : matériel pour conférences et cocktails, nos avantages pour les professionnels, des formules, la FAQ et un contact.",
      "Une page Anniversaires : ouverture animée et festive, nos produits phares, des idées de décoration et un appel à l'action.",
    ],
  },
  post: {
    button: "Écrire un article avec l'IA",
    intro: "Indiquez le sujet : l'IA rédige un article complet en un seul texte mis en forme (introduction, parties avec intertitres, listes, conclusion), avec son résumé et ses champs Google. L'article est enregistré en brouillon, pour que vous le relisiez et ajoutiez une image avant de publier.",
    prompt: "Sujet de l'article",
    hint: "Thème, lecteurs visés, points à aborder, mots-clés… Plus vous êtes précis, meilleur est l'article.",
    placeholder: "Ex. comment choisir la vaisselle et le nappage pour un mariage de 100 invités, avec la liste du matériel à prévoir.",
    title: "Titre de l'article",
    titlePlaceholder: "5 idées pour un mariage bohème",
    waiting: "Rédaction de l'article… cela peut prendre jusqu'à deux minutes avec l'image.",
    submit: "Rédiger l'article",
    ideas: [
      "Un article Mariage champêtre : choisir et installer tables, chaises, vaisselle et décoration pour une réception en extérieur, avec une checklist du matériel.",
      "Un article Séminaire réussi : les étapes pour organiser un séminaire d'entreprise, le matériel indispensable (sonorisation, mobilier, cocktail) et les erreurs à éviter.",
      "Un article Quand réserver : à quel moment louer son matériel avant un événement, estimer les quantités et préparer la restitution.",
    ],
  },
};

/** Writes a whole page or blog article (sections, presentations, animations) from a description, saved as a draft to review. */
export function AiPageButton({ kind = "page", categories = [] }: { kind?: "page" | "post"; categories?: { id: string; name: string }[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [prompt, setPrompt] = useState("");
  const [title, setTitle] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [cover, setCover] = useState(true);
  const [errors, setErrors] = useState<{ prompt?: string; title?: string }>({});
  const [pending, start] = useTransition();
  const t = AI_TEXT[kind];

  return (
    <Dialog open={open} onOpenChange={(o) => !pending && setOpen(o)}>
      <DialogTrigger asChild><Button variant="outline"><Sparkles className="text-brass-deep" /> {t.button}</Button></DialogTrigger>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{t.button}</DialogTitle>
          <DialogDescription>{t.intro}</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            setErrors({});
            start(async () => {
              const result = await generatePageWithAi({ kind, prompt, title, categoryId: categoryId || null, cover: kind === "post" && cover });
              if (!result.ok) {
                if (result.fieldErrors) setErrors(result.fieldErrors);
                else toast.error(result.error);
                return;
              }
              toast.success(result.message);
              if (result.data.costUsd) toast.info(`Coût OpenRouter : ${result.data.costUsd.toFixed(4)} $`);
              router.push(`/admin/pages/${result.data.id}`);
            });
          }}
        >
          <Field label={t.prompt} hint={t.hint} error={errors.prompt}>
            <Textarea rows={6} value={prompt} maxLength={3000} disabled={pending} onChange={(e) => setPrompt(e.target.value)} placeholder={t.placeholder} />
          </Field>
          {!prompt && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-muted-foreground text-xs">Exemples :</span>
              {t.ideas.map((idea) => <button key={idea} type="button" onClick={() => setPrompt(idea)} className="hover:border-brass hover:text-brass-deep min-h-8 rounded-full border px-3 py-1 text-xs transition-colors">{idea.split(" :")[0].replace(/^(Une page|Un article) /, "")}</button>)}
            </div>
          )}
          <Field label={t.title} optional hint="Laissez vide pour que l'IA le propose." error={errors.title}>
            <Input value={title} maxLength={160} disabled={pending} onChange={(e) => setTitle(e.target.value)} placeholder={t.titlePlaceholder} />
          </Field>
          {kind === "post" && categories.length > 0 && (
            <Field label="Catégorie" optional>
              <select value={categoryId} disabled={pending} onChange={(e) => setCategoryId(e.target.value)} className="border-input h-9 w-full rounded-md border bg-transparent px-3 text-sm">
                <option value="">Sans catégorie</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </Field>
          )}
          {kind === "post" && (
            <label className="flex min-h-9 cursor-pointer items-center gap-2 text-sm">
              <input type="checkbox" checked={cover} disabled={pending} onChange={(e) => setCover(e.target.checked)} className="accent-brass-deep size-4" />
              Générer une image de couverture <span className="text-muted-foreground text-xs">(ajoutée à la médiathèque, dossier Blog)</span>
            </label>
          )}
          <div className="flex flex-wrap items-center justify-end gap-2">
            {pending && <p className="text-muted-foreground mr-auto text-sm" role="status">{t.waiting}</p>}
            <Button type="button" variant="ghost" disabled={pending} onClick={() => setOpen(false)}>Annuler</Button>
            <Button type="submit" disabled={pending || prompt.trim().length < 20}><Sparkles /> {pending ? "Génération…" : t.submit}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function NewPageButton({ kind }: { kind: "page" | "post" }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const label = kind === "post" ? "Nouvel article" : "Nouvelle page";

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button><Plus /> {label}</Button></DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader><DialogTitle>{label}</DialogTitle></DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            start(async () => {
              const result = await createPage(kind, title);
              if (!result.ok) {
                setError(result.fieldErrors?.title ?? result.error);
                return;
              }
              toast.success(result.message);
              router.push(`/admin/pages/${result.data.id}`);
            });
          }}
        >
          <Field label="Titre" hint="L'adresse est créée à partir du titre ; vous pourrez la modifier." error={error}>
            <Input value={title} maxLength={160} onChange={(e) => setTitle(e.target.value)} placeholder={kind === "post" ? "5 idées pour un mariage bohème" : "Mariages"} />
          </Field>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Annuler</Button>
            <Button type="submit" disabled={pending}>{pending ? "Création…" : "Créer"}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
