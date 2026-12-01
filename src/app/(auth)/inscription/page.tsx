import type { Metadata } from "next";
import Link from "next/link";
import { SignUpForm } from "@/components/forms/auth-forms";

export const metadata: Metadata = { title: "Créer un compte", robots: { index: false } };

export default function SignUpPage() {
  return (
    <>
      <h1 className="text-4xl">Créer un compte</h1>
      <p className="text-muted-foreground mt-2 mb-8">
        Suivez vos demandes, téléchargez vos devis et répondez-y en ligne. Vos demandes passées avec le même email y seront rattachées.
      </p>
      <SignUpForm />
      <p className="text-muted-foreground mt-8 text-sm">
        Déjà inscrit ? <Link href="/connexion" className="text-foreground underline underline-offset-4">Se connecter</Link>
      </p>
    </>
  );
}
