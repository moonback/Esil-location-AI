"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import type { CmsVideo } from "@/lib/cms/schema";

export type VideoItem = CmsVideo & { id: string; folder: string };

export function VideoPicker({ videos, onPick, trigger }: { videos: VideoItem[]; onPick: (video: CmsVideo) => void; trigger: ReactNode }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [folder, setFolder] = useState("");
  const folders = [...new Set(videos.map((v) => v.folder))].sort();
  const needle = q.trim().toLowerCase();
  const list = videos.filter((v) => (!folder || v.folder === folder) && (!needle || v.alt.toLowerCase().includes(needle)));
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader><DialogTitle>Choisir une vidéo MP4</DialogTitle></DialogHeader>
        <div className="flex flex-wrap gap-2">
          <Input type="search" aria-label="Rechercher une vidéo" placeholder="Rechercher (description)…" value={q} onChange={(e) => setQ(e.target.value)} className="max-w-xs" />
          <select aria-label="Dossier" value={folder} onChange={(e) => setFolder(e.target.value)} className="border-input h-9 rounded-md border bg-white px-2 text-sm">
            <option value="">Tous les dossiers</option>
            {folders.map((f) => <option key={f} value={f}>{f}</option>)}
          </select>
          <Button type="button" variant="ghost" size="sm" onClick={() => router.refresh()}><RefreshCw /> Actualiser</Button>
          <Link href="/admin/medias" target="_blank" className="text-brass-deep ml-auto self-center text-sm underline">Ajouter un MP4 ↗</Link>
        </div>
        {list.length === 0 ? <p className="text-muted-foreground py-10 text-center text-sm">Aucune vidéo. Ajoutez un MP4 dans la médiathèque.</p> : (
          <ul className="grid max-h-[60vh] grid-cols-1 gap-3 overflow-y-auto sm:grid-cols-2">
            {list.map((v) => <li key={v.id}>
              <button type="button" onClick={() => { onPick({ url: v.url, alt: v.alt }); setOpen(false); }} className="focus-visible:ring-brass block w-full overflow-hidden rounded-md border text-left focus-visible:ring-2">
                <video src={v.url} muted playsInline preload="metadata" className="aspect-video w-full bg-black object-contain" />
                <span className="block truncate px-2 py-2 text-xs">{v.alt}</span>
              </button>
            </li>)}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  );
}