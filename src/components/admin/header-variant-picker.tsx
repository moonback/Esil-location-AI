"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { saveHeaderVariant } from "@/app/actions/admin-ops";
import { Panel } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { HEADER_VARIANTS, type HeaderVariant } from "@/lib/theme";
import { cn } from "@/lib/utils";

const bar = "h-1 rounded-full bg-white/30";
const brass = "rounded-full bg-[#c7a45b]";
const logoMark = "h-2 w-9 rounded-sm bg-[#e8e4dc]";

/** Schematic thumbnail of each header layout (pure CSS: the real header is a server component). */
function Preview({ variant }: { variant: HeaderVariant }) {
  const nav = <div className="flex gap-1.5">{[0, 1, 2, 3].map((i) => <span key={i} className={cn(bar, "w-4")} />)}</div>;
  const actions = <div className="flex items-center gap-1"><span className="size-2 rounded-full bg-white/30" /><span className={cn(brass, variant === "compact" ? "h-2 w-6 border border-[#c7a45b] bg-transparent" : "h-2.5 w-8")} /></div>;
  return (
    <div aria-hidden className="overflow-hidden rounded-lg border border-[#e9e4da] bg-[#f4f1eb]">
      <div className="bg-[#11100e]">
        {variant === "contact" && <div className="flex h-3 items-center justify-end gap-1.5 border-b border-white/10 bg-black/30 px-2.5"><span className={cn(bar, "h-0.5 w-6 bg-white/25")} /><span className={cn(bar, "h-0.5 w-8 bg-white/25")} /></div>}
        {variant === "centre" ? (
          <>
            <div className="grid h-9 grid-cols-[1fr_auto_1fr] items-center px-2.5"><span className="size-2 rounded-full bg-white/30" /><span className={logoMark} /><div className="justify-self-end">{actions}</div></div>
            <div className="flex h-5 justify-center border-t border-white/10">{nav}</div>
          </>
        ) : (
          <div className={cn("flex items-center gap-3 px-2.5", variant === "compact" ? "h-7" : "h-9")}>
            <span className={logoMark} />
            {nav}
            <div className="ml-auto">{actions}</div>
          </div>
        )}
      </div>
      <div className="space-y-1.5 p-2.5"><span className="block h-1.5 w-2/3 rounded-full bg-[#ddd6c8]" /><span className="block h-1.5 w-1/2 rounded-full bg-[#e7e1d6]" /></div>
    </div>
  );
}

export function HeaderVariantPicker({ current }: { current: HeaderVariant }) {
  const router = useRouter();
  const [selected, setSelected] = useState<HeaderVariant>(current);
  const [pending, start] = useTransition();

  const apply = () => start(async () => {
    const result = await saveHeaderVariant(selected);
    if (!result.ok) toast.error(result.error);
    else { toast.success(result.message); router.refresh(); }
  });

  return (
    <Panel collapsible title="En-tête du site" description="Choisissez la présentation de l’en-tête public. Le logo, la navigation, le panier et le bouton devis sont conservés dans chaque variante.">
      <fieldset>
        <legend className="sr-only">Présentation de l’en-tête</legend>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {(Object.keys(HEADER_VARIANTS) as HeaderVariant[]).map((key) => (
            <label
              key={key}
              className={cn(
                "group relative flex cursor-pointer flex-col gap-3 rounded-xl border bg-white p-3 transition-[border-color,box-shadow] duration-150 ease-out has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[#806126]",
                selected === key ? "border-[#c7a45b] shadow-[0_0_0_1px_#c7a45b]" : "border-[#e9e4da] hover:border-[#d8c69f]",
              )}
            >
              <input type="radio" name="header-variant" value={key} checked={selected === key} onChange={() => setSelected(key)} className="sr-only" />
              <Preview variant={key} />
              <span>
                <span className="flex items-center gap-2 text-sm font-semibold text-[#25221d]">
                  {HEADER_VARIANTS[key].label}
                  {current === key && <span className="rounded-full bg-[#f3ecdb] px-2 py-0.5 text-[0.65rem] font-medium text-[#806126]">Actuel</span>}
                </span>
                <span className="mt-1 block text-xs leading-5 text-[#817a6e]">{HEADER_VARIANTS[key].description}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="mt-5 flex justify-end">
        <Button type="button" disabled={pending || selected === current} onClick={apply}>
          {pending ? "Application…" : "Appliquer cet en-tête"}
        </Button>
      </div>
    </Panel>
  );
}
