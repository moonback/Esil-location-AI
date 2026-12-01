"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { deleteMedia, registerVideoMedia, updateMedia, uploadMedia } from "@/app/actions/admin-cms";
import { Field } from "@/components/forms/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { MediaItem } from "./media-picker";
import { createClient as createBrowserClient } from "@/lib/supabase/browser";
import { validateVideo } from "@/lib/uploads";

type MediaAsset = MediaItem & { media_type: string };

function MediaCard({ item }: { item: MediaAsset }) {
  const router = useRouter();
  const [alt, setAlt] = useState(item.alt);
  const [folder, setFolder] = useState(item.folder);
  const [focus, setFocus] = useState(item.focus);
  const [pending, start] = useTransition();
  const changed = alt !== item.alt || folder !== item.folder || focus !== item.focus;
  const run = (task: () => Promise<{ ok: boolean; error?: string; message?: string }>) =>
    start(async () => {
      const result = await task();
      if (result.ok) toast.success(result.message);
      else toast.error(result.error);
      router.refresh();
    });

  return (
    <li className="overflow-hidden rounded-2xl border border-[#e9e4da] bg-[#fffefa] shadow-[0_6px_24px_rgba(27,24,18,0.04)] transition-all hover:-translate-y-0.5 hover:shadow-[0_12px_30px_rgba(27,24,18,0.08)]">
      {item.media_type === "video" ? (
        <video src={item.url} controls muted playsInline preload="metadata" className="aspect-[4/3] w-full bg-black object-contain" />
      ) : (
        <button
          type="button"
          className="relative block aspect-[4/3] w-full cursor-crosshair bg-[#f1eee8]"
          aria-label={`Définir le point focal de « ${item.alt} » (cliquez sur la zone à garder visible)`}
          onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            const pct = (v: number) => Math.min(100, Math.max(0, Math.round(v * 100)));
            setFocus(`${pct((e.clientX - r.left) / r.width)}% ${pct((e.clientY - r.top) / r.height)}%`);
          }}
        >
          <Image src={item.url} alt="" fill sizes="(min-width: 1280px) 20vw, 50vw" className="object-contain" />
          <span className="border-paper bg-brass/70 pointer-events-none absolute size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2" style={{ left: focus.split(" ")[0], top: focus.split(" ")[1] }} aria-hidden />
        </button>
      )}
      <div className="space-y-3 p-4">
        <Input aria-label="Description du média" value={alt} maxLength={200} onChange={(e) => setAlt(e.target.value)} />
        <Input aria-label="Dossier" list="media-folders" value={folder} maxLength={60} onChange={(e) => setFolder(e.target.value)} />
        <div className="flex gap-1">
          <Button size="sm" disabled={pending || !changed || !alt.trim()} onClick={() => run(() => updateMedia(item.id, { alt, folder, focus }))}>Enregistrer</Button>
          <Button size="sm" variant="ghost" disabled={pending} aria-label={`Supprimer « ${item.alt} »`} className="ml-auto" onClick={() => { if (confirm("Supprimer définitivement ce média ?")) run(() => deleteMedia(item.id)); }}><Trash2 className="text-destructive" /></Button>
        </div>
      </div>
    </li>
  );
}

export function MediaLibrary({ media }: { media: MediaAsset[] }) {
  const router = useRouter();
  const file = useRef<HTMLInputElement>(null);
  const [alt, setAlt] = useState("");
  const [folder, setFolder] = useState("Général");
  const [error, setError] = useState<string>();
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState("");
  const [pending, start] = useTransition();
  const folders = [...new Set(media.map((m) => m.folder))].sort();
  const needle = q.trim().toLowerCase();
  const list = media.filter((m) => (!filter || m.folder === filter) && (!needle || m.alt.toLowerCase().includes(needle)));

  return (
    <div className="space-y-6">
      <form
        className="grid items-end gap-4 rounded-2xl border border-[#e9e4da] bg-[#fffefa] p-4 shadow-[0_6px_24px_rgba(27,24,18,0.035)] sm:p-5 md:grid-cols-[1fr_2fr_1fr_auto]"
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData();
          const f = file.current?.files?.[0];
          if (!f) return setError("Choisissez un fichier image ou MP4.");
          data.append("file", f);
          data.append("alt", alt);
          data.append("folder", folder);
          start(async () => {
            let result: Awaited<ReturnType<typeof uploadMedia>>;
            const isVideo = f.type === "video/mp4" || f.name.toLowerCase().endsWith(".mp4");
            if (isVideo) {
              const checked = await validateVideo(f, 50 * 1024 * 1024);
              if (!checked.ok) { setError(checked.error); return; }
              const storagePath = "media/" + crypto.randomUUID() + ".mp4";
              const storage = createBrowserClient();
              const { error: uploadError } = await storage.storage.from("catalog").upload(storagePath, f, { contentType: "video/mp4" });
              if (uploadError) { setError("Envoi impossible : " + uploadError.message); return; }
              result = await registerVideoMedia({ alt, folder, storage_path: storagePath });
              if (!result.ok) await storage.storage.from("catalog").remove([storagePath]);
            } else {
              result = await uploadMedia(data);
            }
            if (!result.ok) {
              setError(result.fieldErrors?.alt ?? result.error);
              return;
            }
            toast.success(result.message);
            setAlt("");
            setError(undefined);
            if (file.current) file.current.value = "";
            router.refresh();
          });
        }}
      >
        <div className="space-y-1.5">
          <label htmlFor="media-file" className="text-sm font-medium">Fichier média</label>
          <input id="media-file" ref={file} type="file" accept="image/jpeg,image/png,image/webp,image/avif,video/mp4" className="block w-full text-sm" />
        </div>
        <Field label="Description du média (obligatoire)" hint="Décrivez le contenu du média pour les personnes malvoyantes." error={error}>
          <Input value={alt} maxLength={200} onChange={(e) => setAlt(e.target.value)} placeholder="Chapiteau blanc dressé pour un mariage" />
        </Field>
        <Field label="Dossier"><Input list="media-folders" value={folder} maxLength={60} onChange={(e) => setFolder(e.target.value)} /></Field>
        <datalist id="media-folders">{folders.map((f) => <option key={f} value={f} />)}</datalist>
        <Button type="submit" disabled={pending || !alt.trim()}><Upload /> {pending ? "Envoi…" : "Ajouter"}</Button>
      </form>

      <div className="flex flex-wrap gap-2">
        <Input type="search" aria-label="Rechercher un média" placeholder="Rechercher un média…" value={q} onChange={(e) => setQ(e.target.value)} className="max-w-xs" />
        <select aria-label="Dossier" value={filter} onChange={(e) => setFilter(e.target.value)} className="border-input h-9 rounded-md border bg-white px-2 text-sm">
          <option value="">Tous les dossiers ({media.length})</option>
          {folders.map((f) => <option key={f} value={f}>{f}</option>)}
        </select>
        <p className="text-muted-foreground self-center text-sm">Cliquez sur une image pour choisir la zone à garder visible quand elle est recadrée.</p>
      </div>

      {list.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-[#dcd5c8] bg-[#fffefa] p-10 text-center text-sm text-[#777166]">Aucun média.</p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {list.map((m) => <MediaCard key={`${m.id}-${m.alt}-${m.folder}-${m.focus}`} item={m} />)}
        </ul>
      )}
    </div>
  );
}
