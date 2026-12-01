import Link from "next/link";
import { Emblem } from "@/components/site/logo";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="bg-ink text-paper grid min-h-screen place-items-center px-6 text-center">
      <div>
        <Emblem className="mx-auto size-16" />
        <h1 className="mt-6 text-4xl">Page introuvable</h1>
        <p className="text-paper/70 mt-3">Ce lien n&apos;existe pas ou plus. Le produit a peut-être été retiré du catalogue.</p>
        <div className="mt-8 flex justify-center gap-3">
          <Button asChild><Link href="/catalogue">Voir le catalogue</Link></Button>
          <Button asChild variant="light"><Link href="/">Accueil</Link></Button>
        </div>
      </div>
    </main>
  );
}
