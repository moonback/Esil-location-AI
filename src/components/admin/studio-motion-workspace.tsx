"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Clapperboard, Film, LoaderCircle, Plus, Sparkles, WandSparkles } from "lucide-react";
import { toast } from "sonner";
import { createMotionProject, generateMotionComposition } from "@/app/actions/admin-motion";
import type { MotionComposition } from "@/lib/motion/schema";

type Project = {
  id: string;
  title: string;
  status: string;
  aspect_ratio: "16:9" | "9:16" | "1:1";
  duration_seconds: number;
  prompt: string;
  composition: MotionComposition | null;
  updated_at: string;
};
type Product = {
  id: string;
  name: string;
  short_description: string | null;
  daily_price_cents: number;
  image_url: string | null;
};

const formats = [
  { value: "16:9", label: "Paysage", hint: "YouTube · site" },
  { value: "9:16", label: "Vertical", hint: "Reels · TikTok" },
  { value: "1:1", label: "Carré", hint: "Instagram · catalogue" },
] as const;

export function StudioMotionWorkspace({ initialProjects, products }: { initialProjects: Project[]; products: Product[] }) {
  const router = useRouter();
  const [projects, setProjects] = useState(initialProjects);
  const [activeId, setActiveId] = useState(initialProjects[0]?.id ?? "");
  const [newTitle, setNewTitle] = useState("");
  const [prompt, setPrompt] = useState("");
  const [aspectRatio, setAspectRatio] = useState<"16:9" | "9:16" | "1:1">("16:9");
  const [duration, setDuration] = useState(15);
  const [selectedProducts, setSelectedProducts] = useState<string[]>([]);
  const [composition, setComposition] = useState<MotionComposition | null>(null);
  const [isPending, startTransition] = useTransition();

  const activeProject = projects.find((project) => project.id === activeId);
  const currentComposition = composition ?? (activeProject?.composition as MotionComposition | undefined);
  const selectedProductDetails = useMemo(() => products.filter((product) => selectedProducts.includes(product.id)), [products, selectedProducts]);

  function handleCreate() {
    startTransition(async () => {
      const result = await createMotionProject(newTitle);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      const created: Project = {
        id: result.data.id, title: newTitle.trim(), status: "draft", aspect_ratio: "16:9",
        duration_seconds: 15, prompt: "", composition: null, updated_at: new Date().toISOString(),
      };
      setProjects((current) => [created, ...current]);
      setActiveId(created.id);
      setComposition(null);
      setNewTitle("");
      toast.success(result.message ?? "Projet créé.");
      router.refresh();
    });
  }

  function handleGenerate() {
    if (!activeProject) {
      toast.error("Créez ou sélectionnez d'abord un projet.");
      return;
    }
    startTransition(async () => {
      const result = await generateMotionComposition(activeProject.id, prompt, aspectRatio, duration, selectedProducts);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      setComposition(result.data.composition);
      setProjects((current) => current.map((project) => project.id === activeProject.id
        ? { ...project, status: "ready", aspect_ratio: aspectRatio, duration_seconds: duration, prompt, composition: result.data.composition }
        : project));
      toast.success(result.message ?? "Storyboard prêt.");
      router.refresh();
    });
  }

  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(340px,0.82fr)]">
      <div className="space-y-5">
        <section className="rounded-2xl border border-[#e9e4da] bg-[#fffefa] p-5 shadow-[0_5px_22px_rgba(27,24,18,0.035)] sm:p-6">
          <div className="mb-4 flex items-center gap-2">
            <Clapperboard className="size-5 text-[#a17d3d]" />
            <h2 className="font-semibold text-[#25221d]">Mes projets</h2>
            <span className="ml-auto rounded-full bg-[#f2eee5] px-2.5 py-1 text-xs text-[#756f64]">{projects.length}</span>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input value={newTitle} onChange={(event) => setNewTitle(event.target.value)} maxLength={160} placeholder="Nom du nouveau projet…" aria-label="Nom du nouveau projet" className="h-11 min-w-0 flex-1 rounded-xl border border-[#e5dfd3] bg-white px-3 text-sm outline-none focus:border-[#c7a45b] focus:ring-2 focus:ring-[#c7a45b]/20" />
            <button type="button" onClick={handleCreate} disabled={isPending || !newTitle.trim()} className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#201e19] px-4 text-sm font-semibold text-white transition hover:bg-[#39352c] disabled:cursor-not-allowed disabled:opacity-50">
              <Plus className="size-4" /> Nouveau projet
            </button>
          </div>
          {projects.length ? (
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              {projects.map((project) => (
                <button key={project.id} type="button" onClick={() => { setActiveId(project.id); setComposition(null); setPrompt(project.prompt); setAspectRatio(project.aspect_ratio); setDuration(project.duration_seconds); setSelectedProducts([]); }} className={`rounded-xl border p-3 text-left transition ${activeId === project.id ? "border-[#c7a45b] bg-[#faf6eb] ring-1 ring-[#c7a45b]/30" : "border-[#eee9df] bg-white hover:border-[#d7c8a9]"}`}>
                  <span className="block truncate text-sm font-semibold text-[#29261f]">{project.title}</span>
                  <span className="mt-1 flex items-center justify-between gap-2 text-xs text-[#817a6e]">
                    <span>{project.aspect_ratio} · {project.duration_seconds}s</span>
                    <span>{project.status === "ready" ? "Storyboard prêt" : "Brouillon"}</span>
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <p className="mt-4 rounded-xl border border-dashed border-[#ded7c9] px-4 py-8 text-center text-sm text-[#817a6e]">Aucun projet pour le moment. Créez votre premier projet Motion.</p>
          )}
        </section>

        <section className="rounded-2xl border border-[#e9e4da] bg-[#fffefa] p-5 shadow-[0_5px_22px_rgba(27,24,18,0.035)] sm:p-6">
          <div className="mb-5 flex items-center gap-2">
            <WandSparkles className="size-5 text-[#a17d3d]" />
            <h2 className="font-semibold text-[#25221d]">Brief créatif</h2>
          </div>
          {!activeProject ? (
            <p className="rounded-xl bg-[#f7f5ef] p-4 text-sm text-[#817a6e]">Créez un projet pour commencer à générer un storyboard.</p>
          ) : (
            <>
              <label htmlFor="motion-prompt" className="mb-2 block text-sm font-medium text-[#514b40]">Décrivez l'animation souhaitée</label>
              <textarea id="motion-prompt" value={prompt} onChange={(event) => setPrompt(event.target.value)} maxLength={4000} rows={5} placeholder="Ex. : Une vidéo élégante de 15 secondes pour présenter notre mobilier de réception, avec une ambiance premium et un appel à la réservation…" className="w-full resize-y rounded-xl border border-[#e5dfd3] bg-white p-3 text-sm leading-6 outline-none focus:border-[#c7a45b] focus:ring-2 focus:ring-[#c7a45b]/20" />
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <fieldset>
                  <legend className="mb-2 text-sm font-medium text-[#514b40]">Format</legend>
                  <div className="grid grid-cols-3 gap-2">
                    {formats.map((format) => (
                      <button key={format.value} type="button" onClick={() => setAspectRatio(format.value)} className={`rounded-xl border px-2 py-2 text-left ${aspectRatio === format.value ? "border-[#c7a45b] bg-[#faf6eb]" : "border-[#e8e2d7]"}`}>
                        <span className="block text-xs font-semibold">{format.value}</span>
                        <span className="mt-1 block text-[10px] text-[#817a6e]">{format.hint}</span>
                      </button>
                    ))}
                  </div>
                </fieldset>
                <div>
                  <label htmlFor="motion-duration" className="mb-2 block text-sm font-medium text-[#514b40]">Durée cible</label>
                  <select id="motion-duration" value={duration} onChange={(event) => setDuration(Number(event.target.value))} className="h-11 w-full rounded-xl border border-[#e5dfd3] bg-white px-3 text-sm">
                    {[5, 10, 15, 20, 30, 45, 60, 90].map((seconds) => <option key={seconds} value={seconds}>{seconds} secondes</option>)}
                  </select>
                </div>
              </div>
              <div className="mt-5">
                <p className="mb-2 text-sm font-medium text-[#514b40]">Produits à mettre en avant <span className="font-normal text-[#9a9386]">(facultatif, 12 maximum)</span></p>
                {products.length ? (
                  <div className="grid max-h-52 gap-2 overflow-y-auto rounded-xl border border-[#eee9df] p-3 sm:grid-cols-2">
                    {products.map((product) => (
                      <label key={product.id} className="flex cursor-pointer items-start gap-2 text-sm">
                        <input type="checkbox" checked={selectedProducts.includes(product.id)} disabled={!selectedProducts.includes(product.id) && selectedProducts.length >= 12} onChange={(event) => setSelectedProducts((current) => event.target.checked ? [...current, product.id] : current.filter((id) => id !== product.id))} className="mt-0.5 accent-[#a17d3d]" />
                        <span className="min-w-0"><span className="block truncate font-medium text-[#39352c]">{product.name}</span><span className="block text-xs text-[#8b8478]">{(product.daily_price_cents / 100).toLocaleString("fr-FR", { style: "currency", currency: "EUR" })} / jour</span></span>
                      </label>
                    ))}
                  </div>
                ) : <p className="rounded-xl bg-[#f7f5ef] p-3 text-xs text-[#817a6e]">Aucun produit actif disponible.</p>}
              </div>
              <button type="button" onClick={handleGenerate} disabled={isPending || prompt.trim().length < 12} className="mt-5 inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#c7a45b] px-5 text-sm font-bold text-[#211c12] transition hover:bg-[#d5b875] disabled:cursor-not-allowed disabled:opacity-50">
                {isPending ? <LoaderCircle className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
                {isPending ? "Création du storyboard…" : "Générer le storyboard avec Claude"}
              </button>
              <p className="mt-2 text-center text-[11px] text-[#8b8478]">La génération nécessite une clé API Anthropic configurée côté serveur.</p>
            </>
          )}
        </section>
      </div>

      <aside className="space-y-5 xl:sticky xl:top-24">
        <section className="overflow-hidden rounded-2xl border border-[#28251f] bg-[#171613] p-4 text-white shadow-[0_10px_30px_rgba(20,18,14,0.12)] sm:p-5">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2"><Film className="size-4 text-[#d3b878]" /><h2 className="text-sm font-semibold">Aperçu du storyboard</h2></div>
            {currentComposition?.scenes?.length ? <span className="text-[11px] text-white/50">{currentComposition.scenes.length} scène(s)</span> : null}
          </div>
          {currentComposition?.scenes?.length ? (
            <div className="space-y-3">
              {currentComposition.scenes.map((scene, index) => (
                <div key={index} className="relative flex min-h-40 flex-col justify-center overflow-hidden rounded-xl p-5" style={{ background: scene.background, color: "#fff" }}>
                  <div className="absolute inset-0 opacity-20" style={{ background: `radial-gradient(circle at 85% 20%, ${scene.accent}, transparent 55%)` }} />
                  <div className="relative z-10 max-w-[90%]">
                    <span className="mb-3 inline-block rounded-full px-2 py-1 text-[9px] font-bold uppercase tracking-[0.18em]" style={{ background: scene.accent, color: "#fff" }}>ESIL-LOCATION · {String(index + 1).padStart(2, "0")}</span>
                    <h3 className="text-xl font-bold leading-tight sm:text-2xl">{scene.headline}</h3>
                    {scene.body ? <p className="mt-2 max-w-md text-xs leading-5 text-white/80">{scene.body}</p> : null}
                  </div>
                  <span className="absolute bottom-3 right-4 text-[10px] text-white/55">{(scene.durationFrames / 30).toFixed(1)} s</span>
                </div>
              ))}
            </div>
          ) : (
            <div className="grid min-h-64 place-items-center rounded-xl border border-dashed border-white/15 bg-white/[0.03] px-6 text-center">
              <div><Film className="mx-auto size-8 text-[#c7a45b]/70" /><p className="mt-3 text-sm font-medium text-white/80">Votre storyboard apparaîtra ici</p><p className="mt-1 text-xs leading-5 text-white/45">Créez un projet, rédigez un brief et lancez la génération.</p></div>
            </div>
          )}
          <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3 text-[11px] text-white/45">
            <span>{activeProject?.title ?? "Aucun projet sélectionné"}</span>
            <span>{aspectRatio} · {duration}s</span>
          </div>
        </section>
        <section className="rounded-2xl border border-[#e9e4da] bg-[#fffefa] p-5">
          <h2 className="text-sm font-semibold text-[#29261f]">Export vidéo</h2>
          <p className="mt-2 text-xs leading-5 text-[#817a6e]">Le storyboard est enregistré avec son historique de versions. Le rendu MP4 sera activé après le déploiement du worker Remotion et de son environnement de rendu.</p>
          <div className="mt-3 rounded-xl bg-[#f7f5ef] p-3 text-xs text-[#756f64]">État : infrastructure de rendu à provisionner</div>
        </section>
        {selectedProductDetails.length ? <p className="text-xs text-[#817a6e]">Produits sélectionnés : {selectedProductDetails.map((product) => product.name).join(", ")}</p> : null}
      </aside>
    </div>
  );
}
