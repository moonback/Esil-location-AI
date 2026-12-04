"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useRef, useTransition } from "react";
import { ArrowDown, ArrowUp, ImagePlus, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { deleteProductImage, moveProductImage, uploadProductImages } from "@/app/actions/admin-catalog";
import { ImageWebSearch } from "@/components/admin/image-web-search";
import { Button } from "@/components/ui/button";

export function ImageManager({ productId, productName, images }: { productId: string; productName: string; images: { id: string; url: string }[] }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [pending, start] = useTransition();

  const run = (task: () => Promise<{ ok: boolean; error?: string; message?: string }>) =>
    start(async () => {
      const result = await task();
      if (!result.ok) toast.error(result.error);
      else if (result.message) toast.success(result.message);
      router.refresh();
    });

  function upload(files: FileList | null) {
    if (!files?.length) return;
    const list = Array.from(files).slice(0, 10);
    start(async () => {
      let added = 0;
      // One request per file keeps each Server Action body under its size limit.
      for (const file of list) {
        const data = new FormData();
        data.append("files", file);
        const result = await uploadProductImages(productId, data);
        if (result.ok) added += result.data.uploaded;
        else toast.error(result.error);
      }
      if (added) toast.success(`${added} image(s) ajoutée(s)`);
      if (input.current) input.current.value = "";
      router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      {images.length === 0 && <p className="text-muted-foreground text-sm">Aucune image. La première image sert de vignette dans le catalogue.</p>}
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {images.map((img, i) => (
          <li key={img.id} className="overflow-hidden rounded-md border bg-white">
            <div className="bg-linen relative aspect-[4/3]">
              <Image src={img.url} alt={`Image ${i + 1}`} fill sizes="200px" className="object-cover" />
              {i === 0 && <span className="bg-brass text-ink absolute top-1.5 left-1.5 rounded px-1.5 text-[10px] font-semibold">Principale</span>}
            </div>
            <div className="flex justify-between p-1">
              <div className="flex">
                <Button type="button" size="icon-sm" variant="ghost" disabled={pending || i === 0} onClick={() => run(() => moveProductImage(img.id, "first"))} aria-label="Définir comme image principale" title="Définir comme image principale"><Star className={i === 0 ? "fill-brass text-brass" : undefined} /></Button>
                <Button type="button" size="icon-sm" variant="ghost" disabled={pending || i === 0} onClick={() => run(() => moveProductImage(img.id, "up"))} aria-label="Avancer l'image"><ArrowUp /></Button>
                <Button type="button" size="icon-sm" variant="ghost" disabled={pending || i === images.length - 1} onClick={() => run(() => moveProductImage(img.id, "down"))} aria-label="Reculer l'image"><ArrowDown /></Button>
              </div>
              <Button type="button" size="icon-sm" variant="ghost" disabled={pending} onClick={() => run(() => deleteProductImage(img.id))} aria-label="Supprimer l'image"><Trash2 className="text-destructive" /></Button>
            </div>
          </li>
        ))}
      </ul>
      <input ref={input} id="product-images" type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple className="sr-only" onChange={(e) => upload(e.target.files)} />
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" disabled={pending} onClick={() => input.current?.click()}>
          <ImagePlus /> {pending ? "Envoi…" : "Ajouter des images"}
        </Button>
        <ImageWebSearch productId={productId} defaultQuery={productName} />
      </div>
      <p className="text-muted-foreground text-xs">JPEG, PNG, WebP ou AVIF, 5 Mo maximum par image, 10 à la fois.</p>
    </div>
  );
}
