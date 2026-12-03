import "server-only";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { ERIC_ADMIN_PAGES, type EricAdminPage, type EricToolName } from "@/lib/eric/config";
import { findGuide } from "@/lib/eric/guides";
import { categoryTree } from "@/lib/categories";
import { plainText } from "@/lib/seo/audit";
import { searchProductsSemantically } from "@/lib/products/semantic-search";
import { rankByTerms, searchTerms } from "@/lib/products/text-search";
import { rentalDays } from "@/lib/pricing";
import { eventNotesSchema } from "@/lib/eric/event-brief";
import { slugify } from "@/lib/slug";
import { searchTheWeb } from "@/lib/eric/web-search";
import { generateProductCopy } from "@/lib/eric/product-copy";
import { productSchema } from "@/lib/validation";

type Db = SupabaseClient<Database>;
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date attendue au format AAAA-MM-JJ.");
const argsSchemas = {
  chercher_produit: z.object({ requete: z.string().trim().min(2).max(80) }),
  lister_produits: z.object({ categorie: z.string().trim().min(1).max(160).optional(), inclure_inactifs: z.boolean().default(true), page: z.coerce.number().int().min(1).max(200).default(1) }),
  fiche_produit: z.object({ slug: z.string().trim().min(1).max(160) }),
  lister_categories: z.object({}),
  naviguer_site: z.object({ destination: z.enum(["accueil","catalogue","categories","categorie","contact","produit"]), slug: z.string().trim().min(1).max(160).optional() }),
  naviguer_backoffice: z.object({ section: z.enum(Object.keys(ERIC_ADMIN_PAGES) as [EricAdminPage, ...EricAdminPage[]]), reference: z.string().trim().min(1).max(160).optional() }),
  disponibilite: z.object({
    slug: z.string().trim().min(1).max(160).optional(), debut: isoDate, fin: isoDate, quantite: z.coerce.number().int().min(1).max(10_000).default(1),
    produits: z.array(z.object({ slug: z.string().trim().min(1).max(160), quantite: z.coerce.number().int().min(1).max(10_000).default(1) })).min(1).max(10).optional(),
  }).refine((value) => value.slug || value.produits, "Indique slug ou produits."),
  infos_pratiques: z.object({ sujet: z.string().trim().max(120).optional() }),
  dates_du_panier: z.object({ debut: isoDate, fin: isoDate }),
  // Loose on purpose: each field is checked by eventNotesSchema below, so one bad field does not drop the others.
  noter_evenement: z.record(z.string(), z.unknown()),
  ajouter_au_panier: z.object({ slug: z.string().trim().min(1).max(160), quantite: z.coerce.number().int().min(1).max(1000).default(1) }),
  resume_tableau_de_bord: z.object({}),
  guide_admin: z.object({ sujet: z.string().trim().max(120).optional() }),
  etat_seo: z.object({}),
  rechercher_demande: z.object({ requete: z.string().trim().max(100).optional(), statut: z.enum(["pending","in_review","quoted","accepted","declined","rejected","confirmed","cancelled"]).optional() }),
  rechercher_devis: z.object({ requete: z.string().trim().max(100).optional(), statut: z.enum(["draft","sent","accepted","refused","cancelled"]).optional() }),
  rechercher_location: z.object({ requete: z.string().trim().max(100).optional(), statut: z.enum(["confirmed","preparing","delivered","returned","closed","cancelled"]).optional() }),
  planning_locations: z.object({ debut: isoDate, fin: isoDate }),
  historique_stock: z.object({ slug: z.string().trim().min(1).max(160).optional() }),
  rechercher_page: z.object({ requete: z.string().trim().min(2).max(100).optional() }),
  resume_activite: z.object({}),
  preparer_devis_brouillon: z.object({ numero_demande: z.string().trim().min(3).max(40) }),
  proposer_confirmation_location: z.object({ numero_devis: z.string().trim().min(3).max(40) }),
  rechercher_internet: z.object({ requete: z.string().trim().min(2).max(200) }),
  proposer_nouveau_produit: z.object({
    nom: z.string().trim().min(2).max(160), categorie: z.string().trim().min(1).max(160),
    description_courte: z.string().trim().max(300).default(""), description: z.string().trim().max(5000).default(""),
    caracteristiques: z.array(z.object({ label: z.string().trim().min(1).max(80), value: z.string().trim().min(1).max(200) })).max(30).default([]),
    prix_par_jour_euros: z.coerce.number().min(0).max(1_000_000).default(0), stock: z.coerce.number().int().min(0).max(100_000).default(0),
  }),
} satisfies Record<EricToolName, z.ZodType>;
// Tous les montants du site (catalogue, demandes, devis) sont TTC.
const euros = (cents: number) => `${(cents / 100).toFixed(2).replace(".", ",")} € TTC`;
const fullName = (first: string, last: string) => [first,last].filter(Boolean).join(" ");
const cleanLike = (value: string) => value.replace(/[^\p{L}\p{N}@ -]/gu, " ").trim();

