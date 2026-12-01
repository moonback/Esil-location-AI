import type { Metadata } from "next";
import Link from "next/link";
import { ForgotPasswordForm } from "@/components/forms/auth-forms";

export const metadata: Metadata = { title: "Mot de passe oublié", robots: { index: false } };

export default function ForgotPasswordPage() {
  return (
    <>
      <h1 className="text-4xl">Mot de passe oublié</h1>
      <p className="text-muted-foreground mt-2 mb-8">Indiquez votre email : nous vous envoyons un lien pour choisir un nouveau mot de passe.</p>
      <ForgotPasswordForm />
      <p className="text-muted-foreground mt-8 text-sm">
        <Link href="/connexion" className="text-foreground underline underline-offset-4">Retour à la connexion</Link>
      </p>
    </>
  );
}
