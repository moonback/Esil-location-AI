import type { ReactNode } from "react";
import { SlidersHorizontal, X } from "lucide-react";

export function MobileCatalogueDrawer({ children }: { children: ReactNode }) {
  return (
    <details className="group relative mb-6 lg:mb-0 lg:[&:not([open])>div:last-child]:block">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-center gap-2 rounded-xl border border-[#d9c9a7] bg-[#fffefa] px-4 text-sm font-semibold text-[#4f3d1c] shadow-sm transition-colors hover:bg-[#f7f3e9] [&::-webkit-details-marker]:hidden group-open:fixed group-open:right-4 group-open:top-4 group-open:z-[71] group-open:min-h-11 group-open:border-[#e9e4da] group-open:bg-[#fffefa] group-open:px-3 lg:hidden">
        <SlidersHorizontal className="size-4 group-open:hidden" aria-hidden />
        <X className="hidden size-4 group-open:block" aria-hidden />
        <span className="group-open:hidden">Filtres et catégories</span>
        <span className="hidden group-open:inline">Fermer</span>
      </summary>
      <div className="fixed inset-0 z-[69] bg-black/45 lg:hidden" aria-hidden="true" />
      <div className="fixed inset-y-0 right-0 z-[70] w-[min(25rem,calc(100vw-1rem))] overflow-y-auto border-l border-[#e9e4da] bg-[#fffefa] px-5 pb-8 pt-20 shadow-2xl lg:static lg:w-auto lg:overflow-visible lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none">
        {children}
      </div>
    </details>
  );
}
