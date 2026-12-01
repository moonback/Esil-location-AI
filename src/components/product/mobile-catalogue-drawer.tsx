"use client";

import { useState, type ReactNode } from "react";
import { SlidersHorizontal, X } from "lucide-react";

export function MobileCatalogueDrawer({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="relative mb-6 lg:mb-0">
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls="mobile-catalogue-filters"
        onClick={() => setIsOpen((open) => !open)}
        className={`flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#d9c9a7] bg-[#fffefa] px-4 text-sm font-semibold text-[#4f3d1c] shadow-sm transition-colors hover:bg-[#f7f3e9] lg:hidden ${
          isOpen
            ? "fixed right-4 top-4 z-[71] min-h-11 border-[#e9e4da] px-3"
            : ""
        }`}
      >
        {isOpen ? (
          <X className="size-4" aria-hidden />
        ) : (
          <SlidersHorizontal className="size-4" aria-hidden />
        )}
        {isOpen ? "Fermer" : "Filtres et catégories"}
      </button>

      {isOpen && (
        <button
          type="button"
          aria-label="Fermer les filtres"
          onClick={() => setIsOpen(false)}
          className="fixed inset-0 z-[69] cursor-default bg-black/45 lg:hidden"
        />
      )}

      <div
        id="mobile-catalogue-filters"
        className={`fixed inset-y-0 right-0 z-[70] box-border w-[min(24rem,92vw)] max-w-full min-w-0 overflow-x-hidden overflow-y-auto border-l border-[#e9e4da] bg-[#fffefa] px-5 pb-8 pt-20 shadow-2xl transition-transform duration-200 lg:static lg:visible lg:w-auto lg:translate-x-0 lg:overflow-visible lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none lg:transition-none ${
          isOpen ? "visible translate-x-0" : "invisible translate-x-full"
        }`}
      >
        {children}
      </div>
    </div>
  );
}
