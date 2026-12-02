import type { ReactNode } from "react";
import type { Json } from "@/types/database";
import { sanitizeProductHtml } from "@/lib/sanitize-html";

const record = (value: Json | null | undefined): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
const text = (value: unknown) => (typeof value === "string" ? value : "");
const euro = (cents: unknown) => (typeof cents === "number" ? (cents > 0 ? `${(cents / 100).toFixed(2).replace(".", ",")} € TTC` : "Sur devis") : null);
// Product descriptions may hold sanitised HTML from the form: show them as plain text.
const plain = (value: unknown) => text(value).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();

export const ERIC_ACTION_LABEL: Record<string, string> = {
  create_quote_draft: "Créer un devis brouillon",
  confirm_rental: "Confirmer une location",
  create_product: "Créer un produit",
};

function Row({ label, children }: { label: string; children: ReactNode }) {
  if (children === null || children === undefined || children === "") return null;
  return (
    <div className="grid grid-cols-[8.5rem_minmax(0,1fr)] gap-3 py-2 text-sm">
      <dt className="text-muted-foreground text-xs leading-5">{label}</dt>
      <dd className="min-w-0 leading-5 break-words text-[#25221d]">{children}</dd>
    </div>
  );
}

/** Everything an admin needs to decide on an Eric proposal: what will be written, and to which record. */
export function EricProposalDetails({ actionType, summary, payload }: { actionType: string; summary: Json; payload?: Json | null }) {
  const s = record(summary);
  const p = record(payload);

  if (actionType === "create_product") {
    const features = Array.isArray(p.features) ? (p.features as { label?: string; value?: string }[]) : [];
    return (
      <div className="space-y-4">
        <dl className="divide-y divide-[#efebe3]">
          <Row label="Nom">{text(p.name) || text(s.reference)}</Row>
          <Row label="Catégorie">{text(s.category)}</Row>
          <Row label="Prix par jour">{euro(p.daily_price_cents ?? s.daily_price_cents)}</Row>
          <Row label="Stock">{String(p.stock_quantity ?? s.stock ?? "")}</Row>
          <Row label="Adresse (slug)">{text(p.slug) ? <code className="text-xs">{text(p.slug)}</code> : null}</Row>
          <Row label="Visibilité">{p.is_active === false ? "Masqué du site (à publier après ajout des photos)" : p.is_active === true ? "Publié" : null}</Row>
          <Row label="Description courte">{plain(p.short_description)}</Row>
          <Row label="Description">{text(p.description) ? (
            // Already sanitised by sanitizeProductHtml (p, h2, h3, ul, li, strong…) before being stored in the proposal.
            <div className="max-h-56 overflow-y-auto pr-1 text-[0.82rem] [&_h2]:mt-2 [&_h2]:font-semibold [&_h3]:mt-2 [&_h3]:font-medium [&_li]:ml-4 [&_li]:list-disc [&_p]:mt-1" dangerouslySetInnerHTML={{ __html: sanitizeProductHtml(text(p.description)) }} />
          ) : null}</Row>
        </dl>
        {text(p.seo_title) || text(p.seo_description) ? (
          <div className="rounded-lg bg-[#f6f2e9] px-3 py-2.5">
            <p className="text-muted-foreground mb-1 text-xs">Référencement (aperçu Google)</p>
            <p className="text-[0.95rem] leading-6 text-[#1a0dab]">{text(p.seo_title)}</p>
            <p className="text-xs leading-5 text-[#4d5156]">{text(p.seo_description)}</p>
            <dl className="mt-2 divide-y divide-[#e9e4da] border-t border-[#e9e4da]">
              <Row label="Mot-clé principal">{text(p.seo_focus_keyword)}</Row>
              <Row label="Mots-clés">{text(p.seo_keywords).split(/[\n,]+/).filter(Boolean).join(" · ")}</Row>
            </dl>
          </div>
        ) : null}
        {features.length ? (
          <div>
            <p className="text-muted-foreground mb-1.5 text-xs">Caractéristiques ({features.length})</p>
            <table className="w-full overflow-hidden rounded-lg text-sm ring-1 ring-[#e9e4da]">
              <tbody className="divide-y divide-[#efebe3]">
                {features.map((feature, index) => (
                  <tr key={index} className="even:bg-[#faf8f3]">
                    <th scope="row" className="text-muted-foreground w-2/5 px-3 py-1.5 text-left text-xs font-medium">{feature.label}</th>
                    <td className="px-3 py-1.5">{feature.value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <dl className="divide-y divide-[#efebe3]">
      <Row label="Référence">{text(s.reference)}</Row>
      <Row label="Client">{text(s.client)}</Row>
      <Row label="E-mail">{text(s.email)}</Row>
      <Row label="Période">{s.start_date ? `Du ${text(s.start_date)} au ${text(s.end_date)}` : null}</Row>
      <Row label={actionType === "confirm_rental" ? "Montant du devis" : "Montant estimé"}>{euro(s.total_cents ?? s.estimated_total_cents)}</Row>
      <Row label="Lignes de matériel">{s.item_count !== undefined ? String(s.item_count) : null}</Row>
      <Row label="Effet">{actionType === "confirm_rental" ? "Crée la location ; le stock est revérifié au moment de confirmer." : actionType === "create_quote_draft" ? "Crée un devis brouillon, non envoyé au client." : null}</Row>
    </dl>
  );
}
