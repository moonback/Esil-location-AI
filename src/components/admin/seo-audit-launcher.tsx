"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CheckCircle2, FileSearch, Loader2, Square } from "lucide-react";
import { getLatestSeoAuditProgress, runSeoAudit, stopSeoAudit } from "@/app/actions/admin-seo";
import { Button } from "@/components/ui/button";

type Progress = {
  status: string;
  productsDiscovered: number;
  productsAudited: number;
  findingsCount: number;
  proposalsCount: number;
};

const AUDIT_STARTED_EVENT = "seo-audit-started";
const AUDIT_STOPPED_EVENT = "seo-audit-stopped";

type Props = {
  placement: "header" | "proposals";
};

export function SeoAuditLauncher({ placement }: Props) {
  const router = useRouter();
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [stopping, setStopping] = useState(false);

  const activeRef = useRef(false);

  // Un seul contrôle au chargement (reprise d'un audit déjà en cours), puis plus aucun appel au repos.
  useEffect(() => {
    let cancelled = false;
    getLatestSeoAuditProgress()
      .then((result) => {
        if (cancelled || !result.ok) return;
        if (result.data.status === "queued" || result.data.status === "running") {
          activeRef.current = true;
          setProgress(result.data);
          setRunning(true);
        }
      })
      .catch(() => undefined);
    // Synchronise l'autre lanceur de la page quand un audit démarre.
    const onStart = () => {
      activeRef.current = true;
      setRunning(true);
    };
    // Arrêt depuis l'autre lanceur : on coupe le suivi sans toast d'échec.
    const onStop = () => {
      activeRef.current = false;
      setRunning(false);
      setProgress((current) => current ? { ...current, status: "failed" } : null);
    };
    window.addEventListener(AUDIT_STARTED_EVENT, onStart);
    window.addEventListener(AUDIT_STOPPED_EVENT, onStop);
    return () => {
      cancelled = true;
      window.removeEventListener(AUDIT_STARTED_EVENT, onStart);
      window.removeEventListener(AUDIT_STOPPED_EVENT, onStop);
    };
  }, []);

  // Suivi de la progression uniquement pendant un audit.
  useEffect(() => {
    if (!running) return;
    let cancelled = false;
    let polling = false;
    const refreshProgress = async () => {
      if (polling || cancelled) return;
      polling = true;
      try {
        const result = await getLatestSeoAuditProgress();
        if (cancelled || !result.ok || result.data.status === "idle") return;
        const next = result.data;
        setProgress(next);
        if (next.status !== "queued" && next.status !== "running") {
          // Un seul toast et un seul rafraîchissement, même avec deux lanceurs sur la page.
          if (activeRef.current && placement === "header") {
            toast[next.status === "completed" ? "success" : "error"](
              next.status === "completed" ? "Audit SEO terminé." : "L'audit SEO a échoué. Consultez l'historique."
            );
            router.refresh();
          }
          activeRef.current = false;
          setRunning(false);
        }
      } catch {
        // Une interrogation manquée est retentée au prochain cycle.
      } finally {
        polling = false;
      }
    };
    const interval = window.setInterval(() => void refreshProgress(), 2500);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [running, placement, router]);

  const launch = async () => {
    if (running) return;
    activeRef.current = true;
    setProgress({
      status: "queued",
      productsDiscovered: 0,
      productsAudited: 0,
      findingsCount: 0,
      proposalsCount: 0,
    });
    setRunning(true);

    try {
      const result = await runSeoAudit();
      if (!result.ok) {
        toast.error(result.error);
        setProgress((current) => current ? { ...current, status: "failed" } : null);
        activeRef.current = false;
        setRunning(false);
        return;
      }
      window.dispatchEvent(new Event(AUDIT_STARTED_EVENT));
      toast.success("Audit lancé en arrière-plan. Vous pouvez continuer à utiliser le site.");
    } catch {
      toast.error("Impossible de placer l'audit SEO en arrière-plan.");
      setProgress((current) => current ? { ...current, status: "failed" } : null);
      activeRef.current = false;
      setRunning(false);
    }
  };

  const stop = async () => {
    setStopping(true);
    try {
      const result = await stopSeoAudit();
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      // Les deux lanceurs coupent leur suivi : pas de toast d'échec, l'arrêt est volontaire.
      window.dispatchEvent(new Event(AUDIT_STOPPED_EVENT));
      toast.success("Audit SEO arrêté.");
      router.refresh();
    } catch {
      toast.error("Impossible d'arrêter l'audit SEO.");
    } finally {
      setStopping(false);
    }
  };

  const discovered = progress?.productsDiscovered ?? 0;
  const audited = progress?.productsAudited ?? 0;
  const percent = progress?.status === "completed"
    ? 100
    : discovered > 0
      ? Math.min(100, Math.round((audited / discovered) * 100))
      : 0;
  const finished = progress?.status === "completed" || progress?.status === "failed";

  return (
    <div className={placement === "header" ? "flex min-w-0 flex-col items-stretch gap-2" : "flex min-w-0 flex-col items-stretch gap-3"}>
      <Button
        type="button"
        size="lg"
        variant={placement === "header" ? "default" : "outline"}
        onClick={launch}
        disabled={running}
      >
        {running ? <Loader2 className="animate-spin" /> : finished && progress?.status === "completed" ? <CheckCircle2 /> : <FileSearch />}
        {running ? "Audit en arrière-plan…" : placement === "header" ? "Lancer un audit" : "Relancer un audit"}
      </Button>

      {running ? (
        <Button type="button" size="sm" variant="outline" onClick={stop} disabled={stopping}>
          {stopping ? <Loader2 className="animate-spin" /> : <Square />}
          Arrêter l&apos;audit
        </Button>
      ) : null}

      {progress ? (
        <div className="w-full min-w-48 space-y-1.5" aria-live="polite">
          <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
            <span>
              {progress.status === "queued"
                ? "Audit en attente de démarrage…"
                : progress.status === "running"
                  ? discovered > 0 ? `Analyse des fiches : ${audited}/${discovered}` : "Préparation de l'audit…"
                  : progress.status === "completed" ? "Audit terminé"
                    : progress.status === "failed" ? "Audit interrompu" : "Aucun audit en cours"}
            </span>
            <span className="tabular-nums">{discovered > 0 || finished ? `${percent}%` : "…"}</span>
          </div>
          <div
            className="h-2 overflow-hidden rounded-full bg-muted"
            role="progressbar"
            aria-label="Progression de l'audit SEO"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
          >
            <div
              className={`h-full rounded-full transition-[width] duration-500 ${progress.status === "failed" ? "bg-destructive" : "bg-brass"} ${running && discovered === 0 ? "w-1/3 animate-pulse" : ""}`}
              style={running && discovered === 0 ? undefined : { width: `${percent}%` }}
            />
          </div>
          {discovered > 0 ? (
            <p className="text-xs text-muted-foreground">
              {audited} fiche(s) analysée(s) · {progress.findingsCount} constat(s) · {progress.proposalsCount} proposition(s)
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
