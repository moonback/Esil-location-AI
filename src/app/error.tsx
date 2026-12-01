"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="grid min-h-[60vh] place-items-center px-6 text-center">
      <div>
        <h1 className="text-3xl">Une erreur est survenue</h1>
        <p className="text-muted-foreground mt-3">Le service est momentanément indisponible. Réessayez dans un instant.</p>
        <div className="mt-8 flex justify-center gap-3">
          <Button onClick={reset}>Réessayer</Button>
          <Button asChild variant="outline"><Link href="/">Accueil</Link></Button>
        </div>
      </div>
    </main>
  );
}
