"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useForm, type FieldValues, type Path, type UseFormReturn } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import type { z } from "zod";
import { requestPasswordReset, signIn, signUp, updatePassword } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { ActionResult } from "@/lib/errors";
import { emailOnlySchema, newPasswordSchema, signInSchema, signUpSchema } from "@/lib/validation";
import { Field } from "./field";

/** Applies server-side field errors to the form and shows the summary in a toast. */
function report<T extends FieldValues>(form: UseFormReturn<T>, result: ActionResult<unknown>) {
  if (result.ok) return true;
  for (const [field, message] of Object.entries(result.fieldErrors ?? {})) {
    form.setError(field as Path<T>, { message });
  }
  toast.error(result.error);
  return false;
}

export function SignInForm({ next }: { next?: string }) {
  const [pending, start] = useTransition();
  const form = useForm<z.infer<typeof signInSchema>>({ resolver: zodResolver(signInSchema), defaultValues: { email: "", password: "" } });
  const e = form.formState.errors;
  return (
    <form noValidate className="space-y-5" onSubmit={form.handleSubmit((values) => start(async () => { report(form, await signIn(values, next)); }))}>
      <Field label="Email" error={e.email?.message}><Input type="email" autoComplete="email" {...form.register("email")} /></Field>
      <Field label="Mot de passe" error={e.password?.message}><Input type="password" autoComplete="current-password" {...form.register("password")} /></Field>
      <div className="text-right text-sm"><Link href="/mot-de-passe-oublie" className="underline underline-offset-4">Mot de passe oublié ?</Link></div>
      <Button type="submit" size="lg" className="w-full" disabled={pending}>{pending ? "Connexion…" : "Se connecter"}</Button>
    </form>
  );
}

export function SignUpForm() {
  const [pending, start] = useTransition();
  const [sentTo, setSentTo] = useState<string | null>(null);
  const form = useForm<z.infer<typeof signUpSchema>>({
    resolver: zodResolver(signUpSchema),
    defaultValues: { first_name: "", last_name: "", email: "", password: "" },
  });
  const e = form.formState.errors;
  if (sentTo) {
    return (
      <div role="status" className="space-y-3">
        <p className="text-lg">Vérifiez votre boîte de réception</p>
        <p className="text-muted-foreground text-sm">Un lien de confirmation a été envoyé à {sentTo}. Cliquez dessus pour activer votre compte.</p>
      </div>
    );
  }
  return (
    <form
      noValidate
      className="space-y-5"
      onSubmit={form.handleSubmit((values) => start(async () => {
        const result = await signUp(values);
        if (report(form, result)) setSentTo(values.email);
      }))}
    >
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Prénom" error={e.first_name?.message}><Input autoComplete="given-name" {...form.register("first_name")} /></Field>
        <Field label="Nom" error={e.last_name?.message}><Input autoComplete="family-name" {...form.register("last_name")} /></Field>
      </div>
      <Field label="Email" error={e.email?.message}><Input type="email" autoComplete="email" {...form.register("email")} /></Field>
      <Field label="Mot de passe" hint="8 caractères minimum." error={e.password?.message}><Input type="password" autoComplete="new-password" {...form.register("password")} /></Field>
      <Button type="submit" size="lg" className="w-full" disabled={pending}>{pending ? "Création…" : "Créer mon compte"}</Button>
    </form>
  );
}

export function ForgotPasswordForm() {
  const [pending, start] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  const form = useForm<z.infer<typeof emailOnlySchema>>({ resolver: zodResolver(emailOnlySchema), defaultValues: { email: "" } });
  if (message) return <p role="status" className="text-sm">{message}</p>;
  return (
    <form
      noValidate
      className="space-y-5"
      onSubmit={form.handleSubmit((values) => start(async () => {
        const result = await requestPasswordReset(values);
        if (report(form, result) && result.ok) setMessage(result.message ?? null);
      }))}
    >
      <Field label="Email" error={form.formState.errors.email?.message}><Input type="email" autoComplete="email" {...form.register("email")} /></Field>
      <Button type="submit" size="lg" className="w-full" disabled={pending}>Envoyer le lien</Button>
    </form>
  );
}

export function NewPasswordForm() {
  const [pending, start] = useTransition();
  const form = useForm<z.infer<typeof newPasswordSchema>>({ resolver: zodResolver(newPasswordSchema), defaultValues: { password: "", confirm: "" } });
  const e = form.formState.errors;
  return (
    <form noValidate className="space-y-5" onSubmit={form.handleSubmit((values) => start(async () => { report(form, await updatePassword(values)); }))}>
      <Field label="Nouveau mot de passe" hint="8 caractères minimum." error={e.password?.message}><Input type="password" autoComplete="new-password" {...form.register("password")} /></Field>
      <Field label="Confirmation" error={e.confirm?.message}><Input type="password" autoComplete="new-password" {...form.register("confirm")} /></Field>
      <Button type="submit" size="lg" className="w-full" disabled={pending}>Enregistrer le mot de passe</Button>
    </form>
  );
}
