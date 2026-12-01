import type { Metadata } from "next";
import Link from "next/link";
import { SignInForm } from "@/components/forms/auth-forms";

export const metadata: Metadata = { title: "Connexion", robots: { index: false } };

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ next?: string; erreur?: string }> }) {
  const { next, erreur } = await searchParams;
  return (
    <>
      <h1 className="text-4xl">Connexion</h1>
      <p className="text-muted-foreground mt-2 mb-8">Accédez à vos demandes et à vos devis.</p>
      {erreur === "lien" && (
        <p role="alert" className="text-destructive mb-6 text-sm">Ce lien est invalide ou a expiré. Connectez-vous ou demandez un nouveau lien.</p>
      )}
      <SignInForm next={next} />
      <p className="text-muted-foreground mt-8 text-sm">
        Pas encore de compte ? <Link href="/inscription" className="text-foreground underline underline-offset-4">Créer un compte</Link>
      </p>
    </>
  );
}
