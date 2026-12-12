"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { saveProductLayout } from "@/app/actions/admin-ops";
import { Panel } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { PRODUCT_LAYOUTS, type ProductLayout } from "@/lib/theme";
import { cn } from "@/lib/utils";

const photo = "rounded-md bg-[#ddd6c8]";
const line = "block h-1.5 rounded-full bg-[#e7e1d6]";
const cta = "block h-2.5 w-2/3 rounded-full bg-[#c7a45b]";

/** Schematic thumbnail of each product page layout (pure CSS, like the header picker). */
function Preview({ layout }: { layout: ProductLayout }) {
  const info = (
    <div className="space-y-1.5">
      <span className="block h-2 w-3/4 rounded-full bg-[#3a352d]" />
      <span className={cn(line, "w-1/2")} />
      <span className={cn(line, "w-2/3")} />
      <span className={cta} />
    </div>
  );
  const body = {
    classique: <div className="grid grid-cols-[1.2fr_1fr] gap-2"><span className={cn(photo, "h-14")} />{info}</div>,
    inverse: <div className="grid grid-cols-[1fr_1.2fr] gap-2">{info}<span className={cn(photo, "h-14")} /></div>,
    galerie: <div className="space-y-2"><span className={cn(photo, "block h-10")} /><div className="grid grid-cols-2 gap-2">{info}<span className={cn(line, "mt-1 w-full")} /></div></div>,
    epuree: <div className="mx-auto w-3/5 space-y-2"><span className={cn(photo, "block h-9")} />{info}</div>,
    detaillee: (
      <div className="grid grid-cols-[1.2fr_1fr] gap-2">
        <div className="space-y-1.5"><span className={cn(photo, "block h-9")} /><span className={cn(line, "w-full")} /><span className={cn(line, "w-4/5")} /></div>
        <div className="h-fit rounded-md border border-[#e3d6b8] bg-white p-1.5">{info}</div>
      </div>
    ),
  }[layout];
  return (
    <div aria-hidden className={cn("overflow-hidden rounded-lg border border-[#e9e4da] p-2.5", layout === "epuree" ? "bg-[#fbf9f4]" : "bg-[#f4f1eb]")}>
      <div className={cn(layout !== "epuree" && "rounded-md bg-[#fffefa] p-2")}>{body}</div>
    </div>
  );
}

export function ProductLayoutPicker({ current }: { current: ProductLayout }) {
  const router = useRouter();
  const [selected, setSelected] = useState<ProductLayout>(current);
  const [pending, start] = useTransition();

  const apply = () => start(async () => {
    const result = await saveProductLayout(selected);
    if (!result.ok) toast.error(result.error);
    else { toast.success(result.message); router.refresh(); }
  });

  return (
    <Panel collapsible title="Page détail produit" description="Choisissez la présentation des fiches produit. Photos, prix, réservation, description et caractéristiques sont conservés dans chaque apparence.">
      <fieldset>
        <legend className="sr-only">Présentation de la page produit</legend>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          {(Object.keys(PRODUCT_LAYOUTS) as ProductLayout[]).map((key) => (
            <label
              key={key}
              className={cn(
                "group relative flex cursor-pointer flex-col gap-3 rounded-xl border bg-white p-3 transition-[border-color,box-shadow] duration-150 ease-out has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[#806126]",
                selected === key ? "border-[#c7a45b] shadow-[0_0_0_1px_#c7a45b]" : "border-[#e9e4da] hover:border-[#d8c69f]",
              )}
            >
              <input type="radio" name="product-layout" value={key} checked={selected === key} onChange={() => setSelected(key)} className="sr-only" />
              <Preview layout={key} />
              <span>
                <span className="flex items-center gap-2 text-sm font-semibold text-[#25221d]">
                  {PRODUCT_LAYOUTS[key].label}
                  {current === key && <span className="rounded-full bg-[#f3ecdb] px-2 py-0.5 text-[0.65rem] font-medium text-[#806126]">Actuel</span>}
                </span>
                <span className="mt-1 block text-xs leading-5 text-[#817a6e]">{PRODUCT_LAYOUTS[key].description}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="mt-5 flex justify-end">
        <Button type="button" disabled={pending || selected === current} onClick={apply}>
          {pending ? "Application…" : "Appliquer cette présentation"}
        </Button>
      </div>
    </Panel>
  );
}
