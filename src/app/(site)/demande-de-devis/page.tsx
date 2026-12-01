import type { Metadata } from "next";
import { PageHero } from "@/components/site/page-hero";
import { getCurrentUser } from "@/lib/auth";
import { QuoteRequestForm } from "./quote-request-form";

export const metadata: Metadata = {
  title: "Demande de devis",
  description: "Envoyez votre demande de devis de location de matériel événementiel.",
  robots: { index: false },
};

export default async function QuoteRequestPage() {
  const session = await getCurrentUser();
  const p = session?.profile;
  return (
    <>
      <PageHero
        title="Demande de devis"
        subtitle="Gratuit et sans engagement : une demande ne réserve pas le matériel. Vous recevez un devis détaillé à accepter en ligne."
        crumbs={[{ href: "/panier", label: "Panier" }, { href: "/demande-de-devis", label: "Demande de devis" }]}
      />
      <div className="mx-auto max-w-5xl px-4 pb-12 sm:px-6">
        <QuoteRequestForm
          signedIn={!!session}
          defaults={{
            first_name: p?.first_name ?? "",
            last_name: p?.last_name ?? "",
            email: p?.email ?? "",
            phone: p?.phone ?? "",
            event_type: "",
            event_street: "",
            event_postcode: "",
            event_city: "",
            delivery_mode: "delivery",
            delivery_street: "",
            delivery_postcode: "",
            delivery_city: "",
            delivery_time: "",
            return_time: "",
            access_floor: "",
            access_lift: "",
            access_easy: false,
            access_wide_door: false,
            access_stairs: false,
            comment: "",
          }}
        />
      </div>
    </>
  );
}
