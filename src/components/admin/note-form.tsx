"use client";

import { useRef, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { ActionResult } from "@/lib/errors";

export function NoteForm({ action }: { action: (body: string) => Promise<ActionResult> }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [pending, start] = useTransition();
  return (
    <form
      className="space-y-2"
      onSubmit={(e) => {
        e.preventDefault();
        const body = ref.current?.value ?? "";
        start(async () => {
          const result = await action(body);
          if (!result.ok) toast.error(result.error);
          else {
            toast.success(result.message);
            if (ref.current) ref.current.value = "";
          }
        });
      }}
    >
      <label htmlFor="note" className="sr-only">Nouvelle note interne</label>
      <Textarea id="note" ref={ref} rows={3} placeholder="Ajouter une note interne…" maxLength={4000} />
      <Button type="submit" size="sm" variant="dark" disabled={pending}>Ajouter la note</Button>
    </form>
  );
}
