"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { createPage } from "@/app/actions/admin-cms";
import { Field } from "@/components/forms/field";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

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
