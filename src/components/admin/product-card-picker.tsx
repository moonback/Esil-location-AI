"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { saveProductCard } from "@/app/actions/admin-ops";
import { Panel } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { PRODUCT_CARDS, type ProductCardStyle } from "@/lib/theme";
import { cn } from "@/lib/utils";

const photo = "block rounded-sm bg-sand";
const line = "block h-1 rounded-full bg-input";
const price = "block h-1.5 w-1/3 rounded-full bg-brass-deep";
const cta = "block h-2 w-full rounded-full bg-brass";

/** Schematic thumbnail of each card style (pure CSS, like the product layout picker). */
function Preview({ style }: { style: ProductCardStyle }) {
  const card = (body: React.ReactNode, framed = true) => <div className={cn("space-y-1", framed && "rounded-md border border-border bg-paper p-1")}>{body}</div>;
  const body = {
    classique: (
      <div className="grid grid-cols-3 gap-1.5">
        {[0, 1, 2].map((i) => <div key={i}>{card(<><span className={cn(photo, "h-6")} /><span className={cn(line, "w-1/2")} /><span className={cn(line, "w-full")} /><span className={price} /><span className={cta} /></>)}</div>)}
      </div>
    ),
    compacte: (
      <div className="grid grid-cols-4 gap-1">
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <div key={i}>{card(<><span className={cn(photo, "h-4")} /><span className={cn(line, "w-full")} /><span className={price} /></>)}</div>)}
      </div>
    ),
    epuree: (
      <div className="grid grid-cols-3 gap-2">
        {[0, 1, 2].map((i) => <div key={i}>{card(<><span className={cn(photo, "h-8 rounded-md")} /><span className={cn(line, "w-full")} /><span className={price} /></>, false)}</div>)}
      </div>
    ),
    liste: (
      <div className="space-y-1.5">
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex gap-1.5 rounded-md border border-border bg-paper p-1">
            <span className={cn(photo, "h-6 w-10 shrink-0")} />
            <div className="flex-1 space-y-1 self-center"><span className={cn(line, "w-2/3")} /><span className={price} /></div>
          </div>
        ))}
      </div>
    ),
    grande: (
      <div className="grid grid-cols-2 gap-1.5">
        {[0, 1].map((i) => <div key={i}>{card(<><span className={cn(photo, "h-9")} /><span className={cn(line, "h-1.5 w-full")} /><span className={price} /><span className={cta} /></>)}</div>)}
      </div>
    ),
    centree: (
      <div className="grid grid-cols-3 gap-1.5">
        {[0, 1, 2].map((i) => <div key={i} className="rounded-xl border border-border bg-paper p-1 [&>span]:mx-auto space-y-1">{<><span className={cn(photo, "h-6 w-full rounded-lg")} /><span className={cn(line, "w-2/3")} /><span className={price} /><span className={cn(cta, "w-3/4")} /></>}</div>)}
      </div>
    ),
    sombre: (
      <div className="grid grid-cols-3 gap-1.5">
        {[0, 1, 2].map((i) => <div key={i} className="space-y-1 rounded-md bg-ink p-1"><span className="block h-6 rounded-sm bg-white" /><span className="block h-1 w-full rounded-full bg-white/40" /><span className="block h-1.5 w-1/3 rounded-full bg-brass" /><span className={cta} /></div>)}
      </div>
    ),
    vitrine: (
      <div className="grid grid-cols-3 gap-1.5">
        {[0, 1, 2].map((i) => <div key={i} className="space-y-1 rounded-lg bg-sand/60 p-1"><span className="block h-6 rounded-md bg-white shadow-sm" /><span className={cn(line, "w-full")} /><span className={price} /><span className={cta} /></div>)}
      </div>
    ),
  }[style];
  return <div aria-hidden className="h-24 overflow-hidden rounded-lg border border-border bg-linen p-2.5">{body}</div>;
}

export function ProductCardPicker({ current }: { current: ProductCardStyle }) {
  const router = useRouter();
  const [selected, setSelected] = useState<ProductCardStyle>(current);
  const [pending, start] = useTransition();

  const apply = () => start(async () => {
    const result = await saveProductCard(selected);
    if (!result.ok) toast.error(result.error);
    else { toast.success(result.message); router.refresh(); }
  });

  return (
    <Panel collapsible title="Cartes produit" description="Choisissez la présentation des produits dans le catalogue et les blocs produits des pages.">
      <fieldset>
        <legend className="sr-only">Présentation des cartes produit</legend>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {(Object.keys(PRODUCT_CARDS) as ProductCardStyle[]).map((key) => (
            <label
              key={key}
              className={cn(
                "group relative flex cursor-pointer flex-col gap-3 rounded-xl border bg-white p-3 transition-[border-color,box-shadow] duration-150 ease-out has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brass-deep",
                selected === key ? "border-brass shadow-[0_0_0_1px_var(--brass)]" : "border-border hover:border-brass/60",
              )}
            >
              <input type="radio" name="product-card" value={key} checked={selected === key} onChange={() => setSelected(key)} className="sr-only" />
              <Preview style={key} />
              <span>
                <span className="flex items-center gap-2 text-sm font-semibold text-ink-soft">
                  {PRODUCT_CARDS[key].label}
                  {current === key && <span className="rounded-full bg-linen px-2 py-0.5 text-[0.65rem] font-medium text-brass-deep">Actuel</span>}
                </span>
                <span className="mt-1 block text-xs leading-5 text-taupe">{PRODUCT_CARDS[key].description}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="mt-5 flex justify-end">
        <Button type="button" disabled={pending || selected === current} onClick={apply}>
          {pending ? "Application…" : "Appliquer ces cartes"}
        </Button>
      </div>
    </Panel>
  );
}
