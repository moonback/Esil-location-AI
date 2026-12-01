import "server-only";

import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import type { EricToolName } from "@/lib/eric/config";
import { findGuide } from "@/lib/eric/guides";
import { plainText } from "@/lib/seo/audit";

type Db = SupabaseClient<Database>;

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date attendue au format AAAA-MM-JJ.");
const argsSchemas = {
  chercher_produit: z.object({ requete: z.string().trim().min(2).max(80) }),
  fiche_produit: z.object({ slug: z.string().trim().min(1).max(160) }),
  disponibilite: z.object({ slug: z.string().trim().min(1).max(160), debut: isoDate, fin: isoDate }),
  resume_tableau_de_bord: z.object({}),
  guide_admin: z.object({ sujet: z.string().trim().max(120).optional() }),
  etat_seo: z.object({}),
} satisfies Record<EricToolName, z.ZodType>;

const euros = (cents: number) => `${(cents / 100).toFixed(2).replace(".", ",")} €`;

/** Runs one read-only tool. Returns a small JSON payload meant to be spoken; errors are returned, not thrown. */
export async function runEricTool(db: Db, name: EricToolName, rawArgs: unknown): Promise<Record<string, unknown>> {
  const parsed = argsSchemas[name].safeParse(rawArgs ?? {});
  if (!parsed.success) return { erreur: `Paramètres invalides : ${parsed.error.issues[0]?.message ?? "format inattendu"}.` };
  const args = parsed.data as Record<string, string | undefined>;

  switch (name) {
    case "chercher_produit": {
      // Escape LIKE wildcards: the query comes from speech, not from a trusted source.
      const pattern = `%${args.requete!.replace(/[%_\\]/g, (c) => `\\${c}`)}%`;
      const { data, error } = await db.from("products")
        .select("name, slug, stock_quantity, daily_price_cents, is_active, categories(name)")
        .ilike("name", pattern)
        .order("is_active", { ascending: false })
        .limit(6);
      if (error) return { erreur: "Recherche impossible pour le moment." };
      if (!data.length) return { resultats: [], message: `Aucun produit ne contient « ${args.requete} ».` };
      return {
        resultats: data.map((product) => ({
          nom: product.name,
          slug: product.slug,
          categorie: (Array.isArray(product.categories) ? product.categories[0] : product.categories)?.name ?? null,
          stock: product.stock_quantity,
          prixParJour: product.daily_price_cents > 0 ? euros(product.daily_price_cents) : "sur devis",
          visibleSurLeSite: product.is_active,
        })),
      };
    }
    case "fiche_produit": {
      const { data } = await db.from("products")
        .select("name, slug, short_description, description, features, stock_quantity, daily_price_cents, is_active, categories(name)")
        .eq("slug", args.slug!)
        .maybeSingle();
      if (!data) return { erreur: `Aucune fiche avec le slug « ${args.slug} ».` };
      return {
        nom: data.name,
        categorie: (Array.isArray(data.categories) ? data.categories[0] : data.categories)?.name ?? null,
        stock: data.stock_quantity,
        prixParJour: data.daily_price_cents > 0 ? euros(data.daily_price_cents) : "sur devis",
        visibleSurLeSite: data.is_active,
        caracteristiques: Array.isArray(data.features) ? data.features.slice(0, 20) : [],
        description: (plainText(data.short_description) + " " + plainText(data.description)).trim().slice(0, 1500),
      };
    }
    case "disponibilite": {
      if (args.fin! < args.debut!) return { erreur: "La date de fin précède la date de début." };
      const { data: product } = await db.from("products").select("id, name").eq("slug", args.slug!).maybeSingle();
      if (!product) return { erreur: `Aucune fiche avec le slug « ${args.slug} ».` };
      const { data, error } = await db.rpc("product_availability", { p_product_ids: [product.id], p_start: args.debut!, p_end: args.fin! });
      if (error || !data?.[0]) return { erreur: "Disponibilité impossible à calculer pour cette période." };
      return { produit: product.name, du: args.debut, au: args.fin, stockTotal: data[0].stock_quantity, disponibles: data[0].available };
    }
    case "resume_tableau_de_bord": {
      const [pending, accepted, messages] = await Promise.all([
        db.from("quote_requests").select("id", { count: "exact", head: true }).eq("status", "pending"),
        db.from("quotes").select("id, rentals(id)").eq("status", "accepted"),
        db.from("contact_messages").select("id", { count: "exact", head: true }).eq("is_read", false),
      ]);
      return {
        demandesEnAttente: pending.count ?? 0,
        devisAcceptesAConfirmer: (accepted.data ?? []).filter((quote) => !quote.rentals || (Array.isArray(quote.rentals) && quote.rentals.length === 0)).length,
        messagesNonLus: messages.count ?? 0,
      };
    }
    case "guide_admin":
      return findGuide(args.sujet);
    case "etat_seo": {
      const [{ data: run }, { count: pending }] = await Promise.all([
        db.from("seo_runs").select("id, created_at").eq("status", "completed").order("created_at", { ascending: false }).limit(1).maybeSingle(),
        db.from("seo_proposals").select("id", { count: "exact", head: true }).eq("status", "pending"),
      ]);
      if (!run) return { message: "Aucun audit SEO terminé pour l'instant.", propositionsEnAttente: pending ?? 0 };
      const { data: audits } = await db.from("seo_page_audits").select("score").eq("run_id", run.id);
      const scores = (audits ?? []).map((audit) => audit.score);
      return {
        dernierAudit: run.created_at.slice(0, 10),
        fichesAuditees: scores.length,
        scoreMoyen: scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null,
        fichesAAmeliorer: scores.filter((score) => score < 100).length,
        propositionsEnAttente: pending ?? 0,
      };
    }
  }
}
