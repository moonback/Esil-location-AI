"use client";

import { useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import type { z } from "zod";
import { updateProfile } from "@/app/actions/profile";
import { Field } from "@/components/forms/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { profileSchema } from "@/lib/validation";

type Values = z.infer<typeof profileSchema>;

export function ProfileForm({ defaults }: { defaults: Values }) {
  const [pending, start] = useTransition();
  const form = useForm<Values>({ resolver: zodResolver(profileSchema), defaultValues: defaults });
  const e = form.formState.errors;
  return (
    <form
      noValidate
      className="grid gap-5 sm:grid-cols-2"
      onSubmit={form.handleSubmit((values) =>
        start(async () => {
          const result = await updateProfile(values);
          if (result.ok) toast.success(result.message);
          else toast.error(result.error);
        }),
      )}
    >
      <Field label="Prénom" error={e.first_name?.message}><Input autoComplete="given-name" {...form.register("first_name")} /></Field>
      <Field label="Nom" error={e.last_name?.message}><Input autoComplete="family-name" {...form.register("last_name")} /></Field>
      <Field label="Téléphone" optional error={e.phone?.message}><Input type="tel" autoComplete="tel" {...form.register("phone")} /></Field>
      <Field label="Société" optional error={e.company?.message}><Input autoComplete="organization" {...form.register("company")} /></Field>
      <Field label="Adresse" optional className="sm:col-span-2" error={e.address?.message}><Input autoComplete="street-address" {...form.register("address")} /></Field>
      <div className="sm:col-span-2">
        <Button type="submit" disabled={pending}>Enregistrer le profil</Button>
      </div>
    </form>
  );
}
