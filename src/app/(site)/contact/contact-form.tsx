"use client";

import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import type { z } from "zod";
import { sendContactMessage } from "@/app/actions/contact";
import { Field } from "@/components/forms/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { contactSchema } from "@/lib/validation";

type Values = z.infer<typeof contactSchema>;

export function ContactForm() {
  const [pending, start] = useTransition();
  const [sent, setSent] = useState(false);
  const form = useForm<Values>({ resolver: zodResolver(contactSchema), defaultValues: { name: "", email: "", phone: "", message: "" } });
  const e = form.formState.errors;

  if (sent) {
    return (
      <div role="status" className="space-y-3">
        <p className="text-lg font-semibold">Merci, votre message a bien été envoyé.</p>
        <p className="text-muted-foreground text-sm">Nous vous répondons par email au plus vite.</p>
        <Button variant="outline" onClick={() => { form.reset(); setSent(false); }}>Envoyer un autre message</Button>
      </div>
    );
  }

  return (
    <form
      noValidate
      className="grid gap-5 sm:grid-cols-2"
      onSubmit={form.handleSubmit((values) =>
        start(async () => {
          const result = await sendContactMessage(values);
          if (result.ok) setSent(true);
          else {
            for (const [field, message] of Object.entries(result.fieldErrors ?? {})) form.setError(field as keyof Values, { message });
            toast.error(result.error);
          }
        }),
      )}
    >
      <Field label="Nom" error={e.name?.message}><Input autoComplete="name" {...form.register("name")} /></Field>
      <Field label="Email" error={e.email?.message}><Input type="email" autoComplete="email" {...form.register("email")} /></Field>
      <Field label="Téléphone" optional className="sm:col-span-2" error={e.phone?.message}><Input type="tel" autoComplete="tel" {...form.register("phone")} /></Field>
      <Field label="Message" className="sm:col-span-2" error={e.message?.message}><Textarea rows={6} {...form.register("message")} /></Field>
      <div className="sm:col-span-2 sm:text-right">
        <Button type="submit" size="lg" disabled={pending}>{pending ? "Envoi…" : "Envoyer le message"}</Button>
      </div>
    </form>
  );
}
