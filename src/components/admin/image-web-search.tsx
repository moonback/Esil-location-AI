"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Check, Globe, Search } from "lucide-react";
import { toast } from "sonner";
import { importProductImagesFromUrls, searchProductImages, type WebImage } from "@/app/actions/admin-catalog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

const MAX = 10;

export function ImageWebSearch({ productId, defaultQuery }: { productId: string; defaultQuery: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState(defaultQuery);
  const [results, setResults] = useState<WebImage[] | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [searching, startSearch] = useTransition();
  const [importing, startImport] = useTransition();

  function search(e: React.FormEvent) {
    e.preventDefault();
    startSearch(async () => {
      const result = await searchProductImages(query);
      if (!result.ok) return void toast.error(result.error);
      setResults(result.data);
      setSelected([]);
    });
  }

  function toggle(url: string) {
    setSelected((s) => (s.includes(url) ? s.filter((u) => u !== url) : s.length >= MAX ? s : [...s, url]));
  }

  function importSelected() {
    startImport(async () => {
      const result = await importProductImagesFromUrls(productId, selected);
      // Clear even on partial failure so a retry can't re-import photos that already succeeded.
      setSelected([]);
      if (result.ok) {
        toast.success(result.message ?? "Images ajoutées");
        setOpen(false);
      } else toast.error(result.error);
      router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!importing) setOpen(next); }}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline"><Globe /> Rechercher sur internet</Button>
      </DialogTrigger>
      <DialogContent className="flex max-h-[90dvh] flex-col sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Rechercher des photos sur internet</DialogTitle>
          <DialogDescription>Cliquez sur les photos à ajouter ({MAX} maximum). Vérifiez que vous avez le droit de les utiliser.</DialogDescription>
        </DialogHeader>
        <form onSubmit={search} className="flex gap-2">
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Ex. : mange-debout bois, nappe ronde blanche…" aria-label="Recherche d'images" />
          <Button type="submit" disabled={searching || query.trim().length < 2}><Search /> {searching ? "Recherche…" : "Rechercher"}</Button>
        </form>
        <div className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1">
          {results?.length === 0 && <p className="text-muted-foreground py-8 text-center text-sm">Aucun résultat.</p>}
          {results && results.length > 0 && (
            <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {results.map((img) => {
                const isSelected = selected.includes(img.imageUrl);
                return (
                  <li key={img.imageUrl}>
                    <button
                      type="button"
                      onClick={() => toggle(img.imageUrl)}
                      aria-pressed={isSelected}
                      title={img.title}
                      className={`bg-linen relative block aspect-square w-full overflow-hidden rounded-md border-2 transition-[border-color,transform] duration-150 active:scale-[0.97] motion-reduce:transition-none ${isSelected ? "border-brass" : "border-transparent hover:border-foreground/20"}`}
                    >
                      {/* Third-party thumbnails: unoptimized avoids allow-listing every image host. */}
                      <Image src={img.thumbnailUrl} alt={img.title} fill unoptimized sizes="180px" className="object-cover" />
                      {isSelected && <span className="bg-brass text-ink absolute top-1.5 right-1.5 grid size-6 place-items-center rounded-full"><Check className="size-4" /></span>}
                      <span className="absolute inset-x-0 bottom-0 truncate bg-black/55 px-1.5 py-0.5 text-left text-[10px] text-white">
                        {img.domain}{img.width ? ` · ${img.width}×${img.height}` : ""}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
        <DialogFooter className="items-center sm:justify-between">
          <p className="text-muted-foreground text-xs">{selected.length} sélectionnée(s)</p>
          <Button type="button" disabled={!selected.length || importing} onClick={importSelected}>
            {importing ? "Ajout en cours…" : `Ajouter ${selected.length || ""} à la fiche`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
