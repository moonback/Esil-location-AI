import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { NewPasswordForm } from "@/components/forms/auth-forms";
import { getCurrentUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Nouveau mot de passe", robots: { index: false } };

export default async function NewPasswordPage() {
  // The recovery link opens a session through /auth/confirm before landing here.
  if (!(await getCurrentUser())) redirect("/mot-de-passe-oublie");
  return (
    <>
      <h1 className="text-4xl">Nouveau mot de passe</h1>
      <p className="text-muted-foreground mt-2 mb-8">Choisissez votre nouveau mot de passe.</p>
      <NewPasswordForm />
    </>
  );
}
