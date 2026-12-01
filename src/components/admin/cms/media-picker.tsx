"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import type { CmsImage } from "@/lib/cms/schema";

export type MediaItem = CmsImage & { id: string; folder: string };

/** Dialog listing the media library; returns the picked image (URL, alt text and focal point are copied into the block). */
export function MediaPicker({ media, onPick, trigger }: { media: MediaItem[]; onPick: (image: CmsImage) => void; trigger: ReactNode }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [folder, setFolder] = useState("");
  const folders = [...new Set(media.map((m) => m.folder))].sort();
  const needle = q.trim().toLowerCase();
  const list = media.filter((m) => (!folder || m.folder === folder) && (!needle || m.alt.toLowerCase().includes(needle)));

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader><DialogTitle>Choisir une image</DialogTitle></DialogHeader>
        <div className="flex flex-wrap gap-2">
          <Input type="search" aria-label="Rechercher une image" placeholder="Rechercher (texte alternatif)…" value={q} onChange={(e) => setQ(e.target.value)} className="max-w-xs" />
          <select aria-label="Dossier" value={folder} onChange={(e) => setFolder(e.target.value)} className="border-input h-9 rounded-md border bg-white px-2 text-sm">
            <option value="">Tous les dossiers</option>
            {folders.map((f) => <option key={f} value={f}>{f}</option>)}
          </select>
          <Button type="button" variant="ghost" size="sm" onClick={() => router.refresh()}><RefreshCw /> Actualiser</Button>
          <Link href="/admin/medias" target="_blank" className="text-brass-deep ml-auto self-center text-sm underline">Ajouter des images ↗</Link>
        </div>
        {list.length === 0 ? (
          <p className="text-muted-foreground py-10 text-center text-sm">Aucune image. Ajoutez-en dans la médiathèque, puis cliquez sur « Actualiser ».</p>
        ) : (
          <ul className="grid max-h-[60vh] grid-cols-3 gap-3 overflow-y-auto sm:grid-cols-4">
            {list.map((m) => (
              <li key={m.id}>
                <button
                  type="button"
                  onClick={() => {
                    onPick({ url: m.url, alt: m.alt, focus: m.focus });
                    setOpen(false);
                  }}
                  className="group focus-visible:ring-brass block w-full overflow-hidden rounded-md border text-left focus-visible:ring-2"
                >
                  <span className="bg-linen relative block aspect-square">
                    <Image src={m.url} alt="" fill sizes="180px" className="object-cover" style={{ objectPosition: m.focus }} />
                  </span>
                  <span className="block truncate px-2 py-1 text-xs group-hover:underline">{m.alt}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  );
}
