import { RefreshCw } from "lucide-react";
import { syncSearchConsoleNow } from "@/app/actions/admin-seo";
import { ActionButton } from "@/components/admin/action-button";
import { DataTable, Panel } from "@/components/admin/ui";
import { publicEnv } from "@/lib/env";
import { analyzeSearchConsole, GSC_RULES, gscPeriods, type GscMetrics, type GscPageRow, type GscQueryRow } from "@/lib/seo/search-console";
import { searchConsoleConfig } from "@/lib/seo/search-console-sync";
import { createClient } from "@/lib/supabase/server";

const nf = new Intl.NumberFormat("fr-FR");
const pct = (value: number) => `${(value * 100).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} %`;
const pos = (value: number) => value.toLocaleString("fr-FR", { maximumFractionDigits: 1 });
const frDate = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("fr-FR", { timeZone: "UTC" });
/** Site-relative path for display (Search Console returns absolute URLs). */
const path = (url: string) => url.replace(/^https?:\/\/[^/]+/, "") || "/";

function Delta({ current, previous, invert = false, format }: { current: number; previous: number; invert?: boolean; format: (v: number) => string }) {
  if (!previous) return <span className="text-muted-foreground text-xs">période précédente : —</span>;
  const better = invert ? current < previous : current > previous;
  const same = current === previous;
  return <span className={`text-xs ${same ? "text-muted-foreground" : better ? "text-emerald-700" : "text-red-700"}`}>{same ? "stable" : better ? "▲" : "▼"} vs {format(previous)}</span>;
}

function Metric({ label, current, previous, format, invert }: { label: string; current: number; previous: number; format: (v: number) => string; invert?: boolean }) {
  return (
    <div className="rounded-lg border p-3">
      <p className="text-muted-foreground text-xs">{label}</p>
      <p className="text-xl font-semibold tabular-nums">{format(current)}</p>
      <Delta current={current} previous={previous} format={format} invert={invert} />
    </div>
  );
}

function List({ title, rule, rows, columns }: { title: string; rule: string; rows: (GscPageRow | GscQueryRow)[]; columns: "page" | "query" }) {
  return (
    <section className="min-w-0">
      <h3 className="text-sm font-semibold">{title} <span className="text-muted-foreground font-normal">({rows.length})</span></h3>
      <p className="text-muted-foreground mb-2 text-xs">{rule}</p>
      {rows.length ? (
        <DataTable head={[columns === "page" ? "Page" : "Requête", "Impr.", "Clics", "CTR", "Pos."]}>
          {rows.map((row) => (
            <tr key={columns === "page" ? row.page : `${(row as GscQueryRow).query}|${row.page}`}>
              <td className="max-w-[16rem] truncate" title={columns === "page" ? row.page : `${(row as GscQueryRow).query} → ${row.page}`}>{columns === "page" ? path(row.page) : (row as GscQueryRow).query}</td>
              <td className="tabular-nums">{nf.format(row.impressions)}</td>
              <td className="tabular-nums">{nf.format(row.clicks)}</td>
              <td className="tabular-nums">{pct(row.ctr)}</td>
              <td className="tabular-nums">{pos(row.position)}</td>
            </tr>
          ))}
        </DataTable>
      ) : <p className="text-muted-foreground rounded-md border border-dashed p-3 text-xs">Aucune page ou requête ne correspond.</p>}
    </section>
  );
}

const toMetrics = <T extends GscMetrics>(rows: T[] | null) => (rows ?? []).map((r) => ({ ...r, clicks: Number(r.clicks), impressions: Number(r.impressions), ctr: Number(r.ctr), position: Number(r.position) }));

