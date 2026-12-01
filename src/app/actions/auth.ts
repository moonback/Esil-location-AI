"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { publicEnv } from "@/lib/env";
import { invalid, type ActionResult } from "@/lib/errors";
import { safeRedirectPath } from "@/lib/safe-redirect";
import { emailOnlySchema, newPasswordSchema, signInSchema, signUpSchema } from "@/lib/validation";


export async function signIn(input: unknown, next?: string): Promise<ActionResult> {
  const parsed = signInSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    return {
      ok: false,
      error: error.code === "email_not_confirmed" ? "Confirmez d'abord votre adresse email (lien reçu par email)." : "Email ou mot de passe incorrect.",
    };
  }
  redirect(safeRedirectPath(next));
}

export async function signUp(input: unknown): Promise<ActionResult<{ needsConfirmation: boolean }>> {
  const parsed = signUpSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const { email, password, first_name, last_name } = parsed.data;
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { first_name, last_name },
      emailRedirectTo: `${publicEnv.siteUrl}/auth/confirm?next=/compte`,
    },
  });
  if (error) {
    if (error.code === "weak_password") return { ok: false, error: "Mot de passe trop faible : choisissez-en un plus long." };
    if (error.code === "over_email_send_rate_limit") return { ok: false, error: "Trop de tentatives. Réessayez dans quelques minutes." };
    return { ok: false, error: "Inscription impossible. Vérifiez vos informations ou connectez-vous." };
  }
  if (data.session) redirect("/compte");
  return { ok: true, data: { needsConfirmation: true } };
}

export async function requestPasswordReset(input: unknown): Promise<ActionResult> {
  const parsed = emailOnlySchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${publicEnv.siteUrl}/auth/confirm?next=/nouveau-mot-de-passe`,
  });
  // Same answer whether the account exists or not.
  return { ok: true, data: undefined, message: "Si un compte existe pour cet email, un lien de réinitialisation vient d'être envoyé." };
}

export async function updatePassword(input: unknown): Promise<ActionResult> {
  const parsed = newPasswordSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Lien expiré : demandez un nouveau lien de réinitialisation." };
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    return { ok: false, error: error.code === "same_password" ? "Choisissez un mot de passe différent de l'actuel." : "Modification impossible. Réessayez." };
  }
  redirect("/compte");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}