/** Executes read-only lookups and creates inert approval proposals; it never performs business writes. */
export async function runEricTool(db: Db, name: EricToolName, rawArgs: unknown, context?: { adminId: string; sessionId: string }): Promise<Record<string, unknown>> {
  const parsed = argsSchemas[name].safeParse(rawArgs ?? {});
  if (!parsed.success) return { erreur: `Paramètres invalides : ${parsed.error.issues[0]?.message ?? "format inattendu"}.` };
  const args = parsed.data as Record<string,string|undefined>;
  switch (name) {
    case "chercher_produit": {
      try {
        const products = await searchProductsSemantically(db, args.requete!, 12);
        return {
          modeRecherche: "vectorielle + textuelle",
          resultats: products.map((product) => ({
            nom: product.name,
            slug: product.slug,
            categorie: product.category_name,
            pertinence: Math.round(product.relevance * 100),
            stock: product.stock_quantity,
            prixParJour: product.daily_price_cents > 0 ? euros(product.daily_price_cents) : "sur devis",
            visibleSurLeSite: product.is_active,
            resume: plainText(product.short_description ?? product.description ?? "").slice(0, 350),
          })),
          conseil: "Ce sont les meilleurs résultats, pas tout le catalogue : pour un inventaire complet, utilise lister_produits. La pertinence ne garantit pas la disponibilité : utilise disponibilite pour les dates demandées.",
        };
      } catch {
        // Semantic search unavailable (embedding API down, or migration 054 not applied yet for visitors): match each keyword, not the whole sentence.
        // shortcut: ilike is accent-sensitive ("eclairage" misses "éclairage"); use unaccent in SQL if visitors type without accents.
        const terms = searchTerms(args.requete!);
        if (!terms.length) return { modeRecherche: "mots-clés (secours)", resultats: [], conseil: "Aucun mot-clé exploitable : relance avec un nom de matériel (ex. « enceinte »)." };
        const { data, error } = await db.from("products")
          .select("name,slug,short_description,description,stock_quantity,daily_price_cents,is_active,categories(name)")
          .or(terms.flatMap((term) => [`name.ilike.%${term}%`, `short_description.ilike.%${term}%`, `description.ilike.%${term}%`]).join(","))
          .order("is_active", { ascending: false }).limit(300);
        if (error) return { erreur: "Recherche du catalogue impossible pour le moment." };
        const ranked = rankByTerms(data ?? [], terms, (product) => ({ name: product.name, text: `${product.short_description ?? ""} ${product.description ?? ""}` })).slice(0, 12);
        return {
          modeRecherche: "mots-clés (secours)",
          motsCles: terms,
          resultats: ranked.map((product) => ({
            nom: product.name, slug: product.slug,
            categorie: (Array.isArray(product.categories) ? product.categories[0] : product.categories)?.name ?? null,
            stock: product.stock_quantity,
            prixParJour: product.daily_price_cents > 0 ? euros(product.daily_price_cents) : "sur devis",
            visibleSurLeSite: product.is_active,
            resume: plainText(product.short_description ?? product.description ?? "").slice(0, 350),
          })),
          conseil: "Résultats classés par nombre de mots-clés trouvés. Si rien ne convient, relance avec un autre nom de matériel (un appel par poste).",
        };
      }
    }
    case "lister_produits": {
      const { categorie, inclure_inactifs, page } = parsed.data as z.infer<typeof argsSchemas.lister_produits>;
      const PAGE_SIZE = 50;
      let q = db.from("products")
        .select("name,slug,stock_quantity,daily_price_cents,is_active,categories(name)", { count: "exact" })
        .order("name").range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
      if (!inclure_inactifs) q = q.eq("is_active", true);
      if (categorie) {
        // All categories, active or not: an admin assistant must see products filed under a hidden sub-category too.
        const { data: cats, error: catError } = await db.from("categories").select("id,name,slug,parent_id,sort_order");
        if (catError) return { erreur: "Lecture des catégories impossible pour le moment." };
        const tree = categoryTree(cats ?? []);
        const root = tree.bySlug(categorie);
        if (!root) return { erreur: `Catégorie « ${categorie} » introuvable. Appelle lister_categories pour obtenir les slugs exacts.` };
        q = q.in("category_id", tree.descendantIds(root.id));
      }
      const { data, error, count } = await q;
      if (error) return { erreur: "Lecture du catalogue impossible pour le moment." };
      const total = count ?? 0;
      const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
      return {
        total, page, pages,
        produits: (data ?? []).map((product) => ({
          nom: product.name, slug: product.slug,
          categorie: (Array.isArray(product.categories) ? product.categories[0] : product.categories)?.name ?? null,
          stock: product.stock_quantity,
          prixParJour: product.daily_price_cents > 0 ? euros(product.daily_price_cents) : "sur devis",
          visibleSurLeSite: product.is_active,
        })),
        suite: page < pages ? `Il reste des produits : rappelle lister_produits avec page ${page + 1}.` : "Liste complète.",
      };
    }
    case "fiche_produit": {
      // Admin-only assistant: hidden products are readable too, but only published ones are opened on the site.
      const {data}=await db.from("products").select("name,slug,short_description,description,features,stock_quantity,daily_price_cents,is_active,categories(name)").eq("slug",args.slug!).maybeSingle();
      if(!data)return {erreur:"Produit introuvable."};
      const lien=`/produits/${encodeURIComponent(data.slug)}`;
      return {nom:data.name,categorie:(Array.isArray(data.categories)?data.categories[0]:data.categories)?.name??null,stock:data.stock_quantity,prixParJour:data.daily_price_cents>0?euros(data.daily_price_cents):"sur devis",visibleSurLeSite:data.is_active,caracteristiques:Array.isArray(data.features)?data.features.slice(0,20):[],description:(plainText(data.short_description)+" "+plainText(data.description)).trim().slice(0,1500),...(data.is_active?{lienFiche:lien,navigateTo:lien}:{remarque:"Produit masqué du site : sa fiche publique n'est pas accessible."})};
    }
    case "lister_categories": {
      const { data, error } = await db.from("categories")
        .select("id,name,slug,description,parent_id,sort_order")
        .eq("is_active", true).order("sort_order").order("name");
      if (error) return { erreur: "Lecture des catégories impossible pour le moment." };
      const tree = categoryTree(data ?? []);
      return {
        categories: tree.list.map((category) => ({
          nom: category.name,
          slug: category.slug,
          description: category.description,
          parent: category.parent_id ? tree.list.find((item) => item.id === category.parent_id)?.name ?? null : null,
          niveau: tree.ancestors(category.id).length,
          lien: `/catalogue?categorie=${encodeURIComponent(category.slug)}`,
        })),
        nombre: tree.list.length,
        lienCatalogue: "/categories",
      };
    }
    case "naviguer_site": {
      const routes: Record<string, string> = {
        accueil: "/", catalogue: "/catalogue", categories: "/categories", contact: "/contact",
      };
      if (args.destination === "categorie") {
        if (!args.slug) return { erreur: "Indique le slug de la catégorie à ouvrir." };
        const { data, error } = await db.from("categories").select("name,slug")
          .eq("slug", args.slug).eq("is_active", true).maybeSingle();
        if (error || !data) return { erreur: "Cette catégorie n'existe pas ou n'est pas publiée." };
        return { page: data.name, navigateTo: `/catalogue?categorie=${encodeURIComponent(data.slug)}`, message: `Ouverture de la catégorie « ${data.name} ».` };
      }
      if (args.destination === "produit") {
        if (!args.slug) return { erreur: "Indique le slug du produit à ouvrir." };
        const { data, error } = await db.from("products").select("name,slug")
          .eq("slug", args.slug).eq("is_active", true).maybeSingle();
        if (error || !data) return { erreur: "Cette fiche produit n'existe pas ou n'est pas publiée." };
        return { page: data.name, navigateTo: `/produits/${encodeURIComponent(data.slug)}`, message: `Ouverture de la fiche produit « ${data.name} ».` };
      }
      const navigateTo = routes[args.destination!];
      if (!navigateTo) return { erreur: "Cette destination n'est pas autorisée." };
      return { destination: args.destination, navigateTo, message: "Ouverture de la page demandée." };
    }
    case "naviguer_backoffice": {
      const section = args.section as EricAdminPage;
      const base = ERIC_ADMIN_PAGES[section];
      if (!args.reference) return { section, navigateTo: base, message: "Ouverture de la section demandée." };
      const ref = args.reference;
      const lookup = section === "demandes" ? db.from("quote_requests").select("id").eq("request_number", ref)
        : section === "devis" ? db.from("quotes").select("id").eq("quote_number", ref)
        : section === "locations" ? db.from("rentals").select("id").eq("rental_number", ref)
        : section === "produits" ? db.from("products").select("id").eq("slug", ref)
        : section === "pages" || section === "blog" ? db.from("pages").select("id").eq("slug", ref).eq("kind", section === "blog" ? "post" : "page")
        : null;
      if (!lookup) return { erreur: "Cette section ne s'ouvre pas sur une fiche : rappelle l'outil sans référence." };
      const { data, error } = await lookup.maybeSingle();
      if (error || !data) return { erreur: `Référence « ${ref} » introuvable dans ${section}.` };
      const detailBase = section === "blog" ? ERIC_ADMIN_PAGES.pages : base;
      return { section, reference: ref, navigateTo: `${detailBase}/${data.id}`, message: `Ouverture de la fiche ${ref}.` };
    }
    case "dates_du_panier": {
      // Same rules as the cart's own date picker: not in the past, both bounds inclusive, 366 days at most.
      const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" });
      if (args.debut! < today) return { erreur: "La date de début est passée : demande au visiteur une date à venir." };
      if (rentalDays(args.debut!, args.fin!) === null) return { erreur: "Période invalide : la fin doit suivre le début, sur 366 jours au plus." };
      return { datesEnregistrees: true, du: args.debut, au: args.fin, cartPeriod: { startDate: args.debut, endDate: args.fin } };
    }
    case "noter_evenement": {
      const raw = parsed.data as Record<string, unknown>;
      const fields = { type: raw.type, guests: raw.invites, date: raw.date, place: raw.interieur_exterieur, venue: raw.lieu, schedule: raw.horaires, mood: raw.ambiance, moments: raw.moments_cles, constraints: raw.contraintes, budget: raw.budget };
      const evenement: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(fields)) {
        const field = eventNotesSchema.shape[key as keyof typeof fields].safeParse(value);
        if (value !== undefined && field.success && field.data !== undefined) evenement[key] = field.data;
      }
      return Object.keys(evenement).length ? { noteEnregistree: true, evenement } : { erreur: "Aucun détail valide à noter." };
    }
    case "infos_pratiques": {
      const terms = args.sujet ? searchTerms(args.sujet) : [];
      // Explicit columns only: siret, VAT number and the admin notification address never reach the model.
      const [{ data: company }, { data: faq, error: faqError }] = await Promise.all([
        db.from("company_settings").select("company_name,city,phone,email,delivery_fee_cents,rental_terms,quote_validity_days").eq("id", 1).maybeSingle(),
        db.from("faq_items").select("theme,question,answer").eq("is_active", true).order("theme").order("sort_order").limit(200),
      ]);
      if (!company && faqError) return { erreur: "Informations pratiques indisponibles pour le moment." };
      const items = faq ?? [];
      const answers = terms.length ? rankByTerms(items, terms, (item) => ({ name: item.question, text: `${item.theme} ${item.answer}` })).slice(0, 5) : [];
      const paragraphs = (company?.rental_terms ?? "").split(/\n\s*\n/).map((paragraph) => paragraph.trim()).filter(Boolean);
      const clauses = terms.length ? rankByTerms(paragraphs, terms, (paragraph) => ({ name: "", text: paragraph })).slice(0, 3) : [];
      return {
        entreprise: { nom: company?.company_name ?? null, ville: company?.city ?? null, telephone: company?.phone ?? null, email: company?.email ?? null },
        // 0 is the column default, not a promise of free delivery.
        livraison: { modes: "livraison ou retrait sur place, au choix dans le panier", frais: company?.delivery_fee_cents ? `${euros(company.delivery_fee_cents)} de base, ajustés dans le devis selon le lieu` : "précisés dans le devis selon le lieu" },
        validiteDuDevisEnJours: company?.quote_validity_days ?? null,
        ...(answers.length ? { faq: answers.map((item) => ({ question: item.question, reponse: plainText(item.answer).slice(0, 800) })) } : { questionsTraiteesDansLaFaq: items.slice(0, 25).map((item) => item.question) }),
        ...(clauses.length ? { extraitsConditionsGenerales: clauses.map((paragraph) => paragraph.slice(0, 700)) } : {}),
        liens: { faq: "/faq", conditionsGenerales: "/conditions-generales", contact: "/contact", demandeDeDevis: "/demande-de-devis" },
        consigne: "Ne cite que ces informations. Si la réponse n'y figure pas, dis-le et oriente vers la demande de devis ou /contact.",
      };
    }
    case "ajouter_au_panier": {
      const { slug, quantite } = parsed.data as z.infer<typeof argsSchemas.ajouter_au_panier>;
      const { data: product, error } = await db.from("products")
        .select("id,slug,name,daily_price_cents,stock_quantity,degressive_pricing")
        .eq("slug", slug).eq("is_active", true).maybeSingle();
      if (error || !product) return { erreur: "Ce produit n’existe pas ou n’est plus disponible dans le catalogue public." };
      if (product.stock_quantity < 1) return { erreur: "Ce produit ne peut pas être ajouté au panier pour le moment. Ne l’ajoute pas ; propose une demande de renseignement ou un produit alternatif." };
      if (quantite > product.stock_quantity) return { erreur: "La quantité demandée ne peut pas être ajoutée en totalité. Ne révèle pas le stock : demande au visiteur s’il souhaite choisir une quantité inférieure." };
      return {
        ajouteAuPanier: true,
        produit: product.name,
        quantite,
        cartItem: {
          productId: product.id,
          slug: product.slug,
          name: product.name,
          imageUrl: null,
          dailyPriceCents: product.daily_price_cents,
          quantity: quantite,
          stock: product.stock_quantity,
          degressive: product.degressive_pricing ?? true,
        },
      };
    }
    case "disponibilite": {
      if(args.fin!<args.debut!)return {erreur:"La date de fin précède la date de début."};
      const { produits } = parsed.data as z.infer<typeof argsSchemas.disponibilite>;
      if (produits) {
        // Several products in one call: the RPC already takes a list.
        const { data: found } = await db.from("products").select("id,name,slug").in("slug", produits.map((item) => item.slug));
        const { data: rows, error: rpcError } = found?.length
          ? await db.rpc("product_availability", { p_product_ids: found.map((product) => product.id), p_start: args.debut!, p_end: args.fin! })
          : { data: [], error: null };
        if (rpcError) return { erreur: "Disponibilité impossible à calculer." };
        return {
          du: args.debut, au: args.fin,
          produits: produits.map(({ slug, quantite }) => {
            const product = found?.find((item) => item.slug === slug);
            const row = product && rows?.find((item) => item.product_id === product.id);
            return row ? { produit: product.name, slug, quantiteDemandee: quantite, stockTotal: row.stock_quantity, disponibles: row.available } : { slug, erreur: "Produit introuvable." };
          }),
        };
      }
      const {data:p}=await db.from("products").select("id,name").eq("slug",args.slug!).maybeSingle();
      if(!p)return {erreur:"Produit introuvable."};
      const {data,error}=await db.rpc("product_availability",{p_product_ids:[p.id],p_start:args.debut!,p_end:args.fin!});
      if(error||!data?.[0])return {erreur:"Disponibilité impossible à calculer."};
      return {produit:p.name,du:args.debut,au:args.fin,stockTotal:data[0].stock_quantity,disponibles:data[0].available};
    }
    case "resume_tableau_de_bord": {
      const [pending,accepted,messages]=await Promise.all([
        db.from("quote_requests").select("id",{count:"exact",head:true}).eq("status","pending"),
        db.from("quotes").select("id,rentals(id)").eq("status","accepted"),
        db.from("contact_messages").select("id",{count:"exact",head:true}).eq("is_read",false),
      ]);
      return {demandesEnAttente:pending.count??0,devisAcceptesAConfirmer:(accepted.data??[]).filter(q=>!q.rentals||(Array.isArray(q.rentals)&&q.rentals.length===0)).length,messagesNonLus:messages.count??0};
    }
    case "guide_admin": return findGuide(args.sujet);
    case "etat_seo": {
      const [{data:run},{count:pending}]=await Promise.all([
        db.from("seo_runs").select("id,created_at").eq("status","completed").order("created_at",{ascending:false}).limit(1).maybeSingle(),
        db.from("seo_proposals").select("id",{count:"exact",head:true}).eq("status","pending"),
      ]);
      if(!run)return {message:"Aucun audit SEO terminé.",propositionsEnAttente:pending??0};
      const {data:audits}=await db.from("seo_page_audits").select("score").eq("run_id",run.id).eq("page_type","product");
      const scores=(audits??[]).map(a=>a.score);
      return {dernierAudit:run.created_at.slice(0,10),fichesAuditees:scores.length,scoreMoyen:scores.length?Math.round(scores.reduce((a,b)=>a+b,0)/scores.length):null,fichesAAmeliorer:scores.filter(s=>s<100).length,propositionsEnAttente:pending??0};
    }
    case "rechercher_demande": {
      let q=db.from("quote_requests").select("id,request_number,first_name,last_name,email,start_date,end_date,status,estimated_total_cents,event_type,event_address,delivery_mode,comment,created_at").order("created_at",{ascending:false}).limit(8);
      if(args.statut)q=q.eq("status",args.statut as Database["public"]["Enums"]["quote_request_status"]);
      const s=args.requete?cleanLike(args.requete):"";
      if(s)q=q.or(`request_number.ilike.%${s}%,first_name.ilike.%${s}%,last_name.ilike.%${s}%,email.ilike.%${s}%`);
      const {data,error}=await q;if(error)return {erreur:"Recherche des demandes impossible."};
      // Requested equipment: the request's lines, read in one query for all results.
      const ids=(data??[]).map(r=>r.id);
      const {data:lines}=ids.length?await db.from("quote_items").select("quote_request_id,product_name,quantity,daily_price_cents").in("quote_request_id",ids).order("created_at"):{data:[]};
      const byRequest=Map.groupBy(lines??[],l=>l.quote_request_id);
      return {resultats:(data??[]).map(r=>({numero:r.request_number,client:fullName(r.first_name,r.last_name),email:r.email,du:r.start_date,au:r.end_date,statut:r.status,montantEstime:euros(Number(r.estimated_total_cents)),evenement:r.event_type,lieu:r.event_address,mode:r.delivery_mode==="pickup"?"retrait":"livraison",commentaire:r.comment||null,materiel:(byRequest.get(r.id)??[]).map(l=>({produit:l.product_name,quantite:l.quantity,prixParJour:euros(l.daily_price_cents)}))}))};
    }
    case "rechercher_devis": {
      let q=db.from("quotes").select("quote_number,quote_request_id,status,start_date,end_date,total_cents,valid_until").order("created_at",{ascending:false}).limit(8);
      if(args.statut)q=q.eq("status",args.statut as Database["public"]["Enums"]["quote_status"]);
      if(args.requete)q=q.ilike("quote_number",`%${cleanLike(args.requete)}%`);
      const {data,error}=await q;if(error)return {erreur:"Recherche des devis impossible."};
      const ids=[...new Set((data??[]).map(x=>x.quote_request_id))];
      const {data:clients}=ids.length?await db.from("quote_requests").select("id,first_name,last_name").in("id",ids):{data:[]};
      const names=new Map((clients??[]).map(c=>[c.id,fullName(c.first_name,c.last_name)]));
      return {resultats:(data??[]).map(x=>({numero:x.quote_number,client:names.get(x.quote_request_id)??"Client",statut:x.status,du:x.start_date,au:x.end_date,validite:x.valid_until,montant:euros(Number(x.total_cents))}))};
    }
    case "rechercher_location": {
      let q=db.from("rentals").select("rental_number,quote_request_id,status,start_date,end_date,delivery_mode,delivery_address").order("start_date").limit(10);
      if(args.statut)q=q.eq("status",args.statut as Database["public"]["Enums"]["rental_status"]);
      if(args.requete)q=q.ilike("rental_number",`%${cleanLike(args.requete)}%`);
      const {data,error}=await q;if(error)return {erreur:"Recherche des locations impossible."};
      const ids=[...new Set((data??[]).map(x=>x.quote_request_id))];
      const {data:clients}=ids.length?await db.from("quote_requests").select("id,first_name,last_name").in("id",ids):{data:[]};
      const names=new Map((clients??[]).map(c=>[c.id,fullName(c.first_name,c.last_name)]));
      return {resultats:(data??[]).map(x=>({numero:x.rental_number,client:names.get(x.quote_request_id)??"Client",statut:x.status,du:x.start_date,au:x.end_date,mode:x.delivery_mode==="pickup"?"retrait au dépôt de Mantes-la-Ville":"livraison",adresseLivraison:x.delivery_address}))};
    }
    case "planning_locations": {
      if(args.fin!<args.debut!)return {erreur:"La date de fin précède la date de début."};
      const {data,error}=await db.from("rentals").select("rental_number,quote_request_id,status,start_date,end_date").lte("start_date",args.fin!).gte("end_date",args.debut!).neq("status","cancelled").order("start_date").limit(30);
      if(error)return {erreur:"Lecture du planning impossible."};
      const ids=[...new Set((data??[]).map(x=>x.quote_request_id))];
      const {data:clients}=ids.length?await db.from("quote_requests").select("id,first_name,last_name").in("id",ids):{data:[]};
      const names=new Map((clients??[]).map(c=>[c.id,fullName(c.first_name,c.last_name)]));
      return {debut:args.debut,fin:args.fin,locations:(data??[]).map(x=>({numero:x.rental_number,client:names.get(x.quote_request_id)??"Client",statut:x.status,du:x.start_date,au:x.end_date}))};
    }
    case "historique_stock": {
      let productId:string|undefined;
      if(args.slug){const {data:p}=await db.from("products").select("id").eq("slug",args.slug).maybeSingle();if(!p)return {erreur:"Produit introuvable."};productId=p.id;}
      let q=db.from("stock_movements").select("product_id,quantity_delta,stock_after,reason,note,created_at").order("created_at",{ascending:false}).limit(12);
      if(productId)q=q.eq("product_id",productId);
      const {data,error}=await q;if(error)return {erreur:"Historique du stock indisponible."};
      const ids=[...new Set((data??[]).map(x=>x.product_id))];
      const {data:products}=ids.length?await db.from("products").select("id,name,slug").in("id",ids):{data:[]};
      const names=new Map((products??[]).map(p=>[p.id,p]));
      return {mouvements:(data??[]).map(x=>({produit:names.get(x.product_id)?.name??"Produit",slug:names.get(x.product_id)?.slug,variation:x.quantity_delta,stockApres:x.stock_after,motif:x.reason,note:x.note,date:x.created_at.slice(0,10)}))};
    }
    case "rechercher_page": {
      let q=db.from("pages").select("kind,slug,draft,is_active,updated_at").order("updated_at",{ascending:false}).limit(10);
      if(args.requete)q=q.ilike("slug",`%${cleanLike(args.requete)}%`);
      const {data,error}=await q;if(error)return {erreur:"Recherche CMS impossible."};
      return {resultats:(data??[]).map(p=>({type:p.kind==="post"?"article":"page",titre:(p.draft as {title?:string})?.title??p.slug,slug:p.slug,actif:p.is_active,modifieLe:p.updated_at.slice(0,10)}))};
    }
    case "preparer_devis_brouillon": {
      if (!context) return { erreur: "Contexte administrateur manquant." };
      const actionDb = db as unknown as SupabaseClient<Database>;
      const { data: request, error } = await actionDb.from("quote_requests")
        .select("id,request_number,first_name,last_name,email,start_date,end_date,status,estimated_total_cents,quote_items(id,quantity)")
        .eq("request_number", args.numero_demande!).maybeSingle();
      if (error || !request) return { erreur: "Demande introuvable." };
      if (["confirmed","cancelled","rejected","declined"].includes(request.status)) return { erreur: "Cette demande n'est plus éligible à la création d'un devis." };
      const { data: existing } = await actionDb.from("quotes").select("id,quote_number,status").eq("quote_request_id", request.id).in("status", ["draft","sent","accepted"]).limit(1);
      if (existing?.length) return { erreur: `Un devis actif existe déjà pour cette demande : ${existing[0].quote_number} (${existing[0].status}).` };
      const { data: proposal, error: insertError } = await actionDb.from("eric_action_requests").insert({
        session_id: context.sessionId, requested_by: context.adminId, action_type: "create_quote_draft",
        payload: { request_id: request.id },
        summary: { title: "Créer un devis brouillon", reference: request.request_number, client: fullName(request.first_name, request.last_name), email: request.email, start_date: request.start_date, end_date: request.end_date, estimated_total_cents: Number(request.estimated_total_cents), item_count: request.quote_items?.length ?? 0 },
      }).select("id").single();
      if (insertError || !proposal) return { erreur: "Impossible de préparer la demande de validation." };
      return { propositionEnAttente: true, id: proposal.id, reference: request.request_number, message: "La proposition de devis est en attente : une fenêtre d'autorisation s'est ouverte à l'écran (aussi dans Assistant vocal › Activité). Aucun devis n'a encore été créé." };
    }
    case "proposer_confirmation_location": {
      if (!context) return { erreur: "Contexte administrateur manquant." };
      const actionDb = db as unknown as SupabaseClient<Database>;
      const { data: quote, error } = await actionDb.from("quotes")
        .select("id,quote_number,status,start_date,end_date,total_cents,quote_request_id,quote_request:quote_requests(first_name,last_name,email),quote_items_pricing(id,quantity)")
        .eq("quote_number", args.numero_devis!).maybeSingle();
      if (error || !quote) return { erreur: "Devis introuvable." };
      if (quote.status !== "accepted") return { erreur: "Seuls les devis acceptés peuvent être proposés à la confirmation." };
      const { data: existing } = await actionDb.from("rentals").select("id,rental_number").eq("quote_id", quote.id).maybeSingle();
      if (existing) return { erreur: `Ce devis possède déjà la location ${existing.rental_number}.` };
      const client = Array.isArray(quote.quote_request) ? quote.quote_request[0] : quote.quote_request;
      const { data: proposal, error: insertError } = await actionDb.from("eric_action_requests").insert({
        session_id: context.sessionId, requested_by: context.adminId, action_type: "confirm_rental",
        payload: { quote_id: quote.id },
        summary: { title: "Confirmer une location", reference: quote.quote_number, client: client ? fullName(client.first_name, client.last_name) : "Client", email: client?.email ?? null, start_date: quote.start_date, end_date: quote.end_date, total_cents: Number(quote.total_cents), item_count: quote.quote_items_pricing?.length ?? 0 },
      }).select("id").single();
      if (insertError || !proposal) return { erreur: "Impossible de préparer la demande de validation." };
      return { propositionEnAttente: true, id: proposal.id, reference: quote.quote_number, message: "La proposition de confirmation est en attente : une fenêtre d'autorisation s'est ouverte à l'écran (aussi dans Assistant vocal › Activité). Aucune location n'a encore été créée." };
    }
    case "rechercher_internet": return searchTheWeb(db, args.requete!);
    case "proposer_nouveau_produit": {
      if (!context) return { erreur: "Contexte administrateur manquant." };
      const input = parsed.data as z.infer<typeof argsSchemas.proposer_nouveau_produit>;
      const { data: category } = await db.from("categories").select("id,name").eq("slug", input.categorie).maybeSingle();
      if (!category) return { erreur: `Catégorie « ${input.categorie} » introuvable. Appelle lister_categories pour obtenir les slugs exacts.` };
      const slug = slugify(input.nom);
      if (!slug) return { erreur: "Nom de produit invalide." };
      const { data: twin } = await db.from("products").select("name,slug").eq("slug", slug).maybeSingle();
      if (twin) return { erreur: `Un produit existe déjà avec ce nom : « ${twin.name} » (slug ${twin.slug}).` };
      // SEO copy from the verified facts; on failure Eric's own wording is kept and the SEO fields stay empty.
      const copy = await generateProductCopy(db, { name: input.nom, category: category.name, features: input.caracteristiques, notes: [input.description_courte, input.description].filter(Boolean).join("\n") });
      // Created hidden: the admin adds photos and checks the sheet before publishing it.
      const product = productSchema.safeParse({
        category_id: category.id, name: input.nom, slug,
        short_description: copy?.short_description ?? input.description_courte, description: copy?.description ?? input.description,
        seo_title: copy?.seo_title ?? "", seo_description: copy?.seo_description ?? "", seo_focus_keyword: copy?.seo_focus_keyword ?? "", seo_keywords: copy?.seo_keywords ?? "",
        features: input.caracteristiques,
        daily_price_cents: Math.round(input.prix_par_jour_euros * 100), stock_quantity: input.stock,
        is_active: false, is_featured: false, degressive_pricing: true,
      });
      if (!product.success) return { erreur: `Fiche invalide : ${product.error.issues[0]?.message ?? "format inattendu"}.` };
      const { data: proposal, error: insertError } = await db.from("eric_action_requests").insert({
        session_id: context.sessionId, requested_by: context.adminId, action_type: "create_product",
        payload: product.data,
        summary: { title: "Créer un produit (masqué du site)", reference: input.nom, category: category.name, daily_price_cents: product.data.daily_price_cents, stock: input.stock, feature_count: input.caracteristiques.length },
      }).select("id").single();
      if (insertError || !proposal) return { erreur: "Impossible de préparer la demande de validation." };
      return { propositionEnAttente: true, id: proposal.id, reference: input.nom, textesSeo: copy ? "Description, description courte, titre SEO, méta-description et mots-clés rédigés automatiquement." : "Rédaction SEO indisponible : ta description a été gardée, champs SEO vides.", message: "La création du produit est en attente : une fenêtre d'autorisation s'est ouverte à l'écran (aussi dans Assistant vocal › Activité). Aucun produit n'a encore été créé." };
    }
    case "resume_activite": {
      const [requests,quotes,rentals,products]=await Promise.all([
        db.from("quote_requests").select("id",{count:"exact",head:true}).eq("status","pending"),
        db.from("quotes").select("id",{count:"exact",head:true}).eq("status","accepted"),
        db.from("rentals").select("id",{count:"exact",head:true}).in("status",["confirmed","preparing","delivered"]),
        db.from("products").select("id",{count:"exact",head:true}).or("stock_quantity.lte.0,is_active.eq.false"),
      ]);
      return {demandesEnAttente:requests.count??0,devisAcceptes:quotes.count??0,locationsActives:rentals.count??0,produitsSansStockOuInactifs:products.count??0};
    }
  }
}