/** Search Console performance and opportunities. Shows only measured data, with its period. */
export async function SearchConsolePanel() {
  const configured = Boolean(searchConsoleConfig());
  const db = await createClient();
  const { current, previous } = gscPeriods();
  const [{ data: pages }, { data: previousPages }, { data: queries }, { data: last }] = await Promise.all([
    db.rpc("seo_search_console_pages", { p_start: current.start, p_end: current.end }),
    db.rpc("seo_search_console_pages", { p_start: previous.start, p_end: previous.end }),
    // shortcut: top 1000 query/page pairs by impressions; enough for the opportunity lists.
    db.rpc("seo_search_console_queries", { p_start: current.start, p_end: current.end }).order("impressions", { ascending: false }).limit(1000),
    db.from("seo_search_console_daily").select("collected_at").order("collected_at", { ascending: false }).limit(1).maybeSingle(),
  ]);
  const hasData = Boolean(pages?.length);

  if (!configured && !hasData) {
    return (
      <Panel title="Google Search Console" className="mt-6">
        <div className="space-y-2 text-sm">
          <p><strong>Non connectée.</strong> L’audit technique fonctionne sans elle ; les clics, impressions, CTR et positions apparaîtront ici une fois la connexion faite.</p>
          <ol className="text-muted-foreground list-decimal space-y-1 pl-5">
            <li>Google Cloud Console : créer (ou choisir) un projet, puis activer « Google Search Console API ».</li>
            <li>IAM › Comptes de service : créer un compte de service et une clé JSON.</li>
            <li>Search Console › Paramètres › Utilisateurs : ajouter l’e-mail du compte de service avec le droit « Restreint » (lecture).</li>
            <li>Sur l’hébergeur (jamais dans le dépôt) : <code>GSC_SERVICE_ACCOUNT_EMAIL</code>, <code>GSC_SERVICE_ACCOUNT_PRIVATE_KEY</code> (champ <code>private_key</code> du JSON) et <code>GSC_SITE_URL</code> (ex. <code>sc-domain:{publicEnv.siteUrl.replace(/^https?:\/\//, "").replace(/^www\./, "")}</code> ou <code>{publicEnv.siteUrl}/</code>).</li>
            <li>Appliquer la migration <code>20261201000034_seo_search_console.sql</code>, puis redéployer.</li>
          </ol>
        </div>
      </Panel>
    );
  }

  const analysis = analyzeSearchConsole({ pages: toMetrics(pages), previousPages: toMetrics(previousPages), queries: toMetrics(queries) });
  const { totals } = analysis;
  const r = GSC_RULES;
  return (
    <Panel
      title="Google Search Console"
      className="mt-6"
      actions={configured ? <ActionButton action={syncSearchConsoleNow} size="sm" variant="outline"><RefreshCw /> Synchroniser</ActionButton> : null}
    >
      <p className="text-muted-foreground mb-4 text-xs">
        Données mesurées par Google du {frDate(current.start)} au {frDate(current.end)}, comparées au {frDate(previous.start)}–{frDate(previous.end)} (jours complets uniquement).
        {last?.collected_at ? ` Dernière synchronisation : ${new Date(last.collected_at).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })}.` : ""}
        {" "}Les requêtes anonymisées par Google ne sont pas détaillées : les totaux peuvent être inférieurs à ceux de l’interface Search Console.
      </p>
      {hasData ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Metric label="Clics" current={totals.current.clicks} previous={totals.previous.clicks} format={nf.format} />
            <Metric label="Impressions" current={totals.current.impressions} previous={totals.previous.impressions} format={nf.format} />
            <Metric label="CTR moyen" current={totals.current.ctr} previous={totals.previous.ctr} format={pct} />
            <Metric label="Position moyenne" current={totals.current.position} previous={totals.previous.position} format={pos} invert />
          </div>
          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <List title="CTR à améliorer" rule={`Top ${r.lowCtr.maxPosition}, ≥ ${r.lowCtr.minImpressions} impressions, CTR < ${pct(r.lowCtr.maxCtr)} : retravaillez titre et description.`} rows={analysis.lowCtrPages} columns="page" />
            <List title="Requêtes en deuxième page" rule={`Position 11 à 20, ≥ ${r.secondPage.minImpressions} impressions : contenu et liens internes peuvent les faire passer en première page.`} rows={analysis.secondPageQueries} columns="query" />
            <List title="Pages en perte de visibilité" rule={`Impressions en baisse de plus de ${r.trend.ratio * 100} % (≥ ${r.trend.minImpressions} sur la période précédente).`} rows={analysis.losingPages} columns="page" />
            <List title="Pages en progression" rule={`Impressions en hausse de plus de ${r.trend.ratio * 100} %.`} rows={analysis.gainingPages} columns="page" />
            <List title="Requêtes sans réponse adaptée" rule={`Position au-delà de 20 malgré ≥ ${r.unanswered.minImpressions} impressions : aucune page ne cible vraiment cette recherche.`} rows={analysis.unansweredQueries} columns="query" />
            <List title="Longue traîne" rule={`Requêtes de ${r.longTail.minWords} mots ou plus déjà visibles (≥ ${r.longTail.minImpressions} impressions).`} rows={analysis.longTailQueries} columns="query" />
          </div>
          <section className="mt-6">
            <h3 className="text-sm font-semibold">Risques de cannibalisation <span className="text-muted-foreground font-normal">({analysis.cannibalisedQueries.length})</span></h3>
            <p className="text-muted-foreground mb-2 text-xs">Requêtes où au moins deux pages se partagent chacune ≥ {r.cannibalisation.minShare * 100} % des impressions.</p>
            {analysis.cannibalisedQueries.length ? (
              <ul className="space-y-2 text-sm">
                {analysis.cannibalisedQueries.map((item) => (
                  <li key={item.query} className="rounded-md border p-2"><strong>{item.query}</strong> : {item.pages.map((p) => `${path(p.page)} (${nf.format(p.impressions)} impr., pos. ${pos(p.position)})`).join(" · ")}</li>
                ))}
              </ul>
            ) : <p className="text-muted-foreground rounded-md border border-dashed p-3 text-xs">Aucune cannibalisation mesurée.</p>}
          </section>
        </>
      ) : <p className="text-sm">Connexion configurée, aucune donnée importée pour cette période. Lancez une synchronisation.</p>}
    </Panel>
  );
}
