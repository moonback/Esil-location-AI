"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ComponentProps } from "react";
import { ExternalLink, Pencil } from "lucide-react";
import { ImageManager } from "@/components/admin/image-manager";
import { ProductForm } from "@/components/admin/product-form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

/** Admin-only: edit the whole product (details, SEO, images) from its public page. */
export function AdminProductEdit({ product, categories, defaults, images }: {
  product: { id: string; slug: string };
  categories: ComponentProps<typeof ProductForm>["categories"];
  defaults: ComponentProps<typeof ProductForm>["defaults"];
  images: ComponentProps<typeof ImageManager>["images"];
}) {
  const [open, setOpen] = useState(false);
  const router = useRouter();

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" size="sm"><Pencil /> Modifier le produit</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto overscroll-contain bg-[#f7f4ee] sm:max-w-4xl sm:p-6">
        <DialogHeader>
          <DialogTitle>Modifier « {defaults.name} »</DialogTitle>
          <DialogDescription>
            Les modifications sont publiées dès l&apos;enregistrement.{" "}
            <Link href={`/admin/produits/${product.id}`} className="inline-flex items-center gap-1 underline underline-offset-2">Ouvrir dans l&apos;admin <ExternalLink className="size-3" /></Link>
          </DialogDescription>
        </DialogHeader>
        <section aria-label="Images" className="rounded-2xl border border-[#e9e4da] bg-[#fffefa] p-4 sm:p-6">
          <h3 className="mb-3 text-sm font-semibold">Images</h3>
          <ImageManager productId={product.id} productName={defaults.name} images={images} />
        </section>
        <ProductForm
          id={product.id}
          categories={categories}
          defaults={defaults}
          onSaved={(values) => {
            setOpen(false);
            // A hidden product 404s on the public page: continue in the admin instead.
            if (!values.is_active) router.push(`/admin/produits/${product.id}`);
            else if (values.slug !== product.slug) router.replace(`/produits/${values.slug}`);
            else router.refresh();
          }}
        />
      </DialogContent>
    </Dialog>
  );
}
