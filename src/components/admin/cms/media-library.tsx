"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition, type DragEvent, type FormEvent } from "react";
import {
  Check, Copy, FileImage, Film, Folder, ImagePlus, LayoutGrid, Search,
  Sparkles, Trash2, UploadCloud, Video, X,
} from "lucide-react";
import { toast } from "sonner";
import { deleteMedia, registerVideoMedia, updateMedia, uploadMedia } from "@/app/actions/admin-cms";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { MediaItem } from "./media-picker";
import { createClient as createBrowserClient } from "@/lib/supabase/browser";
import { validateVideo } from "@/lib/uploads";

type MediaAsset = MediaItem & { media_type: string };
type MediaFilter = "all" | "image" | "video";

function MediaCard({ item }: { item: MediaAsset }) {
  const router = useRouter();
  const [alt, setAlt] = useState(item.alt);
  const [folder, setFolder] = useState(item.folder);
  const [focus, setFocus] = useState(item.focus);
  const [pending, start] = useTransition();
  const [copied, setCopied] = useState(false);
  const isVideo = item.media_type === "video";
  const changed = alt !== item.alt || folder !== item.folder || focus !== item.focus;
  const run = (task: () => Promise<{ ok: boolean; error?: string; message?: string }>) =>
    start(async () => {
      const result = await task();
      if (result.ok) toast.success(result.message);
      else toast.error(result.error);
      router.refresh();
    });
  const copyUrl = async () => {
    try {
      await navigator.clipboard.writeText(item.url);
      setCopied(true);
      toast.success("Lien copié.");
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Impossible de copier le lien.");
    }
  };

  return (
    <li className="group overflow-hidden rounded-2xl border border-[#e9e4da] bg-white shadow-[0_4px_18px_rgba(27,24,18,0.035)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#d7c9a9] hover:shadow-[0_14px_32px_rgba(27,24,18,0.09)]">
      <div className="relative overflow-hidden bg-[#f2f0eb]">
        {isVideo ? (
          <video src={item.url} controls muted playsInline preload="metadata" className="aspect-[4/3] w-full bg-[#171614] object-contain" />
        ) : (
          <button
            type="button"
            className="relative block aspect-[4/3] w-full cursor-crosshair"
            aria-label={"Définir le point focal de « " + (alt || "cette image") + " »"}
            onClick={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              const pct = (v: number) => Math.min(100, Math.max(0, Math.round(v * 100)));
              setFocus(pct((e.clientX - r.left) / r.width) + "% " + pct((e.clientY - r.top) / r.height) + "%");
            }}
          >
            <Image src={item.url} alt="" fill sizes="(min-width: 1280px) 20vw, (min-width: 640px) 50vw, 100vw" className="object-contain" />
            <span className="pointer-events-none absolute size-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white bg-[#c7a45b] shadow-[0_1px_8px_rgba(0,0,0,.4)]" style={{ left: focus.split(" ")[0], top: focus.split(" ")[1] }} aria-hidden />
            <span className="absolute bottom-2 left-2 rounded-full bg-black/60 px-2.5 py-1 text-[10px] font-medium text-white opacity-0 backdrop-blur transition-opacity group-hover:opacity-100">Cliquer pour ajuster le cadrage</span>
          </button>
        )}
        <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full border border-white/70 bg-white/90 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#49443a] shadow-sm backdrop-blur">
          {isVideo ? <Film className="size-3" /> : <FileImage className="size-3" />}
          {isVideo ? "Vidéo MP4" : "Image"}
        </span>
        <button type="button" onClick={copyUrl} aria-label="Copier le lien du média" title="Copier le lien" className="absolute right-3 top-3 grid size-8 place-items-center rounded-full border border-white/70 bg-white/90 text-[#4c473e] shadow-sm backdrop-blur transition hover:bg-white">
          {copied ? <Check className="size-4 text-emerald-700" /> : <Copy className="size-4" />}
        </button>
      </div>
      <div className="space-y-3 p-4">
        <div className="space-y-1.5">
          <label className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#777166]">Texte alternatif</label>
          <Input aria-label="Description du média" value={alt} maxLength={200} onChange={(e) => setAlt(e.target.value)} placeholder="Décrire le contenu du média" className="h-9 bg-[#fcfbf8] text-sm" />
        </div>
        <div className="space-y-1.5">
          <label className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#777166]"><Folder className="size-3" /> Dossier</label>
          <Input aria-label="Dossier" list="media-folders" value={folder} maxLength={60} onChange={(e) => setFolder(e.target.value)} className="h-9 bg-[#fcfbf8] text-sm" />
        </div>
        <div className="flex items-center justify-between border-t border-[#f0ece4] pt-3">
          <span className="text-[11px] text-[#918a7e]">{focus && !isVideo ? "Cadrage personnalisable" : isVideo ? "Lecture intégrée" : "Image originale"}</span>
          <div className="flex items-center gap-1.5">
            <Button size="sm" disabled={pending || !changed || !alt.trim()} onClick={() => run(() => updateMedia(item.id, { alt, folder, focus }))}>{pending ? "…" : "Enregistrer"}</Button>
            <Button size="sm" variant="ghost" disabled={pending} aria-label={"Supprimer « " + item.alt + " »"} className="text-[#8b554d] hover:bg-[#f8eeeb] hover:text-[#8b3e34]" onClick={() => { if (confirm("Supprimer définitivement ce média ? Cette action est irréversible.")) run(() => deleteMedia(item.id)); }}><Trash2 className="size-4" /></Button>
          </div>
        </div>
      </div>
    </li>
  );
}

