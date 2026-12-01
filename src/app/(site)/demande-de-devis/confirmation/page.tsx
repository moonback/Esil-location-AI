import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Demande envoyée", robots: { index: false } };

export default async function ConfirmationPage({ searchParams }: { searchParams: Promise<{ numero?: string }> }) {
  const { numero } = await searchParams;
  const number = numero && /^DEM-\d{4}-\d{6}$/.test(numero) ? numero : null;
  return (
    <div className="mx-auto max-w-3xl px-4 py-20 sm:px-6">
      <div className="border-t-brass rounded-lg border border-t-4 bg-white p-10 sm:p-14">
        <h1 className="text-4xl">Demande envoyée</h1>
        {number && (
          <p className="mt-6 text-lg">
            Numéro de demande : <strong className="font-medium">{number}</strong>
          </p>
        )}
        <p className="text-muted-foreground mt-4 leading-relaxed">
          Conservez ce numéro pour toute question. Nous étudions votre demande et vous transmettons un devis
          détaillé par email. Votre demande ne constitue pas une réservation : le matériel est réservé à
          l&apos;acceptation du devis. Créez un compte avec la même adresse email pour la suivre en ligne.
        </p>
        <div className="mt-10 flex flex-wrap gap-3">
          <Button asChild><Link href="/compte/demandes">Suivre mes demandes</Link></Button>
          <Button asChild variant="outline"><Link href="/catalogue">Retour au catalogue</Link></Button>
        </div>
      </div>
    </div>
  );
}
