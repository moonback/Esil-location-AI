"use client";

import { Minus, Plus } from "lucide-react";
import { Label } from "@/components/ui/label";

export function QuantityInput({
  id,
  label,
  value,
  max,
  onChange,
  hideLabel = false,
}: {
  id: string;
  label: string;
  value: number;
  max: number;
  onChange: (value: number) => void;
  hideLabel?: boolean;
}) {
  const set = (n: number) => onChange(Math.max(1, Math.min(max, Number.isFinite(n) ? Math.floor(n) : 1)));
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className={hideLabel ? "sr-only" : undefined}>
        {label}
      </Label>
      <div className="border-input flex h-10 items-center rounded-sm border bg-white">
        <button type="button" className="grid size-10 place-items-center disabled:opacity-40" onClick={() => set(value - 1)} disabled={value <= 1} aria-label="Diminuer la quantité">
          <Minus className="size-4" />
        </button>
        <input
          id={id}
          type="number"
          inputMode="numeric"
          min={1}
          max={max}
          value={value}
          onChange={(e) => set(Number(e.target.value))}
          className="w-14 [appearance:textfield] bg-transparent text-center text-sm [&::-webkit-inner-spin-button]:appearance-none"
        />
        <button type="button" className="grid size-10 place-items-center disabled:opacity-40" onClick={() => set(value + 1)} disabled={value >= max} aria-label="Augmenter la quantité">
          <Plus className="size-4" />
        </button>
      </div>
    </div>
  );
}