export function MediaLibrary({ media }: { media: MediaAsset[] }) {
  const router = useRouter();
  const file = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [alt, setAlt] = useState("");
  const [folder, setFolder] = useState("Général");
  const [error, setError] = useState<string>();
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<MediaFilter>("all");
  const [folderFilter, setFolderFilter] = useState("");
  const [sort, setSort] = useState<"newest" | "name">("newest");
  const [dragging, setDragging] = useState(false);
  const [pending, start] = useTransition();
  const folders = [...new Set(media.map((m) => m.folder).filter(Boolean))].sort((a, b) => a.localeCompare(b, "fr"));
  const images = media.filter((m) => m.media_type !== "video").length;
  const videos = media.length - images;
  const needle = q.trim().toLocaleLowerCase("fr");
  const list = media
    .filter((m) => (filter === "all" || (filter === "video" ? m.media_type === "video" : m.media_type !== "video")))
    .filter((m) => !folderFilter || m.folder === folderFilter)
    .filter((m) => !needle || m.alt.toLocaleLowerCase("fr").includes(needle) || m.folder.toLocaleLowerCase("fr").includes(needle))
    .sort((a, b) => sort === "name" ? a.alt.localeCompare(b.alt, "fr") : 0);

  const chooseFile = (next: File | undefined) => {
    if (!next) return;
    setSelectedFile(next);
    setError(undefined);
  };
  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selectedFile) return setError("Choisissez un fichier image ou MP4.");
    if (!alt.trim()) return setError("Ajoutez un texte alternatif pour décrire le média.");
    const data = new FormData();
    data.append("file", selectedFile);
    data.append("alt", alt);
    data.append("folder", folder);
    start(async () => {
      let result: Awaited<ReturnType<typeof uploadMedia>>;
      const isVideo = selectedFile.type === "video/mp4" || selectedFile.name.toLowerCase().endsWith(".mp4");
      if (isVideo) {
        const checked = await validateVideo(selectedFile, 50 * 1024 * 1024);
        if (!checked.ok) { setError(checked.error); return; }
        const storagePath = "media/" + crypto.randomUUID() + ".mp4";
        const storage = createBrowserClient();
        const { error: uploadError } = await storage.storage.from("catalog").upload(storagePath, selectedFile, { contentType: "video/mp4" });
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
      setSelectedFile(null);
      setError(undefined);
      if (file.current) file.current.value = "";
      router.refresh();
    });
  };
  const onDrop = (e: DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setDragging(false);
    chooseFile(e.dataTransfer.files?.[0]);
  };

  return (
    <div className="space-y-7">
      <section className="grid gap-3 sm:grid-cols-3">
        <div className="flex items-center gap-4 rounded-2xl border border-[#e9e4da] bg-white p-4 shadow-[0_3px_14px_rgba(27,24,18,.025)]">
          <span className="grid size-11 place-items-center rounded-xl bg-[#f5f0e5] text-[#9b7a3d]"><LayoutGrid className="size-5" /></span>
          <div><p className="text-2xl font-semibold tracking-tight text-[#24211b] tabular-nums">{media.length}</p><p className="text-xs text-[#817a6e]">Fichiers au total</p></div>
        </div>
        <div className="flex items-center gap-4 rounded-2xl border border-[#e9e4da] bg-white p-4 shadow-[0_3px_14px_rgba(27,24,18,.025)]">
          <span className="grid size-11 place-items-center rounded-xl bg-[#edf3ef] text-[#52735c]"><FileImage className="size-5" /></span>
          <div><p className="text-2xl font-semibold tracking-tight text-[#24211b] tabular-nums">{images}</p><p className="text-xs text-[#817a6e]">Images</p></div>
        </div>
        <div className="flex items-center gap-4 rounded-2xl border border-[#e9e4da] bg-white p-4 shadow-[0_3px_14px_rgba(27,24,18,.025)]">
          <span className="grid size-11 place-items-center rounded-xl bg-[#f0eef6] text-[#6d608e]"><Video className="size-5" /></span>
          <div><p className="text-2xl font-semibold tracking-tight text-[#24211b] tabular-nums">{videos}</p><p className="text-xs text-[#817a6e]">Vidéos MP4</p></div>
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-[#e5dcc9] bg-[#fffefa] shadow-[0_8px_28px_rgba(27,24,18,.045)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#eee8dc] px-5 py-4 sm:px-6">
          <div><h2 className="text-base font-semibold tracking-tight text-[#26231d]">Ajouter des médias</h2><p className="mt-1 text-xs text-[#817a6e]">Centralisez vos visuels et vidéos pour les réutiliser partout sur le site.</p></div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#f5f0e5] px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-[#826735]"><Sparkles className="size-3" /> Bibliothèque partagée</span>
        </div>
        <form className="grid gap-5 p-5 sm:p-6" onSubmit={submit}>
          <label
            htmlFor="media-file"
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            className={"flex min-h-40 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-5 py-6 text-center transition-colors " + (dragging ? "border-[#b18d4e] bg-[#f8f2e5]" : selectedFile ? "border-[#b9cbbd] bg-[#f3f7f3]" : "border-[#ded7c9] bg-[#faf9f5] hover:border-[#c7a45b] hover:bg-[#faf6ed]")}
          >
            <input id="media-file" ref={file} type="file" accept="image/jpeg,image/png,image/webp,image/avif,video/mp4" className="sr-only" onChange={(e) => chooseFile(e.target.files?.[0])} />
            <span className="mb-3 grid size-12 place-items-center rounded-2xl bg-white text-[#9b7a3d] shadow-sm">{selectedFile ? <Check className="size-5" /> : <UploadCloud className="size-6" />}</span>
            <span className="text-sm font-semibold text-[#302c24]">{selectedFile ? selectedFile.name : "Déposez un fichier ici ou cliquez pour parcourir"}</span>
            <span className="mt-1.5 text-xs text-[#817a6e]">{selectedFile ? (selectedFile.size / 1024 / 1024).toFixed(1) + " Mo · prêt à être envoyé" : "Images JPEG, PNG, WebP, AVIF (5 Mo max) · Vidéos MP4 (50 Mo max)"}</span>
            {selectedFile && <span className="mt-2 text-[11px] font-medium text-[#55745d]">Cliquer pour remplacer le fichier</span>}
          </label>
          <div className="grid gap-4 md:grid-cols-[1.4fr_1fr_auto] md:items-end">
            <div className="space-y-1.5">
              <label htmlFor="media-alt" className="text-xs font-semibold text-[#4b463d]">Texte alternatif <span className="text-[#9b594c]">*</span></label>
              <Input id="media-alt" value={alt} maxLength={200} onChange={(e) => setAlt(e.target.value)} placeholder="Ex. Chapiteau blanc installé pour un mariage" className="h-10 bg-white" />
              <p className="text-[11px] text-[#918a7e]">Décrivez le contenu pour l’accessibilité et faciliter la recherche.</p>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="media-folder" className="text-xs font-semibold text-[#4b463d]">Dossier de classement</label>
              <Input id="media-folder" list="media-folders" value={folder} maxLength={60} onChange={(e) => setFolder(e.target.value)} className="h-10 bg-white" />
              <datalist id="media-folders">{folders.map((f) => <option key={f} value={f} />)}</datalist>
            </div>
            <div className="flex items-center gap-2 md:justify-end">
              {selectedFile && <Button type="button" variant="ghost" size="icon" aria-label="Retirer le fichier sélectionné" onClick={() => { setSelectedFile(null); if (file.current) file.current.value = ""; }}><X className="size-4" /></Button>}
              <Button type="submit" size="lg" disabled={pending || !selectedFile || !alt.trim()} className="w-full md:w-auto"><ImagePlus className="size-4" /> {pending ? "Envoi en cours…" : "Ajouter à la médiathèque"}</Button>
            </div>
          </div>
          {error && <p role="alert" className="rounded-lg border border-[#e8c9c2] bg-[#fbf1ef] px-3 py-2 text-sm text-[#9b493e]">{error}</p>}
          {pending && <div className="h-1.5 overflow-hidden rounded-full bg-[#eee9df]"><div className="h-full w-2/3 animate-pulse rounded-full bg-[#c7a45b]" /></div>}
        </form>
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div><h2 className="text-lg font-semibold tracking-tight text-[#25221d]">Votre bibliothèque</h2><p className="mt-1 text-xs text-[#817a6e]">{list.length} résultat{list.length > 1 ? "s" : ""} sur {media.length} média{media.length > 1 ? "s" : ""}</p></div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="relative block">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#918a7e]" />
              <Input type="search" aria-label="Rechercher un média" placeholder="Rechercher…" value={q} onChange={(e) => setQ(e.target.value)} className="h-9 w-[min(100%,230px)] bg-white pl-9" />
            </label>
            <select aria-label="Trier les médias" value={sort} onChange={(e) => setSort(e.target.value as "newest" | "name")} className="border-input h-9 rounded-lg border bg-white px-3 text-xs text-[#4e493f]">
              <option value="newest">Plus récents</option><option value="name">Nom A à Z</option>
            </select>
            <select aria-label="Filtrer par dossier" value={folderFilter} onChange={(e) => setFolderFilter(e.target.value)} className="border-input h-9 max-w-40 rounded-lg border bg-white px-3 text-xs text-[#4e493f]">
              <option value="">Tous les dossiers</option>{folders.map((f) => <option key={f} value={f}>{f}</option>)}
            </select>
          </div>
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrer par type de média">
          {([{ value: "all", label: "Tout", count: media.length }, { value: "image", label: "Images", count: images }, { value: "video", label: "Vidéos", count: videos }] as const).map((tab) => (
            <button key={tab.value} type="button" onClick={() => setFilter(tab.value)} aria-pressed={filter === tab.value} className={"inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-medium transition " + (filter === tab.value ? "border-[#c7a45b] bg-[#f5f0e5] text-[#6e5427]" : "border-[#e8e2d7] bg-white text-[#716b60] hover:border-[#d4c6a8]")}>
              {tab.label}<span className={"rounded-full px-1.5 py-0.5 text-[10px] " + (filter === tab.value ? "bg-white/80" : "bg-[#f3f1ec]")}>{tab.count}</span>
            </button>
          ))}
        </div>
        {list.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#dcd5c8] bg-[#fffefa] px-6 py-16 text-center">
            <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-[#f5f0e5] text-[#9b7a3d]"><Folder className="size-5" /></span>
            <h3 className="mt-4 text-sm font-semibold text-[#302c24]">{media.length === 0 ? "Votre médiathèque est encore vide" : "Aucun média trouvé"}</h3>
            <p className="mx-auto mt-1.5 max-w-sm text-xs leading-5 text-[#817a6e]">{media.length === 0 ? "Ajoutez vos premières images ou vidéos pour les retrouver facilement dans les pages, les blocs et le blog." : "Modifiez votre recherche ou vos filtres pour afficher d’autres fichiers."}</p>
            {(q || folderFilter || filter !== "all") && <Button type="button" variant="outline" size="sm" className="mt-4" onClick={() => { setQ(""); setFolderFilter(""); setFilter("all"); }}>Effacer les filtres</Button>}
          </div>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {list.map((m) => <MediaCard key={m.id} item={m} />)}
          </ul>
        )}
      </section>
    </div>
  );
}
