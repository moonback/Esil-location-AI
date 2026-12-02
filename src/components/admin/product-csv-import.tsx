"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Upload } from "lucide-react";
import { toast } from "sonner";
import { importProductsCsv, type CsvImportReport } from "@/app/actions/admin-catalog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

export function ProductCsvImport() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [report, setReport] = useState<CsvImportReport | null>(null);

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!pending) { setOpen(next); if (!next) setReport(null); } }}>
      <DialogTrigger asChild>
        <Button variant="outline"><Upload /> Importer un CSV</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Importer des produits</DialogTitle>
          <DialogDescription>
            Fichier CSV au format de l&apos;export produits (colonnes Nom, Slug, Catégorie, Prix TTC…). Les produits existants sont mis à jour, les autres créés, les catégories manquantes ajoutées.
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            start(async () => {
              const result = await importProductsCsv(data);
              if (!result.ok) {
                toast.error(result.error);
                return;
              }
              setReport(result.data);
              if (result.data.errors.length) toast.warning(result.message);
              else toast.success(result.message);
              router.refresh();
            });
          }}
        >
          <div className="space-y-1.5">
            <label htmlFor="csv-file" className="text-sm font-medium">Fichier CSV</label>
            <input id="csv-file" name="file" type="file" accept=".csv,text/csv" required disabled={pending} className="block w-full text-sm" />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="images" defaultChecked disabled={pending} className="size-4 accent-[var(--brass)]" />
            Copier les photos (uniquement pour les produits qui n&apos;en ont pas)
          </label>
          {pending && <p role="status" className="text-muted-foreground text-sm">Import en cours… Les photos peuvent prendre quelques minutes, gardez cette fenêtre ouverte.</p>}
          {report && (
            <div role="status" className="space-y-2 rounded-lg border border-[#eee9df] bg-[#f9f7f2] p-3 text-sm">
              <p className="font-medium">
                {report.created} créé(s) · {report.updated} mis à jour · {report.categoriesCreated} catégorie(s) créée(s) · {report.imagesAdded} image(s)
              </p>
              {report.errors.length > 0 && (
                <details>
                  <summary className="cursor-pointer text-[#a12b24]">{report.errors.length} problème(s)</summary>
                  <ul className="mt-2 max-h-48 list-disc space-y-1 overflow-y-auto pl-5 text-xs">
                    {report.errors.map((error, i) => <li key={i}>{error}</li>)}
                  </ul>
                </details>
              )}
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" disabled={pending} onClick={() => { setOpen(false); setReport(null); }}>Fermer</Button>
            <Button type="submit" disabled={pending}>{pending ? "Import…" : "Importer"}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
